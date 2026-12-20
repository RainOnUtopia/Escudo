import { useEffect, useState } from 'react';
import { IconoAltavoz } from './Iconos';

/** Botón que lee un texto en voz alta con la voz del propio móvil (gratis, sin internet). */
export function Escuchar({ texto, etiqueta = 'Escuchar el resultado' }: { texto: string; etiqueta?: string }) {
  const disponible = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [hablando, setHablando] = useState(false);

  // Si la persona cambia de pantalla, se calla.
  useEffect(() => () => {
    if (disponible) window.speechSynthesis.cancel();
  }, [disponible]);

  if (!disponible) return null;

  function alternar() {
    const voz = window.speechSynthesis;
    if (hablando) {
      voz.cancel();
      setHablando(false);
      return;
    }
    const frase = new SpeechSynthesisUtterance(texto);
    frase.lang = 'es-ES';
    frase.rate = 0.9;
    frase.onend = () => setHablando(false);
    frase.onerror = () => setHablando(false);
    voz.cancel();
    voz.speak(frase);
    setHablando(true);
  }

  return (
    <button type="button" className="boton boton-secundario" onClick={alternar} aria-pressed={hablando}>
      <IconoAltavoz color="var(--azul)" /> {hablando ? 'Parar' : etiqueta}
    </button>
  );
}
