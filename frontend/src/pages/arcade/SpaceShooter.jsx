import { useEffect, useRef, useState } from 'react';
import { createAimedShot } from './spaceShooterLogic.js';
import OnlineScoreRoom from './OnlineScoreRoom.jsx';

const WIDTH = 640;
const HEIGHT = 480;
const PLAYER_Y = HEIGHT - 52;
const PLAYER_SPEED = 300;
const ALIEN_COLORS = ['#89f58b', '#64d8ff', '#fa7ee8'];

function createWave(wave) {
  const aliens = [];
  for (let row = 0; row < 2; row += 1) {
    for (let column = 0; column < 6; column += 1) {
      const maxHealth = ((column + row * 2 + wave - 1) % 3) + 1;
      aliens.push({
        x: 90 + column * 92,
        y: 76 + row * 54,
        health: maxHealth,
        maxHealth,
        color: ALIEN_COLORS[maxHealth - 1],
      });
    }
  }
  return aliens;
}

function createGame(phase = 'ready') {
  return {
    phase,
    score: 0,
    lives: 3,
    wave: 1,
    player: { x: WIDTH / 2, cooldown: 0, invulnerability: 0 },
    aliens: createWave(1),
    playerShots: [],
    alienShots: [],
    alienDirection: 1,
    alienSpeed: 30,
    alienShotTimer: 1,
  };
}

function updateGame(game, controls, delta) {
  const player = game.player;
  const direction = Number(controls.right) - Number(controls.left);
  player.x = Math.max(24, Math.min(WIDTH - 24, player.x + direction * PLAYER_SPEED * delta));
  player.cooldown = Math.max(0, player.cooldown - delta);
  player.invulnerability = Math.max(0, player.invulnerability - delta);

  if (controls.fire && player.cooldown === 0) {
    game.playerShots.push({ x: player.x, y: PLAYER_Y - 18, speed: 430 });
    player.cooldown = 0.22;
  }

  game.playerShots = game.playerShots.filter((shot) => {
    shot.y -= shot.speed * delta;
    return shot.y > -12;
  });
  game.alienShots = game.alienShots.filter((shot) => {
    shot.x += shot.velocityX * delta;
    shot.y += shot.velocityY * delta;
    return shot.x > -12 && shot.x < WIDTH + 12 && shot.y < HEIGHT + 12;
  });

  const edgeReached = game.aliens.some((alien) => (
    alien.x + game.alienDirection * game.alienSpeed * delta < 28
    || alien.x + game.alienDirection * game.alienSpeed * delta > WIDTH - 28
  ));
  if (edgeReached) {
    game.alienDirection *= -1;
    game.aliens.forEach((alien) => { alien.y += 18; });
  } else {
    game.aliens.forEach((alien) => {
      alien.x += game.alienDirection * game.alienSpeed * delta;
    });
  }

  game.playerShots = game.playerShots.filter((shot) => {
    const target = game.aliens.find((alien) => alien.health > 0 && (
      Math.abs(alien.x - shot.x) < 20 && Math.abs(alien.y - shot.y) < 17
    ));
    if (!target) return true;
    target.health -= 1;
    if (target.health === 0) game.score += target.maxHealth * 100;
    return false;
  });
  game.aliens = game.aliens.filter((alien) => alien.health > 0);

  game.alienShotTimer -= delta;
  if (game.aliens.length > 0 && game.alienShotTimer <= 0) {
    const shooter = game.aliens[Math.floor(Math.random() * game.aliens.length)];
    const speed = 190 + game.wave * 12;
    game.alienShots.push(createAimedShot(
      { x: shooter.x, y: shooter.y + 14 },
      { x: player.x, y: PLAYER_Y },
      speed,
    ));
    game.alienShotTimer = Math.max(0.38, 1.1 - game.wave * 0.06);
  }

  const shotHitPlayer = game.alienShots.some((shot) => (
    Math.abs(shot.x - player.x) < 17 && Math.abs(shot.y - PLAYER_Y) < 18
  ));
  const invaderReachedBottom = game.aliens.some((alien) => alien.y >= PLAYER_Y - 30);
  if ((shotHitPlayer || invaderReachedBottom) && player.invulnerability === 0) {
    game.lives -= 1;
    player.invulnerability = 1.35;
    if (invaderReachedBottom) {
      game.aliens = game.aliens.filter((alien) => alien.y < PLAYER_Y - 30);
    }
  }
  if (shotHitPlayer) {
    game.alienShots = game.alienShots.filter((shot) => (
      !(Math.abs(shot.x - player.x) < 17 && Math.abs(shot.y - PLAYER_Y) < 18)
    ));
  }

  if (game.lives <= 0) {
    game.lives = 0;
    game.phase = 'gameover';
    return;
  }

  if (game.aliens.length === 0) {
    game.score += 250;
    game.wave += 1;
    game.aliens = createWave(game.wave);
    game.alienSpeed = 30 + game.wave * 7;
    game.alienShotTimer = 0.8;
  }
}

