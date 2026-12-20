import type { InformeProducto } from './tipos';

/** Pide al servidor que lea la página del producto. null si no hay conexión o falla. */
export async function consultarProducto(enlace: string, tiempoMaximoMs = 25000): Promise<InformeProducto | null> {
  try {
    const respuesta = await fetch('/api/producto', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enlace }),
      signal: AbortSignal.timeout(tiempoMaximoMs),
      cache: 'no-store',
    });
    if (!respuesta.ok) return null;
    const datos = (await respuesta.json()) as Partial<InformeProducto>;
    return typeof datos.estadoPagina === 'string' && typeof datos.estadoIA === 'string' && 'datos' in datos
      ? (datos as InformeProducto)
      : null;
  } catch {
    return null;
  }
}
