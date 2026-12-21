import { useEffect, useState } from 'react';
import { IconoAviso, IconoVolver } from '../componentes/Iconos';
import { type Sistema, sistemaProbable } from '../lib/dispositivo/sistema';
import type { Pantalla } from '../navegacion';

interface Punto {
  id: string;
  titulo: string;
  texto: string;
}

interface Grupo {
  id: string;
  titulo: string;
  puntos: Record<Sistema, Punto[]>;
}

const APPS_REMOTAS = 'AnyDesk, TeamViewer, QuickSupport, RustDesk o AirDroid';

/** Ajustes del banco: iguales en Android y en iPhone (se hacen en la app del banco). */
const BANCO: Punto[] = [
  {
    id: 'avisos-pagos',
    titulo: 'Te llega un aviso por cada pago',
    texto: 'En la app de tu banco, activa las notificaciones de cada cargo o compra con tarjeta. Si ves uno que no es tuyo, llama al banco enseguida.',
  },
  {
    id: 'limites',
    titulo: 'Los límites son bajos',
    texto:
      'En la app del banco, baja el límite de Bizum y de las compras por internet a lo que usas de verdad. Así, si te engañan, pueden llevarse mucho menos.',
  },
  {
    id: 'tarjeta-internet',
    titulo: 'Para comprar por internet, una tarjeta aparte',
    texto:
      'Pide a tu banco una tarjeta virtual o de prepago y pon solo el dinero de cada compra. Muchos bancos también dejan apagar las compras por internet cuando no las usas.',
  },
];

/**
 * Lista de ajustes que frenan las estafas más comunes: apps falsas o de control remoto,
 * llamadas de spam y pagos que nadie vigila. Defens@ no puede comprobarlos por sí misma:
 * la persona los revisa y los marca. Lo marcado se guarda solo en este móvil.
 */
const GRUPOS: Grupo[] = [
  {
    id: 'movil',
    titulo: 'Que no te metan nada en el móvil',
    puntos: {
      android: [
        {
          id: 'actualizado',
          titulo: 'El móvil está actualizado',
          texto: 'Abre Ajustes, toca la lupa y escribe «Actualización». Instala lo que haya y activa las actualizaciones automáticas.',
        },
        {
          id: 'play-protect',
          titulo: 'Play Protect está activado',
          texto:
            'Abre Google Play, toca tu foto (arriba a la derecha), luego «Play Protect» y la rueda de Ajustes. «Analizar aplicaciones con Play Protect» debe estar activado.',
        },
        {
          id: 'desconocidas',
          titulo: 'Solo instalas apps de Google Play',
          texto:
            'En Ajustes, busca «Instalar aplicaciones desconocidas»: todas deben estar en «No permitido». Si un SMS o una llamada te pide instalar una app desde un enlace, es un engaño.',
        },
        {
          id: 'remotas',
          titulo: 'No hay apps para controlar tu móvil',
          texto: `Mira si tienes ${APPS_REMOTAS}. Si no la instalaste tú por tu cuenta, bórrala y llama a tu banco.`,
        },
        {
          id: 'bloqueo',
          titulo: 'El móvil se bloquea con PIN o huella',
          texto: 'Un PIN de 6 cifras (que no sea 123456 ni tu fecha de nacimiento), y si quieres, también la huella.',
        },
      ],
      iphone: [
        {
          id: 'actualizado',
          titulo: 'El iPhone está actualizado',
          texto: 'Ve a Ajustes > General > Actualización de software. Instala lo que haya y activa las actualizaciones automáticas.',
        },
        {
          id: 'perfiles',
          titulo: 'No hay nada instalado que no reconozcas',
          texto:
            'Ve a Ajustes > General > VPN y gestión de dispositivos. Si aparece algo que no sabes qué es, pregunta a alguien de confianza. Instala apps solo desde la App Store, nunca desde un enlace.',
        },
        {
          id: 'remotas',
          titulo: 'No hay apps para ver tu pantalla',
          texto: `Mira si tienes ${APPS_REMOTAS}. Si no la instalaste tú por tu cuenta, bórrala y llama a tu banco.`,
        },
        {
          id: 'bloqueo',
          titulo: 'El iPhone se bloquea con código y Face ID',
          texto: 'Un código de 6 cifras (que no sea 123456 ni tu fecha de nacimiento) y Face ID o Touch ID.',
        },
      ],
    },
  },
  {
    id: 'llamadas',
    titulo: 'Menos llamadas de estafadores',
    puntos: {
      android: [
        {
          id: 'spam',
          titulo: 'El filtro de llamadas de spam está activado',
          texto:
            'Abre la app Teléfono, toca los tres puntos > Ajustes > «Identificador de llamada y spam» y activa «Filtrar llamadas de spam». En algunos móviles el nombre cambia un poco.',
        },
      ],
      iphone: [
        {
          id: 'spam',
          titulo: 'Los números desconocidos no te molestan',
          texto:
            'Ve a Ajustes > Apps > Teléfono. En la opción de números desconocidos, elige «Preguntar el motivo de la llamada» o «Silenciar». Así quien no está en tus contactos no suena directamente.',
        },
      ],
    },
  },
  {
    id: 'banco',
    titulo: 'Que el banco te avise y limite el daño',
    puntos: { android: BANCO, iphone: BANCO },
  },
];

