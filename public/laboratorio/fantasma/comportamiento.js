// El carácter del fantasma: recibe lo que ve la cámara y decide qué hace.
// Es la traducción, línea por línea, de proyectos/12-fantasma-de-tinta/comportamiento.py (allí está
// explicado cada gesto): mismos nombres, mismas constantes y el mismo azar. prueba.py comprueba que los
// dos hagan lo mismo cuadro a cuadro; si se cambia uno, se cambia el otro.
import { Azar } from './azar.js';

export const CARA = [0.5, 0.40];
export const ZONA = [0.19, 0.34];
export const ENTRA = 0.20, SALE = 0.40;
export const AUSENCIA = 1.2;
export const DESPEDIDA = 2.5;
export const NADIE = {
  hay: 0.0, x: 0.0, y: 0.0, cerca: 0.0, mx: 0.5, my: 0.5, fiable: 0.0,
  ojo_i: 0.0, ojo_d: 0.0, sonrisa: 0.0, boca: 0.0, redonda: 0.0, cejas: 0.0, ladea: 0.0, giro: 0.0, ritmo: 30.0, tam: 1.0,
  bi_x: 0.0, bi_y: 0.0, bi_v: 0.0, bi_k: 1.0, mi_a: 0.0, mi_p: 0.0, mi_s: 0.0, mi_z: 0.0, mi_l: 0.0, mi_u: 0.0, mi_g: 0.0, mi_w: 0.0,
  bd_x: 0.0, bd_y: 0.0, bd_v: 0.0, bd_k: 1.0, md_a: 0.0, md_p: 0.0, md_s: 0.0, md_z: 0.0, md_l: 0.0, md_u: 0.0, md_g: 0.0, md_w: 0.0,
};
export const PROP = 1280 / 720;
export const HOMBRO = [[438.0, 548.0], [578.0, 548.0]];
export const L1 = 62.0, L2 = 58.0;
export const ALCANCE = 1.45;
export const REPOSO = [[-78.0, 28.0], [78.0, 28.0]];
export const SILENCIO = { golpes: {}, bombo: 0.0, caja: 0.0, platillo: 0.0, bajo: 0.0, melodia: 0.0, energia: 0.0, estado: 'silencio', drop: false, subida: 0.0, nivel: 0.0 };
export const OYE = 0.0019, YA_NO_OYE = 0.0015;
export const VOCALES = [[0.9, 0, 0], [0.75, 1, 0], [0.7, 0, 0.7], [0.35, 1, 0], [0.9, 0, 0], [0.6, 0, 0.6], [0.75, 1, 0], [0.3, 0, 0]];

const PI = Math.PI;
// el resto de Python: siempre del signo del divisor (en JavaScript, -1 % 8 es -1; en Python, 7)
const mod = (a, n) => ((a % n) + n) % n;

export function tope(v, a, b) { return Math.max(a, Math.min(b, v)); }

export function codo(hombro, mano, lado) {
  const dx = mano[0] - hombro[0], dy = mano[1] - hombro[1];
  const d = tope(Math.hypot(dx, dy), Math.abs(L1 - L2) + 1, L1 + L2 - 0.5);
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0.0, L1 * L1 - a * a));
  const largo = Math.hypot(dx, dy) || 1.0;
  const ux = dx / largo, uy = dy / largo;
  return [hombro[0] + a * ux - lado * h * uy, hombro[1] + a * uy + lado * h * ux];
}

export function limpio(x) { return Number.isFinite(x) && Math.abs(x) > 1e-20 ? x : 0.0; }

export class Reloj {
  constructor(vuelta = 3600.0, limite = 6 * 3600.0) { this.vuelta = vuelta; this.limite = limite; this.cero = null; }
  llamar(ahora, hayAlguien) {
    if (this.cero === null || ahora < this.cero || ahora - this.cero > (hayAlguien ? this.limite : this.vuelta)) this.cero = ahora;
    return ahora - this.cero;
  }
}

export class Pulso {
  constructor(espera = 2.0) { this.espera = espera; this.ultimo = null; this.quieto = 0.0; }
  vivo(latido, dt) {
    this.quieto = this.ultimo !== null && latido !== this.ultimo ? 0.0 : this.ultimo !== null ? this.quieto + dt : this.espera;
    this.ultimo = latido;
    return this.quieto < this.espera;
  }
}

