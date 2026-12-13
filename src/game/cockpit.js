// Interior para la cámara en primera persona: salpicadero, asientos baquet, puertas, montantes,
// volante que gira, cuadro con cuentakilómetros y radio. Se adapta a la cabina de cada coche (designs.js)
// y a la tapicería elegida. Conducción a la derecha (Japón): el conductor va en x = -0.38.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const DRIVER_X = -0.38;
export const EYE = new THREE.Vector3(DRIVER_X, 0.53, -0.47);

// Tapicerías: colores y material de asientos, inserto central, salpicadero y costuras.
export const TRIMS = {
  negro: { name: 'Tela negra', seat: 0x1c1b20, insert: 0x2a2930, dash: 0x22212a, accent: 0x55535e, rough: 0.95, price: 0 },
  rojo: { name: 'Tela roja deportiva', seat: 0x1c1b20, insert: 0x9a1a24, dash: 0x22212a, accent: 0xc02030, rough: 0.95, price: 8000 },
  alcantara: { name: 'Alcántara gris', seat: 0x3a3a40, insert: 0x4a4a52, dash: 0x2c2c33, accent: 0x7a7a86, rough: 1.0, price: 15000 },
  cuero: { name: 'Cuero marrón', seat: 0x5a3220, insert: 0x6e4028, dash: 0x2a221e, accent: 0xb07a4a, rough: 0.55, price: 22000 },
  neon: { name: 'Cuero blanco y neón', seat: 0xd8d6d0, insert: 0xeeece6, dash: 0x1a1a22, accent: 0xff3fd0, rough: 0.5, price: 35000 },
};

// Leve emisivo: de noche el interior se intuye (luz del cuadro).
const mat = (c, e = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, emissive: c, emissiveIntensity: 0.35, ...e });

// Extruye un perfil (z,y) a lo ancho entre x0 y x1 con bisel.
function slab(pts, x0, x1, bevel = 0.02) {
  const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.005, x1 - x0 - 2 * bevel), bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -x1 + bevel); g.rotateY(-Math.PI / 2);
  return toCreasedNormals(g, 0.7);
}

// Asiento baquet: banqueta, respaldo con orejetas y reposacabezas.
function seat(trim) {
  const g = new THREE.Group();
  const base = mat(trim.seat, { roughness: trim.rough }), ins = mat(trim.insert, { roughness: trim.rough }), acc = mat(trim.accent);
  const cushion = slab([[0.22, 0], [0.24, 0.07], [-0.22, 0.09], [-0.25, 0.02], [-0.22, -0.04], [0.18, -0.04]], -0.25, 0.25, 0.04);
  g.add(new THREE.Mesh(cushion, base));
  g.add(new THREE.Mesh(slab([[0.2, 0.075], [0.21, 0.1], [-0.18, 0.11], [-0.18, 0.085]], -0.14, 0.14, 0.015), ins));
  const back = new THREE.Group(); back.position.set(0, 0.08, -0.22); back.rotation.x = -0.22; g.add(back);
  back.add(new THREE.Mesh(slab([[0.02, 0], [0.04, 0.62], [-0.06, 0.64], [-0.1, 0.02]], -0.26, 0.26, 0.04), base));
  back.add(new THREE.Mesh(slab([[0.05, 0.08], [0.06, 0.52], [0.02, 0.52], [0.01, 0.08]], -0.13, 0.13, 0.012), ins));
  for (const s of [1, -1]) back.add(new THREE.Mesh(slab([[0.12, 0.05], [0.08, 0.5], [0.0, 0.52], [0.0, 0.05]], s > 0 ? 0.18 : -0.27, s > 0 ? 0.27 : -0.18, 0.03), base)); // orejetas
  const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.16, 4, 10).rotateZ(Math.PI / 2), base); head.position.set(0, 0.74, -0.04); back.add(head);
  const stitch = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.44, 0.005), acc); stitch.position.set(0.135, 0.3, 0.065); back.add(stitch);
  const st2 = stitch.clone(); st2.position.x = -0.135; back.add(st2);
  return g;
}

