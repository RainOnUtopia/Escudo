/**
 * Primera copia de una web en el archivo de Internet (Wayback Machine, archive.org).
 *
 * Sirve cuando el registro no dice la fecha de alta del dominio: el registro .es no
 * ofrece RDAP y su consulta automática solo está abierta a direcciones autorizadas.
 * Si una web lleva años archivada, al menos existe desde entonces; si no aparece, no se
 * deduce nada (muchas webs pequeñas y honradas no están archivadas).
 * Se usa el servicio CDX, pensado para consultas automáticas, con un tiempo máximo corto.
 */
const CDX = 'https://web.archive.org/cdx/search/cdx';
const memoria = new Map<string, { fecha: string | null; hora: number }>();
const UN_DIA = 24 * 60 * 60 * 1000;

/** «20150312093000» → ISO, o null. */
export function fechaArchivo(marca: unknown): string | null {
  if (typeof marca !== 'string' || !/^\d{14}$/.test(marca)) return null;
  const iso = `${marca.slice(0, 4)}-${marca.slice(4, 6)}-${marca.slice(6, 8)}T${marca.slice(8, 10)}:${marca.slice(10, 12)}:${marca.slice(12, 14)}Z`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}

export async function primeraCopiaArchivada(dominio: string, pedir: typeof fetch = fetch, tiempoMs = 3500): Promise<string | null> {
  const guardada = memoria.get(dominio);
  if (guardada && Date.now() - guardada.hora < UN_DIA) return guardada.fecha;
  const url = new URL(CDX);
  url.searchParams.set('url', dominio);
  url.searchParams.set('limit', '1');
  url.searchParams.set('output', 'json');
  url.searchParams.set('fl', 'timestamp');
  try {
    const r = await pedir(url.href, {
      headers: { 'User-Agent': 'DefensaBot/0.2 (+https://github.com/RainOnUtopia/Escudo)' },
      signal: AbortSignal.timeout(tiempoMs),
    });
    if (!r.ok) return null;
    const texto = (await r.text()).slice(0, 2000);
    const datos = JSON.parse(texto) as unknown;
    // Respuesta: [["timestamp"], ["20150312093000"]] o [] si no hay copias.
    const fila = Array.isArray(datos) && Array.isArray(datos[1]) ? (datos[1] as unknown[]) : null;
    const fecha = fila ? fechaArchivo(fila[0]) : null;
    if (memoria.size > 500) memoria.delete(memoria.keys().next().value!);
    memoria.set(dominio, { fecha, hora: Date.now() });
    return fecha;
  } catch {
    return null;
  }
}

/** Solo para las pruebas. */
export function olvidarArchivo(): void {
  memoria.clear();
}
