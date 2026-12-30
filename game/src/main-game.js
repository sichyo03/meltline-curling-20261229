// main-game.js — HOTLANE: sweep heat, pay later. Input, game loop, AI
// turns, hotseat, drills and demo scenes. The paradox in one line: brushing
// straightens and carries this stone, but heats a melt lane the next stone
// must survive — it will curl harder and run faster on your own warm track.

import { createMatch, throwStone, planAndThrowAi, tickSliding, loadDrill, teamToThrow, isHumanTurn, applyDilemma } from './match-state.js';
import { cycleGear, gearEffects } from './gear.js';
import { DILEMMAS } from './dilemmas.js';
import { drawScene, layoutButtons, VIEW_W, VIEW_H } from './render-sheet.js';
import { predictArc, makeStone } from './stone-physics.js';
import { paintMeltLane } from './melt-grid.js';
import { caliperMeasure } from './scoring-rules.js';
import { createRinkAudio } from './audio-rink.js';

const canvas = document.getElementById('rink');
canvas.width = VIEW_W; canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const audio = createRinkAudio();
const params = new URLSearchParams(location.search);
const scene = params.get('scene') || '';
let state = createMatch();
let aiTimer = 0, lastTime = performance.now(), arcCache = { key: '', arc: null };
let paused = !!scene && params.get('live') !== '1';

function place(team, x, y) { const s = makeStone(team, x, y); state.stones.push(s); return s; }
function warmLane(strength, passes) {
  for (let i = 0; i < passes; i++) paintMeltLane(state.melt, 0.05, 25, 38.6, strength);
}

// Deterministic demo pictures of real game states, for screenshots and for
// a first-time player who wants to see the systems before throwing.
function setupScene(name) {
  if (name === 'cover') {
    state.end = 6; state.score = { you: 5, opp: 4 }; state.hammer = 'you'; state.stoneIndex = 13;
    state.call = 'freeze'; state.weight = 54; state.angle = -0.7;
    state.pressure = { you: 6, opp: 3 }; state.callsMade.you = 7; state.callsTried.you = 11;
    state.gear = { broom: 4, slider: 3, shoes: 3 }; state.skipIndex = 9;
    warmLane(0.16, 5);
    place('opp', 0.28, 36.72); place('opp', -0.72, 37.42); place('you', 0.92, 36.18);
    place('you', -0.32, 34.15); place('opp', 0.58, 33.45); place('you', -1.12, 37.9);
    const delivered = place('you', -0.2, 34.55);
    delivered.moving = true; delivered.vy = 1.7; delivered.vx = 0.05; delivered.spin = 1;
    delivered.path = [{ x: -0.95, y: 30.7 }, { x: -0.62, y: 32.3 }, { x: -0.38, y: 33.6 }, { x: -0.2, y: 34.55 }];
    state.deliveredId = delivered.id; state.phase = 'sliding'; state.sweeping = true;
    state.trail = delivered.path.flatMap((pt, i, arr) => {
      if (i === arr.length - 1) return [{ x: pt.x, y: pt.y + 0.55 }];
      const next = arr[i + 1], pts = [];
      for (let t = 0; t < 1; t += 0.16) pts.push({ x: pt.x + (next.x - pt.x) * t, y: pt.y + (next.y - pt.y) * t + 0.55 });
      return pts;
    });
    state.banner = 'FREEZE CALLED — brush straightens THIS stone, heats the lane the NEXT stone must survive';
    state.message = state.banner;
  } else if (name === 'plan') {
    state.end = 4; state.score = { you: 3, opp: 3 }; state.hammer = 'opp'; state.stoneIndex = 8;
    state.call = 'takeout'; state.weight = 66; state.angle = -0.15; state.spin = 1;
    state.pressure = { you: 4, opp: 4 };
    warmLane(0.11, 4);
    place('opp', 0.26, 36.74); place('opp', -0.62, 37.3); place('you', 0.88, 36.25);
    place('opp', 0.45, 33.7); place('you', -0.4, 34.3);
    state.phase = 'call';
    state.banner = 'TAKEOUT CALLED — arc is the real physics: curl, melt lane and collisions included';
    state.message = state.banner;
  } else if (name === 'measure') {
    state.end = 7; state.score = { you: 6, opp: 5 }; state.hammer = 'you'; state.stoneIndex = 15;
    state.call = 'takeout'; state.zoomHouse = true;
    state.pressure = { you: 8, opp: 2 }; state.callsMade.you = 9; state.callsTried.you = 13;
    warmLane(0.13, 4);
    place('you', 0.29, 36.71); place('opp', -0.31, 37.31);
    place('you', 1.05, 37.55); place('opp', -1.15, 36.35); place('you', -0.35, 34.2);
    state.ghostPath = [{ x: -0.8, y: 31 }, { x: -0.45, y: 33.4 }, { x: -0.05, y: 35.4 }, { x: 0.29, y: 36.71 }];
    state.ghostTeam = 'you';
    state.measure = caliperMeasure(state.stones);
    state.phase = 'call';
    state.banner = 'TAKEOUT MADE +2 PRESSURE — house zoom, ghost line shown, caliper decides the count';
    state.message = state.banner;
  } else if (name === 'dilemma') {
    state.end = 5; state.score = { you: 4, opp: 4 }; state.hammer = 'you';
    warmLane(0.14, 5);
    place('you', 0.3, 36.8); place('opp', -0.5, 37.2);
    state.dilemmaPending = DILEMMAS[0];
    state.phase = 'dilemma';
    state.banner = 'END 4: RED SCORES 1  •  DILEMMA: Scrape or steam? (7 / 8 to choose)';
    state.message = state.banner;
  } else if (name === 'ladder') {
    state.end = 2; state.score = { you: 1, opp: 0 }; state.stoneIndex = 4;
    state.showLadder = true; state.skipIndex = 9;
    state.gear = { broom: 4, slider: 3, shoes: 3 };
    state.dilemmaPending = DILEMMAS[2];
    place('you', 0.3, 36.8); place('opp', -0.5, 37.2); place('you', -0.3, 34.1);
    state.banner = '16 skips, 18 gear upgrades, 24 dilemmas, 12,288 ledger lines';
    state.message = state.banner;
  }
}
if (scene) setupScene(scene);

