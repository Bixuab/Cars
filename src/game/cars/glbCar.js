// Coches a partir de un modelo 3D (glTF/GLB) hecho por un artista.
// Base del Kaze: "Generic Sport Coupé" de MMC Works (CC-BY 4.0, https://sketchfab.com/mmcworks).
// El modelo trae cada pieza por separado (paragolpes, capó, maletero, aletas, faros, pilotos, cristales...),
// así que aquí se escala a las ruedas de la física, se le ponen nuestros materiales y se separan capó, cabina y ruedas.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const BASES = {};   // url -> escena cargada
const FILES = { coupe: 'models/kaze-base.glb' };

// Se llama una vez al arrancar (antes de construir coches): buildCar es síncrono.
export async function loadCarModels() {
  const loader = new GLTFLoader();
  const base = (import.meta.env && import.meta.env.BASE_URL) || '/';
  await Promise.all(Object.entries(FILES).map(async ([k, f]) => {
    if (BASES[k]) return;
    const g = await loader.loadAsync(base + f);
    BASES[k] = g.scene;
  }));
}
export const hasCarModel = k => !!BASES[k];

// Pintura: la textura del modelo marca en rojo la chapa, en gris oscuro los plásticos y en gris claro el cromo.
// Se repinta la zona de chapa con el color elegido y se crean mapas de rugosidad/metal y barniz a juego.
const paintCache = new Map();
function paintMaps(srcImg, color) {
  const key = color;
  if (paintCache.has(key)) return paintCache.get(key);
  const W = srcImg.width, H = srcImg.height;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'); x.drawImage(srcImg, 0, 0);
  const img = x.getImageData(0, 0, W, H), p = img.data;
  const mr = new ImageData(W, H), m = mr.data, cc = new ImageData(W, H), k = cc.data;
  const col = new THREE.Color(color).convertLinearToSRGB();
  const R = col.r * 255, G = col.g * 255, B = col.b * 255;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2];
    const paint = r > 60 && r > g * 1.8 && r > b * 1.8;
    const bright = !paint && g > 150;                 // cromo / plata
    if (paint) {
      const s = r / 140;                              // conserva el sombreado pintado (oclusión)
      p[i] = Math.min(255, R * s); p[i + 1] = Math.min(255, G * s); p[i + 2] = Math.min(255, B * s);
    }
    // glTF: G = rugosidad, B = metal. R libre.
    m[i] = 255; m[i + 1] = paint ? 80 : bright ? 40 : 150; m[i + 2] = paint ? 90 : bright ? 255 : 0; m[i + 3] = 255;
    k[i] = k[i + 1] = k[i + 2] = paint ? 255 : 40; k[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const tex = cv => { const t = new THREE.CanvasTexture(cv); t.flipY = false; t.anisotropy = 4; return t; };
  const map = tex(c); map.colorSpace = THREE.SRGBColorSpace;
  const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; c2.getContext('2d').putImageData(mr, 0, 0);
  const c3 = document.createElement('canvas'); c3.width = W; c3.height = H; c3.getContext('2d').putImageData(cc, 0, 0);
  const out = { map, mr: tex(c2), cc: tex(c3) };
  paintCache.set(key, out);
  return out;
}

