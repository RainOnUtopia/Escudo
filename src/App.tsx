import { useCallback, useEffect, useRef, useState } from 'react';
import { consultarProducto } from './lib/compras/consultarProducto';
import { buscarTienda, pareceProducto, type Tienda } from './lib/compras/tiendas';
import type { InformeProducto } from './lib/compras/tipos';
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
import { ResultadoCompra } from './pantallas/ResultadoCompra';

const CLAVE_LETRA = 'defensa:letra-grande';

function leerLetraGrande(): boolean {
  try {
    return window.localStorage.getItem(CLAVE_LETRA) === '1';
  } catch {
    return false;
  }
}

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
  const [compraTienda, setCompraTienda] = useState<Tienda | undefined>(undefined);
  const [compraInforme, setCompraInforme] = useState<InformeProducto | null>(null);
  const [compraCargando, setCompraCargando] = useState(false);
  const [letraGrande, setLetraGrande] = useState(leerLetraGrande);
  const consultaActual = useRef(0);

  // Tamaño de letra elegido con el botón «Aa» (se recuerda en este móvil).
  useEffect(() => {
    document.documentElement.classList.toggle('letra-grande', letraGrande);
    try {
      window.localStorage.setItem(CLAVE_LETRA, letraGrande ? '1' : '0');
    } catch {
      // Sin almacenamiento disponible: el cambio dura hasta cerrar la app.
    }
  }, [letraGrande]);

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

    const principal = masSospechoso(locales);
    setTotalEnlaces(locales.length);
    setAnalisis(principal);

    // Un solo enlace de tienda o de producto: se revisa como compra sin preguntar.
    const esCompra =
      principal !== null &&
      locales.length === 1 &&
      principal.veredicto !== 'rojo' &&
      (buscarTienda(principal.dominio) !== undefined || pareceProducto(principal.enlace));
    if (principal && esCompra) {
      await revisarCompra(principal, true);
      return;
    }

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

  /**
   * Revisa un enlace como compra: listas de amenazas (si aún no se hizo) y lectura
   * de la página del producto, a la vez. `consultarListas` es false cuando el enlace
   * ya pasó por las listas en la pantalla de resultado.
   */
  async function revisarCompra(local: AnalisisEnlace, consultarListas: boolean) {
    const id = ++consultaActual.current;
    setAnalisis(local);
    setCompraTienda(buscarTienda(local.dominio));
    setCompraInforme(null);
    setCompraCargando(true);
    setConsultando(false);
    ir('compra');

    const [remoto, informe] = await Promise.all([
      consultarListas ? consultarServidor(local.enlace) : Promise.resolve(null),
      consultarProducto(local.enlace),
    ]);
    if (id !== consultaActual.current) return;
    setAnalisis(remoto ? combinarInforme(local, remoto) : local);
    setCompraInforme(informe);
    setCompraCargando(false);
  }

  switch (pantalla) {
    case 'comprobar':
      return <Comprobar ir={ir} textoInicial={texto} alComprobar={comprobar} />;
    case 'resultado':
      return (
        <Resultado
          ir={ir}
          analisis={analisis}
          totalEnlaces={totalEnlaces}
          consultando={consultando}
          analizarCompra={(a) => void revisarCompra(a, false)}
        />
      );
    case 'compra':
      return analisis ? (
        <ResultadoCompra ir={ir} enlace={analisis} tienda={compraTienda} informe={compraInforme} cargando={compraCargando} />
      ) : (
        <Inicio ir={ir} letraGrande={letraGrande} cambiarLetra={() => setLetraGrande((g) => !g)} />
      );
    case 'estafado':
      return <Estafado ir={ir} />;
    default:
      return <Inicio ir={ir} letraGrande={letraGrande} cambiarLetra={() => setLetraGrande((g) => !g)} />;
  }
}
