// render-sheet.js — everything the eye reads: top-down sheet and house,
// melt-heat overlay, brush trail, predicted arc, ghost replay, house zoom
// with caliper measure, scoreboard HUD, call chips, the 16-skip ladder,
// the 18-item gear panel and the 24 between-end dilemma cards.

import { SHEET } from './stone-physics.js';
import { meltConsequence, sampleHeat } from './melt-grid.js';
import { CALLS, callById } from './called-shots.js';
import { teamToThrow, currentSkip } from './match-state.js';
import { GEAR, GEAR_SLOTS, gearInSlot, gearEffects } from './gear.js';
import { DILEMMAS, choiceSummary } from './dilemmas.js';

export const VIEW_W = 1280, VIEW_H = 720;
const SHEET_X = 24, SHEET_W = 1232, SHEET_TOP = 92, SHEET_H = 386;
const CENTER_Y = SHEET_TOP + SHEET_H / 2;

export function cameraFor(state, scene) {
  if (state.zoomHouse || scene === 'measure') return { center: SHEET.teeY - 1.3, scale: 92 };
  const delivered = state.stones.find((s) => s.id === state.deliveredId);
  let center = 30.8;
  if (state.phase === 'sliding' && delivered) center = Math.max(12.5, Math.min(30.8, delivered.y + 4.5));
  if (scene === 'plan') center = 29.6;
  return { center, scale: 62 };
}

