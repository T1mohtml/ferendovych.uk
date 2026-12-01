import { useCallback, useEffect, useRef, useState } from 'react';
import { useArcadeProfile } from './ArcadeProfileContext.js';
import RoomChat from './RoomChat.jsx';

const DURATIONS = [5, 10, 15, 20, 25, 30];

function isTypingTarget(target) {
  if (!target) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

function getErrorMessage(error) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function loadSoloStats(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return { bestByDuration: {}, totalRuns: 0, recent: [] };
    const parsed = JSON.parse(raw);
    return {
      bestByDuration: parsed.bestByDuration && typeof parsed.bestByDuration === 'object' ? parsed.bestByDuration : {},
      totalRuns: Number.isInteger(parsed.totalRuns) ? parsed.totalRuns : 0,
      recent: Array.isArray(parsed.recent) ? parsed.recent.slice(0, 8) : [],
    };
  } catch {
    return { bestByDuration: {}, totalRuns: 0, recent: [] };
  }
}

function saveSoloStats(storageKey, stats) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(stats));
  } catch {
    // Ignore storage errors
  }
}

function SoloSpeedTap({ gameId, isSpace }) {
  const { user } = useArcadeProfile();
  const storageKey = `arcade_${gameId}_stats_v1`;
  const [durationSec, setDurationSec] = useState(10);
  const [phase, setPhase] = useState('ready'); // 'ready' | 'active' | 'finished'
  const [count, setCount] = useState(0);
  const [timeLeftMs, setTimeLeftMs] = useState(10_000);
  const [stats, setStats] = useState(() => loadSoloStats(storageKey));
  const [leaderboard, setLeaderboard] = useState([]);
  const [saveMessage, setSaveMessage] = useState('');
  const endsAtRef = useRef(0);
  const countRef = useRef(0);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const loadLeaderboard = useCallback(() => {
    fetch(`/api/leaderboard?game=${encodeURIComponent(gameId)}`)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.entries)) setLeaderboard(data.entries);
      })
      .catch(() => {});
  }, [gameId]);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  const finishRun = useCallback((finalCount) => {
    setPhase('finished');
    setTimeLeftMs(0);
    const cps = Number((finalCount / durationSec).toFixed(2));
    setStats((prev) => {
      const prevBest = prev.bestByDuration?.[durationSec] || 0;
      const next = {
        bestByDuration: {
          ...prev.bestByDuration,
          [durationSec]: Math.max(prevBest, finalCount),
        },
        totalRuns: prev.totalRuns + 1,
        recent: [{ count: finalCount, durationSec, cps, at: Date.now() }, ...prev.recent].slice(0, 8),
      };
      saveSoloStats(storageKey, next);
      return next;
    });

    if (user && finalCount > 0) {
      fetch('/api/score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ game: gameId, score: finalCount }),
      })
        .then(async (res) => {
          const result = await res.json();
          if (res.ok && result.updated) {
            setSaveMessage('New personal leaderboard record saved!');
            loadLeaderboard();
          }
        })
        .catch(() => {});
    }
  }, [durationSec, gameId, loadLeaderboard, storageKey, user]);

  useEffect(() => {
    if (phase !== 'active') return undefined;
    const interval = window.setInterval(() => {
      const remaining = endsAtRef.current - Date.now();
      if (remaining <= 0) {
        window.clearInterval(interval);
        finishRun(countRef.current);
      } else {
        setTimeLeftMs(remaining);
      }
    }, 40);
    return () => window.clearInterval(interval);
  }, [finishRun, phase]);

  const registerTap = useCallback(() => {
    if (phaseRef.current === 'finished') return;
    if (phaseRef.current === 'ready') {
      endsAtRef.current = Date.now() + durationSec * 1_000;
      countRef.current = 1;
      setCount(1);
      setTimeLeftMs(durationSec * 1_000);
      setSaveMessage('');
      setPhase('active');
      return;
    }
    if (phaseRef.current === 'active') {
      if (Date.now() >= endsAtRef.current) return;
      countRef.current += 1;
      setCount(countRef.current);
    }
  }, [durationSec]);

  useEffect(() => {
    if (!isSpace) return undefined;
    const onKeyDown = (event) => {
      if (event.code !== 'Space' && event.key !== ' ') return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      if (event.repeat) return;
      registerTap();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSpace, registerTap]);

  const resetRun = (nextDuration = durationSec) => {
    setDurationSec(nextDuration);
    countRef.current = 0;
    setCount(0);
    setTimeLeftMs(nextDuration * 1_000);
    setSaveMessage('');
    setPhase('ready');
  };

  const bestForDuration = stats.bestByDuration?.[durationSec] || 0;
  const currentCps = phase === 'finished'
    ? (count / durationSec).toFixed(2)
    : phase === 'active'
      ? (count / Math.max(0.1, durationSec - timeLeftMs / 1000)).toFixed(1)
      : '0.0';

  return (
    <div className="arcade-speedtap-panel">
      <div className="arcade-game-controls">
        {DURATIONS.map((sec) => (
          <button
            key={sec}
            type="button"
            className={durationSec === sec ? 'arcade-button' : 'arcade-quiet-button'}
            disabled={phase === 'active'}
            onClick={() => resetRun(sec)}
          >
            {sec}s
          </button>
        ))}
      </div>

      <div className="arcade-reaction-stats">
        <div>
          <span>Taps</span>
          <strong>{count}</strong>
        </div>
        <div>
          <span>Time left</span>
          <strong>{(timeLeftMs / 1000).toFixed(1)}s</strong>
        </div>
        <div>
          <span>{isSpace ? 'Spaces/sec' : 'Clicks/sec'}</span>
          <strong>{currentCps}</strong>
        </div>
        <div>
          <span>Best ({durationSec}s)</span>
          <strong>{bestForDuration}</strong>
        </div>
      </div>

      <div
        role="button"
        tabIndex={0}
        className={`arcade-tap-pad is-${phase}`}
        onPointerDown={(event) => {
          if (isSpace && event.pointerType === 'mouse') return;
          if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') return;
          event.preventDefault();
          registerTap();
        }}
        onKeyDown={(event) => {
          if (!isSpace && (event.key === ' ' || event.key === 'Enter')) {
            event.preventDefault();
          }
        }}
      >
        {phase === 'ready' && (
          <>
            <strong>{isSpace ? 'Press SPACE to start!' : 'Click here rapidly to start!'}</strong>
            <small>{isSpace ? 'Timer begins on your first Spacebar press (touch tap works on mobile).' : 'Timer begins on your first click/tap.'}</small>
          </>
        )}
        {phase === 'active' && (
          <>
            <strong className="arcade-tap-big">{count}</strong>
            <small>{isSpace ? 'SPAM SPACE AS FAST AS YOU CAN!' : 'CLICK AS FAST AS YOU CAN!'}</small>
          </>
        )}
        {phase === 'finished' && (
          <>
            <strong className="arcade-tap-big">{count} {isSpace ? 'taps' : 'clicks'}</strong>
            <small>{(count / durationSec).toFixed(2)} per second in {durationSec}s</small>
          </>
        )}
      </div>

      {phase === 'finished' && (
        <div className="arcade-game-controls">
          <button type="button" className="arcade-button" onClick={() => resetRun(durationSec)}>
            Try again
          </button>
          {saveMessage && <span className="arcade-note">{saveMessage}</span>}
        </div>
      )}

      <div className="arcade-directory-section">
        <h3>Your recent runs (Total: {stats.totalRuns})</h3>
        {stats.recent.length ? (
          <ol className="arcade-room-standings">
            {stats.recent.slice(0, 5).map((entry, idx) => (
              <li key={`${entry.at}-${idx}`}>
                <span>{entry.durationSec}s run · {entry.cps}/sec</span>
                <strong>{entry.count}</strong>
              </li>
            ))}
          </ol>
        ) : (
          <p className="arcade-note">Finish a run to save your personal stats.</p>
        )}
      </div>

      <div className="arcade-directory-section">
        <h3>All-time leaderboard</h3>
        {leaderboard.length ? (
          <ol className="arcade-room-standings">
            {leaderboard.slice(0, 10).map((entry, idx) => (
              <li key={entry.profileId} className={entry.profileId === user?.id ? 'is-self' : ''}>
                <span>{idx + 1}. {entry.username}</span>
                <strong>{entry.score.toLocaleString()}</strong>
              </li>
            ))}
          </ol>
        ) : (
          <p className="arcade-note">No scores posted yet. Sign in above to claim #1.</p>
        )}
      </div>
    </div>
  );
}

