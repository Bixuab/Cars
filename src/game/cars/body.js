// Carrocería por código a partir de un diseño (designs.js).
// Técnica "loft", como en diseño de automoción: el coche se construye con secciones transversales a lo largo
// (cientos de cortes), cada una con bajos, faldón redondeado, costado, hombro, cristales con caída (tumblehome)
// y techo abombado. Las superficies quedan curvas en todas direcciones. Pasos de rueda recortados con labio,
// cristales enrasados con juntas negras, líneas de puertas/capó/maletero en un mapa de detalle.
// Piezas: exterior (carrocería), cabin (cristales y techo: se oculta en 1ª persona) y hood (capó con bisagra).
import * as THREE from 'three';

const WHEEL_Y = -0.25;

// ---------- Perfil ----------
function sampleCurve(pts, n) {
  const c = new THREE.CatmullRomCurve3(pts.map(([z, y]) => new THREE.Vector3(z, y, 0)), false, 'centripetal');
  return c.getPoints(n).map(v => [v.x, v.y]);
}

export function profile(d) {
  const pts = [...(d.front || [d.nose.lip, d.nose.tip, d.nose.top]), ...d.hood, ...d.belt, ...d.deck, ...(d.rear || [d.tail.top, d.tail.mid, d.tail.low])];
  // Tramos entre aristas vivas: curva suave dentro de cada tramo, esquina en las uniones.
  const top = [], corners = [];
  let run = [pts[0]];
  const flush = () => {
    if (run.length < 2) return;
    const len = run.reduce((a, p, i) => i ? a + Math.hypot(p[0] - run[i - 1][0], p[1] - run[i - 1][1]) : 0, 0), n = Math.max(2, Math.ceil(len / 0.012));
    const smp = run.length > 2 ? sampleCurve(run.map(p => [p[0], p[1]]), n) : Array.from({ length: n + 1 }, (_, k) => [run[0][0] + (run[1][0] - run[0][0]) * k / n, run[0][1] + (run[1][1] - run[0][1]) * k / n]);
    if (top.length) smp.shift();
    top.push(...smp);
  };
  for (let i = 1; i < pts.length; i++) {
    run.push(pts[i]);
    if (pts[i][2] === true && i < pts.length - 1) { flush(); corners.push(pts[i][0]); run = [pts[i]]; }
  }
  flush();
  const zs = top.map(p => p[0]);
  const outline = [[Math.min(...zs) + 0.06, d.sill], [Math.max(...zs) - 0.06, d.sill], ...top];
  return { outline, top, corners };
}

// Corte vertical del contorno cerrado en z: [y mínima, y máxima] o null.
function cutY(poly, z) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const [z0, y0] = poly[i], [z1, y1] = poly[(i + 1) % poly.length];
    if ((z - z0) * (z - z1) <= 0 && z0 !== z1) { const y = y0 + (y1 - y0) * (z - z0) / (z1 - z0); lo = Math.min(lo, y); hi = Math.max(hi, y); }
  }
  return hi > lo ? [lo, hi] : null;
}
function topAt(top, z) { const c = cutY([...top, [top[top.length - 1][0], -9], [top[0][0], -9]], z); return c ? c[1] : 0; }
const lerpPts = (pts, z) => { // polilínea [[z,y]] -> y en z (z fuera: extremo)
  const p = pts[0][0] < pts[pts.length - 1][0] ? pts : pts.slice().reverse();
  if (z <= p[0][0]) return p[0][1];
  for (let i = 0; i < p.length - 1; i++) if (z <= p[i + 1][0]) return p[i][1] + (p[i + 1][1] - p[i][1]) * (z - p[i][0]) / (p[i + 1][0] - p[i][0] || 1);
  return p[p.length - 1][1];
};

// ---------- Anchos ----------
// Medio ancho de la carrocería (planta) en altura y y posición z (proporción de hw).
export function widthScale(d, y, z) {
  const zf0 = d.nose.tip[0] - 0.55, zr0 = d.tail.mid[0] + 0.45, belt = d.belt[0][1];
  let s = 1;
  if (z > zf0) s -= 0.1 * ((z - zf0) / 0.55) ** 2;
  if (z < zr0) s -= 0.08 * ((zr0 - z) / 0.45) ** 2;
  if (y > belt - 0.16) s -= 0.07 * Math.min(1, (y - (belt - 0.16)) / 0.16) ** 1.5;   // el costado se cierra hacia el hombro
  if (y < -0.12) s -= 0.07 * Math.min(1, (-0.12 - y) / 0.3) ** 1.7;                 // y por abajo (faldón)
  if (d.flare) for (const zw of d.wheels.z) s += d.flare * Math.exp(-(((z - zw) / 0.55) ** 2)) * (y < belt - 0.05 ? 1 : 0.4);
  return s;
}

export function paintMaterial(color, env, map = null) {
  return new THREE.MeshPhysicalMaterial({
    color, map, metalness: 0.3, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.05,
    envMap: env, envMapIntensity: 0.9,
  });
}

