export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 420;
export const GROUND_Y = 336;
export const CEILING_Y = 48;
export const PLAYER_SIZE = 28;
export const PLAYER_SCREEN_X = 160;

export const MODE_META = {
  cube: { label: 'Cube', hint: 'Tap to jump', color: '#b7ff69' },
  ship: { label: 'Ship', hint: 'Hold to rise; release to fall', color: '#68e7ff' },
  ball: { label: 'Ball', hint: 'Tap to flip gravity', color: '#ffd166' },
  ufo: { label: 'UFO', hint: 'Tap for a little boost', color: '#ff8bd6' },
  wave: { label: 'Wave', hint: 'Hold up; release down', color: '#9d8bff' },
  robot: { label: 'Robot', hint: 'Hold your jump for extra height', color: '#ff9d67' },
  spider: { label: 'Spider', hint: 'Tap to snap to the other surface', color: '#ff6b8a' },
  swing: { label: 'Swing', hint: 'Tap to reverse your swing', color: '#83ffc8' },
};

const section = (mode, hazards, length = 1000) => ({ mode, hazards, length });
const spike = (x, count = 1, side = 'floor') => ({ type: 'spike', x, count, side });
const block = (x, y, width = 42, height = 58) => ({ type: 'block', x, y, width, height });
const orb = (x, y, radius = 19) => ({ type: 'orb', x, y, radius });
const gate = (x, gapTop, gapHeight = 136) => ({ type: 'gate', x, gapTop, gapHeight });

export const PULSE_LEVELS = [
  {
    name: 'Launch Sequence',
    tagline: 'Find your timing.',
    difficulty: 'Warm-up',
    rating: 1,
    bpm: 104,
    colors: ['#142a3b', '#15182b', '#b7ff69'],
    sections: [
      section('cube', [spike(260), spike(455, 2), block(690, GROUND_Y - 62), spike(850)]),
      section('robot', [spike(235), block(435, GROUND_Y - 74), spike(625, 2), block(815, GROUND_Y - 62)]),
    ],
  },
  {
    name: 'Cloud Circuit',
    tagline: 'Keep your nose above the line.',
    difficulty: 'Easy',
    rating: 2,
    bpm: 112,
    colors: ['#12364b', '#15182d', '#68e7ff'],
    sections: [
      section('cube', [spike(270), spike(460, 2), block(720, GROUND_Y - 54), spike(865)]),
      section('ship', [gate(250, 110), orb(445, 178), gate(590, 205), gate(820, 95)]),
      section('cube', [spike(245, 2), block(465, GROUND_Y - 72), spike(700), spike(865, 2)]),
    ],
  },
  {
    name: 'Gravity Bloom',
    tagline: 'The ceiling is just another floor.',
    difficulty: 'Easy',
    rating: 2,
    bpm: 118,
    colors: ['#37264b', '#16182f', '#ffd166'],
    sections: [
      section('ball', [spike(255), spike(440, 2), spike(655, 1, 'ceiling'), spike(835)]),
      section('cube', [block(260, GROUND_Y - 64), spike(470, 2), block(700, GROUND_Y - 52), spike(870)]),
      section('ball', [spike(235, 2), spike(455, 1, 'ceiling'), block(660, GROUND_Y - 65), spike(850)]),
    ],
  },
  {
    name: 'Bitstream',
    tagline: 'Trace the gaps, then ride the current.',
    difficulty: 'Steady',
    rating: 3,
    bpm: 124,
    colors: ['#25315b', '#14162d', '#9d8bff'],
    sections: [
      section('wave', [orb(270, 245), orb(470, 150), orb(675, 225), orb(850, 130)]),
      section('ship', [gate(245, 175), gate(465, 82), orb(635, 205), gate(820, 150)]),
      section('cube', [spike(250), block(450, GROUND_Y - 55), spike(630, 2), block(830, GROUND_Y - 70)]),
    ],
  },
  {
    name: 'UFO Arcade',
    tagline: 'Little hops. Big commitment.',
    difficulty: 'Steady',
    rating: 3,
    bpm: 128,
    colors: ['#4b2455', '#1b1732', '#ff8bd6'],
    sections: [
      section('ufo', [spike(250), orb(435, 205), spike(605, 2), block(825, GROUND_Y - 60)]),
      section('robot', [block(255, GROUND_Y - 70), spike(465, 2), block(695, GROUND_Y - 54), spike(860)]),
      section('cube', [spike(230, 2), spike(455), block(660, GROUND_Y - 76), spike(850, 2)]),
    ],
  },
  {
    name: 'Spider Web',
    tagline: 'Pick a surface and stick the landing.',
    difficulty: 'Spicy',
    rating: 4,
    bpm: 134,
    colors: ['#512640', '#1c1830', '#ff6b8a'],
    sections: [
      section('spider', [spike(255), spike(440, 1, 'ceiling'), block(650, GROUND_Y - 66), spike(845, 1, 'ceiling')]),
      section('ball', [spike(250, 2), spike(455, 1, 'ceiling'), spike(650), block(835, GROUND_Y - 60)]),
      section('wave', [orb(245, 220), orb(435, 130), orb(625, 250), orb(825, 145)]),
    ],
  },
  {
    name: 'Turbo Garden',
    tagline: 'Fast hands, soft landings.',
    difficulty: 'Spicy',
    rating: 4,
    bpm: 140,
    colors: ['#1d493d', '#131b2b', '#83ffc8'],
    sections: [
      section('ship', [gate(235, 95), gate(440, 190), orb(625, 130), gate(830, 115)]),
      section('ufo', [spike(245), block(440, GROUND_Y - 64), spike(630, 2), orb(835, 205)]),
      section('swing', [orb(245, 225), orb(455, 105), orb(660, 240), orb(850, 125)]),
      section('cube', [spike(230), spike(420, 2), block(650, GROUND_Y - 70), spike(850, 2)]),
    ],
  },
  {
    name: 'Final Circuit',
    tagline: 'Eight forms. One clean run.',
    difficulty: 'Expert',
    rating: 5,
    bpm: 148,
    colors: ['#452c68', '#11172e', '#f7a7ff'],
    sections: [
      section('robot', [spike(240, 2), block(450, GROUND_Y - 65), spike(655), block(835, GROUND_Y - 74)]),
      section('wave', [orb(235, 235), orb(425, 125), orb(625, 250), orb(825, 140)]),
      section('spider', [spike(230, 1, 'ceiling'), block(435, GROUND_Y - 58), spike(635), spike(830, 1, 'ceiling')]),
      section('ball', [spike(235), spike(435, 1, 'ceiling'), spike(640, 2), block(835, GROUND_Y - 64)]),
      section('swing', [orb(230, 220), orb(425, 115), orb(620, 250), orb(825, 135)]),
      section('ship', [gate(230, 110), gate(430, 200), orb(620, 150), gate(825, 105)]),
      section('cube', [spike(230, 2), block(435, GROUND_Y - 60), spike(640), spike(830, 2)]),
    ],
  },
];

