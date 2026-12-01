const SESSION_TTL = 30 * 24 * 60 * 60 * 1000;
const ROOM_TTL = 24 * 60 * 60 * 1000;
const MAX_PLAYERS = 10;
const MIN_TERRITORY_DIMENSION = 100;
const MAX_TERRITORY_DIMENSION = 500;
const MAX_CHAT_ADMINS = 2;
const CHAT_ROOM_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{7}$/;
const PROFILE_ID_PATTERN = /^[0-9a-f-]{36}$/i;
const CHAT_ADMIN_INVITE_TTL = 24 * 60 * 60 * 1000;
const CALL_ADMIN_COOLDOWN_MS = 5 * 60 * 1000;
const ADMIN_ALERT_TTL_MS = 30 * 60 * 1000;
const ADMIN_HEARTBEAT_TTL_MS = 45 * 1000;
const MAX_MANUAL_COOLDOWN_SEC = 3_600;
const GAMES = new Set([
  'tictactoe',
  'territory',
  'snake',
  'tetris',
  'space',
  'runner',
  'pulse',
  'voxel-shooter',
  'coinflip',
  'space-tap',
  'click-speed',
  'cup-hide',
]);
const encoder = new TextEncoder();

function jsonResponse(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

function validUsername(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{3,18}$/.test(value);
}

function validGuestName(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9 _-]{2,18}$/.test(value.trim());
}

function safeProfile(profile) {
  return {
    id: profile.id,
    username: profile.username,
    kind: profile.kind,
    createdAt: profile.createdAt,
  };
}

function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function fromHex(value) {
  return Uint8Array.from(value.match(/.{2}/g) || [], (byte) => Number.parseInt(byte, 16));
}

async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const derived = await crypto.subtle.deriveBits({
    name: 'PBKDF2',
    salt,
    iterations: 100_000,
    hash: 'SHA-256',
  }, key, 256);
  return new Uint8Array(derived);
}

function equalBytes(first, second) {
  if (first.length !== second.length) return false;
  let difference = 0;
  for (let index = 0; index < first.length; index += 1) difference |= first[index] ^ second[index];
  return difference === 0;
}

function randomInviteCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function hashInviteCode(code) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(code));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function validRoom(room) {
  return room
    && /^[A-HJ-NP-Z2-9]{7}$/.test(room.code)
    && GAMES.has(room.game)
    && typeof room.name === 'string'
    && room.name.length >= 2
    && room.name.length <= 32
    && typeof room.owner === 'string'
    && Number.isInteger(room.playerCount)
    && room.playerCount >= 0
    && room.playerCount <= MAX_PLAYERS
    && Number.isInteger(room.onlineCount)
    && room.onlineCount >= 0
    && room.onlineCount <= room.playerCount
    && Number.isInteger(room.maxPlayers)
    && room.maxPlayers >= 2
    && room.maxPlayers <= MAX_PLAYERS
    && (room.game !== 'territory'
      || (Number.isInteger(room.mapWidth)
        && room.mapWidth >= MIN_TERRITORY_DIMENSION
        && room.mapWidth <= MAX_TERRITORY_DIMENSION
        && Number.isInteger(room.mapHeight)
        && room.mapHeight >= MIN_TERRITORY_DIMENSION
        && room.mapHeight <= MAX_TERRITORY_DIMENSION))
    && (room.game !== 'coinflip'
      || (Number.isInteger(room.targetScore) && room.targetScore >= 1 && room.targetScore <= 100))
    && (room.game !== 'cup-hide'
      || (Number.isInteger(room.rounds) && room.rounds >= 1 && room.rounds <= 20
        && ['1v1', '2v2'].includes(room.matchType)))
    && (!['space-tap', 'click-speed'].includes(room.game)
      || (Number.isInteger(room.durationSec) && room.durationSec >= 5 && room.durationSec <= 30))
    && Number.isFinite(room.createdAt)
    && Number.isFinite(room.expiresAt);
}

export class ArcadeDirectory {
  constructor(ctx) {
    this.ctx = ctx;
  }

  getAdminSockets() {
    return typeof this.ctx.getWebSockets === 'function'
      ? this.ctx.getWebSockets().filter((socket) => socket.readyState === 1)
      : [];
  }

  async countOnlineAdmins(now = Date.now()) {
    const connectedIds = new Set();
    for (const socket of this.getAdminSockets()) {
      const attachment = socket.deserializeAttachment?.();
      if (attachment?.profileId) connectedIds.add(attachment.profileId);
    }
    const heartbeats = await this.ctx.storage.list({ prefix: 'admin-heartbeat:' });
    for (const [key, lastSeen] of heartbeats) {
      if (now - lastSeen <= ADMIN_HEARTBEAT_TTL_MS) {
        connectedIds.add(key.slice('admin-heartbeat:'.length));
      } else {
        await this.ctx.storage.delete(key);
      }
    }
    return connectedIds.size;
  }

