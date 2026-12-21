import { useState } from 'react';
import { IconoAviso } from './Iconos';

/**
 * Cuando se pega el texto de un SMS que dice ser de una empresa, no se ve quién lo
 * envió. Se pregunta: si llegó desde un móvil normal, es casi seguro un engaño.
 */
export function PreguntaRemitente({ entidad }: { entidad: string }) {
  const [respuesta, setRespuesta] = useState<'si' | 'no' | null>(null);
  return (
    <section className="bloque" aria-labelledby="titulo-remitente">
      <h2 id="titulo-remitente">¿Quién te lo envió?</h2>
      <p>Si te llegó por SMS o WhatsApp: ¿venía de un número de teléfono normal, de esos que empiezan por 6 o 7?</p>
      <div className="si-no" role="group" aria-labelledby="titulo-remitente">
        <button type="button" className="opcion" aria-pressed={respuesta === 'si'} onClick={() => setRespuesta('si')}>
          Sí, de un número
        </button>
        <button type="button" className="opcion opcion-no" aria-pressed={respuesta === 'no'} onClick={() => setRespuesta('no')}>
          No, ponía su nombre
        </button>
      </div>
      {respuesta === 'si' && (
        <div className="alerta-remitente" role="alert">
          <IconoAviso color="var(--rojo)" />
          <p>
            <strong>Es casi seguro un engaño.</strong> {entidad} envía sus SMS con su nombre como remitente, no desde un móvil normal. No
            pulses nada y bórralo.
          </p>
        </div>
      )}
      {respuesta === 'no' && (
        <p className="nota">
          Bien, pero el nombre del remitente también se puede imitar. Si te pide pulsar un enlace o dar datos, entra tú en su app o su web
          oficial.
        </p>
      )}
    </section>
  );
}
