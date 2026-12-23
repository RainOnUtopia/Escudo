import { IconoVolver } from '../componentes/Iconos';
import type { Navegar } from '../navegacion';

/** Explicación corta y clara de qué datos se usan. */
export function Privacidad({ ir }: { ir: Navegar }) {
  return (
    <main className="pantalla">
      <button className="boton-volver" onClick={() => ir('inicio')}>
        <IconoVolver /> Volver
      </button>
      <h1 tabIndex={-1}>Tu privacidad</h1>
      <p className="subtitulo">Defens@ es gratis, no tiene anuncios y no necesita cuenta.</p>

      <section className="bloque">
        <h2>Qué se queda en tu móvil</h2>
        <ul className="lista-datos">
          <li>El texto de los mensajes que pegas. Se revisa en tu propio móvil y no se envía a ningún sitio.</li>
          <li>Las capturas de pantalla y las fotos de códigos QR que eliges: se leen en tu propio móvil y no se envían.</li>
          <li>En «Me han llamado», el número y tus respuestas: se revisan en tu propio móvil y no se envían.</li>
          <li>Ninguna contraseña: Defens@ no te pide ni guarda contraseñas. La guía «Mis contraseñas» solo explica los pasos.</li>
          <li>Lo que marcas en «Revisa tu móvil»: se guarda solo en tu móvil y no se envía.</li>
          <li>Cuando pides ayuda a alguien de confianza, el mensaje lo envías tú, con tu WhatsApp o tu correo.</li>
          <li>Si eliges la letra grande, esa preferencia.</li>
        </ul>
      </section>

      <section className="bloque">
        <h2>Qué se envía para comprobarlo</h2>
        <ul className="lista-datos">
          <li>Solo los enlaces, sin el resto del mensaje.</li>
          <li>
            Si el enlace está acortado (por ejemplo, bit.ly), nuestro servidor lo sigue para ver adónde lleva, sin que se abra en
            tu móvil.
          </li>
          <li>
            Se consultan en listas de webs peligrosas (Google Safe Browsing y URLhaus) y en el registro público de dominios.
          </li>
          <li>
            También se buscan en una lista pública de webs de engaño (Phishing.Database) que está dentro de nuestro propio
            servidor: esa consulta no sale de él.
          </li>
          <li>
            También se mira, dentro de nuestro servidor, si la web está entre las más visitadas del mundo (lista Tranco,
            tranco-list.eu) y, si muestra el sello de Confianza Online, se comprueba en su buscador público solo el nombre de
            la web. En las webs .es se pregunta al archivo de Internet (archive.org) desde cuándo tiene copias, también solo
            con el nombre de la web.
          </li>
          <li>
            En los casos dudosos se pregunta a VirusTotal, pero solo el nombre de la web (por ejemplo, «tienda-ejemplo.com»),
            nunca el enlace completo.
          </li>
          <li>
            Si el enlace es de una tienda, nuestro servidor lee esa página y sus condiciones (envíos, devoluciones, aviso legal) para
            resumirte el envío, el precio, las formas de pago y las garantías. El texto de esa página lo resume una inteligencia
            artificial que funciona en Cloudflare, donde está alojada la app (Cloudflare Workers AI).
          </li>
          <li>
            Los botones «Ver cuánto cuesta en otras tiendas» y «Buscar la misma foto» abren Google con el nombre o la foto del
            producto, solo si tú los pulsas.
          </li>
          <li>
            Como cualquier web, el servidor recibe la dirección IP de tu conexión. Solo se usa unos minutos, en memoria, para
            evitar abusos (por ejemplo, demasiadas consultas seguidas), y no se guarda.
          </li>
        </ul>
      </section>

      <section className="bloque">
        <h2>Qué no hacemos</h2>
        <ul className="lista-datos">
          <li>No guardamos qué compruebas ni quién eres.</li>
          <li>No usamos cookies ni herramientas de seguimiento.</li>
          {import.meta.env.VITE_CF_ANALYTICS_TOKEN && (
            <li>
              Contamos las visitas de forma anónima con Cloudflare Web Analytics, que no usa cookies ni guarda datos en tu
              móvil: solo sabemos cuántas personas usan la app y qué pantallas visitan.
            </li>
          )}
          <li>No vendemos ni compartimos datos.</li>
        </ul>
      </section>

      <p className="nota">
        El código es abierto y cualquiera puede revisarlo:{' '}
        <a href="https://github.com/RainOnUtopia/Escudo" target="_blank" rel="noopener noreferrer">
          github.com/RainOnUtopia/Escudo
        </a>
        .
      </p>
      <button className="boton boton-principal empujar-abajo" onClick={() => ir('inicio')}>
        Entendido
      </button>
    </main>
  );
}
