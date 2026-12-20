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
  { nombre: 'ING', claves: ['ing', 'ingdirect', 'ing-direct'], oficiales: ['ing.es', 'ing.com'] },
  { nombre: 'Openbank', claves: ['openbank'], oficiales: ['openbank.es', 'openbank.com'] },
  { nombre: 'Unicaja', claves: ['unicaja', 'unicajabanco'], oficiales: ['unicajabanco.es', 'unicaja.es'] },
  { nombre: 'Ibercaja', claves: ['ibercaja'], oficiales: ['ibercaja.es', 'ibercaja.com'] },
  { nombre: 'Abanca', claves: ['abanca'], oficiales: ['abanca.com', 'abanca.es'] },
  { nombre: 'Kutxabank', claves: ['kutxabank'], oficiales: ['kutxabank.es', 'kutxabank.com'] },
  { nombre: 'Bankinter', claves: ['bankinter'], oficiales: ['bankinter.com', 'bankinter.es'] },
  { nombre: 'Cajamar', claves: ['cajamar'], oficiales: ['cajamar.es'] },
  { nombre: 'Caja Rural', claves: ['ruralvia', 'cajarural'], oficiales: ['ruralvia.com', 'cajarural.com'] },
  { nombre: 'Laboral Kutxa', claves: ['laboralkutxa'], oficiales: ['laboralkutxa.com'] },
  { nombre: 'EVO Banco', claves: ['evobanco'], oficiales: ['evobanco.com'] },
  { nombre: 'Revolut', claves: ['revolut'], oficiales: ['revolut.com'] },
  { nombre: 'Bizum', claves: ['bizum'], oficiales: ['bizum.es'] },
  { nombre: 'Wallapop', claves: ['wallapop'], oficiales: ['wallapop.com', 'wallapop.es'] },
  { nombre: 'Vinted', claves: ['vinted'], oficiales: ['vinted.es', 'vinted.com'] },
  { nombre: 'Mercadona', claves: ['mercadona'], oficiales: ['mercadona.es', 'mercadona.com'] },
  // Tiendas y marcas que más se copian en tiendas falsas (anuncios de «liquidación», «outlet»…).
  { nombre: 'Lidl', claves: ['lidl'], oficiales: ['lidl.es', 'lidl.com', 'lidl.de', 'lidl.fr', 'lidl.it', 'lidl.pt', 'lidl-shop.es'] },
  { nombre: 'Aldi', claves: ['aldi'], oficiales: ['aldi.es', 'aldi.com', 'aldi-sued.de', 'aldi-nord.de', 'aldi.fr', 'aldi.it', 'aldi.pt'] },
  { nombre: 'Carrefour', claves: ['carrefour'], oficiales: ['carrefour.es', 'carrefour.com', 'carrefour.fr'] },
  { nombre: 'El Corte Inglés', claves: ['elcorteingles', 'corteingles'], oficiales: ['elcorteingles.es', 'elcorteingles.com'] },
  { nombre: 'Decathlon', claves: ['decathlon'], oficiales: ['decathlon.es', 'decathlon.com', 'decathlon.fr'] },
  { nombre: 'MediaMarkt', claves: ['mediamarkt'], oficiales: ['mediamarkt.es', 'mediamarkt.com', 'mediamarkt.de'] },
  { nombre: 'Leroy Merlin', claves: ['leroymerlin'], oficiales: ['leroymerlin.es', 'leroymerlin.fr', 'leroymerlin.com'] },
  { nombre: 'PcComponentes', claves: ['pccomponentes'], oficiales: ['pccomponentes.com', 'pccomponentes.pt'] },
  { nombre: 'IKEA', claves: ['ikea'], oficiales: ['ikea.com', 'ikea.es'] },
  { nombre: 'Zara', claves: ['zara'], oficiales: ['zara.com', 'zara.net', 'inditex.com'] },
  { nombre: 'Primark', claves: ['primark'], oficiales: ['primark.com'] },
  { nombre: 'Nike', claves: ['nike'], oficiales: ['nike.com'] },
  { nombre: 'Adidas', claves: ['adidas'], oficiales: ['adidas.es', 'adidas.com'] },
  { nombre: 'Samsung', claves: ['samsung'], oficiales: ['samsung.com'] },
  { nombre: 'Dyson', claves: ['dyson'], oficiales: ['dyson.es', 'dyson.com'] },
  { nombre: 'Shein', claves: ['shein'], oficiales: ['shein.com', 'shein.es'] },
  { nombre: 'Temu', claves: ['temu'], oficiales: ['temu.com'] },
  { nombre: 'AliExpress', claves: ['aliexpress'], oficiales: ['aliexpress.com', 'aliexpress.es', 'aliexpress.us'] },
  { nombre: 'la Policía Nacional', claves: ['policianacional', 'policia-nacional'], oficiales: ['policia.es', 'policia.gob.es'] },
  { nombre: 'la Guardia Civil', claves: ['guardiacivil', 'guardia-civil'], oficiales: ['guardiacivil.es', 'guardiacivil.gob.es'] },
  { nombre: 'PayPal', claves: ['paypal'], oficiales: ['paypal.com', 'paypal.me'] },
  { nombre: 'Amazon', claves: ['amazon'], oficiales: ['amazon.es', 'amazon.com', 'amazon.de', 'amazon.fr', 'amazon.it', 'amazon.co.uk'] },
  { nombre: 'Netflix', claves: ['netflix'], oficiales: ['netflix.com'] },
  { nombre: 'Apple', claves: ['apple', 'appleid', 'icloud'], oficiales: ['apple.com', 'icloud.com'] },
  { nombre: 'Microsoft', claves: ['microsoft', 'outlook', 'office365'], oficiales: ['microsoft.com', 'microsoftonline.com', 'outlook.com', 'live.com', 'office.com', 'office365.com'] },
  { nombre: 'Google', claves: ['google', 'gmail'], oficiales: ['google.com', 'google.es', 'gmail.com', 'share.google', 'goo.gl', 'g.co', 'search.app'] },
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
  // Enlaces cortos de Google («Compartir» desde el buscador o Lens) y otros servicios.
  'share.google', 'goo.gl', 'g.co', 'search.app', 'tiny.one', 'shorturl.me',
]);

