// El baile: turno + ritmo → inclinaciones, saltos, pulsos, notas y sol. Es la traducción de
// proyectos/11-ojala-horizonte/movimiento.py (allí está explicado cada paso); prueba.py
// comprueba que los dos bailen igual.
const { exp, sin, cos, min, max, abs, floor, round, sqrt, tanh, PI } = Math;
export const BANDAS = 12, PULSOS = 4;
const PENDULO = [[15.0, 0.55], [12.5, 0.50], [10.5, 0.45]], TOPE = 0.24;
const NOTAS = [[5 / 34, 1.0, 0], [8 / 34, -1.5, 1], [13 / 34, 1.0, 0], [0.5, -1.5, 2], [21 / 34, -0.5, 0]];
const EN_HILOS = [[949.07, 1328.06, -1.0, 0], [1178.89, 1370.94, -2.0, 3]];
const ABAJO = 0.07, ARRIBA = 0.70;
export const TURNOS = { nadie: [0, 0], monje: [1, 0], kukeri: [0, 1], ambos: [1, 1] };
const RAPIDO = 60 / 185, LENTO = 60 / 85;

export const nuevo = () => ({
  banda: new Float64Array(BANDAS), lado: 1, est: 'silencio', cuenta: { bombo: 0, caja: 0, platillo: 0 }, bombos: [], fuera: 0, calma: 1, destello: 0, brazo: 1,
  campana: [[0, 0], [0, 0], [0, 0]], onda: 99, fuerza: 0, ordenes: [], fijo: null, hojas: 0, rafaga: 0, reloj: 0, pulsos: [], llega: [0, 0],
  altura: 1, salto: 0, notas: 0, cual: 0, luz: NOTAS.map(() => 0), cancion: 0, quien: 'nadie', manual: null, escena: 0, drop: 0,
  monje: 0, kukeri: 0, baja: 0, tapado: 0, muestra: {}, taps: [], pulso: 0, periodo: 60 / 124, giro: 0,
});

