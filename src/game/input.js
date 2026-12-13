// Teclado + botones táctiles. input.state se lee cada paso de física.
export class Input {
  constructor() {
    this.keys = new Set();
    this.touch = { throttle: 0, brake: 0, left: 0, right: 0, handbrake: 0 };
    this.override = null; // para pruebas automáticas
    this.pad = { throttle: 0, brake: 0, steer: 0, handbrake: 0 };
    this.padPrev = [];
    this.onPress = {};
    addEventListener('keydown', e => {
      if (!this.keys.has(e.code) && this.onPress[e.code]) this.onPress[e.code]();
      this.keys.add(e.code);
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
  }
  // Mando (Xbox/PlayStation/Steam Deck vía Gamepad API, distribución estándar). Llamar una vez por fotograma.
  // RT gas · LT freno · stick izq. dirección · B freno de mano · A aceptar · RB/LB marchas · Y cámara · X recolocar · View auto/manual · L3/R3 radio
  static PAD_PRESS = { 0: 'Enter', 1: 'Escape', 2: 'KeyR', 3: 'KeyC', 4: 'KeyQ', 5: 'KeyE', 8: 'KeyM', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight', 10: 'KeyG', 11: 'KeyH' };
  poll() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = this.gamepad = [...pads].find(p => p && p.connected);
    if (!gp) { this.pad = { throttle: 0, brake: 0, steer: 0, handbrake: 0 }; return; }
    const b = i => gp.buttons[i] ? gp.buttons[i].value : 0;
    const sx = gp.axes[0] || 0, dead = 0.12;
    const steer = Math.abs(sx) < dead ? 0 : Math.sign(sx) * (Math.abs(sx) - dead) / (1 - dead);
    this.pad = { throttle: b(7), brake: b(6), steer: steer || (b(15) - b(14)), handbrake: b(1) };
    for (const [i, code] of Object.entries(Input.PAD_PRESS)) {
      const down = b(+i) > 0.5;
      if (down && !this.padPrev[i]) this.onPress[code]?.();
      this.padPrev[i] = down;
    }
  }
  get state() {
    if (this.override) return { throttle: 0, brake: 0, steer: 0, handbrake: 0, ...this.override };
    const k = c => this.keys.has(c) ? 1 : 0, t = this.touch, p = this.pad;
    const keySteer = Math.max(k('KeyD'), k('ArrowRight'), t.right) - Math.max(k('KeyA'), k('ArrowLeft'), t.left);
    return {
      throttle: Math.max(k('KeyW'), k('ArrowUp'), t.throttle, p.throttle),
      brake: Math.max(k('KeyS'), k('ArrowDown'), t.brake, p.brake),
      steer: keySteer || p.steer,
      handbrake: Math.max(k('Space'), t.handbrake, p.handbrake),
    };
  }
  // Botones táctiles (móvil/tablet).
  buildTouch(root, actions) {
    if (!('ontouchstart' in window)) return;
    const mk = (label, key, css) => {
      const b = document.createElement('button');
      b.className = 'tbtn'; b.textContent = label; b.style.cssText = css;
      const on = v => e => { e.preventDefault(); this.touch[key] = v; };
      b.addEventListener('touchstart', on(1)); b.addEventListener('touchend', on(0)); b.addEventListener('touchcancel', on(0));
      root.appendChild(b);
    };
    mk('◀', 'left', 'left:16px;bottom:24px');
    mk('▶', 'right', 'left:110px;bottom:24px');
    mk('GAS', 'throttle', 'right:16px;bottom:24px');
    mk('FRENO', 'brake', 'right:110px;bottom:24px');
    mk('MANO', 'handbrake', 'right:16px;bottom:118px');
    const tap = (label, name, css) => {
      const b = document.createElement('button'); b.className = 'tbtn small'; b.textContent = label; b.style.cssText = css;
      b.addEventListener('touchstart', e => { e.preventDefault(); actions()?.[name]?.(); }); root.appendChild(b);
    };
    tap('▲', 'up', 'right:110px;bottom:118px');
    tap('▼', 'down', 'right:170px;bottom:118px');
    tap('A/M', 'mode', 'right:16px;top:50px');
  }
}
