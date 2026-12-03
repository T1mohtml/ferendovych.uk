export const DEFAULT_ARCADE_CATALOG = [
  { id: 'reaction', title: 'Reaction Test', description: 'Red waits 2.0–6.0s in 0.1s steps. Click, tap, or hit Space the instant it turns green.', icon: '⚡', type: 'builtin', enabled: true },
  { id: 'space-tap', title: 'Space Tap Test', description: 'Spam the Spacebar as fast as you can. Save solo stats or challenge a friend 1v1.', icon: '⌨️', type: 'builtin', enabled: true },
  { id: 'click-speed', title: 'Click Speed Test', description: 'Click as fast as possible before time runs out. Solo stats or 1v1 duel.', icon: '🖱️', type: 'builtin', enabled: true },
  { id: 'cup-hide', title: 'Cup Hide', description: 'Hide under a cup and guess where rivals are hiding. 1vBot, 1v1 (3 cups), or 2v2 (5 cups).', icon: '🥤', type: 'builtin', enabled: true },
  { id: 'guess', title: 'Lucky Number', description: 'The computer picked a number. It is not going to help.', icon: '🔢', type: 'builtin', enabled: true },
  { id: 'tic-tac-toe', title: 'Tic-tac-toe', description: 'Bring a friend, or take your chances against the house bot.', icon: '⭕', type: 'builtin', enabled: true },
  { id: 'coinflip', title: 'Coin Flip', description: 'Call heads or tails against a bot or a friend. Set the score and flip.', icon: '🪙', type: 'builtin', enabled: true },
  { id: 'territory', title: 'Territory Loop', description: 'Leave the nest, draw a loop, and try not to eat your own trail.', icon: '🟩', type: 'builtin', enabled: true },
  { id: 'runner', title: 'Endless Lane Dodge', description: 'Bad traffic, one questionable driver, and never a completely blocked wall.', icon: '🏃', type: 'builtin', enabled: true },
  { id: 'snake', title: 'Snake', description: 'Eat the dots, grow forever, and do not meet your own tail.', icon: '🐍', type: 'builtin', enabled: true },
  { id: 'tetris', title: 'Tetris', description: 'Stack shapes until gravity files a complaint.', icon: '🧱', type: 'builtin', enabled: true },
  { id: 'space', title: 'Star Scrapper', description: 'Three lives, alien return fire, and bigger bounties for tougher ships.', icon: '🚀', type: 'builtin', enabled: true },
  { id: 'pulse-runner', title: 'Vector Rush', description: 'Eight original levels. Jump, fly, flip gravity, and ride the beat.', icon: '💠', type: 'builtin', enabled: true },
  { id: 'voxel-shooter', title: 'Blockout Arena', description: 'A blocky online arena shooter. Build a squad or battle everyone.', icon: '🧊', type: 'builtin', enabled: true },
  { id: 'stickman-hook', title: 'Stickman Hook', description: 'Swing through a physics playground hosted by an external game site.', icon: '🪝', type: 'embed', source: 'https://math.geet.in.net/get/stickman-hook/game.html', enabled: true },
  { id: 'basket-random', title: 'Basket Random', description: 'A bouncy basketball game hosted by the game provider.', icon: '🏀', type: 'embed', source: 'https://mathlibassets.calcmath.net/embed/airport-tycoon/index.html', enabled: true },
  { id: 'drive-mad', title: 'Drive Mad', description: 'Try to get the car across each obstacle-filled course.', icon: '🚙', type: 'embed', source: 'https://math.geet.in.net/get/drive-mad/game.html', enabled: true },
  { id: 'iron-snout', title: 'Iron Snout', description: 'Fight off waves of enemies in this fast-paced brawler.', icon: '🐷', type: 'embed', source: 'https://math.geet.in.net/get/iron-snout/game.html', enabled: true },
  { id: 'chat', title: 'After-hours chat', description: 'Find a public room or make a private hangout with friends.', icon: '💬', type: 'chat', enabled: true },
];

export const MAX_ARCADE_INLINE_HTML_BYTES = 64 * 1024;

const ARCADE_INLINE_HTML_CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  'img-src data: blob:',
  'media-src data: blob:',
  'font-src data:',
  "connect-src 'none'",
  "frame-src 'none'",
  "child-src 'none'",
  "worker-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "navigate-to 'none'",
].join('; ');

export function parseArcadeHtmlInput(value) {
  const html = typeof value === 'string' ? value.trim() : '';
  if (!html) throw new Error('Paste a complete HTML game.');
  if (
    html.length > MAX_ARCADE_INLINE_HTML_BYTES
    || new TextEncoder().encode(html).byteLength > MAX_ARCADE_INLINE_HTML_BYTES
  ) {
    throw new Error('Inline HTML must be no larger than 64 KiB.');
  }
  return html;
}

