/**
 * Precios imposibles en marcas muy imitadas.
 *
 * Las tiendas falsas atraen con productos caros y conocidos a precios de risa
 * (un iPhone a 99 €, una Thermomix a 150 €). Aquí hay un precio mínimo creíble
 * por producto: muy por debajo, es casi seguro una estafa o una falsificación.
 * Los mínimos son prudentes (incluyen modelos antiguos y reacondicionados) para
 * no dar falsas alarmas; si dudas, súbelo menos, no más.
 */

interface Referencia {
  nombre: string;
  patron: RegExp;
  /** Precio mínimo creíble, en euros, para un producto nuevo o reacondicionado. */
  minimo: number;
}

const REFERENCIAS: Referencia[] = [
  { nombre: 'un iPhone reciente', patron: /\biphone ?1[5-9]\b/, minimo: 400 },
  { nombre: 'un iPhone', patron: /\biphone\b/, minimo: 90 },
  { nombre: 'un iPad', patron: /\bipad\b/, minimo: 120 },
  { nombre: 'un MacBook', patron: /\bmacbook\b/, minimo: 300 },
  { nombre: 'unos AirPods', patron: /\bairpods\b/, minimo: 60 },
  { nombre: 'un Apple Watch', patron: /\bapple watch\b/, minimo: 100 },
  { nombre: 'un Samsung Galaxy de gama alta', patron: /\bgalaxy (s2[2-9]|z ?(fold|flip))\b/, minimo: 250 },
  { nombre: 'una PlayStation 5', patron: /\b(playstation ?5|ps5)\b/, minimo: 250 },
  { nombre: 'una Xbox Series', patron: /\bxbox series [xs]\b/, minimo: 200 },
  { nombre: 'una Nintendo Switch', patron: /\bnintendo switch\b/, minimo: 150 },
  { nombre: 'un aparato Dyson', patron: /\bdyson\b/, minimo: 120 },
  { nombre: 'una Thermomix', patron: /\bthermomix\b/, minimo: 600 },
  { nombre: 'un reloj Rolex', patron: /\brolex\b/, minimo: 2000 },
  { nombre: 'un reloj Omega', patron: /\bomega (seamaster|speedmaster|constellation)\b/, minimo: 1000 },
  { nombre: 'unas gafas Ray-Ban', patron: /\bray-?ban\b/, minimo: 50 },
  { nombre: 'unas zapatillas Nike', patron: /\bnike (air|dunk|jordan)\b|\bair (max|force|jordan)\b/, minimo: 45 },
  { nombre: 'unas zapatillas Adidas', patron: /\b(yeezy|adidas (samba|gazelle|campus|ultraboost|forum))\b/, minimo: 45 },
  { nombre: 'un bolso de lujo', patron: /\b(louis vuitton|gucci|chanel|herm[eè]s|prada|dior|balenciaga)\b/, minimo: 250 },
  { nombre: 'un abrigo de marca de lujo', patron: /\b(moncler|canada goose)\b/, minimo: 300 },
  { nombre: 'unos auriculares de gama alta', patron: /\b(bose quietcomfort|sony wh-?1000xm\d)\b/, minimo: 120 },
  { nombre: 'una cámara GoPro', patron: /\bgopro hero\b/, minimo: 120 },
  { nombre: 'un dron DJI', patron: /\bdji (mini|air|mavic|avata)\b/, minimo: 200 },
];

/** Si aparece cualquiera de estas palabras, es un accesorio o un artículo relacionado, no el producto. */
const ACCESORIO =
  /\b(funda|fundas|carcasa|carcasas|protector|cristal templado|cable|cargador|correa|correas|compatible|compatibles|para|for|case|cover|adaptador|soporte|recambio|repuesto|repuestos|pegatina|pegatinas|vinilo|skin|estuche|bolsa para|mando|camiseta|llavero|juego|juegos|videojuego|tarjeta|filtro|filtros|bateria|accesorio|accesorios|kit de|cepillo|cabezal|boquilla|tubo|manual|caja vacia|replica|imitacion|estilo|tipo|inspirad[oa])\b/;

export interface PrecioImposible {
  producto: string;
  minimo: number;
}

/**
 * ¿El precio es imposible para lo que dice vender? Solo con precios en euros
 * (o sin moneda) y si el nombre no indica un accesorio.
 */
export function precioImposible(nombre: string | null, precio: number | null, moneda: string | null): PrecioImposible | null {
  if (!nombre || precio === null || precio <= 0) return null;
  if (moneda !== null && !['EUR', 'USD', 'GBP'].includes(moneda.toUpperCase())) return null;
  const texto = nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 300);
  if (ACCESORIO.test(texto)) return null;
  const referencia = REFERENCIAS.find((r) => r.patron.test(texto));
  if (!referencia || precio >= referencia.minimo) return null;
  return { producto: referencia.nombre, minimo: referencia.minimo };
}
