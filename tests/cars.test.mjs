// Fase 2: 3 coches con física distinta, compra de coche, mejoras guardadas por coche, escape, llantas y tapicería.
import RAPIER from '@dimforge/rapier3d-compat';
import { CarPhysics } from '../src/sim/carPhysics.js';
import { measure } from '../src/sim/perf.js';
import { CARS, CAR_IDS } from '../src/sim/parts.js';
import { normalizeSave, buyOrSelectCar, buyOrEquipTurbo, buyOrEquipExhaust, buyOrEquipRim, buyOrEquipTrim, setRimColor } from '../src/sim/shop.js';
await RAPIER.init();
const ok = [];

// Conducción de cada coche: acelera, gira y no vuelca.
function drive(id) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.timestep = 1 / 60;
  world.createCollider(RAPIER.ColliderDesc.cuboid(500, 0.1, 500).setTranslation(0, -0.1, 0).setFriction(1));
  const car = new CarPhysics(RAPIER, world, { x: 0, y: 1, z: -400 }, 0, id);
  let minUp = 1;
  for (let i = 0; i < 60; i++) { car.step(1 / 60); world.step(); }
  car.input.throttle = 1;
  for (let i = 0; i < 360; i++) { car.step(1 / 60); world.step(); }
  const kmh = car.speed * 3.6;
  car.input.steer = 1; car.input.throttle = 0.6;
  for (let i = 0; i < 180; i++) { car.step(1 / 60); world.step(); minUp = Math.min(minUp, car.upY()); }
  const x = car.body.translation().x; world.free();
  return { kmh, minUp, x };
}
for (const id of CAR_IDS) {
  const r = drive(id), slow = CARS[id].mass > 1900 || CARS[id].engine.redline < 5300;   // furgoneta y 4x4: más lentos
  ok.push([`${CARS[id].name} (${CARS[id].drive}): acelera a ${r.kmh.toFixed(0)} km/h en 6 s, gira y no vuelca (upY ${r.minUp.toFixed(2)})`, r.kmh > (slow ? 50 : 70) && r.minUp > 0.7 && r.x < -3]);
}
const p = Object.fromEntries(CAR_IDS.map(id => [id, measure(RAPIER, 0, id)]));
console.log('de serie:', JSON.stringify(p));
ok.push(['el Tora (más potente) acelera más que el Kaze', p.tora.t100 < p.kaze.t100 && p.tora.hp > p.kaze.hp]);
ok.push(['el Hoshi es el más ligero y el de menos potencia', CARS.hoshi.mass < CARS.kaze.mass && p.hoshi.hp < p.kaze.hp]);
const e = [0, 1, 2, 3].map(l => measure(RAPIER, 0, 'kaze', l));
ok.push([`cada escape da un poco más de potencia (${e.map(x => x.hp).join(' → ')} CV)`, e.every((r, i) => i === 0 || r.hp > e[i - 1].hp) && e[3].hp < e[0].hp * 1.15]);

// Compras y guardado por coche.
const s = normalizeSave({ money: 120000, turboLevel: 0, turbosOwned: [0] });
ok.push(['partida antigua: coche Kaze y mejoras por defecto', s.car === 'kaze' && s.exhaustLevel === 0 && s.rim === 'five' && s.trim === 'negro']);
buyOrEquipTurbo(s, 1);
ok.push(['sin dinero no compra el Tora', !buyOrSelectCar(s, 'tora').ok && s.car === 'kaze']);
const h = buyOrSelectCar(s, 'hoshi');
ok.push([`compra el Hoshi (−¥${h.spent}) y empieza sin mejoras`, h.ok && s.car === 'hoshi' && s.money === 120000 - 25000 - CARS.hoshi.price && s.turboLevel === 0 && s.rim === 'fan']);
s.money = 50000;
buyOrEquipExhaust(s, 2);
ok.push(['escape E2 en el Hoshi: descuenta ¥35.000', s.exhaustLevel === 2 && s.money === 15000]);
ok.push(['volver al Kaze es gratis y recupera su turbo S1', buyOrSelectCar(s, 'kaze').ok && s.car === 'kaze' && s.turboLevel === 1 && s.exhaustLevel === 0 && s.money === 15000]);
ok.push(['volver al Hoshi recupera su escape E2', buyOrSelectCar(s, 'hoshi').ok && s.exhaustLevel === 2 && s.turboLevel === 0]);
s.money = 40000;
ok.push(['compra llantas de malla (¥28.000)', buyOrEquipRim(s, 'mesh').ok && s.rim === 'mesh' && s.money === 12000]);
ok.push(['color de llanta gratis', setRimColor(s, 0xb08a4a).ok && s.rimColor === 0xb08a4a && s.money === 12000]);
ok.push(['volver a las llantas de serie es gratis', buyOrEquipRim(s, 'fan').ok && s.money === 12000]);
ok.push(['tapicería roja (¥8.000)', buyOrEquipTrim(s, 'rojo').ok && s.trim === 'rojo' && s.money === 4000]);
ok.push(['sin dinero no compra la de neón', !buyOrEquipTrim(s, 'neon').ok && s.trim === 'rojo']);
for (const [n, v] of ok) console.log(v ? 'OK  ' : 'FALLA', n);
process.exit(ok.every(o => o[1]) ? 0 : 1);
