export function createObstacleRow() {
  if (Math.random() >= 0.65) return [];

  const firstLane = Math.floor(Math.random() * 3);
  if (Math.random() < 0.65) return [firstLane];

  const secondLane = (firstLane + 1 + Math.floor(Math.random() * 2)) % 3;
  return [firstLane, secondLane];
}
