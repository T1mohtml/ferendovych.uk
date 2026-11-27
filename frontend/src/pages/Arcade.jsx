import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import './Arcade.css';
import SnakeGame from './arcade/SnakeGame.jsx';
import TetrisGame from './arcade/TetrisGame.jsx';
import TicTacToe from './arcade/TicTacToe.jsx';
import CoinFlip from './arcade/CoinFlip.jsx';
import ArcadeChat from './arcade/ArcadeChat.jsx';
import OnlineScoreRoom from './arcade/OnlineScoreRoom.jsx';
import ArcadeProfilePanel from './arcade/ArcadeProfile.jsx';
import { ArcadeProfileProvider } from './arcade/ArcadeProfileContext.js';
import TerritoryOnline from './arcade/TerritoryOnline.jsx';
import { createObstacleRow } from './arcade/runnerLogic.js';

const SpaceShooter = lazy(() => import('./arcade/SpaceShooter.jsx'));
const PulseRunner = lazy(() => import('./arcade/PulseRunner.jsx'));
const VoxelShooter = lazy(() => import('./arcade/VoxelShooter.jsx'));

const DEMO_PIN = '5643';
const TERRITORY_SIZES = {
  small: { label: 'Small', width: 18, height: 12 },
  medium: { label: 'Medium', width: 24, height: 16 },
  large: { label: 'Large', width: 30, height: 20 },
};
const RUNNER_ROWS = 7;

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

function ArcadeContent() {
  const [pin, setPin] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const [pinError, setPinError] = useState('');
  const [activeGame, setActiveGame] = useState('');

  const submitPin = (event) => {
    event.preventDefault();
    if (pin === DEMO_PIN) {
      setUnlocked(true);
      setPinError('');
      return;
    }

    setPin('');
    setPinError('That PIN did not match. Please try again.');
  };

  return (
    <main className="arcade-page">
      <header className="arcade-header">
        <p className="arcade-eyebrow">AFTER HOURS · SIDE QUESTS</p>
        <h1>Pick a side quest<span>!</span></h1>
        <p className="arcade-lede">Eleven homemade distractions. One screen. Absolutely no productivity.</p>
      </header>

      {!unlocked ? (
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
            <button type="submit" className="arcade-button">Unlock dashboard</button>
          </form>
          <p id="arcade-pin-note" className="arcade-note">
            Demo only: this PIN is checked in your browser, so it is not real access control. Do not put private content here.
          </p>
        </section>
      ) : activeGame ? (
        <>
          <ArcadeProfilePanel />
          <section className="arcade-panel">
            <button type="button" className="arcade-back-button" onClick={() => setActiveGame('')}>
              ← All games
            </button>
            {activeGame === 'guess' && <GuessingGame />}
            {activeGame === 'tic-tac-toe' && <TicTacToe />}
            {activeGame === 'coinflip' && <CoinFlip />}
            {activeGame === 'chat' && <ArcadeChat />}
            {activeGame === 'territory' && <TerritoryGame />}
            {activeGame === 'runner' && <EndlessRunner />}
            {activeGame === 'snake' && <SnakeGame />}
            {activeGame === 'tetris' && <TetrisGame />}
            {activeGame === 'space' && (
              <Suspense fallback={<p className="arcade-note">Charging the shields…</p>}>
                <SpaceShooter />
              </Suspense>
            )}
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
        </>
      ) : (
        <>
          <ArcadeProfilePanel />
          <section className="arcade-dashboard" aria-label="Game dashboard">
          <p className="arcade-note">
            Ten tiny worlds and one place to hang out, made to waste a spare five minutes. Pick your poison.
          </p>
          <div className="arcade-game-grid">
            <article className="arcade-game-card">
              <span className="arcade-game-icon" aria-hidden="true">🔢</span>
              <h2>Lucky Number</h2>
              <p>The computer picked a number. It is not going to help.</p>
              <button type="button" className="arcade-button" onClick={() => setActiveGame('guess')}>Play</button>
            </article>
            <article className="arcade-game-card">
              <span className="arcade-game-icon" aria-hidden="true">⭕</span>
              <h2>Tic-tac-toe</h2>
              <p>Bring a friend, or take your chances against the house bot.</p>
              <button type="button" className="arcade-button" onClick={() => setActiveGame('tic-tac-toe')}>Play</button>
            </article>
            <article className="arcade-game-card">
              <span className="arcade-game-icon" aria-hidden="true">🪙</span>
              <h2>Coin Flip</h2>
              <p>Call heads or tails against a bot or a friend. Set the score and flip.</p>
              <button type="button" className="arcade-button" onClick={() => setActiveGame('coinflip')}>Play</button>
            </article>
            <article className="arcade-game-card">
              <span className="arcade-game-icon" aria-hidden="true">🟩</span>
              <h2>Territory Loop</h2>
              <p>Leave the nest, draw a loop, and try not to eat your own trail.</p>
              <button type="button" className="arcade-button" onClick={() => setActiveGame('territory')}>Play</button>
            </article>
            <article className="arcade-game-card">
              <span className="arcade-game-icon" aria-hidden="true">🏃</span>
              <h2>Endless Lane Dodge</h2>
              <p>Bad traffic, one questionable driver, and never a completely blocked wall.</p>
              <button type="button" className="arcade-button" onClick={() => setActiveGame('runner')}>Play</button>
            </article>
            <article className="arcade-game-card">
              <span className="arcade-game-icon" aria-hidden="true">🐍</span>
              <h2>Snake</h2>
              <p>Eat the dots, grow forever, and do not meet your own tail.</p>
              <button type="button" className="arcade-button" onClick={() => setActiveGame('snake')}>Play</button>
            </article>
            <article className="arcade-game-card">
              <span className="arcade-game-icon" aria-hidden="true">🧱</span>
              <h2>Tetris</h2>
              <p>Stack shapes until gravity files a complaint.</p>
              <button type="button" className="arcade-button" onClick={() => setActiveGame('tetris')}>Play</button>
            </article>
            <article className="arcade-game-card">
              <span className="arcade-game-icon" aria-hidden="true">🚀</span>
              <h2>Star Scrapper</h2>
              <p>Three lives, alien return fire, and bigger bounties for tougher ships.</p>
              <button type="button" className="arcade-button" onClick={() => setActiveGame('space')}>Play</button>
            </article>
            <article className="arcade-game-card">
              <span className="arcade-game-icon" aria-hidden="true">💠</span>
              <h2>Vector Rush</h2>
              <p>Eight original levels. Jump, fly, flip gravity, and ride the beat.</p>
              <button type="button" className="arcade-button" onClick={() => setActiveGame('pulse-runner')}>Play</button>
            </article>
            <article className="arcade-game-card">
              <span className="arcade-game-icon" aria-hidden="true">🧊</span>
              <h2>Blockout Arena</h2>
              <p>A blocky online arena shooter. Build a squad or battle everyone.</p>
              <button type="button" className="arcade-button" onClick={() => setActiveGame('voxel-shooter')}>Play</button>
            </article>
            <article className="arcade-game-card">
              <span className="arcade-game-icon" aria-hidden="true">💬</span>
              <h2>After-hours chat</h2>
              <p>Find a public room or make a private hangout with friends.</p>
              <button type="button" className="arcade-button" onClick={() => setActiveGame('chat')}>Join chat</button>
            </article>
          </div>
          </section>
        </>
      )}
    </main>
  );
}

export default function Arcade() {
  return (
    <ArcadeProfileProvider>
      <ArcadeContent />
    </ArcadeProfileProvider>
  );
}
