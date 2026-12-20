/**
 * Utilidades comunes de la API: respuestas JSON, validación de peticiones y
 * un límite sencillo de peticiones por persona.
 */

const CABECERAS_API = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

export function json(datos: unknown, estado = 200, cabeceras: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(datos), { status: estado, headers: { ...CABECERAS_API, ...cabeceras } });
}

export function error(estado: number, mensaje: string, cabeceras: Record<string, string> = {}): Response {
  return json({ error: mensaje }, estado, cabeceras);
}

/**
 * Comprueba que la petición viene de la propia app y lee el cuerpo JSON con un
 * tamaño máximo. Devuelve el objeto leído o una respuesta de error.
 *
 * El navegador siempre envía la cabecera Origin en un POST con fetch(); si falta,
 * la petición viene de un script o de otra herramienta y se rechaza.
 */
export async function leerPeticionJson(request: Request, maxBytes: number): Promise<Record<string, unknown> | Response> {
  const origen = request.headers.get('Origin');
  if (!origen || origen !== new URL(request.url).origin) return error(403, 'origen no permitido');
  if (!request.headers.get('Content-Type')?.includes('application/json')) return error(415, 'se espera JSON');

  const declarado = Number(request.headers.get('Content-Length') ?? '0');
  if (declarado > maxBytes) return error(413, 'petición demasiado grande');

  // Se lee por trozos para no cargar en memoria un cuerpo enorme sin Content-Length.
  const lector = request.body?.getReader();
  if (!lector) return error(400, 'petición vacía');
  const trozos: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await lector.cancel();
      return error(413, 'petición demasiado grande');
    }
    trozos.push(value);
  }
  const bytes = new Uint8Array(total);
  let posicion = 0;
  for (const trozo of trozos) {
    bytes.set(trozo, posicion);
    posicion += trozo.byteLength;
  }

  try {
    const datos: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (typeof datos !== 'object' || datos === null || Array.isArray(datos)) throw new Error();
    return datos as Record<string, unknown>;
  } catch {
    return error(400, 'JSON no válido');
  }
}

/**
 * Límite de peticiones por dirección IP, en la memoria del Worker.
 *
 * No es exacto: Cloudflare reparte las peticiones entre muchas copias del Worker
 * y cada una lleva su cuenta. Pero frena a quien lance cientos de peticiones
 * seguidas desde un mismo sitio, que es lo que agotaría la cuota gratuita.
 * Las IP solo están en memoria durante un minuto: no se guardan ni se registran.
 */
export class LimitePeticiones {
  private readonly cuentas = new Map<string, { inicio: number; total: number }>();

  constructor(
    private readonly maximo: number,
    private readonly ventanaMs: number,
    private readonly ahora: () => number = Date.now,
  ) {}

  /** Devuelve los segundos que hay que esperar, o 0 si la petición puede pasar. */
  comprobar(clave: string): number {
    const t = this.ahora();
    if (this.cuentas.size > 10_000) this.limpiar(t);
    const cuenta = this.cuentas.get(clave);
    if (!cuenta || t - cuenta.inicio >= this.ventanaMs) {
      this.cuentas.set(clave, { inicio: t, total: 1 });
      return 0;
    }
    cuenta.total++;
    if (cuenta.total <= this.maximo) return 0;
    return Math.ceil((cuenta.inicio + this.ventanaMs - t) / 1000);
  }

  private limpiar(t: number): void {
    for (const [clave, cuenta] of this.cuentas) {
      if (t - cuenta.inicio >= this.ventanaMs) this.cuentas.delete(clave);
    }
  }
}

/** Identifica a quien pide (la IP que ve Cloudflare). */
export function claveCliente(request: Request): string {
  return request.headers.get('CF-Connecting-IP') ?? 'desconocido';
}

export async function sha256(texto: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
