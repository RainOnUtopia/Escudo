import { describe, expect, it } from 'vitest';
import { contextoDe, evaluarCompra } from '../src/lib/compras/evaluarCompra';
import { construirFicha } from '../src/lib/compras/ficha';
import { compararPrecio, enlaceComparar, normalizarProducto, productoDudoso, productoEnDireccion, leerPrecio } from '../src/lib/compras/precioHabitual';
import { pareceCompra } from '../src/lib/compras/pareceCompra';
import { combinarInforme } from '../src/lib/enlaces/combinarInforme';
import type { DatosCompra, InformeProducto } from '../src/lib/compras/tipos';
import { analizarEnlace } from '../src/lib/enlaces/analizarEnlace';
import { apareceNumero, pagosEnTexto, sanearRespuestaIA, soloLoQueDice } from '../worker/ia';
import { fotoProducto, hayPrecio, pareceTienda } from '../worker/pagina';
import { detectarPublicidad } from '../worker/publicidad';

const comparar = (nombre: string, precio: number, moneda = 'EUR') => compararPrecio(normalizarProducto(nombre), precio, moneda);
const datos = (extra: Partial<DatosCompra>): DatosCompra => ({
  producto: null, precio: null, moneda: 'EUR', gastosEnvio: null, entregaDiasMin: null, entregaDiasMax: null, formasPago: [],
  vendedor: null, notaVendedor: null, opinionesProducto: null, notaProducto: null, devolucionDias: null, ...extra,
});
const ids = (r: { senales: { id: string }[] }) => r.senales.map((s) => s.id);

describe('compararPrecio', () => {
  it.each([
    ['Robot aspirador y friegasuelos láser', 19.99, 'muy-bajo'],
    ['Robot aspirador y friegasuelos láser', 249, 'normal'],
    ['Zapatillas de running mujer', 6, 'muy-bajo'],
    ['Zapatillas de running mujer', 14.99, 'bajo'],
    ['Abrigo de lana hombre', 9.95, 'muy-bajo'],
    ['Linterna táctica militar', 129, 'alto'],
    ['Masajeador de cuello', 39, 'normal'],
    ['Bicicleta eléctrica plegable', 89, 'muy-bajo'],
    ['Portátil HP 15 pulgadas', 49, 'muy-bajo'],
  ])('%s a %d € → %s', (nombre, precio, nivel) => {
    expect(comparar(nombre, precio)?.nivel).toBe(nivel);
  });

  it.each([
    ['Funda para portátil', 9], ['Bolsas para aspiradora', 8], ['Filtro para robot aspirador', 7], ['Correa para reloj inteligente', 6],
    ['Recambio de cepillo de dientes eléctrico', 5], ['Bicicleta de juguete', 12], ['Libro de cocina', 15], ['Televisor reacondicionado', 40],
  ])('no compara %s', (nombre, precio) => {
    expect(comparar(nombre, precio)).toBeNull();
  });

  it('los aparatos portátiles no son ordenadores', () => {
    expect(comparar('Ventilador portátil', 20)?.nombre).toBe('un ventilador');
    expect(comparar('Altavoz portátil bluetooth', 25)?.nombre).toBe('un altavoz');
    expect(comparar('Funda nórdica 150', 30)?.nivel).toBe('normal');
  });

  it('sin precio, en otra moneda o de un tipo desconocido no se inventa nada', () => {
    expect(compararPrecio('robot aspirador', null, 'EUR')).toBeNull();
    expect(comparar('Robot aspirador', 900, 'MXN')).toBeNull();
    expect(comparar('Cosa rara', 20)).toBeNull();
  });
});

