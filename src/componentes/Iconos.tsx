import type { ReactNode } from 'react';

/** Iconos de trazo sencillos (sin dependencias). Decorativos: aria-hidden. */
interface Props {
  tamano?: number;
  color?: string;
}

function Svg({ tamano = 24, color = 'currentColor', grosor = 2, children }: Props & { grosor?: number; children: ReactNode }) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={grosor}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

export const IconoEscudo = (p: Props) => (
  <Svg {...p}>
    <path d="M12 3l8 3v6c0 4.5-3.4 8.4-8 9-4.6-.6-8-4.5-8-9V6l8-3z" />
    <path d="M8.5 12l2.5 2.5 4.5-5" />
  </Svg>
);
export const IconoLupa = (p: Props) => (
  <Svg {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="M21 21l-4.5-4.5" />
  </Svg>
);
export const IconoVolver = (p: Props) => (
  <Svg {...p} grosor={2.2}>
    <path d="M15 5l-7 7 7 7" />
  </Svg>
);
export const IconoAviso = (p: Props) => (
  <Svg {...p}>
    <path d="M12 3l9.5 17h-19L12 3z" />
    <path d="M12 10v4" />
    <path d="M12 17h.01" />
  </Svg>
);
export const IconoCirculoAlerta = (p: Props) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v6" />
    <path d="M12 16.5h.01" />
  </Svg>
);
export const IconoInfo = (p: Props) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5" />
    <path d="M12 7.5h.01" />
  </Svg>
);
export const IconoCandado = (p: Props) => (
  <Svg {...p}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </Svg>
);
export const IconoPegar = (p: Props) => (
  <Svg {...p}>
    <rect x="7" y="4" width="10" height="4" rx="1" />
    <path d="M7 6H5v15h14V6h-2" />
  </Svg>
);
export const IconoCheck = (p: Props) => (
  <Svg {...p} grosor={2.4}>
    <path d="M5 12.5l4.5 4.5L19 7" />
  </Svg>
);
export const IconoCruz = (p: Props) => (
  <Svg {...p} grosor={2.4}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);
export const IconoExclamacion = (p: Props) => (
  <Svg {...p} grosor={2.4}>
    <path d="M12 5v9" />
    <path d="M12 19h.01" />
  </Svg>
);
export const IconoTelefono = (p: Props) => (
  <Svg {...p}>
    <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" />
  </Svg>
);
export const IconoLista = (p: Props) => (
  <Svg {...p}>
    <path d="M9 11l2 2 4-4" />
    <rect x="4" y="4" width="16" height="16" rx="3" />
  </Svg>
);
export const IconoAprender = (p: Props) => (
  <Svg {...p}>
    <path d="M4 6l8-3 8 3-8 3-8-3z" />
    <path d="M7 8v5c0 1.7 2.2 3 5 3s5-1.3 5-3V8" />
  </Svg>
);
export const IconoAltavoz = (p: Props) => (
  <Svg {...p}>
    <path d="M4 9v6h4l5 4V5L8 9H4z" />
    <path d="M16.5 8.5a5 5 0 0 1 0 7" />
    <path d="M19 6a8.5 8.5 0 0 1 0 12" />
  </Svg>
);
export const IconoCarrito = (p: Props) => (
  <Svg {...p}>
    <circle cx="9" cy="20" r="1.5" />
    <circle cx="18" cy="20" r="1.5" />
    <path d="M2 3h3l2.7 12.4a1 1 0 0 0 1 .8h9.6a1 1 0 0 0 1-.8L21 7H6" />
  </Svg>
);

export const IconoImagen = (p: Props) => (
  <Svg {...p}>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <circle cx="9" cy="9" r="2" />
    <path d="M21 15l-5-5L5 21" />
  </Svg>
);

export const IconoQr = (p: Props) => (
  <Svg {...p}>
    <rect x="3" y="3" width="7" height="7" rx="1" />
    <rect x="14" y="3" width="7" height="7" rx="1" />
    <rect x="3" y="14" width="7" height="7" rx="1" />
    <path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3" />
  </Svg>
);

export const IconoCompartir = (p: Props) => (
  <Svg {...p}>
    <path d="M21 12c0 4.4-4 8-9 8-1.5 0-3-.3-4.2-.9L3 20l1.1-3.8C3.4 15 3 13.5 3 12c0-4.4 4-8 9-8s9 3.6 9 8z" />
    <path d="M8 12h.01M12 12h.01M16 12h.01" />
  </Svg>
);

export const IconoFlecha = (p: Props) => (
  <Svg {...p}>
    <path d="M9 6l6 6-6 6" />
  </Svg>
);

export const IconoPaquete = (p: Props) => (
  <Svg {...p}>
    <path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" />
    <path d="M3 8l9 5 9-5M12 13v8M7.5 5.5l9 5" />
  </Svg>
);
