import { describe, expect, it } from 'vitest';
import {
  GROUND_Y,
  MODE_META,
  PLAYER_SCREEN_X,
  PLAYER_SIZE,
  PULSE_LEVELS,
  advanceRunner,
  createRunnerState,
  prepareLevel,
} from './pulseRunnerLogic.js';

describe('Vector Rush level data', () => {
  it('includes eight original levels and all eight movement forms', () => {
    const modes = new Set(PULSE_LEVELS.flatMap((level) => level.sections.map((part) => part.mode)));

    expect(PULSE_LEVELS).toHaveLength(8);
    expect(modes).toEqual(new Set(Object.keys(MODE_META)));
  });

  it('places every hazard inside its section and expands grouped spikes', () => {
    const level = prepareLevel(PULSE_LEVELS[0]);
    const doubleSpike = level.sections[0].hazards.filter((hazard) => hazard.x >= 455 && hazard.x < 515);

    expect(level.length).toBe(2000);
    expect(doubleSpike.map((hazard) => hazard.x)).toEqual([455, 485]);
    level.sections.forEach((part) => {
      part.hazards.forEach((hazard) => {
        expect(hazard.x).toBeGreaterThanOrEqual(part.start);
        expect(hazard.x).toBeLessThan(part.end);
      });
    });
  });
});

describe('Vector Rush movement', () => {
  it.each(Object.keys(MODE_META))('%s responds to the shared jump control', (mode) => {
    const level = prepareLevel({
      ...PULSE_LEVELS[0],
      sections: [{ mode, length: 900, hazards: [] }],
    });
    const state = createRunnerState(level);
    const startY = state.y;

    advanceRunner(state, { held: true, jumpPressed: true }, 0.05);

    expect(state.y).toBeLessThan(startY);
  });

  it('jumps from the floor and advances at the level speed', () => {
    const state = createRunnerState(PULSE_LEVELS[0]);
    const startY = state.y;
    const startX = state.worldX;

    advanceRunner(state, { held: true, jumpPressed: true }, 1 / 60);

    expect(state.y).toBeLessThan(startY);
    expect(state.y).toBeGreaterThanOrEqual(0);
    expect(state.worldX).toBeGreaterThan(startX);
  });

  it('gives the warm-up level a forgiving runway before its first obstacle', () => {
    const state = createRunnerState(PULSE_LEVELS[0]);
    const input = { held: false, jumpPressed: false };

    for (let frame = 0; frame < 20; frame += 1) {
      expect(advanceRunner(state, input, 0.05)).toBeNull();
    }

    expect(state.level.speed).toBeLessThan(200);
    expect(state.worldX).toBeLessThan(20);
    expect(state.dead).toBe(false);
  });

  it('switches forms when crossing a portal', () => {
    const state = createRunnerState(PULSE_LEVELS[0]);
    state.worldX = 995;

    advanceRunner(state, { held: false, jumpPressed: false }, 0.05);

    expect(state.mode).toBe('robot');
    expect(state.sectionIndex).toBe(1);
  });

  it('ends an attempt when the player collides with a floor spike', () => {
    const state = createRunnerState(PULSE_LEVELS[0]);
    state.worldX = 244;

    const result = advanceRunner(state, { held: false, jumpPressed: false }, 0.05);

    expect(result).toBe('dead');
    expect(state.dead).toBe(true);
    expect(state.y).toBe(GROUND_Y - PLAYER_SIZE);
  });

  it('lets the ship pass through a gate only when it fits the opening', () => {
    const level = prepareLevel({
      ...PULSE_LEVELS[0],
      sections: [{
        mode: 'ship',
        length: 900,
        hazards: [{ type: 'gate', x: 250, gapTop: 110, gapHeight: 112 }],
      }],
    });
    const safeState = createRunnerState(level);
    safeState.worldX = 240;
    safeState.y = 150;
    const blockedState = createRunnerState(level);
    blockedState.worldX = 240;
    blockedState.y = 80;

    expect(advanceRunner(safeState, { held: false, jumpPressed: false }, 0.05)).toBeNull();
    expect(advanceRunner(blockedState, { held: false, jumpPressed: false }, 0.05)).toBe('dead');
  });

  it('marks a clear when the player reaches the level finish', () => {
    const level = prepareLevel({
      ...PULSE_LEVELS[0],
      sections: [{ mode: 'cube', length: 900, hazards: [] }],
    });
    const state = createRunnerState(level);
    state.worldX = level.length - PLAYER_SCREEN_X - 1;

    expect(advanceRunner(state, { held: false, jumpPressed: false }, 0.05)).toBe('complete');
    expect(state.complete).toBe(true);
  });
});
