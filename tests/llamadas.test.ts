import { describe, expect, it } from 'vitest';
import { evaluarLlamada, tipoNumero } from '../src/lib/llamadas/evaluarLlamada';

describe('tipo de número', () => {
  it.each([
    ['400 123 456', 'comercial'],
    ['+34 400123456', 'comercial'],
    ['806 12 34 56', 'pago'],
    ['612 345 678', 'movil'],
    ['91 234 56 78', 'fijo'],
    ['900 123 456', 'gratuito'],
    ['+44 20 7946 0958', 'extranjero'],
    ['+882 1234 5678', 'internacional-caro'],
    ['123', 'desconocido'],
  ])('%s es %s', (numero, tipo) => {
    expect(tipoNumero(numero)).toBe(tipo);
  });
});

describe('evaluar una llamada', () => {
  it('rojo si piden códigos, aunque el número parezca del banco', () => {
    const r = evaluarLlamada('900 123 456', { identidad: true, codigos: true });
    expect(r.veredicto).toBe('rojo');
    expect(r.senales.map((s) => s.id)).toEqual(['llamada-codigos', 'llamada-suplantacion']);
  });

  it('rojo con la «cuenta segura»', () => {
    expect(evaluarLlamada('', { dinero: true }).veredicto).toBe('rojo');
  });

  it('ámbar si venden algo desde un móvil normal', () => {
    const r = evaluarLlamada('612 345 678', { oferta: true });
    expect(r.veredicto).toBe('ambar');
    expect(r.senales[0]!.id).toBe('llamada-comercial-ilegal');
  });

  it('verde con una oferta desde un 400, con una explicación', () => {
    const r = evaluarLlamada('400 123 456', { oferta: true });
    expect(r.veredicto).toBe('verde');
    expect(r.notas[0]).toContain('400');
  });

  it('rojo con un número de pago', () => {
    expect(evaluarLlamada('806 123 456', {}).veredicto).toBe('rojo');
  });

  it('verde si no pasó nada raro', () => {
    expect(evaluarLlamada('', {}).veredicto).toBe('verde');
  });
});
