var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// src/directory.js
var SESSION_TTL = 30 * 24 * 60 * 60 * 1e3;
var ROOM_TTL = 24 * 60 * 60 * 1e3;
var MAX_PLAYERS = 10;
var MIN_TERRITORY_DIMENSION = 100;
var MAX_TERRITORY_DIMENSION = 500;
var MAX_CHAT_ADMINS = 2;
var CHAT_ROOM_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{7}$/;
var PROFILE_ID_PATTERN = /^[0-9a-f-]{36}$/i;
var CHAT_ADMIN_INVITE_TTL = 24 * 60 * 60 * 1e3;
var CALL_ADMIN_COOLDOWN_MS = 5 * 60 * 1e3;
var ADMIN_ALERT_TTL_MS = 30 * 60 * 1e3;
var ADMIN_HEARTBEAT_TTL_MS = 45 * 1e3;
var MAX_MANUAL_COOLDOWN_SEC = 3600;
var GAMES = /* @__PURE__ */ new Set([
  "tictactoe",
  "territory",
  "snake",
  "tetris",
  "space",
  "runner",
  "pulse",
  "voxel-shooter",
  "coinflip",
  "space-tap",
  "click-speed",
  "cup-hide"
]);
var encoder = new TextEncoder();
function jsonResponse(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}
__name(jsonResponse, "jsonResponse");
function validUsername(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{3,18}$/.test(value);
}
__name(validUsername, "validUsername");
function validGuestName(value) {
  return typeof value === "string" && /^[a-zA-Z0-9 _-]{2,18}$/.test(value.trim());
}
__name(validGuestName, "validGuestName");
function safeProfile(profile) {
  return {
    id: profile.id,
    username: profile.username,
    kind: profile.kind,
    createdAt: profile.createdAt
  };
}
__name(safeProfile, "safeProfile");
function toHex(bytes) {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
__name(toHex, "toHex");
function fromHex(value) {
  return Uint8Array.from(value.match(/.{2}/g) || [], (byte) => Number.parseInt(byte, 16));
}
__name(fromHex, "fromHex");
async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const derived = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    salt,
    iterations: 1e5,
    hash: "SHA-256"
  }, key, 256);
  return new Uint8Array(derived);
}
__name(passwordHash, "passwordHash");
function equalBytes(first, second) {
  if (first.length !== second.length) return false;
  let difference = 0;
  for (let index = 0; index < first.length; index += 1) difference |= first[index] ^ second[index];
  return difference === 0;
}
__name(equalBytes, "equalBytes");
function randomInviteCode() {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
__name(randomInviteCode, "randomInviteCode");
async function hashInviteCode(code) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(code));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
__name(hashInviteCode, "hashInviteCode");
function validRoom(room) {
  return room && /^[A-HJ-NP-Z2-9]{7}$/.test(room.code) && GAMES.has(room.game) && typeof room.name === "string" && room.name.length >= 2 && room.name.length <= 32 && typeof room.owner === "string" && Number.isInteger(room.playerCount) && room.playerCount >= 0 && room.playerCount <= MAX_PLAYERS && Number.isInteger(room.onlineCount) && room.onlineCount >= 0 && room.onlineCount <= room.playerCount && Number.isInteger(room.maxPlayers) && room.maxPlayers >= 2 && room.maxPlayers <= MAX_PLAYERS && (room.game !== "territory" || Number.isInteger(room.mapWidth) && room.mapWidth >= MIN_TERRITORY_DIMENSION && room.mapWidth <= MAX_TERRITORY_DIMENSION && Number.isInteger(room.mapHeight) && room.mapHeight >= MIN_TERRITORY_DIMENSION && room.mapHeight <= MAX_TERRITORY_DIMENSION) && (room.game !== "coinflip" || Number.isInteger(room.targetScore) && room.targetScore >= 1 && room.targetScore <= 100) && (room.game !== "cup-hide" || Number.isInteger(room.rounds) && room.rounds >= 1 && room.rounds <= 20 && ["1v1", "2v2"].includes(room.matchType)) && (!["space-tap", "click-speed"].includes(room.game) || Number.isInteger(room.durationSec) && room.durationSec >= 5 && room.durationSec <= 30) && Number.isFinite(room.createdAt) && Number.isFinite(room.expiresAt);
}
__name(validRoom, "validRoom");
var ArcadeDirectory = class {
  static {
    __name(this, "ArcadeDirectory");
  }
  constructor(ctx) {
    this.ctx = ctx;
  }
  getAdminSockets() {
    return typeof this.ctx.getWebSockets === "function" ? this.ctx.getWebSockets().filter((socket) => socket.readyState === 1) : [];
  }
  async countOnlineAdmins(now = Date.now()) {
    const connectedIds = /* @__PURE__ */ new Set();
    for (const socket of this.getAdminSockets()) {
      const attachment = socket.deserializeAttachment?.();
      if (attachment?.profileId) connectedIds.add(attachment.profileId);
    }
    const heartbeats = await this.ctx.storage.list({ prefix: "admin-heartbeat:" });
    for (const [key, lastSeen] of heartbeats) {
      if (now - lastSeen <= ADMIN_HEARTBEAT_TTL_MS) {
        connectedIds.add(key.slice("admin-heartbeat:".length));
      } else {
        await this.ctx.storage.delete(key);
      }
    }
    return connectedIds.size;
  }
  async getActiveAlerts(now = Date.now()) {
    const alerts = await this.ctx.storage.get("chat-admin-alerts") || [];
    const active = alerts.filter((alert) => now - alert.createdAt <= ADMIN_ALERT_TTL_MS);
    if (active.length !== alerts.length) {
      await this.ctx.storage.put("chat-admin-alerts", active);
    }
    return active;
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/chat/admin/ws") {
      if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
        return jsonResponse({ error: "A WebSocket connection is required." }, 426);
      }
      const profileId = url.searchParams.get("profileId") || "";
      const username = url.searchParams.get("username") || "Admin";
      const admins = await this.ctx.storage.list({ prefix: "chat-admin:" });
      if (!PROFILE_ID_PATTERN.test(profileId) || !admins.has(`chat-admin:${profileId}`)) {
        return jsonResponse({ error: "Chat administrator access is required." }, 403);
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
      server.send(JSON.stringify({ type: "admin-init", alerts, adminsOnline }));
      return new Response(null, { status: 101, webSocket: client });
    }
    if (request.method === "GET" && url.pathname === "/chat/rooms") {
      const entries = await this.ctx.storage.list({ prefix: "chatroom:" });
      const now = Date.now();
      const rooms = [...entries.values()].filter((room) => room.visibility === "public" && room.expiresAt > now).sort((first, second) => second.updatedAt - first.updatedAt).slice(0, 100).map((room) => ({
        code: room.code,
        name: room.name,
        owner: room.owner,
        visibility: room.visibility,
        onlineCount: room.onlineCount,
        createdAt: room.createdAt,
        updatedAt: room.updatedAt,
        expiresAt: room.expiresAt
      }));
      return jsonResponse({ rooms });
    }
    if (request.method === "GET" && url.pathname === "/chat/room") {
      const code = url.searchParams.get("code")?.toUpperCase() || "";
      if (!CHAT_ROOM_CODE_PATTERN.test(code)) return jsonResponse({ error: "That chat code is not valid." }, 400);
      const room = await this.ctx.storage.get(`chatroom:${code}`);
      if (!room || room.expiresAt <= Date.now()) return jsonResponse({ error: "Chat room not found." }, 404);
      return jsonResponse({ room });
    }
    if (request.method === "GET" && url.pathname === "/rooms") {
      const requestedGame = url.searchParams.get("game");
      if (requestedGame && !GAMES.has(requestedGame)) {
        return jsonResponse({ error: "Choose a supported game." }, 400);
      }
      const entries = await this.ctx.storage.list({ prefix: "room:" });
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
    if (request.method === "GET" && url.pathname === "/leaderboard") {
      const game = url.searchParams.get("game");
      if (!GAMES.has(game)) return jsonResponse({ error: "Choose a supported game." }, 400);
      return jsonResponse({ entries: await this.ctx.storage.get(`leaderboard:${game}`) || [] });
    }
    if (request.method === "GET" && url.pathname === "/arcade/catalog") {
      return jsonResponse({
        catalog: await this.ctx.storage.get("arcade-catalog") || null,
        d1Migrated: await this.ctx.storage.get("arcade-catalog-d1-migrated") === true
      });
    }
    if (request.method === "GET" && url.pathname === "/arcade/pin-bypass") {
      return jsonResponse({
        disabled: await this.ctx.storage.get("arcade-pin-disabled") === true
      });
    }
    if (request.method !== "POST") return jsonResponse({ error: "Not found." }, 404);
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: "Send a valid request." }, 400);
    }
    if (url.pathname === "/arcade/catalog") {
      if (!Array.isArray(body.catalog) || typeof body.d1Migrated !== "boolean") {
        return jsonResponse({ error: "Send a valid Arcade catalog state." }, 400);
      }
      await this.ctx.storage.put("arcade-catalog", body.catalog);
      await this.ctx.storage.put("arcade-catalog-d1-migrated", body.d1Migrated);
      return jsonResponse({ catalog: body.catalog, d1Migrated: body.d1Migrated });
    }
    if (url.pathname === "/arcade/pin-bypass") {
      if (typeof body.disabled !== "boolean") {
        return jsonResponse({ error: "Choose whether the Arcade PIN should be disabled." }, 400);
      }
      await this.ctx.storage.put("arcade-pin-disabled", body.disabled);
      return jsonResponse({ disabled: body.disabled });
    }
    if (url.pathname === "/guest") return this.createGuest(body);
    if (url.pathname === "/register") return this.register(body);
    if (url.pathname === "/login") return this.login(body);
    if (url.pathname === "/resolve") return this.resolveSession(body.sessionToken);
    if (url.pathname === "/logout") return this.logout(body.sessionToken);
    if (url.pathname === "/room") return this.upsertRoom(body);
    if (url.pathname === "/room/remove") return this.removeRoom(body.code);
    if (url.pathname === "/chat/room") return this.upsertChatRoom(body);
    if (url.pathname === "/chat/room/remove") return this.removeChatRoom(body.code);
    if (url.pathname.startsWith("/chat/admin/")) {
      return this.handleChatAdmin(url.pathname.slice("/chat/admin/".length), body);
    }
    if (url.pathname === "/score") return this.updateScore(body);
    return jsonResponse({ error: "Not found." }, 404);
  }
  async createGuest(body) {
    if (typeof body.guestId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.guestId) || !validGuestName(body.username)) {
      return jsonResponse({ error: "Choose a nickname between 2 and 18 letters, numbers, spaces, _ or -." }, 400);
    }
    const guestKey = `guest:${body.guestId.toLowerCase()}`;
    let profileId = await this.ctx.storage.get(guestKey);
    let profile = profileId ? await this.ctx.storage.get(`profile:${profileId}`) : null;
    if (!profile) {
      profile = {
        id: crypto.randomUUID(),
        username: body.username.trim(),
        kind: "guest",
        createdAt: Date.now()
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
    if (!validUsername(body.username) || typeof body.password !== "string" || body.password.length < 8 || body.password.length > 128) {
      return jsonResponse({ error: "Use a 3\u201318 character username and a password of at least 8 characters." }, 400);
    }
    const normalized = body.username.toLowerCase();
    const accountKey = `account:${normalized}`;
    if (await this.ctx.storage.get(accountKey)) {
      return jsonResponse({ error: "That username is already taken." }, 409);
    }
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const profile = {
      id: crypto.randomUUID(),
      username: body.username,
      kind: "account",
      createdAt: Date.now(),
      salt: toHex(salt),
      passwordHash: toHex(await passwordHash(body.password, salt))
    };
    await this.ctx.storage.put(accountKey, profile.id);
    await this.ctx.storage.put(`profile:${profile.id}`, profile);
    await this.ctx.storage.delete(`login-fail:${normalized}`);
    return this.createSession(profile);
  }
  async login(body) {
    if (!validUsername(body.username) || typeof body.password !== "string" || body.password.length > 128) {
      return jsonResponse({ error: "Enter a valid username and password." }, 400);
    }
    const normalized = body.username.toLowerCase();
    const failureKey = `login-fail:${normalized}`;
    const now = Date.now();
    const failures = await this.ctx.storage.get(failureKey);
    if (failures && failures.until > now && failures.count >= 5) {
      return jsonResponse({ error: "Too many sign-in attempts. Try again in 15 minutes." }, 429);
    }
    const profileId = await this.ctx.storage.get(`account:${normalized}`);
    const profile = profileId ? await this.ctx.storage.get(`profile:${profileId}`) : null;
    const salt = profile?.salt ? fromHex(profile.salt) : new Uint8Array(16);
    const candidate = await passwordHash(body.password, salt);
    const matches = profile?.passwordHash ? equalBytes(candidate, fromHex(profile.passwordHash)) : false;
    if (!matches) {
      const next = failures && failures.until > now ? { count: failures.count + 1, until: failures.until } : { count: 1, until: now + 15 * 60 * 1e3 };
      await this.ctx.storage.put(failureKey, next);
      return jsonResponse({ error: "Username or password is incorrect." }, 401);
    }
    await this.ctx.storage.delete(failureKey);
    return this.createSession(profile);
  }
  async createSession(profile) {
    const sessionToken = crypto.randomUUID();
    await this.ctx.storage.put(`session:${sessionToken}`, {
      profileId: profile.id,
      expiresAt: Date.now() + SESSION_TTL
    });
    return jsonResponse({ sessionToken, user: safeProfile(profile) });
  }
  async resolveSession(sessionToken) {
    if (typeof sessionToken !== "string" || !/^[0-9a-f-]{36}$/i.test(sessionToken)) {
      return jsonResponse({ error: "Sign in to continue." }, 401);
    }
    const key = `session:${sessionToken}`;
    const session = await this.ctx.storage.get(key);
    if (!session || session.expiresAt <= Date.now()) {
      if (session) await this.ctx.storage.delete(key);
      return jsonResponse({ error: "Your session expired. Sign in again." }, 401);
    }
    const profile = await this.ctx.storage.get(`profile:${session.profileId}`);
    if (!profile) return jsonResponse({ error: "That profile is no longer available." }, 401);
    return jsonResponse({ user: safeProfile(profile) });
  }
  async logout(sessionToken) {
    if (typeof sessionToken === "string" && /^[0-9a-f-]{36}$/i.test(sessionToken)) {
      await this.ctx.storage.delete(`session:${sessionToken}`);
    }
    return jsonResponse({ success: true });
  }
  async upsertRoom(room) {
    if (!validRoom(room)) return jsonResponse({ error: "That room listing is not valid." }, 400);
    if (room.visibility !== "public" || room.onlineCount === 0) {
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
      mode: room.mode === "teams" ? "teams" : "ffa",
      teamCount: room.mode === "teams" ? room.teamCount : 0,
      owner: room.owner,
      playerCount: room.playerCount,
      onlineCount: room.onlineCount,
      maxPlayers: room.maxPlayers,
      createdAt: room.createdAt,
      updatedAt: Date.now(),
      expiresAt: Math.min(room.expiresAt, Date.now() + ROOM_TTL)
    });
    return jsonResponse({ success: true });
  }
  async removeRoom(code) {
    if (typeof code !== "string" || !/^[A-HJ-NP-Z2-9]{7}$/.test(code)) {
      return jsonResponse({ error: "That room code is not valid." }, 400);
    }
    await this.ctx.storage.delete(`room:${code}`);
    return jsonResponse({ success: true });
  }
  async upsertChatRoom(room) {
    if (!room || !CHAT_ROOM_CODE_PATTERN.test(room.code) || typeof room.name !== "string" || room.name.length < 2 || room.name.length > 32 || !PROFILE_ID_PATTERN.test(room.ownerId) || typeof room.owner !== "string" || !["public", "private"].includes(room.visibility) || !Number.isInteger(room.onlineCount) || room.onlineCount < 0 || !Number.isFinite(room.createdAt) || !Number.isFinite(room.expiresAt)) {
      return jsonResponse({ error: "That chat room listing is not valid." }, 400);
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
      expiresAt: room.expiresAt
    });
    return jsonResponse({ success: true });
  }
  async removeChatRoom(code) {
    if (typeof code !== "string" || !CHAT_ROOM_CODE_PATTERN.test(code)) {
      return jsonResponse({ error: "That chat room code is not valid." }, 400);
    }
    await this.ctx.storage.delete(`chatroom:${code}`);
    return jsonResponse({ success: true });
  }
  async handleChatAdmin(action, body) {
    const admins = await this.ctx.storage.list({ prefix: "chat-admin:" });
    const adminCount = admins.size;
    const profileId = body.profileId;
    if (action === "check") {
      return jsonResponse({
        isAdmin: PROFILE_ID_PATTERN.test(profileId || "") && admins.has(`chat-admin:${profileId}`)
      });
    }
    if (action === "ban-check") {
      return jsonResponse({
        isBanned: PROFILE_ID_PATTERN.test(profileId || "") && Boolean(await this.ctx.storage.get(`chat-global-ban:${profileId}`))
      });
    }
    if (action === "ghost-ban-check") {
      return jsonResponse({
        isGhostBanned: PROFILE_ID_PATTERN.test(profileId || "") && !admins.has(`chat-admin:${profileId}`) && Boolean(await this.ctx.storage.get(`chat-global-ghost-ban:${profileId}`))
      });
    }
    if (action === "global-cooldown-check") {
      if (!PROFILE_ID_PATTERN.test(profileId || "")) {
        return jsonResponse({ error: "A valid Arcade profile is required." }, 400);
      }
      const key = `chat-global-cooldown:${profileId}`;
      const cooldown = await this.ctx.storage.get(key);
      if (cooldown && cooldown.until <= Date.now()) {
        await this.ctx.storage.delete(key);
        return jsonResponse({ cooldown: null });
      }
      return jsonResponse({ cooldown: cooldown || null });
    }
    if (action === "status") {
      const currentAdmin2 = PROFILE_ID_PATTERN.test(profileId || "") ? admins.get(`chat-admin:${profileId}`) : null;
      const now = Date.now();
      if (currentAdmin2) {
        await this.ctx.storage.put(`admin-heartbeat:${profileId}`, now);
      }
      const adminsOnline = currentAdmin2 ? await this.countOnlineAdmins(now) : void 0;
      const alerts = currentAdmin2 ? await this.getActiveAlerts(now) : void 0;
      return jsonResponse({
        initialized: adminCount > 0,
        isAdmin: Boolean(currentAdmin2),
        isOwner: currentAdmin2?.role === "owner",
        maxAdmins: MAX_CHAT_ADMINS,
        ...currentAdmin2 ? {
          admins: [...admins.values()],
          adminsOnline,
          alerts,
          globalBans: [...(await this.ctx.storage.list({ prefix: "chat-global-ban:" })).values()],
          globalGhostBans: [...(await this.ctx.storage.list({ prefix: "chat-global-ghost-ban:" })).values()],
          globalCooldowns: [...(await this.ctx.storage.list({ prefix: "chat-global-cooldown:" })).values()].filter((entry) => entry.until > now)
        } : {}
      });
    }
    if (action === "site-status") {
      return jsonResponse({
        initialized: adminCount > 0,
        admins: [...admins.values()],
        maxAdmins: MAX_CHAT_ADMINS
      });
    }
    if (action === "call") {
      const callerKey = PROFILE_ID_PATTERN.test(profileId || "") ? profileId : typeof body.callerKey === "string" && body.callerKey.trim().length > 0 && body.callerKey.length <= 64 ? body.callerKey.trim() : "";
      if (!callerKey || typeof body.username !== "string" || !body.username.trim()) {
        return jsonResponse({ error: "A valid player profile is required to call an admin." }, 400);
      }
      const now = Date.now();
      const cooldownKey = `call-admin-cd:${callerKey}`;
      const lastCalledAt = await this.ctx.storage.get(cooldownKey);
      if (lastCalledAt && now - lastCalledAt < CALL_ADMIN_COOLDOWN_MS) {
        const remainingSec = Math.ceil((CALL_ADMIN_COOLDOWN_MS - (now - lastCalledAt)) / 1e3);
        const mins = Math.floor(remainingSec / 60);
        const secs = remainingSec % 60;
        const waitLabel = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
        return jsonResponse({
          error: `You can call an admin once every 5 minutes. Wait ${waitLabel} before calling again.`,
          cooldownUntil: lastCalledAt + CALL_ADMIN_COOLDOWN_MS
        }, 429);
      }
      await this.ctx.storage.put(cooldownKey, now);
      const adminsOnline = await this.countOnlineAdmins(now);
      if (adminsOnline === 0) {
        return jsonResponse({
          success: true,
          adminsOnline: 0,
          cooldownUntil: now + CALL_ADMIN_COOLDOWN_MS
        });
      }
      const alert = {
        id: crypto.randomUUID(),
        callerProfileId: PROFILE_ID_PATTERN.test(profileId || "") ? profileId : null,
        callerUsername: body.username.trim().slice(0, 24),
        roomCode: typeof body.roomCode === "string" ? body.roomCode.slice(0, 12) : "",
        roomName: typeof body.roomName === "string" ? body.roomName.trim().slice(0, 40) : "",
        source: typeof body.source === "string" ? body.source.slice(0, 32) : "chat",
        reason: typeof body.reason === "string" ? body.reason.trim().slice(0, 240) : "",
        createdAt: now,
        adminsOnline
      };
      const existingAlerts = await this.getActiveAlerts(now);
      const nextAlerts = [...existingAlerts, alert].slice(-20);
      await this.ctx.storage.put("chat-admin-alerts", nextAlerts);
      const payload = JSON.stringify({ type: "admin-call", alert });
      for (const socket of this.getAdminSockets()) {
        try {
          socket.send(payload);
        } catch {
        }
      }
      return jsonResponse({
        success: true,
        adminsOnline,
        cooldownUntil: now + CALL_ADMIN_COOLDOWN_MS,
        alert
      });
    }
    if (action === "dismiss") {
      const currentAdmin2 = PROFILE_ID_PATTERN.test(profileId || "") ? admins.get(`chat-admin:${profileId}`) : null;
      if (!currentAdmin2) {
        return jsonResponse({ error: "Chat administrator access is required." }, 403);
      }
      const alertId = typeof body.alertId === "string" ? body.alertId : "";
      const alerts = await this.getActiveAlerts();
      const remaining = alertId ? alerts.filter((alert) => alert.id !== alertId) : [];
      await this.ctx.storage.put("chat-admin-alerts", remaining);
      const payload = JSON.stringify({ type: "admin-alert-dismissed", alertId });
      for (const socket of this.getAdminSockets()) {
        try {
          socket.send(payload);
        } catch {
        }
      }
      return jsonResponse({ success: true, alerts: remaining });
    }
    if (!["site-invite", "site-revoke"].includes(action) && (!PROFILE_ID_PATTERN.test(profileId || "") || typeof body.username !== "string")) {
      return jsonResponse({ error: "A valid Arcade profile is required." }, 400);
    }
    if (action === "bootstrap") {
      if (adminCount > 0) return jsonResponse({ error: "Chat administration has already been initialized." }, 409);
      await this.ctx.storage.put(`chat-admin:${profileId}`, {
        profileId,
        username: body.username,
        createdAt: Date.now(),
        grantedBy: "site-owner",
        role: "owner"
      });
      return jsonResponse({ success: true });
    }
    if (action === "site-invite") {
      if (body.siteAdmin !== true) {
        return jsonResponse({ error: "Site administrator authorization is required." }, 403);
      }
      if (adminCount >= MAX_CHAT_ADMINS) {
        return jsonResponse({ error: "The chat admin list is full." }, 409);
      }
      const invitations = await this.ctx.storage.list({ prefix: "chat-admin-invite:" });
      const now = Date.now();
      for (const key of invitations.keys()) await this.ctx.storage.delete(key);
      const code = randomInviteCode();
      const codeHash = await hashInviteCode(code);
      const expiresAt = now + CHAT_ADMIN_INVITE_TTL;
      await this.ctx.storage.put(`chat-admin-invite:${codeHash}`, {
        createdBy: "site-admin",
        createdAt: now,
        expiresAt
      });
      return jsonResponse({ code, expiresAt });
    }
    if (action === "site-revoke") {
      if (body.siteAdmin !== true) {
        return jsonResponse({ error: "Site administrator authorization is required." }, 403);
      }
      const targetProfileId = body.targetProfileId;
      if (!PROFILE_ID_PATTERN.test(targetProfileId || "")) {
        return jsonResponse({ error: "Choose a valid chat administrator to remove." }, 400);
      }
      if (!admins.has(`chat-admin:${targetProfileId}`)) {
        return jsonResponse({ error: "That profile is not a chat administrator." }, 404);
      }
      if (adminCount <= 1) return jsonResponse({ error: "At least one chat administrator must remain." }, 409);
      await this.ctx.storage.delete(`chat-admin:${targetProfileId}`);
      return jsonResponse({ success: true });
    }
    if (action === "redeem") {
      if (admins.has(`chat-admin:${profileId}`)) {
        return jsonResponse({ error: "This profile is already a chat administrator." }, 409);
      }
      if (adminCount >= MAX_CHAT_ADMINS) return jsonResponse({ error: "The chat admin list is full." }, 409);
      const code = typeof body.code === "string" ? body.code.trim() : "";
      if (code.length < 20 || code.length > 64) return jsonResponse({ error: "That admin invite code is not valid." }, 400);
      const codeHash = await hashInviteCode(code);
      const inviteKey = `chat-admin-invite:${codeHash}`;
      const invite = await this.ctx.storage.get(inviteKey);
      if (!invite || invite.expiresAt <= Date.now()) {
        if (invite) await this.ctx.storage.delete(inviteKey);
        return jsonResponse({ error: "That admin invite code is expired or has already been used." }, 400);
      }
      await this.ctx.storage.put(`chat-admin:${profileId}`, {
        profileId,
        username: body.username,
        createdAt: Date.now(),
        grantedBy: invite.createdBy,
        role: "admin"
      });
      await this.ctx.storage.delete(`chat-global-ghost-ban:${profileId}`);
      await this.ctx.storage.delete(inviteKey);
      return jsonResponse({ success: true });
    }
    const currentAdmin = admins.get(`chat-admin:${profileId}`);
    if (!currentAdmin) {
      return jsonResponse({ error: "Chat administrator access is required." }, 403);
    }
    if (action === "list") {
      return jsonResponse({ admins: [...admins.values()] });
    }
    if (action === "global-cooldowns") {
      const cooldowns = [...(await this.ctx.storage.list({ prefix: "chat-global-cooldown:" })).values()].filter((entry) => entry.until > Date.now());
      return jsonResponse({ cooldowns });
    }
    if (action === "global-cooldown-set" || action === "global-cooldown-clear") {
      const targetProfileId = body.targetProfileId;
      if (!PROFILE_ID_PATTERN.test(targetProfileId || "") || targetProfileId === profileId) {
        return jsonResponse({ error: "Choose another valid Arcade profile." }, 400);
      }
      const key = `chat-global-cooldown:${targetProfileId}`;
      if (action === "global-cooldown-clear") {
        await this.ctx.storage.delete(key);
        return jsonResponse({ success: true });
      }
      if (!Number.isInteger(body.durationSec) || body.durationSec < 5 || body.durationSec > MAX_MANUAL_COOLDOWN_SEC || typeof body.targetUsername !== "string" || body.targetUsername.trim().length < 2 || body.targetUsername.trim().length > 24) {
        return jsonResponse({
          error: `Choose a valid member and a cooldown between 5 and ${MAX_MANUAL_COOLDOWN_SEC} seconds.`
        }, 400);
      }
      await this.ctx.storage.put(key, {
        profileId: targetProfileId,
        username: body.targetUsername.trim(),
        until: Date.now() + body.durationSec * 1e3,
        kind: "manual",
        byRole: "admin",
        byUsername: body.username
      });
      return jsonResponse({ success: true });
    }
    if (action === "invite") {
      if (adminCount >= MAX_CHAT_ADMINS) {
        return jsonResponse({ error: "The chat admin list is full." }, 409);
      }
      const invitations = await this.ctx.storage.list({ prefix: "chat-admin-invite:" });
      const now = Date.now();
      for (const key of invitations.keys()) await this.ctx.storage.delete(key);
      const code = randomInviteCode();
      const codeHash = await hashInviteCode(code);
      const expiresAt = now + CHAT_ADMIN_INVITE_TTL;
      await this.ctx.storage.put(`chat-admin-invite:${codeHash}`, {
        createdBy: profileId,
        createdAt: now,
        expiresAt
      });
      return jsonResponse({ code, expiresAt });
    }
    if (action === "revoke") {
      const targetProfileId = body.targetProfileId;
      if (!PROFILE_ID_PATTERN.test(targetProfileId || "") || targetProfileId === profileId) {
        return jsonResponse({ error: "Choose another valid chat administrator to remove." }, 400);
      }
      if (!admins.has(`chat-admin:${targetProfileId}`)) {
        return jsonResponse({ error: "That profile is not a chat administrator." }, 404);
      }
      if (adminCount <= 1) return jsonResponse({ error: "At least one chat administrator must remain." }, 409);
      await this.ctx.storage.delete(`chat-admin:${targetProfileId}`);
      return jsonResponse({ success: true });
    }
    if (action === "global-ban" || action === "global-unban") {
      const targetProfileId = body.targetProfileId;
      if (!PROFILE_ID_PATTERN.test(targetProfileId || "") || action === "global-ban" && targetProfileId === profileId) {
        return jsonResponse({ error: "Choose another valid Arcade profile." }, 400);
      }
      const key = `chat-global-ban:${targetProfileId}`;
      if (action === "global-unban") {
        await this.ctx.storage.delete(key);
        return jsonResponse({ success: true });
      }
      if (typeof body.targetUsername !== "string" || body.targetUsername.trim().length < 2 || body.targetUsername.trim().length > 18) {
        return jsonResponse({ error: "Choose a valid Arcade profile to ban." }, 400);
      }
      await this.ctx.storage.put(key, {
        profileId: targetProfileId,
        username: body.targetUsername.trim(),
        bannedAt: Date.now(),
        bannedBy: profileId
      });
      return jsonResponse({ success: true });
    }
    if (action === "global-ghost-ban" || action === "global-ghost-unban") {
      const targetProfileId = body.targetProfileId;
      if (!PROFILE_ID_PATTERN.test(targetProfileId || "") || targetProfileId === profileId) {
        return jsonResponse({ error: "Choose another valid Arcade profile." }, 400);
      }
      if (action === "global-ghost-ban" && admins.has(`chat-admin:${targetProfileId}`)) {
        return jsonResponse({ error: "Chat administrators cannot be ghost-banned." }, 409);
      }
      const key = `chat-global-ghost-ban:${targetProfileId}`;
      if (action === "global-ghost-unban") {
        await this.ctx.storage.delete(key);
        return jsonResponse({ success: true });
      }
      if (typeof body.targetUsername !== "string" || body.targetUsername.trim().length < 2 || body.targetUsername.trim().length > 18) {
        return jsonResponse({ error: "Choose a valid Arcade profile to ghost-ban." }, 400);
      }
      await this.ctx.storage.put(key, {
        profileId: targetProfileId,
        username: body.targetUsername.trim(),
        bannedAt: Date.now(),
        bannedBy: profileId
      });
      return jsonResponse({ success: true });
    }
    return jsonResponse({ error: "Choose a supported chat admin action." }, 400);
  }
  async updateScore(body) {
    if (typeof body.profileId !== "string" || !GAMES.has(body.game) || typeof body.username !== "string" || !Number.isFinite(body.score) || body.score < 0 || body.score > 1e9) {
      return jsonResponse({ error: "That leaderboard score is not valid." }, 400);
    }
    const bestKey = `best:${body.game}:${body.profileId}`;
    const previous = await this.ctx.storage.get(bestKey);
    const score = body.game === "tictactoe" ? (previous?.score || 0) + 1 : Math.floor(body.score);
    if (body.game !== "tictactoe" && previous && previous.score >= score) {
      return jsonResponse({ success: true, updated: false });
    }
    const entry = {
      profileId: body.profileId,
      username: body.username,
      game: body.game,
      score,
      updatedAt: Date.now()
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
      payload = JSON.parse(typeof message === "string" ? message : new TextDecoder().decode(message));
    } catch {
      return;
    }
    const attachment = socket.deserializeAttachment?.();
    if (!attachment?.profileId) return;
    const admins = await this.ctx.storage.list({ prefix: "chat-admin:" });
    if (!admins.has(`chat-admin:${attachment.profileId}`)) {
      socket.close(4003, "Chat administrator access revoked.");
      return;
    }
    const now = Date.now();
    await this.ctx.storage.put(`admin-heartbeat:${attachment.profileId}`, now);
    if (payload?.type === "ping") {
      socket.send(JSON.stringify({ type: "pong", adminsOnline: await this.countOnlineAdmins(now) }));
    } else if (payload?.type === "dismiss") {
      await this.handleChatAdmin("dismiss", {
        profileId: attachment.profileId,
        username: attachment.username,
        alertId: payload.alertId
      });
    }
  }
  async webSocketClose(socket, code, reason) {
    if (code >= 1e3 && code < 5e3 && ![1004, 1005, 1006, 1015].includes(code)) {
      socket.close(code, reason);
    } else {
      socket.close();
    }
  }
};

