import { describe, expect, it } from 'vitest';
import { onRequestGet, onRequestPost } from './arcade-catalog.js';
import {
  DEFAULT_ARCADE_CATALOG,
  MAX_ARCADE_INLINE_HTML_BYTES,
} from '../../src/pages/arcade/catalog.js';

function createDb(initialCatalog = null) {
  const settings = new Map(initialCatalog ? [['arcade_catalog', JSON.stringify(initialCatalog)]] : []);
  return {
    settings,
    prepare(sql) {
      let values = [];
      return {
        bind(...args) {
          values = args;
          return this;
        },
        async run() {
          if (sql.includes("VALUES ('arcade_catalog'")) {
            settings.set('arcade_catalog', values[0]);
          }
          return { success: true };
        },
        async first() {
          if (sql.includes("key = 'arcade_catalog'")) {
            const value = settings.get('arcade_catalog');
            return value ? { value } : null;
          }
          return null;
        },
      };
    },
  };
}

function createDirectory(initialState = { catalog: null, d1Migrated: false }) {
  let state = initialState;
  const stub = {
    async fetch(request) {
      if (request.method === 'GET') return Response.json(state);
      state = await request.json();
      return Response.json(state);
    },
  };
  return {
    binding: {
      idFromName: () => 'arcade-directory',
      get: () => stub,
    },
    getState: () => state,
  };
}

function createUnavailableDb() {
  return {
    prepare() {
      throw new Error('D1 daily read quota exceeded');
    },
  };
}

function post(catalog, headers = { 'Admin-Key': 'site-admin-password' }) {
  return new Request('https://example.test/api/arcade-catalog', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ catalog }),
  });
}

