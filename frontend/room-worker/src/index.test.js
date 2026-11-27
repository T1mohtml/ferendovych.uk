import { describe, expect, it, vi } from 'vitest';
import { ArcadeGameRoom, TicTacToeRoom } from './index.js';

function createContext() {
  const values = new Map();
  const sockets = [];
  return {
    sockets,
    storage: {
      get: vi.fn(async (key) => values.get(key)),
      put: vi.fn(async (key, value) => values.set(key, value)),
      setAlarm: vi.fn(),
      delete: vi.fn(async (key) => values.delete(key)),
    },
    acceptWebSocket: vi.fn(),
    getWebSockets: () => sockets,
  };
}

function post(path, body) {
  return new Request(`https://room${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('ArcadeGameRoom', () => {
  it('creates named public Tic-tac-toe rooms with profile names', async () => {
    const ctx = createContext();
    const directoryRequests = [];
    const directory = {
      fetch: vi.fn(async (request) => {
        directoryRequests.push(await request.json());
        return Response.json({ success: true });
      }),
    };
    const env = {
      ARCADE_DIRECTORY: {
        idFromName: vi.fn(() => 'arcade-directory'),
        get: vi.fn(() => directory),
      },
    };
    const room = new TicTacToeRoom(ctx, env);
    const created = await room.fetch(post('/create', {
      code: 'ABCDEFG',
      roomName: 'Lunch break',
      visibility: 'public',
      username: 'Alice',
    }));
    const createResult = await created.json();
    const joined = await room.fetch(post('/join', { username: 'Bob' }));
    const joinResult = await joined.json();

    expect(createResult).toMatchObject({
      mark: 'X',
      roomName: 'Lunch break',
      visibility: 'public',
    });
    expect(joinResult).toMatchObject({ mark: 'O', roomName: 'Lunch break' });
    expect(directoryRequests).toHaveLength(2);
    expect(directoryRequests[1]).toMatchObject({
      code: 'ABCDEFG',
      game: 'tictactoe',
      owner: 'Alice',
      playerCount: 2,
      visibility: 'public',
    });
  });

  it('starts an online Tic-tac-toe rematch after both players request one', async () => {
    const ctx = createContext();
    const room = new TicTacToeRoom(ctx);
    const created = await room.fetch(post('/create', {
      roomName: 'Rematch room',
      visibility: 'public',
      username: 'Alice',
    }));
    const playerX = await created.json();
    const joined = await room.fetch(post('/join', { username: 'Bob' }));
    const playerO = await joined.json();
    const socketX = {
      readyState: 1,
      deserializeAttachment: () => ({ mark: 'X', token: playerX.token }),
      send: vi.fn(),
    };
    const socketO = {
      readyState: 1,
      deserializeAttachment: () => ({ mark: 'O', token: playerO.token }),
      send: vi.fn(),
    };
    ctx.sockets.push(socketX, socketO);
    const stored = await ctx.storage.get('room');
    stored.board = ['X', 'X', null, 'O', 'O', null, null, null, null];
    stored.turn = 'X';
    await ctx.storage.put('room', stored);

    await room.webSocketMessage(socketX, JSON.stringify({ type: 'move', index: 2 }));
    await room.webSocketMessage(socketX, JSON.stringify({ type: 'rematch' }));

    expect(await ctx.storage.get('room')).toMatchObject({
      status: 'finished',
      rematchVotes: { X: true, O: false },
    });

    await room.webSocketMessage(socketO, JSON.stringify({ type: 'rematch' }));

    expect(await ctx.storage.get('room')).toMatchObject({
      board: Array(9).fill(null),
      status: 'playing',
      turn: 'X',
      winner: null,
      rematchVotes: { X: false, O: false },
    });
  });

  it('limits Territory Loop rooms to ten players and bots total', async () => {
    const ctx = createContext();
    const room = new ArcadeGameRoom(ctx);
    const createResponse = await room.fetch(post('/create', { game: 'territory', botCount: 9 }));
    const created = await createResponse.json();

    expect(createResponse.status).toBe(201);
    expect((await ctx.storage.get('room')).players).toHaveLength(10);

    const joinResponse = await room.fetch(post('/join', { game: 'territory' }));
    expect(joinResponse.status).toBe(409);
    expect(await joinResponse.json()).toMatchObject({ error: expect.stringContaining('10') });
    expect(created.token).toBeTruthy();
  });

  it('shares a large Territory map and lets players cut exposed trails', async () => {
    const ctx = createContext();
    const room = new ArcadeGameRoom(ctx);
    const created = await room.fetch(post('/create', { game: 'territory', botCount: 1 }));
    const { token } = await created.json();
    const stored = await ctx.storage.get('room');
    const [attacker, victim] = stored.players;
    attacker.territoryX = 19;
    attacker.territoryY = 20;
    victim.territoryX = 22;
    victim.territoryY = 20;
    victim.territoryTrail = [{ x: 20, y: 20 }, { x: 21, y: 20 }];
    await ctx.storage.put('room', stored);

    const socket = {
      readyState: 1,
      deserializeAttachment: () => ({ token, territoryRevision: -1 }),
      serializeAttachment: vi.fn(),
      send: vi.fn(),
    };
    ctx.sockets.push(socket);
    await room.webSocketMessage(socket, JSON.stringify({
      type: 'territory-move',
      direction: { x: 1, y: 0 },
    }));

    const updated = await ctx.storage.get('room');
    expect(updated.territory).toMatchObject({ width: 100, height: 100 });
    expect(updated.players[1].territoryTrail).toEqual([]);
    expect(updated.territory.owners[20 * 100 + 20]).toBe(attacker.territoryIndex);
    const state = JSON.parse(socket.send.mock.lastCall[0]);
    expect(state.territory.owners).toHaveLength(10_000);
    expect(state.players[0]).toMatchObject({ territoryX: 20, territoryY: 20 });
    expect(state.players[1]).toHaveProperty('territoryX');
    expect(state.players[1]).toHaveProperty('territoryY');
  });

  it('creates a custom Territory map and scales player spawns', async () => {
    const ctx = createContext();
    const room = new ArcadeGameRoom(ctx);
    const response = await room.fetch(post('/create', {
      game: 'territory',
      botCount: 1,
      mapWidth: 450,
      mapHeight: 500,
    }));
    const created = await response.json();
    const stored = await ctx.storage.get('room');

    expect(response.status).toBe(201);
    expect(created).toMatchObject({ mapWidth: 450, mapHeight: 500 });
    expect(stored.territory).toMatchObject({ width: 450, height: 500 });
    expect(stored.territory.owners).toHaveLength(225_000);
    expect(stored.players[0]).toMatchObject({ territoryX: 45, territoryY: 50 });
    expect(stored.players[1]).toMatchObject({ territoryX: 404, territoryY: 449 });
  });

  it('lets a completed loop take enclosed enemy territory', async () => {
    const ctx = createContext();
    const room = new ArcadeGameRoom(ctx);
    const createdResponse = await room.fetch(post('/create', { game: 'territory', botCount: 1 }));
    const { token } = await createdResponse.json();
    const stored = await ctx.storage.get('room');
    const [attacker, victim] = stored.players;

    for (let y = 19; y <= 22; y += 1) {
      for (let x = 19; x <= 22; x += 1) {
        if (x === 19 || x === 22 || y === 19 || y === 22) {
          stored.territory.owners[y * 100 + x] = attacker.territoryIndex;
        }
      }
    }
    for (let y = 20; y <= 21; y += 1) {
      for (let x = 20; x <= 21; x += 1) {
        stored.territory.owners[y * 100 + x] = victim.territoryIndex;
      }
    }
    Object.assign(attacker, {
      territoryX: 21,
      territoryY: 23,
      territoryTrail: [{ x: 23, y: 23 }],
    });
    await ctx.storage.put('room', stored);

    const socket = {
      deserializeAttachment: () => ({ token }),
      send: vi.fn(),
    };
    await room.webSocketMessage(socket, JSON.stringify({
      type: 'territory-move',
      direction: { x: 0, y: -1 },
    }));

    const updated = await ctx.storage.get('room');
    expect(updated.territory.owners[20 * 100 + 20]).toBe(attacker.territoryIndex);
    expect(updated.territory.owners[21 * 100 + 21]).toBe(attacker.territoryIndex);
    expect(victim.score).toBe(25);
  });

  it('keeps teammate territory protected when a loop closes', async () => {
    const ctx = createContext();
    const room = new ArcadeGameRoom(ctx);
    const createdResponse = await room.fetch(post('/create', {
      game: 'territory',
      botCount: 1,
      mode: 'teams',
      teamCount: 2,
    }));
    const { token } = await createdResponse.json();
    const stored = await ctx.storage.get('room');
    const [attacker, teammate] = stored.players;
    teammate.team = attacker.team;

    for (let y = 29; y <= 32; y += 1) {
      for (let x = 29; x <= 32; x += 1) {
        if (x === 29 || x === 32 || y === 29 || y === 32) {
          stored.territory.owners[y * 100 + x] = attacker.territoryIndex;
        }
      }
    }
    for (let y = 30; y <= 31; y += 1) {
      for (let x = 30; x <= 31; x += 1) {
        stored.territory.owners[y * 100 + x] = teammate.territoryIndex;
      }
    }
    Object.assign(attacker, {
      territoryX: 31,
      territoryY: 33,
      territoryTrail: [{ x: 33, y: 33 }],
    });
    await ctx.storage.put('room', stored);

    const socket = {
      deserializeAttachment: () => ({ token }),
      send: vi.fn(),
    };
    await room.webSocketMessage(socket, JSON.stringify({
      type: 'territory-move',
      direction: { x: 0, y: -1 },
    }));

    const updated = await ctx.storage.get('room');
    expect(updated.territory.owners[30 * 100 + 30]).toBe(teammate.territoryIndex);
  });

  it('rejects unsupported Territory Loop map sizes', async () => {
    const room = new ArcadeGameRoom(createContext());
    const response = await room.fetch(post('/create', {
      game: 'territory',
      mapSize: '__proto__',
    }));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining('map size') });

    const oversized = await room.fetch(post('/create', {
      game: 'territory',
      mapWidth: 501,
      mapHeight: 500,
    }));
    expect(oversized.status).toBe(400);
  });

  it('rejects unsupported games and invalid bot counts', async () => {
    const unsupported = new ArcadeGameRoom(createContext());
    const gameResponse = await unsupported.fetch(post('/create', { game: 'guess', botCount: 0 }));
    expect(gameResponse.status).toBe(400);

    const invalidBots = new ArcadeGameRoom(createContext());
    const botResponse = await invalidBots.fetch(post('/create', { game: 'territory', botCount: 10 }));
    expect(botResponse.status).toBe(400);
  });

  it('does not let a player join a room for another game', async () => {
    const room = new ArcadeGameRoom(createContext());
    await room.fetch(post('/create', { game: 'snake' }));

    const response = await room.fetch(post('/join', { game: 'tetris' }));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining('different game') });
  });

  it('balances team joins and accepts valid team changes', async () => {
    const ctx = createContext();
    const room = new ArcadeGameRoom(ctx);
    const created = await room.fetch(post('/create', {
      game: 'snake',
      mode: 'teams',
      teamCount: 2,
    }));
    const host = await created.json();
    const joined = await room.fetch(post('/join', { game: 'snake' }));
    const secondPlayer = await joined.json();
    const anotherJoin = await room.fetch(post('/join', { game: 'snake' }));
    const thirdPlayer = await anotherJoin.json();

    expect([host.team, secondPlayer.team, thirdPlayer.team]).toEqual([0, 1, 0]);

    const socket = {
      deserializeAttachment: () => ({ token: secondPlayer.token }),
      send: vi.fn(),
    };
    await room.webSocketMessage(socket, JSON.stringify({ type: 'team', team: 0 }));
    expect((await ctx.storage.get('room')).players[1].team).toBe(0);

    await room.webSocketMessage(socket, JSON.stringify({ type: 'team', team: 2 }));
    expect(socket.send).toHaveBeenCalledWith(expect.stringContaining('not valid'));
    expect((await ctx.storage.get('room')).players[1].team).toBe(0);

    const stored = await ctx.storage.get('room');
    stored.players[0].score = 12;
    stored.players[1].score = 4;
    stored.players[2].score = 3;
    await ctx.storage.put('room', stored);
    const observer = {
      readyState: 1,
      deserializeAttachment: () => ({ token: host.token }),
      send: vi.fn(),
    };
    ctx.sockets.push(observer);
    await room.broadcast();
    expect(JSON.parse(observer.send.mock.lastCall[0]).teamScores).toEqual([19, 0]);
  });

  it('requires a valid shooter match format and blocks shots through cover', async () => {
    const invalidRoom = new ArcadeGameRoom(createContext());
    const invalidResponse = await invalidRoom.fetch(post('/create', { game: 'voxel-shooter' }));
    expect(invalidResponse.status).toBe(400);

    const ctx = createContext();
    const room = new ArcadeGameRoom(ctx);
    const created = await room.fetch(post('/create', {
      game: 'voxel-shooter',
      mode: 'teams',
      teamCount: 2,
    }));
    const host = await created.json();
    const joined = await room.fetch(post('/join', { game: 'voxel-shooter' }));
    await joined.json();
    const teammateResponse = await room.fetch(post('/join', { game: 'voxel-shooter' }));
    await teammateResponse.json();
    const stored = await ctx.storage.get('room');
    Object.assign(stored.players[0], { x: 0, z: 0, yaw: 0 });
    Object.assign(stored.players[2], { x: 0, z: -5, team: 0, health: 100 });
    await ctx.storage.put('room', stored);

    const socket = {
      deserializeAttachment: () => ({ token: host.token }),
      send: vi.fn(),
    };
    await room.webSocketMessage(socket, JSON.stringify({ type: 'shoot' }));
    expect((await ctx.storage.get('room')).players[2].health).toBe(100);

    const shielded = await ctx.storage.get('room');
    Object.assign(shielded.players[0], { lastShotAt: 0 });
    Object.assign(shielded.players[2], { z: -12, team: 1 });
    await ctx.storage.put('room', shielded);
    await room.webSocketMessage(socket, JSON.stringify({ type: 'shoot' }));
    expect((await ctx.storage.get('room')).players[2].health).toBe(100);
  });

  it('awards team eliminations, respawns the target, and ends at ten team kills', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
    try {
      const ctx = createContext();
      const room = new ArcadeGameRoom(ctx);
      const created = await room.fetch(post('/create', {
        game: 'voxel-shooter',
        mode: 'teams',
        teamCount: 2,
      }));
      const host = await created.json();
      const joined = await room.fetch(post('/join', { game: 'voxel-shooter' }));
      const enemy = await joined.json();
      const stored = await ctx.storage.get('room');
      Object.assign(stored.players[0], { x: 0, z: 0, yaw: 0, kills: 9, score: 9 });
      Object.assign(stored.players[1], { x: 0, z: -5, team: 1, health: 34 });
      await ctx.storage.put('room', stored);

      const socket = {
        deserializeAttachment: () => ({ token: host.token }),
        send: vi.fn(),
      };
      await room.webSocketMessage(socket, JSON.stringify({ type: 'shoot' }));

      const updated = await ctx.storage.get('room');
      expect(updated.players[0]).toMatchObject({ kills: 10, score: 10 });
      expect(updated.players[1]).toMatchObject({ health: 0, alive: false, deaths: 1 });
      expect(updated).toMatchObject({ finished: true, winner: { team: 0 } });

      await room.webSocketMessage(socket, JSON.stringify({ type: 'team', team: 1 }));
      expect(socket.send).toHaveBeenCalledWith(expect.stringContaining('not valid'));
      expect((await ctx.storage.get('room')).players[1].health).toBe(0);
      expect(enemy.team).toBe(1);

      vi.setSystemTime(new Date('2026-01-01T00:00:01.301Z'));
      await room.alarm();
      expect((await ctx.storage.get('room')).players[1]).toMatchObject({
        health: 100,
        alive: true,
        deaths: 1,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('restarts an online voxel match after every human player requests a rematch', async () => {
    const ctx = createContext();
    const room = new ArcadeGameRoom(ctx);
    const created = await room.fetch(post('/create', {
      game: 'voxel-shooter',
      mode: 'ffa',
      teamCount: 0,
    }));
    const host = await created.json();
    const joined = await room.fetch(post('/join', { game: 'voxel-shooter' }));
    const opponent = await joined.json();
    const stored = await ctx.storage.get('room');
    stored.finished = true;
    stored.winner = { playerId: host.playerId };
    stored.players[0].kills = 10;
    stored.players[0].health = 0;
    stored.players[0].alive = false;
    await ctx.storage.put('room', stored);

    const hostSocket = {
      readyState: 1,
      deserializeAttachment: () => ({ token: host.token }),
      send: vi.fn(),
    };
    const opponentSocket = {
      readyState: 1,
      deserializeAttachment: () => ({ token: opponent.token }),
      send: vi.fn(),
    };
    ctx.sockets.push(hostSocket, opponentSocket);

    await room.webSocketMessage(hostSocket, JSON.stringify({ type: 'rematch' }));
    expect(await ctx.storage.get('room')).toMatchObject({
      finished: true,
      players: [{ rematchVote: true }, { rematchVote: false }],
    });

    await room.webSocketMessage(opponentSocket, JSON.stringify({ type: 'rematch' }));
    expect(await ctx.storage.get('room')).toMatchObject({
      finished: false,
      winner: null,
      players: [
        { kills: 0, deaths: 0, health: 100, alive: true, rematchVote: false },
        { kills: 0, deaths: 0, health: 100, alive: true, rematchVote: false },
      ],
    });
  });

  it('ends a free-for-all when a player reaches ten eliminations', async () => {
    const ctx = createContext();
    const room = new ArcadeGameRoom(ctx);
    const created = await room.fetch(post('/create', {
      game: 'voxel-shooter',
      mode: 'ffa',
      teamCount: 0,
    }));
    const host = await created.json();
    await room.fetch(post('/join', { game: 'voxel-shooter' }));
    const stored = await ctx.storage.get('room');
    Object.assign(stored.players[0], { x: 0, z: 0, yaw: 0, kills: 9, score: 9 });
    Object.assign(stored.players[1], { x: 0, z: -5, health: 34 });
    await ctx.storage.put('room', stored);

    const socket = {
      deserializeAttachment: () => ({ token: host.token }),
      send: vi.fn(),
    };
    await room.webSocketMessage(socket, JSON.stringify({ type: 'shoot' }));

    expect(await ctx.storage.get('room')).toMatchObject({
      finished: true,
      winner: { playerId: host.playerId },
    });
  });

  it('accepts score reports only for a valid room participant', async () => {
    const ctx = createContext();
    const room = new ArcadeGameRoom(ctx);
    const createResponse = await room.fetch(post('/create', { game: 'snake' }));
    const { token } = await createResponse.json();
    const socket = {
      deserializeAttachment: () => ({ token }),
      send: vi.fn(),
    };

    await room.webSocketMessage(socket, JSON.stringify({
      type: 'score',
      score: 125,
      progress: 0.4,
      finished: false,
    }));

    const stored = await ctx.storage.get('room');
    expect(stored.players[0]).toMatchObject({ score: 125, progress: 0.4, finished: false });

    await room.webSocketMessage(socket, JSON.stringify({
      type: 'score',
      score: -1,
      progress: 0.4,
      finished: false,
    }));
    expect(socket.send).toHaveBeenCalledWith(expect.stringContaining('not valid'));
    expect((await ctx.storage.get('room')).players[0].score).toBe(125);
  });
});
