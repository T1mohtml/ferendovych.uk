import { describe, expect, it } from 'vitest';
import { onRequestPost } from './unban-asn.js';

function createDb(initialBans) {
  const bans = [...initialBans];
  return {
    bans,
    prepare(sql) {
      let values = [];
      return {
        bind(...args) {
          values = args;
          return this;
        },
        async run() {
          if (sql.includes('DELETE FROM banned_asns')) {
            const matches = new Set(values.map((value) => value.toUpperCase()));
            for (let index = bans.length - 1; index >= 0; index -= 1) {
              if (matches.has(bans[index].trim().toUpperCase())) bans.splice(index, 1);
            }
          }
          return { success: true };
        },
      };
    },
  };
}

describe('Unban ASN API', () => {
  it('removes canonical and legacy ASN formats', async () => {
    const DB = createDb(['AS13335', '13335', 'AS13335.0', ' 13335.0 ', 'AS15169']);
    const response = await onRequestPost({
      request: new Request('https://example.test/api/unban-asn', {
        method: 'POST',
        headers: {
          'Admin-Key': 'site-admin-password',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ asn: 'AS13335' }),
      }),
      env: { ADMIN_PASSWORD: 'site-admin-password', DB },
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      message: 'ASN AS13335 unbanned successfully',
    });
    expect(DB.bans).toEqual(['AS15169']);
  });
});
