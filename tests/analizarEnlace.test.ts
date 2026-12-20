import { describe, expect, it } from 'vitest';
import { analizarEnlace, distancia, normalizar } from '../src/lib/enlaces/analizarEnlace';
import { extraerEnlaces } from '../src/lib/enlaces/extraerEnlaces';
import { combinarInforme } from '../src/lib/enlaces/combinarInforme';

function ids(entrada: string): string[] {
  return analizarEnlace(entrada)?.senales.map((s) => s.id) ?? [];
}

describe('normalizar', () => {
  it('añade https:// si falta', () => {
    expect(normalizar('www.renfe.com')?.href).toBe('https://www.renfe.com/');
  });
  it('rechaza lo que no es una dirección web', () => {
    expect(normalizar('javascript:alert(1)')).toBeNull();
    expect(normalizar('hola que tal')).toBeNull();
    expect(normalizar('localhost')).toBeNull();
  });
  it('quita la puntuación final de una frase', () => {
    expect(normalizar('correos.es.')?.hostname).toBe('correos.es');
  });
});

describe('webs oficiales', () => {
  it.each([
    'https://www.correos.es/es/es/particulares',
    'www.renfe.com',
    'https://sede.agenciatributaria.gob.es/',
    'https://www.bbva.es',
    'amazon.es/gp/css/order-history',
  ])('%s sale en verde y se reconoce como oficial', (enlace) => {
    const r = analizarEnlace(enlace)!;
    expect(r.veredicto).toBe('verde');
    expect(r.comprobaciones.map((c) => c.id)).toContain('oficial');
  });
});

describe('estafas típicas', () => {
  it('detecta la suplantación de Correos con un dominio falso', () => {
    const r = analizarEnlace('correos-envios-es.info/pago')!;
    expect(r.veredicto).toBe('rojo');
    expect(ids('correos-envios-es.info/pago')).toContain('suplantacion');
    expect(r.senales[0]!.titulo).toContain('Correos');
  });

  it('detecta la marca escondida en un subdominio', () => {
    expect(analizarEnlace('https://bbva.seguridad-clientes.top/login')!.veredicto).toBe('rojo');
  });

  it('detecta imitaciones con una letra cambiada', () => {
    expect(ids('https://paypa1.com/signin')).toContain('imitacion');
    expect(ids('https://arnazon.es')).toContain('imitacion');
    expect(ids('https://netfiix-pagos.com')).toContain('imitacion');
  });

  it('marca en rojo las direcciones numéricas', () => {
    expect(analizarEnlace('http://192.168.10.5/banco')!.veredicto).toBe('rojo');
  });

  it('marca en rojo el truco de la arroba', () => {
    expect(ids('https://www.caixabank.es@estafa.example.com')).toContain('arroba');
  });

  it('marca en rojo las letras de otros alfabetos', () => {
    // «аpple.com» con «а» cirílica.
    expect(ids('https://аpple.com')).toContain('alfabeto');
  });

  it('marca en rojo la descarga de apps fuera de la tienda', () => {
    expect(analizarEnlace('https://actualiza-movil.com/seguridad.apk')!.veredicto).toBe('rojo');
  });
});

describe('casos dudosos (ámbar)', () => {
  it('avisa de los enlaces acortados', () => {
    const r = analizarEnlace('https://bit.ly/3abcXYZ')!;
    expect(r.veredicto).toBe('ambar');
    expect(r.senales[0]!.id).toBe('acortador');
  });

  it('suma varias señales débiles', () => {
    expect(analizarEnlace('http://ofertas-moviles-baratos.xyz')!.veredicto).toBe('ambar');
  });

  it('no confunde palabras normales con marcas', () => {
    expect(ids('https://apply-now.com')).not.toContain('imitacion');
    expect(analizarEnlace('https://login.microsoftonline.com')!.veredicto).toBe('verde');
  });

  it('detecta disfraces exactos en marcas cortas', () => {
    expect(ids('https://app1e.com')).toContain('imitacion');
  });

  it('una sola señal débil no basta para el ámbar', () => {
    expect(analizarEnlace('http://www.ejemplo-tienda.com')!.veredicto).toBe('verde');
  });
});

