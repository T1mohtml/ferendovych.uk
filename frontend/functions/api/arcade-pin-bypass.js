import { requireAdminAuth } from './_admin-auth.js';
import { getArcadeDirectory, jsonResponse } from './_arcade-chat-profile.js';

async function callDirectory(directory, method, body) {
  const response = await directory.fetch(new Request('https://directory/arcade/pin-bypass', {
    method,
    ...(body ? {
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    } : {}),
  }));
  return jsonResponse(await response.json(), response.status);
}

export async function onRequestGet({ env }) {
  const directory = getArcadeDirectory(env);
  if (!directory) return jsonResponse({ error: 'The arcade directory is not configured.' }, 503);
  return callDirectory(directory, 'GET');
}

export async function onRequestPost({ request, env }) {
  const unauthorized = await requireAdminAuth(request, env);
  if (unauthorized) return unauthorized;

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Send a valid JSON request.' }, 400);
  }
  if (typeof body?.disabled !== 'boolean') {
    return jsonResponse({ error: 'Choose whether the Arcade PIN should be disabled.' }, 400);
  }

  const directory = getArcadeDirectory(env);
  if (!directory) return jsonResponse({ error: 'The arcade directory is not configured.' }, 503);
  return callDirectory(directory, 'POST', { disabled: body.disabled });
}