// Construye la carrocería. place = { s: escala, y: suelo, z: desplazamiento }.
// Devuelve exterior (todo menos ruedas), cabina (interior, se oculta en 1ª persona), capó articulado y materiales.
export function buildGlbBody(key, color, env, place) {
  const src = BASES[key];
  const model = src.clone(true);
  if (place.mods) applyMods(model, place.mods);
  model.scale.setScalar(place.s);
  model.position.set(0, place.y, place.z);
  const exterior = new THREE.Group(), cabin = new THREE.Group();
  exterior.add(model); exterior.add(cabin);
  exterior.updateMatrixWorld(true);

  const mats = {};
  // Cristal sin "transmission" (esa opción vuelve a dibujar toda la ciudad cada fotograma): transparente con reflejos.
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x1a2028, roughness: 0, metalness: 0, transparent: true, opacity: 0.38, envMap: env, envMapIntensity: 1.8, specularIntensity: 1, clearcoat: 1, clearcoatRoughness: 0, depthWrite: false });
  const tinted = glass.clone(); tinted.color.set(0x06080a); tinted.opacity = 0.72;
  const lens = glass.clone(); lens.color.set(0xffffff); lens.opacity = 0.12;
  const head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d6, emissiveIntensity: 2.2 });
  const tail = new THREE.MeshPhysicalMaterial({ color: 0x5a0000, emissive: 0xff1010, emissiveIntensity: 1.2, roughness: 0.15, clearcoat: 1, envMap: env });
  const tailDim = new THREE.MeshPhysicalMaterial({ color: 0x300000, emissive: 0x800000, emissiveIntensity: 0.4, roughness: 0.3, clearcoat: 1, envMap: env });
  const amber = new THREE.MeshPhysicalMaterial({ color: 0xc87a20, roughness: 0.2, clearcoat: 1, envMap: env });
  const mirror = new THREE.MeshPhysicalMaterial({ color: 0x9aa6b4, metalness: 1, roughness: 0.04, envMap: env });
  let paint = null;

  const byNode = {};       // nombre de pieza -> mallas
  const hide = /^(tire-low|wheel-full|brake-disc|brake-caliper)/;
  const keepFP = /^(hood|side-fender|front-bumper|front-grille|headlight|rearview-mirror|wiper)/;
  const inCabin = /^(steering-wheel|dashboard|seat-|interior-|Plane$)/;
  const meshes = [];
  model.traverse(o => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) {
    const part = o.parent.name, mn = o.material.name;
    (byNode[part] ||= []).push(o);
    if (hide.test(part)) { o.visible = false; continue; }
    if (mn === 'car-body') {
      if (!paint) {
        const t = paintMaps(o.material.map.image, color);
        paint = new THREE.MeshPhysicalMaterial({
          map: t.map, roughnessMap: t.mr, metalnessMap: t.mr, normalMap: o.material.normalMap,
          clearcoat: 1, clearcoatMap: t.cc, clearcoatRoughness: 0.04, envMap: env, envMapIntensity: 1,
        });
      }
      o.material = paint;
    } else if (mn === 'Glass_ext') o.material = glass;
    else if (mn === 'Glass_ext-tinted') o.material = tinted;
    else if (mn === 'Glass_-_Clear') o.material = lens;
    else if (mn === 'Glass_-_Clear_-_Bumps') o.material = head;
    else if (mn === 'Glass_-_Clear_-_Ridged') o.material = amber;
    else if (mn === 'Glass_-_Red_-_Rough') o.material = tail;
    else if (mn === 'Glass_-_Red') o.material = tail;
    else if (mn === 'Glass_-_Clear_-_Ridged_-_UV') o.material = tailDim;
    else if (mn === 'mirror') o.material = mirror;
    else { o.material = o.material.clone(); o.material.envMap = env; o.material.envMapIntensity = 0.6; }
    if (/^headlight-drl/.test(part)) o.material = head;   // aro de luz diurna
    // En la vista de piloto se ve nuestra cabina (cockpit.js): se ocultan interior, techo, puertas y cristales del modelo;
    // quedan el capó, las aletas, el frontal y los retrovisores.
    if (inCabin.test(part) || mn === 'interior' || mn === 'media' || !keepFP.test(part)) cabin.attach(o);
  }
  // Capó: gira sobre su borde trasero.
  const hoodMesh = byNode.hood?.[0];
  const hood = new THREE.Group();
  if (hoodMesh) {
    const bb = new THREE.Box3().setFromObject(hoodMesh);
    hood.position.set(0, bb.max.y - 0.01, bb.min.z + 0.02);
    exterior.add(hood); hood.updateMatrixWorld(true);
    hood.attach(hoodMesh);
  }
  if (place.mods?.spoiler) model.add(buildSpoiler(place.mods.spoiler, paint, env));
  const box = new THREE.Box3().setFromObject(model);
  // Une las piezas que comparten material (de ~90 mallas a ~20): menos llamadas de dibujo.
  exterior.updateMatrixWorld(true);
  const flat = new THREE.Group(); exterior.add(flat);
  mergeInto(model, flat); mergeInto(cabin, cabin); mergeInto(hood, hood);
  exterior.remove(model);
  return { exterior, cabin, hood, model, byNode, box, mats: { paint, glass, head, tail }, headMat: head, tailMat: tail };
}

