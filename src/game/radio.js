// Radio del coche. Emisoras: apagada, "Neón FM" (música sintetizada en el momento, sin archivos)
// y "Mis MP3" (carpeta local del jugador). Sin internet.
// En el navegador la carpeta se elige con un selector (hay que volver a elegirla en cada sesión);
// en la versión de escritorio (Electron/Tauri) se pasará la lista de archivos con setTracks().

export const STATIONS = [
  { id: 'off', name: 'RADIO OFF' },
  { id: 'neon', name: 'NEON FM 88.1' },
  { id: 'mp3', name: 'MIS MP3' },
];
const AUDIO_RE = /\.(mp3|ogg|m4a|aac|wav|flac|opus)$/i;

// Progresión synthwave en La menor: Am - F - C - G (notas MIDI de cada acorde).
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
const BPM = 100, STEP = 60 / BPM / 4; // semicorcheas
const hz = m => 440 * 2 ** ((m - 69) / 12);

export class Radio {
  constructor(hud) {
    this.idx = 0; this.tracks = []; this.track = 0; this.ctx = null; this.onChange = null;
    this.el = new Audio(); this.el.preload = 'auto';
    this.el.addEventListener('ended', () => this.nextTrack());
    this.picker = document.createElement('input');
    Object.assign(this.picker, { type: 'file', multiple: true, accept: 'audio/*' });
    this.picker.setAttribute('webkitdirectory', ''); this.picker.hidden = true; this.picker.id = 'radioPicker';
    this.picker.addEventListener('change', () => {
      const files = [...this.picker.files].filter(f => AUDIO_RE.test(f.name)).sort((a, b) => a.name.localeCompare(b.name));
      this.setTracks(files.map(f => ({ name: f.name.replace(AUDIO_RE, ''), url: URL.createObjectURL(f) })));
      if (this.tracks.length) this.setStation(2); else this.toast('No hay MP3 en esa carpeta');
    });
    hud.appendChild(this.picker);
    this.toastEl = document.createElement('div'); this.toastEl.id = 'radioToast'; this.toastEl.hidden = true; hud.appendChild(this.toastEl);
    this.step = 0; this.nextT = 0;
  }
  get station() { return STATIONS[this.idx]; }

  // Conectar al audio del juego (tras el primer clic del jugador).
  attach(ctx) {
    if (this.ctx || !ctx) return;
    this.ctx = ctx;
    // "Altavoces del coche": algo más de graves, menos agudos.
    this.out = ctx.createGain(); this.out.gain.value = 0.55;
    const low = ctx.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 160; low.gain.value = 4;
    const high = ctx.createBiquadFilter(); high.type = 'highshelf'; high.frequency.value = 6000; high.gain.value = -6;
    this.out.connect(low); low.connect(high); high.connect(ctx.destination);
    try { ctx.createMediaElementSource(this.el).connect(this.out); } catch { /* sin WebAudio para el MP3: suena directo */ }
    // Bus de la emisora sintetizada.
    this.synth = ctx.createGain(); this.synth.gain.value = 0;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
    this.synth.connect(lp); lp.connect(this.out);
    const delay = ctx.createDelay(); delay.delayTime.value = STEP * 3;
    const fb = ctx.createGain(); fb.gain.value = 0.28;
    this.echo = ctx.createGain(); this.echo.gain.value = 0.35;
    this.echo.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(lp);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.apply();
  }

  setTracks(list) { this.tracks = list; this.track = 0; this.el.removeAttribute('src'); }
  pickFolder() { this.picker.click(); }

  // Siguiente emisora (G / L3). La de MP3 sin canciones abre el selector de carpeta.
  next() {
    let i = (this.idx + 1) % STATIONS.length, skipped = false;
    if (STATIONS[i].id === 'mp3' && !this.tracks.length) { i = (i + 1) % STATIONS.length; skipped = true; }
    this.setStation(i);
    if (skipped) this.toast(`MIS MP3: pulsa L para elegir tu carpeta · ${this.label()}`);
  }
  setStation(i) { this.idx = i; this.apply(); this.toast(this.label()); }
  nextTrack() {
    if (this.station.id !== 'mp3' || !this.tracks.length) return;
    this.track = (this.track + 1) % this.tracks.length; this.el.removeAttribute('src'); this.apply(); this.toast(this.label());
  }
  label() {
    const s = this.station;
    if (s.id === 'mp3' && this.tracks.length) return `${this.track + 1}/${this.tracks.length} ${this.tracks[this.track].name}`;
    return s.name;
  }
  // Texto corto para la pantalla de la consola.
  screen() { return this.station.id === 'mp3' ? `MP3 ${this.track + 1}/${this.tracks.length}` : this.station.name; }

