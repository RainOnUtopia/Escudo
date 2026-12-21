export type Pantalla = 'inicio' | 'comprobar' | 'resultado' | 'compra' | 'estafado' | 'privacidad' | 'avisos' | 'llamada';
export type Navegar = (pantalla: Pantalla) => void;
