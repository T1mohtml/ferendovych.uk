import { describe, expect, it, vi } from 'vitest';
import { onRequestGet, onRequestPost } from './chat.js';

const SESSION_COOKIE = 'arcade_session=123e4567-e89b-12d3-a456-426614174000';
const profile = { id: '123e4567-e89b-12d3-a456-426614174001', username: 'RealName' };

function createEnvironment() {
  const roomRequests = [];
  const roomBodies = [];
  const room = {
    fetch: vi.fn(async (request) => {
      roomRequests.push(request);
      if (new URL(request.url).pathname === '/create') {
        const body = await request.json();
        roomBodies.push(body);
        return Response.json({ room: { code: body.code, name: body.name } }, { status: 201 });
      }
      return Response.json({ connected: true });
    }),
  };
  const directory = {
    fetch: vi.fn(async (request) => {
      const url = new URL(request.url);
      if (url.pathname === '/resolve') return Response.json({ user: profile });
      if (url.pathname === '/chat/room') {
        return Response.json({ room: { code: url.searchParams.get('code'), name: 'Private lobby' } });
      }
      if (url.pathname === '/chat/rooms') return Response.json({ rooms: [] });
      return Response.json({ error: 'Unexpected directory request.' }, { status: 404 });
    }),
  };
  const env = {
    ARCADE_DIRECTORY: {
      idFromName: vi.fn(() => 'directory'),
      get: vi.fn(() => directory),
    },
    CHAT_ROOMS: {
      idFromName: vi.fn((code) => code),
      get: vi.fn(() => room),
    },
  };
  return { env, directory, room, roomRequests, roomBodies };
}

function post(body, cookie = SESSION_COOKIE) {
  return new Request('https://arcade.example/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: JSON.stringify(body),
  });
}

describe('chat API', () => {
  it('uses the authenticated Arcade profile when creating rooms', async () => {
    const { env, roomBodies } = createEnvironment();
    const response = await onRequestPost({
      request: post({
        action: 'create',
        name: 'Friends room',
        visibility: 'private',
        owner: 'Spoofed',
        ownerId: 'spoofed-profile',
      }),
      env,
    });

    const result = await response.json();
    expect(response.status).toBe(201);
    expect(result.room.code).toMatch(/^[A-HJ-NP-Z2-9]{7}$/);
    expect(roomBodies[0]).toMatchObject({
      name: 'Friends room',
      visibility: 'private',
      owner: 'RealName',
      ownerId: profile.id,
    });
  });

  it('requires an Arcade session before joining or opening a WebSocket', async () => {
    const { env, room } = createEnvironment();
    const response = await onRequestPost({
      request: post({ action: 'join', code: 'ABCDEFG' }, ''),
      env,
    });
    expect(response.status).toBe(401);
    expect(room.fetch).not.toHaveBeenCalled();

    const websocketResponse = await onRequestGet({
      request: new Request('https://arcade.example/api/chat?code=ABCDEFG', {
        headers: { Upgrade: 'websocket' },
      }),
      env,
    });
    expect(websocketResponse.status).toBe(401);
    expect(room.fetch).not.toHaveBeenCalled();
  });

  it('looks up rooms by code and passes only the resolved profile to WebSocket rooms', async () => {
    const { env, directory, roomRequests } = createEnvironment();
    const joined = await onRequestPost({
      request: post({ action: 'join', code: 'abcdefg' }),
      env,
    });
    expect(await joined.json()).toMatchObject({ room: { code: 'ABCDEFG' } });

    const websocket = await onRequestGet({
      request: new Request('https://arcade.example/api/chat?code=ABCDEFG&username=Spoofed', {
        headers: { Upgrade: 'websocket', Cookie: SESSION_COOKIE },
      }),
      env,
    });
    const websocketUrl = new URL(roomRequests.at(-1).url);
    expect(websocket.status).toBe(200);
    expect(websocketUrl.searchParams.get('profileId')).toBe(profile.id);
    expect(websocketUrl.searchParams.get('username')).toBe(profile.username);
    expect(directory.fetch).toHaveBeenCalled();
  });
});
