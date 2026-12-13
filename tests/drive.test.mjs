// Prueba de conducción sin navegador: acelera, gira, frena; comprueba que no vuelca.
import RAPIER from '@dimforge/rapier3d-compat';
import { CarPhysics } from '../src/sim/carPhysics.js';

await RAPIER.init();
const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
world.timestep = 1 / 60;
world.createCollider(RAPIER.ColliderDesc.cuboid(2000, 0.1, 2000).setTranslation(0, -0.1, 0).setFriction(1));
const car = new CarPhysics(RAPIER, world, { x: 0, y: 1, z: 0 });
const dt = 1 / 60;
let minUp = 1, t = 0;
const run = (sec, inp, every = 1) => {
  Object.assign(car.input, { throttle: 0, brake: 0, steer: 0, handbrake: 0 }, inp);
  for (let i = 0; i < sec * 60; i++) {
    car.step(dt); world.step(); t += dt;
    minUp = Math.min(minUp, car.upY());
    if (every && i % (60 * every) === 59) log();
  }
};
const log = () => {
  const p = car.body.translation();
  console.log(`t=${t.toFixed(1)} v=${(car.speed * 3.6).toFixed(0)}km/h rpm=${car.engine.rpm.toFixed(0)} g=${car.engine.gear} pos=(${p.x.toFixed(1)},${p.y.toFixed(2)},${p.z.toFixed(1)}) up=${car.upY().toFixed(3)}`);
};
const ok = [];
run(1, {}, 0); log();
console.log('-- acelerar 10 s');
run(10, { throttle: 1 }, 2);
const v10 = car.speed * 3.6; ok.push(['acelera (>120 km/h en 10 s)', v10 > 120 && car.body.translation().z > 50]);
console.log('-- 0-100');
car.reset(); run(1, {}, 0); let t0 = t; Object.assign(car.input, { throttle: 1, brake: 0, steer: 0, handbrake: 0 });
while (car.speed * 3.6 < 100 && t - t0 < 30) { car.step(dt); world.step(); t += dt; }
console.log('0-100 km/h en', (t - t0).toFixed(1), 's');
ok.push(['0-100 entre 5 y 12 s', t - t0 > 5 && t - t0 < 12]);
console.log('-- giro fuerte a la derecha a ~100 km/h, 4 s');
const before = car.body.translation();
run(4, { throttle: 1, steer: 1 }, 1);
ok.push(['gira (posición X baja: derecha = -X)', car.body.translation().x < before.x - 5]);
console.log('-- giro izquierda brusco con acelerador');
run(3, { throttle: 1, steer: -1 }, 1);
console.log('-- frenar');
const vb = car.speed; let tb = t;
while (car.speed > 0.3 && t - tb < 15) { car.input = { throttle: 0, brake: 1, steer: 0, handbrake: 0 }; car.step(dt); world.step(); t += dt; minUp = Math.min(minUp, car.upY()); }
console.log(`frena de ${(vb * 3.6).toFixed(0)} km/h a 0 en ${(t - tb).toFixed(1)} s`);
ok.push(['frena hasta parar', car.speed < 0.5]);
console.log('-- marcha atrás 3 s');
run(3, { brake: 1 }, 1);
ok.push(['marcha atrás', car.speed < -1 && car.engine.gear === -1]);
console.log('-- slalom a tope 10 s');
car.reset(); run(1, {}, 0);
run(6, { throttle: 1 }, 0);
for (let k = 0; k < 10; k++) run(1, { throttle: 1, steer: k % 2 ? 1 : -1 }, 0);
log();
console.log('-- freno de mano en curva');
run(2, { throttle: 0.6, steer: 1, handbrake: 1 }, 1);
console.log('inclinación mínima (upY):', minUp.toFixed(3));
ok.push(['no vuelca (upY > 0.7 siempre)', minUp > 0.7]);
console.log('-- modo manual');
car.reset(); run(1, {}, 0);
const e = car.engine; e.mode = 'manual';
const shifts = []; e.onShift = (a, b) => shifts.push(`${a}->${b}`);
run(4, { throttle: 1 }, 0);
ok.push(['manual: no cambia solo (sigue en 1ª, en corte)', e.gear === 1 && e.rpm > 6800]);
e.shiftUp(car.speed); run(0.4, { throttle: 1 }, 0);
ok.push(['manual: sube a 2ª', e.gear === 2]);
e.shiftUp(car.speed); run(3, { throttle: 1 }, 0);
const g = e.gear;
const kmhNow = car.speed * 3.6; e.gear = 2;
ok.push([`manual: no deja reducir a 1ª a ${kmhNow.toFixed(0)} km/h`, kmhNow > 70 && !e.shiftDown(car.speed)]);
while (car.speed > 0.3) { car.input = { throttle: 0, brake: 1, steer: 0, handbrake: 0 }; car.step(dt); world.step(); }
e.gear = 1; run(0.5, {}, 0);
e.shiftDown(car.speed); run(0.4, {}, 0);
ok.push(['manual: R con palanca parado', e.gear === -1]);
run(3, { throttle: 1 }, 0);
ok.push(['manual: R con gas va atrás', car.speed < -1]);
console.log('cambios:', shifts.join(' '), '| vel en 3ª:', (car.speed * 3.6).toFixed(0));
ok.push(['evento de cambio para animación', shifts.length >= 3]);
for (const [n, b] of ok) console.log(b ? 'OK  ' : 'FALLA', n);
process.exit(ok.every(o => o[1]) ? 0 : 1);
