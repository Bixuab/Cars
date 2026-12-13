// Prueba en navegador: node tests/browser.cjs [url] [carpetaSalida]
// Simula controles, comprueba errores y saca capturas.
const { chromium } = require('playwright');
(async () => {
  const url = process.argv[2] || 'http://localhost:4173';
  const out = process.argv[3] || '/tmp';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto(url);
  await p.waitForFunction('window.__ready === true', null, { timeout: 30000 });
  await p.mouse.click(640, 360);
  const dbg = async l => console.log(l, JSON.stringify(await p.evaluate('__debug()')));
  const fps = await p.evaluate(() => new Promise(r => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else r(n / 2); }; requestAnimationFrame(f); }));
  console.log('FPS (software, sin GPU):', fps);
  await p.evaluate('__game.input.override = { throttle: 1 }');
  await p.waitForTimeout(4000); await dbg('tras acelerar 4s');
  await p.evaluate('__game.input.override = { throttle: 1, steer: 1 }');
  await p.waitForTimeout(700); await dbg('girando derecha');
  await p.screenshot({ path: out + '/fp-girando.png' });
  await p.evaluate('__game.input.override = { brake: 1 }');
  await p.waitForTimeout(4000); await dbg('tras frenar 4s');
  await p.evaluate('__game.input.override = { throttle: 0.6, steer: -1 }; __game.setFirstPerson(false)');
  await p.waitForTimeout(2500); await dbg('tercera persona');
  await p.screenshot({ path: out + '/tercera.png' });
  console.log('ERRORES:', errs.length ? errs.join('\n') : 'ninguno');
  await b.close();
})();