describe('extraerEnlaces', () => {
  it('saca el enlace de un SMS sin confundir precios ni horas', () => {
    const sms =
      'Correos: su paquete está retenido. Pague 1,99 € antes de las 23.59 de hoy en correos-envios-es.info/pago.';
    expect(extraerEnlaces(sms)).toEqual(['correos-envios-es.info/pago']);
  });

  it('encuentra varios enlaces y quita duplicados', () => {
    expect(extraerEnlaces('Mira https://bit.ly/x y https://bit.ly/x o www.renfe.com')).toEqual([
      'https://bit.ly/x',
      'www.renfe.com',
    ]);
  });

  it('devuelve una lista vacía si no hay enlaces', () => {
    expect(extraerEnlaces('Hola mamá, he cambiado de número')).toEqual([]);
  });
});

describe('combinarInforme', () => {
  const ahora = new Date('2026-12-13T12:00:00Z');

  it('pasa a rojo si Google o URLhaus la marcan', () => {
    const local = analizarEnlace('https://ejemplo-normal.com')!;
    const r = combinarInforme(local, { safeBrowsing: 'peligroso', urlhaus: 'limpio', dominioCreado: null }, ahora);
    expect(r.veredicto).toBe('rojo');
    expect(r.senales[0]!.id).toBe('safe-browsing');
    expect(r.comprobaciones.map((c) => c.id)).not.toContain('listas');
  });

  it('marca en rojo un dominio creado hace pocos días', () => {
    const local = analizarEnlace('https://tienda-zapatillas.com')!;
    const r = combinarInforme(local, { safeBrowsing: 'limpio', urlhaus: 'limpio', dominioCreado: '2026-12-05T00:00:00Z' }, ahora);
    expect(r.veredicto).toBe('rojo');
    expect(r.senales.map((s) => s.id)).toContain('dominio-nuevo');
  });

  it('añade comprobaciones positivas cuando todo está bien', () => {
    const local = analizarEnlace('https://www.renfe.com')!;
    const r = combinarInforme(local, { safeBrowsing: 'limpio', urlhaus: 'limpio', dominioCreado: '1999-03-01T00:00:00Z' }, ahora);
    expect(r.veredicto).toBe('verde');
    expect(r.comprobaciones.map((c) => c.id)).toEqual(['oficial', 'listas', 'antiguedad']);
  });

  it('no cambia nada si el servidor no tiene claves configuradas', () => {
    const local = analizarEnlace('https://bit.ly/abc')!;
    const r = combinarInforme(local, { safeBrowsing: 'no_configurado', urlhaus: 'error', dominioCreado: null }, ahora);
    expect(r.veredicto).toBe(local.veredicto);
    expect(r.comprobaciones).toEqual(local.comprobaciones);
  });
});

describe('distancia', () => {
  it('cuenta las letras distintas', () => {
    expect(distancia('paypal', 'paypai')).toBe(1);
    expect(distancia('correos', 'correos')).toBe(0);
    expect(distancia('amazon', 'amaz')).toBe(2);
  });
});

