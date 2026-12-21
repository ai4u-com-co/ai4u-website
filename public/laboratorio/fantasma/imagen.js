// Dibuja el fantasma con la tarjeta gráfica, en los mismos tres pasos que TouchDesigner:
//   cuerpo (cuerpo.glsl, las once capas)  →  humo (humo.glsl, que se alimenta de sí mismo)  →  papel (papel.glsl, a la pantalla)
// Los .glsl los escribe preparar.py a partir de los de la pieza.
import { CAPAS, CUERPO, HUMO, PAPEL } from './comportamiento.js';

const VERTICES = '#version 300 es\nout vec2 vUV;\nvoid main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0; vUV = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }';
const ALTO_HUMO = 540;                                       // como en TouchDesigner: el humo se ve igual en cualquier pantalla

async function traer(ruta) {
  const r = await fetch(ruta);
  if (!r.ok) throw new Error('no se pudo cargar ' + ruta);
  return r;
}

async function foto(nombre) {
  const i = new Image();
  i.src = 'capas/' + nombre + '.webp';
  await i.decode();
  return i;
}

export async function crearImagen(lienzo, avance) {
  const gl = lienzo.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('este navegador no tiene WebGL2');
  // el humo guarda números finos (se borra muy despacio): necesita una textura de media precisión donde se pueda pintar
  const fino = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  let listas = 0;
  const cuenta = p => p.then(x => { avance(++listas / (CAPAS.length + 3)); return x; });
  const [fCuerpo, fHumo, fPapel, ...fotos] = await Promise.all([
    ...['cuerpo', 'humo', 'papel'].map(n => cuenta(traer(n + '.glsl').then(r => r.text()))), ...CAPAS.map(n => cuenta(foto(n)))]);

  function programa(fuente, entradas, tabla) {
    const p = gl.createProgram();
    for (const [tipo, texto] of [[gl.VERTEX_SHADER, VERTICES], [gl.FRAGMENT_SHADER, fuente]]) {
      const s = gl.createShader(tipo);
      gl.shaderSource(s, texto); gl.compileShader(s); gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    gl.uniform1iv(gl.getUniformLocation(p, 'sTD2DInputs[0]'), Array.from({ length: entradas }, (_, i) => i));
    return { p, u: Object.entries(tabla).map(([n, canales]) => [gl.getUniformLocation(p, n), canales]) };
  }
  const pasos = { cuerpo: programa(fCuerpo, CAPAS.length, CUERPO), humo: programa(fHumo, 2, HUMO), papel: programa(fPapel, 2, PAPEL) };
  gl.bindVertexArray(gl.createVertexArray());

  const parametros = () => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);       // lo que sale por un borde no entra por el otro
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  // Las capas: de abajo hacia arriba, como las lee TouchDesigner, y con el color ya multiplicado por la transparencia (también como él)
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const capas = fotos.map(f => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, f);
    parametros();
    return t;
  });
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);

  function hoja(w, h, formato) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texStorage2D(gl.TEXTURE_2D, 1, formato, w, h);
    parametros();
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.deleteFramebuffer(f); gl.deleteTexture(t); return null; }
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { t, f, w, h };
  }
  const soltar = x => { if (x) { gl.deleteFramebuffer(x.f); gl.deleteTexture(x.t); } };
  let cuerpo = null, humo = [], tam = '';
  function medir() {
    const W = lienzo.width, H = lienzo.height, hw = Math.max(16, Math.round(ALTO_HUMO * W / H));
    if (tam === W + 'x' + H) return;
    tam = W + 'x' + H;
    soltar(cuerpo); humo.forEach(soltar);
    cuerpo = hoja(W, H, gl.RGBA8);
    humo = [0, 1].map(() => (fino && hoja(hw, ALTO_HUMO, gl.RGBA16F)) || hoja(hw, ALTO_HUMO, gl.RGBA8));
  }

  function correr(paso, v, entradas, destino, w, h) {
    gl.useProgram(paso.p);
    entradas.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    for (const [donde, canales] of paso.u) gl.uniform4f(donde, v[canales[0]], v[canales[1]], v[canales[2]], v[canales[3]]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, destino);
    gl.viewport(0, 0, w, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return {
    fino,
    // v: lo que sale de Fantasma.paso, más t, dt, prop y cero (lo mismo que vida.py le da a TouchDesigner)
    pintar(v) {
      medir();
      correr(pasos.cuerpo, v, capas, cuerpo.f, cuerpo.w, cuerpo.h);
      correr(pasos.humo, v, [humo[0].t, cuerpo.t], humo[1].f, humo[1].w, humo[1].h);
      humo.reverse();
      correr(pasos.papel, v, [cuerpo.t, humo[0].t], null, lienzo.width, lienzo.height);
    },
  };
}
