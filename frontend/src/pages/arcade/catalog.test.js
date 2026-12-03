import { describe, expect, it } from 'vitest';
import {
  createSandboxedArcadeHtml,
  DEFAULT_ARCADE_CATALOG,
  MAX_ARCADE_INLINE_HTML_BYTES,
  moveArcadeCatalogGame,
  normalizeArcadeCatalog,
  parseArcadeHtmlInput,
  parseArcadeEmbedInput,
  searchArcadeGames,
} from './catalog.js';

describe('Arcade catalog helpers', () => {
  it('moves games one position and leaves boundary moves unchanged', () => {
    const catalog = [{ id: 'first' }, { id: 'second' }, { id: 'third' }];

    expect(moveArcadeCatalogGame(catalog, 'second', -1).map((game) => game.id))
      .toEqual(['second', 'first', 'third']);
    expect(moveArcadeCatalogGame(catalog, 'first', -1)).toBe(catalog);
    expect(moveArcadeCatalogGame(catalog, 'missing', 1)).toBe(catalog);
    expect(moveArcadeCatalogGame(catalog, 'second', 0)).toBe(catalog);
  });

  it('includes Iron Snout as an enabled embedded game', () => {
    expect(DEFAULT_ARCADE_CATALOG.find((game) => game.id === 'iron-snout')).toMatchObject({
      title: 'Iron Snout',
      type: 'embed',
      source: 'https://math.geet.in.net/get/iron-snout/game.html',
      enabled: true,
    });
  });

  it('searches game titles and descriptions without case or surrounding-space sensitivity', () => {
    const catalog = [
      { id: 'snake', title: 'Snake', description: 'Eat the dots.' },
      { id: 'chat', title: 'After-hours chat', description: 'Talk with friends.' },
    ];

    expect(searchArcadeGames(catalog, '  SNAKE ')).toEqual([catalog[0]]);
    expect(searchArcadeGames(catalog, 'FRIENDS')).toEqual([catalog[1]]);
    expect(searchArcadeGames(catalog, 'not here')).toEqual([]);
    expect(searchArcadeGames(catalog, '  ')).toBe(catalog);
  });

  it('accepts self-contained HTML within the byte limit and adds a restrictive CSP', () => {
    const source = '<!doctype html><html><head><title>Test</title></head><body><script>run()</script></body></html>';
    const parsed = parseArcadeHtmlInput(`  ${source}  `);
    const sandboxed = createSandboxedArcadeHtml(parsed);

    expect(parsed).toBe(source);
    expect(sandboxed.indexOf('Content-Security-Policy')).toBeLessThan(sandboxed.indexOf('<script>'));
    expect(sandboxed).toContain("connect-src 'none'");
    expect(sandboxed).toContain("frame-src 'none'");
    expect(MAX_ARCADE_INLINE_HTML_BYTES).toBe(64 * 1024);
  });

  it('rejects empty or oversized inline HTML', () => {
    expect(() => parseArcadeHtmlInput('  ')).toThrow('Paste a complete HTML game.');
    expect(() => parseArcadeHtmlInput('x'.repeat(MAX_ARCADE_INLINE_HTML_BYTES + 1)))
      .toThrow('Inline HTML must be no larger than 64 KiB.');
  });

  it('extracts an HTTPS source from pasted iframe markup', () => {
    expect(parseArcadeEmbedInput('<iframe allowfullscreen src="https://games.example/play"></iframe>'))
      .toBe('https://games.example/play');
    expect(parseArcadeEmbedInput('https://games.example/play')).toBe('https://games.example/play');
  });

  it('rejects missing iframe sources and non-HTTPS URLs', () => {
    expect(() => parseArcadeEmbedInput('<iframe title="missing source"></iframe>'))
      .toThrow('The game source must be a valid HTTPS URL.');
    expect(() => parseArcadeEmbedInput('<img src="https://games.example/play">'))
      .toThrow('Paste a single iframe element or enter an HTTPS game URL.');
    expect(() => parseArcadeEmbedInput('javascript:alert(1)'))
      .toThrow('The game source must be a valid HTTPS URL.');
  });

  it('keeps only valid custom tile colors when normalizing saved entries', () => {
    const catalog = normalizeArcadeCatalog([{
      id: 'custom-game',
      title: 'Custom game',
      description: 'Custom description',
      icon: '🎮',
      type: 'embed',
      source: 'https://games.example/play',
      enabled: true,
      custom: true,
      color: '#AABBCC',
    }]);

    expect(catalog[0]).toMatchObject({ id: 'custom-game', color: '#aabbcc' });
    expect(catalog).toHaveLength(DEFAULT_ARCADE_CATALOG.length + 1);
  });

  it('preserves valid custom inline HTML games when normalizing a catalog', () => {
    const game = {
      id: 'custom-inline',
      title: 'Inline game',
      description: 'A self-contained game',
      type: 'html',
      html: '<!doctype html><html><body>Play</body></html>',
      enabled: true,
      custom: true,
    };

    expect(normalizeArcadeCatalog([game])[0]).toMatchObject(game);
  });
});
