// Tienda del garaje: turbos (3 niveles con precio). Lógica pura, sin DOM.
import { TURBO_LEVELS } from './engine.js';

export const TURBO_PRICES = [0, 25000, 60000, 120000]; // ¥
export const TURBO_INFO = [
  'Admisión de serie con filtro de aire.',
  'Turbo pequeño: entra rápido, empuje suave.',
  'Turbo mediano con intercooler: más presión.',
  'Turbo grande de competición: mucho empuje, algo de retraso.',
];

export function turboName(level) { return TURBO_LEVELS[level].name; }

// Compra o monta un turbo. Modifica save (money, turbosOwned, turboLevel). Devuelve { ok, reason, spent }.
export function buyOrEquipTurbo(save, level) {
  if (level < 0 || level >= TURBO_PRICES.length) return { ok: false, reason: 'No existe' };
  save.turbosOwned = save.turbosOwned || [0];
  if (save.turboLevel === level) return { ok: false, reason: 'Ya está montado' };
  if (save.turbosOwned.includes(level)) { save.turboLevel = level; return { ok: true, spent: 0 }; }
  const price = TURBO_PRICES[level];
  if (save.money < price) return { ok: false, reason: `Te faltan ¥${(price - save.money).toLocaleString('es-ES')}` };
  save.money -= price;
  save.turbosOwned.push(level);
  save.turboLevel = level;
  return { ok: true, spent: price };
}
