// Los ojos del fantasma: de las marcas que encuentra MediaPipe (cara, cuerpo y manos) a las señales que entiende
// comportamiento.js. Es la traducción de la parte de cálculo de proyectos/12-fantasma-de-tinta/mirada.py
// (rasgos, Expresion, Cercano, Tamano, Memoria, Suave, brazos, Detector y mensaje), con los mismos nombres y
// constantes; prueba.py la compara con la de Python. Lo que allá es la cámara, OSC y la calibración no
// está aquí: la cámara la abre ojos.js y la mirada va sin calibrar (sin_calibrar).

// a abierta, p puño, s señala, z paz, l «te quiero», u pulgar arriba
export const POSTURA = { Open_Palm: 'a', Victory: 'z', ILoveYou: 'l', Closed_Fist: 'p', Thumb_Up: 'u', Thumb_Down: 'p', Pointing_Up: 's' };
export const ETIQUETA = { Left: 'i', Right: 'd' };

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// round() de Python: los empates van al par (2.5 → 2)
export function redondear(x) {
  const r = Math.round(x);
  return Math.abs(x % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r;
}

export function abertura(puntos, arriba, abajo, a, b) {
  const d = (i, j) => dist(puntos[i], puntos[j]);
  return d(arriba, abajo) / (d(a, b) + 1e-9);
}

// --- De la cara a los números -------------------------------------------------------
// puntos: [[x, y]] de 0 a 1 en la imagen, con la proporción ya corregida en x. gestos: {nombre: valor}
export function rasgos(puntos, gestos) {
  const P = i => puntos[i];
  const [a1, a2, b1, b2] = [P(33), P(133), P(362), P(263)];
  const [i1, i2] = [P(468), P(473)];
  const resta = (p, q) => [p[0] - q[0], p[1] - q[1]], punto = (p, q) => p[0] * q[0] + p[1] * q[1];
  const prop = (i, a, b) => { const ba = resta(b, a); return punto(resta(i, a), ba) / (punto(ba, ba) + 1e-9); };
  const alto = (i, a, b) => { const ba = resta(b, a), ia = resta(i, a); return (ba[0] * ia[1] - ba[1] * ia[0]) / (punto(ba, ba) + 1e-9); };
  const m1 = [(a1[0] + a2[0]) / 2, (a1[1] + a2[1]) / 2], m2 = [(b1[0] + b2[0]) / 2, (b1[1] + b2[1]) / 2];
  const medio = [(m1[0] + m2[0]) / 2, (m1[1] + m2[1]) / 2], entre = Math.hypot(m2[0] - m1[0], m2[1] - m1[1]) + 1e-9;
  const nariz = P(1), G = n => gestos[n] ?? 0, g = n => (G(n + 'Left') + G(n + 'Right')) / 2;
  return {
    h: (prop(i1, a1, a2) + prop(i2, b1, b2)) / 2, iris: (alto(i1, a1, a2) + alto(i2, b1, b2)) / 2,
    v: g('eyeLookUp') - g('eyeLookDown'), giro: (nariz[0] - medio[0]) / entre, cabeceo: (nariz[1] - medio[1]) / entre,
    cx: medio[0], cy: medio[1], entre, ladea: Math.atan2(m2[1] - m1[1], m2[0] - m1[0]),
    // «Left» es el ojo izquierdo de la persona: en la imagen sale a la derecha
    abre_i: abertura(puntos, 386, 374, 362, 263), abre_d: abertura(puntos, 159, 145, 33, 133),
    blink_i: G('eyeBlinkLeft'), blink_d: G('eyeBlinkRight'),
    sonrisa: g('mouthSmile'), triste: g('mouthFrown'), boca: G('jawOpen'),
    redonda: Math.max(G('mouthPucker'), G('mouthFunnel')),
    alza: (G('browInnerUp') + g('browOuterUp')) / 2, frunce: g('browDown'),
  };
}

export function sin_calibrar(r) {
  return [0.5 + 1.5 * (0.51 - r.h) - 0.9 * r.giro, 0.42 - 0.9 * (r.v + 0.05)];
}

export class Expresion {
  static TECHO = { sonrisa: 0.80, triste: 0.35, boca: 0.55, redonda: 0.80, alza: 0.75, frunce: 0.80 };
  static REPOSO = { sonrisa: 0.25, triste: 0.05, boca: 0.04, redonda: 0.35, alza: 0.25, frunce: 0.50 };

  constructor() { this.base = {}; this.abre = {}; }

  gesto(n, v, dt) {
    const R = Expresion.REPOSO[n], T = Expresion.TECHO[n];
    let b = n in this.base ? this.base[n] : Math.min(v, R);
    b += (v - b) * Math.min(1, dt / (v < b ? 0.6 : 90));
    this.base[n] = b = Math.min(b, R);
    const x = (v - b) / (T - b);
    return Math.max(0.0, Math.min(1.0, (x - 0.12) / 0.88));
  }

  ojo(n, abre, dt) {
    let a = n in this.abre ? this.abre[n] : Math.max(abre, 0.22);
    a += (abre - a) * Math.min(1, dt / (abre > a ? 0.8 : 60));
    this.abre[n] = a = Math.max(a, 0.16);
    const x = Math.max(0.0, Math.min(1.0, (abre / a - 0.32) / 0.28));
    return 1 - x * x * (3 - 2 * x);
  }

  llamar(r, dt) {
    const s = {};
    for (const n in Expresion.TECHO) s[n] = this.gesto(n, r[n], dt);
    let i = this.ojo('i', r.abre_i, dt), d = this.ojo('d', r.abre_d, dt);
    const dif = r.blink_i - r.blink_d;
    let w = Math.max(0.0, Math.min(1.0, (Math.abs(dif) - 0.22) / 0.16));
    w = w * w * (3 - 2 * w);
    const [gi, gd] = dif > 0 ? [Math.max(i, 0.95), Math.min(d, 0.10)] : [Math.min(i, 0.10), Math.max(d, 0.95)];
    i = i + (gi - i) * w; d = d + (gd - d) * w;
    return { ojo_i: i, ojo_d: d, sonrisa: s.sonrisa - s.triste * (1 - s.sonrisa), boca: s.boca, redonda: s.redonda,
      cejas: s.alza * (1 - s.frunce) - s.frunce, ladea: r.ladea };
  }
}

export class Cercano {
  constructor(ventaja = 1.15, espera = 0.6, aguanta = 0.4, olvida = 1.5) {
    Object.assign(this, { ventaja, espera, aguanta, olvida });
    this.yo = null; this.lleva = 0.0; this.falta = 0.0; this.nadie = 0.0;
  }

  // caras: [[cx, cy, tamaño]]. Devuelve [índice o null, si cambió de persona].
  elegir(caras, dt) {
    if (!caras.length) {
      this.nadie += dt;
      if (this.nadie > this.olvida) this.yo = null;
      return [null, false];
    }
    this.nadie = 0.0;
    let grande = 0;
    for (let i = 1; i < caras.length; i++) if (caras[i][2] > caras[grande][2]) grande = i;
    let cambio = false, k;
    if (this.yo === null) {
      k = grande; cambio = true;
    } else {
      k = 0;
      for (let i = 1; i < caras.length; i++) if (dist(caras[i], this.yo) < dist(caras[k], this.yo)) k = i;
      if (dist(caras[k], this.yo) > 1.2 * this.yo[2]) {
        this.falta += dt;
        if (this.falta <= this.aguanta) return [null, false];
        k = grande; cambio = true;
      } else {
        this.falta = 0.0;
        if (grande !== k && caras[grande][2] > this.ventaja * caras[k][2]) {
          this.lleva += dt;
          if (this.lleva > this.espera) { k = grande; cambio = true; }
        } else {
          this.lleva = 0.0;
        }
      }
    }
    if (cambio) this.lleva = this.falta = 0.0;
    this.yo = caras[k];
    return [k, cambio];
  }
}

export class Tamano {
  constructor() { this.q = null; }
  llamar(r, dt) {
    const q = r.alto / r.entre;
    if (Math.abs(r.giro) < 0.12) this.q = this.q === null ? q : this.q + (q - this.q) * Math.min(1, dt / (q > this.q ? 1.0 : 20));
    return Math.max(r.entre, r.alto / (this.q || 1.9));
  }
}

export class Memoria {
  static CARA = ['ojo_i', 'ojo_d', 'sonrisa', 'boca', 'redonda', 'cejas', 'mx', 'my', 'giro', 'cerca', 'tam', 'ladea', 'fiable'];
  static BRAZO = ['b%_v', 'b%_x', 'b%_y', 'b%_k', 'm%_a', 'm%_p', 'm%_s', 'm%_z', 'm%_l', 'm%_u', 'm%_g', 'm%_w'];

  constructor(cara = 0.4, brazo = 0.3) { this.espera = { cara, i: brazo, d: brazo }; this.guardado = {}; this.hace = {}; }

  llamar(m, dt) {
    if (!m.hay) {
      for (const n in this.hace) this.hace[n] += dt;
      return m;
    }
    const partes = [['cara', (m.fiable ?? 0) > 0.5, Memoria.CARA]];
    for (const n of 'id') partes.push([n, (m['b' + n + '_v'] ?? 0) > 0.5, Memoria.BRAZO.map(k => k.replace('%', n))]);
    for (const [nombre, seVe, claves] of partes) {
      if (seVe) {
        const g = {};
        for (const k of claves) if (k in m) g[k] = m[k];
        this.guardado[nombre] = g; this.hace[nombre] = 0.0;
      } else if (nombre in this.guardado) {
        this.hace[nombre] += dt;
        if (this.hace[nombre] <= this.espera[nombre]) Object.assign(m, this.guardado[nombre]);
        else delete this.guardado[nombre];
      }
    }
    return m;
  }
}

// Filtro «un euro»: quieto cuando la mirada está quieta, rápido cuando salta.
export class Suave {
  constructor(corte = 1.1, beta = 5.0) { this.c = corte; this.b = beta; this.v = null; this.d = 0.0; }
  llamar(x, dt) {
    if (this.v === null) { this.v = x; return x; }
    const a = f => 1 / (1 + 1 / (2 * Math.PI * f * Math.max(dt, 1e-3)));
    this.d += a(1.0) * ((x - this.v) / Math.max(dt, 1e-3) - this.d);
    this.v += a(this.c + this.b * Math.abs(this.d)) * (x - this.v);
    return this.v;
  }
}

// --- Las manos ------------------------------------------------------------------------
const TAN40 = Math.tan(40 * Math.PI / 180);
export function pulgar_arriba(m, prop) {
  const dx = (m[4].x - m[2].x) * prop, dy = m[4].y - m[2].y;
  const palma = dist([m[0].x * prop, m[0].y], [m[5].x * prop, m[5].y]);
  return -dy > 0.35 * palma && -dy > Math.abs(dx) * TAN40;
}

export function postura(m) {
  const lejos = i => dist([m[0].x, m[0].y], [m[i].x, m[i].y]);
  const estirado = [[8, 6], [12, 10], [16, 14], [20, 18]].map(([punta, nudillo]) => lejos(punta) > 1.12 * lejos(nudillo));
  const cuantos = estirado.filter(Boolean).length;
  if (cuantos >= 3) return 'a';
  if (estirado[0] && cuantos === 1) return 's';
  if (cuantos === 0) return 'p';
  return null;
}

// El cuadrado de la imagen (en píxeles) donde buscar las manos de esta persona: hombros, codos y muñecas con margen.
export function recorte(pose, ancho, alto) {
  const pts = [11, 12, 13, 14, 15, 16].filter(i => pose[i].visibility > 0.3 || i === 11 || i === 12).map(i => [pose[i].x * ancho, pose[i].y * alto]);
  const hombros = dist(pts[0], pts[1]);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const margen = 1.1 * hombros;
  let lado = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 2 * margen;
  lado = Math.min(Math.max(lado, 3.2 * hombros, 160), Math.min(ancho, alto));
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  return [Math.min(Math.max(cx - lado / 2, 0), ancho - lado), Math.min(Math.max(cy - lado / 2, 0), alto - lado), lado];
}

export function a_imagen(puntos, caja, ancho, alto) {
  const [x0, y0, lado] = caja;
  return puntos.map(p => ({ x: (x0 + p.x * lado) / ancho, y: (y0 + p.y * lado) / alto, z: p.z ?? 0.0, visibility: 1.0 }));
}

// Dónde buscar las manos en este cuadro (Cuerpos.buscar_manos de mirada.py): el recorte se mueve suave.
export class Recorte {
  constructor() { this.caja = null; }
  // Devuelve [x, y, ancho, alto] del trozo en píxeles enteros, o null si no hay cuerpo.
  elegir(poses, ancho, alto) {
    if (!poses.length) return null;
    const hombros = q => dist([q[11].x * ancho, q[11].y * alto], [q[12].x * ancho, q[12].y * alto]);
    let mayor = poses[0];
    for (const q of poses) if (hombros(q) > hombros(mayor)) mayor = q;
    let [x0, y0, lado] = recorte(mayor, ancho, alto);
    if (this.caja && Math.abs(this.caja[2] - lado) < 0.35 * lado) [x0, y0, lado] = [x0, y0, lado].map((b, i) => this.caja[i] + 0.35 * (b - this.caja[i]));
    x0 = Math.min(Math.max(x0, 0), ancho - lado); y0 = Math.min(Math.max(y0, 0), alto - lado);
    this.caja = [x0, y0, lado];
    const x = redondear(x0), y = redondear(y0), l = Math.max(redondear(lado), 32);
    return [x, y, Math.max(0, Math.min(l, ancho - x)), Math.max(0, Math.min(l, alto - y))];
  }
}

// Las manos halladas en el trozo, de vuelta en la imagen entera: [[gesto, puntos, «Left»/«Right», seguridad]].
export function manos_en_imagen(resultado, trozo, ancho, alto) {
  const [x, y, w, h] = trozo, salida = [];
  (resultado.landmarks || []).forEach((ps, k) => {
    const gs = resultado.gestures?.[k], ls = (resultado.handedness || resultado.handednesses)?.[k];
    const puntos = a_imagen(ps.map(p => ({ x: p.x, y: p.y * h / w })), [x, y, w], ancho, alto);
    salida.push([gs?.length && gs[0].score > 0.5 ? gs[0].categoryName : 'None', puntos, ls?.length ? ls[0].categoryName : null, ls?.length ? ls[0].score : 0.0]);
  });
  return salida;
}

export function palma(puntos, prop, brazo) {
  const ax = (puntos[5].x - puntos[0].x) * prop, ay = puntos[5].y - puntos[0].y;
  const bx = (puntos[17].x - puntos[0].x) * prop, by = puntos[17].y - puntos[0].y;
  const z = (ax * by - ay * bx) / (Math.hypot(ax, ay) * Math.hypot(bx, by) + 1e-9);
  return brazo === 'i' ? z : -z;
}

export function repartir(pose, manos, P, M, ancho, antes = null) {
  const lados = [['i', [13, 15]], ['d', [14, 16]]];
  const costo = [];
  for (const mano of manos) {
    const puntos = mano[1];
    const etiqueta = mano.length > 2 ? (ETIQUETA[mano[2]] ?? null) : null;
    const seguro = mano.length > 3 ? mano[3] : 0.0;
    const fila = {};
    for (const [n, [c, m]] of lados) {
      const [ref, margen] = pose[m].visibility > 0.3 ? [P(m), 0.7] : [P(c), 1.3];
      let d = dist(M(puntos), ref) / ancho / margen;
      if (d >= 1) continue;
      if (etiqueta) d += 0.35 * seguro * (etiqueta !== n ? 1 : 0);
      if (antes && Object.keys(antes).length && n in antes) d += 0.25 * Math.min(dist(M(puntos), antes[n]) / ancho, 1.0);
      fila[n] = d;
    }
    costo.push(fila);
  }
  let mejor = {}, total = 2.0;
  const opciones = [null, ...manos.map((_, j) => j)];
  for (const ji of opciones) {
    for (const jd of opciones) {
      if ((ji !== null && (ji === jd || !('i' in costo[ji]))) || (jd !== null && !('d' in costo[jd]))) continue;
      const t = (ji !== null ? costo[ji].i : 1.0) + (jd !== null ? costo[jd].d : 1.0);
      if (t < total) {
        mejor = {};
        if (ji !== null) mejor.i = ji;
        if (jd !== null) mejor.d = jd;
        total = t;
      }
    }
  }
  return mejor;
}

export function brazos(pose, manos, prop, ancho_min = null, antes = null) {
  if (pose === null || pose === undefined) return {};
  const P = i => [-pose[i].x * prop, pose[i].y];
  const M = puntos => [-puntos[0].x * prop, puntos[0].y];
  const ancho = Math.max(dist(P(11), P(12)), ancho_min || 0.0) || 1.0;
  const lados = [['i', [11, 13, 15]], ['d', [12, 14, 16]]];
  const suya = repartir(pose, manos, P, M, ancho, antes);
  if (antes !== null) {
    for (const k of Object.keys(antes)) delete antes[k];
    for (const n in suya) antes[n] = M(manos[suya[n]][1]);
  }
  const salida = {};
  for (const [n, [h, c, m]] of lados) {
    const [hx, hy] = P(h), [cx, cy] = P(c);
    const mano = n in suya ? manos[suya[n]] : null;
    const [mx, my] = mano ? M(mano[1]) : P(m);
    const ve = mano !== null || (pose[m].visibility > 0.5 && pose[c].visibility > 0.3 && pose[m].y < 0.98);
    const cruz = (mx - hx) * (cy - hy) - (my - hy) * (cx - hx);
    const natural = n === 'i' ? -1.0 : 1.0;
    const d = { x: (mx - hx) / ancho, y: (my - hy) / ancho, v: ve ? 1.0 : 0.0, a: 0.0, p: 0.0, s: 0.0, z: 0.0, l: 0.0, u: 0.0,
      k: pose[c].visibility > 0.3 ? (cruz > 0 ? 1.0 : -1.0) : natural };
    if (mano) {
      const [nombre, puntos] = mano;
      d.w = palma(puntos, prop, n);
      let cual = POSTURA[nombre] || postura(puntos);
      if (cual === 'u' && !pulgar_arriba(puntos, prop)) cual = null;
      if (cual) d[cual] = 1.0;
      const vx = -(puntos[9].x - puntos[0].x) * prop, vy = puntos[9].y - puntos[0].y;
      d.g = Math.atan2(vx, -vy);
    }
    for (const k in d) salida[('xyvk'.includes(k) ? 'b' : 'm') + n + '_' + k] = d[k];
  }
  return salida;
}

export function cuerpo_creible(q, prop) {
  const nariz = q[0], hi = q[11], hd = q[12];
  if (Math.min(nariz.visibility, hi.visibility, hd.visibility) < 0.7) return false;
  const ancho = dist([hi.x * prop, hi.y], [hd.x * prop, hd.y]);
  const medio = (hi.y + hd.y) / 2;
  return (ancho > 0.05 && Math.abs(Math.atan2(hi.y - hd.y, (hi.x - hd.x) * prop)) < 0.6
    && 0.2 * ancho < medio - nariz.y && medio - nariz.y < 1.6 * ancho
    && 0.04 < nariz.x && nariz.x < 0.96 && 0.03 < nariz.y && nariz.y < 0.85
    && hi.x > hd.x);
}

export function de_lejos(entre, cal) {
  return Math.max(0.6, Math.min(1.6, (entre / (cal ? cal.entre : 0.155) / 1.2) ** 0.7));
}

export function mensaje(r, prop, cal, sx, sy, dt, cara = null, cuerpo = null, ritmo = null, solo_cuerpo = null) {
  cuerpo = { ...(cuerpo || {}) };
  for (const lado of 'id') {
    if (!(('b' + lado + '_v') in cuerpo)) cuerpo['b' + lado + '_v'] = 0.0;
    for (const k of 'apszlu') if (!(('m' + lado + '_' + k) in cuerpo)) cuerpo['m' + lado + '_' + k] = 0.0;
  }
  ritmo = ritmo || 1 / Math.max(dt, 1e-3);
  if (r === null) {
    if (solo_cuerpo === null) return { hay: 0 };
    const c = solo_cuerpo;
    return { hay: 1, x: -(c.cx / prop - 0.5) * 2.4, y: (c.cy - 0.42) * 2, cerca: 0, mx: 0.5, my: 0.4, fiable: 0, ritmo, giro: 0,
      tam: de_lejos(c.entre, cal), ojo_i: 0, ojo_d: 0, sonrisa: 0, boca: 0, redonda: 0, cejas: 0, ladea: c.ladea, ...cuerpo };
  }
  let [mx, my] = sin_calibrar(r, prop);                       // (sin calibración en la web)
  const gestos = (cara || new Expresion()).llamar(r, dt);
  const cierra = Math.min(gestos.ojo_i, gestos.ojo_d) > 0.5;
  if (!cierra || sx.v === null) { mx = sx.llamar(Math.max(-0.3, Math.min(1.3, mx)), dt); my = sy.llamar(Math.max(-0.3, Math.min(1.3, my)), dt); }
  else { mx = sx.v; my = sy.v; }
  const lejos = cal ? cal.entre : 0.155;
  return { hay: 1, x: -(r.cx / prop - 0.5) * 2.4, y: (r.cy - 0.42) * 2, cerca: Math.max(0, Math.min(1, (r.entre / lejos - 1.15) / 0.50)),
    mx, my, fiable: 1, ritmo, giro: Math.max(-1, Math.min(1, -r.giro * 2.2)),
    tam: de_lejos(r.entre, cal), ...gestos, ...cuerpo };
}

// Detector.__call__ y el ciclo de main() de mirada.py, sin MediaPipe: recibe lo que encontró y devuelve el mensaje.
//   caras: [{puntos: [{x, y}], gestos: {nombre: valor}}] · cuerpo: {cuando, poses: [[{x, y, visibility}]], manos}
export class Mirada {
  constructor(ahora, aguante = 0.5) {
    this.antes = ahora; this.antesCiclo = ahora;
    this.cercano = new Cercano(); this.nuevo = false;
    this.cuerpo_visto = {}; this.solo_cuerpo = null;
    this.razon = null; this.tamano = new Tamano(); this.alguien = ahora;
    this.manos_antes = {};
    this.cuerpo_desde = null; this.aguante = aguante;
    this.reposo = false;                                     // sin nadie al frente, el cuerpo se mira menos y sin manos
    this.sx = new Suave(); this.sy = new Suave(); this.cara = new Expresion(); this.memoria = new Memoria(); this.ritmo = 0.0;
  }

  detectar(caras, cuerpo, ancho, alto, ahora) {
    const prop = ancho / alto;
    const dt = ahora - this.antes;
    this.antes = ahora;
    let { cuando, poses, manos } = cuerpo;
    if (ahora - cuando > 0.6) { poses = []; manos = []; }
    this.cuerpo_visto = {}; this.solo_cuerpo = null;
    const hombros = q => dist([q[11].x * prop, q[11].y], [q[12].x * prop, q[12].y]);
    let k = null;
    let lista = [];
    if (caras.length) {
      // el tamaño de una cara es la distancia entre ojos y mentón, que no cambia al girar la cabeza
      lista = caras.map(c => { const a = c.puntos[168], b = c.puntos[152]; return [a.x * prop, a.y, dist([a.x * prop, a.y], [b.x * prop, b.y])]; });
      [k, this.nuevo] = this.cercano.elegir(lista, dt);
    }
    if (k !== null) {
      this.alguien = ahora;
      this.reposo = false;
      if (this.nuevo) { this.razon = null; this.tamano = new Tamano(); }
      this.cuerpo_desde = ahora - 1;
      const rs = rasgos(caras[k].puntos.map(p => [p.x * prop, p.y]), caras[k].gestos);
      rs.alto = lista[k][2];
      rs.entre = this.tamano.llamar(rs, dt);
      const nariz = caras[k].puntos[1];
      const lejos = q => dist([q[0].x, q[0].y], [nariz.x, nariz.y]);
      let pose = null;
      for (const q of poses) if (pose === null || lejos(q) < lejos(pose)) pose = q;
      if (pose !== null && lejos(pose) < 0.15) {
        if (Math.min(pose[11].visibility, pose[12].visibility) > 0.6) {
          const x = Math.max(3.0, Math.min(9.0, hombros(pose) / rs.entre));
          this.razon = this.razon === null ? x : this.razon + (x > this.razon ? 0.05 : 0.002) * (x - this.razon);
        }
        this.cuerpo_visto = brazos(pose, manos, prop, 0.9 * (this.razon || 5.4) * rs.entre, this.manos_antes);
      }
      return [rs, prop];
    }
    const cuerpos = poses.filter(q => cuerpo_creible(q, prop));
    this.cuerpo_desde = cuerpos.length ? (this.cuerpo_desde || ahora) : null;
    if (cuerpos.length) this.alguien = ahora;
    this.reposo = ahora - this.alguien > 2;
    if (!cuerpos.length || ahora - this.cuerpo_desde < this.aguante) {
      this.nuevo = false;
      if (!caras.length && !cuerpos.length) this.cercano.elegir([], dt);
      return [null, prop];
    }
    let razon = this.razon || 5.4;
    [k, this.nuevo] = this.cercano.elegir(cuerpos.map(q => [q[0].x * prop, q[0].y, 1.9 * hombros(q) / razon]), caras.length ? 0.0 : dt);
    if (k === null) return [null, prop];
    if (this.nuevo) { this.razon = null; this.tamano = new Tamano(); razon = 5.4; }
    const q = cuerpos[k];
    this.cuerpo_visto = brazos(q, manos, prop, null, this.manos_antes);
    this.solo_cuerpo = { cx: q[0].x * prop, cy: q[0].y, entre: hombros(q) / razon, ladea: Math.atan2(q[11].y - q[12].y, (q[11].x - q[12].x) * prop) };
    return [null, prop];
  }

  // Un cuadro de la cámara: lo que encontró MediaPipe → el mensaje para el fantasma (lo que mirada.py manda por OSC).
  cuadro(caras, cuerpo, ancho, alto, ahora) {
    const [r, prop] = this.detectar(caras, cuerpo, ancho, alto, ahora);
    const dt = Math.max(ahora - this.antesCiclo, 1e-3);
    this.ritmo += (1 / dt - this.ritmo) * (this.ritmo ? 0.15 : 1);
    if (this.nuevo) { this.sx = new Suave(); this.sy = new Suave(); this.cara = new Expresion(); this.memoria = new Memoria(); }
    const m = this.memoria.llamar(mensaje(r, prop, null, this.sx, this.sy, dt, this.cara, this.cuerpo_visto, this.ritmo, this.solo_cuerpo), dt);
    this.antesCiclo = ahora;
    return m;
  }
}
