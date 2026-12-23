import { INDICIOS_OPINIONES, INDICIOS_PUBLICIDAD, type InformeProducto } from './tipos';

/** Pide al servidor que lea la página de un producto. Devuelve null si no hay conexión. */
export async function consultarProducto(enlace: string, tiempoMaximoMs = 25000): Promise<InformeProducto | null> {
  return pedir('/api/producto', { enlace }, tiempoMaximoMs);
}

async function pedir(ruta: string, cuerpo: unknown, tiempoMaximoMs: number): Promise<InformeProducto | null> {
  try {
    const respuesta = await fetch(ruta, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(tiempoMaximoMs),
      cache: 'no-store',
    });
    if (!respuesta.ok) return null;
    const datos = (await respuesta.json()) as Partial<InformeProducto>;
    if (typeof datos.estadoPagina !== 'string' || typeof datos.estadoIA !== 'string' || !('datos' in datos)) return null;
    // Solo se aceptan pistas conocidas: el texto que se muestra sale de la app, no del servidor.
    const publicidad = Array.isArray(datos.publicidad)
      ? datos.publicidad.filter((p) => INDICIOS_PUBLICIDAD.includes(p))
      : [];
    const nombresSitio = Array.isArray(datos.nombresSitio)
      ? datos.nombresSitio.filter((n): n is string => typeof n === 'string').map((n) => n.slice(0, 80)).slice(0, 4)
      : [];
    const opiniones = Array.isArray(datos.opiniones) ? datos.opiniones.filter((o) => INDICIOS_OPINIONES.includes(o)) : undefined;
    const imagen = typeof datos.imagen === 'string' && datos.imagen.startsWith('https://') && datos.imagen.length <= 1000 ? datos.imagen : null;
    return { ...(datos as InformeProducto), publicidad, nombresSitio, opiniones, imagen };
  } catch {
    return null;
  }
}
