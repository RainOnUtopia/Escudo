import { beforeEach, describe, expect, it, vi } from 'vitest';
import { filtrar, huella, trocear } from '../../scripts/generar-listas';
import { comprobar } from '../../worker/comprobar';
import { candidatos, consultarListas, contiene, olvidarListas } from '../../worker/listas';
import { consultarVirusTotal, interpretar, nombreConsulta, reiniciarVirusTotal } from '../../worker/virustotal';

/** Simula los archivos de la app con unas listas generadas por el script real. */
function almacenCon(hosts: string[]) {
  const trozos = trocear(hosts);
  const fetch = vi.fn(async (req: Request | string) => {
    const ruta = new URL(typeof req === 'string' ? req : req.url).pathname;
    if (ruta === '/listas/info.json') {
      return Response.json({ version: 1, fecha: `f-${hosts.length}`, bytesHuella: 8, entradas: hosts.length, fuentes: ['Phishing.Database'] });
    }
    const m = /^\/listas\/h\/([0-9a-f]{2})\.bin$/.exec(ruta);
    if (m) return new Response(trozos[parseInt(m[1]!, 16)], { headers: { 'Content-Type': 'application/octet-stream' } });
    return new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } });
  });
  return { fetch };
}

describe('generar-listas', () => {
  it('descarta plataformas, webs oficiales y administraciones, y conserva las webs de engaño', () => {
    const { hosts } = filtrar([
      'correos-envio.top',
      'www.estafa-banco.com',
      'docs.google.com',
      'sites.google.com',
      'empresa-my.sharepoint.com',
      'pagina-falsa.github.io',
      'correos.es',
      'ajuntament.barcelona.cat',
      '%20basura',
      '# comentario',
    ]);
    expect([...hosts].sort()).toEqual(['correos-envio.top', 'estafa-banco.com', 'pagina-falsa.github.io']);
  });

  it('detecta plataformas desconocidas por los datos y no marca el dominio entero', () => {
    const lineas = Array.from({ length: 30 }, (_, i) => `web${i}.plataforma-nueva.com`);
    const { hosts } = filtrar([...lineas, 'plataforma-nueva.com']);
    expect(hosts.has('plataforma-nueva.com')).toBe(false);
    expect(hosts.has('web3.plataforma-nueva.com')).toBe(true);
  });

  it('genera trozos ordenados que se pueden buscar', () => {
    const hosts = Array.from({ length: 2000 }, (_, i) => `estafa${i}.com`);
    const trozos = trocear(hosts);
    const h = huella('estafa1234.com');
    expect(contiene(new Uint8Array(trozos[h[0]!]!), new Uint8Array(h))).toBe(true);
    const otra = huella('web-normal.es');
    expect(contiene(new Uint8Array(trozos[otra[0]!]!), new Uint8Array(otra))).toBe(false);
  });
});

describe('consultarListas', () => {
  beforeEach(() => olvidarListas());

  it('encuentra el servidor exacto o su dominio, sin «www.»', async () => {
    const almacen = almacenCon(['correos-envio.top', 'pagina-falsa.github.io']);
    expect(await consultarListas(almacen, 'www.correos-envio.top')).toBe('listada');
    expect(await consultarListas(almacen, 'pago.correos-envio.top')).toBe('listada');
    expect(await consultarListas(almacen, 'pagina-falsa.github.io')).toBe('listada');
    expect(await consultarListas(almacen, 'otra.github.io')).toBe('limpio');
    expect(await consultarListas(almacen, 'www.renfe.com')).toBe('limpio');
  });

  it('no busca el dominio de los servicios compartidos', () => {
    expect(candidatos('pago.correos-envio.top')).toEqual(['pago.correos-envio.top', 'correos-envio.top']);
    expect(candidatos('www.renfe.com')).toEqual(['renfe.com']);
  });

  it('sin listas publicadas responde «no_disponible» (la app no se rompe)', async () => {
    const vacio = { fetch: async () => new Response('<!doctype html>', { headers: { 'Content-Type': 'text/html' } }) };
    expect(await consultarListas(vacio, 'correos-envio.top')).toBe('no_disponible');
    expect(await consultarListas(undefined, 'correos-envio.top')).toBe('no_disponible');
  });
});

