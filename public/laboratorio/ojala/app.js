// Une todo: la música entra por el oído, el baile la convierte en movimiento y la imagen lo dibuja.
import { Oido } from './oido.js';
import { BANDAS, nuevo, avanzar, ponerNotas } from './baile.js';
import { crearImagen } from './imagen.js';
import { armarPanel } from './panel.js';

const $ = id => document.getElementById(id), raiz = document.documentElement, lienzo = $('lienzo'), musica = $('musica');
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const e = nuevo(), pocoMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;
let ajustes = {}, mover, imagen, datos, sonido = null, fuente = null, oido = null, oyo = null, vista = [0, 0, 1, 1], sobra = 0, subidas = 0;
const TOPE_PIXELES = matchMedia('(pointer: coarse)').matches ? 1.0e6 : 2.1e6;
let pixeles = TOPE_PIXELES;

// --- La cámara: qué parte de la portada cabe en esta pantalla -----------------------------------------
// Acostada, se ve como en el proyector, con papel a la izquierda. Parada, la escena va arriba y el papel sigue abajo.
function medir() {
  const w = innerWidth, h = innerHeight, a = w / h;
  const ancho = a >= 1.78 ? 1587 * a : Math.max(1600, Math.min(2822, 2350 * a)), alto = ancho / a, izquierda = ancho >= 1900 ? 2032 - ancho : 92;
  // «Acercar»: en la mitad, lo de siempre; a la derecha, hacia los dos personajes; a la izquierda, más papel.
  const z = ajustes.acercar < 0.5 ? 1.25 - 0.5 * ajustes.acercar : 1.45 - 0.9 * ajustes.acercar, p = Math.max(0, (1 - z) / 0.45);
  const w2 = ancho * z / 2, h2 = alto * z / 2;
  vista = [Math.min(2032 - w2, (izquierda + ancho / 2) * (1 - p) + 1120 * p), Math.max(20 + h2, (66 + h2) * (1 - p) + 1180 * p), 2 * w2, 2 * h2];
  const k = Math.min(devicePixelRatio || 1, Math.sqrt(pixeles / (w * h)));
  lienzo.width = Math.round(w * k); lienzo.height = Math.round(h * k);
  raiz.classList.toggle('parada', a < 1.2);
  raiz.style.setProperty('--suelo', Math.round(1574 / alto * h) + 'px');
}
const enPortada = ev => [vista[0] + (ev.clientX / innerWidth - 0.5) * vista[2], vista[1] + (ev.clientY / innerHeight - 0.5) * vista[3]];
// El sol: de un borde al otro de lo que se ve. En 0.4 queda donde lo puso la portada, y 1 de altura es a medio salir.
const bordes = () => [vista[0] - vista[2] / 2 + 120, Math.min(1900, vista[0] + vista[2] / 2 - 120)];
function solX(v = ajustes.sol_x) { const [a, b] = bordes(); return v < 0.4 ? a + (391 - a) * v / 0.4 : 391 + (b - 391) * (v - 0.4) / 0.6; }
const enElSol = ([x, y]) => e.altura > 0.1 && y < 1430 && Math.hypot(x - solX(), y - (1414.5 + 254.7 * (1 - e.altura))) < 270;
function llevarSol(x, y) {
  const [a, b] = bordes(), alto = Math.min(5.2, Math.max(0, 1 - (y - 1414.5) / 254.7)), v = alto < 1 ? alto / 2 : 0.5 + (alto - 1) / 8.4;
  mover('sol_x', Math.min(1, Math.max(0, x < 391 ? 0.4 * (x - a) / (391 - a) : 0.4 + 0.6 * (x - 391) / (b - 391))));
  mover('s_altura', Math.abs(v - 0.5) < 0.03 ? (v < 0.5 ? 0.47 : 0.53) : v);           // muy cerca de la mitad volvería a llevarlo el guion
}
function queHay([x, y]) {
  if (Math.hypot((x - 885) / 235, (y - 1230) / 260) < 1) return 'monje';
  if (x > 1205 && x < 1650 && y > 950 && y < 1515 && y > 950 + (x - 1430) * 1.9) return 'kukeri';
  if (enElSol([x, y])) return 'drop';
  if (y < 900 && x > 60) return 'hojas';
  return null;
}

