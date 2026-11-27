import { lazy, Suspense, useEffect, useState } from 'react';

const TicTacToeOnline = lazy(() => import('./TicTacToeOnline.jsx'));

const WIN_LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

function findWinner(squares) {
  for (const [first, second, third] of WIN_LINES) {
    if (squares[first] && squares[first] === squares[second] && squares[first] === squares[third]) {
      return squares[first];
    }
  }

  return null;
}

function scorePosition(squares, isBotTurn, depth) {
  const winner = findWinner(squares);
  if (winner === 'O') return 10 - depth;
  if (winner === 'X') return depth - 10;
  if (squares.every(Boolean)) return 0;

  let bestScore = isBotTurn ? -Infinity : Infinity;
  squares.forEach((square, index) => {
    if (square) return;
    const nextSquares = [...squares];
    nextSquares[index] = isBotTurn ? 'O' : 'X';
    const score = scorePosition(nextSquares, !isBotTurn, depth + 1);
    bestScore = isBotTurn ? Math.max(bestScore, score) : Math.min(bestScore, score);
  });

  return bestScore;
}

function chooseBotMove(squares) {
  let bestScore = -Infinity;
  const bestMoves = [];

  squares.forEach((square, index) => {
    if (square) return;
    const nextSquares = [...squares];
    nextSquares[index] = 'O';
    const score = scorePosition(nextSquares, false, 1);
    if (score > bestScore) {
      bestScore = score;
      bestMoves.length = 0;
      bestMoves.push(index);
    } else if (score === bestScore) {
      bestMoves.push(index);
    }
  });

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

export default function TicTacToe() {
  const [mode, setMode] = useState('');
  const [squares, setSquares] = useState(() => Array(9).fill(null));
  const winner = findWinner(squares);
  const isDraw = !winner && squares.every(Boolean);
  const moveCount = squares.filter(Boolean).length;
  const botTurn = mode === 'bot' && moveCount % 2 === 1 && !winner && !isDraw;

  useEffect(() => {
    if (!botTurn) return undefined;

    const timer = window.setTimeout(() => {
      setSquares((current) => {
        if (findWinner(current) || current.every(Boolean)) return current;
        const move = chooseBotMove(current);
        if (move === undefined) return current;
        const nextSquares = [...current];
        nextSquares[move] = 'O';
        return nextSquares;
      });
    }, 350);

    return () => window.clearTimeout(timer);
  }, [botTurn]);

  const resetRound = () => setSquares(Array(9).fill(null));
  const changeMode = () => {
    resetRound();
    setMode('');
  };

  if (mode === 'online') {
    return (
      <Suspense fallback={<p className="arcade-game-message">Loading invite room…</p>}>
        <TicTacToeOnline onExit={changeMode} />
      </Suspense>
    );
  }

  const playSquare = (index) => {
    if (!mode || squares[index] || winner || isDraw || botTurn) return;
    const nextSquares = [...squares];
    nextSquares[index] = mode === 'bot' ? 'X' : moveCount % 2 === 0 ? 'X' : 'O';
    setSquares(nextSquares);
  };

  let status = "Choose how you want to play.";
  if (winner) {
    status = mode === 'bot'
      ? winner === 'X' ? 'You beat the house.' : 'The bot got you this time.'
      : `${winner} takes the round!`;
  } else if (isDraw) {
    status = 'A perfectly annoying draw.';
  } else if (mode === 'bot' && botTurn) {
    status = 'The bot is thinking…';
  } else if (mode === 'bot') {
    status = 'Your move. You are X.';
  } else if (mode === 'local') {
    status = `${moveCount % 2 === 0 ? 'X' : 'O'} to play`;
  }

  return (
    <section className="arcade-game" aria-labelledby="tic-tac-toe-title">
      <div className="arcade-game-heading">
        <div>
          <h2 id="tic-tac-toe-title">Tic-tac-toe</h2>
          <p className="arcade-game-description">Tiny board. Surprisingly personal.</p>
        </div>
        {mode && <span className="arcade-game-tag">{mode === 'bot' ? 'vs the house' : 'pass & play'}</span>}
      </div>

      {!mode ? (
        <div className="arcade-mode-picker">
          <button type="button" className="arcade-mode-card" onClick={() => setMode('local')}>
            <span aria-hidden="true">🧑‍🤝‍🧑</span>
            <strong>Pass &amp; play</strong>
            <small>Two people, one screen</small>
          </button>
          <button type="button" className="arcade-mode-card" onClick={() => setMode('bot')}>
            <span aria-hidden="true">🤖</span>
            <strong>Take on the bot</strong>
            <small>You are X. The bot plays O.</small>
          </button>
          <button type="button" className="arcade-mode-card" onClick={() => setMode('online')}>
            <span aria-hidden="true">🌐</span>
            <strong>Invite a friend</strong>
            <small>Play live with a room code.</small>
          </button>
        </div>
      ) : (
        <>
          <p className="arcade-game-message" aria-live="polite">{status}</p>
          <div className="arcade-board" aria-label="Tic-tac-toe board">
            {squares.map((square, index) => (
              <button
                key={index}
                type="button"
                className={`arcade-square${square ? ` is-${square.toLowerCase()}` : ''}`}
                onClick={() => playSquare(index)}
                aria-label={`Square ${index + 1}${square ? `: ${square}` : ''}`}
                disabled={Boolean(square) || Boolean(winner) || isDraw || botTurn}
              >
                {square}
              </button>
            ))}
          </div>
          <div className="arcade-game-controls">
            {(winner || isDraw) && (
              <button type="button" className="arcade-button" onClick={resetRound}>Run it back</button>
            )}
            <button type="button" className="arcade-quiet-button" onClick={changeMode}>Change mode</button>
          </div>
        </>
      )}
    </section>
  );
}
