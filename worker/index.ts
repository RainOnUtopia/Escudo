/**
 * Worker de Cloudflare: sirve la app (archivos estáticos de dist/) y la API.
 *
 * Solo las rutas /api/* pasan por aquí (ver "run_worker_first" en wrangler.jsonc);
 * el resto de peticiones las sirve Cloudflare directamente, gratis y sin límite.
 */
import { comprobar, type EnvComprobar } from './comprobar';
import { error, json } from './http';
import { infoListas } from './listas';
import { analizarCondiciones, comprobarSello } from './condiciones';
import { infoPopularidad } from './popularidad';
import { analizarProducto, type EnvProducto } from './producto';

interface Env extends EnvComprobar, EnvProducto {
  ASSETS: Fetcher;
  /** Enlace secreto de Workers Builds para recompilar (y así renovar las listas). */
  DEPLOY_HOOK_URL?: string;
}

const PREFIJO_HOOK = 'https://api.cloudflare.com/client/v4/workers/builds/deploy_hooks/';

export default {
  async fetch(request, env, ctx): Promise<Response> {
    try {
      return await atender(request, env, ctx);
    } catch {
      // Un fallo inesperado nunca debe mostrar detalles internos: respuesta genérica.
      // La app sigue funcionando con su análisis local.
      return error(500, 'error interno');
    }
  },

  // Tarea programada (ver "triggers" en wrangler.jsonc): pide a Workers Builds una
  // compilación nueva, que descarga las listas de webs de engaño actualizadas.
  async scheduled(_evento, env, ctx) {
    const hook = env.DEPLOY_HOOK_URL;
    if (!hook?.startsWith(PREFIJO_HOOK)) return;
    ctx.waitUntil(fetch(hook, { method: 'POST' }).then((r) => r.body?.cancel()));
  },
} satisfies ExportedHandler<Env>;

async function atender(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const { pathname } = new URL(request.url);

  if (pathname === '/api/comprobar') {
    if (request.method !== 'POST') {
      return error(405, 'método no permitido', { Allow: 'POST' });
    }
    return comprobar(request, env, ctx);
  }

  if (pathname === '/api/producto') {
    if (request.method !== 'POST') {
      return error(405, 'método no permitido', { Allow: 'POST' });
    }
    return analizarProducto(request, env, ctx);
  }

  if (pathname === '/api/condiciones') {
    if (request.method !== 'POST') {
      return error(405, 'método no permitido', { Allow: 'POST' });
    }
    return analizarCondiciones(request);
  }

  if (pathname === '/api/sello') {
    if (request.method !== 'POST') {
      return error(405, 'método no permitido', { Allow: 'POST' });
    }
    return comprobarSello(request);
  }

  // Diagnóstico: dice si las claves y la IA están configuradas, sin mostrar ninguna clave.
  if (pathname === '/api/estado' && request.method === 'GET') {
    const [listas, popularidad, inversion] = await Promise.all([
      infoListas(env.ASSETS),
      infoPopularidad(env.ASSETS),
      infoPopularidad(env.ASSETS, 'inversion'),
    ]);
    return json({
      safeBrowsing: Boolean(env.SAFE_BROWSING_API_KEY),
      urlhaus: Boolean(env.URLHAUS_AUTH_KEY),
      virustotal: Boolean(env.VIRUSTOTAL_API_KEY),
      ia: Boolean(env.AI),
      listas: listas ? { fecha: listas.fecha, entradas: listas.entradas, fuentes: listas.fuentes } : null,
      popularidad,
      inversion,
      actualizacionListas: Boolean(env.DEPLOY_HOOK_URL?.startsWith(PREFIJO_HOOK)),
    });
  }

  if (pathname.startsWith('/api/')) return error(404, 'no encontrado');

  return env.ASSETS.fetch(request);
}
