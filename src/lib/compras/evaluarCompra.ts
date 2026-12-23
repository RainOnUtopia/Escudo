/**
 * Reglas fijas que deciden el semáforo de una compra.
 * La IA solo aporta datos; aquí no interviene: mismas entradas, mismo resultado.
 */
import type { AnalisisEnlace, Comprobacion, Senal, Veredicto } from '../enlaces/tipos';
import type {
  DatosCompra,
  FormaPago,
  HallazgoCondiciones,
  IndicioOpiniones,
  IndicioPublicidad,
  IndicioTecnico,
  InformeCondiciones,
  InformeProducto,
} from './tipos';
import { marcaEnNombres } from './marcaPagina';
import { compararPrecio, normalizarProducto, productoDudoso, productoEnDireccion, type ComparacionPrecio } from './precioHabitual';
import { precioImposible } from './precios';
import type { Tienda } from './tiendas';

const PAGO_SEGURO: FormaPago[] = ['tarjeta', 'paypal', 'apple_pay', 'google_pay', 'contrareembolso'];
const PAGO_ARRIESGADO: FormaPago[] = ['transferencia', 'bizum', 'criptomonedas'];

const NOMBRE_PAGO: Record<FormaPago, string> = {
  tarjeta: 'tarjeta',
  paypal: 'PayPal',
  apple_pay: 'Apple Pay',
  google_pay: 'Google Pay',
  contrareembolso: 'pago al recibirlo',
  plazos: 'pago a plazos',
  transferencia: 'transferencia',
  bizum: 'Bizum',
  criptomonedas: 'criptomonedas',
};

export interface EvaluacionCompra {
  veredicto: Veredicto;
  senales: Senal[];
  comprobaciones: Comprobacion[];
  /** Frases cortas con lo que dice la página («Llega en 8 a 13 días»). */
  datosLeidos: string[];
  /** Se trató como web reputada (muy visitada y con años de historia). */
  reputada?: boolean;
  /** Precio de la página frente a lo normal para ese tipo de producto. */
  comparacion: ComparacionPrecio | null;
  /** Nombre del producto (o el que se deduce de la dirección), para buscarlo en otras tiendas. */
  productoBuscable: string | null;
}

/** Lo que sabemos de la página además de sus datos (si se pudo leer y si es publicidad). */
export interface ContextoPagina {
  estadoPagina?: InformeProducto['estadoPagina'];
  publicidad?: IndicioPublicidad[];
  tecnicas?: IndicioTecnico[];
  opiniones?: IndicioOpiniones[];
  plataforma?: InformeProducto['plataforma'];
  paginasCondiciones?: string[];
  nombresSitio?: string[];
  /** Lo encontrado en sus páginas de envíos, devoluciones y aviso legal. */
  condiciones?: InformeCondiciones | null;
  /** Lo que ha escrito la persona cuando la página no se deja leer. */
  aMano?: { producto: string | null; precio: number | null };
}

/** Contexto a partir del informe del servidor (y de las condiciones, si se leyeron). */
export function contextoDe(informe: InformeProducto | null, condiciones: InformeCondiciones | null = null): ContextoPagina {
  return {
    estadoPagina: informe?.estadoPagina,
    publicidad: informe?.publicidad,
    tecnicas: informe?.tecnicas,
    opiniones: informe?.opiniones,
    plataforma: informe?.plataforma,
    paginasCondiciones: informe?.paginasCondiciones,
    nombresSitio: informe?.nombresSitio,
    condiciones,
  };
}

const SENALES_TECNICAS: Record<IndicioTecnico, Omit<Senal, 'id'>> = {
  dropshipping: {
    gravedad: 'media',
    titulo: 'Parece una tienda de reventa',
    detalle: 'Usa herramientas de tiendas que revenden productos baratos de otros países (dropshipping). Suelen tardar, la calidad es incierta y devolverlo es difícil.',
  },
  'urgencia-automatica': {
    gravedad: 'media',
    titulo: 'Avisos de prisa automáticos',
    detalle: 'Usa programas que muestran contadores, «quedan pocas unidades» o «alguien acaba de comprar», aunque no sea verdad.',
  },
};

