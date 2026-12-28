// MELTLINE main loop: aim, deliver, sweep, score the end, hand over the hammer.
// One core loop, readable in ten seconds: draw / guard / takeout against Ilya,
// where every sweep straightens this stone and melts the lane for the next one.
import { HACK, HOUSE, SHOT_PLANS, TEAMS, VIEW } from './config.js';
import { IceHeat } from './ice-heat.js';
import { Match } from './match.js';
import { anyStoneMoving, deliverStone, makeStone, previewCurlArc, stepAllStones } from './physics.js';
import { cpuSkipChoosesTakeoutOrDraw, cpuSweepDecision } from './ai-skip.js';
import { generateSeasonLedger } from './season-ledger.js';
import { RinkAudio } from './audio.js';
import {
  drawAimArc, drawBrushTrailAndSweepers, drawEndScoreCard, drawParadoxBanner,
  drawScoreboardHud, drawSeasonLedger, drawSheetAndHouse, drawShotPlanPanel,
  drawStone, drawTradeoffStrip,
} from './render.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const scene = params.get('scene') || 'play';

const state = {
  match: new Match(), ice: new IceHeat(), stones: [], ledger: generateSeasonLedger(),
  audio: new RinkAudio(), phase: 'aim', plan: SHOT_PLANS.draw, weight: 46, curl: 1,
  aimAngle: Math.atan2(HOUSE.y - HACK.y, HOUSE.x - HACK.x), mouse: { x: HOUSE.x, y: HOUSE.y },
  sweeping: false, activeStone: null, cpuTimer: 0, message: '', showLedger: false,
  endPause: false, frame: 0,
};
state.message = 'Your stone, EMBER. Aim with the mouse, click to deliver — then hold to sweep.';

function currentTeam() { return state.match.teamToThrow(); }
function setPlan(plan) { state.plan = plan; state.weight = plan.weight; }
function resetMatch() {
  state.match = new Match(); state.ice = new IceHeat(); state.stones = [];
  state.phase = 'aim'; state.endPause = false; state.activeStone = null;
  state.message = 'Fresh sheet. EMBER holds hammer in end 1 — FROST throws first.';
}
function beginNextEnd() {
  state.stones = []; state.ice.coolBetweenEnds(); state.endPause = false; state.phase = 'aim';
  state.message = `End ${state.match.end}: ${TEAMS[state.match.hammer].name} holds hammer and throws last.`;
}
function throwStone(team, angle, weight, curl, call) {
  const stone = makeStone(team, state.match.thrown[team] + 1);
  deliverStone(stone, angle, weight, curl);
  state.stones.push(stone);
  state.activeStone = stone;
  state.match.recordThrow(team);
  state.phase = 'sliding';
  state.message = call;
  state.audio.wake(); state.audio.releaseRumble();
}
function playerDeliver() {
  if (state.phase !== 'aim' || currentTeam() !== 'ember') return;
  throwStone('ember', state.aimAngle, state.weight, state.curl,
    `${state.plan.label} away! Hold mouse / SPACE to sweep: +carry, −curl, +ice heat.`);
}
function cpuDeliver() {
  const shot = cpuSkipChoosesTakeoutOrDraw(state.match, state.stones, state.ice);
  throwStone('frost', shot.angle, shot.weight, shot.curl, shot.call);
}
function afterStonesRest() {
  state.activeStone = null; state.sweeping = false;
  if (state.match.endComplete) {
    state.match.finishEnd(state.stones);
    state.endPause = true; state.phase = 'scored';
    state.audio.endScored();
    state.message = state.match.lastEndNote;
    return;
  }
  state.phase = 'aim';
  if (currentTeam() === 'frost') {
    state.cpuTimer = 55;
    state.message = 'Ilya is reading the house… watch what the melt does to his line.';
  } else {
    const live = state.match.liveCount(state.stones);
    state.message = live.team === 'frost'
      ? `FROST counts +${live.points}. Draw inside it or take it out — ${state.match.stonesLeft('ember')} stones left.`
      : 'You count. Guard the counter or draw another — do not melt your own lane shut.';
  }
}
function update() {
  state.frame++;
  if (state.phase === 'sliding') {
    const sweepingNow = state.activeStone && !state.activeStone.out &&
      (state.activeStone.team === 'ember' ? state.sweeping : cpuSweepDecision(state.activeStone));
    state.sweepingVisual = !!sweepingNow;
    let hit = false;
    for (let sub = 0; sub < 3; sub++)
      if (stepAllStones(state.stones, state.ice, 1 / 180, sweepingNow ? state.activeStone : null)) hit = true;
    if (hit) state.audio.stoneClack();
    if (sweepingNow && state.frame % 6 === 0) state.audio.brushHiss();
    if (!anyStoneMoving(state.stones)) afterStonesRest();
  } else if (state.phase === 'aim' && currentTeam() === 'frost' && !state.endPause && scene === 'play') {
    if (--state.cpuTimer <= 0) cpuDeliver();
  }
}
function draw() {
  if (state.showLedger) { drawSeasonLedger(ctx, state); return; }
  drawSheetAndHouse(ctx, state.ice, true);
  const live = state.match.liveCount(state.stones);
  const counterSet = new Set(live.counters);
  if (state.phase === 'aim' && currentTeam() === 'ember' && !state.endPause) {
    drawAimArc(ctx, previewCurlArc(state.aimAngle, state.weight, state.curl, state.ice), state.plan.label);
  }
  drawBrushTrailAndSweepers(ctx, state.activeStone, state.sweepingVisual);
  for (const stone of state.stones) drawStone(ctx, stone, counterSet.has(stone));
  drawScoreboardHud(ctx, state);
  if (state.phase === 'aim' && !state.endPause) { drawShotPlanPanel(ctx, state); drawParadoxBanner(ctx, state); }
  if (state.phase === 'sliding') drawParadoxBanner(ctx, state);
  if (state.endPause) drawEndScoreCard(ctx, state);
  drawTradeoffStrip(ctx, state);
}
function loop() { update(); draw(); requestAnimationFrame(loop); }

