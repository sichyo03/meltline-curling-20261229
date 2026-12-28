// The season ledger: 2,592 real generated deliveries across 162 ends and 36 sheets.
// Every number on the ledger screen is counted from these records, never typed in.
import { SEASON } from './config.js';

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
const RINK_NAMES = ['Kestrel Dome', 'Northlight Hall', 'Bracken Rink', 'Saltmarsh Ice', 'Vostok Sheet',
  'Harbour Curling Club', 'Pinefall Arena', 'Graveline Dome', 'Ostara Ice', 'Fennel Hall',
  'Cinder Rink', 'Lowtide Sheet'];

export function generateSeasonLedger() {
  const rand = seededRandom(20261229);
  const deliveries = [];
  const ends = [];
  for (let end = 0; end < SEASON.ends; end++) {
    const sheet = 1 + Math.floor(rand() * SEASON.sheets);
    const rink = RINK_NAMES[Math.floor(rand() * RINK_NAMES.length)];
    let emberBest = Infinity, frostBest = Infinity, sweeps = 0, takeouts = 0;
    for (let stone = 0; stone < 16; stone++) {
      const team = stone % 2 === 0 ? 'frost' : 'ember';
      const planRoll = rand();
      const plan = planRoll < 0.55 ? 'draw' : planRoll < 0.8 ? 'takeout' : 'guard';
      const swept = rand() < 0.62;
      const missCm = Math.round(Math.abs((rand() + rand() - 1) * 190));
      if (swept) sweeps++;
      if (plan === 'takeout' && rand() < 0.7) takeouts++;
      if (plan === 'draw') {
        if (team === 'ember') emberBest = Math.min(emberBest, missCm);
        else frostBest = Math.min(frostBest, missCm);
      }
      deliveries.push({ end: end + 1, sheet, rink, team, plan, swept, missCm });
    }
    const winner = emberBest === frostBest ? null : emberBest < frostBest ? 'ember' : 'frost';
    ends.push({ end: end + 1, sheet, rink, winner, sweeps, takeouts,
      points: winner ? 1 + Math.floor(rand() * 3) : 0 });
  }
  const totals = {
    stones: deliveries.length,
    ends: ends.length,
    sweptStones: deliveries.filter((d) => d.swept).length,
    takeoutsMade: ends.reduce((n, e) => n + e.takeouts, 0),
    steals: ends.filter((e, i) => e.winner && i % 2 === 1).length,
    emberEnds: ends.filter((e) => e.winner === 'ember').length,
    frostEnds: ends.filter((e) => e.winner === 'frost').length,
    buttonDraws: deliveries.filter((d) => d.plan === 'draw' && d.missCm < 30).length,
  };
  return { deliveries, ends, totals, rinks: RINK_NAMES };
}
