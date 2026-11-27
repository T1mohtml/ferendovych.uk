import { describe, expect, it, vi } from 'vitest';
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

  it('lists Coin Flip rooms with the host-selected score target', async () => {
    const directory = createDirectory();
    const response = await directory.fetch(post('/room', {
      code: 'BDFGHJK',
      name: 'First to ten',
      game: 'coinflip',
      targetScore: 10,
      mode: 'ffa',
      teamCount: 0,
      owner: 'Player One',
      visibility: 'public',
      playerCount: 1,
      onlineCount: 1,
      maxPlayers: 2,
      createdAt: Date.now(),
      expiresAt: Date.now() + 60_000,
    }));

    expect(response.status).toBe(200);
    const rooms = await directory.fetch(new Request('https://directory/rooms?game=coinflip'));
    expect(await rooms.json()).toMatchObject({
      rooms: [{ code: 'BDFGHJK', targetScore: 10, maxPlayers: 2 }],
    });
  });

  it('creates one-use chat admin invites and never exceeds two administrators', async () => {
    const directory = createDirectory();
    const ownerId = crypto.randomUUID();
    const friendId = crypto.randomUUID();
    const thirdId = crypto.randomUUID();
    const bootstrap = await directory.fetch(post('/chat/admin/bootstrap', {
      profileId: ownerId,
      username: 'Owner',
    }));
    expect(bootstrap.status).toBe(200);
    expect((await (await directory.fetch(post('/chat/admin/status', { profileId: ownerId }))).json()))
      .toMatchObject({ initialized: true, isAdmin: true });

    expect((await directory.fetch(post('/chat/admin/bootstrap', {
      profileId: thirdId,
      username: 'Third',
    }))).status).toBe(409);

    const inviteResponse = await directory.fetch(post('/chat/admin/invite', {
      profileId: ownerId,
      username: 'Owner',
    }));
    const invite = await inviteResponse.json();
    expect(inviteResponse.status).toBe(200);
    expect(invite.code).toMatch(/^[A-Za-z0-9_-]{24}$/);
    expect(invite.expiresAt).toBeGreaterThan(Date.now());

    expect((await directory.fetch(post('/chat/admin/redeem', {
      profileId: friendId,
      username: 'Friend',
      code: invite.code,
    }))).status).toBe(200);
    expect((await directory.fetch(post('/chat/admin/invite', {
      profileId: friendId,
      username: 'Friend',
    }))).status).toBe(403);
    expect((await directory.fetch(post('/chat/admin/revoke', {
      profileId: friendId,
      username: 'Friend',
      targetProfileId: ownerId,
    }))).status).toBe(403);
    expect((await directory.fetch(post('/chat/admin/invite', {
      profileId: ownerId,
      username: 'Owner',
    }))).status).toBe(409);

    expect((await directory.fetch(post('/chat/admin/revoke', {
      profileId: ownerId,
      username: 'Owner',
      targetProfileId: friendId,
    }))).status).toBe(200);
    expect((await directory.fetch(post('/chat/admin/redeem', {
      profileId: thirdId,
      username: 'Third',
      code: invite.code,
    }))).status).toBe(400);
    const finalStatus = await directory.fetch(post('/chat/admin/status', { profileId: ownerId }));
    expect(await finalStatus.json()).toMatchObject({
      initialized: true,
      isAdmin: true,
      admins: [{ profileId: ownerId }],
    });
  });

  it('lists public chat rooms without imposing an application member cap', async () => {
    const directory = createDirectory();
    const createdAt = Date.now();
    await directory.fetch(post('/chat/room', {
      code: 'ABCDEFG',
      name: 'Big public room',
      ownerId: crypto.randomUUID(),
      owner: 'Player One',
      visibility: 'public',
      onlineCount: 123,
      createdAt,
      expiresAt: createdAt + 60_000,
    }));
    await directory.fetch(post('/chat/room', {
      code: 'BCDEFGH',
      name: 'Private room',
      ownerId: crypto.randomUUID(),
      owner: 'Player Two',
      visibility: 'private',
      onlineCount: 1,
      createdAt,
      expiresAt: createdAt + 60_000,
    }));

    const response = await directory.fetch(new Request('https://directory/chat/rooms'));
    expect(await response.json()).toMatchObject({
      rooms: [{ code: 'ABCDEFG', onlineCount: 123 }],
    });
    const privateRoom = await directory.fetch(new Request('https://directory/chat/room?code=BCDEFGH'));
    expect(await privateRoom.json()).toMatchObject({ room: { code: 'BCDEFGH', visibility: 'private' } });
  });

  it('rejects expired chat admin invites', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
      const directory = createDirectory();
      const ownerId = crypto.randomUUID();
      const friendId = crypto.randomUUID();
      await directory.fetch(post('/chat/admin/bootstrap', { profileId: ownerId, username: 'Owner' }));
      const inviteResponse = await directory.fetch(post('/chat/admin/invite', {
        profileId: ownerId,
        username: 'Owner',
      }));
      const invite = await inviteResponse.json();
      vi.advanceTimersByTime(24 * 60 * 60 * 1000);

      const expired = await directory.fetch(post('/chat/admin/redeem', {
        profileId: friendId,
        username: 'Friend',
        code: invite.code,
      }));
      expect(expired.status).toBe(400);
      expect(await (await directory.fetch(post('/chat/admin/status', { profileId: friendId }))).json())
        .toMatchObject({ initialized: true, isAdmin: false });
    } finally {
      vi.useRealTimers();
    }
  });

  it('lets chat admins manage chat-wide bans without exposing them to regular profiles', async () => {
    const directory = createDirectory();
    const ownerId = crypto.randomUUID();
    const adminId = crypto.randomUUID();
    const memberId = crypto.randomUUID();
    await directory.fetch(post('/chat/admin/bootstrap', { profileId: ownerId, username: 'Owner' }));
    const createInvite = await directory.fetch(post('/chat/admin/invite', { profileId: ownerId, username: 'Owner' }));
    const inviteCode = (await createInvite.json()).code;
    await directory.fetch(post('/chat/admin/redeem', {
      profileId: adminId,
      username: 'Moderator',
      code: inviteCode,
    }));

    const banned = await directory.fetch(post('/chat/admin/global-ban', {
      profileId: adminId,
      username: 'Moderator',
      targetProfileId: memberId,
      targetUsername: 'ProblemUser',
    }));
    expect(banned.status).toBe(200);
    expect(await (await directory.fetch(post('/chat/admin/ban-check', { profileId: memberId }))).json())
      .toEqual({ isBanned: true });

    const adminStatus = await directory.fetch(post('/chat/admin/status', { profileId: adminId }));
    expect(await adminStatus.json()).toMatchObject({
      isAdmin: true,
      globalBans: [{ profileId: memberId, username: 'ProblemUser' }],
    });
    const regularStatus = await directory.fetch(post('/chat/admin/status', { profileId: memberId }));
    expect(await regularStatus.json()).not.toHaveProperty('globalBans');

    const unbanned = await directory.fetch(post('/chat/admin/global-unban', {
      profileId: adminId,
      username: 'Moderator',
      targetProfileId: memberId,
    }));
    expect(unbanned.status).toBe(200);
    expect(await (await directory.fetch(post('/chat/admin/ban-check', { profileId: memberId }))).json())
      .toEqual({ isBanned: false });

    const deniedBan = await directory.fetch(post('/chat/admin/global-ban', {
      profileId: memberId,
      username: 'ProblemUser',
      targetProfileId: adminId,
      targetUsername: 'Moderator',
    }));
    expect(deniedBan.status).toBe(403);

    await directory.fetch(post('/chat/admin/global-ban', {
      profileId: ownerId,
      username: 'Owner',
      targetProfileId: adminId,
      targetUsername: 'Moderator',
    }));
    const selfUnban = await directory.fetch(post('/chat/admin/global-unban', {
      profileId: adminId,
      username: 'Moderator',
      targetProfileId: adminId,
    }));
    expect(selfUnban.status).toBe(200);
  });
});
