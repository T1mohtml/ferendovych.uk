function jsonResponse(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function onRequestPost({ request, env }) {
  const cookie = request.headers.get('Cookie') || '';
  const session = cookie.match(/(?:^|;\s*)arcade_session=([0-9a-f-]{36})(?:;|$)/i)?.[1];
  if (!session) return jsonResponse({ error: 'Choose a nickname or sign in to save scores.' }, 401);
  if (!env.ARCADE_DIRECTORY) {
    return jsonResponse({ error: 'The leaderboard service is not configured.' }, 503);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Send a valid score report.' }, 400);
  }
  const directory = env.ARCADE_DIRECTORY.get(
    env.ARCADE_DIRECTORY.idFromName('arcade-directory'),
  );
  const profileResponse = await directory.fetch(new Request('https://directory/resolve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionToken: session }),
  }));
  const profileResult = await profileResponse.json();
  if (!profileResponse.ok) return jsonResponse(profileResult, profileResponse.status);

  const response = await directory.fetch(new Request('https://directory/score', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      game: body?.game,
      score: body?.score,
      profileId: profileResult.user.id,
      username: profileResult.user.username,
    }),
  }));
  return jsonResponse(await response.json(), response.status);
}
