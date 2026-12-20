import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import type { InformeProducto } from '../../src/lib/compras/tipos';
import type { ServicioIA } from '../../worker/ia';
import { analizarProducto, analizarTextoProducto, olvidarMemoriaProductos } from '../../worker/producto';
import { detectarPublicidad, textoParaPublicidad } from '../../worker/publicidad';

// Páginas inventadas que imitan la estructura de anuncios engañosos reales.
const pagina = (nombre: string): string => readFileSync(`${import.meta.dirname}/../datos/paginas/${nombre}`, 'utf8');

describe('detectarPublicidad', () => {
  it('reconoce un publirreportaje disfrazado de noticia', () => {
    const pistas = detectarPublicidad(textoParaPublicidad(pagina('publirreportaje.html')));
    expect(pistas).toEqual(
      expect.arrayContaining([
        'publirreportaje', 'personas-modelo', 'descuento-exagerado', 'urgencia',
        'testimonios-repetidos', 'promesa-milagro', 'fuera-ue', 'redirige-a-tienda',
      ]),
    );
  });

  it('reconoce una tienda de embudo en inglés con suscripción', () => {
    const pistas = detectarPublicidad(textoParaPublicidad(pagina('embudo-en.html')));
    expect(pistas).toEqual(expect.arrayContaining(['publirreportaje', 'personas-modelo', 'descuento-exagerado', 'urgencia', 'suscripcion']));
  });

  it('no marca una tienda normal con una rebaja pequeña', () => {
    expect(detectarPublicidad(textoParaPublicidad(pagina('tienda-normal.html')))).toEqual([]);
  });

  it('no lee el texto de los scripts', () => {
    const html = '<html><body><p>Hola</p><script>const a = "free trial cancel subscription advertorial";</script></body></html>';
    expect(detectarPublicidad(textoParaPublicidad(html))).toEqual([]);
  });

  it('cuenta los testimonios aunque estén repetidos', () => {
    expect(detectarPublicidad('Compra verificada. Compra verificada.')).not.toContain('testimonios-repetidos');
    expect(detectarPublicidad('Compra verificada. Compra verificada. Compra verificada.')).toContain('testimonios-repetidos');
  });

  it('es rápido con textos enormes', () => {
    const inicio = performance.now();
    detectarPublicidad('compra verificada 70 % '.repeat(50_000));
    expect(performance.now() - inicio).toBeLessThan(200);
  });
});

describe('/api/producto y /api/producto-texto', () => {
  const ctx = { waitUntil: () => {} };
  let ip = 0;
  const pedir = (ruta: string, cuerpo: unknown) =>
    new Request(`https://escudo.ejemplo.dev${ruta}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://escudo.ejemplo.dev', 'CF-Connecting-IP': `198.51.100.${++ip % 250}` },
      body: JSON.stringify(cuerpo),
    });

  it('devuelve las pistas de publicidad aunque la página no parezca una tienda', async () => {
    olvidarMemoriaProductos();
    const fetcher = vi.fn(async () => new Response(pagina('publirreportaje.html'), { headers: { 'Content-Type': 'text/html' } }));
    const r = await analizarProducto(pedir('/api/producto', { enlace: 'https://lp.anuncios-ejemplo.com/adv-es' }), {}, ctx, fetcher as unknown as typeof fetch);
    const informe = await r.json<InformeProducto>();
    expect(informe.estadoPagina).toBe('no_es_tienda');
    expect(informe.publicidad).toContain('publirreportaje');
  });

  it('analiza el texto de una captura con la IA', async () => {
    const ia: ServicioIA = { run: async () => ({ response: { opiniones_producto: 1, precio: 12 } }) };
    const texto = 'Lámpara solar 12,00 € · 1 opinión · Envío en 15-25 días · Tiempo limitado';
    const r = await analizarTextoProducto(pedir('/api/producto-texto', { texto }), { AI: ia });
    const informe = await r.json<InformeProducto>();
    expect(informe.estadoPagina).toBe('leida');
    expect(informe.datos?.opinionesProducto).toBe(1);
    expect(informe.publicidad).toContain('urgencia');
  });

  it('rechaza textos vacíos', async () => {
    const r = await analizarTextoProducto(pedir('/api/producto-texto', { texto: ' ' }), {});
    expect(r.status).toBe(400);
  });
});
