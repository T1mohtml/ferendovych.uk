const SESSION_TTL = 30 * 24 * 60 * 60 * 1000;
const ROOM_TTL = 24 * 60 * 60 * 1000;
const MAX_PLAYERS = 10;
const MIN_TERRITORY_DIMENSION = 100;
const MAX_TERRITORY_DIMENSION = 500;
const GAMES = new Set(['tictactoe', 'territory', 'snake', 'tetris', 'space', 'runner', 'pulse', 'voxel-shooter']);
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
    && Number.isFinite(room.createdAt)
    && Number.isFinite(room.expiresAt);
}

export class ArcadeDirectory {
  constructor(ctx) {
    this.ctx = ctx;
  }

  async fetch(request) {
    const url = new URL(request.url);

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

    if (request.method !== 'POST') return jsonResponse({ error: 'Not found.' }, 404);

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'Send a valid request.' }, 400);
    }

    if (url.pathname === '/guest') return this.createGuest(body);
    if (url.pathname === '/register') return this.register(body);
    if (url.pathname === '/login') return this.login(body);
    if (url.pathname === '/resolve') return this.resolveSession(body.sessionToken);
    if (url.pathname === '/logout') return this.logout(body.sessionToken);
    if (url.pathname === '/room') return this.upsertRoom(body);
    if (url.pathname === '/room/remove') return this.removeRoom(body.code);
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
}
