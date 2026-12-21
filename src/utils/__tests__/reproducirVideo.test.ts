import { describe, expect, it, vi } from 'vitest';
import { reproducirVideo } from '../reproducirVideo';

const falla = (name: string) => ({ play: () => Promise.reject(new DOMException('x', name)) });

describe('reproducirVideo', () => {
  it('si se pasa de largo mientras carga (AbortError), no lo da por pausado', async () => {
    const alNoPoder = vi.fn();
    await reproducirVideo(falla('AbortError'), alNoPoder);
    expect(alNoPoder).not.toHaveBeenCalled();
  });

  it('si el navegador no deja reproducir solo, avisa', async () => {
    const alNoPoder = vi.fn();
    await reproducirVideo(falla('NotAllowedError'), alNoPoder);
    expect(alNoPoder).toHaveBeenCalledOnce();
  });
});
