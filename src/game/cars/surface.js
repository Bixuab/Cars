// Carrocería modelada como superficie suave de control (B-spline cúbica, como un modelo de subdivisión):
// filas de puntos de control de delante a atrás; cada fila es media sección (de abajo en el centro hasta
// arriba en el centro) que se refleja. La superficie pasa cerca de los puntos y es suave en todas partes.
// Herramientas: selección de caras por zonas, huecos (pasos de rueda) y cavidades con pared y fondo
// (rejillas, faros, pilotos, tomas de aire).
import * as THREE from 'three';

const B = t => { const t2 = t * t, t3 = t2 * t; return [(1 - t) ** 3 / 6, (3 * t3 - 6 * t2 + 4) / 6, (-3 * t3 + 3 * t2 + 3 * t + 1) / 6, t3 / 6]; };

// rows: [{ z, p: [[x, y], ...], dz?: (x, y) => número }]. Devuelve la red de control (filas x anillo cerrado).
export function controlNet(rows) {
  return rows.map(r => {
    const half = r.p.map(([x, y, dz = 0]) => [x, y, r.z + dz + (r.dz ? r.dz(x, y) : 0)]);
    const n = half.length, ring = [...half];
    for (let j = n - 2; j >= 1; j--) { const [x, y, z] = half[j]; ring.push([-x, y, z]); }
    return ring;
  });
}

// Superficie muestreada: rejilla nu x nv (anillo cerrado en v). Densidad en metros.
export function sampleSurface(net, step = 0.014) {
  const nr = net.length, nc = net[0].length;
  const ext = [net[0].map((p, j) => p.map((c, k) => 2 * c - net[1][j][k])), ...net, net[nr - 1].map((p, j) => p.map((c, k) => 2 * c - net[nr - 2][j][k]))];
  const P = (i, j) => ext[i][((j % nc) + nc) % nc];
  const evalAt = (seg, t, col, s) => {
    const bu = B(t), bv = B(s), o = [0, 0, 0];
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) { const p = P(seg + a, col - 1 + b), w = bu[a] * bv[b]; o[0] += p[0] * w; o[1] += p[1] * w; o[2] += p[2] * w; }
    return o;
  };
  const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // Muestras por tramo según la longitud del tramo (en la fila más larga).
  const us = [];
  for (let i = 0; i < nr - 1; i++) {
    let L = 0; for (let j = 0; j < nc; j++) L = Math.max(L, len(net[i][j], net[i + 1][j]));
    const n = Math.max(2, Math.ceil(L / step));
    for (let k = 0; k < n; k++) us.push([i, k / n]);
  }
  us.push([nr - 2, 1]);
  const vs = [];
  for (let j = 0; j < nc; j++) {
    let L = 0; for (let i = 0; i < nr; i++) L = Math.max(L, len(net[i][j], net[i][(j + 1) % nc]));
    const n = Math.max(2, Math.ceil(L / step));
    for (let k = 0; k < n; k++) vs.push([j, k / n]);
  }
  const nu = us.length, nv = vs.length, pos = new Float32Array(nu * nv * 3), uv = new Float32Array(nu * nv * 2);
  for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) {
    const p = evalAt(us[a][0], us[a][1], vs[b][0], vs[b][1]); pos.set(p, (a * nv + b) * 3);
    uv[(a * nv + b) * 2] = us[a][0] + us[a][1]; uv[(a * nv + b) * 2 + 1] = vs[b][0] + vs[b][1];
  }
  return { pos, uv, nu, nv };
}