export function prepareLevel(level) {
  let start = 0;
  const sections = level.sections.map((part, index) => {
    const prepared = {
      ...part,
      index,
      start,
      end: start + part.length,
      hazards: part.hazards.flatMap((hazard) => {
        const count = hazard.type === 'spike' ? hazard.count || 1 : 1;
        return Array.from({ length: count }, (_, spikeIndex) => ({
          ...hazard,
          x: start + hazard.x + spikeIndex * 30,
          count: undefined,
        }));
      }),
    };
    start = prepared.end;
    return prepared;
  });

  return {
    ...level,
    sections,
    hazards: sections.flatMap((part) => part.hazards),
    length: start,
    speed: level.speed || 180 + level.rating * 8,
  };
}

export function createRunnerState(level) {
  const prepared = level.sections?.[0]?.start !== undefined ? level : prepareLevel(level);
  return {
    worldX: -180,
    y: GROUND_Y - PLAYER_SIZE,
    velocityY: 0,
    gravityDirection: 1,
    mode: prepared.sections[0].mode,
    sectionIndex: 0,
    angle: 0,
    level: prepared,
    dead: false,
    complete: false,
  };
}

function collidesWithHazard(state, hazard) {
  const left = state.worldX - PLAYER_SIZE / 2;
  const right = left + PLAYER_SIZE;
  const top = state.y;
  const bottom = top + PLAYER_SIZE;

  if (hazard.type === 'gate') {
    const overlapsX = right > hazard.x && left < hazard.x + 24;
    const gapBottom = hazard.gapTop + hazard.gapHeight;
    const fitsGap = top >= hazard.gapTop && bottom <= gapBottom;
    return overlapsX && !fitsGap;
  }

  if (hazard.type === 'orb') {
    const nearestX = Math.max(hazard.x - state.worldX, 0, state.worldX - hazard.x);
    const nearestY = Math.max(top - hazard.y, 0, hazard.y - bottom);
    return nearestX * nearestX + nearestY * nearestY < hazard.radius * hazard.radius;
  }

  const hazardTop = hazard.type === 'spike'
    ? hazard.side === 'ceiling' ? CEILING_Y : GROUND_Y - 36
    : hazard.y;
  const hazardBottom = hazard.type === 'spike'
    ? hazard.side === 'ceiling' ? CEILING_Y + 36 : GROUND_Y
    : hazard.y + hazard.height;
  const hazardWidth = hazard.type === 'spike' ? 30 : hazard.width;
  return right - 5 > hazard.x && left + 5 < hazard.x + hazardWidth
    && bottom > hazardTop && top < hazardBottom;
}