// ---------- Mapa de detalle: juntas de puertas, capó, maletero, faldón, tapón de gasolina ----------
// Proyección por caras: lateral (u=z, v=y), superior (u=z, v=x) y resto (blanco).
const ATL = { z0: -2.6, z1: 2.6, y0: -0.65, y1: 1.05, x0: -1.1, x1: 1.1, W: 2048, H: 2048 };
// Zonas del mapa (filas, fracción de alto): lateral, planta, frontal (mitad izq.) y trasera (mitad der.).
const REG = { side: [0, 0.36], top: [0.38, 0.70], fr: [0.72, 0.98] };
function atlasMaps() {
  const fz = z => (z - ATL.z0) / (ATL.z1 - ATL.z0), fy = y => (y - ATL.y0) / (ATL.y1 - ATL.y0), fx = x => (x - ATL.x0) / (ATL.x1 - ATL.x0);
  return {
    S: (z, y) => [fz(z) * ATL.W, (1 - fy(y)) * REG.side[1] * ATL.H],
    T: (z, x) => [fz(z) * ATL.W, (REG.top[0] + fx(x) * (REG.top[1] - REG.top[0])) * ATL.H],
    F: (x, y) => [fx(x) * 0.5 * ATL.W, (REG.fr[0] + (1 - fy(y)) * (REG.fr[1] - REG.fr[0])) * ATL.H],
    B: (x, y) => [(0.5 + fx(x) * 0.5) * ATL.W, (REG.fr[0] + (1 - fy(y)) * (REG.fr[1] - REG.fr[0])) * ATL.H],
  };
}
const MAPS = atlasMaps();
function detailMap(d, info) { // el color de la pintura va en el mapa (los detalles no se tiñen)
  const c = document.createElement('canvas'); c.width = ATL.W; c.height = ATL.H;
  const x = c.getContext('2d');
  x.fillStyle = '#' + new THREE.Color(info.color).getHexString(); x.fillRect(0, 0, ATL.W, ATL.H);
  const SW = ATL.W, SH = ATL.H * REG.side[1];
  const { S, T, F, B } = atlasMaps();
  const em = document.createElement('canvas'); em.width = ATL.W; em.height = ATL.H;
  const ex = em.getContext('2d'); ex.fillStyle = '#000'; ex.fillRect(0, 0, ATL.W, ATL.H);
  const gap = 'rgba(10,10,14,0.85)';
  const line = (P, pts, w) => { x.strokeStyle = gap; x.lineWidth = w; x.lineJoin = 'round'; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo : x.moveTo).call(x, ...P(...p))); x.stroke(); };
  const { belt, sill, df, dr, cut, hoodFront, hwHood, zt, zr } = info; void zt;
  const beltAt = z => lerpPts(d.belt, z);
  // Puerta (con esquina superior trasera siguiendo la cintura).
  line(S, [[df, sill + 0.07], [df, beltAt(df) + 0.005]], 3);
  line(S, [[dr, sill + 0.07], [dr + 0.03, beltAt(dr) + 0.005]], 3);
  line(S, [[df, sill + 0.07], [dr, sill + 0.07]], 2);
  // Paragolpes delantero/trasero (junta con la aleta).
  line(S, [[zt - 0.42, -0.42], [zt - 0.4, -0.12], [zt - 0.3, 0.02]], 2);
  line(S, [[zr + 0.42, -0.42], [zr + 0.4, -0.08], [zr + 0.32, 0.06]], 2);
  // Maneta y cerradura.
  x.fillStyle = 'rgba(15,15,20,0.8)'; { const [a, b] = S(dr + 0.2, beltAt(dr) - 0.075); x.fillRect(a, b, 0.17 / 5.2 * SW, 0.028 / 1.7 * SH); }
  { const [a, b] = S(dr + 0.205, beltAt(dr) - 0.07); x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(a, b, 0.16 / 5.2 * SW, 0.006 / 1.7 * SH); }
  // Tapón de gasolina.
  { const [a, b] = S(d.wheels.z[1] + 0.3, beltAt(d.wheels.z[1]) - 0.06); x.strokeStyle = gap; x.lineWidth = 2; x.strokeRect(a, b, 0.13 / 5.2 * SW, 0.11 / 1.7 * SH); }
  // Moldura del faldón (más oscura, como plástico).
  { const g = x.createLinearGradient(0, S(0, sill + 0.09)[1], 0, S(0, sill - 0.1)[1]); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.15, 'rgba(25,25,30,0.9)'); g.addColorStop(1, 'rgba(25,25,30,0.95)');
    const [a, b] = S(ATL.z0, sill + 0.09); x.fillStyle = g; x.fillRect(a, b, SW, 0.2 / 1.7 * SH); }
  if (d.stripe) { x.fillStyle = '#' + new THREE.Color(d.stripe).getHexString(); for (const [dy, h] of [[0.13, 0.045], [0.19, 0.015]]) { const [a, b] = S(ATL.z0, belt - dy); x.fillRect(a, b, SW, h / 1.7 * SH); } }
  // Arriba: capó y maletero.
  line(T, [[cut, -hwHood], [cut, hwHood]], 3);
  line(T, [[hoodFront, -hwHood], [hoodFront, hwHood]], 3);
  line(T, [[cut, hwHood], [hoodFront, hwHood]], 3); line(T, [[cut, -hwHood], [hoodFront, -hwHood]], 3);
  if (!d.cabin.hatch) {
    const t0 = d.cabin.rear[0] - 0.05, t1 = zr - 0.1, tw = hwHood + 0.02;
    line(T, [[t0, -tw], [t0, tw]], 5); line(T, [[t0, tw], [t1, tw]], 5); line(T, [[t0, -tw], [t1, -tw]], 5);
    line(S, [[t0, belt + 0.06], [t1, belt + 0.06]], 0); // (la junta lateral la marca la arista del maletero)
  }
  // Cristales (negro brillante: con el barniz de la pintura reflejan como vidrio) y juntas.
  const glassFill = (P, poly, y0, y1) => {
    const g = x.createLinearGradient(0, P(0, y1)[1], 0, P(0, y0)[1]);
    g.addColorStop(0, '#1d2433'); g.addColorStop(0.45, '#07090e'); g.addColorStop(1, '#030406');
    x.beginPath(); poly.forEach((p, i) => (i ? x.lineTo : x.moveTo).call(x, ...P(...p))); x.closePath();
    x.fillStyle = '#0a0a0c'; x.lineWidth = 7; x.strokeStyle = '#0a0a0c'; x.stroke(); x.fill();
    x.save(); x.clip(); x.fillStyle = g; const [a] = P(ATL.z0, 0); x.fillRect(a, 0, ATL.W, ATL.H); x.restore();
  };
  const { side, ws, bk, bPillar, yR } = info.windows;
  glassFill(S, side, belt, yR);
  // Pilar B negro mate.
  x.fillStyle = '#0c0c0f'; { const [a] = S(bPillar - 0.045, 0); const [a2] = S(bPillar + 0.045, 0); const [, b0] = S(0, yR + 0.02); const [, b1] = S(0, belt); x.fillRect(a, b0, a2 - a, b1 - b0); }
  if (ws) glassFill(T, ws, -1, 1);
  if (bk) glassFill(T, bk, -1, 1);
  decals(d, info, x, ex);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const e = new THREE.CanvasTexture(em); e.colorSpace = THREE.SRGBColorSpace;
  return { map: t, emissive: e };
}