// --- La música -------------------------------------------------------------------------------------------
function encender() {
  sonido ??= new (window.AudioContext || window.webkitAudioContext)();
  oido ??= new Oido(sonido.sampleRate);
  return sonido.state === 'running' ? null : sonido.resume();
}
function analizador() { const a = sonido.createAnalyser(); a.fftSize = 2048; return a; }
let deMusica = null, flujo = null;
async function tocar() {
  const encendido = encender();                            // sin esperar: el iPhone solo deja sonar dentro del toque
  apagarMicro();
  if (!deMusica) { deMusica = analizador(); sonido.createMediaElementSource(musica).connect(deMusica); deMusica.connect(sonido.destination); }
  fuente = deMusica;
  await Promise.all([musica.play(), encendido]);
  entrar();
}
// Modo escucha: la portada baila con lo que suene en el cuarto.
async function escuchar() {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('sin micrófono', 'NotSupportedError');
  const encendido = encender();
  apagarMicro();
  // Sin los arreglos que los celulares le hacen a la voz: se comen el bombo.
  const nuevo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  await encendido;
  if (sonido.state !== 'running') await sonido.resume();
  musica.pause();
  flujo = nuevo;
  flujo.getAudioTracks()[0].onended = () => { if (flujo === nuevo) { parar(); aviso('El micrófono se apagó. Toca «Escuchar la música» para seguir.'); } };
  const oreja = analizador(), mudo = sonido.createGain();  // solo se escucha: no se graba, no se envía y no suena por los parlantes
  mudo.gain.value = 0;
  sonido.createMediaStreamSource(flujo).connect(oreja).connect(mudo).connect(sonido.destination);
  fuente = oreja;
  sinOir = 0;
  entrar();
}
function apagarMicro() { flujo?.getTracks().forEach(t => t.stop()); flujo = null; }
function parar() { musica.pause(); apagarMicro(); salir(); }
const sonando = () => flujo !== null || (deMusica !== null && !musica.paused);

// --- La página ----------------------------------------------------------------------------------------------
let quieto = 0, vigilia = null;
function entrar() {
  raiz.classList.add('viva');
  aviso('');
  despertar();
  navigator.wakeLock?.request('screen').then(v => { vigilia = v; }).catch(() => {});
}
function salir() { raiz.classList.remove('viva'); vigilia?.release().catch(() => {}); vigilia = null; }
function despertar() { raiz.classList.remove('sola'); clearTimeout(quieto); quieto = setTimeout(() => raiz.classList.toggle('sola', !raiz.classList.contains('abierta')), 4500); }
function aviso(texto) { $('aviso').textContent = texto; }
const intentar = (hacer, avisos) => () => hacer().catch(err => { console.warn(err); aviso(avisos[err.name] || avisos.otro); });

$('escuchar').onclick = intentar(escuchar, {
  NotAllowedError: 'Falta el permiso del micrófono. Actívalo para esta página en los ajustes del navegador y toca otra vez.',
  NotFoundError: 'Este aparato no tiene micrófono. Puedes poner una canción.',
  NotSupportedError: 'Este navegador no deja usar el micrófono. Abre el enlace en Chrome o en Safari.',
  otro: 'No se pudo abrir el micrófono. Cierra otras aplicaciones que lo estén usando y toca otra vez.',
});
const poner = intentar(tocar, { NotAllowedError: 'Tu canción está lista: toca «Seguir con mi canción».', otro: 'Este archivo no se puede reproducir aquí. Prueba con un mp3.' });
$('archivo').onchange = ev => {
  const f = ev.target.files[0];
  if (!f) return;
  if (musica.src) URL.revokeObjectURL(musica.src);
  musica.src = URL.createObjectURL(f);
  $('seguir').hidden = false;
  musica.onerror = () => { musica.onerror = null; musica.removeAttribute('src'); $('seguir').hidden = true; };
  poner();
  ev.target.value = '';
};
$('seguir').onclick = poner;
$('pausa').onclick = parar;
document.addEventListener('visibilitychange', () => { if (!document.hidden && sonando()) sonido.resume(); });      // al volver de otra aplicación

