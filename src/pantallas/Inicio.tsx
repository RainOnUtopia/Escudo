import { useState } from 'react';
import { IconoAprender, IconoCandado, IconoCirculoAlerta, IconoEscudo, IconoLupa, IconoTelefono } from '../componentes/Iconos';
import { InstalarApp } from '../componentes/InstalarApp';

const CLAVE_BIENVENIDA = 'defensa:bienvenida-vista';

function bienvenidaVista(): boolean {
  try {
    return window.localStorage.getItem(CLAVE_BIENVENIDA) === '1';
  } catch {
    return false;
  }
}
import type { Navegar } from '../navegacion';

interface Props {
  ir: Navegar;
  letraGrande: boolean;
  cambiarLetra: () => void;
}

export function Inicio({ ir, letraGrande, cambiarLetra }: Props) {
  const [verBienvenida, setVerBienvenida] = useState(() => !bienvenidaVista());

  function cerrarBienvenida() {
    setVerBienvenida(false);
    try {
      window.localStorage.setItem(CLAVE_BIENVENIDA, '1');
    } catch {
      // Sin almacenamiento: se volverá a mostrar la próxima vez.
    }
  }

  return (
    <main className="pantalla">
      <header className="cabecera">
        <div className="marca">
          <IconoEscudo tamano={32} color="var(--azul)" />
          <span aria-label="Defensa">Defens@</span>
        </div>
        <button
          type="button"
          className="boton-letra"
          onClick={cambiarLetra}
          aria-pressed={letraGrande}
          aria-label={letraGrande ? 'Volver a la letra normal' : 'Poner la letra más grande'}
        >
          Aa
        </button>
      </header>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h1 tabIndex={-1}>¿Has recibido algo raro o vas a comprar algo?</h1>
        <p className="subtitulo">Pega el mensaje o el enlace y te decimos si es de fiar.</p>
      </div>

      {verBienvenida && (
        <section className="bienvenida" aria-labelledby="titulo-bienvenida">
          <h2 id="titulo-bienvenida">Así funciona</h2>
          <ol>
            <li>Copia el mensaje que te ha llegado, el enlace de una tienda o haz una captura de pantalla.</li>
            <li>Pulsa «Comprobar algo» y pégalo.</li>
            <li>Te decimos si hay señales de engaño y qué hacer, con palabras sencillas.</li>
          </ol>
          <p className="nota">Es gratis, no necesita cuenta y no guarda lo que compruebas.</p>
          <button type="button" className="boton boton-secundario" onClick={cerrarBienvenida}>
            Entendido
          </button>
        </section>
      )}

      <button className="accion-grande" onClick={() => ir('comprobar')}>
        <span className="icono-chip icono-chip-claro" aria-hidden="true">
          <IconoLupa tamano={32} color="#fff" />
        </span>
        <strong>Comprobar algo</strong>
        <span>Un SMS, un WhatsApp, un correo o el enlace de una compra</span>
      </button>

      {!verBienvenida && <InstalarApp />}

      <button className="accion-secundaria" onClick={() => ir('llamada')}>
        <span className="icono-chip" aria-hidden="true">
          <IconoTelefono tamano={28} color="var(--azul)" />
        </span>
        <span>
          <strong>Me han llamado</strong>
          <span>Una llamada del banco, de un técnico o de alguien que te pide algo</span>
        </span>
      </button>

      <button className="accion-secundaria" onClick={() => ir('contrasenas')}>
        <span className="icono-chip" aria-hidden="true">
          <IconoCandado tamano={28} color="var(--azul)" />
        </span>
        <span>
          <strong>Mis contraseñas</strong>
          <span>Deja de usar la misma contraseña para todo</span>
        </span>
      </button>

      <button className="accion-secundaria" onClick={() => ir('revisar')}>
        <span className="icono-chip" aria-hidden="true">
          <IconoEscudo tamano={28} color="var(--azul)" />
        </span>
        <span>
          <strong>Revisa tu móvil</strong>
          <span>Unos ajustes que te protegen de las estafas</span>
        </span>
      </button>

      <button className="accion-secundaria" onClick={() => ir('avisos')}>
        <span className="icono-chip" aria-hidden="true">
          <IconoAprender tamano={28} color="var(--azul)" />
        </span>
        <span>
          <strong>Estafas que circulan</strong>
          <span>Avisos recientes y cómo reconocer los engaños</span>
        </span>
      </button>

      <button className="boton boton-peligro empujar-abajo" onClick={() => ir('estafado')}>
        <IconoCirculoAlerta color="#fff" />
        Me han estafado
      </button>
      <button type="button" className="enlace-discreto" onClick={() => ir('privacidad')}>
        Tu privacidad
      </button>
    </main>
  );
}
