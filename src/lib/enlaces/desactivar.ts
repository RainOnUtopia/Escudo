import { extraerEnlaces } from './extraerEnlaces';

/**
 * Desactiva los enlaces de un texto para poder enviarlo sin peligro:
 * «https://correos-envio.top/pago» → «correos-envio[.]top/pago». Así nadie puede
 * pulsarlos por error al recibir el mensaje.
 */
export function desactivarEnlaces(texto: string): string {
  let resultado = texto;
  for (const enlace of extraerEnlaces(texto)) {
    const seguro = enlace.replace(/^https?:\/\//i, '').replace(/\./g, '[.]');
    resultado = resultado.split(enlace).join(seguro);
  }
  return resultado;
}
