// The melt grid is the linked resource: sweeping heats the lane, and hot ice
// runs faster and curls harder for every stone that crosses it afterwards.
import { SHEET } from './config.js';

const CELL = 34;
const COLS = Math.ceil((SHEET.right - SHEET.left) / CELL);
const ROWS = Math.ceil((SHEET.bottom - SHEET.top) / CELL);

export class IceHeat {
  constructor() { this.cells = new Float32Array(COLS * ROWS); this.brushStrokes = 0; }
  indexAt(x, y) {
    const col = Math.max(0, Math.min(COLS - 1, Math.floor((x - SHEET.left) / CELL)));
    const row = Math.max(0, Math.min(ROWS - 1, Math.floor((y - SHEET.top) / CELL)));
    return row * COLS + col;
  }
  heatAt(x, y) { return this.cells[this.indexAt(x, y)]; }
  brushHeatsTheLane(x, y, amount) {
    const i = this.indexAt(x, y);
    this.cells[i] = Math.min(1, this.cells[i] + amount);
    this.brushStrokes += 1;
  }
  // Hot ice: less friction (stone carries farther) and more curl (line bends late).
  frictionFactorAt(x, y) { return 1 - 0.38 * this.heatAt(x, y); }
  curlFactorAt(x, y) { return 1 + 0.95 * this.heatAt(x, y); }
  coolBetweenEnds() { for (let i = 0; i < this.cells.length; i++) this.cells[i] *= 0.45; }
  meltPercent() {
    let hot = 0;
    for (const v of this.cells) if (v > 0.25) hot++;
    return Math.round((hot / this.cells.length) * 100);
  }
  hottestLanePercent() {
    let sum = 0;
    for (let col = 8; col < COLS - 4; col++) sum += this.heatAt(SHEET.left + col * CELL, SHEET.centreY);
    return Math.min(99, Math.round((sum / (COLS - 12)) * 160));
  }
  seedDemoMeltTrack() {
    // A visible glossy track down the centre line, as if the last three stones were swept hard.
    for (let x = 300; x < 1010; x += 12) {
      const y = SHEET.centreY + Math.sin(x / 130) * 26;
      this.brushHeatsTheLane(x, y, 0.85);
      this.brushHeatsTheLane(x, y - 30, 0.4);
      this.brushHeatsTheLane(x, y + 30, 0.4);
    }
  }
  forEachHotCell(fn) {
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const v = this.cells[row * COLS + col];
      if (v > 0.06) fn(SHEET.left + col * CELL, SHEET.top + row * CELL, CELL, v);
    }
  }
}
