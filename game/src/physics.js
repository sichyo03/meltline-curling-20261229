// Stone physics: slide, curl, sweep, collide, rest. Weight set = weight played.
import { HACK, HOUSE, SHEET, STONE_RADIUS, weightToSpeed } from './config.js';

export const BASE_FRICTION = 52; // px/s^2 on cold ice
const CURL_ACCEL = 7.5;

export function makeStone(team, number) {
  return { team, number, x: HACK.x, y: HACK.y, vx: 0, vy: 0, spin: 1, moving: false, out: false, trail: [] };
}
export function deliverStone(stone, angle, weight, curl) {
  const speed = weightToSpeed(weight);
  stone.x = HACK.x; stone.y = HACK.y;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = curl; stone.moving = true; stone.out = false; stone.trail = [];
}
// Sweeping bends the line straight and stretches the carry, but heats the ice it crosses.
export function sweepStoneBendsLineAndHeatsIce(stone, ice, dt) {
  ice.brushHeatsTheLane(stone.x + 34, stone.y - 20, dt * 1.5);
  ice.brushHeatsTheLane(stone.x + 34, stone.y + 20, dt * 1.5);
  return { frictionScale: 0.52, curlScale: 0.3 };
}
export function stepStone(stone, ice, dt, sweeping) {
  if (!stone.moving) return;
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 4) { stone.moving = false; stone.vx = 0; stone.vy = 0; return; }
  const sweep = sweeping ? sweepStoneBendsLineAndHeatsIce(stone, ice, dt) : { frictionScale: 1, curlScale: 1 };
  const friction = BASE_FRICTION * ice.frictionFactorAt(stone.x, stone.y) * sweep.frictionScale;
  // Curl grows as the stone slows: the late bend is the whole sport.
  const lateBend = 0.3 + 1.15 * Math.max(0, 1 - speed / 320);
  const curlAccel = CURL_ACCEL * stone.spin * ice.curlFactorAt(stone.x, stone.y) * sweep.curlScale * lateBend;
  const px = -stone.vy / speed, py = stone.vx / speed;
  stone.vx += px * curlAccel * dt;
  stone.vy += py * curlAccel * dt;
  const slowed = Math.max(0, speed - friction * dt);
  stone.vx *= slowed / speed; stone.vy *= slowed / speed;
  stone.x += stone.vx * dt; stone.y += stone.vy * dt;
  stone.trail.push({ x: stone.x, y: stone.y, swept: !!sweeping });
  if (stone.trail.length > 260) stone.trail.shift();
  if (stone.x > SHEET.right + 10 || stone.y < SHEET.top - 6 || stone.y > SHEET.bottom + 6) {
    stone.out = true; stone.moving = false;
  }
}
export function collideStones(a, b) {
  if (a.out || b.out) return false;
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy), min = STONE_RADIUS * 2;
  if (dist === 0 || dist >= min) return false;
  const nx = dx / dist, ny = dy / dist, overlap = (min - dist) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (rel <= 0) return false;
  const restitution = 0.94;
  const impulse = rel * (1 + restitution) / 2;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  a.moving = Math.hypot(a.vx, a.vy) > 4;
  b.moving = true;
  return true;
}
export function stepAllStones(stones, ice, dt, sweepingStone) {
  let hit = false;
  for (const s of stones) stepStone(s, ice, dt, s === sweepingStone);
  for (let i = 0; i < stones.length; i++)
    for (let j = i + 1; j < stones.length; j++)
      if (collideStones(stones[i], stones[j])) hit = true;
  return hit;
}
export function anyStoneMoving(stones) { return stones.some((s) => s.moving && !s.out); }
export function distanceToButton(stone) { return Math.hypot(stone.x - HOUSE.x, stone.y - HOUSE.y); }
// Preview arc: simulate the same physics on a ghost stone, so the dotted line tells the truth.
export function previewCurlArc(angle, weight, curl, ice) {
  const ghost = makeStone('ember', 0);
  deliverStone(ghost, angle, weight, curl);
  const points = [];
  for (let t = 0; t < 900 && ghost.moving; t++) {
    stepStone(ghost, ice, 1 / 60, false);
    if (t % 14 === 0) points.push({ x: ghost.x, y: ghost.y });
  }
  return { points, restX: ghost.x, restY: ghost.y };
}
