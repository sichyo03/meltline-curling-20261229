// called-shots.js — call it before you throw it. Six calls, each judged
// against the stones before and after: an exact call earns pressure and
// stamina back, a miss costs both. The call is a plan the end rewards.

import { SHEET } from './stone-physics.js';
import { distToButton, inHouse, inFreeGuardZone } from './scoring-rules.js';

export const CALLS = [
  { id: 'draw',    name: 'DRAW',    key: '1', blurb: 'rest in the house' },
  { id: 'guard',   name: 'GUARD',   key: '2', blurb: 'stop in the free-guard zone' },
  { id: 'takeout', name: 'TAKEOUT', key: '3', blurb: 'remove a rival, shooter stays' },
  { id: 'freeze',  name: 'FREEZE',  key: '4', blurb: 'rest touching a rival in house' },
  { id: 'peel',    name: 'PEEL',    key: '5', blurb: 'remove guard, shooter rolls out' },
  { id: 'raise',   name: 'RAISE',   key: '6', blurb: 'tap your own stone closer' },
];
export function callById(id) { return CALLS.find((c) => c.id === id) || CALLS[0]; }

function removedRivals(before, after, team) {
  return before.filter((p) => p.team !== team && p.inPlay)
    .filter((p) => { const now = after.find((s) => s.id === p.id); return now && !now.inPlay; });
}

// Judge one called shot. before = snapshotStones() taken at release.
export function judgeCalledShot(callId, before, after, deliveredId, team) {
  const delivered = after.find((s) => s.id === deliveredId);
  const gone = removedRivals(before, after, team);
  let success = false, detail = '';
  if (callId === 'draw') {
    success = !!delivered && inHouse(delivered);
    detail = success ? `drew to ${distToButton(delivered).toFixed(2)} m from button` : 'draw missed the house';
  } else if (callId === 'guard') {
    success = !!delivered && inFreeGuardZone(delivered);
    detail = success ? 'guard set in the free-guard zone' : 'no guard standing';
  } else if (callId === 'takeout') {
    success = gone.length > 0 && !!delivered && delivered.inPlay;
    detail = success ? `removed ${gone.length}, shooter stayed` : 'rival still counting';
  } else if (callId === 'freeze') {
    const near = delivered && after.some((s) => s.team !== team && inHouse(s)
      && Math.hypot(s.x - delivered.x, s.y - delivered.y) <= 0.46);
    success = !!delivered && delivered.inPlay && !!near;
    detail = success ? 'frozen onto the rival stone' : 'freeze left daylight';
  } else if (callId === 'peel') {
    success = gone.length > 0 && !!delivered && !delivered.inPlay;
    detail = success ? 'peeled clean, both stones gone' : 'peel left a stone behind';
  } else if (callId === 'raise') {
    success = before.some((p) => {
      if (p.team !== team || !p.inPlay || p.id === deliveredId) return false;
      const now = after.find((s) => s.id === p.id);
      if (!now || !now.inPlay) return false;
      const was = Math.hypot(p.x, p.y - SHEET.teeY);
      return distToButton(now) < was - 0.4;
    });
    detail = success ? 'raised your stone toward the button' : 'raise never moved it closer';
  }
  return {
    callId, success, detail,
    pressureDelta: success ? 2 : -1,
    staminaDelta: success ? 18 : -8,
  };
}

// Where a call wants the stone to finish — used by AI aim and drill pars.
export function callTarget(callId, stones, team) {
  const rivals = stones.filter((s) => s.inPlay && s.team !== team);
  const own = stones.filter((s) => s.inPlay && s.team === team);
  const bestRival = rivals.slice().sort((a, b) => distToButton(a) - distToButton(b))[0];
  const guardRival = rivals.find((s) => inFreeGuardZone(s));
  const ownFront = own.slice().sort((a, b) => distToButton(a) - distToButton(b))[0];
  switch (callId) {
    case 'guard': return { x: 0.35, y: SHEET.teeY - 3.4, arriveSpeed: 0 };
    case 'takeout': return bestRival
      ? { x: bestRival.x, y: bestRival.y, arriveSpeed: 2.6 } : { x: 0, y: SHEET.teeY, arriveSpeed: 2.4 };
    case 'freeze': return bestRival
      ? { x: bestRival.x, y: bestRival.y - 0.34, arriveSpeed: 0.35 } : { x: 0, y: SHEET.teeY - 0.4, arriveSpeed: 0 };
    case 'peel': return guardRival
      ? { x: guardRival.x, y: guardRival.y, arriveSpeed: 3.4 } : { x: 0, y: SHEET.teeY - 3.2, arriveSpeed: 3.2 };
    case 'raise': return ownFront
      ? { x: ownFront.x, y: ownFront.y - 0.1, arriveSpeed: 1.1 } : { x: 0, y: SHEET.teeY - 1, arriveSpeed: 0.8 };
    default: return { x: 0, y: SHEET.teeY, arriveSpeed: 0 };
  }
}
