/**
 * Descarga los avisos de seguridad para la ciudadanía de INCIBE (canal RSS público)
 * y guarda los más recientes en dist/avisos.json. Se ejecuta al compilar; la tarea
 * programada del Worker recompila dos veces al día.
 *
 * Solo se guardan el título, la fecha y el enlace al aviso original: el texto
 * completo se lee en la web de INCIBE.
 *
 * Si la descarga falla, se publica una lista vacía y la app muestra solo la guía.
 * Uso: node --experimental-strip-types scripts/generar-avisos.ts [archivo-local]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { clasificarAviso } from '../src/lib/avisos/guias.ts';

const FUENTE = 'https://www.incibe.es/ciudadania/avisos/feed';
const ORIGEN = 'https://www.incibe.es/';
// Se guardan bastantes para poder enlazar cada guía con sus avisos de los últimos meses.
const MAXIMO = 30;

export interface Aviso {
  titulo: string;
  fecha: string;
  enlace: string;
  /** Guía de Defens@ que explica esta estafa, o null si es un tipo nuevo. */
  guia: string | null;
}

/** El texto del aviso solo se usa para proponer guías nuevas; no se publica. */
export interface AvisoCompleto extends Aviso {
  descripcion: string;
}

function decodificar(texto: string): string {
  return texto
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function campo(item: string, nombre: string): string | null {
  const m = new RegExp(`<${nombre}(?:\\s[^>]*)?>([\\s\\S]*?)</${nombre}>`, 'i').exec(item);
  return m ? decodificar(m[1]!) : null;
}

/** Extrae los avisos del RSS, validando cada campo (es contenido de terceros). */
export function leerRss(xml: string): AvisoCompleto[] {
  const avisos: AvisoCompleto[] = [];
  for (const [item] of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)) {
    const titulo = campo(item, 'title');
    const enlace = campo(item, 'link');
    const fecha = Date.parse(campo(item, 'pubDate') ?? '');
    if (!titulo || titulo.length < 10 || !enlace || !Number.isFinite(fecha)) continue;
    let url: URL;
    try {
      url = new URL(enlace, ORIGEN);
    } catch {
      continue;
    }
    // Solo enlaces a la propia web de INCIBE.
    if (url.protocol !== 'https:' || url.hostname !== 'www.incibe.es') continue;
    const limpio = titulo.slice(0, 200);
    avisos.push({
      titulo: limpio,
      fecha: new Date(fecha).toISOString(),
      enlace: url.href,
      guia: clasificarAviso(limpio),
      descripcion: (campo(item, 'description') ?? '').slice(0, 2500),
    });
  }
  return avisos.sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, MAXIMO);
}

async function descargar(): Promise<string | null> {
  const local = process.argv[2];
  if (local) return readFileSync(local, 'utf8');
  try {
    const r = await fetch(FUENTE, {
      headers: { 'User-Agent': 'DefensaBot/0.2 (+https://github.com/RainOnUtopia/Escudo)', Accept: 'application/rss+xml, application/xml' },
      signal: AbortSignal.timeout(30_000),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } catch (e) {
    console.warn(`[avisos] No se pudieron descargar los avisos de INCIBE (${(e as Error).message}).`);
    return null;
  }
}

/** Si INCIBE no responde, se reutilizan los avisos ya publicados (validados de nuevo). */
async function avisosPublicados(): Promise<Aviso[]> {
  try {
    const r = await fetch(`${process.env.URL_PRODUCCION || 'https://escudo.marlenecela94.workers.dev'}/avisos.json`, {
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok || !(r.headers.get('Content-Type') ?? '').includes('json')) return [];
    const datos = (await r.json()) as { avisos?: unknown };
    if (!Array.isArray(datos.avisos)) return [];
    return datos.avisos
      .filter(
        (a): a is Aviso =>
          typeof a?.titulo === 'string' &&
          typeof a?.enlace === 'string' &&
          a.enlace.startsWith('https://www.incibe.es/') &&
          Number.isFinite(Date.parse(a?.fecha)),
      )
      .map((a) => ({ titulo: a.titulo.slice(0, 200), fecha: a.fecha, enlace: a.enlace, guia: clasificarAviso(a.titulo) }))
      .slice(0, MAXIMO);
  } catch {
    return [];
  }
}

async function principal(): Promise<void> {
  const xml = await descargar();
  // La descripción no se publica: solo título, fecha, enlace y guía.
  let avisos: Aviso[] = (xml ? leerRss(xml) : []).map(({ titulo, fecha, enlace, guia }) => ({ titulo, fecha, enlace, guia }));
  if (avisos.length === 0 && !process.argv[2]) {
    avisos = await avisosPublicados();
    if (avisos.length > 0) console.warn(`[avisos] Se reutilizan ${avisos.length} avisos ya publicados.`);
  }
  mkdirSync('dist', { recursive: true });
  writeFileSync(
    join('dist', 'avisos.json'),
    JSON.stringify({ version: 1, generado: new Date().toISOString(), fuente: 'INCIBE', avisos }),
  );
  console.log(`[avisos] ${avisos.length} avisos de INCIBE.`);
}

if (import.meta.url === `file://${process.argv[1]}`) await principal();
