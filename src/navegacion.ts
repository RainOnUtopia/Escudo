export type Pantalla = 'inicio' | 'comprobar' | 'resultado' | 'compra' | 'estafado';
export type Navegar = (pantalla: Pantalla) => void;
