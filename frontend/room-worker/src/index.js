import { ArcadeDirectory } from './directory.js';

export { ArcadeDirectory };

const ROOM_KEY = 'room';
const ROOM_TTL = 24 * 60 * 60 * 1000;
const ARCADE_GAMES = new Set(['territory', 'snake', 'tetris', 'space', 'runner', 'pulse', 'voxel-shooter']);
const MAX_PLAYERS = 10;
const MAX_TEAMS = 10;
const TERRITORY_SIZES = {
  standard: { width: 100, height: 100 },
  gigantic: { width: 300, height: 300 },
};
const MIN_TERRITORY_DIMENSION = 100;
const MAX_TERRITORY_DIMENSION = 500;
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
        maxPlayers: MAX_PLAYERS,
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
        mapSize,
        mapWidth,
        mapHeight,
        mode,
        teamCount,
        players,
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
      if (room.players.length >= MAX_PLAYERS) {
        return jsonResponse({ error: 'That room is full (10 players and bots maximum).' }, 409);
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
      finished: Boolean(room.finished),
      winner: room.winner || null,
      players,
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

export default {
  async fetch() {
    return jsonResponse({ error: 'Use the Pages API to access game rooms.' }, 404);
  },
};
