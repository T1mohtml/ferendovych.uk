import { useEffect, useRef, useState } from 'react';
import { useArcadeProfile } from './ArcadeProfileContext.js';
import RoomChat from './RoomChat.jsx';

const DEFAULT_TARGET = 5;

function randomFace() {
  return crypto.getRandomValues(new Uint8Array(1))[0] & 1 ? 'heads' : 'tails';
}

function getErrorMessage(error) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function Coin({ face, spinning = false }) {
  return (
    <div className={`arcade-coin${spinning ? ' is-spinning' : ''}`} aria-label={face ? `Coin landed on ${face}` : 'Coin ready to flip'}>
      <span>{spinning ? '✦' : face === 'heads' ? 'H' : face === 'tails' ? 'T' : '?'}</span>
    </div>
  );
}

function CoinFlipBot() {
  const [targetScore, setTargetScore] = useState(DEFAULT_TARGET);
  const [score, setScore] = useState({ you: 0, bot: 0 });
  const [lastRound, setLastRound] = useState(null);
  const [flipping, setFlipping] = useState(false);
  const [error, setError] = useState('');
  const timerRef = useRef(null);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const choose = (guess) => {
    if (flipping || score.you >= targetScore || score.bot >= targetScore) return;
    setFlipping(true);
    setError('');
    const botGuess = randomFace();
    const result = randomFace();
    timerRef.current = window.setTimeout(() => {
      const youScored = guess === result ? 1 : 0;
      const botScored = botGuess === result ? 1 : 0;
      setScore((current) => ({ you: current.you + youScored, bot: current.bot + botScored }));
      setLastRound({ guess, botGuess, result, youScored, botScored });
      setFlipping(false);
    }, 650);
  };

  const reset = () => {
    window.clearTimeout(timerRef.current);
    setScore({ you: 0, bot: 0 });
    setLastRound(null);
    setFlipping(false);
    setError('');
  };
  const finished = score.you >= targetScore || score.bot >= targetScore;

  return (
    <div className="arcade-coinflip-panel">
      <div className="arcade-coinflip-options">
        <label htmlFor="coinflip-bot-target">Points to win</label>
        <input
          id="coinflip-bot-target"
          type="number"
          min="1"
          max="100"
          value={targetScore}
          onChange={(event) => {
            const value = Number(event.target.value);
            if (Number.isInteger(value) && value >= 1 && value <= 100) {
              setTargetScore(value);
              setScore({ you: 0, bot: 0 });
              setLastRound(null);
            }
          }}
          disabled={flipping}
        />
      </div>
      <div className="arcade-coinflip-score" aria-label="Score">
        <div><span>You</span><strong>{score.you}</strong></div>
        <span className="arcade-coinflip-score-divider">to</span>
        <div><span>Bot</span><strong>{score.bot}</strong></div>
        <small>First to {targetScore}</small>
      </div>
      <Coin face={lastRound?.result} spinning={flipping} />
      {finished ? (
        <div className="arcade-coinflip-result" aria-live="polite">
          <p>{score.you === score.bot ? 'A rare tie!' : score.you > score.bot ? 'You called it. You win!' : 'The bot got there first this time.'}</p>
          <button type="button" className="arcade-button" onClick={reset}>Play again</button>
        </div>
      ) : (
        <>
          <p className="arcade-game-message" aria-live="polite">
            {flipping
              ? 'The coin is in the air…'
              : lastRound
                ? `${lastRound.result === lastRound.guess ? 'Correct!' : 'Not this time.'} The coin landed ${lastRound.result}.`
                : 'Call heads or tails to flip.'}
          </p>
          <div className="arcade-coinflip-choices">
            <button type="button" className="arcade-button" onClick={() => choose('heads')} disabled={flipping}>Heads</button>
            <button type="button" className="arcade-button" onClick={() => choose('tails')} disabled={flipping}>Tails</button>
          </div>
        </>
      )}
      {error && <p className="arcade-error" role="alert">{error}</p>}
    </div>
  );
}

