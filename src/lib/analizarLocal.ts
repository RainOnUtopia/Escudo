/**
 * Análisis completo en el móvil (sin servidor) de lo que pega la persona: los
 * enlaces y el texto. Es lo mismo que hace la app antes de consultar al servidor;
 * se usa para medir los aciertos con la batería de mensajes.
 */
import { analizarEnlace } from './enlaces/analizarEnlace';
import { extraerEnlaces } from './enlaces/extraerEnlaces';
import type { AnalisisEnlace, Senal, Veredicto } from './enlaces/tipos';
import { analizarMensaje } from './mensajes/analizarMensaje';

const ORDEN: Record<Veredicto, number> = { rojo: 0, ambar: 1, verde: 2 };

export function analizarLocal(entrada: string): { veredicto: Veredicto; senales: Senal[] } {
  const enlaces = extraerEnlaces(entrada)
    .slice(0, 5)
    .map(analizarEnlace)
    .filter((a): a is AnalisisEnlace => a !== null);
  const mensaje = analizarMensaje(entrada);
  let veredicto = mensaje.veredicto;
  for (const e of enlaces) if (ORDEN[e.veredicto] < ORDEN[veredicto]) veredicto = e.veredicto;
  return { veredicto, senales: [...mensaje.senales, ...enlaces.flatMap((e) => e.senales)] };
}
