// Interior para la vista de piloto, al estilo de los simuladores: medidas de cabina reales (ojo a ~1,1 m del suelo,
// salpicadero ~12° bajo la vista, relojes vistos a través del volante), salpicadero acolchado curvo, capilla de
// relojes con cuadro retroiluminado (cuentarrevoluciones grande en el centro), volante deportivo de 3 radios,
// montantes acolchados, techo, retrovisor, puertas con tirador y ventanilla, consola, asientos baquet.
// Conducción a la derecha (Japón): el conductor va en x = -0.38. Se adapta a la cabina y tapicería de cada coche.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TRIMS } from '../sim/parts.js';
export { TRIMS };

export const DRIVER_X = -0.38;
export const EYE = new THREE.Vector3(DRIVER_X, 0.5, -0.43);
export const WHEEL_POS = new THREE.Vector3(DRIVER_X, 0.13, 0.1);
export const WHEEL_R = 0.185;

const mat = (c, e = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, metalness: 0, ...e });

// Extruye un perfil (z,y) a lo ancho entre x0 y x1 con bisel; bend curva el borde en planta (z -= bend·(x/ancho)²).
function slab(pts, x0, x1, bevel = 0.02, bend = 0, seg = 24) {
  const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(0.005, x1 - x0 - 2 * bevel), steps: bend ? seg : 1, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -x1 + bevel); g.rotateY(-Math.PI / 2);
  if (bend) { const p = g.attributes.position, hw = (x1 - x0) / 2, cx = (x1 + x0) / 2; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - bend * ((p.getX(i) - cx) / hw) ** 2); }
  return toCreasedNormals(g, 0.6);
}

