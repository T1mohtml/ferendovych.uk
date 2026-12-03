import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import './Arcade.css';
import SnakeGame from './arcade/SnakeGame.jsx';
import TetrisGame from './arcade/TetrisGame.jsx';
import TicTacToe from './arcade/TicTacToe.jsx';
import CoinFlip from './arcade/CoinFlip.jsx';
import ArcadeChat from './arcade/ArcadeChat.jsx';
import OnlineScoreRoom from './arcade/OnlineScoreRoom.jsx';
import ArcadeProfilePanel from './arcade/ArcadeProfile.jsx';
import { ArcadeProfileProvider } from './arcade/ArcadeProfileContext.js';
import { AfterHoursChatProvider } from './arcade/AfterHoursChatContext.js';
import AfterHoursChatDock from './arcade/AfterHoursChatDock.jsx';
import AdminCallAlert from './arcade/AdminCallAlert.jsx';
import ArcadeRules from './arcade/ArcadeRules.jsx';
import {
  createSandboxedArcadeHtml,
  DEFAULT_ARCADE_CATALOG,
  normalizeArcadeCatalog,
  searchArcadeGames,
} from './arcade/catalog.js';
import ReactionTest from './arcade/ReactionTest.jsx';
import SpeedTapGame from './arcade/SpeedTapGame.jsx';
import CupHide from './arcade/CupHide.jsx';
import TerritoryOnline from './arcade/TerritoryOnline.jsx';
import { createObstacleRow } from './arcade/runnerLogic.js';

const SpaceShooter = lazy(() => import('./arcade/SpaceShooter.jsx'));
const PulseRunner = lazy(() => import('./arcade/PulseRunner.jsx'));
const VoxelShooter = lazy(() => import('./arcade/VoxelShooter.jsx'));

const TERRITORY_SIZES = {
  small: { label: 'Small', width: 18, height: 12 },
  medium: { label: 'Medium', width: 24, height: 16 },
  large: { label: 'Large', width: 30, height: 20 },
};
const RUNNER_ROWS = 7;
const ARCADE_FAVORITES_STORAGE_KEY = 'arcade-favorite-game-ids';

function readArcadeFavorites() {
  try {
    const saved = window.localStorage.getItem(ARCADE_FAVORITES_STORAGE_KEY);
    if (!saved) return { gameIds: [], warning: '' };

    const gameIds = JSON.parse(saved);
    if (!Array.isArray(gameIds) || gameIds.some((gameId) => typeof gameId !== 'string')) {
      return { gameIds: [], warning: 'Saved favorites were invalid and have been ignored.' };
    }

    return { gameIds: [...new Set(gameIds)], warning: '' };
  } catch {
    return { gameIds: [], warning: 'Favorites could not be loaded from this browser.' };
  }
}

function createTargetNumber() {
  return Math.floor(Math.random() * 20) + 1;
}

function createTerritoryGame(size = 'medium') {
  const { width, height } = TERRITORY_SIZES[size];
  const centerX = Math.floor(width / 2);
  const centerY = Math.floor(height / 2);
  const baseLeft = centerX - 2;
  const baseTop = centerY - 2;
  const board = Array.from({ length: height }, () => Array(width).fill(false));

  for (let y = baseTop; y < baseTop + 4; y += 1) {
    for (let x = baseLeft; x < baseLeft + 4; x += 1) {
      board[y][x] = true;
    }
  }

  return {
    size,
    width,
    height,
    board,
    player: { x: centerX, y: centerY },
    trail: [],
    score: 0,
    running: false,
    gameOver: false,
    started: false,
  };
}

function captureTerritory(board, trail, width, height) {
  let captured = 0;
  trail.forEach(({ x, y }) => {
    if (!board[y][x]) {
      board[y][x] = true;
      captured += 1;
    }
  });

  const exterior = Array.from({ length: height }, () => Array(width).fill(false));
  const queue = [];
  const addExterior = (x, y) => {
    if (!board[y][x] && !exterior[y][x]) {
      exterior[y][x] = true;
      queue.push({ x, y });
    }
  };

  for (let x = 0; x < width; x += 1) {
    addExterior(x, 0);
    addExterior(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    addExterior(0, y);
    addExterior(width - 1, y);
  }

  for (let index = 0; index < queue.length; index += 1) {
    const { x, y } = queue[index];
    if (x > 0) addExterior(x - 1, y);
    if (x < width - 1) addExterior(x + 1, y);
    if (y > 0) addExterior(x, y - 1);
    if (y < height - 1) addExterior(x, y + 1);
  }

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!board[y][x] && !exterior[y][x]) {
        board[y][x] = true;
        captured += 1;
      }
    }
  }

  return captured;
}

