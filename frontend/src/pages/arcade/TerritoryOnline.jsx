import { useEffect, useRef, useState } from 'react';
import { useArcadeProfile } from './ArcadeProfileContext.js';
import RoomChat from './RoomChat.jsx';

const DIRECTIONS = {
  ArrowUp: { x: 0, y: -1 },
  w: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  s: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  a: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  d: { x: 1, y: 0 },
};
const TERRITORY_COLORS = ['#7df0c2', '#ff7890', '#7db6ff', '#ffd166', '#d79aff', '#ff9f5a', '#61e5e8', '#c4e86b', '#f28bd1', '#a8a6ff'];
const MIN_TERRITORY_DIMENSION = 100;
const MAX_TERRITORY_DIMENSION = 500;

function getErrorMessage(error) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function territoryColor(player, index) {
  return TERRITORY_COLORS[player?.team ?? index % TERRITORY_COLORS.length];
}

export default function TerritoryOnline({ onBack }) {
  const { user } = useArcadeProfile();
  const [roomCode, setRoomCode] = useState('');
  const [roomName, setRoomName] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [mode, setMode] = useState('ffa');
  const [mapWidth, setMapWidth] = useState('500');
  const [mapHeight, setMapHeight] = useState('500');
  const [teamCount, setTeamCount] = useState(2);
  const [botCount, setBotCount] = useState(2);
  const [room, setRoom] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [publicRooms, setPublicRooms] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copyMessage, setCopyMessage] = useState('');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const canvasRef = useRef(null);
  const socketRef = useRef(null);
  const ownersRef = useRef(null);
  const snapshotRef = useRef(snapshot);
  const directionRef = useRef({ x: 1, y: 0 });
  const draggingRef = useRef(null);
  const submittedBestRef = useRef(0);
  const validMapDimensions = [mapWidth, mapHeight].every((dimension) => (
    Number.isInteger(Number(dimension))
    && Number(dimension) >= MIN_TERRITORY_DIMENSION
    && Number(dimension) <= MAX_TERRITORY_DIMENSION
  ));

  snapshotRef.current = snapshot;

  useEffect(() => {
    if (room) return undefined;
    let active = true;
    const loadDirectory = () => {
      Promise.all([
        fetch('/api/rooms?game=territory').then((response) => response.json()),
        fetch('/api/leaderboard?game=territory').then((response) => response.json()),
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
    url.searchParams.set('game', 'territory');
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
        const territory = message.territory;
        if (territory?.owners) {
          ownersRef.current = Int8Array.from(territory.owners);
        } else if (territory?.delta && ownersRef.current) {
          territory.delta.forEach(([index, owner]) => { ownersRef.current[index] = owner; });
        }
        setSnapshot(message);
        setError('');
      } else if (message.type === 'error') {
        setError(message.message);
      }
    });
    socket.addEventListener('error', () => {
      if (socketRef.current === socket) setError('Could not connect to the room. Check the connection and try again.');
    });
    socket.addEventListener('close', () => {
      if (socketRef.current === socket) setError('Connection lost. Reconnect to keep playing.');
    });
  };

  useEffect(() => () => socketRef.current?.close(), []);

  useEffect(() => {
    if (!room) return undefined;
    const onKeyDown = (event) => {
      if (
        event.target instanceof HTMLElement
        && event.target.closest('input, textarea, select, [contenteditable="true"]')
      ) return;
      const direction = DIRECTIONS[event.key] || DIRECTIONS[event.key.toLowerCase()];
      if (!direction) return;
      event.preventDefault();
      const current = directionRef.current;
      const player = snapshotRef.current?.players.find((entry) => entry.id === room.playerId);
      if (
        player?.territoryTrail?.length
        && direction.x === -current.x
        && direction.y === -current.y
      ) return;
      directionRef.current = direction;
    };
    window.addEventListener('keydown', onKeyDown);
    const timer = window.setInterval(() => {
      if (socketRef.current?.readyState === WebSocket.OPEN) {
        socketRef.current.send(JSON.stringify({
          type: 'territory-move',
          direction: directionRef.current,
        }));
      }
    }, 160);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearInterval(timer);
    };
  }, [room]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const map = snapshot?.territory;
    if (!canvas || !map || !ownersRef.current) return undefined;
    const context = canvas.getContext('2d');
    if (!context) return undefined;
    const worldCanvas = document.createElement('canvas');
    worldCanvas.width = map.width;
    worldCanvas.height = map.height;
    const worldContext = worldCanvas.getContext('2d');
    if (!worldContext) return undefined;
    const worldImage = worldContext.createImageData(map.width, map.height);
    const background = [17, 29, 26];
    const draw = () => {
      const bounds = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      canvas.width = Math.round(bounds.width * ratio);
      canvas.height = Math.round(bounds.height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.fillStyle = '#091211';
      context.fillRect(0, 0, bounds.width, bounds.height);
      const cell = Math.min(bounds.width / map.width, bounds.height / map.height) * zoom;
      const left = (bounds.width - map.width * cell) / 2 + pan.x;
      const top = (bounds.height - map.height * cell) / 2 + pan.y;
      const players = snapshot.players;
      const owners = ownersRef.current;
      const palette = players.map((player, index) => {
        const color = territoryColor(player, index);
        const value = Number.parseInt(color.slice(1), 16);
        return [
          (value >> 16) & 255,
          (value >> 8) & 255,
          value & 255,
        ];
      });
      for (let index = 0; index < owners.length; index += 1) {
        const owner = owners[index];
        const color = owner < 0 ? background : palette[owner] || background;
        const blend = owner < 0 ? 1 : 0.64;
        const offset = index * 4;
        worldImage.data[offset] = Math.round(background[0] + (color[0] - background[0]) * blend);
        worldImage.data[offset + 1] = Math.round(background[1] + (color[1] - background[1]) * blend);
        worldImage.data[offset + 2] = Math.round(background[2] + (color[2] - background[2]) * blend);
        worldImage.data[offset + 3] = 255;
      }
      worldContext.putImageData(worldImage, 0, 0);
      context.imageSmoothingEnabled = false;
      context.drawImage(worldCanvas, left, top, map.width * cell, map.height * cell);
      context.imageSmoothingEnabled = true;
      players.forEach((player, index) => {
        const color = territoryColor(player, index);
        for (const trail of player.territoryTrail || []) {
          context.fillStyle = color;
          context.globalAlpha = 0.9;
          context.fillRect(left + trail.x * cell, top + trail.y * cell, cell, cell);
        }
        if (!Number.isInteger(player.territoryX)) return;
        const playerX = left + (player.territoryX + 0.5) * cell;
        const playerY = top + (player.territoryY + 0.5) * cell;
        const radius = Math.max(4.5, Math.min(8, cell * 0.8));
        context.beginPath();
        context.fillStyle = '#07100f';
        context.arc(playerX, playerY, radius + 2, 0, Math.PI * 2);
        context.fill();
        context.beginPath();
        context.fillStyle = color;
        context.strokeStyle = '#fff';
        context.lineWidth = 1.5;
        context.arc(playerX, playerY, radius, 0, Math.PI * 2);
        context.fill();
        context.stroke();
        if (cell >= 2.5 && zoom >= 1.2) {
          context.fillStyle = '#07100f';
          context.font = 'bold 9px sans-serif';
          context.textAlign = 'center';
          context.textBaseline = 'middle';
          context.fillText(String(index + 1), playerX, playerY);
        }
      });
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [snapshot, zoom, pan]);

  const requestRoom = async (action, code = '') => {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/multiplayer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          game: 'territory',
          code,
          botCount: action === 'create' ? botCount : 0,
          mode,
          teamCount: mode === 'teams' ? teamCount : 0,
          mapWidth: Number(mapWidth),
          mapHeight: Number(mapHeight),
          roomName,
          visibility,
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
        mode: result.mode || mode,
        teamCount: result.teamCount || 0,
        team: result.team ?? null,
      };
      directionRef.current = { x: 1, y: 0 };
      submittedBestRef.current = 0;
      setRoom(playerRoom);
      setSnapshot(null);
      ownersRef.current = null;
      connectToRoom(playerRoom);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setBusy(false);
    }
  };

  const leaveRoom = () => {
    socketRef.current?.close();
    socketRef.current = null;
    setRoom(null);
    setSnapshot(null);
    ownersRef.current = null;
    setError('');
    setCopyMessage('');
  };

  const setDirection = (direction) => {
    const player = snapshot?.players.find((entry) => entry.id === room?.playerId);
    const current = directionRef.current;
    if (
      player?.territoryTrail?.length
      && direction.x === -current.x
      && direction.y === -current.y
    ) return;
    directionRef.current = direction;
  };

  const chooseTeam = (team) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'team', team }));
    }
  };

  const myPlayer = snapshot?.players.find((player) => player.id === room?.playerId);
  const standings = [...(snapshot?.players || [])].sort((first, second) => second.score - first.score);

  useEffect(() => {
    if (!user || !myPlayer || myPlayer.score <= submittedBestRef.current) return;
    submittedBestRef.current = myPlayer.score;
    fetch('/api/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ game: 'territory', score: myPlayer.score }),
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not save your score.');
      })
      .catch((requestError) => setError(getErrorMessage(requestError)));
  }, [myPlayer, user]);

  if (!room) {
    return (
      <section className="arcade-online-room-panel arcade-territory-online" aria-label="Territory Loop online rooms">
        <h3>Territory Loop · choose an online map</h3>
        <p className="arcade-game-description">
          Claim space, close loops through rival land, and cut exposed trails. Teammates&apos; territory stays protected.
        </p>
        <div className="arcade-territory-options">
          <label htmlFor="territory-online-room-name">Room name (required)</label>
          <input
            id="territory-online-room-name"
            value={roomName}
            onChange={(event) => setRoomName(event.target.value)}
            minLength={2}
            maxLength={32}
            placeholder="Late night lobby"
            required
          />
          <label htmlFor="territory-online-visibility">Visibility</label>
          <select
            id="territory-online-visibility"
            value={visibility}
            onChange={(event) => setVisibility(event.target.value)}
          >
            <option value="public">Public — anyone can join</option>
            <option value="private">Private — invite code only</option>
          </select>
          <label htmlFor="territory-online-mode">Match format</label>
          <select id="territory-online-mode" value={mode} onChange={(event) => setMode(event.target.value)}>
            <option value="ffa">Free-for-all</option>
            <option value="teams">Teams</option>
          </select>
          <label htmlFor="territory-online-map-width">Map width (100–500)</label>
          <input
            id="territory-online-map-width"
            type="number"
            min={MIN_TERRITORY_DIMENSION}
            max={MAX_TERRITORY_DIMENSION}
            step="1"
            value={mapWidth}
            onChange={(event) => setMapWidth(event.target.value)}
          />
          <label htmlFor="territory-online-map-height">Map height (100–500)</label>
          <input
            id="territory-online-map-height"
            type="number"
            min={MIN_TERRITORY_DIMENSION}
            max={MAX_TERRITORY_DIMENSION}
            step="1"
            value={mapHeight}
            onChange={(event) => setMapHeight(event.target.value)}
          />
          <p className="arcade-note arcade-territory-size-note">
            Pick the dimensions for the room you create. Everyone who joins shares that same map.
          </p>
          {mode === 'teams' && (
            <>
              <label htmlFor="territory-online-teams">Number of teams</label>
              <select
                id="territory-online-teams"
                value={teamCount}
                onChange={(event) => setTeamCount(Number(event.target.value))}
              >
                {Array.from({ length: 9 }, (_, index) => (
                  <option key={index + 2} value={index + 2}>{index + 2}</option>
                ))}
              </select>
            </>
          )}
          <label htmlFor="territory-online-bots">Bots</label>
          <select
            id="territory-online-bots"
            value={botCount}
            onChange={(event) => setBotCount(Number(event.target.value))}
          >
            {Array.from({ length: 10 }, (_, count) => (
              <option key={count} value={count}>{count}</option>
            ))}
          </select>
        </div>
        <div className="arcade-online-controls">
          <button
            type="button"
            className="arcade-button"
            onClick={() => requestRoom('create')}
            disabled={busy || !user || roomName.trim().length < 2 || !validMapDimensions}
          >
            {busy ? 'Opening room…' : 'Create room'}
          </button>
          {!user && <p className="arcade-note">Choose a player name above before playing online.</p>}
          <form
            className="arcade-join-room"
            onSubmit={(event) => {
              event.preventDefault();
              requestRoom('join', roomCode);
            }}
          >
            <label htmlFor="territory-online-code">Join with a room code</label>
            <div className="arcade-game-controls">
              <input
                id="territory-online-code"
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
        </div>
        <div className="arcade-directory-section">
          <h3>Public rooms</h3>
          {publicRooms.length ? (
            <ul className="arcade-directory-list">
              {publicRooms.map((publicRoom) => (
                <li key={publicRoom.code}>
                  <div>
                    <strong>{publicRoom.name}</strong>
                    <span>
                      {publicRoom.owner} · {publicRoom.playerCount}/{publicRoom.maxPlayers} players
                      {publicRoom.mapWidth && publicRoom.mapHeight
                        ? ` · ${publicRoom.mapWidth} × ${publicRoom.mapHeight}`
                        : ''}
                      {' · '}{publicRoom.mode === 'teams' ? `${publicRoom.teamCount} teams` : 'Free-for-all'}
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
          ) : <p className="arcade-note">No public rooms yet.</p>}
        </div>
        <div className="arcade-directory-section">
          <h3>All-time Territory leaderboard</h3>
          {leaderboard.length ? (
            <ol className="arcade-room-standings">
              {leaderboard.slice(0, 10).map((entry, index) => (
                <li key={entry.profileId}>
                  <span>{index + 1}. {entry.username}</span>
                  <strong>{entry.score.toLocaleString()}</strong>
                </li>
              ))}
            </ol>
          ) : <p className="arcade-note">No scores posted yet.</p>}
        </div>
        {error && <p className="arcade-error" role="alert">{error}</p>}
        <button type="button" className="arcade-quiet-button" onClick={onBack}>Back to modes</button>
      </section>
    );
  }

  return (
    <section className="arcade-territory-online" aria-label="Shared Territory Loop match">
      <h3>
        Territory Loop · {snapshot?.territory?.width ?? '…'} × {snapshot?.territory?.height ?? '…'}
      </h3>
      <div className="arcade-room-invite">
        <div>
          <span>{room.roomName} · {room.visibility === 'public' ? 'PUBLIC ROOM' : 'PRIVATE INVITE'}</span>
          <strong>{room.code}</strong>
        </div>
        <button
          type="button"
          className="arcade-quiet-button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(room.code);
              setCopyMessage('Copied!');
            } catch {
              setCopyMessage('Copy is unavailable here.');
            }
          }}
        >
          Copy code
        </button>
      </div>
      {copyMessage && <p className="arcade-note" aria-live="polite">{copyMessage}</p>}
      <p className="arcade-game-message" aria-live="polite">
        {myPlayer?.connected
          ? `${snapshot.players.filter((player) => player.connected).length} connected · ${snapshot.players.length}/10 players`
          : 'Connecting to the shared map…'}
      </p>
      <div className="arcade-territory-map-wrap">
        <canvas
          ref={canvasRef}
          className="arcade-territory-map"
          aria-label="Shared Territory Loop map"
          onPointerDown={(event) => {
            draggingRef.current = { x: event.clientX, y: event.clientY, pan };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            if (!draggingRef.current) return;
            setPan({
              x: draggingRef.current.pan.x + event.clientX - draggingRef.current.x,
              y: draggingRef.current.pan.y + event.clientY - draggingRef.current.y,
            });
          }}
          onPointerUp={() => { draggingRef.current = null; }}
          onPointerCancel={() => { draggingRef.current = null; }}
          onWheel={(event) => {
            event.preventDefault();
            setZoom((current) => Math.max(0.7, Math.min(3, current + (event.deltaY < 0 ? 0.15 : -0.15))));
          }}
        />
      </div>
      <div className="arcade-territory-online-controls">
        <div className="arcade-game-controls">
          <button type="button" className="arcade-quiet-button" onClick={() => setZoom((value) => Math.max(0.7, value - 0.2))}>− Zoom</button>
          <button type="button" className="arcade-quiet-button" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}>Reset view</button>
          <button type="button" className="arcade-quiet-button" onClick={() => setZoom((value) => Math.min(3, value + 0.2))}>+ Zoom</button>
        </div>
        <div className="arcade-territory-pad" aria-label="Territory movement controls">
          <button type="button" onClick={() => setDirection({ x: 0, y: -1 })}>↑</button>
          <button type="button" onClick={() => setDirection({ x: -1, y: 0 })}>←</button>
          <button type="button" onClick={() => setDirection({ x: 0, y: 1 })}>↓</button>
          <button type="button" onClick={() => setDirection({ x: 1, y: 0 })}>→</button>
        </div>
      </div>
      <p className="arcade-note">Move with WASD/arrow keys or the pad. Drag to pan and scroll to zoom. Close a loop through rival land to claim it, or cut an exposed trail to attack.</p>
      {room.mode === 'teams' && (
        <label className="arcade-room-bots" htmlFor="territory-online-team">
          Your team
          <select
            id="territory-online-team"
            value={myPlayer?.team ?? room.team ?? 0}
            onChange={(event) => chooseTeam(Number(event.target.value))}
          >
            {Array.from({ length: room.teamCount }, (_, team) => (
              <option key={team} value={team}>Team {team + 1}</option>
            ))}
          </select>
        </label>
      )}
      <ol className="arcade-room-standings" aria-label="Territory Loop standings">
        {standings.map((player) => (
          <li key={player.id} className={player.id === room.playerId ? 'is-self' : ''}>
            <span
              className="arcade-territory-player-label"
              style={{
                '--territory-player-color': territoryColor(
                  player,
                  snapshot.players.indexOf(player),
                ),
              }}
            >
              {player.name}{player.bot ? ' · bot' : player.id === room.playerId ? ' · you' : ''}
              {player.team !== null ? ` · Team ${player.team + 1}` : ''}
              {!player.connected && !player.bot ? ' · disconnected' : ''}
            </span>
            <strong>{player.score.toLocaleString()} cells</strong>
          </li>
        ))}
      </ol>
      {error && <p className="arcade-error" role="alert">{error}</p>}
      <div className="arcade-game-controls">
        <button type="button" className="arcade-button" onClick={() => connectToRoom(room)}>Reconnect</button>
        <button type="button" className="arcade-quiet-button" onClick={leaveRoom}>Leave room</button>
      </div>
      <RoomChat
        socketRef={socketRef}
        messages={snapshot?.chatMessages}
        connected={Boolean(myPlayer?.connected)}
      />
    </section>
  );
}