export function isValidArcadeHtmlDocument(value) {
  return typeof value === 'string'
    && value.trim().length > 0
    && value.length <= MAX_ARCADE_INLINE_HTML_BYTES
    && new TextEncoder().encode(value).byteLength <= MAX_ARCADE_INLINE_HTML_BYTES;
}

export function createSandboxedArcadeHtml(html) {
  const policy = `<meta http-equiv="Content-Security-Policy" content="${ARCADE_INLINE_HTML_CSP}">`;
  if (/<head\b[^>]*>/i.test(html)) {
    return html.replace(/<head\b[^>]*>/i, (head) => `${head}${policy}`);
  }
  if (/<html\b[^>]*>/i.test(html)) {
    return html.replace(/<html\b[^>]*>/i, (root) => `${root}<head>${policy}</head>`);
  }
  return `<!doctype html><html><head>${policy}</head><body>${html}</body></html>`;
}

export function searchArcadeGames(catalog, query) {
  const searchTerm = typeof query === 'string' ? query.trim().toLowerCase() : '';
  if (!searchTerm) return catalog;

  return catalog.filter((game) => (
    `${game.title || ''} ${game.description || ''}`.toLowerCase().includes(searchTerm)
  ));
}

export function moveArcadeCatalogGame(catalog, gameId, direction) {
  const from = catalog.findIndex((game) => game.id === gameId);
  const to = from + direction;
  if (
    ![-1, 1].includes(direction)
    || from < 0
    || to < 0
    || to >= catalog.length
  ) {
    return catalog;
  }

  const next = [...catalog];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

export function parseArcadeEmbedInput(value) {
  const input = typeof value === 'string' ? value.trim() : '';
  if (!input) throw new Error('Paste iframe code or enter an HTTPS game URL.');

  let source = input;
  if (/^<iframe\b/i.test(input)) {
    const openingTag = input.match(/^<iframe\b[^>]*>/i)?.[0];
    const sourceAttribute = openingTag?.match(/\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i);
    source = sourceAttribute?.[1] ?? sourceAttribute?.[2] ?? sourceAttribute?.[3] ?? '';
  } else if (input.startsWith('<')) {
    throw new Error('Paste a single iframe element or enter an HTTPS game URL.');
  }

  try {
    const url = new URL(source);
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) {
      throw new Error();
    }
    return url.href;
  } catch {
    throw new Error('The game source must be a valid HTTPS URL.');
  }
}

export function normalizeArcadeCatalog(savedCatalog) {
  if (!Array.isArray(savedCatalog)) return DEFAULT_ARCADE_CATALOG;

  const defaults = new Map(DEFAULT_ARCADE_CATALOG.map((game) => [game.id, game]));
  const normalized = [];
  const seen = new Set();

  for (const savedGame of savedCatalog) {
    if (!savedGame || typeof savedGame !== 'object' || typeof savedGame.id !== 'string' || seen.has(savedGame.id)) {
      continue;
    }

    const defaultGame = defaults.get(savedGame.id);
    if (defaultGame) {
      normalized.push({
        ...defaultGame,
        title: typeof savedGame.title === 'string' ? savedGame.title : defaultGame.title,
        description: typeof savedGame.description === 'string' ? savedGame.description : defaultGame.description,
        icon: typeof savedGame.icon === 'string' ? savedGame.icon : defaultGame.icon,
        enabled: typeof savedGame.enabled === 'boolean' ? savedGame.enabled : defaultGame.enabled,
        ...(defaultGame.type === 'embed' && typeof savedGame.source === 'string'
          ? { source: savedGame.source }
          : {}),
      });
      seen.add(savedGame.id);
    } else if (
      savedGame.id.startsWith('custom-')
      && typeof savedGame.title === 'string'
      && typeof savedGame.description === 'string'
      && (
        (savedGame.type === 'embed' && typeof savedGame.source === 'string')
        || (savedGame.type === 'html' && isValidArcadeHtmlDocument(savedGame.html))
      )
    ) {
      normalized.push({
        id: savedGame.id,
        title: savedGame.title,
        description: savedGame.description,
        icon: typeof savedGame.icon === 'string' ? savedGame.icon : '🎮',
        type: savedGame.type,
        ...(savedGame.type === 'embed' ? { source: savedGame.source } : {}),
        ...(savedGame.type === 'html' ? { html: savedGame.html } : {}),
        enabled: savedGame.enabled === true,
        custom: true,
        ...(typeof savedGame.color === 'string' && /^#[0-9a-f]{6}$/i.test(savedGame.color)
          ? { color: savedGame.color.toLowerCase() }
          : {}),
      });
      seen.add(savedGame.id);
    }
  }

  for (const game of DEFAULT_ARCADE_CATALOG) {
    if (!seen.has(game.id)) normalized.push(game);
  }

  return normalized;
}