describe('mejoras de la auditoría (diciembre de 2026)', () => {
  it('no avisa de webs legítimas con ñ o tildes', () => {
    const r = analizarEnlace('https://www.xn--espaa-rta.es/')!;
    expect(r.senales.map((s) => s.id)).not.toContain('alfabeto');
    expect(r.senales.map((s) => s.id)).not.toContain('guiones');
    expect(r.veredicto).toBe('verde');
  });

  it('sigue avisando de letras de otros alfabetos', () => {
    // «аррӏе» con letras cirílicas
    expect(ids('https://xn--80ak6aa92e.com')).toContain('alfabeto');
  });

  it('detecta imitaciones con tildes («corréos»)', () => {
    const r = analizarEnlace('https://xn--corros-eva.es')!;
    expect(r.veredicto).toBe('rojo');
    expect(r.senales[0]!.titulo).toContain('Correos');
  });

  it.each([
    ['https://ing-direct-acceso.com', 'ING'],
    ['https://openbank-seguridad.com/acceso', 'Openbank'],
    ['https://unicaja-seguridad.web.app', 'Unicaja'],
    ['https://ibercaja.verificacion-cliente.com', 'Ibercaja'],
    ['https://abanca-acceso.com', 'Abanca'],
    ['https://kutxabank-online.net', 'Kutxabank'],
  ])('reconoce la suplantación de bancos españoles: %s', (enlace, banco) => {
    const r = analizarEnlace(enlace)!;
    expect(r.veredicto).toBe('rojo');
    expect(r.senales[0]!.titulo).toContain(banco);
  });

  it('detecta «openbnk» como imitación de Openbank', () => {
    expect(ids('https://openbnk.es/acceso')).toContain('imitacion');
  });

  it('avisa de los formularios en línea', () => {
    expect(analizarEnlace('https://forms.gle/abcd')!.veredicto).toBe('ambar');
    expect(ids('https://docs.google.com/forms/d/e/1FAI/viewform')).toContain('formulario');
    expect(ids('https://docs.google.com/document/d/1abc')).not.toContain('formulario');
  });

  it('marca las webs gratuitas como señal débil', () => {
    expect(ids('https://mi-tienda.netlify.app')).toContain('web-gratuita');
    expect(analizarEnlace('https://mi-tienda.netlify.app')!.veredicto).toBe('verde');
    expect(analizarEnlace('https://bbva-clientes.netlify.app')!.veredicto).toBe('rojo');
  });

  it('entiende palabras sensibles en catalán', () => {
    expect(ids('https://exemple-botiga.com/pagament')).toContain('palabras');
  });
});

describe('enlaces acortados con destino conocido', () => {
  it('analiza el destino y quita el aviso de «no se ve adónde lleva»', async () => {
    const { combinarInforme } = await import('../src/lib/enlaces/combinarInforme');
    const local = analizarEnlace('https://bit.ly/abc')!;
    const r = combinarInforme(local, { safeBrowsing: 'limpio', urlhaus: 'limpio', dominioCreado: null, destino: 'https://correos-envio.top/pago' });
    expect(r.destino).toBe('https://correos-envio.top/pago');
    expect(r.senales.map((s) => s.id)).not.toContain('acortador');
    expect(r.veredicto).toBe('rojo');
    const bueno = combinarInforme(local, { safeBrowsing: 'limpio', urlhaus: 'limpio', dominioCreado: '2001-01-01', destino: 'https://www.correos.es/es/es/herramientas/localizador' });
    expect(bueno.veredicto).toBe('verde');
  });
});

