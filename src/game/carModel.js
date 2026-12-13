// Coche provisional low-poly hecho por código: "Kaze RS" (modelo inventado, sin marcas).
import * as THREE from 'three';
import { CAR_DIMS } from '../sim/carPhysics.js';

const flat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.5, metalness: 0.2, ...extra });

// Caja cuyas caras superiores se desplazan (para parabrisas inclinados).
function cabinGeometry(w, h, d, frontIn, backIn, topScale) {
  const g = new THREE.BoxGeometry(w, h, d);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0) {
      p.setX(i, p.getX(i) * topScale);
      p.setZ(i, p.getZ(i) > 0 ? p.getZ(i) - frontIn : p.getZ(i) + backIn);
    }
  }
  g.computeVertexNormals();
  return g;
}

export function buildCar(color = 0x1fb6ff) {
  const root = new THREE.Group();
  const exterior = new THREE.Group();
  root.add(exterior);
  const paint = flat(color, { metalness: 0.5, roughness: 0.35 });
  const dark = flat(0x15151b);
  const glass = flat(0x0a1022, { metalness: 0.9, roughness: 0.1 });

  const add = (geo, mat, x, y, z, parent = exterior) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  // Carrocería baja por piezas: capó (cuña), maletero y laterales; abierta en la cabina para el interior.
  // Morro: aletas, paragolpes, hueco del motor y capó con bisagra (se abre en el garaje).
  const wedge = (w, x) => { const g = new THREE.BoxGeometry(w, 0.5, 1.3); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0 && p.getZ(i) > 0) p.setY(i, p.getY(i) - 0.1); g.computeVertexNormals(); return add(g, paint, x, 0.05, 1.45); };
  wedge(0.14, 0.79); wedge(0.14, -0.79);
  add(new THREE.BoxGeometry(1.46, 0.3, 0.12), paint, 0, -0.04, 2.04);       // paragolpes
  add(new THREE.BoxGeometry(1.46, 0.05, 1.3), dark, 0, -0.16, 1.45);        // fondo del hueco
  add(new THREE.BoxGeometry(1.46, 0.45, 0.04), dark, 0, 0.05, 0.81);        // cortafuegos
  const hood = new THREE.Group(); hood.position.set(0, 0.3, 0.8); exterior.add(hood);
  const hoodPlate = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.035, 1.32), paint);
  hoodPlate.position.set(0, -0.018, 0.66); hood.add(hoodPlate);
  hood.rotation.x = Math.atan2(0.1, 1.3);                                    // inclinado como la cuña
  const hoodClosed = hood.rotation.x;
  add(new THREE.BoxGeometry(1.72, 0.5, 0.8), paint, 0, 0.05, -1.7);
  for (const x of [0.8, -0.8]) add(new THREE.BoxGeometry(0.12, 0.5, 2.1), paint, x, 0.05, -0.25);
  add(new THREE.BoxGeometry(1.5, 0.06, 2.1), dark, 0, -0.17, -0.25); // suelo
  add(new THREE.BoxGeometry(1.76, 0.12, 4.24), dark, 0, -0.2, 0); // faldón
  // Cabina con lunas.
  // (la cabina se oculta en primera persona; el capó sigue visible)
  const cabin = new THREE.Group(); exterior.add(cabin);
  add(cabinGeometry(1.5, 0.52, 2.1, 0.45, 0.45, 0.88), glass, 0, 0.56, -0.25, cabin);
  add(new THREE.BoxGeometry(1.22, 0.04, 1.2), paint, 0, 0.83, -0.25, cabin); // techo
  // Alerón trasero.
  add(new THREE.BoxGeometry(1.6, 0.05, 0.3), dark, 0, 0.55, -1.95, cabin);
  add(new THREE.BoxGeometry(0.06, 0.25, 0.15), dark, 0.6, 0.42, -1.95);
  add(new THREE.BoxGeometry(0.06, 0.25, 0.15), dark, -0.6, 0.42, -1.95);
  // Faros y pilotos (brillan).
  const head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d6, emissiveIntensity: 2 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xff2030, emissive: 0xff1020, emissiveIntensity: 1.2 });
  add(new THREE.BoxGeometry(0.42, 0.1, 0.05), head, 0.55, 0.1, 2.1);
  add(new THREE.BoxGeometry(0.42, 0.1, 0.05), head, -0.55, 0.1, 2.1);
  const tl = add(new THREE.BoxGeometry(1.5, 0.09, 0.05), tail, 0, 0.18, -2.11);
  add(new THREE.BoxGeometry(0.5, 0.12, 0.04), dark, 0, -0.05, 2.12); // rejilla

  // Ruedas: pivote (dirección) -> giro (rodar).
  const tireMat = flat(0x111114), rimMat = flat(0xb8bcc8, { metalness: 0.8, roughness: 0.3 });
  const r = CAR_DIMS.wheelRadius;
  const tireGeo = new THREE.CylinderGeometry(r, r, 0.24, 12).rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(r * 0.62, r * 0.62, 0.25, 6).rotateZ(Math.PI / 2);
  const wheels = CAR_DIMS.wheels.map(w => {
    const pivot = new THREE.Group(); const spin = new THREE.Group();
    pivot.add(spin); spin.add(new THREE.Mesh(tireGeo, tireMat)); spin.add(new THREE.Mesh(rimGeo, rimMat));
    pivot.position.set(w.x, -0.25, w.z);
    root.add(pivot);
    return { pivot, spin };
  });

  // Luces reales de los faros.
  const lights = [];
  for (const x of [0.55, -0.55]) {
    const s = new THREE.SpotLight(0xfff1d0, 30, 45, 0.45, 0.5, 1.6);
    s.position.set(x, 0.1, 2.1); s.target.position.set(x * 0.5, -0.6, 14);
    root.add(s, s.target); lights.push(s);
  }
  const setHood = open => { hood.rotation.x = hoodClosed - open * 1.15; };
  return { root, exterior, cabin, wheels, tailLight: tl, lights, setHood };
}
