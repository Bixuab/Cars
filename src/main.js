import * as THREE from 'three';
import RAPIER from '@dimforge/rapier3d-compat';
import { CarPhysics } from './sim/carPhysics.js';
import { Input } from './game/input.js';
import { buildCar, initCarEnv } from './game/carModel.js';
import { buildCockpit, EYE } from './game/cockpit.js';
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
import { loadGame, saveGame } from './game/save.js';
import { rng } from './game/textures.js';
import { Garage } from './game/garage.js';
import { measure } from './sim/perf.js';
import { Minimap } from './game/minimap.js';
import { normalizeSave } from './sim/shop.js';
import { EXHAUSTS } from './sim/parts.js';

// Factor de pixelado: se renderiza a 1/PIXEL de la resolución y se amplía sin suavizar.
const PIXEL = 2.5;
const DT = 1 / 60;

async function boot() {
  await RAPIER.init();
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

  const save0 = normalizeSave(loadGame());
  const car = new CarPhysics(RAPIER, world, city.spawn, city.spawnYaw, save0.car);
  initCarEnv(renderer);
  const carOpts = sv => ({ rim: sv.rim, rimColor: sv.rimColor ?? undefined, exhaust: sv.exhaustLevel });
  let model = buildCar(save0.car, carOpts(save0));
  scene.add(model.root);
  const cockpit = buildCockpit(model.design, save0.trim);
  model.root.add(cockpit.group);
  // Cambia el modelo visible (el garaje lo usa al elegir coche).
  const swapCar = (id, opts) => {
    scene.remove(model.root); model.root.remove(cockpit.group);
    model = buildCar(id, opts); scene.add(model.root); model.root.add(cockpit.group); cockpit.setDesign(model.design, opts?.trim);
  };

  const driver = new Driver(cockpit);
  const audio = new CarAudio();
  car.engine.onShift = (from, to) => { driver.startShift(from, to); audio.shift(); };

  const input = new Input();
  const hud = document.getElementById('hud');
  hud.innerHTML = `<div id="speed"></div><div id="help">W/S o flechas: gas/freno · A/D: girar · Espacio: freno de mano · C: cámara · R: recolocar · M: auto/manual · E/Q: subir/bajar marcha · F: FPS · Enter: aceptar encargo · Mando compatible</div>`;
  input.buildTouch(hud, () => input.touchActions);
  const speedEl = document.getElementById('speed');

  // ---------- Encargos ----------
  const save = save0;
  const missions = new MissionSystem(city.stops, rng(Date.now() % 100000));
  missions.money = save.money;
  const accept = () => {
    if (garage.active) return garage.confirm();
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
  const openGarage = () => {
    garage.open(save, perfFn, sv => {
      if (car.carId !== sv.car) car.setCar(sv.car);
      car.engine.turboLevel = sv.turboLevel;
      car.engine.powerMult = EXHAUSTS[sv.exhaustLevel]?.power ?? 1;
      audio.exhaustLevel = sv.exhaustLevel;
      swapCar(sv.car, { ...carOpts(sv), trim: sv.trim });
      missions.money = sv.money; phone.setMoney(sv.money); saveGame(sv); audio.cash();
    });
  };
  garage.onExit = () => { garage.close(); car.reset(); garageWait = 0; };
  input.onPress.Escape = () => { if (garage.active) garage.onExit(); };
  input.onPress.ArrowUp = () => { if (garage.active) garage.move(-1); };
  input.onPress.ArrowDown = () => { if (garage.active) garage.move(1); };
  const fpsEl = document.createElement('div'); fpsEl.id = 'fps'; fpsEl.hidden = true; hud.appendChild(fpsEl);
  let frames = 0, fpsT = performance.now();

  let firstPerson = true;
  let raceTarget = null; // carreras: objetivo para el minimapa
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
  let acc = 0, prev = performance.now();
  renderer.setAnimationLoop(now => {
    const frameDt = Math.min((now - prev) / 1000, 0.1);
    acc = Math.min(acc + frameDt, DT * 5); prev = now;
    input.poll();
    if (garage.active) {
      acc = 0;
      garage.update(frameDt, input.gamepad);
      audio.update(900, 0, false); audio.turbo(0, 0, 0);
      renderer.info.reset(); garage.render();
      return;
    }
    while (acc >= DT) {
      Object.assign(car.input, input.state);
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

    // Encargo: lógica, marcadores, móvil y GPS.
    for (const ev of missions.update(frameDt, p, kmh)) {
      if (ev === 'message') audio.message();
      if (ev === 'paid') { audio.cash(); save.money = missions.money; save.jobsDone++; saveGame(save); phone.setMoney(missions.money); }
    }
    phone.sync(missions.messages);
    const st = missions.state, job = missions.job;
    markGarage.update(now / 1000, false);
    const atGarage = Math.hypot(p.x - GARAGE.x, p.z - GARAGE.z) < 7;
    garageWait = inGarageZone() ? garageWait + frameDt : 0;
    if (garageWait > 1.5) { garageWait = 0; openGarage(); }
    phone.setHint(atGarage && st !== 'offer' ? (garageWait > 0 ? 'Entrando al garaje…' : 'Garaje: párate para entrar') : st === 'offer' ? 'Enter / (A) / toca aquí para aceptar' : st === 'toPickup' ? 'Ve al punto azul y párate dentro' : st === 'toDrop' ? `Entrega en el punto rosa · extra: ${Math.max(0, Math.ceil(missions.timeLeft))} s` : '');
    phone.setProgress(st === 'loading' || st === 'unloading' ? 1 - missions.timer / 2 : null);
    if (job && (st === 'toPickup' || st === 'loading')) markPick.show(job.pickup); else markPick.hide();
    if (job && (st === 'toDrop' || st === 'unloading')) markDrop.show(job.drop); else markDrop.hide();
    markPick.update(now / 1000, st === 'loading'); markDrop.update(now / 1000, st === 'unloading');
    const tgt = missions.target;
    if (tgt) {
      const fx = 2 * (r.x * r.z + r.w * r.y), fz = 1 - 2 * (r.x * r.x + r.y * r.y), dx = tgt.x - p.x, dz = tgt.z - p.z;
      phone.setGps(Math.atan2(fx * dz - fz * dx, fx * dx + fz * dz), Math.hypot(dx, dz), st === 'toPickup' || st === 'loading' ? 'Recogida' : 'Entrega');
    } else phone.setGps(null);
    {
      const fx = 2 * (r.x * r.z + r.w * r.y), fz = 1 - 2 * (r.x * r.x + r.y * r.y);
      const pick = st === 'toPickup' || st === 'loading';
      const mt = tgt ? { x: tgt.x, z: tgt.z, color: pick ? '#3ff0ff' : '#ff3fd0', name: pick ? 'Recogida' : 'Entrega' } : raceTarget?.() || null;
      if (frames % 2 === 0) minimap.draw(p, -Math.PI / 2 - Math.atan2(fz, fx), mt, GARAGE, now / 1000);
    }

    model.cabin.visible = !firstPerson; cockpit.group.visible = firstPerson;
    if (firstPerson) {
      camera.position.copy(EYE).applyMatrix4(model.root.matrixWorld);
      tmpQ.copy(model.root.quaternion);
      camera.quaternion.copy(tmpQ).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.04, Math.PI, 0)));
    } else {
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
  window.__game = { swapCar, getModel: () => model, car, input, driver, audio, city, camera, renderer, THREE, missions, garage, save, GARAGE, openGarage, setFirstPerson: v => { firstPerson = v; } };
  window.__debug = () => {
    const p = car.body.translation();
    return { kmh: +(car.speed * 3.6).toFixed(1), gear: car.engine.gear, rpm: Math.round(car.engine.rpm), up: +car.upY().toFixed(3), x: +p.x.toFixed(1), z: +p.z.toFixed(1) };
  };
  const start = document.getElementById('start');
  start.addEventListener('pointerdown', () => { audio.start(); start.remove(); canvas.focus?.(); window.focus(); });
  window.__ready = true;
}
boot();