function drawShip(context, x, y, invulnerable, time) {
  if (invulnerable > 0 && Math.floor(time / 80) % 2 === 0) return;
  context.save();
  context.translate(x, y);
  context.shadowBlur = 18;
  context.shadowColor = '#71f7da';
  context.fillStyle = '#71f7da';
  context.beginPath();
  context.moveTo(0, -21);
  context.lineTo(17, 15);
  context.lineTo(6, 10);
  context.lineTo(0, 15);
  context.lineTo(-6, 10);
  context.lineTo(-17, 15);
  context.closePath();
  context.fill();
  context.fillStyle = '#f6c453';
  context.beginPath();
  context.moveTo(-5, 15);
  context.lineTo(0, 25 + Math.sin(time / 45) * 3);
  context.lineTo(5, 15);
  context.fill();
  context.restore();
}

function drawAlien(context, alien, time) {
  const bob = Math.sin(time / 220 + alien.x) * 2;
  context.save();
  context.translate(alien.x, alien.y + bob);
  context.shadowBlur = 13;
  context.shadowColor = alien.color;
  context.fillStyle = alien.color;
  context.beginPath();
  context.moveTo(-17, -2);
  context.quadraticCurveTo(-15, -16, 0, -16);
  context.quadraticCurveTo(15, -16, 17, -2);
  context.lineTo(23, 8);
  context.lineTo(12, 5);
  context.lineTo(7, 13);
  context.lineTo(0, 7);
  context.lineTo(-7, 13);
  context.lineTo(-12, 5);
  context.lineTo(-23, 8);
  context.closePath();
  context.fill();
  context.shadowBlur = 0;
  context.fillStyle = '#0c1022';
  context.fillRect(-8, -5, 4, 5);
  context.fillRect(4, -5, 4, 5);

  if (alien.maxHealth > 1) {
    for (let point = 0; point < alien.maxHealth; point += 1) {
      context.fillStyle = point < alien.health ? '#fff' : 'rgba(255,255,255,0.2)';
      context.fillRect(-alien.maxHealth * 3 + point * 7, 19, 5, 2);
    }
  }
  context.restore();
}

