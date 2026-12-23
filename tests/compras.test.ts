import { describe, expect, it } from 'vitest';
import { evaluarCompra, frasesDatos } from '../src/lib/compras/evaluarCompra';
import { buscarTienda, enlaceOpiniones } from '../src/lib/compras/tiendas';
import type { DatosCompra } from '../src/lib/compras/tipos';
import { analizarEnlace } from '../src/lib/enlaces/analizarEnlace';
import { combinarInforme } from '../src/lib/enlaces/combinarInforme';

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

  it('se reconoce como tienda conocida', () => {
    expect(tienda?.nombre).toBe('Joom');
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
    expect(r.comprobaciones.map((c) => c.id)).toEqual(['tienda-conocida', 'pago-seguro', 'precio-normal']);
    expect(r.datosLeidos).toEqual([
      'Producto: Pijama kigurumi oso',
      'Precio: 35€ más 4€ de envío',
      'Llega en 8 a 13 días',
      'Se puede pagar con: tarjeta, PayPal, Apple Pay, Google Pay, pago a plazos',
      'Vendedor: MILU (nota 4,4 de 5)',
      'Opiniones de este producto: 4',
    ]);
  });

  it('si no se puede leer la página, nunca da el visto bueno', () => {
    const r = evaluarCompra(enlace, null, tienda, { estadoPagina: 'bloqueada' });
    expect(r.veredicto).toBe('ambar');
    expect(r.datosLeidos).toEqual([]);
    expect(r.senales.map((s) => s.id)).toEqual(['sin-datos', 'varios-vendedores', 'envio-lejano']);
  });

  it('rojo con una sola opinión en un mercado con envío desde lejos', () => {
    const r = evaluarCompra(
      enlace,
      datos({ precio: 20, entregaDiasMax: 20, formasPago: ['tarjeta'], opinionesProducto: 1, notaProducto: 5 }),
      tienda,
    );
    expect(r.veredicto).toBe('rojo');
    expect(r.senales[0]).toMatchObject({ id: 'pocas-opiniones', gravedad: 'media', titulo: 'Solo tiene 1 opinión' });
  });
});

describe('condiciones de la tienda', () => {
  const enlace = analizarEnlace('https://tienda-ejemplo.com/producto')!;
  const base = { estadoPagina: 'leida' as const, paginasCondiciones: ['https://tienda-ejemplo.com/devoluciones'] };

  it('rojo si no aceptan devoluciones', () => {
    const r = evaluarCompra(enlace, datos({ formasPago: ['tarjeta'] }), undefined, {
      ...base,
      condiciones: { leidas: 1, hallazgos: ['sin-devoluciones'], devolucionDias: null, entregaDiasMax: null },
    });
    expect(r.veredicto).toBe('rojo');
    expect(r.senales[0]!.titulo).toBe('No aceptan devoluciones');
  });

  it('rojo con tienda de reventa y empresa sin identificar', () => {
    const r = evaluarCompra(enlace, datos({ formasPago: ['tarjeta'] }), undefined, {
      ...base,
      tecnicas: ['dropshipping'],
      condiciones: { leidas: 2, hallazgos: ['sin-empresa', 'envio-desde-asia'], devolucionDias: 30, entregaDiasMax: 25 },
    });
    expect(r.veredicto).toBe('rojo');
    expect(r.senales.map((s) => s.id)).toEqual(
      expect.arrayContaining(['tecnica-dropshipping', 'condiciones-sin-empresa', 'condiciones-envio-desde-asia']),
    );
  });

  it('avisa si una tienda desconocida no enlaza ninguna condición', () => {
    const r = evaluarCompra(enlace, datos({ formasPago: ['tarjeta'] }), undefined, { estadoPagina: 'leida', paginasCondiciones: [] });
    expect(r.senales.map((s) => s.id)).toContain('sin-condiciones');
    expect(r.veredicto).not.toBe('verde');
  });
});

