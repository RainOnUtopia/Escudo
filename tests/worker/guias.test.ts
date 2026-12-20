import { describe, expect, it } from 'vitest';
import { aplicar, revisionAprobada, validarPropuesta } from '../../scripts/proponer-guias';
import type { AvisoCompleto } from '../../scripts/generar-avisos';
import { GUIAS, clasificarAviso } from '../../src/lib/avisos/guias';

const aviso: AvisoCompleto = {
  titulo: 'Falsas encuestas de supermercados regalan cestas a cambio de tus datos',
  fecha: '2026-12-15T10:00:00.000Z',
  enlace: 'https://www.incibe.es/ciudadania/avisos/falsas-encuestas',
  guia: null,
  descripcion: 'Texto del aviso',
};

const nueva = {
  tipo: 'nueva',
  guia: {
    id: 'prueba-zarzaparrilla',
    titulo: 'Encuestas y regalos falsos de supermercados',
    resumen: 'Te ofrecen un regalo por responder una encuesta y al final te piden los datos de tu tarjeta.',
    senales: ['Prometen un regalo caro por muy poco esfuerzo.', 'Piden pagar unos céntimos de envío con tarjeta.', 'Te meten prisa con un tiempo límite.'],
    queHacer: ['No des los datos de tu tarjeta para recibir un regalo.', 'Ante la duda, llama gratis al 017.'],
    claves: ['Zarzaparrilla', 'regalo raro', 'cesta de prueba', 'xyzzy'],
  },
};

describe('clasificación de avisos', () => {
  it('asigna cada aviso a su guía por tipo de estafa, no por canal', () => {
    expect(clasificarAviso('Correos y SMS suplantan a la DGT para robar tus datos con falsas multas')).toBe('organismos');
    expect(clasificarAviso('Suplantan a hoteles a través de WhatsApp para confirmar reservas')).toBe('alquiler');
    expect(clasificarAviso('Un falso concurso de baile permite usar tu cuenta de WhatsApp')).toBe('whatsapp');
    expect(clasificarAviso('Detectada campaña de phishing que suplanta a Correos')).toBe('paquete');
    expect(clasificarAviso('Falsas inversiones en criptomonedas con famosos')).toBe('inversiones');
    expect(clasificarAviso('Suplantan a una empresa de mensajería para robar datos bancarios con un falso pago de aduanas')).toBe('paquete');
    expect(clasificarAviso('Suplantan a entidades bancarias con SMS de acceso no autorizado')).toBe('banco');
    expect(clasificarAviso('Aviso de prueba sobre un asunto sin guía: zarzaparrilla')).toBeNull();
  });
});

describe('propuestas de la IA', () => {
  it('acepta una guía nueva válida y normaliza las palabras clave', () => {
    const p = validarPropuesta(nueva, GUIAS);
    expect(p?.tipo).toBe('nueva');
    if (p?.tipo === 'nueva') expect(p.guia.claves).toEqual(['zarzaparrilla', 'regalo raro', 'cesta de prueba', 'xyzzy']);
  });

  it('rechaza textos con enlaces, teléfonos, ids repetidos o incompletos', () => {
    const conEnlace = structuredClone(nueva);
    conEnlace.guia.queHacer[0] = 'Entra en www.ejemplo.com para reclamar.';
    expect(validarPropuesta(conEnlace, GUIAS)).toBeNull();
    const conTelefono = structuredClone(nueva);
    conTelefono.guia.queHacer[0] = 'Llama al 900 123 456 para denunciarlo.';
    expect(validarPropuesta(conTelefono, GUIAS)).toBeNull();
    const repetida = structuredClone(nueva);
    repetida.guia.id = 'banco';
    expect(validarPropuesta(repetida, GUIAS)).toBeNull();
    expect(validarPropuesta({ tipo: 'nueva', guia: { id: 'x' } }, GUIAS)).toBeNull();
    expect(validarPropuesta({ tipo: 'claves', id: 'no-existe', claves: ['abc'] }, GUIAS)).toBeNull();
    expect(validarPropuesta('texto suelto', GUIAS)).toBeNull();
  });

  it('el 017 sí está permitido', () => {
    expect(validarPropuesta(nueva, GUIAS)).not.toBeNull();
  });

  it('añade la guía nueva antes de «whatsapp» y amplía las claves de las existentes', () => {
    const propuesta = validarPropuesta(nueva, GUIAS)!;
    const claves = validarPropuesta({ tipo: 'claves', id: 'banco', claves: ['Cuenta bloqueada'] }, GUIAS)!;
    const resultado = aplicar(GUIAS, [{ propuesta, aviso }, { propuesta: claves, aviso }], '2026-12-21');
    const nuevaGuia = resultado.find((g) => g.id === 'prueba-zarzaparrilla')!;
    expect(nuevaGuia.anadida).toBe('2026-12-21');
    expect(nuevaGuia.origen?.enlace).toBe(aviso.enlace);
    const orden = [...resultado].sort((a, b) => a.prioridad - b.prioridad).map((g) => g.id);
    expect(orden.at(-1)).toBe('whatsapp');
    expect(orden.at(-2)).toBe('prueba-zarzaparrilla');
    expect(resultado.find((g) => g.id === 'banco')!.claves).toContain('cuenta bloqueada');
    expect(clasificarAviso('Aviso de prueba sobre un asunto sin guía: zarzaparrilla', resultado)).toBe('prueba-zarzaparrilla');
  });
});

describe('revisión de la IA', () => {
  it('solo publica si la revisión aprueba explícitamente', () => {
    expect(revisionAprobada({ aprobada: true, motivo: 'correcta' })).toBe(true);
    expect(revisionAprobada({ aprobada: false })).toBe(false);
    expect(revisionAprobada({ aprobada: 'true' })).toBe(false);
    expect(revisionAprobada(null)).toBe(false);
  });
});
