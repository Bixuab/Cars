// Encargo completo en el navegador + mando simulado + guardado: node tests/mission.cjs url carpeta
const { chromium } = require('playwright');
(async () => {
  const [url = 'http://localhost:4173', out = '/tmp'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 } });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  // Mando falso (distribución estándar): se controla con window.__pad.
  await p.addInitScript(() => {
    window.__pad = { buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })), axes: [0, 0, 0, 0], connected: true, mapping: 'standard', id: 'Mando de prueba' };
    navigator.getGamepads = () => [window.__pad];
  });
  const ok = [];
  const ev = s => p.evaluate(s);
  const press = async (i, ms = 150) => { await ev(`__pad.buttons[${i}].value = 1`); await p.waitForTimeout(ms); await ev(`__pad.buttons[${i}].value = 0`); };
  await p.goto(url); await p.waitForFunction('window.__ready === true'); await p.mouse.click(640, 360);
  await ev('localStorage.clear()');
  // Mando: RT acelera.
  await ev('__pad.buttons[7].value = 1'); await p.waitForFunction('__debug().kmh > 15', null, { timeout: 30000 }).catch(() => {}); await ev('__pad.buttons[7].value = 0');
  const v = await ev('__debug().kmh'); ok.push([`mando: RT acelera (${v} km/h)`, v > 15]);
  await ev('__pad.axes[0] = 1'); await p.waitForTimeout(400); const steer = await ev('__game.car.steer'); await ev('__pad.axes[0] = 0');
  ok.push(['mando: stick gira a la derecha', steer < -0.05]);
  await press(1, 1500); // B freno de mano un rato
  await p.waitForFunction("__game.missions.state === 'offer'", null, { timeout: 15000 });
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/04-mensaje.png` });
  await press(0); // A acepta
  ok.push(['mando: A acepta el encargo', await ev("__game.missions.state") === 'toPickup']);
  // Coloca el coche a 45 m de la recogida mirando hacia ella para ver el marcador.
  // ¿La parada está en una calle norte-sur (x cerca de un eje de calle)?
  await ev(`(() => { const t = __game.missions.job.pickup, c = __game.car;
    const ns = (((t.x + 217) % 70) + 70) % 70 < 14;
    if (ns) c.placeAt({ x: t.x, y: 1, z: t.z - 40 }, 0); else c.placeAt({ x: t.x - 40, y: 1, z: t.z }, Math.PI / 2); })()`);
  await p.waitForTimeout(1200);
  await p.screenshot({ path: `${out}/04-recogida-gps.png` });
  await ev('__game.setFirstPerson(false)'); await p.waitForTimeout(1200);
  await p.screenshot({ path: `${out}/04-recogida-exterior.png` });
  await ev('__game.setFirstPerson(true)');
  await ev(`(() => { const t = __game.missions.job.pickup; __game.car.placeAt({ x: t.x, y: 1, z: t.z }, 0); })()`);
  await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}/04-cargando.png` });
  await p.waitForFunction("__game.missions.state === 'toDrop'", null, { timeout: 10000 }).catch(() => {});
  ok.push(['recoge el producto parado en la zona', await ev("__game.missions.state") === 'toDrop']);
  await ev(`(() => { const t = __game.missions.job.drop; __game.car.placeAt({ x: t.x, y: 1, z: t.z }, 0); })()`);
  await p.waitForFunction("__game.missions.state === 'waiting'", null, { timeout: 10000 }).catch(() => {});
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/04-cobrado.png` });
  const money = await ev('__game.missions.money'), saved = await ev("JSON.parse(localStorage.getItem('tokyodrop.save.v1')).money");
  ok.push([`cobra (¥${money}) y guarda (¥${saved})`, money > 0 && saved === money]);
  await p.reload(); await p.waitForFunction('window.__ready === true');
  const after = await ev('__game.missions.money');
  ok.push([`el dinero sigue tras recargar (¥${after})`, after === money]);
  for (const [n, v] of ok) console.log(v ? 'OK  ' : 'FALLA', n);
  console.log('ERRORES:', errs.length ? errs.join(' | ') : 'ninguno');
  await b.close();
})();
