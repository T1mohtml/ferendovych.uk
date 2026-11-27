import { useEffect, useRef, useState } from 'react';
import { useArcadeProfile } from './ArcadeProfileContext.js';
import RoomChat from './RoomChat.jsx';

function getErrorMessage(error) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

export default function TicTacToeOnline({ onExit }) {
  const { user } = useArcadeProfile();
  const [roomCode, setRoomCode] = useState('');
  const [roomName, setRoomName] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [publicRooms, setPublicRooms] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [room, setRoom] = useState(null);
  const [game, setGame] = useState(null);
  const [error, setError] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const socketRef = useRef(null);
  const submittedWinRef = useRef(false);

  useEffect(() => () => socketRef.current?.close(), []);

  useEffect(() => {
    if (room) return undefined;
    let active = true;
    const loadDirectory = () => {
      Promise.all([
        fetch('/api/rooms?game=tictactoe').then((response) => response.json()),
        fetch('/api/leaderboard?game=tictactoe').then((response) => response.json()),
      ])
        .then(([roomResult, scoreResult]) => {
          if (!active) return;
          if (roomResult.error) throw new Error(roomResult.error);
          if (scoreResult.error) throw new Error(scoreResult.error);
          setPublicRooms(roomResult.rooms || []);
          setLeaderboard(scoreResult.entries || []);
        })
        .catch((requestError) => {
          if (active) setError(getErrorMessage(requestError));
        });
    };
    loadDirectory();
    const refresh = window.setInterval(loadDirectory, 15_000);
    return () => {
      active = false;
      window.clearInterval(refresh);
    };
  }, [room]);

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
        body: JSON.stringify({
          action,
          code,
          game: 'tictactoe',
          roomName,
          visibility,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not open that room.');

      const playerRoom = {
        code: result.code,
        token: result.token,
        mark: result.mark,
        roomName: result.roomName,
        visibility: result.visibility,
      };
      submittedWinRef.current = false;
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

  const requestRematch = () => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      setError('Reconnect before requesting a rematch.');
      return;
    }
    socket.send(JSON.stringify({ type: 'rematch' }));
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

  useEffect(() => {
    if (game?.status !== 'finished') {
      submittedWinRef.current = false;
      return;
    }
    if (
      !user
      || !room
      || game.winner !== room.mark
      || submittedWinRef.current
    ) return;
    submittedWinRef.current = true;
    fetch('/api/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ game: 'tictactoe', score: 1 }),
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not save your win.');
      })
      .catch((requestError) => setError(getErrorMessage(requestError)));
  }, [game?.status, game?.winner, room, user]);

  let status = 'Connecting to the room…';
  if (game?.status === 'waiting') {
    status = 'Waiting for a friend to join. Share your invite code.';
  } else if (game?.status === 'finished') {
    const ownVote = game.rematchVotes?.[room.mark];
    const friendVote = game.rematchVotes?.[room.mark === 'X' ? 'O' : 'X'];
    status = ownVote
      ? 'Waiting for your friend to choose Play again…'
      : friendVote
        ? 'Your friend wants another round. Choose Play again to restart together.'
        : game.winner
          ? game.winner === room.mark ? 'You win! Nice one.' : `${game.names?.[game.winner] || 'Your friend'} takes this round.`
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
          <p className="arcade-game-description">Live turns, a shareable room code, and player names from your arcade profile.</p>
        </div>
        <span className="arcade-game-tag">online</span>
      </div>

      {!room ? (
        <>
          <label className="arcade-room-bots" htmlFor="tictactoe-room-name">
            Room name (required)
            <input
              id="tictactoe-room-name"
              value={roomName}
              onChange={(event) => setRoomName(event.target.value)}
              minLength={2}
              maxLength={32}
              placeholder="Tic-tac-toe room"
              required
            />
          </label>
          <label className="arcade-room-bots" htmlFor="tictactoe-room-visibility">
            Visibility
            <select
              id="tictactoe-room-visibility"
              value={visibility}
              onChange={(event) => setVisibility(event.target.value)}
            >
              <option value="public">Public — anyone can join</option>
              <option value="private">Private — invite code only</option>
            </select>
          </label>
          <div className="arcade-online-controls">
            <button
              type="button"
              className="arcade-button"
              onClick={() => requestRoom('create')}
              disabled={busy || !user || roomName.trim().length < 2}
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
                <button type="submit" className="arcade-button" disabled={busy || !user || roomCode.length !== 7}>
                  Join room
                </button>
              </div>
              {!user && <p className="arcade-note">Choose a player name above before playing online.</p>}
              <div className="arcade-directory-section">
                <h3>Public Tic-tac-toe rooms</h3>
                {publicRooms.length ? (
                  <ul className="arcade-directory-list">
                    {publicRooms.map((publicRoom) => (
                      <li key={publicRoom.code}>
                        <div>
                          <strong>{publicRoom.name}</strong>
                          <span>{publicRoom.owner} · {publicRoom.playerCount}/2 players</span>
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
              <div className="arcade-directory-section">
                <h3>All-time wins</h3>
                {leaderboard.length ? (
                  <ol className="arcade-room-standings">
                    {leaderboard.slice(0, 10).map((entry, index) => (
                      <li key={entry.profileId}>
                        <span>{index + 1}. {entry.username}</span>
                        <strong>{entry.score} wins</strong>
                      </li>
                    ))}
                  </ol>
                ) : <p className="arcade-note">No wins recorded yet.</p>}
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
              <span>{room.roomName} · {room.visibility === 'public' ? 'PUBLIC ROOM' : 'PRIVATE INVITE'}</span>
              <strong>{room.code}</strong>
            </div>
            <button type="button" className="arcade-quiet-button" onClick={copyInviteCode}>Copy code</button>
          </div>
          {copyMessage && <p className="arcade-note" aria-live="polite">{copyMessage}</p>}
          <p className="arcade-game-message" aria-live="polite">{status}</p>
          <div className="arcade-online-meta">
            You are <strong>{room.mark} · {game?.names?.[room.mark] || user?.username}</strong>
            {game && <span>{game.names?.[room.mark === 'X' ? 'O' : 'X'] || 'Opponent'}: {game.connected[room.mark === 'X' ? 'O' : 'X'] ? 'connected' : 'not connected'}</span>}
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
          {game?.status === 'finished' && (
            <button
              type="button"
              className="arcade-button"
              onClick={requestRematch}
              disabled={!game.connected?.[room.mark] || Boolean(game.rematchVotes?.[room.mark])}
            >
              {game.rematchVotes?.[room.mark] ? 'Waiting for friend…' : 'Play again'}
            </button>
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
      {room && (
        <RoomChat
          socketRef={socketRef}
          messages={game?.chatMessages}
          connected={Boolean(game?.connected?.[room.mark])}
        />
      )}
    </section>
  );
}
