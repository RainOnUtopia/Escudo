/**
 * Listas que usa el motor de reglas. Están separadas del código para poder
 * actualizarlas sin tocar la lógica (más adelante se descargarán del servidor).
 */

export interface Marca {
  nombre: string;
  /** Palabras que delatan que un dominio intenta parecerse a la marca. */
  claves: string[];
  /** Dominios registrables oficiales. */
  oficiales: string[];
}

/** Marcas que más se suplantan en España. Ampliable. */
export const MARCAS: Marca[] = [
  { nombre: 'Correos', claves: ['correos'], oficiales: ['correos.es', 'correos.com'] },
  {
    nombre: 'la Agencia Tributaria',
    claves: ['agenciatributaria', 'aeat', 'hacienda'],
    oficiales: ['agenciatributaria.gob.es', 'agenciatributaria.es', 'hacienda.gob.es'],
  },
  { nombre: 'la DGT', claves: ['dgt'], oficiales: ['dgt.es', 'dgt.gob.es'] },
  {
    nombre: 'la Seguridad Social',
    claves: ['seg-social', 'segsocial', 'seguridadsocial'],
    oficiales: ['seg-social.es', 'seg-social.gob.es'],
  },
  { nombre: 'BBVA', claves: ['bbva'], oficiales: ['bbva.es', 'bbva.com'] },
  {
    nombre: 'Banco Santander',
    claves: ['santander'],
    oficiales: ['bancosantander.es', 'santander.com', 'santander.es', 'santanderconsumer.es'],
  },
  { nombre: 'CaixaBank', claves: ['caixabank', 'lacaixa'], oficiales: ['caixabank.es', 'caixabank.com'] },
  { nombre: 'Banco Sabadell', claves: ['sabadell'], oficiales: ['bancsabadell.com', 'sabadell.com'] },
  { nombre: 'Bizum', claves: ['bizum'], oficiales: ['bizum.es'] },
  { nombre: 'PayPal', claves: ['paypal'], oficiales: ['paypal.com', 'paypal.me'] },
  { nombre: 'Amazon', claves: ['amazon'], oficiales: ['amazon.es', 'amazon.com', 'amazon.de', 'amazon.fr', 'amazon.it', 'amazon.co.uk'] },
  { nombre: 'Netflix', claves: ['netflix'], oficiales: ['netflix.com'] },
  { nombre: 'Apple', claves: ['apple', 'icloud'], oficiales: ['apple.com', 'icloud.com'] },
  { nombre: 'Microsoft', claves: ['microsoft', 'outlook', 'office365'], oficiales: ['microsoft.com', 'microsoftonline.com', 'outlook.com', 'live.com', 'office.com', 'office365.com'] },
  { nombre: 'Google', claves: ['google', 'gmail'], oficiales: ['google.com', 'google.es', 'gmail.com'] },
  { nombre: 'WhatsApp', claves: ['whatsapp'], oficiales: ['whatsapp.com', 'whatsapp.net', 'wa.me'] },
  { nombre: 'Iberdrola', claves: ['iberdrola'], oficiales: ['iberdrola.es', 'iberdrola.com'] },
  { nombre: 'Endesa', claves: ['endesa'], oficiales: ['endesa.com', 'endesa.es'] },
  { nombre: 'Naturgy', claves: ['naturgy'], oficiales: ['naturgy.es', 'naturgy.com'] },
  { nombre: 'Movistar', claves: ['movistar'], oficiales: ['movistar.es', 'movistar.com'] },
  { nombre: 'Vodafone', claves: ['vodafone'], oficiales: ['vodafone.es', 'vodafone.com'] },
  { nombre: 'Orange', claves: ['orange'], oficiales: ['orange.es', 'orange.com', 'orange.fr'] },
  { nombre: 'Renfe', claves: ['renfe'], oficiales: ['renfe.com', 'renfe.es'] },
  { nombre: 'SEUR', claves: ['seur'], oficiales: ['seur.com'] },
  { nombre: 'DHL', claves: ['dhl'], oficiales: ['dhl.com', 'dhl.es', 'dhl.de'] },
  { nombre: 'MRW', claves: ['mrw'], oficiales: ['mrw.es'] },
  { nombre: 'GLS', claves: ['gls'], oficiales: ['gls-spain.es', 'gls-group.com', 'gls-group.eu'] },
];

/** Servicios que acortan enlaces y esconden el destino real. */
export const ACORTADORES = new Set([
  'bit.ly', 'tinyurl.com', 't.co', 'cutt.ly', 'is.gd', 'ow.ly', 'rebrand.ly',
  'shorturl.at', 'acortar.link', 'rb.gy', 'tiny.cc', 'shorturl.asia', 'urlz.fr',
  'bitly.com', 'goo.su', 'v.gd', 'lnkd.in', 's.id', 'qrco.de', 'linktr.ee',
]);

/** Terminaciones de dominio que se usan mucho en estafas por ser muy baratas. */
export const TERMINACIONES_RIESGO = new Set([
  'top', 'xyz', 'icu', 'buzz', 'cfd', 'sbs', 'cyou', 'rest', 'monster', 'click',
  'zip', 'mov', 'lol', 'quest', 'bond', 'cam', 'country', 'gq', 'tk', 'ml', 'cf', 'ga',
]);

/** Archivos que pueden instalar programas o apps en el dispositivo. */
export const EXTENSIONES_PELIGROSAS = ['.apk', '.exe', '.scr', '.msi', '.bat', '.cmd', '.js', '.vbs', '.jar', '.dmg', '.pkg'];

/** Palabras habituales en páginas que roban contraseñas o datos de pago. */
export const PALABRAS_SENSIBLES = [
  'login', 'signin', 'verif', 'confirm', 'actualiz', 'update', 'pago', 'pagar',
  'payment', 'factura', 'cuenta', 'account', 'seguridad', 'secure', 'banca',
  'wallet', 'desbloque', 'unlock', 'reembolso', 'refund', 'entrega', 'aduana',
];
