/**
 * Descodificación de nombres de dominio internacionales (Punycode, RFC 3492).
 * Los navegadores convierten «españa.es» en «xn--espaa-rta.es»; para saber si
 * es un nombre legítimo con ñ o acentos, o un truco con letras de otros
 * alfabetos, hay que volver a leerlo tal cual.
 */

const BASE = 36;
const T_MIN = 1;
const T_MAX = 26;
const SKEW = 38;
const DAMP = 700;

function digito(codigo: number): number {
  if (codigo >= 48 && codigo <= 57) return codigo - 22; // 0-9 → 26-35
  if (codigo >= 65 && codigo <= 90) return codigo - 65; // A-Z
  if (codigo >= 97 && codigo <= 122) return codigo - 97; // a-z
  return BASE;
}

function adaptar(delta: number, puntos: number, primera: boolean): number {
  let d = primera ? Math.floor(delta / DAMP) : delta >> 1;
  d += Math.floor(d / puntos);
  let k = 0;
  while (d > ((BASE - T_MIN) * T_MAX) >> 1) {
    d = Math.floor(d / (BASE - T_MIN));
    k += BASE;
  }
  return k + Math.floor(((BASE - T_MIN + 1) * d) / (d + SKEW));
}

/** Descodifica una etiqueta sin el prefijo «xn--». Devuelve null si no es válida. */
export function descodificarPunycode(entrada: string): string | null {
  const salida: number[] = [];
  let n = 128;
  let i = 0;
  let sesgo = 72;
  const separador = entrada.lastIndexOf('-');
  const basicos = separador > 0 ? separador : 0;

  for (let j = 0; j < basicos; j++) {
    const c = entrada.charCodeAt(j);
    if (c >= 0x80) return null;
    salida.push(c);
  }

  for (let indice = basicos > 0 ? basicos + 1 : 0; indice < entrada.length; ) {
    const anterior = i;
    let peso = 1;
    for (let k = BASE; ; k += BASE) {
      if (indice >= entrada.length) return null;
      const d = digito(entrada.charCodeAt(indice++));
      if (d >= BASE) return null;
      i += d * peso;
      if (i > 0x7fffffff) return null;
      const t = k <= sesgo ? T_MIN : k >= sesgo + T_MAX ? T_MAX : k - sesgo;
      if (d < t) break;
      peso *= BASE - t;
    }
    const total = salida.length + 1;
    sesgo = adaptar(i - anterior, total, anterior === 0);
    n += Math.floor(i / total);
    i %= total;
    if (n > 0x10ffff) return null;
    salida.splice(i, 0, n);
    i++;
  }
  try {
    return String.fromCodePoint(...salida);
  } catch {
    return null;
  }
}

/** Convierte un nombre de servidor a su forma legible («xn--espaa-rta.es» → «españa.es»). */
export function nombreLegible(servidor: string): string | null {
  const partes = servidor.split('.').map((parte) =>
    parte.startsWith('xn--') ? descodificarPunycode(parte.slice(4)) : parte,
  );
  return partes.some((p) => p === null) ? null : partes.join('.');
}

/** Letras habituales en español, catalán, gallego y euskera. */
const LATINO_HABITUAL = /^[a-z0-9.\-áéíóúàèìòùäëïöüâêîôûñçŀ·]+$/u;

/** ¿El nombre usa solo letras de nuestro alfabeto (con tildes, ñ, ç…)? */
export function esAlfabetoHabitual(nombre: string): boolean {
  return LATINO_HABITUAL.test(nombre.toLowerCase());
}

/** Quita tildes y diacríticos: «corréos» → «correos». */
export function sinTildes(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ŀ|·/g, 'l');
}
