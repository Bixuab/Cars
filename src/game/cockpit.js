// Interior para la cámara en primera persona: salpicadero, volante que gira y cuadro con cuentakilómetros.
// Conducción a la derecha (Japón): el conductor va en x = -0.38.
import * as THREE from 'three';

export const DRIVER_X = -0.38;
export const EYE = new THREE.Vector3(DRIVER_X, 0.67, -0.45);

// Leve emisivo: de noche el interior se intuye (luz del cuadro).
const mat = (c, e = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.8, emissive: c, emissiveIntensity: 0.45, ...e });

export function buildCockpit() {
  const g = new THREE.Group();
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
  // Viga entre dos puntos (montantes).
  const beam = (a, b, t, m) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
    const o = new THREE.Mesh(new THREE.BoxGeometry(t, len, t), m);
    o.position.copy(A).add(B).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    g.add(o);
  };
  const dash = mat(0x2c2a36), trim = mat(0x4a4758), roof = mat(0x3a3846), seat = mat(0x2a1f2e);

  add(new THREE.BoxGeometry(1.48, 0.5, 0.55), dash, 0, 0.16, 0.53);          // salpicadero
  add(new THREE.BoxGeometry(1.44, 0.02, 2.0), mat(0x141218), 0, -0.13, -0.65); // moqueta
  add(new THREE.BoxGeometry(0.48, 0.025, 0.09), dash, DRIVER_X, 0.6, 0.45);  // visera del cuadro
  add(new THREE.BoxGeometry(0.5, 0.2, 0.04), dash, DRIVER_X, 0.5, 0.47);  // caja del cuadro
  add(new THREE.BoxGeometry(1.44, 0.03, 1.6), roof, 0, 0.83, -0.5);          // techo interior
  beam([0.72, 0.33, 0.8], [0.63, 0.82, 0.35], 0.06, trim);                    // montantes A
  beam([-0.72, 0.33, 0.8], [-0.63, 0.82, 0.35], 0.06, trim);
  add(new THREE.BoxGeometry(1.3, 0.05, 0.08), trim, 0, 0.82, 0.35);          // marco parabrisas
  for (const x of [0.72, -0.72]) { add(new THREE.BoxGeometry(0.06, 0.08, 2.0), trim, x, 0.32, -0.25); add(new THREE.BoxGeometry(0.04, 0.45, 2.0), dash, x, 0.06, -0.25); } // puertas
  add(new THREE.BoxGeometry(0.24, 0.4, 0.75), dash, 0.02, 0.1, 0.0);           // consola central
  add(new THREE.BoxGeometry(0.5, 0.7, 0.12), seat, -DRIVER_X, 0.3, -0.8);
  add(new THREE.BoxGeometry(0.5, 0.12, 0.5), seat, -DRIVER_X, 0.02, -0.55);  // asiento copiloto
  add(new THREE.BoxGeometry(0.26, 0.04, 0.12), mat(0x111111), 0, 0.76, 0.33); // retrovisor

  // Volante.
  const wheel = new THREE.Group();
  wheel.position.set(DRIVER_X, 0.34, 0.04);
  wheel.rotation.set(-0.45, Math.PI, 0, 'YXZ');
  g.add(wheel);
  const wheelSpin = new THREE.Group(); wheel.add(wheelSpin);
  const rim = mat(0x4a4a58);
  wheelSpin.add(new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 6, 18), rim));
  const spoke = (rz) => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.02), mat(0x3b3b44)); s.rotation.z = rz; s.translateX(0.08); wheelSpin.add(s); };
  spoke(0); spoke(Math.PI); spoke(-Math.PI / 2);
  wheelSpin.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 8).rotateX(Math.PI / 2), mat(0x3b3b44)));
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.025, 0.03), mat(0xff3070, { emissive: 0xff3070 }));
  mark.position.y = 0.16; wheelSpin.add(mark); // marca a las 12
  // Columna de dirección.
  beam([DRIVER_X, 0.34, 0.06], [DRIVER_X, 0.25, 0.3], 0.05, dash);


  // Cuadro de instrumentos con textura de canvas (pixel art).
  const canvas = document.createElement('canvas');
  canvas.width = 160; canvas.height = 64;
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
  const gauge = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.18), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  gauge.position.set(DRIVER_X, 0.5, 0.435);
  // La cara visible del plano mira al conductor (-Z), inclinada hacia arriba.
  gauge.rotation.set(-0.25, Math.PI, 0, 'YXZ');
  g.add(gauge);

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
  return { group: g, wheel: wheelSpin, drawGauge };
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