/** Avisos de las condiciones (los puntos a favor van en COMPROBACIONES_CONDICIONES). */
const SENALES_CONDICIONES: Partial<Record<HallazgoCondiciones, Omit<Senal, 'id'>>> = {
  'sin-devoluciones': {
    gravedad: 'alta',
    titulo: 'No aceptan devoluciones',
    detalle: 'En España tienes al menos 14 días para devolver una compra por internet. Una tienda que no lo permite no cumple la ley.',
  },
  'devolucion-corta': {
    gravedad: 'media',
    titulo: 'Menos de 14 días para devolver',
    detalle: 'La ley da 14 días como mínimo. Que den menos es mala señal.',
  },
  'solo-vale': {
    gravedad: 'media',
    titulo: 'Solo devuelven el dinero en vales',
    detalle: 'Si no te gusta, no recuperas tu dinero: solo un vale para gastar en la misma tienda.',
  },
  'cobran-devolucion': {
    gravedad: 'media',
    titulo: 'Te cobran por devolverlo',
    detalle: 'Descuentan gastos o un porcentaje del precio si lo devuelves.',
  },
  'devolucion-pagas-tu': {
    gravedad: 'baja',
    titulo: 'Pagas tú el envío de la devolución',
    detalle: 'Es legal, pero si el producto es barato, devolverlo puede no compensar.',
  },
  'devolucion-lejos': {
    gravedad: 'media',
    titulo: 'Hay que devolverlo a Asia',
    detalle: 'Enviarlo tan lejos cuesta mucho y tarda semanas.',
  },
  'video-desembalaje': {
    gravedad: 'media',
    titulo: 'Piden un vídeo abriendo el paquete para reclamar',
    detalle: 'Es un truco para rechazar casi cualquier reclamación.',
  },
  'sin-cancelacion': {
    gravedad: 'baja',
    titulo: 'No dejan cancelar el pedido',
    detalle: 'Una vez pagado, no puedes echarte atrás aunque aún no lo hayan enviado.',
  },
  'envio-desde-asia': {
    gravedad: 'baja',
    titulo: 'Se envía desde Asia',
    detalle: 'Tardará más y la calidad puede no ser la de las fotos.',
  },
  'envio-muy-largo': {
    gravedad: 'media',
    titulo: 'La entrega puede tardar más de 3 semanas',
    detalle: 'Lo dicen sus propias condiciones de envío. Es típico de productos que vienen de muy lejos.',
  },
  'preparacion-larga': {
    gravedad: 'baja',
    titulo: 'Tardan días solo en preparar el pedido',
    detalle: 'Es típico de tiendas que encargan el producto a otro proveedor cuando ya has pagado.',
  },
  plantilla: {
    gravedad: 'media',
    titulo: 'Condiciones copiadas de una plantilla',
    detalle: 'Sus textos legales tienen huecos sin rellenar. Las tiendas serias los redactan bien.',
  },
  'sin-empresa': {
    gravedad: 'media',
    titulo: 'No dicen qué empresa vende',
    detalle: 'Su aviso legal o sus condiciones no indican la empresa ni su NIF. Si hay un problema, no sabrás a quién reclamar.',
  },
  'empresa-asia': {
    gravedad: 'media',
    titulo: 'La empresa está en Asia',
    detalle: 'Reclamar o devolver algo a una empresa tan lejana es muy difícil.',
  },
  'tienda-asia': {
    gravedad: 'media',
    titulo: 'La tienda está registrada en Asia',
    detalle: 'Aunque la web esté en español, la tienda dice estar en Asia. Reclamar será difícil.',
  },
  'nif-invalido': {
    gravedad: 'alta',
    titulo: 'Su NIF no es válido',
    detalle: 'El número de identificación fiscal que muestra no existe: está mal copiado o es inventado. Las tiendas falsas lo hacen para parecer legales.',
  },
  'sin-domicilio': {
    gravedad: 'baja',
    titulo: 'No da una dirección',
    detalle: 'La ley obliga a indicar un domicilio. Sin él, es difícil reclamar.',
  },
  'sello-falso': {
    gravedad: 'alta',
    titulo: 'Muestra un sello de confianza que no tiene',
    detalle: 'Enseña el sello de Confianza Online, pero no aparece entre las empresas adheridas. Es un engaño para parecer fiable.',
  },
  'correo-gratuito': {
    gravedad: 'media',
    titulo: 'Solo dan un correo gratuito',
    detalle: 'Su contacto es una dirección tipo Gmail u Hotmail, poco habitual en una empresa seria.',
  },
};

