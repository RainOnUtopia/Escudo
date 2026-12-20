import { useRef, useState, type ChangeEvent } from 'react';
import { Escuchar } from '../componentes/Escuchar';
import {
  IconoAviso,
  IconoCheck,
  IconoCirculoAlerta,
  IconoCruz,
  IconoEscudo,
  IconoExclamacion,
  IconoImagen,
  IconoLupa,
  IconoVolver,
} from '../componentes/Iconos';
import { consultarTextoProducto } from '../lib/compras/consultarProducto';
import { evaluarCompra } from '../lib/compras/evaluarCompra';
import { leerTextoDeImagen } from '../lib/ocr/leerImagen';
import { enlaceOpiniones, type Tienda } from '../lib/compras/tiendas';
import type { InformeProducto } from '../lib/compras/tipos';
import type { AnalisisEnlace, Veredicto } from '../lib/enlaces/tipos';
import type { Navegar } from '../navegacion';

import { PreguntarConfianza } from '../componentes/PreguntarConfianza';

interface Props {
  ir: Navegar;
  enlace: AnalisisEnlace;
  /** Lo que pegó la persona (para enviarlo a alguien de confianza). */
  textoOriginal: string;
  tienda: Tienda | undefined;
  informe: InformeProducto | null;
  cargando: boolean;
  /** Sustituye el informe por el obtenido de una captura de la página. */
  alNuevoInforme?: (informe: InformeProducto) => void;
}

const TEXTOS: Record<Veredicto, { etiqueta: string; titulo: string; resumen: string }> = {
  rojo: { etiqueta: 'Peligro', titulo: 'Mejor no compres aquí', resumen: 'Hemos encontrado señales graves.' },
  ambar: {
    etiqueta: 'Precaución',
    titulo: 'Compra con precaución',
    resumen: 'No parece un engaño, pero hay cosas que conviene saber antes de pagar.',
  },
  verde: {
    etiqueta: 'Sin señales de engaño',
    titulo: 'No vemos señales de engaño',
    resumen: 'Aun así, compra con las precauciones de siempre.',
  },
};

const CONSEJOS = [
  'Paga con tarjeta o PayPal. Nunca por transferencia ni Bizum a una tienda.',
  'Haz una captura de pantalla del anuncio antes de pagar.',
  'Si no llega o no es lo que anunciaban, reclama a la tienda y, si no responde, a tu banco o a PayPal.',
];

const MAX_MOTIVOS = 3;

