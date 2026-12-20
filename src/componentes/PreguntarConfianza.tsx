import { compartirConConfianza, textoParaConsultar } from '../lib/compartir';
import { IconoCompartir } from './Iconos';

/** Botón «Pregúntale a alguien de confianza»: envía el resultado (sin enlaces activos) a quien elijas. */
export function PreguntarConfianza({ veredicto, mensaje }: { veredicto: string; mensaje: string }) {
  return (
    <section className="bloque" aria-labelledby="titulo-confianza">
      <h2 id="titulo-confianza" style={{ fontSize: '1.125rem' }}>
        ¿Dudas? Pregunta a alguien de confianza
      </h2>
      <button
        type="button"
        className="boton boton-secundario"
        onClick={() => void compartirConConfianza(textoParaConsultar(veredicto, mensaje))}
      >
        <IconoCompartir color="var(--azul)" /> Enviar a un familiar o amigo
      </button>
      <p className="nota">Elige a quién enviarlo. Los enlaces van desactivados para que nadie los pulse por error.</p>
    </section>
  );
}
