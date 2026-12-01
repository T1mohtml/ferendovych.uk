import { describe, expect, it, vi } from 'vitest';
import { onRequestGet, onRequestPost } from './arcade-chat-admin.js';

const profile = { id: '123e4567-e89b-12d3-a456-426614174001', username: 'OwnerName' };
const cookie = 'arcade_session=123e4567-e89b-12d3-a456-426614174000';

function createEnvironment() {
  const directory = {
    fetch: vi.fn(async (request) => {
      if (new URL(request.url).pathname === '/resolve') return Response.json({ user: profile });
      return Response.json({ success: true, code: 'one-use-invite' });
    }),
  };
  return {
    directory,
    env: {
      ADMIN_PASSWORD: 'site-admin-password',
      ARCADE_DIRECTORY: {
        idFromName: vi.fn(() => 'directory'),
        get: vi.fn(() => directory),
      },
    },
  };
}

function post(body, headers = {}) {
  return new Request('https://arcade.example/api/arcade-chat-admin', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookie,
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

describe('Arcade chat admin API', () => {
  it('lets primary site admins manage the Arcade admin roster', async () => {
    const { env, directory } = createEnvironment();
    const status = await onRequestGet({
      request: new Request('https://arcade.example/api/arcade-chat-admin', {
        headers: { 'Admin-Key': 'site-admin-password' },
      }),
      env,
    });
    expect(status.status).toBe(200);
    expect(new URL(directory.fetch.mock.calls.at(-1)[0].url).pathname).toBe('/chat/admin/site-status');

    const invite = await onRequestPost({
      request: post({ action: 'site-invite' }, { 'Admin-Key': 'site-admin-password' }),
      env,
    });
    expect(invite.status).toBe(200);
    expect(new URL(directory.fetch.mock.calls.at(-1)[0].url).pathname).toBe('/chat/admin/site-invite');

    const revoke = await onRequestPost({
      request: post({
        action: 'site-revoke',
        targetProfileId: '123e4567-e89b-12d3-a456-426614174099',
      }, { 'Admin-Key': 'site-admin-password' }),
      env,
    });
    expect(revoke.status).toBe(200);
    expect(new URL(directory.fetch.mock.calls.at(-1)[0].url).pathname).toBe('/chat/admin/site-revoke');
  });

  it('requires existing site-admin authorization for the one-time bootstrap', async () => {
    const { env, directory } = createEnvironment();
    const rejected = await onRequestPost({
      request: post({ action: 'bootstrap' }),
      env,
    });
    expect(rejected.status).toBe(401);
    expect(directory.fetch).toHaveBeenCalledTimes(1);

    const accepted = await onRequestPost({
      request: post({ action: 'bootstrap' }, { 'Admin-Key': 'site-admin-password' }),
      env,
    });
    expect(accepted.status).toBe(200);
    const bootstrapRequest = directory.fetch.mock.calls.at(-1)[0];
    expect(new URL(bootstrapRequest.url).pathname).toBe('/chat/admin/bootstrap');
    expect(await bootstrapRequest.json()).toMatchObject({
      profileId: profile.id,
      username: profile.username,
    });
  });

  it('uses only the chat-admin directory route for subsequent invitations', async () => {
    const { env, directory } = createEnvironment();
    const response = await onRequestPost({
      request: post({ action: 'invite' }),
      env,
    });
    expect(response.status).toBe(200);
    expect(new URL(directory.fetch.mock.calls.at(-1)[0].url).pathname).toBe('/chat/admin/invite');
  });

  it('routes global unbans through the chat-admin directory action', async () => {
    const { env, directory } = createEnvironment();
    const targetProfileId = '123e4567-e89b-12d3-a456-426614174099';
    const response = await onRequestPost({
      request: post({ action: 'global-unban', targetProfileId }),
      env,
    });
    expect(response.status).toBe(200);
    const request = directory.fetch.mock.calls.at(-1)[0];
    expect(new URL(request.url).pathname).toBe('/chat/admin/global-unban');
    expect(await request.json()).toMatchObject({
      profileId: profile.id,
      targetProfileId,
    });
  });

  it('routes chat ghost-ban actions through the directory', async () => {
    const { env, directory } = createEnvironment();
    const targetProfileId = '123e4567-e89b-12d3-a456-426614174099';
    const response = await onRequestPost({
      request: post({
        action: 'global-ghost-ban',
        targetProfileId,
        targetUsername: 'QuietUser',
      }),
      env,
    });

    expect(response.status).toBe(200);
    const banRequest = directory.fetch.mock.calls.at(-1)[0];
    expect(new URL(banRequest.url).pathname).toBe('/chat/admin/global-ghost-ban');
    expect(await banRequest.json()).toMatchObject({
      profileId: profile.id,
      targetProfileId,
      targetUsername: 'QuietUser',
    });
  });
});