describe('productoDudoso', () => {
  it.each([
    ['espray para el crecimiento del pelo', 'crecepelo'],
    ['HaloGrow Hair Spray', 'crecepelo'],
    ['Parches para adelgazar', 'adelgazar'],
    ['Ahorrador de luz enchufable', 'ahorrador-luz'],
    ['Mini aire acondicionado portátil', 'mini-aire'],
    ['Reloj inteligente que mide la glucosa', 'glucosa'],
    ['Corrector de juanetes', 'dolor'],
  ])('%s', (nombre, id) => {
    expect(productoDudoso(normalizarProducto(nombre))?.id).toBe(id);
  });
  it.each(['Aire acondicionado split 3000 frigorías', 'Cepillo para el pelo', 'Reloj de pared', 'Auriculares bluetooth', 'Secador de pelo', 'Gafas de sol'])('%s: nada', (n) => {
    expect(productoDudoso(normalizarProducto(n))).toBeNull();
  });
});

describe('evaluarCompra con el precio', () => {
  const enlace = analizarEnlace('https://tienda-ejemplo-casa.com/p/1')!;
  const base = { estadoPagina: 'leida' as const, paginasCondiciones: ['https://tienda-ejemplo-casa.com/devoluciones'] };

  it('un precio imposiblemente bajo en una tienda desconocida cuenta en contra', () => {
    const r = evaluarCompra(enlace, datos({ producto: 'Robot aspirador', precio: 19.99 }), undefined, base);
    expect(ids(r)).toContain('precio-muy-bajo');
    expect(r.veredicto).not.toBe('verde');
  });

  it('producto dudoso: seña seria solo si la página usa trucos de venta', () => {
    const d = datos({ producto: 'Champú anticaída', precio: 12 });
    expect(evaluarCompra(enlace, d, undefined, base).senales.find((s) => s.id === 'producto-dudoso')?.gravedad).toBe('baja');
    const conTrucos = evaluarCompra(enlace, d, undefined, { ...base, publicidad: ['urgencia'] });
    expect(conTrucos.senales.find((s) => s.id === 'producto-dudoso')?.gravedad).toBe('media');
    // Y no se tranquiliza con un «precio normal».
    expect(conTrucos.comprobaciones.map((c) => c.id)).not.toContain('precio-normal');
  });

  it('explica la rebaja con sus números, una sola vez', () => {
    const r = evaluarCompra(enlace, datos({ producto: 'Lámpara', precio: 29.99, precioAnterior: 74.99 }), undefined, { ...base, publicidad: ['descuento-exagerado'] });
    const rebajas = r.senales.filter((s) => s.id === 'publicidad-descuento-exagerado');
    expect(rebajas).toHaveLength(1);
    expect(rebajas[0]!.titulo).toBe('Dicen que rebajan un 60 %');
  });

  it('si la página no se deja leer, el producto se deduce de la dirección', () => {
    expect(productoEnDireccion('https://x-tienda.com/products/mini-aire-acondicionado-portatil')).toBe('mini aire acondicionado portatil');
    expect(productoEnDireccion('https://x-tienda.com/p/12345')).toBeNull();
    const bloqueada = analizarEnlace('https://x-tienda.com/products/mini-aire-acondicionado-portatil')!;
    expect(ids(evaluarCompra(bloqueada, null, undefined, { estadoPagina: 'bloqueada' }))).toContain('producto-dudoso');
  });
});

