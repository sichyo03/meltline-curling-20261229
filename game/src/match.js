// Match flow: ends, hammer, last-stone advantage, and scoring by closest stone.
import { ENDS_IN_MATCH, HOUSE, STONES_PER_TEAM_PER_END, otherTeam } from './config.js';
import { distanceToButton } from './physics.js';

export class Match {
  constructor() {
    this.end = 1;
    this.score = { ember: 0, frost: 0 };
    this.endScores = [];
    this.hammer = 'ember'; // last stone of the end: the advantage everyone plans around
    this.thrown = { ember: 0, frost: 0 };
    this.finished = false;
    this.lastEndNote = '';
  }
  get totalStonesThrown() { return this.thrown.ember + this.thrown.frost; }
  get endComplete() { return this.totalStonesThrown >= STONES_PER_TEAM_PER_END * 2; }
  // The team without hammer throws first; hammer throws last, every end.
  teamToThrow() {
    if (this.endComplete) return null;
    const first = otherTeam(this.hammer);
    return this.totalStonesThrown % 2 === 0 ? first : this.hammer;
  }
  stonesLeft(team) { return STONES_PER_TEAM_PER_END - this.thrown[team]; }
  recordThrow(team) { this.thrown[team] += 1; }
  // Only the closest team's stones count, and only those nearer than the rival's best.
  scoreEndByClosestStone(stones) {
    const inHouse = stones.filter((s) => !s.out && distanceToButton(s) <= HOUSE.radii[0] + 19);
    if (!inHouse.length) return { team: null, points: 0, counters: [] };
    inHouse.sort((a, b) => distanceToButton(a) - distanceToButton(b));
    const bestTeam = inHouse[0].team;
    const rivalBest = inHouse.find((s) => s.team !== bestTeam);
    const limit = rivalBest ? distanceToButton(rivalBest) : Infinity;
    const counters = inHouse.filter((s) => s.team === bestTeam && distanceToButton(s) < limit);
    return { team: bestTeam, points: counters.length, counters };
  }
  liveCount(stones) { return this.scoreEndByClosestStone(stones); }
  finishEnd(stones) {
    const result = this.scoreEndByClosestStone(stones);
    if (result.team) {
      this.score[result.team] += result.points;
      const steal = result.team !== this.hammer;
      this.lastEndNote = `${result.team.toUpperCase()} +${result.points}${steal ? ' — a STEAL without hammer' : ''}`;
      this.hammer = otherTeam(result.team); // scoring team gives hammer away
    } else {
      this.lastEndNote = 'Blank end — hammer stays, nobody blinks';
    }
    this.endScores.push({ end: this.end, team: result.team, points: result.points });
    this.thrown = { ember: 0, frost: 0 };
    if (this.end >= ENDS_IN_MATCH && this.score.ember !== this.score.frost) this.finished = true;
    else this.end += 1; // tied after 8: extra end, hammer decides it
    return result;
  }
  winner() {
    if (!this.finished) return null;
    return this.score.ember > this.score.frost ? 'ember' : 'frost';
  }
  pressureLine() {
    const diff = this.score.ember - this.score.frost;
    if (this.finished) return 'Match decided. The ice keeps the receipts.';
    if (this.end >= 7 && diff <= 0) return `Skip Mara: "Steal this end or the hammer buries us — ${this.stonesLeft('ember')} stones left."`;
    if (this.hammer === 'ember') return 'Skip Mara: "We hold hammer. Blank it or take two — never one."';
    return 'Skip Mara: "No hammer. Guard the button and make Ilya earn it."';
  }
}