function projector(cam) {
  const halfLen = SHEET_W / cam.scale / 2;
  return {
    x: (worldY) => SHEET_X + (worldY - (cam.center - halfLen)) * cam.scale,
    y: (worldX) => CENTER_Y - worldX * cam.scale,
    scale: cam.scale,
  };
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 800) {
  ctx.font = `${weight} ${size}px Arial, Helvetica, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function panel(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
}

// Shared geometry: gear panel rows and dilemma cards are drawn and
// clicked from the same rectangles.
export const GEAR_PANEL = { x: 472, y: 196, w: 372, slotH: 126, rowH: 17 };
export function gearItemRect(slotIndex, itemIndex) {
  return {
    x: GEAR_PANEL.x, w: GEAR_PANEL.w, h: GEAR_PANEL.rowH,
    y: GEAR_PANEL.y + slotIndex * GEAR_PANEL.slotH + 22 + itemIndex * GEAR_PANEL.rowH,
  };
}
export const DILEMMA_CARDS = [
  { x: 196, y: 196, w: 424, h: 208 },
  { x: 660, y: 196, w: 424, h: 208 },
];

export function layoutButtons(state) {
  const buttons = [];
  CALLS.forEach((call, i) => {
    buttons.push({ id: `call:${call.id}`, x: 24 + i * 138, y: 548, w: 130, h: 44, label: `${call.key} ${call.name}` });
  });
  const actions = [
    ['throw', 'THROW ▶'], ['sweep', 'SWEEP (hold)'], ['zoom', 'HOUSE ZOOM'],
    ['ghost', 'GHOST REPLAY'], ['ladder', 'LADDER'], ['mode', '2P HOTSEAT'],
  ];
  actions.forEach(([id, label], i) => {
    buttons.push({ id, x: 24 + i * 138, y: 652, w: 130, h: 40, label });
  });
  buttons.push({ id: 'drill', x: 872, y: 652, w: 170, h: 40, label: 'LAST-STONE DRILL' });
  buttons.push({ id: 'skip', x: 1054, y: 652, w: 202, h: 40, label: 'NEXT AI SKIP ▸' });
  if (state && state.showLadder) {
    GEAR_SLOTS.forEach((slot, si) => {
      gearInSlot(slot.id).forEach((item, ii) => {
        buttons.push({ id: `gear:${slot.id}:${ii}`, ...gearItemRect(si, ii), label: item.name });
      });
    });
  }
  if (state && state.phase === 'dilemma' && state.dilemmaPending && !state.showLadder) {
    buttons.push({ id: 'dilemma:a', ...DILEMMA_CARDS[0], label: '7' });
    buttons.push({ id: 'dilemma:b', ...DILEMMA_CARDS[1], label: '8' });
  }
  return buttons;
}

function drawStone(ctx, px, py, r, team, alpha = 1, spin = 0) {
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(10,30,50,0.28)';
  ctx.beginPath(); ctx.ellipse(px + 3, py + 5, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  const body = ctx.createRadialGradient(px - r * 0.35, py - r * 0.35, r * 0.2, px, py, r);
  body.addColorStop(0, '#f4f7f9'); body.addColorStop(0.65, '#9fb2bf'); body.addColorStop(1, '#5d7182');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#33475a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = team === 'you' ? '#d7263d' : '#f2a007';
  ctx.beginPath(); ctx.arc(px, py, r * 0.58, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = Math.max(2, r * 0.16);
  ctx.beginPath();
  ctx.moveTo(px - r * 0.42, py); ctx.lineTo(px + r * 0.42, py);
  ctx.stroke();
  if (spin) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(px, py, r * 0.82, spin > 0 ? 0.4 : 2.2, spin > 0 ? 1.7 : 3.5); ctx.stroke();
  }
  ctx.restore();
}

function drawSheet(ctx, state, scene) {
  const cam = cameraFor(state, scene);
  const p = projector(cam);
  // Rink boards with club character.
  panel(ctx, 12, SHEET_TOP - 10, 1256, SHEET_H + 20, '#123a56');
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(12, SHEET_TOP - 10, 1256, 12);
  ctx.fillRect(12, SHEET_TOP + SHEET_H - 2, 1256, 12);
  text(ctx, 'HOTLANE CURLING CLUB  •  EMBERLINE RINK  •  EST. ON THIN ICE', 640, SHEET_TOP - 1, 13, '#ffe9c9', 'center');
  // Ice.
  const ice = ctx.createLinearGradient(0, SHEET_TOP, 0, SHEET_TOP + SHEET_H);
  ice.addColorStop(0, '#cfe9f6'); ice.addColorStop(0.5, '#eef8fd'); ice.addColorStop(1, '#c4e2f2');
  ctx.fillStyle = ice;
  ctx.fillRect(SHEET_X, CENTER_Y - SHEET.halfWidth * p.scale, SHEET_W, SHEET.halfWidth * 2 * p.scale);
  // Pebble speckle, deterministic.
  ctx.fillStyle = 'rgba(90,140,175,0.20)';
  for (let i = 0; i < 420; i++) {
    const sx = SHEET_X + ((i * 733) % SHEET_W), sy = SHEET_TOP + 34 + ((i * 389) % (SHEET_H - 68));
    ctx.fillRect(sx, sy, 2, 2);
  }
  const iceTop = CENTER_Y - SHEET.halfWidth * p.scale;
  const iceH = SHEET.halfWidth * 2 * p.scale;
  // Free-guard zone shading between hog line and house.
  ctx.fillStyle = 'rgba(20,160,150,0.16)';
  ctx.fillRect(p.x(SHEET.farHogY), iceTop, p.x(SHEET.teeY - SHEET.houseR) - p.x(SHEET.farHogY), iceH);
  // Melt heat overlay: the warm lane your sweeping left behind.
  for (let wy = cam.center - 11; wy < cam.center + 11; wy += 0.25) {
    for (let wx = -SHEET.halfWidth; wx < SHEET.halfWidth; wx += 0.25) {
      const heat = sampleHeat(state.melt, wx, wy);
      if (heat < 0.05) continue;
      ctx.fillStyle = `rgba(255,${Math.round(120 - heat * 60)},20,${(heat * 0.5).toFixed(3)})`;
      ctx.fillRect(p.x(wy), p.y(wx + 0.25), 0.25 * p.scale + 1, 0.25 * p.scale + 1);
    }
  }
  // Lines.
  const line = (worldY, color, width, label) => {
    const sx = p.x(worldY);
    if (sx < SHEET_X - 4 || sx > SHEET_X + SHEET_W + 4) return;
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(sx, iceTop); ctx.lineTo(sx, iceTop + iceH); ctx.stroke();
    if (label) text(ctx, label, sx, iceTop + 15, 14, color, 'center');
  };
  ctx.strokeStyle = 'rgba(40,90,140,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(SHEET_X, CENTER_Y); ctx.lineTo(SHEET_X + SHEET_W, CENTER_Y); ctx.stroke();
  line(SHEET.farHogY, '#d7263d', 6, 'HOG LINE');
  line(SHEET.teeY, 'rgba(30,70,120,0.65)', 3, '');
  line(SHEET.backY, 'rgba(30,70,120,0.65)', 3, 'BACK');
  text(ctx, 'FREE-GUARD ZONE', (p.x(SHEET.farHogY) + p.x(SHEET.teeY - SHEET.houseR)) / 2, iceTop + iceH - 16, 15, '#0b6e63', 'center');
  // House rings.
  const hx = p.x(SHEET.teeY), hy = CENTER_Y;
  const rings = [[SHEET.houseR, '#2b6cb0'], [1.22, '#ffffff'], [0.61, '#d7263d'], [0.16, '#ffffff']];
  for (const [r, color] of rings) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(hx, hy, r * p.scale, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,90,0.35)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  text(ctx, 'HOUSE', hx, hy - SHEET.houseR * p.scale - 14, 15, '#17456e', 'center');
  return p;
}

function drawTrailAndGhost(ctx, state, p) {
  if (state.ghostPath.length > 1) {
    ctx.strokeStyle = 'rgba(70,60,180,0.45)'; ctx.lineWidth = 3; ctx.setLineDash([7, 7]);
    ctx.beginPath();
    state.ghostPath.forEach((pt, i) => { const sx = p.x(pt.y), sy = p.y(pt.x); i ? ctx.lineTo(sx, sy) : ctx.moveTo(sx, sy); });
    ctx.stroke(); ctx.setLineDash([]);
    if (state.ghostT >= 0) {
      const idx = Math.min(state.ghostPath.length - 1, Math.floor(state.ghostT * state.ghostPath.length));
      const pt = state.ghostPath[idx];
      drawStone(ctx, p.x(pt.y), p.y(pt.x), 13, state.ghostTeam, 0.45);
      text(ctx, 'GHOST', p.x(pt.y), p.y(pt.x) - 26, 14, '#463cb4', 'center');
    }
  }
  if (state.trail.length > 1) {
    ctx.lineCap = 'round';
    for (let i = 1; i < state.trail.length; i++) {
      const a = state.trail[i - 1], b = state.trail[i];
      ctx.strokeStyle = `rgba(255,110,20,${0.16 + (i / state.trail.length) * 0.5})`;
      ctx.lineWidth = 17;
      ctx.beginPath(); ctx.moveTo(p.x(a.y), p.y(a.x)); ctx.lineTo(p.x(b.y), p.y(b.x)); ctx.stroke();
    }
    const head = state.trail[state.trail.length - 1];
    const hx = p.x(head.y), hy = p.y(head.x);
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath(); ctx.roundRect(hx - 8, hy - 24, 16, 48, 5); ctx.fill();
    ctx.strokeStyle = '#fff3e0'; ctx.lineWidth = 2;
    for (let i = -20; i <= 20; i += 6) {
      ctx.beginPath(); ctx.moveTo(hx + 8, hy + i); ctx.lineTo(hx + 18, hy + i); ctx.stroke();
    }
    text(ctx, 'SWEEPING!', hx + 6, hy - 42, 19, '#c24e00', 'center');
  }
}

function drawArc(ctx, state, arc, p) {
  if (!arc || state.phase === 'sliding' || state.zoomHouse) return;
  arc.forEach((pt, i) => {
    if (i % 2) return;
    ctx.fillStyle = i % 6 === 0 ? '#123a56' : 'rgba(18,58,86,0.55)';
    ctx.beginPath(); ctx.arc(p.x(pt.y), p.y(pt.x), i % 6 === 0 ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
  });
  const rest = arc[arc.length - 1];
  if (rest) {
    const sx = p.x(rest.y), sy = p.y(rest.x);
    ctx.strokeStyle = '#d7263d'; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(sx - 11, sy - 11); ctx.lineTo(sx + 11, sy + 11);
    ctx.moveTo(sx + 11, sy - 11); ctx.lineTo(sx - 11, sy + 11); ctx.stroke();
    text(ctx, 'PREDICTED REST', sx, sy + 30, 15, '#a3122a', 'center');
  }
}

function drawMeasure(ctx, state, p) {
  const m = state.measure;
  if (!m || !(state.zoomHouse || state.phase === 'endDone' || state.phase === 'matchDone')) return;
  const hx = p.x(SHEET.teeY), hy = CENTER_Y;
  for (const [side, color] of [['you', '#d7263d'], ['opp', '#b97a00']]) {
    const best = m[side];
    if (!best) continue;
    ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(p.x(best.y), p.y(best.x)); ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, `${best.mm} mm`, (hx + p.x(best.y)) / 2, (hy + p.y(best.x)) / 2 - 30, 19, color, 'center');
  }
  panel(ctx, 430, SHEET_TOP + 12, 420, 42, 'rgba(10,32,52,0.92)');
  text(ctx, `CALIPER: ${m.verdict}`, 640, SHEET_TOP + 33, 21, '#ffffff', 'center');
}

function drawMinimap(ctx, state) {
  const x0 = 180, w = 920, y = 72;
  ctx.fillStyle = '#dceef7'; ctx.beginPath(); ctx.roundRect(x0, y - 8, w, 16, 8); ctx.fill();
  const mx = (worldY) => x0 + (worldY / SHEET.endY) * w;
  ctx.fillStyle = '#d7263d'; ctx.fillRect(mx(SHEET.farHogY), y - 8, 3, 16);
  ctx.strokeStyle = '#2b6cb0'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(mx(SHEET.teeY), y, 8, 0, Math.PI * 2); ctx.stroke();
  text(ctx, 'HACK', mx(SHEET.hackY), y, 11, '#17456e', 'center');
  for (const s of state.stones) {
    if (!s.inPlay) continue;
    ctx.fillStyle = s.team === 'you' ? '#d7263d' : '#f2a007';
    ctx.beginPath(); ctx.arc(mx(s.y), y + s.x * 2.4, 4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawHud(ctx, state, scene) {
  ctx.fillStyle = '#0a2034'; ctx.fillRect(0, 0, VIEW_W, 58);
  text(ctx, 'HOTLANE', 24, 22, 30, '#ffffff');
  text(ctx, 'sweep heat, pay later', 24, 46, 14, '#9fd8ef', 'left', 600);
  const hammerLabel = state.hammer === 'you' ? 'RED' : 'GOLD';
  const endLabel = state.end > 8 ? `EXTRA END ${state.end - 8}` : `END ${state.end}/8`;
  text(ctx, `${endLabel}   RED ${state.score.you} — ${state.score.opp} GOLD   HAMMER: ${hammerLabel}`,
    545, 24, 23, '#ffffff', 'center');
  const thrown = Math.min(16, state.stoneIndex + (state.phase === 'sliding' ? 1 : 0));
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i < thrown ? '#ffd166' : 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.arc(438 + i * 19, 47, 5, 0, Math.PI * 2); ctx.fill();
  }
  text(ctx, `STONE ${Math.min(16, thrown + (state.phase === 'sliding' ? 0 : 1))}/16`, 768, 47, 13, '#cfe9f6', 'left');
  const melt = meltConsequence(state.melt, 0);
  panel(ctx, 896, 6, 360, 46, '#5c2403');
  text(ctx, `MELT HEAT ${melt.heatPercent}%  NEXT: -${melt.weightCutPercent}% WT  +${melt.extraCurlCm}cm CURL`,
    1076, 29, 15, '#ffd9a8', 'center');
  drawMinimap(ctx, state);
}

function drawBottom(ctx, state, scene) {
  panel(ctx, 12, 486, 1256, 222, '#0e2c44');
  const team = teamToThrow(state);
  const who = state.phase === 'dilemma' ? 'DILEMMA — CHOOSE 7 OR 8'
    : state.mode === 'hotseat' ? (team === 'you' ? 'RED TO THROW' : 'GOLD TO THROW')
    : team === 'you' ? 'YOUR STONE' : `${currentSkip(state).name.toUpperCase()} THROWS`;
  const call = callById(state.call);
  text(ctx, `${who}  •  CALL: ${call.name} (${call.blurb})`, 24, 512, 23, '#ffffff');
  const melt = meltConsequence(state.melt, 0);
  text(ctx, `your melt lane: +${melt.extraCarryM} m carry — cut weight ${melt.weightCutPercent}%`,
    1256, 512, 17, '#ffb26b', 'right');
  text(ctx, state.banner || state.message, 24, 536, 16.5, '#bfe6f7', 'left', 700);
  const fx = gearEffects(state.gear);
  const sign = (n) => (n >= 0 ? `+${n}` : `${n}`);
  text(ctx, `GEAR: ${fx.items.map((g) => g.name).join(' · ')}`,
    24, 610, 15, '#a7e8c5');
  text(ctx, `sweep ${sign(fx.sweepPct)}% · stamina drain ${sign(fx.drainPct)}% · curl ${sign(fx.curlPct)}% · melt heat ${sign(fx.heatPct)}%   — B/V/N cycle 18 gear, L opens panel`,
    24, 634, 14, '#7fb8a4', 'left', 600);
  for (const b of layoutButtons()) {
    const active = b.id === `call:${state.call}` || (b.id === 'zoom' && state.zoomHouse)
      || (b.id === 'ladder' && state.showLadder) || (b.id === 'mode' && state.mode === 'hotseat');
    panel(ctx, b.x, b.y, b.w, b.h, active ? '#d7263d' : '#1d4a6b');
    text(ctx, b.label, b.x + b.w / 2, b.y + b.h / 2, b.h > 42 ? 16 : 14.5, '#ffffff', 'center');
  }
  // Weight / angle / stamina / pressure meters.
  const meter = (x, y, w, frac, color, label) => {
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath(); ctx.roundRect(x, y, w, 15, 7); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x, y, Math.max(8, w * Math.max(0, Math.min(1, frac))), 15, 7); ctx.fill();
    text(ctx, label, x, y - 13, 14.5, '#dceef7');
  };
  meter(872, 566, 384, state.weight / 100, '#ffd166',
    `WEIGHT ${Math.round(state.weight)}  (draw 52 · guard 47 · takeout 72)`);
  meter(872, 606, 180, (state.angle + 3.5) / 7, '#7fd4ff',
    `ANGLE ${state.angle.toFixed(1)}° ${state.spin > 0 ? 'IN-TURN' : 'OUT-TURN'}`);
  meter(1076, 606, 180, state.stamina[team] / 100, '#69db7c',
    `STAMINA ${Math.round(state.stamina[team])}`);
  text(ctx, `PRESSURE  RED ${state.pressure.you}/10 · GOLD ${state.pressure.opp}/10   CALLS MADE ${state.callsMade.you}/${state.callsTried.you}`,
    872, 640, 15, '#ffe9c9');
  const t = state.season.totals;
  text(ctx, `${t.rinks} RINKS • ${t.calledStones.toLocaleString('en-US')} CALLED STONES IN LEDGER • ${t.skips} AI SKIPS • ${t.gear} GEAR UPGRADES • ${t.dilemmas} DILEMMAS • AI SIMULATES 384 LINES/THROW • 24 DRILLS`,
    640, 701, 13, '#8fc7e8', 'center');
}

function wrapText(ctx, str, x, y, maxW, size, color, lineH) {
  ctx.font = `600 ${size}px Arial, Helvetica, sans-serif`;
  const words = str.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(`${line} ${w}`).width > maxW && line) {
      text(ctx, line, x, yy, size, color, 'left', 600); yy += lineH; line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  if (line) text(ctx, line, x, yy, size, color, 'left', 600);
  return yy;
}

function drawDilemma(ctx, state) {
  const card = state.dilemmaPending;
  if (!card || state.phase !== 'dilemma' || state.showLadder) return;
  panel(ctx, 156, 150, 968, 300, 'rgba(8,28,46,0.96)');
  text(ctx, `BETWEEN-END DILEMMA — ${card.title}`, 640, 176, 26, '#ffd166', 'center');
  [card.a, card.b].forEach((choice, i) => {
    const r = DILEMMA_CARDS[i];
    panel(ctx, r.x, r.y, r.w, r.h, i ? '#123a56' : '#5c2403');
    text(ctx, `KEY ${7 + i}`, r.x + 18, r.y + 26, 16, '#9fd8ef');
    wrapText(ctx, choice.label, r.x + 18, r.y + 62, r.w - 36, 23, '#ffffff', 28);
    wrapText(ctx, choiceSummary(choice), r.x + 18, r.y + 138, r.w - 36, 18, '#ffd9a8', 24);
  });
  text(ctx, card.text, 640, 428, 17, '#dceef7', 'center', 600);
}

function drawLadder(ctx, state) {
  panel(ctx, 12, 84, 1256, 612, '#081c2e');
  const t = state.season.totals;
  text(ctx, 'HOTLANE CLUB LADDER · GEAR LOCKER · DILEMMAS', 640, 112, 30, '#ffffff', 'center');
  text(ctx, `${t.rinks} rinks × 8 ends × 16 stones × 6 calls = ${t.calledStones.toLocaleString('en-US')} called-stone lines graded  •  16 skips  •  18 gear  •  24 dilemmas`,
    640, 140, 18, '#ffd166', 'center');
  // Left: all 16 AI skips.
  text(ctx, '16 AI SKIPS — beat one, climb', 64, 170, 17, '#9fd8ef');
  state.season.ladder.forEach((row, i) => {
    const y = 194 + i * 24;
    const ladderIndex = state.season.ladder.length - 1 - i;
    if (ladderIndex === state.skipIndex) panel(ctx, 56, y - 11, 392, 22, 'rgba(215,38,61,0.4)');
    text(ctx, `${i + 1}. ${row.name}`, 64, y, 15, '#ffffff');
    text(ctx, `${row.wins}W-${row.losses}L · SK${Math.round(row.skill * 100)} AG${Math.round(row.aggression * 100)} · calls ${row.callPct}%`,
      440, y, 13.5, '#cfe9f6', 'right');
  });
  const skip = currentSkip(state);
  text(ctx, `Now facing: ${skip.name} — ${skip.style}`, 64, 592, 15, '#ffd9a8');
  text(ctx, `Each skip simulates 384 lines/throw.`, 64, 616, 14, '#8fc7e8', 'left', 600);
  // Middle: all 18 gear upgrades, equipped highlighted, click to equip.
  text(ctx, '18 GEAR UPGRADES — click / B·V·N', GEAR_PANEL.x, 170, 17, '#9fd8ef');
  const sign = (n) => (n >= 0 ? `+${n}` : `${n}`);
  GEAR_SLOTS.forEach((slot, si) => {
    const headY = GEAR_PANEL.y + si * GEAR_PANEL.slotH + 10;
    text(ctx, `${slot.name} (${slot.key})`, GEAR_PANEL.x, headY, 14, '#ffd166');
    gearInSlot(slot.id).forEach((item, ii) => {
      const r = gearItemRect(si, ii);
      if (state.gear[slot.id] === ii) panel(ctx, r.x - 6, r.y - 1, r.w + 12, r.h, 'rgba(105,219,124,0.3)');
      text(ctx, item.name, r.x, r.y + r.h / 2, 13.5, '#ffffff');
      text(ctx, `SW${sign(item.sweep)} DR${sign(item.drain)} CU${sign(item.curl)} HT${sign(item.heat)}`,
        r.x + r.w, r.y + r.h / 2, 12.5, '#a7e8c5', 'right');
    });
  });
  const fx = gearEffects(state.gear);
  text(ctx, `Equipped: sweep ${sign(fx.sweepPct)}% drain ${sign(fx.drainPct)}% curl ${sign(fx.curlPct)}% heat ${sign(fx.heatPct)}%`,
    GEAR_PANEL.x, 592, 14.5, '#a7e8c5');
  text(ctx, 'SW sweep · DR drain · CU curl · HT melt heat (%)', GEAR_PANEL.x, 616, 13, '#8fc7e8', 'left', 600);
  // Right: dilemma deck + rink table head + drills.
  text(ctx, '24 BETWEEN-END DILEMMAS', 884, 170, 17, '#9fd8ef');
  const card = state.dilemmaPending || DILEMMAS[2];
  panel(ctx, 876, 184, 340, 176, '#123a56');
  wrapText(ctx, card.title, 892, 206, 308, 19, '#ffd166', 23);
  wrapText(ctx, `7 · ${card.a.label}`, 892, 252, 308, 15, '#ffffff', 20);
  wrapText(ctx, choiceSummary(card.a), 892, 292, 308, 13.5, '#ffd9a8', 18);
  wrapText(ctx, `8 · ${card.b.label}`, 892, 326, 308, 15, '#ffffff', 20);
  wrapText(ctx, choiceSummary(card.b), 892, 348, 308, 13.5, '#ffd9a8', 18);
  text(ctx, 'Deck also holds:', 884, 384, 14, '#9fd8ef');
  DILEMMAS.slice(0, 6).forEach((d, i) => {
    text(ctx, `• ${d.title}`, 884, 408 + i * 21, 13.5, '#dceef7', 'left', 600);
  });
  text(ctx, `…and ${DILEMMAS.length - 6} more, one after every end`, 884, 408 + 6 * 21, 13.5, '#8fc7e8', 'left', 600);
  text(ctx, 'RINK TABLE (top 3)', 884, 566, 14, '#9fd8ef');
  state.season.rinkTable.slice(0, 3).forEach((row, i) => {
    text(ctx, `${row.name} ${row.pct}%`, 884, 590 + i * 20, 13.5, '#ffffff', 'left', 600);
  });
  text(ctx, 'Exact calls +2 pressure & stamina. Sweeping heats the lane your next stone must survive.  Press L to return.',
    640, 668, 16, '#dceef7', 'center', 600);
}

export function drawScene(ctx, state, arc, scene = '') {
  ctx.fillStyle = '#071827'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.beginPath(); ctx.rect(12, SHEET_TOP - 10, 1256, SHEET_H + 20); ctx.clip();
  const p = drawSheet(ctx, state, scene);
  drawTrailAndGhost(ctx, state, p);
  drawArc(ctx, state, arc, p);
  const stoneR = state.zoomHouse || scene === 'measure' ? 21 : 13.5;
  for (const s of state.stones) {
    if (!s.inPlay) continue;
    drawStone(ctx, p.x(s.y), p.y(s.x), stoneR, s.team, 1, s.moving ? s.spin : 0);
  }
  const delivered = state.stones.find((s) => s.id === state.deliveredId);
  if (delivered && delivered.moving && state.phase === 'sliding') {
    text(ctx, state.sweeping ? 'BRUSH DOWN — LINE STRAIGHTENS, ICE HEATS' : 'HOLD SPACE / SWEEP TO BRUSH',
      p.x(delivered.y), p.y(delivered.x) + 44, 17, '#7a2d00', 'center');
  }
  drawMeasure(ctx, state, p);
  ctx.restore();
  drawHud(ctx, state, scene);
  drawBottom(ctx, state, scene);
  drawDilemma(ctx, state);
  if (state.showLadder || scene === 'ladder') drawLadder(ctx, state);
}
