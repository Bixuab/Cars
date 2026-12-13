// Brazos del conductor y palanca de cambios animada.
// Al cambiar: la mano izquierda suelta el volante, va a la palanca, mete la marcha y vuelve.
import * as THREE from 'three';
import { Engine } from '../sim/engine.js';
import { DRIVER_X } from './cockpit.js';

const mat = (c) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.9, emissive: c, emissiveIntensity: 0.35 });
const ease = t => t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
const clamp01 = t => Math.min(1, Math.max(0, t));

// Posición de cada marcha en la rejilla H: [lado (-1 izq..1 der), delante(+1)/detrás(-1)].
const GATE = { 1: [-1, 1], 2: [-1, -1], 3: [0, 1], 4: [0, -1], 5: [1, 1], 6: [1, -1], '-1': [1.6, -1] };
const RETURN_TIME = 0.25;

export class Driver {
  constructor(cockpit) {
    this.cockpit = cockpit;
    const g = cockpit.group;
    // Palanca: pivote en la base.
    this.lever = new THREE.Group();
    this.lever.position.set(0.02, 0.31, 0.1);
    g.add(this.lever);
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.15, 0.02), mat(0x777784));
    stick.position.y = 0.075; this.lever.add(stick);
    this.knob = new THREE.Mesh(new THREE.IcosahedronGeometry(0.028, 0), mat(0x202028));
    this.knob.position.y = 0.16; this.lever.add(this.knob);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.09), mat(0x1a1a20));
    boot.position.set(0.02, 0.31, 0.1); g.add(boot);

    // Brazos: hombro -> codo -> mano.
    const sleeve = mat(0x2d2648), skin = mat(0xb88866);
    const seg = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 1), sleeve); g.add(m); return m; };
    const hand = () => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.09), skin); g.add(m); return m; };
    this.arms = [
      { side: 1, shoulder: new THREE.Vector3(DRIVER_X + 0.21, 0.5, -0.5), upper: seg(), fore: seg(), hand: hand(), grip: new THREE.Vector3(-0.16, 0, 0.02) },
      { side: -1, shoulder: new THREE.Vector3(DRIVER_X - 0.21, 0.5, -0.5), upper: seg(), fore: seg(), hand: hand(), grip: new THREE.Vector3(0.16, 0, 0.02) },
    ];
    this.anim = null; // { from, to, t }
    this.leverPos = new THREE.Vector2(...GATE[1]);
    this.tmp = new THREE.Vector3(); this.tmp2 = new THREE.Vector3();
  }

  startShift(from, to) { this.anim = { from, to, t: 0 }; }

  // Posición de la palanca en un instante del cambio (pasa por punto muerto).
  leverAt(from, to, k) {
    const a = GATE[from] || [0, 0], b = GATE[to] || [0, 0];
    if (k < 0.35) { const u = k / 0.35; return [a[0], a[1] * (1 - u)]; }
    if (k < 0.65) { const u = (k - 0.35) / 0.3; return [a[0] + (b[0] - a[0]) * u, 0]; }
    const u = (k - 0.65) / 0.35; return [b[0], b[1] * u];
  }

  setLever(x, z) {
    this.leverPos.set(x, z);
    this.lever.rotation.set(z * 0.32, 0, -x * 0.28); // adelante = +Z local; lado = +X (copiloto)
  }

  update(dt, gear) {
    const H = Engine.HAND_TIME, C = Engine.CUT_TIME;
    let leftBlend = 0; // 0 = mano en volante, 1 = en la palanca
    if (this.anim) {
      const a = this.anim; a.t += dt;
      if (a.t < H) { leftBlend = ease(a.t / H); this.setLever(...(GATE[a.from] || [0, 0])); }
      else if (a.t < H + C) { leftBlend = 1; this.setLever(...this.leverAt(a.from, a.to, ease((a.t - H) / C))); }
      else if (a.t < H + C + RETURN_TIME) { leftBlend = 1 - ease((a.t - H - C) / RETURN_TIME); this.setLever(...GATE[a.to]); }
      else { this.anim = null; this.setLever(...GATE[gear]); }
    } else this.setLever(...(GATE[gear] || [0, 0]));

    const g = this.cockpit.group, wheel = this.cockpit.wheel;
    g.updateMatrixWorld(true);
    for (const arm of this.arms) {
      // Agarre del volante (gira con él) en coordenadas de la cabina.
      const onWheel = this.tmp.copy(arm.grip); wheel.localToWorld(onWheel); g.worldToLocal(onWheel);
      let target = onWheel;
      if (arm.side === 1 && leftBlend > 0) {
        const knob = this.tmp2.set(0, 0, 0); this.knob.localToWorld(knob); g.worldToLocal(knob);
        knob.y += 0.025;
        target = onWheel.clone().lerp(knob, leftBlend);
        target.y += Math.sin(leftBlend * Math.PI) * 0.05; // arco al mover la mano
      }
      this.pose(arm, target);
    }
  }

  pose(arm, handPos) {
    const s = arm.shoulder;
    const elbow = s.clone().lerp(handPos, 0.5);
    elbow.x += arm.side * 0.09; elbow.y -= 0.1;
    place(arm.upper, s, elbow);
    place(arm.fore, elbow, handPos);
    arm.hand.position.copy(handPos);
    arm.hand.lookAt(this.tmp.copy(handPos).add(handPos.clone().sub(elbow)));
  }
}

const UP = new THREE.Vector3(0, 0, 1);
function place(mesh, a, b) {
  const d = b.clone().sub(a), len = d.length();
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.scale.set(1, 1, len);
  mesh.quaternion.setFromUnitVectors(UP, d.normalize());
}
