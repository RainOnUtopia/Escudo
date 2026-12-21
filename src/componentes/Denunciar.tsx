import { desactivarEnlaces } from '../lib/enlaces/desactivar';

interface Props {
  /** Dirección de la web peligrosa (si la hay). */
  enlace?: string;
  /** Lo que recibió la persona (SMS, correo…), para describir el caso. */
  texto: string;
}

const MAX_TEXTO = 1500;

/**
 * Cuando algo sale en rojo: avisar a quien puede cerrarlo o bloquearlo.
 * Nada se envía solo: cada botón abre el formulario o el correo y la persona decide.
 */
export function Denunciar({ enlace, texto }: Props) {
  const recibido = desactivarEnlaces(texto.slice(0, MAX_TEXTO)).trim();
  const cuerpo = [
    'Hola:',
    '',
    'Os informo de un posible fraude que he recibido.',
    enlace ? `Dirección: ${desactivarEnlaces(enlace)}` : '',
    recibido ? `\nMensaje recibido:\n${recibido}` : '',
    '',
    '(Revisado con Defens@. Los enlaces van desactivados con [.] para que nadie los abra por error.)',
  ]
    .filter((l) => l !== '')
    .join('\n');
  const correo = `mailto:incidencias@incibe-cert.es?subject=${encodeURIComponent('Reporte de fraude')}&body=${encodeURIComponent(cuerpo)}`;
  const google = enlace ? `https://safebrowsing.google.com/safebrowsing/report_phish/?hl=es&url=${encodeURIComponent(enlace)}` : null;

  return (
    <section className="bloque" aria-labelledby="titulo-denunciar">
      <h2 id="titulo-denunciar">Avisa para proteger a otras personas</h2>
      <p>Es opcional y no hace falta que hayas caído en el engaño. Así pueden cerrarlo o bloquearlo antes.</p>
      <div className="lista-ejemplos">
        {google && (
          <a className="enlace-guia" href={google} target="_blank" rel="noopener noreferrer">
            Avisar a Google para que la bloquee
          </a>
        )}
        <a className="enlace-guia" href={correo}>
          Avisar a INCIBE por correo
        </a>
      </div>
      <p className="nota">
        Se abre el formulario de Google o tu correo con todo preparado; no se envía nada hasta que tú lo decidas. Si has perdido
        dinero, pulsa «Ya he pulsado o he dado mis datos» o llama gratis al 017.
      </p>
    </section>
  );
}
