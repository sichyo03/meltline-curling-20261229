// audio-rink.js — rink sound from oscillators and filtered noise only:
// stone rumble, brush swish, granite clack, a soft chime for a made call.

export function createRinkAudio() {
  let ctx = null, master = null, lastSweepAt = 0;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    return true;
  }
  function noiseBurst(seconds, filterFreq, gainValue, type = 'bandpass') {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = filterFreq;
    const gain = ctx.createGain(); gain.gain.value = gainValue;
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start();
  }
  return {
    unlock() { ensure(); },
    clack(power) {
      if (!ensure()) return;
      noiseBurst(0.09, 2400, Math.min(0.7, 0.18 + power * 0.16));
      const osc = ctx.createOscillator(); osc.frequency.value = 190;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.22, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);
      osc.connect(gain); gain.connect(master); osc.start(); osc.stop(ctx.currentTime + 0.15);
    },
    sweep(power) {
      if (!ctx) return;
      const now = performance.now();
      if (now - lastSweepAt < 190) return;
      lastSweepAt = now;
      noiseBurst(0.2, 900 + power * 700, 0.1 + power * 0.14);
    },
    chime(made) {
      if (!ensure()) return;
      [made ? 660 : 330, made ? 880 : 262].forEach((freq, i) => {
        const osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = freq;
        const gain = ctx.createGain();
        const at = ctx.currentTime + i * 0.13;
        gain.gain.setValueAtTime(0.16, at);
        gain.gain.exponentialRampToValueAtTime(0.001, at + 0.34);
        osc.connect(gain); gain.connect(master); osc.start(at); osc.stop(at + 0.36);
      });
    },
  };
}
