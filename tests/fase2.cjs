// Fase 2 en navegador: pestañas del garaje (coche, escape, llantas, tapicería), compra, vista previa,
// guardado por coche y que el coche de la calle cambia. node tests/fase2.cjs url carpeta
const { chromium } = require('playwright');
(async () => {
  const [url = 'http://localhost:4173', out = '/tmp'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const ok = [], ev = s => p.evaluate(s);
  await p.goto(url); await p.waitForFunction('window.__ready === true');
  await ev(`localStorage.setItem('tokyodrop.save.v1', JSON.stringify({ money: 300000, jobsDone: 9, turboLevel: 1, turbosOwned: [0, 1] }))`);
  await p.reload(); await p.waitForFunction('window.__ready === true'); await p.mouse.click(640, 360);
  const save = () => ev("JSON.parse(localStorage.getItem('tokyodrop.save.v1'))");
  const key = async (k, n = 1) => { for (let i = 0; i < n; i++) { await p.keyboard.press(k); await p.waitForTimeout(200); } };
  const shot = async n => { await p.waitForTimeout(900); await p.screenshot({ path: `${out}/${n}.png` }); };
  await ev('__game.openGarage()'); await p.waitForTimeout(300);
  ok.push(['el garaje abre en la pestaña Coche', await ev("document.querySelector('.gTab.on').textContent") === 'Coche']);
  await shot('f2-4-coche-kaze');
  // Coche: ver el Tora (vista previa), comprar el Hoshi.
  await key('ArrowDown'); await shot('f2-4-coche-tora-vista');
  ok.push(['vista previa del Tora sin comprar', await ev('__game.garage.carId') === 'tora' && (await save()).car !== 'tora']);
  await key('ArrowDown'); await key('Enter');
  let s = await save();
  ok.push([`compra el Hoshi (¥300.000 → ¥${s.money})`, s.car === 'hoshi' && s.money === 210000 && s.turboLevel === 0]);
  ok.push(['la física cambia al Hoshi (960 kg, FWD)', await ev('__game.car.carId') === 'hoshi' && await ev('__game.car.spec.drive') === 'FWD']);
  await shot('f2-4-coche-hoshi-comprado');
  // Escape.
  await key('KeyE', 2); await key('ArrowDown', 3); await shot('f2-1-escape-titanio-vista');
  await key('Enter'); s = await save();
  ok.push([`escape de titanio: ¥${s.money}, nivel ${s.exhaustLevel}`, s.exhaustLevel === 3 && s.money === 140000]);
  ok.push(['el escape sube la potencia del motor', await ev('__game.car.engine.powerMult') > 1.05]);
  // Llantas: plato hondo + color bronce.
  await key('KeyE'); await key('ArrowUp'); await key('Enter'); await key('ArrowRight', 3); // de Turbina (la de serie) a Plato hondo
  s = await save();
  ok.push([`llantas de plato hondo en color ${s.rimColor?.toString(16)}`, s.rim === 'dish' && s.rimColor && s.money === 108000]);
  await shot('f2-2-llantas');
  // Tapicería de neón.
  await key('KeyE'); await key('ArrowDown', 4); await key('Enter'); s = await save();
  ok.push([`tapicería de neón (¥${s.money})`, s.trim === 'neon' && s.money === 73000]);
  await shot('f2-3-tapiceria');
  // Volver al Kaze: conserva su turbo S1 y sus llantas de serie.
  await key('KeyE'); await key('ArrowUp', 2); await key('Enter'); s = await save();
  ok.push(['volver al Kaze recupera su turbo S1', s.car === 'kaze' && s.turboLevel === 1 && s.exhaustLevel === 0 && s.rim === 'five']);
  await key('ArrowDown', 2); await key('Enter'); s = await save();
  ok.push(['y al Hoshi otra vez con sus piezas', s.car === 'hoshi' && s.exhaustLevel === 3 && s.rim === 'dish' && s.trim === 'neon']);
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  ok.push(['sale con el Hoshi en la calle', await ev('__game.getModel().design.id') === 'hoshi']);
  await ev('__game.setFirstPerson(false)'); await ev('__game.input.override = { throttle: 1 }'); await p.waitForTimeout(2500);
  await ev('__game.input.override = {}'); await shot('f2-calle-hoshi');
  await ev('__game.setFirstPerson(true)'); await shot('f2-3-tapiceria-primera-persona');
  await p.reload(); await p.waitForFunction('window.__ready === true');
  ok.push(['tras recargar sigue el Hoshi con sus piezas', await ev('__game.car.carId') === 'hoshi' && await ev('__game.getModel().design.id') === 'hoshi' && await ev('__game.car.engine.powerMult') > 1.05]);
  for (const [n, v] of ok) console.log(v ? 'OK  ' : 'FALLA', n);
  console.log('ERRORES:', errs.length ? errs.join(' | ') : 'ninguno');
  await b.close();
})();
