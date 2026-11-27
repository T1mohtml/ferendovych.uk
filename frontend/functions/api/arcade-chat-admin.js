import { requireAdminAuth } from './_admin-auth.js';
import {
  getArcadeDirectory,
  jsonResponse,
  resolveArcadeChatProfile,
} from './_arcade-chat-profile.js';

async function callDirectory(directory, action, body) {
  return directory.fetch(new Request(`https://directory/chat/admin/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }));
}

export async function onRequestGet({ request, env }) {
  const { profile, error } = await resolveArcadeChatProfile(request, env);
  if (error) return error;
  const directory = getArcadeDirectory(env);
  if (!directory) return jsonResponse({ error: 'The arcade directory is not configured.' }, 503);
  return callDirectory(directory, 'status', { profileId: profile.id });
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
  const directory = getArcadeDirectory(env);
  if (!directory) return jsonResponse({ error: 'The arcade directory is not configured.' }, 503);

  if (body?.action === 'bootstrap') {
    const unauthorized = await requireAdminAuth(request, env);
    if (unauthorized) return unauthorized;
    return callDirectory(directory, 'bootstrap', {
      profileId: profile.id,
      username: profile.username,
    });
  }
  if (body?.action === 'invite') {
    return callDirectory(directory, 'invite', {
      profileId: profile.id,
      username: profile.username,
    });
  }
  if (body?.action === 'redeem' && typeof body.code === 'string') {
    return callDirectory(directory, 'redeem', {
      profileId: profile.id,
      username: profile.username,
      code: body.code,
    });
  }
  if (body?.action === 'revoke' && typeof body.targetProfileId === 'string') {
    return callDirectory(directory, 'revoke', {
      profileId: profile.id,
      username: profile.username,
      targetProfileId: body.targetProfileId,
    });
  }
  if (body?.action === 'global-unban' && typeof body.targetProfileId === 'string') {
    return callDirectory(directory, 'global-unban', {
      profileId: profile.id,
      username: profile.username,
      targetProfileId: body.targetProfileId,
    });
  }
  return jsonResponse({ error: 'Choose a supported chat admin action.' }, 400);
}