function comprobacionesCondiciones(c: InformeCondiciones): Comprobacion[] {
  const lista: Comprobacion[] = [];
  if (c.hallazgos.includes('devolucion-ok') && c.devolucionDias !== null) {
    lista.push({ id: 'devolucion-ok', texto: `Sus condiciones permiten devolverlo en ${c.devolucionDias} días.` });
  }
  if (c.hallazgos.includes('empresa-ok')) lista.push({ id: 'empresa-ok', texto: 'Dice qué empresa vende, con un NIF válido o sus datos de registro.' });
  if (c.hallazgos.includes('envio-europa')) lista.push({ id: 'envio-europa', texto: 'Dice que envía desde España o Europa.' });
  if (c.hallazgos.includes('registro')) lista.push({ id: 'registro', texto: 'Indica su inscripción en el Registro Mercantil.' });
  if (c.hallazgos.includes('sello-ok')) lista.push({ id: 'sello-ok', texto: 'Está adherida al sello Confianza Online (lo hemos comprobado).' });
  if (c.hallazgos.includes('telefono')) lista.push({ id: 'telefono', texto: 'Da un teléfono de contacto.' });
  return lista;
}

const SENALES_PUBLICIDAD: Record<IndicioPublicidad, Omit<Senal, 'id'>> = {
  publirreportaje: {
    gravedad: 'alta',
    titulo: 'Es un anuncio disfrazado',
    detalle: 'La propia página reconoce en letra pequeña que es publicidad, aunque parezca una noticia, una reseña o una tienda normal.',
  },
  'personas-modelo': {
    gravedad: 'media',
    titulo: 'Las personas que salen son modelos',
    detalle: 'La página admite que las fotos o los testimonios no son de clientes reales.',
  },
  'testimonios-repetidos': {
    gravedad: 'media',
    titulo: 'Opiniones puestas por la propia página',
    detalle: 'Muestra muchas opiniones «verificadas» que no se pueden comprobar. Las tiendas serias usan valoraciones de otras webs.',
  },
  'promesa-milagro': {
    gravedad: 'media',
    titulo: 'Promete resultados exagerados',
    detalle: 'Usa frases como «el truco secreto» o «la verdad que no te cuentan». Es una técnica típica de anuncios engañosos.',
  },
  suscripcion: {
    gravedad: 'media',
    titulo: 'Puede incluir una suscripción',
    detalle: 'Menciona suscripciones o pruebas gratuitas: podrían cobrarte cada mes sin que te des cuenta. Lee bien antes de pagar.',
  },
  'fuera-ue': {
    gravedad: 'media',
    titulo: 'La empresa está fuera de Europa',
    detalle: 'La propia página avisa de que devolverlo o reclamar puede ser difícil.',
  },
  'descuento-exagerado': {
    gravedad: 'baja',
    titulo: 'Descuentos enormes',
    detalle: 'Rebajas del 50 % o más con precios tachados que a menudo nunca existieron.',
  },
  urgencia: {
    gravedad: 'baja',
    titulo: 'Te mete prisa',
    detalle: 'Habla de «tiempo limitado» o «últimas unidades» para que no lo pienses.',
  },
  'falso-cierre': {
    gravedad: 'media',
    titulo: 'Dice que cierra o que se jubila',
    detalle: 'Muchas tiendas falsas cuentan que cierran o que el dueño se jubila para justificar rebajas enormes. Suele ser una historia inventada.',
  },
  'precio-por-packs': {
    gravedad: 'baja',
    titulo: 'El precio que destacan es comprando varios',
    detalle: 'Enseñan lo que cuesta cada unidad si te llevas un pack. Mira el total que vas a pagar antes de aceptar.',
  },
  'redirige-a-tienda': {
    gravedad: 'baja',
    titulo: 'Te manda a comprar a otra web',
    detalle: 'Esta página no vende: es un anuncio que lleva a otra tienda. Revisa también esa otra web.',
  },
};

