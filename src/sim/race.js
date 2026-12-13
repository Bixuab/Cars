// Carreras con apuesta contra un rival con IA. Lógica pura (sin DOM ni Three.js): se prueba en Node.
// Flujo: idle -> challenge (eliges apuesta) -> countdown (3-2-1) -> racing -> done (cobras o pagas) -> idle.

export const BETS = [5000, 20000, 50000];
export const CP_RADIUS = 11;           // radio de los puntos de control (m)
export const COUNTDOWN = 3;
export const RIVAL = { name: 'Shun', car: 'Tora GT4 negro' };

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Recorrido por la cuadrícula de calles: desde start (en una calle) va recto hasta un cruce y gira varias veces.
// lines: ejes de las calles (los mismos para x y z). dir: [dx, dz] inicial (unitario, eje).
export function buildRoute(start, dir, lines, rand = Math.random, corners = 5) {
  const idx = v => lines.reduce((bi, L, i) => Math.abs(L - v) < Math.abs(lines[bi] - v) ? i : bi, 0);
  let ix = idx(start.x), iz = idx(start.z), [dx, dz] = dir;
  // Primer cruce por delante.
  if (dx === 0) { iz = lines.findIndex(L => (L - start.z) * dz > 8); if (iz < 0) iz = dz > 0 ? lines.length - 1 : 0; }
  else { ix = lines.findIndex(L => (L - start.x) * dx > 8); if (ix < 0) ix = dx > 0 ? lines.length - 1 : 0; }
  const pts = [{ x: start.x, z: start.z }, { x: lines[ix], z: lines[iz] }];
  const seen = new Set([`${ix},${iz}`]);
  for (let c = 0; c < corners; c++) {
    // Girar a izquierda o derecha (perpendicular) y avanzar 1-3 manzanas sin salir ni repetir cruces.
    const opts = [];
    for (const [nx, nz] of [[dz, -dx], [-dz, dx]]) for (const n of [1, 2, 3]) {
      const jx = ix + nx * n, jz = iz + nz * n;
      if (jx < 0 || jz < 0 || jx >= lines.length || jz >= lines.length) continue;
      let free = true; for (let k = 1; k <= n; k++) if (seen.has(`${ix + nx * k},${iz + nz * k}`)) free = false;
      if (free) opts.push([nx, nz, n]);
    }
    if (!opts.length) break;
    const [nx, nz, n] = opts[(rand() * opts.length) | 0];
    for (let k = 1; k <= n; k++) seen.add(`${ix + nx * k},${iz + nz * k}`);
    ix += nx * n; iz += nz * n; dx = nx; dz = nz;
    pts.push({ x: lines[ix], z: lines[iz] });
  }
  // Meta: media manzana después del último cruce, en la misma dirección (si cabe).
  const last = pts[pts.length - 1], fx = last.x + dx * 30, fz = last.z + dz * 30;
  const lo = lines[0], hi = lines[lines.length - 1];
  if (fx > lo && fx < hi && fz > lo && fz < hi) pts.push({ x: fx, z: fz });
  return pts;
}

export function routeLength(pts) { let d = 0; for (let i = 1; i < pts.length; i++) d += dist(pts[i], pts[i - 1]); return d; }

// Rival: avanza por el recorrido con perfil de velocidad (acelera en rectas, frena antes de las curvas).
export class Rival {
  constructor(route, skill = 1) {
    this.route = route; this.s = 0; this.v = 0;
    this.vmax = 31 * skill; this.vcorner = 10.5 * skill; this.accel = 4.6 * skill; this.decel = 7.5;
    this.cum = [0]; for (let i = 1; i < route.length; i++) this.cum.push(this.cum[i - 1] + dist(route[i], route[i - 1]));
    this.total = this.cum[this.cum.length - 1];
    this.lane = -2.6; // carril: a un lado del eje de la calle
  }
  seg() { let i = 0; while (i < this.cum.length - 2 && this.s > this.cum[i + 1]) i++; return i; }
  update(dt) {
    const i = this.seg(), toCorner = this.cum[i + 1] - this.s;
    const isLast = i + 1 >= this.route.length - 1;
    const vEnd = isLast ? this.vmax : this.vcorner;
    const vAllowed = Math.sqrt(vEnd * vEnd + 2 * this.decel * Math.max(0, toCorner - 4));
    const target = Math.min(this.vmax, vAllowed);
    this.v = this.v < target ? Math.min(target, this.v + this.accel * dt) : Math.max(target, this.v - this.decel * dt);
    this.s = Math.min(this.total, this.s + this.v * dt);
    return this.s >= this.total;
  }
  // Posición y rumbo en el plano (con el carril desplazado a la derecha del sentido de marcha).
  pose() {
    const i = this.seg(), a = this.route[i], b = this.route[i + 1];
    const L = dist(a, b) || 1, t = Math.min(1, (this.s - this.cum[i]) / L);
    const dx = (b.x - a.x) / L, dz = (b.z - a.z) / L;
    // En la curva, mezcla la dirección con la del siguiente tramo para girar suave.
    let hx = dx, hz = dz;
    const c = this.route[i + 2];
    if (c && L - (this.s - this.cum[i]) < 8) { const L2 = dist(b, c) || 1, k = 1 - (L - (this.s - this.cum[i])) / 8; hx = dx * (1 - k) + (c.x - b.x) / L2 * k; hz = dz * (1 - k) + (c.z - b.z) / L2 * k; }
    return { x: a.x + (b.x - a.x) * t - dz * this.lane, z: a.z + (b.z - a.z) * t + dx * this.lane, yaw: Math.atan2(hx, hz), v: this.v };
  }
}

