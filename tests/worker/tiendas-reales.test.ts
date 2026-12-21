/**
 * Banco de pruebas con webs reales (se ejecuta en la vigilancia diaria, no en las pruebas normales).
 *
 * Pasa cada web por el mismo camino que la app, contra el servidor publicado:
 * listas y antigüedad (/api/comprobar), lectura de la página (/api/producto) y sus
 * condiciones (/api/condiciones, /api/sello). Después aplica las mismas reglas de la app.
 *   - Una tienda fiable en rojo es una falsa alarma: fallo.
 *   - Una página de publicidad engañosa en verde es un engaño no detectado: fallo.
 * Las webs que no responden o no dejan leerse no cuentan.
 * Uso: VIGILAR_TIENDAS=1 URL_PRODUCCION=https://… npx vitest run tests/worker/tiendas-reales.test.ts
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { consultarCondiciones } from '../../src/lib/compras/condiciones';
import { contextoDe, evaluarCompra, veredictoCompra, veredictoReputada } from '../../src/lib/compras/evaluarCompra';
import { buscarTienda } from '../../src/lib/compras/tiendas';
import type { InformeProducto } from '../../src/lib/compras/tipos';
import { analizarEnlace } from '../../src/lib/enlaces/analizarEnlace';
import { combinarInforme } from '../../src/lib/enlaces/combinarInforme';
import type { InformeRemoto } from '../../src/lib/enlaces/tipos';
import { URL_PRODUCCION } from '../../scripts/produccion.ts';

const ACTIVA = process.env.VIGILAR_TIENDAS === '1';
const WEB = URL_PRODUCCION;
const PAUSA_MS = Number(process.env.PAUSA_MS ?? 10_000);
const CABECERAS = { Origin: WEB };

interface Banco {
  fiables: string[];
  anuncios: string[];
}

async function pedir<T>(ruta: string, cuerpo: unknown): Promise<T | null> {
  try {
    const r = await fetch(`${WEB}${ruta}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...CABECERAS },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(30_000),
    });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

interface Resultado {
  url: string;
  tipo: 'fiable' | 'anuncio';
  veredicto: string;
  motivos: string;
  fallo: boolean;
}

async function revisar(url: string, tipo: Resultado['tipo']): Promise<Resultado> {
  const local = analizarEnlace(url)!;
  const [remoto, informe] = await Promise.all([
    pedir<InformeRemoto>('/api/comprobar', { enlace: url }),
    pedir<InformeProducto>('/api/producto', { enlace: url }),
  ]);
  const enlace = remoto ? combinarInforme(local, remoto) : local;
  const legible = informe && (informe.estadoPagina === 'leida' || informe.estadoPagina === 'no_es_tienda');
  if (!legible) {
    return { url, tipo, veredicto: 'no se pudo leer', motivos: informe?.estadoPagina ?? 'sin respuesta', fallo: false };
  }
  const condiciones = await consultarCondiciones(informe, 20_000, WEB, CABECERAS);
  // Es la portada: no hay producto. «No hemos podido ver el producto» no aplica aquí.
  const evaluacion = evaluarCompra(enlace, informe.datos, buscarTienda(enlace.dominio), {
    ...contextoDe({ ...informe, estadoPagina: 'leida' }, condiciones),
  });
  const senales = evaluacion.senales.filter((s) => s.id !== 'sin-datos');
  const veredicto = evaluacion.reputada ? veredictoReputada(senales) : veredictoCompra(senales);
  const fallo = tipo === 'fiable' ? veredicto === 'rojo' : veredicto === 'verde';
  return { url, tipo, veredicto, motivos: senales.map((s) => s.titulo).join('; ') || '—', fallo };
}

describe.skipIf(!ACTIVA)('banco de pruebas con webs reales', () => {
  it('ninguna tienda fiable en rojo y ningún anuncio engañoso en verde', async () => {
    const banco = JSON.parse(readFileSync(`${import.meta.dirname}/../datos/tiendas-reales.json`, 'utf8')) as Banco;
    const lista = [...banco.fiables.map((u) => [u, 'fiable'] as const), ...banco.anuncios.map((u) => [u, 'anuncio'] as const)];
    const resultados: Resultado[] = [];
    for (const [url, tipo] of lista) {
      resultados.push(await revisar(url, tipo));
      await new Promise((r) => setTimeout(r, PAUSA_MS));
    }
    const fallos = resultados.filter((r) => r.fallo);
    const leidas = resultados.filter((r) => r.veredicto !== 'no se pudo leer').length;
    writeFileSync(
      'vigilancia-tiendas.md',
      [
        '',
        fallos.length === 0
          ? `✅ Banco de webs reales: sin errores (${leidas} de ${resultados.length} webs revisadas).`
          : `❌ Banco de webs reales: ${fallos.length} resultado(s) incorrecto(s). Las reglas pueden estar dando falsas alarmas o dejando pasar engaños.`,
        '',
        '| Web | Tipo | Resultado | Motivos |',
        '| --- | --- | --- | --- |',
        ...resultados.map((r) => `| ${r.url.replace(/^https?:\/\//, '').replace(/\./g, '[.]')} | ${r.tipo} | ${r.fallo ? '❌ ' : ''}${r.veredicto} | ${r.motivos.replace(/\|/g, '/')} |`),
      ].join('\n'),
    );
    expect(fallos.map((f) => `${f.url} → ${f.veredicto}`)).toEqual([]);
  }, 30 * 60_000);
});
