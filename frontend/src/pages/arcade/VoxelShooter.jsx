import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useArcadeProfile } from './ArcadeProfileContext.js';
import RoomChat from './RoomChat.jsx';

const TEAM_COLORS = [
  '#6cf0d2', '#ff727d', '#ffd166', '#83aaff', '#c693ff',
  '#ff9f5a', '#f28fce', '#a8e06e', '#79d8f2', '#f5f08a',
];
const ARENA_BLOCKS = [
  { x: -8, z: -7, width: 4, depth: 2, height: 2.5, color: '#b16844' },
  { x: 7, z: -8, width: 2, depth: 5, height: 3, color: '#476da2' },
  { x: -7, z: 7, width: 5, depth: 2, height: 2.5, color: '#75834f' },
  { x: 8, z: 7, width: 3, depth: 3, height: 3.5, color: '#9b5b88' },
  { x: 0, z: -10, width: 5, depth: 1.5, height: 1.5, color: '#bd8d43' },
  { x: 0, z: 10, width: 5, depth: 1.5, height: 1.5, color: '#4b8c83' },
  { x: -12, z: 0, width: 1.5, depth: 5, height: 2, color: '#536c83' },
  { x: 12, z: 0, width: 1.5, depth: 5, height: 2, color: '#a46c48' },
];

function playerColor(player, teamMode) {
  if (teamMode && Number.isInteger(player.team)) return TEAM_COLORS[player.team % TEAM_COLORS.length];
  let hash = 0;
  for (const character of player.id) hash = (hash * 31 + character.charCodeAt(0)) | 0;
  return TEAM_COLORS[Math.abs(hash) % TEAM_COLORS.length];
}

function createAvatar(color) {
  const group = new THREE.Group();
  const material = new THREE.MeshStandardMaterial({ color, roughness: 0.84 });
  const darkMaterial = new THREE.MeshStandardMaterial({ color: '#1e2732', roughness: 0.9 });
  const addPart = (width, height, depth, y, partMaterial) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), partMaterial);
    mesh.position.y = y;
    mesh.castShadow = true;
    group.add(mesh);
  };

  addPart(0.78, 0.9, 0.42, 1.1, material);
  addPart(0.56, 0.56, 0.56, 1.86, material);
  addPart(0.26, 0.28, 0.3, 0.5, darkMaterial);
  return group;
}