// ---- staged scenes: real game states, frozen mid-action for screenshots ----
function placeStone(team, number, x, y) {
  const s = makeStone(team, number); s.x = x; s.y = y; s.moving = false;
  state.stones.push(s); return s;
}
function stageMatch(end, emberScore, frostScore, hammer, thrownE, thrownF) {
  state.match.end = end; state.match.score = { ember: emberScore, frost: frostScore };
  state.match.hammer = hammer; state.match.thrown = { ember: thrownE, frost: thrownF };
  state.match.endScores = [
    { end: 1, team: 'ember', points: 2 }, { end: 2, team: 'frost', points: 1 },
    { end: 3, team: 'ember', points: 1 }, { end: 4, team: 'frost', points: 2 },
    { end: 5, team: 'ember', points: 2 },
  ].slice(0, end - 1);
}
function stageCoverScene() {
  // End 6, hammer EMBER, a swept draw bending home past both teams' counters.
  stageMatch(6, 5, 4, 'ember', 6, 7);
  state.ice.seedDemoMeltTrack();
  placeStone('frost', 3, HOUSE.x - 18, HOUSE.y - 44);
  placeStone('ember', 4, HOUSE.x + 52, HOUSE.y + 38);
  placeStone('frost', 6, HOUSE.x - 96, HOUSE.y + 78);
  placeStone('ember', 5, HOUSE.x - 238, HOUSE.y - 96);
  const hero = placeStone('ember', 7, 742, HOUSE.y + 58);
  hero.moving = true; hero.vx = 168; hero.vy = -26; hero.spin = -1;
  for (let x = 300; x < 742; x += 9)
    hero.trail.push({ x, y: HOUSE.y + 92 - (x - 300) * 0.077 + Math.sin(x / 90) * 7, swept: x > 470 });
  state.activeStone = hero; state.phase = 'sliding'; state.sweepingVisual = true;
  state.message = 'SWEEP! +18% carry, line straightening — heat climbing.';
}
function stagePlanScene() {
  stageMatch(6, 5, 4, 'ember', 6, 7);
  state.ice.seedDemoMeltTrack();
  placeStone('frost', 3, HOUSE.x - 18, HOUSE.y - 44);
  placeStone('ember', 4, HOUSE.x + 52, HOUSE.y + 38);
  placeStone('frost', 6, HOUSE.x - 96, HOUSE.y + 78);
  placeStone('ember', 5, HOUSE.x - 238, HOUSE.y - 96);
  state.phase = 'aim'; setPlan(SHOT_PLANS.draw); state.curl = -1;
  state.weight = 36; // ten points lighter: the melted lane carries and bends it
  state.aimAngle = 0.10;
  state.message = 'Weight cut 46→36 for the melted lane. Sweep to straighten.';
}
function stageTakeoutScene() {
  stageMatch(7, 5, 6, 'frost', 7, 7);
  state.ice.seedDemoMeltTrack();
  placeStone('frost', 7, HOUSE.x + 66, HOUSE.y - 96);
  placeStone('ember', 6, HOUSE.x - 30, HOUSE.y + 20);
  placeStone('frost', 5, HOUSE.x + 118, HOUSE.y + 62);
  const hero = placeStone('ember', 8, HOUSE.x - 58, HOUSE.y - 6);
  hero.moving = true; hero.vx = 210; hero.vy = 30;
  for (let x = 340; x < HOUSE.x - 58; x += 10)
    hero.trail.push({ x, y: HOUSE.y + 16 - (x - 340) * 0.03, swept: x > 640 });
  state.activeStone = hero; state.phase = 'sliding'; state.sweepingVisual = true;
  state.message = 'TAKEOUT! Granite on granite — their counter is leaving the house.';
}
if (scene === 'cover') stageCoverScene();
else if (scene === 'plan') stagePlanScene();
else if (scene === 'takeout') stageTakeoutScene();
else if (scene === 'ledger') { stageCoverScene(); state.showLedger = true; }
else if (currentTeam() === 'frost') state.cpuTimer = 70;

