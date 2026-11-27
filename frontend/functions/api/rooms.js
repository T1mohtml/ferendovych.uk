function jsonResponse(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function onRequestGet({ request, env }) {
  const game = new URL(request.url).searchParams.get('game');
  if (!env.ARCADE_DIRECTORY) {
    return jsonResponse({ error: 'The arcade room directory is not configured.' }, 503);
  }

  const query = game ? `?game=${encodeURIComponent(game)}` : '';
  const response = await env.ARCADE_DIRECTORY
    .get(env.ARCADE_DIRECTORY.idFromName('arcade-directory'))
    .fetch(new Request(`https://directory/rooms${query}`));
  const body = await response.json();
  return jsonResponse(body, response.status);
}
