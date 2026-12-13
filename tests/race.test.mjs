// Carreras con apuesta: lógica y equilibrio (un piloto automático con el coche real contra el rival).
import RAPIER from '@dimforge/rapier3d-compat';
import { RaceSystem, buildRoute, routeLength, BETS, Rival, skillFor } from '../src/sim/race.js';
import { CarPhysics } from '../src/sim/carPhysics.js';
import { ROAD_LINES } from '../src/sim/grid.js';

await RAPIER.init();
let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ok = [];
const START = { x: ROAD_LINES[3], z: (ROAD_LINES[0] + ROAD_LINES[1]) / 2 };

// 1) Recorridos válidos: por calles, dentro de la ciudad, con varios giros.
let allGood = true;
for (let i = 0; i < 50; i++) {
  const r = buildRoute(START, [0, 1], ROAD_LINES, rand);
  const inCity = r.every(p => p.x >= ROAD_LINES[0] - 1 && p.x <= ROAD_LINES[6] + 1 && p.z >= ROAD_LINES[0] - 1 && p.z <= ROAD_LINES[6] + 1);
  const axis = r.every((p, j) => j === 0 || Math.abs(p.x - r[j - 1].x) < 0.01 || Math.abs(p.z - r[j - 1].z) < 0.01);
  if (!inCity || !axis || r.length < 5) { allGood = false; console.log('ruta mala', r); break; }
}
ok.push(['50 recorridos por calles, dentro de la ciudad, con 4+ puntos', allGood]);

// 2) Flujo: reto, apuesta, sin dinero, cuenta atrás, puntos, meta.
const race = new RaceSystem(rand);
race.challenge();
ok.push(['el rival reta', race.state === 'challenge' && race.messages.length === 1]);
race.chooseBet(1); race.chooseBet(1);
ok.push(['elegir apuesta', BETS[race.betIdx] === BETS[2]]);
const route = buildRoute(START, [0, 1], ROAD_LINES, rand);
ok.push(['sin dinero no acepta', race.accept(1000, route) === false && race.state === 'challenge']);
race.chooseBet(-2);
ok.push(['con dinero acepta', race.accept(100000, route) && race.state === 'countdown']);
let ev = []; for (let i = 0; i < 60 * 3.1; i++) ev.push(...race.update(1 / 60, START));
ok.push(['cuenta atrás 3-2-1 y salida', ev.filter(e => e === 'tick').length === 2 && ev.includes('go') && race.state === 'racing']);
// El jugador "teletransportado" a cada punto gana.
ev = []; for (const p of route.slice(1)) ev.push(...race.update(1 / 60, p));
ok.push(['pasar todos los puntos: gana y cobra', ev.includes('win') && race.money === BETS[0] && race.result.won]);
race.reset();
ok.push(['vuelve a esperar', race.state === 'idle']);
// Si no te mueves, gana el rival.
race.challenge(); race.accept(100000, route);
ev = []; for (let i = 0; i < 60 * 200 && race.state !== 'done'; i++) ev.push(...race.update(1 / 60, START));
ok.push(['quedarse parado: pierde y paga', ev.includes('lose') && race.money === -BETS[0]]);

// 3) Equilibrio: piloto automático con cada coche contra el rival de cada apuesta.
function drive(carId, route) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); world.timestep = 1 / 60;
  world.createCollider(RAPIER.ColliderDesc.cuboid(3000, 0.1, 3000).setTranslation(0, -0.1, 0).setFriction(1));
  const yaw0 = Math.atan2(route[1].x - route[0].x, route[1].z - route[0].z);
  const car = new CarPhysics(RAPIER, world, { x: route[0].x, y: 1, z: route[0].z }, yaw0, carId);
  for (let i = 0; i < 60; i++) { car.step(1 / 60); world.step(); }
  let cp = 1, t = 0;
  while (t < 200 && cp < route.length) {
    const p = car.body.translation(), q = car.body.rotation();
    const fx = 2 * (q.x * q.z + q.w * q.y), fz = 1 - 2 * (q.x * q.x + q.y * q.y);
    const tg = route[cp], dx = tg.x - p.x, dz = tg.z - p.z, d = Math.hypot(dx, dz);
    const ang = Math.atan2(fx * dz - fz * dx, fx * dx + fz * dz); // + = objetivo a la derecha
    const v = car.speed, last = cp === route.length - 1;
    const vCorner = last ? 99 : 11, vOk = Math.sqrt(vCorner * vCorner + 2 * 6 * Math.max(0, d - 6));
    car.input.steer = Math.max(-1, Math.min(1, ang * 2.2));
    car.input.throttle = v < vOk ? 1 : 0; car.input.brake = v > vOk + 1.5 ? 1 : 0;
    car.step(1 / 60); world.step(); t += 1 / 60;
    if (d < 11) cp++;
  }
  world.free();
  return cp >= route.length ? t : 999;
}
const rivalTime = (route, skill) => { const r = new Rival(route, skill); let t = 0; while (!r.update(1 / 60)) t += 1 / 60; return t; };
const rows = [];
let sumPlayer = 0, sum = [0, 0, 0];
for (let k = 0; k < 6; k++) {
  const r = buildRoute(START, [0, 1], ROAD_LINES, rand);
  const tp = drive('kaze', r); sumPlayer += tp;
  const tr = BETS.map((b, i) => rivalTime(r, skillFor(i)));
  tr.forEach((x, i) => sum[i] += x);
  rows.push(`${Math.round(routeLength(r))} m · Kaze (piloto auto) ${tp.toFixed(1)} s · rival ${tr.map(x => x.toFixed(1)).join(' / ')} s`);
}
console.log(rows.join('\n'));
ok.push(['el piloto automático termina todas', sumPlayer < 999]);
ok.push(['rival de apuesta baja: más lento que un piloto decente', sum[0] > sumPlayer]);
ok.push(['rival de apuesta alta: más rápido que el piloto automático (hay que conducir bien)', sum[2] < sumPlayer]);
ok.push(['más apuesta, rival más rápido', sum[0] > sum[1] && sum[1] > sum[2]]);
const r = new Rival(route, 1); for (let i = 0; i < 600; i++) r.update(1 / 60);
const ps = r.pose();
ok.push(['el rival da posición y rumbo', Number.isFinite(ps.x) && Number.isFinite(ps.yaw)]);

for (const [n, b] of ok) console.log(b ? 'OK  ' : 'FALLA', n);
process.exit(ok.every(o => o[1]) ? 0 : 1);
