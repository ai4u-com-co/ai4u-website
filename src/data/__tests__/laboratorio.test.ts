import { describe, expect, it } from 'vitest';
import { existsSync, statSync } from 'node:fs';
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
