// Coche hecho por código a partir de un diseño inventado (cars/designs.js): carrocería con curvas,
// pintura con barniz, cristales, faros, pilotos, alerón, retrovisores, escapes, matrículas y ruedas detalladas.
import * as THREE from 'three';
import { DESIGNS } from './cars/designs.js';
import { buildBody, widthScale, paintMaterial } from './cars/body.js';
import { buildWheel } from './cars/wheels.js';
import { buildCoupeBody } from './cars/coupe.js';
import { buildGlbBody, buildKitBody, hasCarModel, loadCarModel } from './cars/glbCar.js';
export { loadCarModels, loadCarModel } from './cars/glbCar.js';
export { modelKeyOf } from './cars/designs.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// ---------- Mapa de reflejos (neones de noche) para pintura, cristal y metal ----------
let ENV = null;
// Para el estudio de comparación (luz de día): sustituye el mapa de reflejos.
export function setCarEnv(t) { ENV = t; }
export function initCarEnv(renderer) {
  if (ENV) return ENV;
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec3 d; void main(){ float h = d.y; vec3 c = mix(vec3(0.05,0.03,0.06), vec3(0.35,0.12,0.3), smoothstep(-0.05,0.08,h)); c = mix(c, vec3(0.03,0.02,0.08), smoothstep(0.1,0.6,h)); gl_FragColor = vec4(c,1.0); }',
  })));
  const strip = (c, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(3), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  const r = (a => () => (a = (a * 16807) % 2147483647) / 2147483647)(7);
  const cols = [0xff3fd0, 0x3ff0ff, 0xffb040, 0xff4060, 0x8a6aff, 0xfff0d0];
  for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, y = 1 + r() * 10; strip(cols[i % cols.length], 2 + r() * 6, 0.4 + r() * 1.5, Math.cos(a) * 30, y, Math.sin(a) * 30); }
  strip(0xfff4e0, 30, 3, 0, 25, 0); // cielo iluminado de la ciudad
  const pm = new THREE.PMREMGenerator(renderer);
  ENV = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return ENV;
}

