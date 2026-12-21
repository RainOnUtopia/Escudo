/** Webs oficiales de seguimiento de envíos (comprobadas a mano; dominios en listas.ts). */
const EMPRESAS: { nombre: string; url: string; claves: RegExp }[] = [
  {
    nombre: 'Correos',
    url: 'https://www.correos.es/es/es/herramientas/localizador/envios',
    claves: /\bcorreos\b/,
  },
  {
    nombre: 'SEUR',
    url: 'https://www.seur.com/livetracking/',
    claves: /\bseur\b/,
  },
  {
    nombre: 'GLS',
    url: 'https://gls-group.com/ES/es/recibir-paquetes/seguimiento-envio/',
    claves: /\bgls\b/,
  },
  {
    nombre: 'MRW',
    url: 'https://www.mrw.es/seguimiento_envios/MRW_seguimiento_envios.asp',
    claves: /\bmrw\b/,
  },
  {
    nombre: 'DHL',
    url: 'https://www.dhl.com/es-es/home/seguimiento.html',
    claves: /\bdhl\b/,
  },
  {
    nombre: 'Amazon (Mis pedidos)',
    url: 'https://www.amazon.es/gp/css/order-history',
    claves: /\bamazon\b/,
  },
];

const PAQUETE =
  /\b(paquete|paqueteria|envio|envios|entrega|repartidor|reparto|aduana|aranceles|pedido|seguimiento|correos|seur|gls|mrw|dhl|ups|fedex|inpost|ctt)\b/;

/** ¿El mensaje habla de un envío? */
export function hablaDeEnvio(texto: string): boolean {
  return PAQUETE.test(
    texto
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, ''),
  );
}

/**
 * Si un mensaje habla de un paquete, se ofrece comprobarlo en la web oficial de la
 * empresa, sin usar el enlace del mensaje. La empresa que nombra el mensaje va primero.
 */
export function SeguimientoOficial({ texto }: { texto: string }) {
  const bajo = texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  const ordenadas = [...EMPRESAS].sort((a, b) => Number(b.claves.test(bajo)) - Number(a.claves.test(bajo)));
  return (
    <section className="bloque" aria-labelledby="titulo-seguimiento">
      <h2 id="titulo-seguimiento">Comprueba tú si tienes un envío</h2>
      <p>
        No uses el enlace del mensaje. Entra en la web oficial de la empresa y escribe el número de seguimiento que te dio la tienda donde
        compraste (lo encontrarás en su correo o en su app).
      </p>
      <div className="lista-ejemplos">
        {ordenadas.map((e) => (
          <a key={e.nombre} className="enlace-guia" href={e.url} target="_blank" rel="noopener noreferrer">
            {e.nombre}
          </a>
        ))}
      </div>
      <p className="nota">Si no esperabas ningún paquete, borra el mensaje: no hay nada que comprobar.</p>
    </section>
  );
}
