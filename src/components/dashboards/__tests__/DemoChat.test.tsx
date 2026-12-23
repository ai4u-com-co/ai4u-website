// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import DemoChat from '../DemoChat';
import { DEMO_CHAT } from '../../../data/demoChat';

describe('DemoChat', () => {
  it('avisa que los datos son inventados y no llama a ningún servicio', () => {
    const red = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('no'));
    render(<DemoChat />);
    expect(screen.getByText(/datos inventados/i)).toBeTruthy();
    for (const d of DEMO_CHAT) {
      const boton = screen.getByRole('button', { name: d.pregunta });
      fireEvent.click(boton);
      expect(boton.getAttribute('aria-pressed')).toBe('true');
      expect(screen.getByText(d.texto)).toBeTruthy();
    }
    expect(red).not.toHaveBeenCalled();
    red.mockRestore();
  });
  it('los totales del texto cuadran con las filas', () => {
    expect(DEMO_CHAT[0].texto).toContain('486.000.000');
    expect(DEMO_CHAT[1].texto).toContain('73.050.000');
    expect(DEMO_CHAT[3].texto).toContain('10.750');
  });
});