function LocalSpeedTap({ isSpace }) {
  const [durationSec, setDurationSec] = useState(10);
  const [turn, setTurn] = useState(1); // 1 | 2 | 'done'
  const [phase, setPhase] = useState('ready'); // 'ready' | 'active'
  const [count, setCount] = useState(0);
  const [p1Score, setP1Score] = useState(null);
  const [p2Score, setP2Score] = useState(null);
  const [timeLeftMs, setTimeLeftMs] = useState(10_000);
  const endsAtRef = useRef(0);
  const countRef = useRef(0);
  const phaseRef = useRef(phase);
  const turnRef = useRef(turn);
  phaseRef.current = phase;
  turnRef.current = turn;

  const finishTurn = useCallback((finalCount) => {
    setPhase('ready');
    setTimeLeftMs(durationSec * 1_000);
    if (turnRef.current === 1) {
      setP1Score(finalCount);
      setTurn(2);
      setCount(0);
      countRef.current = 0;
    } else {
      setP2Score(finalCount);
      setTurn('done');
    }
  }, [durationSec]);

  useEffect(() => {
    if (phase !== 'active') return undefined;
    const interval = window.setInterval(() => {
      const remaining = endsAtRef.current - Date.now();
      if (remaining <= 0) {
        window.clearInterval(interval);
        finishTurn(countRef.current);
      } else {
        setTimeLeftMs(remaining);
      }
    }, 40);
    return () => window.clearInterval(interval);
  }, [finishTurn, phase]);

  const registerTap = useCallback(() => {
    if (turnRef.current === 'done') return;
    if (phaseRef.current === 'ready') {
      endsAtRef.current = Date.now() + durationSec * 1_000;
      countRef.current = 1;
      setCount(1);
      setTimeLeftMs(durationSec * 1_000);
      setPhase('active');
      return;
    }
    if (phaseRef.current === 'active' && Date.now() < endsAtRef.current) {
      countRef.current += 1;
      setCount(countRef.current);
    }
  }, [durationSec]);

  useEffect(() => {
    if (!isSpace) return undefined;
    const onKeyDown = (event) => {
      if (event.code !== 'Space' && event.key !== ' ') return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      if (event.repeat) return;
      registerTap();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSpace, registerTap]);

  const resetMatch = (nextSec = durationSec) => {
    setDurationSec(nextSec);
    setTurn(1);
    setPhase('ready');
    countRef.current = 0;
    setCount(0);
    setP1Score(null);
    setP2Score(null);
    setTimeLeftMs(nextSec * 1_000);
  };

  return (
    <div className="arcade-speedtap-panel">
      <div className="arcade-game-controls">
        {DURATIONS.map((sec) => (
          <button
            key={sec}
            type="button"
            className={durationSec === sec ? 'arcade-button' : 'arcade-quiet-button'}
            disabled={phase === 'active' || (turn === 2 && p1Score !== null)}
            onClick={() => resetMatch(sec)}
          >
            {sec}s
          </button>
        ))}
      </div>

      <div className="arcade-coinflip-score">
        <div><span>Player 1</span><strong>{p1Score ?? (turn === 1 ? count : 0)}</strong></div>
        <span className="arcade-coinflip-score-divider">vs</span>
        <div><span>Player 2</span><strong>{p2Score ?? (turn === 2 ? count : 0)}</strong></div>
        <small>{turn === 'done' ? 'Match complete' : `Player ${turn}'s turn · ${(timeLeftMs / 1000).toFixed(1)}s`}</small>
      </div>

      {turn === 'done' ? (
        <div className="arcade-coinflip-result" aria-live="polite">
          <p>
            {p1Score === p2Score
              ? `It's a tie at ${p1Score}!`
              : p1Score > p2Score
                ? `Player 1 wins (${p1Score} vs ${p2Score})!`
                : `Player 2 wins (${p2Score} vs ${p1Score})!`}
          </p>
          <button type="button" className="arcade-button" onClick={() => resetMatch(durationSec)}>
            Play again
          </button>
        </div>
      ) : (
        <div
          role="button"
          tabIndex={0}
          className={`arcade-tap-pad is-${phase}`}
          onPointerDown={(event) => {
            if (isSpace && event.pointerType === 'mouse') return;
            if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') return;
            event.preventDefault();
            registerTap();
          }}
          onKeyDown={(event) => {
            if (!isSpace && (event.key === ' ' || event.key === 'Enter')) event.preventDefault();
          }}
        >
          {phase === 'ready' ? (
            <>
              <strong>Player {turn}: {isSpace ? 'Press SPACE to start!' : 'Click here to start!'}</strong>
              <small>Whoever gets the highest score in {durationSec}s wins.</small>
            </>
          ) : (
            <>
              <strong className="arcade-tap-big">{count}</strong>
              <small>Player {turn}: GO! ({(timeLeftMs / 1000).toFixed(1)}s left)</small>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function OnlineSpeedTap({ gameId, isSpace }) {
  const { user } = useArcadeProfile();
  const [roomName, setRoomName] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [durationSec, setDurationSec] = useState(10);
  const [roomCode, setRoomCode] = useState('');
  const [publicRooms, setPublicRooms] = useState([]);
  const [room, setRoom] = useState(null);
  const [game, setGame] = useState(null);
  const [localCount, setLocalCount] = useState(0);
  const [nowMs, setNowMs] = useState(Date.now());
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const socketRef = useRef(null);
  const localCountRef = useRef(0);
  const lastSyncRef = useRef(0);
  const finishSentRef = useRef(false);

  useEffect(() => () => socketRef.current?.close(), []);

  useEffect(() => {
    if (room) return undefined;
    let active = true;
    const loadRooms = () => fetch(`/api/rooms?game=${encodeURIComponent(gameId)}`)
      .then(async (res) => {
        const result = await res.json();
        if (!res.ok || result.error) throw new Error(result.error || 'Could not load rooms.');
        if (active) setPublicRooms(result.rooms || []);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err));
      });
    loadRooms();
    const interval = window.setInterval(loadRooms, 15_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [gameId, room]);

  const connect = (playerRoom) => {
    socketRef.current?.close();
    const url = new URL('/api/multiplayer', window.location.href);
    url.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    url.searchParams.set('game', gameId);
    url.searchParams.set('code', playerRoom.code);
    url.searchParams.set('token', playerRoom.token);
    const socket = new WebSocket(url);
    socketRef.current = socket;
    socket.addEventListener('message', (event) => {
      if (socketRef.current !== socket) return;
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        setError('The room sent an unreadable update.');
        return;
      }
      if (message.type === 'state') {
        setGame(message);
        if (message.tapState?.status === 'lobby') {
          localCountRef.current = 0;
          setLocalCount(0);
          finishSentRef.current = false;
        }
        setError('');
      } else if (message.type === 'error') {
        setError(message.message);
      }
    });
    socket.addEventListener('error', () => {
      if (socketRef.current === socket) setError('Could not connect to the room.');
    });
    socket.addEventListener('close', () => {
      if (socketRef.current === socket) {
        setGame((curr) => curr ? {
          ...curr,
          players: curr.players.map((p) => (p.id === playerRoom.playerId ? { ...p, connected: false } : p)),
        } : curr);
      }
    });
  };

  const requestRoom = async (action, code = '') => {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/multiplayer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          game: gameId,
          code,
          roomName,
          visibility,
          durationSec: Number(durationSec),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not open room.');
      const playerRoom = {
        code: result.code,
        token: result.token,
        playerId: result.playerId,
        roomName: result.roomName,
        visibility: result.visibility,
        durationSec: result.durationSec,
      };
      localCountRef.current = 0;
      setLocalCount(0);
      finishSentRef.current = false;
      setRoom(playerRoom);
      setGame(null);
      connect(playerRoom);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const leaveRoom = () => {
    const socket = socketRef.current;
    socketRef.current = null;
    socket?.close();
    setRoom(null);
    setGame(null);
    setLocalCount(0);
    localCountRef.current = 0;
    setError('');
  };

  const tapState = game?.tapState;

  useEffect(() => {
    if (tapState?.status !== 'playing') return undefined;
    const interval = window.setInterval(() => {
      const currentNow = Date.now();
      setNowMs(currentNow);
      if (currentNow >= tapState.endsAt && !finishSentRef.current) {
        finishSentRef.current = true;
        if (socketRef.current?.readyState === WebSocket.OPEN) {
          socketRef.current.send(JSON.stringify({ type: 'tap-score', count: localCountRef.current }));
          socketRef.current.send(JSON.stringify({ type: 'tap-finish' }));
        }
      }
    }, 50);
    return () => window.clearInterval(interval);
  }, [tapState?.endsAt, tapState?.status]);

  const registerOnlineTap = useCallback(() => {
    if (!tapState || tapState.status !== 'playing') return;
    const currentNow = Date.now();
    if (currentNow < tapState.countdownEndsAt || currentNow > tapState.endsAt) return;
    localCountRef.current += 1;
    setLocalCount(localCountRef.current);
    if (currentNow - lastSyncRef.current >= 150 && socketRef.current?.readyState === WebSocket.OPEN) {
      lastSyncRef.current = currentNow;
      socketRef.current.send(JSON.stringify({ type: 'tap-score', count: localCountRef.current }));
    }
  }, [tapState]);

  useEffect(() => {
    if (!isSpace || !room) return undefined;
    const onKeyDown = (event) => {
      if (event.code !== 'Space' && event.key !== ' ') return;
      if (isTypingTarget(event.target)) return;
      event.preventDefault();
      if (event.repeat) return;
      registerOnlineTap();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSpace, registerOnlineTap, room]);

  const self = game?.players?.find((p) => p.id === room?.playerId);
  const opponent = game?.players?.find((p) => p.id !== room?.playerId);
  const countdownRemaining = tapState?.status === 'playing' && nowMs < tapState.countdownEndsAt
    ? Math.ceil((tapState.countdownEndsAt - nowMs) / 1000)
    : 0;
  const activeRemainingMs = tapState?.status === 'playing' && nowMs >= tapState.countdownEndsAt
    ? Math.max(0, tapState.endsAt - nowMs)
    : 0;
  const isLiveTapping = tapState?.status === 'playing' && countdownRemaining === 0 && activeRemainingMs > 0;

  return (
    <div className="arcade-speedtap-panel">
      {!room ? (
        <>
          <div className="arcade-coinflip-online-form">
            <label htmlFor={`${gameId}-room-name`}>Room name (required)</label>
            <input
              id={`${gameId}-room-name`}
              value={roomName}
              minLength={2}
              maxLength={32}
              placeholder="Speed duel"
              onChange={(e) => setRoomName(e.target.value)}
              required
            />
            <label htmlFor={`${gameId}-visibility`}>Visibility</label>
            <select id={`${gameId}-visibility`} value={visibility} onChange={(e) => setVisibility(e.target.value)}>
              <option value="public">Public — listed rooms</option>
              <option value="private">Private — invite code only</option>
            </select>
            <label htmlFor={`${gameId}-duration`}>Round duration</label>
            <select id={`${gameId}-duration`} value={durationSec} onChange={(e) => setDurationSec(Number(e.target.value))}>
              {DURATIONS.map((sec) => (
                <option key={sec} value={sec}>{sec} seconds</option>
              ))}
            </select>
            <button
              type="button"
              className="arcade-button"
              onClick={() => requestRoom('create')}
              disabled={busy || !user || roomName.trim().length < 2}
            >
              {busy ? 'Opening room…' : 'Create 1v1 room'}
            </button>
          </div>
          <form
            className="arcade-join-room"
            onSubmit={(e) => {
              e.preventDefault();
              requestRoom('join', roomCode);
            }}
          >
            <label htmlFor={`${gameId}-room-code`}>Join with a room code</label>
            <div className="arcade-game-controls">
              <input
                id={`${gameId}-room-code`}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                maxLength={7}
                autoComplete="off"
                spellCheck="false"
                required
              />
              <button type="submit" className="arcade-button" disabled={busy || !user || roomCode.length !== 7}>
                Join room
              </button>
            </div>
          </form>
          {!user && <p className="arcade-note">Choose a player name above before playing online.</p>}
          <div className="arcade-directory-section">
            <h3>Public 1v1 rooms</h3>
            {publicRooms.length ? (
              <ul className="arcade-directory-list">
                {publicRooms.map((publicRoom) => (
                  <li key={publicRoom.code}>
                    <div>
                      <strong>{publicRoom.name}</strong>
                      <span>{publicRoom.owner} · {publicRoom.durationSec || 10}s · {publicRoom.playerCount}/2</span>
                    </div>
                    <button
                      type="button"
                      className="arcade-button"
                      onClick={() => requestRoom('join', publicRoom.code)}
                      disabled={busy || !user || publicRoom.playerCount >= 2}
                    >
                      Join
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="arcade-note">No public rooms yet.</p>}
          </div>
        </>
      ) : (
        <>
          <div className="arcade-room-invite">
            <div>
              <span>{room.roomName} · {room.visibility === 'public' ? 'PUBLIC ROOM' : 'PRIVATE INVITE'}</span>
              <strong>{room.code}</strong>
            </div>
            <span>{tapState?.durationSec || room.durationSec}s match</span>
          </div>

          {game?.players && (
            <div className="arcade-coinflip-score">
              {game.players.map((p) => (
                <div key={p.id}>
                  <span>{p.name}{p.id === room.playerId ? ' · you' : ''}</span>
                  <strong>{p.id === room.playerId ? Math.max(p.score, localCount) : p.score}</strong>
                </div>
              ))}
              <small>
                {!opponent
                  ? 'Waiting for opponent to join…'
                  : tapState?.status === 'lobby'
                    ? 'Click Ready when you are set!'
                    : countdownRemaining > 0
                      ? `Starting in ${countdownRemaining}…`
                      : tapState?.status === 'playing'
                        ? `${(activeRemainingMs / 1000).toFixed(1)}s left`
                        : 'Match finished'}
              </small>
            </div>
          )}

          {tapState?.status === 'lobby' && (
            <div className="arcade-game-controls">
              <button
                type="button"
                className="arcade-button"
                disabled={!self?.connected || !opponent || Boolean(tapState.ready?.[room.playerId])}
                onClick={() => socketRef.current?.send(JSON.stringify({ type: 'tap-ready' }))}
              >
                {tapState.ready?.[room.playerId] ? 'Waiting for opponent…' : 'Ready!'}
              </button>
            </div>
          )}

          {tapState?.status === 'playing' && (
            <div
              role="button"
              tabIndex={0}
              className={`arcade-tap-pad ${isLiveTapping ? 'is-active' : 'is-ready'}`}
              onPointerDown={(event) => {
                if (isSpace && event.pointerType === 'mouse') return;
                if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') return;
                event.preventDefault();
                registerOnlineTap();
              }}
              onKeyDown={(event) => {
                if (!isSpace && (event.key === ' ' || event.key === 'Enter')) event.preventDefault();
              }}
            >
              {countdownRemaining > 0 ? (
                <>
                  <strong className="arcade-tap-big">{countdownRemaining}</strong>
                  <small>Get ready to {isSpace ? 'spam SPACE' : 'click fast'}!</small>
                </>
              ) : (
                <>
                  <strong className="arcade-tap-big">{localCount}</strong>
                  <small>{isSpace ? 'SPAM SPACE!' : 'CLICK FAST!'} · {(activeRemainingMs / 1000).toFixed(1)}s</small>
                </>
              )}
            </div>
          )}

          {game?.finished && (
            <div className="arcade-coinflip-result" aria-live="polite">
              <p>
                {game.winner === 'draw'
                  ? 'It is a tie!'
                  : game.winner === room.playerId
                    ? 'You won the match!'
                    : `${opponent?.name || 'Opponent'} won the match!`}
              </p>
              <button
                type="button"
                className="arcade-button"
                disabled={!self?.connected || Boolean(game.rematchVotes?.[room.playerId])}
                onClick={() => socketRef.current?.send(JSON.stringify({ type: 'tap-rematch' }))}
              >
                {game.rematchVotes?.[room.playerId] ? 'Waiting for opponent…' : 'Play again'}
              </button>
            </div>
          )}

          <div className="arcade-game-controls">
            {!self?.connected && <button type="button" className="arcade-button" onClick={() => connect(room)}>Reconnect</button>}
            <button type="button" className="arcade-quiet-button" onClick={leaveRoom}>Leave room</button>
          </div>

          <RoomChat
            socketRef={socketRef}
            messages={game?.chatMessages}
            connected={Boolean(self?.connected)}
          />
        </>
      )}
      {error && <p className="arcade-error" role="alert">{error}</p>}
    </div>
  );
}

export default function SpeedTapGame({ variant = 'space-tap' }) {
  const isSpace = variant === 'space-tap';
  const [mode, setMode] = useState('');

  return (
    <section className="arcade-game" aria-labelledby={`${variant}-title`}>
      <h2 id={`${variant}-title`}>{isSpace ? 'Space Tap Test' : 'Click Speed Test'}</h2>
      <p className="arcade-game-description">
        {isSpace
          ? 'Spam the Spacebar as fast as possible before time runs out. Test yourself solo or duel a friend 1v1!'
          : 'Click as fast as possible before time runs out. Save your solo speed stats or battle a friend 1v1!'}
      </p>
      {!mode ? (
        <div className="arcade-mode-picker">
          <button type="button" className="arcade-mode-card" onClick={() => setMode('solo')}>
            <span aria-hidden="true">{isSpace ? '⌨️' : '🖱️'}</span>
            <strong>Solo speed test</strong>
            <small>Saves your personal stats and leaderboard high score.</small>
          </button>
          <button type="button" className="arcade-mode-card" onClick={() => setMode('online')}>
            <span aria-hidden="true">🌐</span>
            <strong>1v1 online</strong>
            <small>Live synchronized race against a friend.</small>
          </button>
          <button type="button" className="arcade-mode-card" onClick={() => setMode('local')}>
            <span aria-hidden="true">👥</span>
            <strong>1v1 local</strong>
            <small>Take turns on one device and compare scores.</small>
          </button>
        </div>
      ) : (
        <>
          <button type="button" className="arcade-back-button" onClick={() => setMode('')}>← Choose mode</button>
          {mode === 'solo' && <SoloSpeedTap gameId={variant} isSpace={isSpace} />}
          {mode === 'online' && <OnlineSpeedTap gameId={variant} isSpace={isSpace} />}
          {mode === 'local' && <LocalSpeedTap isSpace={isSpace} />}
        </>
      )}
    </section>
  );
}