function currentArc() {
  if (state.phase === 'sliding' || state.showLadder) return null;
  const key = [state.angle.toFixed(2), Math.round(state.weight), state.spin,
    state.stones.length, state.stoneIndex, state.end,
    state.gear.broom, state.gear.slider, state.gear.shoes].join('|');
  if (arcCache.key !== key) {
    arcCache = { key, arc: predictArc(state.stones, state.angle, state.weight, state.spin, state.melt, true, gearEffects(state.gear)) };
  }
  return arcCache.arc;
}

function humanThrow() {
  if (state.phase !== 'call' && state.phase !== 'aim') return;
  if (!isHumanTurn(state)) return;
  audio.unlock();
  throwStone(state, state.angle, state.weight, state.spin);
}

function restart(mode, skipIndex) {
  state = createMatch({ mode: mode || state.mode, skipIndex: skipIndex ?? state.skipIndex });
  arcCache = { key: '', arc: null }; aiTimer = 0; paused = false;
}

function handleAction(id) {
  audio.unlock();
  if (id.startsWith('call:')) { state.call = id.slice(5); return; }
  if (id.startsWith('gear:')) {
    const [, slot, idx] = id.split(':');
    state.gear[slot] = Number(idx);
    state.banner = `GEAR EQUIPPED — ${gearEffects(state.gear).items.map((g) => g.name).join(' · ')}`;
    return;
  }
  if (id.startsWith('dilemma:')) { applyDilemma(state, id.slice(8)); return; }
  if (id === 'throw') humanThrow();
  else if (id === 'zoom') state.zoomHouse = !state.zoomHouse;
  else if (id === 'ghost') state.ghostT = 0;
  else if (id === 'ladder') state.showLadder = !state.showLadder;
  else if (id === 'mode') restart(state.mode === 'hotseat' ? 'ai' : 'hotseat');
  else if (id === 'drill') { loadDrill(state, state.drillIndex + 1); paused = false; }
  else if (id === 'skip') restart('ai', (state.skipIndex + 1) % 16);
}

