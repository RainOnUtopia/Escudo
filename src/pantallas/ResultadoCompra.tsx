import { Escuchar } from '../componentes/Escuchar';
import {
  IconoAviso,
  IconoCheck,
  IconoCirculoAlerta,
  IconoCruz,
  IconoEscudo,
  IconoExclamacion,
  IconoLupa,
  IconoVolver,
} from '../componentes/Iconos';
import { contextoDe, evaluarCompra } from '../lib/compras/evaluarCompra';
import { construirFicha, type Apartado, type EstadoApartado } from '../lib/compras/ficha';
import { useState } from 'react';
import { enlaceComparar, enlaceMismaFoto, leerPrecio } from '../lib/compras/precioHabitual';
import { enlaceOpiniones, type Tienda } from '../lib/compras/tiendas';
import type { InformeCondiciones, InformeProducto } from '../lib/compras/tipos';
import type { AnalisisEnlace, Veredicto } from '../lib/enlaces/tipos';
import type { Navegar } from '../navegacion';

import { Denunciar } from '../componentes/Denunciar';
import { PreguntarConfianza } from '../componentes/PreguntarConfianza';

interface Props {
  ir: Navegar;
  enlace: AnalisisEnlace;
  /** Lo que pegó la persona (para enviarlo a alguien de confianza). */
  textoOriginal: string;
  tienda: Tienda | undefined;
  informe: InformeProducto | null;
  condiciones?: InformeCondiciones | null;
  cargando: boolean;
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

const TEXTO_SIN_DATOS = {
  etiqueta: 'Precaución',
  titulo: 'No podemos asegurar que sea fiable',
  resumen: 'No hemos podido revisar el producto ni sus condiciones. Compra solo si conoces bien la tienda o el vendedor.',
};

const CONSEJOS = [
  'Paga con tarjeta o PayPal. Nunca por transferencia ni Bizum a una tienda.',
  'Haz una captura de pantalla del producto y del precio antes de pagar.',
  'Si no llega o no es lo que anunciaban, reclama a la tienda y, si no responde, a tu banco o a PayPal.',
];

const ESTADOS: Record<EstadoApartado, string> = { mal: 'Mal', ojo: 'Ojo', bien: 'Bien', 'sin-datos': 'No lo sabemos' };

/** Motivos que se resumen arriba; todos, con su explicación, van en el análisis completo. */
const MAX_RESUMEN = 5;

export function ResultadoCompra({ ir, enlace, textoOriginal, tienda, informe, condiciones = null, cargando }: Props) {
  const [aMano, setAMano] = useState<{ producto: string | null; precio: number | null } | undefined>(undefined);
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
          <p>Si es una tienda, revisamos el producto, el precio, quién vende y sus condiciones. Tardamos unos segundos.</p>
        </section>
      </main>
    );
  }

  const evaluacion = evaluarCompra(enlace, informe?.datos ?? null, tienda, { ...contextoDe(informe, condiciones), aMano });
  const v = evaluacion.veredicto;
  // Sin poder ver la página, no se dice «compra con precaución» sino que no se puede asegurar nada.
  const textos = v === 'ambar' && evaluacion.senales.some((s) => s.id === 'sin-datos') ? TEXTO_SIN_DATOS : TEXTOS[v];
  const IconoVeredicto = v === 'rojo' ? IconoAviso : v === 'ambar' ? IconoCirculoAlerta : IconoEscudo;
  const ficha = construirFicha(evaluacion, informe?.datos ?? null, condiciones, informe?.estadoPagina === 'leida' || (informe?.publicidad?.length ?? 0) > 0);
  const motivos = evaluacion.senales.filter((s) => s.id !== 'sin-datos');
  const principales = (v === 'rojo' ? motivos.filter((s) => s.gravedad !== 'baja') : motivos).slice(0, MAX_RESUMEN);
  const resumen =
    v === 'rojo' && motivos.length > 1 ? `Hemos encontrado ${motivos.length} motivos para desconfiar. Te los explicamos uno a uno.` : textos.resumen;
  const sinDatos = evaluacion.datosLeidos.length === 0;
  const comparacion = evaluacion.comparacion;
  const precioLeido = informe?.datos?.precio ?? null;
  const precio = precioLeido ?? aMano?.precio ?? null;

  const paraLeer = [
    textos.titulo,
    resumen,
    ...(comparacion && precio !== null ? [`Aquí cuesta ${euros(precio)}. Lo normal para ${comparacion.nombre} es entre ${comparacion.desde} y ${comparacion.hasta} euros`] : []),
    ...motivos.map((s) => `${s.titulo}. ${s.detalle}`),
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
        <p>{resumen}</p>
      </section>

      <Escuchar texto={paraLeer} />

      {sinDatos && <p className="aviso">{mensajeSinDatos(informe)}</p>}

      {v !== 'verde' && principales.length > 0 && (
        <section className="bloque">
          <h2>{v === 'rojo' ? 'Por qué no comprar aquí' : 'En qué fijarte'}</h2>
          <ul className="lista-motivos">
            {principales.map((s) => (
              <li key={s.id}>
                <IconoSenal grave={s.gravedad === 'alta'} />
                <strong>{s.titulo}</strong>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="bloque">
          <h2>¿Es un buen precio?</h2>
          {precioLeido === null && (
            <PedirPrecio pedirProducto={(informe?.datos?.producto ?? null) === null} productoInicial={evaluacion.productoBuscable ?? ''} alComparar={setAMano} />
          )}
          {comparacion && precio !== null && (
            <div className={`comparar-precio comparar-${comparacion.nivel}`}>
              <div>
                <span>Aquí cuesta</span>
                <strong>{dineroCorto(precio, precioLeido === null ? null : (informe?.datos?.moneda ?? null))}</strong>
              </div>
              <div>
                <span>Lo normal</span>
                <strong>
                  {comparacion.desde} a {comparacion.hasta} €
                </strong>
              </div>
            </div>
          )}
          {(comparacion || (precio !== null && evaluacion.productoBuscable)) && <p className="nota">
            {comparacion
              ? `Es el precio orientativo de ${comparacion.nombre} en tiendas de España. Míralo también tú:`
              : 'No tenemos un precio de referencia para este producto. Míralo tú en otras tiendas:'}
          </p>}
          {evaluacion.productoBuscable && (
            <a className="boton boton-secundario" href={enlaceComparar(evaluacion.productoBuscable)} target="_blank" rel="noopener noreferrer">
              Ver cuánto cuesta en otras tiendas
            </a>
          )}
          {informe?.imagen && informe.datos && (
            <a className="boton boton-secundario" href={enlaceMismaFoto(informe.imagen)} target="_blank" rel="noopener noreferrer">
              Buscar la misma foto en otras webs
            </a>
          )}
          {informe?.imagen && informe.datos && (
            <p className="nota">Si la misma foto sale en AliExpress o Temu mucho más barata, seguramente es una tienda de reventa.</p>
          )}
      </section>

      <section className="bloque">
        <h2>Análisis completo</h2>
        {ficha.map((a) => (
          <FichaApartado key={a.id} apartado={a} />
        ))}
        <p className="nota">Los datos de la página los lee un programa automático y puede equivocarse. Compruébalos si algo te extraña.</p>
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
        <p>{tienda ? tienda.explicacion : 'No está entre las tiendas conocidas que tenemos fichadas.'}</p>
        <p>
          <a href={enlaceOpiniones(enlace.dominio)} target="_blank" rel="noopener noreferrer">
            Leer opiniones de otros compradores (Trustpilot)
          </a>
        </p>
        <p className="nota">Dirección analizada: {enlace.dominio || enlace.servidor}</p>
      </details>

      <PreguntarConfianza veredicto={textos.titulo} mensaje={textoOriginal || enlace.enlace} />

      {/* Avisar a Google o a INCIBE solo con una señal grave: varias leves juntas bastan para
          no comprar, pero no para acusar a una tienda de fraude. */}
      {v === 'rojo' && evaluacion.senales.some((s) => s.gravedad === 'alta') && (
        <Denunciar enlace={enlace.destino ?? enlace.enlace} texto={textoOriginal} />
      )}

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

function IconoSenal({ grave }: { grave: boolean }) {
  return grave ? <IconoCruz tamano={20} color="var(--rojo)" /> : <IconoExclamacion tamano={20} color="var(--ambar)" />;
}

/** Un apartado del análisis. Abierto si hay algo que contar en contra; cerrado si está bien. */
function FichaApartado({ apartado: a }: { apartado: Apartado }) {
  return (
    <details className={`apartado apartado-${a.estado}`} open={a.senales.length > 0}>
      <summary>
        <span>{a.titulo}</span>
        <span className="apartado-estado">{ESTADOS[a.estado]}</span>
      </summary>
      {a.datos.length > 0 && (
        <ul className="apartado-datos">
          {a.datos.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
      {(a.senales.length > 0 || a.comprobaciones.length > 0) && (
        <ul className="apartado-puntos">
          {a.senales.map((s) => (
            <li key={s.id}>
              <IconoSenal grave={s.gravedad === 'alta'} />
              <span>
                <strong>{s.titulo}</strong>
                <span>{s.detalle}</span>
              </span>
            </li>
          ))}
          {a.comprobaciones.map((c) => (
            <li key={c.id}>
              <IconoCheck tamano={20} color="var(--verde)" />
              <span>{c.texto}</span>
            </li>
          ))}
        </ul>
      )}
      {a.consejo && <p>{a.consejo}</p>}
    </details>
  );
}

/** La página no se deja leer: la persona escribe lo que ve y se compara igual. */
function PedirPrecio({
  pedirProducto,
  productoInicial,
  alComparar,
}: {
  pedirProducto: boolean;
  productoInicial: string;
  alComparar: (d: { producto: string | null; precio: number | null }) => void;
}) {
  const [producto, setProducto] = useState(productoInicial);
  const [precio, setPrecio] = useState('');
  const [error, setError] = useState(false);
  return (
    <form
      className="bloque"
      onSubmit={(e) => {
        e.preventDefault();
        const n = leerPrecio(precio);
        setError(n === null);
        if (n !== null) alComparar({ producto: pedirProducto ? producto.trim().slice(0, 80) || null : null, precio: n });
      }}
    >
      <p>No hemos podido leer el precio. Escríbelo tú y te decimos si es normal.</p>
      {pedirProducto && (
        <div className="campo">
          <label htmlFor="que-producto">¿Qué producto es?</label>
          <input
            id="que-producto"
            className="entrada-texto"
            autoComplete="off"
            placeholder="Por ejemplo, robot aspirador"
            value={producto}
            onChange={(e) => setProducto(e.target.value.slice(0, 80))}
          />
        </div>
      )}
      <div className="campo">
        <label htmlFor="que-precio">¿Cuánto cuesta? (en euros)</label>
        <input
          id="que-precio"
          className="entrada-texto"
          inputMode="decimal"
          autoComplete="off"
          placeholder="Por ejemplo, 29,99"
          value={precio}
          aria-invalid={error}
          aria-describedby={error ? 'error-precio' : undefined}
          onChange={(e) => setPrecio(e.target.value.slice(0, 15))}
        />
        {error && <p id="error-precio" role="alert">Escribe el precio con números, por ejemplo 29,99.</p>}
      </div>
      <button className="boton boton-principal" type="submit">
        Comparar el precio
      </button>
    </form>
  );
}

function euros(n: number): string {
  return `${n.toLocaleString('es-ES', { maximumFractionDigits: 2 })} euros`;
}
function dineroCorto(n: number, moneda: string | null): string {
  const cifra = n.toLocaleString('es-ES', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
  return moneda === null || moneda === 'EUR' ? `${cifra} €` : `${cifra} ${moneda}`;
}

function mensajeSinDatos(informe: InformeProducto | null): string {
  const mira = 'Mira tú en la página el precio, cuánto tarda el envío y cómo se paga.';
  if (!informe) return `No hemos podido conectar para leer la página. ${mira}`;
  if (informe.publicidad?.includes('redirige-a-tienda') && !informe.datos) {
    return 'Esta página es un anuncio: no vende directamente, sino que te lleva a otra web para comprar. Antes de pagar, revisa también esa otra web con Defens@.';
  }
  if (informe.estadoPagina === 'bloqueada') return `Esta tienda no deja que leamos su página. ${mira}`;
  if (informe.estadoPagina === 'no_es_tienda') return 'Aquí no vemos un producto con su precio. Si vas a comprar algo concreto, abre ese producto y pega su enlace: podremos revisar también el precio y las opiniones.';
  if (informe.estadoIA === 'no_disponible') return `Hoy no podemos leer más páginas: se ha agotado el límite diario gratuito. ${mira}`;
  return `No hemos podido leer los datos de esta página. ${mira}`;
}
