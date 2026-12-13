// Coche hecho por código a partir de un diseño inventado (cars/designs.js): carrocería con curvas,
// pintura con barniz, cristales, faros, pilotos, alerón, retrovisores, escapes, matrículas y ruedas detalladas.
import * as THREE from 'three';
import { DESIGNS } from './cars/designs.js';
import { buildBody, widthScale, paintMaterial } from './cars/body.js';
import { buildWheel } from './cars/wheels.js';

// ---------- Mapa de reflejos (neones de noche) para pintura, cristal y metal ----------
let ENV = null;
export function initCarEnv(renderer) {
  if (ENV) return ENV;
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec3 d; void main(){ float h = d.y; vec3 c = mix(vec3(0.05,0.03,0.06), vec3(0.35,0.12,0.3), smoothstep(-0.05,0.08,h)); c = mix(c, vec3(0.03,0.02,0.08), smoothstep(0.1,0.6,h)); gl_FragColor = vec4(c,1.0); }',
  })));
  const strip = (c, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(3), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  const r = (a => () => (a = (a * 16807) % 2147483647) / 2147483647)(7);
  const cols = [0xff3fd0, 0x3ff0ff, 0xffb040, 0xff4060, 0x8a6aff, 0xfff0d0];
  for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, y = 1 + r() * 10; strip(cols[i % cols.length], 2 + r() * 6, 0.4 + r() * 1.5, Math.cos(a) * 30, y, Math.sin(a) * 30); }
  strip(0xfff4e0, 30, 3, 0, 25, 0); // cielo iluminado de la ciudad
  const pm = new THREE.PMREMGenerator(renderer);
  ENV = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return ENV;
}

