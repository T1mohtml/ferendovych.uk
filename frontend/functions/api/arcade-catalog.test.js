import { describe, expect, it } from 'vitest';
import { onRequestGet, onRequestPost } from './arcade-catalog.js';
import { DEFAULT_ARCADE_CATALOG } from '../../src/pages/arcade/catalog.js';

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

  it('rejects unsafe custom colors and catalogs beyond the custom-game limit', async () => {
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

    const twelveCustomGames = [
      ...DEFAULT_ARCADE_CATALOG,
      ...Array.from({ length: 12 }, (_, index) => ({
        ...customGame,
        id: `custom-${index}`,
        color: '#60a5fa',
      })),
    ];
    const atLimit = await onRequestPost({
      request: post(twelveCustomGames),
      env: { ADMIN_PASSWORD: 'site-admin-password', DB },
    });
    expect(atLimit.status).toBe(200);

    const invalidColor = await onRequestPost({
      request: post([...DEFAULT_ARCADE_CATALOG, customGame]),
      env: { ADMIN_PASSWORD: 'site-admin-password', DB },
    });
    expect(invalidColor.status).toBe(400);

    const tooManyGames = [
      ...DEFAULT_ARCADE_CATALOG,
      ...Array.from({ length: 13 }, (_, index) => ({
        ...customGame,
        id: `custom-${index}`,
        color: '#60a5fa',
      })),
    ];
    const overLimit = await onRequestPost({
      request: post(tooManyGames),
      env: { ADMIN_PASSWORD: 'site-admin-password', DB },
    });
    expect(overLimit.status).toBe(400);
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