  apply() {
    const id = this.station.id;
    if (id === 'mp3' && this.tracks.length) {
      const t = this.tracks[this.track];
      if (this.el.getAttribute('src') !== t.url) this.el.src = t.url;
      this.el.play().catch(() => {});
    } else this.el.pause();
    if (this.synth) {
      this.synth.gain.setTargetAtTime(id === 'neon' ? 0.32 : 0, this.ctx.currentTime, 0.05);
      if (id === 'neon') this.nextT = Math.max(this.nextT, this.ctx.currentTime + 0.05);
    }
    this.onChange?.(this);
  }

  toast(text) {
    this.toastEl.textContent = `♪ ${text}`; this.toastEl.hidden = false;
    clearTimeout(this.tt); this.tt = setTimeout(() => { this.toastEl.hidden = true; }, 2500);
  }

  // Llamar cada fotograma: programa las notas de Neón FM con un poco de antelación.
  update() {
    const c = this.ctx;
    if (!c || this.station.id !== 'neon') return;
    while (this.nextT < c.currentTime + 0.25) { this.playStep(this.step, this.nextT); this.step = (this.step + 1) % 256; this.nextT += STEP; }
  }

  playStep(s, t) {
    const bar = (s >> 4) % 4, chord = CHORDS[bar], st = s % 16;
    // Batería: bombo en negras, caja en 2 y 4, charles en corcheas.
    if (st % 4 === 0) this.kick(t);
    if (st === 4 || st === 12) this.snare(t);
    if (st % 2 === 0) this.hat(t, st % 4 === 2 ? 0.07 : 0.035);
    // Bajo en corcheas (raíz, octava baja).
    if (st % 2 === 0) this.tone(hz(chord[0] - 24 + (st === 14 ? 12 : 0)), t, STEP * 1.8, 'sawtooth', 0.22, 700);
    // Arpegio en semicorcheas, sube y baja por el acorde.
    const arp = [0, 1, 2, 1][st % 4] + (s >> 6) % 2 * 3;
    const note = chord[arp % 3] + 12 * (1 + (arp >= 3 ? 1 : 0));
    this.tone(hz(note), t, STEP * 0.9, 'square', 0.05, 2400, true);
    // Colchón: acorde largo al principio de cada compás.
    if (st === 0) for (const n of chord) this.tone(hz(n), t, STEP * 15, 'sawtooth', 0.045, 1200, false, 0.4);
    // Melodía sencilla cada dos compases.
    if ((s >> 5) % 2 === 1 && (st === 0 || st === 6 || st === 10)) this.tone(hz(chord[(st / 4 | 0) % 3] + 24), t, STEP * 3, 'triangle', 0.09, 3000, true);
  }
  tone(f, t, len, type, vol, cut, echo = false, attack = 0.005) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(), fl = c.createBiquadFilter();
    o.type = type; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = cut;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(fl); fl.connect(g); g.connect(this.synth); if (echo) g.connect(this.echo);
    o.start(t); o.stop(t + len + 0.05);
  }
  kick(t) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    o.connect(g); g.connect(this.synth); o.start(t); o.stop(t + 0.32);
  }
  noiseHit(t, len, vol, type, f) {
    const c = this.ctx, n = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.noise; fl.type = type; fl.frequency.value = f;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    n.connect(fl); fl.connect(g); g.connect(this.synth); n.start(t); n.stop(t + len);
  }
  snare(t) { this.noiseHit(t, 0.18, 0.22, 'bandpass', 1800); this.tone(190, t, 0.1, 'triangle', 0.12, 1000); }
  hat(t, vol) { this.noiseHit(t, 0.04, vol, 'highpass', 7000); }
}
