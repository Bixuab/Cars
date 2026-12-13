// Kaze RS: coupé deportivo modelado como superficie suave (cars/surface.js). Diseño inventado: capó largo,
// aletas que sobresalen del capó, cabina retrasada con techo que cae en fastback, caderas traseras anchas.
// Medidas de su clase: 4,50 m de largo, 1,86 m de ancho, 1,30 m de alto, batalla 2,58 m, ruedas 19".
import * as THREE from 'three';
import { controlNet, sampleSurface, Shell, inPoly, smoothPoly, lerpZ } from './surface.js';
import { paintMaterial } from './body.js';

export const GROUND = -0.58, WHEEL_Y = -0.25;

// Filas de control (delante -> atrás). Puntos de media sección: 0 centro abajo, 1 suelo, 2 faldón, 3 bajo,
// 4 ancho máx., 5 hombro, 6 arista superior de aleta / cintura, 7 base del cristal o capó, 8 borde del techo, 9, 10 centro arriba.
// Tercer valor opcional: desplazamiento en z de ese punto.
const nose = k => (x) => -k * Math.pow(Math.abs(x) / 0.9, 2.2);
export const KAZE_ROWS = [
  { z: 2.30, p: [[0, -0.36], [0, -0.38], [0, -0.37], [0, -0.28], [0, -0.14], [0, -0.03], [0, 0.02], [0, 0.035], [0, 0.04], [0, 0.042], [0, 0.045]] },
  { z: 2.29, dz: nose(0.30), p: [[0, -0.40, -0.07], [0.45, -0.41, -0.06], [0.66, -0.40, -0.04], [0.78, -0.30], [0.84, -0.12], [0.83, 0.0], [0.76, 0.06], [0.6, 0.065], [0.4, 0.068], [0.2, 0.07], [0, 0.07]] },
  { z: 2.14, dz: nose(0.16), p: [[0, -0.45], [0.6, -0.45], [0.84, -0.43], [0.9, -0.28], [0.93, -0.08], [0.92, 0.08], [0.85, 0.175], [0.70, 0.14], [0.45, 0.11], [0.2, 0.105], [0, 0.105]] },
  { z: 1.78, p: [[0, -0.46], [0.6, -0.46], [0.86, -0.44], [0.93, -0.25], [0.955, -0.02], [0.95, 0.16], [0.87, 0.26], [0.73, 0.215], [0.45, 0.175], [0.2, 0.168], [0, 0.168]] },
  { z: 1.30, p: [[0, -0.46], [0.6, -0.46], [0.86, -0.44], [0.94, -0.24], [0.965, 0.0], [0.96, 0.18], [0.88, 0.295], [0.74, 0.255], [0.46, 0.22], [0.22, 0.212], [0, 0.212]] },
  { z: 0.86, p: [[0, -0.46], [0.6, -0.46], [0.86, -0.445], [0.925, -0.25], [0.935, 0.0], [0.925, 0.18], [0.86, 0.3], [0.72, 0.28], [0.46, 0.258], [0.23, 0.254], [0, 0.254]] },
  { z: 0.55, p: [[0, -0.46], [0.6, -0.46], [0.86, -0.445], [0.915, -0.25], [0.925, 0.0], [0.91, 0.19], [0.85, 0.305], [0.73, 0.325], [0.54, 0.39], [0.28, 0.405], [0, 0.41]] },
  { z: 0.08, p: [[0, -0.46], [0.6, -0.46], [0.86, -0.445], [0.91, -0.25], [0.92, 0.0], [0.905, 0.2], [0.855, 0.32], [0.74, 0.345], [0.54, 0.645], [0.29, 0.68], [0, 0.685]] },
  { z: -0.40, p: [[0, -0.46], [0.6, -0.46], [0.86, -0.445], [0.91, -0.25], [0.925, 0.0], [0.915, 0.2], [0.87, 0.335], [0.75, 0.37], [0.54, 0.725], [0.29, 0.752], [0, 0.756]] },
  { z: -0.92, p: [[0, -0.46], [0.6, -0.46], [0.87, -0.445], [0.935, -0.25], [0.955, 0.0], [0.95, 0.2], [0.9, 0.35], [0.75, 0.395], [0.5, 0.665], [0.28, 0.692], [0, 0.697]] },
  { z: -1.30, p: [[0, -0.46], [0.6, -0.46], [0.88, -0.445], [0.955, -0.24], [0.975, 0.0], [0.97, 0.2], [0.9, 0.375], [0.68, 0.43], [0.46, 0.5], [0.24, 0.52], [0, 0.525]] },
  { z: -1.74, p: [[0, -0.45], [0.6, -0.45], [0.86, -0.44], [0.93, -0.24], [0.955, 0.0], [0.945, 0.21], [0.87, 0.37], [0.64, 0.405], [0.44, 0.44], [0.22, 0.455], [0, 0.46]] },
  { z: -2.02, dz: nose(0.05), p: [[0, -0.43], [0.55, -0.43], [0.84, -0.42], [0.9, -0.25], [0.92, 0.0], [0.91, 0.2], [0.84, 0.36], [0.64, 0.40], [0.42, 0.41], [0.2, 0.415], [0, 0.415]] },
  { z: -2.13, dz: nose(0.07), p: [[0, -0.42], [0.5, -0.42], [0.83, -0.41], [0.895, -0.25], [0.91, 0.0], [0.9, 0.2], [0.835, 0.37], [0.63, 0.41], [0.42, 0.42], [0.2, 0.425], [0, 0.425]] },
  { z: -2.17, dz: nose(0.08), p: [[0, -0.41], [0.47, -0.41], [0.81, -0.40], [0.885, -0.25], [0.9, 0.0], [0.89, 0.2], [0.825, 0.36], [0.62, 0.40], [0.41, 0.41], [0.2, 0.415], [0, 0.415]] },
  { z: -2.21, dz: nose(0.09), p: [[0, -0.39], [0.44, -0.39], [0.76, -0.38], [0.85, -0.25], [0.865, 0.0], [0.855, 0.18], [0.79, 0.30], [0.6, 0.32], [0.4, 0.325], [0.2, 0.33], [0, 0.33]] },
  { z: -2.24, dz: nose(0.08), p: [[0, -0.35, -0.03], [0.4, -0.36, -0.03], [0.6, -0.35, -0.03], [0.68, -0.24, -0.03], [0.7, -0.02, -0.03], [0.69, 0.16], [0.64, 0.25], [0.5, 0.27], [0.33, 0.275], [0.16, 0.28], [0, 0.28]] },
  { z: -2.25, p: [[0, -0.30, -0.03], [0, -0.31, -0.03], [0, -0.3, -0.03], [0, -0.2, -0.03], [0, -0.02, -0.03], [0, 0.14], [0, 0.22], [0, 0.25], [0, 0.26], [0, 0.26], [0, 0.26]] },
];

