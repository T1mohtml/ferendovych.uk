import { useEffect, useState } from 'react';
import OnlineScoreRoom from './OnlineScoreRoom.jsx';

const COLUMNS = 10;
const ROWS = 20;
const TETROMINOES = [
  { name: 'I', color: '#3dd6d0', shape: [[1, 1, 1, 1]] },
  { name: 'O', color: '#f6c453', shape: [[1, 1], [1, 1]] },
  { name: 'T', color: '#c084fc', shape: [[0, 1, 0], [1, 1, 1]] },
  { name: 'L', color: '#fb923c', shape: [[0, 0, 1], [1, 1, 1]] },
  { name: 'J', color: '#60a5fa', shape: [[1, 0, 0], [1, 1, 1]] },
  { name: 'S', color: '#a3e635', shape: [[0, 1, 1], [1, 1, 0]] },
  { name: 'Z', color: '#fb7185', shape: [[1, 1, 0], [0, 1, 1]] },
];

function createPiece(piece = TETROMINOES[Math.floor(Math.random() * TETROMINOES.length)]) {
  return { ...piece, x: Math.floor((COLUMNS - piece.shape[0].length) / 2), y: 0 };
}

function createGame(running = false) {
  return {
    board: Array.from({ length: ROWS }, () => Array(COLUMNS).fill(null)),
    active: createPiece(),
    next: createPiece(),
    score: 0,
    lines: 0,
    running,
    started: running,
    gameOver: false,
  };
}

function collides(board, piece, x = piece.x, y = piece.y, shape = piece.shape) {
  return shape.some((row, rowIndex) => row.some((cell, columnIndex) => {
    if (!cell) return false;
    const nextX = x + columnIndex;
    const nextY = y + rowIndex;
    return nextX < 0 || nextX >= COLUMNS || nextY >= ROWS || (nextY >= 0 && board[nextY][nextX]);
  }));
}

function rotateShape(shape) {
  return Array.from({ length: shape[0].length }, (_, row) =>
    Array.from({ length: shape.length }, (_, column) => shape[shape.length - 1 - column][row]));
}

function lockPiece(game) {
  const board = game.board.map((row) => [...row]);
  let aboveBoard = false;

  game.active.shape.forEach((row, rowIndex) => {
    row.forEach((cell, columnIndex) => {
      if (!cell) return;
      const x = game.active.x + columnIndex;
      const y = game.active.y + rowIndex;
      if (y < 0) {
        aboveBoard = true;
      } else {
        board[y][x] = game.active.color;
      }
    });
  });

  if (aboveBoard) return { ...game, running: false, gameOver: true };

  const remainingRows = board.filter((row) => row.some((cell) => !cell));
  const cleared = ROWS - remainingRows.length;
  while (remainingRows.length < ROWS) remainingRows.unshift(Array(COLUMNS).fill(null));

  const active = { ...game.next, x: Math.floor((COLUMNS - game.next.shape[0].length) / 2), y: 0 };
  if (collides(remainingRows, active)) {
    return {
      ...game,
      board: remainingRows,
      active,
      running: false,
      gameOver: true,
    };
  }

  const level = Math.floor(game.lines / 10) + 1;
  const lineScores = [0, 100, 300, 500, 800];
  return {
    ...game,
    board: remainingRows,
    active,
    next: createPiece(),
    score: game.score + (lineScores[cleared] || 0) * level,
    lines: game.lines + cleared,
  };
}

function movePiece(game, offsetX, offsetY) {
  if (!game.running) return game;
  const x = game.active.x + offsetX;
  const y = game.active.y + offsetY;
  if (!collides(game.board, game.active, x, y)) {
    return { ...game, active: { ...game.active, x, y }, score: game.score + (offsetY > 0 ? 1 : 0) };
  }
  return offsetY > 0 ? lockPiece(game) : game;
}

function rotatePiece(game) {
  if (!game.running) return game;
  const shape = rotateShape(game.active.shape);
  for (const offset of [0, -1, 1, -2, 2]) {
    if (!collides(game.board, game.active, game.active.x + offset, game.active.y, shape)) {
      return { ...game, active: { ...game.active, x: game.active.x + offset, shape } };
    }
  }
  return game;
}

function dropPiece(game) {
  if (!game.running) return game;
  let active = { ...game.active };
  while (!collides(game.board, active, active.x, active.y + 1)) {
    active = { ...active, y: active.y + 1 };
  }
  const distance = active.y - game.active.y;
  return lockPiece({ ...game, active, score: game.score + distance * 2 });
}

