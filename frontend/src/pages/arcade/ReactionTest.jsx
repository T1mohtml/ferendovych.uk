import { useCallback, useEffect, useRef, useState } from 'react';

const STATS_KEY = 'arcade_reaction_stats_v1';

function pickRandomDelayTenths() {
  // 2.0s to 6.0s in 0.1s (0.0) steps -> 20..60 tenths
  return 20 + Math.floor(Math.random() * 41);
}

function loadStats() {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return { bestMs: null, history: [] };
    const parsed = JSON.parse(raw);
    return {
      bestMs: typeof parsed.bestMs === 'number' ? parsed.bestMs : null,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 10) : [],
    };
  } catch {
    return { bestMs: null, history: [] };
  }
}

function saveStats(stats) {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage quota errors
  }
}

function isTypingTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export default function ReactionTest() {
  const [phase, setPhase] = useState('idle'); // 'idle' | 'waiting' | 'go' | 'early' | 'result'
  const [reactionMs, setReactionMs] = useState(null);
  const [delaySeconds, setDelaySeconds] = useState(null);
  const [stats, setStats] = useState(loadStats);
  const timeoutRef = useRef(null);
  const goAtRef = useRef(0);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  useEffect(() => () => window.clearTimeout(timeoutRef.current), []);

  const startRound = useCallback(() => {
    window.clearTimeout(timeoutRef.current);
    const tenths = pickRandomDelayTenths();
    const waitMs = tenths * 100;
    setDelaySeconds((tenths / 10).toFixed(1));
    setReactionMs(null);
    setPhase('waiting');
    timeoutRef.current = window.setTimeout(() => {
      goAtRef.current = performance.now();
      setPhase('go');
    }, waitMs);
  }, []);

  const handleReact = useCallback(() => {
    const current = phaseRef.current;
    if (current === 'idle' || current === 'early' || current === 'result') {
      startRound();
      return;
    }
    if (current === 'waiting') {
      window.clearTimeout(timeoutRef.current);
      setPhase('early');
      return;
    }
    if (current === 'go') {
      const elapsed = Math.max(1, Math.round(performance.now() - goAtRef.current));
      setReactionMs(elapsed);
      setPhase('result');
      setStats((prev) => {
        const nextHistory = [elapsed, ...prev.history].slice(0, 10);
        const nextBest = prev.bestMs === null ? elapsed : Math.min(prev.bestMs, elapsed);
        const next = { bestMs: nextBest, history: nextHistory };
        saveStats(next);
        return next;
      });
    }
  }, [startRound]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.code !== 'Space' && event.key !== ' ') return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      if (event.repeat) return;
      handleReact();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleReact]);

  const averageMs = stats.history.length
    ? Math.round(stats.history.reduce((sum, item) => sum + item, 0) / stats.history.length)
    : null;

  const resetStats = () => {
    const cleared = { bestMs: null, history: [] };
    setStats(cleared);
    saveStats(cleared);
  };

  return (
    <section className="arcade-game arcade-reaction-game" aria-labelledby="reaction-title">
      <h2 id="reaction-title">Reaction Test</h2>
      <p className="arcade-game-description">
        The pad turns red while waiting for a random 2.0–6.0s delay (in 0.1s steps). As soon as it turns green, click your trackpad, tap the screen, or press Space!
      </p>

      <div
        role="button"
        tabIndex={0}
        className={`arcade-reaction-pad is-${phase}`}
        onPointerDown={(event) => {
          if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') return;
          event.preventDefault();
          handleReact();
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            handleReact();
          }
        }}
        aria-live="assertive"
      >
        {phase === 'idle' && (
          <>
            <span className="arcade-reaction-badge">READY</span>
            <strong>Click, tap, or press Space to start</strong>
            <small>Screen turns red until the random 2.0s–6.0s timer ends.</small>
          </>
        )}
        {phase === 'waiting' && (
          <>
            <span className="arcade-reaction-badge">WAIT FOR GREEN</span>
            <strong>Hold steady… do not react yet!</strong>
            <small>Random wait between 2.0 and 6.0 seconds.</small>
          </>
        )}
        {phase === 'go' && (
          <>
            <span className="arcade-reaction-badge">GO!</span>
            <strong>CLICK / TAP / PRESS SPACE NOW!</strong>
          </>
        )}
        {phase === 'early' && (
          <>
            <span className="arcade-reaction-badge">TOO EARLY</span>
            <strong>You reacted while it was still red!</strong>
            <small>Click, tap, or press Space to try again.</small>
          </>
        )}
        {phase === 'result' && (
          <>
            <span className="arcade-reaction-badge">REACTION TIME</span>
            <strong className="arcade-reaction-ms">{reactionMs} ms</strong>
            <small>
              Delay was {delaySeconds}s · Click, tap, or press Space to go again.
            </small>
          </>
        )}
      </div>

      <div className="arcade-reaction-stats" aria-label="Reaction stats">
        <div>
          <span>Best</span>
          <strong>{stats.bestMs !== null ? `${stats.bestMs} ms` : '—'}</strong>
        </div>
        <div>
          <span>Average ({stats.history.length})</span>
          <strong>{averageMs !== null ? `${averageMs} ms` : '—'}</strong>
        </div>
        <div>
          <span>Last</span>
          <strong>{stats.history[0] !== undefined ? `${stats.history[0]} ms` : '—'}</strong>
        </div>
      </div>

      {stats.history.length > 0 && (
        <div className="arcade-game-controls">
          <button type="button" className="arcade-quiet-button" onClick={resetStats}>
            Clear saved stats
          </button>
        </div>
      )}
    </section>
  );
}
