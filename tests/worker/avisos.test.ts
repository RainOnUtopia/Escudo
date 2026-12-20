import { describe, expect, it } from 'vitest';
import { leerRss } from '../../scripts/generar-avisos';
import { esReciente, fechaRelativa, validarAvisos } from '../../src/lib/avisos/consultarAvisos';
import { GUIAS, guiaParaSenales } from '../../src/lib/avisos/guias';
import { analizarMensaje } from '../../src/lib/mensajes/analizarMensaje';
import { analizarEnlace } from '../../src/lib/enlaces/analizarEnlace';

const RSS = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0"><channel><title>Avisos</title>
<item><title>Correos y SMS suplantan a la DGT para robar tus datos con falsas multas</title>
<link>https://www.incibe.es/ciudadania/avisos/correos-y-sms-suplantan-la-dgt</link>
<description>&lt;p&gt;Texto largo&lt;/p&gt;</description><pubDate>Mon, 28 Sep 2026 09:00:00 +0200</pubDate></item>
<item><title><![CDATA[Campaña de <b>smishing</b> suplantando a la Seguridad Social]]></title>
<link>/ciudadania/avisos/campana-de-smishing-seguridad-social</link><pubDate>Wed, 19 Aug 2026 10:00:00 +0200</pubDate></item>
<item><title>Un falso concurso de baile permite usar tu cuenta de WhatsApp &amp; más</title>
<link>https://www.incibe.es/ciudadania/avisos/falso-concurso</link><pubDate>Wed, 21 Oct 2026 10:00:00 +0200</pubDate></item>
<item><title>Enlace a otra web que no debe aparecer nunca</title>
<link>https://evil.example/aviso</link><pubDate>Wed, 21 Oct 2026 10:00:00 +0200</pubDate></item>
<item><title>Sin fecha válida, se descarta</title><link>https://www.incibe.es/x</link><pubDate>ayer</pubDate></item>
</channel></rss>`;

describe('avisos de INCIBE', () => {
  it('lee el RSS, ordena por fecha y solo acepta enlaces de INCIBE', () => {
    const avisos = leerRss(RSS);
    expect(avisos.map((a) => a.titulo)).toEqual([
      'Un falso concurso de baile permite usar tu cuenta de WhatsApp & más',
      'Correos y SMS suplantan a la DGT para robar tus datos con falsas multas',
      'Campaña de smishing suplantando a la Seguridad Social',
    ]);
    expect(avisos[2]!.enlace).toBe('https://www.incibe.es/ciudadania/avisos/campana-de-smishing-seguridad-social');
    expect(avisos.every((a) => a.enlace.startsWith('https://www.incibe.es/'))).toBe(true);
  });

  it('valida lo que llega a la app', () => {
    expect(validarAvisos(null)).toEqual([]);
    expect(validarAvisos({ avisos: [{ titulo: 'x', enlace: 'javascript:alert(1)', fecha: '2026-10-01' }] })).toEqual([]);
    expect(validarAvisos({ avisos: leerRss(RSS) })).toHaveLength(3);
  });

  it('muestra fechas fáciles de entender', () => {
    const ahora = new Date('2026-10-23T12:00:00Z');
    expect(fechaRelativa('2026-10-23T08:00:00Z', ahora)).toBe('Hoy');
    expect(fechaRelativa('2026-10-22T08:00:00Z', ahora)).toBe('Ayer');
    expect(fechaRelativa('2026-10-18T08:00:00Z', ahora)).toBe('Hace 5 días');
    expect(fechaRelativa('2026-08-19T08:00:00Z', ahora)).toBe('19 de agosto de 2026');
    expect(esReciente('2026-10-18T08:00:00Z', ahora)).toBe(true);
    expect(esReciente('2026-08-19T08:00:00Z', ahora)).toBe(false);
  });
});

describe('guía de estafas', () => {
  it('cada guía está completa', () => {
    const ids = new Set<string>();
    for (const g of GUIAS) {
      expect(ids.has(g.id)).toBe(false);
      ids.add(g.id);
      expect(g.resumen.length).toBeGreaterThan(20);
      expect(g.senales.length).toBeGreaterThanOrEqual(2);
      expect(g.queHacer.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('enlaza el resultado con la guía que lo explica', () => {
    expect(guiaParaSenales(analizarMensaje('Hola mamá, este es mi número nuevo, guárdalo').senales)?.id).toBe('hola-mama');
    expect(guiaParaSenales(analizarEnlace('https://correos-envio.top/pago')!.senales)?.id).toBe('paquete');
    expect(guiaParaSenales(analizarEnlace('https://bbva-clientes.netlify.app')!.senales)?.id).toBe('banco');
    expect(guiaParaSenales(analizarEnlace('https://www.renfe.com')!.senales)).toBeUndefined();
  });
});