// Cintura (base de las ventanillas) y contorno de las ventanillas laterales (vista lateral z, y).
export const KAZE_GLASS = {
  belt: [[0.62, 0.315], [0.0, 0.335], [-0.6, 0.36], [-1.3, 0.4], [-1.6, 0.41], [-1.9, 0.415]],
  side: [[0.47, 0.335], [0.2, 0.5], [-0.08, 0.64], [-0.5, 0.7], [-0.95, 0.64], [-1.25, 0.49], [-1.36, 0.415], [-0.6, 0.365], [0.1, 0.338]],
  wsTop: -0.02, wsBase: 0.64, rearTop: -0.9, rearBase: -1.85,
};

export function buildCoupeBody(d, color, env) {
  const exterior = new THREE.Group(), cabin = new THREE.Group();
  const net = controlNet(KAZE_ROWS);
  const S = new Shell(sampleSurface(net, 0.02));
  // El anillo de control va 0 -> +x -> arriba -> -x: comprobar orientación con el techo (normal hacia +y).
  S.normals();
  { let top = null; for (const f of S.F) if (!top || f.c.y > top.c.y) top = f; if (top.n.y < 0) { for (const f of S.F) f.v = [f.v[0], f.v[2], f.v[1]]; S.normals(); } }

  const G = KAZE_GLASS, beltY = z => lerpZ(G.belt, z);
  const sidePoly = smoothPoly(G.side, true, 10);
  const wz = d.wheels.z, RA = d.archR;

  // ---------- Zonas ----------
  // Pasos de rueda.
  for (const z0 of wz) S.mark('arch', c => Math.abs(c.x) > 0.5 && (c.z - z0) ** 2 + (c.y - WHEEL_Y) ** 2 < RA * RA && c.y < 0.2, 'paint');
  // Invernadero (por encima de la cintura entre parabrisas y luneta).
  const inGH = c => c.z < G.wsBase + 0.02 && c.z > G.rearBase - 0.05 && c.y > beltY(c.z) + 0.004;
  S.mark('ghPaint', c => inGH(c), 'paint');
  S.mark('sideGlass', (c, n) => Math.abs(n.x) > 0.3 && inPoly(c.z, c.y, sidePoly), 'ghPaint');
  S.mark('ws', (c, n) => c.z > G.wsTop - 0.05 * (c.x / 0.6) ** 2 && Math.abs(c.x) < 0.45 + 0.17 * (c.z - G.wsTop) / (G.wsBase - G.wsTop) && n.y > 0.2, 'ghPaint');
  S.mark('rearGlass', (c, n) => c.z < G.rearTop + 0.06 * (c.x / 0.5) ** 2 && c.z > G.rearBase + 0.1 * (c.x / 0.5) ** 2 && n.y > 0.3 && Math.abs(c.x) < 0.5 + 0.08 * (c.z - G.rearBase) / (G.rearTop - G.rearBase), 'ghPaint');
  // Capó (pieza que se abre): por delante del parabrisas, entre las aletas.
  const hoodHalf = z => 0.62 - 0.1 * Math.max(0, (z - 1.6) / 0.5);
  const hoodRear = 0.7, hoodFront = 2.06;
  S.mark('hood', (c, n) => n.y > 0.4 && c.z > hoodRear && c.z < hoodFront - 0.08 * (c.x / 0.6) ** 2 && Math.abs(c.x) < hoodHalf(c.z) && c.y > 0, 'paint');
  // Zona con contorno 2D: marca las caras dentro y lleva el borde al contorno (bordes limpios, sin dientes).
  const FRONT = [p => [Math.abs(p.x), p.y], (p, a, b) => { p.x = Math.sign(p.x) * a; p.y = b; }];
  const SIDE = [p => [p.z, p.y], (p, a, b) => { p.z = a; p.y = b; }];
  const zone = (g, poly, [proj, set], test, from = 'paint') => {
    S.mark(g, (c, n) => { const [a, b] = proj(c); return test(c, n) && inPoly(a, b, poly); }, from);
    S.snapPoly(g, poly, proj, set); S.normals();
  };
  // Frontal: rejilla grande trapezoidal, tomas laterales, faros afilados en las esquinas.
  zone('grille', smoothPoly([[0, -0.07], [0.42, -0.07], [0.56, -0.1], [0.6, -0.16], [0.52, -0.35], [0.3, -0.38], [0, -0.38], [-0.02, -0.2]], true, 8), FRONT, (c, n) => c.z > 1.9 && n.z > 0.3);
  zone('headL', smoothPoly([[0.46, 0.045], [0.6, 0.085], [0.78, 0.12], [0.88, 0.115], [0.9, 0.06], [0.8, 0.02], [0.6, 0.0], [0.5, 0.01]], true, 10), FRONT, (c, n) => c.z > 1.75 && (n.z > 0.05 || Math.abs(c.x) > 0.8));
  zone('sideIntake', smoothPoly([[0.68, -0.13], [0.8, -0.15], [0.84, -0.32], [0.72, -0.34], [0.66, -0.24]], true, 8), FRONT, (c, n) => c.z > 1.8 && n.z > 0.2);
  // Pilotos traseros: barra fina que envuelve la esquina.
  zone('tailL', smoothPoly([[0.3, 0.26], [0.6, 0.262], [0.8, 0.245], [0.85, 0.18], [0.78, 0.17], [0.6, 0.2], [0.32, 0.21]], true, 10), FRONT, (c, n) => c.z < -1.9 && n.z < -0.3);
  // Faldones, difusor y labio delantero en negro.
  zone('trim', [[0.92, -0.37], [-0.92, -0.37], [-0.92, -0.7], [0.92, -0.7]], SIDE, (c, n) => Math.abs(n.x) > 0.25);
  zone('trim', [[0, -0.27], [0.75, -0.27], [0.8, -0.33], [0.85, -0.7], [0, -0.7]], FRONT, (c, n) => c.z < -1.9 && n.z < 0.3);
  zone('trim', [[0, -0.4], [0.9, -0.4], [0.9, -0.7], [0, -0.7]], FRONT, (c, n) => c.z > 1.9);
  // Branquia detrás de la rueda delantera.
  zone('vent', [[0.9, 0.12], [0.78, 0.1], [0.76, -0.33], [0.88, -0.33], [0.92, -0.1]], SIDE, (c, n) => Math.abs(n.x) > 0.5);
  S.normals();

  // Pasos de rueda: borde redondo y pestaña hacia dentro.
  for (const z0 of wz) {
    const snap = p => { if (Math.abs(p.x) < 0.74 || p.y < -0.45 || Math.abs(p.z - z0) > RA + 0.06) return; const a = Math.atan2(p.y - WHEEL_Y, p.z - z0); p.z = z0 + RA * Math.cos(a); p.y = WHEEL_Y + RA * Math.sin(a); };
    S.snapEdge('arch', snap);
  }
  S.normals();
  {
    const edges = S.edgesOf('arch');
    S.remove('arch');
    for (const { a, b } of edges) {
      const pa = S.P[a], pb = S.P[b];
      if (Math.abs(pa.x) < 0.74 || Math.abs(pb.x) < 0.74) continue;
      const s = Math.sign(pa.x), ia = S.P.push(pa.clone().setX(pa.x - s * 0.07)) - 1, ib = S.P.push(pb.clone().setX(pb.x - s * 0.07)) - 1;
      S.N.push(new THREE.Vector3(), new THREE.Vector3());
      S.F.push({ v: [a, b, ib], g: 'wallArch' }, { v: [a, ib, ia], g: 'wallArch' });
    }
  }
  // Cavidades: rejilla honda, tomas, faros y pilotos (cristal enrasado sobre el hueco).
  S.normals();
  { let zmin = 9; for (const f of S.F) if (f.g === 'grille') for (const i of f.v) zmin = Math.min(zmin, S.P[i].z);
    S.recess('grille', 0.09, 'grilleFloor', 'wallBlack', null, new THREE.Vector3(0, 0, -1), zmin - 0.07); }
  S.recess('sideIntake', 0.06, 'grilleFloor', 'wallBlack', null, new THREE.Vector3(0, 0, -1));
  S.recess('vent', 0.03, 'ventFloor', 'wallBlack');
  S.recess('headL', 0.045, 'headFloor', 'wallChrome', 'headLens');
  S.recess('tailL', 0.03, 'tailFloor', 'wallBlack', 'tailLens');

  // ---------- Materiales ----------
  const detail = detailMap(d, beltY);
  const paint = paintMaterial(color, env, detail);
  paint.color.set(color);
  const trim = new THREE.MeshPhysicalMaterial({ color: 0x0d0d10, roughness: 0.45, metalness: 0.1, clearcoat: 0.4, envMap: env, envMapIntensity: 0.5 });
  const black = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.8, side: THREE.DoubleSide });
  // Cristal con transmisión: deja ver el interior tintado y refleja más cuanto más rasante se mira (Fresnel).
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x3a4450, roughness: 0.0, metalness: 0.0, transmission: 1, thickness: 0.004, ior: 1.52, envMap: env, envMapIntensity: 1.6, side: THREE.DoubleSide, specularIntensity: 1 });
  const lens = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.18, envMap: env, envMapIntensity: 2.5, clearcoat: 1, depthWrite: false });
  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xbfc4cc, metalness: 1, roughness: 0.18, envMap: env, side: THREE.DoubleSide });
  const headFloor = new THREE.MeshPhysicalMaterial({ color: 0x2a2d33, metalness: 0.9, roughness: 0.3, envMap: env, side: THREE.DoubleSide });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x8a0a12, emissive: 0xff1020, emissiveIntensity: 1.2, roughness: 0.3, side: THREE.DoubleSide });
  const tailLens = new THREE.MeshPhysicalMaterial({ color: 0xff3a48, roughness: 0.05, transparent: true, opacity: 0.35, envMap: env, clearcoat: 1, depthWrite: false });
  const honey = new THREE.MeshStandardMaterial({ map: honeycomb(), color: 0xffffff, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide });
  const uvFn = atlasUV;
  const mesh = (groups, mat, parent = exterior, o = {}) => { const m = new THREE.Mesh(S.geometry(groups, o), mat); parent.add(m); return m; };

  mesh('paint', paint, exterior, { uvFn });
  mesh('ghPaint', paint, cabin, { uvFn });
  mesh(['sideGlass', 'ws', 'rearGlass'], glass, cabin).renderOrder = 2;
  mesh(['trim', 'wallBlack'], trim);
  mesh(['wallArch'], black);
  mesh('grilleFloor', honey, exterior, { uvFn: p => [p.x * 14, p.y * 14] });
  mesh('ventFloor', honey, exterior, { uvFn: p => [p.z * 14, p.y * 14] });
  mesh('headFloor', headFloor); mesh('wallChrome', chrome);
  mesh('headLens', lens).renderOrder = 3;
  mesh('tailFloor', tailMat); mesh('tailLens', tailLens).renderOrder = 3;

  // Capó con bisagra junto al parabrisas.
  const hood = new THREE.Group(); hood.position.set(0, 0.3, hoodRear); exterior.add(hood);
  { const g = S.geometry('hood', { uvFn }); g.translate(0, -0.3, -hoodRear);
    const pf = paint.clone(); hood.add(new THREE.Mesh(g, pf));
    hood.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.95, side: THREE.BackSide }))); }

  // Línea superior (para piezas): y de la superficie en (x, z) y z de la superficie delantera/trasera en (x, y).
  const faces = S.F.filter(f => ['paint', 'hood', 'trim', 'ghPaint', 'headLens', 'tailLens'].includes(f.g));
  const surfY = (x, z) => { let best = -1; for (const f of faces) if (Math.abs(f.c.x - x) < 0.03 && Math.abs(f.c.z - z) < 0.03) best = Math.max(best, f.c.y); return best; };
  const surfZ = (x, y, front = true, rx = 0.03, ry = 0.03) => { let best = front ? -9 : 9; for (const f of faces) if (Math.abs(f.c.x - x) < rx && Math.abs(f.c.y - y) < ry) best = front ? Math.max(best, f.c.z) : Math.min(best, f.c.z); return best; };
  const X = (y, z) => { let best = 0; for (const f of faces) if (Math.abs(f.c.y - y) < 0.03 && Math.abs(f.c.z - z) < 0.03) best = Math.max(best, Math.abs(f.c.x)); return best; };

  // Pasos de rueda interiores negros.
  for (const z0 of wz) for (const s of [1, -1]) {
    const liner = new THREE.Mesh(new THREE.CylinderGeometry(RA + 0.01, RA + 0.01, 0.42, 28, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), black);
    liner.position.set(s * 0.68, WHEEL_Y, z0); exterior.add(liner);
    const cap = new THREE.Mesh(new THREE.CircleGeometry(RA + 0.01, 28, 0, Math.PI).rotateY(Math.PI / 2), black); cap.position.set(s * 0.47, WHEEL_Y, z0); exterior.add(cap);
  }
  // Vano motor y bajos.
  const bayM = new THREE.MeshStandardMaterial({ color: 0x1a1a1d, roughness: 0.8, side: THREE.DoubleSide });
  const box = (w, h, dd, x, y, z, m = bayM, p = exterior) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), m); o.position.set(x, y, z); p.add(o); return o; };
  box(1.24, 0.02, 1.3, 0, -0.3, 1.27);                 // suelo del vano
  for (const s of [1, -1]) box(0.02, 0.36, 1.3, s * 0.62, -0.12, 1.27);
  box(1.3, 0.55, 0.02, 0, -0.03, 0.6);                 // cortafuegos
  box(1.24, 0.3, 0.02, 0, -0.16, 1.92);                 // frente del vano
  box(1.7, 0.03, 3.6, 0, -0.44, -0.1, black);          // suelo

  // Interior visible a través de los cristales.
  interior(cabin, d);

  // Limpiaparabrisas.
  for (const x0 of [0.2, -0.3]) { const w = box(0.55, 0.01, 0.018, x0 - 0.05, 0.33, 0.6, trim); w.rotation.set(0.5, 0.1, 0); }

  const mats = { paint, detail: paint, glass, trim };
  return { exterior, cabin, hood, mats, tailMat, surfY, surfZ, X, hw: 0.95, topAt: z => surfY(0, z), gHalf: () => 0.66, beltY };
}

