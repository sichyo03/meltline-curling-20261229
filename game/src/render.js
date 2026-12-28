// Rendering: the sheet from above, big stones, brush trails, and a scoreboard
// that carries the whole trade-off — end, hammer, score, melt, season scale.
import { HACK, HOG_LINE_X, HOUSE, SEASON, SHEET, STONE_RADIUS, TEAMS, VIEW } from './config.js';
import { distanceToButton } from './physics.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = 'rgba(7,26,40,0.88)') {
  roundRect(ctx, x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(160,220,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
}
function text(ctx, str, x, y, size, colour = '#eaf7ff', align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = colour; ctx.fillText(str, x, y);
}

export function drawSheetAndHouse(ctx, ice, showMelt) {
  const grad = ctx.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  grad.addColorStop(0, '#dff3fb'); grad.addColorStop(0.5, '#f4fcff'); grad.addColorStop(1, '#cfeaf6');
  ctx.fillStyle = '#0a2e44'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  roundRect(ctx, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 22);
  ctx.fillStyle = '#123f5c'; ctx.fill();
  ctx.fillStyle = grad;
  ctx.fillRect(SHEET.left, SHEET.top, SHEET.right - SHEET.left, SHEET.bottom - SHEET.top);
  // Pebble texture + skate scratches: the rink has a past.
  ctx.fillStyle = 'rgba(120,180,215,0.20)';
  for (let i = 0; i < 260; i++) {
    const x = SHEET.left + ((i * 173) % (SHEET.right - SHEET.left));
    const y = SHEET.top + ((i * 97) % (SHEET.bottom - SHEET.top));
    ctx.fillRect(x, y, 3, 3);
  }
  if (showMelt) ice.forEachHotCell((x, y, size, v) => {
    ctx.fillStyle = `rgba(255,${Math.round(165 - v * 70)},45,${0.05 + v * 0.20})`;
    ctx.fillRect(x, y, size, size);
  });
  // Lines: centre, hog, tee, back.
  ctx.strokeStyle = 'rgba(30,90,140,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(SHEET.left, SHEET.centreY); ctx.lineTo(SHEET.right, SHEET.centreY); ctx.stroke();
  ctx.strokeStyle = '#d63a2f'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(HOG_LINE_X, SHEET.top); ctx.lineTo(HOG_LINE_X, SHEET.bottom); ctx.stroke();
  text(ctx, 'HOG LINE', HOG_LINE_X, SHEET.top + 18, 15, '#d63a2f', 'center', 800);
  ctx.strokeStyle = 'rgba(30,90,140,0.7)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(HOUSE.x, SHEET.top); ctx.lineTo(HOUSE.x, SHEET.bottom); ctx.stroke();
  // The house: four rings, button at the heart.
  const ringColours = ['#1d6fb8', '#ffffff', '#d63a2f', '#ffffff'];
  HOUSE.radii.forEach((r, i) => {
    ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, r, 0, Math.PI * 2);
    ctx.fillStyle = ringColours[i]; ctx.fill();
    ctx.strokeStyle = 'rgba(10,50,80,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  });
  ctx.beginPath(); ctx.arc(HOUSE.x, HOUSE.y, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#10283c'; ctx.fill();
  text(ctx, 'BUTTON', HOUSE.x, HOUSE.y + HOUSE.radii[0] + 24, 15, '#14507e', 'center', 800);
  // The hack the thrower pushes from.
  ctx.fillStyle = '#26313a';
  roundRect(ctx, HACK.x - 34, HACK.y - 26, 18, 52, 6); ctx.fill();
  text(ctx, 'HACK', HACK.x - 24, HACK.y + 48, 14, '#14507e', 'center', 800);
}

export function drawStone(ctx, stone, isCounter) {
  if (stone.out) return;
  const team = TEAMS[stone.team];
  ctx.beginPath(); ctx.ellipse(stone.x + 4, stone.y + 7, STONE_RADIUS, STONE_RADIUS * 0.82, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,60,90,0.30)'; ctx.fill();
  const body = ctx.createRadialGradient(stone.x - 7, stone.y - 8, 3, stone.x, stone.y, STONE_RADIUS + 3);
  body.addColorStop(0, '#f2f6f8'); body.addColorStop(0.65, '#aebfc8'); body.addColorStop(1, '#5d707c');
  ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = body; ctx.fill();
  ctx.strokeStyle = '#33434e'; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_RADIUS * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = team.colour; ctx.fill();
  ctx.strokeStyle = team.dark; ctx.stroke();
  // Handle, rotated by spin so the curl direction reads at a glance.
  ctx.save(); ctx.translate(stone.x, stone.y); ctx.rotate(stone.spin * 0.7);
  roundRect(ctx, -11, -4, 22, 8, 4); ctx.fillStyle = '#17242e'; ctx.fill();
  ctx.restore();
  text(ctx, String(stone.number), stone.x, stone.y + 1, 13, '#ffffff', 'center', 900);
  if (isCounter) {
    ctx.beginPath(); ctx.arc(stone.x, stone.y, STONE_RADIUS + 7, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 4; ctx.setLineDash([7, 5]); ctx.stroke(); ctx.setLineDash([]);
  }
}

export function drawBrushTrailAndSweepers(ctx, stone, sweeping) {
  if (!stone || stone.out) return;
  // The glossy brush trail: where the brooms polished the ice, the stone ran straighter.
  for (let i = 1; i < stone.trail.length; i++) {
    const a = stone.trail[i - 1], b = stone.trail[i];
    if (!b.swept) continue;
    ctx.strokeStyle = 'rgba(255,150,50,0.55)'; ctx.lineWidth = 26; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  if (!sweeping || !stone.moving) return;
  for (const side of [-1, 1]) {
    const bx = stone.x + 44, by = stone.y + side * 34;
    ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx + 34, by + side * 26); ctx.lineTo(bx, by); ctx.stroke();
    roundRect(ctx, bx - 8, by - 20, 16, 40, 6);
    ctx.fillStyle = side < 0 ? '#ff7a1a' : '#ffd23e'; ctx.fill();
    ctx.beginPath(); ctx.arc(bx + 42, by + side * 30, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#f2c49b'; ctx.fill();
    ctx.beginPath(); ctx.arc(bx + 42, by + side * 30 - 5, 12, Math.PI, Math.PI * 2);
    ctx.fillStyle = '#123f5c'; ctx.fill();
  }
  text(ctx, 'SWEEPING! +carry  −curl  +ICE HEAT', stone.x - 30, stone.y - 72, 19, '#8a3400', 'center', 900);
}

export function drawAimArc(ctx, arc, planLabel) {
  ctx.fillStyle = 'rgba(16,70,110,0.85)';
  for (const p of arc.points) { ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill(); }
  ctx.beginPath(); ctx.arc(arc.restX, arc.restY, 24, 0, Math.PI * 2);
  ctx.strokeStyle = '#d63a2f'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]); ctx.stroke(); ctx.setLineDash([]);
  text(ctx, `predicted rest — ${planLabel}`, arc.restX, arc.restY - 42, 17, '#8a1f16', 'center', 900);
}

export function drawScoreboardHud(ctx, state) {
  const { match, ice } = state;
  panel(ctx, 28, 14, 1224, 88);
  text(ctx, 'MELTLINE', 48, 42, 34, '#ffd23e', 'left', 900);
  text(ctx, 'sweep straighter, melt the line', 48, 76, 14, '#bfe6f7', 'left', 600);
  text(ctx, `END ${Math.min(match.end, 8)}/8`, 356, 42, 30, '#ffffff', 'center', 900);
  const hammerTeam = TEAMS[match.hammer];
  roundRect(ctx, 452, 22, 188, 40, 10); ctx.fillStyle = hammerTeam.colour; ctx.fill();
  text(ctx, `🔨 HAMMER ${hammerTeam.name}`, 546, 43, 18, '#10283c', 'center', 900);
  text(ctx, `EMBER ${match.score.ember} — ${match.score.frost} FROST`, 806, 42, 29, '#ffffff', 'center', 900);
  const live = match.liveCount(state.stones);
  text(ctx, live.team ? `counting: ${TEAMS[live.team].name} +${live.points}` : 'house empty — first stone counts',
    806, 76, 16, '#ffd9b0', 'center', 700);
  text(ctx, `ICE HEAT ${ice.hottestLanePercent()}%`, 1086, 36, 22, '#ffb35c', 'center', 900);
  text(ctx, `season ${SEASON.stones.toLocaleString()} stones · ${SEASON.ends} ends`, 1086, 62, 14, '#bfe6f7', 'center', 600);
  text(ctx, `${SEASON.sheets} sheets · melted ${ice.meltPercent()}%`, 1086, 82, 14, '#bfe6f7', 'center', 600);
  text(ctx, `left: EMBER ${match.stonesLeft('ember')} · FROST ${match.stonesLeft('frost')}`, 356, 76, 14, '#bfe6f7', 'center', 700);
}

export function drawTradeoffStrip(ctx, state) {
  panel(ctx, 28, 662, 1224, 46);
  const msg = state.message || '';
  text(ctx, msg, 48, 686, 18, '#eaf7ff', 'left', 700);
  text(ctx, 'aim · wheel weight · A/D curl · 1/2/3 plan · click deliver · hold SWEEP · L ledger',
    1232, 686, 14, '#9fd3ec', 'right', 600);
}

export function drawShotPlanPanel(ctx, state) {
  const { plan, weight, curl, ice } = state;
  panel(ctx, 48, 128, 300, 218);
  text(ctx, 'SHOT PLAN', 70, 152, 20, '#ffd23e', 'left', 900);
  const rows = [['1 DRAW', 'die on the button'], ['2 GUARD', 'park in front, protect'], ['3 TAKEOUT', 'clear their counter']];
  rows.forEach(([label, note], i) => {
    const y = 188 + i * 40;
    const active = plan.label === label.slice(2);
    if (active) { roundRect(ctx, 64, y - 17, 268, 34, 9); ctx.fillStyle = 'rgba(255,122,26,0.85)'; ctx.fill(); }
    text(ctx, label, 76, y, 18, active ? '#10283c' : '#eaf7ff', 'left', 900);
    text(ctx, note, 178, y, 14, active ? '#10283c' : '#bfe6f7', 'left', 600);
  });
  text(ctx, `WEIGHT ${weight}`, 70, 316, 18, '#ffffff', 'left', 900);
  roundRect(ctx, 186, 306, 132, 18, 9); ctx.fillStyle = '#123f5c'; ctx.fill();
  roundRect(ctx, 186, 306, Math.max(12, weight * 1.32), 18, 9); ctx.fillStyle = '#ffd23e'; ctx.fill();
  text(ctx, `curl ${curl > 0 ? '↷ in-turn' : '↶ out-turn'} · heat ${ice.hottestLanePercent()}% → bend +${Math.round(ice.hottestLanePercent() * 0.95)}%`,
    70, 338, 13, '#ffb35c', 'left', 700);
}

export function drawParadoxBanner(ctx, state) {
  panel(ctx, 700, 128, 524, 104, 'rgba(90,32,0,0.90)');
  text(ctx, 'Sweep harder: straighter now —', 724, 154, 22, '#ffe2c4', 'left', 900);
  text(ctx, 'but the ice melts under your next stone.', 724, 182, 22, '#ffffff', 'left', 900);
  text(ctx, state.match.pressureLine(), 724, 212, 15, '#ffd9b0', 'left', 600);
}

export function drawEndScoreCard(ctx, state) {
  const { match } = state;
  panel(ctx, 330, 150, 620, 330);
  text(ctx, match.finished ? `${TEAMS[match.winner()].name} TAKES THE MATCH` : `END ${match.endScores.length} SCORED`,
    640, 196, 34, '#ffd23e', 'center', 900);
  text(ctx, match.lastEndNote, 640, 240, 21, '#ffffff', 'center', 800);
  text(ctx, `EMBER ${match.score.ember} — ${match.score.frost} FROST`, 640, 288, 40, '#ffffff', 'center', 900);
  match.endScores.forEach((e, i) => {
    const x = 400 + i * 62;
    text(ctx, `E${e.end}`, x, 344, 15, '#9fd3ec', 'center', 800);
    text(ctx, e.team ? `${e.team === 'ember' ? 'E' : 'F'}+${e.points}` : '—', x, 374, 19,
      e.team ? TEAMS[e.team].colour : '#9fd3ec', 'center', 900);
  });
  text(ctx, match.finished ? 'press R for a fresh sheet' : 'hammer changes hands — click for the next end',
    640, 432, 18, '#bfe6f7', 'center', 700);
}

export function drawSeasonLedger(ctx, state) {
  const { ledger, ice } = state;
  ctx.fillStyle = '#0a2e44'; ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 36, 26, 1208, 668);
  text(ctx, 'SEASON LEDGER — the ice remembers everything', 64, 66, 32, '#ffd23e', 'left', 900);
  const t = ledger.totals;
  const stats = [
    [`${t.stones.toLocaleString()}`, 'stones delivered'], [`${t.ends}`, 'ends scored'],
    [`${SEASON.sheets}`, 'sheets · 12 rinks'], [`${t.sweptStones.toLocaleString()}`, 'stones swept hard'],
    [`${t.takeoutsMade}`, 'takeouts made'], [`${t.buttonDraws}`, 'draws inside 30 cm'],
    [`${t.steals}`, 'steals without hammer'], [`${t.emberEnds}–${t.frostEnds}`, 'ends EMBER–FROST'],
  ];
  stats.forEach(([big, small], i) => {
    const x = 84 + (i % 4) * 292, y = 138 + Math.floor(i / 4) * 104;
    panel(ctx, x - 16, y - 42, 268, 88, 'rgba(18,63,92,0.9)');
    text(ctx, big, x, y - 12, 36, '#ffffff', 'left', 900);
    text(ctx, small, x, y + 22, 16, '#bfe6f7', 'left', 600);
  });
  text(ctx, 'LAST ENDS ON THE BOOKS', 64, 382, 20, '#ffd23e', 'left', 900);
  ledger.ends.slice(-8).forEach((e, i) => {
    const y = 416 + i * 32;
    text(ctx, `End ${e.end} · sheet ${e.sheet} · ${e.rink}`, 64, y, 17, '#eaf7ff', 'left', 600);
    text(ctx, e.winner ? `${TEAMS[e.winner].name} +${e.points}` : 'blank', 620, y, 17,
      e.winner ? TEAMS[e.winner].colour : '#9fd3ec', 'left', 900);
    text(ctx, `${e.sweeps} swept · ${e.takeouts} takeouts`, 800, y, 16, '#bfe6f7', 'left', 600);
  });
  text(ctx, `today's sheet: lane heat ${ice.hottestLanePercent()}% · melted ${ice.meltPercent()}% · brush strokes ${ice.brushStrokes.toLocaleString()} — press L to return to the ice`,
    64, 676, 16, '#ffb35c', 'left', 700);
}

export function stoneSummaryForHud(stones) {
  return stones.filter((s) => !s.out)
    .map((s) => `${s.team}${s.number}@${Math.round(distanceToButton(s))}`).join(' ');
}