function plateTexture(text) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#f2f2ea'; x.fillRect(0, 0, 128, 64); x.strokeStyle = '#2a6a3a'; x.lineWidth = 4; x.strokeRect(2, 2, 124, 60);
  x.fillStyle = '#1e5a30'; x.textAlign = 'center'; x.font = 'bold 14px "WenQuanYi Zen Hei",sans-serif'; x.fillText('東京 300', 64, 20);
  x.font = 'bold 28px monospace'; x.fillText(text, 64, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildCar(designId = 'kaze', opts = {}) {
  if (typeof designId === 'number') { opts = { color: designId }; designId = 'kaze'; }
  const d = DESIGNS[designId] || DESIGNS.kaze;
  if (d.kit) return hasCarModel(d.kit) ? buildKitCar(d, opts) : placeholderCar(d, d.kit);
  if (d.glb) return hasCarModel(d.glb.key) ? buildGlbCar(d, opts) : placeholderCar(d, d.glb.key);
  if (d.surface) return buildSurfaceCar(d, opts);
  const color = opts.color ?? d.color, env = ENV;
  const root = new THREE.Group();
  const body = buildBody(d, color, env);
  const { exterior, cabin, hw } = body;
  root.add(exterior); exterior.add(cabin);
  const add = (geo, mat, x, y, z, parent = exterior) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const xAt = (y, z, k = 1) => hw * widthScale(d, y, z) * k;

  const black = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.6 });
  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xdadde4, metalness: 1, roughness: 0.15, envMap: env });
  const head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d6, emissiveIntensity: 2.2 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xff2030, emissive: 0xff1020, emissiveIntensity: 1.2 });
  const amber = new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff8a20, emissiveIntensity: 0.6 });
  const lensGlass = new THREE.MeshPhysicalMaterial({ color: 0x202030, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.55, envMap: env });

  // ---------- Frontal: rejilla, toma inferior, faros ----------
  const zt = d.nose.tip[0], ny = d.nose.tip[1];
  // Tomas de aire, rejillas y pilotos van dibujados sobre la chapa (cars/body.js); aquí solo piezas con volumen.
  const sz = (x, y, front = true) => body.surfZ(x, y, front);
  const lights = [], lightPods = [];
  const headPos = [];
  if (d.headlights === 'popup') {
    // Faros escamoteables: suben con bisagra trasera; la óptica mira abajo cuando están cerrados.
    for (const s of [1, -1]) {
      const z0 = zt - 0.38, x = s * xAt(0.1, z0, 0.62), y0 = body.topAt(z0);
      const pivot = new THREE.Group(); pivot.position.set(x, y0 - 0.005, z0); exterior.add(pivot);
      const slope = Math.atan2(body.topAt(z0 + 0.1) - body.topAt(z0 - 0.1), 0.2);
      pivot.rotation.x = -slope;
      const pod = new THREE.Group(); pivot.add(pod);
      // Tapa enrasada con el capó (sigue su curva) y junta negra alrededor; caja negra debajo.
      pivot.updateMatrix(); const inv = pivot.matrix.clone().invert();
      const lid = (w, l, dy, mat) => {
        const g = new THREE.PlaneGeometry(1, 1, 10, 8).rotateX(-Math.PI / 2), p = g.attributes.position;
        for (let i = 0; i < p.count; i++) { const cx = x + p.getX(i) * w, cz = z0 + 0.1 + p.getZ(i) * l; const v = new THREE.Vector3(cx, body.surfY(cx, cz) + dy, cz).applyMatrix4(inv); p.setXYZ(i, v.x, v.y, v.z); }
        g.computeVertexNormals(); return add(g, mat, 0, 0, 0, pod);
      };
      lid(0.33, 0.19, 0.0015, body.mats.paint);
      add(new THREE.BoxGeometry(0.31, 0.07, 0.17), black, 0, -0.085, 0.1, pod);
      add(new THREE.BoxGeometry(0.3, 0.012, 0.16), head, 0, -0.112, 0.1, pod);         // óptica (cara de abajo)
      add(new THREE.BoxGeometry(0.31, 0.005, 0.17), lensGlass, 0, -0.118, 0.1, pod);
      lightPods.push(pod); headPos.push([x, y0 + 0.08, z0 + 0.1]);
    }
  } else if (d.headlights === 'slim') {
    // Faros finos: dos proyectores por lado dentro de la carcasa dibujada en la chapa.
    for (const s of [1, -1]) for (const k of [0.52, 0.72]) {
      const x = s * hw * k, y = ny + 0.07, z = sz(x, y);
      const p = add(new THREE.CylinderGeometry(0.032, 0.036, 0.03, 20).rotateX(Math.PI / 2), chrome, x, y, z - 0.01);
      add(new THREE.CircleGeometry(0.026, 20), head, x, y, z + 0.006);
      if (k === 0.52) headPos.push([x, y, z + 0.03]);
      void p;
    }
  } else {
    for (const s of [1, -1]) {
      const x = s * hw * 0.56, y = ny + 0.065, z = sz(x, y) - 0.015;
      add(new THREE.TorusGeometry(0.085, 0.014, 8, 24), chrome, x, y, z);
      add(new THREE.CircleGeometry(0.08, 24), head, x, y, z - 0.004);
      headPos.push([x, y, z + 0.02]);
    }
  }
  // Toma de aire hueca: fondo negro, rejilla de panal metida 3 cm, marco y labio inferior.
  if (body.intake) {
    const [iw, y0, y1] = body.intake, ym = (y0 + y1) / 2, zs = sz(0, ym);
    const box = add(new THREE.BoxGeometry(iw * 2 + 0.02, y1 - y0 + 0.02, 0.2), new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.9, side: THREE.BackSide }), 0, ym, zs - 0.08);
    void box;
    const hc = document.createElement('canvas'); hc.width = 256; hc.height = 64; const hx = hc.getContext('2d');
    hx.fillStyle = '#000'; hx.fillRect(0, 0, 256, 64); hx.strokeStyle = '#6a6e78'; hx.lineWidth = 2.5;
    for (let row = 0; row < 6; row++) for (let col = 0; col < 22; col++) { const cx = col * 12 + (row % 2) * 6, cy = row * 11 + 5; hx.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; hx.lineTo(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6); } hx.closePath(); hx.stroke(); }
    const ht = new THREE.CanvasTexture(hc); ht.wrapS = ht.wrapT = THREE.RepeatWrapping; ht.repeat.set(iw * 2 / 0.6, (y1 - y0) / 0.15); ht.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.PlaneGeometry(iw * 2, y1 - y0), new THREE.MeshStandardMaterial({ map: ht, roughness: 0.5, metalness: 0.4 }), 0, ym, zs - 0.03);
    // Marco: tubo negro sobre el borde del hueco (siguiendo la superficie).
    const pts = [], r = 0.025;
    const corner = (cx, cy, a0) => { for (let k = 0; k <= 4; k++) { const a = a0 + k * Math.PI / 8; const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r; pts.push(new THREE.Vector3(px, py, sz(px, py) + 0.004)); } };
    corner(iw - r, y1 - r, 0); corner(-iw + r, y1 - r, Math.PI / 2); corner(-iw + r, y0 + r, Math.PI); corner(iw - r, y0 + r, Math.PI * 1.5);
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 80, 0.011, 6, true), black, 0, 0, 0);
    // Labio inferior (spoiler delantero) negro.
    const ly = d.nose.lip[1] + 0.02, shp = new THREE.Shape();
    const lw = body.X(ly + 0.04, zt - 0.25) - 0.04, xs = []; for (let k = 0; k <= 20; k++) xs.push(-lw + lw * 2 * k / 20);
    xs.forEach((xx, k) => { const zz = sz(xx, ly + 0.03) + 0.035; k ? shp.lineTo(xx, zz) : shp.moveTo(xx, zz); });
    shp.lineTo(lw, zt - 0.45); shp.lineTo(-lw, zt - 0.45); shp.closePath();
    const lipG = new THREE.ExtrudeGeometry(shp, { depth: 0.018, bevelEnabled: false }).rotateX(Math.PI / 2);
    add(lipG, new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.55 }), 0, ly, 0);
  }
  for (const [x, y, z] of headPos) {
    const s = new THREE.SpotLight(0xfff1d0, 30, 45, 0.45, 0.5, 1.6);
    s.position.set(x, y, z); s.target.position.set(x * 0.5, -0.6, z + 12);
    root.add(s, s.target); lights.push(s);
  }

  // ---------- Trasera: pilotos, matrícula, escapes, difusor ----------
  const zr = d.tail.mid[0], ty = d.tail.top[1] - 0.09;
  // Pilotos dibujados en la chapa con mapa de emisión: main.js sube su brillo al frenar.
  const tailLight = { material: body.tailMat };
  void ty; void tail; void amber; void lensGlass; void zr;
  // Cristales de pilotos con volumen: abombados sobre la chapa, translúcidos (el dibujo de debajo se ve y se ilumina).
  const lensMat = (c, o = 0.45) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: o, envMap: env, envMapIntensity: 1.4, depthWrite: false });
  const lensOn = (x0, x1, y0, y1, mat, front = false) => {
    const g = new THREE.PlaneGeometry(1, 1, 16, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5, xx = x0 + (x1 - x0) * u, yy = y0 + (y1 - y0) * v;
      const bulge = 0.004 + 0.006 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
      p.setXYZ(i, xx, yy, sz(xx, yy, front) + (front ? bulge : -bulge));
    }
    g.computeVertexNormals(); if (!front) g.scale(1, 1, 1);
    const m = add(g, mat, 0, 0, 0); if (!front) m.material.side = THREE.DoubleSide; return m;
  };
  {
    const red = lensMat(0xff3040, 0.42), smoke = lensMat(0x301014, 0.6), clearL = lensMat(0xffffff, 0.25), amb = lensMat(0xff9a30, 0.35);
    const T = d.tail.top[1] - 0.085, H = hw - 0.06;
    if (d.taillights === 'bar') { for (const s of [1, -1]) lensOn(s > 0 ? H * 0.36 : -H * 0.95, s > 0 ? H * 0.95 : -H * 0.36, T - 0.05, T + 0.05, red); lensOn(-H * 0.34, H * 0.34, T - 0.045, T + 0.045, smoke); }
    else if (d.taillights === 'quadBar') { lensOn(-H * 0.9, H * 0.9, T - 0.055, T + 0.055, red); }
    else for (const s of [1, -1]) { lensOn(s > 0 ? H * 0.7 : -H * 0.9, s > 0 ? H * 0.9 : -H * 0.7, T - 0.28, T + 0.05, red); }
    const fy = d.nose.tip[1];
    if (d.headlights === 'popup') for (const s of [1, -1]) { lensOn(s > 0 ? H * 0.5 : -H * 0.82, s > 0 ? H * 0.82 : -H * 0.5, fy - 0.03, fy + 0.005, amb, true); lensOn(s > 0 ? H * 0.62 : -H * 0.8, s > 0 ? H * 0.8 : -H * 0.62, -0.3, -0.23, clearL, true); }
    if (d.headlights === 'slim') for (const s of [1, -1]) lensOn(s > 0 ? H * 0.42 : -H * 0.86, s > 0 ? H * 0.86 : -H * 0.42, fy + 0.02, fy + 0.12, clearL, true);
  }
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTexture(opts.plate || '23-45'), roughness: 0.5, emissive: 0x333333 });
  { const zb = Math.min(...[-0.17, 0, 0.17].flatMap(x => [-0.17, -0.01].map(y => sz(x, y, false)))), zf = Math.max(...[-0.17, 0, 0.17].flatMap(x => [-0.19, -0.04].map(y => sz(x, y)))); 
    add(new THREE.BoxGeometry(0.35, 0.18, 0.01), black, 0, -0.09, zb - 0.002); add(new THREE.BoxGeometry(0.35, 0.18, 0.01), black, 0, -0.115, zf + 0.002);
    add(new THREE.PlaneGeometry(0.33, 0.165), plateMat, 0, -0.09, zb - 0.008).rotation.y = Math.PI;
    add(new THREE.PlaneGeometry(0.33, 0.165), plateMat, 0, -0.115, zf + 0.008); }
  // Escape: 0 de serie (salida del diseño), 1 doble, 2 doble ancho, 3 cuádruple de titanio con silencioso visible.
  const exhaustGroup = new THREE.Group(); exterior.add(exhaustGroup);
  const zx = d.tail.low[0];
  function setExhaust(level = 0) {
    exhaustGroup.clear();
    const ti = level === 3;
    const tipMat = new THREE.MeshPhysicalMaterial({ color: ti ? 0x6a7ad0 : 0xc8c8d0, metalness: 1, roughness: ti ? 0.3 : 0.22, side: THREE.DoubleSide, envMap: env, iridescence: ti ? 1 : 0, iridescenceIOR: 1.6 });
    const tips = level === 0 ? d.exhaust.map(([x, k]) => [x * (hw / 0.87), k])
      : level === 3 ? [[-0.62, 1.15], [-0.46, 1.15], [0.46, 1.15], [0.62, 1.15]]
      : [[-0.55, level === 2 ? 1.45 : 1.15], [0.55, level === 2 ? 1.45 : 1.15]];
    for (const [x, k] of tips) {
      const ez = sz(x, -0.34, false) - 0.03;
      const e = new THREE.Mesh(new THREE.CylinderGeometry(0.038 * k, 0.042 * k, 0.2, 16, 1, true).rotateX(Math.PI / 2), tipMat); e.position.set(x, -0.38, ez + 0.06); exhaustGroup.add(e);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.034 * k, 14), black); hole.position.set(x, -0.38, ez + 0.08); hole.rotation.y = Math.PI; exhaustGroup.add(hole);
    }
    if (level >= 2) { // silencioso trasero visible bajo el paragolpes
      const muff = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.7, 4, 12).rotateZ(Math.PI / 2), tipMat); muff.position.set(0, -0.4, zx + 0.22); exhaustGroup.add(muff);
    }
  }
  setExhaust(opts.exhaust || 0);

  // ---------- Alerón ----------
  if (d.spoiler === 'wing') {
    const zw = d.deck[d.deck.length - 1][0] + 0.12, yb = body.topAt(zw);
    const foil = new THREE.Shape(); foil.moveTo(0, 0); foil.quadraticCurveTo(0.12, 0.05, 0.3, 0.012); foil.lineTo(0.3, -0.004); foil.quadraticCurveTo(0.12, 0.01, 0, 0);
    const span = 2 * xAt(yb, zw, 0.95);
    const wg = new THREE.ExtrudeGeometry(foil, { depth: span, bevelEnabled: false, curveSegments: 6 }).translate(-0.3, 0, -span / 2).rotateY(-Math.PI / 2);
    const w = add(wg, body.mats.paint, 0, yb + 0.22, zw); w.rotation.x = 0.06;
    for (const s of [1, -1]) {
      add(new THREE.BoxGeometry(0.03, 0.22, 0.12), black, s * span * 0.36, yb + 0.11, zw - 0.02);
      add(new THREE.BoxGeometry(0.01, 0.12, 0.34), black, s * span / 2, yb + 0.23, zw - 0.14);
    }
  } else if (d.spoiler === 'roof') {
    // Alerón de techo: perfil aerodinámico fino que sigue el borde del techo, con aletas laterales.
    const C = d.cabin, w = body.gHalf(C.roofEnd[1]) * 1.72;
    const foil = new THREE.Shape(); foil.moveTo(0, 0); foil.quadraticCurveTo(0.08, 0.03, 0.2, 0.006); foil.lineTo(0.2, -0.004); foil.quadraticCurveTo(0.08, 0.006, 0, 0);
    const fg = new THREE.ExtrudeGeometry(foil, { depth: w, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 8 }).translate(-0.2, 0, -w / 2).rotateY(-Math.PI / 2);
    const sp = add(fg, body.mats.paint, 0, C.roofEnd[1] - 0.012, C.roofEnd[0] + 0.02, cabin); sp.rotation.x = 0.16;
    for (const s2 of [1, -1]) { const fin = add(new THREE.BoxGeometry(0.012, 0.035, 0.17), body.mats.paint, s2 * w / 2, C.roofEnd[1] - 0.02, C.roofEnd[0] - 0.07, cabin); fin.rotation.x = 0.16; }
  }

  // ---------- Retrovisores ----------
  for (const s of [1, -1]) {
    const C = d.cabin, z = C.wsBase[0] - 0.12, y = d.belt[0][1] + 0.08, x = s * (body.gHalf(y) + 0.1);
    // Retrovisor: base triangular negra en la esquina de la ventanilla, brazo y carcasa aerodinámica.
    const m = new THREE.Group(); m.position.set(x - s * 0.06, y, z); exterior.add(m);
    const sail = new THREE.Shape(); sail.moveTo(0, 0); sail.lineTo(0.12, 0); sail.lineTo(0, 0.1); sail.closePath();
    const sg = new THREE.ExtrudeGeometry(sail, { depth: 0.015, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(-0.007, -0.02, -0.06);
    add(sg, black, 0, 0, 0, m);
    add(new RoundedBoxGeometry(0.05, 0.03, 0.05, 2, 0.01), black, s * 0.035, 0.005, -0.01, m);           // brazo
    const housing = add(new RoundedBoxGeometry(0.15, 0.09, 0.075, 3, 0.034), body.mats.paint, s * 0.115, 0.03, -0.015, m);
    housing.rotation.y = -s * 0.12; housing.scale.set(1, 1, 1);
    const glassM = add(new THREE.PlaneGeometry(0.125, 0.07), new THREE.MeshPhysicalMaterial({ color: 0x9aa6b4, metalness: 1, roughness: 0.04, envMap: env }), s * 0.117, 0.03, -0.054, m);
    glassM.rotation.y = Math.PI - s * 0.12;
  }

  // ---------- Ruedas: pivote (dirección) -> giro (rodar) ----------
  const W = d.wheels;
  const wheelPos = [[W.x, W.z[0]], [-W.x, W.z[0]], [W.x, W.z[1]], [-W.x, W.z[1]]];
  const rim = opts.rim || W.rim, rimColor = opts.rimColor ?? W.rimColor;
  const rimMats = [];
  const wheels = wheelPos.map(([x, z]) => {
    const pivot = new THREE.Group(), spin = new THREE.Group();
    pivot.add(spin);
    const w = buildWheel(W.radius, rim, rimColor, W.caliper, env);
    rimMats.push(w.materials.metal);
    const side = new THREE.Group(); side.scale.x = x > 0 ? 1 : -1; side.add(w.spin); spin.add(side);
    const fixed = new THREE.Group(); fixed.scale.x = side.scale.x; fixed.add(w.fixed); pivot.add(fixed);
    pivot.position.set(x, -0.25, z);
    root.add(pivot);
    return { pivot, spin };
  });

  // Sombra de contacto bajo el coche (mancha oscura difusa en el suelo).
  const sc = document.createElement('canvas'); sc.width = sc.height = 64;
  const sx = sc.getContext('2d'), gr = sx.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = gr; sx.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(d.width + 0.5, d.length[0] - d.length[1] + 0.6).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.position.set(0, -0.565, (d.length[0] + d.length[1]) / 2); shadow.renderOrder = 1; root.add(shadow);

  // Faros escamoteables: 0 = cerrados, 1 = arriba.
  let pop = lightPods.length ? 1 : 0;
  const setPopups = v => { pop = v; lightPods.forEach(p => { p.rotation.x = -1.25 * v; }); lights.forEach(l => { l.visible = v > 0.5 || !lightPods.length; }); head.emissiveIntensity = lightPods.length ? 2.2 * v : 2.2; };
  setPopups(pop);
  const hoodClosed = body.hood.rotation.x;
  const setHood = open => { body.hood.rotation.x = hoodClosed - open * 1.05; };
  return { root, exterior, cabin, wheels, tailLight, lights, setHood, setPopups, setExhaust, design: d, headMat: head, paint: body.mats, rimMats };
}

// ---------- Coches modelados como superficie suave (cars/coupe.js) ----------
function buildSurfaceCar(d, opts) {
  const color = opts.color ?? d.color, env = ENV;
  const root = new THREE.Group();
  const body = buildCoupeBody(d, color, env);
  const { exterior, cabin } = body;
  root.add(exterior); exterior.add(cabin);
  const add = (geo, mat, x, y, z, parent = exterior) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const black = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.6 });
  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xdadde4, metalness: 1, roughness: 0.12, envMap: env });
  const head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d6, emissiveIntensity: 2.2 });
  // Faros: dos proyectores y una tira LED dentro de cada óptica.
  const lights = [];
  for (const s of [1, -1]) {
    for (const [k, r] of [[0.66, 0.034], [0.79, 0.032]]) {
      const x = s * k * 1.0, y = 0.06 + (k - 0.66) * 0.3, z = body.surfZ(x, y) - 0.035;
      add(new THREE.SphereGeometry(r, 18, 12), chrome, x, y, z);
      add(new THREE.CircleGeometry(r * 0.7, 18), head, x, y, z + r * 0.75);
    }
    const strip = new THREE.CatmullRomCurve3([[0.52, 0.02], [0.66, 0.025], [0.84, 0.045]].map(([x, y]) => new THREE.Vector3(s * x, y, body.surfZ(s * x, y) - 0.025)));
    add(new THREE.TubeGeometry(strip, 20, 0.005, 6), head, 0, 0, 0);
    const sp = new THREE.SpotLight(0xfff1d0, 30, 45, 0.45, 0.5, 1.6);
    const x = s * 0.62, z = body.surfZ(x, 0.06) + 0.03; sp.position.set(x, 0.06, z); sp.target.position.set(x * 0.5, -0.6, z + 12);
    root.add(sp, sp.target); lights.push(sp);
  }
  const tailLight = { material: body.tailMat };
  // Matrículas.
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTexture(opts.plate || '23-45'), roughness: 0.5, emissive: 0x333333 });
  { const zf = body.surfZ(0, -0.22, true, 0.18, 0.09), zb = body.surfZ(0, -0.05, false, 0.18, 0.09);
    add(new THREE.BoxGeometry(0.35, 0.18, 0.012), black, 0, -0.22, zf + 0.004); add(new THREE.PlaneGeometry(0.33, 0.165), plateMat, 0, -0.22, zf + 0.011);
    add(new THREE.BoxGeometry(0.35, 0.18, 0.012), black, 0, -0.05, zb - 0.004); add(new THREE.PlaneGeometry(0.33, 0.165), plateMat, 0, -0.05, zb - 0.011).rotation.y = Math.PI; }
  // Escapes.
  const exhaustGroup = new THREE.Group(); exterior.add(exhaustGroup);
  function setExhaust(level = 0) {
    exhaustGroup.clear();
    const ti = level === 3;
    const tipMat = new THREE.MeshPhysicalMaterial({ color: ti ? 0x6a7ad0 : 0xc8c8d0, metalness: 1, roughness: ti ? 0.3 : 0.2, side: THREE.DoubleSide, envMap: env, iridescence: ti ? 1 : 0, iridescenceIOR: 1.6 });
    const tips = level === 0 ? [[-0.5, 1.1], [0.5, 1.1]] : level === 3 ? [[-0.6, 1.1], [-0.46, 1.1], [0.46, 1.1], [0.6, 1.1]] : [[-0.52, level === 2 ? 1.45 : 1.2], [0.52, level === 2 ? 1.45 : 1.2]];
    for (const [x, k] of tips) {
      const ez = body.surfZ(x, -0.33, false);
      const e = new THREE.Mesh(new THREE.CylinderGeometry(0.04 * k, 0.044 * k, 0.2, 18, 1, true).rotateX(Math.PI / 2), tipMat); e.position.set(x, -0.35, ez + 0.07); exhaustGroup.add(e);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.036 * k, 16), black); hole.position.set(x, -0.35, ez + 0.06); hole.rotation.y = Math.PI; exhaustGroup.add(hole);
    }
  }
  setExhaust(opts.exhaust || 0);
  // Retrovisores en la puerta.
  for (const s of [1, -1]) {
    const m = new THREE.Group(); m.position.set(s * 0.86, 0.37, 0.3); exterior.add(m);
    add(new RoundedBoxGeometry(0.05, 0.025, 0.07, 2, 0.01), black, s * 0.03, -0.02, 0, m);
    const h = add(new RoundedBoxGeometry(0.19, 0.09, 0.09, 4, 0.04), body.mats.paint, s * 0.12, 0.02, -0.01, m); h.rotation.y = -s * 0.1;
    const g = add(new THREE.PlaneGeometry(0.16, 0.07), new THREE.MeshPhysicalMaterial({ color: 0x9aa6b4, metalness: 1, roughness: 0.04, envMap: env }), s * 0.12, 0.02, -0.057, m); g.rotation.y = Math.PI - s * 0.1;
  }
  // Ruedas.
  const W = d.wheels, rim = opts.rim || W.rim, rimColor = opts.rimColor ?? W.rimColor, rimMats = [];
  const wheels = [[W.x, W.z[0]], [-W.x, W.z[0]], [W.x, W.z[1]], [-W.x, W.z[1]]].map(([x, z]) => {
    const pivot = new THREE.Group(), spin = new THREE.Group(); pivot.add(spin);
    const w = buildWheel(W.radius, rim, rimColor, W.caliper, env, { rimK: W.rimK || 0.66, halfW: W.halfW || 0.115 });
    rimMats.push(w.materials.metal);
    const side = new THREE.Group(); side.scale.x = x > 0 ? 1 : -1; side.add(w.spin); spin.add(side);
    const fixed = new THREE.Group(); fixed.scale.x = side.scale.x; fixed.add(w.fixed); pivot.add(fixed);
    pivot.position.set(x, -0.25, z); root.add(pivot);
    return { pivot, spin };
  });
  // Sombra de contacto.
  const sc = document.createElement('canvas'); sc.width = sc.height = 64;
  const sx = sc.getContext('2d'), gr = sx.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = gr; sx.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(d.width + 0.5, d.length[0] - d.length[1] + 0.6).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.position.set(0, -0.565, (d.length[0] + d.length[1]) / 2); shadow.renderOrder = 1; root.add(shadow);
  const hoodClosed = body.hood.rotation.x;
  const setHood = open => { body.hood.rotation.x = hoodClosed - open * 1.05; };
  return { root, exterior, cabin, wheels, tailLight, lights, setHood, setPopups: () => {}, setExhaust, design: d, headMat: head, paint: body.mats, rimMats };
}