export class RaceSystem {
  constructor(rand = Math.random) {
    this.rand = rand; this.state = 'idle'; this.bet = 0; this.betIdx = 0; this.messages = [];
    this.route = null; this.cp = 0; this.timer = 0; this.time = 0; this.rival = null; this.result = null;
  }
  say(from, text) { this.messages.push({ from, text }); }
  // El rival te reta (al pararte en el punto de encuentro).
  challenge() {
    if (this.state !== 'idle') return false;
    this.state = 'challenge'; this.betIdx = 0;
    this.say(RIVAL.name, `¿Una carrera? Llevo el ${RIVAL.car}. Elige apuesta (↑↓) y acepta (Enter / A).`);
    return true;
  }
  chooseBet(d) { if (this.state === 'challenge') this.betIdx = (this.betIdx + d + BETS.length) % BETS.length; }
  // Acepta: devuelve false si no tienes dinero para la apuesta.
  accept(money, route, skill = 1) {
    if (this.state !== 'challenge') return false;
    const bet = BETS[this.betIdx];
    if (money < bet) { this.say(RIVAL.name, `No llevas ¥${bet.toLocaleString('es-ES')}. Elige otra apuesta.`); return false; }
    this.bet = bet; this.route = route; this.cp = 1; this.time = 0;
    this.rival = new Rival(route, skill);
    this.state = 'countdown'; this.timer = COUNTDOWN;
    this.say('Tú', `Vale, ¥${bet.toLocaleString('es-ES')}. Vamos.`);
    return true;
  }
  decline() { if (this.state === 'challenge') { this.state = 'idle'; this.say(RIVAL.name, 'Otra vez será.'); } }
  get target() { return this.route && (this.state === 'racing' || this.state === 'countdown') ? this.route[this.cp] : null; }
  get nextTarget() { return this.route && this.state === 'racing' ? this.route[this.cp + 1] || null : null; }
  // Posición en carrera: 1 si vas delante del rival.
  place(playerPos) {
    if (!this.rival) return 1;
    const sP = this.rival.cum[this.cp - 1] + (dist(this.route[this.cp - 1], this.route[this.cp]) - dist(playerPos, this.route[this.cp]));
    return sP >= this.rival.s ? 1 : 2;
  }
  // Devuelve eventos: 'tick' (cuenta), 'go', 'cp', 'win', 'lose'.
  update(dt, playerPos) {
    const ev = [];
    if (this.state === 'countdown') {
      const before = Math.ceil(this.timer); this.timer -= dt;
      if (Math.ceil(this.timer) < before && this.timer > 0) ev.push('tick');
      if (this.timer <= 0) { this.state = 'racing'; ev.push('go'); }
      return ev;
    }
    if (this.state !== 'racing') return ev;
    this.time += dt;
    const rivalDone = this.rival.update(dt);
    if (dist(playerPos, this.route[this.cp]) < CP_RADIUS) {
      if (this.cp === this.route.length - 1) return this.finish(true, ev);
      this.cp++; ev.push('cp');
    }
    if (rivalDone) return this.finish(false, ev);
    return ev;
  }
  finish(won, ev) {
    this.state = 'done'; this.result = { won, bet: this.bet, time: this.time };
    this.money = won ? this.bet : -this.bet;
    this.say(RIVAL.name, won ? `Me has ganado. Toma tus ¥${this.bet.toLocaleString('es-ES')}.` : `He ganado yo. Me debes ¥${this.bet.toLocaleString('es-ES')}.`);
    ev.push(won ? 'win' : 'lose');
    return ev;
  }
  // Tras cobrar/pagar, vuelve a esperar.
  reset() { this.state = 'idle'; this.route = null; this.rival = null; }
}

// Nivel del rival según la apuesta (más dinero, rival más rápido).
export const skillFor = betIdx => [0.8, 0.95, 1.12][betIdx] ?? 1;
