// stone-physics.js — slide, curl, friction, collisions, sweeping carry.
// One integrator drives the live stone, the predicted arc and the AI's line
// search, so the weight you set is the shot you get and stones rest where
// the same physics says they should.

import { sampleHeat, stoneTrackHeat } from './melt-grid.js';

export const SHEET = {
  halfWidth: 2.375, hackY: 2, nearHogY: 8.2, farHogY: 30.6,
  teeY: 37, backY: 38.83, endY: 41, houseR: 1.83, stoneR: 0.16,
};
export const BASE_FRICTION = 0.52;    // m/s^2 on cold, unswept ice
export const BASE_CURL = 0.026;       // lateral m/s^2, grows as stone slows

let nextStoneId = 1;
export function makeStone(team, x, y) {
  return {
    id: nextStoneId++, team, x, y, vx: 0, vy: 0, spin: 1,
    inPlay: true, moving: false, contacted: false, burned: false, path: [],
  };
}

export function weightToSpeed(weight) { return 3.2 + (weight / 100) * 5.4; }
export function speedToWeight(speed) { return Math.round(((speed - 3.2) / 5.4) * 100); }

// Ideal release speed to reach distance d arriving at vArrive, on cold ice.
export function speedForDistance(d, vArrive = 0) {
  return Math.sqrt(Math.max(0.1, 2 * BASE_FRICTION * d + vArrive * vArrive));
}

export function releaseStone(stone, angleDeg, weight, spin) {
  const speed = weightToSpeed(weight);
  const rad = (angleDeg * Math.PI) / 180;
  stone.x = 0; stone.y = SHEET.hackY;
  stone.vx = Math.sin(rad) * speed;
  stone.vy = Math.cos(rad) * speed;
  stone.spin = spin; stone.moving = true; stone.contacted = false;
  stone.path = [{ x: stone.x, y: stone.y }];
  return stone;
}

function stepStone(stone, dt, opts) {
  const speed = Math.hypot(stone.vx, stone.vy);
  if (speed < 0.02) { stone.vx = 0; stone.vy = 0; stone.moving = false; return; }
  const heat = sampleHeat(opts.meltGrid, stone.x, stone.y);
  const sweeping = opts.sweeping && stone.id === opts.deliveredId;
  const sweepPower = sweeping ? (opts.sweepPower ?? 1) : 0;
  // Hot ice: less friction, more curl. Sweeping: carry + straighter line.
  const friction = BASE_FRICTION * (1 - 0.16 * heat) * (1 - 0.09 * sweepPower);
  const slowBoost = Math.max(0.55, Math.min(1.6, 2.2 / (speed + 0.6)));
  const curl = BASE_CURL * stone.spin * (1 + 0.75 * heat) * (1 - 0.58 * sweepPower) * slowBoost
    * (stone.id === opts.deliveredId ? (opts.curlMul ?? 1) : 1); // gear curl bite
  const ux = stone.vx / speed, uy = stone.vy / speed;
  // Lateral axis perpendicular to travel; spin sign picks the curl side.
  stone.vx += (uy * curl - ux * friction) * dt;
  stone.vy += (-ux * curl - uy * friction) * dt;
  stone.x += stone.vx * dt;
  stone.y += stone.vy * dt;
  if (opts.meltGrid && opts.depositTrack) stoneTrackHeat(opts.meltGrid, stone, dt);
  if (opts.recordPath && stone.id === opts.deliveredId) {
    const last = stone.path[stone.path.length - 1];
    if (!last || Math.hypot(stone.x - last.x, stone.y - last.y) > 0.22) {
      stone.path.push({ x: stone.x, y: stone.y });
    }
  }
}

function collide(a, b, events) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const minDist = SHEET.stoneR * 2;
  const d2 = dx * dx + dy * dy;
  if (d2 >= minDist * minDist || d2 === 0) return;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
  const overlap = (minDist - d) / 2;
  a.x -= nx * overlap; a.y -= ny * overlap;
  b.x += nx * overlap; b.y += ny * overlap;
  const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (rel <= 0) return;
  const restitution = 0.92;
  const impulse = ((1 + restitution) / 2) * rel;
  a.vx -= impulse * nx; a.vy -= impulse * ny;
  b.vx += impulse * nx; b.vy += impulse * ny;
  a.moving = b.moving = true;
  a.contacted = b.contacted = true;
  if (events) events.push({ type: 'collision', power: rel, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
}

export function anyMoving(stones) {
  return stones.some((s) => s.inPlay && s.moving && Math.hypot(s.vx, s.vy) >= 0.02);
}

// Advance every stone one tick. Stones leaving the sheet are out of play.
export function stepPhysics(stones, dt, opts = {}) {
  const events = [];
  for (const s of stones) if (s.inPlay && s.moving) stepStone(s, dt, opts);
  for (let i = 0; i < stones.length; i++) {
    for (let j = i + 1; j < stones.length; j++) {
      if (stones[i].inPlay && stones[j].inPlay) collide(stones[i], stones[j], events);
    }
  }
  for (const s of stones) {
    if (!s.inPlay) continue;
    if (Math.abs(s.x) > SHEET.halfWidth + SHEET.stoneR || s.y > SHEET.endY || s.y < 0) {
      s.inPlay = false; s.moving = false; s.vx = 0; s.vy = 0;
    }
    if (Math.hypot(s.vx, s.vy) < 0.02) { s.vx = 0; s.vy = 0; s.moving = false; }
  }
  return events;
}

export function cloneStones(stones) {
  return stones.map((s) => ({ ...s, path: [] }));
}

// Run a throw to rest synchronously — tests, AI lines and drill solutions.
export function simulateThrow(stones, delivered, angleDeg, weight, spin, opts = {}) {
  const sim = cloneStones(stones);
  const d = sim.find((s) => s.id === delivered.id) || sim[sim.length - 1];
  releaseStone(d, angleDeg, weight, spin);
  const dt = opts.dt ?? 0.045;
  for (let t = 0; t < 900 && anyMoving(sim); t++) {
    const sweeping = opts.sweepPlan ? opts.sweepPlan(d) : false;
    stepPhysics(sim, dt, {
      meltGrid: opts.meltGrid ?? null, deliveredId: d.id,
      sweeping, sweepPower: opts.sweepPower ?? 0.85, curlMul: opts.curlMul,
    });
  }
  return sim;
}

// The arc you see while aiming is this same integrator, collisions included.
export function predictArc(stones, angleDeg, weight, spin, meltGrid, sweepAssumed, gear = {}) {
  const ghost = makeStone('ghost', 0, SHEET.hackY);
  const sim = cloneStones(stones.filter((s) => s.inPlay));
  sim.push(ghost);
  releaseStone(ghost, angleDeg, weight, spin);
  const points = [];
  for (let t = 0; t < 700 && anyMoving(sim); t++) {
    stepPhysics(sim, 0.06, {
      meltGrid, deliveredId: ghost.id, curlMul: gear.curlMul,
      sweeping: sweepAssumed && ghost.y > 18, sweepPower: 0.8 * (gear.sweepMul ?? 1),
    });
    if (t % 3 === 0) points.push({ x: ghost.x, y: ghost.y });
  }
  points.push({ x: ghost.x, y: ghost.y, rest: true, inPlay: ghost.inPlay });
  return points;
}
