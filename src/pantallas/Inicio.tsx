import { IconoAprender, IconoCirculoAlerta, IconoEscudo, IconoLista, IconoLupa } from '../componentes/Iconos';
import type { Navegar } from '../navegacion';

export function Inicio({ ir }: { ir: Navegar }) {
  return (
    <main className="pantalla">
      <header className="cabecera">
        <div className="marca">
          <IconoEscudo tamano={32} color="var(--azul)" />
          <span aria-label="Defensa">Defens@</span>
        </div>
      </header>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h1 tabIndex={-1}>¿Has recibido algo raro?</h1>
        <p className="subtitulo">Pega un mensaje o un enlace y te decimos si es de fiar.</p>
      </div>

      <button className="accion-grande" onClick={() => ir('comprobar')}>
        <IconoLupa tamano={40} color="#fff" />
        <strong>Comprobar algo sospechoso</strong>
        <span>SMS, WhatsApp, correo o enlace</span>
      </button>

      <div className="rejilla">
        <div className="mosaico" aria-disabled="true">
          <IconoLista tamano={28} color="var(--azul)" />
          <strong>Revisar mi seguridad</strong>
          <span>Próximamente</span>
        </div>
        <div className="mosaico" aria-disabled="true">
          <IconoAprender tamano={28} color="var(--azul)" />
          <strong>Aprender</strong>
          <span>Próximamente</span>
        </div>
      </div>

      <button className="boton boton-peligro empujar-abajo" onClick={() => ir('estafado')}>
        <IconoCirculoAlerta color="#fff" />
        Me han estafado
      </button>
    </main>
  );
}
