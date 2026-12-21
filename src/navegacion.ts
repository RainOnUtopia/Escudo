export type Pantalla =
  | 'inicio'
  | 'comprobar'
  | 'resultado'
  | 'compra'
  | 'estafado'
  | 'privacidad'
  | 'avisos'
  | 'llamada'
  | 'contrasenas';
export type Navegar = (pantalla: Pantalla) => void;
