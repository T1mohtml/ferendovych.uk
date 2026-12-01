const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{7}$/;
const ARCADE_GAMES = new Set([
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

async function getProfile(request, env) {
  if (!env.ARCADE_DIRECTORY) {
    return { error: jsonResponse({ error: 'The arcade profile service is not configured.' }, 503) };
  }
  const cookie = request.headers.get('Cookie') || '';
  const session = cookie.match(/(?:^|;\s*)arcade_session=([0-9a-f-]{36})(?:;|$)/i)?.[1];
  if (!session) return { error: jsonResponse({ error: 'Choose a nickname or sign in before playing online.' }, 401) };

  const directory = env.ARCADE_DIRECTORY.get(
    env.ARCADE_DIRECTORY.idFromName('arcade-directory'),
  );
  const response = await directory.fetch(new Request('https://directory/resolve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionToken: session }),
  }));
  const result = await response.json();
  if (!response.ok) return { error: jsonResponse(result, response.status) };
  return { profile: result.user };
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
    const { error, profile } = await getProfile(request, env);
    if (error) return error;
    const roomName = typeof body.roomName === 'string' ? body.roomName.trim() : '';
    const visibility = body.visibility || 'public';
    if (roomName.length < 2 || roomName.length > 32) {
      return jsonResponse({ error: 'Room names must be between 2 and 32 characters.' }, 400);
    }
    if (!['public', 'private'].includes(visibility)) {
      return jsonResponse({ error: 'Choose a public or private room.' }, 400);
    }

    body.username = profile.username;
    body.profileId = profile.id;
    body.roomName = roomName;
    body.visibility = visibility;

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const code = generateRoomCode();
      const roomBody = JSON.stringify({
          game,
          botCount: body.botCount,
          mapWidth: body.mapWidth,
          mapHeight: body.mapHeight,
          targetScore: body.targetScore,
          durationSec: body.durationSec,
          rounds: body.rounds,
          matchType: body.matchType,
          mode: body.mode,
          teamCount: body.teamCount,
          code,
          roomName: body.roomName,
          visibility: body.visibility,
          username: body.username,
          profileId: body.profileId,
        });
      const roomResponse = await getRoomStub(env, code, game).fetch(new Request('https://room/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
    const result = await getProfile(request, env);
    if (result.error) return result.error;
    const profile = result.profile;
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (!ROOM_CODE_PATTERN.test(code)) {
      return jsonResponse({ error: 'Enter the seven-character invite code.' }, 400);
    }

    const roomResponse = await getRoomStub(env, code, game).fetch(new Request('https://room/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        game,
        username: profile?.username,
        profileId: profile?.id,
      }),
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
