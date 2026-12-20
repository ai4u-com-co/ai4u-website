// El panel de controles: los mismos del celular de la pieza, con sus explicaciones. La lista sale de
// parametros.py (por datos.json). Lo que mueva cada quien se guarda en su navegador y solo cambia su pantalla.
const GUARDADO = 'ojala-ajustes';
const el = (tag, clase, texto) => { const x = document.createElement(tag); if (clase) x.className = clase; if (texto != null) x.textContent = texto; return x; };
const boton = (texto, fn) => { const b = el('button', '', texto); b.type = 'button'; b.onclick = () => fn(b); return b; };

export function armarPanel(sitio, { grupos, interruptores, botones, ajustes: originales }, e, alMover) {
  let guardados = {};
  try { guardados = JSON.parse(localStorage.getItem(GUARDADO)) || {}; } catch { /* sin memoria: se abre como viene */ }
  const valores = { ...originales }, pintar = [];
  for (const n in valores) if (Number.isFinite(guardados[n])) valores[n] = Math.min(1, Math.max(0, guardados[n]));
  const mover = (n, v) => {
    valores[n] = v;
    const movidos = Object.fromEntries(Object.entries(valores).filter(([k, x]) => x !== originales[k]));
    try { localStorage.setItem(GUARDADO, JSON.stringify(movidos)); } catch { /* navegación privada */ }
    document.documentElement.classList.toggle('sin-nombre', valores.sin_nombre >= 0.5);
    alMover(n);
  };
  const orden = k => { const b = boton(botones[k][0], () => e.ordenes.push(k)); b.title = botones[k][1]; return b; };
  const seccion = (titulo, texto, abierta) => {
    const d = el('details'), s = el('summary', '', titulo);
    d.open = !!abierta;
    d.append(s, el('p', '', texto));
    sitio.append(d);
    return d;
  };
  const fila = (...b) => { const f = el('div', 'fila'); f.append(...b); return f; };

  function interruptor([n, titulo, , ayuda]) {
    const caja = el('label', 'interruptor'), x = el('input'), t = el('span');
    x.type = 'checkbox';
    x.onchange = () => mover(n, x.checked ? 1 : 0);
    t.append(el('b', '', titulo), el('small', '', ayuda));
    caja.append(x, t);
    pintar.push(() => { x.checked = valores[n] >= 0.5; });
    return caja;
  }

  const vivo = seccion('En vivo', 'Dale el turno a quien quieras, o dispara un efecto. También puedes tocarlos en la imagen, y arrastrar el sol.', true);
  const turnos = ['nadie', 'monje', 'kukeri', 'ambos', 'guion'].map(k => { const b = orden(k); b.dataset.turno = k; return b; });
  vivo.append(el('h3', '', 'Quién baila'), fila(...turnos), el('h3', '', 'Efectos'), fila(...['drop', 'campanada', 'hojas', 'rafaga'].map(orden)), el('h3', '', 'Ritmo a mano'), fila(orden('tap')), el('p', '', botones.tap[1]));

  for (const g of grupos) {
    const d = seccion(g.t, g.a);
    for (const c of g.c) {
      const caja = el('div', 'control'), id = 'c-' + c.n, nombre = el('label', '', c.t), dice = el('output'), vuelve = boton('Original', () => { mover(c.n, c.v); poner(); }), r = el('input');
      nombre.htmlFor = id;
      Object.assign(r, { type: 'range', id, min: 0, max: 100, step: 1 });
      r.setAttribute('aria-describedby', id + '-a');
      const poner = () => { r.value = Math.round(valores[c.n] * 100); dice.textContent = r.value; vuelve.hidden = valores[c.n] === c.v; };
      r.oninput = () => { mover(c.n, r.value / 100 === Math.round(c.v * 100) / 100 ? c.v : r.value / 100); poner(); };
      const arriba = el('div', 'arriba'), puntas = el('div', 'puntas'), ayuda = el('p', '', c.a);
      ayuda.id = id + '-a';
      arriba.append(nombre, vuelve);
      if (c.ver) { const v = boton('Ver', () => e.ordenes.push(c.ver)); v.setAttribute('aria-label', 'Ver en la imagen: ' + c.t); arriba.append(v); }
      arriba.append(dice);
      puntas.append(el('span', '', c.i), el('span', '', c.d));
      caja.append(arriba, r, puntas, ayuda);
      d.append(caja);
      pintar.push(poner);
    }
    if (g.t === 'Sol') d.children[1].after(interruptor(interruptores.find(x => x[0] === 'sin_sol')));      // esconderlo va junto a moverlo
  }

  const otros = seccion('Interruptores', 'Se quedan encendidos hasta que los toques otra vez.');
  for (const x of interruptores) if (x[0] !== 'sin_sol') otros.append(interruptor(x));
  const todo = () => pintar.forEach(f => f());
  sitio.append(boton('Dejar todo como venía', () => { for (const n in originales) valores[n] = originales[n]; mover('acercar', originales.acercar); e.ordenes.push('guion'); todo(); }));
  todo();
  setInterval(() => { for (const b of turnos) b.setAttribute('aria-pressed', (e.fijo || 'guion') === b.dataset.turno); }, 200);
  return { valores, mover: (n, v) => { mover(n, v); todo(); } };
}