describe('Arcade catalog API', () => {
  it('returns the saved public catalog without exposing admin settings', async () => {
    const catalog = [{ id: 'stickman-hook', title: 'Hook', description: 'Swing', icon: '🪝', type: 'embed', source: 'https://games.example/hook', enabled: false }];
    const response = await onRequestGet({ env: { DB: createDb(catalog) } });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ catalog });
  });

  it('uses the Durable Object catalog when D1 is over quota and retries migration later', async () => {
    const directory = createDirectory();
    const response = await onRequestGet({
      env: { DB: createUnavailableDb(), ARCADE_DIRECTORY: directory.binding },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      catalog: null,
      degraded: true,
      warning: expect.stringContaining('D1 catalog data could not be imported'),
    });
    expect(directory.getState()).toEqual({ catalog: null, d1Migrated: false });
  });

  it('imports legacy D1 games and preserves games saved during a D1 outage', async () => {
    const legacyGame = {
      id: 'custom-legacy',
      title: 'Legacy game',
      description: 'Previously saved',
      icon: '🎮',
      type: 'embed',
      source: 'https://games.example/legacy',
      enabled: true,
      custom: true,
    };
    const pendingGame = {
      ...legacyGame,
      id: 'custom-pending',
      title: 'Pending game',
      source: 'https://games.example/pending',
    };
    const pendingCatalog = [...DEFAULT_ARCADE_CATALOG, pendingGame];
    const directory = createDirectory({ catalog: pendingCatalog, d1Migrated: false });
    const response = await onRequestGet({
      env: {
        DB: createDb([...DEFAULT_ARCADE_CATALOG, legacyGame]),
        ARCADE_DIRECTORY: directory.binding,
      },
    });
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.catalog.map((game) => game.id)).toContain('custom-legacy');
    expect(result.catalog.map((game) => game.id)).toContain('custom-pending');
    expect(directory.getState()).toMatchObject({ d1Migrated: true });
  });

  it('migrates and saves catalogs with more than 100 custom games', async () => {
    const makeCustomGame = (id) => ({
      id,
      title: id,
      description: 'Saved custom game',
      icon: '🎮',
      type: 'embed',
      source: `https://games.example/${id}`,
      enabled: true,
      custom: true,
    });
    const legacyCatalog = [
      ...DEFAULT_ARCADE_CATALOG,
      ...Array.from({ length: 120 }, (_, index) => makeCustomGame(`custom-legacy-${index}`)),
    ];
    const pendingGame = makeCustomGame('custom-pending');
    const directory = createDirectory({
      catalog: [...DEFAULT_ARCADE_CATALOG, pendingGame],
      d1Migrated: false,
    });
    const migration = await onRequestGet({
      env: { DB: createDb(legacyCatalog), ARCADE_DIRECTORY: directory.binding },
    });
    const migrated = await migration.json();

    expect(migration.status).toBe(200);
    expect(migrated.catalog.map((game) => game.id)).toContain('custom-pending');
    expect(migrated.catalog.filter((game) => game.custom)).toHaveLength(121);

    const saved = await onRequestPost({
      request: post(migrated.catalog),
      env: {
        ADMIN_PASSWORD: 'site-admin-password',
        DB: createUnavailableDb(),
        ARCADE_DIRECTORY: directory.binding,
      },
    });

    expect(saved.status).toBe(200);
    expect(directory.getState().catalog.filter((game) => game.custom)).toHaveLength(121);
    const reloaded = await onRequestGet({
      env: { DB: createUnavailableDb(), ARCADE_DIRECTORY: directory.binding },
    });
    expect((await reloaded.json()).catalog.filter((game) => game.custom)).toHaveLength(121);
  });

  it('keeps offline tile edits and order while importing the legacy catalog', async () => {
    const makeCustomGame = (id) => ({
      id,
      title: id,
      description: 'Saved custom game',
      icon: '🎮',
      type: 'embed',
      source: `https://games.example/${id}`,
      enabled: true,
      custom: true,
    });
    const legacyCatalog = [
      ...DEFAULT_ARCADE_CATALOG.map((game) => (
        game.id === 'tic-tac-toe' ? { ...game, title: 'Legacy title' } : game
      )),
      makeCustomGame('custom-legacy'),
    ];
    const durableDefaults = DEFAULT_ARCADE_CATALOG.map((game) => (
      game.id === 'snake' ? { ...game, title: 'Offline title' } : game
    ));
    [durableDefaults[0], durableDefaults[1]] = [durableDefaults[1], durableDefaults[0]];
    const directory = createDirectory({
      catalog: [...durableDefaults, makeCustomGame('custom-pending')],
      d1Migrated: false,
    });
    const response = await onRequestGet({
      env: { DB: createDb(legacyCatalog), ARCADE_DIRECTORY: directory.binding },
    });
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(result.catalog.slice(0, 2).map((game) => game.id)).toEqual(['space-tap', 'reaction']);
    expect(result.catalog.find((game) => game.id === 'snake').title).toBe('Offline title');
    expect(result.catalog.find((game) => game.id === 'tic-tac-toe').title).toBe('Legacy title');
    expect(result.catalog.map((game) => game.id)).toContain('custom-legacy');
    expect(result.catalog.map((game) => game.id)).toContain('custom-pending');
  });

  it('saves new games to the Durable Object while D1 is unavailable', async () => {
    const directory = createDirectory();
    const catalog = [
      ...DEFAULT_ARCADE_CATALOG,
      {
        id: 'custom-outage',
        title: 'Outage game',
        description: 'Saved while D1 is unavailable',
        icon: '🎮',
        type: 'embed',
        source: 'https://games.example/outage',
        enabled: true,
        custom: true,
      },
    ];
    const response = await onRequestPost({
      request: post(catalog),
      env: {
        ADMIN_PASSWORD: 'site-admin-password',
        DB: createUnavailableDb(),
        ARCADE_DIRECTORY: directory.binding,
      },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      catalog,
      degraded: true,
    });
    expect(directory.getState()).toEqual({ catalog, d1Migrated: false });
  });

  it('lets authorized administrators save reordered and custom HTTPS games', async () => {
    const DB = createDb();
    const catalog = [
      ...DEFAULT_ARCADE_CATALOG.map((game) => (
        game.id === 'stickman-hook' ? { ...game, title: 'Hook Remix', enabled: false } : game
      )),
      {
        id: 'custom-123',
        title: 'Custom game',
        description: 'A custom HTTPS game',
        icon: '🎮',
        type: 'embed',
        source: 'https://games.example/play',
        enabled: true,
        custom: true,
        color: '#c084fc',
      },
    ].reverse();
    const response = await onRequestPost({
      request: post(catalog),
      env: { ADMIN_PASSWORD: 'site-admin-password', DB },
    });

    expect(response.status).toBe(200);
    expect(JSON.parse(DB.settings.get('arcade_catalog'))).toEqual(catalog);
  });

  it('accepts many custom games while rejecting unsafe custom colors', async () => {
    const DB = createDb();
    const customGame = {
      id: 'custom-123',
      title: 'Custom game',
      description: 'A custom HTTPS game',
      icon: '🎮',
      type: 'embed',
      source: 'https://games.example/play',
      enabled: true,
      custom: true,
      color: 'red; background:url(javascript:alert(1))',
    };

    const manyCustomGames = [
      ...DEFAULT_ARCADE_CATALOG,
      ...Array.from({ length: 120 }, (_, index) => ({
        ...customGame,
        id: `custom-${index}`,
        color: '#60a5fa',
      })),
    ];
    const manyGamesResponse = await onRequestPost({
      request: post(manyCustomGames),
      env: { ADMIN_PASSWORD: 'site-admin-password', DB },
    });
    expect(manyGamesResponse.status).toBe(200);
    expect(JSON.parse(DB.settings.get('arcade_catalog'))).toHaveLength(
      DEFAULT_ARCADE_CATALOG.length + 120,
    );

    const invalidColor = await onRequestPost({
      request: post([...DEFAULT_ARCADE_CATALOG, customGame]),
      env: { ADMIN_PASSWORD: 'site-admin-password', DB },
    });
    expect(invalidColor.status).toBe(400);
  });

  it('saves self-contained HTML games and rejects oversized HTML', async () => {
    const DB = createDb();
    const inlineGame = {
      id: 'custom-inline',
      title: 'Inline game',
      description: 'A self-contained HTML game',
      icon: '🎮',
      type: 'html',
      html: '<!doctype html><html><body><button>Play</button></body></html>',
      enabled: true,
      custom: true,
    };
    const saved = await onRequestPost({
      request: post([...DEFAULT_ARCADE_CATALOG, inlineGame]),
      env: { ADMIN_PASSWORD: 'site-admin-password', DB },
    });

    expect(saved.status).toBe(200);
    expect(JSON.parse(DB.settings.get('arcade_catalog')).at(-1)).toEqual(inlineGame);

    const oversizedGame = {
      ...inlineGame,
      html: 'x'.repeat(MAX_ARCADE_INLINE_HTML_BYTES + 1),
    };
    const oversized = await onRequestPost({
      request: post([...DEFAULT_ARCADE_CATALOG, oversizedGame]),
      env: { ADMIN_PASSWORD: 'site-admin-password', DB },
    });

    expect(oversized.status).toBe(400);
    expect(await oversized.json()).toMatchObject({
      error: expect.stringContaining('no larger than 64 KiB'),
    });
  });

  it('rejects unauthorized updates and unsafe embed URLs', async () => {
    const DB = createDb();
    const unauthorized = await onRequestPost({
      request: post(DEFAULT_ARCADE_CATALOG, { Cookie: '' }),
      env: {
        DB,
        ARCADE_DIRECTORY: {
          idFromName: () => 'directory',
          get: () => ({ fetch: async () => Response.json({}) }),
        },
      },
    });
    expect(unauthorized.status).toBe(401);

    const unsafeCatalog = DEFAULT_ARCADE_CATALOG.map((game) => (
      game.id === 'stickman-hook' ? { ...game, source: 'javascript:alert(1)' } : game
    ));
    const unsafe = await onRequestPost({
      request: post(unsafeCatalog),
      env: { ADMIN_PASSWORD: 'site-admin-password', DB },
    });
    expect(unsafe.status).toBe(400);
  });
});