function abrirPanel(si) {
  raiz.classList.toggle('abierta', si);
  $('panel').inert = !si;
  for (const b of document.querySelectorAll('.controles')) b.setAttribute('aria-expanded', si);
  if (si) $('cerrar').focus({ preventScroll: true }); else [...document.querySelectorAll('.controles')].find(b => b.offsetParent)?.focus({ preventScroll: true });
  despertar();
}
for (const b of document.querySelectorAll('.controles')) b.onclick = () => abrirPanel(true);
$('cerrar').onclick = () => abrirPanel(false);
addEventListener('keydown', ev => { if (ev.key === 'Escape' && raiz.classList.contains('abierta')) abrirPanel(false); });
if (raiz.requestFullscreen) $('pantalla').onclick = () => document.fullscreenElement ? document.exitFullscreen() : raiz.requestFullscreen().catch(() => {});
else $('pantalla').hidden = true;
// Tocar: al monje o al kukeri les da el turno (otra vez, lo suelta); al sol, lanza el drop; al árbol, hojas. El sol además se arrastra.
let agarre = null;
lienzo.addEventListener('pointerdown', ev => {
  const p = enPortada(ev), o = queHay(p);
  if (o === 'drop') { agarre = { x: ev.clientX, y: ev.clientY, dx: solX() - p[0], dy: 1414.5 + 254.7 * (1 - e.altura) - p[1], movido: false }; lienzo.setPointerCapture(ev.pointerId); }
  else if (o) e.ordenes.push(...(o === 'hojas' ? ['hojas', 'rafaga'] : [o === e.fijo ? 'guion' : o]));
  despertar();
});
lienzo.addEventListener('pointermove', ev => {
  if (agarre && (agarre.movido ||= Math.hypot(ev.clientX - agarre.x, ev.clientY - agarre.y) > 8)) { const p = enPortada(ev); llevarSol(p[0] + agarre.dx, p[1] + agarre.dy); }
  const o = agarre || queHay(enPortada(ev));
  lienzo.style.cursor = agarre ? 'grabbing' : o === 'drop' ? 'grab' : o ? 'pointer' : '';
  if (ev.pointerType === 'mouse') despertar();
});
lienzo.addEventListener('pointerup', () => { if (agarre && !agarre.movido) e.ordenes.push('drop'); agarre = null; });
lienzo.addEventListener('pointercancel', () => { agarre = null; });
addEventListener('keydown', despertar);
addEventListener('focusin', despertar);
addEventListener('resize', medir);

// --- Cada cuadro ------------------------------------------------------------------------------------------------
const muestras = new Float32Array(2048), vidas = new Float32Array(2 * BANDAS), pulsos = new Float32Array(4 * BANDAS), notas = new Float32Array(4 * BANDAS), notasB = new Float32Array(4 * BANDAS);
const CALLADO = { golpes: {}, bombo: 0, caja: 0, platillo: 0, bajo: 0, melodia: 0, energia: 0, bandas: new Float64Array(BANDAS), estado: 'silencio', drop: false, subida: 0 };
let sinOir = 0, antes = 0, faltaOir = 0, fase = 0, reloj = 0, tinta = -1, noche = 0, medidas = [];

// Que se sepa si está oyendo: una barra con el volumen, y un aviso si pasan unos segundos sin música.
function decirSiOye(dt) {
  $('nivel').style.transform = 'scaleX(' + (oyo.energia * (oyo.estado === 'silencio' ? 0 : 1)).toFixed(2) + ')';
  for (const z in oyo.golpes) { const p = $('oye-' + z); p.classList.remove('si'); void p.offsetWidth; p.classList.add('si'); }
  sinOir = flujo && oyo.estado === 'silencio' ? sinOir + dt : 0;
  const texto = sinOir > 4 ? 'No oigo música. Súbele el volumen o acerca este aparato al parlante.' : flujo ? 'Escuchando la música' : 'Suena tu canción';
  if ($('oyendo').textContent !== texto) $('oyendo').textContent = texto;
  raiz.classList.toggle('sorda', sinOir > 4);
}