describe('construirFicha', () => {
  const enlace = analizarEnlace('https://tienda-ejemplo-casa.com/p/1')!;
  const informes: [string, InformeProducto | null][] = [
    ['leída', { estadoPagina: 'leida', estadoIA: 'ok', datos: datos({ producto: 'Manta', precio: 25, formasPago: ['tarjeta'] }) }],
    ['bloqueada', { estadoPagina: 'bloqueada', estadoIA: 'no_usada', datos: null }],
    ['anuncio', { estadoPagina: 'no_es_tienda', estadoIA: 'no_usada', datos: null, publicidad: ['publirreportaje', 'urgencia', 'falso-cierre'] }],
    ['sin conexión', null],
  ];
  it.each(informes)('siempre los mismos 7 apartados y sin perder ningún motivo: %s', (_n, informe) => {
    const r = evaluarCompra(enlace, informe?.datos ?? null, undefined, contextoDe(informe));
    const ficha = construirFicha(r, informe?.datos ?? null, null, informe?.estadoPagina === 'leida');
    expect(ficha.map((a) => a.id).sort()).toEqual(['envio', 'pago', 'precio', 'producto', 'trucos', 'vendedor', 'web']);
    expect(ficha.flatMap((a) => a.senales)).toHaveLength(r.senales.length);
    expect(ficha.flatMap((a) => a.comprobaciones)).toHaveLength(r.comprobaciones.length);
    // Lo que no se sabe se dice, con un consejo.
    for (const a of ficha) if (a.estado === 'sin-datos') expect(a.consejo).toBeTruthy();
  });

  it('sin leer la página, nada sale como «Bien» por falta de datos', () => {
    const r = evaluarCompra(enlace, null, undefined, { estadoPagina: 'bloqueada' });
    const ficha = construirFicha(r, null, null, false);
    for (const id of ['precio', 'envio', 'pago', 'trucos'] as const) expect(ficha.find((a) => a.id === id)!.estado).toBe('sin-datos');
  });
});

describe('servidor: formularios de compra y números de la IA', () => {
  // Página inventada con la forma de los embudos de compra: sin datos estándar ni botón «añadir al carrito».
  const EMBUDO = `<html><head><title>BrilloMax</title><meta property="og:image" content="/fotos/bote.png"></head><body>
    <div>¡OFERTA POR TIEMPO LIMITADO!</div><div>Paso 1: elige la cantidad</div>
    <div>1x BrilloMax Spray</div><div><span>€</span><span>29.99</span></div><div>€74.99</div>
    <div>Paso 2: tus datos</div><label>Número de tarjeta</label><div>Pay with PayPal</div><button>Haz tu pedido</button></body></html>`;

  it('se reconoce que vende y se leen el precio, la foto y el pago', () => {
    expect(pareceTienda(EMBUDO, {}) || (detectarPublicidad(EMBUDO).length > 0 && hayPrecio(EMBUDO))).toBe(true);
    expect(fotoProducto(EMBUDO, new URL('https://brillomax-ejemplo.com/es/'))).toBe('https://brillomax-ejemplo.com/fotos/bote.png');
    expect(pagosEnTexto('Número de tarjeta · Pay with PayPal')).toEqual(['tarjeta', 'paypal']);
  });

  it('una foto en una dirección interna no se acepta', () => {
    expect(fotoProducto('<head><meta property="og:image" content="https://192.168.1.1/a.png"></head>', new URL('https://a-ejemplo.com/'))).toBeNull();
  });

  it.each([
    ['Precio 29,99 €', 29.99, true], ['€ 29.99', 29.99, true], ['1.299,50 €', 1299.5, true], ['1299 €', 1299, true], ['29 € 99', 29.99, true],
    ['129,99 €', 29.99, false], ['2,112 reviews', 2112, true], ['Precio 35 €', 3, false], ['12990', 1299, false],
  ])('«%s» contiene %d: %s', (texto, n, esperado) => {
    expect(apareceNumero(texto, n)).toBe(esperado);
  });

  it('descarta el precio que la IA se inventa', () => {
    const d = soloLoQueDice(sanearRespuestaIA({ producto: 'Manta', precio: 12, precio_anterior: 40, opiniones_producto: 500 })!, 'Manta. Antes 40 €, ahora 20 €');
    expect(d.precio).toBeNull();
    expect(d.precioAnterior).toBe(40);
    expect(d.opinionesProducto).toBeNull();
  });

  it('un nombre de los testimonios no es el vendedor', () => {
    const ia = sanearRespuestaIA({ producto: 'Spray', vendedor: 'Isabella from Austin', nota_vendedor: 4.3 })!;
    const d = soloLoQueDice(ia, 'Spray 4.3 | 2,112 reviews. Isabella from Austin just bought 2 units');
    expect([d.vendedor, d.notaVendedor, d.notaProducto]).toEqual([null, null, 4.3]);
    const real = soloLoQueDice(sanearRespuestaIA({ producto: 'Pijama', vendedor: 'MILU', nota_vendedor: 4.4 })!, 'Pijama. Vendido por MILU (4,4)');
    expect([real.vendedor, real.notaVendedor]).toEqual(['MILU', 4.4]);
  });

  it('precio anunciado por unidad dentro de un pack', () => {
    expect(detectarPublicidad('Buy 2x Get 2x Free (4 Months Supply) 70% OFF $ 19.99 each')).toContain('precio-por-packs');
    expect(detectarPublicidad('Compra 3 y llévate 3 gratis. 19,99 € cada uno')).toContain('precio-por-packs');
    expect(detectarPublicidad('Compra online con envío gratis. Precio por unidad: 3 €')).not.toContain('precio-por-packs');
  });

  it('falso cierre por jubilación; una liquidación normal, no', () => {
    expect(detectarPublicidad('Tras 40 años, nos jubilamos. Todo rebajado.')).toContain('falso-cierre');
    expect(detectarPublicidad('Liquidación de temporada en moda')).not.toContain('falso-cierre');
  });
});