export function evaluarCompra(
  enlace: AnalisisEnlace,
  datos: DatosCompra | null,
  tienda: Tienda | undefined,
  contexto: ContextoPagina = {},
): EvaluacionCompra {
  // Las señales del enlace (acortadores, terminaciones raras…) también cuentan.
  const senales: Senal[] = [...enlace.senales];
  // Web oficial de una marca conocida (Decathlon, IKEA, MediaMarkt…) sin ficha de tienda propia:
  // se trata como tienda conocida, no como «desconocida».
  const oficialMarca = !tienda && enlace.comprobaciones.some((c) => c.id === 'oficial');
  const comprobaciones: Comprobacion[] = oficialMarca ? [...enlace.comprobaciones] : enlace.comprobaciones.filter((c) => c.id !== 'oficial');

  // Web muy visitada y con años de historia: no se la llama «desconocida».
  const reputada = !tienda && !oficialMarca && enlace.reputada === true;

  if (oficialMarca || reputada) {
    // Nada más que añadir: «Es la web oficial de…» o «Es una de las webs más visitadas…» ya van en la lista.
  } else if (tienda) {
    comprobaciones.unshift({ id: 'tienda-conocida', texto: `Es la web oficial de ${tienda.nombre}.` });
    if (tienda.tipo === 'mercado' || tienda.tipo === 'mixta') {
      senales.push({
        id: 'varios-vendedores',
        gravedad: 'baja',
        titulo: 'Venden muchas tiendas distintas',
        detalle: 'La calidad y el servicio dependen de cada vendedor, no de la web.',
      });
    }
  } else {
    senales.push({
      id: 'tienda-desconocida',
      gravedad: 'baja',
      titulo: 'No conocemos esta tienda',
      detalle: 'Busca opiniones de otros compradores antes de pagar.',
    });
  }

  if (datos) {
    const formas = datos.formasPago;
    const seguras = formas.filter((f) => PAGO_SEGURO.includes(f));
    const arriesgadas = formas.filter((f) => PAGO_ARRIESGADO.includes(f));
    if (arriesgadas.length > 0 && seguras.length === 0) {
      senales.push({
        id: 'pago-arriesgado',
        gravedad: 'alta',
        titulo: `Solo deja pagar por ${arriesgadas.map((f) => NOMBRE_PAGO[f]).join(' o ')}`,
        detalle: 'Si algo sale mal, es casi imposible recuperar el dinero. Las tiendas serias aceptan tarjeta.',
      });
    } else if (seguras.length > 0) {
      comprobaciones.push({ id: 'pago-seguro', texto: 'Se puede pagar con tarjeta o PayPal, que permiten reclamar.' });
    }

    if (datos.entregaDiasMax !== null && datos.entregaDiasMax > 10) {
      senales.push({
        id: 'envio-largo',
        gravedad: 'baja',
        titulo: 'El envío tarda más de 10 días',
        detalle: 'Suele venir de fuera de Europa. Devolverlo puede ser lento o costoso.',
      });
    }

    const opiniones = datos.opinionesProducto;
    if (opiniones !== null && opiniones < 10) {
      // Con 0, 1 o 2 opiniones no hay ninguna garantía: cuenta como señal seria.
      senales.push({
        id: 'pocas-opiniones',
        gravedad: opiniones <= 2 ? 'media' : 'baja',
        titulo:
          opiniones === 0
            ? 'Nadie ha opinado sobre este producto'
            : opiniones === 1
              ? 'Solo tiene 1 opinión'
              : `Solo tiene ${opiniones} opiniones`,
        detalle: 'Hay muy pocas opiniones para saber cómo es de verdad. Puede no parecerse a las fotos.',
      });
    } else if (datos.notaProducto !== null && datos.notaProducto < 3.5 && (datos.opinionesProducto ?? 0) >= 5) {
      senales.push({
        id: 'nota-producto-baja',
        gravedad: 'media',
        titulo: `Otros compradores le dan un ${formatoNota(datos.notaProducto)} de 5`,
        detalle: 'Es una nota baja: muchas personas no han quedado contentas.',
      });
    }

    if (datos.notaVendedor !== null && datos.notaVendedor < 4) {
      senales.push({
        id: 'nota-vendedor-baja',
        gravedad: 'media',
        titulo: `El vendedor tiene una nota baja (${formatoNota(datos.notaVendedor)} de 5)`,
        detalle: 'Otros compradores han tenido problemas con este vendedor.',
      });
    }
  }

  // La página dice ser de una marca conocida, pero no está en su web oficial.
  const marca = tienda ? null : marcaEnNombres(contexto.nombresSitio, enlace.dominio);
  if (marca && !senales.some((x) => x.id === 'suplantacion')) {
    // En una web muy visitada puede ser un distribuidor autorizado: se avisa sin dar rojo.
    const popular = comprobaciones.some((c) => c.id === 'popular');
    senales.push({
      id: 'marca-pagina',
      gravedad: popular ? 'media' : 'alta',
      titulo: `La página dice ser de ${marca.nombre}`,
      detalle: `Usa el nombre de ${marca.nombre}, pero su web oficial es ${marca.oficiales[0]}. Las tiendas falsas copian el nombre y el logotipo de marcas conocidas.`,
    });
  }

  // Producto caro y muy imitado a un precio imposible.
  const precio = datos?.precio ?? contexto.aMano?.precio ?? null;
  const moneda = datos?.precio != null ? datos.moneda : null;
  const nombre = datos?.producto ?? datos?.tipo ?? contexto.aMano?.producto ?? null;
  const productoBuscable = nombre ?? productoEnDireccion(enlace.destino ?? enlace.enlace);
  const imposible = precioImposible(productoBuscable, precio, moneda);
  if (imposible && precio !== null) {
    // En webs de segunda mano un precio bajo puede ser real: se avisa, pero sin dar rojo por sí solo.
    const muyBajo = precio < imposible.minimo / 2 && !esSegundaMano(enlace.dominio);
    senales.push({
      id: 'precio-imposible',
      gravedad: muyBajo ? 'alta' : 'media',
      titulo: 'Precio demasiado bueno para ser verdad',
      detalle: `Es muy raro encontrar ${imposible.producto} por menos de ${imposible.minimo} €. Suele ser una estafa o una imitación.`,
    });
  }

  // Precio frente a lo normal para ese tipo de producto, y productos que suelen decepcionar.
  const textoProducto = normalizarProducto(datos?.tipo, productoBuscable);
  const desconocida = !tienda && !oficialMarca && !reputada;
  const conTrucos = (contexto.publicidad?.length ?? 0) > 0 || (contexto.tecnicas?.length ?? 0) > 0;

  const dudoso = productoDudoso(textoProducto);
  if (dudoso) {
    // En una tienda normal solo se informa; en una página con trucos de venta cuenta como señal seria.
    senales.push({ id: 'producto-dudoso', gravedad: desconocida && conTrucos ? 'media' : 'baja', titulo: dudoso.titulo, detalle: dudoso.detalle });
  }

  const comparacion = compararPrecio(textoProducto, precio, moneda);
  if (comparacion && !imposible) {
    const normal = `Lo normal para ${comparacion.nombre} es entre ${comparacion.desde} y ${comparacion.hasta} €`;
    if (comparacion.nivel === 'muy-bajo' && !esSegundaMano(enlace.dominio)) {
      senales.push({
        id: 'precio-muy-bajo',
        gravedad: desconocida ? 'media' : 'baja',
        titulo: 'Precio mucho más bajo de lo normal',
        detalle: `${normal}. Tan barato, puede ser de muy mala calidad, no parecerse a las fotos o no llegar nunca.`,
      });
    } else if (comparacion.nivel === 'alto' && desconocida) {
      senales.push({
        id: 'precio-alto',
        gravedad: 'baja',
        titulo: 'Más caro de lo normal',
        detalle: `${normal}. Algunas webs venden a precio alto productos que en otras tiendas cuestan mucho menos.`,
      });
    } else if (!dudoso && (comparacion.nivel === 'normal' || comparacion.nivel === 'bajo')) {
      comprobaciones.push({
        id: 'precio-normal',
        texto: comparacion.nivel === 'normal' ? `Precio dentro de lo normal. ${normal}.` : `Es barato, pero no imposible. ${normal}. Mira bien las opiniones: la calidad puede ser justa.`,
      });
    }
  }

  // «Antes 74,99 €, ahora 29,99 €»: con los números delante se entiende mejor.
  const anterior = datos?.precioAnterior ?? null;
  const rebaja = anterior !== null && datos?.precio ? Math.round((1 - datos.precio / anterior) * 100) : 0;

  if (tienda?.envioLejano && (datos?.entregaDiasMax ?? null) === null) {
    senales.push({
      id: 'envio-lejano',
      gravedad: 'baja',
      titulo: 'Puede venir de muy lejos',
      detalle: 'Muchos productos de esta web se envían desde Asia. Devolverlos puede ser lento.',
    });
  }

  // Página que no hemos podido leer: no se puede dar el visto bueno sin ver el producto.
  const esPublicidad = (contexto.publicidad?.length ?? 0) > 0;
  const tiendaConRiesgo = (!tienda && !oficialMarca) || tienda?.tipo === 'mercado' || tienda?.tipo === 'mixta';
  if (!datos && !esPublicidad && tiendaConRiesgo && contexto.estadoPagina !== 'no_valida') {
    senales.push({
      id: 'sin-datos',
      gravedad: 'media',
      titulo: 'No hemos podido ver el producto',
      detalle: 'Esta web no deja que la revisemos. Sin ver opiniones, vendedor ni condiciones no podemos decir que sea fiable.',
    });
  }

  for (const indicio of contexto.tecnicas ?? []) {
    const senal = SENALES_TECNICAS[indicio];
    if (senal) senales.push({ id: `tecnica-${indicio}`, ...senal });
  }

  // Opiniones con aspecto de inventadas: se da una sola señal, con el motivo más claro.
  const opiniones = contexto.opiniones ?? [];
  if (opiniones.length > 0) {
    const motivo = opiniones.includes('mismo-dia')
      ? 'Casi todas las opiniones son del mismo día.'
      : opiniones.includes('todas-cinco')
        ? 'Todas las opiniones tienen 5 estrellas, sin ninguna queja.'
        : 'Tiene la nota perfecta con muchísimas opiniones.';
    senales.push({
      id: 'opiniones-sospechosas',
      gravedad: opiniones.length >= 2 ? 'media' : 'baja',
      titulo: 'Las opiniones parecen inventadas',
      detalle: `${motivo} Las opiniones reales siempre tienen alguna nota baja y fechas variadas. Busca opiniones de esta tienda en otras webs.`,
    });
  }

  // Condiciones de envío, devolución y quién vende.
  const condiciones = contexto.condiciones;
  if (condiciones) {
    for (const hallazgo of condiciones.hallazgos) {
      const senal = SENALES_CONDICIONES[hallazgo];
      if (!senal) continue;
      // No repetir lo que ya se dijo con los datos del producto.
      if (hallazgo === 'envio-desde-asia' && senales.some((x) => x.id === 'envio-lejano' || x.id === 'envio-largo')) continue;
      // En una web reputada, lo que no encontramos al leer sus textos legales es poco fiable
      // (páginas que no se dejan leer, datos en otra página): se avisa, pero sin alarma.
      if (reputada && DUDAS_DE_LECTURA.has(hallazgo)) {
        senales.push({ id: `condiciones-${hallazgo}`, ...senal, ...(DUDAS_REPUTADA[hallazgo] ?? {}), gravedad: 'baja' });
        continue;
      }
      senales.push({ id: `condiciones-${hallazgo}`, ...senal });
    }
    const entrega = condiciones.entregaDiasMax;
    if (entrega !== null && entrega > 10 && entrega <= 20 && (datos?.entregaDiasMax ?? null) === null) {
      senales.push({
        id: 'envio-largo',
        gravedad: 'baja',
        titulo: 'El envío tarda más de 10 días',
        detalle: 'Suele venir de fuera de Europa. Devolverlo puede ser lento o costoso.',
      });
    }
    comprobaciones.push(...comprobacionesCondiciones(condiciones));
  }

  // Tienda que no explica nada: una tienda seria dice cómo envía, cómo devolver y quién es.
  const esTiendaLeida = contexto.estadoPagina === 'leida';
  const sinPaginas = (contexto.paginasCondiciones?.length ?? 0) === 0 && contexto.plataforma !== 'shopify';
  if (!tienda && esTiendaLeida && sinPaginas) {
    senales.push({
      id: 'sin-condiciones',
      gravedad: reputada ? 'baja' : 'media',
      titulo: 'No encontramos sus condiciones',
      detalle: 'No vemos dónde explica los envíos, las devoluciones ni qué empresa vende. Búscalo antes de pagar.',
    });
  }

  for (const indicio of contexto.publicidad ?? []) {
    const senal = SENALES_PUBLICIDAD[indicio];
    if (!senal) continue;
    if (indicio === 'descuento-exagerado' && rebaja >= 50) continue; // Se dice abajo, con sus números.
    senales.push({ id: `publicidad-${indicio}`, ...senal });
  }
  if (rebaja >= 50 && anterior !== null) {
    senales.push({
      id: 'publicidad-descuento-exagerado',
      gravedad: 'baja',
      titulo: `Dicen que rebajan un ${rebaja} %`,
      detalle: `Tachan un precio de ${dinero(anterior)} €. En muchas webs ese precio nunca existió: solo sirve para que parezca una ganga.`,
    });
  }

  // Tienda desconocida: para el verde hace falta alguna garantía (plazo de devolución o empresa identificada).
  const hayGarantia = comprobaciones.some((c) => ['devolucion-ok', 'empresa-ok', 'sello-ok', 'popular'].includes(c.id));
  const yaAvisado = senales.some((x) => ['sin-condiciones', 'condiciones-sin-empresa', 'sin-datos'].includes(x.id));
  if (!tienda && !oficialMarca && !hayGarantia && !yaAvisado && veredictoCompra(senales) === 'verde') {
    senales.push({
      id: 'sin-garantias',
      gravedad: 'baja',
      titulo: 'No hemos podido confirmar sus garantías',
      detalle: 'No encontramos ni su plazo de devolución ni qué empresa está detrás.',
    });
  }

  const ordenadas = [...senales].sort((a, b) => peso(a) - peso(b));
  return {
    veredicto: reputada ? veredictoReputada(ordenadas) : veredictoCompra(ordenadas),
    senales: ordenadas,
    comprobaciones,
    datosLeidos: datos ? frasesDatos(datos) : [],
    comparacion,
    productoBuscable,
    ...(reputada ? { reputada } : {}),
  };
}

