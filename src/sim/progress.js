// Progresión: experiencia (XP), niveles, coches de inicio y concesionarios. Lógica pura (sin DOM), se prueba en Node.
import { CARS } from './parts.js';

// Coches para elegir al empezar una partida nueva (uno de los tres).
export const STARTERS = ['hoshi', 'tsubame', 'hako'];

// XP total necesaria para llegar a cada nivel: 0, 1000, 3000, 6000, 10000... (cada nivel pide 1000 más que el anterior).
export const xpForLevel = lv => 500 * (lv - 1) * lv;
export function levelOf(xp = 0) { let lv = 1; while (xp >= xpForLevel(lv + 1)) lv++; return lv; }
// Progreso dentro del nivel actual (para la barra): { level, into, need }.
export function levelInfo(xp = 0) {
  const level = levelOf(xp), a = xpForLevel(level), b = xpForLevel(level + 1);
  return { level, into: xp - a, need: b - a };
}

// XP por encargo (según el pago y si llegaste a tiempo) y por carrera (más si ganas).
export const xpForJob = (pay, onTime) => Math.round(pay / 12 + (onTime ? 250 : 0));
export const xpForRace = (bet, won) => Math.round(won ? 400 + bet / 40 : 120);

// Suma XP a la partida y dice si subiste de nivel.
export function addXp(save, amount) {
  const before = levelOf(save.xp || 0);
  save.xp = (save.xp || 0) + amount;
  const after = levelOf(save.xp);
  return { level: after, levelUp: after > before, gained: amount };
}

// Concesionarios: cada uno vende un tipo de coche y se abre al llegar a su nivel.
// pos = calle e índice de manzana en la cuadrícula (main.js lo pasa a metros con ROAD_LINES).
export const DEALERS = [
  { id: 'japon', name: 'Shitamachi Motors', tagline: 'Japoneses y compactos', level: 1, color: 0x40e080, cars: ['hoshi', 'tsubame', 'mori', 'hako'], at: { road: 'z', line: 4, between: [4, 5] } },
  { id: 'campo', name: 'Yama 4x4 & Vans', tagline: 'Todoterrenos, pick-ups y furgonetas', level: 3, color: 0x8ac040, cars: ['kuma', 'oni', 'mori', 'hako'], at: { road: 'x', line: 5, between: [2, 3] } },
  { id: 'sport', name: 'Neon Sport', tagline: 'Coupés y GT', level: 5, color: 0x3fa8ff, cars: ['kaze', 'tora'], at: { road: 'x', line: 1, between: [4, 5] } },
  { id: 'usa', name: 'Route 246 Imports', tagline: 'Clásicos y muscle americanos', level: 7, color: 0xff6a3a, cars: ['uma', 'ryusei', 'hinotori', 'raijin'], at: { road: 'z', line: 1, between: [4, 5] } },
];
export const dealerById = id => DEALERS.find(d => d.id === id);
export const dealerOpen = (dealer, save) => levelOf(save.xp || 0) >= dealer.level;

// Paquetes que caben en cada coche (encargos más grandes pagan más). Por defecto 1.
export const cargoOf = id => CARS[id]?.cargo || 1;

// Posición (metros) de un concesionario: en su calle, entre dos cruces, pegado a la acera derecha.
export function dealerPos(dealer, lines) {
  const { road, line, between: [a, b] } = dealer.at, mid = (lines[a] + lines[b]) / 2;
  return road === 'z' ? { x: lines[line] - 3.5, z: mid } : { x: mid, z: lines[line] - 3.5 };
}
