import { useEffect, useState } from 'react';
import {
  MAX_CUSTOM_ARCADE_GAMES,
  moveArcadeCatalogGame,
  normalizeArcadeCatalog,
} from './catalog.js';
import ArcadeGameBuilder from './ArcadeGameBuilder.jsx';

export default function ArcadeCatalogManager() {
  const [catalog, setCatalog] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  const [storageWarning, setStorageWarning] = useState('');
  const [needsCleanup, setNeedsCleanup] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    fetch('/api/arcade-catalog', { cache: 'no-store' })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not load the Arcade catalog.');
        if (!active) return;

        setCatalog(normalizeArcadeCatalog(result.catalog));
        setStorageWarning(result.warning || '');
        setNeedsCleanup(result.needsCleanup === true);
      })
      .catch((requestError) => {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : 'Could not load the Arcade catalog.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [retry]);

  const updateGame = (gameId, changes) => {
    setCatalog((current) => current.map((game) => (
      game.id === gameId ? { ...game, ...changes } : game
    )));
    setMessage('');
    setError('');
  };

  const moveGame = (gameId, direction) => {
    setCatalog((current) => moveArcadeCatalogGame(current, gameId, direction));
    setMessage('');
  };

  const removeGame = (gameId) => {
    const updatedCatalog = catalog.filter((game) => game.id !== gameId);
    setCatalog(updatedCatalog);
    setNeedsCleanup(updatedCatalog.filter((game) => game.custom).length > MAX_CUSTOM_ARCADE_GAMES);
    setMessage('');
  };

  const handleCatalogSaved = (savedCatalog) => {
    setCatalog(savedCatalog);
    setNeedsCleanup(savedCatalog.filter((game) => game.custom).length > MAX_CUSTOM_ARCADE_GAMES);
  };

  const saveCatalog = async () => {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const response = await fetch('/api/arcade-catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ catalog }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not save the Arcade catalog.');

      const savedCatalog = normalizeArcadeCatalog(result.catalog);
      setCatalog(savedCatalog);
      setStorageWarning(result.warning || '');
      setNeedsCleanup(result.needsCleanup === true);
      setMessage('Arcade game tiles saved.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not save the Arcade catalog.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="arcade-catalog-manager" aria-label="Arcade game tile manager">
      <h2>Game tile manager</h2>
      <p>Rename games, edit their details, choose which tiles appear, and change their order. Save your changes when you are done.</p>
      {loading ? (
        <p className="arcade-note">Loading the game catalog…</p>
      ) : error && catalog.length === 0 ? (
        <div>
          <p className="arcade-error" role="alert">{error}</p>
          <button type="button" className="arcade-quiet-button" onClick={() => setRetry((current) => current + 1)}>
            Retry loading games
          </button>
        </div>
      ) : (
        <>
          {storageWarning && <p className="arcade-note" role="status">{storageWarning}</p>}
          {needsCleanup && (
            <p className="arcade-note" role="status">
              The imported catalog has more custom games than the current limit. Remove extras and save.
            </p>
          )}
          {error && <p className="arcade-error" role="alert">{error}</p>}
          {message && <p className="arcade-note" role="status">{message}</p>}
          <ArcadeGameBuilder catalog={catalog} onCatalogSaved={handleCatalogSaved} disabled={busy} />
          <div className="arcade-catalog-admin-list">
            {catalog.map((game, index) => (
              <details className="arcade-catalog-admin-game" key={game.id}>
                <summary>
                  <strong>{index + 1}. {game.title}</strong>
                  <span>{game.enabled ? 'Shown' : 'Hidden'}</span>
                </summary>
                <div className="arcade-catalog-admin-content">
                  <div className="arcade-catalog-admin-heading">
                    <span>Tile position {index + 1}</span>
                    <div className="arcade-game-controls">
                      <button
                        type="button"
                        className="arcade-quiet-button"
                        aria-label={`Move ${game.title} up`}
                        disabled={busy || index === 0}
                        onClick={() => moveGame(game.id, -1)}
                      >
                        Move up
                      </button>
                      <button
                        type="button"
                        className="arcade-quiet-button"
                        aria-label={`Move ${game.title} down`}
                        disabled={busy || index === catalog.length - 1}
                        onClick={() => moveGame(game.id, 1)}
                      >
                        Move down
                      </button>
                      {game.custom && (
                        <button
                          type="button"
                          className="arcade-quiet-button arcade-catalog-remove"
                          disabled={busy}
                          onClick={() => removeGame(game.id)}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                  <label className="arcade-catalog-admin-enabled">
                    <input
                      type="checkbox"
                      checked={game.enabled}
                      disabled={busy}
                      onChange={(event) => updateGame(game.id, { enabled: event.target.checked })}
                    />
                    Show this game
                  </label>
                  <label>
                    Game name
                    <input
                      type="text"
                      value={game.title}
                      maxLength={60}
                      disabled={busy}
                      onChange={(event) => updateGame(game.id, { title: event.target.value })}
                    />
                  </label>
                  <div className="arcade-catalog-admin-fields">
                    <label>
                      Icon
                      <input
                        type="text"
                        value={game.icon}
                        maxLength={12}
                        disabled={busy}
                        onChange={(event) => updateGame(game.id, { icon: event.target.value })}
                      />
                    </label>
                    {game.custom && (
                      <label className="arcade-catalog-admin-color">
                        Tile color
                        <input
                          type="color"
                          value={game.color || '#60a5fa'}
                          disabled={busy}
                          onChange={(event) => updateGame(game.id, { color: event.target.value })}
                        />
                      </label>
                    )}
                  </div>
                  <label>
                    Description
                    <textarea
                      value={game.description}
                      maxLength={240}
                      disabled={busy}
                      onChange={(event) => updateGame(game.id, { description: event.target.value })}
                    />
                  </label>
                  {game.type === 'embed' && (
                    <label>
                      HTTPS game URL
                      <input
                        type="url"
                        value={game.source || ''}
                        disabled={busy}
                        onChange={(event) => updateGame(game.id, { source: event.target.value })}
                      />
                    </label>
                  )}
                </div>
              </details>
            ))}
          </div>
          <p className="arcade-note">
            Custom embeds must use HTTPS. You can have up to {MAX_CUSTOM_ARCADE_GAMES} custom games.
          </p>
          <button type="button" className="arcade-button" onClick={saveCatalog} disabled={busy}>
            {busy ? 'Saving…' : 'Save game tiles'}
          </button>
        </>
      )}
    </section>
  );
}
