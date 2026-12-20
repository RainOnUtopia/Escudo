/**
 * Robustez: textos hostiles o aleatorios no deben bloquear la app ni el servidor.
 * Los tiempos máximos son holgados (para máquinas lentas de integración continua):
 * lo que detectan es un crecimiento explosivo, que tardaría segundos o minutos.
 */
import { describe, expect, it } from 'vitest';
import { analizarEnlace } from '../../src/lib/enlaces/analizarEnlace';
import { extraerEnlaces } from '../../src/lib/enlaces/extraerEnlaces';
import { analizarMensaje } from '../../src/lib/mensajes/analizarMensaje';
import { clasificarAviso } from '../../src/lib/avisos/guias';
import { extraerDatosEstructurados, htmlATexto, pareceTienda, prepararHtml } from '../../worker/pagina';
import { sanearRespuestaIA } from '../../worker/ia';
import { extraerTelefonos, paisesIban } from '../../src/lib/mensajes/telefonosYCuentas';
import { desactivarEnlaces } from '../../src/lib/enlaces/desactivar';

const HOSTILES: Record<string, string> = {
  letras: 'a'.repeat(200_000),
  puntos: 'a.'.repeat(100_000),
  guiones: 'a-'.repeat(100_000) + '.com',
  guionPunto: 'a-.'.repeat(60_000),
  dominios: 'ab.cd.'.repeat(40_000),
  verbos: 'envia '.repeat(30_000),
  holaMama: 'hola mama '.repeat(20_000),
  comillas: '"'.repeat(200_000),
  scriptsSinCerrar: '<script>'.repeat(50_000),
  etiquetasSinCerrar: '<a '.repeat(60_000),
  comentarioSinCerrar: '<!--' + 'x'.repeat(200_000),
  metaRaras: '<meta property="og:title" content="'.repeat(20_000),
  itemprop: '<span itemprop="price" '.repeat(20_000),
  cifras: '1 2-3.'.repeat(40_000),
  ibanes: 'ES12 3456 '.repeat(20_000),
};

function rapido(nombre: string, f: () => unknown, maxMs: number) {
  const inicio = performance.now();
  f();
  const ms = performance.now() - inicio;
  expect(ms, `${nombre}: ${ms.toFixed(0)} ms`).toBeLessThan(maxMs);
}

describe('textos hostiles', () => {
  for (const [nombre, texto] of Object.entries(HOSTILES)) {
    it(`no se bloquea con «${nombre}»`, () => {
      rapido('analizarMensaje', () => analizarMensaje(texto), 500);
      rapido('extraerEnlaces', () => extraerEnlaces(texto), 500);
      rapido('analizarEnlace', () => analizarEnlace(`https://${texto.slice(0, 3000)}`), 200);
      rapido('clasificarAviso', () => clasificarAviso(texto.slice(0, 500)), 100);
      rapido('extraerTelefonos', () => extraerTelefonos(texto), 300);
      rapido('paisesIban', () => paisesIban(texto), 300);
      rapido('desactivarEnlaces', () => desactivarEnlaces(texto), 500);
      rapido('htmlATexto', () => htmlATexto(texto), 500);
      rapido('extraerDatosEstructurados', () => extraerDatosEstructurados(texto + ' '), 500);
      rapido('pareceTienda', () => pareceTienda(texto + '  ', {}), 500);
    });
  }
});

describe('páginas grandes', () => {
  it('una página de 1 MB se procesa en poco tiempo y conserva los datos', () => {
    const bloque = '<div class="p"><span>Precio 19,99 €</span><p>Texto con <a href="/x">enlace</a>.</p></div>\n';
    const html = `<html><head><script type="application/ld+json">{"@type":"Product","name":"Taza","offers":{"price":"9.95","priceCurrency":"EUR"}}</script><script>${'var a=1;'.repeat(30_000)}</script></head><body>${bloque.repeat(1_000_000 / bloque.length)}<button>Añadir al carrito</button></body></html>`;
    rapido('página 1 MB', () => {
      const d = extraerDatosEstructurados(html);
      expect(d.precio).toBe(9.95);
      expect(pareceTienda(html, d)).toBe(true);
      expect(htmlATexto(html)).toContain('Precio 19,99 €');
    }, 400);
    expect(prepararHtml(html).cuerpo.length).toBeLessThanOrEqual(150_000);
  });

  it('encuentra el JSON-LD aunque esté al final de la página', () => {
    const html = `<html><body>${'<p>texto</p>'.repeat(40_000)}<script type="application/ld+json">{"@type":"Product","offers":{"price":"5"}}</script></body></html>`;
    expect(extraerDatosEstructurados(html).precio).toBe(5);
  });
});

describe('entradas aleatorias', () => {
  it('nunca lanzan excepciones', () => {
    const alfabeto = 'aá.-/:@%#?=&xn--ñ0123456789 \n\t<>"\'«»😀\u202e\u0000ЅԁΑ';
    let semilla = 7;
    const azar = () => (semilla = (semilla * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
    for (let i = 0; i < 3000; i++) {
      let s = azar() < 0.5 ? 'https://' : '';
      const largo = Math.floor(azar() * 120);
      for (let j = 0; j < largo; j++) s += alfabeto[Math.floor(azar() * alfabeto.length)];
      expect(() => {
        analizarEnlace(s);
        extraerEnlaces(s);
        analizarMensaje(s);
        clasificarAviso(s);
        extraerTelefonos(s);
        paisesIban(s);
        desactivarEnlaces(s);
        htmlATexto(s);
        extraerDatosEstructurados(s);
        sanearRespuestaIA({ precio: s, formas_pago: [s], vendedor: s, entrega_dias_min: s, nota_vendedor: s });
      }, s).not.toThrow();
    }
  });
});
