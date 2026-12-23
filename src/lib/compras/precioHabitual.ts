/**
 * Precio habitual de cada tipo de producto y productos que suelen decepcionar.
 *
 * No existe una fuente de precios gratuita, oficial y sin claves, así que se usa una tabla
 * propia: por cada tipo de producto, entre qué precios se mueve normalmente uno NUEVO en
 * tiendas de España (de lo más sencillo a la gama media-alta). Son cifras orientativas y
 * anchas a propósito: sirven para ver lo que se sale mucho de lo normal, no para regatear.
 * Para el precio exacto, la app enlaza a comparadores.
 */

interface TipoProducto {
  /** «un robot aspirador» (va en «Lo normal para …»). */
  nombre: string;
  /** Sobre el texto en minúsculas y sin tildes. Gana la primera que coincida. */
  patron: RegExp;
  desde: number;
  hasta: number;
}

const TIPOS: TipoProducto[] = [
  // Electrónica
  { nombre: 'unos auriculares inalámbricos', patron: /\b(auriculares|earbuds|headphones|cascos (bluetooth|inalambricos))\b/, desde: 12, hasta: 200 },
  { nombre: 'un reloj inteligente', patron: /\b(smart ?watch|reloj inteligente|pulsera de actividad|smartband)\b/, desde: 20, hasta: 300 },
  { nombre: 'un televisor', patron: /\b(televisor|television|smart ?tv)\b/, desde: 100, hasta: 1500 },
  { nombre: 'un ordenador portátil', patron: /\b(ordenador portatil|portatil (gaming|de \d|hp|lenovo|asus|acer|dell|msi)|laptop|notebook|chromebook)\b/, desde: 200, hasta: 2000 },
  { nombre: 'una tableta', patron: /\b(tablet|tableta (android|grafica|digital))\b/, desde: 70, hasta: 800 },
  { nombre: 'un teléfono móvil', patron: /\b(smartphone|telefono movil|telefono inteligente)\b/, desde: 80, hasta: 1300 },
  { nombre: 'un proyector', patron: /\bproyector\b/, desde: 50, hasta: 800 },
  { nombre: 'un dron con cámara', patron: /\b(dron|drone)\b/, desde: 40, hasta: 1000 },
  { nombre: 'una cámara de vigilancia', patron: /\bcamara (de )?(vigilancia|seguridad|ip|wifi)\b/, desde: 18, hasta: 200 },
  { nombre: 'un altavoz', patron: /\b(altavoz|altavoces|barra de sonido|speaker|soundbar)\b/, desde: 12, hasta: 300 },
  { nombre: 'una impresora', patron: /\bimpresora\b/, desde: 45, hasta: 400 },
  { nombre: 'una batería externa', patron: /\b(bateria externa|power ?bank)\b/, desde: 10, hasta: 70 },
  { nombre: 'un amplificador de wifi', patron: /\b(repetidor|amplificador|extensor) (de )?(senal )?wi-?fi\b/, desde: 15, hasta: 90 },
  // Casa
  { nombre: 'un robot aspirador', patron: /\b(robot aspirador|aspirador robot|robot vacuum)\b/, desde: 90, hasta: 900 },
  { nombre: 'un aspirador', patron: /\b(aspirador|aspiradora|vacuum cleaner)\b/, desde: 30, hasta: 500 },
  { nombre: 'un robot de cocina', patron: /\brobot de cocina\b/, desde: 80, hasta: 900 },
  { nombre: 'una freidora de aire', patron: /\b(freidora (de aire|sin aceite)|air ?fryer)\b/, desde: 40, hasta: 250 },
  { nombre: 'una cafetera', patron: /\b(cafetera|coffee (maker|machine))\b/, desde: 20, hasta: 600 },
  { nombre: 'una batidora', patron: /\b(batidora|licuadora|blender)\b/, desde: 18, hasta: 200 },
  { nombre: 'un aire acondicionado portátil de verdad', patron: /\baire acondicionado\b(?!.{0,20}\b(mini|usb|personal)\b)(?<!\bmini aire acondicionado)/, desde: 200, hasta: 1200 },
  { nombre: 'un ventilador', patron: /\bventilador\b/, desde: 15, hasta: 150 },
  { nombre: 'un calefactor', patron: /\b(calefactor|estufa electrica|radiador electrico|heater)\b/, desde: 18, hasta: 150 },
  { nombre: 'un humidificador', patron: /\b(humidificador|difusor de aromas|humidifier)\b/, desde: 15, hasta: 120 },
  { nombre: 'un deshumidificador', patron: /\bdeshumidificador\b/, desde: 35, hasta: 350 },
  { nombre: 'una plancha de vapor', patron: /\b(plancha (de (vapor|ropa)|vertical)|vaporeta|limpiador (a|de) vapor|centro de planchado)\b/, desde: 20, hasta: 250 },
  { nombre: 'un cepillo de limpieza eléctrico', patron: /\b(cepillo (de limpieza|giratorio|electrico de limpieza)|limpiador electrico|spin scrubber|fregona (electrica|giratoria))\b/, desde: 15, hasta: 70 },
  { nombre: 'un juego de sartenes', patron: /\b(juego de sartenes|bateria de cocina|set de sartenes)\b/, desde: 25, hasta: 200 },
  { nombre: 'una sartén', patron: /\b(sarten|frying pan)\b/, desde: 10, hasta: 70 },
  { nombre: 'un juego de cuchillos', patron: /\b(juego de cuchillos|set de cuchillos|cuchillos? (de cocina|japones|de chef)|kitchen kni(fe|ves))\b/, desde: 10, hasta: 130 },
  { nombre: 'un afilador', patron: /\bafilador\b/, desde: 6, hasta: 50 },
  { nombre: 'una almohada', patron: /\b(almohada|pillow)\b/, desde: 10, hasta: 70 },
  { nombre: 'un colchón', patron: /\bcolchon\b(?!.{0,12}\b(inflable|hinchable)\b)/, desde: 80, hasta: 900 },
  { nombre: 'una manta', patron: /\b(manta|blanket)\b/, desde: 10, hasta: 90 },
  { nombre: 'un juego de sábanas o funda nórdica', patron: /\b(sabanas|funda nordica|edredon)\b/, desde: 15, hasta: 120 },
  { nombre: 'una lámpara', patron: /\b(lampara|lamp|aplique|luces solares|foco solar|farol)\b/, desde: 8, hasta: 120 },
  { nombre: 'un sofá', patron: /\b(sofa|chaise ?longue)\b/, desde: 150, hasta: 2000 },
  { nombre: 'una silla de oficina', patron: /\bsilla (de oficina|gaming|ergonomica|de escritorio)\b/, desde: 45, hasta: 400 },
  { nombre: 'una cerradura inteligente', patron: /\b(cerradura inteligente|smart lock)\b/, desde: 50, hasta: 300 },
  // Herramientas y exterior
  { nombre: 'una motosierra', patron: /\b(motosierra|chainsaw|sierra electrica)\b/, desde: 35, hasta: 400 },
  { nombre: 'un taladro', patron: /\b(taladro|atornillador|drill)\b/, desde: 25, hasta: 250 },
  { nombre: 'una hidrolimpiadora', patron: /\b(hidrolimpiadora|pressure washer)\b/, desde: 50, hasta: 500 },
  { nombre: 'un cortacésped', patron: /\b(cortacesped|desbrozadora)\b/, desde: 60, hasta: 700 },
  { nombre: 'un generador eléctrico', patron: /\b(generador (electrico|solar)|estacion de energia)\b/, desde: 100, hasta: 1500 },
  { nombre: 'una linterna', patron: /\b(linterna|flashlight)\b/, desde: 6, hasta: 70 },
  { nombre: 'una bicicleta eléctrica', patron: /\b(bicicleta electrica|e-?bike)\b/, desde: 500, hasta: 4000 },
  { nombre: 'un patinete eléctrico', patron: /\bpatinete electrico\b/, desde: 180, hasta: 1200 },
  { nombre: 'una bicicleta', patron: /\bbicicleta\b(?!.{0,12}\bestatica\b)/, desde: 100, hasta: 2500 },
  { nombre: 'una manguera', patron: /\bmanguera\b/, desde: 10, hasta: 60 },
  // Ropa, calzado y complementos
  { nombre: 'unas zapatillas', patron: /\b(zapatillas|deportivas|sneakers|running shoes)\b/, desde: 18, hasta: 200 },
  { nombre: 'unos zapatos', patron: /\b(zapatos?|botas|botines|sandalias|mocasines|shoes|boots)\b/, desde: 18, hasta: 200 },
  { nombre: 'un abrigo o una chaqueta', patron: /\b(abrigo|chaqueta|parka|plumas|cazadora|jacket|coat)\b/, desde: 25, hasta: 300 },
  { nombre: 'un jersey', patron: /\b(jersey|sudadera|cardigan|sweater|hoodie)\b/, desde: 12, hasta: 120 },
  { nombre: 'un vestido', patron: /\b(vestido|dress)\b/, desde: 15, hasta: 150 },
  { nombre: 'unos pantalones', patron: /\b(pantalon|pantalones|vaqueros|leggings|jeans|trousers)\b/, desde: 12, hasta: 120 },
  { nombre: 'una camiseta', patron: /\b(camiseta|t-?shirt)\b/, desde: 5, hasta: 45 },
  { nombre: 'un pijama', patron: /\b(pijama|pyjama)\b/, desde: 10, hasta: 60 },
  { nombre: 'un sujetador', patron: /\b(sujetador|bra)\b/, desde: 8, hasta: 60 },
  { nombre: 'un bolso', patron: /\b(bolso|handbag|bandolera)\b/, desde: 12, hasta: 200 },
  { nombre: 'una mochila', patron: /\b(mochila|backpack)\b/, desde: 12, hasta: 150 },
  { nombre: 'una maleta', patron: /\b(maleta|suitcase)\b/, desde: 25, hasta: 250 },
  { nombre: 'unas gafas de sol', patron: /\b(gafas de sol|sunglasses)\b/, desde: 8, hasta: 180 },
  { nombre: 'una faja', patron: /\b(faja|shapewear)\b/, desde: 10, hasta: 60 },
  // Belleza y salud
  { nombre: 'un producto para el pelo', patron: /\b(champu|acondicionador|mascarilla capilar|tonico capilar|tratamiento capilar|serum capilar|crecepelo|hair (spray|serum|growth|oil))\b|\b(spray|espray|serum|aceite|locion)\b.{0,25}\b(pelo|cabello|capilar)\b/, desde: 4, hasta: 30 },
  { nombre: 'una crema o un sérum', patron: /\b(crema|serum|antiarrugas|contorno de ojos|moisturizer|face cream)\b/, desde: 4, hasta: 50 },
  { nombre: 'un perfume', patron: /\b(perfume|eau de (parfum|toilette)|colonia)\b/, desde: 10, hasta: 130 },
  { nombre: 'un cepillo de dientes eléctrico', patron: /\b(cepillo de dientes electrico|cepillo electrico dental|electric toothbrush)\b/, desde: 18, hasta: 180 },
  { nombre: 'un irrigador dental', patron: /\birrigador\b/, desde: 20, hasta: 100 },
  { nombre: 'un secador de pelo', patron: /\b(secador de pelo|hair dryer)\b/, desde: 15, hasta: 150 },
  { nombre: 'una afeitadora', patron: /\b(afeitadora|cortapelos|recortadora|depiladora|trimmer|shaver)\b/, desde: 15, hasta: 250 },
  { nombre: 'un masajeador', patron: /\b(masajeador|pistola de masaje|massager|massage gun)\b/, desde: 18, hasta: 150 },
  { nombre: 'un complemento alimenticio', patron: /\b(complemento alimenticio|suplemento|capsulas|gominolas|gummies|supplement|colageno)\b/, desde: 5, hasta: 35 },
  { nombre: 'unas plantillas', patron: /\b(plantillas|insoles)\b/, desde: 5, hasta: 40 },
  // Mascotas y niños
  { nombre: 'una cama para mascotas', patron: /\bcama\b.{0,20}\b(perro|gato|mascota)s?\b/, desde: 12, hasta: 90 },
  { nombre: 'un carrito de bebé', patron: /\b(carrito|cochecito|silla de paseo)\b/, desde: 60, hasta: 900 },
];