// Tela/piel con textura sutil (relieve de costuras y grano).
function grainTex(base, kind = 'grain') {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'); x.fillStyle = '#' + new THREE.Color(base).getHexString(); x.fillRect(0, 0, 128, 128);
  let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 2500; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)'; x.fillRect(r() * 128, r() * 128, 1 + r() * 2, 1 + r() * 2); }
  if (kind === 'quilt') { x.strokeStyle = 'rgba(0,0,0,0.25)'; for (let i = 0; i < 128; i += 16) { x.beginPath(); x.moveTo(0, i); x.lineTo(128, i); x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Asiento baquet: banqueta, respaldo con orejetas, reposacabezas integrado.
function seat(trim) {
  const g = new THREE.Group();
  const base = mat(0xffffff, { roughness: trim.rough, map: grainTex(trim.seat) }), ins = mat(0xffffff, { roughness: trim.rough, map: grainTex(trim.insert, 'quilt') }), acc = mat(trim.accent);
  g.add(new THREE.Mesh(slab([[0.24, 0], [0.26, 0.08], [-0.22, 0.1], [-0.26, 0.02], [-0.22, -0.05], [0.2, -0.05]], -0.26, 0.26, 0.045), base));
  g.add(new THREE.Mesh(slab([[0.21, 0.085], [0.22, 0.11], [-0.18, 0.12], [-0.18, 0.095]], -0.14, 0.14, 0.015), ins));
  const back = new THREE.Group(); back.position.set(0, 0.08, -0.22); back.rotation.x = -0.24; g.add(back);
  back.add(new THREE.Mesh(slab([[0.02, 0], [0.05, 0.62], [0.02, 0.84], [-0.08, 0.86], [-0.1, 0.02]], -0.26, 0.26, 0.05), base));
  back.add(new THREE.Mesh(slab([[0.06, 0.08], [0.075, 0.54], [0.03, 0.54], [0.02, 0.08]], -0.13, 0.13, 0.012), ins));
  for (const s of [1, -1]) back.add(new THREE.Mesh(slab([[0.14, 0.04], [0.09, 0.52], [0.0, 0.54], [0.0, 0.04]], s > 0 ? 0.17 : -0.27, s > 0 ? 0.27 : -0.17, 0.035), base));
  const hole = new THREE.Mesh(new RoundedBoxGeometry(0.1, 0.06, 0.2, 2, 0.02), mat(0x050506)); hole.position.set(0, 0.7, -0.02); back.add(hole); // hueco del arnés
  for (const s of [1, -1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.44, 0.004), acc); st.position.set(s * 0.135, 0.3, 0.077); back.add(st); }
  return g;
}

// Cuadro: cuentarrevoluciones grande al centro, velocímetro a la derecha, temperatura/gasolina/turbo a la izquierda.
const GW = 640, GH = 256;
function drawCluster(ctx, kmh, rpm, gear, redline, boost, t) {
  ctx.fillStyle = '#050608'; ctx.fillRect(0, 0, GW, GH);
  const dialBg = (cx, cy, r) => { const g = ctx.createRadialGradient(cx, cy - r * 0.3, r * 0.1, cx, cy, r); g.addColorStop(0, '#16181e'); g.addColorStop(1, '#07080a'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#5a5e68'; ctx.lineWidth = 3; ctx.stroke(); };
  const dial = (cx, cy, r, v0, v1, step, sub, val, redFrom, label, fmt = v => v) => {
    dialBg(cx, cy, r);
    const a0 = Math.PI * 0.75, a1 = Math.PI * 2.25, A = v => a0 + (a1 - a0) * (v - v0) / (v1 - v0);
    if (redFrom != null) { ctx.strokeStyle = '#d0182a'; ctx.lineWidth = r * 0.07; ctx.beginPath(); ctx.arc(cx, cy, r * 0.86, A(redFrom), a1); ctx.stroke(); }
    for (let v = v0; v <= v1 + 1e-6; v += sub) {
      const a = A(v), major = Math.abs(v / step - Math.round(v / step)) < 1e-6;
      ctx.strokeStyle = redFrom != null && v >= redFrom ? '#ff4050' : '#e8ecf4'; ctx.lineWidth = major ? 3 : 1.5;
      const r0 = r * (major ? 0.74 : 0.8);
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9); ctx.stroke();
      if (major) { ctx.fillStyle = '#e8ecf4'; ctx.font = `bold ${Math.round(r * 0.16)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(fmt(v), cx + Math.cos(a) * r * 0.58, cy + Math.sin(a) * r * 0.58); }
    }
    ctx.fillStyle = '#8a90a0'; ctx.font = `${Math.round(r * 0.12)}px sans-serif`; ctx.fillText(label, cx, cy + r * 0.36);
    const a = A(Math.min(v1, Math.max(v0, val)));
    ctx.strokeStyle = '#ff6a1a'; ctx.lineWidth = r * 0.045; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - Math.cos(a) * r * 0.12, cy - Math.sin(a) * r * 0.12); ctx.lineTo(cx + Math.cos(a) * r * 0.82, cy + Math.sin(a) * r * 0.82); ctx.stroke(); ctx.lineCap = 'butt';
    ctx.fillStyle = '#1c1e24'; ctx.beginPath(); ctx.arc(cx, cy, r * 0.09, 0, Math.PI * 2); ctx.fill();
  };
  const top = Math.ceil((redline + 800) / 1000) * 1000;
  dial(320, 128, 118, 0, top, 1000, 500, rpm, redline, '×1000 r/min', v => v / 1000);
  dial(530, 138, 92, 0, 260, 20, 10, kmh, null, 'km/h', v => v % 40 === 0 ? v : '');
  // Turbo, temperatura y gasolina (izquierda).
  dial(110, 138, 92, -1, 1, 0.5, 0.25, boost * 2 - 1 + 0.0001, null, 'TURBO ×100kPa', v => v);
  // Marcha y velocidad digital en el centro del cuentarrevoluciones.
  ctx.fillStyle = '#0b0d10'; ctx.fillRect(292, 160, 56, 40); ctx.strokeStyle = '#30343c'; ctx.lineWidth = 2; ctx.strokeRect(292, 160, 56, 40);
  ctx.fillStyle = '#7fe8ff'; ctx.font = 'bold 30px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(gear < 0 ? 'R' : gear === 0 ? 'N' : String(gear), 320, 181);
  // Testigos.
  if (rpm > redline - 300 && Math.floor(t * 8) % 2 === 0) { ctx.fillStyle = '#ff2a3a'; ctx.beginPath(); ctx.arc(320, 30, 8, 0, Math.PI * 2); ctx.fill(); }
}

export function buildCockpit(design = null, trimId = 'negro') {
  const g = new THREE.Group();
  const shell = new THREE.Group(); g.add(shell);
  // Luz de ambiente de la ciudad entrando por los cristales (sin ella, el interior es negro).
  const amb = new THREE.PointLight(0xb8c4ff, 2.6, 2.4, 1.3); amb.position.set(DRIVER_X + 0.25, 0.72, -0.1); g.add(amb);
  const amb2 = new THREE.PointLight(0xffb0e8, 1.2, 2.0, 1.3); amb2.position.set(-DRIVER_X, 0.6, -0.2); g.add(amb2);

  // ---------- Volante deportivo de 3 radios, aro de piel ----------
  const wheel = new THREE.Group();
  wheel.position.copy(WHEEL_POS);
  wheel.rotation.set(-0.38, Math.PI, 0, 'YXZ');
  g.add(wheel);
  const wheelSpin = new THREE.Group(); wheel.add(wheelSpin);
  const leather = mat(0xffffff, { roughness: 0.68, map: grainTex(0x1b1b1e) });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(WHEEL_R, 0.022, 14, 64), leather); rim.scale.z = 1.25; wheelSpin.add(rim);
  const alu = mat(0x6a6e78, { metalness: 0.7, roughness: 0.35 });
  const spoke = (rz, len = WHEEL_R - 0.03) => { const s = new THREE.Mesh(new RoundedBoxGeometry(len, 0.042, 0.016, 2, 0.007), alu); s.rotation.z = rz; s.translateX(len / 2 + 0.03); s.position.z = -0.012; wheelSpin.add(s); };
  spoke(0); spoke(Math.PI); spoke(-Math.PI / 2);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.045, 32).rotateX(Math.PI / 2), mat(0x141416, { roughness: 0.6 })); hub.position.z = -0.02; wheelSpin.add(hub);
  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.01, 24).rotateX(Math.PI / 2), mat(0x2a2c32, { metalness: 0.6, roughness: 0.3 })); horn.position.z = -0.048; wheelSpin.add(horn);
  const mark = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.012, 0.05), mat(0xffd040, { roughness: 0.5 })); mark.position.y = WHEEL_R; wheelSpin.add(mark);

  const ownWheel = [...wheelSpin.children];   // volante propio (se oculta con el interior real del modelo)
  // ---------- Cuadro retroiluminado ----------
  const canvas = document.createElement('canvas'); canvas.width = GW; canvas.height = GH;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const gauge = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.184), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(1.15, 1.15, 1.15) }));
  g.add(gauge);
  const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.19), new THREE.MeshPhysicalMaterial({ color: 0x000000, transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0, clearcoat: 1 }));
  g.add(lens);

  // ---------- Pantalla de la radio (la usa radio.js) ----------
  const rc = document.createElement('canvas'); rc.width = 192; rc.height = 48;
  const rtex = new THREE.CanvasTexture(rc); rtex.colorSpace = THREE.SRGBColorSpace;
  const radioScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.04), new THREE.MeshBasicMaterial({ map: rtex, toneMapped: false }));
  g.add(radioScreen);
  const rctx = rc.getContext('2d');
  function drawRadio(text) {
    rctx.fillStyle = '#030806'; rctx.fillRect(0, 0, 192, 48);
    rctx.fillStyle = '#5affc8'; rctx.font = 'bold 18px monospace'; rctx.textAlign = 'center'; rctx.textBaseline = 'middle';
    rctx.fillText(String(text).slice(0, 15), 96, 25); rtex.needsUpdate = true;
  }
  drawRadio('RADIO OFF');

  // ---------- Carcasa interior según coche y tapicería ----------
  function setDesign(d, trimKey = trimId, steer = null) {
    trimId = trimKey;
    const trim = TRIMS[trimKey] || TRIMS.negro;
    shell.clear();
    g.position.set(0, d?.cockpitY || 0, d?.cockpitZ || 0);   // coches con el volante en otro sitio (furgoneta...)
    useInterior(steer);
    const C = d?.cabin || { wsBase: [0.95, 0.3], wsTop: [0.1, 0.76], roofEnd: [-0.7, 0.76], baseW: 1.5, tumble: 0.24 };
    const belt = d?.belt?.[0]?.[1] ?? 0.31;
    const gHalf = y => C.baseW / 2 * (1 - C.tumble * Math.max(0, (y - C.wsBase[1]) / (C.wsTop[1] - C.wsBase[1])));
    const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); shell.add(o); return o; };
    const beam = (a, b, t, m, seg = 12) => {
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
      const o = new THREE.Mesh(new THREE.CapsuleGeometry(t, len, 4, seg), m);
      o.position.copy(A).add(B).multiplyScalar(0.5);
      o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
      shell.add(o); return o;
    };
    const dash = mat(0xffffff, { roughness: 0.82, map: grainTex(trim.dash) });
    const soft = mat(0xffffff, { roughness: trim.rough, map: grainTex(trim.seat) }), accent = mat(trim.accent, { roughness: 0.5 });
    const black = mat(0x0e0e11, { roughness: 0.6 }), satin = mat(0x2a2c32, { roughness: 0.45, metalness: 0.3 });
    const roof = mat(0xffffff, { roughness: 0.95, map: grainTex(0x3a3842) });
    const iw = gHalf(belt) - 0.03;

    // Salpicadero acolchado: perfil curvo, borde delantero curvado en planta.
    const zb = C.wsBase[0], top = belt + 0.035;
    add(slab([[zb - 0.03, belt - 0.01], [zb - 0.25, top + 0.012], [0.5, top + 0.01], [0.43, top - 0.02], [0.46, top - 0.1], [0.56, -0.06], [zb - 0.06, -0.1]], -iw, iw, 0.035, 0.06), dash);
    // Capilla de relojes (visera) delante del conductor.
    const hoodPts = []; for (let k = 0; k <= 16; k++) { const a = Math.PI * k / 16; hoodPts.push([Math.cos(a) * 0.28, Math.sin(a) * 0.07]); }
    const hs = new THREE.Shape(hoodPts.map(([x, y]) => new THREE.Vector2(x, y)));
    const hoodG = new THREE.ExtrudeGeometry(hs, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3, curveSegments: 16 });
    const visor = add(hoodG, dash, DRIVER_X, top + 0.075, 0.3); visor.rotation.y = 0; void visor;
    add(new THREE.BoxGeometry(0.56, 0.24, 0.1), black, DRIVER_X, top - 0.02, 0.45);       // fondo de la capilla
    gauge.position.set(DRIVER_X, top - 0.01, 0.39); gauge.rotation.set(-0.18, Math.PI, 0, 'YXZ');
    lens.position.set(DRIVER_X, top - 0.005, 0.375); lens.rotation.copy(gauge.rotation);
    // Toberas de aire redondas a los lados y rectangulares al centro.
    for (const s of [1, -1]) {
      const vx = s * (iw - 0.1);
      const ring = add(new THREE.TorusGeometry(0.045, 0.01, 8, 24), satin, vx, top - 0.06, 0.4); ring.rotation.y = Math.PI;
      add(new THREE.CircleGeometry(0.045, 24), black, vx, top - 0.06, 0.41).rotation.y = Math.PI;
      for (let i = -1; i <= 1; i++) add(new THREE.BoxGeometry(0.08, 0.005, 0.01), satin, vx, top - 0.06 + i * 0.02, 0.398);
    }
    for (const vx of [-0.06, 0.1]) { add(new RoundedBoxGeometry(0.12, 0.06, 0.03, 2, 0.008), black, vx, top - 0.07, 0.4); for (let i = -1; i <= 1; i++) add(new THREE.BoxGeometry(0.1, 0.005, 0.012), satin, vx, top - 0.07 + i * 0.017, 0.385); }
    // Consola central: radio, clima y palanca.
    add(slab([[0.4, top - 0.1], [0.34, -0.12], [-0.5, -0.12], [-0.5, 0.06], [-0.1, 0.08], [0.1, 0.14], [0.34, top - 0.12]], -0.14, 0.2, 0.025), dash);
    add(new RoundedBoxGeometry(0.22, 0.075, 0.02, 2, 0.006), black, 0.03, top - 0.17, 0.375).rotation.x = 0.25;
    radioScreen.position.set(0.03, top - 0.165, 0.362); radioScreen.rotation.set(-0.25, Math.PI, 0, 'YXZ');
    for (const k of [-0.04, 0.03, 0.1]) { const kn = add(new THREE.CylinderGeometry(0.02, 0.02, 0.025, 20).rotateX(Math.PI / 2), satin, k, top - 0.27, 0.33); kn.rotation.x = 0.35; add(new THREE.BoxGeometry(0.004, 0.012, 0.004), accent, k, top - 0.255, 0.318); }
    // Moqueta.
    add(new THREE.BoxGeometry(iw * 2, 0.02, 2.0), mat(0xffffff, { roughness: 1, map: grainTex(0x141218) }), 0, -0.13, -0.6);
    // Puertas: panel con forma, reposabrazos, tirador cromado, altavoz, remate y marco de ventanilla.
    for (const s of [1, -1]) {
      const x = s * (iw + 0.01);
      const panel = add(slab([[0.55, -0.12], [0.6, belt - 0.05], [0.45, belt + 0.02], [-1.0, belt + 0.03], [-1.05, -0.12]], -0.025, 0.025, 0.012), dash); panel.position.x = x;
      add(new RoundedBoxGeometry(0.07, 0.05, 0.5, 2, 0.02), soft, x - s * 0.045, belt - 0.14, -0.3);
      add(new RoundedBoxGeometry(0.02, 0.03, 0.1, 2, 0.008), mat(0xb8bcc4, { metalness: 0.9, roughness: 0.2 }), x - s * 0.03, belt - 0.05, 0.18);
      const spk = add(new THREE.CircleGeometry(0.065, 24), mat(0x18181c, { roughness: 0.9 }), x - s * 0.03, -0.03, 0.3); spk.rotation.y = -s * Math.PI / 2;
      add(new RoundedBoxGeometry(0.12, 0.03, 1.6, 2, 0.012), dash, x + s * 0.03, belt + 0.03, -0.25);
    }
    // Montantes A acolchados, travesaño del parabrisas, techo, parasoles y retrovisor.
    for (const s of [1, -1]) beam([s * gHalf(C.wsBase[1]) * 0.97, C.wsBase[1] + 0.02, C.wsBase[0] - 0.04], [s * gHalf(C.wsTop[1]) * 0.97, C.wsTop[1] - 0.025, C.wsTop[0] - 0.02], 0.03, roof);
    add(new RoundedBoxGeometry(gHalf(C.wsTop[1]) * 1.86, 0.045, 0.08, 2, 0.02), roof, 0, C.wsTop[1] - 0.035, C.wsTop[0] - 0.05);
    const rl = C.wsTop[0] - C.roofEnd[0] + 0.3;
    add(new THREE.BoxGeometry(gHalf(C.wsTop[1]) * 1.9, 0.02, rl), roof, 0, C.wsTop[1] - 0.045, (C.wsTop[0] + C.roofEnd[0]) / 2 - 0.1);
    const mirror = new THREE.Group(); mirror.position.set(0, C.wsTop[1] - 0.1, C.wsTop[0] + 0.0); shell.add(mirror);
    mirror.add(new THREE.Mesh(new RoundedBoxGeometry(0.21, 0.058, 0.025, 2, 0.012), black));
    const mg = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.044), new THREE.MeshPhysicalMaterial({ color: 0x8a96b0, metalness: 0.9, roughness: 0.15, emissive: 0x1a2030 })); mg.position.z = -0.014; mg.rotation.y = Math.PI; mirror.add(mg);
    mirror.rotation.y = 0.12; mirror.rotation.x = 0.08;
    const stem = add(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 8), black, 0, C.wsTop[1] - 0.06, C.wsTop[0] + 0.01); void stem;
    // Asientos y columna de dirección.
    for (const x of [DRIVER_X, -DRIVER_X]) { const st = seat(trim); st.position.set(x, -0.08, -0.6); shell.add(st); }
    beam([DRIVER_X, WHEEL_POS.y - 0.01, WHEEL_POS.z + 0.06], [DRIVER_X, WHEEL_POS.y - 0.2, 0.45], 0.035, black);
    add(new RoundedBoxGeometry(0.1, 0.08, 0.14, 2, 0.02), black, DRIVER_X, WHEEL_POS.y - 0.04, WHEEL_POS.z + 0.12).rotation.x = -0.38; // carcasa de la columna
    // Palancas de intermitentes y limpia.
    for (const s of [1, -1]) { const st = beam([DRIVER_X + s * 0.05, WHEEL_POS.y - 0.02, WHEEL_POS.z + 0.1], [DRIVER_X + s * 0.15, WHEEL_POS.y, WHEEL_POS.z + 0.07], 0.007, black, 6); void st; }
  }
  // Interior real del modelo 3D: se oculta nuestra carcasa, cuadro y volante; el volante del modelo gira en wheelSpin
  // y las manos y la palanca se colocan sobre él (layout lo usa driver.js).
  const layout = { lever: new THREE.Vector3(0.03, 0.15, 0), gripR: WHEEL_R, driverX: DRIVER_X };   // driverX: lado del volante (+ izquierda, − derecha)
  let modelSteer = [];
  function useInterior(st) {
    const real = !!st;
    shell.visible = gauge.visible = lens.visible = radioScreen.visible = !real;
    ownWheel.forEach(m => { m.visible = !real; });
    modelSteer.forEach(m => wheelSpin.remove(m)); modelSteer = [];
    if (real) {
      wheel.position.copy(st.pos).sub(g.position); wheel.rotation.copy(st.rot);
      st.meshes.forEach(m => { wheelSpin.add(m); modelSteer.push(m); });
      const dx = layout.driverX = st.pos.x;
      layout.lever.set(0.0, wheel.position.y - 0.27, wheel.position.z - 0.12); layout.gripR = st.radius;
      amb.position.set(dx - Math.sign(dx) * 0.3, wheel.position.y + 0.12, wheel.position.z - 0.45); amb.intensity = 1.3;   // luz suave, lejos del techo
      amb2.position.set(-dx, wheel.position.y + 0.05, wheel.position.z - 0.5); amb2.intensity = 0.6;
    } else {
      wheel.position.copy(WHEEL_POS); wheel.rotation.set(-0.38, Math.PI, 0, 'YXZ');
      layout.lever.set(0.03, 0.15, 0); layout.gripR = WHEEL_R; layout.driverX = DRIVER_X;
      amb.position.set(DRIVER_X + 0.25, 0.72, -0.1); amb.intensity = 2.6; amb2.position.set(-DRIVER_X, 0.6, -0.2); amb2.intensity = 1.2;
    }
  }
  setDesign(design, trimId);

  const ctx = canvas.getContext('2d');
  let last = '';
  function drawGauge(kmh, rpm, gear, redline, boost) {
    const t = performance.now() / 1000;
    const key = `${Math.round(kmh)}|${Math.round(rpm / 25)}|${gear}|${Math.round(boost * 40)}|${rpm > redline - 300 ? Math.floor(t * 8) % 2 : 0}`;
    if (key === last) return; last = key;
    drawCluster(ctx, kmh, rpm, gear, redline, boost, t);
    tex.needsUpdate = true;
  }
  return { group: g, wheel: wheelSpin, drawGauge, drawRadio, setDesign, layout, get trim() { return trimId; } };
}
