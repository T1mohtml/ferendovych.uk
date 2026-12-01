import { requireAdminAuth } from './_admin-auth.js';
import {
  DEFAULT_ARCADE_CATALOG,
  MAX_CUSTOM_ARCADE_GAMES,
} from '../../src/pages/arcade/catalog.js';

const response = (body, status = 200) => Response.json(body, {
  status,
  headers: { 'Cache-Control': 'no-store' },
});

const ensureSettingsTable = async (env) => {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS site_settings (
      key TEXT PRIMARY KEY,
      value TEXT,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )`
  ).run();
};

const isValidHttpsUrl = (value) => {
  if (typeof value !== 'string' || value.length > 500) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
};

const isValidHexColor = (value) => (
  typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
);

const validateCatalog = (catalog) => {
  if (
    !Array.isArray(catalog)
    || catalog.length < DEFAULT_ARCADE_CATALOG.length
    || catalog.length > DEFAULT_ARCADE_CATALOG.length + MAX_CUSTOM_ARCADE_GAMES
  ) {
    return { error: `The catalog must include every built-in game and no more than ${MAX_CUSTOM_ARCADE_GAMES} custom games.` };
  }

  const defaults = new Map(DEFAULT_ARCADE_CATALOG.map((game) => [game.id, game]));
  const seen = new Set();
  const normalized = [];

  for (const game of catalog) {
    if (
      !game
      || typeof game.id !== 'string'
      || !/^[a-z0-9][a-z0-9-]{0,47}$/.test(game.id)
      || seen.has(game.id)
    ) {
      return { error: 'Every catalog entry needs a unique valid ID.' };
    }

    const isCustom = game.id.startsWith('custom-');
    const defaultGame = defaults.get(game.id);
    if ((!defaultGame && !isCustom) || (defaultGame && game.type !== defaultGame.type)) {
      return { error: `The catalog entry "${game.id}" is not supported.` };
    }

    const title = typeof game.title === 'string' ? game.title.trim() : '';
    const description = typeof game.description === 'string' ? game.description.trim() : '';
    const icon = typeof game.icon === 'string' ? game.icon.trim() : '';
    if (
      !title
      || title.length > 60
      || description.length > 240
      || !icon
      || icon.length > 12
      || typeof game.enabled !== 'boolean'
    ) {
      return { error: 'Titles, descriptions, icons, and enabled states must be valid.' };
    }

    if (game.type === 'embed' && !isValidHttpsUrl(game.source)) {
      return { error: `The source URL for "${title}" must be a valid HTTPS URL.` };
    }
    if (isCustom && (game.type !== 'embed' || game.custom !== true)) {
      return { error: 'Custom games must be marked as embedded games.' };
    }
    if (game.color !== undefined && (!isCustom || !isValidHexColor(game.color))) {
      return { error: 'Custom game colors must be six-digit hexadecimal colors.' };
    }

    normalized.push({
      id: game.id,
      title,
      description,
      icon,
      type: game.type,
      enabled: game.enabled,
      ...(game.type === 'embed' ? { source: game.source.trim() } : {}),
      ...(isCustom ? { custom: true } : {}),
      ...(isCustom && game.color ? { color: game.color.toLowerCase() } : {}),
    });
    seen.add(game.id);
  }

  if (DEFAULT_ARCADE_CATALOG.some((game) => !seen.has(game.id))) {
    return { error: 'The catalog cannot remove built-in games; disable them instead.' };
  }

  return { catalog: normalized };
};

export async function onRequestGet({ env }) {
  try {
    await ensureSettingsTable(env);
    const setting = await env.DB.prepare(
      "SELECT value FROM site_settings WHERE key = 'arcade_catalog'"
    ).first();
    const catalog = setting?.value ? JSON.parse(setting.value) : null;
    return response({ catalog });
  } catch (error) {
    console.error('Could not load the Arcade catalog:', error);
    return response({ error: 'Could not load the Arcade catalog.' }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const unauthorized = await requireAdminAuth(request, env);
    if (unauthorized) return unauthorized;

    let body;
    try {
      body = await request.json();
    } catch {
      return response({ error: 'Send a valid JSON request.' }, 400);
    }

    const validated = validateCatalog(body?.catalog);
    if (validated.error) return response({ error: validated.error }, 400);

    await ensureSettingsTable(env);
    await env.DB.prepare(
      `INSERT INTO site_settings (key, value, updated_at)
       VALUES ('arcade_catalog', ?, CURRENT_TIMESTAMP)
       ON CONFLICT(key) DO UPDATE SET
         value = excluded.value,
         updated_at = CURRENT_TIMESTAMP`
    ).bind(JSON.stringify(validated.catalog)).run();

    return response({ catalog: validated.catalog });
  } catch (error) {
    console.error('Could not save the Arcade catalog:', error);
    return response({ error: 'Could not save the Arcade catalog.' }, 500);
  }
}
