import { useState } from 'react';
import {
  normalizeArcadeCatalog,
  parseArcadeHtmlInput,
  parseArcadeEmbedInput,
} from './catalog.js';

const DEFAULT_GAME_COLOR = '#60a5fa';

export default function ArcadeGameBuilder({
  getAuthHeaders = () => ({}),
  onCatalogSaved,
  catalog: catalogDraft,
  disabled = false,
}) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(DEFAULT_GAME_COLOR);
  const [embedInput, setEmbedInput] = useState('');
  const [sourceMode, setSourceMode] = useState('url');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');

  const addGame = async (event) => {
    event.preventDefault();
    setMessage('');
    setError('');
    setWarning('');

    const title = name.trim();
    if (!title || title.length > 60) {
      setError('Enter a game name of 1–60 characters.');
      return;
    }

    let gameSource;
    try {
      gameSource = sourceMode === 'html'
        ? { type: 'html', html: parseArcadeHtmlInput(embedInput) }
        : { type: 'embed', source: parseArcadeEmbedInput(embedInput) };
    } catch (parseError) {
      setError(parseError.message);
      return;
    }

    setBusy(true);
    try {
      let catalog;
      if (Array.isArray(catalogDraft)) {
        catalog = normalizeArcadeCatalog(catalogDraft);
      } else {
        const currentResponse = await fetch('/api/arcade-catalog');
        const currentResult = await currentResponse.json();
        if (!currentResponse.ok) {
          throw new Error(currentResult.error || 'Could not load the Arcade catalog.');
        }
        if (currentResult.degraded) setWarning(currentResult.warning);
        catalog = normalizeArcadeCatalog(currentResult.catalog);
      }

      const game = {
        id: `custom-${crypto.randomUUID()}`,
        title,
        description: `Play ${title} in an embedded game window.`,
        icon: '🎮',
        ...gameSource,
        enabled: true,
        custom: true,
        color,
      };
      const response = await fetch('/api/arcade-catalog', {
        method: 'POST',
        headers: { ...getAuthHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ catalog: [...catalog, game] }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not add the game.');

      onCatalogSaved?.(normalizeArcadeCatalog(result.catalog));
      if (result.degraded && !Array.isArray(catalogDraft)) setWarning(result.warning);
      setName('');
      setColor(DEFAULT_GAME_COLOR);
      setEmbedInput('');
      setSourceMode('url');
      setMessage(`${title} was added to the Arcade game list.`);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not add the game.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="arcade-game-builder" aria-label="Custom game builder">
      <h3>Game builder</h3>
      <p>
        Enter a name and tile color, then use an HTTPS game URL or paste a self-contained HTML game.
        Inline games cannot access the Arcade page, call network APIs, or embed another frame.
      </p>
      <form onSubmit={addGame}>
        <label htmlFor="arcade-game-builder-name">Game name</label>
        <input
          id="arcade-game-builder-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={60}
          required
        />
        <label htmlFor="arcade-game-builder-color">Game tile color</label>
        <input
          id="arcade-game-builder-color"
          type="color"
          value={color}
          onChange={(event) => setColor(event.target.value)}
        />
        <label htmlFor="arcade-game-builder-mode">Game source type</label>
        <select
          id="arcade-game-builder-mode"
          value={sourceMode}
          onChange={(event) => setSourceMode(event.target.value)}
        >
          <option value="url">HTTPS URL or iframe code</option>
          <option value="html">Paste complete HTML</option>
        </select>
        <label htmlFor="arcade-game-builder-source">
          {sourceMode === 'html' ? 'Complete HTML document' : 'Iframe code or game URL'}
        </label>
        <textarea
          id="arcade-game-builder-source"
          value={embedInput}
          onChange={(event) => setEmbedInput(event.target.value)}
          placeholder={sourceMode === 'html'
            ? '<!doctype html><html><head><title>My game</title></head><body>...</body></html>'
            : '<iframe src="https://games.example/game"></iframe>'}
          rows={4}
          required
        />
        <button type="submit" className="arcade-button" disabled={busy || disabled}>
          {busy ? 'Adding game…' : disabled ? 'Saving catalog…' : 'Add game to Arcade'}
        </button>
      </form>
      {message && <p className="arcade-note" role="status">{message}</p>}
      {warning && <p className="arcade-note" role="status">{warning}</p>}
      {error && <p className="arcade-error" role="alert">{error}</p>}
    </section>
  );
}
