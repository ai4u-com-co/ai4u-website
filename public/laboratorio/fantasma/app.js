// Une todo: la cámara entra por los ojos (ojos.js → mirada.js), la música por el oído (oido.js),
// el fantasma decide qué hace (comportamiento.js) y la imagen lo dibuja (imagen.js).
// Nada se graba ni se envía: la cámara y el micrófono se leen aquí mismo y solo salen números.
import { Fantasma, Reloj } from './comportamiento.js';
import { Oido } from './oido.js';
import { crearImagen } from './imagen.js';

const $ = id => document.getElementById(id), raiz = document.documentElement, lienzo = $('lienzo');
const pocoMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;
const parametros = new URLSearchParams(location.search);
const PRUEBA = parametros.has('prueba') ? parametros.get('prueba') : null;     // ?prueba=archivo: un video o una foto en vez de la cámara
const f = new Fantasma(), reloj = new Reloj();
let imagen, zoom = 1, prop = 16 / 9;
const TOPE_PIXELES = matchMedia('(pointer: coarse)').matches ? 1.0e6 : 2.1e6;
let pixeles = TOPE_PIXELES, sobra = 0, subidas = 0, medidas = [];

// Lo que se le dice a la persona: un aviso (un error, o cómo va la carga) manda sobre una pista (no te veo, no oigo).
let fijo = '', pista = '';
function mostrar() { const t = fijo || pista; if ($('aviso').textContent !== t) $('aviso').textContent = t; }
function aviso(texto) { fijo = texto; mostrar(); }

// --- La pantalla ----------------------------------------------------------------------------------------------
// En una pantalla parada la pintura se achica, para que quepan las orejas y los brazos.
function medir() {
  const w = innerWidth, h = innerHeight;
  prop = w / h;
  zoom = Math.min(1, prop * 1120 / 960);
  const k = Math.min(devicePixelRatio || 1, Math.sqrt(pixeles / (w * h)));
  lienzo.width = Math.max(1, Math.round(w * k)); lienzo.height = Math.max(1, Math.round(h * k));
  f.prop = prop; f.zoom = zoom;
}
addEventListener('resize', medir);

// --- Sin cámara: mira alrededor ---------------------------------------------------------------------------------
// Para que no se quede quieto mientras nadie le prende la cámara: alguien imaginario que mira por la pantalla,
// de vez en cuando justo a él. Son las mismas señales que mandaría la cámara.
function alrededor(t) {
  const v = pocoMovimiento ? 0.5 : 1;
  return { hay: 1, fiable: 1, x: 0, y: 0, tam: 1, ritmo: 30,
    mx: 0.5 + 0.42 * Math.sin(0.23 * v * t) * Math.cos(0.11 * v * t + 1),
    my: 0.42 + 0.26 * Math.sin(0.17 * v * t + 2) * Math.cos(0.07 * v * t),
    ladea: 0.18 * Math.sin(0.09 * v * t + 0.5), sonrisa: 0.35 * Math.max(0, Math.sin(0.05 * t - 1)) };
}

// --- Los ojos: la cámara (o el archivo de prueba) ----------------------------------------------------------------
let ojos = null, flujo = null, encendida = false, cargando = false, sinNadie = 0, tropiezos = 0, vigilia = null;
const video = $('camara-video');

// (el nombre de un DOMException no se puede cambiar: se envuelve)
const falloDeCarga = e => Object.assign(new Error('no cargaron los ojos', { cause: e }), { name: 'Carga' });
function errorCamara(err) {
  console.warn(err, err.cause || '');
  if (PRUEBA !== null && err.name !== 'Carga') { aviso('No se pudo abrir el archivo de prueba' + (PRUEBA ? ' «' + PRUEBA + '»' : '') + '.'); return; }
  const textos = {
    NotAllowedError: 'Falta el permiso de la cámara. Dale permiso a esta página en los ajustes del navegador y toca otra vez.',
    SecurityError: 'Falta el permiso de la cámara. Dale permiso a esta página en los ajustes del navegador y toca otra vez.',
    NotFoundError: 'Este aparato no tiene cámara. El fantasma sigue aquí: puedes ponerle música.',
    OverconstrainedError: 'Este aparato no tiene una cámara que sirva. El fantasma sigue aquí: puedes ponerle música.',
    NotReadableError: 'Otra aplicación está usando la cámara. Ciérrala y toca otra vez. Mientras tanto, puedes ponerle música.',
    NotSupportedError: 'Este navegador no deja usar la cámara. Abre el enlace en Chrome, Safari o Firefox.',
    Carga: 'No se pudieron cargar los ojos del fantasma. Revisa la conexión y toca otra vez.',
  };
  aviso(textos[err.name] || 'No se pudo abrir la cámara. Toca otra vez.');
}

