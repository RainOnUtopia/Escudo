import { parse } from 'tldts';
import type { AnalisisEnlace, Comprobacion, Senal, Veredicto } from './tipos';
import {
  ACORTADORES,
  EXTENSIONES_PELIGROSAS,
  FORMULARIOS,
  HOSTING_GRATUITO,
  MARCAS,
  PARAMETROS_AFILIADOS,
  PISTAS_PAGINA_ANUNCIO,
  PALABRAS_SENSIBLES,
  TERMINACIONES_RIESGO,
  type Marca,
} from './listas';
import { esAlfabetoHabitual, nombreLegible, sinTildes } from './punycode';

/**
 * Analiza un enlace solo con reglas locales: no hace ninguna petición de red.
 * Devuelve null si el texto no es un enlace web que podamos entender.
 */
export function analizarEnlace(entrada: string): AnalisisEnlace | null {
  const url = normalizar(entrada);
  if (!url) return null;

  const senales: Senal[] = [];
  const comprobaciones: Comprobacion[] = [];
  const servidor = url.hostname.toLowerCase().replace(/\.$/, '');
  const datos = parse(servidor);
  const dominio = datos.domain ?? '';
  const terminacion = datos.publicSuffix ?? '';
  // Nombre tal como lo ve una persona («españa» en vez de «xn--espaa-rta»), sin tildes
  // para compararlo con las marcas («corréos» → «correos»).
  const legible = nombreLegible(servidor);
  const servidorComparable = sinTildes(legible ?? servidor);
  const nombreDominio = sinTildes(nombreLegible(datos.domainWithoutSuffix ?? '') ?? datos.domainWithoutSuffix ?? '');

  // 1. Dirección numérica (IP) en lugar de un nombre.
  if (datos.isIp || /^\[.*\]$/.test(url.hostname)) {
    senales.push({
      id: 'ip',
      gravedad: 'alta',
      titulo: 'Usa números en lugar de un nombre',
      detalle: 'Las webs de empresas reales tienen nombre. Una dirección hecha de números es típica de estafas.',
    });
  }

  // 2. Usuario o contraseña dentro del enlace (truco «algo@destino-real»).
  if (url.username || url.password) {
    senales.push({
      id: 'arroba',
      gravedad: 'alta',
      titulo: 'Esconde el destino real',
      detalle: 'Lo que va antes de la @ es un disfraz: el enlace lleva a la parte que va después.',
    });
  }

  // 3. Letras de otros alfabetos que imitan a las nuestras (punycode).
  // Una ñ o una tilde es normal; letras cirílicas o griegas que parecen latinas, no.
  if (servidor.split('.').some((parte) => parte.startsWith('xn--')) && (!legible || !esAlfabetoHabitual(legible))) {
    senales.push({
      id: 'alfabeto',
      gravedad: 'alta',
      titulo: 'Usa letras que imitan a otras',
      detalle: 'La dirección contiene letras de otros alfabetos que parecen normales pero no lo son.',
    });
  }

  // 4. Otros protocolos no se pueden abrir con seguridad desde un mensaje.
  if (url.protocol === 'http:') {
    senales.push({
      id: 'sin-https',
      gravedad: 'baja',
      titulo: 'La conexión no está protegida',
      detalle: 'El enlace no usa «https». Nunca escribas contraseñas ni datos de pago en una web así.',
    });
  }

  if (url.port && url.port !== '443' && url.port !== '80') {
    senales.push({
      id: 'puerto',
      gravedad: 'media',
      titulo: 'Usa una «puerta» poco habitual',
      detalle: 'El enlace incluye un número de puerto. Las webs normales no lo necesitan.',
    });
  }

  // 5. Acortadores: no se ve adónde lleva.
  if (ACORTADORES.has(dominio)) {
    senales.push({
      id: 'acortador',
      gravedad: 'media',
      titulo: 'No se ve adónde lleva',
      detalle: 'Es un enlace acortado: el destino real está oculto. Las empresas serias rara vez los usan en SMS.',
    });
  }

  // 6. Marcas: oficial, suplantada o imitada con una letra cambiada.
  const oficial = MARCAS.find((m) => m.oficiales.includes(dominio));
  if (oficial) {
    comprobaciones.push({ id: 'oficial', texto: `Es la web oficial de ${oficial.nombre}.` });
  } else if (dominio) {
    const suplantada = buscarMarcaMencionada(servidorComparable);
    const imitada = suplantada ? undefined : buscarMarcaImitada(nombreDominio);
    if (suplantada) {
      senales.push({
        id: 'suplantacion',
        gravedad: 'alta',
        titulo: `Se hace pasar por ${suplantada.nombre}`,
        detalle: `Usa su nombre, pero su web oficial es ${suplantada.oficiales[0]} y este enlace no lleva allí.`,
      });
    } else if (imitada) {
      senales.push({
        id: 'imitacion',
        gravedad: 'alta',
        titulo: `Imita el nombre de ${imitada.nombre}`,
        detalle: `Se parece mucho a ${imitada.oficiales[0]}, pero tiene alguna letra cambiada.`,
      });
    }
  }

  // 7. Formularios en línea y webs gratuitas donde cualquiera publica en segundos.
  const direccion = `${servidor}${url.pathname}`.toLowerCase();
  if (FORMULARIOS.some((f) => direccion === f || direccion.startsWith(`${f}/`) || servidor === f || servidor.endsWith(`.${f}`))) {
    senales.push({
      id: 'formulario',
      gravedad: 'media',
      titulo: 'Es un formulario que cualquiera puede crear',
      detalle: 'Ningún banco ni organismo te pedirá contraseñas, códigos o datos de tarjeta en un formulario así.',
    });
  } else if (HOSTING_GRATUITO.has(dominio) && servidor !== dominio && servidor !== `www.${dominio}`) {
    senales.push({
      id: 'web-gratuita',
      gravedad: 'baja',
      titulo: 'Está en un servicio de webs gratuitas',
      detalle: 'Cualquiera puede crear ahí una web en minutos. Las empresas grandes suelen tener su propia dirección.',
    });
  }

  // 8. Archivos que instalan programas.
  const ruta = url.pathname.toLowerCase();
  const extension = EXTENSIONES_PELIGROSAS.find((ext) => ruta.endsWith(ext));
  if (extension) {
    senales.push({
      id: 'descarga',
      gravedad: 'alta',
      titulo: 'Descarga un programa o una app',
      detalle: `El enlace baja un archivo «${extension}». Así se instalan programas que roban datos.`,
    });
  }

  // 9. Señales débiles: solo cuentan si se juntan varias.
  if (TERMINACIONES_RIESGO.has(terminacion)) {
    senales.push({
      id: 'terminacion',
      gravedad: 'baja',
      titulo: `Termina en «.${terminacion}»`,
      detalle: 'Es una terminación muy barata que se usa a menudo en webs fraudulentas.',
    });
  }

  if (!oficial && (nombreDominio.match(/-/g) ?? []).length >= 2) {
    senales.push({
      id: 'guiones',
      gravedad: 'baja',
      titulo: 'Nombre con muchos guiones',
      detalle: 'Las webs falsas suelen encadenar palabras con guiones para parecer oficiales.',
    });
  }

  const subdominios = datos.subdomain ? datos.subdomain.split('.').length : 0;
  if (subdominios >= 3 || servidor.length > 50) {
    senales.push({
      id: 'largo',
      gravedad: 'baja',
      titulo: 'Dirección muy larga',
      detalle: 'Las direcciones muy largas sirven para que no se vea bien el nombre real.',
    });
  }

  // Solo el dominio y la ruta: los parámetros (?…) suelen llevar códigos aleatorios largos
  // que pueden contener estas palabras por casualidad.
  const textoCompleto = `${servidor}${url.pathname}`.toLowerCase();
  if (!oficial && PALABRAS_SENSIBLES.some((p) => textoCompleto.includes(p))) {
    senales.push({
      id: 'palabras',
      gravedad: 'baja',
      titulo: 'Pide acciones delicadas',
      detalle: 'La dirección habla de pagos, cuentas o verificaciones, algo típico de webs que roban datos.',
    });
  }

  // 10. Embudos de publicidad: páginas de anuncio y enlaces de afiliados.
  if (!oficial) senales.push(...senalesPublicidadEnlace(url, datos.subdomain ?? '', nombreDominio));

  return {
    enlace: url.href,
    servidor,
    dominio,
    veredicto: calcularVeredicto(senales, Boolean(oficial)),
    senales: ordenar(senales),
    comprobaciones,
  };
}