export class Compas {
  constructor() {
    this.periodo = 0.5; this.fase = 0.0; this.tiempos = 0;
    this.confianza = 0.0; this.t = 0.0; this.ultimo = null; this.rival = [];
    this.debe = 0.0;
  }

  static doblar(iv) {
    while (iv >= 0.75) iv /= 2;
    while (iv < 0.375) iv *= 2;
    return iv;
  }

  oir(dt, golpe, sostener = false) {
    this.t += dt;
    const toma = this.debe * Math.min(1.0, dt / 0.15);
    this.debe -= toma;
    this.fase += dt / this.periodo - toma;
    if (this.fase < 0) { this.fase += 1; this.tiempos -= 1; }
    while (this.fase >= 1) { this.fase -= 1; this.tiempos += 1; }
    if (this.ultimo !== null && this.t - this.ultimo > 2.5 * this.periodo && !sostener) this.confianza *= Math.exp(-dt / 1.2);
    if (!golpe) return;
    if (this.ultimo !== null && this.t - this.ultimo > 0.2) {
      const iv = Compas.doblar(this.t - this.ultimo);
      if (Math.abs(iv - this.periodo) < 0.1 * this.periodo) {
        this.periodo += 0.25 * (iv - this.periodo);
        this.rival = [];
      } else {
        this.rival = [...this.rival.filter(x => Math.abs(x - iv) < 0.06 * iv).slice(-3), iv];
        if (this.rival.length >= 3 || this.confianza < 0.3) {
          const tres = this.rival.slice(-3);
          let suma = 0;
          for (const x of tres) suma += x;                   // en orden, como sum() de Python
          this.periodo = suma / tres.length;
          this.rival = [];
          this.confianza *= 0.5;
        }
      }
    }
    this.ultimo = this.t;
    const e = this.fase < 0.5 ? this.fase : this.fase - 1;
    this.debe = (this.confianza > 0.5 ? 0.25 : 0.8) * e;
    this.confianza = tope(this.confianza + (Math.abs(e) < 0.15 ? 0.2 : -0.15), 0, 1);
  }

  medio() { return (mod(this.tiempos, 2) + this.fase) / 2; }
}

export class Resorte {
  constructor(hz, freno = 1.0, v = 0.0) { this.w = 2 * PI * hz; this.f = freno; this.v = v; this.d = 0.0; }
  ir(meta, dt) {
    const n = Math.max(1, Math.ceil(dt * this.w / 0.25));
    for (let i = 0; i < n; i++) {
      this.d += (this.w * this.w * (meta - this.v) - 2 * this.f * this.w * this.d) * dt / n;
      this.v += this.d * dt / n;
    }
    if (Math.abs(meta - this.v) < 1e-6 && Math.abs(this.d) < 1e-5) { this.v = meta; this.d = 0.0; }
    return this.v;
  }
}

