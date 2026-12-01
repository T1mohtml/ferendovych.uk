import { describe, expect, it } from 'vitest';
import {
  DEFAULT_ARCADE_CATALOG,
  moveArcadeCatalogGame,
  normalizeArcadeCatalog,
  parseArcadeEmbedInput,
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
});
