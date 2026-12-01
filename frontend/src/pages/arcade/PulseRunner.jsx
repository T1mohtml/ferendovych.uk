import { useEffect, useRef, useState } from 'react';
import OnlineScoreRoom from './OnlineScoreRoom.jsx';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CEILING_Y,
  GROUND_Y,
  MODE_META,
  PLAYER_SCREEN_X,
  PLAYER_SIZE,
  PULSE_LEVELS,
  advanceRunner,
  createRunnerState,
  prepareLevel,
} from './pulseRunnerLogic.js';

const LEVELS = PULSE_LEVELS.map(prepareLevel);
const BEAT_NOTES = [220, 261.63, 329.63, 293.66, 196, 261.63, 329.63, 392];

function playTone(context, frequency, type, duration, volume) {
  const start = context.currentTime + 0.01;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

function drawSpike(context, hazard, screenX, accent) {
  const top = hazard.side === 'ceiling' ? CEILING_Y : GROUND_Y - 36;
  const bottom = hazard.side === 'ceiling' ? CEILING_Y + 36 : GROUND_Y;
  context.fillStyle = accent;
  context.shadowColor = accent;
  context.shadowBlur = 12;
  context.beginPath();
  if (hazard.side === 'ceiling') {
    context.moveTo(screenX, top);
    context.lineTo(screenX + 30, top);
    context.lineTo(screenX + 15, bottom);
  } else {
    context.moveTo(screenX, bottom);
    context.lineTo(screenX + 30, bottom);
    context.lineTo(screenX + 15, top);
  }
  context.closePath();
  context.fill();
  context.shadowBlur = 0;
}

function drawHazard(context, hazard, camera, accent) {
  const screenX = hazard.x - camera;
  if (screenX < -100 || screenX > CANVAS_WIDTH + 100) return;

  if (hazard.type === 'spike') {
    drawSpike(context, hazard, screenX, accent);
  } else if (hazard.type === 'block') {
    context.fillStyle = 'rgba(255,255,255,0.12)';
    context.strokeStyle = accent;
    context.lineWidth = 2;
    context.shadowColor = accent;
    context.shadowBlur = 14;
    context.fillRect(screenX, hazard.y, hazard.width, hazard.height);
    context.strokeRect(screenX, hazard.y, hazard.width, hazard.height);
    context.shadowBlur = 0;
  } else if (hazard.type === 'gate') {
    context.fillStyle = 'rgba(255,255,255,0.1)';
    context.strokeStyle = accent;
    context.lineWidth = 2;
    context.shadowColor = accent;
    context.shadowBlur = 13;
    context.fillRect(screenX, CEILING_Y, 24, hazard.gapTop - CEILING_Y);
    context.fillRect(
      screenX,
      hazard.gapTop + hazard.gapHeight,
      24,
      GROUND_Y - hazard.gapTop - hazard.gapHeight,
    );
    context.strokeRect(screenX, CEILING_Y, 24, hazard.gapTop - CEILING_Y);
    context.strokeRect(
      screenX,
      hazard.gapTop + hazard.gapHeight,
      24,
      GROUND_Y - hazard.gapTop - hazard.gapHeight,
    );
    context.shadowBlur = 0;
  } else if (hazard.type === 'orb') {
    context.beginPath();
    context.arc(screenX, hazard.y, hazard.radius + 8, 0, Math.PI * 2);
    context.fillStyle = `${accent}22`;
    context.fill();
    context.beginPath();
    context.arc(screenX, hazard.y, hazard.radius, 0, Math.PI * 2);
    context.fillStyle = accent;
    context.shadowColor = accent;
    context.shadowBlur = 16;
    context.fill();
    context.shadowBlur = 0;
  }
}

function drawPlayer(context, state, accent, time) {
  const size = PLAYER_SIZE;
  const centerY = state.y + size / 2;
  context.save();
  context.translate(PLAYER_SCREEN_X, centerY);
  context.shadowColor = accent;
  context.shadowBlur = 18;
  context.fillStyle = accent;
  context.strokeStyle = '#fff';
  context.lineWidth = 2;

  if (state.mode === 'cube' || state.mode === 'robot') {
    context.rotate(state.angle);
    context.fillRect(-size / 2, -size / 2, size, size);
    context.shadowBlur = 0;
    context.fillStyle = '#101526';
    context.fillRect(-7, -5, 4, 6);
    context.fillRect(4, -5, 4, 6);
    context.fillRect(-5, 5, 10, 3);
    if (state.mode === 'robot') {
      context.strokeStyle = accent;
      context.beginPath();
      context.moveTo(-8, size / 2);
      context.lineTo(-11, size / 2 + 5);
      context.moveTo(8, size / 2);
      context.lineTo(11, size / 2 + 5);
      context.stroke();
    }
  } else if (state.mode === 'ship') {
    context.beginPath();
    context.moveTo(17, 0);
    context.lineTo(-13, -12);
    context.lineTo(-8, 0);
    context.lineTo(-13, 12);
    context.closePath();
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = '#152235';
    context.beginPath();
    context.arc(2, 0, 4, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ffcb75';
    context.beginPath();
    context.moveTo(-12, -5);
    context.lineTo(-22 - Math.sin(time / 40) * 4, 0);
    context.lineTo(-12, 5);
    context.fill();
  } else if (state.mode === 'ball' || state.mode === 'swing') {
    context.rotate(state.angle * 1.7);
    context.beginPath();
    context.arc(0, 0, 14, 0, Math.PI * 2);
    context.fill();
    context.shadowBlur = 0;
    context.strokeStyle = '#182039';
    context.beginPath();
    context.moveTo(-8, 0);
    context.lineTo(8, 0);
    context.moveTo(0, -8);
    context.lineTo(0, 8);
    context.stroke();
  } else if (state.mode === 'ufo') {
    context.beginPath();
    context.ellipse(0, 3, 16, 8, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(0, -2, 9, Math.PI, 0);
    context.fill();
    context.shadowBlur = 0;
    context.fillStyle = '#182039';
    [-7, 0, 7].forEach((x) => context.fillRect(x - 1, 2, 2, 3));
  } else if (state.mode === 'wave') {
    context.rotate(state.angle);
    context.beginPath();
    context.moveTo(15, 0);
    context.lineTo(0, -13);
    context.lineTo(-15, 0);
    context.lineTo(0, 13);
    context.closePath();
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.8)';
    context.stroke();
  } else if (state.mode === 'spider') {
    context.rotate(state.angle * 0.3);
    context.fillRect(-11, -11, 22, 22);
    context.beginPath();
    [-1, 1].forEach((side) => {
      context.moveTo(side * 7, -7);
      context.lineTo(side * 15, -13);
      context.moveTo(side * 7, 7);
      context.lineTo(side * 15, 13);
    });
    context.stroke();
  }

  context.restore();
}

function drawScene(context, state, time) {
  const level = state.level;
  const [sky, deep, accent] = level.colors;
  const camera = state.worldX - PLAYER_SCREEN_X;
  const pulse = 0.5 + Math.sin(time / (60000 / level.bpm) * Math.PI) * 0.08;
  const background = context.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  background.addColorStop(0, sky);
  background.addColorStop(1, deep);
  context.fillStyle = background;
  context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  context.globalAlpha = pulse;
  context.fillStyle = accent;
  context.fillRect(0, 0, CANVAS_WIDTH, 3);
  context.globalAlpha = 1;

  for (let index = 0; index < 17; index += 1) {
    const x = ((index * 67 - camera * 0.22) % (CANVAS_WIDTH + 67) + CANVAS_WIDTH + 67) % (CANVAS_WIDTH + 67);
    const y = 55 + ((index * 47) % 220);
    context.fillStyle = `rgba(255,255,255,${0.18 + (index % 3) * 0.1})`;
    context.fillRect(x, y, 2, 2);
  }

  context.strokeStyle = `${accent}30`;
  context.lineWidth = 1;
  context.beginPath();
  for (let x = -((camera * 0.55) % 48); x < CANVAS_WIDTH; x += 48) {
    context.moveTo(x, CEILING_Y);
    context.lineTo(x, GROUND_Y);
  }
  for (let y = CEILING_Y; y <= GROUND_Y; y += 48) {
    context.moveTo(0, y);
    context.lineTo(CANVAS_WIDTH, y);
  }
  context.stroke();

  context.fillStyle = 'rgba(0,0,0,0.28)';
  context.fillRect(0, GROUND_Y, CANVAS_WIDTH, CANVAS_HEIGHT - GROUND_Y);
  context.strokeStyle = accent;
  context.lineWidth = 3;
  context.shadowColor = accent;
  context.shadowBlur = 12;
  context.beginPath();
  context.moveTo(0, GROUND_Y);
  context.lineTo(CANVAS_WIDTH, GROUND_Y);
  context.stroke();
  context.shadowBlur = 0;

  level.sections.slice(1).forEach((part) => {
    const portalX = part.start - camera;
    if (portalX < -40 || portalX > CANVAS_WIDTH + 40) return;
    const modeColor = MODE_META[part.mode].color;
    context.strokeStyle = modeColor;
    context.lineWidth = 4;
    context.shadowColor = modeColor;
    context.shadowBlur = 14;
    context.beginPath();
    context.ellipse(portalX, GROUND_Y - 58, 12, 36, 0, 0, Math.PI * 2);
    context.stroke();
    context.shadowBlur = 0;
    context.fillStyle = modeColor;
    context.font = 'bold 10px ui-monospace, monospace';
    context.textAlign = 'center';
    context.fillText(MODE_META[part.mode].label.toUpperCase(), portalX, GROUND_Y - 105);
  });

  level.hazards.forEach((hazard) => drawHazard(context, hazard, camera, accent));
  drawPlayer(context, state, MODE_META[state.mode].color, time);
}

export default function PulseRunner() {
  const canvasRef = useRef(null);
  const stateRef = useRef(null);
  const inputRef = useRef({ held: false, jumpPressed: false });
  const audioRef = useRef(null);
  const [phase, setPhase] = useState('select');
  const [selectedLevel, setSelectedLevel] = useState(0);
  const [progress, setProgress] = useState(0);
  const [currentMode, setCurrentMode] = useState('cube');
  const [attempts, setAttempts] = useState({});
  const [best, setBest] = useState({});
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [soundError, setSoundError] = useState('');

  const startLevel = (index = selectedLevel) => {
    const level = LEVELS[index];
    stateRef.current = createRunnerState(level);
    inputRef.current = { held: false, jumpPressed: false };
    setSelectedLevel(index);
    setProgress(0);
    setCurrentMode(level.sections[0].mode);
    setAttempts((current) => ({ ...current, [index]: (current[index] || 0) + 1 }));
    setPhase('playing');
  };

  useEffect(() => {
    if (phase !== 'playing') return undefined;

    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!context) return undefined;

    let animationFrame = 0;
    let previousTime = null;
    let lastHudUpdate = 0;
    let lastSection = stateRef.current.sectionIndex;
    const frame = (time) => {
      const state = stateRef.current;
      const elapsed = previousTime === null ? 0 : (time - previousTime) / 1000;
      previousTime = time;
      const result = advanceRunner(state, inputRef.current, elapsed);
      drawScene(context, state, time);
      const currentLevelProgress = Math.max(
        0,
        Math.min(1, state.worldX / (state.level.length - PLAYER_SCREEN_X)),
      );

      if (state.sectionIndex !== lastSection) {
        lastSection = state.sectionIndex;
        setCurrentMode(state.mode);
      }
      if (time - lastHudUpdate > 100) {
        lastHudUpdate = time;
        setProgress(currentLevelProgress);
      }
      if (result === 'dead') {
        setBest((current) => ({
          ...current,
          [selectedLevel]: Math.max(current[selectedLevel] || 0, currentLevelProgress),
        }));
        setPhase('dead');
        return;
      }
      if (result === 'complete') {
        setProgress(1);
        setBest((current) => ({ ...current, [selectedLevel]: 1 }));
        setPhase('complete');
        return;
      }

      animationFrame = window.requestAnimationFrame(frame);
    };

    animationFrame = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(animationFrame);
  }, [phase, selectedLevel]);

  useEffect(() => {
    if (phase !== 'playing') return undefined;
    const onKeyDown = (event) => {
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (!['Space', 'ArrowUp', 'KeyW'].includes(event.code)) return;
      event.preventDefault();
      if (!event.repeat) inputRef.current.jumpPressed = true;
      inputRef.current.held = true;
    };
    const onKeyUp = (event) => {
      if (['Space', 'ArrowUp', 'KeyW'].includes(event.code)) inputRef.current.held = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'playing' || !soundEnabled || !audioRef.current) return undefined;

    const context = audioRef.current;
    let beat = 0;
    const playBeat = () => {
      playTone(context, BEAT_NOTES[(beat + selectedLevel) % BEAT_NOTES.length], 'triangle', 0.16, 0.025);
      if (beat % 4 === 0) playTone(context, 82.4, 'sine', 0.22, 0.055);
      beat += 1;
    };
    playBeat();
    const timer = window.setInterval(playBeat, 60000 / LEVELS[selectedLevel].bpm);
    return () => window.clearInterval(timer);
  }, [phase, selectedLevel, soundEnabled]);

  useEffect(() => () => {
    if (audioRef.current) void audioRef.current.close();
  }, []);

  const pointerDown = (event) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    inputRef.current.held = true;
    inputRef.current.jumpPressed = true;
  };
  const pointerUp = (event) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    inputRef.current.held = false;
  };
  const activateButton = (event) => {
    if (event.detail === 0) inputRef.current.jumpPressed = true;
  };
  const toggleSound = async () => {
    if (soundEnabled) {
      setSoundEnabled(false);
      return;
    }

    try {
      if (!window.AudioContext) throw new Error('Audio is not supported in this browser.');
      const context = audioRef.current || new window.AudioContext();
      await context.resume();
      audioRef.current = context;
      setSoundEnabled(true);
      setSoundError('');
    } catch {
      setSoundError('The original synth beat could not start in this browser.');
    }
  };

  const level = LEVELS[selectedLevel];
  const mode = MODE_META[currentMode];

  return (
    <section className="arcade-game pulse-runner" aria-labelledby="pulse-runner-title">
      <div className="arcade-game-heading">
        <div>
          <h2 id="pulse-runner-title">Vector Rush</h2>
          <p className="arcade-game-description">Original beat-runner levels. Learn the forms, find the rhythm.</p>
        </div>
        <span className="arcade-game-tag">8 levels · 8 forms</span>
      </div>
      <OnlineScoreRoom
        game="pulse"
        score={Math.round(progress * 10_000)}
        progress={progress}
        finished={phase === 'complete' || phase === 'dead'}
      />

      {phase === 'select' ? (
        <>
          <p className="arcade-game-message">Choose a route. Every level is unlocked.</p>
          <div className="pulse-level-grid">
            {LEVELS.map((item, index) => (
              <button
                key={item.name}
                type="button"
                className="pulse-level-card"
                style={{ '--pulse-accent': item.colors[2] }}
                onClick={() => startLevel(index)}
              >
                <span className="pulse-level-number">{String(index + 1).padStart(2, '0')}</span>
                <strong>{item.name}</strong>
                <small>{item.difficulty} · {item.sections.length} sections</small>
                <span className="pulse-level-modes">
                  {item.sections.map((part) => MODE_META[part.mode].label).filter((name, modeIndex, names) => names.indexOf(name) === modeIndex).join(' / ')}
                </span>
                {best[index] > 0 && <span className="pulse-level-best">Best {Math.round(best[index] * 100)}%</span>}
              </button>
            ))}
          </div>
          <p className="arcade-note">Space, ↑, W, click, or tap. Hold to fly in Ship and Wave forms.</p>
          <div className="pulse-menu-controls">
            <button type="button" className="arcade-quiet-button" aria-pressed={soundEnabled} onClick={toggleSound}>
              {soundEnabled ? '♫ Sound on' : '♫ Sound off'}
            </button>
            {soundError && <span className="arcade-error" role="alert">{soundError}</span>}
          </div>
        </>
      ) : (
        <>
          <div className="pulse-hud">
            <span>LEVEL {String(selectedLevel + 1).padStart(2, '0')} <strong>{level.name}</strong></span>
            <span className="pulse-mode-tag" style={{ '--pulse-accent': mode.color }}>{mode.label}</span>
            <span>ATTEMPT <strong>{attempts[selectedLevel] || 1}</strong></span>
          </div>
          <div className="pulse-progress" aria-label={`Level progress ${Math.round(progress * 100)} percent`}>
            <span style={{ width: `${progress * 100}%` }} />
          </div>
          <div className="pulse-canvas-shell">
            <canvas
              ref={canvasRef}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              aria-label={`${level.name}, ${mode.label} mode`}
              onPointerDown={phase === 'playing' ? pointerDown : undefined}
              onPointerUp={phase === 'playing' ? pointerUp : undefined}
              onPointerCancel={phase === 'playing' ? pointerUp : undefined}
            />
            {phase !== 'playing' && (
              <div className="pulse-overlay" role="status">
                <span className="arcade-game-tag">
                  {phase === 'paused' ? 'PAUSED' : phase === 'dead' ? 'TRY AGAIN' : 'LEVEL CLEAR'}
                </span>
                <h3>
                  {phase === 'paused' ? 'Catch your breath.' : phase === 'dead' ? 'The beat goes on.' : 'Clean run!'}
                </h3>
                <p>
                  {phase === 'dead'
                    ? `${Math.round(progress * 100)}% through ${level.name}.`
                    : phase === 'complete'
                      ? `${level.tagline} Best run: 100%.`
                      : 'Ready when you are.'}
                </p>
                <div className="arcade-game-controls">
                  {phase === 'paused' && (
                    <button type="button" className="arcade-button" onClick={() => setPhase('playing')}>Resume</button>
                  )}
                  {phase === 'dead' && (
                    <button type="button" className="arcade-button" onClick={() => startLevel()}>Play again</button>
                  )}
                  {phase === 'complete' && (
                    <button
                      type="button"
                      className="arcade-button"
                      onClick={() => selectedLevel < LEVELS.length - 1 ? startLevel(selectedLevel + 1) : startLevel(0)}
                    >
                      {selectedLevel < LEVELS.length - 1 ? 'Next level' : 'Play again'}
                    </button>
                  )}
                  <button type="button" className="arcade-quiet-button" onClick={() => setPhase('select')}>Level select</button>
                </div>
              </div>
            )}
          </div>
          <div className="pulse-controls">
            <div>
              <strong>{mode.label}: {mode.hint}</strong>
              <span>{level.difficulty} · {level.bpm} BPM pulse</span>
            </div>
            {phase === 'playing' ? (
              <>
                <button
                  type="button"
                  className="pulse-action-button"
                  onPointerDown={pointerDown}
                  onPointerUp={pointerUp}
                  onPointerCancel={pointerUp}
                  onClick={activateButton}
                >
                  HOLD / TAP
                </button>
                <button type="button" className="arcade-quiet-button" aria-pressed={soundEnabled} onClick={toggleSound}>
                  {soundEnabled ? '♫ Sound on' : '♫ Sound off'}
                </button>
                <button type="button" className="arcade-quiet-button" onClick={() => setPhase('paused')}>Pause</button>
              </>
            ) : null}
          </div>
          {soundError && <p className="arcade-error" role="alert">{soundError}</p>}
        </>
      )}
    </section>
  );
}