/** Hallazgos de las condiciones que suelen deberse a no poder leer bien sus textos legales. */
const DUDAS_DE_LECTURA = new Set(['sin-empresa', 'sin-domicilio', 'plantilla', 'correo-gratuito']);

/** En webs reputadas, se dice que no lo hemos encontrado, no que la tienda lo oculte. */
const DUDAS_REPUTADA: Record<string, { titulo: string; detalle: string }> = {
  'sin-empresa': {
    titulo: 'No hemos encontrado qué empresa vende',
    detalle: 'Puede que no hayamos podido leer su aviso legal. Antes de pagar, búscalo al pie de su web.',
  },
  'sin-domicilio': {
    titulo: 'No hemos encontrado su dirección',
    detalle: 'Puede que no hayamos podido leer su aviso legal. Antes de pagar, búscala al pie de su web.',
  },
};

/**
 * Web reputada (muy visitada y con años de historia): solo sale en rojo con una señal grave
 * (listas de webs peligrosas, NIF inventado, sello falso, pago solo por transferencia…).
 * Las señales leves, como «descuentos enormes», son normales en tiendas grandes.
 */
export function veredictoReputada(senales: Senal[]): Veredicto {
  if (senales.some((s) => s.gravedad === 'alta')) return 'rojo';
  if (senales.some((s) => s.gravedad === 'media' && s.id !== 'sin-datos')) return 'ambar';
  return 'verde';
}