function advanceTerritoryGame(game, direction) {
  if (!game.running || game.gameOver) return game;

  const player = { x: game.player.x + direction.x, y: game.player.y + direction.y };
  if (player.x < 0 || player.x >= game.width || player.y < 0 || player.y >= game.height) {
    return { ...game, running: false, gameOver: true };
  }

  const isOwned = game.board[player.y][player.x];
  const isOnTrail = game.trail.some((cell) => cell.x === player.x && cell.y === player.y);
  if (isOnTrail) return { ...game, running: false, gameOver: true };

  if (isOwned) {
    if (game.trail.length === 0) return { ...game, player };
    const board = game.board.map((row) => [...row]);
    const captured = captureTerritory(board, game.trail, game.width, game.height);
    return {
      ...game,
      board,
      player,
      trail: [],
      score: game.score + captured,
    };
  }

  return { ...game, player, trail: [...game.trail, player] };
}

function createTerritoryBots(size, count, teamCount = 0) {
  const teamSizes = Array.from({ length: teamCount }, (_, index) => (index === 0 ? 1 : 0));
  return Array.from({ length: count }, (_, index) => {
    const team = teamCount ? teamSizes.indexOf(Math.min(...teamSizes)) : null;
    if (team !== null) teamSizes[team] += 1;
    return {
      id: index,
      name: `Bot ${index + 1}`,
      team,
      game: { ...createTerritoryGame(size), running: true, started: true },
      direction: { x: 1, y: 0 },
      turns: 0,
    };
  });
}

function advanceTerritoryBot(bot) {
  if (bot.game.gameOver) return bot;

  const directions = [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
    { x: 0, y: -1 },
  ].filter((direction) => (
    direction.x !== -bot.direction.x || direction.y !== -bot.direction.y
  ));
  const safeDirections = directions.filter(
    (direction) => !advanceTerritoryGame(bot.game, direction).gameOver,
  );
  const choices = safeDirections.length ? safeDirections : directions;
  const direction = choices[(bot.turns + bot.id) % choices.length];

  return {
    ...bot,
    game: advanceTerritoryGame(bot.game, direction),
    direction,
    turns: bot.turns + 1,
  };
}

function GuessingGame() {
  const [target, setTarget] = useState(createTargetNumber);
  const [guess, setGuess] = useState('');
  const [attempts, setAttempts] = useState(0);
  const [message, setMessage] = useState('Pick a number from 1 to 20.');
  const [won, setWon] = useState(false);

  const submitGuess = (event) => {
    event.preventDefault();
    const number = Number(guess);

    if (!Number.isInteger(number) || number < 1 || number > 20 || won) return;

    setAttempts((count) => count + 1);
    if (number === target) {
      setMessage(`You got it in ${attempts + 1} ${attempts === 0 ? 'guess' : 'guesses'}!`);
      setWon(true);
    } else {
      setMessage(number < target ? 'Too low. Try again!' : 'Too high. Try again!');
    }
    setGuess('');
  };

  const startNewRound = () => {
    setTarget(createTargetNumber());
    setGuess('');
    setAttempts(0);
    setMessage('Pick a number from 1 to 20.');
    setWon(false);
  };

  return (
    <section className="arcade-game" aria-labelledby="guessing-title">
      <h2 id="guessing-title">Number guess</h2>
      <p className="arcade-game-description">Can you find the hidden number between 1 and 20?</p>
      <p className="arcade-game-message" aria-live="polite">{message}</p>
      {!won ? (
        <form className="arcade-guess-form" onSubmit={submitGuess}>
          <label htmlFor="arcade-guess">Your guess</label>
          <div className="arcade-game-controls">
            <input
              id="arcade-guess"
              type="number"
              min="1"
              max="20"
              value={guess}
              onChange={(event) => setGuess(event.target.value)}
              required
            />
            <button type="submit" className="arcade-button">Guess</button>
          </div>
        </form>
      ) : (
        <button type="button" className="arcade-button" onClick={startNewRound}>Play again</button>
      )}
    </section>
  );
}

