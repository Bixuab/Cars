// Instrumento del HUD (abajo a la derecha): arco de revoluciones con zona roja y luces de cambio,
// marcha grande, velocidad digital, presión de turbo y modo de cambio. Estilo propio de neón.
export class Gauges {
  constructor(parent) {
    this.el = document.createElement('div'); this.el.id = 'gauges';
    this.c = document.createElement('canvas'); this.c.width = 520; this.c.height = 360;
    this.el.appendChild(this.c); parent.appendChild(this.el);
    this.x = this.c.getContext('2d');
    this.last = '';
  }

  draw(kmh, rpm, gear, redline, boost, mode, turbo) {
    const t = performance.now() / 1000;
    const flash = rpm > redline - 250 && Math.floor(t * 10) % 2 === 0;
    const key = `${Math.round(kmh)}|${Math.round(rpm / 40)}|${gear}|${Math.round(boost * 30)}|${mode}|${flash}`;
    if (key === this.last) return; this.last = key;
    const x = this.x, W = 520, cx = 300, cy = 220, R = 170;
    x.clearRect(0, 0, W, 360);
    const max = Math.ceil((redline + 1000) / 1000) * 1000;
    const a0 = Math.PI * 0.8, a1 = Math.PI * 2.05, A = v => a0 + (a1 - a0) * Math.min(1, Math.max(0, v / max));
    // Fondo translúcido.
    const bg = x.createRadialGradient(cx, cy, 40, cx, cy, R + 30);
    bg.addColorStop(0, 'rgba(8,6,18,0.75)'); bg.addColorStop(0.85, 'rgba(8,6,18,0.55)'); bg.addColorStop(1, 'rgba(8,6,18,0)');
    x.fillStyle = bg; x.beginPath(); x.arc(cx, cy, R + 30, 0, Math.PI * 2); x.fill();
    // Pista del arco y zona roja.
    x.lineCap = 'butt';
    x.lineWidth = 22; x.strokeStyle = 'rgba(255,255,255,0.08)'; x.beginPath(); x.arc(cx, cy, R, a0, a1); x.stroke();
    x.strokeStyle = 'rgba(255,40,70,0.35)'; x.beginPath(); x.arc(cx, cy, R, A(redline), a1); x.stroke();
    // Relleno por segmentos: cian → magenta → rojo.
    const segs = 48, filled = rpm / max;
    for (let i = 0; i < segs; i++) {
      const f0 = i / segs, f1 = (i + 0.8) / segs;
      if (f0 > filled) break;
      const v = f0 * max, col = v >= redline ? '#ff2848' : v >= redline - 1500 ? '#ff4fd8' : '#3ff0ff';
      x.strokeStyle = col; x.shadowColor = col; x.shadowBlur = 10;
      x.beginPath(); x.arc(cx, cy, R, a0 + (a1 - a0) * f0, a0 + (a1 - a0) * Math.min(f1, filled)); x.stroke();
    }
    x.shadowBlur = 0;
    // Marcas y números (×1000).
    x.fillStyle = '#d8dcf0'; x.font = 'bold 18px ui-monospace,monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
    for (let v = 0; v <= max; v += 500) {
      const a = A(v), major = v % 1000 === 0;
      x.strokeStyle = v >= redline ? '#ff6070' : '#c8cce0'; x.lineWidth = major ? 3 : 1.5;
      const r0 = R - 14 - (major ? 12 : 5);
      x.beginPath(); x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); x.lineTo(cx + Math.cos(a) * (R - 14), cy + Math.sin(a) * (R - 14)); x.stroke();
      if (major) { x.fillStyle = v >= redline ? '#ff6070' : '#d8dcf0'; x.fillText(v / 1000, cx + Math.cos(a) * (R - 44), cy + Math.sin(a) * (R - 44)); }
    }
    // Luces de cambio (arriba del arco).
    const lights = 8, start = redline - 2000;
    for (let i = 0; i < lights; i++) {
      const on = rpm >= start + (2000 / lights) * i;
      const col = i < 3 ? '#3fff8a' : i < 6 ? '#ffe23f' : '#ff2848';
      const lx = cx - 105 + i * 30, ly = 22;
      x.fillStyle = flash ? '#ff2848' : on ? col : 'rgba(255,255,255,0.1)';
      x.shadowColor = x.fillStyle; x.shadowBlur = on || flash ? 12 : 0;
      x.beginPath(); x.arc(lx, ly, 9, 0, Math.PI * 2); x.fill();
    }
    x.shadowBlur = 0;
    // Marcha grande.
    const g = gear < 0 ? 'R' : gear === 0 ? 'N' : String(gear);
    x.fillStyle = flash ? '#ff2848' : '#ffffff'; x.shadowColor = '#3ff0ff'; x.shadowBlur = 16;
    x.font = 'bold 120px ui-monospace,monospace'; x.fillText(g, cx, cy - 8); x.shadowBlur = 0;
    // Velocidad digital.
    x.font = 'bold 46px ui-monospace,monospace'; x.fillStyle = '#3ff0ff';
    x.textAlign = 'right'; x.fillText(String(Math.round(kmh)), cx + 64, cy + 84);
    x.font = 'bold 16px ui-monospace,monospace'; x.textAlign = 'left'; x.fillStyle = '#9aa0c0'; x.fillText('km/h', cx + 70, cy + 92);
    x.textAlign = 'center'; x.fillStyle = mode === 'auto' ? '#3fff8a' : '#ffe23f'; x.fillText(mode === 'auto' ? 'AUTO' : 'MANUAL', cx, cy + 124);
    // Turbo: barra vertical a la izquierda (solo si lleva turbo).
    if (turbo) {
      const bx = 40, by = 110, bh = 200;
      x.fillStyle = 'rgba(8,6,18,0.6)'; x.fillRect(bx - 6, by - 6, 32, bh + 34);
      x.fillStyle = 'rgba(255,255,255,0.1)'; x.fillRect(bx, by, 20, bh);
      const h = bh * Math.min(1, Math.max(0, boost));
      const gr = x.createLinearGradient(0, by + bh, 0, by); gr.addColorStop(0, '#3ff0ff'); gr.addColorStop(1, '#ff4fd8');
      x.fillStyle = gr; x.fillRect(bx, by + bh - h, 20, h);
      x.fillStyle = '#9aa0c0'; x.font = 'bold 13px ui-monospace,monospace'; x.textAlign = 'center'; x.fillText('BOOST', bx + 10, by + bh + 16);
    }
  }
}