describe('listas de webs de engaño y VirusTotal en el resultado', () => {
  const ahora = new Date('2026-12-20T00:00:00Z');
  const base = { safeBrowsing: 'limpio', urlhaus: 'limpio', dominioCreado: null } as const;

  it('una web nueva en la lista es peligro claro; una antigua, un aviso prudente', async () => {
    const { combinarInforme } = await import('../src/lib/enlaces/combinarInforme');
    const local = analizarEnlace('https://pedidos-online.example/x')!;
    expect(combinarInforme(local, { ...base, listas: 'listada' }, ahora).veredicto).toBe('rojo');
    const antigua = combinarInforme(local, { ...base, dominioCreado: '2010-01-01', listas: 'listada' }, ahora);
    expect(antigua.veredicto).toBe('ambar');
    expect(antigua.senales[0]!.detalle).toContain('atacó');
  });

  it('VirusTotal: varios antivirus, rojo; pocos, ámbar', async () => {
    const { combinarInforme } = await import('../src/lib/enlaces/combinarInforme');
    const local = analizarEnlace('https://pedidos-online.example/x')!;
    const rojo = combinarInforme(local, { ...base, listas: 'limpio', virustotal: 'peligroso', virustotalMotores: 6 }, ahora);
    expect(rojo.veredicto).toBe('rojo');
    expect(rojo.senales[0]!.titulo).toBe('6 antivirus la marcan como peligrosa');
    expect(combinarInforme(local, { ...base, listas: 'limpio', virustotal: 'sospechoso', virustotalMotores: 2 }, ahora).veredicto).toBe('ambar');
  });

  it('nombra las fuentes consultadas', async () => {
    const { combinarInforme } = await import('../src/lib/enlaces/combinarInforme');
    const r = combinarInforme(analizarEnlace('https://www.renfe.com')!, { ...base, listas: 'limpio', virustotal: 'no_consultado' }, ahora);
    expect(r.comprobaciones.find((c) => c.id === 'listas')!.texto).toBe(
      'No aparece en las listas de webs peligrosas: Google Safe Browsing, URLhaus y Phishing.Database.',
    );
  });
});

describe('páginas de anuncio y enlaces cortos de Google', () => {
  it('share.google es un enlace corto de Google, no una imitación', () => {
    const r = analizarEnlace('https://share.google/PO6GlRNQWc3zSxyLR')!;
    expect(r.senales.map((s) => s.id)).not.toContain('marca');
    expect(r.senales.map((s) => s.id)).toContain('acortador');
  });

  it.each([
    'https://lp.ratgeber-gadgets.com/fgu-adv-es-v9?rtkcid=6aee326acab696f45d209ba6&rtkcmpid=6ae8ec788986ad97be5b3787',
    'https://cart.tryhalogrow.com/ap/products-order/es/?utm_source=aff&ev_click_id=2041&ev_oid=20&sub5=Lzk',
  ])('%s parece una página de anuncio', (enlace) => {
    const r = analizarEnlace(enlace)!;
    expect(r.senales.map((s) => s.id)).toContain('pagina-anuncio');
    expect(r.veredicto).toBe('ambar');
  });

  it('avisa de forma leve con un nombre típico de webs de anuncios', () => {
    expect(analizarEnlace('https://niceproductsonline.com/coffee-booster-es-wn/')!.senales.map((s) => s.id)).toContain('posible-anuncio');
  });

  it.each([
    'https://www.amazon.es/dp/B0?tag=blog-21',
    'https://www.pccomponentes.com/portatil?utm_source=google&gclid=x',
    'https://go.microsoft.com/fwlink/?linkid=1',
    'https://get.adobe.com/reader/',
    'https://checkout.stripe.com/c/pay/cs_test',
  ])('no da falsos avisos en %s', (enlace) => {
    const ids = analizarEnlace(enlace)!.senales.map((s) => s.id);
    expect(ids).not.toContain('pagina-anuncio');
    expect(ids).not.toContain('enlace-afiliado');
  });
});

describe('tiendas y marcas copiadas', () => {
  it.each(['https://aldi.pondmart.shop/', 'https://zara-outlet-rebajas.shop/', 'https://decathlonliquidacion.com/', 'https://lidl.ofertas-hogar.top/'])(
    '%s se hace pasar por una tienda conocida',
    (enlace) => {
      const r = analizarEnlace(enlace)!;
      expect(r.senales.map((s) => s.id)).toContain('suplantacion');
      expect(r.veredicto).toBe('rojo');
    },
  );

  it.each(['https://www.lidl.es/', 'https://www.zaragoza.es/', 'https://www.aldi-sued.de/', 'https://es.shein.com/'])('%s no da falsos avisos', (enlace) => {
    expect(analizarEnlace(enlace)!.senales.map((s) => s.id)).not.toContain('suplantacion');
  });
});
