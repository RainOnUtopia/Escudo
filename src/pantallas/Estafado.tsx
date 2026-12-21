import { useState } from 'react';
import { IconoTelefono, IconoVolver } from '../componentes/Iconos';
import type { Navegar } from '../navegacion';

type Caso = 'enlace' | 'tarjeta' | 'claves' | 'pago' | 'app' | 'contrasena';

const OPCIONES: { id: Caso; texto: string }[] = [
  { id: 'enlace', texto: 'Solo he pulsado el enlace' },
  { id: 'tarjeta', texto: 'He escrito los datos de mi tarjeta' },
  { id: 'claves', texto: 'He dado las claves del banco o un código SMS' },
  { id: 'pago', texto: 'He hecho una transferencia, un Bizum o un pago' },
  { id: 'app', texto: 'He instalado algo o he dejado ver mi pantalla' },
  {
    id: 'contrasena',
    texto: 'He dado la contraseña de otra cuenta (correo, WhatsApp…)',
  },
];

const BANCO = 'Llama al número que hay detrás de tu tarjeta o en la app oficial del banco. Nunca al número del mensaje.';

const PLANES: Record<Caso, { titulo: string; texto: string }[]> = {
  enlace: [
    {
      titulo: 'Cierra la página',
      texto: 'Si no escribiste nada ni descargaste nada, lo normal es que no haya pasado nada.',
    },
    {
      titulo: 'No escribas nada si vuelves a verla',
      texto: 'Ni datos, ni contraseñas, ni códigos.',
    },
    {
      titulo: 'Si se descargó algo, no lo abras',
      texto: 'Bórralo. Si ya lo abriste, elige «He instalado algo» arriba.',
    },
  ],
  tarjeta: [
    {
      titulo: 'Bloquea la tarjeta ahora',
      texto: `Desde la app del banco o llamando. ${BANCO}`,
    },
    {
      titulo: 'Revisa los últimos cargos',
      texto: 'Si ves pagos que no has hecho, díselo al banco y pide que los anule.',
    },
    {
      titulo: 'Guarda las pruebas y denuncia',
      texto: 'Haz capturas del mensaje y de los cargos. Denuncia en Policía Nacional, Guardia Civil o Mossos d’Esquadra.',
    },
  ],
  claves: [
    {
      titulo: 'Llama a tu banco ahora',
      texto: `Diles que alguien tiene tus claves. ${BANCO}`,
    },
    {
      titulo: 'Pide bloquear el acceso y cambiar las claves',
      texto: 'Con el código SMS pueden autorizar pagos o dar de alta su móvil en tu banca.',
    },
    {
      titulo: 'Guarda las pruebas y denuncia',
      texto: 'Capturas del mensaje, del número y de la página. Denuncia con ellas.',
    },
  ],
  pago: [
    {
      titulo: 'Llama a tu banco cuanto antes',
      texto: `Pide que intenten parar o devolver el pago. Cuanto antes, más fácil. ${BANCO}`,
    },
    {
      titulo: 'Si fue un Bizum, dilo',
      texto: 'Un Bizum es inmediato, pero el banco puede avisar al banco del que lo recibió.',
    },
    {
      titulo: 'Denuncia con todos los datos',
      texto: 'Lleva el número de cuenta (IBAN) o el teléfono al que pagaste, la fecha, la cantidad y las capturas.',
    },
  ],
  app: [
    {
      titulo: 'Activa el modo avión',
      texto: 'Así cortas el acceso a distancia a tu móvil o al ordenador.',
    },
    {
      titulo: 'Desinstala esa app',
      texto: 'Sobre todo si permite ver o controlar tu pantalla (AnyDesk, TeamViewer o parecidas).',
    },
    {
      titulo: 'Llama al banco desde otro teléfono',
      texto: `Y cambia tus contraseñas desde otro aparato. ${BANCO}`,
    },
  ],
  contrasena: [
    {
      titulo: 'Cambia esa contraseña',
      texto: 'Y también en las cuentas donde uses la misma.',
    },
    {
      titulo: 'Activa la verificación en dos pasos',
      texto: 'Así no podrán entrar aunque tengan tu contraseña.',
    },
    {
      titulo: 'Avisa a tus contactos si te roban WhatsApp',
      texto: 'Diles que no hagan caso a mensajes tuyos pidiendo dinero o códigos.',
    },
  ],
};

export function Estafado({ ir }: { ir: Navegar }) {
  const [caso, setCaso] = useState<Caso | null>(null);

  return (
    <main className="pantalla">
      <button className="boton-volver" onClick={() => ir('inicio')}>
        <IconoVolver /> Inicio
      </button>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h1 tabIndex={-1}>Vamos paso a paso</h1>
        <p className="subtitulo">Actuar rápido reduce el daño. Elige lo que ha pasado y te decimos qué hacer.</p>
      </div>

      <div className="opciones" role="group" aria-label="Qué ha pasado">
        {OPCIONES.map((o) => (
          <button key={o.id} className="opcion" aria-pressed={caso === o.id} onClick={() => setCaso(o.id)}>
            {o.texto}
          </button>
        ))}
      </div>

      {caso && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }} aria-live="polite">
          <h2>Haz esto ahora</h2>
          <ol className="pasos">
            {PLANES[caso].map((paso, i) => (
              <li className="paso" key={paso.titulo}>
                <span className="numero" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <strong>{paso.titulo}</strong>
                  <span>{paso.texto}</span>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="ayuda-017" aria-label="Ayuda gratuita">
        <div>
          <strong>Pide ayuda gratis: 017</strong>
          <p>Línea de INCIBE. Confidencial, todos los días de 8 a 23 h.</p>
        </div>
        <a className="boton boton-claro" href="tel:017">
          <IconoTelefono color="var(--texto)" /> Llamar al 017
        </a>
        <a className="boton boton-contorno" href="https://wa.me/34900116117" target="_blank" rel="noopener noreferrer">
          WhatsApp: 900 116 117
        </a>
      </section>
    </main>
  );
}
