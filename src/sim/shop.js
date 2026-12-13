// Tienda del garaje: coches, turbos, escapes, llantas y tapicerías. Lógica pura, sin DOM.
// Guardado: los campos de mejoras del coche ACTIVO están arriba (save.turboLevel, save.exhaustLevel...);
// al cambiar de coche se guardan en save.cars[id] y se cargan los del nuevo. Así las mejoras van por coche.
import { TURBO_LEVELS } from './engine.js';
import { CARS, EXHAUSTS, RIMS, TRIMS } from './parts.js';

export const TURBO_PRICES = [0, 25000, 60000, 120000]; // ¥
export const TURBO_INFO = [
  'Admisión de serie con filtro de aire.',
  'Turbo pequeño: entra rápido, empuje suave.',
  'Turbo mediano con intercooler: más presión.',
  'Turbo grande de competición: mucho empuje, algo de retraso.',
];
export function turboName(level) { return TURBO_LEVELS[level].name; }

const yen = v => `¥${v.toLocaleString('es-ES')}`;
const UPGRADE_KEYS = ['turboLevel', 'turbosOwned', 'exhaustLevel', 'exhaustsOwned', 'rim', 'rimsOwned', 'rimColor', 'trim', 'trimsOwned'];
export function defaultUpgrades(carId) {
  const rim = CARS[carId]?.rim || 'five';
  return { turboLevel: 0, turbosOwned: [0], exhaustLevel: 0, exhaustsOwned: [0], rim, rimsOwned: [rim], rimColor: null, trim: 'negro', trimsOwned: ['negro'] };
}

// Completa una partida antigua con los campos nuevos (sin perder lo que había).
export function normalizeSave(save) {
  save.car = CARS[save.car] ? save.car : 'kaze';
  save.carsOwned = save.carsOwned?.length ? save.carsOwned : ['kaze'];
  if (!save.carsOwned.includes(save.car)) save.carsOwned.push(save.car);
  save.cars = save.cars || {};
  const def = defaultUpgrades(save.car);
  for (const k of UPGRADE_KEYS) if (save[k] === undefined) save[k] = Array.isArray(def[k]) ? [...def[k]] : def[k];
  return save;
}

// Compra o monta: si ya se tiene, se monta gratis; si no, se paga.
function buyOrEquip(save, ownedKey, curKey, value, price) {
  save[ownedKey] = save[ownedKey] || [];
  if (save[curKey] === value) return { ok: false, reason: 'Ya está montado' };
  if (save[ownedKey].includes(value)) { save[curKey] = value; return { ok: true, spent: 0 }; }
  if (save.money < price) return { ok: false, reason: `Te faltan ${yen(price - save.money)}` };
  save.money -= price;
  save[ownedKey].push(value);
  save[curKey] = value;
  return { ok: true, spent: price };
}

export function buyOrEquipTurbo(save, level) {
  if (level < 0 || level >= TURBO_PRICES.length) return { ok: false, reason: 'No existe' };
  save.turbosOwned = save.turbosOwned || [0];
  return buyOrEquip(save, 'turbosOwned', 'turboLevel', level, TURBO_PRICES[level]);
}
export function buyOrEquipExhaust(save, level) {
  if (!EXHAUSTS[level]) return { ok: false, reason: 'No existe' };
  save.exhaustsOwned = save.exhaustsOwned || [0];
  return buyOrEquip(save, 'exhaustsOwned', 'exhaustLevel', level, EXHAUSTS[level].price);
}
export function buyOrEquipRim(save, id) {
  if (!RIMS[id]) return { ok: false, reason: 'No existe' };
  return buyOrEquip(save, 'rimsOwned', 'rim', id, RIMS[id].price);
}
export function buyOrEquipTrim(save, id) {
  if (!TRIMS[id]) return { ok: false, reason: 'No existe' };
  return buyOrEquip(save, 'trimsOwned', 'trim', id, TRIMS[id].price);
}
// Color de llanta: gratis.
export function setRimColor(save, hex) { save.rimColor = hex; return { ok: true, spent: 0 }; }

// Elegir coche: si es tuyo se cambia; si no, se compra. Las mejoras de cada coche se guardan aparte.
export function buyOrSelectCar(save, id) {
  normalizeSave(save);
  const car = CARS[id];
  if (!car) return { ok: false, reason: 'No existe' };
  if (save.car === id) return { ok: false, reason: 'Ya es tu coche' };
  let spent = 0;
  if (!save.carsOwned.includes(id)) {
    if (save.money < car.price) return { ok: false, reason: `Te faltan ${yen(car.price - save.money)}` };
    save.money -= car.price; spent = car.price; save.carsOwned.push(id);
  }
  const cur = {}; for (const k of UPGRADE_KEYS) cur[k] = save[k];
  save.cars[save.car] = cur;
  const next = save.cars[id] || defaultUpgrades(id);
  for (const k of UPGRADE_KEYS) save[k] = Array.isArray(next[k]) ? [...next[k]] : next[k];
  save.car = id;
  return { ok: true, spent };
}
