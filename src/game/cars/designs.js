// Diseños de coche (todos inventados, sin marcas ni formas copiadas de coches reales).
// Solo datos: perfiles laterales (z hacia delante, y arriba; suelo en y = -0.58), anchos y estilo.
// Ruedas: centro en y = -0.25 con la suspensión en reposo.

export const DESIGNS = {
  // Coupé de motor delantero y propulsión: morro largo y bajo, faros escamoteables, cola corta.
  kaze: {
    id: 'kaze', name: 'Kaze RS', tagline: 'Coupé ligero de propulsión trasera',
    color: 0x1fb6ff,
    surface: true,   // modelado como superficie suave (cars/coupe.js), si no hay modelo 3D cargado
    // Modelo 3D de base (MMC Works, CC-BY): escala para que la batalla y las ruedas cuadren con la física.
    glb: { key: 'coupe', s: 0.878, z: 0.286, plates: { front: [0, 0.33, 2.09], rear: [0, 0.62, -2.6] }, exhaust: [0.609, 0.288, -2.44] },
    width: 1.9, length: [2.3, -2.24],
    wheels: { z: [1.3, -1.28], x: 0.76, radius: 0.335, rimK: 0.71, halfW: 0.125, rim: 'five', rimColor: 0xc9ccd4, caliper: 0xd02a2a },
    archR: 0.37, sill: -0.44,
    // Línea superior de la carrocería (sin cabina), de delante hacia atrás.
    hood: [[2.1, 0.07], [1.72, 0.165], [1.32, 0.235], [0.95, 0.275]],
    nose: { tip: [2.215, -0.1], lip: [2.1, -0.43], top: [2.19, 0.01] },
    // Frontal y trasera reales (de abajo arriba / de arriba abajo); true = arista viva.
    front: [[2.1, -0.43], [2.19, -0.37, true], [2.215, -0.22], [2.21, -0.04, true], [2.19, -0.03, true], [2.19, 0.01], [2.15, 0.055, true]],
    rear: [[-2.255, 0.385, true], [-2.27, 0.33], [-2.285, 0.08, true], [-2.33, 0.06, true], [-2.35, -0.08], [-2.34, -0.3, true], [-2.24, -0.43]],
    belt: [[0.88, 0.25], [-1.2, 0.27]],
    deck: [[-1.62, 0.365], [-2.12, 0.388], [-2.245, 0.39]],
    tail: { top: [-2.27, 0.33], mid: [-2.35, -0.05], low: [-2.24, -0.42] },
    // Cabina: base del parabrisas, borde superior, techo, luneta.
    // Medidas del modelo 3D (para la cabina de la vista de piloto).
    cabin: { wsBase: [0.6, 0.23], wsTop: [-0.09, 0.55], roofEnd: [-0.8, 0.61], rear: [-1.72, 0.38], baseW: 1.42, tumble: 0.3, bPillar: -0.6 },
    eyeY: 0.47,
    headlights: 'popup', taillights: 'bar', spoiler: 'duck', exhaust: [[-0.5, 1]],
    stripe: null, hoodVent: false, engineY: -0.08,
    stats: { mass: 1150, hp: 1, drive: 'RWD', grip: 1.0 },
  },
  // Gran turismo ancho y pesado, tracción total, aletas ensanchadas y alerón grande.
  tora: {
    id: 'tora', name: 'Tora GT4', tagline: 'Gran turismo de tracción total',
    color: 0x8a1022,
    width: 1.78, length: [2.27, -2.28],
    wheels: { z: [1.31, -1.305], x: 0.76, radius: 0.32, rim: 'mesh', rimColor: 0x8a8e96, caliper: 0xf0c020 },
    archR: 0.36, sill: -0.45, flare: 0.045,
    hood: [[2.14, 0.12], [1.8, 0.225], [1.35, 0.29], [0.95, 0.32]],
    nose: { tip: [2.285, -0.02], lip: [2.18, -0.43], top: [2.255, 0.07] },
    front: [[2.18, -0.43], [2.26, -0.37, true], [2.285, -0.2], [2.28, -0.02, true], [2.255, 0.0, true], [2.255, 0.07], [2.2, 0.11, true]],
    rear: [[-2.25, 0.405, true], [-2.265, 0.36], [-2.28, 0.1, true], [-2.325, 0.08, true], [-2.345, -0.06], [-2.335, -0.3, true], [-2.23, -0.43]],
    belt: [[0.88, 0.335], [-1.25, 0.37]],
    deck: [[-1.62, 0.4], [-2.12, 0.41], [-2.235, 0.41]],
    tail: { top: [-2.265, 0.36], mid: [-2.345, -0.04], low: [-2.23, -0.42] },
    cabin: { wsBase: [0.98, 0.32], wsTop: [0.12, 0.76], roofEnd: [-0.82, 0.755], rear: [-1.62, 0.405], baseW: 1.52, tumble: 0.24, bPillar: -0.45 },
    headlights: 'slim', taillights: 'quadBar', spoiler: 'wing', exhaust: [[-0.55, 1.3], [0.55, 1.3]],
    stripe: null, hoodVent: true, engineY: -0.04,
    stats: { mass: 1480, hp: 1.3, drive: 'AWD', grip: 1.1 },
  },
  // Compacto de tracción delantera: corto, alto, portón trasero casi vertical.
  hoshi: {
    id: 'hoshi', name: 'Hoshi SR', tagline: 'Compacto ágil de tracción delantera',
    color: 0xf2f0e8,
    width: 1.7, length: [2.06, -1.95],
    wheels: { z: [1.29, -1.28], x: 0.735, radius: 0.295, rim: 'fan', rimColor: 0xe8e8ee, caliper: 0x3a3a40 },
    archR: 0.335, sill: -0.44,
    hood: [[1.96, 0.13], [1.65, 0.23], [1.25, 0.29], [0.98, 0.315]],
    nose: { tip: [2.08, 0.0], lip: [1.99, -0.41], top: [2.05, 0.07] },
    front: [[1.99, -0.41], [2.06, -0.35, true], [2.08, -0.22], [2.075, -0.1, true], [2.055, -0.085, true], [2.05, 0.07], [2.0, 0.115, true]],
    rear: [[-1.9, 0.385, true], [-1.92, 0.35], [-1.935, 0.0, true], [-1.975, -0.02, true], [-1.99, -0.12], [-1.98, -0.3, true], [-1.9, -0.41]],
    belt: [[0.9, 0.33], [-1.45, 0.37]],
    deck: [[-1.7, 0.39], [-1.86, 0.395]],
    tail: { top: [-1.92, 0.35], mid: [-1.99, -0.1], low: [-1.9, -0.41] },
    cabin: { wsBase: [1.0, 0.315], wsTop: [0.22, 0.77], roofEnd: [-1.2, 0.765], rear: [-1.86, 0.4], baseW: 1.46, tumble: 0.2, bPillar: -0.38, hatch: true },
    headlights: 'round', taillights: 'tall', spoiler: 'roof', exhaust: [[-0.45, 1]],
    stripe: 0xd02a2a, hoodVent: false, engineY: 0.0,
    stats: { mass: 980, hp: 0.85, drive: 'FWD', grip: 0.95 },
  },
};