function cuadro(ahora) {
  requestAnimationFrame(cuadro);
  const real = (ahora - antes) / 1000, dt = Math.min(0.1, Math.max(0, real));
  antes = ahora;
  if (dt === 0) return;
  // El oído va a 30 veces por segundo, como en TouchDesigner; los golpes se entregan una sola vez.
  faltaOir += dt;
  if (oyo) oyo = { ...oyo, golpes: {}, drop: false };
  if (fuente && faltaOir >= 1 / 30 - 0.002) {
    fuente.getFloatTimeDomainData(muestras);
    if (!sonando()) muestras.fill(0);
    oyo = oido.oir(muestras, Math.min(2048, Math.round(sonido.sampleRate * faltaOir)), faltaOir, 2 * ajustes.s_total);
    decirSiOye(faltaOir);
    faltaOir = 0;
  }
  // La canción lleva el guion: sus 6 minutos se acomodan a lo que dure.
  const fin = datos.guion.at(-1)[0], donde = flujo ? null : musica.duration > 0 && isFinite(musica.duration) ? musica.currentTime / musica.duration * fin : e.cancion;
  const a = ajustes, d = avanzar(dt, e, oyo || CALLADO, a, datos.guion, donde), puestas = ponerNotas(e, d, datos.camino, a.c_tam);
  fase += dt * (0.03 + 0.75 * a.c_velocidad * (0.4 + 0.83 * d.energia));
  reloj = (reloj + dt) % 3600;
  const destello = d.destello * (pocoMovimiento ? 0.3 : 1);
  for (let i = 0; i < BANDAS; i++) {
    vidas.set([Math.min(1.3, e.banda[i] * 2 * a.s_total), i < 3 ? e.campana[i][0] : 0], 2 * i);
    pulsos.set([...(e.pulsos[i] || [2, 0, 0]), d.luces[i] || 0], 4 * i);
    notas.set(puestas[i] ? puestas[i].slice(0, 4) : [0, 0, 0, 0], 4 * i);
    notasB.set(puestas[i] ? puestas[i].slice(4) : [0, 0, 0, 0], 4 * i);
  }
  noche += ((a.voltear >= 0.5 ? 1 : 0) - noche) * (1 - Math.exp(-dt / 0.5));
  // Las mismas cuentas de construir.py
  imagen.pintar({
    uTiempo: [fase * 3, reloj, d.onda, d.fuerza], uLuz: [0.15 + 1.3 * a.sol, noche, 2 * a.c_vibra, 0],
    uMusica: [d.energia, d.bajo, d.brillante, d.viento], uGolpes: [d.bombo, d.caja, d.platillo, d.semilla],
    uForma: [d.melodia, d.subida, d.calma, d.sacude], uEventos: [d.lluvia, d.giro, d.mano, 0], uSol: [d.altura, d.salto, d.llega_m, d.llega_k],
    uKukeri: [d.inclina, d.estira, d.kukeri, d.latido], uMonje: [d.torso, d.cabeza, d.monje, destello],
    uAjLuz: [2 * a.foco, 2 * a.aureola, 2 * a.hierba, 2 * a.rayos], uAjColor: [0.4 + 1.2 * a.brillo, a.calidez, 2 * a.saturacion, 0.5 + a.contraste],
    uAjCinta: [24 * a.c_onda, 0.5 + 3 * a.c_curvas, 2 * a.c_brillo, 2 * a.c_pulso], uAjArbol: [2 * a.a_mece, 2 * a.a_tiembla, 2 * a.a_oro, 2.5 * a.hojas],
    uAjCuerpos: [2 * a.k_pelaje, 2 * a.m_respira, a.sombra, 0],
    uCamara: [lienzo.width, solX(), 0, 0],
  }, vidas, pulsos, notas, notasB, vista);

  const t = Math.round(100 * suave(0.52, 0.70, noche));       // las letras: tinta de día, papel de noche
  if (t !== tinta) { tinta = t; raiz.style.setProperty('--noche', t + '%'); }
  // Si el aparato no alcanza, menos pixeles antes que menos cuadros.
  if (real < 0.25 && document.hasFocus()) medidas.push(real);
  if (medidas.length === 60) {
    const media = medidas.reduce((x, y) => x + y) / 60;
    if (media > 0.028 && pixeles > 0.35e6) { pixeles = 0.7 * Math.min(pixeles, lienzo.width * lienzo.height); sobra = 0; medir(); }
    else if (media < 0.018 && pixeles < TOPE_PIXELES && ++sobra === 8 && subidas++ < 2) { pixeles = Math.min(TOPE_PIXELES, pixeles * 1.4); sobra = 0; medir(); }
    medidas = [];
  }
}

try {
  datos = await (await fetch('datos.json')).json();
  imagen = await crearImagen(lienzo, p => raiz.style.setProperty('--carga', p));
  lienzo.addEventListener('webglcontextlost', ev => ev.preventDefault());
  lienzo.addEventListener('webglcontextrestored', () => location.reload());
  ({ valores: ajustes, mover } = armarPanel($('ajustes'), datos, e, n => { if (n === 'acercar') medir(); }));
  medir();
  requestAnimationFrame(t => { antes = t; requestAnimationFrame(cuadro); raiz.classList.add('lista'); });
} catch (err) {
  console.error(err);
  raiz.classList.add('fallo');
  const f = document.querySelector('#fijo img'); f.src = f.dataset.src;
}
window.ojala = { e, get oyo() { return oyo; }, get pixeles() { return [lienzo.width, lienzo.height]; } };      // para mirar por dentro desde la consola
