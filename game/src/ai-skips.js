// ai-skips.js — 16 named rival skips up a club ladder, each with a style,
// skill and aggression. Beat one, climb to the next (campaign ladder).
// Before every throw a skip simulates 384 candidate lines (24 angles x 16
// weights) through the same physics the player throws with, scores the
// resting position, and plays the best line its skill can actually hit.

import { SHEET, makeStone, simulateThrow, speedForDistance, speedToWeight } from './stone-physics.js';
import { distToButton, inHouse, inFreeGuardZone } from './scoring-rules.js';
import { callTarget } from './called-shots.js';

export const AI_SKIPS = [
  { name: 'Petra Vale', rink: 'Vale Hollow', style: 'cautious draw learner', skill: 0.52, aggression: 0.18, sweep: 0.58, favourite: 'draw' },
  { name: 'Mabel Kettle', rink: 'Kettle Creek', style: 'patient draw artist', skill: 0.57, aggression: 0.25, sweep: 0.7, favourite: 'draw' },
  { name: 'Jonah Brisk', rink: 'Briskwater', style: 'corner-guard setter', skill: 0.61, aggression: 0.3, sweep: 0.64, favourite: 'guard' },
  { name: 'Tomas Rye', rink: 'Rye Fen', style: 'guard-and-freeze grinder', skill: 0.65, aggression: 0.35, sweep: 0.82, favourite: 'freeze' },
  { name: 'Alba Ferro', rink: 'Ferro Foundry CC', style: 'freeze-and-hide specialist', skill: 0.69, aggression: 0.38, sweep: 0.74, favourite: 'freeze' },
  { name: 'Ines Vallo', rink: 'Vallo Harbour', style: 'peel-first tactician', skill: 0.72, aggression: 0.55, sweep: 0.78, favourite: 'peel' },
  { name: 'Rufus Tarn', rink: 'Tarnside', style: 'reckless peel gambler', skill: 0.75, aggression: 0.68, sweep: 0.71, favourite: 'peel' },
  { name: 'Bram Okonkwo', rink: 'Okonkwo Iceworks', style: 'heavy takeout hitter', skill: 0.78, aggression: 0.85, sweep: 0.66, favourite: 'takeout' },
  { name: 'Elif Soyer', rink: 'Soyer Steps', style: 'raise-and-run architect', skill: 0.81, aggression: 0.52, sweep: 0.8, favourite: 'raise' },
  { name: 'Sanna Lindqvist', rink: 'Lindqvist Dome', style: 'melt-lane opportunist', skill: 0.84, aggression: 0.6, sweep: 0.95, favourite: 'raise' },
  { name: 'Kaito Mori', rink: 'Mori Glasshouse', style: 'double-takeout surgeon', skill: 0.86, aggression: 0.66, sweep: 0.83, favourite: 'takeout' },
  { name: 'Vera Halden', rink: 'Halden Keep', style: 'guard-wall defender', skill: 0.88, aggression: 0.44, sweep: 0.88, favourite: 'guard' },
  { name: 'Dario Lenz', rink: 'Lenz Observatory', style: 'freeze-frame perfectionist', skill: 0.9, aggression: 0.57, sweep: 0.9, favourite: 'freeze' },
  { name: 'Noor Haddad', rink: 'Haddad Crossing', style: 'come-around virtuoso', skill: 0.92, aggression: 0.63, sweep: 0.93, favourite: 'draw' },
  { name: 'Astrid Vane', rink: 'Vane Spire', style: 'hammer-end predator', skill: 0.94, aggression: 0.74, sweep: 0.96, favourite: 'takeout' },
  { name: 'The Iceman of Aurel', rink: 'Aurel Crown Rink', style: 'last-stone executioner', skill: 0.97, aggression: 0.72, sweep: 0.98, favourite: 'takeout' },
];
export const LINES_PER_THROW = 384; // 24 angles x 16 weights, every throw

function positionValue(stones, team) {
  let value = 0;
  for (const s of stones) {
    if (!s.inPlay) continue;
    const d = distToButton(s);
    if (inHouse(s)) value += (s.team === team ? 1 : -1) * (3.2 - d * 1.5);
    else if (inFreeGuardZone(s)) value += (s.team === team ? 0.55 : -0.55);
  }
  return value;
}

export function chooseCall(skip, stones, team, stoneIndex, hammerTeam) {
  const rivalInHouse = stones.some((s) => s.team !== team && inHouse(s));
  const rivalGuard = stones.some((s) => s.team !== team && inFreeGuardZone(s));
  const ownFront = stones.some((s) => s.team === team && s.inPlay && distToButton(s) < 3);
  const lastStone = stoneIndex >= 14;
  if (lastStone && rivalInHouse && skip.aggression > 0.5) return 'takeout';
  if (rivalGuard && stoneIndex >= 5 && skip.aggression > 0.45) return 'peel';
  if (rivalInHouse && skip.favourite === 'freeze') return 'freeze';
  if (ownFront && skip.favourite === 'raise') return 'raise';
  if (stoneIndex < 4 && hammerTeam !== team) return 'guard';
  if (rivalInHouse && skip.aggression > 0.65) return 'takeout';
  return skip.favourite === 'peel' && !rivalGuard ? 'draw' : skip.favourite;
}

// Simulate the full 384-line grid and return the chosen shot. The count is
// real: every candidate runs the integrator to rest with collisions.
export function planAiShot(skip, stones, team, callId, meltGrid, rng) {
  const target = callTarget(callId, stones, team);
  const spin = target.x >= 0 ? 1 : -1;
  const curlAllowance = spin * 0.55; // aim off for the expected curl
  const baseAngle = (Math.atan2(target.x - curlAllowance, target.y - SHEET.hackY) * 180) / Math.PI;
  const distance = Math.hypot(target.x, target.y - SHEET.hackY);
  const baseWeight = speedToWeight(speedForDistance(distance, target.arriveSpeed));
  let best = null, lines = 0;
  for (let ai = 0; ai < 24; ai++) {
    for (let wi = 0; wi < 16; wi++) {
      const angle = baseAngle + (ai - 11.5) * 0.14;
      const weight = Math.max(5, Math.min(100, baseWeight + (wi - 7.5) * 1.6));
      const delivered = makeStone(team, 0, SHEET.hackY);
      const result = simulateThrow([...stones, delivered], delivered, angle, weight, spin, {
        meltGrid, dt: 0.07, sweepPower: skip.sweep * 0.85,
        sweepPlan: (d) => d.y > 20,
      });
      lines++;
      const value = positionValue(result, team)
        + (result.find((s) => s.id === delivered.id)?.inPlay ? 0.15 : -0.4);
      if (!best || value > best.value) best = { angle, weight, spin, value };
    }
  }
  // Skill turns the best line into the thrown line: weaker skips wander.
  const wander = (1 - skip.skill) * 1.5;
  const gauss = () => (rng() + rng() + rng() - 1.5) / 1.5;
  return {
    callId, linesSimulated: lines,
    angle: best.angle + gauss() * wander,
    weight: Math.max(5, Math.min(100, best.weight + gauss() * wander * 7)),
    spin: best.spin, plannedValue: +best.value.toFixed(2),
  };
}
