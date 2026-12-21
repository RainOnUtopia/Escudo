/**
 * Genera las listas de webs de engaño que consulta el Worker (se ejecuta al compilar).
 *
 * Fuente: Phishing.Database (https://github.com/Phishing-Database/Phishing.Database,
 * licencia MIT), lista de dominios activos. Se descarga una vez por compilación;
 * la tarea programada del Worker pide una compilación nueva dos veces al día.
 *
 * Formato de salida (dist/listas/):
 *   - h/XX.bin: huellas SHA-256 de los nombres de servidor, truncadas a 8 bytes,
 *     ordenadas y repartidas en 256 trozos según su primer byte (XX en hexadecimal).
 *   - info.json: fecha, número de entradas y fuentes.
 * El Worker solo lee el trozo que necesita: búsqueda rápida y sin enviar nada fuera.
 *
 * Si la descarga falla o llega incompleta (menos de la mitad de entradas que la versión
 * publicada), se reutilizan las listas que ya están publicadas en la web: la app nunca
 * se queda sin protección por un fallo puntual de GitHub.
 * Uso: node --experimental-strip-types scripts/generar-listas.ts [archivo-local]
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'tldts';
import { ACORTADORES, FORMULARIOS, HOSTING_GRATUITO, MARCAS } from '../src/lib/enlaces/listas.ts';
import { URL_PRODUCCION } from './produccion.ts';

const FUENTE = process.env.FUENTE_LISTAS ?? 'https://raw.githubusercontent.com/Phishing-Database/Phishing.Database/master/phishing-domains-ACTIVE.txt';
/** Web publicada, de donde se recuperan las listas actuales si la descarga falla. */
const PRODUCCION = URL_PRODUCCION;
const SALIDA = join('dist', 'listas');
const BYTES_HUELLA = 8;

/**
 * Plataformas grandes cuyas direcciones compartidas no se pueden marcar enteras:
 * si alguien publica una estafa en Google Sites, la lista incluye «sites.google.com»,
 * pero eso marcaría todas las webs de Google Sites. Para estos dominios solo se usan
 * los nombres de usuario propios en servicios de webs gratuitas (p. ej. «estafa.github.io»).
 */
const PLATAFORMAS = new Set([
  'google.com', 'google.es', 'googleapis.com', 'googleusercontent.com', 'gstatic.com', 'youtube.com', 'goo.gl',
  'microsoft.com', 'live.com', 'office.com', 'office365.com', 'outlook.com', 'sharepoint.com', 'onedrive.com', '1drv.ms',
  'microsoftonline.com', 'azure.com', 'windows.net', 'msn.com', 'bing.com',
  'apple.com', 'icloud.com', 'amazon.com', 'amazon.es', 'amazonaws.com', 'cloudfront.net',
  'facebook.com', 'fb.com', 'instagram.com', 'whatsapp.com', 'wa.me', 'meta.com', 'messenger.com',
  'twitter.com', 'x.com', 't.co', 'linkedin.com', 'tiktok.com', 'telegram.org', 't.me', 'pinterest.com', 'reddit.com',
  'dropbox.com', 'dropboxusercontent.com', 'box.com', 'wetransfer.com', 'mega.nz',
  'adobe.com', 'acrobat.com', 'canva.com', 'notion.so', 'notion.site', 'airtable.com', 'figma.com', 'miro.com',
  'yahoo.com', 'aol.com', 'gmail.com', 'zoom.us', 'slack.com', 'discord.com', 'discord.gg',
  'cloudflare.com', 'cloudflare-ipfs.com', 'ipfs.io', 'dweb.link', 'github.com', 'githubusercontent.com', 'gitlab.com',
  'wix.com', 'squarespace.com', 'wordpress.com', 'shopify.com', 'myshopify.com', 'mailchimp.com', 'mandrillapp.com',
  'sendgrid.net', 'hubspot.com', 'salesforce.com', 'force.com', 'zendesk.com', 'freshdesk.com', 'paypal.com',
  'ebay.com', 'ebay.es', 'aliexpress.com', 'alibaba.com', 'temu.com', 'shein.com', 'wallapop.com', 'vinted.es',
  'duckdns.org', 'no-ip.com', 'ddns.net', 'my.id',
  ...HOSTING_GRATUITO,
]);

/** Dominios que nunca se marcan: oficiales de las marcas y administraciones españolas. */
const OFICIALES = new Set(MARCAS.flatMap((m) => m.oficiales));

/**
 * Webs muy visitadas en España. Si la lista externa las incluyera (por error o porque
 * alguien la manipulara), se ignoran: un falso aviso en una web así haría perder la
 * confianza en la app.
 */
