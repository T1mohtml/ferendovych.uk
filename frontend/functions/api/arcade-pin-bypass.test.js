import { describe, expect, it, vi } from 'vitest';
import { onRequestGet, onRequestPost } from './arcade-pin-bypass.js';

function createEnvironment(initialDisabled = false) {
  let disabled = initialDisabled;
  const directory = {
    fetch: vi.fn(async (request) => {
      const url = new URL(request.url);
      if (request.method === 'GET' && url.pathname === '/arcade/pin-bypass') {
        return Response.json({ disabled });
      }
      if (request.method === 'POST' && url.pathname === '/arcade/pin-bypass') {
        disabled = (await request.json()).disabled;
        return Response.json({ disabled });
      }
      return Response.json({ error: 'Not found.' }, 404);
    }),
  };
  return {
    env: {
      ADMIN_PASSWORD: 'site-admin-password',
      ARCADE_DIRECTORY: {
        idFromName: () => 'arcade-directory',
        get: () => directory,
      },
    },
    directory,
  };
}

function request(method, { authorized = true, body } = {}) {
  return new Request('https://example.test/api/arcade-pin-bypass', {
    method,
    headers: {
      ...(authorized ? { 'Admin-Key': 'site-admin-password' } : {}),
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

describe('Arcade emergency PIN bypass', () => {
  it('exposes only the bypass state publicly and requires admin authorization to change it', async () => {
    const { env, directory } = createEnvironment(true);

    const publicStatus = await onRequestGet({ request: request('GET', { authorized: false }), env });
    expect(publicStatus.status).toBe(200);
    expect(await publicStatus.json()).toEqual({ disabled: true });
    expect(directory.fetch).toHaveBeenCalledTimes(1);

    const unauthorizedUpdate = await onRequestPost({
      request: request('POST', { authorized: false, body: { disabled: false } }),
      env,
    });
    expect(unauthorizedUpdate.status).toBe(401);
    expect(directory.fetch).toHaveBeenCalledTimes(1);
  });

  it('lets an admin enable and re-enable the PIN gate', async () => {
    const { env } = createEnvironment();

    const enable = await onRequestPost({
      request: request('POST', { body: { disabled: true } }),
      env,
    });
    expect(enable.status).toBe(200);
    expect(await enable.json()).toEqual({ disabled: true });

    const disable = await onRequestPost({
      request: request('POST', { body: { disabled: false } }),
      env,
    });
    expect(disable.status).toBe(200);
    expect(await disable.json()).toEqual({ disabled: false });
  });

  it('rejects invalid bypass values', async () => {
    const { env, directory } = createEnvironment();
    const response = await onRequestPost({
      request: request('POST', { body: { disabled: 'yes' } }),
      env,
    });

    expect(response.status).toBe(400);
    expect(directory.fetch).not.toHaveBeenCalled();
  });
});