// ---------- Interior sencillo (asientos, salpicadero, volante, túnel) ----------
function interior(cabin, d) {
  const m = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const leather = new THREE.MeshStandardMaterial({ color: 0x232326, roughness: 0.6 });
  const accent = new THREE.MeshStandardMaterial({ color: 0x7a1a1a, roughness: 0.6 });
  const add = (g, mat, x, y, z, rx = 0) => { const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.rotation.x = rx; cabin.add(o); return o; };
  const R = (w, h, dd, r) => new THREE.BoxGeometry(w, h, dd, 2, 2, 2).toNonIndexed();
  for (const x of [-0.38, 0.38]) {
    add(new THREE.CapsuleGeometry(0.2, 0.12, 4, 10).scale(1, 0.35, 1.05).rotateX(Math.PI / 2), leather, x, -0.2, -0.45);    // banqueta
    add(new THREE.CapsuleGeometry(0.2, 0.32, 4, 10).scale(1, 1, 0.38), leather, x, 0.12, -0.72, -0.28);               // respaldo
    add(new THREE.BoxGeometry(0.06, 0.4, 0.04), accent, x, 0.14, -0.66, -0.28);
    add(new THREE.CapsuleGeometry(0.1, 0.05, 4, 8).scale(1.1, 1, 0.5), leather, x, 0.5, -0.8, -0.28);                  // reposacabezas
  }
  add(new THREE.BoxGeometry(1.6, 0.2, 0.42), m, 0, 0.2, 0.28);                                                      // salpicadero
  add(new THREE.BoxGeometry(1.5, 0.06, 0.25), m, 0, 0.3, 0.38, -0.15);
  add(new THREE.BoxGeometry(0.22, 0.25, 0.9), m, 0, -0.25, -0.05);                                                   // túnel
  add(new THREE.BoxGeometry(0.24, 0.1, 0.12), m, -0.38, 0.33, 0.15);                                                 // capilla del cuadro
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.018, 8, 28), leather);
  wheel.position.set(-0.38, 0.16, 0.0); wheel.rotation.x = -0.35; cabin.add(wheel);
  add(new THREE.BoxGeometry(1.6, 0.35, 0.03), m, 0, 0.1, -1.05);                                                    // mampara trasera
  void R; void d;
}

