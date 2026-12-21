export type Pantalla =
  | 'inicio'
  | 'comprobar'
  | 'resultado'
  | 'compra'
  | 'estafado'
  | 'privacidad'
  | 'avisos'
  | 'llamada'
  | 'contrasenas'
  | 'revisar';
export type Navegar = (pantalla: Pantalla) => void;
