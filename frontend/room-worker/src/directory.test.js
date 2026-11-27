import { describe, expect, it } from 'vitest';
import { ArcadeDirectory } from './directory.js';

function createDirectory() {
  const values = new Map();
  const ctx = {
    storage: {
      get: async (key) => values.get(key),
      put: async (key, value) => values.set(key, value),
      delete: async (key) => values.delete(key),
      list: async ({ prefix }) => new Map(
        [...values.entries()].filter(([key]) => key.startsWith(prefix)),
      ),
    },
  };
  return new ArcadeDirectory(ctx);
}

function post(path, body) {
  return new Request(`https://directory${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('ArcadeDirectory', () => {
  it('creates guest profiles and rejects invalid guest identifiers', async () => {
    const directory = createDirectory();
    const guestId = crypto.randomUUID();
    const response = await directory.fetch(post('/guest', { guestId, username: 'Player One' }));
    const guest = await response.json();

    expect(response.status).toBe(200);
    expect(guest.user).toMatchObject({ username: 'Player One', kind: 'guest' });
    expect(guest.sessionToken).toBeTruthy();

    const resolved = await directory.fetch(post('/resolve', { sessionToken: guest.sessionToken }));
    expect(await resolved.json()).toMatchObject({ user: { id: guest.user.id } });

    const invalid = await directory.fetch(post('/guest', { guestId: 'invalid', username: 'Player One' }));
    expect(invalid.status).toBe(400);
  });

  it('registers accounts and verifies passwords on sign-in', async () => {
    const directory = createDirectory();
    const registered = await directory.fetch(post('/register', {
      username: 'arcade_player',
      password: 'a-safe-test-password',
    }));
    expect(registered.status).toBe(200);

    const signedIn = await directory.fetch(post('/login', {
      username: 'ARCADE_PLAYER',
      password: 'a-safe-test-password',
    }));
    expect(signedIn.status).toBe(200);
    expect((await signedIn.json()).user).toMatchObject({
      username: 'arcade_player',
      kind: 'account',
    });

    const rejected = await directory.fetch(post('/login', {
      username: 'arcade_player',
      password: 'not-the-password',
    }));
    expect(rejected.status).toBe(401);
  });

  it('lists public rooms only and keeps one best score per profile', async () => {
    const directory = createDirectory();
    const room = {
      code: 'ABCDEFG',
      name: 'Late night lobby',
      game: 'territory',
      mapWidth: 450,
      mapHeight: 500,
      mode: 'teams',
      teamCount: 2,
      owner: 'Player One',
      visibility: 'public',
      playerCount: 2,
      onlineCount: 1,
      maxPlayers: 10,
      createdAt: Date.now(),
      expiresAt: Date.now() + 60_000,
    };
    const listed = await directory.fetch(post('/room', room));
    expect(listed.status).toBe(200);

    const roomsResponse = await directory.fetch(new Request('https://directory/rooms?game=territory'));
    expect(await roomsResponse.json()).toMatchObject({
      rooms: [{ code: 'ABCDEFG', onlineCount: 1, mapWidth: 450, mapHeight: 500 }],
    });

    await directory.fetch(post('/room', { ...room, onlineCount: 0 }));
    expect(await (await directory.fetch(new Request('https://directory/rooms'))).json()).toEqual({ rooms: [] });
    await directory.fetch(post('/room', room));

    const profile = { profileId: crypto.randomUUID(), username: 'Player One', game: 'territory' };
    await directory.fetch(post('/score', { ...profile, score: 125 }));
    await directory.fetch(post('/score', { ...profile, score: 90 }));
    const scoresResponse = await directory.fetch(new Request('https://directory/leaderboard?game=territory'));
    expect(await scoresResponse.json()).toMatchObject({
      entries: [{ profileId: profile.profileId, score: 125 }],
    });

    await directory.fetch(post('/room', { ...room, visibility: 'private' }));
    const privateRooms = await directory.fetch(new Request('https://directory/rooms'));
    expect(await privateRooms.json()).toEqual({ rooms: [] });
  });
});
