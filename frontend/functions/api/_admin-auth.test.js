import { describe, expect, it, vi } from 'vitest';
import {
  isAdminAuthorized,
  requireAdminAuth,
  requirePrimaryAdminAuth,
} from './_admin-auth.js';

const profile = { id: '123e4567-e89b-12d3-a456-426614174001', username: 'AdminName' };
const cookie = 'arcade_session=123e4567-e89b-12d3-a456-426614174000';

function createEnvironment(isAdmin) {
  const directory = {
    fetch: vi.fn(async (request) => {
      const path = new URL(request.url).pathname;
      if (path === '/resolve') return Response.json({ user: profile });
      if (path === '/chat/admin/check') return Response.json({ isAdmin });
      return Response.json({ error: 'Not found.' }, { status: 404 });
    }),
  };
  return {
    ADMIN_PASSWORD: 'site-admin-password',
    ARCADE_DIRECTORY: {
      idFromName: vi.fn(() => 'directory'),
      get: vi.fn(() => directory),
    },
    directory,
  };
}

function request(headers = {}) {
  return new Request('https://example.test/api/admin-settings', {
    headers: { Cookie: cookie, ...headers },
  });
}

describe('admin authorization', () => {
  it('reports primary and designated Arcade admins as authorized', async () => {
    const primaryEnvironment = createEnvironment(false);
    const primaryRequest = request({ 'Admin-Key': 'site-admin-password' });
    const arcadeEnvironment = createEnvironment(true);

    expect(await isAdminAuthorized(primaryRequest, primaryEnvironment)).toBe(true);
    expect(await isAdminAuthorized(request(), arcadeEnvironment)).toBe(true);
  });

  it('treats public requests and regular profiles as unauthorized without failing public reads', async () => {
    expect(await isAdminAuthorized(
      new Request('https://example.test/api/get-names'),
      {},
    )).toBe(false);
    expect(await isAdminAuthorized(request(), createEnvironment(false))).toBe(false);
  });

  it('grants designated Arcade admins access to site admin endpoints', async () => {
    const env = createEnvironment(true);

    expect(await requireAdminAuth(request(), env)).toBeNull();
    expect(env.directory.fetch).toHaveBeenCalledTimes(2);
    expect(new URL(env.directory.fetch.mock.calls[1][0].url).pathname).toBe('/chat/admin/check');
  });

  it('does not grant site admin access to ordinary Arcade profiles', async () => {
    const env = createEnvironment(false);
    const response = await requireAdminAuth(request(), env);

    expect(response.status).toBe(401);
  });

  it('keeps chat-admin bootstrap restricted to the existing site password', async () => {
    const env = createEnvironment(true);

    expect((await requirePrimaryAdminAuth(request(), env)).status).toBe(401);
    expect(await requirePrimaryAdminAuth(request({ 'Admin-Key': 'site-admin-password' }), env)).toBeNull();
  });
});
