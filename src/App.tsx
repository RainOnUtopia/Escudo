import { useCallback, useEffect, useRef, useState } from 'react';
import { consultarCondiciones } from './lib/compras/condiciones';
import { consultarProducto } from './lib/compras/consultarProducto';
import { buscarTienda, type Tienda } from './lib/compras/tiendas';
import type { InformeCondiciones, InformeProducto } from './lib/compras/tipos';
import { analizarEnlace } from './lib/enlaces/analizarEnlace';
import { combinarInforme } from './lib/enlaces/combinarInforme';
import { consultarServidor } from './lib/enlaces/consultarServidor';
import { extraerEnlaces } from './lib/enlaces/extraerEnlaces';
import type { AnalisisEnlace } from './lib/enlaces/tipos';
import { analizarMensaje, type AnalisisMensaje } from './lib/mensajes/analizarMensaje';
import type { Pantalla } from './navegacion';
import { Comprobar } from './pantallas/Comprobar';
import { Estafado } from './pantallas/Estafado';
import { Inicio } from './pantallas/Inicio';
import { Privacidad } from './pantallas/Privacidad';
import { Avisos } from './pantallas/Avisos';
import { Resultado } from './pantallas/Resultado';
import { Llamada } from './pantallas/Llamada';
import { Contrasenas } from './pantallas/Contrasenas';
import { RevisaMovil } from './pantallas/RevisaMovil';
import { ResultadoCompra } from './pantallas/ResultadoCompra';
import { pareceCompra } from './lib/compras/pareceCompra';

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

const GRAVEDAD = { alta: 0, media: 1, baja: 2 } as const;