async function fuenteDePrueba() {
  // un archivo del mismo sitio (?prueba=carpeta/archivo.mp4) o, sin nombre, uno que se elige del aparato
  let url = PRUEBA;
  if (!url) {
    $('elegir-caja').hidden = false;
    url = await new Promise(listo => { $('elegir').onchange = ev => { const a = ev.target.files[0]; if (a) listo(URL.createObjectURL(a)); }; });
    $('elegir-caja').hidden = true;
  } else {
    const u = new URL(url, document.baseURI);
    if (u.origin !== location.origin) throw Object.assign(new Error('solo archivos de este sitio'), { name: 'NotSupportedError' });
    url = u.href;
  }
  const esFoto = /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(url) || (url.startsWith('blob:') && $('elegir').files[0]?.type.startsWith('image/'));
  if (esFoto) {
    const i = new Image();
    i.src = url;
    await i.decode();
    return i;
  }
  video.src = url; video.loop = true;
  $('muestra').src = url;
  raiz.classList.add('prueba');
  await Promise.all([video.play(), $('muestra').play().catch(() => {})]);
  return video;
}

async function encender() {
  if (cargando) return;
  cargando = true;
  $('camara').disabled = true;
  aviso('');
  try {
    let fuente;
    if (PRUEBA !== null) {
      fuente = await fuenteDePrueba();
    } else {
      if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('sin cámara'), { name: 'NotSupportedError' });
      const chico = matchMedia('(pointer: coarse)').matches;
      flujo = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: chico ? 640 : 1280 }, height: { ideal: chico ? 480 : 720 }, frameRate: { ideal: 30 } } });
      flujo.getVideoTracks()[0].onended = () => { if (encendida) { apagar(); aviso('La cámara se apagó. Toca «Activar la cámara» para seguir.'); } };
      video.srcObject = flujo;
      await video.play();
      fuente = video;
    }
    if (!ojos) {
      try { ojos = await abrirOjos(fuente, (texto, fr) => { aviso(texto ? texto + (fr ? ' ' + Math.round(100 * fr) + ' %' : '') : ''); }); } catch (e) { throw falloDeCarga(e); }
    } else {
      ojos.reiniciar(fuente);
    }
    encendida = true; sinNadie = 0; tropiezos = 0;
    raiz.classList.add('mirando');
    $('camara').querySelector('span').textContent = 'Apagar la cámara';
    navigator.wakeLock?.request('screen').then(v => { vigilia = v; }).catch(() => {});
    despertar();
  } catch (err) {
    if (flujo) { flujo.getTracks().forEach(t => t.stop()); flujo = null; }
    errorCamara(err);
  } finally {
    cargando = false;
    $('camara').disabled = false;
  }
}

function apagar() {
  encendida = false;
  flujo?.getTracks().forEach(t => t.stop());
  flujo = null;
  video.pause(); video.removeAttribute('src'); video.srcObject = null;
  $('muestra').pause();
  raiz.classList.remove('mirando', 'prueba', 'quieta');
  $('camara').querySelector('span').textContent = 'Activar la cámara';
  if (!oyendo()) { vigilia?.release().catch(() => {}); vigilia = null; }
  aviso('');
}

let abrirOjos;                                                    // ojos.js (y MediaPipe) se cargan solo al pedir la cámara
$('camara').onclick = async () => {
  if (encendida) { apagar(); return; }
  if (!abrirOjos) {
    try { ({ abrirOjos } = await import('./ojos.js')); } catch (e) { errorCamara(falloDeCarga(e)); return; }
  }
  encender();
};

