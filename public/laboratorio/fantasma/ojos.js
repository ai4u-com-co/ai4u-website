// La cámara y MediaPipe: lo que en la pieza hacen la cámara, Detector y Cuerpos de mirada.py.
// Todo pasa dentro del navegador: la imagen no sale del aparato y no se guarda.
//   cara en cada cuadro de la cámara · cuerpo y manos un cuadro sí y otro no (cuestan cuatro veces más),
//   y sin nadie al frente, solo el cuerpo cuatro veces por segundo (como el hilo «Cuerpos» de mirada.py).
import { Mirada, Recorte, manos_en_imagen } from './mirada.js';

const MODELOS = { cara: 'modelos/face_landmarker.task', cuerpo: 'modelos/pose_landmarker_lite.task', manos: 'modelos/gesture_recognizer.task' };
const ahora = () => performance.now() / 1000;

// Trae un modelo mostrando cuánto lleva.
async function modelo(ruta, avance) {
  const r = await fetch(ruta);
  if (!r.ok) throw new Error('no se pudo cargar ' + ruta);
  const total = +r.headers.get('content-length') || 0, partes = [];
  let van = 0;
  for (const lector = r.body.getReader(); ;) {
    const { done, value } = await lector.read();
    if (done) break;
    partes.push(value); van += value.length;
    if (total) avance(van / total);
  }
  const todo = new Uint8Array(van);
  let i = 0;
  for (const p of partes) { todo.set(p, i); i += p.length; }
  return todo;
}

export class Ojos {
  // fuente: un <video> (cámara o archivo de prueba) o un <img>. avisar(texto, fraccion): cómo va la carga.
  constructor(fuente, avisar) {
    this.fuente = fuente; this.avisar = avisar;
    this.cara = this.cuerpo = this.manos = null;
    this.senal = { hay: 0 }; this.cuando = 0;               // el último mensaje y a qué hora llegó
    this.mirada = new Mirada(ahora());
    this.recorte = new Recorte();
    this.visto = { cuando: 0, poses: [], manos: [] };
    this.trozo = typeof document === 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
    this.ms = { cara: 0, cuerpo: 0, manos: 0 };
    this.vuelta = 0; this.ultimoCuerpo = 0; this.tiempoVisto = -1;
    this.delegado = 'GPU';
    this.vivo = false;
  }

  async cargar() {
    const vision = await import('./mediapipe/vision_bundle.mjs');
    const base = new URL('mediapipe', import.meta.url).href;
    const archivos = await vision.FilesetResolver.forVisionTasks(base);
    this.avisar('Preparando los ojos del fantasma…', 0);
    const crear = async (Clase, buffer, opciones) => {
      for (const delegate of this.delegado === 'GPU' ? ['GPU', 'CPU'] : ['CPU']) {
        try {
          return await Clase.createFromOptions(archivos, { baseOptions: { modelAssetBuffer: buffer, delegate }, runningMode: 'VIDEO', ...opciones });
        } catch (e) {
          if (delegate === 'CPU') throw e;
          console.warn('MediaPipe sin tarjeta gráfica:', e);
          this.delegado = 'CPU';
        }
      }
    };
    // primero la cara: con ella el fantasma ya mira; el cuerpo y las manos llegan después
    const bCara = await modelo(MODELOS.cara, f => this.avisar('Preparando los ojos del fantasma…', 0.6 * f));
    this.cara = await crear(vision.FaceLandmarker, bCara, { outputFaceBlendshapes: true, numFaces: 3 });
    this.vivo = true;
    this.avisar('', 1);
    // sin esperar: si el cuerpo o las manos no cargan, el fantasma igual mira e imita la cara
    (async () => {
      this.cuerpo = await crear(vision.PoseLandmarker, await modelo(MODELOS.cuerpo, () => {}), { numPoses: 3 });
      this.manos = await crear(vision.GestureRecognizer, await modelo(MODELOS.manos, () => {}), { numHands: 4 });
    })().catch(e => console.warn('El cuerpo o las manos no cargaron:', e));
  }

  // Los relojes de MediaPipe tienen que avanzar siempre, cada modelo con el suyo.
  reloj(n) { this.ms[n] = Math.max(this.ms[n] + 1, Math.round(performance.now())); return this.ms[n]; }

  medidas() {
    const f = this.fuente;
    return f.videoWidth !== undefined ? [f.videoWidth, f.videoHeight] : f.naturalWidth !== undefined ? [f.naturalWidth, f.naturalHeight] : [f.width, f.height];
  }

  // Si hay un cuadro nuevo, lo mira. Devuelve true si miró.
  mirar() {
    if (!this.vivo) return false;
    const f = this.fuente, [ancho, alto] = this.medidas();
    if (!ancho || !alto) return false;
    if (f.videoWidth !== undefined) {
      if (f.readyState < 2 || f.currentTime === this.tiempoVisto) return false;
      this.tiempoVisto = f.currentTime;
    } else if (f.naturalWidth !== undefined && ahora() - this.cuando < 1 / 15) {
      return false;                                           // una foto quieta: quince veces por segundo basta
    }                                                         // un ImageBitmap (así llegan al hilo aparte) siempre es un cuadro nuevo
    const t = ahora();
    const r = this.cara.detectForVideo(f, this.reloj('cara'));
    // el cuerpo y las manos: un cuadro sí y otro no; sin nadie, cuatro veces por segundo y sin manos
    this.vuelta++;
    if (this.cuerpo && (this.mirada.reposo ? t - this.ultimoCuerpo > 0.25 : this.vuelta % 2 === 0)) {
      this.ultimoCuerpo = t;
      const poses = this.cuerpo.detectForVideo(f, this.reloj('cuerpo')).landmarks || [];
      let manos = [];
      if (poses.length && !this.mirada.reposo && this.manos) manos = this.buscarManos(poses, ancho, alto);
      this.visto = { cuando: t, poses, manos };
    }
    const caras = (r.faceLandmarks || []).map((puntos, k) => {
      const gestos = {};
      for (const c of r.faceBlendshapes?.[k]?.categories || []) gestos[c.categoryName] = c.score;
      return { puntos, gestos };
    });
    this.senal = this.mirada.cuadro(caras, this.visto, ancho, alto, t);
    this.cuando = t;
    return true;
  }

