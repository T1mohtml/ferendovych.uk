import {
  getArcadeDirectory,
  jsonResponse,
  resolveArcadeChatProfile,
} from './_arcade-chat-profile.js';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{7}$/;

function generateRoomCode() {
  const randomBytes = crypto.getRandomValues(new Uint8Array(7));
  return Array.from(randomBytes, (byte) => ROOM_CODE_ALPHABET[byte % ROOM_CODE_ALPHABET.length]).join('');
}

function getChatRoomStub(env, code) {
  if (!env.CHAT_ROOMS) return null;
  return env.CHAT_ROOMS.get(env.CHAT_ROOMS.idFromName(code));
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
    if (url.searchParams.get('rooms') !== 'public') {
      return jsonResponse({ error: 'Choose a supported chat request.' }, 400);
    }
    const directory = getArcadeDirectory(env);
    if (!directory) return jsonResponse({ error: 'The arcade directory is not configured.' }, 503);
    return directory.fetch(new Request('https://directory/chat/rooms'));
  }

  const code = url.searchParams.get('code')?.trim().toUpperCase() || '';
  if (!ROOM_CODE_PATTERN.test(code)) {
    return jsonResponse({ error: 'Enter the seven-character chat room code.' }, 400);
  }
  const { profile, error } = await resolveArcadeChatProfile(request, env);
  if (error) return error;
  const room = getChatRoomStub(env, code);
  if (!room) return jsonResponse({ error: 'The chat room service is not configured.' }, 503);

  const roomRequest = new Request(
    `https://chat-room/ws?profileId=${encodeURIComponent(profile.id)}&username=${encodeURIComponent(profile.username)}`,
    { headers: { Upgrade: 'websocket' } },
  );
  return room.fetch(roomRequest);
}

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Send a valid JSON request.' }, 400);
  }
  const { profile, error } = await resolveArcadeChatProfile(request, env);
  if (error) return error;

  if (body?.action === 'kick') {
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (!ROOM_CODE_PATTERN.test(code) || !/^[0-9a-f-]{36}$/i.test(body.targetProfileId || '')) {
      return jsonResponse({ error: 'Choose a valid room and member.' }, 400);
    }
    const room = getChatRoomStub(env, code);
    if (!room) return jsonResponse({ error: 'The chat room service is not configured.' }, 503);
    const response = await room.fetch(new Request('https://chat-room/kick', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        actorProfileId: profile.id,
        targetProfileId: body.targetProfileId,
      }),
    }));
    return response;
  }

  if (body?.action === 'join') {
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
    if (!ROOM_CODE_PATTERN.test(code)) {
      return jsonResponse({ error: 'Enter the seven-character chat room code.' }, 400);
    }
    const directory = getArcadeDirectory(env);
    if (!directory) return jsonResponse({ error: 'The arcade directory is not configured.' }, 503);
    const response = await directory.fetch(
      new Request(`https://directory/chat/room?code=${encodeURIComponent(code)}`),
    );
    if (!response.ok) return response;
    const result = await response.json();
    if (!result.room || typeof result.room !== 'object') {
      return jsonResponse({ error: 'The chat room directory returned invalid room data.' }, 502);
    }
    const { code: roomCode, name, owner, visibility, createdAt, expiresAt } = result.room;
    return jsonResponse({ room: { code: roomCode, name, owner, visibility, createdAt, expiresAt } });
  }

  if (body?.action !== 'create') {
    return jsonResponse({ error: 'Choose create or kick.' }, 400);
  }
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const visibility = body.visibility || 'public';
  if (name.length < 2 || name.length > 32) {
    return jsonResponse({ error: 'Room names must be between 2 and 32 characters.' }, 400);
  }
  if (!['public', 'private'].includes(visibility)) {
    return jsonResponse({ error: 'Choose a public or private room.' }, 400);
  }
  if (!env.CHAT_ROOMS) return jsonResponse({ error: 'The chat room service is not configured.' }, 503);

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const code = generateRoomCode();
    const room = getChatRoomStub(env, code);
    const response = await room.fetch(new Request('https://chat-room/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code,
        name,
        visibility,
        ownerId: profile.id,
        owner: profile.username,
      }),
    }));
    if (response.status === 409) continue;
    const result = await response.json();
    if (!response.ok) return jsonResponse(result, response.status);
    return jsonResponse(result, 201);
  }
  return jsonResponse({ error: 'Could not create a room code. Please try again.' }, 503);
}
