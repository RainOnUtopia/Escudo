import { IconoAprender, IconoCirculoAlerta, IconoEscudo, IconoLupa } from '../componentes/Iconos';
import type { Navegar } from '../navegacion';

interface Props {
  ir: Navegar;
  letraGrande: boolean;
  cambiarLetra: () => void;
}

export function Inicio({ ir, letraGrande, cambiarLetra }: Props) {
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

      <button className="accion-grande" onClick={() => ir('comprobar')}>
        <IconoLupa tamano={40} color="#fff" />
        <strong>Comprobar algo</strong>
        <span>Un SMS, un WhatsApp, un correo o el enlace de una compra</span>
      </button>

      <button className="accion-secundaria" onClick={() => ir('avisos')}>
        <IconoAprender tamano={32} color="var(--azul)" />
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
