// Capturas de la ciudad: node tests/city.cjs url carpeta prefijo
const { chromium } = require('playwright');
(async () => {
  const [url = 'http://localhost:4173', out = '/tmp', pre = '03'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(url); await p.waitForFunction('window.__ready === true'); await p.mouse.click(640, 360);
  await p.evaluate('__game.input.override = { throttle: 0.7 }'); await p.waitForTimeout(2500);
  await p.evaluate('__game.input.override = { throttle: 0.2 }'); await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}/${pre}-calle-primera-persona.png` });
  await p.evaluate('__game.setFirstPerson(false)'); await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/${pre}-calle-tercera-persona.png` });
  console.log(JSON.stringify(await p.evaluate('__debug()')), 'ERRORES:', errs.length ? errs.join(' | ') : 'ninguno');
  await b.close();
})();