// ---------- Mapa de detalle: juntas, manetas, tapón; proyección por caras ----------
const AT = { z0: -2.5, z1: 2.5, y0: -0.65, y1: 0.85, x0: -1.0, x1: 1.0 };
function atlasUV(p, n) {
  const fz = (p.z - AT.z0) / (AT.z1 - AT.z0), fy = (p.y - AT.y0) / (AT.y1 - AT.y0), fx = (p.x - AT.x0) / (AT.x1 - AT.x0);
  const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
  if (ax >= ay && ax >= az) return [fz, 1 - 0.5 * (1 - fy)];                       // lateral: mitad superior
  if (ay >= az) return [fz, 0.5 - 0.3 * fx];                                       // planta: 0.2..0.5
  return n.z > 0 ? [0.5 * fx, 0.2 * fy] : [0.5 + 0.5 * fx, 0.2 * fy];              // frontal / trasera
}
function detailMap(d, beltY) {
  const W = 2048, c = document.createElement('canvas'); c.width = c.height = W;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, W, W);
  const S = (z, y) => [(z - AT.z0) / (AT.z1 - AT.z0) * W, (0.5 * (1 - (y - AT.y0) / (AT.y1 - AT.y0))) * W];
  const T = (z, xx) => [(z - AT.z0) / (AT.z1 - AT.z0) * W, (1 - (0.5 - 0.3 * (xx - AT.x0) / (AT.x1 - AT.x0))) * W];
  const line = (P, pts, w = 3, col = 'rgba(12,12,16,0.9)') => { x.strokeStyle = col; x.lineWidth = w; x.lineJoin = x.lineCap = 'round'; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo : x.moveTo).call(x, ...P(...p))); x.stroke(); };
  // Puerta: borde delantero, inferior y trasero (sube hacia la cintura).
  line(S, [[0.6, beltY(0.6) - 0.01], [0.62, -0.1], [0.58, -0.37]]);
  line(S, [[0.58, -0.37], [-0.62, -0.37]], 2);
  line(S, [[-0.62, -0.37], [-0.66, 0.0], [-0.6, beltY(-0.6) - 0.01]]);
  // Maneta enrasada y tapón de gasolina.
  { const [a, b] = S(-0.38, 0.27); x.fillStyle = 'rgba(20,20,24,0.85)'; x.beginPath(); x.roundRect(a, b, 0.16 / 5 * W, 0.022 / 1.5 * W * 0.5, 6); x.fill(); }
  { const [a, b] = S(-1.62, 0.25); x.strokeStyle = 'rgba(12,12,16,0.8)'; x.lineWidth = 2; x.beginPath(); x.roundRect(a, b, 0.12 / 5 * W, 0.1 / 1.5 * W * 0.5, 8); x.stroke(); }
  // Junta del paragolpes delantero y trasero con la aleta.
  line(S, [[1.85, -0.44], [1.83, -0.1], [1.9, 0.12]], 2);
  line(S, [[-1.78, -0.44], [-1.8, -0.05], [-1.86, 0.3]], 2);
  // Capó (arriba) y maletero.
  const hz = z => 0.62 - 0.1 * Math.max(0, (z - 1.6) / 0.5);
  const hood = []; for (let z = 0.7; z <= 2.0; z += 0.05) hood.push([z, hz(z)]);
  line(T, hood); line(T, hood.map(([z, v]) => [z, -v])); line(T, [[0.7, -0.62], [0.7, 0.62]]);
  const tr = [[-1.64, 0.5], [-1.66, 0.62], [-2.0, 0.6], [-2.12, 0.5]];
  line(T, tr); line(T, tr.map(([z, v]) => [z, -v])); line(T, [[-1.64, -0.5], [-1.64, 0.5]]);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function honeycomb() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); x.fillStyle = '#030304'; x.fillRect(0, 0, 64, 64);
  x.strokeStyle = '#3a3c42'; x.lineWidth = 3;
  const hex = (cx, cy, r) => { x.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; x.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); } x.closePath(); x.stroke(); };
  for (const [cx, cy] of [[16, 16], [48, 16], [0, 34], [32, 34], [64, 34], [16, 52], [48, 52]]) hex(cx, cy, 12);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
