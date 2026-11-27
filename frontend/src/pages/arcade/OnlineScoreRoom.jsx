import { useEffect, useRef, useState } from 'react';

function getErrorMessage(error) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

export default function OnlineScoreRoom({
  game,
  score = 0,
  progress = 0,
  finished = false,
  allowBots = false,
}) {
  const [expanded, setExpanded] = useState(false);
  const [roomCode, setRoomCode] = useState('');
  const [room, setRoom] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [botCount, setBotCount] = useState(2);
  const [error, setError] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const socketRef = useRef(null);
  const scoreRef = useRef({ score, progress, finished });

  scoreRef.current = { score, progress, finished };

  useEffect(() => () => socketRef.current?.close(), []);

  const connectToRoom = (playerRoom) => {
    socketRef.current?.close();
    const url = new URL('/api/multiplayer', window.location.href);
    url.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    url.searchParams.set('game', playerRoom.game);
    url.searchParams.set('code', playerRoom.code);
    url.searchParams.set('token', playerRoom.token);

    const socket = new WebSocket(url);
    socketRef.current = socket;
    socket.addEventListener('open', () => {
      if (socketRef.current === socket) {
        socket.send(JSON.stringify({ type: 'score', ...scoreRef.current }));
      }
    });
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
        setSnapshot(message);
        setError('');
      } else if (message.type === 'error') {
        setError(message.message);
      }
    });
    socket.addEventListener('error', () => {
      if (socketRef.current === socket) {
        setError('Could not connect to the room. Check the connection and try again.');
      }
    });
    socket.addEventListener('close', () => {
      if (socketRef.current === socket) {
        setSnapshot((current) => current
          ? {
            ...current,
            players: current.players.map((player) => (
              player.id === playerRoom.playerId ? { ...player, connected: false } : player
            )),
          }
          : current);
      }
    });
  };

  useEffect(() => {
    const socket = socketRef.current;
    if (room && socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'score', ...scoreRef.current }));
    }
  }, [finished, progress, room, score]);

  const requestRoom = async (action, code = '') => {
    setBusy(true);
    setError('');

    try {
      const response = await fetch('/api/multiplayer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          game,
          code,
          botCount: action === 'create' && allowBots ? botCount : 0,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not open that room.');

      const playerRoom = {
        code: result.code,
        token: result.token,
        playerId: result.playerId,
        game: result.game,
      };
      setRoom(playerRoom);
      setSnapshot(null);
      connectToRoom(playerRoom);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const copyInviteCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopyMessage('Copied!');
    } catch {
      setCopyMessage('Copy is unavailable here. Select the code to share it.');
    }
  };

  const leaveRoom = () => {
    const socket = socketRef.current;
    socketRef.current = null;
    socket?.close();
    setRoom(null);
    setSnapshot(null);
    setError('');
    setCopyMessage('');
  };

  const reconnect = () => {
    if (!room) return;
    setError('');
    connectToRoom(room);
  };

  const players = [...(snapshot?.players || [])].sort(
    (first, second) => second.score - first.score || second.progress - first.progress,
  );
  const myPlayer = players.find((player) => player.id === room?.playerId);

  return (
    <section className="arcade-online-room" aria-label="Online score room">
      <button
        type="button"
        className="arcade-quiet-button"
        aria-expanded={expanded}
        onClick={() => setExpanded((current) => !current)}
      >
        {room ? `Live room · ${room.code}` : 'Play online with friends'}
      </button>
      {expanded && (
        <div className="arcade-online-room-panel">
          {!room ? (
            <>
              <p className="arcade-game-description">
                Compare live scores. Everyone plays on their own device.
                {allowBots ? ' Rooms support up to 10 players and bots combined.' : ''}
              </p>
              {allowBots && (
                <label className="arcade-room-bots" htmlFor={`${game}-room-bots`}>
                  Add bots
                  <select
                    id={`${game}-room-bots`}
                    value={botCount}
                    onChange={(event) => setBotCount(Number(event.target.value))}
                  >
                    {Array.from({ length: 10 }, (_, count) => (
                      <option key={count} value={count}>{count}</option>
                    ))}
                  </select>
                </label>
              )}
              <div className="arcade-online-controls">
                <button
                  type="button"
                  className="arcade-button"
                  onClick={() => requestRoom('create')}
                  disabled={busy}
                >
                  {busy ? 'Opening room…' : 'Create invite room'}
                </button>
                <form
                  className="arcade-join-room"
                  onSubmit={(event) => {
                    event.preventDefault();
                    requestRoom('join', roomCode);
                  }}
                >
                  <label htmlFor={`${game}-room-code`}>Or join with a code</label>
                  <div className="arcade-game-controls">
                    <input
                      id={`${game}-room-code`}
                      value={roomCode}
                      onChange={(event) => setRoomCode(event.target.value.toUpperCase())}
                      maxLength={7}
                      autoComplete="off"
                      spellCheck="false"
                      required
                    />
                    <button
                      type="submit"
                      className="arcade-button"
                      disabled={busy || roomCode.length !== 7}
                    >
                      Join room
                    </button>
                  </div>
                </form>
              </div>
            </>
          ) : (
            <>
              <div className="arcade-room-invite">
                <div>
                  <span>YOUR INVITE CODE</span>
                  <strong>{room.code}</strong>
                </div>
                <button type="button" className="arcade-quiet-button" onClick={copyInviteCode}>
                  Copy code
                </button>
              </div>
              {copyMessage && <p className="arcade-note" aria-live="polite">{copyMessage}</p>}
              <p className="arcade-game-message" aria-live="polite">
                {myPlayer?.connected
                  ? `${players.filter((player) => player.connected).length} connected · ${players.length} in room`
                  : 'Connecting to the room…'}
              </p>
              <ol className="arcade-room-standings" aria-label="Live standings">
                {players.map((player) => (
                  <li key={player.id} className={player.id === room.playerId ? 'is-self' : ''}>
                    <span>
                      {player.name}{player.bot ? ' · bot' : player.id === room.playerId ? ' · you' : ''}
                      {!player.connected && !player.bot ? ' · disconnected' : ''}
                    </span>
                    <strong>{Math.floor(player.score).toLocaleString()}</strong>
                  </li>
                ))}
              </ol>
              {(!snapshot || !myPlayer?.connected) && (
                <button type="button" className="arcade-button" onClick={reconnect}>
                  Reconnect
                </button>
              )}
              <button type="button" className="arcade-quiet-button" onClick={leaveRoom}>
                Leave room
              </button>
            </>
          )}
          {error && <p className="arcade-error" role="alert">{error}</p>}
        </div>
      )}
    </section>
  );
}
