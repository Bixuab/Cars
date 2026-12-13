// Carrocería por código a partir de un diseño (designs.js).
// Técnica: silueta lateral con pasos de rueda -> extrusión a lo ancho con biselado -> deformación
// (morro y cola redondeados en planta, laterales que se cierran arriba, aletas) -> normales suaves.
// Se hace por piezas para que el capó se abra y se vea el motor: trasera+habitáculo, aletas, morro, capó.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const WHEEL_Y = -0.25;
const CAN = { z0: -2.5, z1: 2.5, y0: -0.55, y1: 0.95, px: 200 }; // lienzo de los laterales (px por metro)

// ---------- Perfil ----------
function sampleCurve(pts, n) {
  const c = new THREE.CatmullRomCurve3(pts.map(([z, y]) => new THREE.Vector3(z, y, 0)), false, 'centripetal');
  return c.getPoints(n).map(v => [v.x, v.y]);
}

export function profile(d) {
  const R = d.archR, sill = d.sill;
  const top = sampleCurve([d.nose.lip, d.nose.tip, d.nose.top, ...d.hood, ...d.belt, ...d.deck, d.tail.top, d.tail.mid, d.tail.low], 140);
  const arch = zc => {
    const a = Math.asin((sill - WHEEL_Y) / R), pts = [];
    for (let i = 0; i <= 20; i++) { const t = Math.PI - a + (a - (Math.PI - a)) * i / 20; pts.push([zc + R * Math.cos(t), WHEEL_Y + R * Math.sin(t)]); }
    return pts;
  };
  const [zf, zr] = d.wheels.z;
  // Contorno cerrado: fondo de atrás hacia delante (con pasos de rueda), luego el perfil superior de delante hacia atrás.
  const bottom = [[d.tail.low[0] + 0.06, sill], ...arch(zr), ...arch(zf), [d.nose.lip[0] - 0.06, sill]];
  return { outline: [...bottom, ...top], top };
}

// Altura de la línea superior en z (interpolando el perfil).
function topAt(top, z) {
  let best = null;
  for (let i = 0; i < top.length - 1; i++) {
    const [z0, y0] = top[i], [z1, y1] = top[i + 1];
    if ((z - z0) * (z - z1) <= 0 && z0 !== z1) { const y = y0 + (y1 - y0) * (z - z0) / (z1 - z0); if (best === null || y > best) best = y; }
  }
  return best ?? 0;
}

// Recorta un polígono a la franja z0 <= z <= z1 (Sutherland–Hodgman).
function clipZ(poly, z0, z1) {
  const cut = (pts, inside, inter) => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], ia = inside(a), ib = inside(b);
      if (ia) out.push(a);
      if (ia !== ib) out.push(inter(a, b));
    }
    return out;
  };
  const at = zc => (a, b) => { const t = (zc - a[0]) / (b[0] - a[0]); return [zc, a[1] + (b[1] - a[1]) * t]; };
  let p = cut(poly, q => q[0] >= z0, at(z0));
  p = cut(p, q => q[0] <= z1, at(z1));
  return p;
}

// ---------- Deformación ----------
export function widthScale(d, y, z) {
  const zf0 = d.nose.tip[0] - 0.6, zr0 = d.tail.mid[0] + 0.45, belt = d.belt[0][1];
  let s = 1;
  if (z > zf0) s -= 0.17 * ((z - zf0) / 0.6) ** 2;
  if (z < zr0) s -= 0.15 * ((zr0 - z) / 0.45) ** 2;
  if (y > belt - 0.14) s -= 0.06 * Math.min(1, (y - (belt - 0.14)) / 0.14) ** 2;
  if (y < -0.28) s -= 0.05 * Math.min(1, (-0.28 - y) / 0.14);
  if (d.flare) for (const zw of d.wheels.z) s += d.flare * Math.exp(-(((z - zw) / 0.5) ** 2)) * (y < belt - 0.05 ? 1 : 0.4);
  return s;
}

// Extruye un contorno (z,y) entre x0 y x1, deforma y suaviza.
function extrudeSide(d, poly, x0, x1, { bevel = 0.06, deform = true } = {}) {
  const shape = new THREE.Shape(poly.map(([z, y]) => new THREE.Vector2(z, y)));
  const depth = Math.max(0.01, x1 - x0 - 2 * bevel);
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 4 });
  g.translate(0, 0, -x1 + bevel);   // z de extrusión -> x del coche (tras girar): x en [x0, x1]
  g.rotateY(-Math.PI / 2);
  if (deform) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * widthScale(d, p.getY(i), p.getZ(i)));
  }
  return toCreasedNormals(g, 0.75);
}