// ---------- Cambios sobre la base (para derivar otros coches) ----------
// Se trabaja en el espacio del modelo: z adelante (eje delantero z=1.157, trasero z=-1.785), y arriba, suelo y=0.
const sstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// Deforma toda la carrocería con una función de punto (copia las geometrías; la base no cambia).
export function morphModel(model, fn) {
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert(), v = new THREE.Vector3();
  model.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry = o.geometry.clone(), pos = g.attributes.position;
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), mi = m.clone().invert();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m); fn(v); v.applyMatrix4(mi); pos.setXYZ(i, v.x, v.y, v.z); }
    pos.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere();
  });
}
// mods: { nose: metros que se acorta el voladizo delantero, tail: ídem trasero, roof: bajar techo, spoiler: 'wing'|'duck' }
function applyMods(model, mods) {
  if (!mods.nose && !mods.tail && !mods.roof) return;
  morphModel(model, v => {
    if (mods.nose) v.z -= mods.nose * sstep(1.45, 2.05, v.z);          // por delante de la rueda delantera
    if (mods.tail) v.z += mods.tail * sstep(-2.1, -2.6, v.z);          // por detrás de la rueda trasera
    if (mods.roof) v.y -= mods.roof * sstep(0.95, 1.3, v.y) * sstep(0.5, 0.2, Math.abs(v.z + 0.6) / 1.6);
  });
}
function buildSpoiler(kind, paint, env) {
  const g = new THREE.Group();
  const carbon = new THREE.MeshPhysicalMaterial({ color: 0x15161a, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1, envMap: env });
  if (kind === 'duck') {
    // Labio levantado al final del maletero.
    const sh = new THREE.Shape([[0, 0], [0.16, 0], [0.2, 0.07], [0.14, 0.05], [0, 0.015]].map(([z, y]) => new THREE.Vector2(z, y)));
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 1.3, bevelEnabled: false }).translate(0, 0, -0.65).rotateY(-Math.PI / 2);
    const m = new THREE.Mesh(geo, paint); m.position.set(0, 1.035, -2.43); m.rotation.y = Math.PI; g.add(m);
    return g;
  }
  // Alerón de ala sobre dos soportes.
  const foil = []; for (let k = 0; k <= 20; k++) { const t = k / 20, a = t * Math.PI * 2; foil.push([0.17 * (0.5 + 0.5 * Math.cos(a)), (Math.sin(a) > 0 ? 0.035 : 0.012) * Math.sin(a) * (1 - 0.6 * (0.5 + 0.5 * Math.cos(a)))]); }
  const wing = new THREE.ExtrudeGeometry(new THREE.Shape(foil.map(([z, y]) => new THREE.Vector2(z, y))), { depth: 1.5, bevelEnabled: false }).translate(0, 0, -0.75).rotateY(Math.PI / 2);
  const w = new THREE.Mesh(wing, carbon); w.position.set(0, 1.27, -2.4); w.rotation.x = -0.1; g.add(w);
  for (const s of [1, -1]) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.2, 0.1), carbon); st.position.set(s * 0.45, 1.17, -2.45); st.rotation.x = 0.3; g.add(st);
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.12, 0.26), carbon); ep.position.set(s * 0.755, 1.27, -2.5); g.add(ep);
  }
  return g;
}

// Junta las mallas visibles de src por material en mallas nuevas dentro de dst (mismas coordenadas finales).
function mergeInto(src, dst) {
  const groups = new Map(), inv = new THREE.Matrix4().copy(dst.matrixWorld).invert(), olds = [];
  src.traverse(o => { if (o.isMesh && o.parent && (o.parent === src || !groups.has(o))) olds.push(o); });
  for (const o of olds) {
    let vis = true; for (let q = o; q && q !== src; q = q.parent) vis &&= q.visible;
    if (!vis) continue;
    const g = o.geometry.clone();
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    g.applyMatrix4(m);
    if (m.determinant() < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } }
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    for (const k of Object.keys(g.morphAttributes)) delete g.morphAttributes[k];
    const key = o.material.uuid + '|' + Object.keys(g.attributes).sort().join(',');
    if (!groups.has(key)) groups.set(key, { mat: o.material, geos: [] });
    groups.get(key).geos.push(g);
  }
  for (const o of olds) o.parent.remove(o);
  for (const { mat, geos } of groups.values()) {
    const g = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
    if (g) dst.add(new THREE.Mesh(g, mat));
  }
}