/**
 * En una compra, varias señales moderadas juntas ya son motivo para no comprar
 * (más estricto que en los enlaces). «No hemos podido ver el producto» no suma
 * para el rojo: es falta de datos, no una prueba en contra.
 */
export function veredictoCompra(senales: Senal[]): Veredicto {
  if (senales.some((s) => s.gravedad === 'alta')) return 'rojo';
  const medias = senales.filter((s) => s.gravedad === 'media' && s.id !== 'sin-datos').length;
  const bajas = senales.filter((s) => s.gravedad === 'baja').length;
  if (medias >= 2 || (medias >= 1 && bajas >= 2)) return 'rojo';
  if (medias > 0 || bajas >= 2 || senales.some((s) => s.id === 'sin-datos')) return 'ambar';
  return 'verde';
}

const SEGUNDA_MANO = ['wallapop.com', 'vinted.es', 'vinted.com', 'milanuncios.com', 'ebay.es', 'ebay.com', 'backmarket.es', 'todocoleccion.net'];
function esSegundaMano(dominio: string): boolean {
  return SEGUNDA_MANO.includes(dominio.toLowerCase());
}

/** Convierte los datos en frases para leer en voz alta o de un vistazo. */
export function frasesDatos(d: DatosCompra): string[] {
  const frases: string[] = [];
  const moneda = d.moneda === 'EUR' || d.moneda === null ? '€' : ` ${d.moneda}`;
  if (d.producto) frases.push(`Producto: ${d.producto}`);
  if (d.precio !== null) {
    const envio =
      d.gastosEnvio === 0 ? ', envío gratis' : d.gastosEnvio !== null ? ` más ${dinero(d.gastosEnvio)}${moneda} de envío` : '';
    frases.push(`Precio: ${dinero(d.precio)}${moneda}${envio}`);
  }
  if (d.entregaDiasMax !== null) {
    frases.push(
      d.entregaDiasMin !== null && d.entregaDiasMin !== d.entregaDiasMax
        ? `Llega en ${d.entregaDiasMin} a ${d.entregaDiasMax} días`
        : `Llega en unos ${d.entregaDiasMax} días`,
    );
  }
  if (d.formasPago.length > 0) frases.push(`Se puede pagar con: ${d.formasPago.map((f) => NOMBRE_PAGO[f]).join(', ')}`);
  if (d.vendedor) {
    frases.push(d.notaVendedor !== null ? `Vendedor: ${d.vendedor} (nota ${formatoNota(d.notaVendedor)} de 5)` : `Vendedor: ${d.vendedor}`);
  }
  if (d.opinionesProducto !== null) {
    frases.push(
      d.opinionesProducto === 0
        ? 'Opiniones de este producto: ninguna'
        : `Opiniones de este producto: ${d.opinionesProducto.toLocaleString('es-ES')}` +
            (d.notaProducto !== null ? ` (nota ${formatoNota(d.notaProducto)} de 5)` : ''),
    );
  }
  if (d.devolucionDias !== null) frases.push(`Se puede devolver en ${d.devolucionDias} días`);
  return frases;
}

function peso(s: Senal): number {
  return s.gravedad === 'alta' ? 0 : s.gravedad === 'media' ? 1 : 2;
}
function formatoNota(n: number): string {
  return n.toLocaleString('es-ES', { maximumFractionDigits: 1 });
}
function dinero(n: number): string {
  return n.toLocaleString('es-ES', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
}
