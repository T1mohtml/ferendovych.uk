import { describe, expect, it, vi } from 'vitest';
import { ArcadeChatRoom, ArcadeGameRoom, TicTacToeRoom } from './index.js';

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
  it('requires a room name and validates Coin Flip target points', async () => {
    const room = new ArcadeGameRoom(createContext());
    const missingName = await room.fetch(post('/create', { game: 'coinflip', targetScore: 12 }));
    expect(missingName.status).toBe(400);
    expect(await missingName.json()).toMatchObject({ error: expect.stringContaining('Room names') });

    const invalid = await room.fetch(post('/create', {
      game: 'coinflip',
      roomName: 'Test room',
      targetScore: 0,
    }));
    expect(invalid.status).toBe(400);

    const valid = await room.fetch(post('/create', { game: 'coinflip', targetScore: 12, roomName: 'Test room' }));
    expect(valid.status).toBe(201);
    expect(await valid.json()).toMatchObject({ game: 'coinflip', targetScore: 12 });
    expect(await room.ctx.storage.get('room')).toMatchObject({
      game: 'coinflip',
      targetScore: 12,
      players: [{ score: 0, guess: null }],
    });

  });

  it('scores locked Coin Flip guesses on the server and requires both players for a rematch', async () => {
    const ctx = createContext();
    const room = new ArcadeGameRoom(ctx);
    const createdResponse = await room.fetch(post('/create', {
      game: 'coinflip',
      targetScore: 1,
      roomName: 'Test room',
      username: 'Alice',
    }));
    const host = await createdResponse.json();
    const joinedResponse = await room.fetch(post('/join', {
      game: 'coinflip',
      username: 'Bob',
    }));
    const guest = await joinedResponse.json();
    const hostSocket = {
      readyState: 1,
      deserializeAttachment: () => ({ token: host.token }),
      send: vi.fn(),
    };
    const guestSocket = {
      readyState: 1,
      deserializeAttachment: () => ({ token: guest.token }),
      send: vi.fn(),
    };
    ctx.sockets.push(hostSocket, guestSocket);
    const random = vi.spyOn(crypto, 'getRandomValues').mockImplementation((bytes) => {
      bytes[0] = 1;
      return bytes;
    });

    await room.webSocketMessage(hostSocket, JSON.stringify({ type: 'coinflip-guess', guess: 'heads' }));
    expect(await ctx.storage.get('room')).toMatchObject({
      finished: false,
      players: [{ score: 0, guess: 'heads' }, { score: 0, guess: null }],
    });
    const pendingState = JSON.parse(hostSocket.send.mock.calls.at(-1)[0]);
    expect(pendingState.players.map(({ hasGuessed }) => hasGuessed)).toEqual([true, false]);
    expect(pendingState.lastGuesses).toBeNull();
    await room.webSocketMessage(hostSocket, JSON.stringify({ type: 'coinflip-guess', guess: 'tails' }));
    expect(hostSocket.send).toHaveBeenCalledWith(expect.stringContaining('already locked'));

    await room.webSocketMessage(guestSocket, JSON.stringify({ type: 'coinflip-guess', guess: 'tails' }));
    expect(await ctx.storage.get('room')).toMatchObject({
      finished: true,
      winner: host.playerId,
      lastFlip: 'heads',
      lastGuesses: { [host.playerId]: 'heads', [guest.playerId]: 'tails' },
      players: [{ score: 1 }, { score: 0 }],
    });

    await room.webSocketMessage(hostSocket, JSON.stringify({ type: 'coinflip-rematch' }));
    expect(await ctx.storage.get('room')).toMatchObject({
      finished: true,
      rematchVotes: { [host.playerId]: true },
    });
    await room.webSocketMessage(guestSocket, JSON.stringify({ type: 'coinflip-rematch' }));
    expect(await ctx.storage.get('room')).toMatchObject({
      finished: false,
      winner: null,
      roundNumber: 0,
      lastFlip: null,
      players: [{ score: 0, guess: null }, { score: 0, guess: null }],
    });
    random.mockRestore();
  });

  it('limits Coin Flip rooms to two players', async () => {
    const room = new ArcadeGameRoom(createContext());
    await room.fetch(post('/create', { game: 'coinflip', targetScore: 5, roomName: 'Test room' }));
    await room.fetch(post('/join', { game: 'coinflip' }));

    const extraJoin = await room.fetch(post('/join', { game: 'coinflip' }));
    expect(extraJoin.status).toBe(409);
    expect(await extraJoin.json()).toMatchObject({ error: expect.stringContaining('two players') });
  });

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
    const createResponse = await room.fetch(post('/create', { game: 'territory', botCount: 9, roomName: 'Test room' }));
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
    const created = await room.fetch(post('/create', { game: 'territory', botCount: 1, roomName: 'Test room' }));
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
      roomName: 'Test room',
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
    const createdResponse = await room.fetch(post('/create', { game: 'territory', botCount: 1, roomName: 'Test room' }));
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
      roomName: 'Test room',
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
      roomName: 'Test room',
      mapSize: '__proto__',
    }));

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining('map size') });

    const oversized = await room.fetch(post('/create', {
      game: 'territory',
      roomName: 'Test room',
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
    const botResponse = await invalidBots.fetch(post('/create', { game: 'territory', botCount: 10, roomName: 'Test room' }));
    expect(botResponse.status).toBe(400);
  });

  it('does not let a player join a room for another game', async () => {
    const room = new ArcadeGameRoom(createContext());
    await room.fetch(post('/create', { game: 'snake', roomName: 'Test room' }));

    const response = await room.fetch(post('/join', { game: 'tetris' }));
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining('different game') });
  });

  it('balances team joins and accepts valid team changes', async () => {
    const ctx = createContext();
    const room = new ArcadeGameRoom(ctx);
    const created = await room.fetch(post('/create', {
      game: 'snake',
      roomName: 'Test room',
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
    const invalidResponse = await invalidRoom.fetch(post('/create', { game: 'voxel-shooter', roomName: 'Test room' }));
    expect(invalidResponse.status).toBe(400);

    const ctx = createContext();
    const room = new ArcadeGameRoom(ctx);
    const created = await room.fetch(post('/create', {
      game: 'voxel-shooter',
      roomName: 'Test room',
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
        roomName: 'Test room',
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
      roomName: 'Test room',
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
      roomName: 'Test room',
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
    const createResponse = await room.fetch(post('/create', { game: 'snake', roomName: 'Test room' }));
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

  it('stores room chat separately from game messages for online games', async () => {
    const arcadeContext = createContext();
    const arcadeRoom = new ArcadeGameRoom(arcadeContext);
    const created = await arcadeRoom.fetch(post('/create', {
      game: 'snake',
      roomName: 'Test room',
      username: 'Alice',
    }));
    const { token } = await created.json();
    let arcadeAttachment = { token };
    const arcadeSocket = {
      readyState: 1,
      deserializeAttachment: () => arcadeAttachment,
      serializeAttachment: (value) => { arcadeAttachment = value; },
      send: vi.fn(),
    };
    arcadeContext.sockets.push(arcadeSocket);
    await arcadeRoom.webSocketMessage(arcadeSocket, JSON.stringify({
      type: 'chat',
      text: 'hello\u0000 room',
    }));
    expect(JSON.parse(arcadeSocket.send.mock.calls.at(-1)[0]).chatMessages).toMatchObject([
      { username: 'Alice', text: 'hello room' },
    ]);

    const ticTacToeContext = createContext();
    const ticTacToeRoom = new TicTacToeRoom(ticTacToeContext);
    const ticTacToeCreated = await ticTacToeRoom.fetch(post('/create', {
      roomName: 'Test room',
      visibility: 'private',
      username: 'Bob',
    }));
    const player = await ticTacToeCreated.json();
    let ticTacToeAttachment = { mark: 'X', token: player.token };
    const ticTacToeSocket = {
      readyState: 1,
      deserializeAttachment: () => ticTacToeAttachment,
      serializeAttachment: (value) => { ticTacToeAttachment = value; },
      send: vi.fn(),
    };
    ticTacToeContext.sockets.push(ticTacToeSocket);
    await ticTacToeRoom.webSocketMessage(ticTacToeSocket, JSON.stringify({
      type: 'chat',
      text: 'hello friend',
    }));
    expect(JSON.parse(ticTacToeSocket.send.mock.calls.at(-1)[0]).chatMessages).toMatchObject([
      { username: 'Bob', text: 'hello friend' },
    ]);
  });
});

describe('ArcadeChatRoom', () => {
  function createChatRoomContext(adminIds = new Set()) {
    const ctx = createContext();
    const globalBans = new Set();
    const directory = {
      fetch: vi.fn(async (request) => {
        const url = new URL(request.url);
        if (url.pathname === '/chat/admin/check' || url.pathname === '/chat/admin/ban-check') {
          const body = await request.json();
          return url.pathname.endsWith('ban-check')
            ? Response.json({ isBanned: globalBans.has(body.profileId) })
            : Response.json({ isAdmin: adminIds.has(body.profileId) });
        }
        if (url.pathname === '/chat/admin/global-ban') {
          const body = await request.json();
          globalBans.add(body.targetProfileId);
          return Response.json({ success: true });
        }
        return Response.json({ success: true });
      }),
    };
    const env = {
      ARCADE_DIRECTORY: {
        idFromName: vi.fn(() => 'directory'),
        get: vi.fn(() => directory),
      },
    };
    return { ctx, directory, globalBans, room: new ArcadeChatRoom(ctx, env) };
  }

  it('keeps only the latest 100 sanitized messages and rate-limits each socket', async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'));
      const { ctx, room } = createChatRoomContext();
      const ownerId = crypto.randomUUID();
      const created = await room.fetch(post('/create', {
        code: 'ABCDEFG',
        name: 'Chat room',
        ownerId,
        owner: 'Player One',
        visibility: 'public',
      }));
      expect(created.status).toBe(201);

      let attachment = {
        profileId: ownerId,
        username: 'Player One',
        isAdmin: false,
        lastMessageAt: 0,
      };
      const socket = {
        readyState: 1,
        deserializeAttachment: () => attachment,
        serializeAttachment: (value) => { attachment = value; },
        send: vi.fn(),
      };
      ctx.sockets.push(socket);

      for (let index = 0; index < 101; index += 1) {
        vi.advanceTimersByTime(701);
        await room.webSocketMessage(socket, JSON.stringify({
          type: 'chat',
          text: `message ${index}\u0000`,
        }));
      }

      const stored = await ctx.storage.get('chat-room');
      expect(stored.messages).toHaveLength(100);
      expect(stored.messages[0].text).toBe('message 1');
      expect(stored.messages.at(-1).text).toBe('message 100');
      expect(stored.messages[0].text).not.toContain('\u0000');

      await room.webSocketMessage(socket, JSON.stringify({ type: 'chat', text: 'too soon' }));
      expect((await ctx.storage.get('chat-room')).messages).toHaveLength(100);
      expect(socket.send).toHaveBeenCalledWith(expect.stringContaining('wait a moment'));
    } finally {
      vi.useRealTimers();
    }
  });

  it('lets admins moderate without imposing a chat member cap, while hosts control room settings only', async () => {
    const ownerId = crypto.randomUUID();
    const adminId = crypto.randomUUID();
    const { ctx, room } = createChatRoomContext(new Set([adminId]));
    await room.fetch(post('/create', {
      code: 'BCDEFGH',
      name: 'Busy room',
      ownerId,
      owner: 'Owner',
      visibility: 'private',
    }));

    const sockets = Array.from({ length: 12 }, (_, index) => {
      const attachment = {
        profileId: index === 0 ? ownerId : index === 1 ? adminId : crypto.randomUUID(),
        username: `Player${index}`,
        isAdmin: index === 1,
      };
      return {
        readyState: 1,
        deserializeAttachment: () => attachment,
        send: vi.fn(),
        close: vi.fn(),
      };
    });
    ctx.sockets.push(...sockets);
    await room.broadcast();
    const ownerState = JSON.parse(sockets[0].send.mock.calls.at(-1)[0]);
    expect(ownerState.members).toHaveLength(12);
    expect(ownerState.isOwner).toBe(true);
    expect(ownerState.isAdmin).toBe(false);
    expect(ownerState.members.find((member) => member.username === 'Player1')).not.toHaveProperty('isAdmin');
    const regularState = JSON.parse(sockets[2].send.mock.calls.at(-1)[0]);
    expect(regularState.members.every((member) => (
      !Object.hasOwn(member, 'profileId') && !Object.hasOwn(member, 'isAdmin')
    ))).toBe(true);
    const adminState = JSON.parse(sockets[1].send.mock.calls.at(-1)[0]);
    expect(adminState.isAdmin).toBe(true);
    expect(adminState.members.find((member) => member.profileId === ownerId).isAdmin).toBe(false);

    const targetId = sockets[2].deserializeAttachment().profileId;
    await room.webSocketMessage(sockets[0], JSON.stringify({
      type: 'manage',
      action: 'update-room',
      name: 'A better room',
      visibility: 'public',
    }));
    await room.webSocketMessage(sockets[0], JSON.stringify({
      type: 'manage',
      action: 'lock',
      locked: true,
    }));
    expect(await ctx.storage.get('chat-room')).toMatchObject({
      name: 'A better room',
      visibility: 'public',
      locked: true,
    });

    await room.webSocketMessage(sockets[0], JSON.stringify({
      type: 'manage',
      action: 'kick',
      targetProfileId: targetId,
    }));
    expect(sockets[2].close).not.toHaveBeenCalled();

    const denied = await room.fetch(post('/kick', {
      actorProfileId: ownerId,
      targetProfileId: targetId,
    }));
    expect(denied.status).toBe(403);

    const kicked = await room.fetch(post('/kick', { actorProfileId: adminId, targetProfileId: targetId }));
    expect(kicked.status).toBe(200);
    expect(sockets[2].close).toHaveBeenCalledWith(4003, 'Removed from this chat room');
  });

  it('lets admins delete messages, mute members, and issue chat-wide bans', async () => {
    const adminId = crypto.randomUUID();
    const targetId = crypto.randomUUID();
    const { ctx, room, globalBans } = createChatRoomContext(new Set([adminId]));
    await room.fetch(post('/create', {
      code: 'CDEFGHJ',
      name: 'Moderated room',
      ownerId: crypto.randomUUID(),
      owner: 'Host',
      visibility: 'public',
    }));
    const sockets = [adminId, targetId].map((profileId, index) => {
      const attachment = { profileId, username: index === 0 ? 'Admin' : 'Member', isAdmin: index === 0, lastMessageAt: 0 };
      return {
        readyState: 1,
        deserializeAttachment: () => attachment,
        serializeAttachment: vi.fn(),
        send: vi.fn(),
        close: vi.fn(),
      };
    });
    ctx.sockets.push(...sockets);
    await ctx.storage.put('chat-room', {
      ...(await ctx.storage.get('chat-room')),
      messages: [{ id: 'message-1', username: 'Member', text: 'remove me', createdAt: Date.now() }],
    });

    await room.webSocketMessage(sockets[0], JSON.stringify({
      type: 'manage',
      action: 'delete-message',
      messageId: 'message-1',
    }));
    expect((await ctx.storage.get('chat-room')).messages).toEqual([]);

    await room.webSocketMessage(sockets[0], JSON.stringify({
      type: 'manage',
      action: 'mute',
      targetProfileId: targetId,
    }));
    await room.webSocketMessage(sockets[1], JSON.stringify({ type: 'chat', text: 'muted message' }));
    expect((await ctx.storage.get('chat-room')).messages).toEqual([]);
    expect(sockets[1].send).toHaveBeenCalledWith(expect.stringContaining('muted'));
    await room.webSocketMessage(sockets[0], JSON.stringify({
      type: 'manage',
      action: 'unmute',
      targetProfileId: targetId,
    }));

    await room.webSocketMessage(sockets[0], JSON.stringify({
      type: 'manage',
      action: 'ban',
      targetProfileId: targetId,
    }));
    expect(await ctx.storage.get('chat-room')).toMatchObject({
      bannedUsers: [{ profileId: targetId, username: 'Member' }],
    });
    await room.webSocketMessage(sockets[0], JSON.stringify({
      type: 'manage',
      action: 'unban',
      targetProfileId: targetId,
    }));
    expect((await ctx.storage.get('chat-room')).bannedUsers).toEqual([]);

    await room.webSocketMessage(sockets[0], JSON.stringify({
      type: 'manage',
      action: 'global-ban',
      targetProfileId: targetId,
      targetUsername: 'Member',
    }));
    expect(globalBans.has(targetId)).toBe(true);
    expect(sockets[1].close).toHaveBeenCalledWith(4003, 'Banned from Arcade chat');
    await room.webSocketMessage(sockets[1], JSON.stringify({ type: 'chat', text: 'still banned' }));
    expect((await ctx.storage.get('chat-room')).messages).toEqual([]);
  });

  it('lets a host transfer ownership and close the room without becoming an admin', async () => {
    const hostId = crypto.randomUUID();
    const newHostId = crypto.randomUUID();
    const { ctx, room } = createChatRoomContext();
    await room.fetch(post('/create', {
      code: 'DEFGHJK',
      name: 'Host room',
      ownerId: hostId,
      owner: 'Host',
      visibility: 'public',
    }));
    const sockets = [hostId, newHostId].map((profileId, index) => {
      const attachment = { profileId, username: index === 0 ? 'Host' : 'NewHost', isAdmin: false };
      return {
        readyState: 1,
        deserializeAttachment: () => attachment,
        send: vi.fn(),
        close: vi.fn(),
      };
    });
    ctx.sockets.push(...sockets);

    await room.webSocketMessage(sockets[0], JSON.stringify({
      type: 'manage',
      action: 'transfer-host',
      targetProfileId: newHostId,
    }));
    expect(await ctx.storage.get('chat-room')).toMatchObject({
      ownerId: newHostId,
      owner: 'NewHost',
    });
    await room.webSocketMessage(sockets[1], JSON.stringify({
      type: 'manage',
      action: 'close-room',
    }));
    expect(await ctx.storage.get('chat-room')).toBeUndefined();
    expect(sockets.every((socket) => socket.close.mock.calls[0]?.[0] === 4004)).toBe(true);
  });
});