function TerritoryGame() {
  const [game, setGame] = useState(createTerritoryGame);
  const [mode, setMode] = useState('');
  const [botCount, setBotCount] = useState(3);
  const [teamCount, setTeamCount] = useState(0);
  const [bots, setBots] = useState([]);
  const directionRef = useRef({ x: 1, y: 0 });

  useEffect(() => {
    if (!game.running) return undefined;

    const onKeyDown = (event) => {
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable) return;
      const directions = {
        ArrowUp: { x: 0, y: -1 }, w: { x: 0, y: -1 },
        ArrowDown: { x: 0, y: 1 }, s: { x: 0, y: 1 },
        ArrowLeft: { x: -1, y: 0 }, a: { x: -1, y: 0 },
        ArrowRight: { x: 1, y: 0 }, d: { x: 1, y: 0 },
      };
      const direction = directions[event.key] || directions[event.key.toLowerCase()];
      if (!direction) return;
      event.preventDefault();

      const currentDirection = directionRef.current;
      if (direction.x === -currentDirection.x && direction.y === -currentDirection.y) return;
      directionRef.current = direction;
    };

    window.addEventListener('keydown', onKeyDown);
    const timer = window.setInterval(() => {
      setGame((current) => advanceTerritoryGame(current, directionRef.current));
      setBots((current) => current.map(advanceTerritoryBot));
    }, 180);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearInterval(timer);
    };
  }, [game.running]);

  const startGame = () => {
    setGame((current) => ({ ...current, running: true, gameOver: false, started: true }));
    setBots((current) => {
      const lineup = mode === 'bots' && current.length === botCount
        ? current
        : mode === 'bots' ? createTerritoryBots(game.size, botCount, teamCount) : [];
      return lineup.map((bot) => ({
        ...bot,
        game: { ...bot.game, running: true },
      }));
    });
  };

  const resetGame = () => {
    directionRef.current = { x: 1, y: 0 };
    setGame(createTerritoryGame(game.size));
    setBots(mode === 'bots' ? createTerritoryBots(game.size, botCount, teamCount) : []);
  };

  const chooseSize = (event) => {
    const size = event.target.value;
    directionRef.current = { x: 1, y: 0 };
    setGame(createTerritoryGame(size));
    setBots(mode === 'bots' ? createTerritoryBots(size, botCount, teamCount) : []);
  };

  const setDirection = (direction) => {
    const current = directionRef.current;
    if (
      game.trail.length > 0
      && direction.x === -current.x
      && direction.y === -current.y
    ) return;
    directionRef.current = direction;
  };

  const territoryCount = game.board.flat().filter(Boolean).length;
  const trailCells = new Set(game.trail.map(({ x, y }) => `${x},${y}`));

  return (
    <section className="arcade-game" aria-labelledby="territory-title">
      <h2 id="territory-title">Territory Loop</h2>
      <p className="arcade-game-description">
        Draw a loop outside your base and return to your territory to claim the enclosed space.
        Avoid the edges and your own trail.
      </p>
      {!mode ? (
        <div className="arcade-mode-picker">
          <button type="button" className="arcade-mode-card" onClick={() => setMode('solo')}>
            <span aria-hidden="true">🧭</span>
            <strong>Play alone</strong>
            <small>Claim as much territory as you can.</small>
          </button>
          <button type="button" className="arcade-mode-card" onClick={() => setMode('bots')}>
            <span aria-hidden="true">🤖</span>
            <strong>Play against bots</strong>
            <small>Race up to nine bots for territory.</small>
          </button>
          <button type="button" className="arcade-mode-card" onClick={() => setMode('online')}>
            <span aria-hidden="true">🌐</span>
            <strong>Play online</strong>
            <small>Claim a shared map and cut rivals&apos; trails.</small>
          </button>
        </div>
      ) : mode === 'online' ? (
        <TerritoryOnline onBack={() => setMode('')} />
      ) : (
        <>
          <div className="arcade-territory-options">
            <label htmlFor="territory-size">Map size</label>
            <select id="territory-size" value={game.size} onChange={chooseSize} disabled={game.running}>
              {Object.entries(TERRITORY_SIZES).map(([size, option]) => (
                <option key={size} value={size}>{option.label} · {option.width}×{option.height}</option>
              ))}
            </select>
            {mode === 'bots' && (
              <>
                <label htmlFor="territory-bot-count">Bots</label>
                <select
                  id="territory-bot-count"
                  value={botCount}
                  onChange={(event) => {
                    setBotCount(Number(event.target.value));
                    setBots(createTerritoryBots(game.size, Number(event.target.value), teamCount));
                  }}
                  disabled={game.running}
                >
                  {Array.from({ length: 9 }, (_, index) => (
                    <option key={index + 1} value={index + 1}>{index + 1}</option>
                  ))}
                </select>
                <label htmlFor="territory-team-count">Match teams</label>
                <select
                  id="territory-team-count"
                  value={teamCount}
                  onChange={(event) => {
                    const count = Number(event.target.value);
                    setTeamCount(count);
                    setBots(createTerritoryBots(game.size, botCount, count));
                  }}
                  disabled={game.running}
                >
                  <option value={0}>Free-for-all</option>
                  {Array.from({ length: 9 }, (_, index) => (
                    <option key={index + 2} value={index + 2}>{index + 2} teams</option>
                  ))}
                </select>
              </>
            )}
          </div>
          <p className="arcade-game-message" aria-live="polite">
            {game.gameOver
              ? `Trail ended! ${territoryCount} cells claimed. Start a new run to try again.`
              : `${territoryCount} cells claimed · ${game.score} new cells this run`}
          </p>
          <div
            className="arcade-territory-grid"
            style={{ gridTemplateColumns: `repeat(${game.width}, minmax(0, 1fr))` }}
            aria-label="Territory Loop game board"
          >
            {game.board.flatMap((row, y) => row.map((owned, x) => {
              const isPlayer = game.player.x === x && game.player.y === y;
              const isTrail = trailCells.has(`${x},${y}`);
              const cellClasses = [
                'arcade-territory-cell',
                owned ? 'is-owned' : '',
                isTrail ? 'is-trail' : '',
                isPlayer ? 'is-player' : '',
              ].filter(Boolean).join(' ');

              return <span key={`${x},${y}`} className={cellClasses} />;
            }))}
          </div>
          <p className="arcade-game-description">You move continuously. Steer with WASD or the arrow keys.</p>
          <div className="arcade-territory-pad" aria-label="Territory movement controls">
            <button type="button" aria-label="Move up" onClick={() => setDirection({ x: 0, y: -1 })} disabled={!game.running}>↑</button>
            <button type="button" aria-label="Move left" onClick={() => setDirection({ x: -1, y: 0 })} disabled={!game.running}>←</button>
            <button type="button" aria-label="Move down" onClick={() => setDirection({ x: 0, y: 1 })} disabled={!game.running}>↓</button>
            <button type="button" aria-label="Move right" onClick={() => setDirection({ x: 1, y: 0 })} disabled={!game.running}>→</button>
          </div>
          {mode === 'bots' && (
            <ol className="arcade-room-standings" aria-label="Territory Loop bot standings">
              {teamCount > 0 && Array.from({ length: teamCount }, (_, team) => {
                const teamScore = (team === 0 ? territoryCount : 0) + bots
                  .filter((bot) => bot.team === team)
                  .reduce((total, bot) => total + bot.game.board.flat().filter(Boolean).length, 0);
                return (
                  <li key={`team-${team}`}>
                    <span>Team {team + 1}</span>
                    <strong>{teamScore} cells</strong>
                  </li>
                );
              })}
              {teamCount === 0 && (
                <li className="is-self"><span>You</span><strong>{territoryCount} cells</strong></li>
              )}
              {bots.map((bot) => (
                <li key={bot.id}>
                  <span>{bot.name}{bot.team !== null ? ` · Team ${bot.team + 1}` : ''}</span>
                  <strong>{bot.game.board.flat().filter(Boolean).length} cells</strong>
                </li>
              ))}
            </ol>
          )}
          <div className="arcade-game-controls">
            {!game.running && (
              <button type="button" className="arcade-button" onClick={game.gameOver ? resetGame : startGame}>
                {game.gameOver ? 'Play again' : game.started ? 'Resume' : 'Start run'}
              </button>
            )}
            {game.running && (
              <button
                type="button"
                className="arcade-button"
                onClick={() => {
                  setGame((current) => ({ ...current, running: false }));
                  setBots((current) => current.map((bot) => ({
                    ...bot,
                    game: { ...bot.game, running: false },
                  })));
                }}
              >
                Pause
              </button>
            )}
            <button
              type="button"
              className="arcade-quiet-button"
              onClick={() => {
                directionRef.current = { x: 1, y: 0 };
                setGame(createTerritoryGame(game.size));
                setBots([]);
                setMode('');
              }}
            >
              Change mode
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function EndlessRunner() {
  const [game, setGame] = useState({
    obstacles: Array(RUNNER_ROWS).fill(null),
    score: 0,
    running: false,
    gameOver: false,
  });
  const [lane, setLane] = useState(1);
  const laneRef = useRef(1);

  useEffect(() => {
    if (!game.running) return undefined;

    const moveLane = (offset) => {
      const nextLane = Math.max(0, Math.min(2, laneRef.current + offset));
      laneRef.current = nextLane;
      setLane(nextLane);
    };
    const onKeyDown = (event) => {
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable) return;
      if (event.key === 'ArrowLeft' || event.key.toLowerCase() === 'a') {
        event.preventDefault();
        moveLane(-1);
      } else if (event.key === 'ArrowRight' || event.key.toLowerCase() === 'd') {
        event.preventDefault();
        moveLane(1);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    const timer = window.setInterval(() => {
      setGame((current) => {
        const nextObstacles = [
        createObstacleRow(),
          ...current.obstacles.slice(0, -1),
        ];
        if (nextObstacles[RUNNER_ROWS - 1]?.includes(laneRef.current)) {
          return { ...current, obstacles: nextObstacles, running: false, gameOver: true };
        }
        return { ...current, obstacles: nextObstacles, score: current.score + 1 };
      });
    }, 420);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearInterval(timer);
    };
  }, [game.running]);

  const startGame = () => {
    laneRef.current = 1;
    setLane(1);
    setGame({ obstacles: Array(RUNNER_ROWS).fill(null), score: 0, running: true, gameOver: false });
  };

  const moveLane = (offset) => {
    const nextLane = Math.max(0, Math.min(2, laneRef.current + offset));
    laneRef.current = nextLane;
    setLane(nextLane);
  };

  return (
    <section className="arcade-game" aria-labelledby="runner-title">
      <h2 id="runner-title">Endless Lane Dodge</h2>
      <p className="arcade-game-description">Dodge the incoming blocks. Each wall leaves at least one lane open.</p>
      <p className="arcade-game-message" aria-live="polite">
        {game.gameOver ? `Run over — you survived ${game.score} rows.` : `Rows survived: ${game.score}`}
      </p>
      <OnlineScoreRoom
        game="runner"
        score={game.score}
        progress={Math.min(1, game.score / 100)}
        finished={game.gameOver}
      />
      <div className="arcade-runner-grid" aria-hidden="true">
        {game.obstacles.map((obstacle, row) => [0, 1, 2].map((column) => {
          const isPlayer = row === RUNNER_ROWS - 1 && lane === column;
          const isObstacle = obstacle?.includes(column) ?? false;
          const cellClasses = [
            'arcade-runner-cell',
            isPlayer ? 'is-player' : '',
            isObstacle ? 'is-obstacle' : '',
          ].filter(Boolean).join(' ');
          return <span key={`${row}-${column}`} className={cellClasses} />;
        }))}
      </div>
      <div className="arcade-runner-controls" aria-label="Move between lanes">
        <button type="button" className="arcade-button" onClick={() => moveLane(-1)} disabled={!game.running}>
          ← Left
        </button>
        <button type="button" className="arcade-button" onClick={() => moveLane(1)} disabled={!game.running}>
          Right →
        </button>
      </div>
      {!game.running && (
        <button type="button" className="arcade-button arcade-start-run" onClick={startGame}>
          {game.gameOver ? 'Play again' : 'Start run'}
        </button>
      )}
      <p className="arcade-game-description">Use ←/→, A/D, or the buttons. The pace stays constant; your run has no fixed end.</p>
    </section>
  );
}

function readSavedEmbeddedSize(gameId) {
  try {
    const saved = JSON.parse(window.localStorage.getItem(`arcade-embed-size:${gameId}`) || 'null');
    if (
      Number.isFinite(saved?.width)
      && Number.isFinite(saved?.height)
      && saved.width >= 280
      && saved.height >= 240
    ) {
      return { width: Math.round(saved.width), height: Math.round(saved.height) };
    }
  } catch (error) {
    console.warn('Could not read the saved game size:', error);
  }
  return null;
}

function EmbeddedGame({ game }) {
  const { id, title } = game;
  const isInlineHtml = game.type === 'html';
  const frameRef = useRef(null);
  const [size, setSize] = useState(() => readSavedEmbeddedSize(id));
  const [resizeError, setResizeError] = useState('');

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || typeof ResizeObserver === 'undefined') return undefined;

    const observer = new ResizeObserver(() => {
      const bounds = frame.getBoundingClientRect();
      const next = {
        width: Math.round(bounds.width),
        height: Math.round(bounds.height),
      };
      setSize((current) => (
        current?.width === next.width && current?.height === next.height ? current : next
      ));
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, [id]);

  useEffect(() => {
    if (!size) return;
    try {
      window.localStorage.setItem(`arcade-embed-size:${id}`, JSON.stringify(size));
    } catch (error) {
      console.warn('Could not save the game size:', error);
    }
  }, [id, size]);

  const setPresetSize = (preset) => {
    const availableWidth = Math.min(
      frameRef.current?.parentElement?.clientWidth || window.innerWidth - 32,
      window.innerWidth - 32,
    );
    const defaultHeight = Math.min(Math.round(window.innerHeight * 0.76), 760);
    const sizes = {
      compact: { width: Math.min(availableWidth, 560), height: Math.min(defaultHeight, 420) },
      default: { width: availableWidth, height: defaultHeight },
      large: { width: availableWidth, height: Math.min(window.innerHeight - 120, 900) },
      fit: { width: availableWidth, height: Math.max(280, window.innerHeight - 190) },
    };
    setResizeError('');
    setSize(sizes[preset]);
  };

  const toggleFullscreen = async () => {
    const frame = frameRef.current;
    if (!frame) return;
    setResizeError('');
    try {
      if (document.fullscreenElement === frame) {
        await document.exitFullscreen();
      } else {
        await frame.requestFullscreen();
      }
    } catch {
      setResizeError('Fullscreen is not available in this browser.');
    }
  };

  return (
    <section className="arcade-game" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`}>{title}</h2>
      <p className="arcade-game-description">
        {isInlineHtml
          ? 'Self-contained HTML in a restricted sandbox. Arcade chat stays available; this game does not report scores to the leaderboard.'
          : 'Hosted externally. Arcade chat stays available; this game does not report scores to the Arcade leaderboard.'}
      </p>
      <p className="arcade-resize-hint">Drag the bottom-right corner to resize. Your size is remembered for this game on this device.</p>
      <div className="arcade-game-controls arcade-embed-size-controls" aria-label="Game size controls">
        <button type="button" className="arcade-quiet-button" onClick={() => setPresetSize('compact')}>Compact</button>
        <button type="button" className="arcade-quiet-button" onClick={() => setPresetSize('default')}>Default</button>
        <button type="button" className="arcade-quiet-button" onClick={() => setPresetSize('large')}>Large</button>
        <button type="button" className="arcade-quiet-button" onClick={() => setPresetSize('fit')}>Fit screen</button>
        <button type="button" className="arcade-quiet-button" onClick={toggleFullscreen}>Full screen</button>
      </div>
      {resizeError && <p className="arcade-error" role="alert">{resizeError}</p>}
      <div
        ref={frameRef}
        className="arcade-embedded-game"
        style={size ? { width: `${size.width}px`, height: `${size.height}px` } : undefined}
      >
        <iframe
          title={title}
          {...(isInlineHtml
            ? { srcDoc: createSandboxedArcadeHtml(game.html) }
            : { src: game.source })}
          allow="autoplay; fullscreen; gamepad"
          loading="eager"
          sandbox={isInlineHtml ? 'allow-scripts' : 'allow-scripts allow-same-origin allow-pointer-lock'}
        />
      </div>
    </section>
  );
}

function ArcadeContent() {
  const [pin, setPin] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [unlockedByEmergencyBypass, setUnlockedByEmergencyBypass] = useState(false);
  const [pinError, setPinError] = useState('');
  const [checkingPin, setCheckingPin] = useState(false);
  const [checkingPinMode, setCheckingPinMode] = useState(true);
  const [pinModeError, setPinModeError] = useState('');
  const [activeGame, setActiveGame] = useState('');
  const [jumpChatCode, setJumpChatCode] = useState('');
  const [gameCatalog, setGameCatalog] = useState(DEFAULT_ARCADE_CATALOG);
  const [catalogError, setCatalogError] = useState('');
  const [gameSearch, setGameSearch] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favoriteState, setFavoriteState] = useState(readArcadeFavorites);

  const checkPinMode = useCallback(async (isActive = () => true, showLoading = true) => {
    if (showLoading) setCheckingPinMode(true);
    setPinModeError('');
    try {
      const response = await fetch('/api/arcade-pin-bypass');
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Could not check Arcade access.');
      if (isActive()) {
        const disabled = result.disabled === true;
        setUnlocked(disabled);
        setUnlockedByEmergencyBypass(disabled);
      }
    } catch (error) {
      console.error('Could not check Arcade PIN mode:', error);
      if (isActive()) setPinModeError('Could not check Arcade access right now. Please try again.');
    } finally {
      if (showLoading && isActive()) setCheckingPinMode(false);
    }
  }, []);

  useEffect(() => {
    if (unlocked && !unlockedByEmergencyBypass) return undefined;
    let active = true;
    checkPinMode(() => active, !unlocked);
    const interval = window.setInterval(() => checkPinMode(() => active, false), 15_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [checkPinMode, unlocked, unlockedByEmergencyBypass]);

  useEffect(() => {
    let active = true;
    fetch('/api/arcade-catalog')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not load the Arcade catalog.');
        if (active) {
          setGameCatalog(normalizeArcadeCatalog(result.catalog));
          setCatalogError(result.warning || '');
        }
      })
      .catch((error) => {
        console.error('Could not load the Arcade catalog:', error);
        if (active) setCatalogError('Live Arcade settings could not be loaded; showing the default catalog.');
      });
    return () => { active = false; };
  }, []);

  const submitPin = async (event) => {
    event.preventDefault();
    setCheckingPin(true);
    setPinError('');

    try {
      const response = await fetch('/api/verify-arcade-pin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pin }),
      });
      const result = await response.json();
      if (response.ok && result.verified) {
        setUnlocked(true);
        setUnlockedByEmergencyBypass(result.pinDisabled === true);
        setPinError('');
      } else {
        setPin('');
        setPinError(result.error || 'That PIN did not match. Please try again.');
      }
    } catch {
      setPinError('Could not verify the PIN. Please try again.');
    } finally {
      setCheckingPin(false);
    }
  };

  const toggleFavorite = (gameId) => {
    const nextFavorites = new Set(favoriteState.gameIds);
    if (nextFavorites.has(gameId)) {
      nextFavorites.delete(gameId);
    } else {
      nextFavorites.add(gameId);
    }

    const gameIds = [...nextFavorites];
    let warning = '';
    try {
      window.localStorage.setItem(ARCADE_FAVORITES_STORAGE_KEY, JSON.stringify(gameIds));
    } catch {
      warning = 'Favorites could not be saved. They will be available until you leave this page.';
    }
    setFavoriteState({ gameIds, warning });
  };

  const enabledGames = gameCatalog.filter((game) => game.enabled);
  const favoriteGameIds = new Set(favoriteState.gameIds);
  const visibleGames = searchArcadeGames(enabledGames, gameSearch)
    .filter((game) => !favoritesOnly || favoriteGameIds.has(game.id));
  const favoriteCount = enabledGames.filter((game) => favoriteGameIds.has(game.id)).length;
  const activeCatalogGame = gameCatalog.find((game) => game.id === activeGame);
  const activeGameUsesFrame = ['embed', 'html'].includes(activeCatalogGame?.type);

  return (
    <main className={`arcade-page ${activeGameUsesFrame ? 'arcade-page--wide-game' : ''}`}>
      <header className="arcade-header">
        <p className="arcade-eyebrow">AFTER HOURS · SIDE QUESTS</p>
        <h1>Pick a side quest<span>!</span></h1>
        <p className="arcade-lede">Arcade-made and hosted mini-games. One screen. Absolutely no productivity.</p>
      </header>

      {!unlocked && checkingPinMode ? (
        <section className="arcade-panel" aria-live="polite">
          <p className="arcade-note">Checking Arcade access…</p>
        </section>
      ) : !unlocked && pinModeError ? (
        <section className="arcade-panel" aria-labelledby="arcade-access-error-title">
          <h2 id="arcade-access-error-title">Arcade access is unavailable</h2>
          <p className="arcade-error" role="alert">{pinModeError}</p>
          <button type="button" className="arcade-button" onClick={() => checkPinMode()}>
            Try again
          </button>
        </section>
      ) : !unlocked ? (
        <section className="arcade-panel" aria-labelledby="arcade-pin-title">
          <h2 id="arcade-pin-title">Enter the demo PIN</h2>
          <p>Enter the four-digit code to open the game dashboard.</p>
          <form className="arcade-pin-form" onSubmit={submitPin}>
            <label htmlFor="arcade-pin">PIN</label>
            <input
              id="arcade-pin"
              type="password"
              inputMode="numeric"
              pattern="[0-9]{4}"
              maxLength={4}
              autoComplete="off"
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              aria-describedby={pinError ? 'arcade-pin-error' : 'arcade-pin-note'}
              required
            />
            {pinError && <p id="arcade-pin-error" className="arcade-error" role="alert">{pinError}</p>}
            <button type="submit" className="arcade-button" disabled={checkingPin}>
              {checkingPin ? 'Checking…' : 'Unlock dashboard'}
            </button>
          </form>
          <p id="arcade-pin-note" className="arcade-note">
            Demo only: the PIN is a light gate, not security for private content. Game files are still public.
          </p>
        </section>
      ) : activeGame ? (
        <>
          <AdminCallAlert
            onJumpToChatRoom={(code) => {
              setJumpChatCode(code);
              setActiveGame('chat');
            }}
          />
          <ArcadeProfilePanel />
          <section className={`arcade-panel ${activeGameUsesFrame ? 'arcade-panel--wide-game' : ''}`}>
            <button type="button" className="arcade-back-button" onClick={() => setActiveGame('')}>
              ← All games
            </button>
            {activeGame === 'guess' && <GuessingGame />}
            {activeGame === 'tic-tac-toe' && <TicTacToe />}
            {activeGame === 'coinflip' && <CoinFlip />}
            {activeGame === 'reaction' && <ReactionTest />}
            {activeGame === 'space-tap' && <SpeedTapGame variant="space-tap" />}
            {activeGame === 'click-speed' && <SpeedTapGame variant="click-speed" />}
            {activeGame === 'cup-hide' && <CupHide />}
            {activeGame === 'chat' && (
              <ArcadeChat
                initialJoinCode={jumpChatCode}
                onClearInitialJoinCode={() => setJumpChatCode('')}
              />
            )}
            {activeGame === 'territory' && <TerritoryGame />}
            {activeGame === 'runner' && <EndlessRunner />}
            {activeGame === 'snake' && <SnakeGame />}
            {activeGame === 'tetris' && <TetrisGame />}
            {activeGame === 'space' && (
              <Suspense fallback={<p className="arcade-note">Charging the shields…</p>}>
                <SpaceShooter />
              </Suspense>
            )}
            {activeGameUsesFrame && <EmbeddedGame key={activeCatalogGame.id} game={activeCatalogGame} />}
            {activeGame === 'pulse-runner' && (
              <Suspense fallback={<p className="arcade-note">Lining up the beat…</p>}>
                <PulseRunner />
              </Suspense>
            )}
            {activeGame === 'voxel-shooter' && (
              <Suspense fallback={<p className="arcade-note">Building the arena…</p>}>
                <VoxelShooter />
              </Suspense>
            )}
          </section>
          {activeGame !== 'chat' && (
            <AfterHoursChatDock onOpenFullChat={() => setActiveGame('chat')} />
          )}
        </>
      ) : (
        <>
          <AdminCallAlert
            onJumpToChatRoom={(code) => {
              setJumpChatCode(code);
              setActiveGame('chat');
            }}
          />
          <ArcadeProfilePanel />
          <ArcadeRules />
          <section className="arcade-dashboard" aria-label="Game dashboard">
          <p className="arcade-note">
            Pick a tiny world or a place to hang out. Games from external sites run in an embedded frame.
          </p>
          {catalogError && <p className="arcade-note" role="status">{catalogError}</p>}
          <div className="arcade-game-discovery">
            <label htmlFor="arcade-game-search">
              Find a game
              <input
                id="arcade-game-search"
                type="search"
                value={gameSearch}
                onChange={(event) => setGameSearch(event.target.value)}
                placeholder="Search games and descriptions"
              />
            </label>
            <div className="arcade-game-discovery-actions">
              <button
                type="button"
                className="arcade-quiet-button"
                aria-pressed={favoritesOnly}
                onClick={() => setFavoritesOnly((current) => !current)}
              >
                {favoritesOnly ? '★ Showing favorites' : `☆ Favorites (${favoriteCount})`}
              </button>
              <button
                type="button"
                className="arcade-button"
                disabled={visibleGames.length === 0}
                onClick={() => {
                  const pickedGame = visibleGames[Math.floor(Math.random() * visibleGames.length)];
                  if (pickedGame) setActiveGame(pickedGame.id);
                }}
              >
                Surprise me
              </button>
            </div>
          </div>
          {favoriteState.warning && <p className="arcade-note" role="status">{favoriteState.warning}</p>}
          <p className="arcade-note" aria-live="polite">
            Showing {visibleGames.length} of {enabledGames.length} games
          </p>
          <div className="arcade-game-grid">
            {visibleGames.map((game) => (
              <article
                className="arcade-game-card"
                key={game.id}
                style={game.color ? { '--game-accent': game.color } : undefined}
              >
                <button
                  type="button"
                  className="arcade-game-favorite"
                  aria-label={`${favoriteGameIds.has(game.id) ? 'Remove' : 'Add'} ${game.title} ${favoriteGameIds.has(game.id) ? 'from' : 'to'} favorites`}
                  aria-pressed={favoriteGameIds.has(game.id)}
                  onClick={() => toggleFavorite(game.id)}
                >
                  <span aria-hidden="true">{favoriteGameIds.has(game.id) ? '★' : '☆'}</span>
                </button>
                <span className="arcade-game-icon" aria-hidden="true">{game.icon}</span>
                <h2>{game.title}</h2>
                <p>{game.description}</p>
                <button type="button" className="arcade-button" onClick={() => setActiveGame(game.id)}>
                  {game.type === 'chat' ? 'Join chat' : 'Play'}
                </button>
              </article>
            ))}
            {visibleGames.length === 0 && (
              <div className="arcade-game-empty" role="status">
                <p>No games match those filters.</p>
                <button
                  type="button"
                  className="arcade-quiet-button"
                  onClick={() => {
                    setGameSearch('');
                    setFavoritesOnly(false);
                  }}
                >
                  Clear search and filters
                </button>
              </div>
            )}
          </div>
          </section>
          <AfterHoursChatDock onOpenFullChat={() => setActiveGame('chat')} />
        </>
      )}
    </main>
  );
}

export default function Arcade() {
  return (
    <ArcadeProfileProvider>
      <AfterHoursChatProvider>
        <ArcadeContent />
      </AfterHoursChatProvider>
    </ArcadeProfileProvider>
  );
}
