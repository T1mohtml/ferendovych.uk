import { useEffect, useRef, useState } from 'react';
import { useArcadeProfile } from './ArcadeProfileContext.js';
import RoomChat from './RoomChat.jsx';

function getErrorMessage(error) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function CupBoard({
  cupCount,
  disabled,
  selectedCup,
  teammateCup = null,
  reveal = null,
  onPick,
}) {
  return (
    <div className={`arcade-cups-row count-${cupCount}`} role="group" aria-label="Cups">
      {Array.from({ length: cupCount }, (_, index) => {
        const hiderHere = reveal
          ? Object.entries(reveal.hiderPicks || {}).filter(([, cup]) => cup === index)
          : [];
        const seekerHere = reveal
          ? Object.entries(reveal.seekerPicks || {}).filter(([, cup]) => cup === index)
          : [];
        const isPicked = selectedCup === index;
        const isTeammatePicked = teammateCup === index;
        const foundHere = hiderHere.length > 0 && seekerHere.length > 0;
        const missedHere = hiderHere.length > 0 && seekerHere.length === 0;
        return (
          <button
            key={index}
            type="button"
            className={[
              'arcade-cup-button',
              isPicked ? 'is-selected' : '',
              isTeammatePicked ? 'is-teammate' : '',
              reveal ? 'is-revealed' : '',
              foundHere ? 'is-found' : '',
              missedHere ? 'is-safe' : '',
            ].filter(Boolean).join(' ')}
            disabled={disabled}
            onClick={() => onPick(index)}
          >
            <span className="arcade-cup-shell" aria-hidden="true">🥤</span>
            <strong>Cup {index + 1}</strong>
            {!reveal && isPicked && <small>Your pick</small>}
            {!reveal && isTeammatePicked && !isPicked && <small>Teammate</small>}
            {reveal && (
              <small>
                {foundHere
                  ? 'Found!'
                  : missedHere
                    ? 'Hidden!'
                    : seekerHere.length > 0
                      ? 'Guessed (empty)'
                      : 'Empty'}
              </small>
            )}
          </button>
        );
      })}
    </div>
  );
}

function CupHideBot() {
  const [rounds, setRounds] = useState(6);
  const [roundNumber, setRoundNumber] = useState(1);
  const [scores, setScores] = useState({ you: 0, bot: 0 });
  const [phase, setPhase] = useState('hiding'); // 'hiding' | 'seeking' | 'reveal' | 'finished'
  const [botCup, setBotCup] = useState(null);
  const [yourCup, setYourCup] = useState(null);
  const [lastReveal, setLastReveal] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const youAreHiding = roundNumber % 2 === 1;

  const pickCup = (cupIndex) => {
    if (phase === 'reveal' || phase === 'finished') return;
    if (youAreHiding && phase === 'hiding') {
      const botGuess = crypto.getRandomValues(new Uint8Array(1))[0] % 3;
      setYourCup(cupIndex);
      setBotCup(botGuess);
      const found = botGuess === cupIndex;
      const nextScores = {
        you: scores.you + (found ? 0 : 1),
        bot: scores.bot + (found ? 1 : 0),
      };
      setScores(nextScores);
      setLastReveal({
        hiderPicks: { you: cupIndex },
        seekerPicks: { bot: botGuess },
        message: found ? `Bot guessed Cup ${botGuess + 1} and found you!` : `Bot guessed Cup ${botGuess + 1} — you stayed hidden in Cup ${cupIndex + 1}!`,
      });
      setPhase(roundNumber >= rounds ? 'finished' : 'reveal');
      return;
    }

    if (!youAreHiding && phase === 'seeking') {
      const hiddenCup = crypto.getRandomValues(new Uint8Array(1))[0] % 3;
      setYourCup(cupIndex);
      setBotCup(hiddenCup);
      const found = cupIndex === hiddenCup;
      const nextScores = {
        you: scores.you + (found ? 1 : 0),
        bot: scores.bot + (found ? 0 : 1),
      };
      setScores(nextScores);
      setLastReveal({
        hiderPicks: { bot: hiddenCup },
        seekerPicks: { you: cupIndex },
        message: found ? `You found the Bot under Cup ${hiddenCup + 1}!` : `Empty! The Bot hid under Cup ${hiddenCup + 1}.`,
      });
      setPhase(roundNumber >= rounds ? 'finished' : 'reveal');
    }
  };

  const nextRound = () => {
    const nextNum = roundNumber + 1;
    setRoundNumber(nextNum);
    setYourCup(null);
    setBotCup(null);
    setLastReveal(null);
    setPhase(nextNum % 2 === 1 ? 'hiding' : 'seeking');
  };

  const resetMatch = (nextRounds = rounds) => {
    setRounds(nextRounds);
    setRoundNumber(1);
    setScores({ you: 0, bot: 0 });
    setYourCup(null);
    setBotCup(null);
    setLastReveal(null);
    setPhase('hiding');
  };

  return (
    <div className="arcade-coinflip-panel">
      <div className="arcade-coinflip-options">
        <label htmlFor="cuphide-bot-rounds">Rounds (1–20)</label>
        <input
          id="cuphide-bot-rounds"
          type="number"
          min="1"
          max="20"
          value={rounds}
          disabled={roundNumber > 1 || phase === 'reveal'}
          onChange={(event) => {
            const value = Number(event.target.value);
            if (Number.isInteger(value) && value >= 1 && value <= 20) {
              resetMatch(value);
            }
          }}
        />
      </div>

      <div className="arcade-coinflip-score">
        <div><span>You</span><strong>{scores.you}</strong></div>
        <span className="arcade-coinflip-score-divider">vs</span>
        <div><span>Bot</span><strong>{scores.bot}</strong></div>
        <small>Round {roundNumber} of {rounds} · 3 cups</small>
      </div>

      <p className="arcade-game-message" aria-live="polite">
        {phase === 'finished'
          ? (scores.you === scores.bot
            ? 'It is a tie!'
            : scores.you > scores.bot
              ? 'You won the match!'
              : 'The Bot won this time.')
          : lastReveal
            ? lastReveal.message
            : youAreHiding
              ? 'Your turn to HIDE: pick one of the 3 cups!'
              : 'Your turn to SEEK: guess which cup the Bot is hiding under!'}
      </p>

      <CupBoard
        cupCount={3}
        disabled={phase === 'reveal' || phase === 'finished'}
        selectedCup={yourCup}
        reveal={lastReveal}
        onPick={pickCup}
      />

      {botCup !== null && phase !== 'reveal' && phase !== 'finished' && null}

      <div className="arcade-game-controls">
        {phase === 'reveal' && (
          <button type="button" className="arcade-button" onClick={nextRound}>
            Next round →
          </button>
        )}
        {phase === 'finished' && (
          <button type="button" className="arcade-button" onClick={() => resetMatch(rounds)}>
            Play again
          </button>
        )}
      </div>
    </div>
  );
}