// --- El oído: el micrófono ---------------------------------------------------------------------------------------
let sonido = null, oido = null, micro = null, oreja = null, oyo = null, faltaOir = 0, sinMusica = 0;
const muestras = new Float32Array(2048);
const musica = $('musica');
let cable = null, direccion = null;                          // la canción propia: su entrada al sonido y su dirección en el aparato
const oyendo = () => micro !== null || !musica.paused;
async function escuchar() {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('sin micrófono'), { name: 'NotSupportedError' });
  sonido ??= new (window.AudioContext || window.webkitAudioContext)();
  const encendido = sonido.state === 'running' ? null : sonido.resume();    // sin esperar: el iPhone solo deja sonar dentro del toque
  // Sin los arreglos que los celulares le hacen a la voz: se comen el bombo.
  const nuevo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  await encendido;
  if (sonido.state !== 'running') await sonido.resume();
  quitar();
  micro = nuevo;
  oido = new Oido(sonido.sampleRate);
  micro.getAudioTracks()[0].onended = () => { if (micro === nuevo) { callar(); aviso('El micrófono se apagó. Toca «Que escuche la música» para seguir.'); } };
  oreja = sonido.createAnalyser(); oreja.fftSize = 2048;
  const mudo = sonido.createGain();                          // solo se escucha: no suena por los parlantes
  mudo.gain.value = 0;
  sonido.createMediaStreamSource(micro).connect(oreja).connect(mudo).connect(sonido.destination);
  sinMusica = 0;
  $('oir').textContent = 'Dejar de escuchar';
  aviso('');
}
function callar() {
  micro?.getTracks().forEach(t => t.stop());
  micro = null; oreja = null; oyo = null;
  $('oir').textContent = 'Que escuche la música';
}

// Una canción del aparato, sin micrófono: suena por los parlantes y el fantasma la oye por dentro.
async function poner(archivo) {
  sonido ??= new (window.AudioContext || window.webkitAudioContext)();
  const encendido = sonido.state === 'running' ? null : sonido.resume();
  if (micro) callar();
  if (direccion) URL.revokeObjectURL(direccion);
  musica.src = direccion = URL.createObjectURL(archivo);
  cable ??= sonido.createMediaElementSource(musica);
  cable.disconnect();
  oido = new Oido(sonido.sampleRate);
  oreja = sonido.createAnalyser(); oreja.fftSize = 2048;
  cable.connect(oreja); cable.connect(sonido.destination);
  sinMusica = 0;
  $('seguir').hidden = false;
  await musica.play();
  await encendido;
  aviso('');
}
function quitar() {
  if (!direccion) return;
  musica.pause(); musica.removeAttribute('src'); musica.load();
  URL.revokeObjectURL(direccion); direccion = null;
  cable.disconnect();
  oreja = null; oyo = null;
  $('seguir').hidden = true;
}
for (const e of ['play', 'pause']) musica.addEventListener(e, () => { $('seguir').textContent = musica.paused ? 'Seguir con mi canción' : 'Pausar mi canción'; });
function errorCancion(err) {
  console.warn(err);
  if (err.name === 'AbortError') return;                     // eligió otra antes de que esta sonara
  if (err.name === 'NotAllowedError') { aviso('Tu canción está lista: toca «Seguir con mi canción».'); return; }
  quitar();
  aviso('Este archivo no se puede reproducir aquí. Prueba con un mp3.');
}
$('archivo').onchange = ev => {
  const a = ev.target.files[0];
  ev.target.value = '';                                       // para poder elegir otra vez la misma
  if (a) poner(a).catch(errorCancion);
};
$('seguir').onclick = () => {
  if (!musica.paused) { musica.pause(); return; }
  sonido.resume();
  musica.play().then(() => aviso('')).catch(errorCancion);
};
$('oir').onclick = () => {
  if (micro) { callar(); aviso(''); return; }
  escuchar().catch(err => {
    console.warn(err);
    aviso({
      NotAllowedError: 'Falta el permiso del micrófono. Dale permiso a esta página en los ajustes del navegador y toca otra vez.',
      NotFoundError: 'Este aparato no tiene micrófono.',
      NotReadableError: 'Otra aplicación está usando el micrófono. Ciérrala y toca otra vez.',
      NotSupportedError: 'Este navegador no deja usar el micrófono. Abre el enlace en Chrome, Safari o Firefox.',
    }[err.name] || 'No se pudo abrir el micrófono. Toca otra vez.');
  });
};
document.addEventListener('visibilitychange', () => { if (!document.hidden && oyendo()) sonido.resume(); });