export default function VoxelShooter() {
  const { user } = useArcadeProfile();
  const [gameMode, setGameMode] = useState('teams');
  const [teamCount, setTeamCount] = useState(2);
  const [roomCode, setRoomCode] = useState('');
  const [roomName, setRoomName] = useState('');
  const [visibility, setVisibility] = useState('public');
  const [publicRooms, setPublicRooms] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [room, setRoom] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [viewMode, setViewMode] = useState('first');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const tracersRef = useRef([]);
  const socketRef = useRef(null);
  const snapshotRef = useRef(null);
  const playerStateRef = useRef({ x: 0, z: 8, yaw: Math.PI, pitch: 0 });
  const aimRef = useRef({ yaw: Math.PI, pitch: 0 });
  const keysRef = useRef(new Set());
  const touchLookRef = useRef(null);
  const fireRef = useRef(null);
  const submittedBestRef = useRef(0);

  snapshotRef.current = snapshot;

  useEffect(() => () => socketRef.current?.close(), []);

  useEffect(() => {
    if (room) return undefined;
    let active = true;
    const loadDirectory = () => {
      Promise.all([
        fetch('/api/rooms?game=voxel-shooter').then((response) => response.json()),
        fetch('/api/leaderboard?game=voxel-shooter').then((response) => response.json()),
      ])
        .then(([roomResult, scoreResult]) => {
          if (!active) return;
          if (roomResult.error) throw new Error(roomResult.error);
          if (scoreResult.error) throw new Error(scoreResult.error);
          setPublicRooms(roomResult.rooms || []);
          setLeaderboard(scoreResult.entries || []);
        })
        .catch((requestError) => {
          if (active) setError(requestError instanceof Error ? requestError.message : 'Could not load the arena directory.');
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
    url.searchParams.set('game', playerRoom.game);
    url.searchParams.set('code', playerRoom.code);
    url.searchParams.set('token', playerRoom.token);
    const socket = new WebSocket(url);
    socketRef.current = socket;

    socket.addEventListener('open', () => setError(''));
    socket.addEventListener('message', (event) => {
      if (socketRef.current !== socket) return;
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        setError('The arena sent an unreadable update. Reconnect to continue.');
        return;
      }

      if (message.type === 'state') {
        const previousSelf = snapshotRef.current?.players
          ?.find((player) => player.id === playerRoom.playerId);
        const currentSelf = message.players?.find((player) => player.id === playerRoom.playerId);
        if (previousSelf && currentSelf?.alive && !previousSelf.alive) {
          playerStateRef.current.x = currentSelf.x;
          playerStateRef.current.z = currentSelf.z;
        }
        snapshotRef.current = message;
        setSnapshot(message);
      } else if (message.type === 'error') {
        setError(message.message);
      }
    });
    socket.addEventListener('error', () => {
      if (socketRef.current === socket) {
        setError('Could not connect to the arena. Check the connection and try again.');
      }
    });
    socket.addEventListener('close', () => {
      if (socketRef.current !== socket) return;
      setError('Connection closed. Reconnect to continue.');
      setSnapshot((current) => {
        if (!current) return current;
        const updated = {
          ...current,
          players: current.players.map((player) => (
            player.id === playerRoom.playerId ? { ...player, connected: false } : player
          )),
        };
        snapshotRef.current = updated;
        return updated;
      });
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
          game: 'voxel-shooter',
          code,
          mode: gameMode,
          teamCount: gameMode === 'teams' ? teamCount : 0,
          roomName,
          visibility,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not open that arena.');

      const playerRoom = {
        ...result,
        x: Number.isFinite(result.x) ? result.x : 0,
        z: Number.isFinite(result.z) ? result.z : 8,
      };
      playerStateRef.current = {
        x: playerRoom.x,
        z: playerRoom.z,
        yaw: Number.isFinite(result.yaw) ? result.yaw : Math.PI,
        pitch: 0,
      };
      snapshotRef.current = null;
      setSnapshot(null);
      setRoom(playerRoom);
      submittedBestRef.current = 0;
      connectToRoom(playerRoom);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const leaveRoom = () => {
    const socket = socketRef.current;
    socketRef.current = null;
    socket?.close();
    setRoom(null);
    setSnapshot(null);
    snapshotRef.current = null;
    setError('');
    setCopyMessage('');
    document.exitPointerLock?.();
  };

  const sendTeamChoice = (team) => {
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'team', team }));
    } else {
      setError('Reconnect before changing teams.');
    }
  };

  const requestRematch = () => {
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'rematch' }));
    } else {
      setError('Reconnect before requesting a rematch.');
    }
  };

  const fire = () => {
    const socket = socketRef.current;
    const self = snapshotRef.current?.players
      ?.find((player) => player.id === room?.playerId);
    if (self?.alive && !snapshotRef.current?.finished && socket?.readyState === WebSocket.OPEN) {
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (scene && camera) {
        camera.updateMatrixWorld();
        const start = camera.getWorldPosition(new THREE.Vector3());
        const end = start.clone().addScaledVector(camera.getWorldDirection(new THREE.Vector3()), 22);
        const tracer = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([start, end]),
          new THREE.LineBasicMaterial({ color: '#ffe6a3', transparent: true, opacity: 0.95 }),
        );
        scene.add(tracer);
        tracersRef.current.push({ line: tracer, expiresAt: performance.now() + 100 });
      }
      socket.send(JSON.stringify({
        type: 'shoot',
        yaw: aimRef.current.yaw,
        pitch: aimRef.current.pitch,
      }));
    }
  };
  fireRef.current = fire;

  useEffect(() => {
    if (!room || !canvasRef.current) return undefined;
    const canvas = canvasRef.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
    } catch {
      setError('This browser could not start WebGL. Try a browser with hardware acceleration enabled.');
      return undefined;
    }

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color('#111a26');
    scene.fog = new THREE.Fog('#111a26', 28, 60);
    const camera = new THREE.PerspectiveCamera(72, 1, 0.1, 100);
    cameraRef.current = camera;
    camera.rotation.order = 'YXZ';
    const firstPersonWeapon = new THREE.Group();
    const gunMaterial = new THREE.MeshStandardMaterial({ color: '#202a35', metalness: 0.25, roughness: 0.6 });
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.65), gunMaterial);
    barrel.position.set(0, 0, -0.22);
    firstPersonWeapon.add(barrel);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.3, 0.18), gunMaterial);
    grip.position.set(0, -0.16, 0.03);
    firstPersonWeapon.add(grip);
    firstPersonWeapon.position.set(0.36, -0.3, -0.58);
    camera.add(firstPersonWeapon);
    scene.add(camera);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    const hemisphere = new THREE.HemisphereLight('#d8efff', '#3b3546', 2.1);
    scene.add(hemisphere);
    const sun = new THREE.DirectionalLight('#fff0c4', 2.2);
    sun.position.set(-8, 18, 8);
    sun.castShadow = true;
    scene.add(sun);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(48, 48),
      new THREE.MeshStandardMaterial({ color: '#263747', roughness: 0.95 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const grid = new THREE.GridHelper(48, 48, '#5b9e9a', '#38505d');
    grid.position.y = 0.015;
    scene.add(grid);

    const makeBlock = (x, y, z, width, height, depth, color) => {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(width, height, depth),
        new THREE.MeshStandardMaterial({ color, roughness: 0.82 }),
      );
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
    };

    makeBlock(0, 1, -24, 48, 2, 1, '#374653');
    makeBlock(0, 1, 24, 48, 2, 1, '#374653');
    makeBlock(-24, 1, 0, 1, 2, 48, '#374653');
    makeBlock(24, 1, 0, 1, 2, 48, '#374653');
    ARENA_BLOCKS.forEach((block) => makeBlock(
      block.x, block.height / 2, block.z,
      block.width, block.height, block.depth, block.color,
    ));

    const self = snapshotRef.current?.players
      ?.find((player) => player.id === room.playerId);
    const localAvatar = createAvatar(playerColor(
      { id: room.playerId, team: self?.team ?? room.team },
      room.mode === 'teams',
    ));
    scene.add(localAvatar);
    const remoteAvatars = new Map();
    const pressedKeys = keysRef.current;
    const onKeyDown = (event) => {
      if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(event.target?.tagName)) return;
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
        pressedKeys.add(event.code);
      }
      if (event.code === 'Space') fireRef.current?.();
    };
    const onKeyUp = (event) => pressedKeys.delete(event.code);
    const onMouseMove = (event) => {
      if (document.pointerLockElement !== canvas) return;
      playerStateRef.current.yaw -= event.movementX * 0.0024;
      playerStateRef.current.pitch = THREE.MathUtils.clamp(
        playerStateRef.current.pitch - event.movementY * 0.0021,
        -1.25,
        1.25,
      );
    };
    const onResize = () => {
      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('resize', onResize);
    onResize();

    let frame = 0;
    let previousFrame = performance.now();
    let lastSentAt = 0;
    const animate = (now) => {
      const delta = Math.min((now - previousFrame) / 1000, 0.05);
      previousFrame = now;
      const current = playerStateRef.current;
      const match = snapshotRef.current;
      const myPlayer = match?.players?.find((player) => player.id === room.playerId);
      const alive = myPlayer?.alive ?? true;
      const movement = {
        forward: Number(pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp'))
          - Number(pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown')),
        side: Number(pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight'))
          - Number(pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft')),
      };
      const magnitude = Math.hypot(movement.forward, movement.side) || 1;
      movement.forward /= magnitude;
      movement.side /= magnitude;
      if (alive && !match?.finished) {
        const speed = 5.2 * delta;
        const nextX = current.x
          + (Math.sin(current.yaw) * movement.forward + Math.cos(current.yaw) * movement.side) * speed;
        const nextZ = current.z
          + (-Math.cos(current.yaw) * movement.forward + Math.sin(current.yaw) * movement.side) * speed;
        const blocked = (x, z) => ARENA_BLOCKS.some((block) => (
          Math.abs(x - block.x) < block.width / 2 + 0.5
          && Math.abs(z - block.z) < block.depth / 2 + 0.5
        ));
        if (Math.abs(nextX) < 21.8 && !blocked(nextX, current.z)) current.x = nextX;
        if (Math.abs(nextZ) < 21.8 && !blocked(current.x, nextZ)) current.z = nextZ;
      }

      if (viewMode === 'first') {
        camera.position.set(current.x, 1.62, current.z);
        camera.rotation.set(current.pitch, current.yaw, 0);
        firstPersonWeapon.visible = true;
        localAvatar.visible = false;
      } else {
        const forwardX = Math.sin(current.yaw);
        const forwardZ = -Math.cos(current.yaw);
        const rightX = Math.cos(current.yaw);
        const rightZ = Math.sin(current.yaw);
        camera.position.set(
          current.x - forwardX * 4.2 + rightX * 1.35,
          2.7,
          current.z - forwardZ * 4.2 + rightZ * 1.35,
        );
        camera.lookAt(
          current.x + forwardX * 5,
          1.35,
          current.z + forwardZ * 5,
        );
        firstPersonWeapon.visible = false;
        localAvatar.visible = true;
      }
      camera.updateMatrixWorld();
      const aimDirection = camera.getWorldDirection(new THREE.Vector3());
      aimRef.current = {
        yaw: Math.atan2(aimDirection.x, -aimDirection.z),
        pitch: Math.asin(THREE.MathUtils.clamp(aimDirection.y, -1, 1)),
      };
      localAvatar.position.set(current.x, 0, current.z);
      localAvatar.rotation.y = current.yaw;

      for (const player of match?.players || []) {
        if (player.id === room.playerId) continue;
        let avatar = remoteAvatars.get(player.id);
        if (!avatar || avatar.userData.team !== player.team) {
          if (avatar) {
            scene.remove(avatar);
            avatar.traverse((object) => {
              object.geometry?.dispose();
              if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
              else object.material?.dispose();
            });
          }
          avatar = createAvatar(playerColor(player, room.mode === 'teams'));
          avatar.userData.team = player.team;
          remoteAvatars.set(player.id, avatar);
          scene.add(avatar);
        }
        avatar.visible = player.alive;
        avatar.position.x += (player.x - avatar.position.x) * 0.35;
        avatar.position.z += (player.z - avatar.position.z) * 0.35;
        avatar.rotation.y = player.yaw;
      }

      tracersRef.current = tracersRef.current.filter(({ line, expiresAt }) => {
        if (now < expiresAt) return true;
        scene.remove(line);
        line.geometry.dispose();
        line.material.dispose();
        return false;
      });

      if (now - lastSentAt > 100 && alive && !match?.finished) {
        const socket = socketRef.current;
        if (socket?.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({
            type: 'position',
            x: current.x,
            z: current.z,
            yaw: current.yaw,
            pitch: current.pitch,
          }));
          lastSentAt = now;
        }
      }

      renderer.render(scene, camera);
      frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', onResize);
      if (document.pointerLockElement === canvas) document.exitPointerLock();
      tracersRef.current.forEach(({ line }) => {
        scene.remove(line);
        line.geometry.dispose();
        line.material.dispose();
      });
      tracersRef.current = [];
      sceneRef.current = null;
      cameraRef.current = null;
      scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        if (object.material) {
          if (Array.isArray(object.material)) object.material.forEach((material) => material.dispose());
          else object.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, [room, viewMode]);

  const self = snapshot?.players?.find((player) => player.id === room?.playerId);
  const teamScores = snapshot?.teamScores || Array(room?.teamCount || 0).fill(0);
  useEffect(() => {
    if (!user || !Number.isFinite(self?.score) || self.score <= submittedBestRef.current) return;
    submittedBestRef.current = self.score;
    fetch('/api/score', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ game: 'voxel-shooter', score: self.score }),
    })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not save your score.');
      })
      .catch((requestError) => {
        setError(requestError instanceof Error ? requestError.message : 'Could not save your score.');
      });
  }, [self?.score, user]);
  const winnerMessage = snapshot?.winner
    ? (snapshot.winner.team !== undefined
      ? `Team ${snapshot.winner.team + 1} wins the match!`
      : snapshot.players.find((player) => player.id === snapshot.winner.playerId)?.name
        ? `${snapshot.players.find((player) => player.id === snapshot.winner.playerId).name} wins the match!`
        : 'Match complete!')
    : '';

  const setTouchKey = (key, pressed) => {
    if (pressed) keysRef.current.add(key);
    else keysRef.current.delete(key);
  };

  const onCanvasPointerDown = (event) => {
    if (event.button !== 0) return;
    touchLookRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (event.pointerType === 'mouse') {
      if (viewMode === 'first') {
        const pointerLock = event.currentTarget.requestPointerLock?.();
        pointerLock?.catch(() => {});
      }
      fire();
    }
  };

  const onCanvasPointerMove = (event) => {
    const look = touchLookRef.current;
    if (!look || look.id !== event.pointerId) return;
    if (event.pointerType === 'mouse' && document.pointerLockElement === canvasRef.current) return;
    const deltaX = event.clientX - look.x;
    const deltaY = event.clientY - look.y;
    playerStateRef.current.yaw -= deltaX * 0.008;
    playerStateRef.current.pitch = THREE.MathUtils.clamp(
      playerStateRef.current.pitch - deltaY * 0.006,
      -1.25,
      1.25,
    );
    look.x = event.clientX;
    look.y = event.clientY;
  };

  if (!room) {
    return (
      <section className="arcade-game" aria-labelledby="voxel-shooter-title">
        <h2 id="voxel-shooter-title">Blockout Arena</h2>
        <p className="arcade-game-description">
          An original voxel arena: build a team or go solo, then invite up to nine friends.
        </p>
        <div className="arcade-territory-options">
          <label htmlFor="voxel-room-name">Room name (required)</label>
          <input
            id="voxel-room-name"
            value={roomName}
            onChange={(event) => setRoomName(event.target.value)}
            minLength={2}
            maxLength={32}
            placeholder="Blockout arena"
            required
          />
          <label htmlFor="voxel-room-visibility">Visibility</label>
          <select
            id="voxel-room-visibility"
            value={visibility}
            onChange={(event) => setVisibility(event.target.value)}
          >
            <option value="public">Public — anyone can join</option>
            <option value="private">Private — invite code only</option>
          </select>
          <label htmlFor="voxel-match-format">Match format</label>
          <select
            id="voxel-match-format"
            value={gameMode}
            onChange={(event) => setGameMode(event.target.value)}
          >
            <option value="teams">Team battle</option>
            <option value="ffa">Free-for-all</option>
          </select>
          {gameMode === 'teams' && (
            <>
              <label htmlFor="voxel-team-count">Teams</label>
              <select
                id="voxel-team-count"
                value={teamCount}
                onChange={(event) => setTeamCount(Number(event.target.value))}
              >
                {Array.from({ length: 9 }, (_, index) => (
                  <option key={index + 2} value={index + 2}>{index + 2}</option>
                ))}
              </select>
            </>
          )}
        </div>
        <div className="arcade-online-controls">
          <button
            type="button"
            className="arcade-button"
            onClick={() => requestRoom('create')}
            disabled={busy || !user || roomName.trim().length < 2}
          >
            {busy ? 'Opening arena…' : 'Create arena'}
          </button>
          {!user && <p className="arcade-note">Choose a player name above before playing online.</p>}
          <form
            className="arcade-join-room"
            onSubmit={(event) => {
              event.preventDefault();
              requestRoom('join', roomCode);
            }}
          >
            <label htmlFor="voxel-room-code">Or join with an invite code</label>
            <div className="arcade-game-controls">
              <input
                id="voxel-room-code"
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
                Join arena
              </button>
            </div>
          </form>
        </div>
        <div className="arcade-directory-section">
          <h3>Public arenas</h3>
          {publicRooms.length ? (
            <ul className="arcade-directory-list">
              {publicRooms.map((publicRoom) => (
                <li key={publicRoom.code}>
                  <div>
                    <strong>{publicRoom.name}</strong>
                    <span>{publicRoom.owner} · {publicRoom.playerCount}/{publicRoom.maxPlayers} players · {publicRoom.mode === 'teams' ? `${publicRoom.teamCount} teams` : 'Free-for-all'}</span>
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
          ) : <p className="arcade-note">No public arenas yet.</p>}
        </div>
        <div className="arcade-directory-section">
          <h3>All-time arena leaderboard</h3>
          {leaderboard.length ? (
            <ol className="arcade-room-standings">
              {leaderboard.slice(0, 10).map((entry, index) => (
                <li key={entry.profileId}>
                  <span>{index + 1}. {entry.username}</span>
                  <strong>{entry.score}</strong>
                </li>
              ))}
            </ol>
          ) : <p className="arcade-note">No eliminations recorded yet.</p>}
        </div>
        {error && <p className="arcade-error" role="alert">{error}</p>}
      </section>
    );
  }

  return (
    <section className="arcade-game arcade-voxel-game" aria-labelledby="voxel-shooter-title">
      <div className="arcade-game-heading">
        <div>
          <h2 id="voxel-shooter-title">Blockout Arena</h2>
          <p className="arcade-game-description">WASD to move · drag to aim or use pointer lock · click or Space to fire · touch controls below.</p>
        </div>
        <span className="arcade-game-tag">{room.mode === 'teams' ? `${room.teamCount} teams` : 'Free-for-all'}</span>
      </div>
      <div className="arcade-voxel-toolbar">
        <div className="arcade-room-invite">
          <div>
            <span>{room.roomName} · {room.visibility === 'public' ? 'PUBLIC ARENA' : 'PRIVATE INVITE'}</span>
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
                setCopyMessage('Select the code to share it.');
              }
            }}
          >
            Copy
          </button>
        </div>
        <label className="arcade-room-bots" htmlFor="voxel-view-mode">
          Camera
          <select id="voxel-view-mode" value={viewMode} onChange={(event) => setViewMode(event.target.value)}>
            <option value="first">First person</option>
            <option value="third">Third person</option>
          </select>
        </label>
        {room.mode === 'teams' && (
          <label className="arcade-room-bots" htmlFor="voxel-my-team">
            Team
            <select
              id="voxel-my-team"
              value={self?.team ?? room.team ?? 0}
              onChange={(event) => sendTeamChoice(Number(event.target.value))}
              disabled={!self?.alive || (snapshot?.players || []).some((player) => player.kills > 0)}
            >
              {Array.from({ length: room.teamCount }, (_, team) => (
                <option key={team} value={team}>Team {team + 1}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      {(copyMessage || error) && (
        <p className={error ? 'arcade-error' : 'arcade-note'} role={error ? 'alert' : 'status'}>
          {error || copyMessage}
        </p>
      )}
      <div className="arcade-voxel-hud" aria-live="polite">
        <span>Health <strong>{self?.health ?? 100}</strong></span>
        <span>Kills <strong>{self?.kills ?? 0}</strong></span>
        <span>Deaths <strong>{self?.deaths ?? 0}</strong></span>
        <span>{snapshot?.players?.filter((player) => player.connected).length ?? 0} connected</span>
      </div>
      <div className="arcade-voxel-stage">
        <canvas
          ref={canvasRef}
          className="arcade-voxel-canvas"
          tabIndex={0}
          onPointerDown={onCanvasPointerDown}
          onPointerMove={onCanvasPointerMove}
          onPointerUp={() => { touchLookRef.current = null; }}
          onPointerCancel={() => { touchLookRef.current = null; }}
          aria-label="Blockout Arena 3D game"
        />
        {snapshot?.finished && <div className="arcade-voxel-result">{winnerMessage}</div>}
        {self && !self.alive && !snapshot?.finished && (
          <div className="arcade-voxel-result">Respawning…</div>
        )}
      </div>
      {snapshot?.finished && (
        <div className="arcade-game-controls">
          <p className="arcade-note" aria-live="polite">
            {self?.rematchVote
              ? 'Waiting for the other players to choose Play again…'
              : 'All players must choose Play again to restart this match.'}
          </p>
          <button
            type="button"
            className="arcade-button"
            onClick={requestRematch}
            disabled={!self?.connected || self.rematchVote}
          >
            {self?.rematchVote ? 'Waiting for players…' : 'Play again'}
          </button>
        </div>
      )}
      <div className="arcade-voxel-controls" aria-label="Touch controls">
        <div className="arcade-voxel-dpad">
          <button type="button" aria-label="Move forward" onPointerDown={() => setTouchKey('KeyW', true)} onPointerUp={() => setTouchKey('KeyW', false)} onPointerLeave={() => setTouchKey('KeyW', false)}>▲</button>
          <button type="button" aria-label="Move left" onPointerDown={() => setTouchKey('KeyA', true)} onPointerUp={() => setTouchKey('KeyA', false)} onPointerLeave={() => setTouchKey('KeyA', false)}>◀</button>
          <button type="button" aria-label="Move backward" onPointerDown={() => setTouchKey('KeyS', true)} onPointerUp={() => setTouchKey('KeyS', false)} onPointerLeave={() => setTouchKey('KeyS', false)}>▼</button>
          <button type="button" aria-label="Move right" onPointerDown={() => setTouchKey('KeyD', true)} onPointerUp={() => setTouchKey('KeyD', false)} onPointerLeave={() => setTouchKey('KeyD', false)}>▶</button>
        </div>
        <button type="button" className="arcade-button arcade-voxel-fire" onClick={fire}>Fire</button>
      </div>
      {room.mode === 'teams' && (
        <ol className="arcade-voxel-team-scores" aria-label="Team scores">
          {teamScores.map((score, team) => (
            <li key={team} style={{ '--team-color': TEAM_COLORS[team % TEAM_COLORS.length] }}>
              <span>Team {team + 1}</span><strong>{score} / 10</strong>
            </li>
          ))}
        </ol>
      )}
      <ol className="arcade-room-standings" aria-label="Arena players">
        {(snapshot?.players || []).map((player) => (
          <li key={player.id} className={player.id === room.playerId ? 'is-self' : ''}>
            <span>
              {player.name}{player.id === room.playerId ? ' · you' : ''}
              {room.mode === 'teams' ? ` · Team ${player.team + 1}` : ''}
              {!player.alive ? ' · respawning' : ''}
            </span>
            <strong>{player.kills} K / {player.deaths} D</strong>
          </li>
        ))}
      </ol>
      <div className="arcade-game-controls">
        {((snapshot && !self?.connected) || (!snapshot && error)) && (
          <button type="button" className="arcade-button" onClick={() => connectToRoom(room)}>
            Reconnect
          </button>
        )}
        <button type="button" className="arcade-quiet-button" onClick={leaveRoom}>Leave arena</button>
      </div>
      <RoomChat
        socketRef={socketRef}
        messages={snapshot?.chatMessages}
        connected={Boolean(self?.connected)}
      />
    </section>
  );
}
