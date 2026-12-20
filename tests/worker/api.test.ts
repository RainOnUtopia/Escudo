import { describe, expect, it, vi } from 'vitest';
import { comprobar } from '../../worker/comprobar';
import { desacortar } from '../../worker/desacortar';
import { LimitePeticiones, leerPeticionJson } from '../../worker/http';

const ORIGEN = 'https://escudo.ejemplo.dev';
let ip = 0;
function peticion(cuerpo: string, cabeceras: Record<string, string> = {}): Request {
  return new Request(`${ORIGEN}/api/comprobar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: ORIGEN, 'CF-Connecting-IP': `198.51.100.${++ip % 250}`, ...cabeceras },
    body: cuerpo,
  });
}

describe('leerPeticionJson', () => {
  it('rechaza peticiones sin Origin o de otra web', async () => {
    const sinOrigen = new Request(`${ORIGEN}/api/x`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    expect(((await leerPeticionJson(sinOrigen, 100)) as Response).status).toBe(403);
    expect(((await leerPeticionJson(peticion('{}', { Origin: 'https://malo.example' }), 100)) as Response).status).toBe(403);
  });

  it('rechaza cuerpos demasiado grandes y JSON no válido', async () => {
    expect(((await leerPeticionJson(peticion('x'.repeat(200)), 100)) as Response).status).toBe(413);
    expect(((await leerPeticionJson(peticion('[1,2]'), 100)) as Response).status).toBe(400);
    expect(await leerPeticionJson(peticion('{"a":1}'), 100)).toEqual({ a: 1 });
  });
});

describe('LimitePeticiones', () => {
  it('deja pasar hasta el máximo y luego pide esperar', () => {
    let t = 0;
    const limite = new LimitePeticiones(2, 60_000, () => t);
    expect(limite.comprobar('a')).toBe(0);
    expect(limite.comprobar('a')).toBe(0);
    expect(limite.comprobar('a')).toBe(60);
    expect(limite.comprobar('b')).toBe(0);
    t = 61_000;
    expect(limite.comprobar('a')).toBe(0);
  });
});

function redireccion(destino: string, estado = 301): Response {
  return new Response(null, { status: estado, headers: { Location: destino } });
}

describe('desacortar', () => {
  it('pregunta al acortador y devuelve el destino sin visitarlo', async () => {
    const fetcher = vi.fn(async () => redireccion('https://correos-envio.top/pago'));
    expect(await desacortar(new URL('https://bit.ly/abc'), { fetcher: fetcher as unknown as typeof fetch })).toBe(
      'https://correos-envio.top/pago',
    );
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('sigue cadenas de acortadores y se detiene en el primer destino real', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(redireccion('https://tinyurl.com/xyz'))
      .mockResolvedValueOnce(redireccion('https://ejemplo.es/'));
    expect(await desacortar(new URL('https://t.co/abc'), { fetcher })).toBe('https://ejemplo.es/');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('no pregunta a direcciones que no son acortadores', async () => {
    const fetcher = vi.fn();
    expect(await desacortar(new URL('https://ejemplo.es/'), { fetcher })).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('devuelve null si el acortador no redirige o falla', async () => {
    expect(await desacortar(new URL('https://bit.ly/x'), { fetcher: vi.fn(async () => new Response('hola')) })).toBeNull();
    expect(await desacortar(new URL('https://bit.ly/x'), { fetcher: vi.fn(async () => Promise.reject(new Error())) })).toBeNull();
    expect(await desacortar(new URL('https://bit.ly/x'), { fetcher: vi.fn(async () => redireccion('javascript:alert(1)')) })).toBeNull();
  });
});

describe('POST /api/comprobar', () => {
  const ctx = { waitUntil: () => {} };

  it('devuelve el destino de un enlace acortado y revisa ambos en las listas', async () => {
    const llamadas: string[] = [];
    const fetcher = vi.fn(async (url: string, init?: RequestInit) => {
      llamadas.push(url);
      if (url.startsWith('https://bit.ly/')) return redireccion('https://correos-envio.top/pago');
      if (url.startsWith('https://safebrowsing')) {
        const cuerpo = JSON.parse(String(init?.body)) as { threatInfo: { threatEntries: unknown[] } };
        expect(cuerpo.threatInfo.threatEntries).toHaveLength(2);
        return Response.json({ matches: [{}] });
      }
      return Response.json({ query_status: 'no_results' });
    });
    const r = await comprobar(peticion(JSON.stringify({ enlace: 'https://bit.ly/abc' })), { SAFE_BROWSING_API_KEY: 'k', URLHAUS_AUTH_KEY: 'u' }, ctx, fetcher as unknown as typeof fetch);
    const informe = await r.json<{ destino: string; safeBrowsing: string; urlhaus: string }>();
    expect(informe.destino).toBe('https://correos-envio.top/pago');
    expect(informe.safeBrowsing).toBe('peligroso');
    expect(informe.urlhaus).toBe('limpio');
    expect(llamadas.filter((u) => u.startsWith('https://correos-envio.top'))).toEqual([]);
    expect(r.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });

  it('limita el número de peticiones por persona', async () => {
    const fetcher = vi.fn(async () => Response.json({}));
    let ultima: Response | null = null;
    for (let i = 0; i < 31; i++) {
      ultima = await comprobar(peticion(JSON.stringify({ enlace: 'https://ejemplo.es' }), { 'CF-Connecting-IP': '192.0.2.9' }), {}, ctx, fetcher as unknown as typeof fetch);
    }
    expect(ultima!.status).toBe(429);
    expect(ultima!.headers.get('Retry-After')).toBeTruthy();
  });
});
