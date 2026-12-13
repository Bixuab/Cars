// Captura la animación del cambio de marcha: node tests/shift.cjs url carpeta
const { chromium } = require('playwright');
(async () => {
  const [url = 'http://localhost:4173', out = '/tmp'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto(url);
  await p.waitForFunction('window.__ready === true');
  await p.mouse.click(640, 360);
  console.log('audio:', await p.evaluate('__game.audio.ctx ? __game.audio.ctx.state : "sin contexto"'));
  await p.keyboard.press('KeyM');
  console.log('modo:', await p.evaluate('__game.car.engine.mode'));
  await p.evaluate('__game.input.override = { throttle: 1 }');
  await p.waitForTimeout(2500);
  console.log('antes:', await p.evaluate('JSON.stringify(__debug())'));
  await p.keyboard.press('KeyE');
  const shots = [['a-volante', 0], ['b-hacia-palanca', 90], ['c-en-palanca', 120], ['d-vuelta', 450]];
  for (const [n, wait] of shots.slice(1)) {
    await p.waitForTimeout(wait);
    const st = await p.evaluate('JSON.stringify({t: __game.driver.anim && +__game.driver.anim.t.toFixed(2), gear: __game.car.engine.gear})');
    console.log(n, st);
    await p.screenshot({ path: `${out}/2b-${n}.png` });
  }
  await p.waitForTimeout(500);
  console.log('después:', await p.evaluate('JSON.stringify(__debug())'));
  await p.keyboard.press('KeyQ'); await p.waitForTimeout(600);
  console.log('tras Q:', await p.evaluate('JSON.stringify(__debug())'));
  console.log('ERRORES:', errs.length ? errs.join('\n') : 'ninguno');
  await b.close();
})();
