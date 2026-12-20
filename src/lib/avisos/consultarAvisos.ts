/** Avisos recientes de INCIBE, generados al compilar (dist/avisos.json). */
export interface Aviso {
  titulo: string;
  fecha: string;
  enlace: string;
}

/** Descarga los avisos. Si no hay conexión o el archivo no es válido, devuelve una lista vacía. */
export async function consultarAvisos(tiempoMaximoMs = 6000): Promise<Aviso[]> {
  try {
    const r = await fetch('/avisos.json', { signal: AbortSignal.timeout(tiempoMaximoMs), cache: 'no-cache' });
    if (!r.ok || !(r.headers.get('Content-Type') ?? '').includes('json')) return [];
    return validarAvisos(await r.json());
  } catch {
    return [];
  }
}

export function validarAvisos(datos: unknown): Aviso[] {
  const lista = (datos as { avisos?: unknown } | null)?.avisos;
  if (!Array.isArray(lista)) return [];
  return lista
    .filter(
      (a): a is Aviso =>
        typeof a === 'object' &&
        a !== null &&
        typeof (a as Aviso).titulo === 'string' &&
        typeof (a as Aviso).enlace === 'string' &&
        (a as Aviso).enlace.startsWith('https://www.incibe.es/') &&
        Number.isFinite(Date.parse((a as Aviso).fecha)),
    )
    .slice(0, 12);
}

const DIA_MS = 24 * 60 * 60 * 1000;

/** «Hoy», «Ayer», «Hace 5 días» o la fecha, para que se entienda de un vistazo. */
export function fechaRelativa(fecha: string, ahora: Date = new Date()): string {
  const dias = Math.floor((ahora.getTime() - Date.parse(fecha)) / DIA_MS);
  if (dias <= 0) return 'Hoy';
  if (dias === 1) return 'Ayer';
  if (dias < 14) return `Hace ${dias} días`;
  return new Date(fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Un aviso de las dos últimas semanas se marca como reciente. */
export function esReciente(fecha: string, ahora: Date = new Date()): boolean {
  return ahora.getTime() - Date.parse(fecha) < 14 * DIA_MS;
}
