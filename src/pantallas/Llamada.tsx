import { useState } from 'react';
import {
  IconoAviso,
  IconoCheck,
  IconoCirculoAlerta,
  IconoCruz,
  IconoEscudo,
  IconoExclamacion,
  IconoTelefono,
  IconoVolver,
} from '../componentes/Iconos';
import { evaluarLlamada, PREGUNTAS, type Pregunta, type ResultadoLlamada } from '../lib/llamadas/evaluarLlamada';
import type { Veredicto } from '../lib/enlaces/tipos';
import type { Navegar } from '../navegacion';

const TEXTOS: Record<Veredicto, { etiqueta: string; titulo: string; resumen: string }> = {
  rojo: {
    etiqueta: 'Peligro',
    titulo: 'Es una estafa',
    resumen: 'Cuelga y no hagas nada de lo que te han pedido.',
  },
  ambar: {
    etiqueta: 'Precaución',
    titulo: 'Desconfía de esta llamada',
    resumen: 'Hay cosas raras. Compruébalo tú antes de hacer nada.',
  },
  verde: {
    etiqueta: 'Sin señales claras',
    titulo: 'No vemos trucos conocidos',
    resumen: 'Aun así, nunca des códigos ni claves por teléfono.',
  },
};

const QUE_HACER = [
  {
    titulo: 'Cuelga',
    texto: 'No pasa nada por colgar, aunque digan que es urgente.',
  },
  {
    titulo: 'Llama tú al número oficial',
    texto: 'El que viene en el reverso de tu tarjeta o en la app de tu banco, no al que te han llamado.',
  },
  {
    titulo: 'Nunca des códigos ni claves',
    texto: 'Ni el código que te llega por SMS, ni las claves de tu banco, ni los números de tu tarjeta.',
  },
];

/** «Me han llamado»: el número (si se sabe) y unas preguntas de sí o no. */
export function Llamada({ ir }: { ir: Navegar }) {
  const [numero, setNumero] = useState('');
  const [respuestas, setRespuestas] = useState<Partial<Record<Pregunta, boolean>>>({});
  const [resultado, setResultado] = useState<ResultadoLlamada | null>(null);

  function responder(id: Pregunta, valor: boolean) {
    setRespuestas((r) => ({ ...r, [id]: valor }));
    setResultado(null);
  }

  function ver() {
    setResultado(evaluarLlamada(numero, respuestas));
    requestAnimationFrame(() => document.getElementById('resultado-llamada')?.focus());
  }

  const v = resultado?.veredicto;
  const textos = v ? TEXTOS[v] : null;
  const Icono = v === 'rojo' ? IconoAviso : v === 'ambar' ? IconoCirculoAlerta : IconoEscudo;
  const dioAlgo = respuestas.codigos || respuestas.aplicacion || respuestas.dinero;

  return (
    <main className="pantalla">
      <button className="boton-volver" onClick={() => ir('inicio')}>
        <IconoVolver /> Inicio
      </button>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h1 tabIndex={-1}>¿Te han llamado y tienes dudas?</h1>
        <p className="subtitulo">
          Responde a estas preguntas. Si todavía estás al teléfono, cuelga primero: puedes volver a llamar tú después.
        </p>
      </div>

      <div className="campo">
        <label htmlFor="numero-llamada">Número que te ha llamado (si lo sabes)</label>
        <input
          id="numero-llamada"
          className="entrada-texto"
          type="tel"
          inputMode="tel"
          autoComplete="off"
          placeholder="Por ejemplo, 612 345 678"
          value={numero}
          onChange={(e) => {
            setNumero(e.target.value.slice(0, 30));
            setResultado(null);
          }}
        />
      </div>

      <ol className="preguntas-llamada">
        {PREGUNTAS.map((p) => (
          <li key={p.id}>
            <p id={`pregunta-${p.id}`}>{p.texto}</p>
            <div className="si-no" role="group" aria-labelledby={`pregunta-${p.id}`}>
              <button type="button" className="opcion" aria-pressed={respuestas[p.id] === true} onClick={() => responder(p.id, true)}>
                Sí
              </button>
              <button
                type="button"
                className="opcion opcion-no"
                aria-pressed={respuestas[p.id] === false}
                onClick={() => responder(p.id, false)}
              >
                No
              </button>
            </div>
          </li>
        ))}
      </ol>

      <button type="button" className="boton boton-principal" onClick={ver}>
        Ver qué hacer
      </button>

      {resultado && textos && v && (
        <>
          <section id="resultado-llamada" tabIndex={-1} className={`veredicto veredicto-${v}`} aria-live="polite">
            <span className="etiqueta">
              <Icono tamano={32} color="#fff" /> {textos.etiqueta}
            </span>
            <h2>{textos.titulo}</h2>
            <p>{textos.resumen}</p>
          </section>

          <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2>Qué hacer ahora</h2>
            <ol className="pasos">
              {QUE_HACER.map((paso, i) => (
                <li className="paso" key={paso.titulo}>
                  <span className="numero" aria-hidden="true">
                    {i + 1}
                  </span>
                  <div>
                    <strong>{paso.titulo}</strong>
                    <span>{paso.texto}</span>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          {(resultado.senales.length > 0 || resultado.notas.length > 0) && (
            <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h2>Qué hemos visto</h2>
              <ul className="lista-motivos">
                {resultado.senales.map((s) => (
                  <li key={s.id}>
                    {s.gravedad === 'alta' ? (
                      <IconoCruz tamano={20} color="var(--rojo)" />
                    ) : (
                      <IconoExclamacion tamano={20} color="var(--ambar)" />
                    )}
                    <span>
                      <strong>{s.titulo}</strong>
                      <span>{s.detalle}</span>
                    </span>
                  </li>
                ))}
                {resultado.notas.map((n) => (
                  <li key={n}>
                    <IconoCheck tamano={20} color="var(--verde)" />
                    <span>{n}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {dioAlgo && (
            <button className="boton boton-peligro" onClick={() => ir('estafado')}>
              Ya les he dado datos o he pagado
            </button>
          )}
          <a className="boton boton-secundario" href="tel:017">
            <IconoTelefono color="var(--azul)" /> Dudas: llama gratis al 017 (INCIBE)
          </a>
        </>
      )}
    </main>
  );
}
