import { ArcadeDirectory } from './directory.js';

export { ArcadeDirectory };

const ROOM_KEY = 'room';
const ROOM_TTL = 24 * 60 * 60 * 1000;
const ARCADE_GAMES = new Set(['territory', 'snake', 'tetris', 'space', 'runner', 'pulse', 'voxel-shooter', 'coinflip']);
const MAX_PLAYERS = 10;
const MAX_TEAMS = 10;
const TERRITORY_SIZES = {
  standard: { width: 100, height: 100 },
  gigantic: { width: 300, height: 300 },
};
const MIN_TERRITORY_DIMENSION = 100;
const MAX_TERRITORY_DIMENSION = 500;
const MAX_COINFLIP_TARGET_SCORE = 100;
const CHAT_ROOM_TTL = 30 * 24 * 60 * 60 * 1000;
const CHAT_MESSAGE_LIMIT = 100;
const CHAT_MESSAGE_INTERVAL = 700;
const CHAT_ROOM_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{7}$/;
const CHAT_PROFILE_ID_PATTERN = /^[0-9a-f-]{36}$/i;
const TERRITORY_SPAWNS = [
  { x: 10, y: 10 },
  { x: 89, y: 89 },
  { x: 10, y: 89 },
  { x: 89, y: 10 },
  { x: 50, y: 10 },
  { x: 50, y: 89 },
  { x: 10, y: 50 },
  { x: 89, y: 50 },
  { x: 50, y: 50 },
  { x: 25, y: 75 },
];
const SHOOTER_BLOCKS = [
  { x: -8, z: -7, width: 4, depth: 2 },
  { x: 7, z: -8, width: 2, depth: 5 },
  { x: -7, z: 7, width: 5, depth: 2 },
  { x: 8, z: 7, width: 3, depth: 3 },
  { x: 0, z: -10, width: 5, depth: 1.5 },
  { x: 0, z: 10, width: 5, depth: 1.5 },
  { x: -12, z: 0, width: 1.5, depth: 5 },
  { x: 12, z: 0, width: 1.5, depth: 5 },
];
const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function jsonResponse(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

function sanitizeChatText(value) {
  return Array.from(value, (character) => character.codePointAt(0))
    .filter((codePoint) => !(
      codePoint <= 8
      || codePoint === 11
      || codePoint === 12
      || (codePoint >= 14 && codePoint <= 31)
      || codePoint === 127
    ))
    .map((codePoint) => String.fromCodePoint(codePoint))
    .join('')
    .trim();
}

function addRoomChatMessage(room, socket, username, payload) {
  if (payload.text.length > 1_000) {
    socket.send(JSON.stringify({ type: 'error', message: 'Messages must be between 1 and 500 characters.' }));
    return false;
  }
  const text = sanitizeChatText(payload.text);
  if (!text || text.length > 500) {
    socket.send(JSON.stringify({ type: 'error', message: 'Messages must be between 1 and 500 characters.' }));
    return false;
  }

  const attachment = socket.deserializeAttachment() || {};
  const now = Date.now();
  if (now - (attachment.lastChatAt || 0) < CHAT_MESSAGE_INTERVAL) {
    socket.send(JSON.stringify({ type: 'error', message: 'Please wait a moment before sending another message.' }));
    return false;
  }
  attachment.lastChatAt = now;
  socket.serializeAttachment(attachment);
  room.chatMessages = [...(room.chatMessages || []), {
    id: crypto.randomUUID(),
    username,
    text,
    createdAt: now,
  }].slice(-CHAT_MESSAGE_LIMIT);
  return true;
}

function findWinner(board) {
  for (const [first, second, third] of WIN_LINES) {
    if (board[first] && board[first] === board[second] && board[first] === board[third]) {
      return board[first];
    }
  }

  return null;
}

function findPlayerMark(room, token) {
  if (room.players.X === token) return 'X';
  if (room.players.O === token) return 'O';
  return null;
}

function getBalancedTeam(players, teamCount) {
  const counts = Array.from({ length: teamCount }, () => 0);
  players.forEach((player) => {
    if (Number.isInteger(player.team) && player.team >= 0 && player.team < teamCount) {
      counts[player.team] += 1;
    }
  });
  return counts.indexOf(Math.min(...counts));
}

function getTeamScores(players, teamCount) {
  return Array.from({ length: teamCount }, (_, team) => players
    .filter((player) => player.team === team)
    .reduce((total, player) => total + player.score, 0));
}

function initializeRoomTeams(room) {
  room.mode ||= 'ffa';
  room.teamCount = room.mode === 'teams' ? room.teamCount || 2 : 0;
  room.players.forEach((player, index) => {
    if (!Number.isInteger(player.team) || player.team < 0 || player.team >= room.teamCount) {
      player.team = room.mode === 'teams'
        ? getBalancedTeam(room.players.slice(0, index), room.teamCount)
        : null;
    }
    if (!Number.isFinite(player.x) || !Number.isFinite(player.z)) {
      Object.assign(player, spawnPoint(index));
    }
    if (!Number.isFinite(player.yaw)) player.yaw = Math.PI;
    if (!Number.isFinite(player.pitch)) player.pitch = 0;
    if (player.health === undefined) player.health = 100;
    if (player.alive === undefined) player.alive = true;
    if (player.kills === undefined) player.kills = 0;
    if (player.deaths === undefined) player.deaths = 0;
  });
}

function spawnPoint(index) {
  const angle = (index / MAX_PLAYERS) * Math.PI * 2;
  return { x: Math.cos(angle) * 8, z: Math.sin(angle) * 8 };
}

function territoryDimensions(room) {
  if (Number.isInteger(room.mapWidth) && Number.isInteger(room.mapHeight)) {
    return { width: room.mapWidth, height: room.mapHeight };
  }
  return Object.hasOwn(TERRITORY_SIZES, room.mapSize)
    ? TERRITORY_SIZES[room.mapSize]
    : TERRITORY_SIZES.standard;
}

function territorySpawn(index, width, height) {
  const spawn = TERRITORY_SPAWNS[index];
  return {
    x: Math.round((spawn.x / 99) * (width - 1)),
    y: Math.round((spawn.y / 99) * (height - 1)),
  };
}

function territoryCellIndex(x, y, width) {
  return y * width + x;
}

function setTerritoryOwner(room, x, y, owner) {
  const index = territoryCellIndex(x, y, room.territory.width);
  if (room.territory.owners[index] === owner) return;
  room.territory.owners[index] = owner;
  room.territory.delta.push([index, owner]);
}

function initializeTerritory(room, player) {
  const playerIndex = room.players.indexOf(player);
  if (!room.territory) {
    const { width, height } = territoryDimensions(room);
    room.territory = {
      width,
      height,
      owners: Array(width * height).fill(-1),
      revision: 0,
      delta: [],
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

function ensureTerritory(room) {
  if (!room.territory) room.players.forEach((player) => initializeTerritory(room, player));
}

function territoryResetPlayer(room, player) {
  player.territoryTrail = [];
  const spawn = territorySpawn(
    player.territoryIndex,
    room.territory.width,
    room.territory.height,
  );
  player.territoryX = spawn.x;
  player.territoryY = spawn.y;
  player.territoryDirection = { x: 1, y: 0 };
  player.score = room.territory.owners
    .filter((owner) => owner === player.territoryIndex).length;
}

function captureTerritory(room, player) {
  for (const cell of player.territoryTrail) {
    setTerritoryOwner(room, cell.x, cell.y, player.territoryIndex);
  }
  player.territoryTrail = [];

  const { owners } = room.territory;
  const { width, height } = room.territory;
  const exterior = new Uint8Array(owners.length);
  const queue = [];
  const isProtected = (owner) => owner === player.territoryIndex
    || (room.mode === 'teams' && room.players[owner]?.team === player.team);
  const addExterior = (index) => {
    if (!isProtected(owners[index]) && exterior[index] === 0) {
      exterior[index] = 1;
      queue.push(index);
    }
  };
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

function moveTerritoryPlayer(room, player, direction, now, allowReverse = false) {
  if (
    !direction
    || !Number.isInteger(direction.x)
    || !Number.isInteger(direction.y)
    || Math.abs(direction.x) + Math.abs(direction.y) !== 1
  ) return false;
  if (!allowReverse && player.territoryTrail.length > 0
    && direction.x === -player.territoryDirection.x
    && direction.y === -player.territoryDirection.y) return false;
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
      const enemyTrailOwner = room.players.find((other) => (
        other.id !== player.id
        && !(room.mode === 'teams' && other.team === player.team)
        && other.territoryTrail?.some((cell) => cell.x === x && cell.y === y)
      ));
      if (enemyTrailOwner) {
        enemyTrailOwner.territoryTrail.forEach((cell) => {
          setTerritoryOwner(room, cell.x, cell.y, player.territoryIndex);
        });
        territoryResetPlayer(room, enemyTrailOwner);
        player.score = room.territory.owners
          .filter((owner) => owner === player.territoryIndex).length;
      }

      const playerCollision = room.players.find((other) => (
        other.id !== player.id
        && !(room.mode === 'teams' && other.team === player.team)
        && other.territoryX === x
        && other.territoryY === y
      ));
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

function normalizeAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function isShooterPositionBlocked(x, z) {
  return SHOOTER_BLOCKS.some((block) => (
    Math.abs(x - block.x) < block.width / 2 + 0.5
    && Math.abs(z - block.z) < block.depth / 2 + 0.5
  ));
}

function isShooterPathBlocked(startX, startZ, endX, endZ) {
  const distance = Math.hypot(endX - startX, endZ - startZ);
  const steps = Math.ceil(distance / 0.25);
  for (let step = 1; step <= steps; step += 1) {
    const ratio = step / steps;
    if (isShooterPositionBlocked(
      startX + (endX - startX) * ratio,
      startZ + (endZ - startZ) * ratio,
    )) return true;
  }
  return false;
}

function findShooterTarget(room, shooter) {
  let bestTarget = null;
  let bestDistance = Infinity;

  for (const target of room.players) {
    if (target.id === shooter.id || target.bot || !target.alive) continue;
    if (room.mode === 'teams' && target.team === shooter.team) continue;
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

export class TicTacToeRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  async syncDirectory(room) {
    if (!room.code) return;
    if (!this.env?.ARCADE_DIRECTORY) throw new Error('The arcade directory binding is missing.');
    const connectedMarks = new Set(this.ctx.getWebSockets()
      .filter((socket) => socket.readyState === 1)
      .map((socket) => socket.deserializeAttachment()?.mark));
    const directory = this.env.ARCADE_DIRECTORY.get(
      this.env.ARCADE_DIRECTORY.idFromName('arcade-directory'),
    );
    const response = await directory.fetch(new Request('https://directory/room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: room.code,
        name: room.name,
        game: 'tictactoe',
        mode: 'ffa',
        teamCount: 0,
        owner: room.names.X,
        visibility: room.visibility,
        playerCount: room.players.O ? 2 : 1,
        onlineCount: connectedMarks.size,
        maxPlayers: 2,
        createdAt: room.createdAt,
        expiresAt: room.expiresAt,
      }),
    }));
    if (!response.ok) throw new Error('The arcade directory rejected the room update.');
  }

  async removeDirectory(code) {
    if (!code) return;
    if (!this.env?.ARCADE_DIRECTORY) throw new Error('The arcade directory binding is missing.');
    const directory = this.env.ARCADE_DIRECTORY.get(
      this.env.ARCADE_DIRECTORY.idFromName('arcade-directory'),
    );
    const response = await directory.fetch(new Request('https://directory/room/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    }));
    if (!response.ok) throw new Error('The arcade directory could not remove an expired room.');
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === 'POST' && url.pathname === '/create') {
      const existing = await this.ctx.storage.get(ROOM_KEY);
      if (existing) return jsonResponse({ error: 'That invite code is already in use.' }, 409);
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: 'Send a valid room setup.' }, 400);
      }
      const roomName = typeof body.roomName === 'string' ? body.roomName.trim() : '';
      if (roomName.length < 2 || roomName.length > 32) {
        return jsonResponse({ error: 'Room names must be between 2 and 32 characters.' }, 400);
      }
      if (!['public', 'private'].includes(body.visibility)) {
        return jsonResponse({ error: 'Choose a public or private room.' }, 400);
      }

      const token = crypto.randomUUID();
      const room = {
        code: body.code,
        name: roomName,
        visibility: body.visibility,
        names: { X: body.username, O: null },
        createdAt: Date.now(),
        expiresAt: Date.now() + ROOM_TTL,
        board: Array(9).fill(null),
        players: { X: token, O: null },
        rematchVotes: { X: false, O: false },
        status: 'waiting',
        turn: 'X',
        winner: null,
        chatMessages: [],
      };

      await this.ctx.storage.put(ROOM_KEY, room);
      await this.ctx.storage.setAlarm(room.expiresAt);
      await this.syncDirectory(room);
      return jsonResponse({ token, mark: 'X', roomName, visibility: room.visibility }, 201);
    }

    if (request.method === 'POST' && url.pathname === '/join') {
      const room = await this.ctx.storage.get(ROOM_KEY);
      if (!room) return jsonResponse({ error: 'Room not found. Check the code and try again.' }, 404);
      if (room.players.O) return jsonResponse({ error: 'That room already has two players.' }, 409);
      room.names ||= { X: 'Player 1', O: null };
      room.rematchVotes ||= { X: false, O: false };
      room.createdAt ||= Date.now();
      room.expiresAt ||= Date.now() + ROOM_TTL;
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: 'Send a valid room request.' }, 400);
      }

      const token = crypto.randomUUID();
      room.players.O = token;
      room.names.O = body.username;
      room.status = 'playing';
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.ctx.storage.setAlarm(room.expiresAt);
      await this.broadcast();
      await this.syncDirectory(room);
      return jsonResponse({ token, mark: 'O', roomName: room.name, visibility: room.visibility }, 201);
    }

    if (request.method === 'GET' && url.pathname === '/ws') {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return jsonResponse({ error: 'A WebSocket connection is required.' }, 426);
      }

      const room = await this.ctx.storage.get(ROOM_KEY);
      const token = url.searchParams.get('token');
      const mark = room && token ? findPlayerMark(room, token) : null;
      if (!mark) return jsonResponse({ error: 'This player is not part of the room.' }, 403);

      const pair = new globalThis.WebSocketPair();
      const client = pair[0];
      const server = pair[1];
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ mark, token });
      await this.broadcast();
      await this.syncDirectory(room);

      return new Response(null, { status: 101, webSocket: client });
    }

    return jsonResponse({ error: 'Not found.' }, 404);
  }

  async webSocketMessage(socket, message) {
    let payload;
    try {
      payload = JSON.parse(typeof message === 'string' ? message : new TextDecoder().decode(message));
    } catch {
      socket.send(JSON.stringify({ type: 'error', message: 'That move could not be understood.' }));
      return;
    }

    if (payload?.type === 'chat' && typeof payload.text === 'string') {
      const attachment = socket.deserializeAttachment();
      const room = await this.ctx.storage.get(ROOM_KEY);
      const mark = room && attachment ? findPlayerMark(room, attachment.token) : null;
      if (!room || !mark || mark !== attachment.mark) return;
      if (addRoomChatMessage(room, socket, room.names?.[mark] || `Player ${mark}`, payload)) {
        await this.ctx.storage.put(ROOM_KEY, room);
        await this.broadcast();
      }
      return;
    }

    if (payload?.type === 'rematch') {
      const attachment = socket.deserializeAttachment();
      const room = await this.ctx.storage.get(ROOM_KEY);
      const mark = room && attachment ? findPlayerMark(room, attachment.token) : null;
      if (!room || !mark || mark !== attachment.mark || room.status !== 'finished') {
        socket.send(JSON.stringify({ type: 'error', message: 'A rematch is not available yet.' }));
        return;
      }

      room.rematchVotes ||= { X: false, O: false };
      room.rematchVotes[mark] = true;
      if (room.players.X && room.players.O && room.rematchVotes.X && room.rematchVotes.O) {
        room.board = Array(9).fill(null);
        room.status = 'playing';
        room.turn = 'X';
        room.winner = null;
        room.rematchVotes = { X: false, O: false };
      }
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL);
      await this.broadcast();
      return;
    }

    if (payload?.type !== 'move' || !Number.isInteger(payload.index) || payload.index < 0 || payload.index > 8) {
      socket.send(JSON.stringify({ type: 'error', message: 'That move is not valid.' }));
      return;
    }

    const attachment = socket.deserializeAttachment();
    const room = await this.ctx.storage.get(ROOM_KEY);
    const mark = room && attachment ? findPlayerMark(room, attachment.token) : null;
    if (!room || !mark || mark !== attachment.mark || room.status !== 'playing') return;
    if (room.turn !== mark || room.board[payload.index]) {
      socket.send(JSON.stringify({ type: 'error', message: 'It is not your turn or that square is taken.' }));
      return;
    }

    room.board[payload.index] = mark;
    room.winner = findWinner(room.board);
    room.status = room.winner || room.board.every(Boolean) ? 'finished' : 'playing';
    if (room.status === 'finished') room.rematchVotes = { X: false, O: false };
    if (room.status === 'playing') room.turn = mark === 'X' ? 'O' : 'X';

    await this.ctx.storage.put(ROOM_KEY, room);
    await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL);
    await this.broadcast();
  }

  async webSocketClose(socket, code, reason) {
    if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) {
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
      (socket) => socket !== excludeSocket && socket.readyState === 1,
    );
    for (const socket of sockets) {
      const attachment = socket.deserializeAttachment();
      if (attachment?.mark === 'X' || attachment?.mark === 'O') {
        connected[attachment.mark] = true;
      }
    }

    const message = JSON.stringify({
      type: 'state',
      board: room.board,
      connected,
      status: room.status,
      turn: room.turn,
      winner: room.winner,
      rematchVotes: room.rematchVotes || { X: false, O: false },
      names: room.names,
      roomName: room.name,
      chatMessages: room.chatMessages || [],
    });

    for (const socket of sockets) socket.send(message);
  }
}

