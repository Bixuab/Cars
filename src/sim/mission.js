// Encargos: un contacto escribe, recoges el producto (ficticio), lo entregas y cobras.
// Lógica pura (sin DOM) para poder probarla en Node.

export const CONTACTS = ['Kenji', 'Aiko', 'Ren', 'Mika'];
// Productos y marcas inventados.
export const PRODUCTS = ['3 cajas de NeoMochi', 'discos de vinilo raros', 'piezas de radio vintage', 'un pedido de ramen Kumo', 'figuras de colección Tanuki-Bot'];
export const ZONE_R = 7;        // radio de la zona (m)
export const STOP_KMH = 4;      // hay que pararse dentro
export const LOAD_TIME = 2;     // segundos cargando/descargando
export const OFFER_DELAY = 4;   // segundos hasta el siguiente mensaje

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Pago según el tamaño del pedido (1, 2 o 3 lotes).
export const SIZE_PAY = [1, 1.7, 2.4, 3.0];

export class MissionSystem {
  constructor(stops, rand = Math.random) {
    this.stops = stops; this.rand = rand;
    this.state = 'waiting'; this.timer = OFFER_DELAY;
    this.job = null; this.messages = []; this.money = 0;
    this.cargo = 1;   // paquetes que caben en tu coche: los coches grandes reciben pedidos más grandes
  }

  pick(arr) { return arr[(this.rand() * arr.length) | 0]; }

  // Crea un encargo: recogida a 60-250 m del coche, entrega a más de 220 m de la recogida.
  makeJob(carPos) {
    const near = this.stops.filter(s => { const d = dist(s, carPos); return d > 60 && d < 250; });
    const pickup = this.pick(near.length ? near : this.stops);
    const far = this.stops.filter(s => dist(s, pickup) > 220);
    const drop = this.pick(far.length ? far : this.stops);
    const d = dist(pickup, drop);
    const size = this.cargo > 1 ? 1 + ((this.rand() * this.cargo) | 0) : 1;
    const product = this.pick(PRODUCTS);
    return {
      contact: this.pick(CONTACTS), product: size > 1 ? `un pedido grande (${size} lotes) de ${product}` : product, pickup, drop, size,
      pay: Math.round((6000 + d * 18) * SIZE_PAY[size - 1] / 100) * 100,
      parTime: Math.round(d / 11 * 1.4 + 25), // segundos para cobrar el extra
    };
  }

  say(from, text) { this.messages.push({ from, text }); }

  accept() {
    if (this.state !== 'offer') return false;
    this.state = 'toPickup';
    this.say('Tú', 'Voy para allá.');
    this.say(this.job.contact, 'Te he marcado el punto de recogida en el GPS.');
    return true;
  }

  get target() {
    if (!this.job) return null;
    if (this.state === 'toPickup' || this.state === 'loading') return this.job.pickup;
    if (this.state === 'toDrop' || this.state === 'unloading') return this.job.drop;
    return null;
  }

  // dt en s, carPos {x,z}, kmh velocidad. Devuelve eventos para la interfaz/sonido.
  update(dt, carPos, kmh) {
    const ev = [];
    const inZone = this.target && dist(carPos, this.target) < ZONE_R;
    const stopped = Math.abs(kmh) < STOP_KMH;
    switch (this.state) {
      case 'waiting':
        if ((this.timer -= dt) <= 0) {
          this.job = this.makeJob(carPos); this.state = 'offer';
          const j = this.job;
          this.say(j.contact, `¿Estás libre? Necesito que muevas ${j.product}. Pago ¥${j.pay.toLocaleString('es-ES')}.`);
          this.say(j.contact, `Si llegas en menos de ${j.parTime} s, te doy un 30% extra.`);
          ev.push('message');
        }
        break;
      case 'toPickup':
        if (inZone && stopped) { this.state = 'loading'; this.timer = LOAD_TIME; ev.push('loading'); }
        break;
      case 'loading':
        if (!inZone || !stopped) { this.state = 'toPickup'; ev.push('cancelLoad'); break; }
        if ((this.timer -= dt) <= 0) {
          this.state = 'toDrop'; this.job.clock = 0;
          this.say(this.job.contact, '¡Cargado! Ahora llévalo al punto de entrega. Corre.');
          ev.push('picked', 'message');
        }
        break;
      case 'toDrop':
        this.job.clock += dt;
        if (inZone && stopped) { this.state = 'unloading'; this.timer = LOAD_TIME; ev.push('loading'); }
        break;
      case 'unloading':
        this.job.clock += dt;
        if (!inZone || !stopped) { this.state = 'toDrop'; ev.push('cancelLoad'); break; }
        if ((this.timer -= dt) <= 0) {
          const j = this.job, bonus = j.clock <= j.parTime ? Math.round(j.pay * 0.3) : 0;
          j.paid = j.pay + bonus; this.money += j.paid;
          this.say(j.contact, bonus ? `Rapidísimo. Te he pagado ¥${j.paid.toLocaleString('es-ES')} (incluye extra).` : `Entregado. Te he pagado ¥${j.paid.toLocaleString('es-ES')}.`);
          this.state = 'waiting'; this.timer = OFFER_DELAY * 2;
          ev.push('paid', 'message');
        }
        break;
    }
    return ev;
  }

  // Tiempo que queda para el extra (o null).
  get timeLeft() { return this.job && (this.state === 'toDrop' || this.state === 'unloading') ? this.job.parTime - this.job.clock : null; }
}
