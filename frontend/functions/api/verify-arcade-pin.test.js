import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequestPost } from './verify-arcade-pin.js';

function createDb(settings = {}) {
  const settingRows = new Map(Object.entries(settings));
  const attempts = new Map();

  return {
    prepare(sql) {
      let values = [];
      const statement = {
        bind(...args) {
          values = args;
          return statement;
        },
        async run() {
          if (sql.includes('DELETE FROM arcade_pin_attempts WHERE window_started_at')) {
            for (const [ip, attempt] of attempts) {
              if (attempt.window_started_at <= values[0]) attempts.delete(ip);
            }
          } else if (sql.includes('INSERT INTO arcade_pin_attempts')) {
            attempts.set(values[0], {
              attempts: values[1],
              window_started_at: values[2],
            });
          } else if (sql.includes('DELETE FROM arcade_pin_attempts WHERE ip_address')) {
            attempts.delete(values[0]);
          }
          return { success: true };
        },
        async first() {
          if (sql.includes('SELECT attempts, window_started_at')) {
            return attempts.get(values[0]) || null;
          }
          if (sql.includes('SELECT value FROM site_settings')) {
            const value = settingRows.get('arcade_demo_pin');
            return value ? { value } : null;
          }
          return null;
        },
      };
      return statement;
    },
  };
}

function post(pin, db, bypassDisabled = false) {
  const env = { DB: db };
  if (bypassDisabled) {
    env.ARCADE_DIRECTORY = {
      idFromName: () => 'arcade-directory',
      get: () => ({
        fetch: async () => Response.json({ disabled: true }),
      }),
    };
  }

  return onRequestPost({
    request: new Request('https://example.test/api/verify-arcade-pin', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'CF-Connecting-IP': '192.0.2.10',
      },
      body: JSON.stringify({ pin }),
    }),
    env,
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Arcade demo PIN verification', () => {
  it('accepts the configured PIN and uses the demo default before configuration', async () => {
    const defaultResponse = await post('5643', createDb());
    expect(defaultResponse.status).toBe(200);
    expect(await defaultResponse.json()).toEqual({ verified: true });

    const configuredResponse = await post('7319', createDb({ arcade_demo_pin: '7319' }));
    expect(configuredResponse.status).toBe(200);
  });

  it('limits repeated incorrect attempts by client IP', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1_000_000);
    const db = createDb({ arcade_demo_pin: '7319' });

    for (let attempt = 0; attempt < 8; attempt += 1) {
      expect((await post('0000', db)).status).toBe(401);
    }

    expect((await post('0000', db)).status).toBe(429);
  });

  it('rejects malformed PIN values before recording attempts', async () => {
    expect((await post('12a4', createDb())).status).toBe(400);
  });

  it('bypasses D1 verification while the emergency PIN override is enabled', async () => {
    const DB = { prepare: vi.fn() };
    const response = await post('0000', DB, true);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ verified: true, pinDisabled: true });
    expect(DB.prepare).not.toHaveBeenCalled();
  });
});
