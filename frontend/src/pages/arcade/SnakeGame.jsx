import { useCallback, useEffect, useRef, useState } from 'react';
import OnlineScoreRoom from './OnlineScoreRoom.jsx';

const COLUMNS = 20;
const ROWS = 14;
const STARTING_SNAKE = [
  { x: 8, y: 7 },
  { x: 7, y: 7 },
  { x: 6, y: 7 },
];

function createFood(snake) {
  const openCells = [];
  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLUMNS; x += 1) {
      if (!snake.some((segment) => segment.x === x && segment.y === y)) {
        openCells.push({ x, y });
      }
    }
  }
  if (openCells.length === 0) return null;
  return openCells[Math.floor(Math.random() * openCells.length)];
}

function createGame() {
  const snake = STARTING_SNAKE.map((segment) => ({ ...segment }));
  return {
    snake,
    food: createFood(snake),
    score: 0,
    running: false,
    started: false,
    gameOver: false,
    won: false,
  };
}

function advanceGame(game, direction) {
  if (!game.running || game.gameOver) return game;

  const head = game.snake[0];
  const nextHead = { x: head.x + direction.x, y: head.y + direction.y };
  const eating = nextHead.x === game.food?.x && nextHead.y === game.food?.y;
  const bodyToCheck = eating ? game.snake : game.snake.slice(0, -1);
  const hitWall = nextHead.x < 0 || nextHead.x >= COLUMNS || nextHead.y < 0 || nextHead.y >= ROWS;
  const hitSelf = bodyToCheck.some((segment) => segment.x === nextHead.x && segment.y === nextHead.y);

  if (hitWall || hitSelf) return { ...game, running: false, gameOver: true };

  const snake = [nextHead, ...(eating ? game.snake : game.snake.slice(0, -1))];
  const food = eating ? createFood(snake) : game.food;
  const won = eating && food === null;

  return {
    ...game,
    snake,
    food,
    score: game.score + (eating ? 1 : 0),
    running: won ? false : game.running,
    gameOver: won,
    won,
  };
}

const DIRECTIONS = {
  ArrowUp: { x: 0, y: -1 }, w: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 }, s: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 }, a: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 }, d: { x: 1, y: 0 },
};

export default function SnakeGame() {
  const [game, setGame] = useState(createGame);
  const directionRef = useRef({ x: 1, y: 0 });

  const changeDirection = useCallback((direction) => {
    const current = directionRef.current;
    if (direction.x === -current.x && direction.y === -current.y) return;
    directionRef.current = direction;
  }, []);

  useEffect(() => {
    if (!game.running) return undefined;

    const onKeyDown = (event) => {
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const direction = DIRECTIONS[event.key] || DIRECTIONS[event.key.toLowerCase()];
      if (!direction) return;
      event.preventDefault();
      changeDirection(direction);
    };

    window.addEventListener('keydown', onKeyDown);
    const speed = Math.max(75, 150 - Math.floor(game.score / 5) * 8);
    const timer = window.setInterval(() => {
      setGame((current) => advanceGame(current, directionRef.current));
    }, speed);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearInterval(timer);
    };
  }, [changeDirection, game.running, game.score]);

  const startGame = () => {
    if (game.gameOver) {
      directionRef.current = { x: 1, y: 0 };
      setGame({ ...createGame(), running: true, started: true });
      return;
    }
    setGame((current) => ({ ...current, running: true, started: true }));
  };

  const status = game.won
    ? 'You filled the whole board. Snake legend.'
    : game.gameOver
      ? `Snake-bit. Final score: ${game.score}.`
      : `Snacks eaten: ${game.score}`;

  return (
    <section className="arcade-game" aria-labelledby="snake-title">
      <div className="arcade-game-heading">
        <div>
          <h2 id="snake-title">Snake</h2>
          <p className="arcade-game-description">Eat the dots. Try not to become your own worst enemy.</p>
        </div>
        <span className="arcade-score-stamp">{String(game.score).padStart(2, '0')}</span>
      </div>
      <p className="arcade-game-message" aria-live="polite">{status}</p>
      <OnlineScoreRoom
        game="snake"
        score={game.score}
        progress={Math.min(1, game.score / 20)}
        finished={game.gameOver}
      />
      <div className="arcade-snake-board" aria-hidden="true">
        {Array.from({ length: COLUMNS * ROWS }, (_, index) => {
          const x = index % COLUMNS;
          const y = Math.floor(index / COLUMNS);
          const isHead = game.snake[0]?.x === x && game.snake[0]?.y === y;
          const isBody = !isHead && game.snake.some((segment) => segment.x === x && segment.y === y);
          const isFood = game.food?.x === x && game.food?.y === y;
          const classes = [
            'arcade-snake-cell',
            isHead ? 'is-snake-head' : '',
            isBody ? 'is-snake-body' : '',
            isFood ? 'is-snake-food' : '',
          ].filter(Boolean).join(' ');
          return <span key={index} className={classes} />;
        })}
      </div>
      <p className="arcade-game-description">Steer with WASD, arrows, or the buttons. The snake gets quicker every five snacks.</p>
      <div className="arcade-snake-controls" aria-label="Snake direction controls">
        <button type="button" aria-label="Move up" onClick={() => changeDirection(DIRECTIONS.ArrowUp)} disabled={!game.running}>↑</button>
        <button type="button" aria-label="Move left" onClick={() => changeDirection(DIRECTIONS.ArrowLeft)} disabled={!game.running}>←</button>
        <button type="button" aria-label="Move down" onClick={() => changeDirection(DIRECTIONS.ArrowDown)} disabled={!game.running}>↓</button>
        <button type="button" aria-label="Move right" onClick={() => changeDirection(DIRECTIONS.ArrowRight)} disabled={!game.running}>→</button>
      </div>
      <div className="arcade-game-controls">
        {!game.running && (
          <button type="button" className="arcade-button" onClick={startGame}>
            {game.gameOver ? 'Play again' : game.started ? 'Resume' : 'Start run'}
          </button>
        )}
        {game.running && (
          <button type="button" className="arcade-quiet-button" onClick={() => setGame((current) => ({ ...current, running: false }))}>
            Pause
          </button>
        )}
      </div>
    </section>
  );
}
