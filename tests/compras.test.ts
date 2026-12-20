import { describe, expect, it } from 'vitest';
import { evaluarCompra, frasesDatos } from '../src/lib/compras/evaluarCompra';
import { buscarTienda, enlaceOpiniones, pareceProducto } from '../src/lib/compras/tiendas';
import type { DatosCompra } from '../src/lib/compras/tipos';
import { analizarEnlace } from '../src/lib/enlaces/analizarEnlace';

const JOOM =
  'https://www.joom.com/es/products/6748207b0f8f210197c9a281?currency=EUR&utm_freeze_token=eyJraWQiOiJ2MSIsInR5cCI6IkpXVCJ9.pagologinverify&gclid=CjwKCAiA';

function datos(extra: Partial<DatosCompra> = {}): DatosCompra {
  return {
    producto: null, precio: null, moneda: null, gastosEnvio: null, entregaDiasMin: null, entregaDiasMax: null,
    formasPago: [], vendedor: null, notaVendedor: null, opinionesProducto: null, notaProducto: null, devolucionDias: null,
    ...extra,
  };
}

describe('el caso de Joom', () => {
  const enlace = analizarEnlace(JOOM)!;
  const tienda = buscarTienda(enlace.dominio);

  it('el enlace en sí no da falsos avisos por los códigos de seguimiento', () => {
    expect(enlace.veredicto).toBe('verde');
    expect(enlace.senales.map((s) => s.id)).not.toContain('palabras');
  });

  it('se reconoce como tienda y como página de producto', () => {
    expect(tienda?.nombre).toBe('Joom');
    expect(pareceProducto(JOOM)).toBe(true);
  });

  it('sale en ámbar: varios vendedores, envío largo y casi sin opiniones', () => {
    const r = evaluarCompra(
      enlace,
      datos({
        producto: 'Pijama kigurumi oso',
        precio: 35, moneda: 'EUR', gastosEnvio: 4, entregaDiasMin: 8, entregaDiasMax: 13,
        formasPago: ['tarjeta', 'paypal', 'apple_pay', 'google_pay', 'plazos'],
        vendedor: 'MILU', notaVendedor: 4.4, opinionesProducto: 4,
      }),
      tienda,
    );
    expect(r.veredicto).toBe('ambar');
    expect(r.senales.map((s) => s.id)).toEqual(['varios-vendedores', 'envio-largo', 'pocas-opiniones']);
    expect(r.comprobaciones.map((c) => c.id)).toEqual(['tienda-conocida', 'pago-seguro']);
    expect(r.datosLeidos).toEqual([
      'Producto: Pijama kigurumi oso',
      'Precio: 35€ más 4€ de envío',
      'Llega en 8 a 13 días',
      'Se puede pagar con: tarjeta, PayPal, Apple Pay, Google Pay, pago a plazos',
      'Vendedor: MILU (nota 4,4 de 5)',
      'Opiniones de este producto: 4',
    ]);
  });

  it('sin datos de la página sigue dando un resultado útil', () => {
    const r = evaluarCompra(enlace, null, tienda);
    expect(r.veredicto).toBe('verde');
    expect(r.datosLeidos).toEqual([]);
    expect(r.senales.map((s) => s.id)).toEqual(['varios-vendedores']);
  });
});

describe('reglas de compra', () => {
  const tiendaDesconocida = analizarEnlace('https://zapateria-lopez.com/producto/123')!;

  it('rojo si solo deja pagar por transferencia o Bizum', () => {
    const r = evaluarCompra(tiendaDesconocida, datos({ formasPago: ['transferencia', 'bizum'] }), undefined);
    expect(r.veredicto).toBe('rojo');
    expect(r.senales[0]!.titulo).toBe('Solo deja pagar por transferencia o Bizum');
  });

  it('no avisa del pago si además acepta tarjeta', () => {
    const r = evaluarCompra(tiendaDesconocida, datos({ formasPago: ['transferencia', 'tarjeta'] }), undefined);
    expect(r.senales.map((s) => s.id)).not.toContain('pago-arriesgado');
  });

  it('ámbar si el vendedor tiene mala nota', () => {
    const r = evaluarCompra(tiendaDesconocida, datos({ notaVendedor: 3.1 }), undefined);
    expect(r.veredicto).toBe('ambar');
    expect(r.senales[0]!.titulo).toBe('El vendedor tiene una nota baja (3,1 de 5)');
  });

  it('ámbar si el producto tiene mala nota con suficientes opiniones', () => {
    const r = evaluarCompra(tiendaDesconocida, datos({ notaProducto: 2.8, opinionesProducto: 120 }), undefined);
    expect(r.senales.map((s) => s.id)).toContain('nota-producto-baja');
  });

  it('una tienda desconocida sin más señales no se marca como peligrosa', () => {
    expect(evaluarCompra(tiendaDesconocida, datos({ formasPago: ['tarjeta'] }), undefined).veredicto).toBe('verde');
  });

  it('las señales graves del enlace mandan sobre todo lo demás', () => {
    const falsa = analizarEnlace('https://amaz0n-ofertas.top/producto/1')!;
    expect(evaluarCompra(falsa, datos({ formasPago: ['tarjeta'] }), undefined).veredicto).toBe('rojo');
  });
});

describe('frasesDatos', () => {
  it('dice «envío gratis» y la devolución en palabras sencillas', () => {
    expect(frasesDatos(datos({ precio: 19.9, gastosEnvio: 0, devolucionDias: 30, opinionesProducto: 0 }))).toEqual([
      'Precio: 19,90€, envío gratis',
      'Opiniones de este producto: ninguna',
      'Se puede devolver en 30 días',
    ]);
  });
});

describe('tiendas', () => {
  it('reconoce Amazon por su dominio', () => {
    expect(buscarTienda('amazon.es')?.tipo).toBe('mixta');
    expect(buscarTienda('amazon-es.com')).toBeUndefined();
  });

  it('distingue páginas de producto', () => {
    expect(pareceProducto('https://www.amazon.es/dp/B0ABC123')).toBe(true);
    expect(pareceProducto('https://www.aliexpress.com/item/1005006.html')).toBe(true);
    expect(pareceProducto('https://www.renfe.com/es/es')).toBe(false);
  });

  it('crea el enlace a las opiniones de Trustpilot', () => {
    expect(enlaceOpiniones('joom.com')).toBe('https://es.trustpilot.com/review/joom.com');
  });
});