describe('anuncios engañosos', () => {
  it('rojo si la página reconoce que es un publirreportaje', () => {
    const enlace = analizarEnlace('https://lp.ratgeber-gadgets.com/fgu-adv-es-v9?rtkcid=6aee&rtkcmpid=6ae8')!;
    const r = evaluarCompra(enlace, null, undefined, { estadoPagina: 'no_es_tienda', publicidad: ['publirreportaje', 'urgencia'] });
    expect(r.veredicto).toBe('rojo');
    expect(r.senales[0]!.titulo).toBe('Es un anuncio disfrazado');
    expect(r.senales.map((s) => s.id)).toContain('pagina-anuncio');
    expect(r.senales.map((s) => s.id)).not.toContain('sin-datos');
  });

  it('rojo con varias pistas moderadas juntas', () => {
    const enlace = analizarEnlace('https://tienda-ejemplo.com/producto')!;
    const r = evaluarCompra(enlace, datos({ formasPago: ['tarjeta'], opinionesProducto: 500 }), undefined, {
      estadoPagina: 'leida',
      publicidad: ['personas-modelo', 'suscripcion'],
    });
    expect(r.veredicto).toBe('rojo');
  });

  it('una rebaja grande en una tienda conocida no basta para el rojo', () => {
    const enlace = analizarEnlace('https://www.elcorteingles.es/moda/abrigo')!;
    const tienda = buscarTienda(enlace.dominio);
    const r = evaluarCompra(enlace, datos({ formasPago: ['tarjeta'], opinionesProducto: 80 }), tienda, {
      estadoPagina: 'leida',
      publicidad: ['descuento-exagerado'],
    });
    expect(r.veredicto).not.toBe('rojo');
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

  it('una tienda desconocida sin garantías confirmadas no sale en verde', () => {
    const r = evaluarCompra(tiendaDesconocida, datos({ formasPago: ['tarjeta'] }), undefined);
    expect(r.veredicto).toBe('ambar');
    expect(r.senales.map((s) => s.id)).toContain('sin-garantias');
  });

  it('una tienda desconocida con devoluciones y empresa identificada sí sale en verde', () => {
    const r = evaluarCompra(tiendaDesconocida, datos({ formasPago: ['tarjeta'] }), undefined, {
      estadoPagina: 'leida',
      paginasCondiciones: ['https://zapateria-lopez.com/devoluciones'],
      condiciones: { leidas: 2, hallazgos: ['devolucion-ok', 'empresa-ok', 'envio-europa'], devolucionDias: 30, entregaDiasMax: 3 },
    });
    expect(r.veredicto).toBe('verde');
    expect(r.comprobaciones.map((c) => c.texto)).toContain('Sus condiciones permiten devolverlo en 30 días.');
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

  it('crea el enlace a las opiniones de Trustpilot', () => {
    expect(enlaceOpiniones('joom.com')).toBe('https://es.trustpilot.com/review/joom.com');
  });
});

describe('precios imposibles', () => {
  const enlace = analizarEnlace('https://ofertas-ejemplo.com/p/1')!;
  const evaluar = (producto: string, precio: number, url = enlace) =>
    evaluarCompra(url, datos({ producto, precio, moneda: 'EUR', formasPago: ['tarjeta'] }), undefined);

  it('rojo con un iPhone reciente a precio de risa', () => {
    const r = evaluar('Apple iPhone 16 Pro 256 GB Titanio', 99);
    expect(r.veredicto).toBe('rojo');
    expect(r.senales[0]!.titulo).toBe('Precio demasiado bueno para ser verdad');
  });

  it.each([
    ['Funda de silicona para iPhone 16 Pro', 12],
    ['Cable USB-C compatible con MacBook', 9],
    ['Thermomix TM6', 1499],
    ['Zapatillas Nike Air Max 90', 89],
    ['Juego para PS5: carreras', 30],
  ])('no avisa con «%s» a %s €', (producto, precio) => {
    expect(evaluar(producto, precio).senales.map((s) => s.id)).not.toContain('precio-imposible');
  });

  it('en webs de segunda mano avisa sin dar rojo por sí solo', () => {
    const wallapop = analizarEnlace('https://es.wallapop.com/item/iphone-16-pro-123')!;
    const r = evaluar('iPhone 16 Pro', 120, wallapop);
    expect(r.senales.find((s) => s.id === 'precio-imposible')?.gravedad).toBe('media');
  });
});

describe('marcas copiadas en la página', () => {
  const evaluar = (url: string, nombresSitio: string[], extra: Partial<Parameters<typeof evaluarCompra>[3]> = {}) => {
    const enlace = analizarEnlace(url)!;
    return evaluarCompra(enlace, datos({ formasPago: ['tarjeta'] }), buscarTienda(enlace.dominio), { estadoPagina: 'leida', nombresSitio, ...extra });
  };

  it('rojo si una web desconocida se llama Lidl', () => {
    const r = evaluar('https://ofertas-hogar-2026.shop/p/taladro', ['LIDL España', 'Lidl']);
    expect(r.veredicto).toBe('rojo');
    expect(r.senales[0]!.titulo).toBe('La página dice ser de Lidl');
  });

  it.each([
    ['https://www.lidl.es/p/taladro', ['Lidl']],
    ['https://www.zalando.es/nike-air-max', ['Zalando']],
    ['https://zapateria-lopez.com/p/1', ['Zapatería López', 'Calzados con descuento']],
    ['https://www.casarural-ejemplo.es/', ['Hacienda Los Olivos']],
  ])('no avisa en %s', (url, nombres) => {
    expect(evaluar(url, nombres).senales.map((s) => s.id)).not.toContain('marca-pagina');
  });
});

describe('opiniones sospechosas', () => {
  const enlace = () => analizarEnlace('https://tienda-ejemplo.com/producto')!;

  it('una sola pista es leve', () => {
    const r = evaluarCompra(enlace(), datos({ formasPago: ['tarjeta'] }), undefined, { estadoPagina: 'leida', opiniones: ['nota-perfecta'] });
    expect(r.senales.find((s) => s.id === 'opiniones-sospechosas')?.gravedad).toBe('baja');
  });

  it('varias pistas juntas son un aviso', () => {
    const r = evaluarCompra(enlace(), datos({ formasPago: ['tarjeta'] }), undefined, { estadoPagina: 'leida', opiniones: ['todas-cinco', 'mismo-dia'] });
    const senal = r.senales.find((s) => s.id === 'opiniones-sospechosas');
    expect(senal?.gravedad).toBe('media');
    expect(senal?.detalle).toContain('mismo día');
  });

  it('sin pistas no dice nada', () => {
    const r = evaluarCompra(enlace(), datos({ formasPago: ['tarjeta'] }), undefined, { estadoPagina: 'leida', opiniones: [] });
    expect(r.senales.map((s) => s.id)).not.toContain('opiniones-sospechosas');
  });
});

describe('web oficial de una marca sin ficha de tienda', () => {
  it('no la llama «desconocida» aunque la página no se deje leer', () => {
    const r = evaluarCompra(analizarEnlace('https://www.decathlon.es/es/p/zapatillas-123')!, null, undefined, { estadoPagina: 'bloqueada' });
    const ids = r.senales.map((s) => s.id);
    expect(ids).not.toContain('tienda-desconocida');
    expect(ids).not.toContain('sin-datos');
    expect(r.comprobaciones.map((c) => c.texto)).toContain('Es la web oficial de Decathlon.');
    expect(r.veredicto).toBe('verde');
  });

  it('una copia con el nombre de la marca sigue siendo desconocida', () => {
    const r = evaluarCompra(analizarEnlace('https://decathlon-outlet-es.shop/p/123')!, null, undefined, { estadoPagina: 'bloqueada' });
    expect(r.veredicto).not.toBe('verde');
  });
});

describe('webs reputadas (muy visitadas y con años de historia)', () => {
  const reputada = () => ({ ...analizarEnlace('https://www.perfumes-ejemplo.com/')!, reputada: true });
  const condiciones = (hallazgos: string[]) =>
    ({ leida: true, hallazgos, devolucionDias: null, entregaDiasMax: null, empresa: false, esLegal: true, nif: null, domicilio: false, registro: false }) as never;

  it('no salen en rojo por no encontrar la empresa en sus textos legales', () => {
    const r = evaluarCompra(reputada(), datos({ formasPago: ['tarjeta'] }), undefined, {
      estadoPagina: 'leida',
      paginasCondiciones: ['https://www.perfumes-ejemplo.com/aviso-legal'],
      condiciones: condiciones(['sin-empresa', 'sin-domicilio']),
      publicidad: ['descuento-exagerado', 'urgencia'],
    });
    expect(r.veredicto).not.toBe('rojo');
    expect(r.senales.map((s) => s.id)).not.toContain('tienda-desconocida');
    expect(r.reputada).toBe(true);
  });

  it('sí salen en rojo con una señal grave', () => {
    const r = evaluarCompra(reputada(), datos({ formasPago: ['transferencia'] }), undefined, { estadoPagina: 'leida' });
    expect(r.veredicto).toBe('rojo');
  });

  it('una web sin reputación con las mismas señales sí sale en rojo', () => {
    const r = evaluarCompra(analizarEnlace('https://www.perfumes-ejemplo.com/')!, datos({ formasPago: ['tarjeta'] }), undefined, {
      estadoPagina: 'leida',
      paginasCondiciones: ['https://www.perfumes-ejemplo.com/aviso-legal'],
      condiciones: condiciones(['sin-empresa', 'sin-domicilio']),
      publicidad: ['descuento-exagerado', 'urgencia'],
    });
    expect(r.veredicto).toBe('rojo');
  });
});

describe('reputación al combinar el informe del servidor', () => {
  const remoto = (extra: object) => ({
    safeBrowsing: 'limpio', urlhaus: 'limpio', dominioCreado: null, listas: 'limpio', virustotal: 'no_consultado', inversion: 'limpio', ...extra,
  }) as never;
  it('muy visitada y con 18 años: reputada', () => {
    const r = combinarInforme(analizarEnlace('https://www.perfumes-ejemplo.com/')!, remoto({ popular: true, dominioCreado: '2008-05-01T00:00:00Z' }));
    expect(r.reputada).toBe(true);
  });
  it('muy visitada pero nueva, o antigua pero poco visitada: no', () => {
    expect(combinarInforme(analizarEnlace('https://a-ejemplo.com/')!, remoto({ popular: true, dominioCreado: '2025-06-01T00:00:00Z' })).reputada).toBeUndefined();
    expect(combinarInforme(analizarEnlace('https://b-ejemplo.com/')!, remoto({ popular: false, archivadaDesde: '2005-01-01T00:00:00Z' })).reputada).toBeUndefined();
  });
  it('nunca si aparece en una lista de webs peligrosas', () => {
    expect(combinarInforme(analizarEnlace('https://c-ejemplo.com/')!, remoto({ popular: true, dominioCreado: '2008-01-01T00:00:00Z', listas: 'listada' })).reputada).toBeUndefined();
  });
});
