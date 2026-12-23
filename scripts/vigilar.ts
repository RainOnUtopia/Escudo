/**
 * Vigilancia diaria de la web publicada (se ejecuta en GitHub Actions, ver
 * .github/workflows/vigilancia.yml). No usa dependencias: solo fetch de Node.
 *
 * Comprueba que todo lo que debe funcionar solo, funciona:
 *   - la web responde y envía sus cabeceras de seguridad;
 *   - las claves (Safe Browsing, URLhaus, VirusTotal) y la IA están configuradas;
 *   - Google Safe Browsing responde de verdad (con su página de prueba oficial);
 *   - las listas de webs de engaño y los avisos de INCIBE se han renovado hace poco.
 *
 * Escribe en vigilancia.md un informe en lenguaje sencillo y termina con código 1
 * si hay algún problema (el flujo de GitHub abre entonces un aviso).
 */
import { writeFileSync } from 'node:fs';
import { URL_PRODUCCION } from './produccion.ts';

const WEB = URL_PRODUCCION;
const DIA_MS = 24 * 60 * 60 * 1000;

export interface Comprobacion {
  nombre: string;
  ok: boolean;
  detalle: string;
}

async function obtener(ruta: string, init?: RequestInit): Promise<Response> {
  return fetch(`${WEB}${ruta}`, { ...init, signal: AbortSignal.timeout(20_000) });
}

/** Antigüedad en días de una fecha ISO (Infinity si no es válida). */
export function diasDesde(fecha: unknown, ahora = Date.now()): number {
  const t = typeof fecha === 'string' ? Date.parse(fecha) : NaN;
  return Number.isFinite(t) ? (ahora - t) / DIA_MS : Infinity;
}

export function revisarEstado(estado: Record<string, unknown>, ahora = Date.now()): Comprobacion[] {
  const r: Comprobacion[] = [];
  for (const [clave, nombre] of [
    ['safeBrowsing', 'Clave de Google Safe Browsing'],
    ['urlhaus', 'Clave de URLhaus'],
    ['virustotal', 'Clave de VirusTotal'],
    ['ia', 'IA de Cloudflare (revisión de compras)'],
    ['actualizacionListas', 'Renovación automática de las listas (DEPLOY_HOOK_URL)'],
  ] as const) {
    r.push({ nombre, ok: estado[clave] === true, detalle: estado[clave] === true ? 'configurada' : 'falta o no funciona' });
  }
  const listas = estado.listas as { fecha?: string; entradas?: number } | null | undefined;
  const dias = diasDesde(listas?.fecha, ahora);
  r.push({
    nombre: 'Lista de webs de engaño',
    ok: Boolean(listas?.entradas && listas.entradas > 1000 && dias < 3),
    detalle: listas ? `${listas.entradas ?? 0} webs, actualizada hace ${Number.isFinite(dias) ? dias.toFixed(1) : '?'} días` : 'no publicada',
  });
  const popularidad = estado.popularidad as { fecha?: string; entradas?: number } | null | undefined;
  const diasPop = diasDesde(popularidad?.fecha, ahora);
  r.push({
    nombre: 'Lista de webs más visitadas (Tranco)',
    ok: Boolean(popularidad?.entradas && popularidad.entradas >= 90_000 && diasPop < 7),
    detalle: popularidad?.entradas
      ? `${popularidad.entradas} webs, actualizada hace ${Number.isFinite(diasPop) ? diasPop.toFixed(1) : '?'} días`
      : 'no publicada',
  });
  const inversion = estado.inversion as { fecha?: string; entradas?: number } | null | undefined;
  const diasInv = diasDesde(inversion?.fecha, ahora);
  r.push({
    nombre: 'Lista de webs de inversión advertidas (ASIC)',
    ok: Boolean(inversion?.entradas && inversion.entradas >= 500 && diasInv < 7),
    detalle: inversion?.entradas
      ? `${inversion.entradas} webs, actualizada hace ${Number.isFinite(diasInv) ? diasInv.toFixed(1) : '?'} días`
      : 'no publicada',
  });
  return r;
}