// Tora GT4: sobre la misma base que el Kaze, con morro más corto y alerón de ala.
DESIGNS.tora = { ...DESIGNS.tora, glb: { ...DESIGNS.kaze.glb, mods: { nose: 0.1, spoiler: 'wing' } },
  wheels: { ...DESIGNS.kaze.wheels, rim: 'mesh', rimColor: 0x2a2c30, caliper: 0xf0c020 },
  cabin: DESIGNS.kaze.cabin, belt: DESIGNS.kaze.belt, eyeY: DESIGNS.kaze.eyeY, engineY: DESIGNS.kaze.engineY };

// Coches sobre modelos "kit" de Daniel Zhabotinsky (CC BY 4.0). Cabina, ojos, suelo y ruedas se miden del modelo
// al construirlo (carModel.js). Ruedas propias del modelo con las llantas de serie.
const kit = (id, name, tagline, file, color, extra = {}) => ({ id, name, tagline, kit: file, color,
  wheels: { rim: 'five', rimColor: 0xc9ccd4, caliper: 0x3a3a40, rimK: 0.66, halfW: 0.12 }, headlights: 'fixed', ...extra });
Object.assign(DESIGNS, {
  hoshi: kit('hoshi', 'Hoshi SR', 'Compacto ágil de tracción delantera', 'ace', 0xf2c200, { wheels: { rim: 'fan', rimColor: 0xe8e8ee, caliper: 0x3a3a40, rimK: 0.66, halfW: 0.11 } }),
  tsubame: kit('tsubame', 'Tsubame 86', 'Berlina japonesa de propulsión trasera', 'kiri86', 0xb01818),
  mori: kit('mori', 'Mori SUV', 'Todocamino urbano', 'urban', 0xe07018),
  kuma: kit('kuma', 'Kuma 4x4', 'Todoterreno clásico', 'bokaroo', 0x2a8aa8),
  oni: kit('oni', 'Oni Lifted', 'Pick-up elevada', 'lifted', 0x1a2240),
  uma: kit('uma', 'Uma 67', 'Pony car americano', 'palomino', 0xc0201a),
  ryusei: kit('ryusei', 'Ryusei 57', 'Descapotable clásico americano', 'duntov', 0xb8141c),
  hinotori: kit('hinotori', 'Hinotori 455', 'Americano de los 70', 'phoenix', 0x101014),
  raijin: kit('raijin', 'Raijin 69', 'Muscle car americano', 'duke', 0x18181a),
  hako: kit('hako', 'Hako Van', 'Furgoneta de reparto', 'shvan', 0x202024),
  suzu: kit('suzu', 'Suzu 95', 'Utilitario de los 90', 'milano', 0x2a6a50),
  kaede: kit('kaede', 'Kaede 94', 'Berlina compacta de los 90', 'kiri94', 0x1c5a78),
  nami: kit('nami', 'Nami 95', 'Sedán compacto', 'olympic', 0x2a8a3a),
  ari: kit('ari', 'Ari W4', 'Microfurgoneta clásica', 'miner', 0x3a6aa8),
  kitsune: kit('kitsune', 'Kitsune SW 68', 'Ranchera clásica', 'sialia', 0xb03020),
  sakura: kit('sakura', 'Sakura 10', 'Berlina moderna', 'kiri10', 0xd8d0b8),
  hibari: kit('hibari', 'Hibari 07', 'Compacto deportivo', 'sigil', 0x2a78c8),
  kawa: kit('kawa', 'Kawa 88', 'Sedán familiar de los 80', 'riverside', 0x5a1820),
  tsuki: kit('tsuki', 'Tsuki 98', 'Sedán deportivo', 'tozzo', 0xc8ccd4),
  shogun: kit('shogun', 'Shogun 98', 'Berlina de lujo', 'carter', 0x141418),
  kuro: kit('kuro', 'Kuro 03', 'Berlina deportiva de lujo', 'trinity', 0x8a8e96),
  suzume: kit('suzume', 'Suzume 96', 'Barchetta de techo abierto', 'stinger', 0xe0b020),
  kaminari: kit('kaminari', 'Kaminari 00', 'Roadster de motor central', 'roadster', 0x2050d0),
  arashi: kit('arashi', 'Arashi V6', 'Coupé V6 de los 90', 'libeccio', 0x6a1830),
  hayate: kit('hayate', 'Hayate 70', 'Coupé clásico', 'sanremo', 0xd02018),
  taiga: kit('taiga', 'Taiga 90', 'Berlina americana V8', 'illinois', 0x2a3040),
  gin: kit('gin', 'Gin 80', 'Sedán americano de los 80', 'negotiator', 0x8a8a90),
  tetsu: kit('tetsu', 'Tetsu LT 80', 'Coupé americano de los 80', 'fairheaven', 0x6a2a20),
  kani: kit('kani', 'Kani 78', 'Coupé pick-up americano', 'elalamo', 0x101014),
  ookami: kit('ookami', 'Ookami 73', 'Muscle car de los 70', 'chapman', 0x3a2a18),
  ishi: kit('ishi', 'Ishi 89', 'Pick-up de los 80', 'conquer', 0xb02818),
  iwa: kit('iwa', 'Iwa Pickup', 'Pick-up grande 4x4', 'mdpickup', 0x1a2a5a),
  tanuki: kit('tanuki', 'Tanuki Lifted', 'Pick-up clásica elevada', 'rancher80', 0xe09020),
  shokunin: kit('shokunin', 'Shokunin', 'Pick-up de servicio', 'mdutil', 0xd8d8dc),
  hakobi: kit('hakobi', 'Hakobi 3000', 'Camión de reparto', 'lct95', 0xe8e8ec),
});

export const CAR_ORDER = ['kaze', 'tora', 'hoshi', 'tsubame', 'mori', 'kuma', 'oni', 'uma', 'ryusei', 'hinotori', 'raijin', 'hako',
  'suzu', 'kaede', 'nami', 'ari', 'kitsune', 'sakura', 'hibari', 'kawa', 'tsuki', 'shogun', 'kuro', 'suzume', 'kaminari', 'arashi', 'hayate', 'taiga', 'gin', 'tetsu', 'kani', 'ookami', 'ishi', 'iwa', 'tanuki', 'shokunin', 'hakobi'];
// Archivo de modelo 3D que necesita cada coche (para cargarlo antes de construirlo).
export const modelKeyOf = id => { const d = DESIGNS[id] || DESIGNS.kaze; return d.kit || d.glb?.key || null; };
