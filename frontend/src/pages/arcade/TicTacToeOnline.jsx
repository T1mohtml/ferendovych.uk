import { useEffect, useRef, useState } from 'react';

function getErrorMessage(error) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

export default function TicTacToeOnline({ onExit }) {
  const [roomCode, setRoomCode] = useState('');
  const [room, setRoom] = useState(null);
  const [game, setGame] = useState(null);
  const [error, setError] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const socketRef = useRef(null);

  useEffect(() => () => socketRef.current?.close(), []);

  const connectToRoom = (playerRoom) => {
    socketRef.current?.close();
    const url = new URL('/api/multiplayer', window.location.href);
    url.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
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
      if (socketRef.current !== socket) return;
      setError('Could not connect to the room. Check the connection and try again.');
    });
    socket.addEventListener('close', () => {
      if (socketRef.current !== socket) return;
      setGame((current) => current
        ? { ...current, connected: { ...current.connected, [playerRoom.mark]: false } }
        : current);
    });
  };

  const requestRoom = async (action, code = '') => {
    setBusy(true);
    setError('');
    setGame(null);

    try {
      const response = await fetch('/api/multiplayer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, code }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not open that room.');

      const playerRoom = { code: result.code, token: result.token, mark: result.mark };
      setRoom(playerRoom);
      connectToRoom(playerRoom);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const playSquare = (index) => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      setError('You are disconnected. Reconnect before making a move.');
      return;
    }

    socket.send(JSON.stringify({ type: 'move', index }));
  };

  const copyInviteCode = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopyMessage('Copied!');
    } catch {
      setCopyMessage('Copy is unavailable here. Select the code to share it.');
    }
  };

  const reconnect = () => {
    if (!room) return;
    setError('');
    connectToRoom(room);
  };

  const leaveRoom = () => {
    const socket = socketRef.current;
    socketRef.current = null;
    socket?.close();
    setRoom(null);
    setGame(null);
    setError('');
    onExit();
  };

  let status = 'Connecting to the room…';
  if (game?.status === 'waiting') {
    status = 'Waiting for a friend to join. Share your invite code.';
  } else if (game?.status === 'finished') {
    status = game.winner
      ? game.winner === room.mark ? 'You win! Nice one.' : 'Your friend takes this round.'
      : 'A perfectly annoying draw.';
  } else if (game?.status === 'playing') {
    const otherMark = room.mark === 'X' ? 'O' : 'X';
    if (!game.connected[room.mark]) {
      status = 'You are disconnected. Reconnect to continue.';
    } else if (!game.connected[otherMark]) {
      status = 'Waiting for your friend to reconnect…';
    } else {
      status = game.turn === room.mark ? 'Your move.' : 'Your friend is thinking…';
    }
  }

  const canPlay = game?.status === 'playing'
    && game.turn === room?.mark
    && game.connected[room?.mark]
    && game.connected[room.mark === 'X' ? 'O' : 'X'];

  return (
    <section className="arcade-game" aria-labelledby="tic-tac-toe-online-title">
      <div className="arcade-game-heading">
        <div>
          <h2 id="tic-tac-toe-online-title">Tic-tac-toe: invite a friend</h2>
          <p className="arcade-game-description">A private room, live moves, no account needed.</p>
        </div>
        <span className="arcade-game-tag">online</span>
      </div>

      {!room ? (
        <>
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
              <label htmlFor="arcade-room-code">Or join with a code</label>
              <div className="arcade-game-controls">
                <input
                  id="arcade-room-code"
                  value={roomCode}
                  onChange={(event) => setRoomCode(event.target.value.toUpperCase())}
                  maxLength={7}
                  autoComplete="off"
                  spellCheck="false"
                  aria-describedby="arcade-room-code-hint"
                  required
                />
                <button type="submit" className="arcade-button" disabled={busy || roomCode.length !== 7}>
                  Join room
                </button>
              </div>
              <small id="arcade-room-code-hint">Seven characters, not case-sensitive.</small>
            </form>
          </div>
          {error && <p className="arcade-error" role="alert">{error}</p>}
          <button type="button" className="arcade-quiet-button" onClick={onExit}>Back to modes</button>
        </>
      ) : (
        <>
          <div className="arcade-room-invite">
            <div>
              <span>YOUR INVITE CODE</span>
              <strong>{room.code}</strong>
            </div>
            <button type="button" className="arcade-quiet-button" onClick={copyInviteCode}>Copy code</button>
          </div>
          {copyMessage && <p className="arcade-note" aria-live="polite">{copyMessage}</p>}
          <p className="arcade-game-message" aria-live="polite">{status}</p>
          <div className="arcade-online-meta">
            You are <strong>{room.mark}</strong>
            {game && <span>Friend: {game.connected[room.mark === 'X' ? 'O' : 'X'] ? 'connected' : 'not connected'}</span>}
          </div>
          {game && (
            <div className="arcade-board" aria-label="Tic-tac-toe board">
              {game.board.map((square, index) => (
                <button
                  key={index}
                  type="button"
                  className={`arcade-square${square ? ` is-${square.toLowerCase()}` : ''}`}
                  onClick={() => playSquare(index)}
                  aria-label={`Square ${index + 1}${square ? `: ${square}` : ''}`}
                  disabled={!canPlay || Boolean(square)}
                >
                  {square}
                </button>
              ))}
            </div>
          )}
          {error && <p className="arcade-error" role="alert">{error}</p>}
          <div className="arcade-game-controls">
            {(!game || !game.connected[room.mark]) && (
              <button type="button" className="arcade-button" onClick={reconnect}>Reconnect</button>
            )}
            <button type="button" className="arcade-quiet-button" onClick={leaveRoom}>Back to modes</button>
          </div>
        </>
      )}
    </section>
  );
}
