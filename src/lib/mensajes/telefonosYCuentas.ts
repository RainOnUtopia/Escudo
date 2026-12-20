/**
 * Números de teléfono y cuentas bancarias dentro de un mensaje.
 * Todo funciona en el móvil y con expresiones de tamaño acotado.
 */
import type { Senal } from '../enlaces/tipos';

/** Prefijos españoles de tarificación especial (llamar cuesta mucho dinero). */
const PREFIJOS_PAGO = ['803', '806', '807', '905'];

/**
 * Redes internacionales que no corresponden a ningún país (satélite y servicios
 * globales): se usan en fraudes de llamadas perdidas porque devolverlas es carísimo.
 */
const PREFIJOS_INTERNACIONALES_CAROS = ['881', '882', '883'];

export interface Telefono {
  /** Solo cifras, con el prefijo internacional si lo tenía (sin «+» ni «00»). */
  numero: string;
  internacional: boolean;
}

const NUMERO = /(?:\+|\b00)?\d[\d\s.()-]{6,18}\d/g;

/** Busca números de teléfono en el texto (máx. 20). */
export function extraerTelefonos(texto: string): Telefono[] {
  const encontrados: Telefono[] = [];
  for (const [crudo] of texto.slice(0, 20_000).matchAll(NUMERO)) {
    if (encontrados.length >= 20) break;
    const internacional = crudo.startsWith('+') || crudo.startsWith('00');
    let cifras = crudo.replace(/\D/g, '');
    if (cifras.startsWith('00')) cifras = cifras.slice(2);
    // Un teléfono tiene entre 9 y 15 cifras; importes, fechas y códigos no.
    if (cifras.length < 9 || cifras.length > 15) continue;
    if (/[.,]\d{2}\b/.test(crudo) && !internacional) continue; // «1.234,56» es un importe
    encontrados.push({ numero: cifras, internacional });
  }
  return encontrados;
}

export function senalesTelefono(texto: string, normalizado: string): Senal[] {
  const senales: Senal[] = [];
  const telefonos = extraerTelefonos(texto);
  const nacional = (t: Telefono) => (t.internacional && t.numero.startsWith('34') ? t.numero.slice(2) : t.numero);

  if (telefonos.some((t) => (!t.internacional || t.numero.startsWith('34')) && PREFIJOS_PAGO.some((p) => nacional(t).startsWith(p)))) {
    senales.push({
      id: 'mensaje-telefono-pago',
      gravedad: 'alta',
      titulo: 'Te piden llamar a un número de pago',
      detalle: 'Los números que empiezan por 803, 806, 807 o 905 cuestan mucho dinero por minuto. Las empresas serias no te piden llamar a ellos.',
    });
  }

  const extranjeros = telefonos.filter((t) => t.internacional && !t.numero.startsWith('34'));
  if (extranjeros.some((t) => PREFIJOS_INTERNACIONALES_CAROS.some((p) => t.numero.startsWith(p)))) {
    senales.push({
      id: 'mensaje-telefono-internacional-caro',
      gravedad: 'alta',
      titulo: 'Es un número internacional muy caro',
      detalle: 'Ese prefijo no es de ningún país: devolver la llamada puede costar mucho dinero. No llames.',
    });
  } else if (extranjeros.length > 0) {
    const llamadaPerdida = /llamada perdida|te he llamado|devuelve(me)? la llamada|llamame|llama a este numero/.test(normalizado);
    senales.push({
      id: 'mensaje-telefono-extranjero',
      gravedad: llamadaPerdida ? 'alta' : 'media',
      titulo: 'Incluye un número extranjero',
      detalle: llamadaPerdida
        ? 'Devolver llamadas perdidas de números extranjeros que no conoces puede salir muy caro. No llames.'
        : 'Si el mensaje dice ser de un banco, una empresa o un organismo español, desconfía: usarían un número español.',
    });
  }
  return senales;
}

/* ---------- Cuentas bancarias (IBAN) ---------- */

const IBAN = /\b([A-Z]{2})\s?(\d{2})((?:\s?[A-Z0-9]{4}){2,7}(?:\s?[A-Z0-9]{1,4})?)\b/g;

/** Comprueba el dígito de control de un IBAN (ISO 13616, módulo 97). */
export function ibanValido(iban: string): boolean {
  const limpio = iban.replace(/\s/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(limpio)) return false;
  const reordenado = limpio.slice(4) + limpio.slice(0, 4);
  let resto = 0;
  for (const caracter of reordenado) {
    const valor = /\d/.test(caracter) ? caracter : String(caracter.charCodeAt(0) - 55);
    for (const cifra of valor) resto = (resto * 10 + Number(cifra)) % 97;
  }
  return resto === 1;
}

/** Países de las cuentas (IBAN válidos) que aparecen en el texto. */
export function paisesIban(texto: string): string[] {
  const paises: string[] = [];
  for (const m of texto.slice(0, 20_000).toUpperCase().matchAll(IBAN)) {
    if (paises.length >= 10) break;
    if (ibanValido(m[0])) paises.push(m[1]!);
  }
  return paises;
}

export function senalesIban(texto: string): Senal[] {
  const extranjeras = paisesIban(texto).filter((p) => p !== 'ES');
  if (extranjeras.length === 0) return [];
  return [
    {
      id: 'mensaje-cuenta-extranjera',
      gravedad: 'alta',
      titulo: 'Pide pagar a una cuenta de otro país',
      detalle: `La cuenta es de ${extranjeras.join(', ')}. Los bancos, empresas y organismos españoles cobran en cuentas españolas (empiezan por ES). Si pagas, es muy difícil recuperar el dinero.`,
    },
  ];
}

/** Códigos de pago con criptomonedas («bitcoin:…», muy usados en QR falsos). */
const PAGO_CRIPTO = /\b(bitcoin|ethereum|litecoin|tron|usdt|tether|solana|dogecoin|monero):[a-z0-9]{20,}/i;

export function senalesPagoCripto(texto: string): Senal[] {
  if (!PAGO_CRIPTO.test(texto.slice(0, 5000))) return [];
  return [
    {
      id: 'mensaje-pago-cripto',
      gravedad: 'alta',
      titulo: 'Te piden pagar con criptomonedas',
      detalle: 'Un pago con criptomonedas no se puede anular ni reclamar. Ningún parquímetro, multa, tienda u organismo serio cobra así.',
    },
  ];
}
