// Ruedas detalladas: neumático con flanco y hombro redondeado, llanta (varios diseños),
// tuercas, disco de freno y pinza. Eje de giro = X. La cara exterior mira a +X (se refleja para el otro lado).
import * as THREE from 'three';

export const RIM_STYLES = {
  five: 'Cinco radios',
  mesh: 'Malla cruzada',
  six: 'Seis radios dobles',
  dish: 'Plato hondo',
  fan: 'Turbina',
};

const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg).rotateZ(-Math.PI / 2);

// Radio: trapecio del cubo a la llanta, extruido y con bisel.
function spokeGeo(r0, r1, w0, w1, t, twist = 0) {
  const s = new THREE.Shape();
  s.moveTo(r0, -w0 / 2); s.lineTo(r1, -w1 / 2 + twist); s.lineTo(r1, w1 / 2 + twist); s.lineTo(r0, w0 / 2); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, curveSegments: 2 });
  // Forma en el plano XY (radial) -> plano YZ de la rueda; grosor hacia +X.
  g.rotateY(Math.PI / 2);
  return g;
}

function cache(key, make) { cache.m = cache.m || new Map(); if (!cache.m.has(key)) cache.m.set(key, make()); return cache.m.get(key); }

export function buildWheel(radius, style = 'five', rimColor = 0xc9ccd4, caliperColor = 0xd02a2a, env = null, { rimK = 0.66, halfW = 0.115 } = {}) {
  const rr = radius * rimK;              // radio de la llanta (0.66 ≈ 17")
  const tw = halfW;                       // medio ancho del neumático
  const spin = new THREE.Group(), fixed = new THREE.Group();

  const rubber = cache('rubber', () => new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.92, metalness: 0 }));
  const metal = new THREE.MeshPhysicalMaterial({ color: rimColor, metalness: 0.85, roughness: 0.32, clearcoat: 0.6, envMap: env, envMapIntensity: 1.2 });
  const darkMetal = cache('darkMetal', () => new THREE.MeshStandardMaterial({ color: 0x2a2a2e, metalness: 0.6, roughness: 0.55 }));
  const disc = cache('disc', () => new THREE.MeshStandardMaterial({ color: 0x6a6a70, metalness: 0.7, roughness: 0.45 }));

  // Neumático: banda de rodadura plana, hombros redondeados, flanco que baja hasta la llanta.
  const tire = cache(`tire${radius}_${rr}_${tw}`, () => {
    const R = radius, pts = [[rr + 0.005, -tw + 0.012]];
    pts.push([rr + 0.02, -tw], [R - 0.05, -tw - 0.004], [R - 0.02, -tw + 0.008], [R - 0.004, -tw + 0.03], [R, -tw + 0.05]);
    pts.push([R, tw - 0.05], [R - 0.004, tw - 0.03], [R - 0.02, tw - 0.008], [R - 0.05, tw + 0.004], [rr + 0.02, tw], [rr + 0.005, tw - 0.012]);
    const g = lathe(pts, 36);
    // Dibujo de la banda: surcos (pequeñas variaciones de radio).
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(y, z);
      if (r > R - 0.006 && Math.abs(x) < tw - 0.05 && Math.abs(Math.abs(x) - 0.035) < 0.012) { const k = (r - 0.012) / r; p.setY(i, y * k); p.setZ(i, z * k); }
    }
    g.computeVertexNormals();
    return g;
  });
  spin.add(new THREE.Mesh(tire, rubber));

  // Barril y pestaña de la llanta.
  const face = style === 'dish' ? 0.02 : 0.055;          // profundidad de la cara de radios
  spin.add(new THREE.Mesh(cache(`barrel${rr}_${tw}`, () => lathe([[rr - 0.012, -tw + 0.01], [rr - 0.012, tw - 0.012], [rr + 0.006, tw - 0.004], [rr + 0.006, tw + 0.002], [rr - 0.01, tw + 0.002]], 32)), metal));
  if (style === 'dish') spin.add(new THREE.Mesh(lathe([[rr - 0.01, tw - 0.002], [rr - 0.06, tw - 0.03], [rr - 0.065, tw - 0.075]], 32), metal)); // plato pulido
  spin.add(new THREE.Mesh(cache(`inner${rr}_${tw}`, () => new THREE.CylinderGeometry(rr - 0.012, rr - 0.012, 0.01, 24).rotateZ(Math.PI / 2).translate(-tw + 0.02, 0, 0)), darkMetal));

  // Cara de radios.
  const fx = tw - face, hub = 0.055, t = 0.03;
  // Cara cóncava: el cubo queda hundido respecto al borde (como las llantas reales).
  const conc = { five: 0.2, six: 0.17, mesh: 0.08, dish: 0, fan: 0.05 }[style] ?? 0.1, cd = Math.sin(conc) * (rr - 0.008 - hub);
  const addSpokes = (n, w0, w1, offset = 0, twist = 0, mat = metal, r0 = hub, depth = t, x = fx) => {
    const g = spokeGeo(r0, rr - 0.008, w0, w1, depth, twist);
    for (let i = 0; i < n; i++) {
      const arm = new THREE.Group(); arm.rotation.x = offset + i * Math.PI * 2 / n; spin.add(arm);
      const m = new THREE.Mesh(g, mat); m.rotation.y = -conc; m.position.set(x - depth - Math.sin(conc) * (rr - 0.008), 0, Math.cos(conc) * 0 ); arm.add(m);
    }
  };
  // Pestaña pulida del borde.
  spin.add(new THREE.Mesh(cache(`lip${rr}_${tw}`, () => lathe([[rr - 0.006, tw - 0.006], [rr + 0.004, tw + 0.004], [rr + 0.014, tw + 0.003], [rr + 0.016, tw - 0.006]], 40)), new THREE.MeshPhysicalMaterial({ color: 0xe6e8ee, metalness: 1, roughness: 0.12, envMap: env })));
  if (style === 'five') { addSpokes(5, 0.024, 0.03, 0.2); addSpokes(5, 0.024, 0.03, -0.2); } // cinco radios dobles
  if (style === 'six') { addSpokes(6, 0.022, 0.03, 0.09); addSpokes(6, 0.022, 0.03, -0.09); }
  if (style === 'mesh') { addSpokes(10, 0.014, 0.014, 0, 0.05, metal, hub, 0.02); addSpokes(10, 0.014, 0.014, 0, -0.05, metal, hub, 0.02, fx - 0.008); }
  if (style === 'dish') addSpokes(8, 0.03, 0.04, 0, 0, metal, hub, 0.025, tw - 0.075);
  if (style === 'fan') {
    // Disco cerrado con álabes curvos (estilo turbina de los 80).
    spin.add(new THREE.Mesh(new THREE.CylinderGeometry(rr - 0.01, rr - 0.01, 0.012, 28).rotateZ(Math.PI / 2).translate(fx - 0.02, 0, 0), darkMetal));
    addSpokes(12, 0.02, 0.05, 0, 0.04);
  }
  // Cubo, tapacubos y 5 tuercas.
  spin.add(new THREE.Mesh(cache('hub', () => new THREE.CylinderGeometry(hub + 0.01, hub + 0.016, 0.03, 16).rotateZ(Math.PI / 2)), metal).translateX(fx - 0.012 - cd));
  const cap = new THREE.Mesh(cache('cap', () => new THREE.CylinderGeometry(0.026, 0.03, 0.012, 12).rotateZ(Math.PI / 2)), darkMetal); cap.position.x = fx + 0.008 - cd; spin.add(cap);
  const nutG = cache('nut', () => new THREE.CylinderGeometry(0.008, 0.008, 0.016, 6).rotateZ(Math.PI / 2));
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 + 0.3, n = new THREE.Mesh(nutG, darkMetal); n.position.set(fx + 0.004 - cd, Math.cos(a) * 0.042, Math.sin(a) * 0.042); spin.add(n); }

  // Disco de freno (gira) y pinza (fija, arriba-detrás).
  spin.add(new THREE.Mesh(cache(`disc${rr}_${tw}`, () => new THREE.CylinderGeometry(rr - 0.045, rr - 0.045, 0.022, 28).rotateZ(Math.PI / 2).translate(fx - 0.06, 0, 0)), disc));
  const calMat = new THREE.MeshStandardMaterial({ color: caliperColor, metalness: 0.3, roughness: 0.45 });
  const cal = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.15), calMat);
  const ca = 2.2; cal.position.set(fx - 0.06, Math.sin(ca) * (rr - 0.06), Math.cos(ca) * (rr - 0.06) * -1); cal.rotation.x = -(Math.PI / 2 - ca);
  fixed.add(cal);
  return { spin, fixed, materials: { metal, calMat } };
}