/** Accesorios, recambios y lotes: su precio no se parece al del producto. */
const NO_COMPARABLE =
  /\b(funda (?!nordica)|carcasa|protector|recambios?|repuestos?|cable|adaptador|correa|soporte|compatible|pieza|pegatina|segunda mano|reacondicionad[oa]s?|usad[oa]s?|juguete|miniatura|decorativ[oa]|disfraz|alquiler|pack de|lote|bolsas? para|filtros?|boquilla|cepillo para|pilas|mando a distancia|infantil|muneca)\b/;

export interface ComparacionPrecio {
  nombre: string;
  desde: number;
  hasta: number;
  /** «muy-bajo»: menos de la mitad del mínimo normal. «alto»: más de vez y media del máximo. */
  nivel: 'muy-bajo' | 'bajo' | 'normal' | 'alto';
}

export function normalizarProducto(...textos: (string | null | undefined)[]): string {
  return textos
    .filter(Boolean)
    .join(' · ')
    .slice(0, 300)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/** Compara el precio con lo habitual para ese tipo de producto. null si no se puede comparar. */
export function compararPrecio(texto: string, precio: number | null, moneda: string | null): ComparacionPrecio | null {
  if (precio === null || precio <= 0) return null;
  // Euro, dólar y libra valen parecido: para rangos tan anchos no cambia el resultado.
  if (moneda !== null && !['EUR', 'USD', 'GBP'].includes(moneda.toUpperCase())) return null;
  if (!texto || NO_COMPARABLE.test(texto)) return null;
  const tipo = TIPOS.find((t) => t.patron.test(texto));
  if (!tipo) return null;
  const nivel =
    precio < tipo.desde / 2 ? 'muy-bajo' : precio < tipo.desde ? 'bajo' : precio > tipo.hasta * 1.5 ? 'alto' : 'normal';
  return { nombre: tipo.nombre, desde: tipo.desde, hasta: tipo.hasta, nivel };
}

/* ---------- Productos que suelen decepcionar ---------- */

export interface ProductoDudoso {
  id: string;
  titulo: string;
  detalle: string;
}

const DUDOSOS: (ProductoDudoso & { patron: RegExp })[] = [
  {
    id: 'crecepelo',
    patron: /\b(crecepelo|anticaida|hair (re)?growth|crecimiento (del |de |de la )?(pelo|cabello|barba|capilar)|(regenera|recupera|crece)[a-z]* .{0,15}(pelo|cabello))\b|\b\w{0,20}grow\w{0,10}\b.{0,30}\b(hair|pelo|cabello|capilar)\b/,
    titulo: 'Los productos para que crezca el pelo suelen decepcionar',
    detalle: 'Un cosmético puede mejorar el aspecto del pelo, pero no demuestra que haga crecer el que se ha perdido. Si te preocupa la caída, pregunta en la farmacia o a tu médico.',
  },
  {
    id: 'adelgazar',
    patron: /\b(adelgaza\w*|quemagrasas?|quema grasas?|perder peso|perdida de peso|weight loss|slimming|fat burner|detox|anticelulitic[oa]|reductora? de (grasa|abdomen))\b/,
    titulo: 'Los productos para adelgazar sin esfuerzo no funcionan',
    detalle: 'Ni parches, ni gotas, ni cápsulas hacen perder peso por sí solos, y algunos vendidos por internet pueden ser peligrosos. Consulta antes en la farmacia.',
  },
  {
    id: 'ahorrador-luz',
    patron: /\b(ahorrador de (luz|energia|electricidad)|ahorro de electricidad|(power|energy|electricity) saver|reduc\w+ .{0,15}factura de la luz)\b/,
    titulo: 'Los «ahorradores de luz» no funcionan',
    detalle: 'Un aparato enchufado no puede bajar la factura de la luz de una casa.',
  },
  {
    id: 'ahorrador-gasolina',
    patron: /\b(ahorrador de (gasolina|combustible)|fuel saver|ahorr\w+ (gasolina|combustible))\b/,
    titulo: 'Los «ahorradores de gasolina» no funcionan',
    detalle: 'Ningún aparato que se enchufa al coche reduce de verdad el consumo.',
  },
  {
    id: 'mini-aire',
    patron: /\b(mini aire acondicionado|aire acondicionado (mini|personal|usb)|air cooler|enfriador de aire|climatizador (portatil|personal|mini))\b/,
    titulo: 'Los mini aires acondicionados casi no enfrían',
    detalle: 'Suelen ser un ventilador pequeño con agua: refrescan a quien está justo delante, pero no una habitación.',
  },
  {
    id: 'mini-calefactor',
    patron: /\b(mini (calefactor|estufa)|(calefactor|estufa) (mini|de enchufe|portatil de enchufe)|(plug-?in|mini|portable) heater)\b/,
    titulo: 'Los mini calefactores de enchufe calientan muy poco',
    detalle: 'Solo calientan lo que tienen delante y no gastan menos que otra estufa de la misma potencia. Los de mala calidad pueden recalentar el enchufe.',
  },
  {
    id: 'audifonos',
    patron: /\b(audifonos? (para sordos|recargables?|para mayores|invisibles?|medicos?)|amplificador (de sonido|auditivo)|hearing (aid|amplifier)s?)\b/,
    titulo: 'Esto no sustituye a un audífono de verdad',
    detalle: 'Los aparatos baratos solo suben el volumen de todo y pueden ser molestos o dañar el oído. Un audífono lo adapta un profesional tras una prueba.',
  },
  {
    id: 'dolor',
    patron: /\b(juanetes?|bunion|varices|artrosis|artritis|ciatica|hongos|neuropatia|(alivi\w+|elimin\w+|quita\w*) (el |del |de )?dolor|pain relief)\b/,
    titulo: 'Promete aliviar un problema de salud',
    detalle: 'Muchos productos así se venden sin pruebas de que funcionen. Pregunta en la farmacia o a tu médico antes de gastar dinero.',
  },
  {
    id: 'glucosa',
    patron: /\b(glucosa|glucometro|blood sugar|azucar en sangre)\b.{0,40}\b(reloj|watch|anillo|sin (pinch\w+|sangre)|non-?invasive)\b|\b(reloj|smart ?watch|anillo)\b.{0,40}\b(glucosa|blood sugar|azucar en sangre)\b/,
    titulo: 'Un reloj no mide bien el azúcar en sangre',
    detalle: 'Las autoridades sanitarias avisan de que estos aparatos no son fiables. Guiarse por ellos puede ser peligroso para una persona con diabetes.',
  },
  {
    id: 'vista',
    patron: /\b(gafas (autoajustables|ajustables|autofocus|enfocables)|(adjustable|autofocus) glasses|mejora\w* la vista)\b/,
    titulo: 'Las gafas «que se ajustan solas» no sustituyen a unas graduadas',
    detalle: 'No corrigen igual que unas gafas hechas para ti. Revísate la vista en una óptica.',
  },
  {
    id: 'tele-gratis',
    patron: /\b(antena .{0,25}(todos los canales|gratis)|tv ?stick .{0,25}(gratis|sin suscripcion)|todos los canales gratis)\b/,
    titulo: 'No da canales de pago gratis',
    detalle: 'Una antena o un aparato así solo recibe los canales que ya son gratuitos.',
  },
  {
    id: 'zoom-movil',
    patron: /\b(monocular|telescopio (para|de) (el )?movil|zoom telescope)\b/,
    titulo: 'Las fotos del anuncio no suelen ser reales',
    detalle: 'Los monoculares baratos para el móvil dan una imagen mucho peor que la que enseñan.',
  },
  {
    id: 'blanqueador',
    patron: /\b(blanqueador dental|blanqueamiento dental|teeth whitening|quita ?sarro|elimina\w* (el )?sarro)\b/,
    titulo: 'Cuidado con los productos para blanquear o limpiar los dientes',
    detalle: 'Los de internet pueden dañar el esmalte o las encías, y el sarro solo lo quita bien un dentista.',
  },
];

export function productoDudoso(texto: string): ProductoDudoso | null {
  const d = texto ? DUDOSOS.find((x) => x.patron.test(texto)) : undefined;
  return d ? { id: d.id, titulo: d.titulo, detalle: d.detalle } : null;
}

/** ¿El nombre es el de un tipo de producto que conocemos? */
export function pareceProducto(texto: string): boolean {
  return TIPOS.some((t) => t.patron.test(texto)) || DUDOSOS.some((d) => d.patron.test(texto));
}

/** Precio escrito por la persona: «29,99», «1.299 €», «29.99». */
export function leerPrecio(texto: string): number | null {
  const m = texto.replace(/\s/g, '').match(/\d[\d.,]{0,12}/)?.[0];
  if (!m) return null;
  const decimales = m.match(/[.,](\d{1,2})$/)?.[1] ?? '';
  const entera = (decimales ? m.slice(0, -decimales.length - 1) : m).replace(/[.,]/g, '');
  const n = Number(`${entera || '0'}.${decimales || '0'}`);
  return Number.isFinite(n) && n > 0 && n < 1_000_000 ? n : null;
}

/** Nombre probable del producto a partir de la dirección («/products/mini-aire-acondicionado»). */
export function productoEnDireccion(enlace: string): string | null {
  try {
    const partes = new URL(enlace).pathname.split('/').filter(Boolean).reverse();
    for (const parte of partes.slice(0, 3)) {
      const palabras = decodeURIComponent(parte)
        .replace(/\.(html?|php|aspx?)$/i, '')
        .split(/[-_+ ]+/)
        .filter((p) => /^\p{L}{2,20}$/u.test(p));
      if (palabras.length >= 3) return palabras.slice(0, 8).join(' ');
    }
  } catch {
    // Dirección rara: sin nombre.
  }
  return null;
}

/* ---------- Comparar por tu cuenta ---------- */

/** Búsqueda en Google Shopping. */
export function enlaceComparar(producto: string): string {
  return `https://www.google.com/search?udm=28&hl=es&gl=es&q=${encodeURIComponent(producto.slice(0, 80))}`;
}

/** Búsqueda de la misma foto en otras webs (Google Lens). */
export function enlaceMismaFoto(imagen: string): string {
  return `https://lens.google.com/uploadbyurl?hl=es&url=${encodeURIComponent(imagen)}`;
}
