import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { LABORATORIO } from '../laboratorio';

const publico = (ruta: string) => join(__dirname, '../../../public', ruta);

describe('laboratorio (piezas en vivo del portafolio)', () => {
  it('trae Ojalá y Fantasma de tinta, con id único', () => {
    expect(LABORATORIO.map(p => p.id)).toEqual(['ojala', 'fantasma-de-tinta']);
  });

  it.each(LABORATORIO)('$nombre: video y póster existen en public/ y son livianos', p => {
    for (const ruta of [p.video, p.poster]) {
      expect(ruta.startsWith('/assets/portafolio/')).toBe(true);
      expect(existsSync(publico(ruta))).toBe(true);
    }
    expect(statSync(publico(p.video)).size).toBeLessThan(3 * 1024 * 1024);
    expect(statSync(publico(p.poster)).size).toBeLessThan(300 * 1024);
  });

  it.each(LABORATORIO)('$nombre: tiene texto alternativo y explica qué hace', p => {
    expect(p.alt.length).toBeGreaterThan(60);
    expect(p.hace.length).toBeGreaterThanOrEqual(2);
    expect(p.con).toContain('TouchDesigner');
  });
});

describe('laboratorio: experiencias vivas en /laboratorio', () => {
  const vercel = JSON.parse(readFileSync(join(__dirname, '../../../vercel.json'), 'utf8'));
  const reglas = vercel.headers as { source: string; headers: { key: string; value: string }[] }[];
  const cabecera = (source: string, key: string) =>
    reglas.find(r => r.source === source)?.headers.find(h => h.key.toLowerCase() === key.toLowerCase())?.value ?? '';
  const conExperiencia = LABORATORIO.filter(p => p.experiencia);

  it('Ojalá y el Fantasma tienen experiencia viva', () => {
    expect(conExperiencia.map(p => p.id)).toEqual(expect.arrayContaining(['ojala', 'fantasma-de-tinta']));
  });

  it('el Fantasma trae los modelos, el WebAssembly y el hilo de los ojos', () => {
    for (const f of ['ojos_aparte.js', 'mediapipe/vision_wasm_internal.js', 'mediapipe/vision_wasm_internal.wasm', 'mediapipe/LICENSE.txt',
      'modelos/face_landmarker.task', 'modelos/pose_landmarker_lite.task', 'modelos/gesture_recognizer.task']) {
      expect(existsSync(publico('/laboratorio/fantasma/' + f)), f).toBe(true);
    }
    expect(existsSync(publico('/laboratorio/fantasma/pruebas'))).toBe(false);
  });

  it.each(conExperiencia)('$nombre: su página existe, funciona sin barra final y no sale en buscadores', p => {
    const ruta = p.experiencia!.ruta;
    expect(ruta).toMatch(/^\/laboratorio\/[a-z0-9-]+$/);
    const html = readFileSync(publico(ruta + '/index.html'), 'utf8');
    expect(html).toContain(`<base href="${ruta}/">`);
    expect(html).toMatch(/<meta name="robots" content="noindex/);
    expect(html).toContain('href="/portafolio');
    expect(p.experiencia!.permisos.length).toBeGreaterThan(30);
  });

  it.each(conExperiencia)('$nombre: no carga nada de otros dominios (la CSP solo deja \'self\')', p => {
    const dir = publico(p.experiencia!.ruta);
    for (const f of readdirSync(dir).filter(f => /\.(html|js|mjs|css|glsl)$/.test(f))) {
      const txt = readFileSync(join(dir, f), 'utf8');
      expect(txt, f).not.toMatch(/(src|href)\s*=\s*["']https?:\/\//);
      expect(txt, f).not.toMatch(/(import|fetch)\s*\(?\s*["']https?:\/\//);
    }
  });

  it.each(conExperiencia)('$nombre: se puede poner una canción propia, sin micrófono', p => {
    const html = readFileSync(publico(p.experiencia!.ruta + '/index.html'), 'utf8');
    expect(html).toMatch(/<input id="archivo" type="file" accept="audio\/\*">/);
  });

  it('la regla general del sitio no se aplica a /laboratorio y el laboratorio tiene la suya', () => {
    expect(reglas.some(r => r.source === '/((?!assets/|fonts/|laboratorio/).*)')).toBe(true);
    const csp = cabecera('/laboratorio/(.*)', 'Content-Security-Policy');
    expect(csp).toContain("script-src 'self' 'wasm-unsafe-eval'");
    expect(csp).toMatch(/media-src 'self' blob: mediastream:/);
    expect(csp).not.toMatch(/(^|\s)'unsafe-eval'/);
    const permisos = cabecera('/laboratorio/(.*)', 'Permissions-Policy');
    expect(permisos).toContain('camera=(self)');
    expect(permisos).toContain('microphone=(self)');
    expect(cabecera('/laboratorio/(.*)', 'X-Robots-Tag')).toBe('noindex');
  });
});