function CoinFlipOnline() {
  const { user } = useArcadeProfile();
  const [roomName, setRoomName] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [targetScore, setTargetScore] = useState(DEFAULT_TARGET);
  const [roomCode, setRoomCode] = useState('');
  const [publicRooms, setPublicRooms] = useState([]);
  const [room, setRoom] = useState(null);
  const [game, setGame] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const socketRef = useRef(null);

  useEffect(() => () => socketRef.current?.close(), []);

  useEffect(() => {
    if (room) return undefined;
    let active = true;
    const loadRooms = () => fetch('/api/rooms?game=coinflip')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok || result.error) throw new Error(result.error || 'Could not load Coin Flip rooms.');
        if (active) setPublicRooms(result.rooms || []);
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError));
      });
    loadRooms();
    const interval = window.setInterval(loadRooms, 15_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [room]);

  const connect = (playerRoom) => {
    socketRef.current?.close();
    const url = new URL('/api/multiplayer', window.location.href);
    url.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    url.searchParams.set('game', 'coinflip');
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
        setError('The room sent an unreadable update. Reconnect to continue.');
        return;
      }
      if (message.type === 'state') {
        setGame(message);
        setError('');
      } else if (message.type === 'error') {
        setError(message.message);
      }
    });
    socket.addEventListener('error', () => {
      if (socketRef.current === socket) setError('Could not connect to the room. Check the connection and try again.');
    });
    socket.addEventListener('close', () => {
      if (socketRef.current === socket) {
        setGame((current) => current ? {
          ...current,
          players: current.players.map((player) => (
            player.id === playerRoom.playerId ? { ...player, connected: false } : player
          )),
        } : current);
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
          game: 'coinflip',
          code,
          roomName,
          visibility,
          targetScore: Number(targetScore),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not open that Coin Flip room.');
      const playerRoom = {
        code: result.code,
        token: result.token,
        playerId: result.playerId,
        roomName: result.roomName,
        visibility: result.visibility,
        targetScore: result.targetScore,
      };
      setRoom(playerRoom);
      setGame(null);
      connect(playerRoom);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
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
    setError('');
  };

  const send = (type, details = {}) => {
    if (socketRef.current?.readyState !== WebSocket.OPEN) {
      setError('You are disconnected. Reconnect before playing.');
      return;
    }
    socketRef.current.send(JSON.stringify({ type, ...details }));
  };

  const reconnect = () => {
    if (room) connect(room);
  };

  const self = game?.players?.find((player) => player.id === room?.playerId);
  const opponent = game?.players?.find((player) => player.id !== room?.playerId);
  const status = !self?.connected
    ? 'You are disconnected. Reconnect to continue.'
    : !game?.players?.some((player) => player.id !== room?.playerId)
      ? 'Waiting for an opponent to join. Share the room code.'
    : game.finished
      ? game.winner === 'draw'
        ? 'Both players reached the target on the same flip. It is a draw!'
        : game.winner === room?.playerId ? 'You won the match!' : `${opponent?.name || 'Your opponent'} won the match.`
      : self?.hasGuessed
        ? 'Your guess is locked. Waiting for your opponent…'
        : opponent?.hasGuessed
          ? 'Your opponent has locked a guess. Make yours!'
          : game.lastFlip
            ? `Last flip: ${game.lastFlip}. Make your next guess.`
            : 'Choose heads or tails to lock in your guess.';

  return (
    <div className="arcade-coinflip-panel">
      {!room ? (
        <>
          <p className="arcade-game-description">Create a room and set the target score, or join a friend with their code.</p>
          <div className="arcade-coinflip-online-form">
            <label htmlFor="coinflip-room-name">Room name (required)</label>
            <input
              id="coinflip-room-name"
              value={roomName}
              minLength={2}
              maxLength={32}
              placeholder="Coin flip match"
              onChange={(event) => setRoomName(event.target.value)}
              required
            />
            <label htmlFor="coinflip-visibility">Visibility</label>
            <select id="coinflip-visibility" value={visibility} onChange={(event) => setVisibility(event.target.value)}>
              <option value="public">Public — listed rooms</option>
              <option value="private">Private — invite code only</option>
            </select>
            <label htmlFor="coinflip-target">Points to win (1–100)</label>
            <input
              id="coinflip-target"
              type="number"
              min="1"
              max="100"
              value={targetScore}
              onChange={(event) => setTargetScore(event.target.value)}
            />
            <button
              type="button"
              className="arcade-button"
              onClick={() => requestRoom('create')}
              disabled={busy || !user || roomName.trim().length < 2 || !Number.isInteger(Number(targetScore)) || Number(targetScore) < 1 || Number(targetScore) > 100}
            >
              {busy ? 'Opening room…' : 'Create 1v1 room'}
            </button>
          </div>
          <form
            className="arcade-join-room"
            onSubmit={(event) => {
              event.preventDefault();
              requestRoom('join', roomCode);
            }}
          >
            <label htmlFor="coinflip-room-code">Join with a room code</label>
            <div className="arcade-game-controls">
              <input
                id="coinflip-room-code"
                value={roomCode}
                onChange={(event) => setRoomCode(event.target.value.toUpperCase())}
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
            <h3>Public Coin Flip rooms</h3>
            {publicRooms.length ? (
              <ul className="arcade-directory-list">
                {publicRooms.map((publicRoom) => (
                  <li key={publicRoom.code}>
                    <div>
                      <strong>{publicRoom.name}</strong>
                      <span>{publicRoom.owner} · first to {publicRoom.targetScore} · {publicRoom.playerCount}/2</span>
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
            <span>First to {game?.targetScore ?? room.targetScore}</span>
          </div>
          <p className="arcade-game-message" aria-live="polite">{status}</p>
          {game?.players && (
            <>
              <div className="arcade-coinflip-score" aria-label="Match score">
                {game.players.map((player) => (
                  <div key={player.id}>
                    <span>{player.name}{player.id === room.playerId ? ' · you' : ''}</span>
                    <strong>{player.score}</strong>
                  </div>
                ))}
                <small>First to {game.targetScore}</small>
              </div>
              <Coin face={game.lastFlip} />
              {game.lastFlip && (
                <p className="arcade-note">
                  Last guesses: {game.players.map((player) => (
                    `${player.name} called ${game.lastGuesses?.[player.id] || '—'}`
                  )).join(' · ')}
                </p>
              )}
              {game.finished ? (
                <div className="arcade-coinflip-result">
                  <p>
                    {game.rematchVotes?.[room.playerId]
                      ? 'Waiting for your opponent to choose Play again…'
                      : game.rematchVotes?.[opponent?.id]
                        ? 'Your opponent wants a rematch. Play again?'
                        : 'Both players must choose Play again to restart.'}
                  </p>
                  <button
                    type="button"
                    className="arcade-button"
                    onClick={() => send('coinflip-rematch')}
                    disabled={!self?.connected || Boolean(game.rematchVotes?.[room.playerId])}
                  >
                    {game.rematchVotes?.[room.playerId] ? 'Waiting for opponent…' : 'Play again'}
                  </button>
                </div>
              ) : (
                <div className="arcade-coinflip-choices">
                  <button
                    type="button"
                    className="arcade-button"
                    onClick={() => send('coinflip-guess', { guess: 'heads' })}
                    disabled={!self?.connected || !opponent || self?.hasGuessed}
                  >
                    Heads
                  </button>
                  <button
                    type="button"
                    className="arcade-button"
                    onClick={() => send('coinflip-guess', { guess: 'tails' })}
                    disabled={!self?.connected || !opponent || self?.hasGuessed}
                  >
                    Tails
                  </button>
                </div>
              )}
            </>
          )}
          {error && <p className="arcade-error" role="alert">{error}</p>}
          <div className="arcade-game-controls">
            {!self?.connected && <button type="button" className="arcade-button" onClick={reconnect}>Reconnect</button>}
            <button type="button" className="arcade-quiet-button" onClick={leaveRoom}>Leave room</button>
          </div>
          <RoomChat
            socketRef={socketRef}
            messages={game?.chatMessages}
            connected={Boolean(self?.connected)}
          />
        </>
      )}
      {error && !room && <p className="arcade-error" role="alert">{error}</p>}
    </div>
  );
}

export default function CoinFlip() {
  const [mode, setMode] = useState('');

  return (
    <section className="arcade-game" aria-labelledby="coinflip-title">
      <h2 id="coinflip-title">Coin Flip</h2>
      <p className="arcade-game-description">Call heads or tails, watch the coin fly, and be first to your target score.</p>
      {!mode ? (
        <div className="arcade-mode-picker">
          <button type="button" className="arcade-mode-card" onClick={() => setMode('bot')}>
            <span aria-hidden="true">🤖</span>
            <strong>Play the bot</strong>
            <small>A quick match against the house.</small>
          </button>
          <button type="button" className="arcade-mode-card" onClick={() => setMode('online')}>
            <span aria-hidden="true">🌐</span>
            <strong>1v1 online</strong>
            <small>Invite a friend and race to the score.</small>
          </button>
        </div>
      ) : (
        <>
          <button type="button" className="arcade-back-button" onClick={() => setMode('')}>← Choose mode</button>
          {mode === 'bot' ? <CoinFlipBot /> : <CoinFlipOnline />}
        </>
      )}
    </section>
  );
}