export function ResultadoCompra({ ir, enlace, textoOriginal, tienda, informe, cargando, alNuevoInforme }: Props) {
  const [leyendo, setLeyendo] = useState<number | null>(null);
  const [errorCaptura, setErrorCaptura] = useState('');
  const selectorImagen = useRef<HTMLInputElement>(null);

  async function leerCaptura(evento: ChangeEvent<HTMLInputElement>) {
    const imagen = evento.target.files?.[0];
    evento.target.value = '';
    if (!imagen || !alNuevoInforme) return;
    setErrorCaptura('');
    setLeyendo(0);
    try {
      const leido = await leerTextoDeImagen(imagen, (f) => setLeyendo(f));
      if (leido.replace(/\s/g, '').length < 20) {
        setErrorCaptura('No hemos podido leer texto en la imagen. Prueba con una captura más nítida.');
        return;
      }
      const nuevo = await consultarTextoProducto(leido);
      if (!nuevo) setErrorCaptura('No hemos podido conectar. Inténtalo de nuevo en un momento.');
      else if (!nuevo.datos && (nuevo.publicidad?.length ?? 0) === 0) setErrorCaptura('No hemos encontrado los datos del producto en la captura. Prueba con otra parte de la página (precio, opiniones o envío).');
      else alNuevoInforme(nuevo);
    } catch {
      setErrorCaptura('No hemos podido leer la imagen. Prueba con una captura de pantalla (no una foto).');
    } finally {
      setLeyendo(null);
    }
  }

  if (cargando) {
    return (
      <main className="pantalla">
        <button className="boton-volver" onClick={() => ir('comprobar')}>
          <IconoVolver /> Comprobar otra cosa
        </button>
        <section className="veredicto veredicto-neutro" role="status">
          <span className="etiqueta">
            <IconoLupa tamano={32} color="#fff" /> Revisando
          </span>
          <h1 tabIndex={-1}>Estamos mirando esta web…</h1>
          <p>Si es una tienda, leemos también el producto. Tardamos unos segundos.</p>
        </section>
      </main>
    );
  }

  const esAnuncio = (informe?.publicidad?.length ?? 0) > 0;
  const evaluacion = evaluarCompra(enlace, informe?.datos ?? null, tienda, {
    estadoPagina: informe?.estadoPagina,
    publicidad: informe?.publicidad,
  });
  const v = evaluacion.veredicto;
  const textos = TEXTOS[v];
  const IconoVeredicto = v === 'rojo' ? IconoAviso : v === 'ambar' ? IconoCirculoAlerta : IconoEscudo;
  const visibles = evaluacion.senales.slice(0, MAX_MOTIVOS);
  const resto = evaluacion.senales.slice(MAX_MOTIVOS);
  const sinDatos = evaluacion.datosLeidos.length === 0;

  const paraLeer = [
    textos.titulo,
    textos.resumen,
    ...(sinDatos ? [] : ['Lo que dice la página:', ...evaluacion.datosLeidos]),
    ...visibles.map((s) => `${s.titulo}. ${s.detalle}`),
    'Antes de pagar:',
    ...CONSEJOS,
  ].join('. ');

  return (
    <main className="pantalla">
      <button className="boton-volver" onClick={() => ir('comprobar')}>
        <IconoVolver /> Comprobar otra cosa
      </button>

      <section className={`veredicto veredicto-${v}`} aria-live="polite">
        <span className="etiqueta">
          <IconoVeredicto tamano={32} color="#fff" /> {textos.etiqueta}
        </span>
        <h1 tabIndex={-1}>{textos.titulo}</h1>
        <p>{textos.resumen}</p>
      </section>

      <Escuchar texto={paraLeer} />

      <section className="bloque">
        <h2>Lo que dice la página</h2>
        {sinDatos ? (
          <>
            <p className="aviso">{mensajeSinDatos(informe)}</p>
            {alNuevoInforme && !esAnuncio && (
              <>
                <p>Si quieres, haz una captura de la página del producto (con el precio, las opiniones y el envío) y la revisamos.</p>
                <input ref={selectorImagen} type="file" accept="image/*" hidden onChange={(e) => void leerCaptura(e)} />
                <button
                  type="button"
                  className="boton boton-secundario"
                  onClick={() => selectorImagen.current?.click()}
                  disabled={leyendo !== null}
                >
                  <IconoImagen color="var(--azul)" /> Revisar una captura del producto
                </button>
                {leyendo !== null && (
                  <p className="cargando" role="status">
                    Leyendo la captura… {leyendo > 0 ? `${Math.round(leyendo * 100)} %` : '(la primera vez tarda un poco más)'}
                  </p>
                )}
                {errorCaptura && <p className="error" role="alert">{errorCaptura}</p>}
                <p className="nota">La imagen se lee en tu móvil; solo enviamos el texto para revisarlo y no lo guardamos.</p>
              </>
            )}
          </>
        ) : (
          <>
            <ul className="lista-motivos lista-datos">
              {evaluacion.datosLeidos.map((frase) => (
                <li key={frase}>{frase}</li>
              ))}
            </ul>
            <p className="nota">Lo ha leído un programa automático y puede equivocarse. Compruébalo en la página si algo te extraña.</p>
          </>
        )}
      </section>

      <section className="bloque">
        <h2>Qué hemos visto</h2>
        <ul className="lista-motivos">
          {visibles.map((s) => (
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
          {evaluacion.comprobaciones.map((c) => (
            <li key={c.id}>
              <IconoCheck tamano={20} color="var(--verde)" />
              <span>{c.texto}</span>
            </li>
          ))}
        </ul>
        {resto.length > 0 && (
          <details className="desplegable">
            <summary>Ver {resto.length === 1 ? '1 detalle más' : `${resto.length} detalles más`}</summary>
            <ul className="lista-motivos">
              {resto.map((s) => (
                <li key={s.id}>
                  <IconoExclamacion tamano={20} color="var(--ambar)" />
                  <span>
                    <strong>{s.titulo}</strong>
                    <span>{s.detalle}</span>
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="bloque">
        <h2>Antes de pagar</h2>
        <ol className="pasos">
          {CONSEJOS.map((consejo, i) => (
            <li className="paso" key={consejo}>
              <span className="numero" aria-hidden="true">{i + 1}</span>
              <div>
                <span style={{ marginTop: 0, color: 'var(--texto)', fontSize: '1.0625rem' }}>{consejo}</span>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <details className="desplegable">
        <summary>Ver más sobre esta tienda</summary>
        <p>{tienda ? tienda.explicacion : 'No tenemos información sobre esta tienda.'}</p>
        <p>
          <a href={enlaceOpiniones(enlace.dominio)} target="_blank" rel="noopener noreferrer">
            Leer opiniones de otros compradores (Trustpilot)
          </a>
        </p>
        <p className="nota">Dirección analizada: {enlace.dominio || enlace.servidor}</p>
      </details>

      <PreguntarConfianza veredicto={textos.titulo} mensaje={textoOriginal || enlace.enlace} />

      <button className="boton boton-principal" onClick={() => ir('inicio')}>
        Listo
      </button>
      <button className="boton boton-peligro-borde" onClick={() => ir('estafado')}>
        Ya he pagado y algo va mal
      </button>

      <p className="nota">
        Resultado orientativo: ninguna comprobación es infalible. Ante la duda, llama gratis al 017 (INCIBE).
        {evaluacion.senales.some((s) => s.id === 'safe-browsing') && (
          <>
            {' '}
            Aviso basado en{' '}
            <a href="https://developers.google.com/safe-browsing/v4/advisory" target="_blank" rel="noopener noreferrer">
              Google Safe Browsing
            </a>
            .
          </>
        )}
      </p>
    </main>
  );
}

function mensajeSinDatos(informe: InformeProducto | null): string {
  const mira = 'Mira tú en la página el precio, cuánto tarda el envío y cómo se paga.';
  if (!informe) return `No hemos podido conectar para leer la página. ${mira}`;
  if ((informe.publicidad?.length ?? 0) > 0 && !informe.datos) {
    return 'Esta página es un anuncio: no vende directamente, sino que te lleva a otra web para comprar. Antes de pagar, revisa también esa otra web con Defens@.';
  }
  if (informe.estadoPagina === 'bloqueada') return `Esta tienda no deja que leamos su página. ${mira}`;
  if (informe.estadoPagina === 'no_es_tienda') return `Esta página no parece la de un producto. Abre el producto concreto y vuelve a comprobar su enlace, o ${mira.charAt(0).toLowerCase()}${mira.slice(1)}`;
  if (informe.estadoIA === 'no_disponible') return `Hoy no podemos leer más páginas: se ha agotado el límite diario gratuito. ${mira}`;
  return `No hemos podido leer los datos de esta página. ${mira}`;
}