describe('pareceCompra: solo por la dirección', () => {
  it.each([
    'https://www.manomano.es/p/calefactor-ceramico-de-500-vatios-95757984',
    'https://tienda-ejemplo.com/products/zapatos-comodos',
    'https://tienda-ejemplo.com/es/robot-aspirador-laser-negro-1234.html',
    'https://ejemplo.shop/',
    'https://cart.ejemplo.com/ap/products-order/es/',
    'https://www.ejemplo.es/checkout?id=3',
  ])('sí: %s', (u) => expect(pareceCompra(u)).toBe(true));
  it.each([
    'https://www.ejemplo.es/', 'https://periodico-ejemplo.es/noticias/los-mejores-robot-aspirador', 'https://banco-ejemplo.es/login',
    'https://www.correos.es/es/es/herramientas/localizador/envios', 'https://ejemplo.com/blog/zapatillas-para-correr', 'https://ejemplo.com/politica/pleno-del-congreso-hoy',
  ])('no: %s', (u) => expect(pareceCompra(u)).toBe(false));
});

describe('precio escrito a mano cuando la página no se deja leer', () => {
  it.each([['29,99', 29.99], ['1.299 €', 1299], ['1.299,50', 1299.5], ['29.99', 29.99], ['cuesta 15 euros', 15], ['nada', null], ['0', null]])('«%s» → %s', (t, n) => {
    expect(leerPrecio(t)).toBe(n);
  });
  it('se compara igual, pero no da el visto bueno a la tienda', () => {
    const e = analizarEnlace('https://x-tienda.com/products/robot-aspirador-laser-pro')!;
    const barato = evaluarCompra(e, null, undefined, { estadoPagina: 'bloqueada', aMano: { producto: null, precio: 19 } });
    expect(ids(barato)).toContain('precio-muy-bajo');
    const normal = evaluarCompra(e, null, undefined, { estadoPagina: 'bloqueada', aMano: { producto: 'robot aspirador', precio: 199 } });
    expect(normal.comparacion?.nivel).toBe('normal');
    expect(normal.veredicto).toBe('ambar');
  });
});

it('un .es muy visitado sin fecha conocida no se trata como tienda desconocida', () => {
  const remoto = { safeBrowsing: 'limpio', urlhaus: 'limpio', listas: 'limpio', popular: true, dominioCreado: null } as unknown as Parameters<typeof combinarInforme>[1];
  expect(combinarInforme(analizarEnlace('https://www.mascotas-ejemplo.es/')!, remoto).reputada).toBe(true);
  expect(combinarInforme(analizarEnlace('https://www.mascotas-ejemplo.com/')!, remoto).reputada).toBeUndefined();
});

it('el enlace para comparar va bien codificado', () => {
  expect(enlaceComparar('Lámpara & más')).toContain('q=L%C3%A1mpara%20%26%20m%C3%A1s');
});
