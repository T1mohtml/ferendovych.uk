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

  it('persists the emergency Arcade PIN bypass setting', async () => {
    const directory = createDirectory();

    const initial = await directory.fetch(new Request('https://directory/arcade/pin-bypass'));
    expect(await initial.json()).toEqual({ disabled: false });

    const enabled = await directory.fetch(post('/arcade/pin-bypass', { disabled: true }));
    expect(enabled.status).toBe(200);
    expect(await enabled.json()).toEqual({ disabled: true });

    const persisted = await directory.fetch(new Request('https://directory/arcade/pin-bypass'));
    expect(await persisted.json()).toEqual({ disabled: true });

    const invalid = await directory.fetch(post('/arcade/pin-bypass', { disabled: 'yes' }));
    expect(invalid.status).toBe(400);
  });

  it('persists Arcade catalog state and migration status', async () => {
    const directory = createDirectory();
    const catalog = [{ id: 'custom-game', title: 'Test game' }];

    const initial = await directory.fetch(new Request('https://directory/arcade/catalog'));
    expect(await initial.json()).toEqual({ catalog: null, d1Migrated: false });

    const saved = await directory.fetch(post('/arcade/catalog', { catalog, d1Migrated: false }));
    expect(saved.status).toBe(200);
    expect(await saved.json()).toEqual({ catalog, d1Migrated: false });

    const imported = await directory.fetch(post('/arcade/catalog', { catalog, d1Migrated: true }));
    expect(imported.status).toBe(200);
    const persisted = await directory.fetch(new Request('https://directory/arcade/catalog'));
    expect(await persisted.json()).toEqual({ catalog, d1Migrated: true });

    const invalid = await directory.fetch(post('/arcade/catalog', { catalog: 'invalid', d1Migrated: true }));
    expect(invalid.status).toBe(400);
  });

  it('accepts Arcade catalogs with more than 100 entries', async () => {
    const directory = createDirectory();
    const catalog = Array.from({ length: 120 }, (_, index) => ({ id: `custom-${index}` }));

    const saved = await directory.fetch(post('/arcade/catalog', { catalog, d1Migrated: true }));
    expect(saved.status).toBe(200);
    expect(await saved.json()).toEqual({ catalog, d1Migrated: true });

    const loaded = await directory.fetch(new Request('https://directory/arcade/catalog'));
    expect(await loaded.json()).toEqual({ catalog, d1Migrated: true });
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
    }))).status).toBe(409);
    expect((await directory.fetch(post('/chat/admin/revoke', {
      profileId: friendId,
      username: 'Friend',
      targetProfileId: ownerId,
    }))).status).toBe(200);
    const newInvite = await directory.fetch(post('/chat/admin/invite', {
      profileId: friendId,
      username: 'Friend',
    }));
    expect(newInvite.status).toBe(200);
    expect((await directory.fetch(post('/chat/admin/redeem', {
      profileId: thirdId,
      username: 'Third',
      code: (await newInvite.json()).code,
    }))).status).toBe(200);
    expect((await directory.fetch(post('/chat/admin/invite', {
      profileId: thirdId,
      username: 'Third',
    }))).status).toBe(409);
    expect((await directory.fetch(post('/chat/admin/redeem', {
      profileId: thirdId,
      username: 'Third',
      code: invite.code,
    }))).status).toBe(409);
    const finalStatus = await directory.fetch(post('/chat/admin/status', { profileId: friendId }));
    const finalResult = await finalStatus.json();
    expect(finalResult).toMatchObject({ initialized: true, isAdmin: true });
    expect(finalResult.admins.map((admin) => admin.profileId)).toEqual(expect.arrayContaining([friendId, thirdId]));
    expect(await (await directory.fetch(post('/chat/admin/status', { profileId: ownerId }))).json())
      .toMatchObject({ initialized: true, isAdmin: false });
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

  it('lets every chat admin invite or revoke another admin', async () => {
    const directory = createDirectory();
    const ownerId = crypto.randomUUID();
    const adminId = crypto.randomUUID();
    await directory.fetch(post('/chat/admin/bootstrap', { profileId: ownerId, username: 'Owner' }));
    const firstInvite = await directory.fetch(post('/chat/admin/invite', {
      profileId: ownerId,
      username: 'Owner',
    }));
    await directory.fetch(post('/chat/admin/redeem', {
      profileId: adminId,
      username: 'Moderator',
      code: (await firstInvite.json()).code,
    }));

    const revokedOwner = await directory.fetch(post('/chat/admin/revoke', {
      profileId: adminId,
      username: 'Moderator',
      targetProfileId: ownerId,
    }));
    expect(revokedOwner.status).toBe(200);

    const secondInvite = await directory.fetch(post('/chat/admin/invite', {
      profileId: adminId,
      username: 'Moderator',
    }));
    expect(secondInvite.status).toBe(200);
  });

  it('lets primary site admins manage the two-profile Arcade admin roster', async () => {
    const directory = createDirectory();
    expect(await (await directory.fetch(post('/chat/admin/site-status', { siteAdmin: true }))).json())
      .toMatchObject({ initialized: false, admins: [], maxAdmins: 2 });
    expect((await directory.fetch(post('/chat/admin/site-invite', {}))).status).toBe(403);

    const inviteResponse = await directory.fetch(post('/chat/admin/site-invite', { siteAdmin: true }));
    const invite = await inviteResponse.json();
    expect(inviteResponse.status).toBe(200);

    const adminId = crypto.randomUUID();
    await directory.fetch(post('/chat/admin/redeem', {
      profileId: adminId,
      username: 'Admin',
      code: invite.code,
    }));
    const secondInvite = await directory.fetch(post('/chat/admin/site-invite', { siteAdmin: true }));
    const secondAdminId = crypto.randomUUID();
    await directory.fetch(post('/chat/admin/redeem', {
      profileId: secondAdminId,
      username: 'SecondAdmin',
      code: (await secondInvite.json()).code,
    }));
    const roster = await (await directory.fetch(post('/chat/admin/site-status', { siteAdmin: true }))).json();
    expect(roster).toMatchObject({ initialized: true, maxAdmins: 2 });
    expect(roster.admins.map((admin) => admin.profileId)).toEqual(expect.arrayContaining([adminId, secondAdminId]));

    const removed = await directory.fetch(post('/chat/admin/site-revoke', {
      siteAdmin: true,
      targetProfileId: adminId,
    }));
    expect(removed.status).toBe(200);
    const lastAdmin = await directory.fetch(post('/chat/admin/site-revoke', {
      siteAdmin: true,
      targetProfileId: secondAdminId,
    }));
    expect(lastAdmin.status).toBe(409);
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

  it('lets chat admins ghost-ban profiles while keeping those profiles connected and unable to target admins', async () => {
    const directory = createDirectory();
    const ownerId = crypto.randomUUID();
    const adminId = crypto.randomUUID();
    const memberId = crypto.randomUUID();
    await directory.fetch(post('/chat/admin/bootstrap', { profileId: ownerId, username: 'Owner' }));
    const inviteResponse = await directory.fetch(post('/chat/admin/invite', {
      profileId: ownerId,
      username: 'Owner',
    }));
    await directory.fetch(post('/chat/admin/redeem', {
      profileId: adminId,
      username: 'Moderator',
      code: (await inviteResponse.json()).code,
    }));

    const rejectedAdminTarget = await directory.fetch(post('/chat/admin/global-ghost-ban', {
      profileId: adminId,
      username: 'Moderator',
      targetProfileId: ownerId,
      targetUsername: 'Owner',
    }));
    expect(rejectedAdminTarget.status).toBe(409);

    const banned = await directory.fetch(post('/chat/admin/global-ghost-ban', {
      profileId: adminId,
      username: 'Moderator',
      targetProfileId: memberId,
      targetUsername: 'QuietUser',
    }));
    expect(banned.status).toBe(200);
    expect(await (await directory.fetch(post('/chat/admin/ghost-ban-check', {
      profileId: memberId,
    }))).json()).toEqual({ isGhostBanned: true });

    const adminStatus = await directory.fetch(post('/chat/admin/status', { profileId: adminId }));
    expect(await adminStatus.json()).toMatchObject({
      isAdmin: true,
      globalGhostBans: [{ profileId: memberId, username: 'QuietUser' }],
    });
    const regularStatus = await directory.fetch(post('/chat/admin/status', { profileId: memberId }));
    expect(await regularStatus.json()).not.toHaveProperty('globalGhostBans');

    const unbanned = await directory.fetch(post('/chat/admin/global-ghost-unban', {
      profileId: adminId,
      username: 'Moderator',
      targetProfileId: memberId,
    }));
    expect(unbanned.status).toBe(200);
    expect(await (await directory.fetch(post('/chat/admin/ghost-ban-check', {
      profileId: memberId,
    }))).json()).toEqual({ isGhostBanned: false });
  });

  it('lets only chat admins apply and clear chat-wide cooldowns', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
      const directory = createDirectory();
      const ownerId = crypto.randomUUID();
      const memberId = crypto.randomUUID();
      await directory.fetch(post('/chat/admin/bootstrap', { profileId: ownerId, username: 'Owner' }));

      const denied = await directory.fetch(post('/chat/admin/global-cooldown-set', {
        profileId: memberId,
        username: 'Member',
        targetProfileId: ownerId,
        targetUsername: 'Owner',
        durationSec: 30,
      }));
      expect(denied.status).toBe(403);

      const applied = await directory.fetch(post('/chat/admin/global-cooldown-set', {
        profileId: ownerId,
        username: 'Owner',
        targetProfileId: memberId,
        targetUsername: 'Member',
        durationSec: 3_600,
      }));
      expect(applied.status).toBe(200);
      expect(await (await directory.fetch(post('/chat/admin/global-cooldown-check', {
        profileId: memberId,
      }))).json()).toMatchObject({
        cooldown: { profileId: memberId, username: 'Member', until: Date.now() + 3_600_000 },
      });

      await directory.fetch(post('/chat/admin/global-cooldown-clear', {
        profileId: ownerId,
        username: 'Owner',
        targetProfileId: memberId,
      }));
      expect(await (await directory.fetch(post('/chat/admin/global-cooldown-check', {
        profileId: memberId,
      }))).json()).toEqual({ cooldown: null });
    } finally {
      vi.useRealTimers();
    }
  });

  it('enforces a 5-minute cooldown per user for calling an admin and notifies online admin sockets', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
      const values = new Map();
      const adminSocket = {
        readyState: 1,
        deserializeAttachment: () => ({ profileId: 'admin-1', username: 'Owner' }),
        send: vi.fn(),
      };
      const ctx = {
        getWebSockets: () => [adminSocket],
        storage: {
          get: async (key) => values.get(key),
          put: async (key, value) => values.set(key, value),
          delete: async (key) => values.delete(key),
          list: async ({ prefix }) => new Map(
            [...values.entries()].filter(([key]) => key.startsWith(prefix)),
          ),
        },
      };
      const directory = new ArcadeDirectory(ctx);
      const callerId = crypto.randomUUID();
      const firstCall = await directory.fetch(post('/chat/admin/call', {
        profileId: callerId,
        username: 'Caller',
        roomCode: 'ABCDEFG',
        roomName: 'Main lobby',
        source: 'after-hours-chat',
        reason: 'spammer',
      }));
      expect(firstCall.status).toBe(200);
      expect(await firstCall.json()).toMatchObject({ success: true, adminsOnline: 1 });
      expect(adminSocket.send).toHaveBeenCalledWith(expect.stringContaining('admin-call'));

      const secondCall = await directory.fetch(post('/chat/admin/call', {
        profileId: callerId,
        username: 'Caller',
        roomCode: 'ABCDEFG',
      }));
      expect(secondCall.status).toBe(429);

      vi.advanceTimersByTime(5 * 60 * 1000 + 1);
      const thirdCall = await directory.fetch(post('/chat/admin/call', {
        profileId: callerId,
        username: 'Caller',
        roomCode: 'ABCDEFG',
      }));
      expect(thirdCall.status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not queue admin calls when no chat admin is online', async () => {
    const values = new Map();
    const ctx = {
      getWebSockets: () => [],
      storage: {
        get: async (key) => values.get(key),
        put: async (key, value) => values.set(key, value),
        delete: async (key) => values.delete(key),
        list: async ({ prefix }) => new Map(
          [...values.entries()].filter(([key]) => key.startsWith(prefix)),
        ),
      },
    };
    const directory = new ArcadeDirectory(ctx);
    const ownerId = crypto.randomUUID();
    const callerId = crypto.randomUUID();
    await directory.fetch(post('/chat/admin/bootstrap', { profileId: ownerId, username: 'Owner' }));

    const response = await directory.fetch(post('/chat/admin/call', {
      profileId: callerId,
      username: 'Caller',
      roomCode: 'ABCDEFG',
      roomName: 'Main lobby',
    }));
    expect(await response.json()).toMatchObject({ success: true, adminsOnline: 0 });
    expect(values.has('chat-admin-alerts')).toBe(false);
    expect(await directory.fetch(post('/chat/admin/call', {
      profileId: callerId,
      username: 'Caller',
    }))).toMatchObject({ status: 429 });
  });
});
