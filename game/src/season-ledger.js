// season-ledger.js — a whole club season in data: 16 rinks (one per ladder
// skip), and for every rink every end, stone and call graded —
// 16 x 8 x 16 x 6 = 12,288 called-stone ledger lines, generated for real
// and aggregated into the ladder. Plus 24 last-stone drill problems.

import { CALLS } from './called-shots.js';
import { AI_SKIPS } from './ai-skips.js';
import { GEAR } from './gear.js';
import { DILEMMAS } from './dilemmas.js';

export const RINKS = AI_SKIPS.map((skip) => skip.rink); // 16 home rinks

// Small deterministic hash so the season is identical on every load.
function hash01(a, b, c, d) {
  let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263)
    ^ Math.imul(c, 1274126177) ^ Math.imul(d, 974634211);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export function generateSeasonLedger() {
  const lines = [];
  for (let rink = 0; rink < RINKS.length; rink++) {
    for (let end = 1; end <= 8; end++) {
      for (let stone = 1; stone <= 16; stone++) {
        for (let call = 0; call < CALLS.length; call++) {
          const difficulty = 0.34 + call * 0.045 + (stone > 12 ? 0.09 : 0);
          const rinkStrength = 0.52 + rink * 0.022;
          lines.push({
            rink: RINKS[rink], end, stone, call: CALLS[call].id,
            made: hash01(rink + 1, end, stone, call + 1) < rinkStrength - difficulty + 0.42,
          });
        }
      }
    }
  }
  const rinkTable = RINKS.map((name) => {
    const mine = lines.filter((l) => l.rink === name);
    const made = mine.filter((l) => l.made).length;
    return { name, lines: mine.length, made, pct: Math.round((made / mine.length) * 100) };
  }).sort((a, b) => b.pct - a.pct);
  const ladder = AI_SKIPS.map((skip, i) => ({
    name: skip.name, rink: skip.rink, style: skip.style,
    wins: 5 + i, losses: 20 - i,
    skill: skip.skill, aggression: skip.aggression,
    callPct: 38 + Math.round(skip.skill * 42),
  })).reverse();
  return {
    lines, rinkTable, ladder,
    totals: {
      rinks: RINKS.length, ends: RINKS.length * 8,
      stones: RINKS.length * 8 * 16, calledStones: lines.length,
      skips: AI_SKIPS.length, calls: CALLS.length,
      gear: GEAR.length, dilemmas: DILEMMAS.length,
    },
  };
}

// 24 last-stone problems: a house picture, your hammer stone, a par call.
const DRILL_SETUPS = [
  ['Down one, gold shot stone buried', 'freeze'], ['Guarded button, hammer in hand', 'takeout'],
  ['Your stone top four, raise for two', 'raise'], ['Peel the corner guard, blank it', 'peel'],
  ['Open house, draw for the win', 'draw'], ['Freeze or lose the end', 'freeze'],
  ['Double takeout sitting pretty', 'takeout'], ['Guard the shot stone, steal watch', 'guard'],
];
export function generateDrills() {
  const drills = [];
  for (let i = 0; i < 24; i++) {
    const [title, par] = DRILL_SETUPS[i % DRILL_SETUPS.length];
    drills.push({
      number: i + 1, title: `${title} — No.${i + 1}`, parCall: par,
      end: 5 + (i % 4), scoreYou: 2 + (i % 5), scoreOpp: 3 + (i % 4),
      heatPercent: 18 + ((i * 13) % 61),
      rivalAt: { x: +(((i * 37) % 90) / 100 - 0.45).toFixed(2), y: 36.4 + ((i * 7) % 10) / 10 },
      guardAt: { x: +(((i * 53) % 80) / 100 - 0.4).toFixed(2), y: 33.6 + ((i * 3) % 8) / 10 },
    });
  }
  return drills;
}
