// Minimapa (arriba a la derecha): calles, ruta siguiendo las calles hasta el objetivo, garaje y el coche.
// Gira con el coche (arriba = hacia donde miras). Dibujado en un canvas 2D pequeño (barato).
import { ROAD_LINES, ROAD, HALF } from './city.js';

const nearest = v => ROAD_LINES.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a);

// Ruta por la cuadrícula: del coche a su calle, por la calle hasta la fila del objetivo, y hasta él.
export function gridRoute(p, t) {
  const onX = Math.abs(p.x - nearest(p.x)) < Math.abs(p.z - nearest(p.z)); // ¿vas por una calle norte-sur?
  const tx = nearest(t.x), tz = nearest(t.z);
  if (onX) { const x = nearest(p.x); return [[p.x, p.z], [x, p.z], [x, tz], [t.x, tz], [t.x, t.z]]; }
  const z = nearest(p.z); return [[p.x, p.z], [p.x, z], [tx, z], [tx, t.z], [t.x, t.z]];
}
export function routeLength(pts) { let d = 0; for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return d; }

export class Minimap {
  constructor(hud, size = 170) {
    this.size = size;
    this.el = document.createElement('div'); this.el.id = 'minimap';
    this.canvas = document.createElement('canvas'); this.canvas.width = this.canvas.height = size;
    this.label = document.createElement('div'); this.label.id = 'mmLabel';
    this.el.append(this.canvas, this.label); hud.appendChild(this.el);
    this.ctx = this.canvas.getContext('2d');
    this.scale = 0.55; // px por metro
  }

  // p: posición del coche, heading: ángulo (rad) del frente del coche en el plano XZ, target: {x,z,color,name} o null.
  // target.path (opcional): puntos de la ruta (carreras) en vez de calcularla. others: [{x,z,color}] (rival).
  draw(p, heading, target, garage, t, others = [], places = []) {
    const c = this.ctx, S = this.size, k = this.scale;
    c.save(); c.clearRect(0, 0, S, S);
    c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2); c.clip();
    c.fillStyle = 'rgba(8,6,16,0.85)'; c.fillRect(0, 0, S, S);
    // Mundo -> mapa: centrado en el coche, girado para que el frente apunte arriba
    // (heading = -π/2 - atan2(fz, fx); con eso la derecha del conductor, -X, queda a la derecha).
    c.translate(S / 2, S / 2); c.rotate(heading); c.scale(k, k);
    c.translate(-p.x, -p.z);
    // Manzanas (fondo) y calles.
    c.fillStyle = '#1b1828'; c.fillRect(-HALF, -HALF, HALF * 2, HALF * 2);
    c.strokeStyle = '#4a4660'; c.lineWidth = ROAD;
    for (const L of ROAD_LINES) { c.beginPath(); c.moveTo(L, -HALF); c.lineTo(L, HALF); c.stroke(); c.beginPath(); c.moveTo(-HALF, L); c.lineTo(HALF, L); c.stroke(); }
    // Ruta.
    if (target) {
      const r = target.path ? [[p.x, p.z], ...target.path.map(q => [q.x, q.z])] : gridRoute(p, target);
      c.strokeStyle = target.color; c.lineWidth = 5 / k; c.lineJoin = 'round'; c.globalAlpha = 0.9;
      c.beginPath(); r.forEach(([x, z], i) => i ? c.lineTo(x, z) : c.moveTo(x, z)); c.stroke(); c.globalAlpha = 1;
      c.fillStyle = target.color; c.beginPath(); c.arc(target.x, target.z, (6 + Math.sin(t * 6) * 1.5) / k, 0, Math.PI * 2); c.fill();
      this.label.textContent = `${target.name} · ${Math.round(routeLength(r))} m`;
      this.label.style.color = target.color;
    } else this.label.textContent = '';
    if (garage) { c.fillStyle = '#ff9a2a'; c.fillRect(garage.x - 5 / k, garage.z - 5 / k, 10 / k, 10 / k); }
    for (const o of places) { c.fillStyle = o.color; c.strokeStyle = '#000'; c.lineWidth = 2 / k; c.beginPath(); c.moveTo(o.x, o.z - 7 / k); c.lineTo(o.x + 6 / k, o.z); c.lineTo(o.x, o.z + 7 / k); c.lineTo(o.x - 6 / k, o.z); c.closePath(); c.fill(); c.stroke(); }
    for (const o of others) { c.fillStyle = o.color; c.strokeStyle = '#000'; c.lineWidth = 2 / k; c.beginPath(); c.arc(o.x, o.z, 5 / k, 0, Math.PI * 2); c.fill(); c.stroke(); }
    c.restore();
    // Coche (siempre en el centro, apuntando arriba).
    c.save(); c.translate(S / 2, S / 2); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, -9); c.lineTo(6, 7); c.lineTo(0, 3); c.lineTo(-6, 7); c.closePath(); c.fill(); c.stroke(); c.restore();
    c.strokeStyle = '#ff4fd8aa'; c.lineWidth = 2; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2); c.stroke();
  }
}