function drawScene(context, game, stars, time) {
  const background = context.createLinearGradient(0, 0, 0, HEIGHT);
  background.addColorStop(0, '#090d25');
  background.addColorStop(1, '#17102c');
  context.fillStyle = background;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  const nebula = context.createRadialGradient(WIDTH * 0.72, HEIGHT * 0.35, 10, WIDTH * 0.72, HEIGHT * 0.35, 300);
  nebula.addColorStop(0, 'rgba(73, 79, 163, 0.22)');
  nebula.addColorStop(1, 'rgba(73, 79, 163, 0)');
  context.fillStyle = nebula;
  context.fillRect(0, 0, WIDTH, HEIGHT);

  stars.forEach((star) => {
    context.globalAlpha = star.opacity * (0.65 + Math.sin(time / 300 + star.x) * 0.25);
    context.fillStyle = '#d7e5ff';
    context.fillRect(star.x, star.y, star.size, star.size);
  });
  context.globalAlpha = 1;

  context.strokeStyle = 'rgba(130, 153, 222, 0.1)';
  context.setLineDash([3, 10]);
  context.beginPath();
  context.moveTo(0, HEIGHT - 35);
  context.lineTo(WIDTH, HEIGHT - 35);
  context.stroke();
  context.setLineDash([]);

  game.aliens.forEach((alien) => drawAlien(context, alien, time));
  game.playerShots.forEach((shot) => {
    context.shadowBlur = 12;
    context.shadowColor = '#71f7da';
    context.fillStyle = '#d0fff5';
    context.fillRect(shot.x - 2, shot.y - 8, 4, 16);
  });
  game.alienShots.forEach((shot) => {
    context.shadowBlur = 10;
    context.shadowColor = '#fb7185';
    context.fillStyle = '#ffb2bd';
    context.fillRect(shot.x - 2, shot.y - 5, 4, 10);
  });
  context.shadowBlur = 0;
  drawShip(context, game.player.x, PLAYER_Y, game.player.invulnerability, time);
}

function createStars() {
  return Array.from({ length: 85 }, () => ({
    x: Math.random() * WIDTH,
    y: Math.random() * HEIGHT,
    size: Math.random() * 2 + 1,
    speed: Math.random() * 22 + 8,
    opacity: Math.random() * 0.55 + 0.2,
  }));
}

