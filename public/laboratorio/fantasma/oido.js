// El oído: convierte el sonido en cosas que se pueden ver. Es la de la web de «Ojalá»
// (web/ojala/publico/oido.js), traducción de proyectos/12-fantasma-de-tinta/oido.py (allí está
// explicado cada paso), más «nivel»: el volumen de verdad, para no tomar el ruido del cuarto por
// música. prueba.py comprueba que los dos oigan lo mismo.
const N = 2048, BANDAS = 12, PISO = 0.0012;
const ZONAS = { bombo: [40, 160], caja: [1500, 5000], platillo: [7000, 15000] };
const NIVELES = { bajo: [40, 220], melodia: [250, 2500] };
const REPOSO = { bombo: 0.20, caja: 0.16, platillo: 0.085 };
const CAIDA = { bombo: 0.20, caja: 0.28, platillo: 0.11 };
const SOSTEN = { bajo: 8, melodia: 5 };
const GANANCIA = { bajo: 3.0, melodia: 2.6 };
const GUARDA = { bombo: 12.0, caja: 0.5, platillo: 0.10 };
const UMBRAL = { bombo: 0.30, caja: 0.75, platillo: 0.35 };

// Transformada rápida de Fourier de N muestras reales; devuelve la magnitud de cada frecuencia.
const ventana = Float64Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (N - 1)));
const cosenos = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N));
const senos = Float64Array.from({ length: N / 2 }, (_, i) => -Math.sin(2 * Math.PI * i / N));
const inverso = Uint16Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 0; b < 11; b++) r |= ((i >> b) & 1) << (10 - b); return r; });
const re = new Float64Array(N), im = new Float64Array(N), mag = new Float64Array(N / 2 + 1);
function espectro(x) {
  for (let i = 0; i < N; i++) { re[inverso[i]] = x[i] * ventana[i]; im[i] = 0; }
  for (let t = 2; t <= N; t *= 2) {
    const m = t / 2, salto = N / t;
    for (let i = 0; i < N; i += t) for (let j = 0, k = 0; j < m; j++, k += salto) {
      const a = i + j, b = a + m, xr = re[b] * cosenos[k] - im[b] * senos[k], xi = re[b] * senos[k] + im[b] * cosenos[k];
      re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
    }
  }
  for (let i = 0; i <= N / 2; i++) mag[i] = Math.hypot(re[i], im[i]) * 2 / N;
  return mag;
}

export class Oido {
  constructor(ritmo) {
    this.ritmo = ritmo;
    const paso = ritmo / N, entre = (a, b) => { let i = 0; while (i * paso < a) i++; let j = i; while (j <= N / 2 && j * paso < b) j++; return [i, j]; };
    this.zona = Object.fromEntries(Object.entries({ ...ZONAS, ...NIVELES }).map(([k, [a, b]]) => [k, entre(a, b)]));
    this.todo = entre(35, 16000);
    this.cual = [];
    for (let i = 0; i < BANDAS; i++) {
      const c = k => 50 * Math.pow(180, k / BANDAS), [a, b] = entre(c(i), c(i + 1));
      this.cual.push(b > a ? [a, b] : [Math.round(c(i) / paso), Math.round(c(i) / paso) + 1]);
    }
    this.previos = { bombo: [], caja: [], platillo: [], total: [] };
    this.picoLargo = PISO;
    this.pico = { bombo: 1e-9, caja: 1e-9, platillo: 1e-9, bajo: 1e-9, melodia: 1e-9, vol: 1e-9, total: 1e-9, bandas: 1e-9 };
    this.desde = { bombo: 9, caja: 9, platillo: 9 };
    this.env = { bombo: 0, caja: 0, platillo: 0 };
    this.nivel = { bajo: 0, melodia: 0 };
    this.reciente = { bajo: [], melodia: [] };
    this.vol = 0; this.bandas = new Float64Array(BANDAS);
    this.callado = 9; this.estado = 'silencio'; this.tPausa = 0; this.ultimos = []; this.reloj = 0;
  }

