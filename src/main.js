import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { CarPhysics } from './sim/carPhysics.js';
import { Input } from './game/input.js';
import { buildCar, initCarEnv, loadCarModels, modelKeyOf } from './game/carModel.js';
import { buildCockpit, EYE } from './game/cockpit.js';
import { Gauges } from './game/hud.js';
import { buildCity, REFLECT_LAYER } from './game/city.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Driver } from './game/driver.js';
import { CarAudio } from './game/audio.js';
import { MissionSystem } from './sim/mission.js';
import { Marker } from './game/markers.js';
import { PhoneUI } from './game/phone.js';
import { loadGame, saveGame, hasSave } from './game/save.js';
import { DEALERS, dealerPos, dealerOpen, levelInfo, addXp, xpForJob, xpForRace, cargoOf, STARTERS } from './sim/progress.js';
import { CARS } from './sim/parts.js';
import { rng } from './game/textures.js';
import { Garage } from './game/garage.js';
import { measure } from './sim/perf.js';
import { Minimap } from './game/minimap.js';
import { normalizeSave, defaultUpgrades } from './sim/shop.js';
import { EXHAUSTS } from './sim/parts.js';
import { RaceSystem, buildRoute, skillFor, BETS, CP_RADIUS } from './sim/race.js';
import { ROAD_LINES } from './sim/grid.js';
import { Radio } from './game/radio.js';

// Factor de pixelado: se renderiza a 1/PIXEL de la resolución y se amplía sin suavizar.
const PIXEL = 1.5;
const DT = 1 / 60;

