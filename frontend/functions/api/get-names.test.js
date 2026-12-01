import { describe, expect, it, vi } from 'vitest';
import { onRequestGet } from './get-names.js';

const profileId = '123e4567-e89b-12d3-a456-426614174001';
const sessionId = '123e4567-e89b-12d3-a456-426614174000';

function createDb() {
  const queries = [];
  return {
    queries,
    prepare(sql) {
      queries.push(sql);
      return {
        async run() {
          if (sql === 'PRAGMA table_info(names)') {
            return {
              results: ['id', 'name', 'ip_address', 'country', 'city', 'user_agent', 'asn', 'created_at']
                .map((name) => ({ name })),
            };
          }
          if (sql.startsWith('SELECT id, name, ip_address')) {
            return {
              results: [{
                id: 1,
                name: 'Guest',
                created_at: '2026-12-01 10:00:00',
                ip_address: '192.0.2.1',
              }],
            };
          }
          if (sql.startsWith('SELECT id, name, created_at')) {
            return {
              results: [{
                id: 1,
                name: 'Guest',
                created_at: '2026-12-01 10:00:00',
              }],
            };
          }
          return { results: [] };
        },
      };
    },
  };
}

function createDirectory(isAdmin) {
  return {
    idFromName: vi.fn(() => 'directory'),
    get: vi.fn(() => ({
      fetch: vi.fn(async (request) => {
        if (new URL(request.url).pathname === '/resolve') {
          return Response.json({
            user: { id: profileId, username: 'Admin' },
          });
        }
        return Response.json({ isAdmin });
      }),
    })),
  };
}

describe('guestbook name listing', () => {
  it('keeps public requests working without the Arcade directory and limits returned fields', async () => {
    const DB = createDb();
    const response = await onRequestGet({
      request: new Request('https://example.test/api/get-names'),
      env: { DB },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([{
      id: 1,
      name: 'Guest',
      created_at: '2026-12-01 10:00:00',
    }]);
    expect(DB.queries.at(-1)).toContain('SELECT id, name, created_at');
  });

  it('returns administrator-only name details to a designated Arcade admin', async () => {
    const DB = createDb();
    const response = await onRequestGet({
      request: new Request('https://example.test/api/get-names', {
        headers: { Cookie: `arcade_session=${sessionId}` },
      }),
      env: { DB, ARCADE_DIRECTORY: createDirectory(true) },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([{
      id: 1,
      name: 'Guest',
      created_at: '2026-12-01 10:00:00',
      ip_address: '192.0.2.1',
    }]);
    expect(DB.queries.at(-1)).toContain('SELECT id, name, ip_address');
  });
});
