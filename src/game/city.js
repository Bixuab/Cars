// Calles de Tokio de noche, generadas por código (siempre la misma ciudad: semilla fija).
// Cuadrícula de manzanas con aceras, edificios con ventanas, neones, farolas, postes con cables
// y asfalto mojado con reflejos (Reflector + charcos en el shader del asfalto).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import * as T from './textures.js';

export const ROAD = 14, BLOCK = 56, CELL = ROAD + BLOCK, N = 6, WALK = 4, CURB = 0.15;
export const SIZE = N * CELL + ROAD;           // de borde a borde de la ciudad
export const HALF = SIZE / 2;
// Ejes de las calles (x para calles norte-sur, z para este-oeste).
export const ROAD_LINES = Array.from({ length: N + 1 }, (_, i) => -HALF + ROAD / 2 + i * CELL);
export const REFLECT_LAYER = 1;

const col = c => new THREE.Color(c);

// Caja con UV en metros/escala (para repetir ventanas) y color por vértice.
function box(w, h, d, x, y, z, color, uvScale = null, roofUV = null) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (uvScale) {
    const uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      if ((f === 2 || f === 3) && roofUV) uv.setXY(i, roofUV[0], roofUV[1]);
      else uv.setXY(i, uv.getX(i) * dims[f][0] / uvScale[0], uv.getY(i) * dims[f][1] / uvScale[1]);
    }
  }
  g.translate(x, y, z);
  return paint(g, color);
}
function paint(g, color) {
  const c = col(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  return g;
}
// Plano vertical con UV de un rectángulo del atlas.
function quad(w, h, uv0, uv1, color = 0xffffff) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? uv1[0] : uv0[0], uv.getY(i) ? uv1[1] : uv0[1]);
  return paint(g, color);
}
const merged = (geos, mat) => { const m = new THREE.Mesh(mergeGeometries(geos.map(g => g.index ? g.toNonIndexed() : g)), mat); m.matrixAutoUpdate = false; return m; };

