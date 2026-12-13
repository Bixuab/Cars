// Datos de coches y piezas del garaje (sin DOM ni Three.js: se prueba en Node).
// Precios en yenes. Todos los nombres son inventados.

// Coches: diferencias reales de física (peso, potencia, tracción, agarre).
export const CARS = {
  kaze: { name: 'Kaze RS', price: 120000, mass: 1150, drive: 'RWD', grip: 1.0,
    engine: { peakTorque: 230, peakRpm: 5000, redline: 7200 }, wheelX: 0.76, wheelRadius: 0.335, rim: 'five',
    info: 'Coupé ligero de propulsión trasera. Equilibrado y fácil de derrapar.' },
  tora: { name: 'Tora GT4', price: 180000, mass: 1480, drive: 'AWD', grip: 1.12,
    engine: { peakTorque: 330, peakRpm: 4600, redline: 7000 }, wheelX: 0.76, wheelRadius: 0.335, rim: 'mesh',
    info: 'Gran turismo pesado con tracción total. Mucho empuje y muy estable.' },
  hoshi: { name: 'Hoshi SR', price: 60000, mass: 960, drive: 'FWD', grip: 0.95,
    engine: { peakTorque: 172, peakRpm: 6400, redline: 8200 }, rim: 'fan',
    info: 'Compacto muy ligero de tracción delantera. Gira rápido y estira mucho de vueltas.',
    wheelX: 0.705, wheelRadius: 0.298, wheelZ: [1.2025, -1.2025], half: { x: 0.84, z: 1.8 } },
  // Coches hechos sobre modelos 3D de Daniel Zhabotinsky (CC BY 4.0). Medidas de ruedas tomadas del modelo.
  kuma: { cargo: 2, name: 'Kuma 4x4', price: 140000, mass: 1650, drive: 'AWD', grip: 0.92,
    engine: { peakTorque: 340, peakRpm: 3200, redline: 5200 }, wheelX: 0.78, wheelRadius: 0.39, wheelZ: [1.3065, -1.3065], half: { x: 0.9, z: 2.1 }, rim: 'five',
    info: 'Todoterreno clásico de techo alto. Ruedas de campo, mucho par abajo y poca punta.' },
  oni: { cargo: 2, name: 'Oni Lifted', price: 220000, mass: 1950, drive: 'AWD', grip: 0.95,
    engine: { peakTorque: 480, peakRpm: 3400, redline: 5400 }, wheelX: 0.78, wheelRadius: 0.349, wheelZ: [1.4505, -1.4505], half: { x: 0.9, z: 2.25 }, rim: 'five',
    info: 'Pick-up elevada con V8 y barra de luces. Pesada, pero empuja como un camión.' },
  mori: { cargo: 2, name: 'Mori SUV', price: 110000, mass: 1420, drive: 'AWD', grip: 1.0,
    engine: { peakTorque: 260, peakRpm: 4200, redline: 6300 }, wheelX: 0.718, wheelRadius: 0.3265, wheelZ: [1.337, -1.337], half: { x: 0.86, z: 1.95 }, rim: 'five',
    info: 'Todocamino urbano con tracción total. Cómodo, estable y fácil.' },
  raijin: { name: 'Raijin 69', price: 260000, mass: 1620, drive: 'RWD', grip: 0.97,
    engine: { peakTorque: 560, peakRpm: 3800, redline: 6000 }, wheelX: 0.7785, wheelRadius: 0.3165, wheelZ: [1.467, -1.467], half: { x: 0.9, z: 2.45 }, rim: 'five',
    info: 'Muscle car americano con un V8 enorme. Empuje brutal y la cola siempre suelta.' },
  hinotori: { name: 'Hinotori 455', price: 230000, mass: 1580, drive: 'RWD', grip: 1.0,
    engine: { peakTorque: 500, peakRpm: 4000, redline: 6200 }, wheelX: 0.8555, wheelRadius: 0.3225, wheelZ: [1.37, -1.37], half: { x: 0.95, z: 2.3 }, rim: 'five',
    info: 'Americano de los 70 con capó con toma. V8 grande y ancho de vías.' },
  uma: { name: 'Uma 67', price: 170000, mass: 1380, drive: 'RWD', grip: 0.98,
    engine: { peakTorque: 400, peakRpm: 4200, redline: 6300 }, wheelX: 0.7555, wheelRadius: 0.3055, wheelZ: [1.4058, -1.4058], half: { x: 0.84, z: 2.2 }, rim: 'five',
    info: 'Pony car americano de los 60. Ligero para ser un V8 y muy divertido.' },
  ryusei: { name: 'Ryusei 57', price: 200000, mass: 1250, drive: 'RWD', grip: 0.96,
    engine: { peakTorque: 380, peakRpm: 4400, redline: 6200 }, wheelX: 0.754, wheelRadius: 0.3345, wheelZ: [1.366, -1.366], half: { x: 0.85, z: 2.1 }, rim: 'five',
    info: 'Descapotable clásico americano. Elegante, ligero y con un V8 suave.' },
  tsubame: { name: 'Tsubame 86', price: 70000, mass: 980, drive: 'RWD', grip: 0.97,
    engine: { peakTorque: 150, peakRpm: 5800, redline: 7800 }, wheelX: 0.711, wheelRadius: 0.2855, wheelZ: [1.2293, -1.2293], half: { x: 0.82, z: 2.0 }, rim: 'five',
    info: 'Berlina japonesa de los 80 de propulsión trasera. Poca potencia, derrapes fáciles.' },
  hako: { cargo: 3, name: 'Hako Van', price: 65000, mass: 2050, drive: 'RWD', grip: 0.9,
    engine: { peakTorque: 330, peakRpm: 3000, redline: 5000 }, wheelX: 0.829, wheelRadius: 0.351, wheelZ: [1.5675, -1.5675], half: { x: 0.95, z: 2.3 }, rim: 'five',
    info: 'Furgoneta grande de reparto. Lenta y pesada, pero lleva hasta 3 lotes: pedidos más grandes y mejor pagados.' },
};
export const CAR_IDS = ['kaze', 'tora', 'hoshi', 'tsubame', 'mori', 'kuma', 'oni', 'uma', 'ryusei', 'hinotori', 'raijin', 'hako'];
export const DRIVE_NAMES = { RWD: 'Propulsión trasera', FWD: 'Tracción delantera', AWD: 'Tracción total' };