export function buildCockpit(design = null, trimId = 'negro') {
  const g = new THREE.Group();
  const shell = new THREE.Group(); g.add(shell);

  // ---------- Volante (fijo en todos los coches) ----------
  const wheel = new THREE.Group();
  wheel.position.set(DRIVER_X, 0.27, 0.06);
  wheel.rotation.set(-0.42, Math.PI, 0, 'YXZ');
  g.add(wheel);
  const wheelSpin = new THREE.Group(); wheel.add(wheelSpin);
  const rimM = mat(0x2a2a30, { roughness: 0.9 });
  wheelSpin.add(new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.019, 8, 28), rimM));
  const spoke = (rz) => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 0.018), mat(0x3a3a44, { metalness: 0.5, roughness: 0.4 })); s.rotation.z = rz; s.translateX(0.085); wheelSpin.add(s); };
  spoke(0); spoke(Math.PI); spoke(-Math.PI / 2);
  wheelSpin.add(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.05, 14).rotateX(Math.PI / 2), mat(0x1e1e24)));
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.03), mat(0xff3070, { emissive: 0xff3070 }));
  mark.position.y = 0.165; wheelSpin.add(mark); // marca a las 12

  // ---------- Cuadro de instrumentos (textura de canvas, pixel art) ----------
  const canvas = document.createElement('canvas');
  canvas.width = 160; canvas.height = 64;
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
  const gauge = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.17), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  gauge.rotation.set(-0.25, Math.PI, 0, 'YXZ');
  g.add(gauge);

  // ---------- Pantalla de la radio (la usa radio.js) ----------
  const rc = document.createElement('canvas'); rc.width = 96; rc.height = 24;
  const rtex = new THREE.CanvasTexture(rc); rtex.magFilter = THREE.NearestFilter; rtex.colorSpace = THREE.SRGBColorSpace;
  const radioScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.04), new THREE.MeshBasicMaterial({ map: rtex, toneMapped: false }));
  radioScreen.rotation.set(-0.2, Math.PI, 0, 'YXZ');
  g.add(radioScreen);
  const rctx = rc.getContext('2d');
  function drawRadio(text) {
    rctx.fillStyle = '#050a08'; rctx.fillRect(0, 0, 96, 24);
    rctx.fillStyle = '#5affc8'; rctx.font = 'bold 10px monospace'; rctx.textAlign = 'center';
    rctx.fillText(String(text).slice(0, 15), 48, 16); rtex.needsUpdate = true;
  }
  drawRadio('RADIO OFF');

  // ---------- Carcasa interior según coche y tapicería ----------
  function setDesign(d, trimKey = trimId) {
    trimId = trimKey;
    const trim = TRIMS[trimKey] || TRIMS.negro;
    shell.clear();
    const C = d?.cabin || { wsBase: [0.95, 0.3], wsTop: [0.1, 0.76], roofEnd: [-0.7, 0.76], baseW: 1.5, tumble: 0.24 };
    const belt = d?.belt?.[0]?.[1] ?? 0.31;
    const gHalf = y => C.baseW / 2 * (1 - C.tumble * Math.max(0, (y - C.wsBase[1]) / (C.wsTop[1] - C.wsBase[1])));
    const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); shell.add(o); return o; };
    const beam = (a, b, t, m) => {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
      const o = new THREE.Mesh(new THREE.CapsuleGeometry(t, len, 2, 8), m);
      o.position.copy(A).add(B).multiplyScalar(0.5);
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
      shell.add(o);
    };
    const dash = mat(trim.dash, { roughness: 0.85 }), soft = mat(trim.seat, { roughness: trim.rough }), accent = mat(trim.accent, { roughness: 0.5 });
    const black = mat(0x101014), roof = mat(0x2e2c36, { roughness: 1 });
    const iw = gHalf(belt) - 0.02; // medio ancho interior a la altura de la cintura

    // Salpicadero: perfil curvo extruido a lo ancho.
    const zb = C.wsBase[0], top = belt + 0.1;
    add(slab([[zb - 0.02, belt - 0.02], [zb - 0.1, top - 0.01], [0.42, top], [0.36, top - 0.04], [0.33, belt - 0.12], [0.38, -0.08], [zb - 0.05, -0.1]], -iw, iw, 0.03), dash);
    // Capilla del cuadro (visera curva) y caja.
    const hoodG = new THREE.CylinderGeometry(0.25, 0.25, 0.14, 16, 1, true, -Math.PI / 2, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.32, 1);
    const hood = add(hoodG, dash, DRIVER_X, top - 0.01, 0.43); hood.material = mat(trim.dash, { side: THREE.DoubleSide });
    gauge.position.set(DRIVER_X, top - 0.04, 0.41);
    // Toberas de aire (4) con lamas.
    for (const x of [-0.7, -0.08, 0.08, 0.62]) {
      const vx = x * iw / 0.72;
      add(new THREE.BoxGeometry(0.11, 0.06, 0.02), black, vx, top - 0.07, 0.355);
      for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(0.1, 0.006, 0.012), mat(0x4a4a52), vx, top - 0.09 + i * 0.02, 0.345);
    }
    // Consola central con radio y mandos de clima.
    add(slab([[0.36, top - 0.12], [0.3, -0.1], [-0.4, -0.1], [-0.4, 0.2], [0.05, 0.27], [0.33, 0.27]], -0.13, 0.17, 0.02), dash);
    add(new THREE.BoxGeometry(0.2, 0.07, 0.02), black, 0.02, top - 0.2, 0.33);
    radioScreen.position.set(0.02, top - 0.2, 0.318);
    for (const k of [-0.05, 0.02, 0.09]) add(new THREE.CylinderGeometry(0.018, 0.018, 0.02, 12).rotateX(Math.PI / 2), accent, k, top - 0.3, 0.31);
    // Moqueta.
    add(new THREE.BoxGeometry(iw * 2, 0.02, 2.0), mat(0x141218, { roughness: 1 }), 0, -0.13, -0.65);
    // Puertas: panel, apoyabrazos, tirador, altavoz y moldura superior.
    for (const s of [1, -1]) {
      const x = s * (iw + 0.01);
      add(new THREE.BoxGeometry(0.04, belt + 0.12, 1.5), dash, x, (belt - 0.13) / 2, -0.15);
      add(new THREE.BoxGeometry(0.05, 0.03, 1.5), soft, x - s * 0.01, belt - 0.01, -0.15);
      add(new THREE.BoxGeometry(0.2, 0.03, 1.75), dash, x + s * 0.08, belt + 0.012, -0.2); // remate superior de la puerta
      add(new THREE.BoxGeometry(0.07, 0.05, 0.4), soft, x - s * 0.04, belt - 0.15, -0.3);
      add(new THREE.BoxGeometry(0.02, 0.03, 0.12), accent, x - s * 0.03, belt - 0.06, 0.15);
      add(new THREE.CircleGeometry(0.06, 14), black, x - s * 0.025, -0.02, 0.25).rotation.y = -s * Math.PI / 2;
    }
    // Montantes A, travesaño del parabrisas, techo interior y retrovisor.
    for (const s of [1, -1]) beam([s * gHalf(C.wsBase[1]) * 0.94, C.wsBase[1] + 0.01, C.wsBase[0] - 0.03], [s * gHalf(C.wsTop[1]) * 0.94, C.wsTop[1] - 0.03, C.wsTop[0] - 0.02], 0.028, roof);
    add(new THREE.BoxGeometry(gHalf(C.wsTop[1]) * 1.9, 0.035, 0.05), roof, 0, C.wsTop[1] - 0.035, C.wsTop[0] - 0.03);
    const rl = C.wsTop[0] - C.roofEnd[0];
    add(new THREE.BoxGeometry(gHalf(C.wsTop[1]) * 1.9, 0.015, rl), roof, 0, C.wsTop[1] - 0.04, (C.wsTop[0] + C.roofEnd[0]) / 2);
    add(new THREE.BoxGeometry(0.2, 0.05, 0.015), black, 0, C.wsTop[1] - 0.1, C.wsTop[0] - 0.08);
    add(new THREE.BoxGeometry(0.02, 0.05, 0.02), black, 0, C.wsTop[1] - 0.065, C.wsTop[0] - 0.06);
    // Asientos (el del conductor se ve desde fuera y en tercera persona).
    for (const x of [DRIVER_X, -DRIVER_X]) { const st = seat(trim); st.position.set(x, -0.07, -0.55); shell.add(st); }
    // Columna de dirección.
    beam([DRIVER_X, 0.3, 0.08], [DRIVER_X, top - 0.1, 0.36], 0.03, dash);
  }
  setDesign(design, trimId);

  const ctx = canvas.getContext('2d');
  let last = '';
  function drawGauge(kmh, rpm, gear, redline, boost) {
    const key = `${Math.round(kmh)}|${Math.round(rpm / 50)}|${gear}|${Math.round(boost * 20)}`;
    if (key === last) return; last = key;
    ctx.fillStyle = '#06060c'; ctx.fillRect(0, 0, 160, 64);
    dial(ctx, 34, 34, 28, kmh / 260, '#4ef0ff', 'KM/H', 0);
    dial(ctx, 126, 34, 28, rpm / 8000, '#ff4fd8', 'x1000', redline / 8000);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center';
    ctx.fillText(gear < 0 ? 'R' : String(gear), 80, 30);
    ctx.font = 'bold 12px monospace'; ctx.fillStyle = '#4ef0ff';
    ctx.fillText(String(Math.round(kmh)).padStart(3, '0'), 80, 46);
    if (boost > 0.01) { ctx.fillStyle = '#ffb000'; ctx.fillRect(66, 52, 28 * boost, 4); }
    tex.needsUpdate = true;
  }
  return { group: g, wheel: wheelSpin, drawGauge, drawRadio, setDesign, get trim() { return trimId; } };
}

function dial(ctx, cx, cy, r, frac, color, label, red) {
  const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
  ctx.lineWidth = 2; ctx.strokeStyle = '#333a';
  ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();
  if (red) { ctx.strokeStyle = '#ff2040'; ctx.beginPath(); ctx.arc(cx, cy, r, a0 + (a1 - a0) * red, a1); ctx.stroke(); }
  ctx.strokeStyle = '#777';
  for (let i = 0; i <= 8; i++) {
    const a = a0 + (a1 - a0) * i / 8;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4)); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke();
  }
  const a = a0 + (a1 - a0) * Math.min(1, Math.max(0, frac));
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3)); ctx.stroke();
  ctx.fillStyle = '#888'; ctx.font = '7px monospace'; ctx.textAlign = 'center'; ctx.fillText(label, cx, cy + r - 2);
}
