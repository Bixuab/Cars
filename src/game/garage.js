// Garaje: escena interior con el coche (capó abierto), motor visible y tienda de turbos.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildCar } from './carModel.js';
import { buildEngine } from './engineModel.js';
import { TURBO_PRICES, TURBO_INFO, turboName, buyOrEquipTurbo } from '../sim/shop.js';

const yen = v => `¥${v.toLocaleString('es-ES')}`;

export class Garage {
  constructor(renderer, size) {
    this.active = false; this.sel = 0; this.hood = 0; this.t = 0; this.yaw = -0.7; this.pitch = 0.78; this.dist = 3.4;
    const scene = this.scene = new THREE.Scene();
    scene.background = new THREE.Color(0x08070c);
    this.camera = new THREE.PerspectiveCamera(50, size.w / size.h, 0.05, 100);
    this.buildRoom();
    this.engine = buildEngine();
    this.view = 'engine'; // 'engine' = vano motor; 'car' = coche entero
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

  // Pone en la plataforma el coche elegido (con su motor bajo el capó).
  setCar(id, opts = {}) {
    if (this.car) { this.scene.remove(this.car.root); this.car.root.remove(this.engine.group); }
    this.car = buildCar(id, opts);
    this.car.lights.forEach(l => { l.intensity = 0; });
    this.car.setPopups?.(0);
    this.car.root.traverse(o => { if (o.material && !Array.isArray(o.material) && o.material.emissiveIntensity > 1) o.material = o.material.clone(), o.material.emissiveIntensity = 0.15, o.material.color.multiplyScalar(0.35); }); // faros apagados
    this.car.root.position.y = 0.58;
    this.car.wheels.forEach(w => { w.pivot.position.y = -0.25; });
    this.engine.group.position.y = this.car.design.engineY || 0;
    this.car.root.add(this.engine.group);
    // Lámpara de taller colgada sobre el vano motor.
    const lamp = new THREE.PointLight(0xfff2e0, 2.2, 2.6, 1.6); lamp.position.set(0, 0.9, 1.4); this.car.root.add(lamp);
    this.scene.add(this.car.root);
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
      <h2>GARAJE · TURBO</h2><div id="gMoney"></div><div id="gList"></div>
      <div id="gStats"></div><div id="gMsg"></div>
      <div id="gBtns"><button id="gBuy"></button><button id="gExit">Salir (Esc / B)</button></div>
      <small>↑↓ elegir · Enter / (A) comprar o montar · arrastra para girar la cámara</small></div>`);
    this.ui = document.getElementById('garage');
    document.getElementById('gExit').onclick = () => this.onExit?.();
    document.getElementById('gBuy').onclick = () => this.confirm();
    this.ui.addEventListener('pointerdown', e => e.stopPropagation());
  }

  open(save, perf, onChange) {
    this.save = save; this.perf = perf; this.onChange = onChange;
    this.active = true; this.sel = save.turboLevel; this.hood = 0; this.msg = '';
    this.engine.setTurbo(save.turboLevel);
    this.ui.hidden = false; document.body.classList.add('in-garage');
    this.refresh();
  }
  close() { this.active = false; this.ui.hidden = true; document.body.classList.remove('in-garage'); }

  move(d) { this.sel = (this.sel + d + 4) % 4; this.engine.setTurbo(this.sel); this.msg = ''; this.refresh(); }

  confirm() {
    const r = buyOrEquipTurbo(this.save, this.sel);
    this.msg = r.ok ? (r.spent ? `Comprado: ${turboName(this.sel)} (−${yen(r.spent)}). Partida guardada.` : `Montado: ${turboName(this.sel)}. Partida guardada.`) : r.reason;
    this.lastResult = r;
    if (r.ok) this.onChange?.(this.save);
    this.refresh();
  }

  refresh() {
    const s = this.save, owned = s.turbosOwned || [0];
    document.getElementById('gMoney').textContent = yen(s.money);
    document.getElementById('gList').innerHTML = [0, 1, 2, 3].map(l => {
      const tag = s.turboLevel === l ? 'Montado' : owned.includes(l) ? 'Comprado' : yen(TURBO_PRICES[l]);
      return `<div class="gItem${l === this.sel ? ' sel' : ''}" data-l="${l}"><b>${turboName(l)}</b><span>${tag}</span><p>${TURBO_INFO[l]}</p></div>`;
    }).join('');
    document.querySelectorAll('.gItem').forEach(el => { el.onclick = () => { this.sel = +el.dataset.l; this.engine.setTurbo(this.sel); this.msg = ''; this.refresh(); }; });
    const cur = this.perf?.[s.turboLevel], nxt = this.perf?.[this.sel];
    document.getElementById('gStats').innerHTML = cur && nxt ? `
      <div>Potencia <b>${cur.hp} CV</b> → <b class="${nxt.hp > cur.hp ? 'up' : nxt.hp < cur.hp ? 'down' : ''}">${nxt.hp} CV</b></div>
      <div>0-100 km/h <b>${cur.t100} s</b> → <b class="${nxt.t100 < cur.t100 ? 'up' : nxt.t100 > cur.t100 ? 'down' : ''}">${nxt.t100} s</b></div>` : 'Midiendo prestaciones…';
    const b = document.getElementById('gBuy');
    b.textContent = s.turboLevel === this.sel ? 'Montado' : owned.includes(this.sel) ? 'Montar (gratis)' : `Comprar ${yen(TURBO_PRICES[this.sel])}`;
    b.disabled = s.turboLevel === this.sel;
    document.getElementById('gMsg').textContent = this.msg || '';
  }

  update(dt, pad) {
    this.t += dt;
    this.hood = Math.min(1, this.hood + dt * 1.2);
    this.car.setHood(1 - (1 - this.hood) ** 3);
    if (!this.dragging) this.yaw += dt * 0.12 + (pad?.axes?.[2] || 0) * dt * 2;
    const car = this.view === 'car';
    if (car) this.car.setHood(0);
    const target = car ? new THREE.Vector3(0, 0.6, 0) : new THREE.Vector3(-0.1, 0.62, 1.45); // coche entero o centro del vano motor
    const dist = car ? this.dist * 1.75 : this.dist, pitch = car ? Math.min(this.pitch, 0.45) : this.pitch;
    const h = Math.cos(pitch) * dist;
    this.camera.position.set(target.x + Math.sin(this.yaw) * h, target.y + Math.sin(pitch) * dist, target.z + Math.cos(this.yaw) * h);
    this.camera.lookAt(target);
  }
  render() { this.composer.render(); }
  resize(w, h, cw, ch) {
    this.composer.setSize(w, h); this.camera.aspect = cw / ch;
    // El panel ocupa la derecha: desplaza la imagen para centrar el motor en el hueco libre.
    const panel = Math.min(392, cw * 0.9);
    if (cw > 700) this.camera.setViewOffset(cw, ch, panel / 2, 0, cw, ch); else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }
}
