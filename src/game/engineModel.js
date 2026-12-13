// Motor visible por piezas (bajo el capó), en coordenadas del coche. El turbo cambia según el nivel.
import * as THREE from 'three';

const m = (c, metal = 0.6, rough = 0.45, extra = {}) => new THREE.MeshStandardMaterial({ color: c, metalness: metal, roughness: rough, flatShading: true, ...extra });

export function buildEngine() {
  const g = new THREE.Group();
  const add = (geo, mat, x, y, z, parent = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); parent.add(o); return o; };
  const block = m(0x4a4c55), alu = m(0xb8bcc6, 0.8, 0.35), black = m(0x15151a, 0.2, 0.8), rubber = m(0x202024, 0, 0.9);

  // Bloque, culata y tapa de balancines roja con 4 bujías.
  add(new THREE.BoxGeometry(0.46, 0.28, 0.6), block, 0.04, -0.02, 1.35);
  add(new THREE.BoxGeometry(0.42, 0.08, 0.56), alu, 0.04, 0.16, 1.35);
  add(new THREE.BoxGeometry(0.34, 0.07, 0.5), m(0xc0242c, 0.4, 0.4), 0.04, 0.235, 1.35);
  for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.018, 0.018, 0.06, 6), black, 0.04, 0.29, 1.17 + i * 0.12);
  // Colector de admisión (lado copiloto, +X) y de escape (lado conductor, -X).
  for (let i = 0; i < 4; i++) {
    add(new THREE.BoxGeometry(0.16, 0.04, 0.05), alu, 0.32, 0.12, 1.17 + i * 0.12);
    add(new THREE.BoxGeometry(0.14, 0.04, 0.05), m(0x7a5a48, 0.7, 0.5), -0.24, 0.05, 1.17 + i * 0.12);
  }
  add(new THREE.BoxGeometry(0.1, 0.1, 0.56), alu, 0.42, 0.12, 1.35);               // plenum
  add(new THREE.BoxGeometry(0.06, 0.06, 0.5), m(0x7a5a48, 0.7, 0.5), -0.33, 0.03, 1.35); // colector escape
  // Radiador, ventilador, batería, depósito.
  add(new THREE.BoxGeometry(1.2, 0.34, 0.05), m(0x2a2c33, 0.5, 0.6), 0, 0.02, 1.93);
  add(new THREE.CylinderGeometry(0.15, 0.15, 0.03, 8).rotateX(Math.PI / 2), black, 0.04, 0.02, 1.87);
  add(new THREE.BoxGeometry(0.2, 0.17, 0.14), black, -0.52, 0.02, 1.0);
  add(new THREE.BoxGeometry(0.03, 0.03, 0.03), m(0xd02020), -0.47, 0.12, 1.0);
  add(new THREE.BoxGeometry(0.12, 0.16, 0.12), m(0xe8e4d0, 0, 0.5, { transparent: true, opacity: 0.8 }), 0.55, 0.05, 1.05);

  // Piezas de admisión según nivel: se reconstruyen al cambiar.
  const turboGroup = new THREE.Group(); g.add(turboGroup);
  const looks = [
    null,
    { scale: 1.0, housing: m(0xe0e4ec, 0.7, 0.3), band: 0x9aa0aa, ic: false },
    { scale: 1.25, housing: m(0xb0b6c4, 0.7, 0.3), band: 0x2a6aff, ic: true },
    { scale: 1.55, housing: m(0xa898e8, 0.8, 0.25), band: 0xff3fd0, ic: true, bov: true },
  ];
  function setTurbo(level) {
    turboGroup.clear();
    const T = (geo, mat, x, y, z) => add(geo, mat, x, y, z, turboGroup);
    if (level === 0) { // filtro de aire de serie y tubo
      T(new THREE.BoxGeometry(0.24, 0.12, 0.3), black, 0.5, 0.12, 1.75);
      T(new THREE.CylinderGeometry(0.045, 0.045, 0.3, 8).rotateX(Math.PI / 2), rubber, 0.42, 0.13, 1.55);
      return;
    }
    const L = looks[level], k = L.scale;
    // Turbo junto al colector de escape: carcasa de turbina + compresor ("caracol") y eje.
    const tx = -0.45, ty = 0.2, tz = 1.6;
    const snail = new THREE.TorusGeometry(0.075 * k, 0.045 * k, 6, 12).rotateY(Math.PI / 2);
    T(snail, m(0xa06a48, 0.7, 0.5), tx, ty, tz - 0.07 * k);                         // turbina (caliente)
    T(snail.clone(), L.housing, tx, ty, tz + 0.08 * k);                               // compresor
    T(new THREE.CylinderGeometry(0.05 * k, 0.05 * k, 0.08 * k, 8).rotateX(Math.PI / 2), m(L.band, 0.6, 0.3), tx, ty, tz);
    T(new THREE.CylinderGeometry(0.04 * k, 0.05 * k, 0.12, 8).rotateX(Math.PI / 2), L.housing, tx, ty, tz + 0.2 * k);
    // Tubo de admisión al plenum pasando por delante del motor.
    T(new THREE.BoxGeometry(0.85, 0.06 * k, 0.06 * k), L.housing, 0.0, 0.2, 1.8);
    T(new THREE.BoxGeometry(0.05, 0.12, 0.05), L.housing, tx, 0.1, tz - 0.05); // bajante del escape
    T(new THREE.BoxGeometry(0.06 * k, 0.06 * k, 0.2), L.housing, 0.42, 0.17, 1.7);
    T(new THREE.CylinderGeometry(0.06 * k, 0.06 * k, 0.12, 8), m(0x2a2a30, 0.2, 0.7), 0.42, 0.22, 1.58);  // filtro cónico
    if (L.ic) { // intercooler delante del radiador
      T(new THREE.BoxGeometry(1.0, 0.22 * k, 0.06), m(0xd0d4dc, 0.9, 0.3), 0, -0.02, 2.0);
      T(new THREE.BoxGeometry(0.05, 0.05, 0.25), L.housing, -0.48, 0.04, 1.88);
    }
    if (L.bov) T(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 8), m(0xff3f6a, 0.6, 0.3), 0.15, 0.23, 1.78); // válvula de descarga
  }
  setTurbo(0);
  return { group: g, setTurbo };
}