export function buildCity(scene, world, RAPIER, renderSize) {
  const r = T.rng(2026);
  const city = new THREE.Group(); scene.add(city);

  // Cielo y niebla.
  // Cúpula de cielo (degradado por altura; se refleja bien en el asfalto).
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1000, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vDir; void main(){
      float h = clamp(vDir.y, 0.0, 1.0);
      vec3 c = mix(vec3(0.42,0.13,0.33), vec3(0.09,0.05,0.2), smoothstep(0.0, 0.18, h));
      c = mix(c, vec3(0.008,0.006,0.03), smoothstep(0.18, 0.7, h));
      gl_FragColor = vec4(c, 1.0); }`,
  }));
  skyDome.frustumCulled = false; skyDome.renderOrder = -20;
  skyDome.onBeforeRender = (r, sc, cam) => skyDome.position.copy(cam.position);
  scene.add(skyDome);
  scene.fog = new THREE.FogExp2(0x1a1030, 0.0075);
  scene.add(new THREE.HemisphereLight(0x5a50a0, 0x201028, 0.9));
  const moon = new THREE.DirectionalLight(0x8090ff, 0.35); moon.position.set(-100, 200, 50); scene.add(moon);

  // ---------- Asfalto mojado con reflejos ----------
  const reflector = new Reflector(new THREE.PlaneGeometry(SIZE + 400, SIZE + 400), {
    textureWidth: renderSize.w, textureHeight: renderSize.h, clipBias: 0.003,
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.material.colorWrite = false; reflector.material.depthWrite = false; // solo genera la textura
  reflector.renderOrder = -10;
  scene.add(reflector);

  const asphaltMap = T.asphaltTex(); asphaltMap.repeat.set((SIZE + 400) / 6, (SIZE + 400) / 6);
  const asphalt = new THREE.MeshStandardMaterial({ map: asphaltMap, roughness: 0.32, metalness: 0.0 });
  asphalt.onBeforeCompile = sh => {
    sh.uniforms.tReflect = { value: reflector.getRenderTarget().texture };
    sh.uniforms.reflMatrix = reflector.material.uniforms.textureMatrix;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 reflMatrix; varying vec4 vReflUv; varying vec3 vWPos;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vReflUv = reflMatrix * vec4(transformed, 1.0); // misma transformación que el Reflector');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D tReflect; varying vec4 vReflUv; varying vec3 vWPos;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }`)
      .replace('#include <opaque_fragment>', `
float n = vnoise(vWPos.xz*0.09)*0.65 + vnoise(vWPos.xz*0.37)*0.35;
float wet = smoothstep(0.5, 0.68, n);                 // 1 = charco
vec2 rip = (vec2(vnoise(vWPos.xz*2.7), vnoise(vWPos.zx*1.3+7.0)) - 0.5) * vec2(0.04, 0.16) * mix(1.0, 0.1, wet); // estiras verticales
vec3 refl = vec3(0.0);
float blur = mix(0.035, 0.006, wet);  // fuera de los charcos el reflejo es borroso
for (int k = 0; k < 5; k++) {
  vec2 o = rip + vec2(0.0, (float(k) - 2.0) * blur);
  refl += texture2DProj(tReflect, vec4(vReflUv.xy + o*vReflUv.w, vReflUv.zw)).rgb;
}
refl /= 5.0;
outgoingLight = mix(outgoingLight, outgoingLight*0.5, wet) + refl * mix(0.06, 0.38, wet);
#include <opaque_fragment>`);
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE + 400, SIZE + 400), asphalt);
  ground.rotation.x = -Math.PI / 2;
  ground.layers.set(REFLECT_LAYER); // no se refleja a sí mismo
  scene.add(ground);
  world.createCollider(RAPIER.ColliderDesc.cuboid(HALF + 200, 0.5, HALF + 200).setTranslation(0, -0.5, 0).setFriction(1));

  // Marcas viales por tramo.
  const marks = [], markMat = new THREE.MeshStandardMaterial({ map: T.roadMarkTex(), transparent: true, alphaTest: 0.5, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const lx of ROAD_LINES) for (let b = 0; b < N; b++) {
    const mid = -HALF + ROAD + BLOCK / 2 + b * CELL;
    const g1 = new THREE.PlaneGeometry(ROAD, BLOCK).rotateX(-Math.PI / 2); g1.translate(lx, 0.01, mid); marks.push(paint(g1, 0xffffff));
    const g2 = new THREE.PlaneGeometry(ROAD, BLOCK).rotateX(-Math.PI / 2).rotateY(Math.PI / 2); g2.translate(mid, 0.01, lx); marks.push(paint(g2, 0xffffff));
  }
  const markMesh = merged(marks, markMat); markMesh.layers.set(REFLECT_LAYER); city.add(markMesh);

  // ---------- Manzanas: aceras + edificios ----------
  const pave = T.paveTex(); pave.repeat.set(1, 1);
  const vendGeos = [], walkGeos = [], bGeos = [[], []], shopGeos = [], glowGeos = [], vSigns = [], hSigns = [], poles = [], lamps = [], pools = [];
  const winMats = [T.windowTex(11, true), T.windowTex(23, false)];
  const WIN = [2.6 * 8, 3.2 * 8]; // tamaño en metros de la textura (8x8 ventanas de 4 x 3.5 m)
  const walls = [0x6b6478, 0x8a8494, 0x5a5468, 0x7a6a64, 0x4e5a6a, 0x9a8f86, 0x605a70];
  const shopCols = [0xffd2a0, 0xa0e8ff, 0xff9ad8, 0xfff2b0, 0xb0ffd0, 0xffb080];
  const lots = []; // para encargos: puntos en la acera

  const addCollider = (hx, hy, hz, x, y, z) => world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setFriction(0.4));

  for (let bx = 0; bx < N; bx++) for (let bz = 0; bz < N; bz++) {
    const cx = -HALF + ROAD + BLOCK / 2 + bx * CELL, cz = -HALF + ROAD + BLOCK / 2 + bz * CELL;
    // Acera (bloque elevado).
    const sw = box(BLOCK, CURB, BLOCK, cx, CURB / 2, cz, 0xffffff, [4, 4]);
    walkGeos.push(sw);
    addCollider(BLOCK / 2, CURB / 2, BLOCK / 2, cx, CURB / 2, cz);
    // Parcelas: rejilla 2x2, 3x2 o 2x3.
    const inner = BLOCK - WALK * 2, nx = 2 + (r() < 0.4), nz = 2 + (r() < 0.4);
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      const lw = inner / nx, ld = inner / nz;
      const x0 = cx - inner / 2 + lw * (i + 0.5), z0 = cz - inner / 2 + ld * (k + 0.5);
      const w = lw - 0.6 - r() * 2, d = ld - 0.6 - r() * 2;
      const tall = r() < 0.15, h = tall ? 45 + r() * 45 : 10 + r() * 26;
      const warm = r() < 0.55, wall = walls[(r() * walls.length) | 0];
      bGeos[warm ? 0 : 1].push(box(w, h, d, x0, CURB + h / 2, z0, wall, WIN, [0.01, 0.99]));
      addCollider(w / 2, h / 2, d / 2, x0, CURB + h / 2, z0);
      // Planta baja: tienda iluminada + franja de neón.
      const sc = shopCols[(r() * shopCols.length) | 0];
      shopGeos.push(box(w + 0.2, 3, d + 0.2, x0, CURB + 1.5, z0, new THREE.Color(sc).multiplyScalar(0.75), [8, 3], [0.01, 0.99]));
      poles.push(box(w + 0.6, 0.35, d + 0.6, x0, CURB + 3.3, z0, 0x1a1420));
      glowGeos.push(box(w + 0.65, 0.12, d + 0.65, x0, CURB + 3.1, z0, new THREE.Color(T.NEON[(r() * 7) | 0]).multiplyScalar(1.6)));
      // Letreros verticales en las fachadas que dan a la calle (salen perpendiculares).
      const faces = [];
      if (i === 0) faces.push([-1, 0]); if (i === nx - 1) faces.push([1, 0]);
      if (k === 0) faces.push([0, -1]); if (k === nz - 1) faces.push([0, 1]);
      for (const [fx, fz] of faces) {
        lots.push({ x: x0 + fx * (w / 2 + 2.5), z: z0 + fz * (d / 2 + 2.5), nx: fx, nz: fz });
        if (r() < 0.75) {
          const sh = 5 + r() * 5, sy = CURB + 4.5 + sh / 2 + r() * Math.max(0, h - sh - 6) * 0.4;
          const idx = (r() * 8) | 0, g = quad(1.3, sh, [idx / 8, 0], [(idx + 1) / 8, 1]);
          const along = (r() - 0.5) * (fx ? d : w) * 0.7;
          g.rotateY(fx ? 0 : Math.PI / 2);
          g.translate(x0 + fx * (w / 2 + 0.75) + (fx ? 0 : along), sy, z0 + fz * (d / 2 + 0.75) + (fz ? 0 : along));
          vSigns.push(g);
          // Brillo de color en el suelo bajo el letrero.
          const p = new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2);
          p.translate(x0 + fx * (w / 2 + 3) + (fx ? 0 : along), 0.03, z0 + fz * (d / 2 + 3) + (fz ? 0 : along));
          pools.push(paint(p, new THREE.Color(T.NEON[idx % 8]).multiplyScalar(0.35)));
        }
        if (r() < 0.35 && h > 14) { // cartel horizontal en fachada
          const idx = (r() * 4) | 0, g = quad(8, 2, [0, 1 - (idx + 1) / 4], [1, 1 - idx / 4]);
          g.rotateY(fx ? (fx > 0 ? Math.PI / 2 : -Math.PI / 2) : (fz > 0 ? 0 : Math.PI));
          g.translate(x0 + fx * (w / 2 + 0.05), CURB + 8 + r() * (h - 12), z0 + fz * (d / 2 + 0.05));
          hSigns.push(g);
        }
        if (r() < 0.3) { // máquina expendedora
          const vx = x0 + fx * (w / 2 + 0.55) + (fx ? 0 : (r() - 0.5) * w * 0.6), vz = z0 + fz * (d / 2 + 0.55) + (fz ? 0 : (r() - 0.5) * d * 0.6);
          vendGeos.push(box(fx ? 0.8 : 1, 1.8, fz ? 0.8 : 1, vx, CURB + 0.9, vz, r() < 0.5 ? 0xc8d8f0 : 0xd85050));
          addCollider(0.5, 0.9, 0.5, vx, CURB + 0.9, vz);
        }
      }
    }
    // Farolas y postes de la luz en el borde de la acera.
    for (const [ex, ez, ax] of [[-1, 0, 1], [1, 0, 1], [0, -1, 0], [0, 1, 0]]) {
      for (let t = -1; t <= 1; t++) {
        const px = cx + ex * (BLOCK / 2 - 0.6) + (ax ? 0 : t * 18), pz = cz + ez * (BLOCK / 2 - 0.6) + (ax ? t * 18 : 0);
        if (t === 0) { // farola
          poles.push(box(0.18, 7, 0.18, px, CURB + 3.5, pz, 0x3a3a44));
          const lx = px + ex * 1.4, lz = pz + ez * 1.4;
          poles.push(box(ax ? 1.6 : 0.12, 0.12, ax ? 0.12 : 1.6, px + ex * 0.8, CURB + 7, pz + ez * 0.8, 0x3a3a44));
          lamps.push(box(0.6, 0.15, 0.6, lx, CURB + 6.9, lz, new THREE.Color(0xfff0c8).multiplyScalar(2.2)));
          const p = new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2); p.translate(lx + ex * 2, 0.02, lz + ez * 2);
          pools.push(paint(p, new THREE.Color(0xffe0a0).multiplyScalar(0.28)));
        } else { // poste de hormigón con cables
          poles.push(box(0.3, 9, 0.3, px, CURB + 4.5, pz, 0x77737c));
          poles.push(box(ax ? 0.12 : 1.8, 0.12, ax ? 1.8 : 0.12, px, CURB + 8.4, pz, 0x55525a));
        }
      }
    }
  }

  // Cables entre postes (líneas con catenaria).
  const wire = [];
  for (let bx = 0; bx < N; bx++) for (let bz = 0; bz < N; bz++) {
    const cx = -HALF + ROAD + BLOCK / 2 + bx * CELL, cz = -HALF + ROAD + BLOCK / 2 + bz * CELL;
    for (const [ex, ez, ax] of [[-1, 0, 1], [1, 0, 1], [0, -1, 0], [0, 1, 0]]) for (const off of [-0.8, 0, 0.8]) {
      const p = t => new THREE.Vector3(cx + ex * (BLOCK / 2 - 0.6) + (ax ? off : t * 18), 0, cz + ez * (BLOCK / 2 - 0.6) + (ax ? t * 18 : off));
      const a = p(-1), b = p(1);
      for (let s = 0; s < 12; s++) {
        const u0 = s / 12, u1 = (s + 1) / 12, sag = u => CURB + 8.5 - Math.sin(u * Math.PI) * 0.9 - (Math.abs(u - 0.5) < 0.01 ? 0 : 0);
        wire.push(a.clone().lerp(b, u0).setY(sag(u0)), a.clone().lerp(b, u1).setY(sag(u1)));
      }
    }
  }
  city.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(wire), new THREE.LineBasicMaterial({ color: 0x0c0a10 })));

  // Horizonte lejano (rascacielos fuera de la ciudad).
  const sky = [];
  for (let i = 0; i < 90; i++) {
    const a = i / 90 * Math.PI * 2, d = HALF + 120 + r() * 160, w = 20 + r() * 30, h = 40 + r() * 140;
    sky.push(box(w, h, w, Math.cos(a) * d, h / 2, Math.sin(a) * d, 0x4a4458, WIN, [0.01, 0.99]));
  }

  // Muros invisibles en el borde.
  for (const [hx, hz, x, z] of [[HALF, 1, 0, -HALF - 1], [HALF, 1, 0, HALF + 1], [1, HALF, -HALF - 1, 0], [1, HALF, HALF + 1, 0]]) addCollider(hx, 5, hz, x, 5, z);

  // ---------- Mallas fusionadas (pocas llamadas de dibujo) ----------
  const walkMat = new THREE.MeshStandardMaterial({ map: pave, vertexColors: true, roughness: 0.8 });
  city.add(merged(walkGeos, walkMat));
  winMats.forEach((wm, i) => {
    const mat = new THREE.MeshStandardMaterial({ map: wm.map, emissiveMap: wm.emissive, emissive: 0xffffff, emissiveIntensity: 1.1, vertexColors: true, roughness: 0.85 });
    const geos = i === 1 ? bGeos[1].concat(sky) : bGeos[0];
    city.add(merged(geos, mat));
  });
  city.add(merged(shopGeos, new THREE.MeshBasicMaterial({ map: T.shopTex(), vertexColors: true })));
  city.add(merged(vendGeos, new THREE.MeshBasicMaterial({ vertexColors: true })));
  city.add(merged(glowGeos.concat(lamps), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })));
  city.add(merged(poles, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })));
  const vMat = new THREE.MeshBasicMaterial({ map: T.signAtlasV(), side: THREE.DoubleSide, toneMapped: false, color: new THREE.Color(1.8, 1.8, 1.8) });
  city.add(merged(vSigns, vMat));
  city.add(merged(hSigns, new THREE.MeshBasicMaterial({ map: T.signAtlasH(), toneMapped: false, color: new THREE.Color(1.6, 1.6, 1.6) })));
  const poolMesh = merged(pools, new THREE.MeshBasicMaterial({ map: T.glowTex(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  poolMesh.layers.set(REFLECT_LAYER); city.add(poolMesh);
  city.traverse(o => o.updateMatrix?.());

  // Paradas para encargos: junto al bordillo, en el carril pegado a cada lado de cada manzana.
  const stops = [];
  for (let bx = 0; bx < N; bx++) for (let bz = 0; bz < N; bz++) {
    const cx = -HALF + ROAD + BLOCK / 2 + bx * CELL, cz = -HALF + ROAD + BLOCK / 2 + bz * CELL, o = BLOCK / 2 + 2.6;
    stops.push({ x: cx + o, z: cz }, { x: cx - o, z: cz }, { x: cx, z: cz + o }, { x: cx, z: cz - o });
  }

  // Salida: carril izquierdo (en Japón se circula por la izquierda) de la calle central, mirando a +Z.
  const sx = ROAD_LINES[3] + ROAD / 4;
  return {
    reflector, lots, stops,
    spawn: { x: sx, y: 1, z: -HALF + ROAD + 10 }, spawnYaw: 0,
    resize(w, h) { reflector.getRenderTarget().setSize(w, h); },
  };
}
