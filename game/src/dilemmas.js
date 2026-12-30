// dilemmas.js — 24 between-end dilemmas. After every end (except the
// last) the rink offers a choice card: two options, each priced in real
// numbers — stamina, pressure, melt heat on the grid, sometimes the
// hammer itself. Pick with keys 7 / 8 or click a card. The melt lane you
// heated all end is part of the price, so sweeping hard has a bill due.

const c = (label, stamina, pressure, heat, hammerFlip = false) =>
  ({ label, stamina, pressure, heat, hammerFlip });

export const DILEMMAS = [
  { title: 'Scrape or steam?', text: 'The ice crew offers one pass before the next end.',
    a: c('Scrape the lane flat', -6, 0, -35), b: c('Steam-clean the house', 4, 1, 18) },
  { title: 'Hot brooms, cold hands', text: 'Your sweepers are gassed but the lane is glowing.',
    a: c('Rest the sweepers', 22, -1, 10), b: c('Keep brushing hot', -10, 2, -12) },
  { title: 'Give up the hammer?', text: 'Gold will trade last stone for a fresh sheet.',
    a: c('Trade hammer for cold ice', 8, 0, -40, true), b: c('Keep hammer, keep heat', 0, 1, 8) },
  { title: 'Pebble the sheet', text: 'Fresh pebble slows everything and kills curl.',
    a: c('Heavy pebble', -4, 1, -25), b: c('Light pebble, fast ice', 2, 0, 12) },
  { title: 'Captain’s speech', text: 'Fire them up or calm them down?',
    a: c('Fire them up', -8, 3, 0), b: c('Calm the rink down', 12, -1, -6) },
  { title: 'Warm the stones', text: 'Warm granite runs straighter — and melts its track.',
    a: c('Warm stones', 0, 1, 22), b: c('Cold stones, honest curl', -2, 0, -10) },
  { title: 'Borrow the pro broom', text: 'Emberweave head for one end, arms will feel it.',
    a: c('Borrow it', -14, 2, 16), b: c('Stick with your own', 6, 0, -4) },
  { title: 'Flood the guard zone', text: 'Water the front of the house to freeze guards in.',
    a: c('Flood it', -5, 1, -30), b: c('Leave the guards loose', 4, 0, 6) },
  { title: 'Timeout in the hack', text: 'Two minutes: breathe, or study the melt map?',
    a: c('Breathe and reset', 18, 0, 4), b: c('Study the melt map', 0, 2, -14) },
  { title: 'Swap the throwing order', text: 'Fresh legs throw last, tired legs sweep.',
    a: c('Fresh legs last', 10, 1, 0), b: c('Keep the order', -4, 2, -8) },
  { title: 'Chalk the curl line', text: 'Mark where the warm lane bends stones.',
    a: c('Chalk it', -3, 2, -18), b: c('Trust your eye', 5, 0, 10) },
  { title: 'Hammer for stamina', text: 'The club physio wants last stone as payment.',
    a: c('Pay with the hammer', 26, 0, -8, true), b: c('Play tired, keep hammer', -6, 1, 6) },
  { title: 'Open the rink doors', text: 'Cold air refreezes the sheet — and numbs hands.',
    a: c('Open the doors', -9, 0, -38), b: c('Keep the warmth in', 8, 1, 14) },
  { title: 'New slider soles', text: 'Mirror glide now, blisters by the eighth end.',
    a: c('Fit the mirrors', -12, 2, -6), b: c('Broken-in soles', 7, 0, 2) },
  { title: 'Taunt the rival skip', text: 'Pressure is a weapon with a recoil.',
    a: c('Taunt them', -4, 3, 0), b: c('Silent treatment', 6, -1, -10) },
  { title: 'Mop the melt lane', text: 'Squeegee your own warm track away.',
    a: c('Mop it dry', -11, 1, -45), b: c('Skate the warm lane', 3, 1, 15) },
  { title: 'Coffee or ice bath', text: 'Between ends, the eternal question.',
    a: c('Coffee, wired', -6, 2, 4), b: c('Ice bath, reset', 20, -1, -4) },
  { title: 'Wax the broom heads', text: 'Wax bites harder and heats faster.',
    a: c('Wax them', -7, 2, 20), b: c('Dry heads, cool lane', 4, 0, -16) },
  { title: 'Blank-end bargain', text: 'Promise a blank next end for a refrozen sheet.',
    a: c('Take the bargain', 6, -2, -42), b: c('No promises', 0, 2, 8) },
  { title: 'Rotate the sweepers', text: 'Your best brusher is fading fast.',
    a: c('Rotate fresh arms in', 16, -1, 6), b: c('Ride the hot hand', -12, 2, -10) },
  { title: 'Hammer or house heat', text: 'Gold offers hammer back if you warm their lane.',
    a: c('Take hammer, heat rises', 0, 1, 30, true), b: c('Refuse, stay cool', 5, 0, -12) },
  { title: 'Sharpen the caliper', text: 'Measure twice, throw once.',
    a: c('Sharpen it', -3, 2, -6), b: c('Eye it and go', 6, 0, 4) },
  { title: 'Crowd behind the glass', text: 'They came to see sweeping. Give them a show?',
    a: c('Play to the crowd', -10, 3, 12), b: c('Ice-cold focus', 9, 0, -14) },
  { title: 'Last-end ledger', text: 'The season ledger grades this choice too.',
    a: c('Bank stamina for the finish', 24, -2, 10), b: c('Spend it all on pressure', -16, 4, -20) },
];

export function dilemmaForEnd(completedEnd, cursor = 0) {
  return DILEMMAS[(completedEnd * 5 + cursor * 7 + 2) % DILEMMAS.length];
}

export function choiceSummary(choice) {
  const sign = (n) => (n >= 0 ? `+${n}` : `${n}`);
  const parts = [
    `stamina ${sign(choice.stamina)}`,
    `pressure ${sign(choice.pressure)}`,
    `melt heat ${sign(choice.heat)}%`,
  ];
  if (choice.hammerFlip) parts.push('HAMMER FLIPS');
  return parts.join(' · ');
}

// Apply a choice to the match state. Heat scales the real melt grid.
export function applyDilemma(state, side) {
  const card = state.dilemmaPending;
  if (!card) return null;
  const choice = side === 'b' ? card.b : card.a;
  state.stamina.you = Math.max(0, Math.min(100, state.stamina.you + choice.stamina));
  state.pressure.you = Math.max(0, Math.min(10, state.pressure.you + choice.pressure));
  const keep = Math.max(0.05, 1 + choice.heat / 100);
  for (let i = 0; i < state.melt.heat.length; i++) {
    state.melt.heat[i] = Math.min(1, state.melt.heat[i] * keep);
  }
  if (choice.hammerFlip) state.hammer = state.hammer === 'you' ? 'opp' : 'you';
  state.dilemmasTaken = (state.dilemmasTaken || 0) + 1;
  state.dilemmaPending = null;
  state.phase = 'call';
  state.banner = `DILEMMA: ${choice.label} — ${choiceSummary(choice)}`;
  state.message = state.banner;
  return choice;
}
