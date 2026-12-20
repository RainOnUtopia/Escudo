import { desactivarEnlaces } from './enlaces/desactivar';

export { desactivarEnlaces };

/** Texto para pedir ayuda a una persona de confianza. */
export function textoParaConsultar(veredicto: string, mensaje: string): string {
  const recorte = desactivarEnlaces(mensaje.trim()).slice(0, 600);
  const partes = [
    `Hola, me ha llegado esto y no sé si es de fiar. Defens@ dice: «${veredicto}». ¿Lo miramos juntos antes de hacer nada?`,
  ];
  if (recorte) partes.push('', 'El mensaje (he quitado los enlaces para que no se puedan pulsar):', `«${recorte}${mensaje.length > 600 ? '…' : ''}»`);
  return partes.join('\n');
}

/** Abre el menú de compartir del móvil o, si no existe, WhatsApp para elegir a quién enviarlo. */
export async function compartirConConfianza(texto: string): Promise<void> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ text: texto });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return; // La persona cerró el menú.
    }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener,noreferrer');
}
