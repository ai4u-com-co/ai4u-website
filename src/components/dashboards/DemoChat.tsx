import React, { useState } from 'react';
import { DEMO_CHAT, formatear } from '../../data/demoChat';
import '../../styles/demo-chat.css';

/** Demostración con respuestas escritas de antemano: no llama a ningún servicio ni guarda nada. */
const DemoChat: React.FC = () => {
  const [id, setId] = useState(DEMO_CHAT[0].id);
  const r = DEMO_CHAT.find((d) => d.id === id) ?? DEMO_CHAT[0];

  return (
    <div className="a4-demo">
      <p className="a4-note"><strong>Demostración con datos inventados.</strong> Escoge una pregunta.</p>
      <div className="a4-demo-preguntas" role="group" aria-label="Preguntas de la demostración">
        {DEMO_CHAT.map((d) => (
          <button key={d.id} type="button" className="a4-pill" aria-pressed={d.id === id} onClick={() => setId(d.id)}>
            {d.pregunta}
          </button>
        ))}
      </div>
      <div className="a4-demo-chat" aria-live="polite" aria-atomic="true">
        <p className="a4-demo-msg yo"><span className="a4-demo-oculto">Pregunta: </span>{r.pregunta}</p>
        <div className="a4-demo-msg ia">
          <ul className="a4-demo-pasos" aria-label="Lo que consultó">
            {r.pasos.map((p) => <li key={p}>{p}</li>)}
          </ul>
          <p>{r.texto}</p>
          <table>
            <thead>
              <tr>{r.columnas.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
            </thead>
            <tbody>
              {r.filas.map((f) => (
                <tr key={f.nombre}>
                  <th scope="row">{f.nombre}</th>
                  <td>{formatear(f.valor, r.formato)}</td>
                  {r.columnas[2] && <td>{f.detalle}</td>}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="a4-note">{r.nota}</p>
        </div>
      </div>
    </div>
  );
};

export default DemoChat;
