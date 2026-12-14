export type Pantalla = 'inicio' | 'comprobar' | 'resultado' | 'estafado';
export type Navegar = (pantalla: Pantalla) => void;