/** Añade al análisis del enlace lo que se ha visto en el texto del mensaje. */
function conMensaje(analisis: AnalisisEnlace | null, mensaje: AnalisisMensaje): AnalisisEnlace | null {
  if (!analisis || mensaje.senales.length === 0) return analisis;
  const senales = [...mensaje.senales, ...analisis.senales].sort((a, b) => GRAVEDAD[a.gravedad] - GRAVEDAD[b.gravedad]);
  const veredicto = ORDEN[mensaje.veredicto] < ORDEN[analisis.veredicto] ? mensaje.veredicto : analisis.veredicto;
  return { ...analisis, senales, veredicto };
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
  const [mensaje, setMensaje] = useState<AnalisisMensaje | null>(null);
  const [totalEnlaces, setTotalEnlaces] = useState(0);
  const [consultando, setConsultando] = useState(false);
  const [sinListas, setSinListas] = useState(false);
  const [guiaAbierta, setGuiaAbierta] = useState<string | undefined>(undefined);
  const [compraTienda, setCompraTienda] = useState<Tienda | undefined>(undefined);
  const [compraInforme, setCompraInforme] = useState<InformeProducto | null>(null);
  const [compraCondiciones, setCompraCondiciones] = useState<InformeCondiciones | null>(null);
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
    if (destino !== 'avisos') setGuiaAbierta(undefined);
    // Al terminar («Listo») o volver al inicio, la próxima comprobación empieza en blanco.
    if (destino === 'inicio') setTexto('');
    setPantalla(destino);
  }, []);

  // Si llega una versión nueva con la app en el inicio y sin nada escrito, se abre ya la nueva.
  // En cualquier otra pantalla no se interrumpe: se verá la próxima vez.
  const enReposo = useRef(false);
  enReposo.current = pantalla === 'inicio' && texto === '';
  useEffect(() => {
    const sw = navigator.serviceWorker as ServiceWorkerContainer | undefined;
    if (!sw?.controller) return; // Primera visita: ya es la versión actual.
    const alActualizar = () => {
      if (enReposo.current) window.location.reload();
    };
    sw.addEventListener('controllerchange', alActualizar, { once: true });
    return () => sw.removeEventListener('controllerchange', alActualizar);
  }, []);

  // Botón «atrás» del móvil.
  useEffect(() => {
    window.history.replaceState({ pantalla }, '');
    const alVolver = (e: PopStateEvent) => setPantalla((e.state?.pantalla as Pantalla) ?? 'inicio');
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, []);

  // Lo que llega con «Compartir → Defens@» se comprueba al momento, sin pulsar nada más.
  const compartidoRevisado = useRef(false);
  useEffect(() => {
    if (!compartido.trim() || compartidoRevisado.current) return;
    compartidoRevisado.current = true;
    void comprobar(compartido);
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

    // El texto se analiza en el propio móvil; no se envía a ningún servidor.
    const textoMensaje = analizarMensaje(entrada);
    const principal = masSospechoso(locales);
    setMensaje(textoMensaje);
    setTotalEnlaces(locales.length);
    setSinListas(false);
    setAnalisis(conMensaje(principal, textoMensaje));

    // Un solo enlace sin peligro evidente y un texto que no es una estafa clara: se mira la web
    // por si es una tienda (también con el texto de un anuncio reenviado, tipo «¡-70 % solo hoy!»).
    // Varios enlaces, uno peligroso o un texto de estafa: resultado directo.
    if (principal && locales.length === 1 && principal.veredicto !== 'rojo' && textoMensaje.veredicto !== 'rojo') {
      await revisarEnlace(principal, { forzarCompra: false, consultarListas: true, mensaje: textoMensaje });
      return;
    }

    ir('resultado');
    if (locales.length === 0) return;

    // Segundo paso: listas de amenazas y antigüedad del dominio (si hay conexión).
    const id = ++consultaActual.current;
    setConsultando(true);
    let fallos = 0;
    const combinados = await Promise.all(
      locales.map(async (local) => {
        const remoto = await consultarServidor(local.enlace);
        if (!remoto) fallos++;
        return remoto ? combinarInforme(local, remoto) : local;
      }),
    );
    if (id !== consultaActual.current) return; // La persona ya comprobó otra cosa.
    setSinListas(fallos > 0);
    const peor = masSospechoso(combinados);
    setAnalisis(conMensaje(peor, textoMensaje));
    setConsultando(false);

    // 2 o 3 enlaces sin peligro claro (por ejemplo, un anuncio y su enlace corto de Google):
    // se lee también la página del más sospechoso por si es una tienda o un anuncio.
    if (peor && locales.length <= 3 && peor.veredicto !== 'rojo' && textoMensaje.veredicto !== 'rojo') {
      await revisarEnlace(peor, { forzarCompra: false, consultarListas: false, sustituir: true, mensaje: textoMensaje });
    }
  }

  /** Cambia de pantalla sin añadir un paso al botón «atrás» (para no volver a la de carga). */
  function sustituirPantalla(destino: Pantalla) {
    window.history.replaceState({ pantalla: destino }, '');
    setPantalla(destino);
  }

  /**
   * Revisa un enlace: listas de webs peligrosas y lectura de la página a la vez.
   * Si la página es de una tienda (cualquiera), muestra la revisión de compra; si no,
   * el resultado del enlace. `forzarCompra`: la persona ha dicho que va a comprar.
   * `consultarListas` es false cuando el enlace ya pasó por las listas.
   */
  async function revisarEnlace(
    local: AnalisisEnlace,
    opciones: { forzarCompra: boolean; consultarListas: boolean; sustituir?: boolean; mensaje?: AnalisisMensaje },
  ) {
    const id = ++consultaActual.current;
    const tienda = buscarTienda(local.dominio);
    const conTexto = (a: AnalisisEnlace) => (opciones.mensaje ? (conMensaje(a, opciones.mensaje) ?? a) : a);
    setAnalisis(conTexto(local));
    setCompraTienda(tienda);
    setCompraInforme(null);
    setCompraCondiciones(null);
    setCompraCargando(true);
    setConsultando(false);
    if (opciones.sustituir) sustituirPantalla('compra');
    else ir('compra');

    const [remoto, informe] = await Promise.all([
      opciones.consultarListas ? consultarServidor(local.enlace) : Promise.resolve(null),
      consultarProducto(local.enlace),
    ]);
    if (id !== consultaActual.current) return; // La persona ya comprobó otra cosa.

    // Las páginas de anuncio (aunque no vendan directamente) también se revisan como compra.
    const paginaDeTienda = informe?.estadoPagina === 'leida' || (informe?.publicidad?.length ?? 0) > 0;
    // Si es una tienda, se leen también sus condiciones antes de dar el resultado
    // (así el semáforo no cambia delante de la persona).
    const condiciones = paginaDeTienda && informe ? await consultarCondiciones(informe) : null;
    if (id !== consultaActual.current) return;

    if (opciones.consultarListas) setSinListas(!remoto);
    setAnalisis(conTexto(remoto ? combinarInforme(local, remoto) : local));
    setCompraInforme(informe);
    setCompraCondiciones(condiciones);
    setCompraCargando(false);

    // Tienda conocida cuya página no se pudo leer: se muestra igualmente su ficha.
    const tiendaSinLeer = tienda !== undefined && informe?.estadoPagina !== 'no_es_tienda' && informe?.estadoPagina !== 'no_valida';
    // Lo mismo con cualquier tienda si la dirección es la de un producto o una compra.
    const compraSinLeer = pareceCompra(informe?.urlFinal ?? local.enlace);
    if (!opciones.forzarCompra && !paginaDeTienda && !tiendaSinLeer && !compraSinLeer) sustituirPantalla('resultado');
  }

  switch (pantalla) {
    case 'comprobar':
      return <Comprobar ir={ir} textoInicial={texto} alComprobar={comprobar} />;
    case 'resultado':
      return (
        <Resultado
          ir={ir}
          analisis={analisis}
          mensaje={mensaje}
          totalEnlaces={totalEnlaces}
          consultando={consultando}
          sinListas={sinListas}
          textoOriginal={texto}
          verGuia={(id) => {
            setGuiaAbierta(id);
            ir('avisos');
          }}
          analizarCompra={(a) => void revisarEnlace(a, { forzarCompra: true, consultarListas: false })}
        />
      );
    case 'compra':
      return analisis ? (
        <ResultadoCompra
          ir={ir}
          enlace={analisis}
          textoOriginal={texto}
          tienda={compraTienda}
          informe={compraInforme}
          condiciones={compraCondiciones}
          cargando={compraCargando}
        />
      ) : (
        <Inicio ir={ir} letraGrande={letraGrande} cambiarLetra={() => setLetraGrande((g) => !g)} />
      );
    case 'llamada':
      return <Llamada ir={ir} />;
    case 'contrasenas':
      return <Contrasenas ir={ir} />;
    case 'revisar':
      return <RevisaMovil ir={ir} />;
    case 'estafado':
      return <Estafado ir={ir} />;
    case 'privacidad':
      return <Privacidad ir={ir} />;
    case 'avisos':
      return <Avisos ir={ir} guiaAbierta={guiaAbierta} />;
    default:
      return <Inicio ir={ir} letraGrande={letraGrande} cambiarLetra={() => setLetraGrande((g) => !g)} />;
  }
}