// Coche a partir de un modelo 3D de artista (cars/glbCar.js). d.glb = { key, s, z, plates, exhaust }.
function buildGlbCar(d, opts) {
  const color = opts.color ?? d.color, env = ENV, G = d.glb;
  const root = new THREE.Group();
  const body = buildGlbBody(G.key, color, env, { s: G.s, y: -0.58, z: G.z, mods: opts.mods || G.mods });
  const { exterior, cabin } = body;
  root.add(exterior);
  const M = (x, y, z) => new THREE.Vector3(x * G.s, y * G.s - 0.58, z * G.s + G.z);   // del modelo al coche
  const mods = opts.mods || G.mods || {}, nose = mods.nose || 0, tail = mods.tail || 0;   // voladizos recortados/alargados
  const add = (geo, mat, p, parent = exterior) => { const m = new THREE.Mesh(geo, mat); m.position.copy(p); parent.add(m); return m; };
  const black = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.6 });
  const head = body.headMat, lights = [];
  for (const s of [1, -1]) {
    const sp = new THREE.SpotLight(0xfff1d0, 30, 45, 0.45, 0.5, 1.6);
    const p = M(s * 0.75, 0.7, 1.9); sp.position.copy(p); sp.target.position.set(p.x * 0.5, -0.6, p.z + 12);
    root.add(sp, sp.target); lights.push(sp);
  }
  // Matrículas.
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTexture(opts.plate || '23-45'), roughness: 0.5, emissive: 0x333333 });
  for (const [p, back] of [[M(G.plates.front[0], G.plates.front[1], G.plates.front[2] - nose), false], [M(G.plates.rear[0], G.plates.rear[1], G.plates.rear[2] - tail), true]]) {
    const f = add(new THREE.BoxGeometry(0.35, 0.18, 0.012), black, p); const t = add(new THREE.PlaneGeometry(0.33, 0.165), plateMat, p);
    t.position.z += back ? -0.007 : 0.007; if (back) t.rotation.y = Math.PI;
    if (G.plates.tilt) { f.rotation.x = t.rotation.x = G.plates.tilt * (back ? -1 : 1); }
  }
  // Escapes: las salidas cambian con la pieza.
  const exhaustGroup = new THREE.Group(); exterior.add(exhaustGroup);
  function setExhaust(level = 0) {
    exhaustGroup.clear();
    const ti = level === 3;
    const tipMat = new THREE.MeshPhysicalMaterial({ color: ti ? 0x6a7ad0 : 0xc8c8d0, metalness: 1, roughness: ti ? 0.3 : 0.2, side: THREE.DoubleSide, envMap: env, iridescence: ti ? 1 : 0, iridescenceIOR: 1.6 });
    const [ex, ey, ez] = G.exhaust, k0 = level === 0 ? 1 : level === 2 ? 1.3 : 1.15;
    const xs = level === 3 ? [ex - 0.08, ex + 0.08] : [ex];
    for (const sx of [1, -1]) for (const x of xs) {
      const p = M(sx * x, ey, ez - tail * 0.6);
      const e = new THREE.Mesh(new THREE.CylinderGeometry(0.04 * k0, 0.044 * k0, 0.16, 18, 1, true).rotateX(Math.PI / 2), tipMat); e.position.copy(p); exhaustGroup.add(e);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.036 * k0, 16), black); hole.position.copy(p); hole.position.z -= 0.06; hole.rotation.y = Math.PI; exhaustGroup.add(hole);
    }
  }
  setExhaust(opts.exhaust || 0);
  // Ruedas (las nuestras, para poder cambiar llantas en el garaje).
  const W = d.wheels, rim = opts.rim || W.rim, rimColor = opts.rimColor ?? W.rimColor, rimMats = [];
  const wheels = [[W.x, W.z[0]], [-W.x, W.z[0]], [W.x, W.z[1]], [-W.x, W.z[1]]].map(([x, z]) => {
    const pivot = new THREE.Group(), spin = new THREE.Group(); pivot.add(spin);
    const w = buildWheel(W.radius, rim, rimColor, W.caliper, env, { rimK: W.rimK || 0.66, halfW: W.halfW || 0.115 });
    rimMats.push(w.materials.metal);
    const side = new THREE.Group(); side.scale.x = x > 0 ? 1 : -1; side.add(w.spin); spin.add(side);
    const fixed = new THREE.Group(); fixed.scale.x = side.scale.x; fixed.add(w.fixed); pivot.add(fixed);
    pivot.position.set(x, -0.25, z); root.add(pivot);
    return { pivot, spin };
  });
  // Sombra de contacto.
  const sc = document.createElement('canvas'); sc.width = sc.height = 64;
  const sx = sc.getContext('2d'), gr = sx.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = gr; sx.fillRect(0, 0, 64, 64);
  const b = body.box;
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(b.max.x - b.min.x + 0.4, b.max.z - b.min.z + 0.5).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.position.set(0, -0.565, (b.max.z + b.min.z) / 2); shadow.renderOrder = 1; root.add(shadow);
  const setHood = open => { body.hood.rotation.x = -open * 1.0; };
  return { root, exterior, cabin, steer: body.steer, interior: body.interior, wheels, tailLight: { material: body.tailMat }, lights, setHood, setPopups: () => {}, setExhaust, design: d, headMat: head, paint: body.mats, rimMats, parts: body.byNode };
}

