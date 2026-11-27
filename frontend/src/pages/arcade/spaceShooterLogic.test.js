import { describe, expect, it } from 'vitest';
import { createAimedShot } from './spaceShooterLogic.js';

describe('createAimedShot', () => {
  it('points the projectile from its origin toward the target', () => {
    const shot = createAimedShot(
      { x: 10, y: 20 },
      { x: 40, y: 60 },
      100,
    );

    expect(shot).toEqual({
      x: 10,
      y: 20,
      velocityX: 60,
      velocityY: 80,
    });
  });
});