/** Señales de que el enlace lleva a una página de anuncio y no a una tienda normal. */
function senalesPublicidadEnlace(url: URL, subdominio: string, nombreDominio: string): Senal[] {
  const senales: Senal[] = [];
  const parametros = [...url.searchParams.keys()].map((p) => p.toLowerCase());
  const afiliado =
    parametros.some((p) => PARAMETROS_AFILIADOS.includes(p)) ||
    ['aff', 'affiliate', 'afiliado'].includes((url.searchParams.get('utm_source') ?? '').toLowerCase());

  const trozosSub = subdominio.toLowerCase().split('.');
  const trozosDominio = nombreDominio.toLowerCase().split('-');
  const trozosRuta = url.pathname.toLowerCase().split(/[/\-_.]/).filter(Boolean);
  const ruta = url.pathname.toLowerCase();
  const pistas = [
    trozosSub.some((s) => PISTAS_PAGINA_ANUNCIO.subdominios.includes(s)),
    PISTAS_PAGINA_ANUNCIO.palabrasDominio.some((p) => trozosDominio.includes(p) || nombreDominio.includes(p)),
    PISTAS_PAGINA_ANUNCIO.palabrasRuta.some((p) => (p.includes('-') ? ruta.includes(p) : trozosRuta.includes(p))),
  ].filter(Boolean).length;

  if (pistas >= 2 || (pistas >= 1 && afiliado)) {
    senales.push({
      id: 'pagina-anuncio',
      gravedad: 'media',
      titulo: 'Parece una página de anuncio',
      detalle: 'La dirección tiene la forma de las páginas que imitan noticias o reseñas para vender un producto. Suelen exagerar o inventar.',
    });
  } else if (pistas === 1 && !afiliado) {
    senales.push({
      id: 'posible-anuncio',
      gravedad: 'baja',
      titulo: 'Podría ser una página de anuncio',
      detalle: 'El nombre de la web es típico de páginas que solo existen para vender un producto con publicidad.',
    });
  } else if (afiliado) {
    senales.push({
      id: 'enlace-afiliado',
      gravedad: 'baja',
      titulo: 'Viene de un anuncio de afiliados',
      detalle: 'El enlace lleva códigos de redes que cobran comisión por cada venta. Es habitual en la publicidad engañosa.',
    });
  }
  return senales;
}

