import { describe, expect, it } from 'vitest';
import { onRequestPost } from './admin-settings.js';
import { onRequestGet as onRequestSiteStatusGet } from './site-status.js';

function createDb(initialSettings = {}) {
  const settings = new Map(Object.entries(initialSettings));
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
          if (sql.includes('SELECT key, value FROM site_settings')) {
            return {
              results: [...settings.entries()].map(([key, value]) => ({ key, value })),
            };
          }
          if (sql.includes('INSERT INTO site_settings')) {
            settings.set(values[0], values[1]);
          }
          return { success: true };
        },
      };
    },
  };
}

function request(method, body) {
  return new Request('https://example.test/api/admin-settings', {
    method,
    headers: {
      'Admin-Key': 'site-admin-password',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

describe('admin website settings', () => {
  it('saves the configurable Arcade PIN and homepage link toggle for admins', async () => {
    const DB = createDb();
    const response = await onRequestPost({
      request: request('POST', { arcadeDemoPin: '7319', arcadeLinkEnabled: true }),
      env: { ADMIN_PASSWORD: 'site-admin-password', DB },
    });

    expect(response.status).toBe(200);
    expect(DB.settings.get('arcade_demo_pin')).toBe('7319');
    expect(DB.settings.get('arcade_link_enabled')).toBe('1');
    expect(await response.json()).toMatchObject({
      arcade_demo_pin: '7319',
      arcade_link_enabled: true,
    });
  });

  it('rejects invalid Arcade PINs without changing settings', async () => {
    const DB = createDb({ arcade_demo_pin: '5643', arcade_link_enabled: '0' });
    const response = await onRequestPost({
      request: request('POST', { arcadeDemoPin: '123', arcadeLinkEnabled: true }),
      env: { ADMIN_PASSWORD: 'site-admin-password', DB },
    });

    expect(response.status).toBe(400);
    expect(DB.settings.get('arcade_demo_pin')).toBe('5643');
    expect(DB.settings.get('arcade_link_enabled')).toBe('0');
  });

  it('does not expose the Arcade PIN through public site status', async () => {
    const DB = createDb({ arcade_demo_pin: '7319', arcade_link_enabled: '1' });
    const response = await onRequestSiteStatusGet({ env: { DB } });
    const status = await response.json();

    expect(status.arcadeLinkEnabled).toBe(true);
    expect(status).not.toHaveProperty('arcade_demo_pin');
    expect(status).not.toHaveProperty('arcadeDemoPin');
  });
});
