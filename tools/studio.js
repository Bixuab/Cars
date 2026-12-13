// Estudio (solo desarrollo): renderiza un coche a resolución completa para compararlo con fotos de referencia.
// ?car=kaze&view=side|front|rear|top|q1|q2|q3|engine&bg=day|night&hood=1
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { buildCar, initCarEnv, setCarEnv, loadCarModels, modelKeyOf } from '../src/game/carModel.js';
import { buildEngine } from '../src/game/engineModel.js';

const q = new URLSearchParams(location.search);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const day = (q.get('bg') || 'day') === 'day';
initCarEnv(renderer);
if (day) {
  const pm = new THREE.PMREMGenerator(renderer);
  // Estudio fotográfico: fondo gris oscuro, suelo claro y paneles de luz alargados (revelan la superficie).
  const st = new THREE.Scene();
  st.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: 0x1a1b1e, side: THREE.BackSide })));
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xb4b6ba })); fl.position.y = -1.2; st.add(fl);
  const panel = (w, h, x, y, z, k = 6) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); st.add(m); };
  panel(14, 1.6, 0, 9, 0); panel(14, 0.8, 0, 8, 3); panel(14, 0.8, 0, 8, -3);
  panel(10, 1.2, 9, 3, 0, 3); panel(10, 1.2, -9, 3, 0, 3); panel(2, 4, 0, 3, 10, 2); panel(2, 4, 0, 3, -10, 2);
  scene.environment = pm.fromScene(st, 0.01).texture; setCarEnv(scene.environment); void RoomEnvironment;
  scene.background = new THREE.Color(0xb8bcc4);
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(4, 8, 3); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); scene.add(sun);
  scene.add(new THREE.HemisphereLight(0xdde6ff, 0x55504a, 1.0));
} else {
  scene.background = new THREE.Color(0x0a0812);
  scene.add(new THREE.HemisphereLight(0x6070a0, 0x201820, 0.6));
}
const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: day ? 0x8a8c90 : 0x15141a, roughness: 0.9 }));
ground.position.y = -0.58; ground.receiveShadow = true; scene.add(ground);
await loadCarModels([modelKeyOf(q.get('car') || 'kaze')]);
// &mods=nose:0.12,tail:0.08,roof:0.04,spoiler:wing  &rim=mesh&rimColor=222222 (pruebas de cambios sobre el modelo base)
const mods = q.get('mods') ? Object.fromEntries(q.get('mods').split(',').map(t => { const [k, v] = t.split(':'); return [k, isNaN(+v) ? v : +v]; })) : undefined;
const car = buildCar(q.get('car') || 'kaze', { ...(q.get('color') ? { color: parseInt(q.get('color'), 16) } : {}), mods,
  ...(q.get('rim') ? { rim: q.get('rim') } : {}), ...(q.get('rimColor') ? { rimColor: parseInt(q.get('rimColor'), 16) } : {}) });
car.lights.forEach(l => { l.visible = !day; });
car.setPopups?.(q.get('pop') ? 1 : 0);
car.root.position.y = -0.58 - (car.design.groundY ?? -0.58);   // coches con ruedas más grandes van más altos
scene.add(car.root); window.__car = car;
car.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
if (q.get('hood')) { car.setHood(1); const e = buildEngine(); e.group.position.set(0, car.design.engineY || 0, car.design.engineZ || 0); car.root.add(e.group); e.setTurbo?.(0); }
const view = q.get('view') || 'q1', W = innerWidth, H = innerHeight, A = W / H;
let cam;
const ortho = (s, pos, look) => { cam = new THREE.OrthographicCamera(-s * A, s * A, s, -s, 0.1, 50); cam.position.set(...pos); cam.lookAt(...look); };
const persp = (fov, pos, look) => { cam = new THREE.PerspectiveCamera(fov, A, 0.05, 100); cam.position.set(...pos); cam.lookAt(...look); };
const cz = car.design.length ? (car.design.length[0] + car.design.length[1]) / 2 : 0;
if (view === 'side') ortho(1.45, [-10, 0.1, cz], [0, 0.1, cz]);          // lado derecho del conductor (-X)
else if (view === 'sideL') ortho(1.45, [10, 0.1, cz], [0, 0.1, cz]);
else if (view === 'front') ortho(1.1, [0, 0.1, 10], [0, 0.1, 0]);
else if (view === 'rear') ortho(1.1, [0, 0.1, -10], [0, 0.1, 0]);
else if (view === 'top') ortho(2.6, [0, 10, cz], [0, 0, cz]);
else if (view === 'driver') {   // vista de piloto con el interior del modelo (&mirror=1: volante a la derecha)
  if (q.get('mirror')) car.cabin.scale.x = -1;
  const d = car.design, ey = (d.eyeY ?? 0.5) + (d.cockpitY || 0) + car.root.position.y, ez = -0.43 + (d.cockpitZ || 0), ex = q.get('mirror') ? -0.38 : 0.38;
  persp(62, [ex, ey, ez], [ex * 0.6, ey - 0.12, ez + 5]);
}
else if (view === 'q1') persp(32, [-4.6, 1.1, 5.2], [0, -0.05, 0.1]);      // 3/4 delantero
else if (view === 'q2') persp(32, [-4.4, 1.6, -5.4], [0, -0.05, -0.1]);    // 3/4 trasero
else if (view === 'q3') persp(30, [3.6, 0.4, 5.8], [0, -0.1, 0.3]);        // 3/4 delantero bajo
else if (view === 'ref') persp(24, [4.6, 3.1, 6.0], [0, -0.1, 0.15]);   // como la foto de referencia
else if (view === 'engine') persp(40, [-1.4, 1.5, 3.4], [0, -0.05, 1.2]);
renderer.render(scene, cam); window.__render = () => renderer.render(scene, cam);
window.__done = true;
