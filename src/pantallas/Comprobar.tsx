import { useState, type FormEvent } from 'react';
import { IconoCandado, IconoPegar, IconoVolver } from '../componentes/Iconos';
import type { Navegar } from '../navegacion';

interface Props {
  ir: Navegar;
  textoInicial: string;
  alComprobar: (texto: string) => void;
}

export function Comprobar({ ir, textoInicial, alComprobar }: Props) {
  const [texto, setTexto] = useState(textoInicial);
  const [error, setError] = useState('');
  const puedePegar = typeof navigator !== 'undefined' && Boolean(navigator.clipboard?.readText);

  async function pegar() {
    setError('');
    try {
      const pegado = await navigator.clipboard.readText();
      if (pegado) setTexto(pegado);
      else setError('El portapapeles está vacío. Copia primero el mensaje o el enlace.');
    } catch {
      setError('No hemos podido pegar automáticamente. Mantén pulsado el cuadro y elige «Pegar».');
    }
  }

  function comprobar(evento: FormEvent) {
    evento.preventDefault();
    if (!texto.trim()) {
      setError('Primero pega el mensaje o el enlace que quieres comprobar.');
      return;
    }
    alComprobar(texto);
  }

  return (
    <main className="pantalla">
      <button className="boton-volver" onClick={() => ir('inicio')}>
        <IconoVolver /> Inicio
      </button>

      <h1 tabIndex={-1}>¿Qué quieres comprobar?</h1>

      <form onSubmit={comprobar} style={{ display: 'flex', flexDirection: 'column', gap: 18 }} noValidate>
        <div className="campo">
          <label htmlFor="entrada">Pega aquí el mensaje o el enlace</label>
          <textarea
            id="entrada"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Por ejemplo, un SMS que dice «Su paquete está retenido…» o el enlace de un producto que quieres comprar"
            aria-describedby={error ? 'error-entrada' : undefined}
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
          />
        </div>

        {error && (
          <p id="error-entrada" className="error" role="alert">
            {error}
          </p>
        )}

        {puedePegar && (
          <button type="button" className="boton boton-secundario" onClick={pegar}>
            <IconoPegar color="var(--azul)" /> Pegar
          </button>
        )}

        <button type="submit" className="boton boton-principal" style={{ minHeight: 64, fontSize: '1.3rem' }}>
          Comprobar
        </button>
      </form>

      <div className="aviso">
        <IconoCandado color="var(--verde)" />
        <p>
          El mensaje se analiza en tu móvil y no se guarda. Solo los enlaces se envían para comprobarlos.
          No hace falta incluir tu nombre, DNI ni números de tarjeta.
        </p>
      </div>

      <button className="boton boton-peligro-borde empujar-abajo" onClick={() => ir('estafado')}>
        Me han estafado
      </button>
    </main>
  );
}
