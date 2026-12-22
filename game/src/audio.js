// audio.js — tiny WebAudio synth: countdown, pickup, boost, hits. Starts on
// first user gesture; silent in headless/screenshot mode.
'use strict';
window.NF = window.NF || {};

NF.audio = (() => {
  let ctx = null, master = null, engineOsc = null, engineGain = null;
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain(); master.gain.value = 0.16; master.connect(ctx.destination);
      engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth';
      engineGain = ctx.createGain(); engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700;
      engineOsc.connect(filter); filter.connect(engineGain); engineGain.connect(master);
      engineOsc.start();
      return true;
    } catch (e) { return false; }
  }
  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx) return;
    const t = ctx.currentTime, osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = type || 'square'; osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(master); osc.start(t); osc.stop(t + dur + 0.02);
  }
  return {
    unlock() { ensure(); },
    engine(speed01, racing) {
      if (!ctx) return;
      engineOsc.frequency.value = 55 + speed01 * 165;
      engineGain.gain.value = racing ? 0.05 + speed01 * 0.05 : 0;
    },
    count(final) { tone(final ? 880 : 440, final ? 0.42 : 0.18, 'square', 0.55); },
    pickup() { tone(660, 0.1, 'square', 0.4); setTimeout(() => tone(990, 0.14, 'square', 0.4), 70); },
    coin() { tone(1320, 0.07, 'triangle', 0.32); },
    boost() { tone(220, 0.45, 'sawtooth', 0.4, 880); },
    pad() { tone(330, 0.3, 'sawtooth', 0.35, 990); },
    driftTier(tier) { tone(520 + tier * 220, 0.12, 'triangle', 0.45); },
    launch() { tone(300, 0.35, 'square', 0.35, 1200); },
    emp() { tone(1400, 0.4, 'sawtooth', 0.4, 90); },
    hit(blocked) { tone(blocked ? 980 : 160, 0.3, blocked ? 'triangle' : 'sawtooth', 0.5, blocked ? 1240 : 60); },
    lap(final) { tone(final ? 784 : 587, 0.16, 'square', 0.45); setTimeout(() => tone(final ? 1046 : 880, 0.3, 'square', 0.45), 130); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.34, 'square', 0.45), i * 150)); },
  };
})();
