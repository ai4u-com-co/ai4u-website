import React from 'react';
import { Link } from 'react-router-dom';
import { SEOHead } from '../components/shared/ui/atoms';
import { getRelatedLinks } from '../data/internalLinkingStrategy';
import { CASES } from '../data/cases';
import { LABORATORIO } from '../data/laboratorio';
import VideoPieza from '../components/laboratorio/VideoPieza';
import { ROUTES, APP_CONFIG } from '../utils/constants';
import { scrollToTop } from '../utils/helpers';
import '../styles/site-v2.css';
import '../styles/pages/portfolio.css';

const whatsappUrl = `https://wa.me/${APP_CONFIG.CONTACT.WHATSAPP}?text=${encodeURIComponent(APP_CONFIG.CONTACT.WHATSAPP_MESSAGE)}`;

// Ruta /portafolio, mostrada como "Casos": se conserva la URL por continuidad en buscadores.
const Portfolio = () => {
  const relatedLinks = getRelatedLinks(ROUTES.PORTFOLIO);
  const top = () => scrollToTop('auto');

  return (
    <div className="a4 a4-page">
      <SEOHead path="/portafolio" />

      <header className="a4-page-head a4-wrap">
        <p className="a4-cap">Casos · {CASES.length} empresas</p>
        <h1 className="a4-display">Casos</h1>
        <p className="a4-lead">Empresas que ya trabajan con agentes de Ai4U.</p>
      </header>

      <section className="a4-section a4-wrap" aria-label="Casos">
        <div className="a4-cases">
          {CASES.map((c, index) => (
            <article className="a4-case" key={c.id} id={c.id}>
              <div className="a4-case-head">
                <span className="a4-cap a4-num">{String(index + 1).padStart(2, '0')}</span>
                <h2 className="a4-h-sm">{c.name}</h2>
                <p className="a4-cap">{c.sector}</p>
              </div>
              <div className="a4-case-body">
                <p>{c.resumen}</p>
                {c.website && (
                  <a className="a4-ghost" href={c.website} target="_blank" rel="noopener noreferrer" style={{ justifySelf: 'start' }}>Visitar sitio →</a>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="a4-section a4-wrap" aria-labelledby="laboratorio" id="laboratorio-seccion">
        <p className="a4-cap">Laboratorio · arte generativo</p>
        <h2 className="a4-h-sm a4-lab-title" id="laboratorio">Piezas en vivo</h2>
        <p className="a4-lab-lead">
          Fuera de las empresas también exploramos imágenes que reaccionan en tiempo real a la música, a la cámara y a quien
          las mira. Las hacemos en TouchDesigner. Aquí ves un video de cada una: entra para activar tu cámara o tu música y
          que te responda.
        </p>
        <div className="a4-lab">
          {LABORATORIO.map(p => (
            <article className="a4-lab-pieza" key={p.id} id={p.id}>
              <VideoPieza src={p.video} poster={p.poster} alt={p.alt} nombre={p.nombre} ruta={p.experiencia?.ruta} />
              <div className="a4-lab-texto">
                <h3 className="a4-sub">{p.nombre}</h3>
                <p className="a4-lab-bajada">{p.bajada}</p>
                <ul className="a4-lab-hace">
                  {p.hace.map(h => <li key={h}>{h}</li>)}
                </ul>
                <p className="a4-cap a4-lab-con">{p.con.join(' · ')}</p>
                {p.experiencia && (
                  <div className="a4-lab-entrar">
                    <a className="a4-pill" href={p.experiencia.ruta}>Entrar a {p.nombre} →</a>
                    <p className="a4-sm">{p.experiencia.permisos}</p>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="a4-section a4-wrap" aria-label="Sigue explorando">
        <p className="a4-cap">Sigue explorando</p>
        <div className="a4-idx">
          {relatedLinks.map(l => (
            <Link key={l.to} to={l.to} onClick={top}>
              <h3 className="a4-sub">{l.label}</h3>
              <p className="a4-sm">{l.context ?? ''}</p>
              <span className="a4-arr" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="a4-cta a4-wrap">
        <p className="a4-cap" style={{ marginBottom: 24 }}>Empecemos</p>
        <h2 className="a4-h-lg" style={{ maxWidth: '14ch' }}>¿Cuál sería tu caso?</h2>
        <div style={{ marginTop: 24 }}>
          <a className="a4-ghost" href={whatsappUrl} target="_blank" rel="noopener noreferrer">Escríbenos por WhatsApp →</a>
        </div>
      </section>
    </div>
  );
};

export default Portfolio;
