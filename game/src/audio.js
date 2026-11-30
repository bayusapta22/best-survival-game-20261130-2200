// Emberwild — synthesized sound effects.
// Every sound is a tiny WebAudio oscillator envelope; there are no audio files
// and no network. All calls are safe when audio is unavailable (headless runs).

'use strict';

const Sfx = (function () {
  let ctx = null;
  let muted = false;

  function ac() {
    if (muted) return null;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(function () {});
      return ctx;
    } catch (e) {
      return null;
    }
  }

  // One short tone: frequency slide, gain envelope, then stop.
  function tone(freqA, freqB, dur, type, vol) {
    const c = ac();
    if (!c) return;
    try {
      const t = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freqA, t);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), t + dur);
      gain.gain.setValueAtTime(vol || 0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch (e) { /* sound is decoration; never break the game */ }
  }

  // A short burst of filtered noise (a thud, a rustle).
  function noise(dur, vol, low) {
    const c = ac();
    if (!c) return;
    try {
      const t = c.currentTime;
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = low || 900;
      const gain = c.createGain();
      gain.gain.setValueAtTime(vol || 0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(c.destination);
      src.start(t);
    } catch (e) { /* sound is decoration; never break the game */ }
  }

  return {
    unlock: function () { ac(); },
    setMuted: function (m) { muted = !!m; },
    chop: function () { noise(0.09, 0.16, 700); tone(180, 90, 0.08, 'triangle', 0.10); },
    pickup: function () { tone(520, 780, 0.12, 'sine', 0.10); },
    build: function () { noise(0.14, 0.12, 500); tone(220, 330, 0.14, 'triangle', 0.08); },
    eat: function () { tone(300, 420, 0.1, 'sine', 0.09); tone(420, 520, 0.1, 'sine', 0.07); },
    cook: function () { tone(240, 520, 0.25, 'sine', 0.09); noise(0.2, 0.06, 2400); },
    swing: function () { noise(0.08, 0.08, 1800); },
    hurt: function () { tone(160, 70, 0.25, 'sawtooth', 0.12); },
    growl: function () { tone(95, 55, 0.7, 'sawtooth', 0.07); tone(70, 48, 0.8, 'square', 0.04); },
    dawn: function () {
      tone(392, 392, 0.18, 'sine', 0.10);
      setTimeout(function () { tone(523, 523, 0.18, 'sine', 0.10); }, 160);
      setTimeout(function () { tone(659, 659, 0.3, 'sine', 0.10); }, 320);
    },
    gameover: function () { tone(220, 110, 0.6, 'triangle', 0.12); tone(165, 82, 0.8, 'triangle', 0.09); },
  };
})();
