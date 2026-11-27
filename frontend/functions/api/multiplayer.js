const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{7}$/;
const ARCADE_GAMES = new Set(['territory', 'snake', 'tetris', 'space', 'runner', 'pulse']);

function jsonResponse(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

function generateRoomCode() {
  const randomBytes = crypto.getRandomValues(new Uint8Array(7));
  return Array.from(randomBytes, (byte) => ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length]).join('');
}

function getRoomStub(env, code, game) {
  const binding = game === 'tictactoe' ? env.TICTACTOE_ROOMS : env.ARCADE_ROOMS;
  return binding.get(binding.idFromName(code));
}

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Send a valid JSON request.' }, 400);
  }

  const game = body?.game || 'tictactoe';
  if (game !== 'tictactoe' && !ARCADE_GAMES.has(game)) {
    return jsonResponse({ error: 'Choose a supported multiplayer game.' }, 400);
  }

  if (body?.action === 'create') {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const code = generateRoomCode();
      const roomBody = game === 'tictactoe'
        ? undefined
        : JSON.stringify({ game, botCount: body.botCount });
      const roomResponse = await getRoomStub(env, code, game).fetch(new Request('https://room/create', {
        method: 'POST',
        headers: roomBody ? { 'Content-Type': 'application/json' } : undefined,
        body: roomBody,
      }));
      if (roomResponse.status === 409) continue;

      const room = await roomResponse.json();
      if (!roomResponse.ok) return jsonResponse(room, roomResponse.status);
      return jsonResponse({ ...room, code, game }, 201);
    }

    return jsonResponse({ error: 'Could not create an invite code. Please try again.' }, 503);
  }

  if (body?.action === 'join') {
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (!ROOM_CODE_PATTERN.test(code)) {
      return jsonResponse({ error: 'Enter the seven-character invite code.' }, 400);
    }

    const roomResponse = await getRoomStub(env, code, game).fetch(new Request('https://room/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ game }),
    }));
    const room = await roomResponse.json();
    return jsonResponse({ ...room, code }, roomResponse.status);
  }

  return jsonResponse({ error: 'Choose create or join to continue.' }, 400);
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code')?.trim().toUpperCase() || '';
  const token = url.searchParams.get('token') || '';
  const game = url.searchParams.get('game') || 'tictactoe';

  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
    return jsonResponse({ error: 'A WebSocket connection is required.' }, 426);
  }
  if (
    !ROOM_CODE_PATTERN.test(code)
    || !/^[0-9a-f-]{36}$/i.test(token)
    || (game !== 'tictactoe' && !ARCADE_GAMES.has(game))
  ) {
    return jsonResponse({ error: 'The room code or player session is invalid.' }, 400);
  }

  const roomRequest = new Request(`https://room/ws?token=${encodeURIComponent(token)}`, {
    headers: { Upgrade: 'websocket' },
  });
  return getRoomStub(env, code, game).fetch(roomRequest);
}
