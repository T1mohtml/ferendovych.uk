function jsonResponse(body, status = 200, headers = {}) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store', ...headers },
  });
}

function getSessionToken(request) {
  const cookie = request.headers.get('Cookie') || '';
  const match = cookie.match(/(?:^|;\s*)arcade_session=([0-9a-f-]{36})(?:;|$)/i);
  return match?.[1] || '';
}

function getDirectory(env) {
  if (!env.ARCADE_DIRECTORY) throw new Error('The arcade profile service is not configured.');
  return env.ARCADE_DIRECTORY.get(env.ARCADE_DIRECTORY.idFromName('arcade-directory'));
}

function sessionCookie(token, request) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `arcade_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${30 * 24 * 60 * 60}${secure}`;
}

export async function onRequestPost({ request, env }) {
  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Send a valid profile request.' }, 400);
  }

  const action = body?.action;
  const routeByAction = {
    guest: '/guest',
    register: '/register',
    login: '/login',
    me: '/resolve',
    logout: '/logout',
  };
  const path = routeByAction[action];
  if (!path) return jsonResponse({ error: 'Choose guest, register, login, me, or logout.' }, 400);

  const sessionToken = getSessionToken(request);
  const requestBody = action === 'me' || action === 'logout'
    ? { sessionToken }
    : body;
  let directoryResponse;
  try {
    directoryResponse = await getDirectory(env).fetch(new Request(`https://directory${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    }));
  } catch {
    return jsonResponse({ error: 'The profile service is temporarily unavailable.' }, 503);
  }

  const result = await directoryResponse.json();
  if (action === 'me' && directoryResponse.status === 401) {
    return jsonResponse({ user: null }, 200, {
      'Set-Cookie': 'arcade_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0',
    });
  }
  if (!directoryResponse.ok) return jsonResponse(result, directoryResponse.status);

  const headers = {};
  if (typeof result.sessionToken === 'string') {
    headers['Set-Cookie'] = sessionCookie(result.sessionToken, request);
    delete result.sessionToken;
  } else if (action === 'logout') {
    headers['Set-Cookie'] = 'arcade_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0';
  }
  return jsonResponse(result, 200, headers);
}
