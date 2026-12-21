/** Gravedad de una señal. «alta» basta para un resultado rojo. */
export type Gravedad = 'alta' | 'media' | 'baja';

/** Resultado global, con los colores del semáforo. */
export type Veredicto = 'rojo' | 'ambar' | 'verde';

/** Algo sospechoso que hemos encontrado, explicado en lenguaje llano. */
export interface Senal {
  id: string;
  gravedad: Gravedad;
  /** Frase corta en negrita, p. ej. «Se hace pasar por Correos». */
  titulo: string;
  /** Explicación de una línea para quien no sabe de informática. */
  detalle: string;
}

/** Algo que hemos comprobado y está bien (se muestra con un check verde). */
export interface Comprobacion {
  id: string;
  texto: string;
}

export interface AnalisisEnlace {
  /** El enlace tal como lo hemos entendido (con https:// si faltaba). */
  enlace: string;
  /** Nombre del servidor, p. ej. «www.correos.es». */
  servidor: string;
  /** Dominio registrable, p. ej. «correos.es». Vacío si no se pudo calcular. */
  dominio: string;
  veredicto: Veredicto;
  senales: Senal[];
  comprobaciones: Comprobacion[];
  /** Si era un enlace acortado: la dirección a la que lleva de verdad. */
  destino?: string;
  /**
   * Webs muy visitadas (lista Tranco) con años de historia y sin ninguna marca de peligro.
   * Una tienda falsa casi nunca reúne las dos cosas.
   */
  reputada?: boolean;
}

/** Respuesta de la función del servidor (/api/comprobar). */
export interface InformeRemoto {
  safeBrowsing: 'peligroso' | 'limpio' | 'no_configurado' | 'error';
  urlhaus: 'malware' | 'limpio' | 'no_configurado' | 'error';
  /** Fecha de alta del dominio en formato ISO, o null si no se pudo saber. */
  dominioCreado: string | null;
  /** Si el enlace era acortado: adónde lleva (lo pregunta el servidor al acortador). */
  destino?: string | null;
  /** Listas públicas de webs de engaño consultadas en el servidor (Phishing.Database). */
  listas?: 'listada' | 'limpio' | 'no_disponible';
  /** Entre las 100.000 webs más visitadas del mundo (lista Tranco); null si no se sabe. */
  popular?: boolean | null;
  /** Primera copia de la web en el archivo de Internet (solo si no hay fecha de alta). */
  archivadaDesde?: string | null;
  /** Advertida por un supervisor financiero como inversión sin autorización. */
  inversion?: 'advertida' | 'limpio' | 'no_disponible';
  /** Segunda opinión de VirusTotal (solo en casos dudosos). */
  virustotal?: 'peligroso' | 'sospechoso' | 'limpio' | 'desconocido' | 'no_configurado' | 'no_consultado' | 'error';
  virustotalMotores?: number;
}
