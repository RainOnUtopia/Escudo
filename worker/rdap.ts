/**
 * Fecha de alta de un dominio mediante RDAP, consultando directamente al
 * registro oficial de cada terminación (.com, .net, .shop…), tal como indica
 * la lista pública de la IANA. Si algo falla, se prueba con rdap.org.
 */

const LISTA_IANA = 'https://data.iana.org/rdap/dns.json';
const DOCE_HORAS = 12 * 60 * 60 * 1000;

let listaGuardada: { servicios: [string[], string[]][]; hora: number } | null = null;

/** Dirección del servidor RDAP oficial para una terminación, o null si no tiene. */
export async function servidorRdap(terminacion: string, pedir: typeof fetch = fetch, tiempoMs = 4000): Promise<string | null> {
  if (!listaGuardada || Date.now() - listaGuardada.hora > DOCE_HORAS) {
    try {
      const r = await pedir(LISTA_IANA, { signal: AbortSignal.timeout(tiempoMs) });
      if (r.ok) {
        const datos = (await r.json()) as { services?: [string[], string[]][] };
        if (Array.isArray(datos.services)) listaGuardada = { servicios: datos.services, hora: Date.now() };
      }
    } catch {
      // Sin lista: se usará rdap.org.
    }
  }
  const servicio = listaGuardada?.servicios.find(([terminaciones]) => terminaciones.includes(terminacion));
  const direcciones = servicio?.[1] ?? [];
  const base = direcciones.find((d) => d.startsWith('https://')) ?? null;
  return base ? (base.endsWith('/') ? base : `${base}/`) : null;
}

/**
 * Fecha de alta del dominio (ISO) o null si no se puede saber.
 * `tiempoMs` es el tiempo TOTAL para todos los intentos: la persona está esperando.
 */
export async function consultarRdap(dominio: string, pedir: typeof fetch = fetch, tiempoMs = 3500): Promise<string | null> {
  const fin = Date.now() + tiempoMs;
  const restante = () => fin - Date.now();
  const terminacion = dominio.split('.').pop()?.toLowerCase() ?? '';
  const oficial = await servidorRdap(terminacion, pedir, Math.min(1500, tiempoMs));
  const candidatos = [oficial ? `${oficial}domain/${encodeURIComponent(dominio)}` : null, `https://rdap.org/domain/${encodeURIComponent(dominio)}`]
    .filter((u): u is string => u !== null);

  for (const url of candidatos) {
    if (restante() < 300) break;
    try {
      const r = await pedir(url, {
        headers: { Accept: 'application/rdap+json, application/json' },
        redirect: 'follow',
        signal: AbortSignal.timeout(restante()),
      });
      if (!r.ok) continue;
      const datos = (await r.json()) as { events?: { eventAction?: string; eventDate?: string }[] };
      const alta = datos.events?.find((e) => e.eventAction === 'registration')?.eventDate;
      if (alta && !Number.isNaN(Date.parse(alta))) return new Date(alta).toISOString();
    } catch {
      // Se prueba la siguiente dirección.
    }
  }
  return null;
}

/** Solo para pruebas. */
export function olvidarListaRdap(): void {
  listaGuardada = null;
}
