import { useEffect, useRef, useState } from 'react';
import { useArcadeProfile } from './ArcadeProfileContext.js';
import RoomChat from './RoomChat.jsx';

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
  const [roomName, setRoomName] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [room, setRoom] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [publicRooms, setPublicRooms] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [botCount, setBotCount] = useState(2);
  const [teamMode, setTeamMode] = useState(false);
  const [teamCount, setTeamCount] = useState(2);
  const [error, setError] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const socketRef = useRef(null);
  const scoreRef = useRef({ score, progress, finished });
  const submittedRef = useRef(false);
  const { user } = useArcadeProfile();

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

  useEffect(() => {
    if (!expanded || room) return undefined;
    let active = true;
    const loadDirectory = () => {
      Promise.all([
        fetch(`/api/rooms?game=${encodeURIComponent(game)}`).then((response) => response.json()),
        fetch(`/api/leaderboard?game=${encodeURIComponent(game)}`).then((response) => response.json()),
      ])
        .then(([roomResult, leaderboardResult]) => {
          if (!active) return;
          if (roomResult.error) throw new Error(roomResult.error);
          if (leaderboardResult.error) throw new Error(leaderboardResult.error);
          setPublicRooms(roomResult.rooms || []);
          setLeaderboard(leaderboardResult.entries || []);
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
  }, [expanded, game, room]);

  useEffect(() => {
    if (!finished) {
      submittedRef.current = false;
      return;
    }
    if (!user || submittedRef.current) return;
    submittedRef.current = true;
    fetch('/api/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ game, score }),
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not save your score.');
      })
      .catch((requestError) => setError(getErrorMessage(requestError)));
  }, [finished, game, score, user]);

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
          roomName,
          visibility,
          botCount: action === 'create' && allowBots ? botCount : 0,
          mode: action === 'create' && teamMode ? 'teams' : 'ffa',
          teamCount: action === 'create' && teamMode ? teamCount : 0,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not open that room.');

      const playerRoom = {
        code: result.code,
        token: result.token,
        playerId: result.playerId,
        game: result.game,
        roomName: result.roomName,
        visibility: result.visibility,
        mode: result.mode || 'ffa',
        teamCount: result.teamCount || 0,
        team: result.team ?? null,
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

  const chooseTeam = (team) => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      setError('Reconnect before changing teams.');
      return;
    }
    socket.send(JSON.stringify({ type: 'team', team }));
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
        {room ? `${room.roomName || 'Live room'} · ${room.code}` : 'Play online with friends'}
      </button>
      {expanded && (
        <div className="arcade-online-room-panel">
          {!room ? (
            <>
              <p className="arcade-game-description">
                Choose free-for-all or teams, then compare live scores. Everyone plays on their own device.
                {allowBots ? ' Rooms support up to 10 players and bots combined.' : ''}
              </p>
              <label className="arcade-room-bots" htmlFor={`${game}-room-name`}>
                Room name (required)
                <input
                  id={`${game}-room-name`}
                  value={roomName}
                  onChange={(event) => setRoomName(event.target.value)}
                  minLength={2}
                  maxLength={32}
                  placeholder={`${game} room`}
                  required
                />
              </label>
              <label className="arcade-room-bots" htmlFor={`${game}-room-visibility`}>
                Room visibility
                <select
                  id={`${game}-room-visibility`}
                  value={visibility}
                  onChange={(event) => setVisibility(event.target.value)}
                >
                  <option value="public">Public — listed for anyone to join</option>
                  <option value="private">Private — invite code only</option>
                </select>
              </label>
              <label className="arcade-room-bots" htmlFor={`${game}-room-format`}>
                Match format
                <select
                  id={`${game}-room-format`}
                  value={teamMode ? 'teams' : 'ffa'}
                  onChange={(event) => setTeamMode(event.target.value === 'teams')}
                >
                  <option value="ffa">Free-for-all</option>
                  <option value="teams">Teams</option>
                </select>
              </label>
              {teamMode && (
                <label className="arcade-room-bots" htmlFor={`${game}-room-team-count`}>
                  Number of teams
                  <select
                    id={`${game}-room-team-count`}
                    value={teamCount}
                    onChange={(event) => setTeamCount(Number(event.target.value))}
                  >
                    {Array.from({ length: 9 }, (_, index) => (
                      <option key={index + 2} value={index + 2}>{index + 2}</option>
                    ))}
                  </select>
                </label>
              )}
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
                      disabled={busy || !user || roomCode.length !== 7}
                    >
                      Join room
                    </button>
                  </div>
                </form>
              </div>
              {!user && <p className="arcade-note">Choose a player name above before joining online.</p>}
              <div className="arcade-directory-section">
                <h3>Public rooms</h3>
                {publicRooms.length ? (
                  <ul className="arcade-directory-list">
                    {publicRooms.map((publicRoom) => (
                      <li key={publicRoom.code}>
                        <div>
                          <strong>{publicRoom.name}</strong>
                          <span>{publicRoom.owner} · {publicRoom.onlineCount ?? publicRoom.playerCount}/{publicRoom.maxPlayers} online · {publicRoom.mode === 'teams' ? `${publicRoom.teamCount} teams` : 'Free-for-all'}</span>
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
                ) : (
                  <p className="arcade-note">No public rooms yet. Create one and it will appear here.</p>
                )}
              </div>
              <div className="arcade-directory-section">
                <h3>All-time leaderboard</h3>
                {leaderboard.length ? (
                  <ol className="arcade-room-standings">
                    {leaderboard.slice(0, 10).map((entry, index) => (
                      <li key={entry.profileId}>
                        <span>{index + 1}. {entry.username}</span>
                        <strong>{entry.score.toLocaleString()}</strong>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="arcade-note">No scores posted yet. Finish a run to set the first record.</p>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="arcade-room-invite">
                <div>
                  <span>{room.roomName} · {room.visibility === 'public' ? 'PUBLIC ROOM' : 'PRIVATE INVITE'}</span>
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
              {room.mode === 'teams' && (
                <>
                  <label className="arcade-room-bots" htmlFor={`${game}-my-team`}>
                    Your team
                    <select
                      id={`${game}-my-team`}
                      value={myPlayer?.team ?? room.team ?? 0}
                      onChange={(event) => chooseTeam(Number(event.target.value))}
                      disabled={!myPlayer?.connected}
                    >
                      {Array.from({ length: room.teamCount }, (_, team) => (
                        <option key={team} value={team}>Team {team + 1}</option>
                      ))}
                    </select>
                  </label>
                  <ol className="arcade-room-standings" aria-label="Team scores">
                    {(snapshot?.teamScores || Array(room.teamCount).fill(0)).map((teamScore, team) => (
                      <li key={team}><span>Team {team + 1}</span><strong>{Math.floor(teamScore).toLocaleString()}</strong></li>
                    ))}
                  </ol>
                </>
              )}
              <ol className="arcade-room-standings" aria-label="Live standings">
                {players.map((player) => (
                  <li key={player.id} className={player.id === room.playerId ? 'is-self' : ''}>
                    <span>
                      {player.name}{player.bot ? ' · bot' : player.id === room.playerId ? ' · you' : ''}
                      {player.team !== null ? ` · Team ${player.team + 1}` : ''}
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
          {room && (
            <RoomChat
              socketRef={socketRef}
              messages={snapshot?.chatMessages}
              connected={Boolean(myPlayer?.connected)}
            />
          )}
        </div>
      )}
    </section>
  );
}
