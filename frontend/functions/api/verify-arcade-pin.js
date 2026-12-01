const DEFAULT_ARCADE_PIN = '5643';
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const MAX_PIN_ATTEMPTS = 8;

const response = (body, status) => Response.json(body, {
  status,
  headers: { 'Cache-Control': 'no-store' },
});

export async function onRequestPost({ request, env }) {
  try {
    let body;
    try {
      body = await request.json();
    } catch {
      return response({ error: 'Send a valid PIN.' }, 400);
    }

    if (typeof body?.pin !== 'string' || !/^\d{4}$/.test(body.pin)) {
      return response({ error: 'Enter a four-digit PIN.' }, 400);
    }

    if (env.ARCADE_DIRECTORY) {
      const directory = env.ARCADE_DIRECTORY.get(
        env.ARCADE_DIRECTORY.idFromName('arcade-directory'),
      );
      const bypassResponse = await directory.fetch(
        new Request('https://directory/arcade/pin-bypass'),
      );
      if (!bypassResponse.ok) {
        throw new Error('Could not read the Arcade PIN bypass setting.');
      }
      const bypass = await bypassResponse.json();
      if (bypass.disabled === true) {
        return response({ verified: true, pinDisabled: true }, 200);
      }
    }

    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS site_settings (
        key TEXT PRIMARY KEY,
        value TEXT,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )`
    ).run();
    await env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS arcade_pin_attempts (
        ip_address TEXT PRIMARY KEY,
        attempts INTEGER NOT NULL,
        window_started_at INTEGER NOT NULL
      )`
    ).run();

    const now = Date.now();
    const ipAddress = request.headers.get('CF-Connecting-IP') || 'unknown';
    await env.DB.prepare(
      'DELETE FROM arcade_pin_attempts WHERE window_started_at <= ?'
    ).bind(now - ATTEMPT_WINDOW_MS).run();

    const attempt = await env.DB.prepare(
      'SELECT attempts, window_started_at FROM arcade_pin_attempts WHERE ip_address = ?'
    ).bind(ipAddress).first();
    if (
      attempt
      && now - Number(attempt.window_started_at) < ATTEMPT_WINDOW_MS
      && Number(attempt.attempts) >= MAX_PIN_ATTEMPTS
    ) {
      const retryAfterSec = Math.ceil(
        (Number(attempt.window_started_at) + ATTEMPT_WINDOW_MS - now) / 1000,
      );
      return response({
        error: `Too many attempts. Try again in ${retryAfterSec} seconds.`,
      }, 429);
    }

    const isActiveWindow = attempt
      && now - Number(attempt.window_started_at) < ATTEMPT_WINDOW_MS;
    const nextAttemptCount = isActiveWindow ? Number(attempt.attempts) + 1 : 1;
    const windowStartedAt = isActiveWindow ? Number(attempt.window_started_at) : now;
    await env.DB.prepare(
      `INSERT INTO arcade_pin_attempts (ip_address, attempts, window_started_at)
       VALUES (?, ?, ?)
       ON CONFLICT(ip_address) DO UPDATE SET
         attempts = excluded.attempts,
         window_started_at = excluded.window_started_at`
    ).bind(ipAddress, nextAttemptCount, windowStartedAt).run();

    const setting = await env.DB.prepare(
      "SELECT value FROM site_settings WHERE key = 'arcade_demo_pin'"
    ).first();
    const expectedPin = setting?.value || DEFAULT_ARCADE_PIN;
    if (body.pin !== expectedPin) {
      return response({ error: 'That PIN did not match. Please try again.' }, 401);
    }

    await env.DB.prepare(
      'DELETE FROM arcade_pin_attempts WHERE ip_address = ?'
    ).bind(ipAddress).run();
    return response({ verified: true }, 200);
  } catch (error) {
    console.error('Arcade PIN verification failed:', error);
    return response({ error: 'Could not verify the Arcade PIN right now.' }, 500);
  }
}
