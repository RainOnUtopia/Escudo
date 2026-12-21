import { useState } from 'react';
import { IconoAviso, IconoCandado, IconoVolver } from '../componentes/Iconos';
import type { Pantalla } from '../navegacion';

type Sistema = 'android' | 'iphone';

interface Paso {
  titulo: string;
  texto: string;
  /** Enlace oficial opcional (solo webs de Google). */
  enlace?: { texto: string; url: string };
}

/**
 * Guía para usar el gestor de contraseñas que ya trae el móvil. Defens@ no guarda
 * ni pide ninguna contraseña: solo explica los pasos y enlaza a las webs oficiales.
 */
const PASOS: Record<Sistema, Paso[]> = {
  android: [
    {
      titulo: 'Abre el Gestor de contraseñas de Google',
      texto:
        'Ya viene en tu móvil. Abre Ajustes, toca la lupa y escribe «Gestor de contraseñas». Ahí verás las contraseñas que ya tienes guardadas.',
      enlace: { texto: 'Abrir el Gestor de contraseñas', url: 'https://passwords.google.com/' },
    },
    {
      titulo: 'Activa el cifrado en el dispositivo',
      texto:
        'Así solo tú puedes ver tus contraseñas, ni siquiera Google. En el Gestor, toca la rueda de Ajustes y luego «Configurar cifrado en el dispositivo». Antes, comprueba que tu cuenta de Google tiene un teléfono de recuperación.',
    },
    {
      titulo: 'Haz la Revisión de contraseñas',
      texto:
        'En el Gestor, toca «Revisión de contraseñas». Te dirá cuáles están repetidas, son fáciles de adivinar o han aparecido en una filtración.',
      enlace: { texto: 'Ir a la Revisión de contraseñas', url: 'https://passwords.google.com/checkup' },
    },
    {
      titulo: 'Cambia primero el correo y el banco',
      texto:
        'Entra en la web o la app oficial y cambia la contraseña. Cuando el móvil te ofrezca una «contraseña segura», acéptala: la guardará y la rellenará por ti. Después, sigue con el resto poco a poco.',
    },
    {
      titulo: 'Usa llaves de acceso cuando te las ofrezcan',
      texto:
        'Con una llave de acceso entras con tu huella o tu cara, sin contraseña. Nadie te la puede robar con un mensaje falso. En la seguridad de tu cuenta de Google puedes crear una.',
      enlace: { texto: 'Seguridad de mi cuenta de Google', url: 'https://myaccount.google.com/security' },
    },
    {
      titulo: 'Activa la verificación en dos pasos en WhatsApp',
      texto: 'En WhatsApp: Ajustes > Cuenta > Verificación en dos pasos > Activar. Elige un PIN de 6 cifras que no sea tu fecha de nacimiento.',
    },
  ],
  iphone: [
    {
      titulo: 'Abre la app Contraseñas',
      texto:
        'Viene con el iPhone desde iOS 18. Búscala deslizando el dedo hacia abajo en la pantalla de inicio y escribiendo «Contraseñas». Ahí verás las que ya tienes guardadas.',
    },
    {
      titulo: 'Deja que rellene las contraseñas por ti',
      texto:
        'Ve a Ajustes > General > Autorrelleno y contraseñas, y activa «Autorrellenar contraseñas y llaves de acceso».',
    },
    {
      titulo: 'Mira el apartado «Seguridad»',
      texto:
        'En la app Contraseñas, toca «Seguridad». Te dirá cuáles están repetidas, son fáciles de adivinar o han aparecido en una filtración.',
    },
    {
      titulo: 'Cambia primero el correo y el banco',
      texto:
        'Entra en la web o la app oficial y cambia la contraseña. Cuando el iPhone te sugiera una «contraseña segura», acéptala: la guardará y la rellenará por ti. Después, sigue con el resto poco a poco.',
    },
    {
      titulo: 'Usa llaves de acceso cuando te las ofrezcan',
      texto:
        'Con una llave de acceso entras con Face ID o tu huella, sin contraseña. Nadie te la puede robar con un mensaje falso. Si una web o app te ofrece crear una, acepta.',
    },
    {
      titulo: 'Activa la verificación en dos pasos en WhatsApp',
      texto: 'En WhatsApp: Ajustes > Cuenta > Verificación en dos pasos > Activar. Elige un PIN de 6 cifras que no sea tu fecha de nacimiento.',
    },
  ],
};

