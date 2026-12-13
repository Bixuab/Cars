// Brazos del conductor y palanca de cambios animada.
// Al cambiar: la mano del lado de la palanca (izquierda con volante a la derecha y al revés) va a la palanca y vuelve.
import * as THREE from 'three';
import { Engine } from '../sim/engine.js';
import { DRIVER_X } from './cockpit.js';

const mat = (c, e = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...e });
const ease = t => t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
const clamp01 = t => Math.min(1, Math.max(0, t));

// Posición de cada marcha en la rejilla H: [lado (-1 izq..1 der), delante(+1)/detrás(-1)].
const GATE = { 1: [-1, 1], 2: [-1, -1], 3: [0, 1], 4: [0, -1], 5: [1, 1], 6: [1, -1], '-1': [1.6, -1] };
const RETURN_TIME = 0.25;

export class Driver {
  constructor(cockpit) {
    this.cockpit = cockpit;
    const g = cockpit.group;
    // Palanca corta deportiva: pivote en la base, sobre la consola, con fuelle de piel.
    this.lever = new THREE.Group();
    this.lever.position.set(0.03, 0.15, 0.0);
    g.add(this.lever);
    const chrome = mat(0x9aa0aa, { metalness: 0.9, roughness: 0.25 });
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.012, 0.13, 12), chrome);
    stick.position.y = 0.065; this.lever.add(stick);
    this.knob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 20, 14), mat(0x18181c, { roughness: 0.35 }));
    this.knob.scale.set(1, 0.9, 1); this.knob.position.y = 0.14; this.lever.add(this.knob);
    const boot = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.07, 16, 1, true), mat(0x141416, { roughness: 0.9, side: THREE.DoubleSide }));
    boot.position.y = 0.025; this.lever.add(boot);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.008, 8, 24).rotateX(Math.PI / 2), chrome);
    ring.position.set(0.03, 0.15, 0.0); g.add(ring);
    this.ring = ring;

    // Brazos: hombro -> codo -> mano. Mono de piloto y guantes, formas redondeadas.
    const sleeve = mat(0x24203a, { roughness: 0.85 }), glove = mat(0x1a1a1e, { roughness: 0.55 }), cuff = mat(0x3a3448, { roughness: 0.7 });
    const seg = (r) => { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, 1, 4, 12).rotateX(Math.PI / 2), sleeve); g.add(m); return m; };
    const hand = () => {
      const h = new THREE.Group(); g.add(h);
      const palm = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), glove); palm.scale.set(1, 0.65, 1.25); h.add(palm);
      const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.05, 4, 10).rotateZ(Math.PI / 2), glove); fingers.position.set(0, -0.012, 0.045); h.add(fingers);
      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.03, 4, 8).rotateX(Math.PI / 2), glove); thumb.position.set(0.035, 0.012, 0.02); h.add(thumb);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.02, 16).rotateX(Math.PI / 2), cuff); c.position.z = -0.05; h.add(c);
      return h;
    };
    const R = 0.185;
    this.arms = [
      { side: 1, shoulder: new THREE.Vector3(DRIVER_X + 0.21, 0.16, -0.64), upper: seg(0.045), fore: seg(0.04), hand: hand(), grip: new THREE.Vector3(-R, 0, 0.0) },
      { side: -1, shoulder: new THREE.Vector3(DRIVER_X - 0.21, 0.16, -0.64), upper: seg(0.045), fore: seg(0.04), hand: hand(), grip: new THREE.Vector3(R, 0, 0.0) },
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

    const g = this.cockpit.group, wheel = this.cockpit.wheel, L = this.cockpit.layout;
    if (L) {   // palanca y agarre según el interior del coche
      this.lever.position.copy(L.lever); this.ring.position.copy(L.lever);
      for (const arm of this.arms) { arm.grip.set(-arm.side * L.gripR, 0, 0); arm.shoulder.x = L.driverX + arm.side * 0.21; }
    }
    const shiftSide = (L?.driverX ?? DRIVER_X) < 0 ? 1 : -1;   // el brazo que queda hacia el centro del coche
    g.updateMatrixWorld(true);
    for (const arm of this.arms) {
      // Agarre del volante (gira con él) en coordenadas de la cabina.
      const onWheel = this.tmp.copy(arm.grip); wheel.localToWorld(onWheel); g.worldToLocal(onWheel);
      let target = onWheel;
      if (arm.side === shiftSide && leftBlend > 0) {
        const knob = this.tmp2.set(0, 0, 0); this.knob.localToWorld(knob); g.worldToLocal(knob);
        knob.y += 0.03;
        target = onWheel.clone().lerp(knob, leftBlend);
        target.y += Math.sin(leftBlend * Math.PI) * 0.05; // arco al mover la mano
      }
      this.pose(arm, target);
    }
  }

  pose(arm, handPos) {
    const s = arm.shoulder;
    const elbow = s.clone().lerp(handPos, 0.5);
    elbow.x += arm.side * 0.1; elbow.y -= 0.09;
    place(arm.upper, s, elbow);
    const wrist = handPos.clone().sub(elbow).setLength(Math.max(0.01, elbow.distanceTo(handPos) - 0.05)).add(elbow);
    place(arm.fore, elbow, wrist);
    arm.hand.position.copy(handPos);
    arm.hand.lookAt(this.tmp.copy(handPos).add(handPos.clone().sub(elbow)));
  }
}

const UP = new THREE.Vector3(0, 0, 1);
function place(mesh, a, b) {
  const d = b.clone().sub(a), len = d.length();
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.scale.set(1, 1, len / 1.09);
  mesh.quaternion.setFromUnitVectors(UP, d.normalize());
}