export class Fantasma {
  constructor(semilla = null) {
    this.azar = new Azar(semilla);
    this.t = 0.0;
    this.solo = 99.0;
    this.dentro = this.fuera = 0.0;
    this.contacto = false;
    this.parpadeo = 9.0; this.proximo = 3.5;
    this.salto = 0.0; this.sx = 0.0; this.sy = 0.0;
    this.ultimo = { ...NADIE };
    const r = (hz, freno, v) => new Resorte(hz, freno, v);
    this.r = {
      gx: r(4.5), gy: r(4.5), cx: r(1.1, 0.8), cy: r(1.1, 0.8), inclina: r(0.8, 0.6), oreja: r(1.5, 0.45),
      luz: r(2.2, 0.55), contacto: r(1.6), presencia: r(0.35), parpado: r(5, 1, 1.0),
      escala: r(0.9, 0.9, 1.0), ojo_i: r(9), ojo_d: r(9), sonrisa: r(3.2, 0.7), boca: r(5, 0.8), redonda: r(4),
      enojo: r(3), pena: r(3),
      hx: r(1.3, 0.75), hy: r(1.5, 0.8), cola: r(0.55, 0.35), rizo: r(0.75, 0.32), mecha: r(1.0, 0.28),
      or_i: r(2.6, 0.5), or_d: r(2.6, 0.5), pt_i: r(1.7, 0.22), pt_d: r(1.7, 0.22),
      wix: r(2.6, 0.62, REPOSO[0][0]), wiy: r(2.6, 0.62, REPOSO[0][1]), wdx: r(2.6, 0.62, REPOSO[1][0]), wdy: r(2.6, 0.62, REPOSO[1][1]),
      ki: r(2, 1, -1.0), kd: r(2, 1, 1.0), gi: r(3, 0.8), gd: r(3, 0.8),
      ai: r(6), pi: r(6), si: r(6), ad: r(6), pd: r(6), sd: r(6), zi: r(6), li: r(6), ui: r(6), ci: r(2.5), zd: r(6), ld: r(6), ud: r(6), cd: r(2.5),
      fi: r(5, 1, -1.0), fd: r(5, 1, -1.0), mx: r(1.1, 0.85), my: r(1.1, 0.85),
      sor: r(5), ale: r(4), sus: r(6),
      ganas: r(0.45), musica: r(0.4), tension: r(0.8), estallido: r(4), arriba: r(1.2),
      canto: r(1.5), canto_s: r(4), agacha: r(1.0), estira: r(2.2),
    };
    [['i', -1], ['d', 1]].forEach(([n, lado], k) => {
      const [ex, ey] = codo([0.0, 0.0], REPOSO[k], lado);
      this.r['ex' + n] = r(4, 1, ex); this.r['ey' + n] = r(4, 1, ey);
    });
    this.fase = 0.0; this.animo = 0.2; this.risa = 0.0;
    this.sorpresa = this.alegria = this.susto = 0.0;
    this.vaiven = {};
    for (const n of 'id') this.vaiven[n] = { punta: null, otra: 0.0, sentido: 0, vueltas: [], ultima: -9.0 };
    this.tam_suave = 1.0; this.v_tam = 0.0; this.estaba = false;
    this.rumbo = { i: [-0.94, 0.34], d: [0.94, 0.34] };
    this.viento = { i: [0.0, 0.0, 0.0, 0.0, false], d: [0.0, 0.0, 0.0, 0.0, false] };
    this.cara = { i: -1.0, d: -1.0 };
    this.tic = 2.0;
    this.vago = Array.from({ length: 6 }, () => this.azar.uniform(0, 6.28));
    this.compas = new Compas(); this.festejo = 0.0; this.desde_drop = 99.0;
    this.audible = false; this.bajito = 0.0;
    this.sin_pulso = 99.0;
    // Solo en la web (no existen en comportamiento.py, y con estos valores no cambian nada): la forma de la
    // pantalla y cuánto se achica la pintura en ella. Sirven para que las manos empujen el humo donde se ven.
    this.prop = PROP; this.zoom = 1.0;
  }

