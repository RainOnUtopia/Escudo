import { describe, expect, it, vi } from 'vitest';
import { combinarCondiciones } from '../../src/lib/compras/condiciones';
import type { ResultadoPaginaCondiciones } from '../../src/lib/compras/tipos';
import {
  analizarCondiciones,
  analizarMetaShopify,
  analizarTextoCondiciones,
  buscarPaginasCondiciones,
  detectarPlataforma,
  detectarTecnicas,
} from '../../worker/condiciones';

// Textos inventados que imitan condiciones reales.
const REVENTA = `Refund Policy
We have a 30-day return policy. Customers are responsible for return shipping costs.
To be eligible, you must send us an unboxing video of the package.
Please send the item back to our warehouse address: Room 5, Building 3, Shenzhen, Guangdong, China.
Shipping: orders are shipped from our warehouses in China. Processing time: 3-7 business days.
Delivery time: 10-25 business days. Contact us at storehelp2024@gmail.com.
[Your store name] reserves the right to change this policy.`;

const SERIA = `Devoluciones y envíos
Dispones de 30 días naturales para devolver tu pedido. No se aceptan devoluciones de productos personalizados.
Una vez enviado el pedido, no se puede cancelar.
Enviamos desde nuestro almacén en Madrid. La entrega se realiza en 24-48 horas o 2-3 días laborables.
Calzados Ejemplo S.L., NIF: B12345674, inscrita en el Registro Mercantil de Madrid.
Tel. 912 345 678 · atencion@calzados-ejemplo.es`;

const MALA = `Condiciones de venta
No aceptamos devoluciones. Si hay un problema, el reembolso se hará en forma de vale para la tienda.
Los pedidos no pueden cancelarse.`;

const url = (ruta: string) => new URL(`https://tienda-ejemplo.com${ruta}`);

describe('analizarTextoCondiciones', () => {
  it('detecta las condiciones típicas de una tienda de reventa', () => {
    const r = analizarTextoCondiciones(REVENTA, url('/policies/refund-policy'));
    expect(r.hallazgos).toEqual(
      expect.arrayContaining([
        'devolucion-pagas-tu', 'devolucion-lejos', 'video-desembalaje', 'envio-desde-asia', 'preparacion-larga', 'plantilla', 'correo-gratuito',
      ]),
    );
    expect(r.devolucionDias).toBe(30);
    expect(r.entregaDiasMax).toBe(25);
    expect(r.empresa).toBe(false);
  });

  it('reconoce una tienda seria sin falsas alarmas', () => {
    const r = analizarTextoCondiciones(SERIA, url('/aviso-legal'));
    expect(r.hallazgos).not.toContain('sin-devoluciones');
    expect(r.hallazgos).not.toContain('sin-cancelacion');
    expect(r.hallazgos).toEqual(expect.arrayContaining(['envio-europa', 'telefono']));
    expect(r.devolucionDias).toBe(30);
    expect(r.empresa).toBe(true);
    expect(r.esLegal).toBe(true);
  });

  it('detecta que no aceptan devoluciones, solo vales y sin cancelación', () => {
    const r = analizarTextoCondiciones(MALA, url('/condiciones-de-venta'));
    expect(r.hallazgos).toEqual(expect.arrayContaining(['sin-devoluciones', 'solo-vale', 'sin-cancelacion']));
  });

  it('no confunde el plazo del reembolso con el plazo para devolver', () => {
    const r = analizarTextoCondiciones('Devoluciones: el reembolso se hará en un plazo de 5-7 días.', url('/devoluciones'));
    expect(r.devolucionDias).toBeNull();
  });

  it('es rápido con textos enormes', () => {
    const inicio = performance.now();
    analizarTextoCondiciones('devolucion 9 dias china address no se puede cancelar 1-2 dias '.repeat(5000), url('/x'));
    expect(performance.now() - inicio).toBeLessThan(300);
  });
});

describe('combinarCondiciones', () => {
  const pagina = (extra: Partial<ResultadoPaginaCondiciones>): ResultadoPaginaCondiciones => ({
    leida: true, hallazgos: [], devolucionDias: null, entregaDiasMax: null, empresa: false, esLegal: false, ...extra,
  });

  it('decide plazos y empresa juntando todas las páginas', () => {
    const r = combinarCondiciones([
      pagina({ devolucionDias: 7, entregaDiasMax: 25 }),
      pagina({ esLegal: true }),
    ]);
    expect(r.hallazgos).toEqual(expect.arrayContaining(['devolucion-corta', 'envio-muy-largo', 'sin-empresa']));
  });

  it('la empresa puede figurar en cualquier página', () => {
    const r = combinarCondiciones([pagina({ esLegal: true }), pagina({ empresa: true, devolucionDias: 30 })]);
    expect(r.hallazgos).toEqual(['devolucion-ok', 'empresa-ok']);
  });
});

