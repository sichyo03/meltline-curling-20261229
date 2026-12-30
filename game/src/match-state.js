// match-state.js — a complete match: 8 ends, 16 stones an end, hammer and
// steal, extra end when tied, 2-player hotseat, sweeping stamina, pressure
// from called shots, ghost replay, drills, 18 gear upgrades equipped in
// three slots, and a 24-card dilemma choice between every pair of ends.

import { createMeltGrid, refreeze, paintMeltLane, depositHeat } from './melt-grid.js';
import { SHEET, makeStone, releaseStone, stepPhysics, anyMoving } from './stone-physics.js';
import {
  scoreEnd, nextHammer, isSteal, hogLineViolation, freeGuardViolation,
  burnStone, caliperMeasure, extraEndNeeded, snapshotStones,
} from './scoring-rules.js';
import { judgeCalledShot } from './called-shots.js';
import { AI_SKIPS, chooseCall, planAiShot } from './ai-skips.js';
import { generateSeasonLedger, generateDrills } from './season-ledger.js';
import { defaultLoadout, gearEffects } from './gear.js';
import { dilemmaForEnd, applyDilemma } from './dilemmas.js';
export { applyDilemma };

export const REGULATION_ENDS = 8;
export const STONES_PER_END = 16;

export function createMatch(options = {}) {
  const season = generateSeasonLedger();
  return {
    mode: options.mode || 'ai',           // 'ai' or 'hotseat'
    skipIndex: options.skipIndex ?? 2,
    season, drills: generateDrills(), drillIndex: -1,
    end: 1, stoneIndex: 0, hammer: 'you',
    score: { you: 0, opp: 0 }, endScores: [],
    stones: [], melt: createMeltGrid(),
    phase: 'call',                        // call | aim | sliding | dilemma | matchDone
    call: 'draw', angle: -0.8, weight: 53, spin: 1,
    stamina: { you: 100, opp: 100 }, pressure: { you: 0, opp: 0 },
    callsMade: { you: 0, opp: 0 }, callsTried: { you: 0, opp: 0 },
    deliveredId: null, beforeShot: null, sweeping: false, burnArmed: false,
    trail: [], ghostPath: [], ghostTeam: 'you', ghostT: -1,
    aiLines: 0, aiNote: '', message: 'Call your shot: keys 1-6, then aim.',
    gear: defaultLoadout(), dilemmaPending: null, dilemmasTaken: 0,
    dilemmaCursor: 0, campaignWins: 0,
    banner: '', measure: null, zoomHouse: false, showLadder: false,
    rngState: 1234567,
  };
}

export function rng(state) {
  state.rngState = (Math.imul(state.rngState, 1103515245) + 12345) >>> 0;
  return state.rngState / 4294967295;
}

export function teamToThrow(state) {
  const nonHammer = state.hammer === 'you' ? 'opp' : 'you';
  return state.stoneIndex % 2 === 0 ? nonHammer : state.hammer;
}
export function isHumanTurn(state) {
  return state.mode === 'hotseat' || teamToThrow(state) === 'you';
}
export function currentSkip(state) { return AI_SKIPS[state.skipIndex]; }

// Release the delivered stone. Snapshot first: rules and the call are
// judged against the house as it lay before the throw.
export function throwStone(state, angle, weight, spin) {
  const team = teamToThrow(state);
  const stone = makeStone(team, 0, SHEET.hackY);
  state.beforeShot = snapshotStones(state.stones);
  state.stones.push(stone);
  state.deliveredId = stone.id;
  state.trail = [];
  releaseStone(stone, angle, weight, spin);
  state.phase = 'sliding';
  state.banner = '';
  return stone;
}

export function planAndThrowAi(state) {
  const skip = currentSkip(state);
  const team = teamToThrow(state);
  const call = chooseCall(skip, state.stones, team, state.stoneIndex, state.hammer);
  const plan = planAiShot(skip, state.stones, team, call, state.melt, () => rng(state));
  state.call = call;
  state.aiLines = plan.linesSimulated;
  state.aiNote = `${skip.name} simulated ${plan.linesSimulated} lines — calls ${call.toUpperCase()}`;
  state.message = state.aiNote;
  return throwStone(state, plan.angle, plan.weight, plan.spin);
}

// Advance the sliding stone; sweeping drains stamina and lays melt.
export function tickSliding(state, dt, audio) {
  const delivered = state.stones.find((s) => s.id === state.deliveredId);
  const team = delivered ? delivered.team : 'you';
  const wantSweep = state.sweeping && delivered && delivered.moving && delivered.y > 10;
  const fx = team === 'you' ? gearEffects(state.gear) : null; // your 18 gear upgrades
  const basePower = Math.max(0.25, Math.min(1, state.stamina[team] / 55));
  const power = wantSweep ? Math.min(1.3, basePower * (fx ? fx.sweepMul : currentSkip(state).sweep)) : 0;
  if (wantSweep) {
    state.stamina[team] = Math.max(0, state.stamina[team] - 15 * dt * (fx ? fx.drainMul : 1));
    state.trail.push({ x: delivered.x, y: delivered.y + 0.55, heat: 1 });
    if (state.trail.length > 260) state.trail.shift();
    depositSweepHeat(state, delivered, dt * (fx ? fx.heatMul : 1));
    if (audio) audio.sweep(power);
  }
  const events = stepPhysics(state.stones, dt, {
    meltGrid: state.melt, deliveredId: state.deliveredId,
    sweeping: wantSweep, sweepPower: power, depositTrack: true, recordPath: true,
    curlMul: fx ? fx.curlMul : 1,
  });
  for (const e of events) if (audio) audio.clack(e.power);
  if (delivered && state.burnArmed && wantSweep) {
    burnStone(delivered);
    state.banner = 'BURNED STONE — touched while moving, removed';
    state.burnArmed = false;
  }
  if (!anyMoving(state.stones)) resolveShot(state);
  return events;
}

