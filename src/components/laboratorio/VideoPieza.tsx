import React, { useEffect, useRef, useState } from 'react';
import { usePrefs } from '../../utils/accesibilidad';

interface Props {
  src: string;
  poster: string;
  alt: string;
  nombre: string;
}

const reduceMovimiento = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Video corto en bucle y sin sonido de una pieza del laboratorio.
 * - Solo se reproduce mientras está en pantalla (no gasta datos ni batería fuera de vista).
 * - Arranca quieto si la persona pidió menos movimiento (sistema operativo o panel de accesibilidad).
 * - Siempre tiene botón para pausar o reproducir (WCAG 2.2.2: movimiento automático de más de 5 s).
 */
const VideoPieza = ({ src, poster, alt, nombre }: Props) => {
  const ref = useRef<HTMLVideoElement>(null);
  const { movimiento } = usePrefs();
  // null: manda la preferencia de movimiento; 'play' o 'pause': lo que la persona eligió con el botón.
  const [eleccion, setEleccion] = useState<'play' | 'pause' | null>(null);
  const [visible, setVisible] = useState(false);
  const quieto = eleccion ? eleccion === 'pause' : movimiento || reduceMovimiento();

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (visible && !quieto) {
      el.play().catch(() => setEleccion('pause'));
    } else {
      el.pause();
    }
  }, [visible, quieto]);

  const alternar = () => setEleccion(quieto ? 'play' : 'pause');

  return (
    <figure className="a4-lab-media">
      <video
        ref={ref}
        src={src}
        poster={poster}
        muted
        loop
        playsInline
        preload="none"
        aria-label={alt}
        width={960}
        height={720}
      />
      <button
        type="button"
        className="a4-pill a4-lab-play"
        onClick={alternar}
        aria-label={`${quieto ? 'Reproducir' : 'Pausar'} el video de ${nombre}`}
      >
        <span aria-hidden="true">{quieto ? '▶' : '❚❚'}</span>
        {quieto ? 'Reproducir' : 'Pausar'}
      </button>
    </figure>
  );
};

export default VideoPieza;