  async getActiveAlerts(now = Date.now()) {
    const alerts = (await this.ctx.storage.get('chat-admin-alerts')) || [];
    const active = alerts.filter((alert) => now - alert.createdAt <= ADMIN_ALERT_TTL_MS);
    if (active.length !== alerts.length) {
      await this.ctx.storage.put('chat-admin-alerts', active);
    }
    return active;
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/chat/admin/ws') {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return jsonResponse({ error: 'A WebSocket connection is required.' }, 426);
      }
      const profileId = url.searchParams.get('profileId') || '';
      const username = url.searchParams.get('username') || 'Admin';
      const admins = await this.ctx.storage.list({ prefix: 'chat-admin:' });
      if (!PROFILE_ID_PATTERN.test(profileId) || !admins.has(`chat-admin:${profileId}`)) {
        return jsonResponse({ error: 'Chat administrator access is required.' }, 403);
      }
      const pair = new globalThis.WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ profileId, username });
      const now = Date.now();
      await this.ctx.storage.put(`admin-heartbeat:${profileId}`, now);
      const alerts = await this.getActiveAlerts(now);
      const adminsOnline = await this.countOnlineAdmins(now);
      server.send(JSON.stringify({ type: 'admin-init', alerts, adminsOnline }));
      return new Response(null, { status: 101, webSocket: client });
    }

    if (request.method === 'GET' && url.pathname === '/chat/rooms') {
      const entries = await this.ctx.storage.list({ prefix: 'chatroom:' });
      const now = Date.now();
      const rooms = [...entries.values()]
        .filter((room) => room.visibility === 'public' && room.expiresAt > now)
        .sort((first, second) => second.updatedAt - first.updatedAt)
        .slice(0, 100)
        .map((room) => ({
          code: room.code,
          name: room.name,
          owner: room.owner,
          visibility: room.visibility,
          onlineCount: room.onlineCount,
          createdAt: room.createdAt,
          updatedAt: room.updatedAt,
          expiresAt: room.expiresAt,
        }));
      return jsonResponse({ rooms });
    }

    if (request.method === 'GET' && url.pathname === '/chat/room') {
      const code = url.searchParams.get('code')?.toUpperCase() || '';
      if (!CHAT_ROOM_CODE_PATTERN.test(code)) return jsonResponse({ error: 'That chat code is not valid.' }, 400);
      const room = await this.ctx.storage.get(`chatroom:${code}`);
      if (!room || room.expiresAt <= Date.now()) return jsonResponse({ error: 'Chat room not found.' }, 404);
      return jsonResponse({ room });
    }

    if (request.method === 'GET' && url.pathname === '/rooms') {
      const requestedGame = url.searchParams.get('game');
      if (requestedGame && !GAMES.has(requestedGame)) {
        return jsonResponse({ error: 'Choose a supported game.' }, 400);
      }

      const entries = await this.ctx.storage.list({ prefix: 'room:' });
      const now = Date.now();
      const rooms = [];
      for (const [key, room] of entries) {
        if (room.expiresAt <= now) {
          await this.ctx.storage.delete(key);
        } else if (!requestedGame || room.game === requestedGame) {
          rooms.push(room);
        }
      }
      rooms.sort((first, second) => second.updatedAt - first.updatedAt);
      return jsonResponse({ rooms: rooms.slice(0, 100) });
    }

    if (request.method === 'GET' && url.pathname === '/leaderboard') {
      const game = url.searchParams.get('game');
      if (!GAMES.has(game)) return jsonResponse({ error: 'Choose a supported game.' }, 400);
      return jsonResponse({ entries: await this.ctx.storage.get(`leaderboard:${game}`) || [] });
    }

    if (request.method === 'GET' && url.pathname === '/arcade/catalog') {
      return jsonResponse({
        catalog: await this.ctx.storage.get('arcade-catalog') || null,
        d1Migrated: (await this.ctx.storage.get('arcade-catalog-d1-migrated')) === true,
      });
    }

    if (request.method === 'GET' && url.pathname === '/arcade/pin-bypass') {
      return jsonResponse({
        disabled: (await this.ctx.storage.get('arcade-pin-disabled')) === true,
      });
    }

    if (request.method !== 'POST') return jsonResponse({ error: 'Not found.' }, 404);

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Send a valid request.' }, 400);
    }

    if (url.pathname === '/arcade/catalog') {
      if (
        !Array.isArray(body.catalog)
        || body.catalog.length > 100
        || typeof body.d1Migrated !== 'boolean'
      ) {
        return jsonResponse({ error: 'Send a valid Arcade catalog state.' }, 400);
      }
      await this.ctx.storage.put('arcade-catalog', body.catalog);
      await this.ctx.storage.put('arcade-catalog-d1-migrated', body.d1Migrated);
      return jsonResponse({ catalog: body.catalog, d1Migrated: body.d1Migrated });
    }

    if (url.pathname === '/arcade/pin-bypass') {
      if (typeof body.disabled !== 'boolean') {
        return jsonResponse({ error: 'Choose whether the Arcade PIN should be disabled.' }, 400);
      }
      await this.ctx.storage.put('arcade-pin-disabled', body.disabled);
      return jsonResponse({ disabled: body.disabled });
    }

    if (url.pathname === '/guest') return this.createGuest(body);
    if (url.pathname === '/register') return this.register(body);
    if (url.pathname === '/login') return this.login(body);
    if (url.pathname === '/resolve') return this.resolveSession(body.sessionToken);
    if (url.pathname === '/logout') return this.logout(body.sessionToken);
    if (url.pathname === '/room') return this.upsertRoom(body);
    if (url.pathname === '/room/remove') return this.removeRoom(body.code);
    if (url.pathname === '/chat/room') return this.upsertChatRoom(body);
    if (url.pathname === '/chat/room/remove') return this.removeChatRoom(body.code);
    if (url.pathname.startsWith('/chat/admin/')) {
      return this.handleChatAdmin(url.pathname.slice('/chat/admin/'.length), body);
    }
    if (url.pathname === '/score') return this.updateScore(body);

    return jsonResponse({ error: 'Not found.' }, 404);
  }

  async createGuest(body) {
    if (
      typeof body.guestId !== 'string'
      || !/^[0-9a-f-]{36}$/i.test(body.guestId)
      || !validGuestName(body.username)
    ) {
      return jsonResponse({ error: 'Choose a nickname between 2 and 18 letters, numbers, spaces, _ or -.' }, 400);
    }

    const guestKey = `guest:${body.guestId.toLowerCase()}`;
    let profileId = await this.ctx.storage.get(guestKey);
    let profile = profileId ? await this.ctx.storage.get(`profile:${profileId}`) : null;
    if (!profile) {
      profile = {
        id: crypto.randomUUID(),
        username: body.username.trim(),
        kind: 'guest',
        createdAt: Date.now(),
      };
      profileId = profile.id;
      await this.ctx.storage.put(guestKey, profileId);
    } else {
      profile.username = body.username.trim();
    }
    await this.ctx.storage.put(`profile:${profileId}`, profile);
    return this.createSession(profile);
  }

  async register(body) {
    if (!validUsername(body.username) || typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 128) {
      return jsonResponse({ error: 'Use a 3–18 character username and a password of at least 8 characters.' }, 400);
    }

    const normalized = body.username.toLowerCase();
    const accountKey = `account:${normalized}`;
    if (await this.ctx.storage.get(accountKey)) {
      return jsonResponse({ error: 'That username is already taken.' }, 409);
    }

    const salt = crypto.getRandomValues(new Uint8Array(16));
    const profile = {
      id: crypto.randomUUID(),
      username: body.username,
      kind: 'account',
      createdAt: Date.now(),
      salt: toHex(salt),
      passwordHash: toHex(await passwordHash(body.password, salt)),
    };
    await this.ctx.storage.put(accountKey, profile.id);
    await this.ctx.storage.put(`profile:${profile.id}`, profile);
    await this.ctx.storage.delete(`login-fail:${normalized}`);
    return this.createSession(profile);
  }

  async login(body) {
    if (!validUsername(body.username) || typeof body.password !== 'string' || body.password.length > 128) {
      return jsonResponse({ error: 'Enter a valid username and password.' }, 400);
    }

    const normalized = body.username.toLowerCase();
    const failureKey = `login-fail:${normalized}`;
    const now = Date.now();
    const failures = await this.ctx.storage.get(failureKey);
    if (failures && failures.until > now && failures.count >= 5) {
      return jsonResponse({ error: 'Too many sign-in attempts. Try again in 15 minutes.' }, 429);
    }

    const profileId = await this.ctx.storage.get(`account:${normalized}`);
    const profile = profileId ? await this.ctx.storage.get(`profile:${profileId}`) : null;
    const salt = profile?.salt ? fromHex(profile.salt) : new Uint8Array(16);
    const candidate = await passwordHash(body.password, salt);
    const matches = profile?.passwordHash
      ? equalBytes(candidate, fromHex(profile.passwordHash))
      : false;
    if (!matches) {
      const next = failures && failures.until > now
        ? { count: failures.count + 1, until: failures.until }
        : { count: 1, until: now + 15 * 60 * 1000 };
      await this.ctx.storage.put(failureKey, next);
      return jsonResponse({ error: 'Username or password is incorrect.' }, 401);
    }

    await this.ctx.storage.delete(failureKey);
    return this.createSession(profile);
  }

  async createSession(profile) {
    const sessionToken = crypto.randomUUID();
    await this.ctx.storage.put(`session:${sessionToken}`, {
      profileId: profile.id,
      expiresAt: Date.now() + SESSION_TTL,
    });
    return jsonResponse({ sessionToken, user: safeProfile(profile) });
  }

  async resolveSession(sessionToken) {
    if (typeof sessionToken !== 'string' || !/^[0-9a-f-]{36}$/i.test(sessionToken)) {
      return jsonResponse({ error: 'Sign in to continue.' }, 401);
    }
    const key = `session:${sessionToken}`;
    const session = await this.ctx.storage.get(key);
    if (!session || session.expiresAt <= Date.now()) {
      if (session) await this.ctx.storage.delete(key);
      return jsonResponse({ error: 'Your session expired. Sign in again.' }, 401);
    }
    const profile = await this.ctx.storage.get(`profile:${session.profileId}`);
    if (!profile) return jsonResponse({ error: 'That profile is no longer available.' }, 401);
    return jsonResponse({ user: safeProfile(profile) });
  }

  async logout(sessionToken) {
    if (typeof sessionToken === 'string' && /^[0-9a-f-]{36}$/i.test(sessionToken)) {
      await this.ctx.storage.delete(`session:${sessionToken}`);
    }
    return jsonResponse({ success: true });
  }

  async upsertRoom(room) {
    if (!validRoom(room)) return jsonResponse({ error: 'That room listing is not valid.' }, 400);
    if (room.visibility !== 'public' || room.onlineCount === 0) {
      await this.ctx.storage.delete(`room:${room.code}`);
      return jsonResponse({ success: true });
    }
    await this.ctx.storage.put(`room:${room.code}`, {
      code: room.code,
      name: room.name,
      game: room.game,
      mapWidth: room.mapWidth,
      mapHeight: room.mapHeight,
      targetScore: room.targetScore,
      rounds: room.rounds,
      matchType: room.matchType,
      durationSec: room.durationSec,
      mode: room.mode === 'teams' ? 'teams' : 'ffa',
      teamCount: room.mode === 'teams' ? room.teamCount : 0,
      owner: room.owner,
      playerCount: room.playerCount,
      onlineCount: room.onlineCount,
      maxPlayers: room.maxPlayers,
      createdAt: room.createdAt,
      updatedAt: Date.now(),
      expiresAt: Math.min(room.expiresAt, Date.now() + ROOM_TTL),
    });
    return jsonResponse({ success: true });
  }

  async removeRoom(code) {
    if (typeof code !== 'string' || !/^[A-HJ-NP-Z2-9]{7}$/.test(code)) {
      return jsonResponse({ error: 'That room code is not valid.' }, 400);
    }
    await this.ctx.storage.delete(`room:${code}`);
    return jsonResponse({ success: true });
  }

  async upsertChatRoom(room) {
    if (
      !room
      || !CHAT_ROOM_CODE_PATTERN.test(room.code)
      || typeof room.name !== 'string'
      || room.name.length < 2
      || room.name.length > 32
      || !PROFILE_ID_PATTERN.test(room.ownerId)
      || typeof room.owner !== 'string'
      || !['public', 'private'].includes(room.visibility)
      || !Number.isInteger(room.onlineCount)
      || room.onlineCount < 0
      || !Number.isFinite(room.createdAt)
      || !Number.isFinite(room.expiresAt)
    ) {
      return jsonResponse({ error: 'That chat room listing is not valid.' }, 400);
    }
    await this.ctx.storage.put(`chatroom:${room.code}`, {
      code: room.code,
      name: room.name,
      ownerId: room.ownerId,
      owner: room.owner,
      visibility: room.visibility,
      onlineCount: room.onlineCount,
      createdAt: room.createdAt,
      updatedAt: Date.now(),
      expiresAt: room.expiresAt,
    });
    return jsonResponse({ success: true });
  }

  async removeChatRoom(code) {
    if (typeof code !== 'string' || !CHAT_ROOM_CODE_PATTERN.test(code)) {
      return jsonResponse({ error: 'That chat room code is not valid.' }, 400);
    }
    await this.ctx.storage.delete(`chatroom:${code}`);
    return jsonResponse({ success: true });
  }

  async handleChatAdmin(action, body) {
    const admins = await this.ctx.storage.list({ prefix: 'chat-admin:' });
    const adminCount = admins.size;
    const profileId = body.profileId;

    if (action === 'check') {
      return jsonResponse({
        isAdmin: PROFILE_ID_PATTERN.test(profileId || '') && admins.has(`chat-admin:${profileId}`),
      });
    }

    if (action === 'ban-check') {
      return jsonResponse({
        isBanned: PROFILE_ID_PATTERN.test(profileId || '') && Boolean(await this.ctx.storage.get(`chat-global-ban:${profileId}`)),
      });
    }

    if (action === 'ghost-ban-check') {
      return jsonResponse({
        isGhostBanned: PROFILE_ID_PATTERN.test(profileId || '')
          && !admins.has(`chat-admin:${profileId}`)
          && Boolean(await this.ctx.storage.get(`chat-global-ghost-ban:${profileId}`)),
      });
    }

    if (action === 'global-cooldown-check') {
      if (!PROFILE_ID_PATTERN.test(profileId || '')) {
        return jsonResponse({ error: 'A valid Arcade profile is required.' }, 400);
      }
      const key = `chat-global-cooldown:${profileId}`;
      const cooldown = await this.ctx.storage.get(key);
      if (cooldown && cooldown.until <= Date.now()) {
        await this.ctx.storage.delete(key);
        return jsonResponse({ cooldown: null });
      }
      return jsonResponse({ cooldown: cooldown || null });
    }

    if (action === 'status') {
      const currentAdmin = PROFILE_ID_PATTERN.test(profileId || '')
        ? admins.get(`chat-admin:${profileId}`)
        : null;
      const now = Date.now();
      if (currentAdmin) {
        await this.ctx.storage.put(`admin-heartbeat:${profileId}`, now);
      }
      const adminsOnline = currentAdmin ? await this.countOnlineAdmins(now) : undefined;
      const alerts = currentAdmin ? await this.getActiveAlerts(now) : undefined;
      return jsonResponse({
        initialized: adminCount > 0,
        isAdmin: Boolean(currentAdmin),
        isOwner: currentAdmin?.role === 'owner',
        maxAdmins: MAX_CHAT_ADMINS,
        ...(currentAdmin ? {
          admins: [...admins.values()],
          adminsOnline,
          alerts,
          globalBans: [...(await this.ctx.storage.list({ prefix: 'chat-global-ban:' })).values()],
          globalGhostBans: [...(await this.ctx.storage.list({ prefix: 'chat-global-ghost-ban:' })).values()],
          globalCooldowns: [...(await this.ctx.storage.list({ prefix: 'chat-global-cooldown:' })).values()]
            .filter((entry) => entry.until > now),
        } : {}),
      });
    }

    if (action === 'site-status') {
      return jsonResponse({
        initialized: adminCount > 0,
        admins: [...admins.values()],
        maxAdmins: MAX_CHAT_ADMINS,
      });
    }

    if (action === 'call') {
      const callerKey = PROFILE_ID_PATTERN.test(profileId || '')
        ? profileId
        : (typeof body.callerKey === 'string' && body.callerKey.trim().length > 0 && body.callerKey.length <= 64
          ? body.callerKey.trim()
          : '');
      if (!callerKey || typeof body.username !== 'string' || !body.username.trim()) {
        return jsonResponse({ error: 'A valid player profile is required to call an admin.' }, 400);
      }
      const now = Date.now();
      const cooldownKey = `call-admin-cd:${callerKey}`;
      const lastCalledAt = await this.ctx.storage.get(cooldownKey);
      if (lastCalledAt && now - lastCalledAt < CALL_ADMIN_COOLDOWN_MS) {
        const remainingSec = Math.ceil((CALL_ADMIN_COOLDOWN_MS - (now - lastCalledAt)) / 1000);
        const mins = Math.floor(remainingSec / 60);
        const secs = remainingSec % 60;
        const waitLabel = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
        return jsonResponse({
          error: `You can call an admin once every 5 minutes. Wait ${waitLabel} before calling again.`,
          cooldownUntil: lastCalledAt + CALL_ADMIN_COOLDOWN_MS,
        }, 429);
      }

      await this.ctx.storage.put(cooldownKey, now);
      const adminsOnline = await this.countOnlineAdmins(now);
      if (adminsOnline === 0) {
        return jsonResponse({
          success: true,
          adminsOnline: 0,
          cooldownUntil: now + CALL_ADMIN_COOLDOWN_MS,
        });
      }
      const alert = {
        id: crypto.randomUUID(),
        callerProfileId: PROFILE_ID_PATTERN.test(profileId || '') ? profileId : null,
        callerUsername: body.username.trim().slice(0, 24),
        roomCode: typeof body.roomCode === 'string' ? body.roomCode.slice(0, 12) : '',
        roomName: typeof body.roomName === 'string' ? body.roomName.trim().slice(0, 40) : '',
        source: typeof body.source === 'string' ? body.source.slice(0, 32) : 'chat',
        reason: typeof body.reason === 'string' ? body.reason.trim().slice(0, 240) : '',
        createdAt: now,
        adminsOnline,
      };
      const existingAlerts = await this.getActiveAlerts(now);
      const nextAlerts = [...existingAlerts, alert].slice(-20);
      await this.ctx.storage.put('chat-admin-alerts', nextAlerts);

      const payload = JSON.stringify({ type: 'admin-call', alert });
      for (const socket of this.getAdminSockets()) {
        try {
          socket.send(payload);
        } catch {
          // Ignore closed socket during broadcast
        }
      }

      return jsonResponse({
        success: true,
        adminsOnline,
        cooldownUntil: now + CALL_ADMIN_COOLDOWN_MS,
        alert,
      });
    }

    if (action === 'dismiss') {
      const currentAdmin = PROFILE_ID_PATTERN.test(profileId || '')
        ? admins.get(`chat-admin:${profileId}`)
        : null;
      if (!currentAdmin) {
        return jsonResponse({ error: 'Chat administrator access is required.' }, 403);
      }
      const alertId = typeof body.alertId === 'string' ? body.alertId : '';
      const alerts = await this.getActiveAlerts();
      const remaining = alertId ? alerts.filter((alert) => alert.id !== alertId) : [];
      await this.ctx.storage.put('chat-admin-alerts', remaining);
      const payload = JSON.stringify({ type: 'admin-alert-dismissed', alertId });
      for (const socket of this.getAdminSockets()) {
        try {
          socket.send(payload);
        } catch {
          // Ignore closed socket
        }
      }
      return jsonResponse({ success: true, alerts: remaining });
    }

    if (
      !['site-invite', 'site-revoke'].includes(action)
      && (!PROFILE_ID_PATTERN.test(profileId || '') || typeof body.username !== 'string')
    ) {
      return jsonResponse({ error: 'A valid Arcade profile is required.' }, 400);
    }

    if (action === 'bootstrap') {
      if (adminCount > 0) return jsonResponse({ error: 'Chat administration has already been initialized.' }, 409);
      await this.ctx.storage.put(`chat-admin:${profileId}`, {
        profileId,
        username: body.username,
        createdAt: Date.now(),
        grantedBy: 'site-owner',
        role: 'owner',
      });
      return jsonResponse({ success: true });
    }

    if (action === 'site-invite') {
      if (body.siteAdmin !== true) {
        return jsonResponse({ error: 'Site administrator authorization is required.' }, 403);
      }
      if (adminCount >= MAX_CHAT_ADMINS) {
        return jsonResponse({ error: 'The chat admin list is full.' }, 409);
      }
      const invitations = await this.ctx.storage.list({ prefix: 'chat-admin-invite:' });
      const now = Date.now();
      for (const key of invitations.keys()) await this.ctx.storage.delete(key);
      const code = randomInviteCode();
      const codeHash = await hashInviteCode(code);
      const expiresAt = now + CHAT_ADMIN_INVITE_TTL;
      await this.ctx.storage.put(`chat-admin-invite:${codeHash}`, {
        createdBy: 'site-admin',
        createdAt: now,
        expiresAt,
      });
      return jsonResponse({ code, expiresAt });
    }

    if (action === 'site-revoke') {
      if (body.siteAdmin !== true) {
        return jsonResponse({ error: 'Site administrator authorization is required.' }, 403);
      }
      const targetProfileId = body.targetProfileId;
      if (!PROFILE_ID_PATTERN.test(targetProfileId || '')) {
        return jsonResponse({ error: 'Choose a valid chat administrator to remove.' }, 400);
      }
      if (!admins.has(`chat-admin:${targetProfileId}`)) {
        return jsonResponse({ error: 'That profile is not a chat administrator.' }, 404);
      }
      if (adminCount <= 1) return jsonResponse({ error: 'At least one chat administrator must remain.' }, 409);
      await this.ctx.storage.delete(`chat-admin:${targetProfileId}`);
      return jsonResponse({ success: true });
    }

    if (action === 'redeem') {
      if (admins.has(`chat-admin:${profileId}`)) {
        return jsonResponse({ error: 'This profile is already a chat administrator.' }, 409);
      }
      if (adminCount >= MAX_CHAT_ADMINS) return jsonResponse({ error: 'The chat admin list is full.' }, 409);
      const code = typeof body.code === 'string' ? body.code.trim() : '';
      if (code.length < 20 || code.length > 64) return jsonResponse({ error: 'That admin invite code is not valid.' }, 400);
      const codeHash = await hashInviteCode(code);
      const inviteKey = `chat-admin-invite:${codeHash}`;
      const invite = await this.ctx.storage.get(inviteKey);
      if (!invite || invite.expiresAt <= Date.now()) {
        if (invite) await this.ctx.storage.delete(inviteKey);
        return jsonResponse({ error: 'That admin invite code is expired or has already been used.' }, 400);
      }
      await this.ctx.storage.put(`chat-admin:${profileId}`, {
        profileId,
        username: body.username,
        createdAt: Date.now(),
        grantedBy: invite.createdBy,
        role: 'admin',
      });
      await this.ctx.storage.delete(`chat-global-ghost-ban:${profileId}`);
      await this.ctx.storage.delete(inviteKey);
      return jsonResponse({ success: true });
    }

    const currentAdmin = admins.get(`chat-admin:${profileId}`);
    if (!currentAdmin) {
      return jsonResponse({ error: 'Chat administrator access is required.' }, 403);
    }

    if (action === 'list') {
      return jsonResponse({ admins: [...admins.values()] });
    }

    if (action === 'global-cooldowns') {
      const cooldowns = [...(await this.ctx.storage.list({ prefix: 'chat-global-cooldown:' })).values()]
        .filter((entry) => entry.until > Date.now());
      return jsonResponse({ cooldowns });
    }

    if (action === 'global-cooldown-set' || action === 'global-cooldown-clear') {
      const targetProfileId = body.targetProfileId;
      if (!PROFILE_ID_PATTERN.test(targetProfileId || '') || targetProfileId === profileId) {
        return jsonResponse({ error: 'Choose another valid Arcade profile.' }, 400);
      }
      const key = `chat-global-cooldown:${targetProfileId}`;
      if (action === 'global-cooldown-clear') {
        await this.ctx.storage.delete(key);
        return jsonResponse({ success: true });
      }
      if (
        !Number.isInteger(body.durationSec)
        || body.durationSec < 5
        || body.durationSec > MAX_MANUAL_COOLDOWN_SEC
        || typeof body.targetUsername !== 'string'
        || body.targetUsername.trim().length < 2
        || body.targetUsername.trim().length > 24
      ) {
        return jsonResponse({
          error: `Choose a valid member and a cooldown between 5 and ${MAX_MANUAL_COOLDOWN_SEC} seconds.`,
        }, 400);
      }
      await this.ctx.storage.put(key, {
        profileId: targetProfileId,
        username: body.targetUsername.trim(),
        until: Date.now() + body.durationSec * 1_000,
        kind: 'manual',
        byRole: 'admin',
        byUsername: body.username,
      });
      return jsonResponse({ success: true });
    }

    if (action === 'invite') {
      if (adminCount >= MAX_CHAT_ADMINS) {
        return jsonResponse({ error: 'The chat admin list is full.' }, 409);
      }
      const invitations = await this.ctx.storage.list({ prefix: 'chat-admin-invite:' });
      const now = Date.now();
      for (const key of invitations.keys()) await this.ctx.storage.delete(key);
      const code = randomInviteCode();
      const codeHash = await hashInviteCode(code);
      const expiresAt = now + CHAT_ADMIN_INVITE_TTL;
      await this.ctx.storage.put(`chat-admin-invite:${codeHash}`, {
        createdBy: profileId,
        createdAt: now,
        expiresAt,
      });
      return jsonResponse({ code, expiresAt });
    }

    if (action === 'revoke') {
      const targetProfileId = body.targetProfileId;
      if (!PROFILE_ID_PATTERN.test(targetProfileId || '') || targetProfileId === profileId) {
        return jsonResponse({ error: 'Choose another valid chat administrator to remove.' }, 400);
      }
      if (!admins.has(`chat-admin:${targetProfileId}`)) {
        return jsonResponse({ error: 'That profile is not a chat administrator.' }, 404);
      }
      if (adminCount <= 1) return jsonResponse({ error: 'At least one chat administrator must remain.' }, 409);
      await this.ctx.storage.delete(`chat-admin:${targetProfileId}`);
      return jsonResponse({ success: true });
    }

    if (action === 'global-ban' || action === 'global-unban') {
      const targetProfileId = body.targetProfileId;
      if (
        !PROFILE_ID_PATTERN.test(targetProfileId || '')
        || (action === 'global-ban' && targetProfileId === profileId)
      ) {
        return jsonResponse({ error: 'Choose another valid Arcade profile.' }, 400);
      }
      const key = `chat-global-ban:${targetProfileId}`;
      if (action === 'global-unban') {
        await this.ctx.storage.delete(key);
        return jsonResponse({ success: true });
      }
      if (typeof body.targetUsername !== 'string' || body.targetUsername.trim().length < 2 || body.targetUsername.trim().length > 18) {
        return jsonResponse({ error: 'Choose a valid Arcade profile to ban.' }, 400);
      }
      await this.ctx.storage.put(key, {
        profileId: targetProfileId,
        username: body.targetUsername.trim(),
        bannedAt: Date.now(),
        bannedBy: profileId,
      });
      return jsonResponse({ success: true });
    }

    if (action === 'global-ghost-ban' || action === 'global-ghost-unban') {
      const targetProfileId = body.targetProfileId;
      if (!PROFILE_ID_PATTERN.test(targetProfileId || '') || targetProfileId === profileId) {
        return jsonResponse({ error: 'Choose another valid Arcade profile.' }, 400);
      }
      if (action === 'global-ghost-ban' && admins.has(`chat-admin:${targetProfileId}`)) {
        return jsonResponse({ error: 'Chat administrators cannot be ghost-banned.' }, 409);
      }

      const key = `chat-global-ghost-ban:${targetProfileId}`;
      if (action === 'global-ghost-unban') {
        await this.ctx.storage.delete(key);
        return jsonResponse({ success: true });
      }
      if (typeof body.targetUsername !== 'string' || body.targetUsername.trim().length < 2 || body.targetUsername.trim().length > 18) {
        return jsonResponse({ error: 'Choose a valid Arcade profile to ghost-ban.' }, 400);
      }
      await this.ctx.storage.put(key, {
        profileId: targetProfileId,
        username: body.targetUsername.trim(),
        bannedAt: Date.now(),
        bannedBy: profileId,
      });
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: 'Choose a supported chat admin action.' }, 400);
  }

  async updateScore(body) {
    if (
      typeof body.profileId !== 'string'
      || !GAMES.has(body.game)
      || typeof body.username !== 'string'
      || !Number.isFinite(body.score)
      || body.score < 0
      || body.score > 1_000_000_000
    ) {
      return jsonResponse({ error: 'That leaderboard score is not valid.' }, 400);
    }

    const bestKey = `best:${body.game}:${body.profileId}`;
    const previous = await this.ctx.storage.get(bestKey);
    const score = body.game === 'tictactoe'
      ? (previous?.score || 0) + 1
      : Math.floor(body.score);
    if (body.game !== 'tictactoe' && previous && previous.score >= score) {
      return jsonResponse({ success: true, updated: false });
    }

    const entry = {
      profileId: body.profileId,
      username: body.username,
      game: body.game,
      score,
      updatedAt: Date.now(),
    };
    await this.ctx.storage.put(bestKey, entry);
    const leaderboardKey = `leaderboard:${body.game}`;
    const entries = await this.ctx.storage.get(leaderboardKey) || [];
    const index = entries.findIndex((candidate) => candidate.profileId === body.profileId);
    if (index >= 0) entries[index] = entry;
    else entries.push(entry);
    entries.sort((first, second) => second.score - first.score || first.updatedAt - second.updatedAt);
    await this.ctx.storage.put(leaderboardKey, entries.slice(0, 100));
    return jsonResponse({ success: true, updated: true });
  }

  async webSocketMessage(socket, message) {
    let payload;
    try {
      payload = JSON.parse(typeof message === 'string' ? message : new TextDecoder().decode(message));
    } catch {
      return;
    }
    const attachment = socket.deserializeAttachment?.();
    if (!attachment?.profileId) return;
    const admins = await this.ctx.storage.list({ prefix: 'chat-admin:' });
    if (!admins.has(`chat-admin:${attachment.profileId}`)) {
      socket.close(4003, 'Chat administrator access revoked.');
      return;
    }
    const now = Date.now();
    await this.ctx.storage.put(`admin-heartbeat:${attachment.profileId}`, now);
    if (payload?.type === 'ping') {
      socket.send(JSON.stringify({ type: 'pong', adminsOnline: await this.countOnlineAdmins(now) }));
    } else if (payload?.type === 'dismiss') {
      await this.handleChatAdmin('dismiss', {
        profileId: attachment.profileId,
        username: attachment.username,
        alertId: payload.alertId,
      });
    }
  }

  async webSocketClose(socket, code, reason) {
    if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) {
      socket.close(code, reason);
    } else {
      socket.close();
    }
  }
}
