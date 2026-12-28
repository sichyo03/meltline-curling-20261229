// Synthesized rink sound: stone rumble, brush hiss, granite clack. No audio files.
export class RinkAudio {
  constructor() { this.ctx = null; this.muted = false; }
  wake() {
    if (!this.ctx && typeof AudioContext !== 'undefined') this.ctx = new AudioContext();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  tone(freq, seconds, type, gainPeak) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainPeak, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t); osc.stop(t + seconds);
  }
  stoneClack() { this.tone(1900, 0.09, 'triangle', 0.16); this.tone(760, 0.14, 'sine', 0.1); }
  brushHiss() { this.tone(3400 + Math.random() * 600, 0.05, 'sawtooth', 0.015); }
  releaseRumble() { this.tone(92, 0.7, 'sine', 0.12); }
  endScored() { this.tone(523, 0.22, 'sine', 0.12); setTimeout(() => this.tone(784, 0.3, 'sine', 0.12), 140); }
  toggleMute() { this.muted = !this.muted; return this.muted; }
}
