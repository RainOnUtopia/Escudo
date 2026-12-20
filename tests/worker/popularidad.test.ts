import { deflateRawSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { fechaArchivo, olvidarArchivo, primeraCopiaArchivada } from '../../worker/archivo';
import { descomprimirZip, leerRanking } from '../../scripts/generar-popularidad';
import { trocear } from '../../scripts/generar-listas';
import { esPopular, olvidarPopularidad } from '../../worker/popularidad';
import { combinarInforme } from '../../src/lib/enlaces/combinarInforme';
import { analizarEnlace } from '../../src/lib/enlaces/analizarEnlace';

/** ZIP mínimo con un archivo comprimido, como el de Tranco. */
function zip(nombre: string, texto: string): Buffer {
  const datos = deflateRawSync(Buffer.from(texto));
  const n = Buffer.from(nombre);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(datos.length, 18);
  local.writeUInt16LE(n.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(datos.length, 20);
  central.writeUInt16LE(n.length, 28);
  central.writeUInt32LE(0, 42);
  const inicioCentral = local.length + n.length + datos.length;
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt32LE(inicioCentral, 16);
  return Buffer.concat([local, n, datos, central, n, fin]);
}

describe('lista de webs más visitadas', () => {
  it('lee el ranking dentro del ZIP y respeta el límite', () => {
    const csv = '1,google.com\n2,www.Ejemplo-Tienda.es\n3,no valido\n4,tercera.com\n';
    expect([...leerRanking(descomprimirZip(zip('top-1m.csv', csv)), 2)]).toEqual(['google.com', 'ejemplo-tienda.es']);
  });

  it('el Worker encuentra el dominio registrable', async () => {
    olvidarPopularidad();
    const trozos = trocear(['tienda-popular.es']);
    const almacen = {
      fetch: async (r: Request | string) => {
        const ruta = new URL(typeof r === 'string' ? r : r.url).pathname;
        if (ruta.endsWith('info.json')) return Response.json({ entradas: 1, bytesHuella: 8 });
        const i = parseInt(ruta.slice(-6, -4), 16);
        return new Response(trozos[i], { headers: { 'Content-Type': 'application/octet-stream' } });
      },
    };
    expect(await esPopular(almacen, 'www.tienda-popular.es')).toBe(true);
    expect(await esPopular(almacen, 'otra-tienda.es')).toBe(false);
    expect(await esPopular(undefined, 'otra-tienda.es')).toBeNull();
  });

  it('se muestra como punto a favor y cuenta como garantía', () => {
    const local = analizarEnlace('https://tienda-popular.es/p/1')!;
    const r = combinarInforme(local, { safeBrowsing: 'limpio', urlhaus: 'limpio', dominioCreado: null, popular: true });
    expect(r.comprobaciones.map((c) => c.id)).toContain('popular');
  });
});

describe('archivo de Internet (dominios .es)', () => {
  it('lee la primera copia y la guarda un día', async () => {
    olvidarArchivo();
    const pedir = vi.fn(async () => new Response('[["timestamp"],["20150312093000"]]'));
    expect(await primeraCopiaArchivada('tienda-ejemplo.es', pedir as unknown as typeof fetch)).toBe('2015-03-12T09:30:00Z');
    await primeraCopiaArchivada('tienda-ejemplo.es', pedir as unknown as typeof fetch);
    expect(pedir).toHaveBeenCalledTimes(1);
    expect(String((pedir.mock.calls[0] as unknown[])[0])).toContain('url=tienda-ejemplo.es');
  });

  it('sin copias o con errores no deduce nada', async () => {
    olvidarArchivo();
    expect(await primeraCopiaArchivada('nueva.es', (async () => new Response('[]')) as unknown as typeof fetch)).toBeNull();
    expect(await primeraCopiaArchivada('otra.es', (async () => new Response('', { status: 503 })) as unknown as typeof fetch)).toBeNull();
    expect(fechaArchivo('2015')).toBeNull();
  });

  it('se muestra como dato, sin contarlo como garantía', () => {
    const local = analizarEnlace('https://tienda-ejemplo.es/')!;
    const r = combinarInforme(local, { safeBrowsing: 'limpio', urlhaus: 'limpio', dominioCreado: null, archivadaDesde: '2015-03-12T09:30:00Z' }, new Date('2026-12-20'));
    expect(r.comprobaciones.find((c) => c.id === 'archivo')?.texto).toBe('Hay copias de esta web en el archivo de Internet desde 2015.');
  });
});
