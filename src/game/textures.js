// Texturas pixel-art generadas por código (sin archivos externos).
import * as THREE from 'three';

export function rng(seed) { // mulberry32: ciudad igual en cada partida
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

function canvasTex(w, h, draw, { repeat = false, nearest = true, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (nearest) { t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter; }
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function asphaltTex() {
  const r = rng(7);
  return canvasTex(64, 64, (x, w, h) => {
    x.fillStyle = '#1c1b22'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { const v = 22 + r() * 26 | 0; x.fillStyle = `rgb(${v},${v},${v + 6})`; x.fillRect(r() * w | 0, r() * h | 0, 1, 1); }
    for (let i = 0; i < 3; i++) { x.fillStyle = '#141318'; x.fillRect(r() * w | 0, r() * h | 0, 6 + r() * 10 | 0, 1); } // grietas
  }, { repeat: true });
}

export function paveTex() {
  return canvasTex(32, 32, (x) => {
    x.fillStyle = '#5a5866'; x.fillRect(0, 0, 32, 32);
    x.fillStyle = '#46444f';
    for (let i = 0; i < 32; i += 8) { x.fillRect(0, i, 32, 1); x.fillRect(i + (i / 8 % 2) * 4, 0, 1, 32); }
  }, { repeat: true });
}

// Ventanas: 8x8 celdas; la celda (0,0) es pared (para el techo). wall = color base; lit = emisivo.
export function windowTex(seed, warm) {
  const r = rng(seed), lit = [], S = 16;
  for (let i = 0; i < 64; i++) lit.push(i > 0 && r() < 0.42);
  const map = canvasTex(128, 128, (x) => {
    x.fillStyle = '#9c98a8'; x.fillRect(0, 0, 128, 128);
    for (let i = 1; i < 64; i++) { const cx = (i % 8) * S, cy = (i / 8 | 0) * S; x.fillStyle = '#1a1c28'; x.fillRect(cx + 3, cy + 4, S - 6, S - 7); }
  }, { repeat: true });
  const cols = warm ? ['#ffd89a', '#ffc070', '#fff0c8'] : ['#cfe8ff', '#a8d0ff', '#f4f8ff'];
  const emissive = canvasTex(128, 128, (x) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, 128, 128);
    for (let i = 1; i < 64; i++) if (lit[i]) {
      const cx = (i % 8) * S, cy = (i / 8 | 0) * S;
      x.fillStyle = cols[(r() * 3) | 0]; x.globalAlpha = 0.45 + r() * 0.55;
      x.fillRect(cx + 3, cy + 4, S - 6, S - 7);
      if (r() < 0.4) { x.fillStyle = '#000'; x.globalAlpha = 0.6; x.fillRect(cx + 3, cy + 4, (S - 6) / 2 | 0, S - 7); } // cortina
    }
  }, { repeat: true });
  return { map, emissive };
}

// Letreros de neón (palabras genéricas, sin marcas). Vertical: 8 celdas de 64x256.
export const V_WORDS = ['ラーメン', 'カラオケ', '居酒屋', '寿司', 'ホテル', 'ゲーム', '焼肉', '薬'];
export const H_WORDS = ['ネオン', '酒場', '珈琲', '駐車場'];
export const NEON = ['#ff3fd0', '#3ff0ff', '#ffe23f', '#ff5a3f', '#7d5cff', '#3fff8a', '#ff3f6a', '#ffffff'];
const FONT = '"WenQuanYi Zen Hei","Hiragino Sans","Yu Gothic","Meiryo","Noto Sans JP",sans-serif';

export function signAtlasV() {
  return canvasTex(512, 256, (x) => {
    V_WORDS.forEach((w, i) => {
      const ox = i * 64, col = NEON[i % NEON.length];
      x.fillStyle = '#0a0614'; x.fillRect(ox, 0, 64, 256);
      x.strokeStyle = col; x.lineWidth = 3; x.strokeRect(ox + 4, 4, 56, 248);
      x.fillStyle = col; x.font = `bold 40px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      const chars = [...w], step = Math.min(56, 230 / chars.length);
      chars.forEach((ch, k) => x.fillText(ch, ox + 32, 128 + (k - (chars.length - 1) / 2) * step));
    });
  }, { nearest: false });
}

export function signAtlasH() {
  return canvasTex(256, 256, (x) => {
    H_WORDS.forEach((w, i) => {
      const oy = i * 64, col = NEON[(i + 3) % NEON.length];
      x.fillStyle = '#0a0614'; x.fillRect(0, oy, 256, 64);
      x.strokeStyle = col; x.lineWidth = 3; x.strokeRect(4, oy + 4, 248, 56);
      x.fillStyle = col; x.font = `bold 40px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(w, 128, oy + 34);
    });
  }, { nearest: false });
}

// Marcas viales de un tramo (14 m de ancho x 56 m): bordes, línea central, carriles y pasos de cebra.
export function roadMarkTex() {
  return canvasTex(56, 224, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.fillStyle = '#e8e8e0';
    x.fillRect(3, 0, 1, h); x.fillRect(w - 4, 0, 1, h);                         // bordes
    for (let y = 20; y < h - 20; y += 12) { x.fillRect(14, y, 1, 6); x.fillRect(w - 15, y, 1, 6); } // carriles
    x.fillStyle = '#f0c040'; x.fillRect(27, 18, 1, h - 36); x.fillRect(29, 18, 1, h - 36); // central doble
    x.fillStyle = '#e8e8e0';
    for (const y0 of [2, h - 14]) for (let xx = 4; xx < w - 4; xx += 4) x.fillRect(xx, y0, 2, 12); // cebras
    x.fillRect(4, 16, 24, 1); x.fillRect(28, h - 17, 24, 1);                      // líneas de stop
  });
}

export function glowTex() {
  return canvasTex(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  }, { nearest: false, srgb: false });
}



// Escaparate de planta baja (8 m x 3 m): rótulo oscuro arriba, cristales iluminados, puerta, alguna persiana.
export function shopTex() {
  const r = rng(5);
  return canvasTex(64, 24, (x) => {
    x.fillStyle = '#101018'; x.fillRect(0, 0, 64, 24);
    for (let i = 0; i < 4; i++) {
      const ox = i * 16;
      if (r() < 0.2) { x.fillStyle = '#4a4852'; x.fillRect(ox + 1, 6, 14, 18); x.fillStyle = '#3a3842'; for (let y = 7; y < 24; y += 2) x.fillRect(ox + 1, y, 14, 1); continue; }
      const g = x.createLinearGradient(0, 6, 0, 24); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#8a8a8a');
      x.fillStyle = g; x.fillRect(ox + 1, 6, 14, 17);
      x.fillStyle = '#101018'; x.fillRect(ox + 8, 6, 1, 17);
      if (r() < 0.5) { x.fillStyle = '#2a2a34'; x.fillRect(ox + 3, 12, 4, 11); } // silueta/estantería
    }
    x.fillStyle = '#ffffff'; x.globalAlpha = 0.25; x.fillRect(0, 1, 64, 4); // rótulo
  }, { repeat: true });
}
