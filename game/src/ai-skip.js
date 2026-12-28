// Ilya, the FROST skip: reads the house, picks draw / guard / takeout, and sweeps his own line.
import { HACK, HOUSE, SHOT_PLANS } from './config.js';
import { distanceToButton, previewCurlArc } from './physics.js';

function angleTo(x, y) { return Math.atan2(y - HACK.y, x - HACK.x); }

// Search weight + line against the real physics preview, melt included.
function bestLineTo(targetX, targetY, weightRange, ice, curl) {
  let best = null;
  for (let weight = weightRange[0]; weight <= weightRange[1]; weight += 2) {
    for (let aim = -0.06; aim <= 0.06; aim += 0.012) {
      const angle = angleTo(targetX, targetY) + aim;
      const arc = previewCurlArc(angle, weight, curl, ice);
      const miss = Math.hypot(arc.restX - targetX, arc.restY - targetY);
      if (!best || miss < best.miss) best = { angle, weight, curl, miss };
    }
  }
  return best;
}

export function cpuSkipChoosesTakeoutOrDraw(match, stones, ice) {
  const live = match.liveCount(stones);
  const emberCounters = stones.filter((s) => s.team === 'ember' && !s.out && distanceToButton(s) <= HOUSE.radii[0]);
  const frostInHouse = stones.filter((s) => s.team === 'frost' && !s.out && distanceToButton(s) <= HOUSE.radii[0]);
  const curl = Math.random() < 0.5 ? 1 : -1;
  const wobble = () => (Math.random() - 0.5) * 0.008;
  // Losing the count with a hittable counter: take it out.
  if (live.team === 'ember' && emberCounters.length && match.stonesLeft('frost') <= 4) {
    const target = emberCounters.sort((a, b) => distanceToButton(a) - distanceToButton(b))[0];
    const shot = bestLineTo(target.x, target.y, [68, 92], ice, curl);
    return { ...shot, angle: shot.angle + wobble(), plan: SHOT_PLANS.takeout, call: 'Ilya calls the takeout — clear the counter!' };
  }
  // Ahead in the house early: guard the front door.
  if (live.team === 'frost' && frostInHouse.length && match.totalStonesThrown < 8) {
    const shot = bestLineTo(HOUSE.x - 215, HOUSE.y + (Math.random() - 0.5) * 60, [28, 44], ice, curl);
    return { ...shot, angle: shot.angle + wobble(), plan: SHOT_PLANS.guard, call: 'Ilya guards the house. Your draw just got narrower.' };
  }
  // Otherwise draw to the button, favouring the side the melt has not ruined.
  const side = ice.heatAt(HOUSE.x - 60, HOUSE.y - 70) < ice.heatAt(HOUSE.x - 60, HOUSE.y + 70) ? -1 : 1;
  const shot = bestLineTo(HOUSE.x - 8, HOUSE.y + side * 26, [38, 58], ice, curl);
  return { ...shot, angle: shot.angle + wobble(), plan: SHOT_PLANS.draw, call: 'Ilya draws to the button, riding the cold side.' };
}
export function cpuSweepDecision(stone) {
  // Sweep when the stone is dying short of the house; let it curl when it has weight.
  const speed = Math.hypot(stone.vx, stone.vy);
  return stone.x < HOUSE.x - 120 && speed < 150;
}
