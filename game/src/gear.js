// gear.js — 18 gear upgrades in three slots (6 broom heads, 6 sliders,
// 6 shoes). One item per slot is equipped; every item trades real numbers:
// sweep power, stamina drain, curl bite and how much melt heat your
// brushing deposits. Stronger brooms carry further — and heat the lane
// the next stone must survive. Cycle with B (broom), V (slider), N (shoes)
// or click an item in the ladder/gear panel (L).

export const GEAR_SLOTS = [
  { id: 'broom', name: 'BROOM HEADS', key: 'B' },
  { id: 'slider', name: 'SLIDERS', key: 'V' },
  { id: 'shoes', name: 'SHOES', key: 'N' },
];

// sweep/drain/curl/heat are percent deltas vs club stock gear.
export const GEAR = [
  // Broom heads: more sweep power, but hotter melt left behind.
  { slot: 'broom', name: 'Club Horsehair', sweep: -6, drain: 4, curl: 0, heat: -14 },
  { slot: 'broom', name: 'Nylon Practice Head', sweep: 0, drain: 0, curl: 0, heat: 0 },
  { slot: 'broom', name: 'Carbon Oval', sweep: 7, drain: -5, curl: -3, heat: 6 },
  { slot: 'broom', name: 'Directional Fabric', sweep: 11, drain: -4, curl: -9, heat: 10 },
  { slot: 'broom', name: 'Pro Tour Head', sweep: 15, drain: -8, curl: -6, heat: 15 },
  { slot: 'broom', name: 'Emberweave Elite', sweep: 21, drain: -6, curl: -12, heat: 24 },
  // Sliders: delivery glide — curl bite vs a straighter, truer line.
  { slot: 'slider', name: 'Rental Teflon', sweep: 0, drain: 6, curl: 8, heat: 0 },
  { slot: 'slider', name: 'Quarter Slider', sweep: 0, drain: 2, curl: 4, heat: 0 },
  { slot: 'slider', name: 'Half Slider', sweep: 1, drain: -2, curl: 0, heat: 0 },
  { slot: 'slider', name: 'Full Steel Slider', sweep: 2, drain: -5, curl: -5, heat: -3 },
  { slot: 'slider', name: 'Ceramic Glide', sweep: 3, drain: -7, curl: -8, heat: -5 },
  { slot: 'slider', name: 'Mirror-Ice Slider', sweep: 4, drain: -9, curl: -13, heat: -8 },
  // Shoes: grip and balance — stamina saved while sweeping hard.
  { slot: 'shoes', name: 'Rink Rentals', sweep: -4, drain: 8, curl: 3, heat: 0 },
  { slot: 'shoes', name: 'Grip Gripper', sweep: 0, drain: 3, curl: 1, heat: 0 },
  { slot: 'shoes', name: 'Split-Sole Trainer', sweep: 3, drain: -4, curl: 0, heat: 2 },
  { slot: 'shoes', name: 'Carbon Shank Pro', sweep: 6, drain: -9, curl: -2, heat: 4 },
  { slot: 'shoes', name: 'Featherweight Tour', sweep: 8, drain: -13, curl: -3, heat: 5 },
  { slot: 'shoes', name: 'Podium Custom Fit', sweep: 11, drain: -17, curl: -5, heat: 7 },
];

export function gearInSlot(slotId) {
  return GEAR.filter((g) => g.slot === slotId);
}

export function defaultLoadout() {
  return { broom: 2, slider: 2, shoes: 2 }; // index within each slot
}

export function equippedGear(loadout) {
  return GEAR_SLOTS.map((slot) => gearInSlot(slot.id)[loadout[slot.id] % 6]);
}

// Aggregate multipliers the physics and stamina actually use.
export function gearEffects(loadout) {
  const items = equippedGear(loadout);
  const mul = (field) => items.reduce((acc, g) => acc * (1 + g[field] / 100), 1);
  return {
    items,
    sweepMul: mul('sweep'),   // brush carry / straightening strength
    drainMul: mul('drain'),   // stamina cost per second of sweeping
    curlMul: mul('curl'),     // lateral curl bite of your stones
    heatMul: mul('heat'),     // melt heat your brushing deposits
    sweepPct: Math.round((mul('sweep') - 1) * 100),
    drainPct: Math.round((mul('drain') - 1) * 100),
    curlPct: Math.round((mul('curl') - 1) * 100),
    heatPct: Math.round((mul('heat') - 1) * 100),
  };
}

export function cycleGear(loadout, slotId, step = 1) {
  loadout[slotId] = (loadout[slotId] + step + 6) % 6;
  return gearInSlot(slotId)[loadout[slotId]];
}

export function gearSummary(loadout) {
  const fx = gearEffects(loadout);
  const sign = (n) => (n >= 0 ? `+${n}` : `${n}`);
  return `${fx.items.map((g) => g.name).join(' · ')} — sweep ${sign(fx.sweepPct)}% `
    + `drain ${sign(fx.drainPct)}% curl ${sign(fx.curlPct)}% heat ${sign(fx.heatPct)}%`;
}
