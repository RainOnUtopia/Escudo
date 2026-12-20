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
}

/** Respuesta de POST /api/producto. */
export interface InformeProducto {
  /** «no_es_tienda»: la página se leyó, pero no parece de un producto ni de una tienda. */
  estadoPagina: 'leida' | 'no_es_tienda' | 'bloqueada' | 'no_valida' | 'error';
  estadoIA: 'ok' | 'no_disponible' | 'no_configurada' | 'no_usada';
  datos: DatosCompra | null;
  /** Pistas de publicidad engañosa encontradas en el texto de la página. */
  publicidad?: IndicioPublicidad[];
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
  | 'redirige-a-tienda';

export const INDICIOS_PUBLICIDAD: IndicioPublicidad[] = [
  'publirreportaje', 'personas-modelo', 'descuento-exagerado', 'urgencia', 'testimonios-repetidos',
  'promesa-milagro', 'suscripcion', 'fuera-ue', 'redirige-a-tienda',
];