// Escapes: cambia la pieza visible, el sonido y un poco la potencia.
export const EXHAUSTS = [
  { name: 'De serie', price: 0, power: 1.0, info: 'Silencioso, una salida discreta.' },
  { name: 'Escape E1 deportivo', price: 15000, power: 1.03, info: 'Salida doble, sonido más grave.' },
  { name: 'Escape E2 cat-back', price: 35000, power: 1.06, info: 'Tubos más anchos, ruge al acelerar.' },
  { name: 'Escape E3 titanio', price: 70000, power: 1.09, info: 'Línea completa de titanio azulado. Petardea al soltar gas.' },
];

// Llantas: diseños (con precio) y colores (gratis una vez comprado el diseño).
export const RIMS = {
  five: { name: 'Cinco radios', price: 0 },
  six: { name: 'Seis radios dobles', price: 18000 },
  mesh: { name: 'Malla cruzada', price: 28000 },
  dish: { name: 'Plato hondo', price: 32000 },
  fan: { name: 'Turbina', price: 24000 },
};
export const RIM_IDS = ['five', 'six', 'mesh', 'dish', 'fan'];
export const RIM_COLORS = [
  { name: 'Plata', hex: 0xc9ccd4 }, { name: 'Grafito', hex: 0x3a3c42 }, { name: 'Bronce', hex: 0xb08a4a },
  { name: 'Blanco', hex: 0xe8e8ee }, { name: 'Oro', hex: 0xd8b040 }, { name: 'Rojo', hex: 0xb02a30 },
];

// Tapicerías del interior (se ven en primera persona).
export const TRIMS = {
  negro: { name: 'Tela negra', price: 0, seat: 0x1c1b20, insert: 0x2a2930, dash: 0x22212a, accent: 0x55535e, rough: 0.95 },
  rojo: { name: 'Tela roja deportiva', price: 8000, seat: 0x1c1b20, insert: 0x9a1a24, dash: 0x22212a, accent: 0xc02030, rough: 0.95 },
  alcantara: { name: 'Alcántara gris', price: 15000, seat: 0x3a3a40, insert: 0x4a4a52, dash: 0x2c2c33, accent: 0x7a7a86, rough: 1.0 },
  cuero: { name: 'Cuero marrón', price: 22000, seat: 0x5a3220, insert: 0x6e4028, dash: 0x2a221e, accent: 0xb07a4a, rough: 0.55 },
  neon: { name: 'Cuero blanco y neón', price: 35000, seat: 0xd8d6d0, insert: 0xeeece6, dash: 0x1a1a22, accent: 0xff3fd0, rough: 0.5 },
};
export const TRIM_IDS = ['negro', 'rojo', 'alcantara', 'cuero', 'neon'];