  // Las manos de la persona más cercana, buscadas en un recorte alrededor de ella: el detector achica lo que
  // recibe, y en la imagen entera una mano lejana quedaba de diez píxeles.
  buscarManos(poses, ancho, alto) {
    const trozo = this.recorte.elegir(poses, ancho, alto);
    if (!trozo || trozo[2] < 8 || trozo[3] < 8) return [];
    const [x, y, w, h] = trozo, escala = Math.min(1, 480 / Math.max(w, h));      // no hace falta más: el detector lo achica igual
    const c = this.trozo;
    c.width = Math.round(w * escala); c.height = Math.round(h * escala);
    c.getContext('2d').drawImage(this.fuente, x, y, w, h, 0, 0, c.width, c.height);
    return manos_en_imagen(this.manos.recognizeForVideo(c, this.reloj('manos')), trozo, ancho, alto);
  }

  // Otra vez la cámara (o otra fuente), con los modelos ya cargados: lo visto antes se olvida.
  reiniciar(fuente) {
    this.fuente = fuente;
    this.mirada = new Mirada(ahora()); this.recorte = new Recorte();
    this.visto = { cuando: 0, poses: [], manos: [] };
    this.senal = { hay: 0 }; this.cuando = 0; this.tiempoVisto = -1;
    this.vivo = !!this.cara;
  }

  cerrar() {
    this.vivo = false;
    for (const t of [this.cara, this.cuerpo, this.manos]) try { t?.close(); } catch { /* ya estaba cerrado */ }
    this.cara = this.cuerpo = this.manos = null;
  }
}

// Los mismos ojos en un hilo aparte (ojos_aparte.js), como en TouchDesigner: mirar cuesta entre 35 y 120 ms por cuadro,
// y en el hilo que dibuja dejaba la animación a quince cuadros por segundo. Se usa igual que Ojos.
export class OjosAparte {
  constructor(fuente, avisar) {
    this.fuente = fuente; this.avisar = avisar;
    this.senal = { hay: 0 }; this.cuando = 0; this.tiempoVisto = -1; this.enviado = 0;
    this.ocupado = this.vivo = this.cuerpo = this.manos = false; this.delegado = ''; this.falla = null; this.turno = 0;
    this.hilo = new Worker(new URL('ojos_aparte.js', import.meta.url));       // clásico, no módulo: MediaPipe necesita importScripts
  }

  cargar() {
    return new Promise((listo, no) => {
      this.hilo.onerror = e => { this.falla = new Error(e.message || 'el hilo de los ojos se cayó'); this.ocupado = false; no(this.falla); };
      this.hilo.onmessage = ({ data: d }) => {
        if (d.avisar) this.avisar(...d.avisar);
        else if (d.lista) { this.vivo = true; this.delegado = d.delegado; listo(); }
        else if (d.noCarga) no(new Error(d.noCarga));
        else if (d.visto) {
          this.ocupado = false;
          if (d.turno !== this.turno) return;                 // un cuadro de antes de volver a encender la cámara
          if (d.falla) this.falla = new Error(d.falla);
          else { this.senal = d.senal; this.cuando = ahora(); this.cuerpo = d.cuerpo; this.manos = d.manos; }
        }
      };
      this.hilo.postMessage({ cargar: true });
    });
  }

  mirar() {
    if (this.falla) { const e = this.falla; this.falla = null; throw e; }
    const f = this.fuente;
    if (!this.vivo || this.ocupado) return false;
    if (f.videoWidth !== undefined) {
      if (f.readyState < 2 || !f.videoWidth || f.currentTime === this.tiempoVisto) return false;
      this.tiempoVisto = f.currentTime;
    } else if (ahora() - this.enviado < 1 / 15) {
      return false;
    }
    this.ocupado = true; this.enviado = ahora();
    const turno = this.turno;
    createImageBitmap(f).then(cuadro => this.hilo.postMessage({ cuadro, turno }, [cuadro]),
      e => { this.ocupado = false; if (turno === this.turno) this.falla = e; });
    return true;
  }

  reiniciar(fuente) {
    this.fuente = fuente; this.turno++;
    this.senal = { hay: 0 }; this.cuando = 0; this.tiempoVisto = -1; this.falla = null;
    this.hilo.postMessage({ reiniciar: true });
  }

  cerrar() { this.vivo = false; this.hilo.terminate(); }
}

// Los ojos en su hilo y, si el navegador no puede (iPhone viejos), en el de la página.
export async function abrirOjos(fuente, avisar) {
  if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap !== 'undefined') {
    const aparte = new OjosAparte(fuente, avisar);
    try { await aparte.cargar(); return aparte; } catch (e) {
      console.warn('Los ojos no pudieron ir en un hilo aparte:', e);
      aparte.cerrar();
    }
  }
  const aqui = new Ojos(fuente, avisar);
  await aqui.cargar();
  return aqui;
}