function interp(x, xs, ys) {
  if (x <= xs[0]) return ys[0];
  for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return ys[i - 1] + (ys[i] - ys[i - 1]) * (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
  return ys[ys.length - 1];
}
function escena(guion, t) { let n = 0; while (n + 1 < guion.length && guion[n + 1][0] <= t) n++; return n; }
function doblar(seg, rapido = RAPIDO, lento = LENTO) { while (seg < rapido) seg *= 2; while (seg >= lento) seg /= 2; return seg; }
function mediana(v) { const a = [...v].sort((x, y) => x - y), m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }

function pulso(dt, e, golpe) {
  e.pulso += dt / e.periodo;
  if (!golpe) return;
  e.bombos = [...e.bombos.filter(t => e.reloj - t < 8), e.reloj];
  const saltos = e.bombos.slice(1).map((b, i) => b - e.bombos[i]);
  if (saltos.length >= 3) {
    const medio = mediana(saltos.map(x => doblar(x, e.periodo / 1.414, e.periodo * 1.414)));
    let tiempo = 0, pasos = 0;
    for (const x of saltos.reverse()) {
      const n = round(2 * x / medio) / 2;
      if (n < 0.5 || abs(x / medio - n) > 0.15) break;
      tiempo += x; pasos += n;
    }
    if (pasos >= 3) e.periodo += 0.5 * (doblar(tiempo / pasos) - e.periodo);
  }
  const error = e.pulso - round(e.pulso);
  if (abs(error) < 0.30) { e.pulso -= 0.22 * error; e.fuera = 0; }
  else if (++e.fuera >= 4) { e.pulso -= error; e.fuera = 0; }
}

// Lo que se usa con «ignorar la música»: nada golpea y todo queda a media fuerza.
const QUIETO = { golpes: {}, bombo: 0, caja: 0, platillo: 0, bajo: 0.35, melodia: 0.35, energia: 0.5, bandas: new Float64Array(BANDAS).fill(0.30), estado: 'ignorada', drop: false, subida: 0 };
// Los botones «Ver» del panel: fingen un sonido para mostrar qué hace cada reacción.
const MUESTRAS = { ver_bombo: ['bombo', 1], ver_caja: ['caja', 1], ver_platillo: ['platillo', 1], ver_bajo: ['bajo', 1.5], ver_melodia: ['melodia', 1.5], ver_pausa: ['pausa', 4] };
const esGolpe = z => z === 'bombo' || z === 'caja' || z === 'platillo';
function conMuestra(dt, e, s, ordenes) {
  const nuevas = ordenes.filter(o => o in MUESTRAS).map(o => MUESTRAS[o]), m = e.muestra;
  if (!nuevas.length && !Object.keys(m).length) return s;
  s = { ...s, golpes: { ...s.golpes } };
  for (const [cual, valor] of nuevas) { m[cual] = valor; if (esGolpe(cual)) s.golpes[cual] = 1; }
  for (const cual of Object.keys(m)) {
    if (esGolpe(cual)) { s[cual] = max(s[cual], m[cual]); m[cual] *= exp(-dt / 0.22); if (m[cual] < 0.01) delete m[cual]; continue; }
    m[cual] -= dt;
    if (cual === 'pausa') Object.assign(s, { golpes: {}, bombo: 0, caja: 0, platillo: 0, estado: m[cual] <= 0 ? 'ritmo' : 'pausa', drop: m[cual] <= 0, subida: min(1, (4 - m[cual]) / 3) });
    else s[cual] = max(s[cual], min(1, m[cual] / 0.3));
    if (m[cual] <= 0) delete m[cual];
  }
  return s;
}

// Un cuadro. `s`: lo que oyó oido.js. `aj`: los controles (0 a 1; 0.5 = como se diseñó). `donde`: el segundo
// del guion, si lo lleva la canción; sin él, el guion corre solo.
export function avanzar(dt, e, s, aj, guion, donde = null) {
  const fuerza = n => 2 * (aj[n] ?? 0.5), drama = min(1, fuerza('r_drama')), ordenes = e.ordenes;
  e.ordenes = [];
  if (aj.sin_musica >= 0.5) s = QUIETO;
  s = conMuestra(dt, e, s, ordenes);
  const golpes = s.golpes;
  if (s.drop && drama > 0.05) ordenes.push('drop');
  e.banda = s.bandas; e.est = s.estado;
  for (const z in golpes) e.cuenta[z]++;
  e.reloj += dt;
  const empezar = ordenes.includes('empezar'), campanada = ordenes.includes('campanada'), drop = ordenes.includes('drop');

  if (donde !== null) e.cancion = min(donde, guion[guion.length - 1][0] - 0.01);
  else if (empezar || e.cancion + dt >= guion[guion.length - 1][0]) e.cancion = 0;
  else if (!(aj.pausa >= 0.5)) e.cancion += dt;
  const n = escena(guion, e.cancion);
  if (n !== e.escena || empezar) { e.escena = n; e.manual = null; }
  for (const o of ordenes) {
    if (o in TURNOS) e.fijo = o;                            // se queda hasta tocar «guion»
    else if (o === 'guion' || o === 'empezar') e.fijo = e.manual = null;
    else if (o === 'pasar') { e.manual = { monje: 'kukeri', kukeri: 'ambos' }[e.fijo || e.manual || guion[n][1]] || 'monje'; e.fijo = null; }
    else if (o === 'tap') {                                 // marcar el tempo con el dedo
      e.taps = [...e.taps.filter(x => e.reloj - x < 2).slice(-4), e.reloj];
      if (e.taps.length > 2) { e.periodo = doblar((e.taps.at(-1) - e.taps[0]) / (e.taps.length - 1)); e.bombos = []; }
      e.pulso = round(e.pulso);
    }
    else if (o === 'drop') { e.drop = 8; e.destello = 1; }
    else if (o === 'hojas') e.hojas = 1.5;
    else if (o === 'rafaga') e.rafaga = 2.5;
  }
  for (const r of ['drop', 'hojas', 'rafaga']) e[r] = max(0, e[r] - dt);
  const quien = e.drop > 0 ? 'ambos' : e.fijo || e.manual || guion[n][1];

  pulso(dt, e, 'bombo' in golpes);
  e.destello *= exp(-dt / 0.35);
  let meta = s.estado === 'pausa' || s.estado === 'silencio' ? drama : 0;
  e.calma += (meta - e.calma) * (1 - exp(-dt / (meta > e.calma ? 0.6 : 0.08)));
  e.onda += dt;
  let empuje = 0;
  if (campanada) { e.onda = 0; e.fuerza = 1; empuje = 1.15; }
  if (quien !== e.quien || empezar || drop) { e.quien = quien; e.onda = 0; e.fuerza = 1; empuje = quien === 'kukeri' || quien === 'ambos' ? 1.15 : 0.35; }
  const [metaM, metaK] = TURNOS[quien], lento = 1 - exp(-dt / 0.7);
  e.monje += (metaM - e.monje) * lento;
  e.kukeri += (metaK - e.kukeri) * lento;
  e.salto += ((e.drop > 0 ? 1 : 0) - e.salto) * (1 - exp(-dt / (e.drop > 0 ? 0.30 : 1.6)));
  const puesto = aj.s_altura ?? 0.5, suelto = max(0, 1 - abs(puesto - 0.5) / 0.03);      // en la mitad lo lleva el guion; fuera de ella se queda donde lo pongan
  let alto = puesto < 0.5 ? 2 * puesto : 1 + 8.4 * (puesto - 0.5);
  alto += (interp(e.cancion, guion.map(x => x[0]), guion.map(x => x[3])) - alto) * suelto;
  meta = s.subida * drama;                                  // en la pausa de la canción el sol baja, y con él la luz
  e.baja += (meta - e.baja) * (1 - exp(-dt / (meta > e.baja ? 1 : 0.6)));
  alto *= 1 - 0.6 * e.baja * suelto;
  e.tapado += ((aj.sin_sol >= 0.5 ? 1 : 0) - e.tapado) * (1 - exp(-dt / 0.5));
  e.altura = (alto + (max(alto, 2.1) - alto) * e.salto * suelto) * (1 - e.tapado);
  e.giro = (e.giro + dt * 3.49 * fuerza('giro')) % (2 * PI);

  if ('caja' in golpes) { e.lado = -e.lado; empuje += 0.50 * golpes.caja * e.lado * (0.35 + 0.65 * e.kukeri); }
  if ('bombo' in golpes) empuje += 0.10 * e.lado * e.kukeri;
  if ('platillo' in golpes) e.brazo = -e.brazo;
  e.campana.forEach((c, i) => {
    const [rigidez, freno] = PENDULO[i];
    c[1] += empuje * fuerza('k_campanas') * (1 - 0.18 * i) + dt * (-rigidez * sin(c[0]) - freno * c[1]);
    c[0] += c[1] * dt;
    if (abs(c[0]) > TOPE) { c[0] = Math.sign(c[0]) * TOPE; c[1] *= -0.2; }
  });

  const rBombo = fuerza('r_bombo');
  e.llega = e.llega.map(x => x * exp(-dt / 0.28));
  e.pulsos = e.pulsos.map(([a, m, k]) => [a + dt / e.periodo, m, k]);
  for (const [a, m, k] of e.pulsos) if (a >= 1) e.llega = [max(e.llega[0], m), max(e.llega[1], k)];
  e.pulsos = e.pulsos.filter(x => x[0] < 1);
  e.luz = e.luz.map(x => x * exp(-dt / 0.25));
  if ('bombo' in golpes && rBombo > 0.05) {
    const f = min(1.5, rBombo), flojo = quien === 'nadie' ? 0.45 : 0;
    e.pulsos = [...e.pulsos, [0, f * max(metaM, flojo), f * max(metaK, flojo)]].slice(-PULSOS);
    e.cual = (e.cual + 1) % NOTAS.length;
    e.luz[e.cual] = f;
  }

  const b = e.pulso, primero = floor(b / 8) % 2 === 0, f = b - floor(b);
  const ganas = (0.25 + 0.75 * s.energia) * (1 - 0.8 * e.calma), sube = s.subida * drama, topeG = (nombre, v) => min(1.5, v * fuerza(nombre));
  const k = e.kukeri * ganas * fuerza('k_baile'), m = e.monje * ganas * fuerza('m_baile');
  e.notas = (e.notas + dt / e.periodo / 28 * fuerza('c_notas') * ganas * (0.4 + 1.8 * (1 - f) ** 2)) % 1;
  const brilla = topeG('r_melodia', s.melodia), tope = (v, t) => t * tanh(v / t);
  return {
    inclina: tope(k * fuerza('k_mece') * (primero ? 0.052 : 0.026) * sin(PI * b), 0.12),
    estira: tope(k * fuerza('k_salto') * (primero ? 0.016 : 0.050) * abs(sin(PI * b)) + e.kukeri * min(1, fuerza('k_baile')) * (0.085 * e.destello - 0.030 * sube), 0.11),
    torso: tope(m * fuerza('m_torso') * (primero ? 0.030 : 0.055) * sin(PI * b / 2) + e.monje * min(1, fuerza('m_baile')) * 0.035 * sube, 0.12),
    cabeza: tope(m * fuerza('m_cabeza') * ((primero ? 0.20 : 0.11) * sin(PI * sqrt(f)) + 0.10 * s.caja), 0.45),
    mano: tope(k * fuerza('k_scratch') * ((primero ? 3 : 13) * sin(2 * PI * b) + 9 * s.platillo * e.brazo), 24),
    kukeri: e.kukeri, monje: e.monje, latido: (1 - f) ** 2, onda: min(e.onda, 20), fuerza: e.fuerza, giro: e.giro, cancion: e.cancion,
    lluvia: min(1, max(max(e.drop, e.hojas) / 1.5, 0.5 * sube)), altura: e.altura, salto: e.salto, llega_m: e.llega[0], llega_k: e.llega[1],
    luces: e.luz.map((x, i) => min(1.5, max(x, 0.9 * brilla * s.bandas[2 + 2 * i]))), notas: e.notas, balanceo: 0.16 * ganas * sin(PI * b),
    viento: min(1, max(e.drop, e.rafaga) / 1.5), tempo: 60 / e.periodo,
    bombo: topeG('r_bombo', s.bombo), caja: topeG('r_caja', s.caja), platillo: topeG('r_platillo', s.platillo), semilla: e.cuenta.platillo % 64,
    bajo: topeG('r_bajo', s.bajo), melodia: brilla, energia: s.energia, brillante: (s.bandas[8] + s.bandas[9] + s.bandas[10] + s.bandas[11]) / 4,
    subida: sube, calma: e.calma, destello: e.destello, sacude: topeG('r_caja', s.caja) * e.kukeri * fuerza('k_pelaje'),
  };
}

const separa = s => interp(s, [0, .08, .30, .55, .76], [1.0, 4.8, 11.6, 13.7, 18.4]);

// Dónde va cada nota: x, y, altura, tamaño, hacia dónde la lleva el vaivén (x, y), figura y ángulo.
export function ponerNotas(e, d, camino, tam = 0.5) {
  const enCamino = s => { const p = s * (camino.length - 1), i = min(floor(p), camino.length - 2); return camino[i].map((v, k) => v + (camino[i + 1][k] - v) * (p - i)); };
  const largo = ARRIBA - ABAJO;
  return [...NOTAS.map(([s0, linea, figura], i) => {
    const s = ABAJO + (s0 - ABAJO + e.notas * largo) % largo, [x, y, nx, ny] = enCamino(s);
    const mide = 2 * tam * (13 + 27.6 * (s - NOTAS[0][0])) * min(1, (s - ABAJO) / 0.05, (ARRIBA - s) / 0.05);
    return [x + nx * linea * separa(s), y + ny * linea * separa(s), s, mide, nx, ny, figura, d.balanceo * (-1) ** i];
  }), ...EN_HILOS.map(([x, y, hilo, figura], i) => [x, y, hilo, 20.4 * tam, 0, 0, figura, 0.7 * d.balanceo * (-1) ** i])];
}
