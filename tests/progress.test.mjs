// Progresión: niveles, XP, concesionarios, coches de inicio y pedidos grandes de la furgoneta.
import { levelOf, xpForLevel, levelInfo, addXp, xpForJob, xpForRace, DEALERS, dealerOpen, STARTERS, cargoOf, dealerPos } from '../src/sim/progress.js';
import { CARS, CAR_IDS } from '../src/sim/parts.js';
import { MissionSystem, SIZE_PAY } from '../src/sim/mission.js';
const ok = [];
ok.push(['niveles: 0 XP nivel 1, 1000 nivel 2, 3000 nivel 3', levelOf(0) === 1 && levelOf(999) === 1 && levelOf(1000) === 2 && levelOf(3000) === 3 && xpForLevel(5) === 10000]);
const li = levelInfo(1500);
ok.push([`barra de nivel: ${li.into}/${li.need}`, li.level === 2 && li.into === 500 && li.need === 2000]);
const s = { xp: 900 }; const r = addXp(s, xpForJob(9000, true));
ok.push([`un encargo a tiempo da ${r.gained} XP y sube a nivel 2`, r.levelUp && r.level === 2]);
ok.push(['ganar una carrera da más XP que perderla', xpForRace(20000, true) > xpForRace(20000, false)]);
ok.push(['3 coches de inicio que existen', STARTERS.length === 3 && STARTERS.every(id => CARS[id])]);
ok.push(['todos los coches se venden en algún concesionario', CAR_IDS.every(id => DEALERS.some(d => d.cars.includes(id)))]);
ok.push(['concesionarios por nivel: el japonés abierto al empezar, el americano no', dealerOpen(DEALERS[0], { xp: 0 }) && !dealerOpen(DEALERS[3], { xp: 0 })]);
ok.push(['la furgoneta lleva 3 lotes, un deportivo 1', cargoOf('hako') === 3 && cargoOf('kaze') === 1]);
// Concesionarios: en calles distintas, lejos entre sí y del garaje / punto de carreras.
{
  const { ROAD_LINES, ROAD, HALF } = await import('../src/sim/grid.js');
  const P = DEALERS.map(d => dealerPos(d, ROAD_LINES));
  const fixed = [{ x: ROAD_LINES[3] + ROAD / 4, z: -HALF + ROAD + 40 }, { x: ROAD_LINES[2], z: (ROAD_LINES[0] + ROAD_LINES[1]) / 2 }];
  const d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  ok.push(['concesionarios separados (>60 m) y lejos del garaje y la salida de carreras', P.every((a, i) => P.every((b, j) => i === j || d(a, b) > 60) && fixed.every(f => d(a, f) > 40))]);
}
// Pedidos: con la furgoneta salen pedidos grandes que pagan más.
const stops = Array.from({ length: 40 }, (_, i) => ({ x: (i % 8) * 60 - 210, z: ((i / 8) | 0) * 100 - 200 }));
let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const m = new MissionSystem(stops, rnd);
const small = Array.from({ length: 50 }, () => m.makeJob({ x: 0, z: 0 }));
m.cargo = 3; const big = Array.from({ length: 50 }, () => m.makeJob({ x: 0, z: 0 }));
const avg = a => a.reduce((t, j) => t + j.pay, 0) / a.length;
ok.push([`coche normal: siempre 1 lote (pago medio ¥${avg(small).toFixed(0)})`, small.every(j => j.size === 1)]);
ok.push([`furgoneta: pedidos de hasta 3 lotes (pago medio ¥${avg(big).toFixed(0)})`, big.some(j => j.size === 3) && avg(big) > avg(small) * 1.3 && SIZE_PAY[2] > SIZE_PAY[1]]);
for (const [n, v] of ok) console.log(v ? 'OK  ' : 'FALLA', n);
process.exit(ok.every(o => o[1]) ? 0 : 1);
