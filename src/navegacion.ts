export type Pantalla = 'inicio' | 'comprobar' | 'resultado' | 'compra' | 'estafado' | 'privacidad';
export type Navegar = (pantalla: Pantalla) => void;