export default function SpaceShooter() {
  const canvasRef = useRef(null);
  const gameRef = useRef(createGame());
  const controlsRef = useRef({ left: false, right: false, fire: false });
  const [hud, setHud] = useState({ phase: 'ready', score: 0, lives: 3, wave: 1 });

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');
    const stars = createStars();
    let frameId;
    let previousTime = 0;
    let lastHudUpdate = 0;
    let lastHud = { phase: 'ready', score: 0, lives: 3, wave: 1 };

    const animate = (time) => {
      const game = gameRef.current;
      const delta = previousTime ? Math.min((time - previousTime) / 1000, 0.05) : 0;
      previousTime = time;

      if (game.phase === 'running') {
        stars.forEach((star) => {
          star.y += star.speed * delta;
          if (star.y > HEIGHT) {
            star.y = 0;
            star.x = Math.random() * WIDTH;
          }
        });
        updateGame(game, controlsRef.current, delta);
      }

      drawScene(context, game, stars, time);
      if (time - lastHudUpdate > 100) {
        const nextHud = { phase: game.phase, score: game.score, lives: game.lives, wave: game.wave };
        if (
          nextHud.phase !== lastHud.phase
          || nextHud.score !== lastHud.score
          || nextHud.lives !== lastHud.lives
          || nextHud.wave !== lastHud.wave
        ) {
          lastHud = nextHud;
          setHud(nextHud);
        }
        lastHudUpdate = time;
      }
      frameId = window.requestAnimationFrame(animate);
    };

    const onKeyDown = (event) => {
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      const key = event.key.toLowerCase();
      if (gameRef.current.phase !== 'running') return;
      if (['arrowleft', 'arrowright', ' ', 'a', 'd'].includes(key)) event.preventDefault();
      if (key === 'arrowleft' || key === 'a') controlsRef.current.left = true;
      if (key === 'arrowright' || key === 'd') controlsRef.current.right = true;
      if (key === ' ') controlsRef.current.fire = true;
    };
    const onKeyUp = (event) => {
      const key = event.key.toLowerCase();
      if (key === 'arrowleft' || key === 'a') controlsRef.current.left = false;
      if (key === 'arrowright' || key === 'd') controlsRef.current.right = false;
      if (key === ' ') controlsRef.current.fire = false;
    };
    const releaseControls = () => {
      controlsRef.current = { left: false, right: false, fire: false };
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', releaseControls);
    frameId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', releaseControls);
    };
  }, []);

  const startGame = () => {
    gameRef.current = createGame('running');
    controlsRef.current = { left: false, right: false, fire: false };
    setHud({ phase: 'running', score: 0, lives: 3, wave: 1 });
  };

  const togglePause = () => {
    const game = gameRef.current;
    game.phase = game.phase === 'running' ? 'paused' : 'running';
    controlsRef.current = { left: false, right: false, fire: false };
    setHud((current) => ({ ...current, phase: game.phase }));
  };

  const setControl = (control, value) => {
    controlsRef.current[control] = value;
  };

  const handlePointerDown = (event, control) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setControl(control, true);
  };

  const handlePointerUp = (event, control) => {
    event.preventDefault();
    setControl(control, false);
  };

  const overlay = hud.phase !== 'running';
  const overlayText = hud.phase === 'ready'
    ? 'Ready when you are.'
    : hud.phase === 'paused'
      ? 'Catch your breath.'
      : 'That was a lot of space.';

  return (
    <section className="arcade-game space-game" aria-labelledby="space-game-title">
      <div className="arcade-game-heading">
        <div>
          <h2 id="space-game-title">Star Scrapper</h2>
          <p className="arcade-game-description">Three lives. Their shots aim at your position when fired—keep moving.</p>
        </div>
        <span className="arcade-game-tag">WAVE {hud.wave}</span>
      </div>
      <div className="space-hud" aria-live="polite">
        <span>Score <strong>{hud.score.toLocaleString()}</strong></span>
        <span>Hull <strong className="space-lives" aria-label={`${hud.lives} lives`}>{'♥'.repeat(hud.lives)}{'♡'.repeat(3 - hud.lives)}</strong></span>
        <span>Wave <strong>{hud.wave}</strong></span>
      </div>
      <OnlineScoreRoom
        game="space"
        score={hud.score}
        progress={Math.min(1, (hud.wave - 1) / 10)}
        finished={hud.phase === 'gameover'}
      />
      <div className="space-canvas-wrap">
        <canvas
          ref={canvasRef}
          width={WIDTH}
          height={HEIGHT}
          aria-label="Space shooter. Move with left and right arrows or A and D, hold space to fire."
        />
        {overlay && (
          <div className="space-overlay">
            <p className="arcade-game-tag">{hud.phase === 'gameover' ? 'MISSION ENDED' : 'STAR SCRAPPER'}</p>
            <h3>{overlayText}</h3>
            <p>
              Move with ← → or A/D. Hold Space to fire. Alien shots are aimed when fired, so keep moving.
              Tougher ships take more hits and pay a bigger bounty.
            </p>
            <button type="button" className="arcade-button" onClick={hud.phase === 'paused' ? togglePause : startGame}>
              {hud.phase === 'paused' ? 'Back to it' : hud.phase === 'gameover' ? 'Play again' : 'Launch'}
            </button>
          </div>
        )}
      </div>
      <div className="space-score-key" aria-label="Alien bounty values">
        <span><i className="hp-one" /> 1 hull · 100 pts</span>
        <span><i className="hp-two" /> 2 hull · 200 pts</span>
        <span><i className="hp-three" /> 3 hull · 300 pts</span>
      </div>
      <div className="space-controls">
        <button
          type="button"
          aria-label="Move ship left"
          onPointerDown={(event) => handlePointerDown(event, 'left')}
          onPointerUp={(event) => handlePointerUp(event, 'left')}
          onPointerCancel={(event) => handlePointerUp(event, 'left')}
        >←</button>
        <button
          type="button"
          className="space-fire-button"
          onPointerDown={(event) => handlePointerDown(event, 'fire')}
          onPointerUp={(event) => handlePointerUp(event, 'fire')}
          onPointerCancel={(event) => handlePointerUp(event, 'fire')}
        >FIRE</button>
        <button
          type="button"
          aria-label="Move ship right"
          onPointerDown={(event) => handlePointerDown(event, 'right')}
          onPointerUp={(event) => handlePointerUp(event, 'right')}
          onPointerCancel={(event) => handlePointerUp(event, 'right')}
        >→</button>
      </div>
      {hud.phase === 'running' && (
        <button type="button" className="arcade-quiet-button" onClick={togglePause}>Pause</button>
      )}
    </section>
  );
}
