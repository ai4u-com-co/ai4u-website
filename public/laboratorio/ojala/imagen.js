// Dibuja la portada con la tarjeta gráfica: carga las capas y corre imagen.glsl.
const VERTICES = '#version 300 es\nout vec2 vUV;\nvoid main() { vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0; vUV = p; gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }';
const PINTURAS = [[0, 'fondo', true], [1, 'mascaras', true], [2, 'cuerpos', false], [4, 'limpio', true], [5, 'aire', false], [7, 'notas', false], [8, 'espiral', true]];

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

// Los .bin: planos de 640 × 640 números; cada uno guarda la diferencia con su vecino (ver preparar.py).
async function numeros(nombre, planos) {
  const r = await traer('capas/' + nombre + '.bin'), L = 640, n = L * L;
  const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), sale = new Float32Array(n * 4);
  for (let p = 0; p < planos; p++) for (let y = 0, i = 0; y < L; y++) for (let x = 0, v = 0; x < L; x++, i++) {
    v += (b[p * 2 * n + i] | b[p * 2 * n + n + i] << 8) << 16 >> 16;
    sale[i * 4 + p] = v / 16383;
  }
  return sale;
}

export async function crearImagen(lienzo, avance) {
  const gl = lienzo.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl || !('DecompressionStream' in window)) throw new Error('este navegador no puede dibujar la portada');
  let listas = 0;
  const cuenta = p => p.then(x => { avance(++listas / (PINTURAS.length + 3)); return x; });
  const [fuente, campo, hilos, ...fotos] = await Promise.all([
    cuenta(traer('imagen.glsl').then(r => r.text())), cuenta(numeros('campo', 2)), cuenta(numeros('hilos', 3)), ...PINTURAS.map(([, n]) => cuenta(foto(n)))]);

  const programa = gl.createProgram();
  for (const [tipo, texto] of [[gl.VERTEX_SHADER, VERTICES], [gl.FRAGMENT_SHADER, fuente]]) {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, texto); gl.compileShader(s); gl.attachShader(programa, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
  }
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(programa));
  gl.useProgram(programa);
  gl.bindVertexArray(gl.createVertexArray());

  const textura = (n, reducida, cargar) => {
    gl.activeTexture(gl.TEXTURE0 + n);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    cargar();
    if (reducida) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, reducida ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(gl.getUniformLocation(programa, 'capa' + n), n);
  };
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  PINTURAS.forEach(([n, , reducida], i) => textura(n, reducida, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, fotos[i])));
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  for (const [n, datos] of [[3, campo], [6, hilos]]) textura(n, false, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 640, 640, 0, gl.RGBA, gl.FLOAT, datos));

  const sitio = {}, donde = n => sitio[n] ??= gl.getUniformLocation(programa, n);
  return {
    // `u`: los uniformes (números de 4 en 4; las listas, seguidas). `vista`: centro y tamaño de lo que se ve.
    pintar(u, vidas, pulsos, notas, notasB, vista) {
      gl.viewport(0, 0, lienzo.width, lienzo.height);
      for (const n in u) gl.uniform4fv(donde(n), u[n]);
      gl.uniform4fv(donde('uVista'), vista);
      gl.uniform1f(donde('uLod'), Math.max(0, Math.log2(vista[2] / lienzo.width) - 0.35));
      gl.uniform2fv(donde('uVida[0]'), vidas);
      gl.uniform4fv(donde('uPulso[0]'), pulsos);
      gl.uniform4fv(donde('uNota[0]'), notas);
      gl.uniform4fv(donde('uNotaB[0]'), notasB);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
