// Motor + caja de cambios automática. Sin dependencias: se puede probar en Node.

export const GEAR_RATIOS = [3.25, 2.15, 1.55, 1.18, 0.95, 0.78];
export const REVERSE_RATIO = 3.1;
export const FINAL_DRIVE = 3.9;
const EFFICIENCY = 0.85;

// Turbo: niveles 0 (de serie) a 3. Se usa en el punto 5 (garaje).
export const TURBO_LEVELS = [
  { name: 'De serie', boost: 0.0, spool: 0.0 },
  { name: 'Turbo S1', boost: 0.25, spool: 0.45 },
  { name: 'Turbo S2', boost: 0.45, spool: 0.7 },
  { name: 'Turbo S3', boost: 0.7, spool: 1.0 },
];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export class Engine {
  constructor(spec = {}) {
    this.spec = { idle: 900, redline: 7200, peakTorque: 230, peakRpm: 5000, ...spec };
    this.turboLevel = 0;
    this.powerMult = 1;     // escape: un poco más de potencia
    this.rpm = this.spec.idle;
    this.gear = 1;          // 1..6, -1 = marcha atrás
    this.shiftTimer = 0;    // tiempo sin fuerza mientras cambia
    this.boost = 0;         // presión de turbo 0..1 (con retardo)
    this.limiter = false;
    this.mode = 'auto';     // 'auto' | 'manual'
    this.pending = null;    // cambio en curso { to, t }: la mano va a la palanca antes de cambiar
    this.onShift = null;    // callback(from, to) al empezar un cambio (animación + sonido)
  }

  static HAND_TIME = 0.16;  // la mano llega a la palanca
  static CUT_TIME = 0.14;   // tras meter la marcha, embrague aún pisado

  get shifting() { return !!this.pending || this.shiftTimer > 0; }

  // Empieza un cambio: corta gas, la mano va a la palanca y luego entra la marcha.
  requestShift(to) {
    if (this.pending || to === this.gear || to === 0 || to > GEAR_RATIOS.length || to < -1) return false;
    this.pending = { to, t: Engine.HAND_TIME };
    this.onShift?.(this.gear, to);
    return true;
  }

  // Cambio manual. speed en m/s. Devuelve false si no se permite (p. ej. pasarse de vueltas).
  shiftUp(speed) {
    if (this.gear === -1) return Math.abs(speed) < 1 && this.requestShift(1);
    return this.requestShift(this.gear + 1);
  }
  shiftDown(speed, wheelRadius = 0.33) {
    if (this.gear === 1) return Math.abs(speed) < 1 && this.requestShift(-1);
    if (this.gear <= 0) return false;
    const rpmAfter = Math.abs(speed) / wheelRadius * 60 / (2 * Math.PI) * GEAR_RATIOS[this.gear - 2] * FINAL_DRIVE;
    if (rpmAfter > this.spec.redline + 300) return false; // protección del motor
    return this.requestShift(this.gear - 1);
  }

  // Par base (Nm) según rpm, curva de motor atmosférico.
  baseTorque(rpm) {
    const s = this.spec;
    const x = rpm / s.peakRpm;
    const f = x < 1 ? 0.6 + 0.4 * Math.sin(x * Math.PI / 2) : 1 - 0.35 * ((x - 1) / 0.5) ** 2;
    return s.peakTorque * clamp(f, 0.3, 1);
  }

  torque(rpm) {
    const t = TURBO_LEVELS[this.turboLevel];
    return this.baseTorque(rpm) * (1 + t.boost * this.boost) * this.powerMult;
  }

  ratio() {
    return (this.gear < 0 ? REVERSE_RATIO : GEAR_RATIOS[this.gear - 1]) * FINAL_DRIVE;
  }

  /**
   * dt: segundos. throttle 0..1. speed: m/s hacia delante (negativo = atrás).
   * wantReverse: el jugador pide marcha atrás. Devuelve fuerza total en ruedas motrices (N, con signo).
   */
  update(dt, throttle, speed, wheelRadius, wantReverse) {
    const s = this.spec;
    // Cambio en curso: cuando la mano llega, entra la marcha.
    if (this.pending) {
      this.pending.t -= dt;
      if (this.pending.t <= 0) { this.gear = this.pending.to; this.pending = null; this.shiftTimer = Engine.CUT_TIME; }
    }
    // Automático: marcha atrás solo casi parado.
    if (this.mode === 'auto' && !this.pending) {
      if (wantReverse && speed < 0.5 && this.gear > 0) this.requestShift(-1);
      else if (!wantReverse && this.gear < 0 && speed > -0.5) this.requestShift(1);
    }

    const wheelRpm = Math.abs(speed) / wheelRadius * 60 / (2 * Math.PI);
    const coupled = wheelRpm * this.ratio();
    // Embrague: a baja velocidad el motor sube de vueltas aunque las ruedas no.
    const clutchRpm = s.idle + throttle * 2600;
    const target = Math.max(coupled, coupled < clutchRpm ? clutchRpm * (1 - smooth(0, 2500, coupled)) + coupled * smooth(0, 2500, coupled) : coupled, s.idle);
    this.rpm += (Math.min(target, s.redline + 200) - this.rpm) * Math.min(1, dt * 12);

    // Cambio automático (solo marchas hacia delante).
    if (this.shiftTimer > 0) this.shiftTimer -= dt;
    else if (this.mode === 'auto' && !this.pending && this.gear > 0) {
      if (this.rpm > s.redline - 600 && this.gear < GEAR_RATIOS.length) this.requestShift(this.gear + 1);
      else if (coupled < 2600 && this.gear > 1 && wheelRpm * GEAR_RATIOS[this.gear - 2] * FINAL_DRIVE < s.redline - 1200) this.requestShift(this.gear - 1);
    }

    // Turbo: la presión sube con rpm y acelerador, con retardo (lag).
    const t = TURBO_LEVELS[this.turboLevel];
    const boostTarget = t.boost > 0 ? throttle * smooth(2200, 4200, this.rpm) : 0;
    const rate = boostTarget > this.boost ? 0.8 + 1.6 * t.spool : 4;
    this.boost += (boostTarget - this.boost) * Math.min(1, dt * rate);

    this.limiter = this.rpm >= s.redline;
    if (this.shifting || this.limiter) return 0;
    const force = this.torque(this.rpm) * throttle * this.ratio() * EFFICIENCY / wheelRadius;
    return this.gear < 0 ? -force : force;
  }
}
