// Garaje: escena interior con el coche en la plataforma y tienda por pestañas:
// Coche (comprar/elegir), Turbo (motor visible), Escape, Llantas (diseño y color) y Tapicería (interior).
// Lo que se selecciona se ve en el coche antes de comprarlo. Las mejoras se guardan por coche (sim/shop.js).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildCar } from './carModel.js';
import { buildEngine } from './engineModel.js';
import { buildCockpit } from './cockpit.js';
import { TURBO_PRICES, TURBO_INFO, turboName, buyOrEquipTurbo, buyOrEquipExhaust, buyOrEquipRim, buyOrEquipTrim, buyOrSelectCar, setRimColor, normalizeSave, defaultUpgrades } from '../sim/shop.js';
import { CARS, CAR_IDS, DRIVE_NAMES, EXHAUSTS, RIMS, RIM_IDS, RIM_COLORS, TRIMS, TRIM_IDS } from '../sim/parts.js';

const yen = v => `¥${v.toLocaleString('es-ES')}`;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const TABS = [
  { id: 'car', name: 'Coche', view: 'car' },
  { id: 'turbo', name: 'Turbo', view: 'engine' },
  { id: 'exhaust', name: 'Escape', view: 'rear' },
  { id: 'rims', name: 'Llantas', view: 'wheel' },
  { id: 'trim', name: 'Tapicería', view: 'interior' },
];

// Mejoras de un coche (el activo están arriba en save; los demás en save.cars[id]).
function upgradesOf(save, id) { return id === save.car ? save : (save.cars?.[id] || defaultUpgrades(id)); }

