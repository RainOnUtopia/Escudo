import type { AnalisisEnlace, Veredicto } from '../lib/enlaces/tipos';
import type { AnalisisMensaje } from '../lib/mensajes/analizarMensaje';
import { guiaParaSenales } from '../lib/avisos/guias';
import { Denunciar } from '../componentes/Denunciar';
import { PreguntaRemitente } from '../componentes/PreguntaRemitente';
import { hablaDeEnvio, SeguimientoOficial } from '../componentes/SeguimientoOficial';
import { entidadNombrada } from '../lib/mensajes/remitentes';
import { PreguntarConfianza } from '../componentes/PreguntarConfianza';
import { IconoAprender } from '../componentes/Iconos';
import {
  IconoAviso,
  IconoCheck,
  IconoCirculoAlerta,
  IconoCruz,
  IconoEscudo,
  IconoExclamacion,
  IconoInfo,
  IconoVolver,
} from '../componentes/Iconos';
import { Escuchar } from '../componentes/Escuchar';
import { IconoCarrito } from '../componentes/Iconos';
import type { Navegar } from '../navegacion';

interface Props {
  ir: Navegar;
  analisis: AnalisisEnlace | null;
  /** Señales encontradas en el texto del mensaje (ya incluidas en `analisis` si hay enlace). */
  mensaje: AnalisisMensaje | null;
  totalEnlaces: number;
  consultando: boolean;
  /** No se pudo consultar el servidor (sin conexión o servicio caído). */
  sinListas: boolean;
  /** Abre la guía que explica el engaño detectado. */
  verGuia: (id: string) => void;
  /** Lo que pegó la persona (para enviarlo a alguien de confianza). */
  textoOriginal: string;
  analizarCompra: (analisis: AnalisisEnlace) => void;
}

const TEXTOS: Record<Veredicto, { etiqueta: string; titulo: string; resumen: (n: number) => string }> = {
  rojo: {
    etiqueta: 'Peligro',
    titulo: 'Probablemente es una estafa',
    resumen: (n) => (n === 1 ? 'Hemos encontrado 1 señal de peligro.' : `Hemos encontrado ${n} señales de peligro.`),
  },
  ambar: {
    etiqueta: 'Precaución',
    titulo: 'Hay señales dudosas',
    resumen: () => 'No vemos un peligro claro, pero hay detalles que conviene comprobar.',
  },
  verde: {
    etiqueta: 'Sin peligro detectado',
    titulo: 'Sin señales de peligro',
    resumen: () => 'Hemos revisado el enlace y no hemos encontrado nada sospechoso.',
  },
};

const TEXTO_INCOMPLETO = {
  etiqueta: 'Sin terminar',
  titulo: 'No hemos podido comprobarlo del todo',
  resumen: () => 'La dirección no tiene señales raras, pero no hemos podido consultar las listas de webs peligrosas. Vuelve a intentarlo cuando tengas conexión.',
};

const PASOS: Record<Veredicto, { titulo: string; texto?: string }[]> = {
  rojo: [
    { titulo: 'No pulses el enlace' },
    { titulo: 'Borra el mensaje' },
    { titulo: 'Bloquea al remitente' },
  ],
  ambar: [
    { titulo: 'No respondas todavía' },
    {
      titulo: 'Compruébalo por otra vía',
      texto: 'Busca tú el teléfono oficial de la empresa y llama. No uses los datos del mensaje.',
    },
    { titulo: 'Si no esperabas nada, ignóralo' },
  ],
  verde: [],
};

/** Pasos cuando solo hay texto (sin enlace que pulsar). */
const PASOS_TEXTO: Record<Veredicto, { titulo: string; texto?: string }[]> = {
  ...PASOS,
  rojo: [
    { titulo: 'No respondas ni hagas lo que te pide' },
    { titulo: 'Borra el mensaje' },
    { titulo: 'Bloquea al remitente' },
  ],
};

