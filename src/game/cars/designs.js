// Diseños de coche (todos inventados, sin marcas ni formas copiadas de coches reales).
// Solo datos: perfiles laterales (z hacia delante, y arriba; suelo en y = -0.58), anchos y estilo.
// Ruedas: centro en y = -0.25 con la suspensión en reposo.

export const DESIGNS = {
  // Coupé de motor delantero y propulsión: morro largo y bajo, faros escamoteables, cola corta.
  kaze: {
    id: 'kaze', name: 'Kaze RS', tagline: 'Coupé ligero de propulsión trasera',
    color: 0x1fb6ff,
    width: 1.7, length: [2.19, -2.29],
    wheels: { z: [1.24, -1.235], x: 0.735, radius: 0.31, rim: 'five', rimColor: 0xc9ccd4, caliper: 0xd02a2a },
    archR: 0.345, sill: -0.43,
    // Línea superior de la carrocería (sin cabina), de delante hacia atrás.
    hood: [[2.07, 0.07], [1.72, 0.165], [1.32, 0.235], [0.95, 0.275]],
    nose: { tip: [2.19, -0.1], lip: [2.12, -0.42], top: [2.15, 0.02] },
    belt: [[0.88, 0.3], [-1.2, 0.335]],
    deck: [[-1.62, 0.365], [-2.08, 0.385], [-2.22, 0.39]],
    tail: { top: [-2.27, 0.33], mid: [-2.3, 0.02], low: [-2.22, -0.42] },
    // Cabina: base del parabrisas, borde superior, techo, luneta.
    cabin: { wsBase: [0.98, 0.275], wsTop: [0.17, 0.71], roofEnd: [-0.72, 0.705], rear: [-1.66, 0.37], baseW: 1.46, tumble: 0.26, bPillar: -0.42 },
    headlights: 'popup', taillights: 'bar', spoiler: 'duck', exhaust: [[-0.5, 1]],
    stripe: null, hoodVent: false, engineY: -0.08,
    stats: { mass: 1150, hp: 1, drive: 'RWD', grip: 1.0 },
  },
  // Gran turismo ancho y pesado, tracción total, aletas ensanchadas y alerón grande.
  tora: {
    id: 'tora', name: 'Tora GT4', tagline: 'Gran turismo de tracción total',
    color: 0x8a1022,
    width: 1.84, length: [2.3, -2.25],
    wheels: { z: [1.3, -1.28], x: 0.8, radius: 0.33, rim: 'mesh', rimColor: 0x8a8e96, caliper: 0xf0c020 },
    archR: 0.375, sill: -0.46, flare: 0.05,
    hood: [[2.14, 0.13], [1.8, 0.25], [1.35, 0.31], [0.92, 0.34]],
    nose: { tip: [2.3, 0.0], lip: [2.24, -0.4], top: [2.24, 0.14] },
    belt: [[0.85, 0.35], [-1.25, 0.38]],
    deck: [[-1.6, 0.41], [-2.1, 0.42], [-2.22, 0.42]],
    tail: { top: [-2.25, 0.36], mid: [-2.28, 0.05], low: [-2.2, -0.42] },
    cabin: { wsBase: [0.95, 0.34], wsTop: [0.08, 0.8], roofEnd: [-0.8, 0.8], rear: [-1.58, 0.42], baseW: 1.58, tumble: 0.22, bPillar: -0.45 },
    headlights: 'slim', taillights: 'quadBar', spoiler: 'wing', exhaust: [[-0.55, 1.3], [0.55, 1.3]],
    stripe: null, hoodVent: true, engineY: -0.04,
    stats: { mass: 1480, hp: 1.3, drive: 'AWD', grip: 1.1 },
  },
  // Compacto de tracción delantera: corto, alto, portón trasero casi vertical.
  hoshi: {
    id: 'hoshi', name: 'Hoshi SR', tagline: 'Compacto ágil de tracción delantera',
    color: 0xf2f0e8,
    width: 1.7, length: [2.02, -1.86],
    wheels: { z: [1.3, -1.28], x: 0.76, radius: 0.32, rim: 'fan', rimColor: 0xe8e8ee, caliper: 0x3a3a40 },
    archR: 0.365, sill: -0.45,
    hood: [[1.92, 0.2], [1.6, 0.3], [1.2, 0.35], [0.95, 0.37]],
    nose: { tip: [2.02, 0.02], lip: [1.98, -0.38], top: [1.97, 0.15] },
    belt: [[0.85, 0.38], [-1.4, 0.42]],
    deck: [[-1.6, 0.45], [-1.78, 0.46]],
    tail: { top: [-1.84, 0.42], mid: [-1.88, 0.05], low: [-1.82, -0.38] },
    cabin: { wsBase: [0.98, 0.37], wsTop: [0.2, 0.86], roofEnd: [-1.45, 0.86], rear: [-1.78, 0.46], baseW: 1.48, tumble: 0.18, bPillar: -0.4, hatch: true },
    headlights: 'round', taillights: 'tall', spoiler: 'roof', exhaust: [[-0.45, 1]],
    stripe: 0xd02a2a, hoodVent: false, engineY: 0.0,
    stats: { mass: 980, hp: 0.85, drive: 'FWD', grip: 0.95 },
  },
};

export const CAR_ORDER = ['kaze', 'tora', 'hoshi'];
