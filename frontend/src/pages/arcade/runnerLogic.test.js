import { afterEach, describe, expect, it, vi } from 'vitest';
import { createObstacleRow } from './runnerLogic.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createObstacleRow', () => {
  it.each([
    { randomValues: [0.9], expected: [] },
    { randomValues: [0.1, 0.4, 0.4], expected: [1] },
    { randomValues: [0.1, 0, 0.9, 0.1], expected: [0, 1] },
  ])('always leaves at least one lane open', ({ randomValues, expected }) => {
    const random = vi.spyOn(Math, 'random');
    randomValues.forEach((value) => random.mockReturnValueOnce(value));

    const obstacles = createObstacleRow();

    expect(obstacles).toEqual(expected);
    expect(new Set(obstacles).size).toBe(obstacles.length);
    expect(3 - obstacles.length).toBeGreaterThanOrEqual(1);
  });
});
