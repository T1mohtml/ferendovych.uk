import { describe, expect, it, vi } from 'vitest';
import { ArcadeGameRoom } from './index.js';

function createContext() {
  const values = new Map();
  return {
    storage: {
      get: vi.fn(async (key) => values.get(key)),
      put: vi.fn(async (key, value) => values.set(key, value)),
      setAlarm: vi.fn(),
      delete: vi.fn(async (key) => values.delete(key)),
    },
    acceptWebSocket: vi.fn(),
    getWebSockets: () => [],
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