// ---------- Texturas de los laterales (juntas de puertas, maneta, faldón, franja) ----------
function sideTexture(d, color, kind) {
  const W = (CAN.z1 - CAN.z0) * CAN.px, H = (CAN.y1 - CAN.y0) * CAN.px;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const P = (z, y) => [(z - CAN.z0) * CAN.px, (CAN.y1 - y) * CAN.px];
  const paint = '#' + new THREE.Color(color).getHexString();
  x.fillStyle = paint; x.fillRect(0, 0, W, H);
  const line = (pts, w = 2, col = 'rgba(0,0,0,0.75)') => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo : x.moveTo).call(x, ...P(...p))); x.stroke(); };
  const belt = d.belt[0][1];
  if (kind === 'body') {
    // Puerta: borde delantero, trasero y junta inferior.
    const df = d.cabin.wsBase[0] - 0.08, dr = d.cabin.bPillar - 0.06;
    line([[df, d.sill + 0.08], [df, belt + 0.02]]);
    line([[dr, d.sill + 0.08], [dr + 0.04, belt + 0.02]]);
    line([[df, d.sill + 0.08], [dr, d.sill + 0.08]], 2);
    // Maneta.
    x.fillStyle = 'rgba(0,0,0,0.55)'; const [hx, hy] = P(dr + 0.18, belt - 0.07); x.fillRect(hx, hy, 0.16 * CAN.px, 0.03 * CAN.px);
    // Tapa de combustible (aleta trasera).
    const [fx, fy] = P(d.wheels.z[1] + 0.25, belt - 0.05); x.strokeStyle = 'rgba(0,0,0,0.6)'; x.lineWidth = 2; x.strokeRect(fx, fy, 0.14 * CAN.px, 0.12 * CAN.px);
    // Faldón negro mate.
    x.fillStyle = '#121216'; const [sx, sy] = P(CAN.z0, d.sill + 0.06); x.fillRect(sx, sy, W, 0.2 * CAN.px);
    // Moldura de la ventanilla.
    x.fillStyle = '#18181c'; const [bx, by] = P(CAN.z0, belt + 0.05); x.fillRect(bx, by, W, 0.035 * CAN.px);
  }
  if (kind === 'fender') {
    // Intermitente lateral.
    x.fillStyle = '#ff9a2a'; const [ix, iy] = P(d.wheels.z[0] + 0.55, -0.02); x.fillRect(ix, iy, 0.08 * CAN.px, 0.035 * CAN.px);
    x.fillStyle = '#121216'; const [sx, sy] = P(CAN.z0, d.sill + 0.06); x.fillRect(sx, sy, W, 0.2 * CAN.px);
  }
  if (d.stripe) { x.fillStyle = '#' + new THREE.Color(d.stripe).getHexString(); const [a, b] = P(CAN.z0, belt - 0.12); x.fillRect(a, b, W, 0.05 * CAN.px); const [a2, b2] = P(CAN.z0, belt - 0.19); x.fillRect(a2, b2, W, 0.018 * CAN.px); }
  // Número de dorsal inventado en el Hoshi (toque de rally), solo carrocería.
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.repeat.set(1 / (CAN.z1 - CAN.z0), 1 / (CAN.y1 - CAN.y0)); t.offset.set(-CAN.z0 / (CAN.z1 - CAN.z0), -CAN.y0 / (CAN.y1 - CAN.y0));
  return t;
}

// Lateral de la cabina: ventanillas oscuras, marcos y pilar B del color de la carrocería.
function cabinTexture(d, color, outline) {
  const W = (CAN.z1 - CAN.z0) * CAN.px, H = (CAN.y1 - CAN.y0) * CAN.px;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  const P = (z, y) => [(z - CAN.z0) * CAN.px, (CAN.y1 - y) * CAN.px];
  const paint = '#' + new THREE.Color(color).getHexString();
  x.fillStyle = paint; x.fillRect(0, 0, W, H);
  x.beginPath(); outline.forEach((p, i) => (i ? x.lineTo : x.moveTo).call(x, ...P(...p))); x.closePath();
  x.save(); x.clip();
  const g = x.createLinearGradient(0, P(0, d.cabin.wsTop[1])[1], 0, P(0, d.belt[0][1])[1]);
  g.addColorStop(0, '#2a3550'); g.addColorStop(0.5, '#0c1020'); g.addColorStop(1, '#06070c');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // Reflejo en diagonal.
  x.fillStyle = 'rgba(160,200,255,0.12)'; x.beginPath();
  const [rx, ry] = P(d.cabin.wsBase[0] - 0.4, d.cabin.wsTop[1]);
  x.moveTo(rx, ry); x.lineTo(rx + 40, ry); x.lineTo(rx - 30, ry + 120); x.lineTo(rx - 70, ry + 120); x.fill();
  x.restore();
  x.strokeStyle = '#0b0b0e'; x.lineWidth = 0.05 * CAN.px * 2; x.lineJoin = 'round';
  x.beginPath(); outline.forEach((p, i) => (i ? x.lineTo : x.moveTo).call(x, ...P(...p))); x.closePath(); x.stroke();
  // Pilar B negro (aspecto de cristal continuo) y parte baja.
  x.fillStyle = '#0b0b0e'; const [bx] = P(d.cabin.bPillar, 0); x.fillRect(bx - 0.04 * CAN.px, 0, 0.08 * CAN.px, H);
  x.fillStyle = paint; const [, by] = P(0, d.belt[0][1] + 0.03); x.fillRect(0, by, W, H);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.repeat.set(1 / (CAN.z1 - CAN.z0), 1 / (CAN.y1 - CAN.y0)); t.offset.set(-CAN.z0 / (CAN.z1 - CAN.z0), -CAN.y0 / (CAN.y1 - CAN.y0));
  return t;
}

