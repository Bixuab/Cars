// Carrera con apuesta en el navegador (mando simulado): node tests/race.cjs url carpeta
const { chromium } = require('playwright');
(async () => {
  const [url = 'http://localhost:4173', out = '/tmp'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript(() => {
    localStorage.clear();
    window.__pad = { buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })), axes: [0, 0, 0, 0], connected: true, mapping: 'standard', id: 'Mando de prueba' };
    navigator.getGamepads = () => [window.__pad];
  });
  const ok = [], ev = s => p.evaluate(s);
  const press = async (i, ms = 150) => { await ev(`__pad.buttons[${i}].value = 1`); await p.waitForTimeout(ms); await ev(`__pad.buttons[${i}].value = 0`); await p.waitForTimeout(100); };
  await p.goto(url); await p.waitForFunction('window.__ready === true'); await p.mouse.click(640, 360);
  await ev('__game.save.money = 60000; __game.missions.money = 60000');
  // Ir al punto de encuentro y pararse.
  await ev('(() => { const m = __game.MEET; __game.car.placeAt({ x: m.x, y: 1, z: m.z - 40 }, 0); })()');
  await p.waitForTimeout(1000);
  await p.screenshot({ path: `${out}/f2-carrera-encuentro.png` });
  await ev('(() => { const m = __game.MEET; __game.car.placeAt({ x: m.x, y: 1, z: m.z }, 0); })()');
  await p.waitForFunction("__game.race.state === 'challenge'", null, { timeout: 15000 }).catch(() => {});
  ok.push(['parado en el punto morado: el rival reta', await ev('__game.race.state') === 'challenge']);
  await press(13); // cruceta abajo: apuesta 2
  ok.push(['cruceta cambia la apuesta', await ev('__game.race.betIdx') === 1]);
  await p.screenshot({ path: `${out}/f2-carrera-apuesta.png` });
  await press(0); // A acepta
  ok.push(['A acepta: cuenta atrás', await ev('__game.race.state') === 'countdown']);
  await ev('__game.setFirstPerson(false)');
  await p.waitForTimeout(700);
  await p.screenshot({ path: `${out}/f2-carrera-salida.png` });
  await ev('__pad.buttons[7].value = 1');
  await p.waitForTimeout(800);
  const still = await ev('__debug().kmh');
  ok.push([`no se mueve durante la cuenta (${still} km/h)`, Math.abs(still) < 3]);
  await p.waitForFunction("__game.race.state === 'racing'", null, { timeout: 30000 });
  await p.waitForFunction('__game.race.rival.s > 3', null, { timeout: 30000 }).catch(() => {});
  await ev('__pad.buttons[7].value = 0');
  const rs = await ev('__game.race.rival.s');
  ok.push([`el rival sale (${rs.toFixed(0)} m)`, rs > 3]);
  await p.screenshot({ path: `${out}/f2-carrera-en-marcha.png` });
  // Ganar: pasar por cada control.
  const n = await ev('__game.race.route.length');
  for (let i = 1; i < n; i++) {
    await ev(`(() => { const t = __game.race.route[${i}]; __game.car.placeAt({ x: t.x, y: 1, z: t.z }, 0); })()`);
    await p.waitForTimeout(300);
  }
  await p.waitForFunction("__game.race.state === 'done'", null, { timeout: 20000 }).catch(() => {});
  const won = await ev('__game.race.result?.won'), m1 = await ev('__game.save.money');
  const saved = await ev("JSON.parse(localStorage.getItem('tokyodrop.save.v1')).money");
  ok.push([`gana y cobra 20.000 (¥${m1}, guardado ¥${saved})`, won === true && m1 === 80000 && saved === 80000]);
  await p.screenshot({ path: `${out}/f2-carrera-ganas.png` });
  // Segunda carrera: el rival llega antes.
  await p.waitForFunction("__game.race.state === 'idle'", null, { timeout: 40000 });
  await ev('(() => { const m = __game.MEET; __game.car.placeAt({ x: m.x, y: 1, z: m.z }, 0); })()');
  await p.waitForFunction("__game.race.state === 'challenge'", null, { timeout: 15000 });
  await press(0);
  await p.waitForFunction("__game.race.state === 'racing'", null, { timeout: 30000 });
  await ev('__game.race.rival.s = __game.race.rival.total - 2');
  await p.waitForFunction("__game.race.state === 'done'", null, { timeout: 20000 }).catch(() => {});
  const m2 = await ev('__game.save.money');
  ok.push([`pierde y paga 5.000 (¥${m2})`, (await ev('__game.race.result?.won')) === false && m2 === 75000]);
  await p.screenshot({ path: `${out}/f2-carrera-pierdes.png` });
  for (const [t, v] of ok) console.log(v ? 'OK   ' : 'FALLA', t);
  console.log('ERRORES:', errs.length ? errs.join('\n') : 'ninguno');
  await b.close();
  process.exit(ok.every(o => o[1]) && !errs.length ? 0 : 1);
})();