const NUNCA_MARCAR = new Set([
  'elpais.com', 'elmundo.es', 'abc.es', 'lavanguardia.com', 'elperiodico.com', '20minutos.es', 'eldiario.es', 'rtve.es',
  'antena3.com', 'telecinco.es', 'lasexta.com', 'cope.es', 'cadenaser.com', 'marca.com', 'as.com', 'sport.es', 'mundodeportivo.com',
  'elconfidencial.com', 'publico.es', 'larazon.es', 'eltiempo.es', 'aemet.es', 'ara.cat', 'vilaweb.cat', '3cat.cat', 'ccma.cat',
  'idealista.com', 'fotocasa.es', 'habitaclia.com', 'milanuncios.com', 'wallapop.com', 'vinted.es', 'infojobs.net',
  'mercadona.es', 'carrefour.es', 'lidl.es', 'dia.es', 'alcampo.es', 'eroski.es', 'consum.es', 'bonpreuesclat.cat',
  'elcorteingles.es', 'mediamarkt.es', 'pccomponentes.com', 'fnac.es', 'decathlon.es', 'ikea.com', 'leroymerlin.es',
  'zara.com', 'mango.com', 'primark.com', 'hm.com', 'zalando.es', 'amazon.es', 'aliexpress.com', 'temu.com', 'shein.com',
  'telefonica.es', 'movistar.es', 'vodafone.es', 'orange.es', 'yoigo.com', 'masmovil.es', 'digimobil.es', 'o2online.es',
  'iberdrola.es', 'endesa.com', 'naturgy.es', 'repsol.es', 'totalenergies.es', 'holaluz.com',
  'renfe.com', 'adif.es', 'aena.es', 'iberia.com', 'vueling.com', 'ryanair.com', 'airbnb.es', 'booking.com', 'tmb.cat',
  'glovo.com', 'just-eat.es', 'uber.com', 'cabify.com', 'correos.es', 'seur.com', 'mrw.es', 'nacex.es', 'gls-spain.es', 'dhl.es',
  'google.com', 'google.es', 'youtube.com', 'gmail.com', 'microsoft.com', 'live.com', 'outlook.com', 'office.com', 'apple.com',
  'icloud.com', 'facebook.com', 'instagram.com', 'whatsapp.com', 'x.com', 'twitter.com', 'tiktok.com', 'linkedin.com',
  'wikipedia.org', 'netflix.com', 'spotify.com', 'paypal.com', 'bizum.es', 'revolut.com', 'n26.com', 'wise.com',
  'imagin.com', 'evobanco.com', 'bankinter.com', 'ing.es', 'openbank.es', 'bbva.es', 'caixabank.es', 'bancsabadell.com',
]);
// Una web pública puede aparecer en la lista porque la atacaron una vez; no se acusa a la administración.
const TERMINACIONES_PUBLICAS = [
  'gob.es', 'gencat.cat', 'gva.es', 'juntadeandalucia.es', 'madrid.org', 'madrid.es', 'euskadi.eus', 'xunta.gal',
  'europa.eu', 'barcelona.cat', 'bcn.cat', 'diba.cat', 'aoc.cat', 'csic.es', 'edu', 'gov', 'gob.mx', 'gouv.fr',
];

