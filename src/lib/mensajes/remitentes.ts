/**
 * Direcciones de correo dentro del mensaje (el remitente «De: …» o un correo de contacto).
 * El dominio ya se revisa como un enlace; aquí se mira lo que eso no ve: una empresa
 * que dice escribir desde Gmail, Hotmail u Outlook.
 */
import { MARCAS } from '../enlaces/listas';
import type { Senal } from '../enlaces/tipos';

const CORREO = /([a-z0-9._%+-]{1,64})@([a-z0-9-]{1,63}(?:\.[a-z0-9-]{1,63}){1,4})/gi;
const GRATUITOS = /^(gmail|googlemail|hotmail|outlook|live|msn|yahoo|ymail|icloud|me|aol|gmx|proton|protonmail|mail|yandex|zoho|qq|163)\.[a-z.]{2,8}$/;
/** Palabras de empresa u organismo que nadie usaría en un correo personal. */
const OFICIALES = /\b(soporte|support|atencion|atencionalcliente|clientes|seguridad|security|alertas?|avisos?|notificaciones?|verificacion|facturacion|departamento|administracion|oficina|agencia|banco|bank|envios?|paqueteria|reembolsos?|devoluciones)\b/;

function sinTildes(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** Nombre que acompaña a la dirección: «De: Correos <x@…>» o «Correos <x@…>». */
function nombreVisible(texto: string, indice: number): string {
  const inicioLinea = texto.lastIndexOf('\n', indice) + 1;
  return texto.slice(Math.max(inicioLinea, indice - 80), indice).replace(/^(de|from|remitente)\s*:\s*/i, '');
}

export function senalesRemitente(texto: string): Senal[] {
  const recorte = texto.slice(0, 20_000);
  for (const m of [...recorte.matchAll(CORREO)].slice(0, 10)) {
    const usuario = sinTildes(m[1]!);
    const dominio = m[2]!.toLowerCase();
    if (!GRATUITOS.test(dominio)) continue;
    const contexto = `${sinTildes(nombreVisible(recorte, m.index))} ${usuario.replace(/[._%+-]+/g, ' ')}`;
    const palabras = contexto.split(/[^a-z0-9]+/).filter(Boolean);
    const marca = MARCAS.find((mm) => mm.claves.some((c) => c.length >= 4 && (palabras.includes(c) || (c.length >= 8 && palabras.join('').includes(c)))));
    if (marca) {
      return [
        {
          id: 'mensaje-remitente-gratuito',
          gravedad: 'alta',
          titulo: `Dice ser de ${marca.nombre}, pero escribe desde ${dominio}`,
          detalle: `${marca.nombre} usa sus propias direcciones (${marca.oficiales[0]}). Un correo de Gmail, Hotmail u Outlook lo puede crear cualquiera.`,
        },
      ];
    }
    if (OFICIALES.test(contexto)) {
      return [
        {
          id: 'mensaje-remitente-gratuito',
          gravedad: 'media',
          titulo: `Un «servicio oficial» que escribe desde ${dominio}`,
          detalle: 'Las empresas y los organismos usan sus propias direcciones. Un correo gratuito lo puede crear cualquiera.',
        },
      ];
    }
  }
  return [];
}