export function paintMaterial(color, env, map = null) {
  return new THREE.MeshPhysicalMaterial({
    color: map ? 0xffffff : color, map, metalness: 0.35, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.08,
    envMap: env, envMapIntensity: 0.8,
  });
}

// ---------- Construcción ----------
export function buildBody(d, color, env) {
  const exterior = new THREE.Group(), cabin = new THREE.Group();
  const hw = d.width / 2, fw = 0.3, cut = d.cabin.wsBase[0] - 0.07;
  const { outline, top } = profile(d);
  const sideMap = sideTexture(d, color, 'body'), fenderMap = sideTexture(d, color, 'fender');
  const paint = paintMaterial(color, env);
  const mats = { paint, sideBody: paintMaterial(color, env, sideMap), sideFender: paintMaterial(color, env, fenderMap) };
  const mesh = (g, m, parent = exterior) => { const o = new THREE.Mesh(g, m); parent.add(o); return o; };

  // Trasera + habitáculo (ancho completo) y aletas delanteras (solo los bordes: el centro es el vano motor).
  // El habitáculo va hueco: maletero macizo detrás de los asientos y laterales finos (puertas) a los lados.
  const cabBack = d.cabin.bPillar - 0.5, door = 0.14;
  mesh(extrudeSide(d, clipZ(outline, -9, cabBack), -hw, hw), [mats.sideBody, paint]);
  const mid = clipZ(outline, cabBack - 0.03, cut);
  mesh(extrudeSide(d, mid, hw - door, hw), [mats.sideBody, paint]);
  mesh(extrudeSide(d, mid, -hw, -hw + door), [mats.sideBody, paint]);
  const front = clipZ(outline, cut - 0.04, 9);
  mesh(extrudeSide(d, front, hw - fw, hw), [mats.sideFender, paint]);
  mesh(extrudeSide(d, front, -hw, -hw + fw), [mats.sideFender, paint]);
  // Morro (paragolpes) en el centro.
  const hoodFront = d.hood[0][0] - 0.12;
  mesh(extrudeSide(d, clipZ(outline, hoodFront, 9), -hw + fw - 0.03, hw - fw + 0.03), [paint, paint]);

  // Capó: lámina fina con bisagra junto al parabrisas.
  const hoodLine = top.filter(([z]) => z >= cut - 0.02 && z <= hoodFront + 0.005);
  hoodLine.sort((a, b) => a[0] - b[0]);
  const hz0 = hoodLine[0][0], hy0 = hoodLine[0][1];
  const shell = [...hoodLine.map(([z, y]) => [z, y + 0.004]), ...hoodLine.slice().reverse().map(([z, y]) => [z, y - 0.03])];
  const hood = new THREE.Group(); hood.position.set(0, hy0, hz0); exterior.add(hood);
  const hoodGeo = extrudeSide(d, shell, -hw + fw - 0.02, hw - fw + 0.02, { bevel: 0.012 }).translate(0, -hy0, -hz0);
  mesh(hoodGeo, paint, hood);
  if (d.hoodVent) {
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.025, 0.28), new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.8 }));
    const vz = (hoodFront - hz0) * 0.55; v.position.set(0, topAt(top, hz0 + vz) - hy0 + 0.006, vz);
    v.rotation.x = Math.atan2(topAt(top, hz0 + vz + 0.1) - topAt(top, hz0 + vz - 0.1), 0.2) * -1; hood.add(v);
  }

  // Vano motor y pasos de rueda oscuros (para no ver a través).
  const dark = new THREE.MeshStandardMaterial({ color: 0x0b0b0e, roughness: 0.9 });
  const darkBox = (w, h, dd, px, py, pz, parent = exterior) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), dark); o.position.set(px, py, pz); parent.add(o); return o; };
  darkBox(2 * (hw - fw) + 0.04, 0.04, hoodFront - cut, 0, -0.2, (hoodFront + cut) / 2);
  darkBox(2 * hw - 0.42, 0.55, d.archR * 2 - 0.04, 0, -0.12, d.wheels.z[1]); // paso de rueda trasero (el delantero lo cierran las paredes del vano)
  // Paredes interiores del vano: siguen la línea del capó por debajo (no asoman por fuera).
  const wallPoly = [[cut, -0.25], ...hoodLine.map(([z, y]) => [z, y - 0.04]), [hoodFront, -0.25]];
  for (const s of [1, -1]) { const x = s * (hw - fw - 0.02); mesh(extrudeSide(d, wallPoly, x - 0.012, x + 0.012, { bevel: 0.004, deform: false }), dark); }
  darkBox(2 * hw - 0.2, 0.03, d.length[0] - d.length[1] - 0.4, 0, d.sill + 0.02, (d.length[0] + d.length[1]) / 2); // bajos
  darkBox(2 * (hw - door), 0.03, cut - cabBack, 0, -0.16, (cut + cabBack) / 2); // suelo del habitáculo
  darkBox(2 * (hw - door), d.belt[0][1] + 0.1, 0.03, 0, (d.belt[0][1] - 0.2) / 2, cut - 0.01); // cortafuegos

  // ---------- Cabina (se oculta en primera persona) ----------
  const C = d.cabin, ybase = C.wsBase[1] - 0.08;
  const roofMid = [(C.wsTop[0] + C.roofEnd[0]) / 2, C.wsTop[1] + 0.025];
  const roofLine = sampleCurve([C.wsTop, roofMid, C.roofEnd], 24);
  const gh = [[C.wsBase[0] + 0.03, ybase], C.wsBase, ...roofLine, C.rear, [C.rear[0] - 0.02, ybase]];
  const ghD = { ...d, flare: 0 };
  const gHalf = y => C.baseW / 2 * (1 - C.tumble * Math.max(0, (y - C.wsBase[1]) / (C.wsTop[1] - C.wsBase[1])));
  const ghGeo = (() => {
    const shape = new THREE.Shape(gh.map(([z, y]) => new THREE.Vector2(z, y)));
    const b = 0.05, g = new THREE.ExtrudeGeometry(shape, { depth: C.baseW - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 3 });
    g.translate(0, 0, -C.baseW / 2 + b); g.rotateY(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * gHalf(y) / (C.baseW / 2) * Math.min(1, widthScale(ghD, ybase, p.getZ(i)) + 0.04)); }
    return toCreasedNormals(g, 0.6);
  })();
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0a0e1a, metalness: 0.1, roughness: 0.05, clearcoat: 1, envMap: env, envMapIntensity: 1.4 });
  const cabSide = paintMaterial(color, env, cabinTexture(d, color, gh.slice(1, -1).map(([z, y]) => [z, Math.max(y, d.belt[0][1] + 0.02)])));
  mesh(ghGeo, [cabSide, glass], cabin);
  // Techo pintado sobre el cristal y montantes.
  const roofPts = roofLine.filter(([z]) => z <= C.wsTop[0] - 0.05 && z >= C.roofEnd[0] + 0.04);
  const roofShell = [...roofPts.map(([z, y]) => [z, y + 0.012]), ...roofPts.slice().reverse().map(([z, y]) => [z, y - 0.03])];
  const rw = gHalf(C.wsTop[1]) * 0.93;
  mesh(extrudeSide(d, roofShell, -rw, rw, { bevel: 0.025, deform: false }), paint, cabin);
  const pillar = (a, b, r = 0.03) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
    const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 3, 8), paint);
    o.position.copy(A).add(B).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    cabin.add(o);
  };
  for (const s of [1, -1]) {
    pillar([s * gHalf(C.wsBase[1]) * 0.97, C.wsBase[1], C.wsBase[0]], [s * gHalf(C.wsTop[1]) * 0.97, C.wsTop[1] + 0.01, C.wsTop[0]]);
    pillar([s * gHalf(C.wsTop[1]) * 0.97, C.roofEnd[1] + 0.01, C.roofEnd[0]], [s * gHalf(C.rear[1]) * 0.97, C.rear[1], C.rear[0]], 0.035);
  }
  // Limpiaparabrisas.
  const blackPlastic = new THREE.MeshStandardMaterial({ color: 0x0c0c0f, roughness: 0.7 });
  for (const s of [0.42, -0.08]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.012, 0.02), blackPlastic); w.position.set(s - 0.17, C.wsBase[1] + 0.03, C.wsBase[0] - 0.08); w.rotation.y = 0.12; exterior.add(w); }

  return { exterior, cabin, hood, hoodLine, mats, top, topAt: z => topAt(top, z), cut, hoodFront, hw, gHalf };
}
