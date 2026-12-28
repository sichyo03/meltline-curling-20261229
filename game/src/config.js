// MELTLINE rink constants: one sheet, two teams, eight ends, a season of ice that remembers.
export const VIEW = { width: 1280, height: 720 };
export const SHEET = { left: 56, right: 1224, top: 118, bottom: 652, centreY: 385 };
export const HACK = { x: 168, y: SHEET.centreY };
export const HOUSE = { x: 1024, y: SHEET.centreY, radii: [168, 118, 68, 26] };
export const HOG_LINE_X = 372;
export const BACK_LINE_X = HOUSE.x + HOUSE.radii[0] + 26;
export const STONE_RADIUS = 19;
export const STONES_PER_TEAM_PER_END = 8;
export const ENDS_IN_MATCH = 8;
// The season ledger is real generated data: 162 ends x 16 stones = 2,592 deliveries.
export const SEASON = { sheets: 36, ends: 162, stones: 2592, rinks: 12 };
export const TEAMS = {
  ember: { id: 'ember', name: 'EMBER', skip: 'Mara', colour: '#ff7a1a', dark: '#8a3400', pale: '#ffd9b0' },
  frost: { id: 'frost', name: 'FROST', skip: 'Ilya', colour: '#18b7e6', dark: '#075a78', pale: '#c9f1ff' },
};
export const SHOT_PLANS = {
  draw: { id: 'draw', label: 'DRAW', weight: 46, note: 'die on the button, steal the point' },
  guard: { id: 'guard', label: 'GUARD', weight: 34, note: 'park in front, protect the house' },
  takeout: { id: 'takeout', label: 'TAKEOUT', weight: 78, note: 'hit hard, clear their counter' },
};
export function otherTeam(teamId) { return teamId === 'ember' ? 'frost' : 'ember'; }
export function weightToSpeed(weight) { return 172 + weight * 2.6; }
export function speedToWeight(speed) { return Math.round((speed - 172) / 2.6); }
