// Guardado de partida. Ahora: localStorage del navegador.
// Para Steam (app de escritorio) se cambiará por un archivo en la carpeta del usuario + Steam Cloud.
const KEY = 'tokyodrop.save.v1';
const DEFAULT = { money: 0, jobsDone: 0, turboLevel: 0, turbosOwned: [0] };

export function loadGame() {
  try { return { ...DEFAULT, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULT }; }
}
export function saveGame(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; }
}
// ¿Hay partida guardada? (para ofrecer el coche de inicio solo en partidas nuevas)
export function hasSave() { try { return !!localStorage.getItem(KEY); } catch { return false; } }