/** Convierte lo que pega la persona en una URL válida http(s), o null. */
export function normalizar(entrada: string): URL | null {
  let texto = entrada.trim().replace(/[)\].,;:!?»"']+$/u, '');
  if (!texto || /\s/.test(texto) || texto.length > 2048) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(texto)) texto = `https://${texto}`;
  try {
    const url = new URL(texto);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (!url.hostname.includes('.') && !url.hostname.startsWith('[')) return null;
    return url;
  } catch {
    return null;
  }
}

export function calcularVeredicto(senales: Senal[], esOficial: boolean): Veredicto {
  if (senales.some((s) => s.gravedad === 'alta')) return 'rojo';
  if (esOficial) return 'verde';
  const medias = senales.filter((s) => s.gravedad === 'media').length;
  const bajas = senales.filter((s) => s.gravedad === 'baja').length;
  if (medias > 0 || bajas >= 2) return 'ambar';
  return 'verde';
}

const PESO = { alta: 0, media: 1, baja: 2 } as const;
function ordenar(senales: Senal[]): Senal[] {
  return [...senales].sort((a, b) => PESO[a.gravedad] - PESO[b.gravedad]);
}

/** ¿Aparece el nombre de una marca en el servidor sin ser su web oficial? */
function buscarMarcaMencionada(servidor: string): Marca | undefined {
  const trozos = servidor.split(/[.-]/);
  return MARCAS.find((marca) =>
    marca.claves.some((clave) =>
      // Las claves largas se buscan dentro del texto; las cortas, como palabra suelta.
      clave.length >= 8 ? servidor.includes(clave) : trozos.includes(clave),
    ),
  );
}

/** ¿El nombre del dominio es casi igual que el de una marca (una letra de diferencia)? */
function buscarMarcaImitada(nombreDominio: string): Marca | undefined {
  // Se compara el nombre entero y cada palabra separada por guiones («netfiix-pagos»).
  const piezas = [nombreDominio, ...nombreDominio.split('-')]
    .filter((pieza) => pieza.length >= 5)
    .map(quitarDisfraces);
  return MARCAS.find((marca) =>
    marca.claves.some((clave) => {
      if (clave.length < 5 || clave.includes('-')) return false;
      // Con claves cortas solo se aceptan disfraces exactos (app1e → apple), para no
      // confundir palabras normales (apply ≠ apple); con las largas, una letra de diferencia.
      return piezas.some((pieza) => pieza === clave || (clave.length >= 6 && distancia(pieza, clave) === 1));
    }),
  );
}

/** Deshace los cambios de letras más típicos: 0→o, 1→l, rn→m… */
function quitarDisfraces(texto: string): string {
  return texto
    .replace(/0/g, 'o')
    .replace(/1/g, 'l')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/rn/g, 'm')
    .replace(/vv/g, 'w');
}

/** Distancia de Levenshtein: cuántas letras hay que cambiar para pasar de a a b. */
export function distancia(a: string, b: string): number {
  const fila = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let anterior = fila[0]!;
    fila[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const guardado = fila[j]!;
      fila[j] = Math.min(fila[j]! + 1, fila[j - 1]! + 1, anterior + (a[i - 1] === b[j - 1] ? 0 : 1));
      anterior = guardado;
    }
  }
  return fila[b.length]!;
}
