export type Pantalla = 'inicio' | 'comprobar' | 'resultado' | 'compra' | 'estafado' | 'privacidad' | 'avisos';
export type Navegar = (pantalla: Pantalla) => void;
