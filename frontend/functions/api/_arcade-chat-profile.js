function jsonResponse(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export function getArcadeDirectory(env) {
  if (!env.ARCADE_DIRECTORY) return null;
  return env.ARCADE_DIRECTORY.get(
    env.ARCADE_DIRECTORY.idFromName('arcade-directory'),
  );
}

export async function resolveArcadeChatProfile(request, env) {
  const directory = getArcadeDirectory(env);
  if (!directory) {
    return { error: jsonResponse({ error: 'The arcade profile service is not configured.' }, 503) };
  }
  const cookie = request.headers.get('Cookie') || '';
  const session = cookie.match(/(?:^|;\s*)arcade_session=([0-9a-f-]{36})(?:;|$)/i)?.[1];
  if (!session) {
    return { error: jsonResponse({ error: 'Choose a nickname or sign in before using Arcade chat.' }, 401) };
  }

  const response = await directory.fetch(new Request('https://directory/resolve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionToken: session }),
  }));
  const result = await response.json();
  if (!response.ok) return { error: jsonResponse(result, response.status) };
  if (
    !/^[0-9a-f-]{36}$/i.test(result?.user?.id || '')
    || typeof result.user.username !== 'string'
  ) {
    return { error: jsonResponse({ error: 'The arcade profile could not be verified.' }, 502) };
  }
  return { profile: result.user };
}

export { jsonResponse };