const CLAVE = 'defensa-revisa-movil';

function leerHechos(): Record<string, boolean> {
  try {
    const guardado = JSON.parse(window.localStorage.getItem(CLAVE) ?? '{}') as unknown;
    return guardado && typeof guardado === 'object' ? (guardado as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function RevisaMovil({ ir }: { ir: (p: Pantalla) => void }) {
  const [sistema, setSistema] = useState<Sistema>(sistemaProbable);
  const [hechos, setHechos] = useState<Record<string, boolean>>(leerHechos);

  useEffect(() => {
    try {
      window.localStorage.setItem(CLAVE, JSON.stringify(hechos));
    } catch {
      // Sin almacenamiento (modo privado): la lista funciona igual, solo que no se recuerda.
    }
  }, [hechos]);

  const todos = GRUPOS.flatMap((g) => g.puntos[sistema].map((p) => `${sistema}:${g.id}:${p.id}`));
  const hechosAhora = todos.filter((c) => hechos[c]).length;

  return (
    <main className="pantalla">
      <button className="boton-volver" onClick={() => ir('inicio')}>
        <IconoVolver /> Inicio
      </button>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h1 tabIndex={-1}>Revisa tu móvil</h1>
        <p className="subtitulo">Unos pocos ajustes que frenan las estafas más comunes. Márcalos a medida que los revises.</p>
      </div>

      <section className="bloque" aria-labelledby="titulo-sistema">
        <h2 id="titulo-sistema" className="titulo-pequeno">
          ¿Qué móvil tienes?
        </h2>
        <div className="si-no" role="group" aria-labelledby="titulo-sistema">
          <button type="button" className="opcion opcion-neutra" aria-pressed={sistema === 'android'} onClick={() => setSistema('android')}>
            Android
          </button>
          <button type="button" className="opcion opcion-neutra" aria-pressed={sistema === 'iphone'} onClick={() => setSistema('iphone')}>
            iPhone
          </button>
        </div>
      </section>

      <div className="progreso-revision" role="status">
        <div className="progreso-barra" aria-hidden="true">
          <span style={{ width: `${todos.length ? (hechosAhora / todos.length) * 100 : 0}%` }} />
        </div>
        <p>
          {hechosAhora === todos.length ? '¡Todo revisado!' : `Has revisado ${hechosAhora} de ${todos.length}`}
        </p>
      </div>

      {GRUPOS.map((g) => (
        <section key={`${sistema}-${g.id}`} className="bloque" aria-labelledby={`titulo-${g.id}`}>
          <h2 id={`titulo-${g.id}`}>{g.titulo}</h2>
          <ul className="lista-revision">
            {g.puntos[sistema].map((p) => {
              const clave = `${sistema}:${g.id}:${p.id}`;
              return (
                <li key={clave}>
                  <label className="punto-revision">
                    <input
                      type="checkbox"
                      checked={Boolean(hechos[clave])}
                      onChange={(e) => setHechos((h) => ({ ...h, [clave]: e.target.checked }))}
                    />
                    <span>
                      <strong>{p.titulo}</strong>
                      <span>{p.texto}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <div className="alerta-remitente" role="note">
        <IconoAviso color="var(--rojo)" />
        <p>
          <strong>Si alguien te llama para «ayudarte» con estos ajustes, cuelga.</strong> Ni el banco ni un técnico te pedirán
          nunca que instales una app o que le dejes ver tu pantalla.
        </p>
      </div>

      <p className="nota">Lo que marcas se guarda solo en este móvil. Defens@ no puede ver tus ajustes ni tu banco.</p>
    </main>
  );
}
