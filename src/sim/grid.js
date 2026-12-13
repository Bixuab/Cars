// Medidas de la cuadrícula de calles (sin Three.js, para usarlas también en Node).
export const ROAD = 14, BLOCK = 56, CELL = ROAD + BLOCK, N = 6, WALK = 4, CURB = 0.15;
export const SIZE = N * CELL + ROAD;           // de borde a borde de la ciudad
export const HALF = SIZE / 2;
// Ejes de las calles (x para calles norte-sur, z para este-oeste).
export const ROAD_LINES = Array.from({ length: N + 1 }, (_, i) => -HALF + ROAD / 2 + i * CELL);