async function boot() {
  // Modelos 3D: el del coche guardado y el del rival; los demás se cargan al verlos en el garaje.
  await Promise.all([RAPIER.init(), loadCarModels([...new Set(['coupe', modelKeyOf(normalizeSave(loadGame()).car)])])]);
  const canvas = document.getElementById('game');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.info.autoReset = false; // contamos todo el fotograma (espejo + bloom)
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 1200);
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = DT;

  camera.layers.enable(REFLECT_LAYER);
  const low = () => ({ w: Math.ceil(innerWidth / PIXEL), h: Math.ceil(innerHeight / PIXEL) });
  const city = buildCity(scene, world, RAPIER, low());

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(low().w, low().h), 0.85, 0.45, 0.8);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const isSaved = hasSave();
  const save0 = normalizeSave(loadGame());
  const car = new CarPhysics(RAPIER, world, city.spawn, city.spawnYaw, save0.car);
  initCarEnv(renderer);
  const carOpts = sv => ({ rim: sv.rim, rimColor: sv.rimColor ?? undefined, exhaust: sv.exhaustLevel });
  let model = buildCar(save0.car, carOpts(save0));
  scene.add(model.root);
  const cockpit = buildCockpit(model.design, save0.trim);
  cockpit.setDesign(model.design, save0.trim, model.steer);
  model.root.add(cockpit.group);
  // Cambia el modelo visible (el garaje lo usa al elegir coche).
  const swapCar = (id, opts) => {
    scene.remove(model.root); model.root.remove(cockpit.group);
    model = buildCar(id, opts); scene.add(model.root); model.root.add(cockpit.group); cockpit.setDesign(model.design, opts?.trim, model.steer);
    const m = model;
    m.pending?.then(() => { if (model === m) swapCar(id, opts); });   // modelo aún descargándose
  };

  const driver = new Driver(cockpit);
  const audio = new CarAudio();
  car.engine.onShift = (from, to) => { driver.startShift(from, to); audio.shift(); };

  const input = new Input();
  const hud = document.getElementById('hud');
  hud.innerHTML = `<div id="speed"></div><div id="help">W/S o flechas: gas/freno · A/D: girar · Espacio: freno de mano · C: cámara · R: recolocar · M: auto/manual · E/Q: subir/bajar marcha · F: FPS · Enter: aceptar · G/H/L: radio · I: ayuda · Mando compatible<br>Modelos 3D: MMC Works y Daniel Zhabotinsky (CC BY 4.0), ver CREDITOS.md</div>`;
  const gauges = new Gauges(hud);
  const helpEl = document.getElementById('help');
  setTimeout(() => helpEl.classList.add('off'), 12000); // la ayuda se oculta sola; I la muestra
  input.buildTouch(hud, () => input.touchActions);
  const speedEl = document.getElementById('speed');
  // Radio: G emisora · H canción · L elegir carpeta de MP3 (mando: L3 emisora, R3 canción).
  const radio = new Radio(hud);
  radio.onChange = r => cockpit.drawRadio(r.screen());
  input.onPress.KeyG = () => radio.next();
  input.onPress.KeyH = () => radio.nextTrack();
  input.onPress.KeyL = () => radio.pickFolder();

  // ---------- Encargos ----------
  const save = save0;
  const missions = new MissionSystem(city.stops, rng(Date.now() % 100000));
  missions.money = save.money; missions.cargo = cargoOf(save.car);
  const accept = () => {
    if (garage.active) return garage.confirm();
    if (race.state === 'challenge') return startRace();
    if (missions.accept()) audio.message();
  };
  let garageWait = 0; // segundos parado en la zona del garaje
  input.onPress.Enter = accept;
  const phone = new PhoneUI(hud, accept);
  phone.setMoney(missions.money);
  const markPick = new Marker(scene, 0x3ff0ff), markDrop = new Marker(scene, 0xff3fd0);
  const minimap = new Minimap(hud);

  // ---------- Garaje ----------
  car.engine.turboLevel = save.turboLevel;
  car.engine.powerMult = EXHAUSTS[save.exhaustLevel]?.power ?? 1;
  audio.exhaustLevel = save.exhaustLevel;
  const GARAGE = { x: city.spawn.x, z: city.spawn.z + 30 };
  const markGarage = new Marker(scene, 0xff9a2a); markGarage.show(GARAGE);
  const garage = new Garage(renderer, low());
  garage.resize(low().w, low().h, innerWidth, innerHeight);
  const perfCache = {};
  const perfFn = (id, t, ex) => perfCache[`${id}|${t}|${ex}`] ??= measure(RAPIER, t, id, ex);
  const inGarageZone = () => { const q = car.body.translation(); return Math.hypot(q.x - GARAGE.x, q.z - GARAGE.z) < 7 && Math.abs(car.speed) < 1.2; };
  // Aplica la partida (coche y piezas) al coche que conduces.
  const applySave = (sv, sound = true) => {
    if (car.carId !== sv.car) car.setCar(sv.car);
    car.engine.turboLevel = sv.turboLevel;
    car.engine.powerMult = EXHAUSTS[sv.exhaustLevel]?.power ?? 1;
    audio.exhaustLevel = sv.exhaustLevel;
    swapCar(sv.car, { ...carOpts(sv), trim: sv.trim });
    missions.money = sv.money; missions.cargo = cargoOf(sv.car); phone.setMoney(sv.money); saveGame(sv);
    if (sound) audio.cash();
  };
  const openGarage = () => garage.open(save, perfFn, applySave);
  // ---------- Concesionarios (se abren por nivel) ----------
  const dealers = DEALERS.map(d => {
    const pos = dealerPos(d, ROAD_LINES), mark = new Marker(scene, d.color); mark.show(pos);
    return { d, pos, mark, wait: 0, told: false };
  });
  const openDealer = id => { const D = dealers.find(o => o.d.id === id); if (D) garage.open(save, perfFn, applySave, D.d); };
  // Nivel en pantalla (arriba a la derecha, bajo el dinero).
  const lvlEl = document.createElement('div'); lvlEl.id = 'level'; hud.appendChild(lvlEl);
  const showLevel = () => { const L = levelInfo(save.xp); lvlEl.innerHTML = `Nivel ${L.level}<i><b style="width:${(100 * L.into / L.need).toFixed(1)}%"></b></i>`; };
  showLevel();
  const giveXp = n => {
    const r = addXp(save, n); saveGame(save); showLevel();
    if (r.levelUp) {
      audio.message();
      const now = DEALERS.filter(d => d.level === r.level);
      missions.say('Tokyo Drop', `¡Nivel ${r.level}!` + (now.length ? ` Se abre ${now.map(d => `${d.name} (${d.tagline.toLowerCase()})`).join(' y ')}. Míralo en el mapa.` : ''));
    }
  };
  garage.onExit = () => { garage.close(); car.reset(); garageWait = 0; };
  input.onPress.Escape = () => { if (garage.active) garage.onExit(); };
  input.onPress.ArrowUp = () => { if (garage.active) garage.move(-1); else race.chooseBet(-1); };
  input.onPress.ArrowDown = () => { if (garage.active) garage.move(1); else race.chooseBet(1); };
  const fpsEl = document.createElement('div'); fpsEl.id = 'fps'; fpsEl.hidden = true; hud.appendChild(fpsEl);
  let frames = 0, fpsT = performance.now();

  let firstPerson = true, fov = 72;
  // ---------- Carreras con apuesta ----------
  // Punto de encuentro (morado): te paras y el rival te reta. Sale hacia +Z por la calle 2.
  const MEET = { x: ROAD_LINES[2], z: (ROAD_LINES[0] + ROAD_LINES[1]) / 2 };
  const race = new RaceSystem(rng(Date.now() % 9973));
  race.messages = missions.messages; // mismos mensajes en el móvil
  const markMeet = new Marker(scene, 0xa040ff); markMeet.show(MEET);
  const markCp = new Marker(scene, 0xffe03a);
  const rivalModel = buildCar('tora', { color: 0x0d0d12, rim: 'mesh', rimColor: 0xd4a017, plate: '東京 500 / 88-01' });
  rivalModel.root.visible = false; scene.add(rivalModel.root);
  const rivalBody = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -20, 0));
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.9, 0.55, 2.2).setTranslation(0, 0.1, 0), rivalBody);
  const raceEl = document.createElement('div'); raceEl.id = 'race'; raceEl.hidden = true; hud.appendChild(raceEl);
  let meetWait = 0, doneT = 0;
  const yen = v => `¥${v.toLocaleString('es-ES')}`;
  const startRace = () => {
    const route = buildRoute(MEET, [0, 1], ROAD_LINES, race.rand);
    if (!race.accept(save.money, route, skillFor(race.betIdx))) { audio.deny(); return; }
    audio.message();
    car.placeAt({ x: MEET.x - 2.6, y: 1, z: MEET.z }, 0);
    if (firstPerson === false) camera.position.set(MEET.x - 2.6, 3, MEET.z - 7);
    rivalModel.root.visible = true;
  };
  const raceTarget = () => {
    if (race.state === 'racing' || race.state === 'countdown') return { ...race.target, path: race.route.slice(race.cp), color: '#ffe03a', name: race.cp === race.route.length - 1 ? 'Meta' : `Control ${race.cp}/${race.route.length - 1}` };
    if (race.state === 'idle' && !missions.target) return { ...MEET, color: '#b060ff', name: 'Carrera' };
    return null;
  };
  const shiftUp = () => { if (car.engine.mode === 'manual' && !car.engine.shiftUp(car.speed)) audio.deny(); };
  const shiftDown = () => { if (car.engine.mode === 'manual' && !car.engine.shiftDown(car.speed)) audio.deny(); };
  input.onPress.KeyE = () => garage.active ? garage.nextTab(1) : shiftUp();
  input.onPress.KeyQ = () => garage.active ? garage.nextTab(-1) : shiftDown();
  input.onPress.ArrowLeft = () => garage.color(-1); input.onPress.ArrowRight = () => garage.color(1);
  const toggleMode = () => { car.engine.mode = car.engine.mode === 'auto' ? 'manual' : 'auto'; };
  input.onPress.KeyM = toggleMode;
  input.touchActions = { up: shiftUp, down: shiftDown, mode: toggleMode };
  input.onPress.KeyC = () => { firstPerson = !firstPerson; };
  input.onPress.KeyF = () => { fpsEl.hidden = !fpsEl.hidden; };
  input.onPress.KeyI = () => helpEl.classList.toggle('off');
  input.onPress.KeyR = () => {
    const p = car.body.translation(), q = car.body.rotation();
    const yaw = Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x));
    car.placeAt({ x: p.x, y: p.y + 1, z: p.z }, yaw);
  };

  function resize() {
    const w = innerWidth, h = innerHeight, l = low();
    renderer.setSize(l.w, l.h, false);
    composer.setSize(l.w, l.h);
    city.resize(l.w, l.h);
    garage?.resize(l.w, l.h, w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  const tmpQ = new THREE.Quaternion(), chase = new THREE.Vector3(), look = new THREE.Vector3();
  // Movimiento de cabeza por fuerzas G (vista de piloto): aceleración lateral y longitudinal suavizadas.
  const head = { ax: 0, az: 0, prevV: null, off: new THREE.Vector3(), eul: new THREE.Euler(0, 0, 0, 'YXZ'), q: new THREE.Quaternion(), ofs: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.11, Math.PI, 0)) };
  let acc = 0, prev = performance.now();
  renderer.setAnimationLoop(now => {
    const frameDt = Math.max(0, Math.min((now - prev) / 1000, 0.1)); // el primer fotograma puede llegar con hora anterior
    acc = Math.min(acc + frameDt, DT * 5); prev = now;
    input.poll();
    radio.update();
    if (garage.active) {
      acc = 0;
      garage.update(frameDt, input.gamepad);
      audio.update(900, 0, false); audio.turbo(0, 0, 0);
      renderer.info.reset(); garage.render();
      return;
    }
    while (acc >= DT) {
      Object.assign(car.input, input.state);
      if (race.state === 'countdown') { car.input.throttle = 0; car.input.brake = 0; car.input.handbrake = 1; } // parado en la salida
      car.step(DT); world.step(); acc -= DT;
    }
    // Sincronizar modelo con la física.
    const p = car.body.translation(), r = car.body.rotation();
    model.root.position.set(p.x, p.y, p.z);
    model.root.quaternion.set(r.x, r.y, r.z, r.w);
    model.wheels.forEach((w, i) => {
      w.pivot.position.y = -(car.vc.wheelSuspensionLength(i) ?? 0.25);
      w.pivot.rotation.y = car.vc.wheelSteering(i) ?? 0;
      w.spin.rotation.x = car.vc.wheelRotation(i) ?? 0;
    });
    const e = car.engine, kmh = Math.abs(car.speed) * 3.6;
    cockpit.wheel.rotation.z = car.steer * 4.5; // giro del volante
    cockpit.drawGauge(kmh, e.rpm, e.gear, e.spec.redline, e.boost);
    model.root.updateMatrixWorld();
    driver.update(frameDt, e.gear);
    audio.update(e.rpm, e.shifting ? 0 : car.input.throttle, e.limiter);
    audio.turbo(e.boost, e.turboLevel, e.shifting ? 0 : car.input.throttle);
    model.tailLight.material.emissiveIntensity = car.input.brake ? 4 : 1.2;
    speedEl.textContent = `${Math.round(kmh)} km/h · ${e.gear < 0 ? 'R' : e.gear + 'ª'} · ${Math.round(e.rpm)} rpm · ${e.mode === 'auto' ? 'AUTO' : 'MANUAL'}`;
    gauges.draw(kmh, e.rpm, e.gear, e.spec.redline, e.boost, e.mode, e.turboLevel > 0);

    // Encargo: lógica, marcadores, móvil y GPS.
    // Carrera: reto, cuenta atrás, rival, puntos de control y pago.
    const racing = race.state !== 'idle';
    if (race.state === 'idle' && (missions.state === 'waiting' || missions.state === 'offer')) {
      meetWait = Math.hypot(p.x - MEET.x, p.z - MEET.z) < 7 && kmh < 4 ? meetWait + frameDt : 0;
      if (meetWait > 1) { meetWait = 0; if (race.challenge()) audio.message(); }
    }
    if (race.state === 'challenge' && Math.hypot(p.x - MEET.x, p.z - MEET.z) > 18) race.decline();
    for (const ev of race.update(frameDt, p)) {
      if (ev === 'tick' || ev === 'cp') audio.beep([880], 0.1, 0.2);
      if (ev === 'go') audio.beep([1760], 0.25, 0.25);
      if (ev === 'win' || ev === 'lose') {
        save.money += race.money; missions.money = save.money; phone.setMoney(save.money); saveGame(save);
        giveXp(xpForRace(race.result.bet, race.result.won));
        ev === 'win' ? audio.cash() : audio.deny(); doneT = 5;
      }
    }
    if (race.state === 'done' && (doneT -= frameDt) <= 0) { race.reset(); rivalModel.root.visible = false; rivalBody.setNextKinematicTranslation({ x: 0, y: -20, z: 0 }); }
    if (race.rival && race.state !== 'done') {
      const rp = race.rival.pose();
      rivalModel.root.position.set(rp.x, 0.58, rp.z); rivalModel.root.rotation.set(0, rp.yaw, 0);
      rivalModel.wheels.forEach(w => { w.spin.rotation.x += rp.v * frameDt / 0.33; w.pivot.position.y = -0.25; });
      rivalBody.setNextKinematicTranslation({ x: rp.x, y: 0.58, z: rp.z });
      rivalBody.setNextKinematicRotation({ x: 0, y: Math.sin(rp.yaw / 2), z: 0, w: Math.cos(rp.yaw / 2) });
      rivalModel.tailLight.material.emissiveIntensity = race.state === 'countdown' ? 4 : 1.2;
    }
    markMeet.update(now / 1000, meetWait > 0); markMeet.group.visible = race.state === 'idle';
    if (race.target) { markCp.show(race.target); markCp.update(now / 1000, false); } else markCp.hide();
    raceEl.hidden = race.state === 'idle';
    if (race.state === 'challenge') raceEl.innerHTML = `<small>Apuesta (↑↓)</small>${BETS.map((b, i) => `<span class="${i === race.betIdx ? 'sel' : ''}">${yen(b)}</span>`).join('')}<small>Enter / (A) aceptar · aléjate para pasar</small>`;
    else if (race.state === 'countdown') raceEl.innerHTML = `<b class="big">${Math.ceil(race.timer)}</b>`;
    else if (race.state === 'racing') { const m = Math.floor(race.time / 60), sec = (race.time % 60).toFixed(1).padStart(4, '0'); raceEl.innerHTML = `${race.time < 1 ? '<b class="big">¡YA!</b>' : ''}<span>${race.place(p) === 1 ? '1º' : '2º'}</span> · Control ${race.cp}/${race.route.length - 1} · ${m}:${sec} · ${yen(race.bet)}`; }
    else if (race.state === 'done') raceEl.innerHTML = race.result.won ? `<b class="big win">¡GANAS!</b>+${yen(race.bet)}` : `<b class="big lose">PIERDES</b>−${yen(race.bet)}`;

    if (!racing) for (const ev of missions.update(frameDt, p, kmh)) {
      if (ev === 'message') audio.message();
      if (ev === 'paid') {
        audio.cash(); save.money = missions.money; save.jobsDone++; saveGame(save); phone.setMoney(missions.money);
        const j = missions.job; if (j) giveXp(xpForJob(j.pay, j.paid > j.pay));
      }
    }
    phone.sync(missions.messages);
    const st = missions.state, job = missions.job;
    markGarage.update(now / 1000, false);
    const atGarage = Math.hypot(p.x - GARAGE.x, p.z - GARAGE.z) < 7;
    garageWait = inGarageZone() ? garageWait + frameDt : 0;
    if (garageWait > 1.5) { garageWait = 0; openGarage(); }
    // Concesionarios: párate 1,5 s en su círculo. Si aún no tienes nivel, te lo dice el móvil.
    let atDealer = null;
    for (const D of dealers) {
      D.mark.update(now / 1000, D.wait > 0);
      const near = Math.hypot(p.x - D.pos.x, p.z - D.pos.z) < 7;
      if (near) atDealer = D; else D.told = false;
      D.wait = near && Math.abs(car.speed) < 1.2 && !garage.active && race.state === 'idle' ? D.wait + frameDt : 0;
      if (D.wait > 1.5) {
        D.wait = 0;
        if (dealerOpen(D.d, save)) openDealer(D.d.id);
        else if (!D.told) { D.told = true; audio.deny(); missions.say(D.d.name, `Cerrado para ti: necesitas nivel ${D.d.level}. Haz encargos y carreras para subir.`); }
      }
    }
    phone.setHint(race.state === 'challenge' ? 'Elige apuesta ↑↓ y Enter / (A)' : race.state === 'racing' ? 'Pasa por los puntos amarillos' : atGarage && st !== 'offer' ? (garageWait > 0 ? 'Entrando al garaje…' : 'Garaje: párate para entrar') : atDealer && st !== 'offer' ? (dealerOpen(atDealer.d, save) ? `${atDealer.d.name}: párate para entrar` : `${atDealer.d.name} · nivel ${atDealer.d.level}`) : st === 'offer' ? 'Enter / (A) / toca aquí para aceptar' : st === 'toPickup' ? 'Ve al punto azul y párate dentro' : st === 'toDrop' ? `Entrega en el punto rosa · extra: ${Math.max(0, Math.ceil(missions.timeLeft))} s` : '');
    phone.setProgress(st === 'loading' || st === 'unloading' ? 1 - missions.timer / 2 : null);
    if (job && (st === 'toPickup' || st === 'loading')) markPick.show(job.pickup); else markPick.hide();
    if (job && (st === 'toDrop' || st === 'unloading')) markDrop.show(job.drop); else markDrop.hide();
    markPick.update(now / 1000, st === 'loading'); markDrop.update(now / 1000, st === 'unloading');
    const tgt = racing ? race.target : missions.target;
    if (tgt) {
      const fx = 2 * (r.x * r.z + r.w * r.y), fz = 1 - 2 * (r.x * r.x + r.y * r.y), dx = tgt.x - p.x, dz = tgt.z - p.z;
      phone.setGps(Math.atan2(fx * dz - fz * dx, fx * dx + fz * dz), Math.hypot(dx, dz), racing ? 'Control' : st === 'toPickup' || st === 'loading' ? 'Recogida' : 'Entrega');
    } else phone.setGps(null);
    {
      const fx = 2 * (r.x * r.z + r.w * r.y), fz = 1 - 2 * (r.x * r.x + r.y * r.y);
      const pick = st === 'toPickup' || st === 'loading';
      const mt = tgt ? { x: tgt.x, z: tgt.z, color: pick ? '#3ff0ff' : '#ff3fd0', name: pick ? 'Recogida' : 'Entrega' } : raceTarget?.() || null;
      const others = race.rival && race.state !== 'done' ? [{ x: race.rival.pose().x, z: race.rival.pose().z, color: '#ff3a3a' }] : [];
      if (frames % 2 === 0) minimap.draw(p, -Math.PI / 2 - Math.atan2(fz, fx), racing ? raceTarget() : mt, GARAGE, now / 1000, others, dealers.map(D => ({ x: D.pos.x, z: D.pos.z, color: dealerOpen(D.d, save) ? '#' + D.d.color.toString(16).padStart(6, '0') : '#666' })));
    }

    model.cabin.visible = !firstPerson; cockpit.group.visible = firstPerson;
    if (firstPerson) {
      // Aceleración en ejes del coche (m/s²), filtrada para que la cabeza se mueva con inercia.
      const v = car.body.linvel(), inv = tmpQ.copy(model.root.quaternion).invert();
      const lv = look.set(v.x, v.y, v.z).applyQuaternion(inv);
      if (head.prevV) {
        const k = Math.min(1, 4 * (1 / 60));
        head.ax += (Math.max(-12, Math.min(12, (lv.x - head.prevV.x) * 60)) - head.ax) * k;
        head.az += (Math.max(-12, Math.min(12, (lv.z - head.prevV.z) * 60)) - head.az) * k;
      }
      head.prevV = (head.prevV || new THREE.Vector3()).copy(lv);
      if (fov !== 62) { fov = 62; camera.fov = fov; camera.updateProjectionMatrix(); }
      head.off.set(-head.ax * 0.004, 0, -head.az * 0.003);
      camera.position.set(cockpit.layout.driverX ?? EYE.x, (model.design.eyeY ?? EYE.y) + (model.design.cockpitY || 0), EYE.z + (model.design.cockpitZ || 0)).add(head.off).applyMatrix4(model.root.matrixWorld);
      head.eul.set(Math.max(-0.03, Math.min(0.03, head.az * 0.0025)), head.ax * 0.003, -head.ax * 0.0035);
      camera.quaternion.copy(model.root.quaternion).multiply(head.ofs).multiply(head.q.setFromEuler(head.eul));
    } else {
      if (fov !== 70) { fov = 70; camera.fov = fov; camera.updateProjectionMatrix(); }
      head.prevV = null;
      chase.set(0, 2.4, -6.5).applyQuaternion(model.root.quaternion).add(model.root.position);
      camera.position.lerp(chase, 0.12);
      look.set(0, 0.8, 3).applyQuaternion(model.root.quaternion).add(model.root.position);
      camera.lookAt(look);
    }
    model.root.updateMatrixWorld();
    renderer.info.reset();
    composer.render();
    frames++;
    if (now - fpsT > 500) { window.__fps = frames * 1000 / (now - fpsT); fpsEl.textContent = `${window.__fps.toFixed(0)} FPS · ${renderer.info.render.calls} dibujos`; frames = 0; fpsT = now; }
  });

  // Para pruebas automáticas.
  window.__game = { swapCar, getModel: () => model, car, input, driver, audio, city, camera, renderer, THREE, missions, race, MEET, radio, garage, save, GARAGE, openGarage, openDealer, dealers, giveXp, setFirstPerson: v => { firstPerson = v; } };
  window.__debug = () => {
    const p = car.body.translation();
    return { kmh: +(car.speed * 3.6).toFixed(1), gear: car.engine.gear, rpm: Math.round(car.engine.rpm), up: +car.upY().toFixed(3), x: +p.x.toFixed(1), z: +p.z.toFixed(1) };
  };
  const start = document.getElementById('start');
  const begin = () => { audio.start(); radio.attach(audio.ctx); start.remove(); canvas.focus?.(); window.focus(); };
  // Partida nueva: eliges uno de los 3 coches de inicio. (En pruebas automáticas solo con ?starter=1.)
  const newGame = !isSaved && (!navigator.webdriver || /[?&]starter=1/.test(location.search));
  if (newGame) {
    start.innerHTML = `TOKYO DROP<small>Elige tu primer coche</small><div id="starters">${STARTERS.map((id, i) => `<button data-id="${id}"${i ? '' : ' class="on"'}><b>${CARS[id].name}</b><span>${CARS[id].info}</span></button>`).join('')}</div><small>← → / cruceta para elegir · Enter / (A) o toca</small>`;
    let pick = 0;
    const prev = { ...input.onPress };
    const btns = [...start.querySelectorAll('#starters button')];
    const mark = () => btns.forEach((b, i) => b.classList.toggle('on', i === pick));
    const choose = id => {
      Object.assign(save, defaultUpgrades(id), { car: id, carsOwned: [id], cars: {} });
      applySave(save, false); car.reset();
      Object.assign(input.onPress, { Enter: prev.Enter, ArrowLeft: prev.ArrowLeft, ArrowRight: prev.ArrowRight });
      begin();
    };
    btns.forEach((b, i) => { b.onpointerdown = e => { e.stopPropagation(); pick = i; mark(); choose(b.dataset.id); }; });
    input.onPress.ArrowLeft = () => { pick = (pick + 2) % 3; mark(); };
    input.onPress.ArrowRight = () => { pick = (pick + 1) % 3; mark(); };
    input.onPress.Enter = () => choose(STARTERS[pick]);
  } else start.addEventListener('pointerdown', begin);
  window.__ready = true;
}
boot();