function CupHideOnline({ matchType }) {
  const { user } = useArcadeProfile();
  const [roomName, setRoomName] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [rounds, setRounds] = useState(6);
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
    const loadRooms = () => fetch('/api/rooms?game=cup-hide')
      .then(async (res) => {
        const result = await res.json();
        if (!res.ok || result.error) throw new Error(result.error || 'Could not load Cup Hide rooms.');
        if (active) {
          setPublicRooms((result.rooms || []).filter((r) => (r.matchType || '1v1') === matchType));
        }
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
  }, [matchType, room]);

  const connect = (playerRoom) => {
    socketRef.current?.close();
    const url = new URL('/api/multiplayer', window.location.href);
    url.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    url.searchParams.set('game', 'cup-hide');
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
          game: 'cup-hide',
          code,
          roomName,
          visibility,
          matchType,
          rounds: Number(rounds),
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not open that room.');
      const playerRoom = {
        code: result.code,
        token: result.token,
        playerId: result.playerId,
        roomName: result.roomName,
        visibility: result.visibility,
        matchType: result.matchType || matchType,
        rounds: result.rounds || rounds,
        cupCount: result.cupCount || (matchType === '2v2' ? 5 : 3),
      };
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
    setError('');
  };

  const send = (type, details = {}) => {
    if (socketRef.current?.readyState !== WebSocket.OPEN) {
      setError('You are disconnected. Reconnect before playing.');
      return;
    }
    socketRef.current.send(JSON.stringify({ type, ...details }));
  };

  const cupState = game?.cupState;
  const players = game?.players || [];
  const self = players.find((p) => p.id === room?.playerId);
  const isHost = players[0]?.id === room?.playerId;
  const maxPlayers = (cupState?.matchType || matchType) === '2v2' ? 4 : 2;
  const cupCount = cupState?.cupCount || (matchType === '2v2' ? 5 : 3);
  const isHidingTeam = self?.team === cupState?.hidingTeam;
  const phase = cupState?.phase || 'lobby';

  const myPick = phase === 'hiding'
    ? cupState?.hiderPicks?.[room?.playerId] ?? null
    : phase === 'seeking'
      ? cupState?.seekerPicks?.[room?.playerId] ?? null
      : null;

  const teammate = players.find((p) => p.id !== room?.playerId && p.team === self?.team);
  const teammateCup = teammate
    ? (phase === 'hiding'
      ? cupState?.hiderPicks?.[teammate.id] ?? null
      : phase === 'seeking'
        ? cupState?.seekerPicks?.[teammate.id] ?? null
        : null)
    : null;

  const canPick = (phase === 'hiding' && isHidingTeam) || (phase === 'seeking' && !isHidingTeam);

  return (
    <div className="arcade-coinflip-panel">
      {!room ? (
        <>
          <p className="arcade-game-description">
            {matchType === '2v2'
              ? '2v2 uses 5 cups to keep it fair. Host chooses the number of rounds!'
              : '1v1 uses 3 cups. Host chooses the number of rounds!'}
          </p>
          <div className="arcade-coinflip-online-form">
            <label htmlFor={`cuphide-room-name-${matchType}`}>Room name (required)</label>
            <input
              id={`cuphide-room-name-${matchType}`}
              value={roomName}
              minLength={2}
              maxLength={32}
              placeholder={`${matchType} Cup Hide`}
              onChange={(e) => setRoomName(e.target.value)}
              required
            />
            <label htmlFor={`cuphide-visibility-${matchType}`}>Visibility</label>
            <select id={`cuphide-visibility-${matchType}`} value={visibility} onChange={(e) => setVisibility(e.target.value)}>
              <option value="public">Public — listed rooms</option>
              <option value="private">Private — invite code only</option>
            </select>
            <label htmlFor={`cuphide-rounds-${matchType}`}>Rounds (1–20)</label>
            <input
              id={`cuphide-rounds-${matchType}`}
              type="number"
              min="1"
              max="20"
              value={rounds}
              onChange={(e) => setRounds(e.target.value)}
            />
            <button
              type="button"
              className="arcade-button"
              onClick={() => requestRoom('create')}
              disabled={busy || !user || roomName.trim().length < 2 || !Number.isInteger(Number(rounds)) || Number(rounds) < 1 || Number(rounds) > 20}
            >
              {busy ? 'Opening room…' : `Create ${matchType} room`}
            </button>
          </div>
          <form
            className="arcade-join-room"
            onSubmit={(e) => {
              e.preventDefault();
              requestRoom('join', roomCode);
            }}
          >
            <label htmlFor={`cuphide-code-${matchType}`}>Join with a room code</label>
            <div className="arcade-game-controls">
              <input
                id={`cuphide-code-${matchType}`}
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
            <h3>Public {matchType} Cup Hide rooms</h3>
            {publicRooms.length ? (
              <ul className="arcade-directory-list">
                {publicRooms.map((publicRoom) => (
                  <li key={publicRoom.code}>
                    <div>
                      <strong>{publicRoom.name}</strong>
                      <span>
                        {publicRoom.owner} · {publicRoom.rounds || 6} rounds · {publicRoom.playerCount}/{publicRoom.maxPlayers}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="arcade-button"
                      onClick={() => requestRoom('join', publicRoom.code)}
                      disabled={busy || !user || publicRoom.playerCount >= publicRoom.maxPlayers}
                    >
                      Join
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="arcade-note">No public {matchType} rooms yet.</p>}
          </div>
        </>
      ) : (
        <>
          <div className="arcade-room-invite">
            <div>
              <span>{room.roomName} · {(cupState?.matchType || matchType).toUpperCase()} · {cupCount} CUPS</span>
              <strong>{room.code}</strong>
            </div>
            <span>{cupState?.rounds || room.rounds} rounds</span>
          </div>

          {cupState && (
            <div className="arcade-coinflip-score">
              <div>
                <span>Team 1 ({players.filter((p) => p.team === 0).map((p) => p.name).join(', ') || 'Empty'})</span>
                <strong>{cupState.teamScores?.[0] || 0}</strong>
              </div>
              <span className="arcade-coinflip-score-divider">vs</span>
              <div>
                <span>Team 2 ({players.filter((p) => p.team === 1).map((p) => p.name).join(', ') || 'Empty'})</span>
                <strong>{cupState.teamScores?.[1] || 0}</strong>
              </div>
              <small>
                {phase === 'lobby'
                  ? `${players.length}/${maxPlayers} players in lobby`
                  : `Round ${cupState.roundNumber} of ${cupState.rounds}`}
              </small>
            </div>
          )}

          {phase === 'lobby' && (
            <>
              <p className="arcade-game-message" aria-live="polite">
                {players.length < maxPlayers
                  ? `Waiting for ${maxPlayers - players.length} more player${maxPlayers - players.length > 1 ? 's' : ''}… Share code ${room.code}.`
                  : isHost
                    ? 'Everyone is here! Click Start Match when teams are ready.'
                    : 'Waiting for the host to start the match…'}
              </p>
              <div className="arcade-game-controls">
                <button
                  type="button"
                  className={self?.team === 0 ? 'arcade-button' : 'arcade-quiet-button'}
                  onClick={() => send('team', { team: 0 })}
                >
                  Join Team 1
                </button>
                <button
                  type="button"
                  className={self?.team === 1 ? 'arcade-button' : 'arcade-quiet-button'}
                  onClick={() => send('team', { team: 1 })}
                >
                  Join Team 2
                </button>
                {isHost && (
                  <button
                    type="button"
                    className="arcade-button"
                    disabled={players.length < maxPlayers}
                    onClick={() => send('cup-start')}
                  >
                    Start match
                  </button>
                )}
              </div>
            </>
          )}

          {phase !== 'lobby' && cupState && (
            <>
              <p className="arcade-game-message" aria-live="polite">
                {phase === 'hiding' && (isHidingTeam
                  ? `Your team is HIDING! Choose a cup (${cupState.hiderPickedIds.length}/${cupState.matchType === '2v2' ? 2 : 1} picked).`
                  : `Team ${cupState.hidingTeam + 1} is choosing where to hide…`)}
                {phase === 'seeking' && (!isHidingTeam
                  ? `Your team is SEEKING! Guess which cup they hid in (${cupState.seekerPickedIds.length}/${cupState.matchType === '2v2' ? 2 : 1} picked).`
                  : `Wait! Seekers are guessing where you hid…`)}
                {phase === 'reveal' && cupState.lastReveal && (
                  `Round ${cupState.lastReveal.roundNumber}: ${cupState.lastReveal.foundCount} found · ${cupState.lastReveal.hiddenCount} stayed hidden!`
                )}
                {phase === 'finished' && (
                  game?.winner === 'draw'
                    ? 'Match over — it is a draw!'
                    : `Match over — Team ${(game?.winner?.team ?? 0) + 1} wins!`
                )}
              </p>

              <CupBoard
                cupCount={cupCount}
                disabled={!self?.connected || !canPick}
                selectedCup={myPick}
                teammateCup={teammateCup}
                reveal={phase === 'reveal' || phase === 'finished' ? cupState.lastReveal : null}
                onPick={(cup) => send('cup-pick', { cup })}
              />

              {phase === 'reveal' && (
                <button type="button" className="arcade-button" onClick={() => send('cup-next')}>
                  Next round →
                </button>
              )}

              {phase === 'finished' && (
                <div className="arcade-coinflip-result">
                  <button
                    type="button"
                    className="arcade-button"
                    disabled={!self?.connected || Boolean(cupState.rematchVotes?.[room.playerId])}
                    onClick={() => send('cup-rematch')}
                  >
                    {cupState.rematchVotes?.[room.playerId] ? 'Waiting for players…' : 'Play again'}
                  </button>
                </div>
              )}
            </>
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

export default function CupHide() {
  const [mode, setMode] = useState('');

  return (
    <section className="arcade-game" aria-labelledby="cuphide-title">
      <h2 id="cuphide-title">Cup Hide</h2>
      <p className="arcade-game-description">
        Hide under a cup and try to outsmart the seekers! 1vBot and 1v1 use 3 cups; 2v2 uses 5 cups to keep it fair.
      </p>
      {!mode ? (
        <div className="arcade-mode-picker">
          <button type="button" className="arcade-mode-card" onClick={() => setMode('bot')}>
            <span aria-hidden="true">🤖</span>
            <strong>1vBot (3 cups)</strong>
            <small>Choose rounds and trade hiding &amp; seeking turns with the bot.</small>
          </button>
          <button type="button" className="arcade-mode-card" onClick={() => setMode('1v1')}>
            <span aria-hidden="true">🥤</span>
            <strong>1v1 Online (3 cups)</strong>
            <small>Hide in 1 of 3 cups against a friend.</small>
          </button>
          <button type="button" className="arcade-mode-card" onClick={() => setMode('2v2')}>
            <span aria-hidden="true">🏟️</span>
            <strong>2v2 Online (5 cups)</strong>
            <small>Team up with a partner across 5 cups.</small>
          </button>
        </div>
      ) : (
        <>
          <button type="button" className="arcade-back-button" onClick={() => setMode('')}>← Choose mode</button>
          {mode === 'bot' && <CupHideBot />}
          {mode === '1v1' && <CupHideOnline matchType="1v1" />}
          {mode === '2v2' && <CupHideOnline matchType="2v2" />}
        </>
      )}
    </section>
  );
}