describe('VirusTotal', () => {
  beforeEach(() => reiniciarVirusTotal());
  const respuesta = (malicious: number, suspicious = 0) =>
    Response.json({ data: { attributes: { last_analysis_stats: { malicious, suspicious, harmless: 60, undetected: 20 } } } });

  it('interpreta el recuento sin alarmar por un aviso aislado', () => {
    expect(interpretar({ malicious: 0 })).toEqual({ estado: 'limpio', motores: 0 });
    expect(interpretar({ malicious: 1 })).toEqual({ estado: 'limpio', motores: 1 });
    expect(interpretar({ malicious: 2 })).toEqual({ estado: 'sospechoso', motores: 2 });
    expect(interpretar({ malicious: 7 })).toEqual({ estado: 'peligroso', motores: 7 });
  });

  it('solo envía el nombre de la web, nunca el enlace, y no consulta webs oficiales', () => {
    expect(nombreConsulta('pago.correos-envio.top')).toBe('correos-envio.top');
    expect(nombreConsulta('pagina-falsa.github.io')).toBe('pagina-falsa.github.io');
    expect(nombreConsulta('github.io')).toBeNull();
    expect(nombreConsulta('www.correos.es')).toBeNull();
  });

  it('consulta el informe de dominio con la clave y guarda la respuesta', async () => {
    const fetcher = vi.fn(async () => respuesta(9));
    const r = await consultarVirusTotal('pago.correos-envio.top', 'clave', fetcher as unknown as typeof fetch);
    expect(r).toEqual({ estado: 'peligroso', motores: 9 });
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://www.virustotal.com/api/v3/domains/correos-envio.top');
    expect((init.headers as Record<string, string>)['x-apikey']).toBe('clave');
    await consultarVirusTotal('otra.correos-envio.top', 'clave', fetcher as unknown as typeof fetch);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('respeta el límite de 4 por minuto y descansa tras un 429', async () => {
    const fetcher = vi.fn(async () => respuesta(0));
    for (let i = 0; i < 5; i++) await consultarVirusTotal(`web${i}.com`, 'k', fetcher as unknown as typeof fetch, 1_000);
    expect(fetcher).toHaveBeenCalledTimes(4);
    reiniciarVirusTotal();
    const agotado = vi.fn(async () => new Response('', { status: 429 }));
    expect((await consultarVirusTotal('a.com', 'k', agotado as unknown as typeof fetch, 0)).estado).toBe('no_consultado');
    await consultarVirusTotal('b.com', 'k', agotado as unknown as typeof fetch, 10_000);
    expect(agotado).toHaveBeenCalledTimes(1);
  });

  it('distingue «no la conoce» de los errores y de la falta de clave', async () => {
    expect((await consultarVirusTotal('nueva.com', 'k', (async () => new Response('', { status: 404 })) as unknown as typeof fetch)).estado).toBe('desconocido');
    expect((await consultarVirusTotal('x.com', 'k', (async () => Promise.reject(new Error())) as unknown as typeof fetch)).estado).toBe('error');
    expect((await consultarVirusTotal('x.com', undefined)).estado).toBe('no_configurado');
  });
});

describe('POST /api/comprobar con todas las fuentes', () => {
  const ctx = { waitUntil: () => {} };
  let ip = 0;
  const pedir = (enlace: string) =>
    new Request('https://escudo.ejemplo.dev/api/comprobar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://escudo.ejemplo.dev', 'CF-Connecting-IP': `192.0.2.${++ip % 250}` },
      body: JSON.stringify({ enlace }),
    });
  beforeEach(() => {
    olvidarListas();
    reiniciarVirusTotal();
  });

  it('si la web ya está en una lista, no gasta cuota de VirusTotal', async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url.includes('virustotal')) throw new Error('no debería llamarse');
      return Response.json({ query_status: 'no_results' });
    });
    const r = await comprobar(pedir('https://correos-envio.top/pago'), { VIRUSTOTAL_API_KEY: 'k', ASSETS: almacenCon(['correos-envio.top']) }, ctx, fetcher as unknown as typeof fetch);
    const informe = await r.json<{ listas: string; virustotal: string }>();
    expect(informe.listas).toBe('listada');
    expect(informe.virustotal).toBe('no_consultado');
  });

  it('un acortador cuyo destino no se conoce no sale «listado» aunque esté en una lista antigua', async () => {
    const fetcher = vi.fn(async () => new Response(null, { status: 404 }));
    const r = await comprobar(pedir('https://bit.ly/enlace-caducado'), { ASSETS: almacenCon(['bit.ly']) }, ctx, fetcher as unknown as typeof fetch);
    const informe = await r.json<{ listas: string }>();
    expect(informe.listas).not.toBe('listada');
  });

  it('pide segunda opinión a VirusTotal cuando nada la ha marcado', async () => {
    const fetcher = vi.fn(async (url: string) => {
      if (url.includes('virustotal')) return Response.json({ data: { attributes: { last_analysis_stats: { malicious: 4 } } } });
      return Response.json({ query_status: 'no_results' });
    });
    const r = await comprobar(pedir('https://pedidos-seguimiento.example/x'), { VIRUSTOTAL_API_KEY: 'k', ASSETS: almacenCon(['otra.com']) }, ctx, fetcher as unknown as typeof fetch);
    const informe = await r.json<{ listas: string; virustotal: string; virustotalMotores: number }>();
    expect(informe.listas).toBe('limpio');
    expect(informe.virustotal).toBe('peligroso');
    expect(informe.virustotalMotores).toBe(4);
  });
});

describe('lista de webs de engaño: lo que nunca se marca entero', () => {
  it('no marca un acortador (se revisa el destino)', async () => {
    const { sePuedeMarcar } = await import('../../scripts/generar-listas.ts');
    for (const host of ['bit.ly', 'tinyurl.com', 't.co', 'cutt.ly', 'share.google']) expect(sePuedeMarcar(host)).toBe(false);
    expect(sePuedeMarcar('correos-envio-pendiente.top')).toBe(true);
  });
});