/**
 * Parámetros que añaden las redes de afiliados y de compra de anuncios para saber
 * qué anuncio llevó a la compra y pagar la comisión. Son legales, pero muy típicos
 * de los embudos de publicidad engañosa (falsas noticias que llevan a una tienda).
 */
export const PARAMETROS_AFILIADOS = [
  'rtkcid', 'rtkcmpid', // RedTrack
  'ev_click_id', 'ev_oid', 'ev_aid', // Everflow
  'sub1', 'sub2', 'sub3', 'sub4', 'sub5', 'aff_sub', 'aff_sub2', 'aff_id', 'affid', 'affiliate_id',
  'clickid', 'click_id', 'cmpid', 'voluumdata', 'cep', 'lptoken', 'binomid', 'hop', 'tid',
];

/** Palabras de dominios y rutas de páginas de anuncio («landing pages» y publirreportajes). */
export const PISTAS_PAGINA_ANUNCIO = {
  subdominios: ['lp', 'landing', 'promo', 'offer', 'offers', 'presell', 'trk', 'track', 'cart', 'checkout'],
  palabrasDominio: ['ratgeber', 'gadget', 'gadgets', 'insider', 'productsonline', 'niceproducts', 'topproducts', 'bestproducts', 'trendingproducts', 'dailydeals', 'superdeals', 'healthinsider', 'newsreport', 'consumerreport'],
  palabrasRuta: ['adv', 'advertorial', 'presell', 'prelander', 'lander', 'lp', 'products-order', 'order-now', 'special-offer'],
};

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
  // En catalán
  'pagament', 'compte', 'seguretat', 'lliurament', 'reemborsament',
];

/**
 * Servicios donde cualquiera crea una web gratis en segundos. Son legítimos,
 * pero las estafas los usan mucho porque no hace falta comprar un dominio.
 */
export const HOSTING_GRATUITO = new Set([
  'pages.dev', 'workers.dev', 'netlify.app', 'vercel.app', 'github.io', 'web.app', 'firebaseapp.com',
  'glitch.me', 'onrender.com', 'herokuapp.com', 'wixsite.com', 'weebly.com', 'blogspot.com',
  '000webhostapp.com', 'ngrok-free.app', 'ngrok.io', 'repl.co', 'surge.sh', 'azurewebsites.net',
  'appspot.com', 'r2.dev', 'square.site', 'webflow.io', 'framer.website', 'carrd.co', 'mystrikingly.com',
  'weeblysite.com', 'godaddysites.com', 'gitbook.io', 'duckdns.org', 'dweb.link', 'pythonanywhere.com', 'replit.app',
]);

/** Formularios en línea: sirven para encuestas, pero también para robar datos. */
export const FORMULARIOS = ['forms.gle', 'docs.google.com/forms', 'forms.office.com', 'typeform.com', 'jotform.com', 'tally.so'];
