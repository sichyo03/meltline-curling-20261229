// melt-grid.js — the paradox: sweeping heats a lane that then betrays the next stone.
// A persistent heat grid over the whole sheet. Sweeping deposits heat; hot ice
// runs faster (less friction) and curls harder. Heat survives between ends,
// refreezing only a little, so every sweep is a loan the next stone repays.

export const GRID_COLS = 19;          // 0.25 m cells across the 4.75 m sheet
export const GRID_ROWS = 164;         // 0.25 m cells along the 41 m sheet
export const CELL_M = 0.25;
export const SHEET_HALF_W = 2.375;

export function createMeltGrid() {
  return { cols: GRID_COLS, rows: GRID_ROWS, heat: new Float32Array(GRID_COLS * GRID_ROWS) };
}

function cellIndex(grid, x, y) {
  const col = Math.max(0, Math.min(grid.cols - 1, Math.floor((x + SHEET_HALF_W) / CELL_M)));
  const row = Math.max(0, Math.min(grid.rows - 1, Math.floor(y / CELL_M)));
  return row * grid.cols + col;
}

export function sampleHeat(grid, x, y) {
  if (!grid) return 0;
  return grid.heat[cellIndex(grid, x, y)];
}

// Brush work lays a warm lane. Amount is per second of hard sweeping.
export function depositHeat(grid, x, y, amount) {
  const col = Math.floor((x + SHEET_HALF_W) / CELL_M);
  const row = Math.floor(y / CELL_M);
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const c = col + dc, r = row + dr;
      if (c < 0 || r < 0 || c >= grid.cols || r >= grid.rows) continue;
      const falloff = (dr === 0 && dc === 0) ? 1 : 0.45;
      const i = r * grid.cols + c;
      grid.heat[i] = Math.min(1, grid.heat[i] + amount * falloff);
    }
  }
}

// A sliding stone warms its own track a little; sweeping warms it a lot.
export function stoneTrackHeat(grid, stone, dt) {
  depositHeat(grid, stone.x, stone.y, 0.05 * dt);
}

export function refreeze(grid, keepFraction) {
  for (let i = 0; i < grid.heat.length; i++) grid.heat[i] *= keepFraction;
}

export function laneHeat(grid, x, yFrom, yTo) {
  let sum = 0, n = 0;
  for (let y = yFrom; y <= yTo; y += CELL_M) { sum += sampleHeat(grid, x, y); n++; }
  return n ? sum / n : 0;
}

export function houseLaneHeat(grid) {
  return laneHeat(grid, 0, 30.6, 38.8);
}

// The numeric price of your own melt, shown before every throw: how much
// weight to cut and how much extra curl the warm lane will add.
export function meltConsequence(grid, aimX) {
  const heat = laneHeat(grid, aimX, 24, 38.8);
  return {
    heat,
    heatPercent: Math.round(heat * 100),
    weightCutPercent: Math.round(heat * 14),
    extraCurlCm: Math.round(heat * 65),
    extraCarryM: +(heat * 1.6).toFixed(1),
  };
}

// Pre-warm a lane so demo / drill scenes start with a real, readable melt track.
export function paintMeltLane(grid, x, yFrom, yTo, strength) {
  for (let y = yFrom; y <= yTo; y += 0.12) {
    const wobble = Math.sin(y * 0.55) * 0.18;
    depositHeat(grid, x + wobble, y, strength * 0.22);
  }
}
