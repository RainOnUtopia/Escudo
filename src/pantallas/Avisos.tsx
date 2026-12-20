import { useEffect, useState } from 'react';
import { Escuchar } from '../componentes/Escuchar';
import { IconoVolver } from '../componentes/Iconos';
import { consejoGeneral, consultarAvisos, esReciente, fechaRelativa, type Aviso } from '../lib/avisos/consultarAvisos';
import { GUIAS } from '../lib/avisos/guias';
import type { Navegar } from '../navegacion';

interface Props {
  ir: Navegar;
  /** Guía que se abre directamente (al venir desde un resultado). */
  guiaAbierta?: string;
}

/** Estafas que circulan: avisos recientes de INCIBE y guía de las estafas más comunes. */
export function Avisos({ ir, guiaAbierta: guiaInicial }: Props) {
  const [avisos, setAvisos] = useState<Aviso[] | null>(null);
  const [guiaAbierta, setGuiaAbierta] = useState(guiaInicial);

  useEffect(() => {
    let activo = true;
    void consultarAvisos().then((lista) => activo && setAvisos(lista));
    return () => {
      activo = false;
    };
  }, []);

  // Al venir desde un resultado, se baja hasta la guía que lo explica.
  // (Se espera un instante: al cambiar de pantalla, la app sube arriba del todo.)
  useEffect(() => setGuiaAbierta(guiaInicial), [guiaInicial]);

  useEffect(() => {
    if (!guiaAbierta) return;
    const espera = window.setTimeout(() => {
      const guia = document.getElementById(`guia-${guiaAbierta}`);
      guia?.scrollIntoView({ block: 'start' });
      guia?.querySelector('summary')?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(espera);
  }, [guiaAbierta]);

  return (
    <main className="pantalla">
      <button className="boton-volver" onClick={() => ir('inicio')}>
        <IconoVolver /> Inicio
      </button>
      <h1 tabIndex={-1}>Estafas que circulan</h1>
      <p className="subtitulo">Conocer los engaños es la mejor forma de no caer en ellos.</p>

      <section className="bloque" aria-labelledby="titulo-avisos">
        <h2 id="titulo-avisos">Avisos recientes</h2>
        {avisos === null ? (
          <p className="cargando" role="status">
            Cargando avisos…
          </p>
        ) : avisos.length === 0 ? (
          <p className="nota">
            Ahora no podemos cargar los avisos. Puedes consultarlos en{' '}
            <a href="https://www.incibe.es/ciudadania/avisos" target="_blank" rel="noopener noreferrer">
              la web de INCIBE
            </a>
            .
          </p>
        ) : (
          <ul className="lista-avisos">
            {avisos.slice(0, 6).map((aviso) => (
              <li key={aviso.enlace} className="aviso-reciente">
                <span className="nota">
                  {esReciente(aviso.fecha) && <span className="insignia">Nuevo</span>} {fechaRelativa(aviso.fecha)}
                </span>
                <strong>{aviso.titulo}</strong>
                {aviso.guia ? (
                  <button type="button" className="enlace-guia" onClick={() => setGuiaAbierta(aviso.guia ?? undefined)}>
                    Cómo reconocerla y qué hacer
                  </button>
                ) : (
                  <span className="consejo">{consejoGeneral(aviso.titulo)}</span>
                )}
                <a href={aviso.enlace} target="_blank" rel="noopener noreferrer">
                  Leer el aviso completo<span className="solo-lectores"> (se abre la web de INCIBE)</span>
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="nota">Fuente: INCIBE, Instituto Nacional de Ciberseguridad. Si tienes dudas, llama gratis al 017.</p>
      </section>

      <section className="bloque" aria-labelledby="titulo-guias">
        <h2 id="titulo-guias">Las estafas más comunes</h2>
        <p className="nota">Toca cada una para ver cómo reconocerla y qué hacer.</p>
        <div className="lista-guias">
          {GUIAS.map((guia) => {
            const relacionados = (avisos ?? []).filter((a) => a.guia === guia.id).slice(0, 2);
            const activa = relacionados.some((a) => esReciente(a.fecha, new Date(), 30));
            const nueva = guia.anadida !== undefined && esReciente(guia.anadida, new Date(), 30);
            return (
            <details key={guia.id} id={`guia-${guia.id}`} className="guia" open={guia.id === guiaAbierta}>
              <summary>
                <span>
                  {(activa || nueva) && <span className="insignia">{nueva ? 'Nueva' : 'Circula ahora'}</span>} {guia.titulo}
                </span>
              </summary>
              <div className="guia-contenido">
                <p>{guia.resumen}</p>
                <h3>Cómo reconocerla</h3>
                <ul>
                  {guia.senales.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
                <h3>Qué hacer</h3>
                <ul>
                  {guia.queHacer.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
                {guia.origen?.enlace.startsWith('https://www.incibe.es/') && (
                  <p className="nota">
                    Guía redactada automáticamente a partir de{' '}
                    <a href={guia.origen.enlace} target="_blank" rel="noopener noreferrer">
                      un aviso de INCIBE
                    </a>
                    . Ante cualquier duda, llama gratis al 017.
                  </p>
                )}
                {relacionados.length > 0 && (
                  <>
                    <h3>Avisos recientes de INCIBE</h3>
                    <ul>
                      {relacionados.map((a) => (
                        <li key={a.enlace}>
                          <a href={a.enlace} target="_blank" rel="noopener noreferrer">
                            {a.titulo}
                          </a>{' '}
                          <span className="nota">({fechaRelativa(a.fecha)})</span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <Escuchar
                  etiqueta="Escuchar"
                  texto={[guia.titulo, guia.resumen, 'Cómo reconocerla.', ...guia.senales, 'Qué hacer.', ...guia.queHacer].join(' ')}
                />
              </div>
            </details>
            );
          })}
        </div>
      </section>

      <button className="boton boton-principal" onClick={() => ir('comprobar')}>
        Comprobar un mensaje o un enlace
      </button>
    </main>
  );
}
