const ROOM_KEY = 'room';
const ROOM_TTL = 24 * 60 * 60 * 1000;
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

export class TicTacToeRoom {
  constructor(ctx) {
    this.ctx = ctx;
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === 'POST' && url.pathname === '/create') {
      const existing = await this.ctx.storage.get(ROOM_KEY);
      if (existing) return jsonResponse({ error: 'That invite code is already in use.' }, 409);

      const token = crypto.randomUUID();
      const room = {
        board: Array(9).fill(null),
        players: { X: token, O: null },
        status: 'waiting',
        turn: 'X',
        winner: null,
      };

      await this.ctx.storage.put(ROOM_KEY, room);
      await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL);
      return jsonResponse({ token, mark: 'X' }, 201);
    }

    if (request.method === 'POST' && url.pathname === '/join') {
      const room = await this.ctx.storage.get(ROOM_KEY);
      if (!room) return jsonResponse({ error: 'Room not found. Check the code and try again.' }, 404);
      if (room.players.O) return jsonResponse({ error: 'That room already has two players.' }, 409);

      const token = crypto.randomUUID();
      room.players.O = token;
      room.status = 'playing';
      await this.ctx.storage.put(ROOM_KEY, room);
      await this.ctx.storage.setAlarm(Date.now() + ROOM_TTL);
      await this.broadcast();
      return jsonResponse({ token, mark: 'O' }, 201);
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
  }

  async alarm() {
    await this.ctx.storage.delete(ROOM_KEY);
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
    });

    for (const socket of sockets) socket.send(message);
  }
}

export default {
  async fetch() {
    return jsonResponse({ error: 'Use the Pages API to access game rooms.' }, 404);
  },
};