// ---- input: keyboard and mouse, as the brief asks ----
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * VIEW.width / rect.width,
           y: (event.clientY - rect.top) * VIEW.height / rect.height };
}
canvas.addEventListener('mousemove', (event) => {
  state.mouse = canvasPoint(event);
  if (state.phase === 'aim')
    state.aimAngle = Math.atan2(state.mouse.y - HACK.y, Math.max(60, state.mouse.x - HACK.x));
});
canvas.addEventListener('mousedown', () => {
  state.audio.wake();
  if (state.endPause) { if (!state.match.finished) beginNextEnd(); return; }
  if (state.phase === 'aim' && currentTeam() === 'ember') playerDeliver();
  else state.sweeping = true;
});
addEventListener('mouseup', () => { state.sweeping = false; });
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  state.weight = Math.max(18, Math.min(100, state.weight + (event.deltaY < 0 ? 2 : -2)));
}, { passive: false });
addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === '1') setPlan(SHOT_PLANS.draw);
  else if (key === '2') setPlan(SHOT_PLANS.guard);
  else if (key === '3') setPlan(SHOT_PLANS.takeout);
  else if (key === 'a') state.curl = -1;
  else if (key === 'd') state.curl = 1;
  else if (key === 'w') state.weight = Math.min(100, state.weight + 2);
  else if (key === 's') state.weight = Math.max(18, state.weight - 2);
  else if (key === ' ') { event.preventDefault(); if (state.phase === 'aim') playerDeliver(); else state.sweeping = true; }
  else if (key === 'l') state.showLedger = !state.showLedger;
  else if (key === 'm') state.message = state.audio.toggleMute() ? 'Sound off.' : 'Sound on.';
  else if (key === 'r') resetMatch();
  else if (key === 'arrowleft') state.aimAngle -= 0.004;
  else if (key === 'arrowright') state.aimAngle += 0.004;
});
addEventListener('keyup', (event) => { if (event.key === ' ') state.sweeping = false; });

if (scene === 'play') loop();
else { draw(); }