describe('en la página del producto', () => {
  const HTML = `<html><body><h1>Lámpara</h1>
  <script src="https://cdn.shopify.com/s/files/tema.js"></script><script src="https://cdn.alireviews.io/widget.js"></script>
  <script src="https://apps.hextom.com/countdown.js"></script>
  <footer>
    <a href="/pages/envios">Envíos</a> <a href="/pages/devoluciones">Cambios y devoluciones</a>
    <a href="/pages/privacidad">Política de privacidad</a> <a href="https://otra-web.com/terms">Términos</a>
    <a href="mailto:hola@tienda-ejemplo.com">Escríbenos</a>
  </footer></body></html>`;

  it('encuentra sus condiciones (solo de la misma web) y añade las de Shopify', () => {
    const paginas = buscarPaginasCondiciones(HTML, url('/products/lampara'), 'shopify');
    expect(paginas).toEqual([
      'https://tienda-ejemplo.com/pages/devoluciones',
      'https://tienda-ejemplo.com/pages/envios',
      'https://tienda-ejemplo.com/policies/legal-notice',
      'https://tienda-ejemplo.com/policies/terms-of-service',
    ]);
  });

  it('reconoce la plataforma y las herramientas de reventa y de prisa', () => {
    expect(detectarPlataforma(HTML)).toBe('shopify');
    expect(detectarTecnicas(HTML)).toEqual(['dropshipping', 'urgencia-automatica']);
    expect(detectarTecnicas('<html><body>Tienda normal</body></html>')).toEqual([]);
  });

  it('lee el país de una tienda Shopify', () => {
    expect(analizarMetaShopify('{"name":"x","country":"CN"}')).toEqual(['tienda-asia']);
    expect(analizarMetaShopify('{"name":"x","country":"ES"}')).toEqual([]);
    expect(analizarMetaShopify('no es json')).toEqual([]);
  });
});

describe('/api/condiciones', () => {
  let ip = 0;
  const pedir = (cuerpo: unknown) =>
    new Request('https://escudo.ejemplo.dev/api/condiciones', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://escudo.ejemplo.dev', 'CF-Connecting-IP': `192.0.2.${++ip % 250}` },
      body: JSON.stringify(cuerpo),
    });

  it('lee una página de condiciones de la misma web', async () => {
    const fetcher = vi.fn(async () => new Response(`<html><body><p>${MALA}</p></body></html>`, { headers: { 'Content-Type': 'text/html' } }));
    const r = await analizarCondiciones(
      pedir({ origen: 'https://tienda-ejemplo.com/p/1', pagina: 'https://tienda-ejemplo.com/condiciones' }),
      fetcher as unknown as typeof fetch,
    );
    const d = await r.json<ResultadoPaginaCondiciones>();
    expect(d.leida).toBe(true);
    expect(d.hallazgos).toContain('sin-devoluciones');
  });

  it('no lee páginas de otras webs ni direcciones internas', async () => {
    const fetcher = vi.fn();
    for (const pagina of ['https://otra-web.com/x', 'http://127.0.0.1/condiciones']) {
      const r = await analizarCondiciones(pedir({ origen: 'https://tienda-ejemplo.com/p/1', pagina }), fetcher as unknown as typeof fetch);
      expect(r.status).toBe(400);
    }
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('lee el meta.json de Shopify', async () => {
    const fetcher = vi.fn(async () => new Response('{"country":"HK"}', { headers: { 'Content-Type': 'application/json' } }));
    const r = await analizarCondiciones(
      pedir({ origen: 'https://tienda-ejemplo.com/p/1', pagina: 'https://tienda-ejemplo.com/meta.json' }),
      fetcher as unknown as typeof fetch,
    );
    expect((await r.json<ResultadoPaginaCondiciones>()).hallazgos).toEqual(['tienda-asia']);
  });
});

describe('plazos de entrega', () => {
  it('usa el plazo de España si lo indica y no cuenta lo que tarda una devolución', () => {
    const texto = `Estimated delivery times: Germany: 3–7 days. Spain: 5–9 days. Morocco: 13–17 days.
    Return transit typically takes 14–30 days.`;
    expect(analizarTextoCondiciones(texto, url('/shipping')).entregaDiasMax).toBe(9);
  });

  it('sin plazo de España, toma el mayor plazo de entrega', () => {
    const texto = 'Envío: la entrega se realiza en 10-20 días hábiles. El reembolso tarda 5-30 días.';
    expect(analizarTextoCondiciones(texto, url('/envios')).entregaDiasMax).toBe(20);
  });
});
