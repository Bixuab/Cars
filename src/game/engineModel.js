// Motor visible por piezas (bajo el capó), en coordenadas del coche. 4 cilindros en línea, inventado ("TD-20").
// Bloque, culata con tapa de balancines rotulada, bobinas, colectores de tubo, alternador con correa,
// radiador con aletas, ventilador, batería, depósitos, servofreno, copelas y manguitos.
// El turbo cambia según el nivel. Materiales mate/satinados (sin brillos exagerados).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const m = (c, metal = 0.35, rough = 0.6, extra = {}) => new THREE.MeshStandardMaterial({ color: c, metalness: metal, roughness: rough, ...extra });
const rbox = (w, h, d, r = 0.015) => new RoundedBoxGeometry(w, h, d, 2, r);
const tube = (pts, r, seg = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, 8, false);

function labelTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#b81e28'; x.fillRect(0, 0, 256, 64);
  x.fillStyle = '#9a1820'; for (let i = 0; i < 256; i += 16) x.fillRect(i, 0, 6, 64); // nervios de fundición
  x.fillStyle = '#e8e4dc'; x.font = 'bold 30px sans-serif'; x.textAlign = 'center'; x.fillText('TD-20  TWIN CAM 16V', 128, 42);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function finsTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 32;
  const x = c.getContext('2d'); x.fillStyle = '#26282e'; x.fillRect(0, 0, 64, 32);
  x.fillStyle = '#3a3d45'; for (let i = 0; i < 64; i += 3) x.fillRect(i, 0, 1, 32);
  x.fillStyle = '#1a1b20'; for (let j = 0; j < 32; j += 8) x.fillRect(0, j, 64, 1);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildEngine() {
  const g = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); parent.add(o); return o; };
  const block = m(0x50535c, 0.4, 0.65), alu = m(0xa8acb4, 0.55, 0.45), cast = m(0x6c6e74, 0.45, 0.7), black = m(0x18181c, 0.1, 0.75),
    rubber = m(0x1c1c20, 0, 0.9), heat = m(0x7a5040, 0.5, 0.55), steel = m(0x8a8c92, 0.6, 0.4);

  // Bloque, cárter y culata.
  add(rbox(0.44, 0.3, 0.62, 0.03), block, 0.04, -0.03, 1.35);
  add(rbox(0.36, 0.1, 0.58, 0.02), black, 0.04, -0.2, 1.35);
  add(rbox(0.42, 0.09, 0.6, 0.02), alu, 0.04, 0.16, 1.35);
  // Tapa de balancines rotulada (lado superior con textura).
  const cover = add(rbox(0.32, 0.075, 0.54, 0.025), m(0xb81e28, 0.25, 0.5), 0.04, 0.24, 1.35);
  const lbl = add(new THREE.PlaneGeometry(0.5, 0.12).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), m(0xffffff, 0.2, 0.55, { map: labelTexture() }), 0.04, 0.279, 1.35);
  void cover; void lbl;
  add(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 12), m(0xe0b020, 0.1, 0.5), 0.12, 0.29, 1.12); // tapón del aceite
  // Bobinas (4) con conector.
  for (let i = 0; i < 4; i++) { const z = 1.17 + i * 0.12; add(rbox(0.05, 0.06, 0.05, 0.01), black, 0.0, 0.3, z); add(new THREE.BoxGeometry(0.03, 0.02, 0.02), m(0x6a6a70), -0.03, 0.31, z); }
  add(tube([[-0.04, 0.31, 1.1], [-0.06, 0.32, 1.35], [-0.04, 0.31, 1.62]], 0.008, 12), black);

  // Admisión (lado copiloto, +X): 4 runners curvos al plenum.
  for (let i = 0; i < 4; i++) { const z = 1.17 + i * 0.12; add(tube([[0.24, 0.14, z], [0.33, 0.18, z], [0.38, 0.13, z]], 0.022, 10), alu); }
  add(rbox(0.1, 0.12, 0.58, 0.04), alu, 0.42, 0.12, 1.35);                        // plenum
  add(new THREE.CylinderGeometry(0.045, 0.045, 0.07, 14).rotateX(Math.PI / 2), steel, 0.42, 0.13, 1.68); // mariposa
  // Escape (lado conductor, -X): 4 tubos que se juntan (4-1), color de calor.
  for (let i = 0; i < 4; i++) { const z = 1.17 + i * 0.12; add(tube([[-0.18, 0.08, z], [-0.27, 0.05, z], [-0.32, -0.04, 1.35 + (z - 1.35) * 0.3], [-0.33, -0.16, 1.4]], 0.02, 16), heat); }
  add(rbox(0.08, 0.08, 0.3, 0.02), m(0x9a9ca2, 0.5, 0.5), -0.27, 0.12, 1.35); // escudo térmico

  // Distribución, alternador, polea y correa (delante del motor).
  add(rbox(0.36, 0.34, 0.03, 0.01), black, 0.04, 0.03, 1.665);
  add(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 20).rotateX(Math.PI / 2), steel, 0.04, -0.1, 1.69);           // polea cigüeñal
  add(new THREE.CylinderGeometry(0.06, 0.06, 0.09, 16).rotateX(Math.PI / 2), alu, 0.25, 0.02, 1.68);            // alternador
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12).rotateX(Math.PI / 2), steel, 0.25, 0.02, 1.73);
  add(new THREE.TorusGeometry(0.12, 0.008, 6, 24).scale(1.2, 1, 1), rubber, 0.13, -0.05, 1.71);                // correa

  // Radiador con aletas, ventilador y manguitos.
  const fins = m(0xffffff, 0.3, 0.7, { map: finsTexture() });
  add(new THREE.BoxGeometry(1.04, 0.34, 0.04), [black, black, black, black, fins, black], 0, -0.02, 1.9);
  add(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 18).rotateX(Math.PI / 2), black, 0.04, -0.02, 1.86);
  for (let i = 0; i < 5; i++) { const b = add(new THREE.BoxGeometry(0.12, 0.03, 0.006), m(0x2a2a30), 0.04, -0.02, 1.845); b.rotation.z = i * Math.PI * 2 / 5; b.translateX(0.07); }
  add(tube([[0.3, 0.12, 1.88], [0.22, 0.2, 1.78], [0.1, 0.24, 1.66]], 0.022, 14), rubber);                  // manguito superior
  add(tube([[-0.3, -0.12, 1.88], [-0.2, -0.17, 1.75], [-0.05, -0.15, 1.66]], 0.022, 14), rubber);

  // Batería con bornes, depósitos, servofreno, caja de fusibles y copelas.
  add(rbox(0.2, 0.17, 0.14, 0.01), black, -0.48, 0.0, 1.05);
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.025, 8), m(0xd02020), -0.42, 0.095, 1.02);
  add(new THREE.CylinderGeometry(0.012, 0.012, 0.025, 8), m(0x303034), -0.54, 0.095, 1.02);
  add(rbox(0.11, 0.15, 0.11, 0.02), m(0xe8e4d0, 0, 0.4, { transparent: true, opacity: 0.85 }), 0.5, 0.04, 1.06);   // refrigerante
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), m(0x2050c0), 0.5, 0.125, 1.06);
  add(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 20).rotateX(Math.PI / 2), black, -0.28, 0.05, 0.97);        // servofreno
  add(rbox(0.06, 0.06, 0.05, 0.01), m(0xc8c4b0, 0, 0.5), -0.28, 0.12, 1.03);                                    // bomba de freno
  add(rbox(0.12, 0.08, 0.16, 0.015), black, 0.42, 0.06, 1.0);                                                   // fusibles
  for (const s of [1, -1]) { add(new THREE.CylinderGeometry(0.08, 0.1, 0.2, 16), cast, s * 0.53, 0.08, 1.3); add(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10), steel, s * 0.53, 0.19, 1.3); }

  // Piezas de admisión según nivel: se reconstruyen al cambiar.
  const turboGroup = new THREE.Group(); g.add(turboGroup);
  const looks = [
    null,
    { scale: 1.0, housing: m(0xc0c4cc, 0.5, 0.45), band: 0x9aa0aa, ic: false },
    { scale: 1.22, housing: m(0xa8aebb, 0.5, 0.45), band: 0x2a6aff, ic: true },
    { scale: 1.5, housing: m(0x9a8ad8, 0.55, 0.4), band: 0xff3fd0, ic: true, bov: true },
  ];
  function setTurbo(level) {
    turboGroup.clear();
    const T = (geo, mat, x, y, z) => add(geo, mat, x, y, z, turboGroup);
    if (level === 0) { // caja del filtro de aire de serie y tubo de goma
      T(rbox(0.24, 0.12, 0.3, 0.03), black, 0.38, 0.22, 1.82);
      T(tube([[0.38, 0.22, 1.67], [0.42, 0.17, 1.6], [0.42, 0.13, 1.7]], 0.04, 10), rubber, 0, 0, 0);
      return;
    }
    const L = looks[level], k = L.scale;
    // Turbo junto al colector de escape: turbina (caliente) + compresor ("caracol") y eje.
    const tx = -0.42, ty = 0.08, tz = 1.5;
    const snail = new THREE.TorusGeometry(0.07 * k, 0.042 * k, 10, 20).rotateY(Math.PI / 2);
    T(snail, heat, tx, ty, tz - 0.07 * k);
    T(snail.clone(), L.housing, tx, ty, tz + 0.08 * k);
    T(new THREE.CylinderGeometry(0.05 * k, 0.05 * k, 0.08 * k, 14).rotateX(Math.PI / 2), m(L.band, 0.4, 0.4), tx, ty, tz);
    T(new THREE.CylinderGeometry(0.045 * k, 0.055 * k, 0.1, 14).rotateX(Math.PI / 2), L.housing, tx, ty, tz + 0.19 * k);
    // Tubería de presión: del compresor, por delante del motor, a la mariposa (o al intercooler).
    const pipe = L.ic
      ? [[tx, ty, tz + 0.24 * k], [-0.4, 0.0, 1.78], [-0.42, -0.08, 1.97]]
      : [[tx, ty, tz + 0.24 * k], [-0.3, 0.2, 1.76], [0.2, 0.24, 1.78], [0.42, 0.14, 1.72]];
    T(tube(pipe, 0.03 * k, 20), L.housing, 0, 0, 0);
    if (L.ic) {
      T(tube([[0.42, -0.08, 1.97], [0.45, 0.06, 1.82], [0.42, 0.13, 1.72]], 0.03 * k, 16), L.housing, 0, 0, 0);
      T(new THREE.BoxGeometry(0.95, 0.2 * k, 0.05), [steel, steel, steel, steel, fins, steel], 0, -0.1, 1.97); // intercooler frontal
    }
    T(new THREE.CylinderGeometry(0.06 * k, 0.07 * k, 0.13, 14).rotateZ(Math.PI / 2), m(0x2a2a30, 0.1, 0.8), tx + 0.1, ty + 0.03, tz + 0.3 * k); // filtro cónico
    if (L.bov) T(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 12), m(0xff3f6a, 0.4, 0.4), 0.05, 0.25, 1.78); // válvula de descarga
  }
  setTurbo(0);
  return { group: g, setTurbo };
}
