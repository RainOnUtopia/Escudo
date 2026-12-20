import type { InformeRemoto } from './tipos';

/**
 * Pide al servidor que contraste el enlace con listas de amenazas.
 * Si no hay conexión o el servidor falla, devuelve null y la app
 * se queda con el análisis local: nunca bloquea a la persona.
 */
export async function consultarServidor(enlace: string, tiempoMaximoMs = 10000): Promise<InformeRemoto | null> {
  try {
    const respuesta = await fetch('/api/comprobar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enlace }),
      signal: AbortSignal.timeout(tiempoMaximoMs),
      cache: 'no-store',
    });
    if (!respuesta.ok) return null;
    const datos: unknown = await respuesta.json();
    return esInforme(datos) ? datos : null;
  } catch {
    return null;
  }
}

function esInforme(datos: unknown): datos is InformeRemoto {
  if (typeof datos !== 'object' || datos === null) return false;
  const d = datos as Record<string, unknown>;
  return (
    typeof d.safeBrowsing === 'string' &&
    typeof d.urlhaus === 'string' &&
    (d.dominioCreado === null || typeof d.dominioCreado === 'string') &&
    (d.destino === undefined || d.destino === null || typeof d.destino === 'string')
  );
}
