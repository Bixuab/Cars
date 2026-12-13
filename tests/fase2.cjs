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
  ok.push(['en tu garaje solo salen tus coches', await ev("document.querySelectorAll('.gItem').length") === 1]);
  await shot('f2-4-coche-kaze');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  // Concesionario japonés (abierto a nivel 1): ver el Tsubame, comprar el Hoshi.
  await ev("__game.openDealer('japon')"); await p.waitForTimeout(300);
  ok.push(['el concesionario solo tiene la pestaña Coche y sus 8 coches', await ev("document.querySelectorAll('.gTab').length") === 1 && await ev("document.querySelectorAll('.gItem').length") === 8]);
  await key('ArrowDown'); await shot('f2-4-concesionario-tsubame-vista');
  ok.push(['vista previa del Tsubame sin comprar', await ev('__game.garage.carId') === 'tsubame' && (await save()).car !== 'tsubame']);
  await key('ArrowUp'); await key('Enter');
  let s = await save();
  ok.push([`compra el Hoshi (¥300.000 → ¥${s.money})`, s.car === 'hoshi' && s.money === 240000 && s.turboLevel === 0]);
  ok.push(['la física cambia al Hoshi (960 kg, FWD)', await ev('__game.car.carId') === 'hoshi' && await ev('__game.car.spec.drive') === 'FWD']);
  await shot('f2-4-coche-hoshi-comprado');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await ev('__game.openGarage()'); await p.waitForTimeout(300);
  // Escape.
  await key('KeyE', 2); await key('ArrowDown', 3); await shot('f2-1-escape-titanio-vista');
  await key('Enter'); s = await save();
  ok.push([`escape de titanio: ¥${s.money}, nivel ${s.exhaustLevel}`, s.exhaustLevel === 3 && s.money === 170000]);
  ok.push(['el escape sube la potencia del motor', await ev('__game.car.engine.powerMult') > 1.05]);
  // Llantas: plato hondo + color bronce.
  await key('KeyE'); await key('ArrowUp'); await key('Enter'); await key('ArrowRight', 3); // de Turbina (la de serie) a Plato hondo
  s = await save();
  ok.push([`llantas de plato hondo en color ${s.rimColor?.toString(16)}`, s.rim === 'dish' && s.rimColor && s.money === 138000]);
  await shot('f2-2-llantas');
  // Tapicería de neón.
  await key('KeyE'); await key('ArrowDown', 4); await key('Enter'); s = await save();
  ok.push([`tapicería de neón (¥${s.money})`, s.trim === 'neon' && s.money === 103000]);
  await shot('f2-3-tapiceria');
  // Volver al Kaze: conserva su turbo S1 y sus llantas de serie.
  await key('KeyE'); await key('ArrowUp'); await key('Enter'); s = await save();
  ok.push(['volver al Kaze recupera su turbo S1', s.car === 'kaze' && s.turboLevel === 1 && s.exhaustLevel === 0 && s.rim === 'five']);
  await key('ArrowDown'); await key('Enter'); s = await save();
  ok.push(['y al Hoshi otra vez con sus piezas', s.car === 'hoshi' && s.exhaustLevel === 3 && s.rim === 'dish' && s.trim === 'neon']);
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  ok.push(['sale con el Hoshi en la calle', await ev('__game.getModel().design.id') === 'hoshi']);
  await ev('__game.setFirstPerson(false)'); await ev('__game.input.override = { throttle: 1 }'); await p.waitForTimeout(2500);
  await ev('__game.input.override = {}'); await shot('f2-calle-hoshi');
  await ev('__game.setFirstPerson(true)'); await shot('f2-3-tapiceria-primera-persona');
  await p.reload(); await p.waitForFunction('window.__ready === true');
  ok.push(['tras recargar sigue el Hoshi con sus piezas', await ev('__game.car.carId') === 'hoshi' && await ev('__game.getModel().design.id') === 'hoshi' && await ev('__game.car.engine.powerMult') > 1.05]);
  // Concesionario cerrado: el americano pide nivel 7.
  await ev("(() => { const D = __game.dealers.find(o => o.d.id === 'usa'); __game.car.placeAt({ x: D.pos.x, y: 1, z: D.pos.z }, 0); })()");
  await p.waitForFunction("/nivel 7/.test(__game.missions.messages.at(-1)?.text || '')", null, { timeout: 20000 }).catch(() => {});
  ok.push(['el concesionario americano está cerrado a nivel 1', !(await ev('__game.garage.active')) && /nivel 7/.test(await ev('__game.missions.messages.at(-1)?.text'))]);
  await shot('f2-concesionario-cerrado');
  // Experiencia: subir a nivel 3 abre el de 4x4.
  await ev('__game.giveXp(3000)'); await p.waitForTimeout(300);
  ok.push(['sube a nivel 3 y avisa del concesionario de 4x4', /Nivel 3/.test(await ev("document.getElementById('level').textContent")) && /Yama/.test(await ev('__game.missions.messages.at(-1)?.text'))]);
  // Partida nueva: elegir coche de inicio (la furgoneta, 3 lotes).
  const p2 = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  p2.on('pageerror', e => errs.push(e.message));
  await p2.goto(url + '/?starter=1'); await p2.waitForFunction('window.__ready === true');
  ok.push(['partida nueva: 3 coches de inicio', await p2.evaluate("document.querySelectorAll('#starters button').length") === 3]);
  await p2.waitForTimeout(500); await p2.screenshot({ path: `${out}/f3-coche-de-inicio.png` });
  await p2.keyboard.press('ArrowRight'); await p2.keyboard.press('ArrowRight'); await p2.keyboard.press('Enter'); await p2.waitForTimeout(500);
  const s2 = await p2.evaluate("JSON.parse(localStorage.getItem('tokyodrop.save.v1'))");
  ok.push(['elige la furgoneta: es tu único coche y lleva 3 lotes', s2.car === 'hako' && s2.carsOwned.join() === 'hako' && await p2.evaluate('__game.missions.cargo') === 3 && !(await p2.evaluate("!!document.getElementById('start')"))]);
  for (const [n, v] of ok) console.log(v ? 'OK  ' : 'FALLA', n);
  console.log('ERRORES:', errs.length ? errs.join(' | ') : 'ninguno');
  await b.close();
})();
