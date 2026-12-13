// Radio en el navegador: emisora sintetizada, carpeta de MP3 (archivos WAV generados), cambio de canción y mando.
const { chromium } = require('playwright');
const fs = require('fs'), os = require('os'), path = require('path');
// Crea una carpeta con 2 canciones de prueba (tonos WAV de 3 s) y un archivo que no es audio.
function wav(freq, sec = 3, rate = 22050) {
  const n = sec * rate, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(2 * Math.PI * freq * i / rate) * 8000), 44 + i * 2);
  return b;
}
(async () => {
  const [url = 'http://localhost:4173', out = '/tmp'] = process.argv.slice(2);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'musica-'));
  fs.writeFileSync(path.join(dir, '01 Tono A.wav'), wav(440)); fs.writeFileSync(path.join(dir, '02 Tono B.wav'), wav(660));
  fs.writeFileSync(path.join(dir, 'notas.txt'), 'no es audio');
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript(() => {
    window.__pad = { buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })), axes: [0, 0, 0, 0], connected: true, mapping: 'standard', id: 'Mando de prueba' };
    navigator.getGamepads = () => [window.__pad];
  });
  const ok = [], ev = s => p.evaluate(s);
  await p.goto(url); await p.waitForFunction('window.__ready === true'); await p.mouse.click(640, 360);
  ok.push(['empieza apagada', await ev('__game.radio.station.id') === 'off']);
  await p.keyboard.press('KeyG'); await p.waitForTimeout(1500);
  const st = await ev('({ id: __game.radio.station.id, steps: __game.radio.step, ctx: __game.radio.ctx?.state })');
  ok.push([`G: Neón FM suena (${st.steps} pasos, audio ${st.ctx})`, st.id === 'neon' && st.steps > 8 && st.ctx === 'running']);
  await p.screenshot({ path: `${out}/f2-radio-neon.png` });
  await p.keyboard.press('KeyG'); await p.waitForTimeout(200);
  const t1 = await ev('document.getElementById("radioToast").textContent');
  ok.push(['G sin MP3: avisa de pulsar L y apaga', await ev('__game.radio.station.id') === 'off' && t1.includes('pulsa L')]);
  // Elegir carpeta (lo que haría L).
  await p.setInputFiles('#radioPicker', dir);
  await p.waitForFunction('__game.radio.el.currentTime > 0.4', null, { timeout: 20000 }).catch(() => {});
  const m = await ev('({ id: __game.radio.station.id, n: __game.radio.tracks.length, playing: !__game.radio.el.paused, t: __game.radio.el.currentTime, name: __game.radio.tracks[0]?.name })');
  ok.push([`carpeta: ${m.n} canciones (ignora el .txt), suena "${m.name}" (${m.t.toFixed(1)} s)`, m.id === 'mp3' && m.n === 2 && m.playing && m.t > 0.3]);
  await p.screenshot({ path: `${out}/f2-radio-mp3.png` });
  await p.keyboard.press('KeyH'); await p.waitForTimeout(800);
  const m2 = await ev('({ track: __game.radio.track, playing: !__game.radio.el.paused })');
  ok.push(['H: siguiente canción', m2.track === 1 && m2.playing]);
  await p.waitForFunction('__game.radio.track === 0', null, { timeout: 8000 }).catch(() => {});
  ok.push(['al acabar pasa sola a la siguiente', await ev('__game.radio.track') === 0]);
  // Mando: L3 cambia de emisora.
  await ev('__pad.buttons[10].value = 1'); await p.waitForTimeout(150); await ev('__pad.buttons[10].value = 0'); await p.waitForTimeout(150);
  ok.push(['mando L3: siguiente emisora (apagada)', await ev('__game.radio.station.id') === 'off' && await ev('__game.radio.el.paused')]);
  for (const [t, v] of ok) console.log(v ? 'OK   ' : 'FALLA', t);
  console.log('ERRORES:', errs.length ? errs.join('\n') : 'ninguno');
  await b.close(); fs.rmSync(dir, { recursive: true });
  process.exit(ok.every(o => o[1]) && !errs.length ? 0 : 1);
})();
