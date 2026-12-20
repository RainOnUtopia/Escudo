import { useEffect, useState } from 'react';

/** Evento de Chrome para ofrecer la instalación (no está en los tipos de TypeScript). */
interface EventoInstalar extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const CLAVE = 'defensa:consejo-compartir-visto';

function leer(): boolean {
  try {
    return window.localStorage.getItem(CLAVE) === '1';
  } catch {
    return false;
  }
}

function instalada(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches;
}

const esAndroid = () => typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);

/**
 * En Android, invita a instalar Defens@ y explica cómo usar «Compartir»: así no hace
 * falta copiar y pegar. (En iPhone no se puede compartir a una web instalada.)
 */
export function InstalarApp() {
  const [evento, setEvento] = useState<EventoInstalar | null>(null);
  const [visto, setVisto] = useState(leer);

  useEffect(() => {
    const guardar = (e: Event) => {
      e.preventDefault();
      setEvento(e as EventoInstalar);
    };
    window.addEventListener('beforeinstallprompt', guardar);
    return () => window.removeEventListener('beforeinstallprompt', guardar);
  }, []);

  function cerrar() {
    setVisto(true);
    try {
      window.localStorage.setItem(CLAVE, '1');
    } catch {
      // Sin almacenamiento: se volverá a mostrar.
    }
  }

  async function instalar() {
    if (!evento) return;
    await evento.prompt();
    await evento.userChoice;
    setEvento(null);
  }

  if (visto || !esAndroid()) return null;

  if (instalada()) {
    return (
      <section className="bienvenida" aria-labelledby="titulo-compartir">
        <h2 id="titulo-compartir">Truco: comparte sin copiar</h2>
        <p>
          En WhatsApp, en los mensajes o en el navegador, mantén pulsado el mensaje o el enlace, pulsa <strong>Compartir</strong> y
          elige <strong>Defens@</strong>. Lo comprobamos al momento.
        </p>
        <button type="button" className="boton boton-secundario" onClick={cerrar}>
          Entendido
        </button>
      </section>
    );
  }

  if (!evento) return null;
  return (
    <section className="bienvenida" aria-labelledby="titulo-instalar">
      <h2 id="titulo-instalar">Ten Defens@ a mano</h2>
      <p>
        Instálala en tu móvil (es gratis y ocupa muy poco). Después podrás comprobar un mensaje o un enlace desde WhatsApp con
        «Compartir → Defens@», sin copiar ni pegar.
      </p>
      <button type="button" className="boton boton-principal" onClick={() => void instalar()}>
        Instalar Defens@
      </button>
      <button type="button" className="enlace-discreto" onClick={cerrar}>
        Ahora no
      </button>
    </section>
  );
}
