# HOTLANE — sweep heat, pay later: curling vs 16 AI skips, 18 gear upgrades, 24 dilemmas, 12,288-line season ledger

[![make.fun competition](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/sichyo03/meltline-curling-20261229/rank.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/sichyo03/meltline-curling-20261229/reward.svg)](https://make.fun/c/best-curling-game-20261228-2125)

A complete curling game with one paradox: **sweeping straightens and carries
this stone, but heats a melt lane the next stone must survive** — it curls
harder and runs faster on your own warm track. The HUD prices the melt before
every throw (heat %, weight cut, extra curl in cm), and the heat grid persists
across ends, refreezing only a little.

## What's in the match

- 8 ends, 16 stones an end, hammer and steal, closest-stone scoring, extra
  end if tied, blank ends keep the hammer
- Rules enforced: 5-rock free-guard zone (guard restored, shooter removed),
  hog-line violation removal, burned stone, caliper measure in millimetres
- Six called shots — draw, guard, takeout, freeze, peel, raise — called before
  the throw and judged after it: an exact call earns +2 pressure and stamina
  back, a miss costs both
- **16 named AI skips** up a club ladder (style, skill, aggression each;
  beat one, climb to the next), each simulating **384 candidate lines**
  (24 angles × 16 weights) through the same physics before every throw
- **18 gear upgrades** — 6 broom heads, 6 sliders, 6 shoes — one equipped
  per slot, each priced in sweep power / stamina drain / curl / melt-heat
  percent; stronger brooms carry further and heat the lane more (B/V/N
  cycle, L opens the gear panel, click to equip)
- **24 between-end dilemmas**: after every end a choice card prices two
  options in stamina, pressure, melt-heat % and sometimes the hammer
  itself (keys 7/8 or click)
- Season ledger in real generated data: 16 rinks × 8 ends × 16 stones × 6
  calls = **12,288 called-stone lines**, aggregated into rink and skip tables
- House zoom, ghost replay of the last stone, 2-player hotseat, 24 last-stone
  drill problems, sweeping stamina
- One physics integrator drives the live stone, the predicted arc and the
  AI's line search: curl, friction, collisions, sweeping carry, melt grid

## Controls

Keys **1–6** call the shot · **←→** aim · **↑↓** / wheel weight · **Q/E**
in-turn / out-turn · **Space** throw, hold to sweep · **7/8** dilemma
choice · **B/V/N** cycle broom/slider/shoes gear · **Z** house zoom ·
**G** ghost replay · **L** ladder, gear panel & ledger · **H** hotseat ·
**X** brush touches the stone (burned) · **R** restart. Mouse works too:
click the call chips, gear rows and dilemma cards, click the sheet to aim.

## Source layout

`game/src/` is split one job per file: `melt-grid.js` (the paradox),
`stone-physics.js`, `scoring-rules.js`, `called-shots.js`, `ai-skips.js`
(16 skips), `gear.js` (18 upgrades), `dilemmas.js` (24 cards),
`season-ledger.js`, `match-state.js`, `render-sheet.js`, `audio-rink.js`,
`main-game.js`. No build step, no network: open `game/index.html` from any
static server.

---

Built for [make.fun](https://make.fun) — referral code `p3gwn12d`.