canvas.addEventListener('pointerdown', (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (VIEW_W / rect.width);
  const y = (event.clientY - rect.top) * (VIEW_H / rect.height);
  const button = layoutButtons(state).find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  if (button) {
    if (button.id === 'sweep') state.sweeping = true;
    else handleAction(button.id);
  } else if (y > 92 && y < 478 && state.phase !== 'sliding') {
    state.angle = Math.max(-3.5, Math.min(3.5, (285 - y) / 95));
  }
});
window.addEventListener('pointerup', () => { if (isHumanTurn(state)) state.sweeping = false; });
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  state.weight = Math.max(20, Math.min(100, state.weight - Math.sign(event.deltaY) * 2));
}, { passive: false });

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  audio.unlock();
  if (key >= '1' && key <= '6') state.call = ['draw', 'guard', 'takeout', 'freeze', 'peel', 'raise'][Number(key) - 1];
  else if (key === 'arrowleft' || key === 'a') state.angle = Math.max(-3.5, state.angle - 0.12);
  else if (key === 'arrowright' || key === 'd') state.angle = Math.min(3.5, state.angle + 0.12);
  else if (key === 'arrowup' || key === 'w') state.weight = Math.min(100, state.weight + 1.5);
  else if (key === 'arrowdown' || key === 's') state.weight = Math.max(20, state.weight - 1.5);
  else if (key === 'q' || key === 'e') state.spin = key === 'q' ? -1 : 1;
  else if (key === ' ') {
    event.preventDefault();
    if (state.phase === 'sliding') state.sweeping = true; else humanThrow();
  }
  else if (key === 'enter') humanThrow();
  else if (key === 'z') state.zoomHouse = !state.zoomHouse;
  else if (key === 'g') state.ghostT = 0;
  else if (key === 'l') state.showLadder = !state.showLadder;
  else if (key === 'h') restart(state.mode === 'hotseat' ? 'ai' : 'hotseat');
  else if (key === '7' || key === '8') { if (state.phase === 'dilemma') applyDilemma(state, key === '7' ? 'a' : 'b'); }
  else if (key === 'b' || key === 'v' || key === 'n') {
    const slot = key === 'b' ? 'broom' : key === 'v' ? 'slider' : 'shoes';
    const item = cycleGear(state.gear, slot);
    state.banner = `GEAR: ${item.name} equipped (18 upgrades, panel L)`;
    state.message = state.banner;
  }
  else if (key === 'x') state.burnArmed = true; // brush touches stone: burned
  else if (key === 'r') restart();
  else if (key === 'p') paused = !paused;
});
window.addEventListener('keyup', (event) => {
  if (event.key === ' ') state.sweeping = false;
});

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  if (!paused) {
    if (state.ghostT >= 0) {
      state.ghostT += dt / 2.2;
      if (state.ghostT > 1.15) state.ghostT = -1;
    }
    if (state.phase === 'sliding') {
      const team = teamToThrow(state);
      if (state.mode === 'ai' && team === 'opp') {
        const delivered = state.stones.find((s) => s.id === state.deliveredId);
        state.sweeping = !!delivered && delivered.y > 17 && state.stamina.opp > 8;
      }
      const wasSliding = state.phase;
      // Game time runs a touch fast so a draw takes ~7 seconds, not 12.
      tickSliding(state, dt * 1.55, audio);
      if (wasSliding === 'sliding' && state.phase !== 'sliding') {
        audio.chime(state.banner.includes('MADE'));
        arcCache = { key: '', arc: null };
      }
    } else if ((state.phase === 'call' || state.phase === 'aim') && !isHumanTurn(state) && !state.showLadder) {
      aiTimer += dt;
      if (aiTimer > 1.0) { aiTimer = 0; planAndThrowAi(state); }
    }
  }
  drawScene(ctx, state, currentArc(), scene);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
