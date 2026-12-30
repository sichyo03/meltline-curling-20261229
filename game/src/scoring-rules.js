// scoring-rules.js — the rulebook, enforced: closest-stone scoring, hammer
// and steal, 5-rock free-guard zone, hog-line removal, burned stones and
// the caliper measure when two stones are too close to call by eye.

import { SHEET } from './stone-physics.js';

export function distToButton(stone) {
  return Math.hypot(stone.x, stone.y - SHEET.teeY);
}
export function inHouse(stone) {
  return stone.inPlay && distToButton(stone) <= SHEET.houseR + SHEET.stoneR;
}
export function inFreeGuardZone(stone) {
  return stone.inPlay && stone.y > SHEET.farHogY && stone.y < SHEET.teeY && !inHouse(stone);
}
export function pastFarHog(stone) {
  return stone.y - SHEET.stoneR > SHEET.farHogY;
}

// Closest stone counts; every stone of that team nearer than the opponent's
// best scores one. A blank end (nobody in the house) keeps the hammer.
export function scoreEnd(stones) {
  const counting = stones.filter(inHouse)
    .map((s) => ({ team: s.team, d: distToButton(s) }))
    .sort((a, b) => a.d - b.d);
  if (!counting.length) return { team: null, points: 0, blank: true, counting };
  const winner = counting[0].team;
  const oppBest = counting.find((c) => c.team !== winner);
  const points = counting.filter((c) => c.team === winner && (!oppBest || c.d < oppBest.d)).length;
  return { team: winner, points, blank: false, counting };
}

export function nextHammer(hammerTeam, endResult) {
  if (endResult.blank || !endResult.team) return hammerTeam;
  return endResult.team === 'you' ? 'opp' : 'you'; // scorer gives hammer away
}
export function isSteal(endResult, hammerTeam) {
  return !!endResult.team && endResult.team !== hammerTeam;
}

// Hog-line: a delivered stone that stops short of the far hog without
// touching another stone is removed from play.
export function hogLineViolation(delivered) {
  return delivered.inPlay && !delivered.contacted && !pastFarHog(delivered);
}

// 5-rock free-guard rule: before the sixth stone of the end, an opponent
// guard in the free-guard zone may not be removed. If it is, the delivered
// stone is removed and the guard is restored where it lay.
export function freeGuardViolation(before, after, thrownIndex, throwingTeam) {
  if (thrownIndex >= 5) return null;
  for (const prev of before) {
    if (prev.team === throwingTeam || !prev.inPlay) continue;
    if (!(prev.y > SHEET.farHogY && prev.y < SHEET.teeY)) continue;
    const prevDist = Math.hypot(prev.x, prev.y - SHEET.teeY);
    if (prevDist <= SHEET.houseR + SHEET.stoneR) continue; // in house: fair game
    const now = after.find((s) => s.id === prev.id);
    if (now && !now.inPlay) return { guardId: prev.id, restore: { ...prev } };
  }
  return null;
}

// Burned stone: touched by brush or hand while moving — removed at once.
export function burnStone(stone) {
  stone.burned = true; stone.inPlay = false; stone.moving = false;
  stone.vx = 0; stone.vy = 0;
  return stone;
}

// Caliper measure: millimetre distances of each team's closest house stone.
export function caliperMeasure(stones) {
  const best = { you: null, opp: null };
  for (const s of stones) {
    if (!inHouse(s)) continue;
    const mm = Math.round(distToButton(s) * 1000);
    if (!best[s.team] || mm < best[s.team].mm) best[s.team] = { stoneId: s.id, mm, x: s.x, y: s.y };
  }
  let verdict = 'HOUSE EMPTY';
  if (best.you && best.opp) {
    const diff = Math.abs(best.you.mm - best.opp.mm);
    verdict = best.you.mm === best.opp.mm
      ? 'DEAD LEVEL — NO COUNT'
      : `${best.you.mm < best.opp.mm ? 'RED' : 'GOLD'} COUNTS BY ${diff} mm`;
  } else if (best.you || best.opp) {
    verdict = `${best.you ? 'RED' : 'GOLD'} ALONE IN HOUSE`;
  }
  const close = best.you && best.opp && Math.abs(best.you.mm - best.opp.mm) < 120;
  return { you: best.you, opp: best.opp, verdict, needsMeasure: !!close };
}

export function extraEndNeeded(endNumber, score, regulationEnds = 8) {
  return endNumber >= regulationEnds && score.you === score.opp;
}

export function snapshotStones(stones) {
  return stones.map((s) => ({ id: s.id, team: s.team, x: s.x, y: s.y, inPlay: s.inPlay }));
}