export function Resultado({ ir, analisis: analisisEnlace, mensaje, totalEnlaces, consultando, sinListas, verGuia, textoOriginal, analizarCompra }: Props) {
  const soloTexto = !analisisEnlace;
  const analisis: AnalisisEnlace | null =
    analisisEnlace ??
    (mensaje && mensaje.senales.length > 0
      ? { enlace: '', servidor: '', dominio: '', veredicto: mensaje.veredicto, senales: mensaje.senales, comprobaciones: [] }
      : null);
  if (!analisis) return <SinEnlace ir={ir} mensaje={textoOriginal} />;
  const pasos = soloTexto ? PASOS_TEXTO : PASOS;
  const guia = analisis.veredicto !== 'verde' ? guiaParaSenales(analisis.senales) : undefined;

  // Sin las listas de webs peligrosas no se puede decir «sin peligro»: solo se ha mirado la dirección.
  const incompleto = analisis.veredicto === 'verde' && sinListas && !soloTexto && !consultando;
  const v: Veredicto = incompleto ? 'ambar' : analisis.veredicto;
  const textos = incompleto ? TEXTO_INCOMPLETO : TEXTOS[v];
  // Solo si se pegó un mensaje (no un enlace suelto) que nombra una empresa u organismo.
  const entidad = textoOriginal.trim().split(/\s+/).length >= 4 ? entidadNombrada(textoOriginal) : null;
  const graves = analisis.senales.filter((s) => s.gravedad === 'alta').length || analisis.senales.length;
  const IconoVeredicto = v === 'rojo' ? IconoAviso : v === 'ambar' ? IconoCirculoAlerta : IconoEscudo;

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
        <p>{textos.resumen(graves)}</p>
      </section>

      {consultando ? (
        <p className="cargando" role="status">
          Consultando listas de webs peligrosas…
        </p>
      ) : (
        <Escuchar
          texto={[textos.titulo, textos.resumen(graves), ...pasos[v].map((p) => p.titulo), ...analisis.senales.map((s) => s.titulo)].join('. ')}
        />
      )}

      {sinListas && !soloTexto && !incompleto && (
        <p className="nota" role="status">
          No hemos podido consultar las listas de webs peligrosas (puede que no haya conexión). Este resultado se basa
          solo en la dirección del enlace.
        </p>
      )}

      {pasos[v].length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h2>Qué hacer ahora</h2>
          <ol className="pasos">
            {pasos[v].map((paso, i) => (
              <li className="paso" key={paso.titulo}>
                <span className="numero" aria-hidden="true">{i + 1}</span>
                <div>
                  <strong>{paso.titulo}</strong>
                  {paso.texto && <span>{paso.texto}</span>}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {!consultando && v !== 'verde' && hablaDeEnvio(textoOriginal) && <SeguimientoOficial texto={textoOriginal} />}

      {!consultando && entidad && !analisis.senales.some((s) => s.id === 'mensaje-remitente-movil') && <PreguntaRemitente entidad={entidad} />}

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2>{v === 'verde' ? 'Qué hemos comprobado' : 'Qué hemos visto'}</h2>
        <ul className="lista-motivos">
          {analisis.senales.map((s) => (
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
          {analisis.comprobaciones.map((c) => (
            <li key={c.id}>
              <IconoCheck tamano={20} color="var(--verde)" />
              <span>{c.texto}</span>
            </li>
          ))}
          {analisis.senales.length === 0 && analisis.comprobaciones.length === 0 && (
            <li>
              <IconoCheck tamano={20} color="var(--verde)" />
              <span>No hemos encontrado señales de engaño en la dirección.</span>
            </li>
          )}
        </ul>
      </section>

      {!consultando && <PreguntarConfianza veredicto={textos.titulo} mensaje={textoOriginal} />}

      {!consultando && v === 'rojo' && <Denunciar enlace={analisis.destino ?? analisis.enlace} texto={textoOriginal} />}

      {guia && (
        <button className="boton boton-secundario" onClick={() => verGuia(guia.id)}>
          <IconoAprender color="var(--azul)" /> Cómo funciona este engaño
        </button>
      )}

      {v === 'verde' && (
        <div className="aviso" style={{ background: 'var(--azul-claro)', borderColor: '#c7d7fe' }}>
          <IconoInfo color="var(--azul)" />
          <p>
            <strong style={{ display: 'block', color: 'var(--texto)' }}>Aun así, recuerda</strong>
            Si alguien te pide dinero, contraseñas o códigos por mensaje, desconfía siempre.
          </p>
        </div>
      )}

      {!soloTexto && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h2 className="nota" style={{ fontSize: '0.95rem', fontWeight: 700 }}>
            Enlace analizado{totalEnlaces > 1 ? ` (el más sospechoso de ${totalEnlaces})` : ''}
          </h2>
          <p className="enlace-analizado">{analisis.enlace}</p>
          {analisis.destino && (
            <>
              <p className="nota">Lleva a:</p>
              <p className="enlace-analizado">{analisis.destino}</p>
            </>
          )}
        </section>
      )}

      {v !== 'verde' && (
        <button className="boton boton-peligro" onClick={() => ir('estafado')}>
          Ya he pulsado o he dado mis datos
        </button>
      )}
      {v !== 'rojo' && !consultando && !soloTexto && (
        <button className="boton boton-secundario" onClick={() => analizarCompra(analisis)}>
          <IconoCarrito color="var(--azul)" /> Voy a comprar aquí: revisar la compra
        </button>
      )}
      {v === 'verde' && (
        <button className="boton boton-principal" onClick={() => ir('inicio')}>
          Listo
        </button>
      )}

      <p className="nota">
        Resultado orientativo: ninguna comprobación es infalible. Ante la duda, llama gratis al 017 (INCIBE).
        {analisis.senales.some((s) => s.id === 'safe-browsing') && (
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

function SinEnlace({ ir, mensaje }: { ir: Navegar; mensaje: string }) {
  return (
    <main className="pantalla">
      <button className="boton-volver" onClick={() => ir('comprobar')}>
        <IconoVolver /> Comprobar otra cosa
      </button>
      <section className="veredicto veredicto-neutro">
        <span className="etiqueta">
          <IconoInfo tamano={32} color="#fff" /> Sin señales claras
        </span>
        <h1 tabIndex={-1}>No vemos trucos conocidos</h1>
        <p>No hay enlaces y el texto no tiene las frases típicas de las estafas. Aun así, revisa estos puntos.</p>
      </section>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2>Desconfía si el mensaje…</h2>
        <ul className="lista-motivos">
          <li><IconoExclamacion tamano={20} color="var(--ambar)" /><span>Te mete prisa o te amenaza con multas o bloqueos.</span></li>
          <li><IconoExclamacion tamano={20} color="var(--ambar)" /><span>Te pide dinero, códigos, contraseñas o datos de tu tarjeta.</span></li>
          <li><IconoExclamacion tamano={20} color="var(--ambar)" /><span>Dice ser un familiar con un número nuevo y te pide un favor urgente.</span></li>
        </ul>
      </section>
      <PreguntarConfianza veredicto="No vemos trucos conocidos, pero tengo dudas" mensaje={mensaje} />
      <button className="boton boton-principal empujar-abajo" onClick={() => ir('inicio')}>
        Listo
      </button>
    </main>
  );
}
