import { isPrimaryAdminAuthorized, requirePrimaryAdminAuth } from './_admin-auth.js';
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
  const directory = getArcadeDirectory(env);
  if (!directory) return jsonResponse({ error: 'The arcade directory is not configured.' }, 503);
  if (await isPrimaryAdminAuthorized(request, env)) {
    return callDirectory(directory, 'site-status', { siteAdmin: true });
  }
  const { profile, error } = await resolveArcadeChatProfile(request, env);
  if (error) return error;
  if (request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
    return directory.fetch(new Request(
      `https://directory/chat/admin/ws?profileId=${encodeURIComponent(profile.id)}&username=${encodeURIComponent(profile.username)}`,
      { headers: { Upgrade: 'websocket' } },
    ));
  }
  return callDirectory(directory, 'status', { profileId: profile.id });
}

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Send a valid JSON request.' }, 400);
  }

  if (['site-invite', 'site-revoke'].includes(body?.action)) {
    const unauthorized = await requirePrimaryAdminAuth(request, env);
    if (unauthorized) return unauthorized;
    if (body.action === 'site-revoke' && typeof body.targetProfileId !== 'string') {
      return jsonResponse({ error: 'Choose a valid chat administrator to remove.' }, 400);
    }
    const directory = getArcadeDirectory(env);
    if (!directory) return jsonResponse({ error: 'The arcade directory is not configured.' }, 503);
    return callDirectory(directory, body.action, {
      siteAdmin: true,
      targetProfileId: body.targetProfileId,
    });
  }

  const { profile, error } = await resolveArcadeChatProfile(request, env);
  if (error) return error;
  const directory = getArcadeDirectory(env);
  if (!directory) return jsonResponse({ error: 'The arcade directory is not configured.' }, 503);

  if (body?.action === 'bootstrap') {
    const unauthorized = await requirePrimaryAdminAuth(request, env);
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
  if (
    ['global-ghost-ban', 'global-ghost-unban'].includes(body?.action)
    && typeof body.targetProfileId === 'string'
  ) {
    return callDirectory(directory, body.action, {
      profileId: profile.id,
      username: profile.username,
      targetProfileId: body.targetProfileId,
      targetUsername: typeof body.targetUsername === 'string' ? body.targetUsername : '',
    });
  }
  if (body?.action === 'dismiss-alert') {
    return callDirectory(directory, 'dismiss', {
      profileId: profile.id,
      username: profile.username,
      alertId: typeof body.alertId === 'string' ? body.alertId : '',
    });
  }
  if (body?.action === 'call-admin') {
    return callDirectory(directory, 'call', {
      profileId: profile.id,
      username: profile.username,
      roomCode: typeof body.roomCode === 'string' ? body.roomCode : '',
      roomName: typeof body.roomName === 'string' ? body.roomName : '',
      source: typeof body.source === 'string' ? body.source : 'arcade',
      reason: typeof body.reason === 'string' ? body.reason : '',
    });
  }
  return jsonResponse({ error: 'Choose a supported chat admin action.' }, 400);
}
