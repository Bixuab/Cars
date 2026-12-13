// Datos de coches y piezas del garaje (sin DOM ni Three.js: se prueba en Node).
// Precios en yenes. Todos los nombres son inventados.

// Coches: diferencias reales de física (peso, potencia, tracción, agarre).
export const CARS = {
  kaze: { name: 'Kaze RS', price: 0, mass: 1150, drive: 'RWD', grip: 1.0,
    engine: { peakTorque: 230, peakRpm: 5000, redline: 7200 }, wheelX: 0.79, wheelRadius: 0.335, rim: 'five',
    info: 'Coupé ligero de propulsión trasera. Equilibrado y fácil de derrapar.' },
  tora: { name: 'Tora GT4', price: 180000, mass: 1480, drive: 'AWD', grip: 1.12,
    engine: { peakTorque: 330, peakRpm: 4600, redline: 7000 }, wheelX: 0.78, wheelRadius: 0.32, rim: 'mesh',
    info: 'Gran turismo pesado con tracción total. Mucho empuje y muy estable.' },
  hoshi: { name: 'Hoshi SR', price: 90000, mass: 960, drive: 'FWD', grip: 0.95,
    engine: { peakTorque: 172, peakRpm: 6400, redline: 8200 }, wheelX: 0.75, wheelRadius: 0.295, rim: 'fan',
    info: 'Compacto muy ligero de tracción delantera. Gira rápido y estira mucho de vueltas.' },
};
export const CAR_IDS = ['kaze', 'tora', 'hoshi'];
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