export function advanceRunner(state, input, elapsed) {
  if (state.dead || state.complete) return state.dead ? 'dead' : 'complete';

  const dt = Math.min(elapsed, 0.05);
  const { level } = state;
  state.worldX += level.speed * dt;
  const nextSection = level.sections.find((part) => state.worldX < part.end)
    || level.sections[level.sections.length - 1];
  if (nextSection.index !== state.sectionIndex) {
    state.sectionIndex = nextSection.index;
    state.mode = nextSection.mode;
    state.velocityY = 0;
    state.gravityDirection = 1;
  }

  const floor = GROUND_Y - PLAYER_SIZE;
  const ceiling = CEILING_Y;
  const pressed = input.jumpPressed;
  input.jumpPressed = false;

  if (state.mode === 'cube' || state.mode === 'robot') {
    const grounded = state.y >= floor - 1;
    if (pressed && grounded) state.velocityY = state.mode === 'robot' ? -330 : -405;
    if (state.mode === 'robot' && input.held && state.velocityY < 0) {
      state.velocityY = Math.max(-540, state.velocityY - 520 * dt);
    }
    state.velocityY += 1120 * dt;
    state.y += state.velocityY * dt;
  } else if (state.mode === 'ship') {
    state.velocityY += (input.held ? -940 : 720) * dt;
    state.velocityY = Math.max(-350, Math.min(350, state.velocityY));
    state.y += state.velocityY * dt;
  } else if (state.mode === 'wave') {
    state.y += (input.held ? -1 : 1) * 245 * dt;
  } else if (state.mode === 'ufo') {
    if (pressed) state.velocityY = -360;
    state.velocityY += 920 * dt;
    state.y += state.velocityY * dt;
  } else if (state.mode === 'ball' || state.mode === 'swing') {
    if (pressed) {
      state.gravityDirection *= -1;
      state.velocityY = state.gravityDirection * (state.mode === 'swing' ? 115 : 80);
    }
    state.velocityY += state.gravityDirection * (state.mode === 'swing' ? 760 : 1020) * dt;
    state.y += state.velocityY * dt;
  } else if (state.mode === 'spider') {
    if (pressed) {
      state.gravityDirection *= -1;
      state.y = state.gravityDirection > 0 ? floor : ceiling;
      state.velocityY = 0;
    }
  }

  if (state.y >= floor) {
    state.y = floor;
    if (state.velocityY > 0 || state.mode === 'ship' || state.mode === 'wave') state.velocityY = 0;
    if (state.mode === 'ball' && state.gravityDirection < 0) state.gravityDirection = 1;
    if (state.mode === 'swing' && state.gravityDirection < 0) state.gravityDirection = 1;
  }
  if (state.y <= ceiling) {
    state.y = ceiling;
    if (state.velocityY < 0 || state.mode === 'ship' || state.mode === 'wave') state.velocityY = 0;
    if (state.mode === 'ball' && state.gravityDirection > 0) state.gravityDirection = -1;
    if (state.mode === 'swing' && state.gravityDirection > 0) state.gravityDirection = -1;
  }

  state.angle += dt * (state.mode === 'wave' ? 9 : 5);
  const nearbyHazard = level.hazards.some((hazard) => (
    hazard.x > state.worldX - 40
    && hazard.x < state.worldX + 70
    && collidesWithHazard(state, hazard)
  ));
  if (nearbyHazard) {
    state.dead = true;
    return 'dead';
  }

  if (state.worldX >= level.length - PLAYER_SCREEN_X) {
    state.complete = true;
    return 'complete';
  }

  return null;
}