  // `buf`: las últimas 2048 muestras. `n`: cuántas de ellas son nuevas. `dt`: segundos que pasaron.
  oir(buf, n, dt, sens = 1) {
    this.reloj += dt;
    let vol = 0;
    for (let i = N - n; i < N; i++) vol += buf[i] * buf[i];
    vol = Math.sqrt(vol / n);
    const cae = seg => Math.exp(-dt / seg), pico = this.pico;
    pico.vol = Math.max(vol, pico.vol * cae(20), PISO);
    this.picoLargo = Math.max(vol, this.picoLargo * cae(600));
    const oye = vol > PISO / sens && vol > 0.05 * pico.vol && vol > 0.03 * this.picoLargo;
    this.callado = oye ? 0 : this.callado + dt;
    const suena = this.callado < 1.2;

    const m = espectro(buf), media = ([a, b]) => { let s = 0; for (let i = a; i < b; i++) s += m[i]; return s / (b - a); };
    const ahora = { bombo: media(this.zona.bombo), caja: media(this.zona.caja), platillo: media(this.zona.platillo), total: media(this.todo) }, sube = {};
    for (const z in ahora) {
      sube[z] = this.previos[z].length ? Math.max(0, ahora[z] - Math.min(...this.previos[z])) : 0;
      this.previos[z] = [...this.previos[z].slice(-2), ahora[z]];
    }
    pico.total = Math.max(ahora.total, pico.total * cae(8));

    const rel = {}, golpes = {};
    for (const z in ZONAS) rel[z] = sube[z] / Math.max(pico[z], sube[z], 1e-12);
    for (const z in ZONAS) {
      const f = sube[z];
      this.desde[z] += dt;
      let fuerte = rel[z] > UMBRAL[z] / sens && f > GUARDA[z] / sens * pico.total;
      pico[z] = Math.max(f, pico[z] * cae(6));
      if (z === 'caja') fuerte = fuerte && rel[z] >= 0.7 * rel.platillo;
      else if (z === 'platillo') fuerte = fuerte && rel[z] > 1.6 * rel.caja && !('caja' in golpes) && this.desde.bombo > 0.05;
      if (suena && fuerte && this.desde[z] > REPOSO[z]) { golpes[z] = Math.min(1, Math.max(0.5, rel[z])); this.desde[z] = 0; }
      this.env[z] = Math.max(this.env[z] * cae(CAIDA[z]), golpes[z] || 0);
    }

    for (const k in NIVELES) {
      const [a, b] = this.zona[k];
      let v = 0;
      for (let i = a; i < b; i++) v += m[i] * m[i];
      v = Math.sqrt(v / (b - a));
      pico[k] = Math.max(v, pico[k] * cae(8), 1e-7);
      this.reciente[k] = [...this.reciente[k].slice(1 - SOSTEN[k]), v];
      const meta = suena && this.reciente[k].length === SOSTEN[k] ? Math.min(1, GANANCIA[k] * Math.min(...this.reciente[k]) / pico[k]) : 0;
      this.nivel[k] += (meta - this.nivel[k]) * (1 - cae(meta > this.nivel[k] ? 0.04 : 0.30));
    }
    this.vol += (vol - this.vol) * (1 - cae(0.4));
    const energia = suena ? Math.sqrt(Math.min(1, this.vol / pico.vol)) : 0;

    const crudo = this.cual.map(([a, b], i) => { let x = 0; for (let j = a; j < b; j++) x = Math.max(x, m[j]); return x * (1 + 0.45 * i); });
    pico.bandas = Math.max(...crudo, pico.bandas * cae(5), 1e-7);
    for (let i = 0; i < BANDAS; i++) {
      const meta = suena ? Math.sqrt(Math.min(1, crudo[i] / pico.bandas)) : 0;
      this.bandas[i] += (meta - this.bandas[i]) * (1 - cae(meta > this.bandas[i] ? 0.03 : 0.28));
    }

    let drop = false;
    if ('bombo' in golpes) this.ultimos = [...this.ultimos.filter(t => this.reloj - t < 0.8), this.reloj];
    if (!suena) { this.estado = 'silencio'; this.tPausa = 0; }
    else if (this.estado === 'ritmo') { if (this.desde.bombo > 2.2) { this.estado = 'pausa'; this.tPausa = 2.2; } }
    else {
      if (this.estado === 'silencio') { this.estado = 'pausa'; this.tPausa = 0; }
      this.tPausa += dt;
      if ('bombo' in golpes && this.ultimos.length >= 2) { drop = this.tPausa >= 3.5; this.estado = 'ritmo'; }
    }
    const subida = this.estado === 'pausa' ? Math.min(1, Math.max(0, (this.tPausa - 1) / 7)) : 0;
    return { golpes, ...this.env, ...this.nivel, energia, bandas: Float64Array.from(this.bandas), estado: this.estado, drop, subida, nivel: this.vol };
  }
}
