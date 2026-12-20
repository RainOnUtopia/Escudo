import { describe, expect, it } from 'vitest';
import { servidorDe, websDeAlertas } from '../../scripts/generar-inversion';
import { trocear } from '../../scripts/generar-listas';
import { consultarInversion, olvidarInversion } from '../../worker/inversion';
import { analizarEnlace } from '../../src/lib/enlaces/analizarEnlace';
import { combinarInforme } from '../../src/lib/enlaces/combinarInforme';

describe('lista de webs de inversión advertidas', () => {
  it('saca las webs de la lista de alertas, sin plataformas ni webs conocidas', () => {
    const datos = [
      { websites: ['https://www.inversion-falsa-ejemplo.com/registro', 'platform.trading-ejemplo.io'] },
      { websites: ['https://www.facebook.com/paginafalsa', 'https://t.me/grupo'] },
      { websites: null },
      { websites: ['http://www.roto.'] },
    ];
    expect([...websDeAlertas(datos)].sort()).toEqual(['inversion-falsa-ejemplo.com', 'platform.trading-ejemplo.io']);
    expect(servidorDe('www.Ejemplo.com/about/')).toBe('ejemplo.com');
    expect(websDeAlertas('no es una lista').size).toBe(0);
  });

  it('el Worker encuentra el servidor y su dominio', async () => {
    olvidarInversion();
    const trozos = trocear(['trading-ejemplo.io', 'platform.otro-ejemplo.com']);
    const almacen = {
      fetch: async (r: Request | string) => {
        const ruta = new URL(typeof r === 'string' ? r : r.url).pathname;
        if (ruta.endsWith('info.json')) return Response.json({ entradas: 2, bytesHuella: 8 });
        return new Response(trozos[parseInt(ruta.slice(-6, -4), 16)], { headers: { 'Content-Type': 'application/octet-stream' } });
      },
    };
    expect(await consultarInversion(almacen, 'app.trading-ejemplo.io')).toBe('advertida');
    expect(await consultarInversion(almacen, 'platform.otro-ejemplo.com')).toBe('advertida');
    expect(await consultarInversion(almacen, 'otro-ejemplo.com')).toBe('limpio');
    expect(await consultarInversion(undefined, 'x.com')).toBe('no_disponible');
  });

  it('sale en rojo en la app', () => {
    const local = analizarEnlace('https://trading-ejemplo.io/registro')!;
    const r = combinarInforme(local, { safeBrowsing: 'limpio', urlhaus: 'limpio', dominioCreado: null, inversion: 'advertida' });
    expect(r.veredicto).toBe('rojo');
    expect(r.senales[0]!.titulo).toBe('Un supervisor financiero advierte sobre esta web');
  });
});