  paso(dt, entra, musica = null) {
    dt = tope(dt, 0.0, 0.1);
    this.t += dt;
    let s = { ...NADIE };
    for (const k in entra) if (Number.isFinite(entra[k])) s[k] = entra[k];
    if (s.hay > 0.5) {
      if (this.solo > 3) this.sorpresa = 1.0;
      this.solo = 0.0; this.ultimo = s;
    } else {
      this.solo += dt;
      s = this.ultimo;
    }
    const hay = this.solo < AUSENCIA;
    const se_fue = AUSENCIA <= this.solo && this.solo < AUSENCIA + DESPEDIDA;

    this.sorpresa = Math.max(0.0, this.sorpresa - dt / 0.9);
    this.alegria = Math.max(0.0, this.alegria - dt / 2.4);
    this.susto = Math.max(0.0, this.susto - dt / 0.8);
    if (hay) {
      for (const n of 'id') {
        const w = this.vaiven[n];
        if (!(s['b' + n + '_v'] > 0.5 && s['b' + n + '_y'] < 0.6)) {
          w.punta = null; w.sentido = 0; w.vueltas = [];
          continue;
        }
        const x = s['b' + n + '_x'];
        if (w.punta === null) {
          w.punta = w.otra = x;
        } else if (w.sentido === 0) {
          if (Math.abs(x - w.punta) > 0.08) { const p = w.punta; w.sentido = x > p ? 1 : -1; w.otra = p; w.punta = x; }
        } else if ((x - w.punta) * w.sentido > 0) {
          w.punta = x;
        } else if ((w.punta - x) * w.sentido > 0.08) {
          if (Math.abs(w.punta - w.otra) > 0.25 && this.t - w.ultima > 0.12) {
            w.vueltas.push(this.t);
            w.ultima = this.t;
          }
          w.otra = w.punta; w.punta = x; w.sentido = -w.sentido;
        }
        w.vueltas = w.vueltas.filter(v => this.t - v < 1.6);
        if (w.vueltas.length >= 3) { this.alegria = 1.0; w.vueltas = []; }
      }
      if (!this.estaba) { this.tam_suave = s.tam; this.v_tam = 0.0; }
      const antes = this.tam_suave;
      this.tam_suave += (s.tam - this.tam_suave) * Math.min(1, dt / 0.18);
      this.v_tam += ((this.tam_suave - antes) / Math.max(dt, 1e-3) - this.v_tam) * Math.min(1, dt / 0.15);
      if (this.v_tam > 0.75 && this.susto < 0.2 && this.sorpresa < 0.2) this.susto = 1.0;
    } else {
      this.v_tam = 0.0;
    }
    this.estaba = hay;
    const r = this.r, ir = (n, meta) => this.r[n].ir(meta, dt);

    let m = musica || SILENCIO;
    const nivel = m.nivel ?? 1.0;
    this.bajito = nivel > YA_NO_OYE ? 0.0 : this.bajito + dt;
    this.audible = nivel > OYE || (this.audible && this.bajito < 1.5);
    if (!this.audible) m = SILENCIO;
    this.compas.oir(dt, 'bombo' in m.golpes, m.estado === 'pausa');
    this.desde_drop += dt;
    if (m.drop) { this.alegria = 1.0; this.festejo = 1.0; this.desde_drop = 0.0; }
    this.festejo = Math.max(0.0, this.festejo - dt / 0.7);
    const con_ritmo = m.estado === 'ritmo';
    this.r.ganas.w = 2 * PI * (this.desde_drop < 1.5 ? 1.3 : 0.45);
    const ganas = tope(ir('ganas', con_ritmo ? tope(0.45 + 0.7 * m.energia, 0, 1) * tope(1.6 * this.compas.confianza, 0, 1)
      : m.estado === 'pausa' && this.sin_pulso < 20 ? 0.25 * m.melodia : 0.0), 0, 1);
    this.sin_pulso = this.compas.confianza > 0.6 ? 0.0 : this.sin_pulso + dt;
    const musical = m.estado !== 'silencio' && this.sin_pulso < 20;
    const oye = tope(ir('musica', musical ? 1.0 : 0.0), 0, 1);
    const tension = tope(ir('tension', musical ? m.subida : 0.0), 0, 1);
    const estallido = tope(ir('estallido', this.festejo), 0, 1);
    const golpe = ((1 + Math.cos(2 * PI * this.compas.fase)) / 2) ** 1.5;
    const manos_arriba = tope(ir('arriba', m.energia > 0.85 || this.desde_drop < 3.0 ? 1.0 : 0.0), 0, 1);
    const mece = Math.sin(2 * PI * this.compas.medio());
    if ('caja' in m.golpes) for (const [n, sentido] of [['pt_i', 1], ['pt_d', -1]]) this.r[n].d += sentido * 1.6 * ganas;
    if ('platillo' in m.golpes) this.r.mecha.d += this.azar.choice([-1, 1]) * 60 * ganas;

    const [sor, ale, sus] = [['sor', this.sorpresa ** 2], ['ale', Math.min(1.0, this.alegria * 2.5)], ['sus', this.susto ** 1.5]].map(([n, x]) => tope(ir(n, x), 0, 1));
    const solo = !hay && !se_fue && oye > 0.05;               // (como en Python, se calcula y no se usa)
    void solo;

    const k = this.contacto ? 1.35 : 1.0;
    const lejos = Math.hypot((s.mx - CARA[0]) / (ZONA[0] * k), (s.my - CARA[1]) / (ZONA[1] * k));
    const encima = hay && s.fiable > 0.5 && lejos < 1;
    if (encima) { this.dentro += dt; this.fuera = 0.0; } else { this.dentro = 0.0; this.fuera += dt; }
    if (!hay || this.fuera > SALE) this.contacto = false;
    else if (this.dentro > ENTRA) this.contacto = true;

    let gx, gy;
    if (this.contacto) { gx = gy = 0.0; }
    else if (hay && s.fiable > 0.5) { gx = tope((s.mx - CARA[0]) / 0.42, -1, 1); gy = tope((s.my - CARA[1]) / 0.45, -1, 1); }
    else if (hay) { gx = tope(s.x, -1, 1); gy = tope(s.y, -1, 1) * 0.6; }
    else if (se_fue) { gx = tope(this.ultimo.x * 1.6, -1, 1); gy = tope(this.ultimo.y, -1, 1) * 0.4; }
    else { gx = gy = 0.0; }
    if (this.t > this.salto) {
      this.salto = this.t + this.azar.uniform(0.5, 1.6);
      this.sx = this.azar.uniform(-0.04, 0.04); this.sy = this.azar.uniform(-0.03, 0.03);
    }

    this.parpadeo += dt;
    this.proximo -= dt;
    if (Math.max(s.ojo_i, s.ojo_d) > 0.4) this.proximo = Math.max(this.proximo, 2.0);
    if (this.proximo <= 0) { this.parpadeo = 0.0; this.proximo = this.azar.uniform(4.0, 8.0); }
    const cierra = this.parpadeo < 0.24 ? Math.sin(PI * this.parpadeo / 0.24) : 0.0;

    const yo = hay ? s : NADIE;
    const rie = tope(yo.sonrisa + Math.max(0.0, 0.9 - yo.sonrisa) * ale + 0.45 * ganas, -1, 1);
    const cejas = tope(yo.cejas + 0.8 * sor + 0.3 * tension, -1, 1);
    const c = this.contacto ? 1.0 : 0.0;
    const lento = tope(s.ritmo / 20, 0.40, 1.0);
    for (const [n, hz] of [['gx', 4.5], ['gy', 4.5], ['ojo_i', 9], ['ojo_d', 9], ['boca', 5], ['sonrisa', 3.2]]) r[n].w = 2 * PI * Math.max(1.8, hz * lento);
    const presencia = ir('presencia', Math.max(hay ? 0.80 + 0.20 * c : se_fue ? 0.62 : 0.16, 0.86 * oye));
    r.presencia.w = 2 * PI * (hay || oye > 0.5 ? 0.45 : 0.16);
    const dormido = ir('parpado', (hay || se_fue) && presencia > 0.35 ? 0.0 : oye > 0.5 && presencia > 0.35 ? 0.22 : 1.0);
    const ojo_i = ir('ojo_i', yo.ojo_i), ojo_d = ir('ojo_d', yo.ojo_d);
    let boca = ir('boca', yo.boca), sonrisa = ir('sonrisa', rie);
    const canto = tope(ir('canto', tope(1.4 * ganas, 0, 1) * tope(1.6 * m.melodia, 0, 1) * (hay ? 1 - tope(3 * yo.boca, 0, 1) : 1.0)), 0, 1);
    const vocal = VOCALES[mod(this.compas.tiempos, VOCALES.length)];
    const silaba = Math.sin(PI * tope(this.compas.fase / 0.8, 0, 1));
    boca = Math.max(boca, canto * vocal[0] * silaba);
    sonrisa += 0.7 * ir('canto_s', canto * vocal[2]);
    const redonda = tope(ir('redonda', yo.redonda + (vocal[1] - yo.redonda) * canto), 0, 1);
    let giro = ir('cx', tope(0.55 * gx + 0.9 * yo.giro, -1.3, 1.3));
    let cabeceo = ir('cy', tope(gy * 0.9, -1, 1));
    let inclina = ir('inclina', tope(yo.ladea, -0.5, 0.5) * 0.85 - 0.07 * gx);
    cabeceo += 0.55 * ganas * (golpe - 0.35);
    inclina += 0.20 * ganas * Math.sin(2 * PI * this.compas.medio() - 0.5);
    giro += 0.12 * ganas * mece * (hay ? 0.0 : 1.0);

    this.animo += ((!hay ? 0.17 : 0.25 + 0.10 * c) + 0.12 * ganas + 0.2 * tension - this.animo) * Math.min(1, dt / 1.5);
    this.fase += 2 * PI * this.animo * dt;
    const aire = Math.sin(this.fase) + 0.18 * Math.sin(2 * this.fase + 0.6);
    this.risa += ((boca > 0.35 && sonrisa > 0.35 ? 1.0 : 0.0) - this.risa) * Math.min(1, dt / 0.18);
    const sacude = this.risa * Math.sin(this.t * 2 * PI * 4.6) + 0.5 * tension ** 2 * Math.sin(this.t * 2 * PI * 7.3);

    const v = this.vago, t = this.t;
    const mx = ir('mx', hay ? 150 * tope(yo.x, -1.2, 1.2) : 0.0), my = ir('my', hay ? 60 * tope(yo.y, -1, 1) : 0.0);
    const flota = 1 - 0.6 * ganas;
    const fx = flota * (11 * Math.sin(0.43 * t + v[0]) + 6 * Math.sin(0.71 * t + v[1])) + 12 * giro + mx + 40 * ganas * mece;
    const brinco = 10 * ale * Math.sin(2 * PI * 0.95 * t) ** 2 + 8 * sor + 22 * estallido;
    const fy = (flota * (8 * Math.sin(0.83 * t + v[2]) + 4 * Math.sin(1.31 * t + v[3])) - 2.5 * aire + 3.5 * sacude - 7 * tope(r.contacto.v, 0, 1) + my - brinco
      + 26 * ganas * (golpe - 0.4) + 22 * tension);
    let hx = ir('hx', fx + 10 * giro), hy = ir('hy', fy + 8 * cabeceo);
    const hx_ = hx - fx, hy_ = hy - fy;
    hx = fx + tope(hx_, -26, 26); hy = fy + tope(hy_, -12, 14);

    let base = hay ? (0.02 + 0.05 * c + 0.08 * rie + 0.13 * cejas + 0.16 * sor + 0.10 * ale - 0.34 * sus) : se_fue ? -0.10 : -0.20;
    base += oye * ((0.06 + 0.08 * ganas) - (hay ? 0.0 : !se_fue ? -0.20 : -0.10)) * (hay ? 0.0 : 1.0) + (hay ? 0.06 * ganas : 0.0) - 0.22 * tension;
    const atento = 0.05 * tope(yo.ladea, -0.5, 0.5);
    this.tic -= dt;
    if (this.tic < 0 && hay) {
      this.tic = this.azar.uniform(2.5, 7);
      const cual = this.azar.choice(['pt_i', 'pt_d']);
      r[cual].d += this.azar.choice([-1, 1]) * this.azar.uniform(1.6, 2.8);
    }
    const or_i = ir('or_i', base + atento + 0.012 * aire), or_d = ir('or_d', base - atento + 0.012 * aire);
    const arrastre = 0.0022 * r.hy.d;
    const vuelta = 0.16 * r.inclina.d;
    const pt_i = ir('pt_i', tope(1.4 * (or_i - base) - 0.05 * r.or_i.d + arrastre + vuelta, -0.35, 0.35));
    const pt_d = ir('pt_d', tope(1.4 * (or_d - base) - 0.05 * r.or_d.d + arrastre - vuelta, -0.35, 0.35));

    const cola = (2.2 * (1 - 0.5 * ganas) * (ir('cola', fx) - fx)
      + 16 * ale * (1 - 0.6 * ganas) * Math.sin(2 * PI * 2.6 * t) + 42 * ganas * Math.sin(2 * PI * this.compas.medio() - 0.9));
    const rizo = tope(0.010 * (ir('rizo', fx) - fx) + 0.035 * Math.sin(0.9 * t + v[4]), -0.25, 0.25);
    const mecha = tope(2.6 * (ir('mecha', hx - 170 * inclina) - (hx - 170 * inclina)), -95, 95);
    const brazos = {};
    [['i', -1], ['d', 1]].forEach(([n, lado], k) => {
      const ve = hay && yo['b' + n + '_v'] > 0.5;
      let meta;
      if (ve) {
        meta = [yo['b' + n + '_x'] / ALCANCE * (L1 + L2), yo['b' + n + '_y'] / ALCANCE * (L1 + L2)];
      } else {
        meta = [REPOSO[k][0] + 3 * Math.sin(0.8 * t + k), REPOSO[k][1] + 2.5 * aire - 6 * this.risa];
        if (ganas > 0.01 || tension > 0.01) {
          const baile = this.paso_de_baile(k, lado, golpe, manos_arriba);
          const w = tope(1.7 * ganas, 0, 1);
          meta = [meta[0] + w * (baile[0] - meta[0]), meta[1] + w * (baile[1] - meta[1])];
          meta = [meta[0] * (1 - 0.35 * tension), meta[1] - 20 * tension];
        }
      }
      const d = Math.hypot(meta[0], meta[1]);
      if (d > L1 + L2 - 1) meta = [meta[0] * (L1 + L2 - 1) / d, meta[1] * (L1 + L2 - 1) / d];
      if (d >= 20) {
        this.rumbo[n] = [meta[0] / d, meta[1] / d];
      } else {
        const u = this.rumbo[n];
        meta = [u[0] * Math.max(d, 14), u[1] * Math.max(d, 14)];
      }
      const wx = ir('w' + n + 'x', meta[0]), wy = ir('w' + n + 'y', meta[1]);
      const doblez = ir('k' + n, ve ? yo['b' + n + '_k'] : lado);
      let [ex, ey] = codo([0.0, 0.0], [wx, wy], tope(doblez, -1, 1));
      ex = ir('ex' + n, ex); ey = ir('ey' + n, ey);
      const arriba = !ve ? tope(-meta[1] / 70, 0, 1) * tope(1.7 * ganas, 0, 1) : 0.0;
      const garra = !ve ? tope(2.2 * tension - 0.3, 0, 1) : 0.0;
      const [a, p, si_, z, l, u, g_] = [...'apszluc'].map(c => ir(c + n, ve && c !== 'c' ? yo['m' + n + '_' + c] : c === 'a' ? arriba : c === 'c' ? garra : 0.0));
      if (ve) {
        const w_ = yo['m' + n + '_w'];
        if (Math.abs(w_) > 0.3) this.cara[n] = w_ > 0 ? 1.0 : -1.0;
      } else {
        this.cara[n] = a + g_ > 0.5 ? 1.0 : -1.0;
      }
      const cara = ir('f' + n, this.cara[n]);
      const antebrazo = Math.atan2(wx - ex, -(wy - ey));
      const meta_g = ve && (a + p + si_ + z + l + u) > 0.3 ? yo['m' + n + '_g'] : (ve || arriba > 0.2 ? antebrazo : lado * 0.12);
      const antes = this.r['g' + n].v;
      const ang = ir('g' + n, antes + Math.atan2(Math.sin(meta_g - antes), Math.cos(meta_g - antes)));
      const esc = this.r.escala.v * this.zoom / 1120;
      const px = (HOMBRO[k][0] + wx + 28 * Math.sin(ang) + fx - 508) * esc + 0.5 * this.prop;
      const py = 1 - ((HOMBRO[k][1] + wy - 28 * Math.cos(ang) + fy - 512) * esc + 0.5);
      const w = this.viento[n];
      if (w[4] && dt > 0) {
        const suave = Math.min(1, dt / 0.07);
        w[2] += (tope((px - w[0]) / dt, -2.5, 2.5) - w[2]) * suave;
        w[3] += (tope((py - w[1]) / dt, -2.5, 2.5) - w[3]) * suave;
      }
      w[0] = px; w[1] = py; w[4] = true;
      const fuerza = tope((r.presencia.v - 0.4) / 0.3, 0, 1);
      Object.assign(brazos, { ['v' + n + 'x']: px, ['v' + n + 'y']: py, ['v' + n + 'vx']: w[2] * fuerza, ['v' + n + 'vy']: w[3] * fuerza });
      Object.assign(brazos, {
        ['e' + n + 'x']: ex, ['e' + n + 'y']: ey, ['w' + n + 'x']: wx, ['w' + n + 'y']: wy,
        ['m' + n + 'a']: tope(a, 0, 1), ['m' + n + 'p']: tope(p, 0, 1), ['m' + n + 's']: tope(si_, 0, 1), ['m' + n + 'g']: ang,
        ['m' + n + 'z']: tope(z, 0, 1), ['m' + n + 'l']: tope(l, 0, 1), ['m' + n + 'u']: tope(u, 0, 1), ['m' + n + 'c']: tope(g_, 0, 1),
        ['m' + n + 'f']: tope(cara, -1, 1),
      });
    });
    return {
      gx: tope(ir('gx', gx) + this.sx, -1, 1), gy: tope(ir('gy', gy) + this.sy, -1, 1),
      luz: Math.max(0.0, ir('luz', (hay ? 0.55 + 0.45 * c + 0.55 * Math.max(sor, sus) + 0.25 * ale : se_fue ? 0.35 : 0.45 * oye)
        + 0.35 * m.bombo * ganas + 0.5 * tension + 0.45 * estallido)), contacto: tope(ir('contacto', c), 0, 1),
      ojo_i: tope(Math.max(dormido, cierra, ojo_i), 0, 1), ojo_d: tope(Math.max(dormido, cierra, ojo_d), 0, 1),
      enojo: tope(ir('enojo', Math.max(0.0, -cejas)), 0, 1), pena: tope(ir('pena', Math.max(0.0, -rie, se_fue ? 0.55 : 0.0)), 0, 1),
      sonrisa: tope(sonrisa, -1.1, 1.1), boca: tope(boca + 0.10 * sacude, 0, 1.1),
      redonda, ...brazos,
      agacha: tope(ir('agacha', tope(1.3 * tension, 0, 1)), 0, 1),
      estira: tope(ir('estira', tope(1.5 * estallido + 0.4 * manos_arriba * ganas, 0, 1)), 0, 1),
      giro, cabeceo, inclina, presencia: tope(presencia, 0, 1),
      fx, fy, hx, hy, or_i, or_d, pt_i, pt_d,
      cola: tope(cola, -90, 90), rizo, mecha,
      aire, escala: ir('escala', (hay ? tope(yo.tam, 0.70, 1.45) : 1.0) * (1 + 0.03 * m.bombo * ganas)),
      suelto: tope(1 - tope((presencia - 0.12) / 0.66, 0, 1) + 0.6 * sus + 0.3 * tension, 0, 1),
      humo_mas: tope(sus + 0.35 * m.bombo * ganas + estallido, 0, 1.2), ganas,
    };
  }

