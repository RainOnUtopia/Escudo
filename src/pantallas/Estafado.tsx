import { useState } from 'react';
import { IconoTelefono, IconoVolver } from '../componentes/Iconos';
import type { Navegar } from '../navegacion';

type Caso = 'banco' | 'clave' | 'app';

const OPCIONES: { id: Caso; texto: string }[] = [
  { id: 'banco', texto: 'He pagado o he dado datos del banco' },
  { id: 'clave', texto: 'He dado una contraseña o un código' },
  { id: 'app', texto: 'He instalado algo o he dado acceso a mi móvil' },
];

const PLANES: Record<Caso, { titulo: string; texto: string }[]> = {
  banco: [
    { titulo: 'Llama a tu banco ahora', texto: 'Usa el número del reverso de tu tarjeta o su app oficial y pide bloquearla.' },
    { titulo: 'Guarda las pruebas', texto: 'Haz capturas del mensaje, del número y de los cargos.' },
    { titulo: 'Denuncia', texto: 'En Policía Nacional, Guardia Civil o Mossos d’Esquadra, con las capturas.' },
  ],
  clave: [
    { titulo: 'Cambia esa contraseña', texto: 'Y también en las cuentas donde uses la misma.' },
    { titulo: 'Activa la verificación en dos pasos', texto: 'Así no podrán entrar aunque tengan tu contraseña.' },
    { titulo: 'Avisa si diste un código', texto: 'Si era de WhatsApp, avisa a tus contactos; si era del banco, llama al banco.' },
  ],
  app: [
    { titulo: 'Activa el modo avión', texto: 'Así cortas el acceso a distancia a tu móvil.' },
    { titulo: 'Desinstala esa app', texto: 'Sobre todo si permite ver o controlar tu pantalla.' },
    { titulo: 'Cambia tus contraseñas desde otro dispositivo', texto: 'Empieza por el banco y el correo.' },
  ],
};

export function Estafado({ ir }: { ir: Navegar }) {
  const [caso, setCaso] = useState<Caso>('banco');

  return (
    <main className="pantalla">
      <button className="boton-volver" onClick={() => ir('inicio')}>
        <IconoVolver /> Inicio
      </button>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h1 tabIndex={-1}>Vamos paso a paso</h1>
        <p className="subtitulo">Actuar rápido reduce el daño. ¿Qué ha pasado?</p>
      </div>

      <div className="opciones" role="group" aria-label="Qué ha pasado">
        {OPCIONES.map((o) => (
          <button key={o.id} className="opcion" aria-pressed={caso === o.id} onClick={() => setCaso(o.id)}>
            {o.texto}
          </button>
        ))}
      </div>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }} aria-live="polite">
        <h2>Haz esto ahora</h2>
        <ol className="pasos">
          {PLANES[caso].map((paso, i) => (
            <li className="paso" key={paso.titulo}>
              <span className="numero" aria-hidden="true">{i + 1}</span>
              <div>
                <strong>{paso.titulo}</strong>
                <span>{paso.texto}</span>
              </div>
            </li>
          ))}
        </ol>
      </section>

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