async function comprobar(): Promise<Comprobacion[]> {
  const resultados: Comprobacion[] = [];
  const intentar = async (nombre: string, f: () => Promise<Comprobacion | Comprobacion[]>) => {
    try {
      const r = await f();
      resultados.push(...(Array.isArray(r) ? r : [r]));
    } catch (e) {
      resultados.push({ nombre, ok: false, detalle: `no responde (${(e as Error).message})` });
    }
  };

  await intentar('Web', async () => {
    const r = await obtener('/');
    const csp = r.headers.get('Content-Security-Policy') ?? '';
    return { nombre: 'Web y cabeceras de seguridad', ok: r.ok && csp.includes("default-src 'self'"), detalle: `HTTP ${r.status}${csp ? ', CSP presente' : ', sin CSP'}` };
  });

  await intentar('Estado', async () => revisarEstado((await (await obtener('/api/estado')).json()) as Record<string, unknown>));

  await intentar('Safe Browsing', async () => {
    const r = await obtener('/api/comprobar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: WEB },
      // Página de prueba oficial de Google: siempre debe salir como peligrosa.
      body: JSON.stringify({ enlace: 'https://testsafebrowsing.appspot.com/s/phishing.html' }),
    });
    const datos = (await r.json()) as { safeBrowsing?: string };
    return { nombre: 'Google Safe Browsing responde', ok: datos.safeBrowsing === 'peligroso', detalle: `respuesta: ${datos.safeBrowsing ?? r.status}` };
  });

  await intentar('Archivo de Internet', async () => {
    const nombre = 'Antigüedad de webs .es (archivo de Internet)';
    // Webs .es muy antiguas: el registro .es no da su fecha, así que se mira el archivo de Internet.
    // El archivo es lento a ratos: se prueba con varias antes de dar el aviso.
    for (const web of ['https://www.rtve.es/', 'https://www.elmundo.es/', 'https://www.ugr.es/']) {
      const r = await obtener('/api/comprobar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: WEB },
        body: JSON.stringify({ enlace: web }),
      });
      const datos = (await r.json()) as { archivadaDesde?: string | null };
      if (datos.archivadaDesde) return { nombre, ok: true, detalle: `primera copia: ${datos.archivadaDesde.slice(0, 10)}` };
    }
    // ¿Es cosa nuestra o del archivo? Si tampoco responde deprisa preguntándole directamente, es suyo.
    const directo = await fetch('https://web.archive.org/cdx/search/cdx?url=rtve.es&limit=1&output=json&fl=timestamp', { signal: AbortSignal.timeout(3500) })
      .then((r) => r.ok)
      .catch(() => false);
    return directo
      ? { nombre, ok: false, detalle: 'sin respuesta del archivo' }
      : { nombre, ok: true, detalle: 'archive.org no responde ahora (servicio externo; se reintenta mañana)' };
  });

  await intentar('Avisos', async () => {
    const datos = (await (await obtener('/avisos.json')).json()) as { generado?: string; avisos?: unknown[] };
    const dias = diasDesde(datos.generado);
    const n = Array.isArray(datos.avisos) ? datos.avisos.length : 0;
    return { nombre: 'Avisos de INCIBE', ok: n > 0 && dias < 3, detalle: `${n} avisos, generados hace ${Number.isFinite(dias) ? dias.toFixed(1) : '?'} días` };
  });

  return resultados;
}

export function informe(resultados: Comprobacion[], fecha = new Date()): string {
  const fallos = resultados.filter((r) => !r.ok);
  const lineas = [
    fallos.length === 0 ? '✅ Todo funciona correctamente.' : `⚠️ Hay ${fallos.length} problema(s) en ${WEB}.`,
    '',
    '| Comprobación | Estado | Detalle |',
    '| --- | --- | --- |',
    ...resultados.map((r) => `| ${r.nombre} | ${r.ok ? '✅' : '❌'} | ${r.detalle} |`),
    '',
    `Revisión automática del ${fecha.toISOString().slice(0, 16).replace('T', ' ')} (UTC).`,
  ];
  if (fallos.length > 0) {
    lineas.push(
      '',
      '**Qué hacer**: si falla una clave, revisa en Cloudflare → Worker escudo → Configuración → Variables y secretos (apartado principal). ' +
        'Si las listas o los avisos no se renuevan, revisa los «Enlaces de implementación» y la pestaña Implementaciones. ' +
        'Este aviso se cerrará solo cuando todo vuelva a funcionar.',
    );
  }
  return lineas.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const resultados = await comprobar();
  const texto = informe(resultados);
  writeFileSync('vigilancia.md', texto);
  console.log(texto);
  process.exitCode = resultados.every((r) => r.ok) ? 0 : 1;
}
