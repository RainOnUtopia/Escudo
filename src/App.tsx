import { useCallback, useEffect, useRef, useState } from 'react';
import { analizarEnlace } from './lib/enlaces/analizarEnlace';
import { combinarInforme } from './lib/enlaces/combinarInforme';
import { consultarServidor } from './lib/enlaces/consultarServidor';
import { extraerEnlaces } from './lib/enlaces/extraerEnlaces';
import type { AnalisisEnlace } from './lib/enlaces/tipos';
import type { Pantalla } from './navegacion';
import { Comprobar } from './pantallas/Comprobar';
import { Estafado } from './pantallas/Estafado';
import { Inicio } from './pantallas/Inicio';
import { Resultado } from './pantallas/Resultado';

const MAX_ENLACES = 5;
const ORDEN = { rojo: 0, ambar: 1, verde: 2 } as const;

/** De varios enlaces, el que más preocupa (para mostrarlo primero). */
function masSospechoso(lista: AnalisisEnlace[]): AnalisisEnlace | null {
  return (
    [...lista].sort(
      (a, b) => ORDEN[a.veredicto] - ORDEN[b.veredicto] || b.senales.length - a.senales.length,
    )[0] ?? null
  );
}

/** Texto recibido con «Compartir → Defens@» en Android. */
function leerCompartido(): string {
  const params = new URLSearchParams(window.location.search);
  const partes = [params.get('titulo'), params.get('texto'), params.get('enlace')].filter(Boolean);
  if (partes.length > 0) window.history.replaceState({ pantalla: 'comprobar' }, '', '/');
  return partes.join(' ');
}

export default function App() {
  const [compartido] = useState(leerCompartido);
  const [pantalla, setPantalla] = useState<Pantalla>(compartido ? 'comprobar' : 'inicio');
  const [texto, setTexto] = useState(compartido);
  const [analisis, setAnalisis] = useState<AnalisisEnlace | null>(null);
  const [totalEnlaces, setTotalEnlaces] = useState(0);
  const [consultando, setConsultando] = useState(false);
  const consultaActual = useRef(0);

  const ir = useCallback((destino: Pantalla) => {
    window.history.pushState({ pantalla: destino }, '');
    setPantalla(destino);
  }, []);

  // Botón «atrás» del móvil.
  useEffect(() => {
    window.history.replaceState({ pantalla }, '');
    const alVolver = (e: PopStateEvent) => setPantalla((e.state?.pantalla as Pantalla) ?? 'inicio');
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, []);

  // Al cambiar de pantalla: arriba del todo y el foco en el título (lectores de pantalla).
  useEffect(() => {
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>('main h1')?.focus();
  }, [pantalla]);

  async function comprobar(entrada: string) {
    setTexto(entrada);
    const encontrados = extraerEnlaces(entrada);
    const candidatos = encontrados.length > 0 ? encontrados : [entrada];
    const locales = candidatos
      .slice(0, MAX_ENLACES)
      .map(analizarEnlace)
      .filter((a): a is AnalisisEnlace => a !== null);

    setTotalEnlaces(locales.length);
    setAnalisis(masSospechoso(locales));
    ir('resultado');
    if (locales.length === 0) return;

    // Segundo paso: listas de amenazas y antigüedad del dominio (si hay conexión).
    const id = ++consultaActual.current;
    setConsultando(true);
    const combinados = await Promise.all(
      locales.map(async (local) => {
        const remoto = await consultarServidor(local.enlace);
        return remoto ? combinarInforme(local, remoto) : local;
      }),
    );
    if (id !== consultaActual.current) return; // La persona ya comprobó otra cosa.
    setAnalisis(masSospechoso(combinados));
    setConsultando(false);
  }

  switch (pantalla) {
    case 'comprobar':
      return <Comprobar ir={ir} textoInicial={texto} alComprobar={comprobar} />;
    case 'resultado':
      return <Resultado ir={ir} analisis={analisis} totalEnlaces={totalEnlaces} consultando={consultando} />;
    case 'estafado':
      return <Estafado ir={ir} />;
    default:
      return <Inicio ir={ir} />;
  }
}
