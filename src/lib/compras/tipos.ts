/**
 * Tipos compartidos entre la app y el servidor (/api/producto).
 * Este archivo solo contiene tipos: no importa nada del navegador ni del Worker.
 */

/** Formas de pago que la app sabe reconocer. */
export type FormaPago =
  | 'tarjeta'
  | 'paypal'
  | 'apple_pay'
  | 'google_pay'
  | 'contrareembolso'
  | 'plazos'
  | 'transferencia'
  | 'bizum'
  | 'criptomonedas';

export const FORMAS_PAGO: readonly FormaPago[] = [
  'tarjeta',
  'paypal',
  'apple_pay',
  'google_pay',
  'contrareembolso',
  'plazos',
  'transferencia',
  'bizum',
  'criptomonedas',
];

/** Datos de un anuncio, leídos de la página. Cualquier campo puede faltar (null). */
export interface DatosCompra {
  producto: string | null;
  precio: number | null;
  moneda: string | null;
  /** 0 significa envío gratis. */
  gastosEnvio: number | null;
  entregaDiasMin: number | null;
  entregaDiasMax: number | null;
  formasPago: FormaPago[];
  vendedor: string | null;
  /** Nota del vendedor sobre 5. */
  notaVendedor: number | null;
  /** Número de valoraciones u opiniones del producto. */
  opinionesProducto: number | null;
  /** Nota del producto sobre 5. */
  notaProducto: number | null;
  devolucionDias: number | null;
  /** Qué tipo de producto es, en español («espray para el pelo»). */
  tipo?: string | null;
  /** Precio tachado («antes 74,99 €»). */
  precioAnterior?: number | null;
}

/** Respuesta de POST /api/producto. */
export interface InformeProducto {
  /** «no_es_tienda»: la página se leyó, pero no parece de un producto ni de una tienda. */
  estadoPagina: 'leida' | 'no_es_tienda' | 'bloqueada' | 'no_valida' | 'error';
  estadoIA: 'ok' | 'no_disponible' | 'no_configurada' | 'no_usada';
  datos: DatosCompra | null;
  /** Pistas de publicidad engañosa encontradas en el texto de la página. */
  publicidad?: IndicioPublicidad[];
  /** Pistas técnicas de tiendas de reventa o con trucos de venta (en el código de la página). */
  tecnicas?: IndicioTecnico[];
  /** Plataforma de la tienda, si se reconoce. */
  plataforma?: 'shopify' | 'woocommerce' | null;
  /** Dirección final de la página (tras redirecciones), para leer sus condiciones. */
  urlFinal?: string;
  /** Páginas de condiciones de la misma web (envíos, devoluciones, aviso legal…), máx. 5. */
  paginasCondiciones?: string[];
  /** La página muestra el sello de Confianza Online (y el enlace de su ficha, si lo tiene). */
  selloConfianzaOnline?: { enlace: string | null } | null;
  /** Cómo se llama la web a sí misma (nombre del sitio, final del título, logotipo). */
  nombresSitio?: string[];
  /** Opiniones del producto con aspecto de inventadas (en los datos que la página da a los buscadores). */
  opiniones?: IndicioOpiniones[];
  /** Foto del producto, para poder buscarla en otras webs. */
  imagen?: string | null;
}

/** Opiniones sospechosas: todas de 5 estrellas, todas del mismo día o una nota perfecta con muchas. */
export type IndicioOpiniones = 'todas-cinco' | 'mismo-dia' | 'nota-perfecta';
export const INDICIOS_OPINIONES: IndicioOpiniones[] = ['todas-cinco', 'mismo-dia', 'nota-perfecta'];

/** Pistas técnicas del código de la página. */
export type IndicioTecnico = 'dropshipping' | 'urgencia-automatica';
export const INDICIOS_TECNICOS: IndicioTecnico[] = ['dropshipping', 'urgencia-automatica'];

/** Lo que se encuentra en las condiciones de la tienda (reglas fijas, sin IA). */
export type HallazgoCondiciones =
  // Avisos
  | 'sin-devoluciones'
  | 'devolucion-corta'
  | 'solo-vale'
  | 'cobran-devolucion'
  | 'devolucion-pagas-tu'
  | 'devolucion-lejos'
  | 'video-desembalaje'
  | 'sin-cancelacion'
  | 'envio-desde-asia'
  | 'envio-muy-largo'
  | 'preparacion-larga'
  | 'plantilla'
  | 'sin-empresa'
  | 'empresa-asia'
  | 'correo-gratuito'
  | 'tienda-asia'
  | 'nif-invalido'
  | 'sin-domicilio'
  | 'sello-falso'
  // Puntos a favor
  | 'devolucion-ok'
  | 'empresa-ok'
  | 'telefono'
  | 'envio-europa'
  | 'registro'
  | 'sello-ok';

export const HALLAZGOS_CONDICIONES: HallazgoCondiciones[] = [
  'sin-devoluciones', 'devolucion-corta', 'solo-vale', 'cobran-devolucion', 'devolucion-pagas-tu', 'devolucion-lejos',
  'video-desembalaje', 'sin-cancelacion', 'envio-desde-asia', 'envio-muy-largo', 'preparacion-larga', 'plantilla',
  'sin-empresa', 'empresa-asia', 'correo-gratuito', 'tienda-asia', 'nif-invalido', 'sin-domicilio', 'sello-falso',
  'devolucion-ok', 'empresa-ok', 'telefono', 'envio-europa', 'registro', 'sello-ok',
];

/** Respuesta de POST /api/condiciones (una página de condiciones cada vez). */
export interface ResultadoPaginaCondiciones {
  leida: boolean;
  /** Avisos encontrados en esta página (sin contar plazos ni empresa, que se deciden juntando todas). */
  hallazgos: HallazgoCondiciones[];
  devolucionDias: number | null;
  entregaDiasMax: number | null;
  /** La página dice qué empresa vende (NIF/CIF válido, registro mercantil o identificador extranjero). */
  empresa: boolean;
  /** NIF/CIF español encontrado: válido, con el dígito de control mal, o ninguno. */
  nif?: 'valido' | 'invalido' | null;
  /** Da una dirección postal (con código postal). */
  domicilio?: boolean;
  /** Indica la inscripción en el Registro Mercantil. */
  registro?: boolean;
  /** Es un aviso legal o unas condiciones generales (donde debería figurar la empresa). */
  esLegal: boolean;
}

/** Resumen de todas las condiciones leídas. */
export interface InformeCondiciones {
  /** Cuántas páginas de condiciones se han podido leer. */
  leidas: number;
  hallazgos: HallazgoCondiciones[];
  /** Días para devolver y días máximos de entrega, si las condiciones los dicen. */
  devolucionDias: number | null;
  entregaDiasMax: number | null;
}

/** Pistas de publicidad engañosa (las reconoce el servidor con reglas fijas, sin IA). */
export type IndicioPublicidad =
  | 'publirreportaje'
  | 'personas-modelo'
  | 'descuento-exagerado'
  | 'urgencia'
  | 'testimonios-repetidos'
  | 'promesa-milagro'
  | 'suscripcion'
  | 'fuera-ue'
  | 'falso-cierre'
  | 'precio-por-packs'
  | 'redirige-a-tienda';

export const INDICIOS_PUBLICIDAD: IndicioPublicidad[] = [
  'publirreportaje', 'personas-modelo', 'descuento-exagerado', 'urgencia', 'testimonios-repetidos',
  'promesa-milagro', 'suscripcion', 'fuera-ue', 'falso-cierre', 'precio-por-packs', 'redirige-a-tienda',
];