export default function TetrisGame() {
  const [game, setGame] = useState(() => createGame());

  useEffect(() => {
    if (!game.running) return undefined;
    const onKeyDown = (event) => {
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setGame((current) => movePiece(current, -1, 0));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setGame((current) => movePiece(current, 1, 0));
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        setGame((current) => movePiece(current, 0, 1));
      } else if (event.key === 'ArrowUp' || event.key.toLowerCase() === 'x') {
        event.preventDefault();
        setGame((current) => rotatePiece(current));
      } else if (event.code === 'Space') {
        event.preventDefault();
        setGame((current) => dropPiece(current));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    const gravity = Math.max(100, 550 - Math.floor(game.lines / 10) * 50);
    const timer = window.setInterval(() => {
      setGame((current) => movePiece(current, 0, 1));
    }, gravity);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.clearInterval(timer);
    };
  }, [game.lines, game.running]);

  const startGame = () => setGame(createGame(true));
  const visibleBoard = game.board.map((row) => [...row]);
  game.active.shape.forEach((row, rowIndex) => {
    row.forEach((cell, columnIndex) => {
      const x = game.active.x + columnIndex;
      const y = game.active.y + rowIndex;
      if (cell && y >= 0 && y < ROWS && x >= 0 && x < COLUMNS) {
        visibleBoard[y][x] = game.active.color;
      }
    });
  });
  const level = Math.floor(game.lines / 10) + 1;

  return (
    <section className="arcade-game" aria-labelledby="tetris-title">
      <div className="arcade-game-heading">
        <div>
          <h2 id="tetris-title">Tetris</h2>
          <p className="arcade-game-description">Stack shapes until gravity files a complaint.</p>
        </div>
        <span className="arcade-game-tag">LEVEL {level}</span>
      </div>
      <div className="arcade-tetris-stats" aria-live="polite">
        <span>Score <strong>{game.score}</strong></span>
        <span>Lines <strong>{game.lines}</strong></span>
        <span>Level <strong>{level}</strong></span>
      </div>
      <OnlineScoreRoom
        game="tetris"
        score={game.score}
        progress={Math.min(1, game.lines / 40)}
        finished={game.gameOver}
      />
      <div className="arcade-tetris-layout">
        <div className="arcade-tetris-board" aria-label="Tetris game board" aria-hidden="true">
          {visibleBoard.flatMap((row, rowIndex) => row.map((color, columnIndex) => (
            <span
              key={`${rowIndex}-${columnIndex}`}
              className={`arcade-tetris-cell${color ? ' is-filled' : ''}`}
              style={color ? { '--cell-color': color } : undefined}
            />
          )))}
        </div>
        <aside className="arcade-tetris-side">
          <p className="arcade-game-tag">UP NEXT</p>
          <div
            className="arcade-tetris-preview"
            style={{ gridTemplateColumns: `repeat(${game.next.shape[0].length}, 16px)` }}
            aria-hidden="true"
          >
            {game.next.shape.flatMap((row, rowIndex) => row.map((cell, columnIndex) => (
              <span
                key={`${rowIndex}-${columnIndex}`}
                className={`arcade-tetris-preview-cell${cell ? ' is-filled' : ''}`}
                style={cell ? { '--cell-color': game.next.color } : undefined}
              />
            )))}
          </div>
          <p className="arcade-tetris-hint">← → move<br />↑ rotate<br />↓ soft drop<br />Space drop</p>
        </aside>
      </div>
      <div className="arcade-tetris-controls" aria-label="Tetris controls">
        <button type="button" aria-label="Move left" onClick={() => setGame((current) => movePiece(current, -1, 0))} disabled={!game.running}>←</button>
        <button type="button" aria-label="Rotate piece" onClick={() => setGame((current) => rotatePiece(current))} disabled={!game.running}>↻</button>
        <button type="button" aria-label="Move right" onClick={() => setGame((current) => movePiece(current, 1, 0))} disabled={!game.running}>→</button>
        <button type="button" aria-label="Drop piece" onClick={() => setGame((current) => dropPiece(current))} disabled={!game.running}>Drop ↓</button>
      </div>
      <div className="arcade-game-controls">
        {!game.running && (
          <button type="button" className="arcade-button" onClick={startGame}>
            {game.gameOver ? 'Play again' : game.started ? 'Resume' : 'Start game'}
          </button>
        )}
        {game.running && (
          <button type="button" className="arcade-quiet-button" onClick={() => setGame((current) => ({ ...current, running: false }))}>
            Pause
          </button>
        )}
      </div>
      {game.gameOver && <p className="arcade-game-message" aria-live="polite">Game over. Your stack got ambitious.</p>}
    </section>
  );
}