// ---------- Frontal y trasera dibujados sobre la chapa: tomas de aire, rejillas, pilotos, hueco de matrícula ----------
function decals(d, info, x, ex) {
  const { S, F, B } = MAPS, hw = info.hw;
  const rr = (P, x0, y0, x1, y1, r, fill, ctx = x) => { // rectángulo redondeado en coordenadas del coche
    const [a, b] = P(x0, y1), [a2, b2] = P(x1, y0), w = a2 - a, h = b2 - b, R = Math.min(r * (Math.abs(w) / Math.abs(x1 - x0)), Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath(); ctx.roundRect(Math.min(a, a2), Math.min(b, b2), Math.abs(w), Math.abs(h), R); ctx.fillStyle = fill; ctx.fill();
  };
  const slats = (P, x0, y0, x1, y1, n, col = 'rgba(70,70,80,0.9)', vertical = false) => {
    for (let i = 1; i < n; i++) {
      if (vertical) { const xx = x0 + (x1 - x0) * i / n; const [a, b] = P(xx, y1), [, b2] = P(xx, y0); x.fillStyle = col; x.fillRect(a - 1.5, b, 3, b2 - b); }
      else { const yy = y0 + (y1 - y0) * i / n; const [a, b] = P(x0, yy), [a2] = P(x1, yy); x.fillStyle = col; x.fillRect(Math.min(a, a2), b - 1.5, Math.abs(a2 - a), 3); }
    }
  };
  const mesh = (P, x0, y0, x1, y1) => { // rejilla de panal
    rr(P, x0, y0, x1, y1, 0.03, '#08080a');
    const [a, b] = P(x0, y1), [a2, b2] = P(x1, y0);
    x.save(); x.beginPath(); x.rect(Math.min(a, a2), b, Math.abs(a2 - a), b2 - b); x.clip();
    x.strokeStyle = 'rgba(60,62,70,0.9)'; x.lineWidth = 2;
    for (let i = Math.min(a, a2) - 400; i < Math.max(a, a2) + 400; i += 9) { x.beginPath(); x.moveTo(i, b); x.lineTo(i + (b2 - b), b2); x.stroke(); x.beginPath(); x.moveTo(i, b2); x.lineTo(i + (b2 - b), b); x.stroke(); }
    x.restore();
  };
  const lens = (P, x0, y0, x1, y1, r, col, glow, ctx2 = ex) => {
    rr(P, x0 - 0.008, y0 - 0.008, x1 + 0.008, y1 + 0.008, r, '#111114');
    const [a, b] = P(x0, y1), [a2, b2] = P(x1, y0);
    const g = x.createLinearGradient(0, b, 0, b2); g.addColorStop(0, col[0]); g.addColorStop(0.5, col[1]); g.addColorStop(1, col[2]);
    rr(P, x0, y0, x1, y1, r, g);
    // Nervios horizontales del cristal.
    x.save(); x.globalAlpha = 0.25; slats(P, x0, y0, x1, y1, 5, '#000'); x.restore();
    if (glow) rr(P, x0, y0, x1, y1, r, glow, ctx2);
  };
  const red = ['#ff5060', '#c0101c', '#6a0008'], amberC = ['#ffc070', '#ff8a10', '#a04800'], clear = ['#f4f6fa', '#b8bec8', '#6a7078'];
  const smoke = ['#4a1418', '#22080a', '#100406'];
  const ty = d.tail.top[1] - 0.085, fy = d.nose.tip[1];
  // --- Trasera ---
  rr(B, -0.19, -0.18, 0.19, 0.0, 0.02, 'rgba(0,0,0,0.25)');                         // hueco de matrícula
  rr(B, -hw, d.tail.low[1] - 0.05, hw, d.tail.low[1] + 0.1, 0.02, '#141418');         // difusor / parte baja negra
  slats(B, -hw * 0.6, d.tail.low[1] - 0.04, hw * 0.6, d.tail.low[1] + 0.09, 6, 'rgba(60,60,70,0.9)', true);
  if (d.taillights === 'bar') {
    rr(B, -hw * 0.95, ty - 0.055, hw * 0.95, ty + 0.055, 0.02, '#0d0d10');
    for (const s of [1, -1]) { lens(B, s > 0 ? hw * 0.36 : -hw * 0.93, ty - 0.045, s > 0 ? hw * 0.93 : -hw * 0.36, ty + 0.045, 0.015, red, '#ff1020');
      lens(B, s * hw * 0.22 - 0.06, ty - 0.04, s * hw * 0.22 + 0.06, ty + 0.04, 0.01, clear, null); }
    lens(B, -hw * 0.14, ty - 0.035, hw * 0.14, ty + 0.035, 0.01, smoke, null);
    // Esquina: el piloto envuelve el lateral.
    for (const [z0, z1] of [[info.zr, info.zr + 0.16]]) { const [a, b] = S(z0, ty + 0.045), [a2, b2] = S(z1, ty - 0.045); x.fillStyle = '#b0101c'; x.beginPath(); x.roundRect(a, b, a2 - a, b2 - b, 6); x.fill(); ex.fillStyle = '#ff1020'; ex.fillRect(a, b, a2 - a, b2 - b); }
  } else if (d.taillights === 'quadBar') {
    rr(B, -hw * 0.9, ty - 0.06, hw * 0.9, ty + 0.06, 0.02, '#0d0d10');
    for (const s of [1, -1]) for (const [k0, k1] of [[0.62, 0.88], [0.34, 0.6]]) lens(B, s > 0 ? hw * k0 : -hw * k1, ty - 0.048, s > 0 ? hw * k1 : -hw * k0, ty + 0.048, 0.02, red, '#ff1020');
    lens(B, -hw * 0.3, ty - 0.03, hw * 0.3, ty + 0.03, 0.01, smoke, null);
  } else {
    for (const s of [1, -1]) { lens(B, s > 0 ? hw * 0.7 : -hw * 0.9, ty - 0.22, s > 0 ? hw * 0.9 : -hw * 0.7, ty + 0.05, 0.02, red, '#ff1020');
      lens(B, s > 0 ? hw * 0.72 : -hw * 0.88, ty - 0.28, s > 0 ? hw * 0.88 : -hw * 0.72, ty - 0.23, 0.01, amberC, null); }
  }
  // --- Frontal ---
  if (d.headlights === 'popup') {
    mesh(F, -hw * 0.6, -0.36, hw * 0.6, -0.2);                                              // toma inferior
    rr(F, -hw * 0.4, fy + 0.02, hw * 0.4, fy + 0.05, 0.01, '#0a0a0c');                       // ranura
    for (const s of [1, -1]) { lens(F, s > 0 ? hw * 0.62 : -hw * 0.8, -0.3, s > 0 ? hw * 0.8 : -hw * 0.62, -0.23, 0.01, clear, null);
      lens(F, s > 0 ? hw * 0.5 : -hw * 0.82, fy - 0.03, s > 0 ? hw * 0.82 : -hw * 0.5, fy + 0.005, 0.01, amberC, null); }
  } else if (d.headlights === 'slim') {
    mesh(F, -hw * 0.38, fy + 0.03, hw * 0.38, fy + 0.11);                                    // rejilla
    mesh(F, -hw * 0.66, -0.36, hw * 0.66, -0.17);                                             // toma inferior grande
    for (const s of [1, -1]) { rr(F, s > 0 ? hw * 0.42 : -hw * 0.86, fy + 0.02, s > 0 ? hw * 0.86 : -hw * 0.42, fy + 0.12, 0.02, '#16181e');
      lens(F, s > 0 ? hw * 0.72 : -hw * 0.86, -0.3, s > 0 ? hw * 0.86 : -hw * 0.72, -0.22, 0.01, clear, null); }
  } else {
    rr(F, -hw * 0.42, fy + 0.0, hw * 0.42, fy + 0.13, 0.03, '#0d0d10'); slats(F, -hw * 0.42, fy, hw * 0.42, fy + 0.13, 4);
    mesh(F, -hw * 0.5, -0.34, hw * 0.5, -0.2);
  }
  rr(F, -0.18, -0.2, 0.18, -0.03, 0.02, 'rgba(0,0,0,0.25)');                               // hueco de matrícula
}
function faceUV(nx, ny, nz, px, py, pz) {
  let q;
  if (Math.abs(nx) > 0.55) q = MAPS.S(pz, py);
  else if (ny > 0.45) q = MAPS.T(pz, px);
  else if (nz > 0.35) q = MAPS.F(px, py);
  else if (nz < -0.35) q = MAPS.B(px, py);
  else return [0.999, 0.001]; // esquina blanca
  return [q[0] / ATL.W, 1 - q[1] / ATL.H];
}

// ---------- Construcción ----------
export function buildBody(d, color, env) {
  const exterior = new THREE.Group(), cabin = new THREE.Group();
  const hw = d.width / 2, fw = 0.28, C = d.cabin;
  const cut = C.wsBase[0] - 0.06, hoodFront = d.hood[0][0] - 0.1;
  const { outline, top, corners } = profile(d);
  const zt = Math.max(...outline.map(p => p[0])), zr = Math.min(...outline.map(p => p[0]));
  const belt = d.belt[0][1];

  // Línea del techo/cristales: base del parabrisas -> techo -> luneta.
  const roofMid = [(C.wsTop[0] + C.roofEnd[0]) / 2, C.wsTop[1] + 0.03];
  const wsMid = [(C.wsBase[0] * 0.45 + C.wsTop[0] * 0.55), (C.wsBase[1] * 0.45 + C.wsTop[1] * 0.55) + 0.025];
  const cabLine = sampleCurve([C.wsBase, wsMid, C.wsTop, roofMid, C.roofEnd, C.rear], 160);
  const cabTop = z => (z > C.wsBase[0] || z < C.rear[0]) ? null : lerpPts(cabLine, z);
  const zWs = y => C.wsBase[0] + (C.wsTop[0] - C.wsBase[0]) * Math.min(1, Math.max(0, (y - C.wsBase[1]) / (C.wsTop[1] - C.wsBase[1])));
  const zBk = y => C.rear[0] + (C.roofEnd[0] - C.rear[0]) * Math.min(1, Math.max(0, (y - C.rear[1]) / (C.roofEnd[1] - C.rear[1])));
  const ghD = { ...d, flare: 0 };
  const gHalf = y => C.baseW / 2 * (1 - C.tumble * Math.max(0, (y - C.wsBase[1]) / (C.wsTop[1] - C.wsBase[1])));
  const G = (y, z) => gHalf(y) * Math.min(1, widthScale(ghD, belt - 0.2, z) + 0.05);
  // Planta de los extremos: curva tipo superelipse (centro casi recto, esquinas redondeadas que envuelven).
  const KE = 0.15;
  const plan = z => {
    const f = Math.min(1, Math.max(0, (z - zr) / KE)) ** (1 / 3) * Math.min(1, Math.max(0, (zt - z) / KE)) ** (1 / 3);
    return hw * (1 - f);
  };
  // Ancho máximo (en el nervio lateral) solo según z; ensanche de aletas aparte.
  const zfW = d.nose.tip[0] - 0.55, zrW = d.tail.mid[0] + 0.45;
  const baseW = z => {
    let s = 1;
    if (z > zfW) s -= 0.07 * ((z - zfW) / 0.55) ** 2;
    if (z < zrW) s -= 0.06 * ((zrW - z) / 0.45) ** 2;
    return Math.max(0.06, hw * s - plan(z));
  };
  // Volumen en planta: aletas abombadas sobre cada rueda (la trasera más, "caderas") y cintura más estrecha en las puertas.
  const FL = d.flare ?? 0;
  const flareAt = z => {
    const [zf, zb] = d.wheels.z;
    const f = (0.034 + FL * hw) * Math.exp(-(((z - zf) / 0.55) ** 2)) + (0.045 + FL * hw) * Math.exp(-(((z - zb) / 0.6) ** 2));
    return f;
  };
  const doorMask = z => { const [zf, zb] = d.wheels.z, a = zf - 0.45, b = zb + 0.5; return z < a && z > b ? Math.sin(Math.PI * (a - z) / (a - b)) : 0; };
  const beltAt = z => lerpPts(d.belt, z);

  // Sección real: bajos planos, faldón con esquina viva, costado inferior abombado hasta el nervio (arista),
  // costado superior que se cierra hacia el hombro, hombro de radio pequeño, aleta/capó con junta y techo.
  function levels(z) {
    const cy = cutY(outline, z); if (!cy) return null;
    const [yb, bt] = cy, h = bt - yb;
    const drop = Math.min(0.022, h * 0.12), r2 = Math.min(0.016, h * 0.08);
    const yRk = yb + Math.min(0.085, h * 0.22);
    const yS = bt - drop - r2;
    const yC = Math.min(Math.max(beltAt(z) - 0.15, yb + h * 0.42), yS - h * 0.18);
    const W = baseW(z) - 0.03, fl = flareAt(z), Wc = W + fl, dm = doorMask(z);
    return { yb, bt, h, drop, r2, yRk, yC, yS, W, fl, Wc, dm };
  }
  function sideX(y, z, L = levels(z)) {
    if (!L) return 0.05;
    const { yb, yRk, yC, yS, Wc, fl, dm } = L;
    // Faldón metido hacia dentro (8 cm), costado inferior abombado con hendidura en las puertas,
    // nervio en el punto más ancho y costado superior que cae con curva hacia el hombro (8-10 cm).
    const xR1 = Wc - 0.085 - fl * 0.6, xR0 = xR1 - 0.045;
    if (y <= yRk) { const t = Math.max(0, (y - yb) / (yRk - yb)); return xR0 + (xR1 - xR0) * Math.sin(t * Math.PI / 2); }
    if (y <= yC) { const t = (y - yRk) / (yC - yRk); return Wc - (0.085 + fl * 0.6) * (1 - t) ** 1.8 - 0.016 * dm * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 2; }
    const t = Math.min(1, (y - yC) / (yS - yC)); return Wc - (0.07 + 0.85 * fl) * t ** 1.5;
  }
  const X = (y, z) => Math.max(0.05, sideX(y, z));

  // Cortes a lo largo: cada 2 cm (más densos en los extremos).
  const zs = [];
  for (let z = zr + 0.0015; z < zt - 0.0015; z += 0.02) zs.push(z);
  for (const e of [zr, zt]) for (const dz of [0.003, 0.006, 0.01, 0.015]) zs.push(e === zr ? e + dz : e - dz);
  for (const z of [cut, cut - 0.012, hoodFront, hoodFront + 0.012, C.wsBase[0] + 0.004]) zs.push(z);
  for (let z = zr + 0.004; z < zr + 0.12; z += 0.006) zs.push(z);
  for (let z = zt - 0.004; z > zt - 0.12; z -= 0.006) zs.push(z);
  for (const zc of corners) for (const dz of [0, -0.003, 0.003]) zs.push(zc + dz);
  zs.sort((a, b) => a - b);

  // Mitad derecha del anillo (de abajo en el centro a arriba en el centro); misma cantidad de puntos siempre.
  const N = { b: 4, r: 6, s: 14, k: 10, h: 6, g: 13, c: 20 };
  const TAGS = [];
  for (const [k, n] of Object.entries(N)) for (let i = 0; i < n; i++) TAGS.push(k);
  TAGS.push('c'); // centro de arriba
  const first = k => TAGS.indexOf(k);
  // Aristas vivas (normal partida): faldón, nervio lateral, hombro→techo, junta capó/aleta o marco del cristal.
  const CREASE = new Set([first('s'), first('k'), first('c'), first('g') + 2]);
  const xFend = hw - fw;
  function section(z) {
    const L = levels(z); if (!L) return null;
    const { yb, bt, h, drop, r2, yRk, yC, yS } = L;
    const cab = cabTop(z), gh = cab !== null && cab > bt + 0.004;
    const yt = gh ? cab : bt;
    const P = [];
    const xR0 = sideX(yb, z, L), rc = Math.min(0.022, (yRk - yb) * 0.4), xBot = Math.max(0.03, xR0 - rc);
    for (let i = 0; i < N.b; i++) P.push([xBot * i / N.b, yb]);
    for (let i = 0; i < N.r; i++) {
      if (i < 3) { const a = (i / 3) * Math.PI / 2; P.push([xBot + rc * Math.sin(a), yb + rc * (1 - Math.cos(a))]); }
      else { const t = (i - 2) / 4, y = yb + rc + (yRk - yb - rc) * t; P.push([sideX(y, z, L), y]); }
    }
    for (let i = 0; i < N.s; i++) { const y = yRk + (yC - yRk) * i / N.s; P.push([sideX(y, z, L), y]); }
    for (let i = 0; i < N.k; i++) { const y = yC + (yS - yC) * i / N.k; P.push([sideX(y, z, L), y]); }
    const xU = sideX(yS, z, L);
    for (let i = 0; i < N.h; i++) { const a = (i / N.h) * Math.PI / 2; P.push([xU - r2 + r2 * Math.cos(a), yS + r2 * Math.sin(a)]); }
    const xe0 = xU - r2, yEdge = yS + r2;
    if (gh) {
      const gb = Math.min(G(bt + 0.01, z), xe0 - 0.02);
      P.push([xe0, yEdge], [gb + 0.012, bt + 0.004]);                       // moldura de cintura
      const rr = Math.min(0.04, (yt - bt) * 0.3), yE = yt - rr;
      const ng = N.g - 2;
      for (let i = 0; i < ng; i++) { const y = bt + 0.008 + (yE - bt - 0.008) * i / ng; P.push([Math.min(G(y, z), gb), y]); }
      const xe = Math.min(G(yE, z), gb);
      for (let i = 0; i < N.c; i++) {
        const t = i / N.c;
        if (t < 0.34) { const a = (t / 0.34) * Math.PI / 2; P.push([xe - rr * 0.85 * (1 - Math.cos(a)), yE + rr * Math.sin(a) * 0.8]); }
        else { const x0 = xe - rr * 0.85, xx = x0 * (1 - (t - 0.34) / 0.66); P.push([xx, yE + rr * 0.8 + (yt - yE - rr * 0.8) * (1 - (xx / x0) ** 2)]); }
      }
    } else {
      // Cresta de la aleta y junta con el capó/maletero (escalón de 4 mm).
      const xF = Math.min(xFend, xe0 - 0.03), yF = yEdge + Math.min(0.01, h * 0.05);
      for (let i = 0; i < N.g; i++) { const t = i / N.g; P.push([xe0 + (xF + 0.006 - xe0) * t, yEdge + (yF - yEdge) * Math.sin(t * Math.PI / 2)]); }
      const yH = yF - Math.min(0.006, h * 0.03);
      for (let i = 0; i < N.c; i++) { const xx = xF * (1 - i / N.c); P.push([xx, yH + (bt - yH) * (1 - (xx / xF) ** 2)]); }
    }
    P.push([0, yt]);
    return { P, gh, yb, bt, yt };
  }

  const secs = zs.map(z => ({ z, s: section(z) })).filter(o => o.s);
  const CREASE_Z = new Set(); corners.forEach(zc => { const i = secs.findIndex(o => Math.abs(o.z - zc) < 1e-9); if (i > 0 && i < secs.length - 1) CREASE_Z.add(i); });
  const n = TAGS.length, ringN = 2 * n - 2;
  const ringIdx = j => j < n ? j : 2 * n - 2 - j;          // índice en la mitad derecha
  const ringSign = j => j < n ? 1 : -1;
  const verts = secs.map(({ z, s }) => { const out = []; for (let j = 0; j < ringN; j++) { const [xx, y] = s.P[ringIdx(j)]; out.push(new THREE.Vector3(xx * ringSign(j), y, z)); } return out; });

  // Normales suaves desde la malla (vecinos en el anillo y a lo largo).
  const nrm = verts.map((ring, i) => ring.map((v, j) => {
    const a = verts[Math.min(i + 1, verts.length - 1)][j], b = verts[Math.max(i - 1, 0)][j];
    const c = ring[(j + 1) % ringN], e = ring[(j - 1 + ringN) % ringN];
    const tz = a.clone().sub(b), tr = c.clone().sub(e);
    const nn = tr.cross(tz).normalize();
    return nn;
  }));

  // Normal en una arista viva: tangente del anillo solo hacia un lado (side 1: hacia j+1).
  const creaseN = (i, j, side, sideZ) => {
    const ring = verts[i], L = verts.length - 1;
    const tz = CREASE_Z.has(i) ? (sideZ > 0 ? verts[Math.min(i + 1, L)][j].clone().sub(ring[j]) : ring[j].clone().sub(verts[Math.max(i - 1, 0)][j]))
      : verts[Math.min(i + 1, L)][j].clone().sub(verts[Math.max(i - 1, 0)][j]);
    const tr = CREASE.has(ringIdx(j)) ? (side > 0 ? ring[(j + 1) % ringN].clone().sub(ring[j]) : ring[j].clone().sub(ring[(j - 1 + ringN) % ringN]))
      : ring[(j + 1) % ringN].clone().sub(ring[(j - 1 + ringN) % ringN]);
    return tr.cross(tz).normalize();
  };

  // Ventanas: dentro (cristal), banda (junta negra), fuera (chapa).
  const winSide = (y, z) => {
    if (y < belt - 0.005) return 'out';
    const zf = zWs(y) - 0.06, zb = zBk(y) + 0.06, yTop = (cabTop(z) ?? 0) - 0.07;
    const m = Math.min(z - zb, zf - z, yTop - y, y - (lerpPts(d.belt, z) + 0.02));
    if (Math.abs(z - C.bPillar) < 0.045) return 'trim';
    if (m > 0.02) return 'glass';
    if (m > 0) return 'trim';
    return 'out';
  };
  const wheelZ = d.wheels.z, R = d.archR;
  const inArch = (y, z) => wheelZ.some(wz => Math.hypot(z - wz, y - WHEEL_Y) < R);

  // Hueco real de la toma de aire delantera: [medio ancho, y baja, y alta].
  const INTAKE = { popup: [hw * 0.58, -0.33, -0.2], slim: [hw * 0.62, -0.34, -0.17], round: [hw * 0.5, -0.32, -0.2] }[d.headlights] || null;
  const groups = { ext: [], cab: [], hood: [] }; // listas de [a,b,c, material]
  const MAT = { paint: 0, glass: 1, trim: 2, under: 3 };
  for (let i = 0; i < verts.length - 1; i++) {
    const s0 = secs[i].s, s1 = secs[i + 1].s;
    for (let j = 0; j < ringN; j++) {
      const j1 = (j + 1) % ringN;
      const A = verts[i][j], B = verts[i + 1][j], Cc = verts[i + 1][j1], D = verts[i][j1];
      const cx = (A.x + B.x + Cc.x + D.x) / 4, cyy = (A.y + B.y + Cc.y + D.y) / 4, cz = (A.z + B.z + Cc.z + D.z) / 4;
      const tag = TAGS[Math.min(ringIdx(j), ringIdx(j1))];
      const gh = s0.gh && s1.gh;
      let mat = MAT.paint, part = 'ext';
      if (tag === 'b') { const fny = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(D, A)).normalize().y; if (Math.abs(fny) > 0.6) mat = MAT.under; }
      if ((tag === 'r' || tag === 's' || tag === 'k' || tag === 'b') && inArch(cyy, cz) && (tag !== 'b' || Math.abs(cx) > 0.45)) continue; // paso de rueda
      if (INTAKE && cz > zt - 0.3 && Math.abs(cx) < INTAKE[0] && cyy > INTAKE[1] && cyy < INTAKE[2]) { // toma de aire hueca
        const fnz = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(D, A)).normalize().z;
        if (Math.abs(fnz) > 0.5) continue;
      }
      if (gh && (tag === 'g' || tag === 'c' || (tag === 'h' && cyy > s0.bt + 0.002))) {
        part = 'cab';
        const li = Math.min(ringIdx(j), ringIdx(j1));
        if (li === first('g') || li === first('g') + 1) mat = MAT.trim; // moldura de cintura negra
      }
      if (!gh && (tag === 'c' || tag === 'g') && cz > cut && cz < hoodFront && Math.abs(cx) < hw - fw) part = 'hood';
      groups[part].push([[i, j], [i, j1], [i + 1, j1], mat, j, i], [[i, j], [i + 1, j1], [i + 1, j], mat, j, i]);
    }
  }
  // Tapas de los extremos (abanico).
  for (const i of [0, verts.length - 1]) {
    const ctr = verts[i].reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(1 / ringN);
    verts[i].push(ctr); nrm[i].push(new THREE.Vector3(0, 0, i ? 1 : -1));
    for (let j = 0; j < ringN; j++) { const j1 = (j + 1) % ringN; groups.ext.push(i ? [[i, j], [i, j1], [i, ringN], MAT.paint] : [[i, j], [i, ringN], [i, j1], MAT.paint]); }
  }

  // Contornos de los cristales: lateral en (z,y); parabrisas y luneta en planta (z,x).
  const yR = z => (cabTop(z) ?? belt) - 0.075;
  const side = [];
  const zf0 = zWs(belt + 0.02) - 0.07, zb0 = zBk(belt + 0.02) + 0.08;
  for (let k = 0; k <= 30; k++) { const y = belt + 0.02 + (C.wsTop[1] - 0.08 - belt - 0.02) * k / 30; side.push([zWs(y) - 0.07 - 0.02 * k / 30, y]); }
  for (let k = 0; k <= 30; k++) { const z = zWs(C.wsTop[1] - 0.08) - 0.09 + (zBk(C.roofEnd[1] - 0.08) + 0.1 - zWs(C.wsTop[1] - 0.08) + 0.09) * k / 30; side.push([z, Math.min(yR(z), C.wsTop[1] - 0.08)]); }
  for (let k = 30; k >= 0; k--) { const y = belt + 0.02 + (C.roofEnd[1] - 0.08 - belt - 0.02) * k / 30; side.push([zBk(y) + 0.08 + 0.02 * k / 30, y]); }
  side.push([zb0, belt + 0.02], [zf0, belt + 0.02]);
  const plane = (z0, z1, m) => { const a = [], b = []; for (let k = 0; k <= 40; k++) { const z = z0 + (z1 - z0) * k / 40, y = cabTop(z) ?? belt, hx = G(y, z) - m; a.push([z, hx]); b.push([z, -hx]); } return [...a, ...b.reverse()]; };
  const wsPoly = plane(C.wsBase[0] - 0.03, C.wsTop[0] + 0.03, 0.1);
  const bkPoly = C.hatch ? plane(C.roofEnd[0] - 0.03, C.rear[0] + 0.06, 0.11) : plane(C.roofEnd[0] - 0.03, C.rear[0] + 0.04, 0.11);
  const info = { color, windows: { side, ws: wsPoly, bk: bkPoly, bPillar: C.bPillar, yR: C.wsTop[1] - 0.08 }, belt, sill: d.sill, df: C.wsBase[0] - 0.1, dr: C.bPillar - 0.05, cut, hoodFront, hwHood: hw - fw, zt, zr, hw: hw - 0.06 };
  const detail = detailMap(d, info);
  const paint = paintMaterial(color, env);
  const paintD = paintMaterial(0xffffff, env, detail.map); paintD.side = THREE.DoubleSide;
  paintD.emissive = new THREE.Color(0xffffff); paintD.emissiveMap = detail.emissive; paintD.emissiveIntensity = 1.2;
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0b0f18, metalness: 0.2, roughness: 0.03, clearcoat: 1, envMap: env, envMapIntensity: 1.6, side: THREE.DoubleSide });
  const trim = new THREE.MeshStandardMaterial({ color: 0x0a0a0d, roughness: 0.45, metalness: 0.1, side: THREE.DoubleSide });
  const under = new THREE.MeshStandardMaterial({ color: 0x0c0c0f, roughness: 0.95, side: THREE.DoubleSide });
  const mats = { paint, detail: paintD, glass, trim };
  const matList = [paintD, glass, trim, under];

  function geo(list, offset = [0, 0, 0]) {
    list.sort((a, b) => a[3] - b[3]);
    const pos = [], nor = [], uv = [], g = new THREE.BufferGeometry();
    let start = 0, cur = -1, count = 0;
    for (const [a, b, c, m, qj, qi] of list) {
      if (m !== cur) { if (cur >= 0) g.addGroup(start, count, cur); cur = m; start = pos.length / 3; count = 0; }
      const fn = new THREE.Vector3(), pa = verts[a[0]][a[1]], pb = verts[b[0]][b[1]], pc = verts[c[0]][c[1]];
      fn.subVectors(pb, pa).cross(new THREE.Vector3().subVectors(pc, pa)).normalize();
      const cxx = (pa.x + pb.x + pc.x) / 3, cyy = (pa.y + pb.y + pc.y) / 3, czz = (pa.z + pb.z + pc.z) / 3;
      for (const [si, ri] of [a, b, c]) {
        const v = verts[si][ri];
        const nn = qj != null && ri < ringN && (CREASE.has(ringIdx(ri)) || CREASE_Z.has(si)) ? creaseN(si, ri, ri === qj ? 1 : -1, si === qi ? 1 : -1) : nrm[si][ri];
        // Arista viva si la normal suave se aleja mucho de la de la cara (bordes de pasos de rueda, cortes).
        const useN = nn.dot(fn) > 0.5 ? nn : fn;
        pos.push(v.x - offset[0], v.y - offset[1], v.z - offset[2]); nor.push(useN.x, useN.y, useN.z);
        uv.push(...faceUV(fn.x, fn.y, fn.z, v.x, v.y, v.z));
        void cxx; void cyy; void czz;
      }
      count += 3;
    }
    if (cur >= 0) g.addGroup(start, count, cur);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return g;
  }
  // La malla mira hacia fuera según el orden del anillo; si no, se invierte (comprobación con la normal del techo).
  exterior.add(new THREE.Mesh(geo(groups.ext), matList));
  cabin.add(new THREE.Mesh(geo(groups.cab), matList));

  // Capó: bisagra junto al parabrisas.
  const hoodLine = top.filter(([z]) => z >= cut - 0.02 && z <= hoodFront + 0.005).sort((a, b) => a[0] - b[0]);
  const hz0 = cut, hy0 = topAt(top, cut);
  const hood = new THREE.Group(); hood.position.set(0, hy0, hz0); exterior.add(hood);
  const hoodGeo = geo(groups.hood, [0, hy0, hz0]);
  const paintF = paintD.clone(); paintF.side = THREE.FrontSide;
  hood.add(new THREE.Mesh(hoodGeo, [paintF, glass, trim, under]));
  // Aislante negro por dentro del capó.
  hood.add(new THREE.Mesh(hoodGeo, new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.95, side: THREE.BackSide })));
  if (d.hoodVent) {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.025, 0.28), trim);
    const vz = (hoodFront - hz0) * 0.55; v.position.set(0, topAt(top, hz0 + vz) - hy0 + 0.006, vz);
    v.rotation.x = -Math.atan2(topAt(top, hz0 + vz + 0.1) - topAt(top, hz0 + vz - 0.1), 0.2); hood.add(v);
  }

  // Labios de los pasos de rueda y pasos interiores negros.
  const dark = new THREE.MeshStandardMaterial({ color: 0x08080a, roughness: 0.95, side: THREE.DoubleSide });
  for (const wz of wheelZ) for (const s of [1, -1]) {
    const a0 = Math.asin(Math.max(-1, Math.min(1, (d.sill + 0.12 - WHEEL_Y) / R)));
    const pts = [];
    for (let k = 0; k <= 40; k++) { const t = Math.PI - a0 + (2 * a0 - Math.PI) * k / 40; const z = wz + R * Math.cos(t), y = WHEEL_Y + R * Math.sin(t); pts.push(new THREE.Vector3(s * (X(y, z) - 0.012), y, z)); }
    exterior.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.016, 6), paint));
    const xo = X(WHEEL_Y + R * 0.7, wz);
    const liner = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.005, R + 0.005, xo - 0.32, 24, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), dark);
    liner.position.set(s * (0.32 + (xo - 0.32) / 2), WHEEL_Y, wz); exterior.add(liner);
    const cap = new THREE.Mesh(new THREE.CircleGeometry(R + 0.005, 24, 0, Math.PI).rotateY(Math.PI / 2), dark);
    cap.position.set(s * 0.32, WHEEL_Y, wz); exterior.add(cap);
  }

  // Vano motor (del color de la carrocería, como en los coches reales) y habitáculo.
  const darkBox = (w, h, dd, px, py, pz, m = dark) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), m); o.position.set(px, py, pz); exterior.add(o); return o; };
  const bay = paintMaterial(new THREE.Color(color).multiplyScalar(0.8), env); bay.side = THREE.DoubleSide; bay.roughness = 0.5; bay.clearcoat = 0.3;
  darkBox(2 * (hw - fw) + 0.04, 0.04, hoodFront - cut, 0, -0.3, (hoodFront + cut) / 2);
  // Torretas de amortiguador con tornillos.
  for (const s of [1, -1]) {
    const tx = s * (hw - fw - 0.06), tz = wheelZ[0], ty = topAt(top, tz) - 0.14;
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.3, 24), bay); t.position.set(tx, ty - 0.15, tz); exterior.add(t);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 14), new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.5 })); cap.position.set(tx, ty + 0.005, tz); exterior.add(cap);
    for (let k = 0; k < 3; k++) { const a = k * 2.1; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.015, 8), new THREE.MeshStandardMaterial({ color: 0x9a9ca2, metalness: 0.8, roughness: 0.35 })); b.position.set(tx + Math.cos(a) * 0.06, ty + 0.003, tz + Math.sin(a) * 0.06); exterior.add(b); }
  }
  // Rejilla del salpicadero (bajo el parabrisas) con ranuras.
  { const cz0 = cut + 0.05, cy0 = topAt(top, cz0) - 0.03; const cw = 2 * (hw - fw) - 0.04;
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.02, 0.1), trim); cowl.position.set(0, cy0, cz0); cowl.rotation.x = 0.25; exterior.add(cowl);
    for (let k = -6; k <= 6; k++) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.004, 0.07), dark); sl.position.set(k * cw / 14, cy0 + 0.011, cz0); sl.rotation.x = 0.25; exterior.add(sl); } }
  const wallPoly = [[cut, -0.25], ...hoodLine.map(([z, y]) => [z, y - 0.035]), [hoodFront, -0.25]];
  for (const s of [1, -1]) {
    const shape = new THREE.Shape(wallPoly.map(([z, y]) => new THREE.Vector2(z, y)));
    const w = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateY(-Math.PI / 2), bay); w.position.x = s * (hw - fw - 0.01); exterior.add(w);
  }
  // Morro: tapa por delante del vano.
  darkBox(2 * (hw - fw), 0.3, 0.02, 0, -0.1, hoodFront + 0.01, bay);
  darkBox(2 * hw - 0.5, 0.03, cut - C.bPillar + 0.9, 0, -0.17, (cut + C.bPillar - 0.9) / 2); // suelo del habitáculo
  darkBox(2 * hw - 0.3, belt + 0.12, 0.03, 0, (belt - 0.22) / 2, cut - 0.01);              // cortafuegos

  // Limpiaparabrisas.
  for (const s of [0.42, -0.08]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.012, 0.02), trim); w.position.set(s - 0.17, C.wsBase[1] + 0.025, C.wsBase[0] - 0.07); w.rotation.y = 0.12; exterior.add(w); }

  // z de la superficie delantera (front) o trasera en (x, y): para colocar faros, matrículas, escapes.
  const halfAt = (P, y) => { let best = -1; for (let k = 0; k < P.length - 1; k++) { const [x0, y0] = P[k], [x1, y1] = P[k + 1]; if ((y - y0) * (y - y1) <= 0 && y0 !== y1) best = Math.max(best, x0 + (x1 - x0) * (y - y0) / (y1 - y0)); } return best; };
  const surfZ = (xx, y, front = true) => {
    const list = front ? secs.slice().reverse() : secs;
    for (const { z, s: sc } of list) if (halfAt(sc.P, y) >= Math.abs(xx)) return z;
    return front ? zt : zr;
  };
  // y de la superficie de arriba en (x, z) (capó, aletas, maletero): para piezas enrasadas.
  const surfY = (xx, z) => {
    let best = secs[0]; for (const o of secs) if (Math.abs(o.z - z) < Math.abs(best.z - z)) best = o;
    const P = best.s.P, ax = Math.abs(xx);
    for (let k = first('h'); k < P.length - 1; k++) { const [x0, y0] = P[k], [x1, y1] = P[k + 1]; if ((ax - x0) * (ax - x1) <= 0 && x0 !== x1) return y0 + (y1 - y0) * (ax - x0) / (x1 - x0); }
    return best.s.bt;
  };
  return { surfZ, surfY, intake: INTAKE, tailMat: paintD, exterior, cabin, hood, hoodLine, mats, top, topAt: z => topAt(top, z), cut, hoodFront, hw, gHalf, X };
}
