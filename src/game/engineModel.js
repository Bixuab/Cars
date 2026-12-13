// Motor visible por piezas (bajo el capó), en coordenadas del coche. 4 cilindros en línea, inventado ("TD-20").
// Hecho comparando con fotos de vanos motor reales de los 90: tapa de balancines negra con placa central de
// aluminio, colector de admisión de fundición con runners, tubo de admisión negro grande cruzando, caja del
// filtro, radiador con travesaño, servofreno, bomba de freno con depósito, batería, fusibles, depósitos
// translúcidos, mazos de cables y manguitos. Materiales con suciedad/variación (no plástico de juguete).
// El turbo cambia según el nivel.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Ruido para variar color y rugosidad (fundición, plástico usado, polvo).
function noiseTex(base, spread, seed = 1, size = 128, scale = 2) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'), img = x.createImageData(size, size);
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const b = new THREE.Color(base);
  for (let i = 0; i < size * size; i++) {
    const k = 1 + (r() - 0.5) * spread + (r() < 0.02 ? -spread : 0);
    img.data[i * 4] = Math.min(255, b.r * 255 * k); img.data[i * 4 + 1] = Math.min(255, b.g * 255 * k); img.data[i * 4 + 2] = Math.min(255, b.b * 255 * k); img.data[i * 4 + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(scale, scale); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const M = (c, metal, rough, extra = {}) => new THREE.MeshStandardMaterial({ color: c, metalness: metal, roughness: rough, ...extra });
const rbox = (w, h, d, r = 0.012) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
const tube = (pts, r, seg = 24, rad = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, rad, false);

// Placa central de la tapa de balancines: aluminio con nervios y letras en relieve (marca inventada).
function plateTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#d8dbe0'); g.addColorStop(0.5, '#a9adb4'); g.addColorStop(1, '#c6c9ce');
  x.fillStyle = g; x.fillRect(0, 0, 512, 128);
  x.fillStyle = 'rgba(0,0,0,0.18)'; for (let i = 6; i < 512; i += 12) x.fillRect(i, 0, 2, 128);
  x.font = 'bold 54px sans-serif'; x.textAlign = 'center';
  x.fillStyle = '#222428'; x.fillText('TD20  TWIN CAM', 256, 74);
  x.font = 'bold 22px sans-serif'; x.fillStyle = '#3a3c42'; x.fillText('INTERCOOLED · 16 VALVE', 256, 108);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function finsTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const x = c.getContext('2d'); x.fillStyle = '#2a2c32'; x.fillRect(0, 0, 128, 64);
  x.fillStyle = '#4a4d56'; for (let i = 0; i < 128; i += 3) x.fillRect(i, 0, 1, 64);
  x.fillStyle = '#16171b'; for (let j = 0; j < 64; j += 6) x.fillRect(0, j, 128, 1);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 2); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function batteryTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d'); x.fillStyle = '#e9e9e4'; x.fillRect(0, 0, 256, 128);
  x.fillStyle = '#2050a8'; x.fillRect(0, 80, 256, 30); x.fillStyle = '#fff'; x.font = 'bold 22px sans-serif'; x.fillText('HIKARI 55B24', 30, 103);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildEngine() {
  const g = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0, parent = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); parent.add(o); return o; };
  const cast = M(0xffffff, 0.55, 0.55, { map: noiseTex(0x9a9ea6, 0.25, 3), roughnessMap: noiseTex(0x808080, 0.5, 5) });
  const castDark = M(0xffffff, 0.45, 0.65, { map: noiseTex(0x5a5d64, 0.3, 7) });
  const crinkle = M(0xffffff, 0.15, 0.7, { map: noiseTex(0x1c1c20, 0.5, 11, 128, 6) });
  const plastic = M(0xffffff, 0.05, 0.62, { map: noiseTex(0x1a1a1d, 0.3, 13) });
  const rubber = M(0x151517, 0, 0.88), steel = M(0x8c8f96, 0.75, 0.35), heat = M(0xffffff, 0.55, 0.5, { map: noiseTex(0x6e5446, 0.35, 17) });
  const brass = M(0xb89a4a, 0.8, 0.35), wire = M(0x101012, 0, 0.75);
  const translucent = M(0xe8e6d8, 0, 0.35, { transparent: true, opacity: 0.8 });
  const fluid = (c) => M(c, 0, 0.4);

  // ---------- Motor: bloque, culata, tapa de balancines ----------
  const ex = 0.02, ez = 1.38; // centro del motor
  add(rbox(0.42, 0.32, 0.6, 0.03), castDark, ex, -0.05, ez);                       // bloque
  add(rbox(0.36, 0.1, 0.56, 0.02), plastic, ex, -0.23, ez);                          // cárter
  add(rbox(0.4, 0.1, 0.6, 0.02), cast, ex, 0.15, ez);                               // culata
  add(rbox(0.33, 0.07, 0.57, 0.03), crinkle, ex, 0.23, ez);                          // tapa de balancines (negra rugosa)
  for (let i = 0; i < 10; i++) add(new THREE.CylinderGeometry(0.007, 0.007, 0.012, 8), steel, ex + (i % 2 ? 0.15 : -0.15), 0.26, ez - 0.25 + (i >> 1) * 0.125); // tornillos
  // Placa central de aluminio (tapa de bobinas) rotulada.
  const plate = add(rbox(0.13, 0.025, 0.42, 0.01), M(0xffffff, 0.5, 0.45), ex, 0.275, ez);
  add(new THREE.PlaneGeometry(0.42, 0.11).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2), M(0xffffff, 0.45, 0.4, { map: plateTexture() }), ex, 0.289, ez);
  void plate;
  add(new THREE.CylinderGeometry(0.026, 0.026, 0.025, 16), M(0x1a1a1c, 0.1, 0.5), ex + 0.11, 0.275, ez - 0.22);   // tapón del aceite
  add(new THREE.CylinderGeometry(0.018, 0.02, 0.012, 16), brass, ex + 0.11, 0.29, ez - 0.22);
  // Respiradero y PCV.
  add(tube([[ex - 0.1, 0.26, ez - 0.27], [ex - 0.12, 0.3, ez - 0.36], [ex - 0.02, 0.28, ez - 0.44]], 0.012, 12), rubber);

  // ---------- Admisión (lado +X): colector de fundición con 4 runners y plenum ----------
  for (let i = 0; i < 4; i++) { const z = ez - 0.21 + i * 0.14; add(tube([[0.2, 0.14, z], [0.29, 0.2, z], [0.34, 0.17, z], [0.35, 0.1, z]], 0.026, 14), cast); }
  add(rbox(0.11, 0.15, 0.62, 0.04), cast, 0.37, 0.1, ez);                            // plenum
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.07, 18).rotateX(Math.PI / 2), cast, 0.37, 0.12, ez + 0.34);   // mariposa
  add(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 14).rotateZ(Math.PI / 2), steel, 0.42, 0.12, ez + 0.34);
  // Inyectores y riel de combustible.
  add(new THREE.CylinderGeometry(0.01, 0.01, 0.55, 8).rotateX(Math.PI / 2), steel, 0.22, 0.2, ez);
  for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.01, 0.008, 0.05, 8), M(0x303034, 0.2, 0.5), 0.22, 0.17, ez - 0.21 + i * 0.14);

  // ---------- Escape (lado -X): colector 4-1 con escudo térmico ----------
  for (let i = 0; i < 4; i++) { const z = ez - 0.21 + i * 0.14; add(tube([[-0.18, 0.1, z], [-0.26, 0.07, z], [-0.31, -0.02, ez + (z - ez) * 0.3], [-0.32, -0.16, ez + 0.05]], 0.021, 16), heat); }
  add(rbox(0.035, 0.14, 0.5, 0.01), M(0xb0b3b9, 0.6, 0.45), -0.29, 0.06, ez);         // escudo térmico

  // ---------- Distribución y accesorios (delante) ----------
  add(rbox(0.36, 0.36, 0.03, 0.01), plastic, ex, 0.02, ez + 0.315);
  add(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 24).rotateX(Math.PI / 2), steel, ex, -0.12, ez + 0.34);
  add(new THREE.CylinderGeometry(0.062, 0.062, 0.1, 20).rotateX(Math.PI / 2), cast, 0.24, 0.0, ez + 0.32);       // alternador
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 14).rotateX(Math.PI / 2), steel, 0.24, 0.0, ez + 0.38);
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.09, 18).rotateX(Math.PI / 2), cast, -0.2, -0.08, ez + 0.33);      // bomba de dirección
  add(new THREE.TorusGeometry(0.15, 0.008, 6, 32).scale(1.3, 0.9, 1), rubber, 0.03, -0.05, ez + 0.365);         // correa

  // ---------- Radiador, travesaño, ventilador ----------
  const fins = M(0xffffff, 0.3, 0.7, { map: finsTexture() });
  add(new THREE.BoxGeometry(1.0, 0.36, 0.045), [plastic, plastic, plastic, plastic, fins, plastic], 0, -0.06, 1.88);
  add(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 24).rotateX(Math.PI / 2), plastic, ex, -0.06, 1.845);          // carcasa ventilador
  add(rbox(1.08, 0.05, 0.09, 0.01), plastic, 0, 0.14, 1.9);                         // travesaño superior
  add(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 16), steel, 0.32, 0.175, 1.89); // tapón del radiador
  add(rbox(0.06, 0.02, 0.05, 0.005), steel, 0, 0.17, 1.93);                          // cierre del capó
  add(tube([[0.32, 0.12, 1.86], [0.26, 0.18, 1.78], [0.12, 0.2, ez + 0.32]], 0.022, 16), rubber);
  add(tube([[-0.3, -0.16, 1.86], [-0.2, -0.2, 1.75], [-0.05, -0.17, ez + 0.32]], 0.022, 16), rubber);

  // ---------- Servofreno, bomba de freno y depósito (contra el cortafuegos, lado conductor) ----------
  add(new THREE.CylinderGeometry(0.12, 0.12, 0.09, 28).rotateX(Math.PI / 2), plastic, -0.33, 0.04, 1.0);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.16, 14).rotateX(Math.PI / 2), cast, -0.33, 0.06, 1.12);
  add(rbox(0.07, 0.06, 0.05, 0.012), translucent, -0.33, 0.12, 1.1);
  add(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 14), M(0xe8c020, 0, 0.45), -0.33, 0.16, 1.1);
  add(tube([[-0.33, 0.06, 1.2], [-0.4, 0.04, 1.3], [-0.5, 0.0, 1.35]], 0.005, 12), steel);   // tubos de freno
  add(tube([[-0.33, 0.07, 1.2], [-0.38, 0.06, 1.26], [-0.5, 0.03, 1.3]], 0.005, 12), steel);

  // ---------- Batería, fusibles, depósitos ----------
  const bat = add(rbox(0.22, 0.17, 0.13, 0.008), [M(0xffffff, 0, 0.5, { map: batteryTexture() }), M(0xe9e9e4, 0, 0.5), M(0xe9e9e4, 0, 0.5), M(0xe9e9e4, 0, 0.5), M(0xffffff, 0, 0.5, { map: batteryTexture() }), M(0xe9e9e4, 0, 0.5)], -0.5, 0.02, 1.66);
  void bat;
  for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(0.011, 0.011, 0.012, 10), M(0xe04a6a, 0, 0.5), -0.58 + i * 0.032, 0.112, 1.66);
  add(rbox(0.04, 0.03, 0.04, 0.005), M(0xc81e24, 0, 0.5), -0.42, 0.115, 1.62);      // cubre borne +
  add(tube([[-0.42, 0.12, 1.62], [-0.36, 0.14, 1.55], [-0.25, 0.05, ez + 0.2]], 0.012, 14), M(0xc81e24, 0, 0.6));
  add(rbox(0.14, 0.09, 0.2, 0.015), plastic, -0.5, 0.03, 1.32);                      // caja de fusibles
  add(rbox(0.12, 0.012, 0.18, 0.004), M(0x2a2a2e, 0.1, 0.55), -0.5, 0.08, 1.32);
  add(rbox(0.1, 0.16, 0.1, 0.02), translucent, 0.5, 0.04, 1.08);                     // refrigerante
  add(rbox(0.09, 0.05, 0.09, 0.015), fluid(0x2ad060), 0.5, -0.01, 1.08);
  add(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 14), M(0x202024, 0, 0.5), 0.5, 0.13, 1.08);
  add(new THREE.CylinderGeometry(0.04, 0.04, 0.09, 16), translucent, 0.46, 0.06, 1.62); // dirección asistida
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.015, 14), M(0x202024, 0, 0.5), 0.46, 0.11, 1.62);
  add(rbox(0.1, 0.13, 0.14, 0.02), M(0x1f3a8a, 0, 0.5, { transparent: true, opacity: 0.85 }), 0.5, 0.03, 1.84); // limpiaparabrisas

  // ---------- Mazos de cables (tubo corrugado negro) ----------
  add(tube([[-0.5, 0.1, 1.42], [-0.3, 0.2, 1.2], [0.0, 0.24, 1.05], [0.3, 0.2, 1.0], [0.45, 0.12, 1.15]], 0.012, 40), wire);
  add(tube([[0.42, 0.06, 1.0], [0.4, 0.16, ez - 0.1], [0.3, 0.22, ez + 0.2], [0.22, 0.2, ez + 0.3]], 0.009, 30), wire);
  add(tube([[-0.5, 0.06, 1.42], [-0.45, 0.04, 1.6], [-0.3, 0.05, 1.75]], 0.009, 20), wire);

  // ---------- Admisión de serie / turbo (según nivel) ----------
  const turboGroup = new THREE.Group(); g.add(turboGroup);
  const looks = [
    null,
    { scale: 1.0, housing: M(0xc0c4cc, 0.6, 0.45), pipe: M(0xb8bcc4, 0.7, 0.35), band: 0x9aa0aa, ic: false },
    { scale: 1.2, housing: M(0xa8aebb, 0.6, 0.45), pipe: M(0xc8ccd4, 0.8, 0.25), band: 0x2a6aff, ic: true },
    { scale: 1.45, housing: M(0x9a8ad8, 0.6, 0.4), pipe: M(0xd8dce4, 0.85, 0.2), band: 0xff3fd0, ic: true, bov: true },
  ];
  function setTurbo(level) {
    turboGroup.clear();
    const T = (geo, mat, x = 0, y = 0, z = 0) => add(geo, mat, x, y, z, turboGroup);
    // Caja del filtro (esquina delantera derecha) y tubo negro grande hasta la mariposa, como en los vanos reales.
    T(rbox(0.26, 0.13, 0.3, 0.03), plastic, 0.36, 0.06, 1.66);
    T(rbox(0.24, 0.02, 0.28, 0.01), M(0x232326, 0.05, 0.6), 0.36, 0.13, 1.66);
    for (const zz of [1.53, 1.79]) T(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 8), steel, 0.48, 0.13, zz); // cierres
    if (level === 0) {
      T(tube([[0.3, 0.1, 1.51], [0.3, 0.14, 1.44], [0.36, 0.13, ez + 0.37]], 0.045, 16, 14), rubber);
      return;
    }
    const L = looks[level], k = L.scale;
    T(tube([[0.25, 0.1, 1.54], [0.05, 0.16, 1.56], [-0.25, 0.14, 1.55], [-0.36, 0.1, 1.5]], 0.045, 30, 14), rubber); // filtro -> compresor (cruza delante)
    const tx = -0.4, ty = 0.06, tz = 1.42;
    const snail = new THREE.TorusGeometry(0.065 * k, 0.04 * k, 12, 24).rotateY(Math.PI / 2);
    T(snail, heat, tx, ty, tz - 0.07 * k);
    T(snail.clone(), L.housing, tx, ty, tz + 0.08 * k);
    T(new THREE.CylinderGeometry(0.048 * k, 0.048 * k, 0.08 * k, 16).rotateX(Math.PI / 2), M(L.band, 0.5, 0.4), tx, ty, tz);
    const pipe = L.ic
      ? [[tx, ty, tz + 0.18 * k], [-0.42, -0.02, 1.76], [-0.44, -0.12, 1.96]]
      : [[tx, ty, tz + 0.18 * k], [-0.3, 0.12, 1.72], [0.15, 0.16, 1.74], [0.37, 0.12, ez + 0.37]];
    T(tube(pipe, 0.032 * k, 24, 14), L.pipe);
    if (L.ic) {
      T(tube([[0.44, -0.12, 1.96], [0.46, 0.04, 1.8], [0.37, 0.12, ez + 0.37]], 0.032 * k, 20, 14), L.pipe);
      T(new THREE.BoxGeometry(0.95, 0.2 * k, 0.05), [steel, steel, steel, steel, fins, steel], 0, -0.16, 1.97); // intercooler
    }
    if (L.bov) T(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 14), M(0xff3f6a, 0.5, 0.4), 0.05, 0.19, 1.74);
  }
  setTurbo(0);
  return { group: g, setTurbo };
}