function plateTexture(text) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = '#f2f2ea'; x.fillRect(0, 0, 128, 64); x.strokeStyle = '#2a6a3a'; x.lineWidth = 4; x.strokeRect(2, 2, 124, 60);
  x.fillStyle = '#1e5a30'; x.textAlign = 'center'; x.font = 'bold 14px "WenQuanYi Zen Hei",sans-serif'; x.fillText('東京 300', 64, 20);
  x.font = 'bold 28px monospace'; x.fillText(text, 64, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildCar(designId = 'kaze', opts = {}) {
  if (typeof designId === 'number') { opts = { color: designId }; designId = 'kaze'; }
  const d = DESIGNS[designId] || DESIGNS.kaze;
  const color = opts.color ?? d.color, env = ENV;
  const root = new THREE.Group();
  const body = buildBody(d, color, env);
  const { exterior, cabin, hw } = body;
  root.add(exterior); exterior.add(cabin);
  const add = (geo, mat, x, y, z, parent = exterior) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
  const xAt = (y, z, k = 1) => hw * widthScale(d, y, z) * k;

  const black = new THREE.MeshStandardMaterial({ color: 0x0c0c10, roughness: 0.6 });
  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xdadde4, metalness: 1, roughness: 0.15, envMap: env });
  const head = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff4d6, emissiveIntensity: 2.2 });
  const tail = new THREE.MeshStandardMaterial({ color: 0xff2030, emissive: 0xff1020, emissiveIntensity: 1.2 });
  const amber = new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff8a20, emissiveIntensity: 0.6 });
  const lensGlass = new THREE.MeshPhysicalMaterial({ color: 0x202030, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.55, envMap: env });

  // ---------- Frontal: rejilla, toma inferior, faros ----------
  const zt = d.nose.tip[0], ny = d.nose.tip[1];
  add(new THREE.BoxGeometry(2 * xAt(-0.25, zt - 0.1) - 0.3, 0.12, 0.08), black, 0, -0.26, zt - 0.08);   // toma inferior
  add(new THREE.BoxGeometry(0.55, 0.06, 0.06), black, 0, ny + 0.02, zt - 0.02);                          // rejilla
  const lights = [], lightPods = [];
  const headPos = [];
  if (d.headlights === 'popup') {
    // Faros escamoteables: suben con bisagra trasera; la óptica mira abajo cuando están cerrados.
    for (const s of [1, -1]) {
      const z0 = zt - 0.38, x = s * xAt(0.1, z0, 0.62), y0 = body.topAt(z0);
      const pivot = new THREE.Group(); pivot.position.set(x, y0 - 0.005, z0); exterior.add(pivot);
      const slope = Math.atan2(body.topAt(z0 + 0.1) - body.topAt(z0 - 0.1), 0.2);
      pivot.rotation.x = -slope;
      const pod = new THREE.Group(); pivot.add(pod);
      add(new THREE.BoxGeometry(0.34, 0.11, 0.2), body.mats.paint, 0, -0.055, 0.1, pod);
      add(new THREE.BoxGeometry(0.3, 0.012, 0.16), head, 0, -0.112, 0.1, pod);         // óptica (cara de abajo)
      add(new THREE.BoxGeometry(0.31, 0.005, 0.17), lensGlass, 0, -0.118, 0.1, pod);
      lightPods.push(pod); headPos.push([x, y0 + 0.08, z0 + 0.1]);
    }
    for (const s of [1, -1]) add(new THREE.BoxGeometry(0.22, 0.05, 0.03), amber, s * xAt(-0.1, zt - 0.06, 0.7), -0.12, zt - 0.06); // intermitentes en el paragolpes
  } else if (d.headlights === 'slim') {
    for (const s of [1, -1]) {
      const z = zt - 0.12, x = s * xAt(0.08, z, 0.72);
      const g = add(new THREE.BoxGeometry(0.36, 0.06, 0.18), black, x, d.nose.top[1] - 0.04, z - 0.02); g.rotation.y = s * 0.28;
      const l = add(new THREE.BoxGeometry(0.32, 0.025, 0.02), head, x, d.nose.top[1] - 0.04, z + 0.06); l.rotation.y = s * 0.28;
      const a = add(new THREE.BoxGeometry(0.1, 0.02, 0.02), amber, x + s * 0.17, d.nose.top[1] - 0.07, z - 0.02); a.rotation.y = s * 0.5;
      headPos.push([x, d.nose.top[1] - 0.04, z + 0.08]);
    }
  } else {
    for (const s of [1, -1]) {
      const z = zt - 0.04, x = s * xAt(0.05, z, 0.64), y = ny + 0.06;
      const ring = add(new THREE.TorusGeometry(0.085, 0.014, 8, 20), chrome, x, y, z); ring.rotation.y = 0;
      add(new THREE.CircleGeometry(0.08, 20), head, x, y, z - 0.004);
      headPos.push([x, y, z + 0.02]);
      add(new THREE.BoxGeometry(0.08, 0.04, 0.02), amber, s * xAt(-0.15, z, 0.78), -0.16, z - 0.03);
    }
  }
  for (const [x, y, z] of headPos) {
    const s = new THREE.SpotLight(0xfff1d0, 30, 45, 0.45, 0.5, 1.6);
    s.position.set(x, y, z); s.target.position.set(x * 0.5, -0.6, z + 12);
    root.add(s, s.target); lights.push(s);
  }

  // ---------- Trasera: pilotos, matrícula, escapes, difusor ----------
  const zr = d.tail.mid[0], ty = d.tail.top[1] - 0.09;
  let tailLight;
  if (d.taillights === 'bar') {
    tailLight = add(new THREE.BoxGeometry(2 * xAt(ty, zr, 0.9), 0.08, 0.04), tail, 0, ty, zr - 0.005);
    add(new THREE.BoxGeometry(2 * xAt(ty, zr, 0.9) + 0.02, 0.1, 0.03), black, 0, ty, zr + 0.01);
  } else if (d.taillights === 'quadBar') {
    for (const s of [1, -1]) for (const k of [0.82, 0.56]) tailLight = add(new THREE.BoxGeometry(0.24, 0.07, 0.04), tail, s * xAt(ty, zr, k), ty, zr - 0.005);
    add(new THREE.BoxGeometry(0.5, 0.05, 0.03), black, 0, ty, zr);
  } else {
    for (const s of [1, -1]) tailLight = add(new THREE.BoxGeometry(0.12, 0.3, 0.04), tail, s * xAt(ty, zr, 0.86), ty - 0.06, zr - 0.005);
  }
  // Un único material para todos los pilotos: main.js sube su brillo al frenar.
  tailLight.material = tail;
  for (const s of [1, -1]) add(new THREE.BoxGeometry(0.06, 0.04, 0.02), amber, s * xAt(-0.05, zr, 0.8), -0.1, zr - 0.02);
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTexture(opts.plate || '23-45'), roughness: 0.5, emissive: 0x333333 });
  add(new THREE.PlaneGeometry(0.34, 0.17), plateMat, 0, -0.08, zr - 0.035).rotation.y = Math.PI;
  add(new THREE.PlaneGeometry(0.34, 0.17), plateMat, 0, -0.2, zt + 0.0);
  add(new THREE.BoxGeometry(2 * xAt(-0.36, d.tail.low[0]) - 0.3, 0.08, 0.2), black, 0, -0.38, d.tail.low[0] + 0.1); // difusor
  // Escape: 0 de serie (salida del diseño), 1 doble, 2 doble ancho, 3 cuádruple de titanio con silencioso visible.
  const exhaustGroup = new THREE.Group(); exterior.add(exhaustGroup);
  const zx = d.tail.low[0];
  function setExhaust(level = 0) {
    exhaustGroup.clear();
    const ti = level === 3;
    const tipMat = new THREE.MeshPhysicalMaterial({ color: ti ? 0x6a7ad0 : 0xc8c8d0, metalness: 1, roughness: ti ? 0.3 : 0.22, side: THREE.DoubleSide, envMap: env, iridescence: ti ? 1 : 0, iridescenceIOR: 1.6 });
    const tips = level === 0 ? d.exhaust.map(([x, k]) => [x * (hw / 0.87), k])
      : level === 3 ? [[-0.62, 1.15], [-0.46, 1.15], [0.46, 1.15], [0.62, 1.15]]
      : [[-0.55, level === 2 ? 1.45 : 1.15], [0.55, level === 2 ? 1.45 : 1.15]];
    for (const [x, k] of tips) {
      const e = new THREE.Mesh(new THREE.CylinderGeometry(0.038 * k, 0.042 * k, 0.18, 16, 1, true).rotateX(Math.PI / 2), tipMat); e.position.set(x, -0.37, zx - 0.02); exhaustGroup.add(e);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.032 * k, 14), black); hole.position.set(x, -0.37, zx + 0.03); hole.rotation.y = Math.PI; exhaustGroup.add(hole);
    }
    if (level >= 2) { // silencioso trasero visible bajo el paragolpes
      const muff = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.7, 4, 12).rotateZ(Math.PI / 2), tipMat); muff.position.set(0, -0.4, zx + 0.22); exhaustGroup.add(muff);
    }
  }
  setExhaust(opts.exhaust || 0);

  // ---------- Alerón ----------
  if (d.spoiler === 'wing') {
    const zw = d.deck[d.deck.length - 1][0] + 0.12, yb = body.topAt(zw);
    const foil = new THREE.Shape(); foil.moveTo(0, 0); foil.quadraticCurveTo(0.12, 0.05, 0.3, 0.012); foil.lineTo(0.3, -0.004); foil.quadraticCurveTo(0.12, 0.01, 0, 0);
    const span = 2 * xAt(yb, zw, 0.95);
    const wg = new THREE.ExtrudeGeometry(foil, { depth: span, bevelEnabled: false, curveSegments: 6 }).translate(-0.3, 0, -span / 2).rotateY(-Math.PI / 2);
    const w = add(wg, body.mats.paint, 0, yb + 0.22, zw); w.rotation.x = 0.06;
    for (const s of [1, -1]) {
      add(new THREE.BoxGeometry(0.03, 0.22, 0.12), black, s * span * 0.36, yb + 0.11, zw - 0.02);
      add(new THREE.BoxGeometry(0.01, 0.12, 0.34), black, s * span / 2, yb + 0.23, zw - 0.14);
    }
  } else if (d.spoiler === 'roof') {
    const C = d.cabin, w = body.gHalf(C.roofEnd[1]) * 1.9;
    const sp = add(new THREE.BoxGeometry(w, 0.025, 0.22), body.mats.paint, 0, C.roofEnd[1] + 0.005, C.roofEnd[0] - 0.08, cabin); sp.rotation.x = -0.12;
  }

  // ---------- Retrovisores ----------
  for (const s of [1, -1]) {
    const C = d.cabin, z = C.wsBase[0] - 0.12, y = d.belt[0][1] + 0.08, x = s * (body.gHalf(y) + 0.1);
    const m = new THREE.Group(); m.position.set(x, y, z); exterior.add(m);
    add(new THREE.CapsuleGeometry(0.05, 0.08, 3, 8).rotateZ(Math.PI / 2).scale(1, 0.9, 1.1), body.mats.paint, s * 0.04, 0, 0, m);
    add(new THREE.PlaneGeometry(0.12, 0.07), new THREE.MeshPhysicalMaterial({ color: 0x8090a0, metalness: 1, roughness: 0.05, envMap: env }), s * 0.04, 0, -0.055, m).rotation.y = Math.PI;
    add(new THREE.BoxGeometry(0.07, 0.02, 0.04), black, -s * 0.04, -0.03, 0, m);
  }

  // ---------- Ruedas: pivote (dirección) -> giro (rodar) ----------
  const W = d.wheels;
  const wheelPos = [[W.x, W.z[0]], [-W.x, W.z[0]], [W.x, W.z[1]], [-W.x, W.z[1]]];
  const rim = opts.rim || W.rim, rimColor = opts.rimColor ?? W.rimColor;
  const rimMats = [];
  const wheels = wheelPos.map(([x, z]) => {
    const pivot = new THREE.Group(), spin = new THREE.Group();
    pivot.add(spin);
    const w = buildWheel(W.radius, rim, rimColor, W.caliper, env);
    rimMats.push(w.materials.metal);
    const side = new THREE.Group(); side.scale.x = x > 0 ? 1 : -1; side.add(w.spin); spin.add(side);
    const fixed = new THREE.Group(); fixed.scale.x = side.scale.x; fixed.add(w.fixed); pivot.add(fixed);
    pivot.position.set(x, -0.25, z);
    root.add(pivot);
    return { pivot, spin };
  });

  // Sombra de contacto bajo el coche (mancha oscura difusa en el suelo).
  const sc = document.createElement('canvas'); sc.width = sc.height = 64;
  const sx = sc.getContext('2d'), gr = sx.createRadialGradient(32, 32, 4, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.6, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  sx.fillStyle = gr; sx.fillRect(0, 0, 64, 64);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(d.width + 0.5, d.length[0] - d.length[1] + 0.6).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc), transparent: true, depthWrite: false }));
  shadow.position.set(0, -0.565, (d.length[0] + d.length[1]) / 2); shadow.renderOrder = 1; root.add(shadow);

  // Faros escamoteables: 0 = cerrados, 1 = arriba.
  let pop = lightPods.length ? 1 : 0;
  const setPopups = v => { pop = v; lightPods.forEach(p => { p.rotation.x = -1.25 * v; }); lights.forEach(l => { l.visible = v > 0.5 || !lightPods.length; }); head.emissiveIntensity = lightPods.length ? 2.2 * v : 2.2; };
  setPopups(pop);
  const hoodClosed = body.hood.rotation.x;
  const setHood = open => { body.hood.rotation.x = hoodClosed - open * 1.05; };
  return { root, exterior, cabin, wheels, tailLight, lights, setHood, setPopups, setExhaust, design: d, headMat: head, paint: body.mats, rimMats };
}