// src/index.js
var ROOM_KEY = "room";
var ROOM_TTL2 = 24 * 60 * 60 * 1e3;
var ARCADE_GAMES = /* @__PURE__ */ new Set([
  "territory",
  "snake",
  "tetris",
  "space",
  "runner",
  "pulse",
  "voxel-shooter",
  "coinflip",
  "space-tap",
  "click-speed",
  "cup-hide"
]);
var MAX_PLAYERS2 = 10;
var MAX_TEAMS = 10;
var TERRITORY_SIZES = {
  standard: { width: 100, height: 100 },
  gigantic: { width: 300, height: 300 }
};
var MIN_TERRITORY_DIMENSION2 = 100;
var MAX_TERRITORY_DIMENSION2 = 500;
var MAX_COINFLIP_TARGET_SCORE = 100;
var CHAT_ROOM_TTL = 30 * 24 * 60 * 60 * 1e3;
var CHAT_MESSAGE_LIMIT = 100;
var SPAM_WINDOW_MS = 2e3;
var SPAM_MAX_MESSAGES = 3;
var SPAM_STRIKE_RESET_MS = 10 * 60 * 1e3;
var SPAM_COOLDOWN_STEPS_MS = [5e3, 3e4, 12e4, 3e5, 6e5];
var MIN_MANUAL_COOLDOWN_SEC = 5;
var MAX_MANUAL_COOLDOWN_SEC2 = 3600;
var CALL_ADMIN_COMMAND_PATTERN = /^\/(calladmin|kaldadmin)(?:\s+([\s\S]*))?$/i;
var CHAT_ROOM_CODE_PATTERN2 = /^[A-HJ-NP-Z2-9]{7}$/;
var CHAT_PROFILE_ID_PATTERN = /^[0-9a-f-]{36}$/i;
var TERRITORY_SPAWNS = [
  { x: 10, y: 10 },
  { x: 89, y: 89 },
  { x: 10, y: 89 },
  { x: 89, y: 10 },
  { x: 50, y: 10 },
  { x: 50, y: 89 },
  { x: 10, y: 50 },
  { x: 89, y: 50 },
  { x: 50, y: 50 },
  { x: 25, y: 75 }
];
var SHOOTER_BLOCKS = [
  { x: -8, z: -7, width: 4, depth: 2 },
  { x: 7, z: -8, width: 2, depth: 5 },
  { x: -7, z: 7, width: 5, depth: 2 },
  { x: 8, z: 7, width: 3, depth: 3 },
  { x: 0, z: -10, width: 5, depth: 1.5 },
  { x: 0, z: 10, width: 5, depth: 1.5 },
  { x: -12, z: 0, width: 1.5, depth: 5 },
  { x: 12, z: 0, width: 1.5, depth: 5 }
];
var WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6]
];
function jsonResponse2(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" }
  });
}
__name(jsonResponse2, "jsonResponse");
async function isChatGhostBanned(env, profileId) {
  if (!profileId) return false;
  if (!env?.ARCADE_DIRECTORY) throw new Error("The arcade directory binding is missing.");
  const directory = env.ARCADE_DIRECTORY.get(
    env.ARCADE_DIRECTORY.idFromName("arcade-directory")
  );
  const response = await directory.fetch(new Request("https://directory/chat/admin/ghost-ban-check", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ profileId })
  }));
  if (!response.ok) throw new Error("Could not verify Arcade chat ghost-ban status.");
  return (await response.json()).isGhostBanned === true;
}
__name(isChatGhostBanned, "isChatGhostBanned");
function sanitizeChatText(value) {
  return Array.from(value, (character) => character.codePointAt(0)).filter((codePoint) => !(codePoint <= 8 || codePoint === 11 || codePoint === 12 || codePoint >= 14 && codePoint <= 31 || codePoint === 127)).map((codePoint) => String.fromCodePoint(codePoint)).join("").trim();
}
__name(sanitizeChatText, "sanitizeChatText");
function pruneCooldowns(room, now = Date.now()) {
  room.cooldownUsers = (room.cooldownUsers || []).filter((entry) => entry.until > now);
}
__name(pruneCooldowns, "pruneCooldowns");
function getActiveCooldown(room, userKey, now = Date.now()) {
  pruneCooldowns(room, now);
  return (room.cooldownUsers || []).find((entry) => entry.userKey === userKey || entry.profileId === userKey) || null;
}
__name(getActiveCooldown, "getActiveCooldown");
function formatCooldownDuration(seconds) {
  if (seconds >= 60) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  }
  return `${seconds}s`;
}
__name(formatCooldownDuration, "formatCooldownDuration");
function checkAndRecordChatSpam(room, userKey, username, now = Date.now()) {
  const activeCooldown = getActiveCooldown(room, userKey, now);
  if (activeCooldown) {
    const remainingSec = Math.max(1, Math.ceil((activeCooldown.until - now) / 1e3));
    return {
      blocked: true,
      persist: false,
      until: activeCooldown.until,
      remainingSec,
      message: `You are on a chat cooldown (${formatCooldownDuration(remainingSec)} remaining).`
    };
  }
  room.spamStates ||= {};
  const state = room.spamStates[userKey] || { recent: [], strikes: 0 };
  if (state.lastActivityAt && now - state.lastActivityAt >= SPAM_STRIKE_RESET_MS) {
    state.strikes = 0;
  }
  state.lastActivityAt = now;
  state.recent = (state.recent || []).filter((timestamp) => now - timestamp <= SPAM_WINDOW_MS);
  if (state.recent.length >= SPAM_MAX_MESSAGES) {
    state.strikes = (state.strikes || 0) + 1;
    const durationMs = SPAM_COOLDOWN_STEPS_MS[Math.min(state.strikes - 1, SPAM_COOLDOWN_STEPS_MS.length - 1)];
    const until = now + durationMs;
    state.recent = [];
    room.spamStates[userKey] = state;
    room.cooldownUsers = [
      ...(room.cooldownUsers || []).filter((entry) => entry.userKey !== userKey && entry.profileId !== userKey),
      {
        profileId: userKey,
        userKey,
        username,
        until,
        kind: "auto",
        strikes: state.strikes
      }
    ];
    const remainingSec = Math.ceil(durationMs / 1e3);
    return {
      blocked: true,
      persist: true,
      triggeredAuto: true,
      until,
      remainingSec,
      message: `Spam detected! Automatic ${formatCooldownDuration(remainingSec)} cooldown applied.`
    };
  }
  state.recent.push(now);
  room.spamStates[userKey] = state;
  return { blocked: false, persist: true };
}
__name(checkAndRecordChatSpam, "checkAndRecordChatSpam");
async function triggerCallAdmin(env, { profileId, callerKey, username, roomCode, roomName, source, reason }) {
  if (!env?.ARCADE_DIRECTORY) {
    return {
      ok: false,
      status: 503,
      message: "Admin alert service is unavailable right now."
    };
  }
  const directory = env.ARCADE_DIRECTORY.get(
    env.ARCADE_DIRECTORY.idFromName("arcade-directory")
  );
  const response = await directory.fetch(new Request("https://directory/chat/admin/call", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      profileId,
      callerKey,
      username,
      roomCode,
      roomName,
      source,
      reason
    })
  }));
  const result = await response.json();
  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      message: result.error || "Could not notify admins right now.",
      cooldownUntil: result.cooldownUntil
    };
  }
  const adminsOnline = result.adminsOnline || 0;
  return {
    ok: true,
    status: 200,
    adminsOnline,
    cooldownUntil: result.cooldownUntil,
    message: adminsOnline > 0 ? `Admin alert sent! ${adminsOnline} online ${adminsOnline === 1 ? "admin was" : "admins were"} pinged.` : "No chat admins are online right now. Your call was not queued; try again later."
  };
}
__name(triggerCallAdmin, "triggerCallAdmin");
async function addRoomChatMessage(room, socket, { userKey, profileId, username, source }, payload, env) {
  if (payload.text.length > 1e3) {
    socket.send(JSON.stringify({ type: "error", message: "Messages must be between 1 and 500 characters." }));
    return { updated: false, persist: false };
  }
  const text = sanitizeChatText(payload.text);
  if (!text || text.length > 500) {
    socket.send(JSON.stringify({ type: "error", message: "Messages must be between 1 and 500 characters." }));
    return { updated: false, persist: false };
  }
  const callMatch = text.match(CALL_ADMIN_COMMAND_PATTERN);
  if (callMatch) {
    const result = await triggerCallAdmin(env, {
      profileId,
      callerKey: userKey,
      username,
      roomCode: room.code || "",
      roomName: room.name || "",
      source,
      reason: (callMatch[2] || "").trim()
    });
    socket.send(JSON.stringify({
      type: result.ok ? "system" : "error",
      message: result.message,
      ...result.cooldownUntil ? { callAdminCooldownUntil: result.cooldownUntil } : {}
    }));
    return { updated: false, persist: false };
  }
  const now = Date.now();
  const spamCheck = checkAndRecordChatSpam(room, userKey, username, now);
  if (spamCheck.blocked) {
    socket.send(JSON.stringify({
      type: "error",
      message: spamCheck.message,
      cooldownUntil: spamCheck.until
    }));
    return { updated: Boolean(spamCheck.triggeredAuto), persist: spamCheck.persist };
  }
  room.chatMessages = [...room.chatMessages || [], {
    id: crypto.randomUUID(),
    username,
    text,
    createdAt: now
  }].slice(-CHAT_MESSAGE_LIMIT);
  return { updated: true, persist: true };
}
__name(addRoomChatMessage, "addRoomChatMessage");
function findWinner(board) {
  for (const [first, second, third] of WIN_LINES) {
    if (board[first] && board[first] === board[second] && board[first] === board[third]) {
      return board[first];
    }
  }
  return null;
}
__name(findWinner, "findWinner");
function findPlayerMark(room, token) {
  if (room.players.X === token) return "X";
  if (room.players.O === token) return "O";
  return null;
}
__name(findPlayerMark, "findPlayerMark");
function getBalancedTeam(players, teamCount) {
  const counts = Array.from({ length: teamCount }, () => 0);
  players.forEach((player) => {
    if (Number.isInteger(player.team) && player.team >= 0 && player.team < teamCount) {
      counts[player.team] += 1;
    }
  });
  return counts.indexOf(Math.min(...counts));
}
__name(getBalancedTeam, "getBalancedTeam");
function getTeamScores(players, teamCount) {
  return Array.from({ length: teamCount }, (_, team) => players.filter((player) => player.team === team).reduce((total, player) => total + player.score, 0));
}
__name(getTeamScores, "getTeamScores");
function initializeRoomTeams(room) {
  room.mode ||= "ffa";
  room.teamCount = room.mode === "teams" ? room.teamCount || 2 : 0;
  room.players.forEach((player, index) => {
    if (!Number.isInteger(player.team) || player.team < 0 || player.team >= room.teamCount) {
      player.team = room.mode === "teams" ? getBalancedTeam(room.players.slice(0, index), room.teamCount) : null;
    }
    if (!Number.isFinite(player.x) || !Number.isFinite(player.z)) {
      Object.assign(player, spawnPoint(index));
    }
    if (!Number.isFinite(player.yaw)) player.yaw = Math.PI;
    if (!Number.isFinite(player.pitch)) player.pitch = 0;
    if (player.health === void 0) player.health = 100;
    if (player.alive === void 0) player.alive = true;
    if (player.kills === void 0) player.kills = 0;
    if (player.deaths === void 0) player.deaths = 0;
  });
}
__name(initializeRoomTeams, "initializeRoomTeams");
function spawnPoint(index) {
  const angle = index / MAX_PLAYERS2 * Math.PI * 2;
  return { x: Math.cos(angle) * 8, z: Math.sin(angle) * 8 };
}
__name(spawnPoint, "spawnPoint");
function territoryDimensions(room) {
  if (Number.isInteger(room.mapWidth) && Number.isInteger(room.mapHeight)) {
    return { width: room.mapWidth, height: room.mapHeight };
  }
  return Object.hasOwn(TERRITORY_SIZES, room.mapSize) ? TERRITORY_SIZES[room.mapSize] : TERRITORY_SIZES.standard;
}
__name(territoryDimensions, "territoryDimensions");
function territorySpawn(index, width, height) {
  const spawn = TERRITORY_SPAWNS[index];
  return {
    x: Math.round(spawn.x / 99 * (width - 1)),
    y: Math.round(spawn.y / 99 * (height - 1))
  };
}
__name(territorySpawn, "territorySpawn");
function territoryCellIndex(x, y, width) {
  return y * width + x;
}
__name(territoryCellIndex, "territoryCellIndex");
function setTerritoryOwner(room, x, y, owner) {
  const index = territoryCellIndex(x, y, room.territory.width);
  if (room.territory.owners[index] === owner) return;
  room.territory.owners[index] = owner;
  room.territory.delta.push([index, owner]);
}
__name(setTerritoryOwner, "setTerritoryOwner");
function initializeTerritory(room, player) {
  const playerIndex = room.players.indexOf(player);
  if (!room.territory) {
    const { width, height } = territoryDimensions(room);
    room.territory = {
      width,
      height,
      owners: Array(width * height).fill(-1),
      revision: 0,
      delta: []
    };
  }
  const spawn = territorySpawn(playerIndex, room.territory.width, room.territory.height);
  player.territoryIndex = playerIndex;
  player.territoryX = spawn.x;
  player.territoryY = spawn.y;
  player.territoryTrail = [];
  player.territoryDirection = { x: 1, y: 0 };
  player.territoryTurns = 0;
  for (let y = spawn.y - 2; y <= spawn.y + 2; y += 1) {
    for (let x = spawn.x - 2; x <= spawn.x + 2; x += 1) {
      setTerritoryOwner(room, x, y, playerIndex);
    }
  }
  player.score = 25;
  room.territory.revision += 1;
}
__name(initializeTerritory, "initializeTerritory");
function ensureTerritory(room) {
  if (!room.territory) room.players.forEach((player) => initializeTerritory(room, player));
}
__name(ensureTerritory, "ensureTerritory");
function territoryResetPlayer(room, player) {
  player.territoryTrail = [];
  const spawn = territorySpawn(
    player.territoryIndex,
    room.territory.width,
    room.territory.height
  );
  player.territoryX = spawn.x;
  player.territoryY = spawn.y;
  player.territoryDirection = { x: 1, y: 0 };
  player.score = room.territory.owners.filter((owner) => owner === player.territoryIndex).length;
}
__name(territoryResetPlayer, "territoryResetPlayer");
function captureTerritory(room, player) {
  for (const cell of player.territoryTrail) {
    setTerritoryOwner(room, cell.x, cell.y, player.territoryIndex);
  }
  player.territoryTrail = [];
  const { owners } = room.territory;
  const { width, height } = room.territory;
  const exterior = new Uint8Array(owners.length);
  const queue = [];
  const isProtected = /* @__PURE__ */ __name((owner) => owner === player.territoryIndex || room.mode === "teams" && room.players[owner]?.team === player.team, "isProtected");
  const addExterior = /* @__PURE__ */ __name((index) => {
    if (!isProtected(owners[index]) && exterior[index] === 0) {
      exterior[index] = 1;
      queue.push(index);
    }
  }, "addExterior");
  for (let x = 0; x < width; x += 1) {
    addExterior(territoryCellIndex(x, 0, width));
    addExterior(territoryCellIndex(x, height - 1, width));
  }
  for (let y = 0; y < height; y += 1) {
    addExterior(territoryCellIndex(0, y, width));
    addExterior(territoryCellIndex(width - 1, y, width));
  }
  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const index = queue[cursor];
    const x = index % width;
    const y = Math.floor(index / width);
    if (x > 0) addExterior(index - 1);
    if (x < width - 1) addExterior(index + 1);
    if (y > 0) addExterior(index - width);
    if (y < height - 1) addExterior(index + width);
  }
  for (let index = 0; index < owners.length; index += 1) {
    if (!isProtected(owners[index]) && exterior[index] === 0) {
      room.territory.owners[index] = player.territoryIndex;
      room.territory.delta.push([index, player.territoryIndex]);
    }
  }
  room.players.forEach((entry) => {
    entry.score = owners.filter((owner) => owner === entry.territoryIndex).length;
  });
}
__name(captureTerritory, "captureTerritory");
function moveTerritoryPlayer(room, player, direction, now, allowReverse = false) {
  if (!direction || !Number.isInteger(direction.x) || !Number.isInteger(direction.y) || Math.abs(direction.x) + Math.abs(direction.y) !== 1) return false;
  if (!allowReverse && player.territoryTrail.length > 0 && direction.x === -player.territoryDirection.x && direction.y === -player.territoryDirection.y) return false;
  if (!player.bot && now - (player.lastTerritoryMoveAt || 0) < 120) return false;
  const { width, height } = room.territory;
  const x = player.territoryX + direction.x;
  const y = player.territoryY + direction.y;
  if (x < 0 || x >= width || y < 0 || y >= height) {
    territoryResetPlayer(room, player);
  } else {
    const ownTrail = player.territoryTrail.some((cell) => cell.x === x && cell.y === y);
    if (ownTrail) {
      territoryResetPlayer(room, player);
    } else {
      const enemyTrailOwner = room.players.find((other) => other.id !== player.id && !(room.mode === "teams" && other.team === player.team) && other.territoryTrail?.some((cell) => cell.x === x && cell.y === y));
      if (enemyTrailOwner) {
        enemyTrailOwner.territoryTrail.forEach((cell) => {
          setTerritoryOwner(room, cell.x, cell.y, player.territoryIndex);
        });
        territoryResetPlayer(room, enemyTrailOwner);
        player.score = room.territory.owners.filter((owner2) => owner2 === player.territoryIndex).length;
      }
      const playerCollision = room.players.find((other) => other.id !== player.id && !(room.mode === "teams" && other.team === player.team) && other.territoryX === x && other.territoryY === y);
      if (playerCollision) territoryResetPlayer(room, playerCollision);
      player.territoryX = x;
      player.territoryY = y;
      player.territoryDirection = direction;
      const owner = room.territory.owners[territoryCellIndex(x, y, width)];
      if (owner === player.territoryIndex && player.territoryTrail.length > 0) {
        captureTerritory(room, player);
      } else if (owner !== player.territoryIndex) {
        player.territoryTrail.push({ x, y });
      }
    }
  }
  player.lastTerritoryMoveAt = now;
  player.territoryTurns += 1;
  room.territory.revision += 1;
  return true;
}
__name(moveTerritoryPlayer, "moveTerritoryPlayer");
function normalizeAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}
__name(normalizeAngle, "normalizeAngle");
function isShooterPositionBlocked(x, z) {
  return SHOOTER_BLOCKS.some((block) => Math.abs(x - block.x) < block.width / 2 + 0.5 && Math.abs(z - block.z) < block.depth / 2 + 0.5);
}
__name(isShooterPositionBlocked, "isShooterPositionBlocked");
function isShooterPathBlocked(startX, startZ, endX, endZ) {
  const distance = Math.hypot(endX - startX, endZ - startZ);
  const steps = Math.ceil(distance / 0.25);
  for (let step = 1; step <= steps; step += 1) {
    const ratio = step / steps;
    if (isShooterPositionBlocked(
      startX + (endX - startX) * ratio,
      startZ + (endZ - startZ) * ratio
    )) return true;
  }
  return false;
}
__name(isShooterPathBlocked, "isShooterPathBlocked");
function findShooterTarget(room, shooter) {
  let bestTarget = null;
  let bestDistance = Infinity;
  for (const target of room.players) {
    if (target.id === shooter.id || target.bot || !target.alive) continue;
    if (room.mode === "teams" && target.team === shooter.team) continue;
    const deltaX = target.x - shooter.x;
    const deltaZ = target.z - shooter.z;
    const distance = Math.hypot(deltaX, deltaZ);
    if (distance > 22 || distance >= bestDistance) continue;
    if (isShooterPathBlocked(shooter.x, shooter.z, target.x, target.z)) continue;
    const targetAngle = Math.atan2(deltaX, -deltaZ);
    if (Math.abs(normalizeAngle(targetAngle - shooter.yaw)) > 0.12) continue;
    const aimHeight = 1.62 + Math.tan(shooter.pitch) * distance;
    if (aimHeight < 0.45 || aimHeight > 2.15) continue;
    bestTarget = target;
    bestDistance = distance;
  }
  return bestTarget;
}
__name(findShooterTarget, "findShooterTarget");
var TicTacToeRoom = class {
  static {
    __name(this, "TicTacToeRoom");
  }
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }
  async syncDirectory(room) {
    if (!room.code) return;
    if (!this.env?.ARCADE_DIRECTORY) throw new Error("The arcade directory binding is missing.");
    const connectedMarks = new Set(this.ctx.getWebSockets().filter((socket) => socket.readyState === 1).map((socket) => socket.deserializeAttachment()?.mark));
    const directory = this.env.ARCADE_DIRECTORY.get(
      this.env.ARCADE_DIRECTORY.idFromName("arcade-directory")
    );
    const response = await directory.fetch(new Request("https://directory/room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: room.code,
        name: room.name,
        game: "tictactoe",
        mode: "ffa",
        teamCount: 0,
        owner: room.names.X,
        visibility: room.visibility,
        playerCount: room.players.O ? 2 : 1,
        onlineCount: connectedMarks.size,
        maxPlayers: 2,
        createdAt: room.createdAt,
        expiresAt: room.expiresAt
      })
    }));
    if (!response.ok) throw new Error("The arcade directory rejected the room update.");
  }
  async removeDirectory(code) {
    if (!code) return;
    if (!this.env?.ARCADE_DIRECTORY) throw new Error("The arcade directory binding is missing.");
    const directory = this.env.ARCADE_DIRECTORY.get(
      this.env.ARCADE_DIRECTORY.idFromName("arcade-directory")
    );
    const response = await directory.fetch(new Request("https://directory/room/remove", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code })
    }));
    if (!response.ok) throw new Error("The arcade directory could not remove an expired room.");
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "POST" && url.pathname === "/create") {
      const existing = await this.ctx.storage.get(ROOM_KEY);
      if (existing) return jsonResponse2({ error: "That invite code is already in use." }, 409);
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse2({ error: "Send a valid room setup." }, 400);
      }
      const roomName = typeof body.roomName === "string" ? body.roomName.trim() : "";
      if (roomName.length < 2 || roomName.length > 32) {
        return jsonResponse2({ error: "Room names must be between 2 and 32 characters." }, 400);
      }
      if (!["public", "private"].includes(body.visibility)) {
        return jsonResponse2({ error: "Choose a public or private room." }, 400);
      }
      const token = crypto.randomUUID();
      const room = {
        code: body.code,
        name: roomName,
        visibility: body.visibility,
        names: { X: body.username, O: null },
        profileIds: { X: typeof body.profileId === "string" ? body.profileId : null, O: null },
        createdAt: Date.now(),
        expiresAt: Date.now() + ROOM_TTL2,
        board: Array(9).fill(null),
        players: { X: token, O: null },
        rematchVotes: { X: false, O: false },
        status: "waiting",
        turn: "X",
        winner: null,
        chatMessages: []
      };
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.ctx.storage.setAlarm(room.expiresAt);
      await this.syncDirectory(room);
      return jsonResponse2({ token, mark: "X", roomName, visibility: room.visibility }, 201);
    }
    if (request.method === "POST" && url.pathname === "/join") {
      const room = await this.ctx.storage.get(ROOM_KEY);
      if (!room) return jsonResponse2({ error: "Room not found. Check the code and try again." }, 404);
      if (room.players.O) return jsonResponse2({ error: "That room already has two players." }, 409);
      room.names ||= { X: "Player 1", O: null };
      room.rematchVotes ||= { X: false, O: false };
      room.createdAt ||= Date.now();
      room.expiresAt ||= Date.now() + ROOM_TTL2;
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse2({ error: "Send a valid room request." }, 400);
      }
      const token = crypto.randomUUID();
      room.players.O = token;
      room.names.O = body.username;
      room.profileIds ||= { X: null, O: null };
      room.profileIds.O = typeof body.profileId === "string" ? body.profileId : null;
      room.status = "playing";
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.ctx.storage.setAlarm(room.expiresAt);
      await this.broadcast();
      await this.syncDirectory(room);
      return jsonResponse2({ token, mark: "O", roomName: room.name, visibility: room.visibility }, 201);
    }
    if (request.method === "GET" && url.pathname === "/ws") {
      if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
        return jsonResponse2({ error: "A WebSocket connection is required." }, 426);
      }
      const room = await this.ctx.storage.get(ROOM_KEY);
      const token = url.searchParams.get("token");
      const mark = room && token ? findPlayerMark(room, token) : null;
      if (!mark) return jsonResponse2({ error: "This player is not part of the room." }, 403);
      const pair = new globalThis.WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ mark, token });
      await this.broadcast();
      await this.syncDirectory(room);
      return new Response(null, { status: 101, webSocket: client });
    }
    return jsonResponse2({ error: "Not found." }, 404);
  }
  async webSocketMessage(socket, message) {
    let payload;
    try {
      payload = JSON.parse(typeof message === "string" ? message : new TextDecoder().decode(message));
    } catch {
      socket.send(JSON.stringify({ type: "error", message: "That move could not be understood." }));
      return;
    }
    if (payload?.type === "chat" && typeof payload.text === "string") {
      const attachment2 = socket.deserializeAttachment();
      const room2 = await this.ctx.storage.get(ROOM_KEY);
      const mark2 = room2 && attachment2 ? findPlayerMark(room2, attachment2.token) : null;
      if (!room2 || !mark2 || mark2 !== attachment2.mark) return;
      const profileId = room2.profileIds?.[mark2] || null;
      if (await isChatGhostBanned(this.env, profileId)) return;
      const result = await addRoomChatMessage(
        room2,
        socket,
        {
          userKey: profileId || attachment2.token,
          profileId,
          username: room2.names?.[mark2] || `Player ${mark2}`,
          source: "tictactoe"
        },
        payload,
        this.env
      );
      if (result.persist) await this.ctx.storage.put(ROOM_KEY, room2);
      if (result.updated) await this.broadcast();
      return;
    }
    if (payload?.type === "rematch") {
      const attachment2 = socket.deserializeAttachment();
      const room2 = await this.ctx.storage.get(ROOM_KEY);
      const mark2 = room2 && attachment2 ? findPlayerMark(room2, attachment2.token) : null;
      if (!room2 || !mark2 || mark2 !== attachment2.mark || room2.status !== "finished") {
        socket.send(JSON.stringify({ type: "error", message: "A rematch is not available yet." }));
        return;
      }
      room2.rematchVotes ||= { X: false, O: false };
      room2.rematchVotes[mark2] = true;
      if (room2.players.X && room2.players.O && room2.rematchVotes.X && room2.rematchVotes.O) {
        room2.board = Array(9).fill(null);
        room2.status = "playing";
        room2.turn = "X";
        room2.winner = null;
        room2.rematchVotes = { X: false, O: false };
      }
      await this.ctx.storage.put(ROOM_KEY, room2);
      await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL2);
      await this.broadcast();
      return;
    }
    if (payload?.type !== "move" || !Number.isInteger(payload.index) || payload.index < 0 || payload.index > 8) {
      socket.send(JSON.stringify({ type: "error", message: "That move is not valid." }));
      return;
    }
    const attachment = socket.deserializeAttachment();
    const room = await this.ctx.storage.get(ROOM_KEY);
    const mark = room && attachment ? findPlayerMark(room, attachment.token) : null;
    if (!room || !mark || mark !== attachment.mark || room.status !== "playing") return;
    if (room.turn !== mark || room.board[payload.index]) {
      socket.send(JSON.stringify({ type: "error", message: "It is not your turn or that square is taken." }));
      return;
    }
    room.board[payload.index] = mark;
    room.winner = findWinner(room.board);
    room.status = room.winner || room.board.every(Boolean) ? "finished" : "playing";
    if (room.status === "finished") room.rematchVotes = { X: false, O: false };
    if (room.status === "playing") room.turn = mark === "X" ? "O" : "X";
    await this.ctx.storage.put(ROOM_KEY, room);
    await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL2);
    await this.broadcast();
  }
  async webSocketClose(socket, code, reason) {
    if (code >= 1e3 && code < 5e3 && ![1004, 1005, 1006, 1015].includes(code)) {
      socket.close(code, reason);
    } else {
      socket.close();
    }
    await this.broadcast(socket);
    const room = await this.ctx.storage.get(ROOM_KEY);
    if (room) await this.syncDirectory(room);
  }
  async alarm() {
    const room = await this.ctx.storage.get(ROOM_KEY);
    await this.ctx.storage.delete(ROOM_KEY);
    await this.removeDirectory(room?.code);
  }
  async broadcast(excludeSocket) {
    const room = await this.ctx.storage.get(ROOM_KEY);
    if (!room) return;
    const connected = { X: false, O: false };
    const sockets = this.ctx.getWebSockets().filter(
      (socket) => socket !== excludeSocket && socket.readyState === 1
    );
    for (const socket of sockets) {
      const attachment = socket.deserializeAttachment();
      if (attachment?.mark === "X" || attachment?.mark === "O") {
        connected[attachment.mark] = true;
      }
    }
    const message = JSON.stringify({
      type: "state",
      board: room.board,
      connected,
      status: room.status,
      turn: room.turn,
      winner: room.winner,
      rematchVotes: room.rematchVotes || { X: false, O: false },
      names: room.names,
      roomName: room.name,
      chatMessages: room.chatMessages || []
    });
    for (const socket of sockets) socket.send(message);
  }
};
var ArcadeGameRoom = class {
  static {
    __name(this, "ArcadeGameRoom");
  }
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }
  async syncDirectory(room) {
    if (!room.code) return;
    if (!this.env?.ARCADE_DIRECTORY) throw new Error("The arcade directory binding is missing.");
    const connectedTokens = new Set(this.ctx.getWebSockets().filter((socket) => socket.readyState === 1).map((socket) => socket.deserializeAttachment()?.token));
    const directory = this.env.ARCADE_DIRECTORY.get(
      this.env.ARCADE_DIRECTORY.idFromName("arcade-directory")
    );
    const response = await directory.fetch(new Request("https://directory/room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: room.code,
        name: room.name,
        game: room.game,
        mode: room.mode,
        teamCount: room.teamCount,
        owner: room.players[0]?.name || "Player",
        visibility: room.visibility,
        playerCount: room.players.length,
        onlineCount: room.players.filter((player) => !player.bot && connectedTokens.has(player.token)).length,
        maxPlayers: ["coinflip", "space-tap", "click-speed"].includes(room.game) ? 2 : room.game === "cup-hide" ? room.matchType === "2v2" ? 4 : 2 : MAX_PLAYERS2,
        targetScore: room.targetScore,
        rounds: room.cupState?.rounds,
        matchType: room.cupState?.matchType,
        durationSec: room.tapState?.durationSec,
        mapWidth: room.territory?.width,
        mapHeight: room.territory?.height,
        createdAt: room.createdAt,
        expiresAt: room.expiresAt
      })
    }));
    if (!response.ok) throw new Error("The arcade directory rejected the room update.");
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "POST" && url.pathname === "/create") {
      const existing = await this.ctx.storage.get(ROOM_KEY);
      if (existing) return jsonResponse2({ error: "That invite code is already in use." }, 409);
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse2({ error: "Send a valid room setup." }, 400);
      }
      if (!ARCADE_GAMES.has(body?.game)) {
        return jsonResponse2({ error: "Choose a supported multiplayer game." }, 400);
      }
      const targetScore = body.game === "coinflip" ? body.targetScore : void 0;
      if (body.game === "coinflip" && (!Number.isInteger(targetScore) || targetScore < 1 || targetScore > MAX_COINFLIP_TARGET_SCORE)) {
        return jsonResponse2({
          error: `Choose a Coin Flip target between 1 and ${MAX_COINFLIP_TARGET_SCORE} points.`
        }, 400);
      }
      const isTapGame = body.game === "space-tap" || body.game === "click-speed";
      const durationSec = isTapGame ? body.durationSec ?? 10 : void 0;
      if (isTapGame && (!Number.isInteger(durationSec) || durationSec < 5 || durationSec > 30)) {
        return jsonResponse2({ error: "Choose a round duration between 5 and 30 seconds." }, 400);
      }
      const isCupHide = body.game === "cup-hide";
      const matchType = isCupHide ? body.matchType || "1v1" : void 0;
      if (isCupHide && !["1v1", "2v2"].includes(matchType)) {
        return jsonResponse2({ error: "Choose 1v1 or 2v2 for Cup Hide." }, 400);
      }
      const rounds = isCupHide ? body.rounds ?? 6 : void 0;
      if (isCupHide && (!Number.isInteger(rounds) || rounds < 1 || rounds > 20)) {
        return jsonResponse2({ error: "Choose between 1 and 20 rounds." }, 400);
      }
      const botCount = body.game === "territory" ? body.botCount ?? 0 : 0;
      if (!Number.isInteger(botCount) || botCount < 0 || botCount > 9) {
        return jsonResponse2({ error: "Territory Loop supports up to nine bots." }, 400);
      }
      const mapSize = body.game === "territory" ? body.mapSize ?? "standard" : "standard";
      if (body.game === "territory" && !Object.hasOwn(TERRITORY_SIZES, mapSize)) {
        return jsonResponse2({ error: "Choose a supported Territory Loop map size." }, 400);
      }
      const presetSize = TERRITORY_SIZES[mapSize];
      const mapWidth = body.game === "territory" ? body.mapWidth ?? presetSize.width : void 0;
      const mapHeight = body.game === "territory" ? body.mapHeight ?? presetSize.height : void 0;
      if (body.game === "territory" && (!Number.isInteger(mapWidth) || mapWidth < MIN_TERRITORY_DIMENSION2 || mapWidth > MAX_TERRITORY_DIMENSION2 || !Number.isInteger(mapHeight) || mapHeight < MIN_TERRITORY_DIMENSION2 || mapHeight > MAX_TERRITORY_DIMENSION2)) {
        return jsonResponse2({
          error: `Choose map dimensions between ${MIN_TERRITORY_DIMENSION2} and ${MAX_TERRITORY_DIMENSION2} cells.`
        }, 400);
      }
      const mode = isCupHide ? "teams" : body.mode === "teams" ? "teams" : "ffa";
      const teamCount = isCupHide ? 2 : mode === "teams" ? body.teamCount : 0;
      if (mode === "teams" && (!Number.isInteger(teamCount) || teamCount < 2 || teamCount > MAX_TEAMS)) {
        return jsonResponse2({ error: "Choose between two and ten teams." }, 400);
      }
      if (body.game === "voxel-shooter" && !["teams", "ffa"].includes(body.mode)) {
        return jsonResponse2({ error: "Choose team deathmatch or free-for-all." }, 400);
      }
      if (body.visibility !== void 0 && !["public", "private"].includes(body.visibility)) {
        return jsonResponse2({ error: "Choose a public or private room." }, 400);
      }
      const ownerName = typeof body.username === "string" ? body.username.trim() : "Player 1";
      const roomName = typeof body.roomName === "string" ? body.roomName.trim() : "";
      if (roomName.length < 2 || roomName.length > 32) {
        return jsonResponse2({ error: "Room names must be between 2 and 32 characters." }, 400);
      }
      const now = Date.now();
      const token = crypto.randomUUID();
      const players = [{
        id: crypto.randomUUID(),
        token,
        name: ownerName,
        profileId: typeof body.profileId === "string" ? body.profileId : null,
        score: 0,
        progress: 0,
        finished: false,
        bot: false,
        team: mode === "teams" ? 0 : null,
        health: 100,
        alive: true,
        kills: 0,
        deaths: 0,
        rematchVote: false,
        guess: null,
        ...spawnPoint(0),
        yaw: Math.PI,
        pitch: 0,
        lastPositionAt: now,
        joinedAt: now
      }];
      for (let index = 0; index < botCount; index += 1) {
        players.push({
          id: `bot-${index + 1}`,
          token: null,
          name: `Bot ${index + 1}`,
          score: 0,
          progress: 0,
          finished: false,
          bot: true,
          team: mode === "teams" ? getBalancedTeam(players, teamCount) : null,
          health: 100,
          alive: true,
          kills: 0,
          deaths: 0,
          rematchVote: false,
          ...spawnPoint(index + 1),
          yaw: Math.PI,
          pitch: 0,
          joinedAt: now,
          rate: 0.55 + index * 37 % 70 / 100
        });
      }
      const room = {
        code: body.code,
        name: roomName,
        visibility: body.visibility === "private" ? "private" : "public",
        game: body.game,
        targetScore,
        matchType,
        tapState: isTapGame ? { status: "lobby", durationSec, countdownEndsAt: null, endsAt: null, ready: {} } : null,
        cupState: isCupHide ? {
          matchType,
          cupCount: matchType === "2v2" ? 5 : 3,
          rounds,
          roundNumber: 0,
          phase: "lobby",
          hidingTeam: 0,
          hiderPicks: {},
          seekerPicks: {},
          teamScores: [0, 0],
          lastReveal: null,
          rematchVotes: {}
        } : null,
        roundNumber: 0,
        lastFlip: null,
        lastGuesses: null,
        rematchVotes: {},
        mapSize,
        mapWidth,
        mapHeight,
        mode,
        teamCount,
        players,
        chatMessages: [],
        finished: false,
        winner: null,
        createdAt: now,
        expiresAt: now + ROOM_TTL2,
        lastTickAt: now
      };
      if (room.game === "territory") ensureTerritory(room);
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.scheduleNextAlarm(room);
      await this.syncDirectory(room);
      return jsonResponse2({
        token,
        playerId: players[0].id,
        game: room.game,
        targetScore: room.targetScore,
        durationSec: room.tapState?.durationSec,
        rounds: room.cupState?.rounds,
        matchType: room.cupState?.matchType,
        cupCount: room.cupState?.cupCount,
        mapSize: room.mapSize,
        mapWidth: room.mapWidth,
        mapHeight: room.mapHeight,
        roomName: room.name,
        visibility: room.visibility,
        mode: room.mode,
        teamCount: room.teamCount,
        team: players[0].team,
        x: players[0].x,
        z: players[0].z,
        yaw: players[0].yaw
      }, 201);
    }
    if (request.method === "POST" && url.pathname === "/join") {
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse2({ error: "Send a valid room request." }, 400);
      }
      const room = await this.ctx.storage.get(ROOM_KEY);
      if (!room) return jsonResponse2({ error: "Room not found. Check the code and try again." }, 404);
      initializeRoomTeams(room);
      if (room.game === "territory") ensureTerritory(room);
      if (body?.game !== room.game) {
        return jsonResponse2({ error: "That invite code is for a different game." }, 409);
      }
      const playerLimit = ["coinflip", "space-tap", "click-speed"].includes(room.game) ? 2 : room.game === "cup-hide" ? room.matchType === "2v2" ? 4 : 2 : MAX_PLAYERS2;
      if (room.players.length >= playerLimit) {
        const message = room.game === "coinflip" ? "That Coin Flip room already has two players." : playerLimit === 2 ? "That 1v1 room already has two players." : playerLimit === 4 ? "That 2v2 room already has four players." : "That room is full (10 players and bots maximum).";
        return jsonResponse2({ error: message }, 409);
      }
      const token = crypto.randomUUID();
      const position = spawnPoint(room.players.length);
      const player = {
        id: crypto.randomUUID(),
        token,
        name: typeof body.username === "string" ? body.username.trim() : `Player ${room.players.filter((entry) => !entry.bot).length + 1}`,
        profileId: typeof body.profileId === "string" ? body.profileId : null,
        score: 0,
        progress: 0,
        finished: false,
        bot: false,
        team: room.mode === "teams" ? getBalancedTeam(room.players, room.teamCount) : null,
        health: 100,
        alive: true,
        kills: 0,
        deaths: 0,
        rematchVote: false,
        guess: null,
        ...position,
        yaw: Math.PI,
        pitch: 0,
        lastPositionAt: Date.now(),
        joinedAt: Date.now()
      };
      room.players.push(player);
      if (room.game === "territory") {
        room.territory.delta = [];
        initializeTerritory(room, player);
      }
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.scheduleNextAlarm(room);
      await this.broadcast();
      await this.syncDirectory(room);
      return jsonResponse2({
        token,
        playerId: player.id,
        game: room.game,
        targetScore: room.targetScore,
        durationSec: room.tapState?.durationSec,
        rounds: room.cupState?.rounds,
        matchType: room.cupState?.matchType,
        cupCount: room.cupState?.cupCount,
        roomName: room.name,
        visibility: room.visibility,
        mode: room.mode,
        teamCount: room.teamCount,
        team: player.team,
        x: player.x,
        z: player.z,
        yaw: player.yaw
      }, 201);
    }
    if (request.method === "GET" && url.pathname === "/ws") {
      if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
        return jsonResponse2({ error: "A WebSocket connection is required." }, 426);
      }
      const room = await this.ctx.storage.get(ROOM_KEY);
      const token = url.searchParams.get("token");
      const player = room?.players.find((entry) => entry.token === token);
      if (!player) return jsonResponse2({ error: "This player is not part of the room." }, 403);
      if (room.game === "territory") {
        ensureTerritory(room);
        await this.ctx.storage.put(ROOM_KEY, room);
      }
      const pair = new globalThis.WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ token, territoryRevision: -1 });
      await this.broadcast();
      await this.syncDirectory(room);
      return new Response(null, { status: 101, webSocket: client });
    }
    return jsonResponse2({ error: "Not found." }, 404);
  }
  async webSocketMessage(socket, message) {
    let payload;
    try {
      payload = JSON.parse(typeof message === "string" ? message : new TextDecoder().decode(message));
    } catch {
      socket.send(JSON.stringify({ type: "error", message: "That update could not be understood." }));
      return;
    }
    const attachment = socket.deserializeAttachment();
    const room = await this.ctx.storage.get(ROOM_KEY);
    const player = room?.players.find((entry) => entry.token === attachment?.token);
    if (!player) return;
    initializeRoomTeams(room);
    const now = Date.now();
    if (payload?.type === "chat" && typeof payload.text === "string") {
      if (await isChatGhostBanned(this.env, player.profileId)) return;
      const result = await addRoomChatMessage(
        room,
        socket,
        {
          userKey: player.profileId || player.token,
          profileId: player.profileId,
          username: player.name,
          source: room.game
        },
        payload,
        this.env
      );
      if (result.persist) await this.ctx.storage.put(ROOM_KEY, room);
      if (result.updated) await this.broadcast();
      return;
    }
    if (payload?.type === "tap-ready") {
      if (!["space-tap", "click-speed"].includes(room.game) || !room.tapState) return;
      if (room.tapState.status !== "lobby") {
        socket.send(JSON.stringify({ type: "error", message: "The round has already started." }));
        return;
      }
      room.tapState.ready ||= {};
      room.tapState.ready[player.id] = true;
      if (room.players.length === 2 && room.players.every((entry) => room.tapState.ready[entry.id])) {
        const countdownEndsAt = now + 3e3;
        const endsAt = countdownEndsAt + room.tapState.durationSec * 1e3;
        room.tapState.status = "playing";
        room.tapState.countdownEndsAt = countdownEndsAt;
        room.tapState.endsAt = endsAt;
        room.finished = false;
        room.winner = null;
        room.players.forEach((entry) => {
          entry.score = 0;
        });
      }
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.scheduleNextAlarm(room);
      await this.broadcast();
      return;
    }
    if (payload?.type === "tap-score") {
      if (!["space-tap", "click-speed"].includes(room.game) || !room.tapState || room.tapState.status !== "playing") {
        return;
      }
      if (now < room.tapState.countdownEndsAt || now > room.tapState.endsAt + 1500) {
        return;
      }
      const nextCount = Number(payload.count);
      const maxAllowed = room.tapState.durationSec * 35;
      if (!Number.isInteger(nextCount) || nextCount < player.score || nextCount > maxAllowed) {
        return;
      }
      player.score = nextCount;
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.broadcast();
      return;
    }
    if (payload?.type === "tap-finish") {
      if (!["space-tap", "click-speed"].includes(room.game) || !room.tapState) return;
      if (room.tapState.status === "playing" && now >= room.tapState.endsAt) {
        this.finalizeTapMatch(room);
        await this.ctx.storage.put(ROOM_KEY, room);
        await this.broadcast();
      }
      return;
    }
    if (payload?.type === "tap-rematch") {
      if (!["space-tap", "click-speed"].includes(room.game) || !room.finished) {
        socket.send(JSON.stringify({ type: "error", message: "A rematch is not available yet." }));
        return;
      }
      room.rematchVotes ||= {};
      room.rematchVotes[player.id] = true;
      if (room.players.every((entry) => room.rematchVotes[entry.id])) {
        room.players.forEach((entry) => {
          entry.score = 0;
        });
        room.finished = false;
        room.winner = null;
        room.rematchVotes = {};
        room.tapState = {
          status: "lobby",
          durationSec: room.tapState.durationSec,
          countdownEndsAt: null,
          endsAt: null,
          ready: {}
        };
      }
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.broadcast();
      return;
    }
    if (payload?.type === "cup-start") {
      if (room.game !== "cup-hide" || !room.cupState || room.cupState.phase !== "lobby") return;
      if (room.players[0]?.id !== player.id) {
        socket.send(JSON.stringify({ type: "error", message: "Only the room host can start the match." }));
        return;
      }
      const requiredPerTeam = room.cupState.matchType === "2v2" ? 2 : 1;
      const team0 = room.players.filter((entry) => entry.team === 0);
      const team1 = room.players.filter((entry) => entry.team === 1);
      if (team0.length !== requiredPerTeam || team1.length !== requiredPerTeam) {
        socket.send(JSON.stringify({
          type: "error",
          message: `Need ${requiredPerTeam} player${requiredPerTeam > 1 ? "s" : ""} on each team to start.`
        }));
        return;
      }
      room.cupState.phase = "hiding";
      room.cupState.roundNumber = 1;
      room.cupState.hidingTeam = 0;
      room.cupState.hiderPicks = {};
      room.cupState.seekerPicks = {};
      room.cupState.teamScores = [0, 0];
      room.cupState.lastReveal = null;
      room.cupState.rematchVotes = {};
      room.finished = false;
      room.winner = null;
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.broadcast();
      return;
    }
    if (payload?.type === "cup-pick") {
      if (room.game !== "cup-hide" || !room.cupState) return;
      const cup = payload.cup;
      if (!Number.isInteger(cup) || cup < 0 || cup >= room.cupState.cupCount) {
        socket.send(JSON.stringify({ type: "error", message: "Choose a valid cup." }));
        return;
      }
      const { phase, hidingTeam } = room.cupState;
      if (phase === "hiding") {
        if (player.team !== hidingTeam) {
          socket.send(JSON.stringify({ type: "error", message: "Wait while the hiding team picks their cups." }));
          return;
        }
        if (Object.entries(room.cupState.hiderPicks).some(([playerId, pickedCup]) => playerId !== player.id && pickedCup === cup)) {
          socket.send(JSON.stringify({ type: "error", message: "Each teammate must hide under a different cup." }));
          return;
        }
        room.cupState.hiderPicks[player.id] = cup;
        const hiders = room.players.filter((entry) => entry.team === hidingTeam);
        if (hiders.every((entry) => Number.isInteger(room.cupState.hiderPicks[entry.id]))) {
          room.cupState.phase = "seeking";
        }
      } else if (phase === "seeking") {
        const seekingTeam = hidingTeam === 0 ? 1 : 0;
        if (player.team !== seekingTeam) {
          socket.send(JSON.stringify({ type: "error", message: "Wait while the seeking team guesses." }));
          return;
        }
        if (Object.entries(room.cupState.seekerPicks).some(([playerId, pickedCup]) => playerId !== player.id && pickedCup === cup)) {
          socket.send(JSON.stringify({ type: "error", message: "Each teammate must guess a different cup." }));
          return;
        }
        room.cupState.seekerPicks[player.id] = cup;
        const seekers = room.players.filter((entry) => entry.team === seekingTeam);
        if (seekers.every((entry) => Number.isInteger(room.cupState.seekerPicks[entry.id]))) {
          const hiderValues = Object.values(room.cupState.hiderPicks);
          const seekerSet = new Set(Object.values(room.cupState.seekerPicks));
          let foundCount = 0;
          let hiddenCount = 0;
          for (const hiderCup of hiderValues) {
            if (seekerSet.has(hiderCup)) foundCount += 1;
            else hiddenCount += 1;
          }
          room.cupState.teamScores[seekingTeam] += foundCount;
          room.cupState.teamScores[hidingTeam] += hiddenCount;
          room.players.forEach((entry) => {
            entry.score = room.cupState.teamScores[entry.team] || 0;
          });
          room.cupState.lastReveal = {
            roundNumber: room.cupState.roundNumber,
            hidingTeam,
            hiderPicks: { ...room.cupState.hiderPicks },
            seekerPicks: { ...room.cupState.seekerPicks },
            foundCount,
            hiddenCount
          };
          if (room.cupState.roundNumber >= room.cupState.rounds) {
            room.cupState.phase = "finished";
            room.finished = true;
            const [score0, score1] = room.cupState.teamScores;
            room.winner = score0 === score1 ? "draw" : score0 > score1 ? { team: 0 } : { team: 1 };
          } else {
            room.cupState.phase = "reveal";
          }
        }
      } else {
        socket.send(JSON.stringify({ type: "error", message: "Cup picks are not open right now." }));
        return;
      }
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.broadcast();
      return;
    }
    if (payload?.type === "cup-next") {
      if (room.game !== "cup-hide" || !room.cupState || room.cupState.phase !== "reveal") return;
      room.cupState.roundNumber += 1;
      room.cupState.hidingTeam = room.cupState.hidingTeam === 0 ? 1 : 0;
      room.cupState.phase = "hiding";
      room.cupState.hiderPicks = {};
      room.cupState.seekerPicks = {};
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.broadcast();
      return;
    }
    if (payload?.type === "cup-rematch") {
      if (room.game !== "cup-hide" || !room.cupState || room.cupState.phase !== "finished") {
        socket.send(JSON.stringify({ type: "error", message: "A rematch is not available yet." }));
        return;
      }
      room.cupState.rematchVotes ||= {};
      room.cupState.rematchVotes[player.id] = true;
      if (room.players.every((entry) => room.cupState.rematchVotes[entry.id])) {
        room.cupState.phase = "hiding";
        room.cupState.roundNumber = 1;
        room.cupState.hidingTeam = 0;
        room.cupState.hiderPicks = {};
        room.cupState.seekerPicks = {};
        room.cupState.teamScores = [0, 0];
        room.cupState.lastReveal = null;
        room.cupState.rematchVotes = {};
        room.finished = false;
        room.winner = null;
        room.players.forEach((entry) => {
          entry.score = 0;
        });
      }
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.broadcast();
      return;
    }
    if (payload?.type === "coinflip-guess") {
      if (room.game !== "coinflip" || room.finished || !["heads", "tails"].includes(payload.guess) || room.players.length !== 2) {
        socket.send(JSON.stringify({ type: "error", message: "That Coin Flip guess is not available." }));
        return;
      }
      if (player.guess) {
        socket.send(JSON.stringify({ type: "error", message: "Your guess is already locked for this flip." }));
        return;
      }
      player.guess = payload.guess;
      if (room.players.every((entry) => entry.guess)) {
        const guesses = Object.fromEntries(room.players.map((entry) => [entry.id, entry.guess]));
        room.lastFlip = crypto.getRandomValues(new Uint8Array(1))[0] & 1 ? "heads" : "tails";
        room.lastGuesses = guesses;
        room.roundNumber += 1;
        room.players.forEach((entry) => {
          if (entry.guess === room.lastFlip) entry.score += 1;
          entry.guess = null;
        });
        const winners = room.players.filter((entry) => entry.score >= room.targetScore);
        if (winners.length > 0) {
          room.finished = true;
          room.winner = winners.length === 1 ? winners[0].id : "draw";
        }
      }
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.broadcast();
      return;
    }
    if (payload?.type === "coinflip-rematch") {
      if (room.game !== "coinflip" || !room.finished || room.rematchVotes[player.id]) {
        socket.send(JSON.stringify({ type: "error", message: "A Coin Flip rematch is not available yet." }));
        return;
      }
      room.rematchVotes[player.id] = true;
      if (room.players.every((entry) => room.rematchVotes[entry.id])) {
        room.players.forEach((entry) => {
          entry.score = 0;
          entry.guess = null;
        });
        room.finished = false;
        room.winner = null;
        room.roundNumber = 0;
        room.lastFlip = null;
        room.lastGuesses = null;
        room.rematchVotes = {};
      }
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.broadcast();
      return;
    }
    if (payload?.type === "territory-move") {
      if (room.game === "territory") room.territory.delta = [];
      if (room.game !== "territory" || !moveTerritoryPlayer(room, player, payload.direction, now)) {
        socket.send(JSON.stringify({ type: "error", message: "That Territory Loop move is not valid yet." }));
        return;
      }
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.broadcast();
      return;
    }
    if (payload?.type === "team") {
      if (room.mode !== "teams" || room.finished || !Number.isInteger(payload.team) || payload.team < 0 || payload.team >= room.teamCount) {
        socket.send(JSON.stringify({ type: "error", message: "That team selection is not valid." }));
        return;
      }
      if (room.game === "voxel-shooter" && room.players.some((entry) => entry.kills > 0)) {
        socket.send(JSON.stringify({ type: "error", message: "Teams are locked after the first elimination." }));
        return;
      }
      if (room.game === "cup-hide") {
        if (room.cupState?.phase !== "lobby") {
          socket.send(JSON.stringify({ type: "error", message: "Teams are locked once the match starts." }));
          return;
        }
        const maxPerTeam = room.cupState.matchType === "2v2" ? 2 : 1;
        const targetCount = room.players.filter((entry) => entry.id !== player.id && entry.team === payload.team).length;
        if (targetCount >= maxPerTeam) {
          socket.send(JSON.stringify({ type: "error", message: `Team ${payload.team + 1} is already full.` }));
          return;
        }
      }
      player.team = payload.team;
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.broadcast();
      return;
    }
    if (payload?.type === "rematch") {
      if (room.game !== "voxel-shooter" || !room.finished) {
        socket.send(JSON.stringify({ type: "error", message: "A rematch is not available yet." }));
        return;
      }
      player.rematchVote = true;
      const humanPlayers = room.players.filter((entry) => !entry.bot);
      if (humanPlayers.length > 0 && humanPlayers.every((entry) => entry.rematchVote)) {
        room.finished = false;
        room.winner = null;
        room.lastTickAt = now;
        room.players.forEach((entry, index) => {
          entry.score = 0;
          entry.progress = 0;
          entry.finished = false;
          entry.kills = 0;
          entry.deaths = 0;
          entry.health = 100;
          entry.alive = true;
          entry.rematchVote = false;
          delete entry.respawnAt;
          delete entry.lastShotAt;
          Object.assign(entry, spawnPoint(index));
          entry.yaw = Math.PI;
          entry.pitch = 0;
          entry.lastPositionAt = now;
        });
      }
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.scheduleNextAlarm(room);
      await this.broadcast();
      return;
    }
    if (payload?.type === "position") {
      if (room.game !== "voxel-shooter" || room.finished || !player.alive || !Number.isFinite(payload.x) || !Number.isFinite(payload.z) || !Number.isFinite(payload.yaw) || !Number.isFinite(payload.pitch) || Math.abs(payload.x) > 21.8 || Math.abs(payload.z) > 21.8 || Math.abs(payload.pitch) > 1.4) {
        socket.send(JSON.stringify({ type: "error", message: "That player position is not valid." }));
        return;
      }
      if (now - (player.lastPositionAt || 0) < 90) return;
      if (player.lastPositionAt) {
        const elapsed = Math.min((now - player.lastPositionAt) / 1e3, 1);
        const distance = Math.hypot(payload.x - player.x, payload.z - player.z);
        if (distance > elapsed * 10 + 0.75) {
          socket.send(JSON.stringify({ type: "error", message: "Movement exceeded the arena speed limit." }));
          return;
        }
      }
      if (isShooterPathBlocked(player.x, player.z, payload.x, payload.z)) {
        socket.send(JSON.stringify({ type: "error", message: "Movement cannot pass through arena blocks." }));
        return;
      }
      player.x = payload.x;
      player.z = payload.z;
      player.yaw = normalizeAngle(payload.yaw);
      player.pitch = Math.max(-1.35, Math.min(1.35, payload.pitch));
      player.lastPositionAt = now;
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.broadcast();
      return;
    }
    if (payload?.type === "shoot") {
      if (room.game !== "voxel-shooter" || room.finished || !player.alive) return;
      if (now - (player.lastShotAt || 0) < 300) return;
      if (payload.yaw !== void 0 && !Number.isFinite(payload.yaw) || payload.pitch !== void 0 && !Number.isFinite(payload.pitch)) {
        socket.send(JSON.stringify({ type: "error", message: "That aim direction is not valid." }));
        return;
      }
      player.lastShotAt = now;
      if (Number.isFinite(payload.yaw)) player.yaw = normalizeAngle(payload.yaw);
      if (Number.isFinite(payload.pitch)) player.pitch = Math.max(-1.35, Math.min(1.35, payload.pitch));
      const target = findShooterTarget(room, player);
      if (target) {
        target.health = Math.max(0, target.health - 34);
        if (target.health === 0) {
          target.alive = false;
          target.deaths += 1;
          target.respawnAt = now + 1300;
          player.kills += 1;
          player.score = player.kills;
          const teamScores = getTeamScores(room.players, room.teamCount);
          if (room.mode === "teams" && teamScores[player.team] >= 10) {
            room.finished = true;
            room.winner = { team: player.team };
          } else if (room.mode === "ffa" && player.kills >= 10) {
            room.finished = true;
            room.winner = { playerId: player.id };
          }
        }
      }
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.broadcast();
      await this.scheduleNextAlarm(room);
      return;
    }
    if (payload?.type !== "score" || !Number.isFinite(payload.score) || payload.score < 0 || payload.score > 1e9 || !Number.isFinite(payload.progress) || payload.progress < 0 || payload.progress > 1 || typeof payload.finished !== "boolean") {
      socket.send(JSON.stringify({ type: "error", message: "That game update is not valid." }));
      return;
    }
    if (now - (player.lastUpdateAt || 0) < 200) return;
    player.score = Math.floor(payload.score);
    player.progress = payload.progress;
    player.finished = payload.finished;
    player.lastUpdateAt = now;
    await this.ctx.storage.put(ROOM_KEY, room);
    await this.broadcast();
  }
  async webSocketClose(socket, code, reason) {
    if (code >= 1e3 && code < 5e3 && ![1004, 1005, 1006, 1015].includes(code)) {
      socket.close(code, reason);
    } else {
      socket.close();
    }
    await this.broadcast(socket);
    const room = await this.ctx.storage.get(ROOM_KEY);
    if (room) await this.syncDirectory(room);
  }
  async alarm() {
    const room = await this.ctx.storage.get(ROOM_KEY);
    if (!room) return;
    if (room.game === "territory") ensureTerritory(room);
    const now = Date.now();
    if (now >= room.expiresAt) {
      await this.ctx.storage.delete(ROOM_KEY);
      await this.removeDirectory(room.code);
      return;
    }
    initializeRoomTeams(room);
    const elapsed = Math.min(now - room.lastTickAt, 5e3) / 1e3;
    if (room.game === "territory") {
      room.territory.delta = [];
      const { width, height } = room.territory;
      for (const player of room.players.filter((entry) => entry.bot)) {
        const current = player.territoryDirection;
        const turnRight = { x: -current.y, y: current.x };
        const turnLeft = { x: current.y, y: -current.x };
        const preferred = player.territoryTurns % 12 === 0 ? turnRight : current;
        const options = [preferred, turnRight, turnLeft].filter((direction2, index, list) => list.findIndex((entry) => entry.x === direction2.x && entry.y === direction2.y) === index);
        const direction = options.find((option) => {
          const x = player.territoryX + option.x;
          const y = player.territoryY + option.y;
          return x >= 0 && x < width && y >= 0 && y < height && !player.territoryTrail.some((cell) => cell.x === x && cell.y === y);
        }) || turnRight;
        moveTerritoryPlayer(room, player, direction, now);
      }
    }
    for (const player of room.players) {
      if (player.bot && room.game !== "territory") player.score += elapsed * player.rate;
      if (player.respawnAt && player.respawnAt <= now) {
        Object.assign(player, spawnPoint(room.players.indexOf(player)));
        player.health = 100;
        player.alive = true;
        delete player.respawnAt;
      }
    }
    if (["space-tap", "click-speed"].includes(room.game) && room.tapState?.status === "playing" && room.tapState.endsAt && now >= room.tapState.endsAt) {
      this.finalizeTapMatch(room);
    }
    room.lastTickAt = now;
    await this.ctx.storage.put(ROOM_KEY, room);
    await this.broadcast();
    await this.scheduleNextAlarm(room);
  }
  finalizeTapMatch(room) {
    if (!room.tapState || room.finished) return;
    room.tapState.status = "finished";
    room.finished = true;
    const [first, second] = room.players;
    if (!second) {
      room.winner = first?.id || null;
    } else if (first.score === second.score) {
      room.winner = "draw";
    } else {
      room.winner = first.score > second.score ? first.id : second.id;
    }
  }
  async scheduleNextAlarm(room) {
    const now = Date.now();
    const botTick = room.players.some((player) => player.bot) ? now + 1e3 : room.expiresAt;
    const respawn = room.players.filter((player) => player.respawnAt).reduce((next, player) => Math.min(next, player.respawnAt), room.expiresAt);
    const tapEnds = ["space-tap", "click-speed"].includes(room.game) && room.tapState?.status === "playing" && room.tapState.endsAt ? room.tapState.endsAt : room.expiresAt;
    await this.ctx.storage.setAlarm(Math.min(botTick, respawn, tapEnds, room.expiresAt));
  }
  async removeDirectory(code) {
    if (!code) return;
    if (!this.env?.ARCADE_DIRECTORY) throw new Error("The arcade directory binding is missing.");
    const directory = this.env.ARCADE_DIRECTORY.get(
      this.env.ARCADE_DIRECTORY.idFromName("arcade-directory")
    );
    const response = await directory.fetch(new Request("https://directory/room/remove", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code })
    }));
    if (!response.ok) throw new Error("The arcade directory could not remove an expired room.");
  }
  async broadcast(excludeSocket) {
    const room = await this.ctx.storage.get(ROOM_KEY);
    if (!room) return;
    const connectedTokens = /* @__PURE__ */ new Set();
    const sockets = this.ctx.getWebSockets().filter(
      (socket) => socket !== excludeSocket && socket.readyState === 1
    );
    for (const socket of sockets) {
      const attachment = socket.deserializeAttachment();
      if (attachment?.token) connectedTokens.add(attachment.token);
    }
    initializeRoomTeams(room);
    const players = room.players.map((player) => ({
      id: player.id,
      name: player.name,
      score: player.score,
      progress: player.progress,
      finished: player.finished,
      bot: player.bot,
      team: player.team,
      x: player.x,
      z: player.z,
      yaw: player.yaw,
      pitch: player.pitch,
      health: player.health,
      alive: player.alive,
      kills: player.kills,
      deaths: player.deaths,
      rematchVote: Boolean(player.rematchVote),
      hasGuessed: Boolean(player.guess),
      territoryX: player.territoryX,
      territoryY: player.territoryY,
      territoryTrail: player.territoryTrail,
      connected: player.bot || connectedTokens.has(player.token)
    }));
    const state = {
      type: "state",
      game: room.game,
      mapSize: room.mapSize || "standard",
      mapWidth: room.territory?.width,
      mapHeight: room.territory?.height,
      mode: room.mode,
      teamCount: room.teamCount,
      teamScores: room.game === "cup-hide" && room.cupState ? room.cupState.teamScores : getTeamScores(room.players, room.teamCount),
      targetScore: room.targetScore,
      tapState: room.tapState || null,
      roundNumber: room.roundNumber,
      lastFlip: room.lastFlip,
      lastGuesses: room.lastGuesses,
      rematchVotes: room.rematchVotes,
      finished: Boolean(room.finished),
      winner: room.winner || null,
      players,
      chatMessages: room.chatMessages || []
    };
    for (const socket of sockets) {
      const attachment = socket.deserializeAttachment() || {};
      const viewer = room.players.find((entry) => entry.token === attachment.token);
      let cupStatePayload;
      if (room.game === "cup-hide" && room.cupState) {
        const { cupState } = room;
        const canSeeHiderPicks = cupState.phase === "reveal" || cupState.phase === "finished" || viewer && viewer.team === cupState.hidingTeam;
        const canSeeSeekerPicks = cupState.phase === "reveal" || cupState.phase === "finished" || viewer && viewer.team !== cupState.hidingTeam;
        cupStatePayload = {
          matchType: cupState.matchType,
          cupCount: cupState.cupCount,
          rounds: cupState.rounds,
          roundNumber: cupState.roundNumber,
          phase: cupState.phase,
          hidingTeam: cupState.hidingTeam,
          teamScores: cupState.teamScores,
          hiderPickedIds: Object.keys(cupState.hiderPicks || {}),
          seekerPickedIds: Object.keys(cupState.seekerPicks || {}),
          hiderPicks: canSeeHiderPicks ? cupState.hiderPicks : {},
          seekerPicks: canSeeSeekerPicks ? cupState.seekerPicks : {},
          lastReveal: cupState.lastReveal,
          rematchVotes: cupState.rematchVotes || {}
        };
      }
      if (room.game === "territory" && room.territory) {
        const needsFullMap = !Number.isInteger(attachment.territoryRevision) || attachment.territoryRevision < room.territory.revision - 1;
        const territory = {
          width: room.territory.width,
          height: room.territory.height,
          revision: room.territory.revision,
          ...needsFullMap ? { owners: room.territory.owners } : { delta: room.territory.delta }
        };
        socket.send(JSON.stringify({ ...state, territory }));
        socket.serializeAttachment({
          ...attachment,
          territoryRevision: room.territory.revision
        });
      } else {
        socket.send(JSON.stringify({
          ...state,
          ...cupStatePayload ? { cupState: cupStatePayload } : {}
        }));
      }
    }
  }
};
var ArcadeChatRoom = class {
  static {
    __name(this, "ArcadeChatRoom");
  }
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }
  getDirectory() {
    if (!this.env?.ARCADE_DIRECTORY) throw new Error("The arcade directory binding is missing.");
    return this.env.ARCADE_DIRECTORY.get(
      this.env.ARCADE_DIRECTORY.idFromName("arcade-directory")
    );
  }
  async syncDirectory(room) {
    const directory = this.getDirectory();
    const response = await directory.fetch(new Request("https://directory/chat/room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: room.code,
        name: room.name,
        ownerId: room.ownerId,
        owner: room.owner,
        visibility: room.visibility,
        onlineCount: new Set(this.ctx.getWebSockets().filter((socket) => socket.readyState === 1).map((socket) => socket.deserializeAttachment()?.profileId)).size,
        createdAt: room.createdAt,
        expiresAt: room.expiresAt
      })
    }));
    if (!response.ok) throw new Error("The chat directory rejected the room update.");
  }
  async isChatAdmin(profileId) {
    const directory = this.getDirectory();
    const response = await directory.fetch(new Request("https://directory/chat/admin/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId })
    }));
    if (!response.ok) throw new Error("Could not verify chat administrator access.");
    return (await response.json()).isAdmin === true;
  }
  async isGloballyBanned(profileId) {
    const directory = this.getDirectory();
    const response = await directory.fetch(new Request("https://directory/chat/admin/ban-check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId })
    }));
    if (!response.ok) throw new Error("Could not verify Arcade chat ban status.");
    return (await response.json()).isBanned === true;
  }
  async checkGlobalCooldown(profileId) {
    const response = await this.getDirectory().fetch(new Request("https://directory/chat/admin/global-cooldown-check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId })
    }));
    if (!response.ok) throw new Error("Could not verify Arcade chat cooldown status.");
    return (await response.json()).cooldown || null;
  }
  async listGlobalCooldowns(profileId) {
    const response = await this.getDirectory().fetch(new Request("https://directory/chat/admin/global-cooldowns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId })
    }));
    if (!response.ok) throw new Error("Could not load chat-wide cooldowns.");
    const result = await response.json();
    return result.cooldowns || [];
  }
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === "POST" && url.pathname === "/create") {
      const existing = await this.ctx.storage.get("chat-room");
      if (existing) return jsonResponse2({ error: "That chat code is already in use." }, 409);
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse2({ error: "Send a valid chat room setup." }, 400);
      }
      if (!CHAT_ROOM_CODE_PATTERN2.test(body?.code || "") || typeof body.name !== "string" || body.name.trim().length < 2 || body.name.trim().length > 32 || !CHAT_PROFILE_ID_PATTERN.test(body.ownerId || "") || typeof body.owner !== "string" || body.owner.trim().length < 2 || body.owner.trim().length > 18 || !["public", "private"].includes(body.visibility)) {
        return jsonResponse2({ error: "That chat room setup is not valid." }, 400);
      }
      const now = Date.now();
      const room = {
        code: body.code,
        name: body.name.trim(),
        ownerId: body.ownerId,
        owner: body.owner.trim(),
        visibility: body.visibility,
        locked: false,
        createdAt: now,
        updatedAt: now,
        expiresAt: now + CHAT_ROOM_TTL,
        messages: [],
        bannedUsers: [],
        mutedUsers: []
      };
      await this.ctx.storage.put("chat-room", room);
      await this.ctx.storage.setAlarm(room.expiresAt);
      await this.syncDirectory(room);
      return jsonResponse2({ room: this.publicRoom(room) }, 201);
    }
    if (request.method === "GET" && url.pathname === "/ws") {
      if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
        return jsonResponse2({ error: "A WebSocket connection is required." }, 426);
      }
      const profileId = url.searchParams.get("profileId") || "";
      const username = url.searchParams.get("username") || "";
      const room = await this.ctx.storage.get("chat-room");
      if (!room || room.expiresAt <= Date.now()) {
        return jsonResponse2({ error: "Chat room not found." }, 404);
      }
      if (!CHAT_PROFILE_ID_PATTERN.test(profileId) || username.length < 2 || username.length > 18) {
        return jsonResponse2({ error: "A valid Arcade profile is required." }, 401);
      }
      const isAdmin = await this.isChatAdmin(profileId);
      if (await this.isGloballyBanned(profileId)) {
        return jsonResponse2({ error: "You are banned from Arcade chat." }, 403);
      }
      if ((room.bannedUsers || []).some((entry) => entry.profileId === profileId) || (room.kickedUsers || []).includes(profileId)) {
        return jsonResponse2({ error: "You are banned from this chat room." }, 403);
      }
      if (room.locked && profileId !== room.ownerId && !isAdmin) {
        return jsonResponse2({ error: "This chat room is locked by its host." }, 403);
      }
      room.bannedUsers ||= [];
      room.mutedUsers ||= [];
      const pair = new globalThis.WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ profileId, username, isAdmin, lastMessageAt: 0 });
      room.updatedAt = Date.now();
      room.expiresAt = room.updatedAt + CHAT_ROOM_TTL;
      await this.ctx.storage.put("chat-room", room);
      await this.ctx.storage.setAlarm(room.expiresAt);
      await this.broadcast();
      await this.syncDirectory(room);
      return new Response(null, { status: 101, webSocket: client });
    }
    if (request.method === "POST" && url.pathname === "/kick") {
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse2({ error: "Send a valid kick request." }, 400);
      }
      const room = await this.ctx.storage.get("chat-room");
      if (!room) return jsonResponse2({ error: "Chat room not found." }, 404);
      const kicked = await this.kickProfile(room, body?.actorProfileId, body?.targetProfileId);
      if (!kicked.success) return jsonResponse2({ error: kicked.error }, kicked.status);
      return jsonResponse2({ success: true });
    }
    return jsonResponse2({ error: "Not found." }, 404);
  }
  publicRoom(room) {
    return {
      code: room.code,
      name: room.name,
      owner: room.owner,
      visibility: room.visibility,
      locked: room.locked === true,
      createdAt: room.createdAt,
      expiresAt: room.expiresAt
    };
  }
  async kickProfile(room, actorProfileId, targetProfileId) {
    return this.manageRoom(room, actorProfileId, "kick", { targetProfileId });
  }
  async manageRoom(room, actorProfileId, action, details = {}) {
    if (!CHAT_PROFILE_ID_PATTERN.test(actorProfileId || "")) {
      return { success: false, status: 400, error: "A valid Arcade profile is required." };
    }
    const isAdmin = await this.isChatAdmin(actorProfileId);
    const isHost = room.ownerId === actorProfileId;
    const canManageRoom = isAdmin || isHost;
    if (!canManageRoom) {
      return { success: false, status: 403, error: "Room host or chat administrator access is required." };
    }
    const targetProfileId = details.targetProfileId;
    if (["kick", "ban", "unban", "mute", "unmute", "global-ban", "global-ghost-ban"].includes(action)) {
      if (!CHAT_PROFILE_ID_PATTERN.test(targetProfileId || "") || targetProfileId === actorProfileId) {
        return { success: false, status: 400, error: "Choose another valid Arcade profile." };
      }
      if (!isAdmin) {
        return { success: false, status: 403, error: "Chat administrator access is required for member moderation." };
      }
    }
    if (["cooldown", "clear-cooldown"].includes(action)) {
      if (!CHAT_PROFILE_ID_PATTERN.test(targetProfileId || "") || targetProfileId === actorProfileId) {
        return { success: false, status: 400, error: "Choose another valid Arcade profile." };
      }
    }
    if (["global-cooldown", "clear-global-cooldown"].includes(action)) {
      if (!isAdmin) {
        return { success: false, status: 403, error: "Chat administrator access is required for chat-wide cooldowns." };
      }
      if (!CHAT_PROFILE_ID_PATTERN.test(targetProfileId || "") || targetProfileId === actorProfileId) {
        return { success: false, status: 400, error: "Choose another valid Arcade profile." };
      }
    }
    if (action === "delete-message") {
      if (!isAdmin || typeof details.messageId !== "string" || details.messageId.length > 64) {
        return { success: false, status: 403, error: "Chat administrator access is required to delete messages." };
      }
      const messages = room.messages || [];
      const remaining = messages.filter((message) => message.id !== details.messageId);
      if (remaining.length === messages.length) {
        return { success: false, status: 404, error: "That message is no longer in the room." };
      }
      room.messages = remaining;
    } else if (action === "kick" || action === "ban" || action === "global-ban" || action === "global-ghost-ban") {
      if (action === "global-ban" || action === "global-ghost-ban") {
        const target = this.ctx.getWebSockets().find((socket) => socket.deserializeAttachment()?.profileId === targetProfileId);
        const directoryAction = action === "global-ghost-ban" ? "global-ghost-ban" : "global-ban";
        const response = await this.getDirectory().fetch(new Request(`https://directory/chat/admin/${directoryAction}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            profileId: actorProfileId,
            username: "",
            targetProfileId,
            targetUsername: details.targetUsername || target?.deserializeAttachment()?.username
          })
        }));
        if (!response.ok) {
          const result = await response.json();
          return { success: false, status: response.status, error: result.error || "Could not update this profile ban." };
        }
      } else if (action === "ban") {
        const target = this.ctx.getWebSockets().find((socket) => socket.deserializeAttachment()?.profileId === targetProfileId);
        if (!target) return { success: false, status: 404, error: "That member is no longer in this room." };
        room.bannedUsers = [...(room.bannedUsers || []).filter((entry) => entry.profileId !== targetProfileId), {
          profileId: targetProfileId,
          username: target.deserializeAttachment()?.username || "Arcade member",
          bannedAt: Date.now(),
          bannedBy: actorProfileId
        }];
      } else if (!this.ctx.getWebSockets().some((socket) => socket.readyState === 1 && socket.deserializeAttachment()?.profileId === targetProfileId)) {
        return { success: false, status: 404, error: "That member is no longer in this room." };
      }
      if (action !== "global-ghost-ban") {
        const targets = this.ctx.getWebSockets().filter((socket) => socket.readyState === 1 && socket.deserializeAttachment()?.profileId === targetProfileId);
        for (const socket of targets) socket.close(4003, action === "ban" || action === "global-ban" ? "Banned from Arcade chat" : "Removed from this chat room");
      }
    } else if (action === "unban") {
      room.bannedUsers = (room.bannedUsers || []).filter((entry) => entry.profileId !== targetProfileId);
      room.kickedUsers = (room.kickedUsers || []).filter((profileId) => profileId !== targetProfileId);
    } else if (action === "mute" || action === "unmute") {
      if (!this.ctx.getWebSockets().some((socket) => socket.readyState === 1 && socket.deserializeAttachment()?.profileId === targetProfileId)) {
        return { success: false, status: 404, error: "That member is no longer in this room." };
      }
      const target = this.ctx.getWebSockets().find((socket) => socket.deserializeAttachment()?.profileId === targetProfileId);
      room.mutedUsers = (room.mutedUsers || []).filter((entry) => entry.profileId !== targetProfileId);
      if (action === "mute") {
        room.mutedUsers.push({
          profileId: targetProfileId,
          username: target.deserializeAttachment()?.username || "Arcade member",
          mutedAt: Date.now()
        });
      }
    } else if (action === "cooldown" || action === "clear-cooldown") {
      if (!isAdmin && await this.isChatAdmin(targetProfileId)) {
        return { success: false, status: 403, error: "Hosts cannot place a cooldown on a chat administrator." };
      }
      const now = Date.now();
      pruneCooldowns(room, now);
      room.cooldownUsers = (room.cooldownUsers || []).filter((entry) => entry.profileId !== targetProfileId);
      if (action === "cooldown") {
        const durationSec = Number(details.durationSec ?? 30);
        if (!Number.isInteger(durationSec) || durationSec < MIN_MANUAL_COOLDOWN_SEC || durationSec > MAX_MANUAL_COOLDOWN_SEC2) {
          return {
            success: false,
            status: 400,
            error: `Choose a cooldown between ${MIN_MANUAL_COOLDOWN_SEC} and ${MAX_MANUAL_COOLDOWN_SEC2} seconds.`
          };
        }
        const target = this.ctx.getWebSockets().find((socket) => socket.deserializeAttachment()?.profileId === targetProfileId);
        if (!target) {
          return { success: false, status: 404, error: "That member is no longer in this room." };
        }
        const actorSocket = this.ctx.getWebSockets().find((socket) => socket.deserializeAttachment()?.profileId === actorProfileId);
        room.cooldownUsers.push({
          profileId: targetProfileId,
          userKey: targetProfileId,
          username: target.deserializeAttachment()?.username || "Arcade member",
          until: now + durationSec * 1e3,
          kind: "manual",
          byRole: isAdmin ? "admin" : "host",
          byUsername: actorSocket?.deserializeAttachment()?.username || (isAdmin ? "Admin" : room.owner)
        });
      }
    } else if (action === "global-cooldown" || action === "clear-global-cooldown") {
      const durationSec = Number(details.durationSec ?? 30);
      if (action === "global-cooldown" && (!Number.isInteger(durationSec) || durationSec < MIN_MANUAL_COOLDOWN_SEC || durationSec > MAX_MANUAL_COOLDOWN_SEC2)) {
        return {
          success: false,
          status: 400,
          error: `Choose a cooldown between ${MIN_MANUAL_COOLDOWN_SEC} and ${MAX_MANUAL_COOLDOWN_SEC2} seconds.`
        };
      }
      const target = this.ctx.getWebSockets().find((socket) => socket.deserializeAttachment()?.profileId === targetProfileId);
      const response = await this.getDirectory().fetch(new Request(
        `https://directory/chat/admin/${action === "global-cooldown" ? "global-cooldown-set" : "global-cooldown-clear"}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            profileId: actorProfileId,
            username: "",
            targetProfileId,
            targetUsername: target?.deserializeAttachment()?.username || "Arcade member",
            durationSec
          })
        }
      ));
      if (!response.ok) {
        const result = await response.json();
        return { success: false, status: response.status, error: result.error || "Could not update the chat-wide cooldown." };
      }
    } else if (action === "lock") {
      if (typeof details.locked !== "boolean") {
        return { success: false, status: 400, error: "Choose whether the room should be locked." };
      }
      room.locked = details.locked;
    } else if (action === "update-room") {
      const name = typeof details.name === "string" ? details.name.trim() : "";
      if (name.length < 2 || name.length > 32 || !["public", "private"].includes(details.visibility)) {
        return { success: false, status: 400, error: "Use a room name from 2 to 32 characters and choose a visibility." };
      }
      room.name = name;
      room.visibility = details.visibility;
    } else if (action === "transfer-host") {
      if (!CHAT_PROFILE_ID_PATTERN.test(targetProfileId || "") || !this.ctx.getWebSockets().some((socket) => socket.readyState === 1 && socket.deserializeAttachment()?.profileId === targetProfileId)) {
        return { success: false, status: 404, error: "Choose a member who is currently in this room." };
      }
      room.ownerId = targetProfileId;
      const newHost = this.ctx.getWebSockets().find((socket) => socket.deserializeAttachment()?.profileId === targetProfileId)?.deserializeAttachment();
      room.owner = newHost?.username || room.owner;
    } else if (action === "close-room") {
      await this.ctx.storage.delete("chat-room");
      const response = await this.getDirectory().fetch(new Request("https://directory/chat/room/remove", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: room.code })
      }));
      if (!response.ok) throw new Error("The chat directory could not remove the closed room.");
      for (const socket of this.ctx.getWebSockets()) {
        if (socket.readyState === 1) socket.close(4004, "This chat room was closed.");
      }
      return { success: true, closed: true };
    } else if (![
      "kick",
      "ban",
      "global-ban",
      "global-ghost-ban",
      "delete-message",
      "unban",
      "mute",
      "unmute",
      "cooldown",
      "clear-cooldown",
      "global-cooldown",
      "clear-global-cooldown",
      "lock",
      "update-room",
      "transfer-host",
      "close-room"
    ].includes(action)) {
      return { success: false, status: 400, error: "Choose a supported room action." };
    }
    room.updatedAt = Date.now();
    room.expiresAt = room.updatedAt + CHAT_ROOM_TTL;
    await this.ctx.storage.put("chat-room", room);
    await this.ctx.storage.setAlarm(room.expiresAt);
    await this.broadcast();
    await this.syncDirectory(room);
    return { success: true };
  }
  async webSocketMessage(socket, message) {
    let payload;
    try {
      payload = JSON.parse(typeof message === "string" ? message : new TextDecoder().decode(message));
    } catch {
      socket.send(JSON.stringify({ type: "error", message: "That chat message could not be understood." }));
      return;
    }
    const attachment = socket.deserializeAttachment();
    const room = await this.ctx.storage.get("chat-room");
    if (!room || !attachment?.profileId) return;
    if (await this.isGloballyBanned(attachment.profileId)) {
      socket.close(4003, "Banned from Arcade chat");
      return;
    }
    if ((room.bannedUsers || []).some((entry) => entry.profileId === attachment.profileId) || (room.kickedUsers || []).includes(attachment.profileId)) {
      socket.close(4003, "Banned from this chat room");
      return;
    }
    if (payload?.type === "kick") {
      const result = await this.kickProfile(room, attachment.profileId, payload.targetProfileId);
      if (!result.success) socket.send(JSON.stringify({ type: "error", message: result.error }));
      return;
    }
    if (payload?.type === "manage") {
      const result = await this.manageRoom(room, attachment.profileId, payload.action, payload);
      if (!result.success) socket.send(JSON.stringify({ type: "error", message: result.error }));
      return;
    }
    if (payload?.type !== "chat" || typeof payload.text !== "string") {
      socket.send(JSON.stringify({ type: "error", message: "Send a text chat message." }));
      return;
    }
    if (payload.text.length > 1e3) {
      socket.send(JSON.stringify({ type: "error", message: "Messages must be between 1 and 500 characters." }));
      return;
    }
    const text = sanitizeChatText(payload.text);
    if (!text || text.length > 500) {
      socket.send(JSON.stringify({ type: "error", message: "Messages must be between 1 and 500 characters." }));
      return;
    }
    if (await isChatGhostBanned(this.env, attachment.profileId)) return;
    const callMatch = text.match(CALL_ADMIN_COMMAND_PATTERN);
    if (callMatch) {
      const result = await triggerCallAdmin(this.env, {
        profileId: attachment.profileId,
        callerKey: attachment.profileId,
        username: attachment.username,
        roomCode: room.code,
        roomName: room.name,
        source: "after-hours-chat",
        reason: (callMatch[2] || "").trim()
      });
      socket.send(JSON.stringify({
        type: result.ok ? "system" : "error",
        message: result.message,
        ...result.cooldownUntil ? { callAdminCooldownUntil: result.cooldownUntil } : {}
      }));
      return;
    }
    if ((room.mutedUsers || []).some((entry) => entry.profileId === attachment.profileId)) {
      socket.send(JSON.stringify({ type: "error", message: "You are muted in this chat room." }));
      return;
    }
    const globalCooldown = await this.checkGlobalCooldown(attachment.profileId);
    if (globalCooldown) {
      const remainingSec = Math.max(1, Math.ceil((globalCooldown.until - Date.now()) / 1e3));
      socket.send(JSON.stringify({
        type: "error",
        message: `You are on a chat-wide cooldown (${formatCooldownDuration(remainingSec)} remaining).`,
        cooldownUntil: globalCooldown.until
      }));
      return;
    }
    const now = Date.now();
    const spamCheck = checkAndRecordChatSpam(room, attachment.profileId, attachment.username, now);
    if (spamCheck.blocked) {
      if (spamCheck.persist) {
        await this.ctx.storage.put("chat-room", room);
        await this.broadcast();
      }
      socket.send(JSON.stringify({
        type: "error",
        message: spamCheck.message,
        cooldownUntil: spamCheck.until
      }));
      return;
    }
    attachment.lastMessageAt = now;
    socket.serializeAttachment(attachment);
    room.messages = [...room.messages || [], {
      id: crypto.randomUUID(),
      username: attachment.username,
      text,
      createdAt: now
    }].slice(-CHAT_MESSAGE_LIMIT);
    room.updatedAt = now;
    room.expiresAt = now + CHAT_ROOM_TTL;
    await this.ctx.storage.put("chat-room", room);
    await this.ctx.storage.setAlarm(room.expiresAt);
    await this.broadcast();
    await this.syncDirectory(room);
  }
  async webSocketClose(socket, code, reason) {
    if (code >= 1e3 && code < 5e3 && ![1004, 1005, 1006, 1015].includes(code)) {
      socket.close(code, reason);
    } else {
      socket.close();
    }
    await this.broadcast(socket);
    const room = await this.ctx.storage.get("chat-room");
    if (room) await this.syncDirectory(room);
  }
  async alarm() {
    const room = await this.ctx.storage.get("chat-room");
    if (!room) return;
    if (room.expiresAt > Date.now()) {
      await this.ctx.storage.setAlarm(room.expiresAt);
      return;
    }
    await this.ctx.storage.delete("chat-room");
    const directory = this.getDirectory();
    const response = await directory.fetch(new Request("https://directory/chat/room/remove", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: room.code })
    }));
    if (!response.ok) throw new Error("The chat directory could not remove an expired room.");
  }
  async broadcast(excludeSocket) {
    const room = await this.ctx.storage.get("chat-room");
    if (!room) return;
    const sockets = this.ctx.getWebSockets().filter(
      (candidate) => candidate !== excludeSocket && candidate.readyState === 1
    );
    const members = /* @__PURE__ */ new Map();
    for (const candidate of sockets) {
      const attachment = candidate.deserializeAttachment();
      if (attachment?.profileId) {
        members.set(attachment.profileId, {
          profileId: attachment.profileId,
          username: attachment.username,
          isAdmin: attachment.isAdmin,
          isOwner: attachment.profileId === room.ownerId
        });
      }
    }
    const now = Date.now();
    pruneCooldowns(room, now);
    const adminAttachment = sockets.map((candidate) => candidate.deserializeAttachment()).find((attachment) => attachment?.isAdmin === true);
    const globalCooldowns = adminAttachment ? await this.listGlobalCooldowns(adminAttachment.profileId) : [];
    const globalCooldownByProfile = new Map(globalCooldowns.map((entry) => [entry.profileId, entry]));
    const state = {
      type: "state",
      room: this.publicRoom(room),
      messages: room.messages || []
    };
    for (const candidate of sockets) {
      const attachment = candidate.deserializeAttachment();
      const isAdmin = attachment?.isAdmin === true;
      const isOwner = attachment?.profileId === room.ownerId;
      const myCooldown = (room.cooldownUsers || []).find((entry) => entry.profileId === attachment?.profileId);
      const myGlobalCooldown = globalCooldownByProfile.get(attachment?.profileId);
      candidate.send(JSON.stringify({
        ...state,
        isAdmin,
        isOwner,
        myCooldownUntil: Math.max(myCooldown?.until || 0, myGlobalCooldown?.until || 0) || null,
        members: [...members.values()].map((member) => isAdmin ? member : isOwner ? { profileId: member.profileId, username: member.username, isOwner: member.isOwner } : { username: member.username, isOwner: member.isOwner }),
        ...isAdmin || isOwner ? {
          cooldownMembers: room.cooldownUsers || []
        } : {},
        ...isAdmin ? {
          globalCooldownMembers: globalCooldowns
        } : {},
        ...isAdmin ? {
          bannedMembers: [
            ...room.bannedUsers || [],
            ...(room.kickedUsers || []).map((profileId) => ({
              profileId,
              username: "Formerly kicked member"
            }))
          ],
          mutedMembers: room.mutedUsers || []
        } : {}
      }));
    }
  }
};
var src_default = {
  async fetch() {
    return jsonResponse2({ error: "Use the Pages API to access game rooms." }, 404);
  }
};

// ../../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-1b4ZAf/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = src_default;

// ../../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-1b4ZAf/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  ArcadeChatRoom,
  ArcadeDirectory,
  ArcadeGameRoom,
  TicTacToeRoom,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=index.js.map
