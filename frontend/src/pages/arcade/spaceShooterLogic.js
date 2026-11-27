export function createAimedShot(origin, target, speed) {
  const deltaX = target.x - origin.x;
  const deltaY = target.y - origin.y;
  const distance = Math.hypot(deltaX, deltaY) || 1;

  return {
    x: origin.x,
    y: origin.y,
    velocityX: (deltaX / distance) * speed,
    velocityY: (deltaY / distance) * speed,
  };
}
