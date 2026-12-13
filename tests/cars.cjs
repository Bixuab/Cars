// Fotos de los 3 coches en el garaje (vista coche entero). node tests/cars.cjs url carpeta [ids] [ángulos]
const { chromium } = require('playwright');
(async () => {
  const [url = 'http://localhost:4173', out = '.', ids = 'kaze,tora,hoshi', yaws = '-0.7,2.4'] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto(url);
  await p.waitForFunction('window.__ready === true', null, { timeout: 30000 });
  await p.mouse.click(640, 360);
  await p.evaluate('__game.openGarage()');
  await p.waitForTimeout(500);
  for (const id of ids.split(',')) {
    await p.evaluate(id => { __game.garage.setCar(id); __game.garage.view = 'car'; document.getElementById('garage').hidden = true; const g=__game.garage; g.resize(Math.ceil(innerWidth/2.5), Math.ceil(innerHeight/2.5), innerWidth, innerHeight); g.camera.clearViewOffset(); g.camera.updateProjectionMatrix(); }, id);
    for (const [i, y] of yaws.split(',').entries()) {
      await p.evaluate(y => { __game.garage.yaw = +y; __game.garage.pitch = 0.22; __game.garage.dist = 3.0; __game.garage.update = (function (orig) { return function (dt, pad) { const yy = this.yaw; orig.call(this, dt, pad); this.yaw = yy; }; })(__game.garage.constructor.prototype.update); }, y);
      await p.waitForTimeout(700);
      await p.screenshot({ path: `${out}/f2-coche-${id}-${i}.png` });
    }
  }
  console.log('ERRORES:', errs.length ? errs.join('\n') : 'ninguno');
  await b.close();
})();