function sistemaProbable(): Sistema {
  const ua = navigator.userAgent;
  const esIpad = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  return /iPhone|iPad|iPod/.test(ua) || esIpad ? 'iphone' : 'android';
}

export function Contrasenas({ ir }: { ir: (p: Pantalla) => void }) {
  const [sistema, setSistema] = useState<Sistema>(sistemaProbable);

  return (
    <main className="pantalla">
      <button className="boton-volver" onClick={() => ir('inicio')}>
        <IconoVolver /> Inicio
      </button>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h1 tabIndex={-1}>Una contraseña distinta para cada cosa</h1>
        <p className="subtitulo">
          Tu móvil ya trae un gestor que crea contraseñas seguras y las recuerda por ti. Es gratis y no hay que instalar nada.
        </p>
      </div>

      <div className="aviso">
        <IconoAviso color="var(--ambar)" />
        <p>
          <strong>¿Por qué?</strong> Si usas la misma contraseña para todo y se filtra en una sola web, pueden entrar en tu correo,
          tu banco y tu WhatsApp.
        </p>
      </div>

      <section className="bloque" aria-labelledby="titulo-movil">
        <h2 id="titulo-movil" className="titulo-pequeno">
          ¿Qué móvil tienes?
        </h2>
        <div className="si-no" role="group" aria-labelledby="titulo-movil">
          <button type="button" className="opcion opcion-neutra" aria-pressed={sistema === 'android'} onClick={() => setSistema('android')}>
            Android
          </button>
          <button type="button" className="opcion opcion-neutra" aria-pressed={sistema === 'iphone'} onClick={() => setSistema('iphone')}>
            iPhone
          </button>
        </div>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }} aria-live="polite">
        <h2>Paso a paso</h2>
        <ol className="pasos pasos-guia" key={sistema}>
          {PASOS[sistema].map((paso, i) => (
            <li className="paso" key={paso.titulo}>
              <span className="numero" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <strong>{paso.titulo}</strong>
                <span>{paso.texto}</span>
                {paso.enlace && (
                  <a className="enlace-guia paso-enlace" href={paso.enlace.url} target="_blank" rel="noopener noreferrer">
                    {paso.enlace.texto}
                  </a>
                )}
              </div>
            </li>
          ))}
        </ol>
        {sistema === 'android' && (
          <p className="nota">
            En algunos móviles Samsung aparece también Samsung Pass. Usa solo uno. Te recomendamos el de Google, para tener las mismas
            contraseñas en el ordenador.
          </p>
        )}
      </section>

      <section className="bloque" aria-labelledby="titulo-recordar">
        <h2 id="titulo-recordar">Lo único que tienes que recordar</h2>
        <ul className="lista-motivos">
          <li>
            <IconoCandado tamano={20} color="var(--azul)" />
            <span>
              <strong>El PIN para desbloquear el móvil</strong>
              <span>De 6 cifras. Que no sea 123456 ni tu fecha de nacimiento.</span>
            </span>
          </li>
          <li>
            <IconoCandado tamano={20} color="var(--azul)" />
            <span>
              <strong>La contraseña de tu cuenta de {sistema === 'iphone' ? 'Apple' : 'Google'}</strong>
              <span>
                Una frase de cuatro palabras sin relación entre ellas, por ejemplo «tostada nube caballo lunes». Si lo necesitas,
                apúntala en un papel guardado en casa, no en el móvil ni en la cartera.
              </span>
            </span>
          </li>
        </ul>
      </section>

      <div className="alerta-remitente" role="note">
        <IconoAviso color="var(--rojo)" />
        <p>
          <strong>Nunca des estas claves ni los códigos que te lleguen por SMS.</strong> Ni el banco, ni Google, ni Apple, ni un
          técnico te los pedirán nunca. Si alguien te los pide, cuelga.
        </p>
      </div>

      <details className="desplegable">
        <summary>¿Usas aparatos de marcas distintas?</summary>
        <p>
          Si tienes, por ejemplo, un móvil Android y un iPhone, o quieres las mismas contraseñas en todos tus aparatos sin depender de
          Google ni de Apple, Bitwarden es una buena opción: es gratuito, de código abierto y está auditado.
        </p>
        <a className="enlace-guia" href="https://bitwarden.com/es-la/download/" target="_blank" rel="noopener noreferrer">
          Descargar Bitwarden
        </a>
      </details>

      <p className="nota">Defens@ no te pide ni guarda ninguna contraseña. Solo te explica los pasos.</p>
    </main>
  );
}
