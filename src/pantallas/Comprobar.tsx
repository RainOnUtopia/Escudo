import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { IconoCandado, IconoImagen, IconoPegar, IconoQr, IconoVolver } from '../componentes/Iconos';
import { leerTextoDeImagen } from '../lib/ocr/leerImagen';
import { leerQr } from '../lib/qr/leerQr';
import type { Navegar } from '../navegacion';

interface Props {
  ir: Navegar;
  textoInicial: string;
  alComprobar: (texto: string) => void;
}

/** Ejemplos inventados para ver cómo funciona la app sin arriesgar nada. */
const EJEMPLOS = [
  {
    etiqueta: 'Un SMS de paquete retenido',
    texto: 'Correos: su paquete está retenido por falta de pago de 1,99 € de tasas. Abónelo en las próximas 24 h en correos-envio-pendiente.top/pago o será devuelto.',
  },
  {
    etiqueta: 'Un WhatsApp de «Hola mamá»',
    texto: 'Hola mamá, se me ha roto el móvil y este es mi número nuevo. ¿Me puedes hacer un Bizum de 480 € urgente? Mañana te lo devuelvo.',
  },
];

export function Comprobar({ ir, textoInicial, alComprobar }: Props) {
  const [texto, setTexto] = useState(textoInicial);
  const [error, setError] = useState('');
  const [leyendo, setLeyendo] = useState<number | null>(null);
  const selectorImagen = useRef<HTMLInputElement>(null);
  const selectorQr = useRef<HTMLInputElement>(null);
  const [leyendoQr, setLeyendoQr] = useState(false);

  async function leerCaptura(evento: ChangeEvent<HTMLInputElement>) {
    const imagen = evento.target.files?.[0];
    evento.target.value = '';
    if (!imagen) return;
    setError('');
    setLeyendo(0);
    try {
      // Si la captura tiene un código QR (una multa, un cartel…), se revisa también adónde lleva.
      const [leido, qr] = await Promise.all([leerTextoDeImagen(imagen, (fraccion) => setLeyendo(fraccion)), leerQr(imagen)]);
      const todo = qr ? `${leido}\n${qr}` : leido;
      if (todo.replace(/\s/g, '').length < 10) {
        setError('No hemos podido leer texto en la imagen. Prueba con una captura más nítida o copia el mensaje.');
        return;
      }
      setTexto(todo);
      alComprobar(todo);
    } catch {
      setError('No hemos podido leer la imagen. Prueba con una captura de pantalla (no una foto) o copia el mensaje.');
    } finally {
      setLeyendo(null);
    }
  }
  async function leerCodigoQr(evento: ChangeEvent<HTMLInputElement>) {
    const imagen = evento.target.files?.[0];
    evento.target.value = '';
    if (!imagen) return;
    setError('');
    setLeyendoQr(true);
    try {
      const contenido = await leerQr(imagen);
      if (!contenido) {
        setError('No encontramos ningún código QR en la foto. Acércate un poco, que se vea entero y sin reflejos, y vuelve a probar.');
        return;
      }
      setTexto(contenido);
      alComprobar(contenido);
    } finally {
      setLeyendoQr(false);
    }
  }
  const puedePegar = typeof navigator !== 'undefined' && Boolean(navigator.clipboard?.readText);

  async function pegar() {
    setError('');
    try {
      const pegado = await navigator.clipboard.readText();
      if (pegado) setTexto(pegado);
      else setError('El portapapeles está vacío. Copia primero el mensaje o el enlace.');
    } catch {
      setError('No hemos podido pegar automáticamente. Mantén pulsado el cuadro y elige «Pegar».');
    }
  }

  function comprobar(evento: FormEvent) {
    evento.preventDefault();
    if (!texto.trim()) {
      setError('Primero pega el mensaje o el enlace que quieres comprobar.');
      return;
    }
    alComprobar(texto);
  }

  return (
    <main className="pantalla">
      <button className="boton-volver" onClick={() => ir('inicio')}>
        <IconoVolver /> Inicio
      </button>

      <h1 tabIndex={-1}>¿Qué quieres comprobar?</h1>

      <form onSubmit={comprobar} style={{ display: 'flex', flexDirection: 'column', gap: 18 }} noValidate>
        <div className="campo">
          <label htmlFor="entrada">Pega aquí el mensaje o el enlace</label>
          <textarea
            id="entrada"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Por ejemplo, un SMS que dice «Su paquete está retenido…» o el enlace de un producto que quieres comprar"
            aria-describedby={error ? 'error-entrada' : undefined}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
          />
        </div>

        {error && (
          <p id="error-entrada" className="error" role="alert">
            {error}
          </p>
        )}

        {puedePegar && (
          <button type="button" className="boton boton-secundario" onClick={pegar}>
            <IconoPegar color="var(--azul)" /> Pegar
          </button>
        )}

        <button type="submit" className="boton boton-principal" style={{ minHeight: 64, fontSize: '1.3rem' }}>
          Comprobar
        </button>
      </form>

      <section className="bloque" aria-labelledby="titulo-captura">
        <h2 id="titulo-captura" className="solo-lectores">Comprobar una captura</h2>
        <input
          ref={selectorImagen}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => void leerCaptura(e)}
        />
        <button
          type="button"
          className="boton boton-secundario"
          onClick={() => selectorImagen.current?.click()}
          disabled={leyendo !== null}
        >
          <IconoImagen color="var(--azul)" /> Comprobar una captura de pantalla
        </button>
        {leyendo !== null ? (
          <p className="cargando" role="status">
            Leyendo la captura… {leyendo > 0 ? `${Math.round(leyendo * 100)} %` : '(la primera vez tarda un poco más)'}
          </p>
        ) : (
          <p className="nota">Haz una captura del mensaje y elígela aquí. La imagen se lee en tu móvil y no se envía.</p>
        )}
      </section>

      <section className="bloque" aria-labelledby="titulo-qr">
        <h2 id="titulo-qr" className="solo-lectores">Comprobar un código QR</h2>
        <input ref={selectorQr} type="file" accept="image/*" capture="environment" hidden onChange={(e) => void leerCodigoQr(e)} />
        <button type="button" className="boton boton-secundario" onClick={() => selectorQr.current?.click()} disabled={leyendoQr}>
          <IconoQr color="var(--azul)" /> Comprobar un código QR
        </button>
        {leyendoQr ? (
          <p className="cargando" role="status">
            Buscando el código QR…
          </p>
        ) : (
          <p className="nota">
            Hazle una foto antes de abrirlo (por ejemplo, el de un parquímetro, una multa o un cartel). Te decimos adónde lleva y si es
            de fiar. Si es una pegatina encima de otro código, no lo uses.
          </p>
        )}
      </section>

      <section className="bloque" aria-labelledby="titulo-ejemplos">
        <h2 id="titulo-ejemplos" style={{ fontSize: '1.125rem' }}>¿Quieres ver cómo funciona? Prueba un ejemplo</h2>
        <div className="lista-ejemplos">
          {EJEMPLOS.map((ejemplo) => (
            <button
              key={ejemplo.etiqueta}
              type="button"
              className="enlace-guia"
              onClick={() => {
                setTexto(ejemplo.texto);
                alComprobar(ejemplo.texto);
              }}
            >
              {ejemplo.etiqueta}
            </button>
          ))}
        </div>
        <p className="nota">Son mensajes inventados para practicar.</p>
      </section>

      <div className="aviso">
        <IconoCandado color="var(--verde)" />
        <p>
          El mensaje se analiza en tu móvil y no se guarda. Solo los enlaces se envían para comprobarlos.
          No hace falta incluir tu nombre, DNI ni números de tarjeta.
        </p>
      </div>

      <button className="boton boton-peligro-borde empujar-abajo" onClick={() => ir('estafado')}>
        Me han estafado
      </button>
    </main>
  );
}
