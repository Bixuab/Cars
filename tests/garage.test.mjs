// Garaje: precios, compra, dinero y cuánto mejora cada turbo.
import RAPIER from '@dimforge/rapier3d-compat';
import { buyOrEquipTurbo, TURBO_PRICES } from '../src/sim/shop.js';
import { measure } from '../src/sim/perf.js';
await RAPIER.init();
const ok = [];
const res = [0, 1, 2, 3].map(l => measure(RAPIER, l));
res.forEach((r, l) => console.log(`turbo ${l}: 0-100 ${r.t100} s · ${r.hp} CV · ${r.kmh20s} km/h a los 20 s`));
ok.push(['cada turbo acelera más que el anterior', res.every((r, i) => i === 0 || r.t100 < res[i - 1].t100)]);
ok.push(['cada turbo da más potencia', res.every((r, i) => i === 0 || r.hp > res[i - 1].hp)]);
const save = { money: 30000, turboLevel: 0, turbosOwned: [0] };
ok.push(['sin dinero no compra S2', !buyOrEquipTurbo(save, 2).ok && save.money === 30000 && save.turboLevel === 0]);
const b = buyOrEquipTurbo(save, 1);
ok.push(['compra S1 y descuenta', b.ok && save.money === 30000 - TURBO_PRICES[1] && save.turboLevel === 1]);
ok.push(['volver a serie es gratis', buyOrEquipTurbo(save, 0).ok && save.money === 5000 && save.turboLevel === 0]);
ok.push(['re-montar S1 comprado es gratis', buyOrEquipTurbo(save, 1).ok && save.money === 5000]);
for (const [n, v] of ok) console.log(v ? 'OK  ' : 'FALLA', n);
process.exit(ok.every(o => o[1]) ? 0 : 1);
