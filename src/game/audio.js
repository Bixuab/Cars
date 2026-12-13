// Sonido de motor sintetizado (WebAudio) + golpe del cambio. Arranca tras un clic del jugador.
export class CarAudio {
  constructor() { this.ctx = null; this.exhaustLevel = 0; this.prevThr = 0; }

  start() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.5; this.master.connect(c.destination);
    // Motor: dos osciladores + sub, distorsión suave y filtro según el gas.
    this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.Q.value = 3;
    this.engineGain = c.createGain(); this.engineGain.gain.value = 0;
    const shaper = c.createWaveShaper(); shaper.curve = softClip(); shaper.oversample = '2x';
    this.oscs = [['sawtooth', 1, 0.5], ['square', 0.5, 0.35], ['sawtooth', 2.01, 0.15]].map(([type, mult, gain]) => {
      const o = c.createOscillator(); o.type = type; const gn = c.createGain(); gn.gain.value = gain;
      o.connect(gn); gn.connect(shaper); o.start(); return { o, mult };
    });
    shaper.connect(this.filter); this.filter.connect(this.engineGain); this.engineGain.connect(this.master);
    this.noise = noiseBuffer(c);
    // Turbo: silbido que sube con la presión.
    this.whistle = c.createOscillator(); this.whistle.type = 'sine';
    this.whistleGain = c.createGain(); this.whistleGain.gain.value = 0;
    this.whistle.connect(this.whistleGain); this.whistleGain.connect(this.master); this.whistle.start();
    this.prevThrottle = 0;
  }

  // Silbido del turbo y "pssh" de la válvula de descarga al soltar gas con presión.
  turbo(boost, level, throttle) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.whistle.frequency.setTargetAtTime(1800 + boost * 3500 + level * 300, t, 0.05);
    this.whistleGain.gain.setTargetAtTime(level ? boost * (0.015 + level * 0.01) : 0, t, 0.05);
    if (level && this.prevThrottle > 0.5 && throttle < 0.2 && boost > 0.35) {
      const src = this.ctx.createBufferSource(); src.buffer = this.noise; src.loop = true;
      const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.8;
      const g = this.ctx.createGain(), v = 0.1 + level * 0.07;
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      src.connect(bp); bp.connect(g); g.connect(this.master); src.start(t); src.stop(t + 0.5);
    }
    this.prevThrottle = throttle;
  }

  update(rpm, throttle, limiter) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime, f = rpm / 30; // 4 cilindros: 2 explosiones por vuelta
    for (const { o, mult } of this.oscs) o.frequency.setTargetAtTime(f * mult, t, 0.02);
    this.filter.frequency.setTargetAtTime(300 + throttle * 2200 + rpm * 0.25, t, 0.05);
    // Escape: más volumen y más grave cuanto más abierto; el de titanio petardea al soltar gas.
    const ex = this.exhaustLevel || 0;
    this.filter.Q.value = 3 + ex * 1.5;
    const g = (0.12 + throttle * 0.22) * (1 + ex * 0.22) * (limiter && Math.random() < 0.5 ? 0.25 : 1);
    this.engineGain.gain.setTargetAtTime(g, t, 0.03);
    if (ex >= 2 && this.prevThr > 0.6 && throttle < 0.1 && rpm > 3500) {
      const n = ex === 3 ? 4 : 2;
      for (let i = 0; i < n; i++) this.click(t + 0.05 + i * (0.06 + Math.random() * 0.08), 180 + Math.random() * 160, 0.5 + ex * 0.1, 0.06);
    }
    this.prevThr = throttle;
  }

  // Cambio: "clac" metálico al meter la marcha (tras el tiempo de la mano).
  shift(delay = 0.16) {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    this.click(t + 0.02, 2600, 0.12, 0.03);        // embrague / mano en la palanca
    this.click(t + delay, 1500, 0.5, 0.05);         // la marcha entra
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(140, t + delay); o.frequency.exponentialRampToValueAtTime(60, t + delay + 0.08);
    g.gain.setValueAtTime(0.35, t + delay); g.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.1);
    o.connect(g); g.connect(this.master); o.start(t + delay); o.stop(t + delay + 0.12);
  }

  click(when, freq, vol, len) {
    const c = this.ctx, src = c.createBufferSource(); src.buffer = this.noise;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 4;
    const g = c.createGain(); g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(0.001, when + len);
    src.connect(bp); bp.connect(g); g.connect(this.master); src.start(when); src.stop(when + len + 0.02);
  }

  // Notificación de mensaje (dos tonos) y caja registradora al cobrar.
  beep(freqs, step = 0.09, vol = 0.18, type = 'square') {
    if (!this.ctx) return;
    const c = this.ctx, t = c.currentTime;
    freqs.forEach((f, i) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(vol, t + i * step); g.gain.exponentialRampToValueAtTime(0.001, t + i * step + step * 0.95);
      o.connect(g); g.connect(this.master); o.start(t + i * step); o.stop(t + (i + 1) * step);
    });
  }
  message() { this.beep([1320, 1760]); }
  cash() { this.beep([988, 1319, 1568, 2093], 0.07, 0.15, 'triangle'); }

  // Sonido corto de "no" (marcha rechazada).
  deny() {
    if (!this.ctx) return;
    this.click(this.ctx.currentTime, 400, 0.3, 0.08);
  }
}

function softClip() {
  const n = 1024, a = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; a[i] = Math.tanh(2.2 * x); }
  return a;
}
function noiseBuffer(c) {
  const b = c.createBuffer(1, c.sampleRate * 0.2, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
