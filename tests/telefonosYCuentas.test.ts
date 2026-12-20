import { describe, expect, it } from 'vitest';
import { analizarMensaje } from '../src/lib/mensajes/analizarMensaje';
import { extraerTelefonos, ibanValido, paisesIban } from '../src/lib/mensajes/telefonosYCuentas';
import { desactivarEnlaces, textoParaConsultar } from '../src/lib/compartir';

const ids = (t: string) => analizarMensaje(t).senales.map((s) => s.id.replace('mensaje-', ''));

describe('teléfonos', () => {
  it('extrae números y descarta importes y fechas', () => {
    expect(extraerTelefonos('Llama al 612 345 678 o al +44 20 7946 0958').map((t) => t.numero)).toEqual(['612345678', '442079460958']);
    expect(extraerTelefonos('Total 1.234,56 € el 12/12/2026, pedido 4521')).toEqual([]);
  });

  it('avisa de los números de pago, también con +34', () => {
    expect(ids('Llame al 806 123 456 para recoger su premio')).toContain('telefono-pago');
    expect(ids('Contacte al +34 905 12 34 56')).toContain('telefono-pago');
    expect(analizarMensaje('Llame al 806 123 456 para recoger su premio').veredicto).toBe('rojo');
  });

  it('distingue números extranjeros, llamadas perdidas y redes internacionales caras', () => {
    expect(analizarMensaje('Banco Santander: llame al +44 20 7946 0958 para verificar').veredicto).toBe('ambar');
    expect(analizarMensaje('Te he llamado, devuélveme la llamada al +44 7700 900123').veredicto).toBe('rojo');
    expect(ids('+882 1234 5678 9')).toContain('telefono-internacional-caro');
    expect(analizarMensaje('+225 07 12 34 56 78').veredicto).toBe('ambar');
  });

  it('un número español normal no da avisos', () => {
    expect(analizarMensaje('Mi número es 612 345 678, llámame cuando puedas').senales).toEqual([]);
  });
});

describe('cuentas bancarias', () => {
  it('valida el dígito de control', () => {
    expect(ibanValido('ES91 2100 0418 4502 0005 1332')).toBe(true);
    expect(ibanValido('ES92 2100 0418 4502 0005 1332')).toBe(false);
    expect(ibanValido('LT12 1000 0111 0100 1000')).toBe(true);
  });

  it('avisa de cuentas extranjeras y no de las españolas', () => {
    expect(paisesIban('Ingresa en ES91 2100 0418 4502 0005 1332')).toEqual(['ES']);
    expect(ids('Ingresa en ES91 2100 0418 4502 0005 1332')).not.toContain('cuenta-extranjera');
    expect(analizarMensaje('Haz la transferencia a LT12 1000 0111 0100 1000, es urgente').veredicto).toBe('rojo');
    expect(ids('Paga en LT12 1000 0111 0100 1000')).toContain('cuenta-extranjera');
  });
});

describe('compartir con alguien de confianza', () => {
  it('desactiva los enlaces para que no se puedan pulsar', () => {
    expect(desactivarEnlaces('Pague en https://correos-envio.top/pago ya')).toBe('Pague en correos-envio[.]top/pago ya');
    expect(desactivarEnlaces('Entra en www.banco-falso.com')).toBe('Entra en www[.]banco-falso[.]com');
  });

  it('prepara un mensaje claro y recortado', () => {
    const t = textoParaConsultar('Probablemente es una estafa', 'Pague en https://correos-envio.top/pago' + ' x'.repeat(500));
    expect(t).toContain('Defens@ dice: «Probablemente es una estafa»');
    expect(t).toContain('correos-envio[.]top');
    expect(t).not.toContain('https://');
    expect(t.length).toBeLessThan(900);
  });
});