// Malla de trabajo: vértices + triángulos (con zona). Permite borrar, recortar y hundir zonas.
export class Shell {
  constructor({ pos, nu, nv }) {
    this.P = []; for (let i = 0; i < pos.length; i += 3) this.P.push(new THREE.Vector3(pos[i], pos[i + 1], pos[i + 2]));
    this.F = [];
    for (let a = 0; a < nu - 1; a++) for (let b = 0; b < nv; b++) {
      const i0 = a * nv + b, i1 = a * nv + (b + 1) % nv, i2 = (a + 1) * nv + b, i3 = (a + 1) * nv + (b + 1) % nv;
      this.F.push({ v: [i0, i2, i1], g: 'paint' }, { v: [i1, i2, i3], g: 'paint' });
    }
    this.nu = nu; this.nv = nv;
  }
  // Normales de vértice suavizadas (promedio de caras vecinas, ignorando caras degeneradas).
  normals() {
    const N = this.P.map(() => new THREE.Vector3()), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
    for (const f of this.F) {
      const [a, b, c] = f.v.map(i => this.P[i]);
      n.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
      f.n = n.clone().normalize(); f.c = a.clone().add(b).add(c).multiplyScalar(1 / 3);
      for (const i of f.v) N[i].add(n);
    }
    // Vértices repetidos en la misma posición (tapas): comparten normal.
    this.N = N.map(v => v.lengthSq() ? v.normalize() : new THREE.Vector3(0, 1, 0));
    return this;
  }
  // Asigna la zona g a las caras que cumplen test(centro, normal, cara) (solo entre las de zona 'from').
  mark(g, test, from = null) { for (const f of this.F) if ((from === null || (Array.isArray(from) ? from.includes(f.g) : f.g === from)) && test(f.c, f.n, f)) f.g = g; return this; }
  remove(g) { this.F = this.F.filter(f => f.g !== g); return this; }
  // Aristas de borde de la zona g (las que no comparte con otra cara de g), orientadas.
  edgesOf(g) {
    const cnt = new Map();
    for (const f of this.F) if (f.g === g) for (let k = 0; k < 3; k++) {
      const a = f.v[k], b = f.v[(k + 1) % 3], key = a < b ? a + '_' + b : b + '_' + a;
      const e = cnt.get(key); if (e) e.n++; else cnt.set(key, { a, b, n: 1 });
    }
    return [...cnt.values()].filter(e => e.n === 1);
  }
  // Redondea el borde de la zona g: los vértices del borde se proyectan sobre la curva que define snap(p) -> p'.
  snapEdge(g, snap) { const seen = new Set(); for (const e of this.edgesOf(g)) for (const i of [e.a, e.b]) if (!seen.has(i)) { seen.add(i); snap(this.P[i]); } return this; }
  // Lleva los vértices del borde de g al contorno 2D más cercano. proj(p) -> [a, b]; set(p, a, b) los escribe.
  snapPoly(g, poly, proj, set) {
    const seen = new Set();
    for (const e of this.edgesOf(g)) for (const i of [e.a, e.b]) {
      if (seen.has(i)) continue; seen.add(i);
      const p = this.P[i], [a, b] = proj(p); let best = null, bd = 1e9;
      for (let k = 0; k < poly.length; k++) {
        const [x0, y0] = poly[k], [x1, y1] = poly[(k + 1) % poly.length], dx = x1 - x0, dy = y1 - y0;
        const t = Math.max(0, Math.min(1, ((a - x0) * dx + (b - y0) * dy) / (dx * dx + dy * dy || 1)));
        const qx = x0 + dx * t, qy = y0 + dy * t, dd = (qx - a) ** 2 + (qy - b) ** 2;
        if (dd < bd) { bd = dd; best = [qx, qy]; }
      }
      if (best && bd < 0.03 * 0.03) set(p, best[0], best[1]);
    }
    return this;
  }
  // Cavidad: las caras de g se copian hundidas 'depth' (fondo, zona floorG) y se unen al borde con paredes (zona wallG).
  // Las caras originales pasan a lensG (o se borran si lensG es null).
  recess(g, depth, floorG, wallG, lensG = null, dir = null, flatZ = null) {
    const edges = this.edgesOf(g), map = new Map();
    const off = i => { if (!map.has(i)) { const d = dir ? dir.clone() : this.N[i].clone().negate(); const q = this.P[i].clone().addScaledVector(d, depth); if (flatZ !== null) q.z = flatZ; this.P.push(q); this.N.push(this.N[i].clone()); map.set(i, this.P.length - 1); } return map.get(i); };
    const add = [];
    for (const f of this.F) if (f.g === g) { add.push({ v: f.v.map(off), g: floorG }); if (lensG) f.g = lensG; else f.g = '__del'; }
    for (const { a, b } of edges) { const a2 = off(a), b2 = off(b); add.push({ v: [b, a, a2], g: wallG }, { v: [b, a2, b2], g: wallG }); }
    this.F.push(...add); this.remove('__del');
    return this;
  }
  // Geometría (no indexada) de una o varias zonas; normales suaves salvo 'flat'. uvFn(p, n) opcional.
  geometry(groups, { flat = false, uvFn = null, flip = false } = {}) {
    const gs = Array.isArray(groups) ? groups : [groups], pos = [], nor = [], uv = [];
    const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), fn = new THREE.Vector3();
    for (const f of this.F) if (gs.includes(f.g)) {
      const idx = flip ? [f.v[0], f.v[2], f.v[1]] : f.v;
      const [a, b, c] = idx.map(i => this.P[i]);
      fn.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a)).normalize();
      for (const i of idx) {
        const p = this.P[i]; pos.push(p.x, p.y, p.z);
        const n = flat || f.g.startsWith('wall') ? fn : (this.N[i].dot(fn) > 0.2 ? this.N[i] : fn);
        nor.push(n.x, n.y, n.z);
        if (uvFn) uv.push(...uvFn(p, fn));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    if (uvFn) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return g;
  }
}

// Punto dentro de polígono 2D.
export function inPoly(x, y, poly) {
  let ins = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
// Curva suave por puntos (Catmull-Rom) como polígono.
export function smoothPoly(pts, closed = true, n = 12) {
  const v = pts.map(([a, b]) => new THREE.Vector2(a, b));
  const c = new THREE.SplineCurve(closed ? [...v, v[0]] : v);
  return c.getPoints(pts.length * n).map(p => [p.x, p.y]);
}
// Interpolación lineal en una lista [[z, y], ...] ordenada por z.
export function lerpZ(pts, z) {
  const s = [...pts].sort((a, b) => a[0] - b[0]);
  if (z <= s[0][0]) return s[0][1];
  for (let i = 0; i < s.length - 1; i++) if (z <= s[i + 1][0]) { const t = (z - s[i][0]) / (s[i + 1][0] - s[i][0]); return s[i][1] + (s[i + 1][1] - s[i][1]) * t; }
  return s[s.length - 1][1];
}
