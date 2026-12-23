import React from 'react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import DemoChat from '../DemoChat';
import { DEMO_CHAT, formatear } from '../../../data/demoChat';

const digitos = (s: string) => s.replace(/\D/g, '');

describe('DemoChat', () => {
  const html = renderToString(<DemoChat />);
  it('avisa que los datos son inventados y ofrece todas las preguntas', () => {
    expect(html).toMatch(/datos inventados/i);
    for (const d of DEMO_CHAT) expect(html).toContain(d.pregunta);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1);
  });
  it('los totales del texto cuadran con las filas', () => {
    for (const id of ['ventas', 'cartera', 'inventario']) {
      const d = DEMO_CHAT.find((x) => x.id === id)!;
      expect(digitos(d.texto)).toContain(String(d.filas.reduce((s, f) => s + f.valor, 0)));
    }
  });
  it('escribe bien el singular', () => expect(formatear(1, 'dias')).toBe('1 día'));
});
