// Mide prestaciones simulando el coche en una pista recta (para el garaje y las pruebas).
import { CarPhysics } from './carPhysics.js';
import { EXHAUSTS } from './parts.js';

export function measure(RAPIER, turboLevel, carId = 'kaze', exhaustLevel = 0) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / 60;
  world.createCollider(RAPIER.ColliderDesc.cuboid(3000, 0.1, 3000).setTranslation(0, -0.1, 0).setFriction(1));
  const car = new CarPhysics(RAPIER, world, { x: 0, y: 1, z: -2900 }, 0, carId);
  car.engine.turboLevel = turboLevel;
  car.engine.powerMult = EXHAUSTS[exhaustLevel]?.power ?? 1;
  for (let i = 0; i < 60; i++) { car.step(1 / 60); world.step(); }
  car.input.throttle = 1;
  let t = 0, t100 = null, maxKmh = 0, peakHp = 0;
  while (t < 20) {
    car.step(1 / 60); world.step(); t += 1 / 60;
    const kmh = car.speed * 3.6; maxKmh = Math.max(maxKmh, kmh);
    if (t100 === null && kmh >= 100) t100 = t;
  }
  // Potencia máxima con el turbo a plena presión.
  const e = car.engine; e.boost = 1;
  for (let rpm = 1000; rpm <= e.spec.redline; rpm += 100) peakHp = Math.max(peakHp, e.torque(rpm) * rpm / 9549 * 1.36);
  world.free();
  return { t100: +(t100 ?? 99).toFixed(1), kmh20s: Math.round(maxKmh), hp: Math.round(peakHp) };
}