const NOMBRE_VALIDO = /^(?=.{4,253}$)([a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export function normalizar(linea: string): string | null {
  const host = linea.trim().toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
  if (!host || host.startsWith('#') || !NOMBRE_VALIDO.test(host)) return null;
  const datos = parse(host);
  if (!datos.domain || datos.isIp || !datos.isIcann) return null;
  return host;
}

/** ¿Se puede marcar este nombre sin riesgo de acusar a una web legítima? */
export function sePuedeMarcar(host: string): boolean {
  const dominio = parse(host).domain;
  if (!dominio) return false;
  if (OFICIALES.has(dominio) || NUNCA_MARCAR.has(dominio)) return false;
  // Un acortador (bit.ly…) lo usa todo el mundo: se revisa el destino, nunca el acortador entero.
  if (ACORTADORES.has(host) || ACORTADORES.has(dominio)) return false;
  if (TERMINACIONES_PUBLICAS.some((t) => host === t || host.endsWith(`.${t}`))) return false;
  if (FORMULARIOS.some((f) => host === f.split('/')[0])) return false;
  if (PLATAFORMAS.has(dominio)) {
    // En plataformas solo valen las webs de usuario de servicios gratuitos
    // («estafa.github.io» sí; «sites.google.com» o «empresa.sharepoint.com» no).
    return HOSTING_GRATUITO.has(dominio) && host !== dominio;
  }
  return true;
}

/** Con tantas webs distintas debajo, un dominio es una plataforma, no una estafa. */
const UMBRAL_PLATAFORMA = 25;

/**
 * Filtra la lista. Además de las plataformas conocidas, detecta las demás por los
 * datos: si un dominio tiene muchas webs de engaño debajo (p. ej. «godaddysites.com»),
 * se marcan esas webs, pero nunca el dominio entero.
 */
export function filtrar(lineas: Iterable<string>): { hosts: Set<string>; descartados: number } {
  const validos = new Set<string>();
  for (const linea of lineas) {
    const host = normalizar(linea);
    if (host) validos.add(host);
  }
  const debajo = new Map<string, number>();
  for (const host of validos) {
    const dominio = parse(host).domain;
    if (dominio && dominio !== host) debajo.set(dominio, (debajo.get(dominio) ?? 0) + 1);
  }
  const hosts = new Set<string>();
  let descartados = 0;
  for (const host of validos) {
    const esPlataforma = (debajo.get(host) ?? 0) >= UMBRAL_PLATAFORMA;
    if (!esPlataforma && sePuedeMarcar(host)) hosts.add(host);
    else descartados++;
  }
  return { hosts, descartados };
}

export function huella(host: string): Buffer {
  return createHash('sha256').update(host).digest().subarray(0, BYTES_HUELLA);
}

/** Reparte las huellas en 256 trozos ordenados. */
export function trocear(hosts: Iterable<string>): Buffer[] {
  const trozos: Buffer[][] = Array.from({ length: 256 }, () => []);
  for (const host of hosts) {
    const h = huella(host);
    trozos[h[0]!]!.push(h);
  }
  return trozos.map((lista) => Buffer.concat(lista.sort(Buffer.compare)));
}

async function descargar(): Promise<string | null> {
  const local = process.argv[2];
  if (local) return readFileSync(local, 'utf8');
  try {
    const r = await fetch(FUENTE, { signal: AbortSignal.timeout(60_000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } catch (e) {
    console.warn(`[listas] No se pudo descargar Phishing.Database (${(e as Error).message}).`);
    return null;
  }
}

/** Copia las listas que ya están publicadas. Devuelve false si no se puede. */
async function reutilizarPublicadas(): Promise<boolean> {
  try {
    const info = await fetch(`${PRODUCCION}/listas/info.json`, { signal: AbortSignal.timeout(20_000) });
    if (!info.ok || !(info.headers.get('Content-Type') ?? '').includes('json')) return false;
    const datos = (await info.json()) as { entradas?: number; bytesHuella?: number };
    if (!datos.entradas || datos.bytesHuella !== BYTES_HUELLA) return false;
    const trozos: Buffer[] = [];
    for (let i = 0; i < 256; i++) {
      const r = await fetch(`${PRODUCCION}/listas/h/${i.toString(16).padStart(2, '0')}.bin`, { signal: AbortSignal.timeout(20_000) });
      const bytes = Buffer.from(await r.arrayBuffer());
      if (!r.ok || bytes.length % BYTES_HUELLA !== 0 || (r.headers.get('Content-Type') ?? '').includes('html')) return false;
      trozos.push(bytes);
    }
    escribir(trozos, { ...datos, reutilizadas: true });
    console.warn(`[listas] Se reutilizan las listas publicadas (${datos.entradas} entradas).`);
    return true;
  } catch {
    return false;
  }
}

/** Número de entradas de la versión publicada, para detectar descargas incompletas. */
async function entradasPublicadas(): Promise<number> {
  try {
    const r = await fetch(`${PRODUCCION}/listas/info.json`, { signal: AbortSignal.timeout(10_000) });
    const datos = (await r.json()) as { entradas?: number };
    return typeof datos.entradas === 'number' ? datos.entradas : 0;
  } catch {
    return 0;
  }
}

function escribir(trozos: Buffer[], info: object): void {
  rmSync(SALIDA, { recursive: true, force: true });
  mkdirSync(join(SALIDA, 'h'), { recursive: true });
  trozos.forEach((trozo, i) => writeFileSync(join(SALIDA, 'h', `${i.toString(16).padStart(2, '0')}.bin`), trozo));
  writeFileSync(join(SALIDA, 'info.json'), JSON.stringify(info));
}

async function principal(): Promise<void> {
  const texto = await descargar();
  const { hosts, descartados } = filtrar(texto?.split('\n') ?? []);
  const publicadas = process.argv[2] ? 0 : await entradasPublicadas();

  // Descarga fallida o incompleta: mejor las listas de ayer que ninguna.
  if (hosts.size === 0 || hosts.size < publicadas / 2) {
    console.warn(`[listas] Descarga sospechosa (${hosts.size} entradas; publicadas: ${publicadas}).`);
    if (await reutilizarPublicadas()) return;
    if (hosts.size === 0) console.warn('[listas] Sin listas: la app funcionará con el resto de fuentes.');
  }

  escribir(trocear(hosts), {
    version: 1,
    fecha: new Date().toISOString(),
    bytesHuella: BYTES_HUELLA,
    entradas: hosts.size,
    fuentes: hosts.size > 0 ? ['Phishing.Database'] : [],
  });
  console.log(`[listas] ${hosts.size} webs de engaño (${descartados} descartadas por ser plataformas o webs oficiales).`);
}

if (import.meta.url === `file://${process.argv[1]}`) await principal();
