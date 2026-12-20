/**
 * Worker de Cloudflare: sirve la app (archivos estáticos de dist/) y la API.
 *
 * Solo las rutas /api/* pasan por aquí (ver "run_worker_first" en wrangler.jsonc);
 * el resto de peticiones las sirve Cloudflare directamente, gratis y sin límite.
 */
import { comprobar, type EnvComprobar } from './comprobar';
import { analizarProducto, type EnvProducto } from './producto';

interface Env extends EnvComprobar, EnvProducto {
  ASSETS: Fetcher;
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (pathname === '/api/comprobar') {
      if (request.method !== 'POST') {
        return json({ error: 'método no permitido' }, 405, { Allow: 'POST' });
      }
      return comprobar(request, env, ctx);
    }

    if (pathname === '/api/producto') {
      if (request.method !== 'POST') {
        return json({ error: 'método no permitido' }, 405, { Allow: 'POST' });
      }
      return analizarProducto(request, env, ctx);
    }

    // Diagnóstico: dice si las claves y la IA están configuradas, sin mostrar ninguna clave.
    if (pathname === '/api/estado' && request.method === 'GET') {
      return json(
        {
          safeBrowsing: Boolean(env.SAFE_BROWSING_API_KEY),
          urlhaus: Boolean(env.URLHAUS_AUTH_KEY),
          ia: Boolean(env.AI),
        },
        200,
      );
    }

    if (pathname.startsWith('/api/')) return json({ error: 'no encontrado' }, 404);

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;

function json(datos: unknown, estado: number, cabeceras: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(datos), {
    status: estado,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...cabeceras },
  });
}