// Mientras se descarga el modelo: coche vacío con la misma forma de datos; pending avisa cuando ya se puede construir.
function placeholderCar(d, key) {
  const root = new THREE.Group(), exterior = new THREE.Group(), cabin = new THREE.Group(); root.add(exterior); exterior.add(cabin);
  const wheels = [0, 1, 2, 3].map(() => { const pivot = new THREE.Group(), spin = new THREE.Group(); pivot.add(spin); root.add(pivot); return { pivot, spin }; });
  const mat = new THREE.MeshStandardMaterial();
  return { root, exterior, cabin, wheels, tailLight: { material: mat }, lights: [], setHood: () => {}, setPopups: () => {}, setExhaust: () => {},
    design: d, headMat: mat, paint: {}, rimMats: [], pending: loadCarModel(key) };
}

// Coche "kit" (cars/glbCar.js, buildKitBody): sus ruedas, capó y luces; cabina y medidas sacadas del modelo.
function buildKitCar(d, opts) {
  const env = ENV;
  const body = buildKitBody(d.kit, opts.color ?? d.color, env);
  const { exterior, cabin, meta } = body;
  const root = new THREE.Group(); root.add(exterior);
  // Medidas para la cabina de piloto (cockpit.js) y el garaje, desplazadas al volante del modelo.
  if (!d.cabin) {
    const st = meta.steer.getCenter(new THREE.Vector3()), ws = meta.ws, side = meta.side.isEmpty() ? ws : meta.side;
    const dy = st.y - 0.13, dz = st.z - 0.1;
    Object.assign(d, {
      // Ojos: 33 cm sobre el volante, pero al menos 24 cm sobre la base del parabrisas (salpicaderos altos) y bajo el techo.
      groundY: meta.ground, cockpitY: dy, cockpitZ: dz, eyeY: Math.min(Math.max(st.y + 0.33, ws.min.y + 0.24), Math.max(st.y + 0.33, meta.all.max.y - 0.1)) - dy,
      cabin: { wsBase: [ws.max.z - dz, ws.min.y - dy], wsTop: [ws.min.z - dz, ws.max.y - dy], roofEnd: [ws.min.z - 0.8 - dz, meta.all.max.y - 0.04 - dy],
        rear: [meta.all.min.z + 0.5 - dz, meta.all.max.y - 0.3 - dy], baseW: Math.min(1.5, ws.max.x - ws.min.x), tumble: 0.25, bPillar: ws.min.z - 0.6 - dz },
      belt: [[ws.max.z, side.min.y - dy], [ws.min.z - 1, side.min.y - dy]],
      engineY: meta.hood.isEmpty() ? -0.08 : meta.hood.max.y - 0.37, engineZ: meta.hood.isEmpty() ? 0 : meta.hood.getCenter(new THREE.Vector3()).z - 1.26,
    });
    d.wheels = { ...d.wheels, x: meta.track, z: meta.wheelZ, radius: meta.r };
  }
  const add = (geo, mat, p, parent = exterior) => { const m = new THREE.Mesh(geo, mat); m.position.copy(p); parent.add(m); return m; };
  const black = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.6 });
  // Faros (luz real).
  const lights = [];
  if (!meta.head.isEmpty()) for (const s of [1, -1]) {
    const hb = meta.head, sp = new THREE.SpotLight(0xfff1d0, 30, 45, 0.45, 0.5, 1.6);
    sp.position.set(s * (hb.max.x - 0.15), (hb.min.y + hb.max.y) / 2, hb.max.z + 0.03); sp.target.position.set(sp.position.x * 0.5, -0.6, sp.position.z + 12);
    root.add(sp, sp.target); lights.push(sp);
  }
  // Matrículas japonesas donde el modelo tenía las suyas.
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTexture(opts.plate || '23-45'), roughness: 0.5, emissive: 0x333333 });
  for (const [b, back] of [[meta.plateFront, false], [meta.plateRear, true]]) {
    if (!b) continue;
    const p = b.getCenter(new THREE.Vector3()); p.z = back ? b.min.z - 0.004 : b.max.z + 0.004;
    add(new THREE.BoxGeometry(0.34, 0.17, 0.01), black, p);
    const t = add(new THREE.PlaneGeometry(0.33, 0.165), plateMat, p); t.position.z += back ? -0.006 : 0.006; if (back) t.rotation.y = Math.PI;
  }
  // Escapes: los de serie van en el modelo; las piezas del garaje añaden salidas bajo el paragolpes.
  const exhaustGroup = new THREE.Group(); exterior.add(exhaustGroup);
  function setExhaust(level = 0) {
    exhaustGroup.clear();
    if (!level) return;
    const ti = level === 3, k0 = level === 2 ? 1.3 : 1.15;
    const tipMat = new THREE.MeshPhysicalMaterial({ color: ti ? 0x6a7ad0 : 0xc8c8d0, metalness: 1, roughness: ti ? 0.3 : 0.2, side: THREE.DoubleSide, envMap: env, iridescence: ti ? 1 : 0, iridescenceIOR: 1.6 });
    const z = meta.all.min.z + 0.12, y = meta.ground + 0.24;
    for (const x of level === 3 ? [-0.5, -0.38, 0.38, 0.5] : [-0.45, 0.45]) {
      const e = new THREE.Mesh(new THREE.CylinderGeometry(0.04 * k0, 0.044 * k0, 0.22, 18, 1, true).rotateX(Math.PI / 2), tipMat); e.position.set(x, y, z); exhaustGroup.add(e);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.036 * k0, 16), black); hole.position.set(x, y, z - 0.08); hole.rotation.y = Math.PI; exhaustGroup.add(hole);
    }
  }
  setExhaust(opts.exhaust || 0);
  // Ruedas: las del modelo con la llanta de serie; con otra llanta del garaje, las nuestras a su medida.
  const W = d.wheels, rim = opts.rim || W.rim, own = rim === W.rim, rimMats = [];
  const wheels = ['FL', 'FR', 'RL', 'RR'].map(k => {
    const ow = body.wheels[k], pivot = new THREE.Group(), spin = new THREE.Group(); pivot.add(spin);
    if (own && ow) spin.add(ow.mesh);
    else {
      const w = buildWheel(meta.r, rim, opts.rimColor ?? W.rimColor, W.caliper, env, { rimK: W.rimK, halfW: W.halfW });
      rimMats.push(w.materials.metal);
      const sx = k[1] === 'L' ? 1 : -1;
      const side = new THREE.Group(); side.scale.x = sx; side.add(w.spin); spin.add(side);
      const fixed = new THREE.Group(); fixed.scale.x = sx; fixed.add(w.fixed); pivot.add(fixed);
    }
    const c = ow ? ow.center : new THREE.Vector3((k[1] === 'L' ? 1 : -1) * meta.track, -0.25, k[0] === 'F' ? meta.wheelZ[0] : meta.wheelZ[1]);
    pivot.position.set(c.x, -0.25, c.z); root.add(pivot);
    return { pivot, spin };
  });
  // Sombra de contacto.
  const sc = document.createElement('canvas'); sc.width = sc.height = 64;
  const sx = sc.getContext('2d'), gr = sx.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = gr; sx.fillRect(0, 0, 64, 64);
  const b = meta.all;
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(b.max.x - b.min.x + 0.4, b.max.z - b.min.z + 0.5).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.position.set(0, meta.ground + 0.015, (b.max.z + b.min.z) / 2); shadow.renderOrder = 1; root.add(shadow);
  const setHood = open => { body.hood.rotation.x = -open * 1.0; };
  return { root, exterior, cabin, steer: body.steer, interior: body.interior, wheels, tailLight: { material: body.tailMat }, lights, setHood, setPopups: () => {}, setExhaust, design: d, headMat: body.headMat, paint: body.mats, rimMats };
}