export class ArcadeGameRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  async syncDirectory(room) {
    if (!room.code) return;
    if (!this.env?.ARCADE_DIRECTORY) throw new Error('The arcade directory binding is missing.');

    const connectedTokens = new Set(this.ctx.getWebSockets()
      .filter((socket) => socket.readyState === 1)
      .map((socket) => socket.deserializeAttachment()?.token));
    const directory = this.env.ARCADE_DIRECTORY.get(
      this.env.ARCADE_DIRECTORY.idFromName('arcade-directory'),
    );
    const response = await directory.fetch(new Request('https://directory/room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: room.code,
        name: room.name,
        game: room.game,
        mode: room.mode,
        teamCount: room.teamCount,
        owner: room.players[0]?.name || 'Player',
        visibility: room.visibility,
        playerCount: room.players.length,
        onlineCount: room.players.filter((player) => (
          !player.bot && connectedTokens.has(player.token)
        )).length,
        maxPlayers: room.game === 'coinflip' ? 2 : MAX_PLAYERS,
        targetScore: room.targetScore,
        mapWidth: room.territory?.width,
        mapHeight: room.territory?.height,
        createdAt: room.createdAt,
        expiresAt: room.expiresAt,
      }),
    }));
    if (!response.ok) throw new Error('The arcade directory rejected the room update.');
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === 'POST' && url.pathname === '/create') {
      const existing = await this.ctx.storage.get(ROOM_KEY);
      if (existing) return jsonResponse({ error: 'That invite code is already in use.' }, 409);

      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: 'Send a valid room setup.' }, 400);
      }

      if (!ARCADE_GAMES.has(body?.game)) {
        return jsonResponse({ error: 'Choose a supported multiplayer game.' }, 400);
      }

      const targetScore = body.game === 'coinflip' ? body.targetScore : undefined;
      if (
        body.game === 'coinflip'
        && (!Number.isInteger(targetScore) || targetScore < 1 || targetScore > MAX_COINFLIP_TARGET_SCORE)
      ) {
        return jsonResponse({
          error: `Choose a Coin Flip target between 1 and ${MAX_COINFLIP_TARGET_SCORE} points.`,
        }, 400);
      }

      const botCount = body.game === 'territory' ? body.botCount ?? 0 : 0;
      if (!Number.isInteger(botCount) || botCount < 0 || botCount > 9) {
        return jsonResponse({ error: 'Territory Loop supports up to nine bots.' }, 400);
      }
      const mapSize = body.game === 'territory' ? body.mapSize ?? 'standard' : 'standard';
      if (body.game === 'territory' && !Object.hasOwn(TERRITORY_SIZES, mapSize)) {
        return jsonResponse({ error: 'Choose a supported Territory Loop map size.' }, 400);
      }
      const presetSize = TERRITORY_SIZES[mapSize];
      const mapWidth = body.game === 'territory' ? body.mapWidth ?? presetSize.width : undefined;
      const mapHeight = body.game === 'territory' ? body.mapHeight ?? presetSize.height : undefined;
      if (
        body.game === 'territory'
        && (!Number.isInteger(mapWidth)
          || mapWidth < MIN_TERRITORY_DIMENSION
          || mapWidth > MAX_TERRITORY_DIMENSION
          || !Number.isInteger(mapHeight)
          || mapHeight < MIN_TERRITORY_DIMENSION
          || mapHeight > MAX_TERRITORY_DIMENSION)
      ) {
        return jsonResponse({
          error: `Choose map dimensions between ${MIN_TERRITORY_DIMENSION} and ${MAX_TERRITORY_DIMENSION} cells.`,
        }, 400);
      }
      const mode = body.mode === 'teams' ? 'teams' : 'ffa';
      const teamCount = mode === 'teams' ? body.teamCount : 0;
      if (mode === 'teams' && (!Number.isInteger(teamCount) || teamCount < 2 || teamCount > MAX_TEAMS)) {
        return jsonResponse({ error: 'Choose between two and ten teams.' }, 400);
      }
      if (body.game === 'voxel-shooter' && !['teams', 'ffa'].includes(body.mode)) {
        return jsonResponse({ error: 'Choose team deathmatch or free-for-all.' }, 400);
      }
      if (body.visibility !== undefined && !['public', 'private'].includes(body.visibility)) {
        return jsonResponse({ error: 'Choose a public or private room.' }, 400);
      }

      const ownerName = typeof body.username === 'string' ? body.username.trim() : 'Player 1';
      const roomName = typeof body.roomName === 'string' && body.roomName.trim()
        ? body.roomName.trim()
        : `${ownerName}'s ${body.game} room`;
      if (roomName.length < 2 || roomName.length > 32) {
        return jsonResponse({ error: 'Room names must be between 2 and 32 characters.' }, 400);
      }

      const now = Date.now();
      const token = crypto.randomUUID();
      const players = [{
        id: crypto.randomUUID(),
        token,
        name: ownerName,
        profileId: typeof body.profileId === 'string' ? body.profileId : null,
        score: 0,
        progress: 0,
        finished: false,
        bot: false,
        team: mode === 'teams' ? 0 : null,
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
        joinedAt: now,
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
          team: mode === 'teams' ? getBalancedTeam(players, teamCount) : null,
          health: 100,
          alive: true,
          kills: 0,
          deaths: 0,
          rematchVote: false,
          ...spawnPoint(index + 1),
          yaw: Math.PI,
          pitch: 0,
          joinedAt: now,
          rate: 0.55 + ((index * 37) % 70) / 100,
        });
      }

      const room = {
        code: body.code,
        name: roomName,
        visibility: body.visibility === 'private' ? 'private' : 'public',
        game: body.game,
        targetScore,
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
        expiresAt: now + ROOM_TTL,
        lastTickAt: now,
      };
      if (room.game === 'territory') ensureTerritory(room);
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.scheduleNextAlarm(room);
      await this.syncDirectory(room);
      return jsonResponse({
        token,
        playerId: players[0].id,
        game: room.game,
        targetScore: room.targetScore,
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
        yaw: players[0].yaw,
      }, 201);
    }

    if (request.method === 'POST' && url.pathname === '/join') {
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: 'Send a valid room request.' }, 400);
      }

      const room = await this.ctx.storage.get(ROOM_KEY);
      if (!room) return jsonResponse({ error: 'Room not found. Check the code and try again.' }, 404);
      initializeRoomTeams(room);
      if (room.game === 'territory') ensureTerritory(room);
      if (body?.game !== room.game) {
        return jsonResponse({ error: 'That invite code is for a different game.' }, 409);
      }
      const playerLimit = room.game === 'coinflip' ? 2 : MAX_PLAYERS;
      if (room.players.length >= playerLimit) {
        const message = room.game === 'coinflip'
          ? 'That Coin Flip room already has two players.'
          : 'That room is full (10 players and bots maximum).';
        return jsonResponse({ error: message }, 409);
      }

      const token = crypto.randomUUID();
      const position = spawnPoint(room.players.length);
      const player = {
        id: crypto.randomUUID(),
        token,
        name: typeof body.username === 'string'
          ? body.username.trim()
          : `Player ${room.players.filter((entry) => !entry.bot).length + 1}`,
        profileId: typeof body.profileId === 'string' ? body.profileId : null,
        score: 0,
        progress: 0,
        finished: false,
        bot: false,
        team: room.mode === 'teams' ? getBalancedTeam(room.players, room.teamCount) : null,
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
        joinedAt: Date.now(),
      };
      room.players.push(player);
      if (room.game === 'territory') {
        room.territory.delta = [];
        initializeTerritory(room, player);
      }
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.scheduleNextAlarm(room);
      await this.broadcast();
      await this.syncDirectory(room);
      return jsonResponse({
        token,
        playerId: player.id,
        game: room.game,
        targetScore: room.targetScore,
        roomName: room.name,
        visibility: room.visibility,
        mode: room.mode,
        teamCount: room.teamCount,
        team: player.team,
        x: player.x,
        z: player.z,
        yaw: player.yaw,
      }, 201);
    }

    if (request.method === 'GET' && url.pathname === '/ws') {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return jsonResponse({ error: 'A WebSocket connection is required.' }, 426);
      }

      const room = await this.ctx.storage.get(ROOM_KEY);
      const token = url.searchParams.get('token');
      const player = room?.players.find((entry) => entry.token === token);
      if (!player) return jsonResponse({ error: 'This player is not part of the room.' }, 403);
      if (room.game === 'territory') {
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

    return jsonResponse({ error: 'Not found.' }, 404);
  }

  async webSocketMessage(socket, message) {
    let payload;
    try {
      payload = JSON.parse(typeof message === 'string' ? message : new TextDecoder().decode(message));
    } catch {
      socket.send(JSON.stringify({ type: 'error', message: 'That update could not be understood.' }));
      return;
    }

    const attachment = socket.deserializeAttachment();
    const room = await this.ctx.storage.get(ROOM_KEY);
    const player = room?.players.find((entry) => entry.token === attachment?.token);
    if (!player) return;
    initializeRoomTeams(room);
    const now = Date.now();

    if (payload?.type === 'chat' && typeof payload.text === 'string') {
      if (addRoomChatMessage(room, socket, player.name, payload)) {
        await this.ctx.storage.put(ROOM_KEY, room);
        await this.broadcast();
      }
      return;
    }

    if (payload?.type === 'coinflip-guess') {
      if (
        room.game !== 'coinflip'
        || room.finished
        || !['heads', 'tails'].includes(payload.guess)
        || room.players.length !== 2
      ) {
        socket.send(JSON.stringify({ type: 'error', message: 'That Coin Flip guess is not available.' }));
        return;
      }
      if (player.guess) {
        socket.send(JSON.stringify({ type: 'error', message: 'Your guess is already locked for this flip.' }));
        return;
      }

      player.guess = payload.guess;
      if (room.players.every((entry) => entry.guess)) {
        const guesses = Object.fromEntries(room.players.map((entry) => [entry.id, entry.guess]));
        room.lastFlip = crypto.getRandomValues(new Uint8Array(1))[0] & 1 ? 'heads' : 'tails';
        room.lastGuesses = guesses;
        room.roundNumber += 1;
        room.players.forEach((entry) => {
          if (entry.guess === room.lastFlip) entry.score += 1;
          entry.guess = null;
        });
        const winners = room.players.filter((entry) => entry.score >= room.targetScore);
        if (winners.length > 0) {
          room.finished = true;
          room.winner = winners.length === 1 ? winners[0].id : 'draw';
        }
      }

      await this.ctx.storage.put(ROOM_KEY, room);
      await this.broadcast();
      return;
    }

    if (payload?.type === 'coinflip-rematch') {
      if (room.game !== 'coinflip' || !room.finished || room.rematchVotes[player.id]) {
        socket.send(JSON.stringify({ type: 'error', message: 'A Coin Flip rematch is not available yet.' }));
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

    if (payload?.type === 'territory-move') {
      if (room.game === 'territory') room.territory.delta = [];
      if (
        room.game !== 'territory'
        || !moveTerritoryPlayer(room, player, payload.direction, now)
      ) {
        socket.send(JSON.stringify({ type: 'error', message: 'That Territory Loop move is not valid yet.' }));
        return;
      }
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.broadcast();
      return;
    }

    if (payload?.type === 'team') {
      if (
        room.mode !== 'teams'
        || room.finished
        || !Number.isInteger(payload.team)
        || payload.team < 0
        || payload.team >= room.teamCount
      ) {
        socket.send(JSON.stringify({ type: 'error', message: 'That team selection is not valid.' }));
        return;
      }
      if (room.game === 'voxel-shooter' && room.players.some((entry) => entry.kills > 0)) {
        socket.send(JSON.stringify({ type: 'error', message: 'Teams are locked after the first elimination.' }));
        return;
      }

      player.team = payload.team;
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.broadcast();
      return;
    }

    if (payload?.type === 'rematch') {
      if (room.game !== 'voxel-shooter' || !room.finished) {
        socket.send(JSON.stringify({ type: 'error', message: 'A rematch is not available yet.' }));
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

    if (payload?.type === 'position') {
      if (
        room.game !== 'voxel-shooter'
        || room.finished
        || !player.alive
        || !Number.isFinite(payload.x)
        || !Number.isFinite(payload.z)
        || !Number.isFinite(payload.yaw)
        || !Number.isFinite(payload.pitch)
        || Math.abs(payload.x) > 21.8
        || Math.abs(payload.z) > 21.8
        || Math.abs(payload.pitch) > 1.4
      ) {
        socket.send(JSON.stringify({ type: 'error', message: 'That player position is not valid.' }));
        return;
      }
      if (now - (player.lastPositionAt || 0) < 90) return;

      if (player.lastPositionAt) {
        const elapsed = Math.min((now - player.lastPositionAt) / 1_000, 1);
        const distance = Math.hypot(payload.x - player.x, payload.z - player.z);
        if (distance > elapsed * 10 + 0.75) {
          socket.send(JSON.stringify({ type: 'error', message: 'Movement exceeded the arena speed limit.' }));
          return;
        }
      }
      if (isShooterPathBlocked(player.x, player.z, payload.x, payload.z)) {
        socket.send(JSON.stringify({ type: 'error', message: 'Movement cannot pass through arena blocks.' }));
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

    if (payload?.type === 'shoot') {
      if (room.game !== 'voxel-shooter' || room.finished || !player.alive) return;
      if (now - (player.lastShotAt || 0) < 300) return;
      if (
        (payload.yaw !== undefined && !Number.isFinite(payload.yaw))
        || (payload.pitch !== undefined && !Number.isFinite(payload.pitch))
      ) {
        socket.send(JSON.stringify({ type: 'error', message: 'That aim direction is not valid.' }));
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
          target.respawnAt = now + 1_300;
          player.kills += 1;
          player.score = player.kills;

          const teamScores = getTeamScores(room.players, room.teamCount);
          if (room.mode === 'teams' && teamScores[player.team] >= 10) {
            room.finished = true;
            room.winner = { team: player.team };
          } else if (room.mode === 'ffa' && player.kills >= 10) {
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

    if (
      payload?.type !== 'score'
      || !Number.isFinite(payload.score)
      || payload.score < 0
      || payload.score > 1_000_000_000
      || !Number.isFinite(payload.progress)
      || payload.progress < 0
      || payload.progress > 1
      || typeof payload.finished !== 'boolean'
    ) {
      socket.send(JSON.stringify({ type: 'error', message: 'That game update is not valid.' }));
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
    if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) {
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
    if (room.game === 'territory') ensureTerritory(room);

    const now = Date.now();
    if (now >= room.expiresAt) {
      await this.ctx.storage.delete(ROOM_KEY);
      await this.removeDirectory(room.code);
      return;
    }

    initializeRoomTeams(room);
    const elapsed = Math.min(now - room.lastTickAt, 5_000) / 1_000;
    if (room.game === 'territory') {
      room.territory.delta = [];
      const { width, height } = room.territory;
      for (const player of room.players.filter((entry) => entry.bot)) {
        const current = player.territoryDirection;
        const turnRight = { x: -current.y, y: current.x };
        const turnLeft = { x: current.y, y: -current.x };
        const preferred = player.territoryTurns % 12 === 0
          ? turnRight
          : current;
        const options = [preferred, turnRight, turnLeft].filter((direction, index, list) => (
          list.findIndex((entry) => entry.x === direction.x && entry.y === direction.y) === index
        ));
        const direction = options.find((option) => {
          const x = player.territoryX + option.x;
          const y = player.territoryY + option.y;
          return x >= 0 && x < width
            && y >= 0 && y < height
            && !player.territoryTrail.some((cell) => cell.x === x && cell.y === y);
        }) || turnRight;
        moveTerritoryPlayer(room, player, direction, now);
      }
    }
    for (const player of room.players) {
      if (player.bot && room.game !== 'territory') player.score += elapsed * player.rate;
      if (player.respawnAt && player.respawnAt <= now) {
        Object.assign(player, spawnPoint(room.players.indexOf(player)));
        player.health = 100;
        player.alive = true;
        delete player.respawnAt;
      }
    }
    room.lastTickAt = now;
    await this.ctx.storage.put(ROOM_KEY, room);
    await this.broadcast();
    await this.scheduleNextAlarm(room);
  }

  async scheduleNextAlarm(room) {
    const now = Date.now();
    const botTick = room.players.some((player) => player.bot) ? now + 1_000 : room.expiresAt;
    const respawn = room.players
      .filter((player) => player.respawnAt)
      .reduce((next, player) => Math.min(next, player.respawnAt), room.expiresAt);
    await this.ctx.storage.setAlarm(Math.min(botTick, respawn, room.expiresAt));
  }

  async removeDirectory(code) {
    if (!code) return;
    if (!this.env?.ARCADE_DIRECTORY) throw new Error('The arcade directory binding is missing.');
    const directory = this.env.ARCADE_DIRECTORY.get(
      this.env.ARCADE_DIRECTORY.idFromName('arcade-directory'),
    );
    const response = await directory.fetch(new Request('https://directory/room/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    }));
    if (!response.ok) throw new Error('The arcade directory could not remove an expired room.');
  }

  async broadcast(excludeSocket) {
    const room = await this.ctx.storage.get(ROOM_KEY);
    if (!room) return;

    const connectedTokens = new Set();
    const sockets = this.ctx.getWebSockets().filter(
      (socket) => socket !== excludeSocket && socket.readyState === 1,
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
      connected: player.bot || connectedTokens.has(player.token),
    }));
    const state = {
      type: 'state',
      game: room.game,
      mapSize: room.mapSize || 'standard',
      mapWidth: room.territory?.width,
      mapHeight: room.territory?.height,
      mode: room.mode,
      teamCount: room.teamCount,
      teamScores: getTeamScores(room.players, room.teamCount),
      targetScore: room.targetScore,
      roundNumber: room.roundNumber,
      lastFlip: room.lastFlip,
      lastGuesses: room.lastGuesses,
      rematchVotes: room.rematchVotes,
      finished: Boolean(room.finished),
      winner: room.winner || null,
      players,
      chatMessages: room.chatMessages || [],
    };
    for (const socket of sockets) {
      if (room.game === 'territory' && room.territory) {
        const attachment = socket.deserializeAttachment() || {};
        const needsFullMap = !Number.isInteger(attachment.territoryRevision)
          || attachment.territoryRevision < room.territory.revision - 1;
        const territory = {
          width: room.territory.width,
          height: room.territory.height,
          revision: room.territory.revision,
          ...(needsFullMap
            ? { owners: room.territory.owners }
            : { delta: room.territory.delta }),
        };
        socket.send(JSON.stringify({ ...state, territory }));
        socket.serializeAttachment({
          ...attachment,
          territoryRevision: room.territory.revision,
        });
      } else {
        socket.send(JSON.stringify(state));
      }
    }
  }
}

export class ArcadeChatRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  getDirectory() {
    if (!this.env?.ARCADE_DIRECTORY) throw new Error('The arcade directory binding is missing.');
    return this.env.ARCADE_DIRECTORY.get(
      this.env.ARCADE_DIRECTORY.idFromName('arcade-directory'),
    );
  }

  async syncDirectory(room) {
    const directory = this.getDirectory();
    const response = await directory.fetch(new Request('https://directory/chat/room', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: room.code,
        name: room.name,
        ownerId: room.ownerId,
        owner: room.owner,
        visibility: room.visibility,
        onlineCount: new Set(this.ctx.getWebSockets()
          .filter((socket) => socket.readyState === 1)
          .map((socket) => socket.deserializeAttachment()?.profileId)).size,
        createdAt: room.createdAt,
        expiresAt: room.expiresAt,
      }),
    }));
    if (!response.ok) throw new Error('The chat directory rejected the room update.');
  }

  async isChatAdmin(profileId) {
    const directory = this.getDirectory();
    const response = await directory.fetch(new Request('https://directory/chat/admin/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId }),
    }));
    if (!response.ok) throw new Error('Could not verify chat administrator access.');
    return (await response.json()).isAdmin === true;
  }

  async isGloballyBanned(profileId) {
    const directory = this.getDirectory();
    const response = await directory.fetch(new Request('https://directory/chat/admin/ban-check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId }),
    }));
    if (!response.ok) throw new Error('Could not verify Arcade chat ban status.');
    return (await response.json()).isBanned === true;
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === 'POST' && url.pathname === '/create') {
      const existing = await this.ctx.storage.get('chat-room');
      if (existing) return jsonResponse({ error: 'That chat code is already in use.' }, 409);

      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: 'Send a valid chat room setup.' }, 400);
      }

      if (
        !CHAT_ROOM_CODE_PATTERN.test(body?.code || '')
        || typeof body.name !== 'string'
        || body.name.trim().length < 2
        || body.name.trim().length > 32
        || !CHAT_PROFILE_ID_PATTERN.test(body.ownerId || '')
        || typeof body.owner !== 'string'
        || body.owner.trim().length < 2
        || body.owner.trim().length > 18
        || !['public', 'private'].includes(body.visibility)
      ) {
        return jsonResponse({ error: 'That chat room setup is not valid.' }, 400);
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
        mutedUsers: [],
      };
      await this.ctx.storage.put('chat-room', room);
      await this.ctx.storage.setAlarm(room.expiresAt);
      await this.syncDirectory(room);
      return jsonResponse({ room: this.publicRoom(room) }, 201);
    }

    if (request.method === 'GET' && url.pathname === '/ws') {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return jsonResponse({ error: 'A WebSocket connection is required.' }, 426);
      }

      const profileId = url.searchParams.get('profileId') || '';
      const username = url.searchParams.get('username') || '';
      const room = await this.ctx.storage.get('chat-room');
      if (!room || room.expiresAt <= Date.now()) {
        return jsonResponse({ error: 'Chat room not found.' }, 404);
      }
      if (
        !CHAT_PROFILE_ID_PATTERN.test(profileId)
        || username.length < 2
        || username.length > 18
      ) {
        return jsonResponse({ error: 'A valid Arcade profile is required.' }, 401);
      }
      const isAdmin = await this.isChatAdmin(profileId);
      if (await this.isGloballyBanned(profileId)) {
        return jsonResponse({ error: 'You are banned from Arcade chat.' }, 403);
      }
      if (
        (room.bannedUsers || []).some((entry) => entry.profileId === profileId)
        || (room.kickedUsers || []).includes(profileId)
      ) {
        return jsonResponse({ error: 'You are banned from this chat room.' }, 403);
      }
      if (room.locked && profileId !== room.ownerId && !isAdmin) {
        return jsonResponse({ error: 'This chat room is locked by its host.' }, 403);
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
      await this.ctx.storage.put('chat-room', room);
      await this.ctx.storage.setAlarm(room.expiresAt);
      await this.broadcast();
      await this.syncDirectory(room);
      return new Response(null, { status: 101, webSocket: client });
    }

    if (request.method === 'POST' && url.pathname === '/kick') {
      let body;
      try {
        body = await request.json();
      } catch {
        return jsonResponse({ error: 'Send a valid kick request.' }, 400);
      }
      const room = await this.ctx.storage.get('chat-room');
      if (!room) return jsonResponse({ error: 'Chat room not found.' }, 404);
      const kicked = await this.kickProfile(room, body?.actorProfileId, body?.targetProfileId);
      if (!kicked.success) return jsonResponse({ error: kicked.error }, kicked.status);
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: 'Not found.' }, 404);
  }

  publicRoom(room) {
    return {
      code: room.code,
      name: room.name,
      owner: room.owner,
      visibility: room.visibility,
      locked: room.locked === true,
      createdAt: room.createdAt,
      expiresAt: room.expiresAt,
    };
  }

  async kickProfile(room, actorProfileId, targetProfileId) {
    return this.manageRoom(room, actorProfileId, 'kick', { targetProfileId });
  }

  async manageRoom(room, actorProfileId, action, details = {}) {
    if (!CHAT_PROFILE_ID_PATTERN.test(actorProfileId || '')) {
      return { success: false, status: 400, error: 'A valid Arcade profile is required.' };
    }

    const isAdmin = await this.isChatAdmin(actorProfileId);
    const isHost = room.ownerId === actorProfileId;
    const canManageRoom = isAdmin || isHost;
    if (!canManageRoom) {
      return { success: false, status: 403, error: 'Room host or chat administrator access is required.' };
    }

    const targetProfileId = details.targetProfileId;
    if (['kick', 'ban', 'unban', 'mute', 'unmute', 'global-ban'].includes(action)) {
      if (!CHAT_PROFILE_ID_PATTERN.test(targetProfileId || '') || targetProfileId === actorProfileId) {
        return { success: false, status: 400, error: 'Choose another valid Arcade profile.' };
      }
      if (!isAdmin) {
        return { success: false, status: 403, error: 'Chat administrator access is required for member moderation.' };
      }
    }

    if (action === 'delete-message') {
      if (!isAdmin || typeof details.messageId !== 'string' || details.messageId.length > 64) {
        return { success: false, status: 403, error: 'Chat administrator access is required to delete messages.' };
      }
      const messages = room.messages || [];
      const remaining = messages.filter((message) => message.id !== details.messageId);
      if (remaining.length === messages.length) {
        return { success: false, status: 404, error: 'That message is no longer in the room.' };
      }
      room.messages = remaining;
    } else if (action === 'kick' || action === 'ban' || action === 'global-ban') {
      if (action === 'global-ban') {
        const target = this.ctx.getWebSockets()
          .find((socket) => socket.deserializeAttachment()?.profileId === targetProfileId);
        const response = await this.getDirectory().fetch(new Request('https://directory/chat/admin/global-ban', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            profileId: actorProfileId,
            username: '',
            targetProfileId,
            targetUsername: details.targetUsername || target?.deserializeAttachment()?.username,
          }),
        }));
        if (!response.ok) {
          const result = await response.json();
          return { success: false, status: response.status, error: result.error || 'Could not ban this profile.' };
        }
      } else if (action === 'ban') {
        const target = this.ctx.getWebSockets()
          .find((socket) => socket.deserializeAttachment()?.profileId === targetProfileId);
        if (!target) return { success: false, status: 404, error: 'That member is no longer in this room.' };
        room.bannedUsers = [...(room.bannedUsers || []).filter((entry) => entry.profileId !== targetProfileId), {
          profileId: targetProfileId,
          username: target.deserializeAttachment()?.username || 'Arcade member',
          bannedAt: Date.now(),
          bannedBy: actorProfileId,
        }];
      } else if (!this.ctx.getWebSockets().some((socket) => (
        socket.readyState === 1 && socket.deserializeAttachment()?.profileId === targetProfileId
      ))) {
        return { success: false, status: 404, error: 'That member is no longer in this room.' };
      }

      const targets = this.ctx.getWebSockets().filter((socket) => (
        socket.readyState === 1
        && socket.deserializeAttachment()?.profileId === targetProfileId
      ));
      for (const socket of targets) socket.close(4003, action === 'ban' || action === 'global-ban'
        ? 'Banned from Arcade chat'
        : 'Removed from this chat room');
    } else if (action === 'unban') {
      room.bannedUsers = (room.bannedUsers || []).filter((entry) => entry.profileId !== targetProfileId);
      room.kickedUsers = (room.kickedUsers || []).filter((profileId) => profileId !== targetProfileId);
    } else if (action === 'mute' || action === 'unmute') {
      if (!this.ctx.getWebSockets().some((socket) => (
        socket.readyState === 1 && socket.deserializeAttachment()?.profileId === targetProfileId
      ))) {
        return { success: false, status: 404, error: 'That member is no longer in this room.' };
      }
      const target = this.ctx.getWebSockets()
        .find((socket) => socket.deserializeAttachment()?.profileId === targetProfileId);
      room.mutedUsers = (room.mutedUsers || []).filter((entry) => entry.profileId !== targetProfileId);
      if (action === 'mute') {
        room.mutedUsers.push({
          profileId: targetProfileId,
          username: target.deserializeAttachment()?.username || 'Arcade member',
          mutedAt: Date.now(),
        });
      }
    } else if (action === 'lock') {
      if (typeof details.locked !== 'boolean') {
        return { success: false, status: 400, error: 'Choose whether the room should be locked.' };
      }
      room.locked = details.locked;
    } else if (action === 'update-room') {
      const name = typeof details.name === 'string' ? details.name.trim() : '';
      if (name.length < 2 || name.length > 32 || !['public', 'private'].includes(details.visibility)) {
        return { success: false, status: 400, error: 'Use a room name from 2 to 32 characters and choose a visibility.' };
      }
      room.name = name;
      room.visibility = details.visibility;
    } else if (action === 'transfer-host') {
      if (
        !CHAT_PROFILE_ID_PATTERN.test(targetProfileId || '')
        || !this.ctx.getWebSockets().some((socket) => (
          socket.readyState === 1 && socket.deserializeAttachment()?.profileId === targetProfileId
        ))
      ) {
        return { success: false, status: 404, error: 'Choose a member who is currently in this room.' };
      }
      room.ownerId = targetProfileId;
      const newHost = this.ctx.getWebSockets()
        .find((socket) => socket.deserializeAttachment()?.profileId === targetProfileId)
        ?.deserializeAttachment();
      room.owner = newHost?.username || room.owner;
    } else if (action === 'close-room') {
      await this.ctx.storage.delete('chat-room');
      const response = await this.getDirectory().fetch(new Request('https://directory/chat/room/remove', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: room.code }),
      }));
      if (!response.ok) throw new Error('The chat directory could not remove the closed room.');
      for (const socket of this.ctx.getWebSockets()) {
        if (socket.readyState === 1) socket.close(4004, 'This chat room was closed.');
      }
      return { success: true, closed: true };
    } else if (!['kick', 'ban', 'global-ban', 'delete-message', 'unban', 'mute', 'unmute'].includes(action)) {
      return { success: false, status: 400, error: 'Choose a supported room action.' };
    }

    room.updatedAt = Date.now();
    room.expiresAt = room.updatedAt + CHAT_ROOM_TTL;
    await this.ctx.storage.put('chat-room', room);
    await this.ctx.storage.setAlarm(room.expiresAt);
    await this.broadcast();
    await this.syncDirectory(room);
    return { success: true };
  }

  async webSocketMessage(socket, message) {
    let payload;
    try {
      payload = JSON.parse(typeof message === 'string' ? message : new TextDecoder().decode(message));
    } catch {
      socket.send(JSON.stringify({ type: 'error', message: 'That chat message could not be understood.' }));
      return;
    }

    const attachment = socket.deserializeAttachment();
    const room = await this.ctx.storage.get('chat-room');
    if (!room || !attachment?.profileId) return;
    if (await this.isGloballyBanned(attachment.profileId)) {
      socket.close(4003, 'Banned from Arcade chat');
      return;
    }
    if (
      (room.bannedUsers || []).some((entry) => entry.profileId === attachment.profileId)
      || (room.kickedUsers || []).includes(attachment.profileId)
    ) {
      socket.close(4003, 'Banned from this chat room');
      return;
    }

    if (payload?.type === 'kick') {
      const result = await this.kickProfile(room, attachment.profileId, payload.targetProfileId);
      if (!result.success) socket.send(JSON.stringify({ type: 'error', message: result.error }));
      return;
    }

    if (payload?.type === 'manage') {
      const result = await this.manageRoom(room, attachment.profileId, payload.action, payload);
      if (!result.success) socket.send(JSON.stringify({ type: 'error', message: result.error }));
      return;
    }

    if (payload?.type !== 'chat' || typeof payload.text !== 'string') {
      socket.send(JSON.stringify({ type: 'error', message: 'Send a text chat message.' }));
      return;
    }
    if ((room.mutedUsers || []).some((entry) => entry.profileId === attachment.profileId)) {
      socket.send(JSON.stringify({ type: 'error', message: 'You are muted in this chat room.' }));
      return;
    }

    if (payload.text.length > 1_000) {
      socket.send(JSON.stringify({ type: 'error', message: 'Messages must be between 1 and 500 characters.' }));
      return;
    }
    const text = sanitizeChatText(payload.text);
    if (!text || text.length > 500) {
      socket.send(JSON.stringify({ type: 'error', message: 'Messages must be between 1 and 500 characters.' }));
      return;
    }

    const now = Date.now();
    if (now - attachment.lastMessageAt < CHAT_MESSAGE_INTERVAL) {
      socket.send(JSON.stringify({ type: 'error', message: 'Please wait a moment before sending another message.' }));
      return;
    }

    attachment.lastMessageAt = now;
    socket.serializeAttachment(attachment);
    room.messages = [...(room.messages || []), {
      id: crypto.randomUUID(),
      username: attachment.username,
      text,
      createdAt: now,
    }].slice(-CHAT_MESSAGE_LIMIT);
    room.updatedAt = now;
    room.expiresAt = now + CHAT_ROOM_TTL;
    await this.ctx.storage.put('chat-room', room);
    await this.ctx.storage.setAlarm(room.expiresAt);
    await this.broadcast();
    await this.syncDirectory(room);
  }

  async webSocketClose(socket, code, reason) {
    if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) {
      socket.close(code, reason);
    } else {
      socket.close();
    }
    await this.broadcast(socket);
    const room = await this.ctx.storage.get('chat-room');
    if (room) await this.syncDirectory(room);
  }

  async alarm() {
    const room = await this.ctx.storage.get('chat-room');
    if (!room) return;
    if (room.expiresAt > Date.now()) {
      await this.ctx.storage.setAlarm(room.expiresAt);
      return;
    }
    await this.ctx.storage.delete('chat-room');
    const directory = this.getDirectory();
    const response = await directory.fetch(new Request('https://directory/chat/room/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: room.code }),
    }));
    if (!response.ok) throw new Error('The chat directory could not remove an expired room.');
  }

  async broadcast(excludeSocket) {
    const room = await this.ctx.storage.get('chat-room');
    if (!room) return;

    const sockets = this.ctx.getWebSockets().filter(
      (candidate) => candidate !== excludeSocket && candidate.readyState === 1,
    );
    const members = new Map();
    for (const candidate of sockets) {
      const attachment = candidate.deserializeAttachment();
      if (attachment?.profileId) {
        members.set(attachment.profileId, {
          profileId: attachment.profileId,
          username: attachment.username,
          isAdmin: attachment.isAdmin,
          isOwner: attachment.profileId === room.ownerId,
        });
      }
    }
    const state = {
      type: 'state',
      room: this.publicRoom(room),
      messages: room.messages || [],
    };
    for (const candidate of sockets) {
      const attachment = candidate.deserializeAttachment();
      const isAdmin = attachment?.isAdmin === true;
      const isOwner = attachment?.profileId === room.ownerId;
      candidate.send(JSON.stringify({
        ...state,
        isAdmin,
        isOwner,
        members: [...members.values()].map((member) => (
          isAdmin
            ? member
            : isOwner
              ? { profileId: member.profileId, username: member.username, isOwner: member.isOwner }
              : { username: member.username, isOwner: member.isOwner }
        )),
        ...(isAdmin ? {
          bannedMembers: [
            ...(room.bannedUsers || []),
            ...(room.kickedUsers || []).map((profileId) => ({
              profileId,
              username: 'Formerly kicked member',
            })),
          ],
          mutedMembers: room.mutedUsers || [],
        } : {}),
      }));
    }
  }
}

export default {
  async fetch() {
    return jsonResponse({ error: 'Use the Pages API to access game rooms.' }, 404);
  },
};
