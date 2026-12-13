// Móvil en pantalla (mensajes del contacto), GPS y dinero.
export class PhoneUI {
  constructor(root, onAccept) {
    root.insertAdjacentHTML('beforeend', `
      <div id="money"></div>
      <div id="gps"><div id="arrow">▲</div><div id="gpsTxt"></div></div>
      <div id="phone"><div id="phoneHead">MENSAJES</div><div id="msgs"></div><div id="phoneHint"></div><div id="bar"><i></i></div></div>`);
    this.el = id => document.getElementById(id);
    this.phone = this.el('phone'); this.msgs = this.el('msgs'); this.hint = this.el('phoneHint');
    this.arrow = this.el('arrow'); this.gps = this.el('gps'); this.gpsTxt = this.el('gpsTxt'); this.bar = this.el('bar');
    this.money = this.el('money'); this.shown = 0;
    this.phone.addEventListener('pointerdown', () => onAccept());
  }
  setMoney(v) { this.money.textContent = `¥ ${v.toLocaleString('es-ES')}`; }
  sync(messages) {
    for (; this.shown < messages.length; this.shown++) {
      const m = messages[this.shown], d = document.createElement('div');
      d.className = m.from === 'Tú' ? 'msg me' : 'msg';
      d.innerHTML = `<b></b><span></span>`;
      d.querySelector('b').textContent = m.from; d.querySelector('span').textContent = m.text;
      this.msgs.appendChild(d);
    }
    while (this.msgs.children.length > 4) this.msgs.firstChild.remove();
  }
  setHint(text) { this.hint.textContent = text; this.hint.hidden = !text; }
  setProgress(f) { this.bar.hidden = f == null; if (f != null) this.bar.firstChild.style.width = `${f * 100}%`; }
  // angle: ángulo del objetivo respecto al morro (rad, positivo = derecha). dist en m.
  setGps(angle, dist, label) {
    this.gps.hidden = angle == null;
    if (angle == null) return;
    this.arrow.style.transform = `rotate(${angle}rad)`;
    this.gpsTxt.textContent = `${label} · ${Math.round(dist)} m`;
  }
}