export class Garage {
  tabs = TABS;
  constructor(renderer, size) {
    this.active = false; this.sel = 0; this.tab = 0; this.hood = 0; this.t = 0; this.yaw = -0.7; this.pitch = 0.78; this.dist = 3.4;
    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color(0x08070c);
    this.camera = new THREE.PerspectiveCamera(50, size.w / size.h, 0.05, 100);
    this.buildRoom();
    this.engine = buildEngine();
    this.cockpit = buildCockpit(null, 'negro');
    this.view = 'engine';
    this.setCar('kaze');

    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, this.camera));
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(size.w, size.h), 0.25, 0.3, 1.0));
    this.composer.addPass(new OutputPass());
    this.composer.setSize(size.w, size.h);
    this.buildUI();
    this.dragging = false;
    addEventListener('pointerdown', e => { if (this.active && e.target.id === 'game') this.dragging = true; });
    addEventListener('pointerup', () => { this.dragging = false; });
    addEventListener('pointermove', e => { if (this.dragging) { this.yaw -= e.movementX * 0.008; this.pitch = Math.min(1.2, Math.max(0.1, this.pitch + e.movementY * 0.006)); } });
  }

  // Pone en la plataforma un coche con sus mejoras (motor bajo el capó e interior).
  setCar(id, opts = {}) {
    if (this.car) { this.scene.remove(this.car.root); this.car.root.remove(this.engine.group, this.cockpit.group); }
    this.car = buildCar(id, opts);
    this.carId = id;
    this.car.lights.forEach(l => { l.intensity = 0; });
    this.car.setPopups?.(0);
    this.car.root.traverse(o => { if (o.material && !Array.isArray(o.material) && o.material.emissiveIntensity > 1) o.material = o.material.clone(), o.material.emissiveIntensity = 0.15, o.material.color.multiplyScalar(0.35); }); // faros apagados
    this.car.root.position.y = -(this.car.design.groundY ?? -0.58);
    if (this.car.pending) { const c = this.car; c.pending.then(() => { if (this.car === c) this.setCar(id, opts); }); }
    this.car.wheels.forEach(w => { w.pivot.position.y = -0.25; });
    this.engine.group.position.set(0, this.car.design.engineY || 0, this.car.design.engineZ || 0);
    this.engine.setTurbo(opts.turbo || 0);
    this.car.root.add(this.engine.group);
    // Que el motor no asome por delante (morros cortos, como la furgoneta): se mete hasta 25 cm dentro del frontal.
    if (!this.car.pending) {
      this.car.root.updateMatrixWorld(true);
      const body = new THREE.Box3(), eng = new THREE.Box3().setFromObject(this.engine.group);
      this.car.root.traverse(o => { if (o.isMesh && !this.engine.group.getObjectById(o.id) && o.visible) body.expandByObject(o); });
      const over = eng.max.z - (body.max.z - 0.25);
      if (over > 0) this.engine.group.position.z -= over;
    }
    this.cockpit.setDesign(this.car.design, opts.trim || 'negro', this.car.steer);
    this.cockpit.group.visible = false;
    this.car.root.add(this.cockpit.group);
    // Lámpara de taller colgada sobre el vano motor.
    const lamp = new THREE.PointLight(0xfff2e0, 2.2, 2.6, 1.6); lamp.position.set(0, 0.98 + (this.car.design.engineY ?? -0.08), 1.4 + (this.car.design.engineZ || 0));   // sobre el capó de cada coche this.car.root.add(lamp);
    this.scene.add(this.car.root);
  }
  carOpts(id, over = {}) {
    const u = upgradesOf(this.save, id);
    return { rim: u.rim, rimColor: u.rimColor ?? undefined, exhaust: u.exhaustLevel, turbo: u.turboLevel, trim: u.trim, ...over };
  }

  buildRoom() {
    const s = this.scene;
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d'); x.fillStyle = '#4a4850'; x.fillRect(0, 0, 32, 32);
    for (let i = 0; i < 160; i++) { const v = 60 + Math.random() * 25 | 0; x.fillStyle = `rgb(${v},${v},${v + 4})`; x.fillRect(Math.random() * 32 | 0, Math.random() * 32 | 0, 1, 1); }
    x.fillStyle = '#3a3840'; x.fillRect(0, 0, 32, 1); x.fillRect(0, 0, 1, 32);
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(6, 6); tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
    const mat = (col, e = {}) => new THREE.MeshStandardMaterial({ color: col, flatShading: true, roughness: 0.8, ...e });
    const add = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); s.add(o); return o; };
    add(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.1 }), 0, 0, 0);
    const wall = mat(0x2e2c38);
    add(new THREE.BoxGeometry(14, 6, 0.2), wall, 0, 3, -5); add(new THREE.BoxGeometry(0.2, 6, 14), wall, -6, 3, 0); add(new THREE.BoxGeometry(0.2, 6, 14), wall, 6, 3, 0);
    add(new THREE.BoxGeometry(14, 0.2, 14), mat(0x1a1920), 0, 6, 0);
    // Persiana metálica al fondo (frente del coche).
    add(new THREE.BoxGeometry(5, 4, 0.1), mat(0x55535e, { metalness: 0.6, roughness: 0.4 }), 0, 2, 6.9);
    add(new THREE.BoxGeometry(14, 6, 0.2), wall, 0, 3, 7);
    // Estanterías, ruedas, banco de trabajo y caja de herramientas.
    for (let i = 0; i < 3; i++) { add(new THREE.BoxGeometry(3, 0.06, 0.6), mat(0x6a6070), -3, 0.8 + i * 0.8, -4.6); add(new THREE.BoxGeometry(0.4 + Math.random() * 0.6, 0.35, 0.4), mat([0xc04030, 0x3060c0, 0xd0a030][i]), -3.6 + i, 1.0 + i * 0.8, -4.6); }
    for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 12), mat(0x141416), -5.2, 0.12 + i * 0.25, 3.5);
    add(new THREE.BoxGeometry(2.4, 0.9, 0.7), mat(0x5a4a3a), 4.6, 0.45, -3.5);
    add(new THREE.BoxGeometry(0.8, 1.1, 0.5), mat(0xd02a2a, { metalness: 0.5, roughness: 0.4 }), 5.3, 0.55, -1.5);
    add(new THREE.BoxGeometry(0.9, 0.5, 0.6), mat(0x202020), -4.8, 0.25, -1.0); // gato
    // Tubos fluorescentes + luces.
    for (const [px, pz] of [[-2, -1], [2, -1], [0, 2.5]]) {
      add(new THREE.BoxGeometry(1.6, 0.06, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.3, 2.5), toneMapped: false }), px, 5.85, pz);
      const l = new THREE.PointLight(0xe8f0ff, 14, 14, 1.4); l.position.set(px, 5.4, pz); s.add(l);
    }
    s.add(new THREE.HemisphereLight(0x6a6090, 0x201820, 0.8));
    const spot = new THREE.SpotLight(0xfff0d8, 4.5, 10, 0.5, 0.7, 1.4); spot.position.set(0.4, 4, 2.6); spot.target.position.set(0, 0.6, 1.4); s.add(spot, spot.target);
    // Neón del garaje.
    const nc = document.createElement('canvas'); nc.width = 256; nc.height = 64;
    const nx = nc.getContext('2d'); nx.fillStyle = '#ff3fd0'; nx.font = 'bold 44px "WenQuanYi Zen Hei","Hiragino Sans","Yu Gothic",sans-serif'; nx.textAlign = 'center'; nx.textBaseline = 'middle'; nx.fillText('ガレージ', 128, 34);
    const nt = new THREE.CanvasTexture(nc); nt.colorSpace = THREE.SRGBColorSpace;
    const neon = add(new THREE.PlaneGeometry(3, 0.75), new THREE.MeshBasicMaterial({ map: nt, transparent: true, toneMapped: false, color: new THREE.Color(2, 2, 2) }), 0, 4.3, -4.85);
    neon.renderOrder = 1;
  }

  buildUI() {
    document.body.insertAdjacentHTML('beforeend', `<div id="garage" hidden>
      <h2>GARAJE</h2><div id="gTabs"></div><div id="gMoney"></div><div id="gList"></div><div id="gColors"></div>
      <div id="gStats"></div><div id="gMsg"></div>
      <div id="gBtns"><button id="gBuy"></button><button id="gExit">Salir (Esc / B)</button></div>
      <small>Q/E o LB/RB: pestaña · ↑↓ elegir · Enter / (A) comprar o montar · ←→ color de llanta · arrastra para girar la cámara</small></div>`);
    this.ui = document.getElementById('garage');
    document.getElementById('gExit').onclick = () => this.onExit?.();
    document.getElementById('gBuy').onclick = () => this.confirm();
    this.ui.addEventListener('pointerdown', e => e.stopPropagation());
  }

  // perfFn(carId, turbo, exhaust) -> { hp, t100 } (medido con la física real, con caché).
  // dealer (opcional): concesionario { name, cars } -> solo la pestaña Coche con sus coches a la venta.
  // Sin dealer es tu garaje: todas las pestañas y, en Coche, solo los coches que tienes.
  open(save, perfFn, onChange, dealer = null) {
    this.save = normalizeSave(save); this.perfFn = perfFn; this.onChange = onChange;
    this.dealer = dealer; this.tabs = dealer ? TABS.slice(0, 1) : TABS;
    const h = this.ui.querySelector('h2'); if (h) h.textContent = dealer ? dealer.name.toUpperCase() : 'GARAJE';
    this.active = true; this.hood = 0; this.msg = '';
    this.setTab(0);
    this.ui.hidden = false; document.body.classList.add('in-garage');
  }
  close() { this.active = false; this.ui.hidden = true; document.body.classList.remove('in-garage'); }

  // Lista de la pestaña actual: { key, name, info, tag }.
  items() {
    const s = this.save, T = this.tabs[this.tab].id;
    const tag = (owned, mounted, price) => mounted ? 'Montado' : owned ? 'Comprado' : yen(price);
    if (T === 'car') return (this.dealer ? this.dealer.cars : CAR_IDS.filter(id => s.carsOwned.includes(id))).map(id => ({ key: id, name: CARS[id].name, info: CARS[id].info, tag: s.car === id ? 'Tu coche' : s.carsOwned.includes(id) ? 'En propiedad' : yen(CARS[id].price) }));
    if (T === 'turbo') return [0, 1, 2, 3].map(l => ({ key: l, name: turboName(l), info: TURBO_INFO[l], tag: tag(s.turbosOwned.includes(l), s.turboLevel === l, TURBO_PRICES[l]) }));
    if (T === 'exhaust') return EXHAUSTS.map((e, l) => ({ key: l, name: e.name, info: e.info, tag: tag(s.exhaustsOwned.includes(l), s.exhaustLevel === l, e.price) }));
    if (T === 'rims') return RIM_IDS.map(id => ({ key: id, name: RIMS[id].name, info: id === CARS[s.car].rim ? 'Llantas de serie de este coche.' : 'Llantas de aleación ligera.', tag: tag(s.rimsOwned.includes(id), s.rim === id, id === CARS[s.car].rim ? 0 : RIMS[id].price) }));
    return TRIM_IDS.map(id => ({ key: id, name: TRIMS[id].name, info: 'Asientos, salpicadero y costuras.', tag: tag(s.trimsOwned.includes(id), s.trim === id, TRIMS[id].price) }));
  }
  current() {
    const s = this.save, T = this.tabs[this.tab].id;
    return { car: s.car, turbo: s.turboLevel, exhaust: s.exhaustLevel, rims: s.rim, trim: s.trim }[T];
  }

  setTab(i) {
    this.tab = (i + this.tabs.length) % this.tabs.length;
    const list = this.items();
    this.sel = Math.max(0, list.findIndex(it => it.key === this.current()));
    this.view = this.tabs[this.tab].view; this.msg = '';
    this.yaw = { car: -0.7, engine: -0.7, rear: 2.6, wheel: 1.1, interior: 0 }[this.view];
    this.pitch = { car: 0.3, engine: 0.78, rear: 0.25, wheel: 0.12, interior: 0.2 }[this.view];
    this.preview();
  }
  nextTab(d) { if (this.active) this.setTab(this.tab + d); }

  // Muestra en el coche lo seleccionado (sin comprar).
  preview() {
    const T = this.tabs[this.tab].id, key = this.items()[this.sel]?.key, s = this.save;
    if (T === 'car') this.setCar(key, this.carOpts(key));
    else {
      const over = T === 'turbo' ? { turbo: key } : T === 'exhaust' ? { exhaust: key } : T === 'rims' ? { rim: key } : T === 'trim' ? { trim: key } : {};
      if (this.carId !== s.car || T === 'rims' || this.lastPreviewTab === 'rims') this.setCar(s.car, this.carOpts(s.car, over));
      if (T === 'turbo') this.engine.setTurbo(key);
      if (T === 'exhaust') this.car.setExhaust(key);
      if (T === 'trim') this.cockpit.setDesign(this.car.design, key);
    }
    this.cockpit.group.visible = this.view === 'interior';
    this.car.cabin.visible = this.view !== 'interior';
    this.lastPreviewTab = T;
    this.refresh();
  }

  move(d) { const n = this.items().length; this.sel = (this.sel + d + n) % n; this.msg = ''; this.preview(); }

  // Color de llanta (pestaña Llantas): gratis.
  color(d) {
    if (!this.active || this.tabs[this.tab].id !== 'rims') return;
    const s = this.save, i = RIM_COLORS.findIndex(c => c.hex === s.rimColor);
    const next = RIM_COLORS[(i + d + RIM_COLORS.length) % RIM_COLORS.length];
    setRimColor(s, next.hex); this.msg = `Color de llanta: ${next.name}. Partida guardada.`;
    this.onChange?.(s); this.preview();
  }

  confirm() {
    const T = this.tabs[this.tab].id, it = this.items()[this.sel], s = this.save;
    const fn = { car: buyOrSelectCar, turbo: buyOrEquipTurbo, exhaust: buyOrEquipExhaust, rims: buyOrEquipRim, trim: buyOrEquipTrim }[T];
    // Las llantas de serie de cada coche son gratis.
    if (T === 'rims' && it.key === CARS[s.car].rim && !s.rimsOwned.includes(it.key)) s.rimsOwned.push(it.key);
    const r = fn(s, it.key);
    this.msg = r.ok ? (r.spent ? `Comprado: ${it.name} (−${yen(r.spent)}). Partida guardada.` : `${T === 'car' ? 'Ahora conduces' : 'Montado'}: ${it.name}. Partida guardada.`) : r.reason;
    this.lastResult = r;
    if (r.ok) this.onChange?.(s);
    this.preview();
  }

  statsHtml() {
    const s = this.save, T = this.tabs[this.tab].id, key = this.items()[this.sel]?.key;
    const cls = (a, b, lowerBetter) => (lowerBetter ? b < a : b > a) ? 'up' : (lowerBetter ? b > a : b < a) ? 'down' : '';
    if (!this.perfFn) return '';
    const now = this.perfFn(s.car, s.turboLevel, s.exhaustLevel);
    if (T === 'car') {
      const u = upgradesOf(s, key), c = CARS[key], p = this.perfFn(key, u.turboLevel, u.exhaustLevel);
      return `<div>Peso <b>${c.mass} kg</b> · ${DRIVE_NAMES[c.drive]}</div>
        <div>Potencia <b class="${cls(now.hp, p.hp)}">${p.hp} CV</b> · 0-100 <b class="${cls(now.t100, p.t100, true)}">${p.t100} s</b></div>
        <div>Agarre <b>${Math.round(c.grip * 100)}%</b> · Corte <b>${c.engine.redline} rpm</b></div>`;
    }
    if (T === 'turbo' || T === 'exhaust') {
      const p = T === 'turbo' ? this.perfFn(s.car, key, s.exhaustLevel) : this.perfFn(s.car, s.turboLevel, key);
      return `<div>Potencia <b>${now.hp} CV</b> → <b class="${cls(now.hp, p.hp)}">${p.hp} CV</b></div>
        <div>0-100 km/h <b>${now.t100} s</b> → <b class="${cls(now.t100, p.t100, true)}">${p.t100} s</b></div>`;
    }
    return `<div>${CARS[s.car].name}</div>`;
  }

  refresh() {
    const s = this.save;
    document.getElementById('gTabs').innerHTML = this.tabs.map((t, i) => `<button class="gTab${i === this.tab ? ' on' : ''}" data-t="${i}">${t.name}</button>`).join('');
    document.querySelectorAll('.gTab').forEach(el => { el.onclick = () => this.setTab(+el.dataset.t); });
    document.getElementById('gMoney').textContent = yen(s.money);
    const list = this.items();
    document.getElementById('gList').innerHTML = list.map((it, i) => `<div class="gItem${i === this.sel ? ' sel' : ''}" data-i="${i}"><b>${esc(it.name)}</b><span>${esc(it.tag)}</span><p>${esc(it.info)}</p></div>`).join('');
    document.querySelector('#gList .gItem.sel')?.scrollIntoView({ block: 'nearest' });   // la lista de coches es larga
    document.querySelectorAll('.gItem').forEach(el => { el.onclick = () => { this.sel = +el.dataset.i; this.msg = ''; this.preview(); }; });
    const rims = this.tabs[this.tab].id === 'rims';
    document.getElementById('gColors').innerHTML = rims ? '<div class="gLabel">Color (gratis):</div>' + RIM_COLORS.map((c, i) => `<button class="gSw${(s.rimColor ?? -1) === c.hex ? ' on' : ''}" data-c="${i}" title="${c.name}" style="background:#${c.hex.toString(16).padStart(6, '0')}"></button>`).join('') : '';
    document.querySelectorAll('.gSw').forEach(el => { el.onclick = () => { setRimColor(s, RIM_COLORS[+el.dataset.c].hex); this.msg = `Color de llanta: ${RIM_COLORS[+el.dataset.c].name}. Partida guardada.`; this.onChange?.(s); this.preview(); }; });
    document.getElementById('gStats').innerHTML = this.statsHtml();
    const it = list[this.sel], b = document.getElementById('gBuy');
    const mounted = it.tag === 'Montado' || it.tag === 'Tu coche';
    b.textContent = mounted ? (this.tabs[this.tab].id === 'car' ? 'Es tu coche' : 'Montado') : /^¥/.test(it.tag) && it.tag !== '¥0' ? `Comprar ${it.tag}` : this.tabs[this.tab].id === 'car' ? 'Conducir este' : 'Montar (gratis)';
    b.disabled = mounted;
    document.getElementById('gMsg').textContent = this.msg || '';
  }

  update(dt, pad) {
    this.t += dt;
    const v = this.view;
    this.hood = v === 'engine' ? Math.min(1, this.hood + dt * 1.2) : Math.max(0, this.hood - dt * 2);
    this.car.setHood(1 - (1 - this.hood) ** 3);
    if (!this.dragging && v !== 'interior') this.yaw += dt * 0.12 + (pad?.axes?.[2] || 0) * dt * 2;
    let target, dist = this.dist, pitch = this.pitch;
    if (v === 'engine') target = new THREE.Vector3(-0.1, 0.62, 1.45);
    else if (v === 'car') { target = new THREE.Vector3(0, 0.6, 0); dist *= 1.75; pitch = Math.min(pitch, 0.5); }
    else if (v === 'rear') { target = new THREE.Vector3(0, 0.35, -2.0); dist *= 0.9; pitch = Math.min(pitch, 0.5); }
    else if (v === 'wheel') { target = new THREE.Vector3(0.8, 0.35, 1.3); dist *= 0.55; pitch = Math.min(pitch, 0.4); }
    if (v === 'interior') {
      // Desde el asiento del copiloto mirando al puesto del conductor.
      this.camera.position.set(0.3, 0.58 + 0.55, -0.75);
      this.camera.lookAt(-0.35, 0.58 + 0.25, 0.4);
      return;
    }
    const h = Math.cos(pitch) * dist;
    this.camera.position.set(target.x + Math.sin(this.yaw) * h, target.y + Math.sin(pitch) * dist, target.z + Math.cos(this.yaw) * h);
    this.camera.lookAt(target);
  }
  render() { this.composer.render(); }
  resize(w, h, cw, ch) {
    this.composer.setSize(w, h); this.camera.aspect = cw / ch;
    // El panel ocupa la derecha: desplaza la imagen para centrar el coche en el hueco libre.
    const panel = Math.min(392, cw * 0.9);
    if (cw > 700) this.camera.setViewOffset(cw, ch, panel / 2, 0, cw, ch); else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }
}