  paso_de_baile(k, lado, golpe, arriba) {
    const c = this.compas;
    const medio = c.medio();
    const paso = i => {
      if (i === 0) return [lado * 56, 6 - 30 * golpe];
      if (i === 1) {
        const sube = (1 + Math.sin(2 * PI * medio + (k ? PI : 0))) / 2;
        return [lado * (76 + 12 * sube), 30 - 120 * sube];
      }
      return [lado * (78 + 14 * Math.sin(2 * PI * medio)), -90 + 10 * golpe];
    };
    const bloque = Math.floor(c.tiempos / 8);
    let x = tope((mod(c.tiempos, 8) + c.fase) / 1.5, 0, 1);
    x = x * x * (3 - 2 * x);
    const a = paso(mod(bloque - 1, 3)), b = paso(mod(bloque, 3));
    const p = [a[0] + x * (b[0] - a[0]), a[1] + x * (b[1] - a[1])];
    const q = paso(2);
    return [p[0] + arriba * (q[0] - p[0]), p[1] + arriba * (q[1] - p[1])];
  }
}

// Qué número va en cada uniforme (iguales a los de comportamiento.py: prueba.py lo vigila).
export const CUERPO = {
  uTiempo: ['t', 'prop', 'escala', 'aire'], uOjos: ['gx', 'gy', 'luz', 'contacto'],
  uParpados: ['ojo_i', 'ojo_d', 'enojo', 'pena'], uBoca: ['sonrisa', 'boca', 'redonda', 'cero'],
  uCabeza: ['giro', 'cabeceo', 'inclina', 'presencia'], uRaiz: ['fx', 'fy', 'hx', 'hy'],
  uOrejas: ['or_i', 'or_d', 'pt_i', 'pt_d'], uCola: ['cola', 'rizo', 'mecha', 'cero'],
  uBrazoI: ['eix', 'eiy', 'wix', 'wiy'], uBrazoD: ['edx', 'edy', 'wdx', 'wdy'],
  uManoI: ['mia', 'mip', 'mis', 'mig'], uManoD: ['mda', 'mdp', 'mds', 'mdg'],
  uManoI2: ['miz', 'mil', 'miu', 'mic'], uManoD2: ['mdz', 'mdl', 'mdu', 'mdc'],
  uPostura: ['agacha', 'estira', 'cero', 'cero'], uCara: ['mif', 'mdf', 'cero', 'cero'],
};
export const HUMO = { uHumo: ['t', 'dt', 'suelto', 'prop'], uVientoI: ['vix', 'viy', 'vivx', 'vivy'], uVientoD: ['vdx', 'vdy', 'vdvx', 'vdvy'] };
export const PAPEL = { uCal: ['cal_x', 'cal_y', 'cal_on', 'cal_va'], uPapel: ['prop', 'cero', 'cero', 'cero'] };
export const CAPAS = ['orejas', 'cuerpo', 'manos', 'cabeza', 'parpados', 'manga', 'bocas', 'cabeza34', 'parpados34', 'agachado', 'estirado'];