// --- Lo demás de la página ----------------------------------------------------------------------------------------
if (raiz.requestFullscreen) $('pantalla').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : raiz.requestFullscreen()).catch(() => {});
else $('pantalla').hidden = true;
// Con la cámara encendida los botones se esconden solos; cualquier movimiento o tecla los trae.
let quieto = 0;
function despertar() { raiz.classList.remove('quieta'); clearTimeout(quieto); quieto = setTimeout(() => raiz.classList.add('quieta'), 5000); }
for (const e of ['pointermove', 'pointerdown', 'keydown', 'focusin']) addEventListener(e, despertar);

// --- Cada cuadro ----------------------------------------------------------------------------------------------------
let antes = 0;
function cuadro(ms) {
  requestAnimationFrame(cuadro);
  const real = (ms - antes) / 1000, dt = Math.min(0.1, Math.max(0, real)), ahora = ms / 1000;
  antes = ms;
  if (dt === 0) return;

  // lo que ve la cámara; si deja de dar imagen por dos segundos, no hay nadie (como el «latido» de vida.py)
  let senal;
  if (encendida && ojos?.vivo) {
    try { ojos.mirar(); tropiezos = 0; } catch (e) {        // un cuadro malo no tumba la pieza; muchos seguidos, sí
      if (++tropiezos === 1) console.warn(e);
      if (tropiezos > 30) { apagar(); aviso('Los ojos del fantasma dejaron de funcionar. Toca «Activar la cámara» para volver a empezar.'); }
    }
    senal = ahora - ojos.cuando < 2 ? ojos.senal : {};
    sinNadie = senal.hay ? 0 : sinNadie + dt;
  } else {
    senal = alrededor(ahora);
  }

  // lo que oye: 30 veces por segundo, como en TouchDesigner; los golpes se entregan una sola vez
  faltaOir += dt;
  if (oyo) oyo = { ...oyo, golpes: {}, drop: false };
  if (oreja && faltaOir >= 1 / 30 - 0.002) {
    oreja.getFloatTimeDomainData(muestras);
    oyo = oido.oir(muestras, Math.min(2048, Math.round(sonido.sampleRate * faltaOir)), faltaOir);
    sinMusica = oyo.nivel < 0.0019 ? sinMusica + faltaOir : 0;
    faltaOir = 0;
  }
  pista = encendida && sinNadie > 4 ? 'No te veo. Ponte frente a la cámara, con luz de frente.'
    : micro && sinMusica > 6 ? 'No oigo música. Súbele el volumen, acerca este aparato al parlante o pon una canción tuya.' : '';
  mostrar();

  const v = f.paso(dt, senal, oreja ? oyo : null);        // sin micrófono, silencio
  imagen.pintar({ ...v, t: reloj.llamar(ahora, v.presencia > 0.2), dt, prop, cero: 0, escala: v.escala * zoom, cal_x: 0, cal_y: 0, cal_on: 0, cal_va: 0 });

  // Si el aparato no alcanza, menos píxeles antes que menos cuadros.
  if (real < 0.25 && document.hasFocus()) medidas.push(real);
  if (medidas.length === 60) {
    const media = medidas.reduce((x, y) => x + y) / 60;
    if (media > 0.028 && pixeles > 0.3e6) { pixeles = 0.7 * Math.min(pixeles, lienzo.width * lienzo.height); sobra = 0; medir(); }
    else if (media < 0.018 && pixeles < TOPE_PIXELES && ++sobra === 8 && subidas++ < 2) { pixeles = Math.min(TOPE_PIXELES, pixeles * 1.4); sobra = 0; medir(); }
    medidas = [];
  }
}

try {
  medir();
  imagen = await crearImagen(lienzo, p => raiz.style.setProperty('--carga', p));
  lienzo.addEventListener('webglcontextlost', ev => ev.preventDefault());
  lienzo.addEventListener('webglcontextrestored', () => location.reload());
  requestAnimationFrame(t => { antes = t; requestAnimationFrame(cuadro); raiz.classList.add('lista'); });
  if (PRUEBA !== null) {                                     // la prueba arranca sola
    ({ abrirOjos } = await import('./ojos.js'));
    encender();
  }
} catch (err) {
  console.error(err);
  raiz.classList.add('fallo');
}
window.fantasma = { f, get ojos() { return ojos; }, get oyo() { return oyo; }, get pixeles() { return [lienzo.width, lienzo.height]; } };   // para mirar por dentro desde la consola
