// Física del coche con el controlador de vehículos de Rapier (raycast).
// Convención: el coche mira hacia +Z local, +Y arriba, la derecha del conductor es -X.
import { Engine } from './engine.js';
import { CARS } from './parts.js';

export const CAR_DIMS = {
  half: { x: 0.86, y: 0.32, z: 2.05 },
  colliderY: 0.22,
  wheelRadius: 0.33,
  restLength: 0.32,
  wheels: [
    { x: 0.78, z: 1.3, front: true },
    { x: -0.78, z: 1.3, front: true },
    { x: 0.78, z: -1.28, front: false },
    { x: -0.78, z: -1.28, front: false },
  ],
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class CarPhysics {
  constructor(RAPIER, world, spawn = { x: 0, y: 1, z: 0 }, yaw = 0, carId = 'kaze') {
    this.R = RAPIER;
    this.world = world;
    this.engine = new Engine();
    this.steer = 0;
    this.spawn = spawn; this.spawnYaw = yaw;
    this.input = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
    this.speed = 0;
    this.setCar(carId);
  }

  // Crea (o vuelve a crear) la carrocería física con los datos del coche: peso, ruedas, tracción y agarre.
  setCar(carId) {
    const RAPIER = this.R, world = this.world;
    const spec = this.spec = CARS[carId] || CARS.kaze;
    this.carId = CARS[carId] ? carId : 'kaze';
    const keep = this.body ? { p: this.body.translation(), q: this.body.rotation() } : null;
    if (this.vc) world.removeVehicleController(this.vc);
    if (this.body) world.removeRigidBody(this.body);
    this.engine.spec = { idle: 900, redline: 7200, peakTorque: 230, peakRpm: 5000, ...spec.engine };
    const wz = spec.wheelZ || [1.3, -1.28];   // batalla de cada coche (delante, detrás)
    const d = this.dims = { ...CAR_DIMS, half: { ...CAR_DIMS.half, ...spec.half }, wheelRadius: spec.wheelRadius,
      wheels: CAR_DIMS.wheels.map(w => ({ ...w, x: Math.sign(w.x) * spec.wheelX, z: w.front ? wz[0] : wz[1] })) };
    const MASS = spec.mass;
    const p = keep?.p || this.spawn, yaw = this.spawnYaw;
    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z)
        .setRotation(keep?.q || { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) })
        .setAngularDamping(0.8).setLinearDamping(0.02).setCanSleep(false)
    );
    const { x: hx, y: hy, z: hz } = d.half;
    // Centro de masas bajo para que no vuelque.
    world.createCollider(
      RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(0, d.colliderY, 0).setFriction(0.2)
        .setMassProperties(MASS, { x: 0, y: -0.25, z: 0.05 },
          { x: MASS / 12 * (4 * hy * hy + 4 * hz * hz), y: MASS / 12 * (4 * hx * hx + 4 * hz * hz), z: MASS / 12 * (4 * hx * hx + 4 * hy * hy) },
          { x: 0, y: 0, z: 0, w: 1 }),
      this.body
    );
    const vc = this.vc = world.createVehicleController(this.body);
    vc.indexUpAxis = 1;
    vc.setIndexForwardAxis = 2;
    const k = MASS / 1200; // suspensión proporcional al peso
    d.wheels.forEach((w, i) => {
      vc.addWheel({ x: w.x, y: 0, z: w.z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, d.restLength, d.wheelRadius);
      vc.setWheelSuspensionStiffness(i, 32 * k);
      vc.setWheelSuspensionCompression(i, 3.2 * k);
      vc.setWheelSuspensionRelaxation(i, 4.2 * k);
      vc.setWheelMaxSuspensionTravel(i, 0.22);
      vc.setWheelMaxSuspensionForce(i, 60000 * k);
      vc.setWheelFrictionSlip(i, (w.front ? 1.6 : 1.5) * spec.grip);
      vc.setWheelSideFrictionStiffness(i, 1.0);
    });
  }

  // Velocidad (m/s) proyectada sobre el eje delantero del coche.
  forwardSpeed() {
    const v = this.body.linvel(), q = this.body.rotation();
    // eje Z local en mundo
    const fx = 2 * (q.x * q.z + q.w * q.y), fy = 2 * (q.y * q.z - q.w * q.x), fz = 1 - 2 * (q.x * q.x + q.y * q.y);
    return v.x * fx + v.y * fy + v.z * fz;
  }

  // Componente Y del eje "arriba" del coche (1 = recto, 0 = de lado).
  upY() {
    const q = this.body.rotation();
    return 1 - 2 * (q.x * q.x + q.z * q.z);
  }

  step(dt) {
    const inp = this.input, d = this.dims, vc = this.vc, spec = this.spec;
    const speed = this.speed = this.forwardSpeed();
    const kmh = Math.abs(speed) * 3.6;

    // Acelerar / frenar / marcha atrás: S frena si vas hacia delante, y si estás parado va marcha atrás.
    const wantReverse = inp.brake > 0 && speed < 1 && inp.throttle === 0;
    let throttle = inp.throttle, brake = 0;
    if (this.engine.mode === 'manual') { brake = inp.brake; if (this.engine.gear < 0 && speed < -8) throttle = 0; } // en manual, R se mete con la palanca
    else if (this.engine.gear < 0) { throttle = speed < -8 ? 0 : inp.brake; // marcha atrás limitada (~30 km/h)
      if (inp.throttle > 0) brake = inp.throttle; }
    else brake = inp.brake;
    const force = this.engine.update(dt, throttle, speed, d.wheelRadius, wantReverse || this.engine.gear < 0 && inp.throttle === 0);

    // Dirección: menos ángulo a más velocidad y giro suave (evita vuelcos).
    const maxSteer = 0.6 - 0.45 * clamp(kmh / 140, 0, 1);
    const target = -inp.steer * maxSteer; // ángulo positivo = izquierda
    const rate = (Math.abs(target) < Math.abs(this.steer) ? 5 : 2.6) * dt;
    this.steer += clamp(target - this.steer, -rate, rate);

    const brakeForce = brake * 42 + (inp.throttle === 0 && inp.brake === 0 ? 0.8 : 0); // freno motor leve
    d.wheels.forEach((w, i) => {
      vc.setWheelSteering(i, w.front ? this.steer : 0);
      // Reparto de fuerza según la tracción: trasera, delantera o total (40/60).
      const share = spec.drive === 'FWD' ? (w.front ? 0.5 : 0) : spec.drive === 'AWD' ? (w.front ? 0.2 : 0.3) : (w.front ? 0 : 0.5);
      vc.setWheelEngineForce(i, force * share);
      const hb = !w.front && inp.handbrake ? 30 : 0;
      vc.setWheelBrake(i, brakeForce * (spec.mass / 1150) + hb);
      vc.setWheelFrictionSlip(i, (w.front ? 1.6 : (inp.handbrake ? 0.95 : 1.5)) * spec.grip);
    });

    // Resistencia aerodinámica + rodadura.
    const v = this.body.linvel();
    const sp = Math.hypot(v.x, v.y, v.z);
    const k = (0.42 * sp + 0) * 1;
    this.body.resetForces(true);
    if (sp > 0.01) this.body.addForce({ x: -v.x * k, y: -v.y * k, z: -v.z * k }, true);

    // Ayuda anti-vuelco: si se inclina mucho, par que lo endereza.
    const up = this.upY();
    if (up < 0.85 && up > -0.2) {
      const q = this.body.rotation();
      const ux = 2 * (q.x * q.y - q.w * q.z), uz = 2 * (q.y * q.z + q.w * q.x);
      const s = (0.85 - up) * 9000 * spec.mass / 1150;
      this.body.resetTorques(true);
      this.body.addTorque({ x: uz * s, y: 0, z: -ux * s }, true);
    } else this.body.resetTorques(true);

    vc.updateVehicle(dt);
  }

  reset() {
    const s = this.spawn, y = this.spawnYaw;
    this.body.setTranslation({ x: s.x, y: s.y, z: s.z }, true);
    this.body.setRotation({ x: 0, y: Math.sin(y / 2), z: 0, w: Math.cos(y / 2) }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.engine.gear = 1; this.engine.pending = null; this.steer = 0;
  }

  // Coloca el coche en un punto (para recolocarlo si vuelca o se queda atascado).
  placeAt(p, yaw) { this.spawn = p; this.spawnYaw = yaw; this.reset(); }
}
