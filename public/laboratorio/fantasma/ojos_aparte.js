// El hilo de los ojos: recibe cuadros de la cámara, los mira con ojos.js y devuelve lo que vio. Lo abre OjosAparte.
// Es un script clásico (no un módulo) porque MediaPipe carga su WebAssembly con importScripts.
'use strict';
let ojos = null;

async function cargar() {
  const { Ojos } = await import('./ojos.js');
  ojos = new Ojos(null, (...avisar) => postMessage({ avisar }));
  await ojos.cargar();
  postMessage({ lista: true, delegado: ojos.delegado });
}

onmessage = ({ data }) => {
  if (data.cargar) {
    cargar().catch(e => postMessage({ noCarga: String(e?.message || e) }));
  } else if (data.reiniciar) {
    ojos?.reiniciar(null);
  } else if (data.cuadro) {
    const { cuadro, turno } = data;
    try {
      ojos.fuente = cuadro;
      ojos.mirar();
      postMessage({ visto: true, turno, senal: ojos.senal, cuerpo: !!ojos.cuerpo, manos: !!ojos.manos });
    } catch (e) {
      postMessage({ visto: true, turno, falla: String(e?.message || e) });
    } finally {
      cuadro.close();
    }
  }
};