function depositSweepHeat(state, delivered, dt) {
  depositHeat(state.melt, delivered.x, delivered.y + 0.55, 0.62 * dt);
  depositHeat(state.melt, delivered.x, delivered.y + 0.2, 0.4 * dt);
}

// Stones at rest: enforce hog-line and free-guard rules, judge the call,
// then advance the end — scoring it, moving the hammer, refreezing a touch.
export function resolveShot(state) {
  const team = teamToThrow(state);
  const delivered = state.stones.find((s) => s.id === state.deliveredId);
  let note = '';
  const fgz = freeGuardViolation(state.beforeShot || [], state.stones, state.stoneIndex, team);
  if (fgz) {
    const guard = state.stones.find((s) => s.id === fgz.guardId);
    if (guard) { guard.x = fgz.restore.x; guard.y = fgz.restore.y; guard.inPlay = true; }
    if (delivered) delivered.inPlay = false;
    note = 'FREE-GUARD VIOLATION — guard restored, shooter removed';
  } else if (delivered && hogLineViolation(delivered)) {
    delivered.inPlay = false;
    note = 'HOG-LINE VIOLATION — stone never crossed, removed';
  }
  const judged = judgeCalledShot(state.call, state.beforeShot || [], state.stones, state.deliveredId, team);
  state.callsTried[team]++;
  if (judged.success) state.callsMade[team]++;
  state.pressure[team] = Math.max(0, Math.min(10, state.pressure[team] + judged.pressureDelta));
  state.stamina[team] = Math.max(0, Math.min(100, state.stamina[team] + judged.staminaDelta + 9));
  state.banner = note || `${state.call.toUpperCase()} ${judged.success ? 'MADE +2 PRESSURE' : 'MISSED -1 PRESSURE'} — ${judged.detail}`;
  state.message = state.banner;
  if (delivered) { state.ghostPath = delivered.path.slice(); state.ghostTeam = team; }
  state.measure = caliperMeasure(state.stones);
  state.stoneIndex++;
  state.sweeping = false;
  if (state.stoneIndex >= STONES_PER_END) finishEnd(state);
  else state.phase = 'call';
}

export function finishEnd(state) {
  const result = scoreEnd(state.stones);
  if (result.team) state.score[result.team] += result.points;
  const steal = isSteal(result, state.hammer);
  state.endScores.push({ end: state.end, team: result.team, points: result.points, steal });
  state.measure = caliperMeasure(state.stones);
  const label = result.blank ? 'BLANK END — hammer stays'
    : `${result.team === 'you' ? 'RED' : 'GOLD'} SCORES ${result.points}${steal ? ' — STEAL!' : ''}`;
  state.banner = `END ${state.end}: ${label}  •  ${state.measure.verdict}`;
  state.message = state.banner;
  state.hammer = nextHammer(state.hammer, result);
  if (state.end >= REGULATION_ENDS && !extraEndNeeded(state.end, state.score, REGULATION_ENDS)) {
    state.phase = 'matchDone';
    if (state.score.you > state.score.opp) {
      state.campaignWins++;
      const next = AI_SKIPS[state.skipIndex + 1];
      state.banner += `  •  RED WINS — ladder climbed${next ? `, next skip: ${next.name}` : ', CLUB CHAMPION'}`;
    } else state.banner += '  •  GOLD WINS THE MATCH';
    return;
  }
  if (extraEndNeeded(state.end, state.score, REGULATION_ENDS)) {
    state.banner += '  •  TIED — EXTRA END';
  }
  const completedEnd = state.end;
  state.end++;
  state.stoneIndex = 0;
  state.stones = [];
  state.trail = [];
  refreeze(state.melt, 0.85); // the melt mostly survives into the next end
  // Between ends: one of 24 dilemma cards, priced in stamina / pressure /
  // melt heat / hammer. Keys 7 and 8 (or click) choose; then play resumes.
  state.dilemmaPending = dilemmaForEnd(completedEnd, state.dilemmaCursor++);
  state.phase = 'dilemma';
  state.banner += `  •  DILEMMA: ${state.dilemmaPending.title} (7 / 8 to choose)`;
  state.message = state.banner;
}

// Load a last-stone drill: rival counting, a guard up, melt already warm.
export function loadDrill(state, index) {
  const drill = state.drills[index % state.drills.length];
  state.drillIndex = index % state.drills.length;
  state.end = drill.end; state.score = { you: drill.scoreYou, opp: drill.scoreOpp };
  state.hammer = 'you'; state.stoneIndex = 15; state.stones = [];
  state.melt = createMeltGrid();
  paintMeltLane(state.melt, 0.1, 26, 38.4, drill.heatPercent / 60);
  const rival = makeStone('opp', drill.rivalAt.x, drill.rivalAt.y);
  const guard = makeStone('opp', drill.guardAt.x, drill.guardAt.y);
  const own = makeStone('you', 0.85, 36.1);
  state.stones = [rival, guard, own];
  state.call = drill.parCall;
  state.phase = 'call';
  state.banner = `DRILL ${drill.number}/24 — ${drill.title}. Par call: ${drill.parCall.toUpperCase()}`;
  state.message = state.banner;
  return drill;
}
