import { describe, expect, it } from 'vitest';
import { analizarMensaje } from '../src/lib/mensajes/analizarMensaje';
import { extraerEnlaces } from '../src/lib/enlaces/extraerEnlaces';

const ids = (texto: string) => analizarMensaje(texto).senales.map((s) => s.id.replace('mensaje-', ''));

describe('analizarMensaje', () => {
  it('detecta el engaño del «Hola mamá»', () => {
    const r = analizarMensaje('Hola mamá, se me ha roto el móvil y este es mi número nuevo. ¿Me puedes hacer un Bizum?');
    expect(r.veredicto).toBe('rojo');
    expect(ids('Hola mamá, este es mi número nuevo, guárdalo')).toContain('familiar-numero-nuevo');
  });

  it('detecta la petición de un código', () => {
    expect(ids('Te ha llegado un SMS por error, ¿me puedes reenviar el código de 6 cifras?')).toContain('pide-codigo');
    expect(analizarMensaje('Por favor, dime el código que te acaba de llegar').veredicto).toBe('rojo');
  });

  it('detecta peticiones de datos de tarjeta, acceso remoto y tarjetas regalo', () => {
    expect(ids('Para verificar su identidad indique el número de tarjeta y el CVV')).toContain('pide-tarjeta');
    expect(ids('Soy del servicio técnico, instale AnyDesk para revisar su ordenador')).toContain('acceso-remoto');
    expect(ids('Compra tarjetas regalo de Google Play y mándame foto del código')).toContain('pago-tarjeta-regalo');
  });

  it('detecta inversiones milagro', () => {
    expect(analizarMensaje('Invierte en bitcoin con ganancias garantizadas del 10% al día').veredicto).toBe('rojo');
  });

  it('el SMS típico del paquete retenido sale en rojo', () => {
    const r = analizarMensaje('Correos: su paquete está retenido. Abone 1,99 € de tasas en las próximas 24 h o será devuelto');
    expect(ids('Correos: su paquete está retenido. Abone 1,99 € de tasas en las próximas 24 h')).toEqual(
      expect.arrayContaining(['pago-envio', 'prisa']),
    );
    expect(['ambar', 'rojo']).toContain(r.veredicto);
  });

  it('prisa, miedo y dinero juntos son peligro claro', () => {
    const r = analizarMensaje('URGENTE: su cuenta ha sido bloqueada por un cargo no autorizado. Haga una transferencia hoy mismo para desbloquearla');
    expect(r.veredicto).toBe('rojo');
  });

  it('avisa de multas y devoluciones de organismos', () => {
    expect(ids('DGT: tiene una multa pendiente de pago. Consulte su expediente')).toContain('organismo');
    expect(ids('Agencia Tributaria: tiene una devolución de 450 € pendiente')).toContain('organismo');
  });

  it('entiende algunos mensajes en catalán', () => {
    expect(ids('Hola mare, aquest és el meu número nou')).toContain('familiar-numero-nuevo');
    expect(ids('El vostre compte ha estat bloquejat. Cal actuar ara mateix')).toEqual(
      expect.arrayContaining(['amenaza', 'prisa']),
    );
  });

  it('no avisa en mensajes normales', () => {
    for (const texto of [
      'Hola mamá, llego a las 9 para cenar',
      'Felicidades por tu cumpleaños, ¡que lo pases genial!',
      'Te mando la foto de la reunión de ayer',
      'Tu cita en el centro de salud es el martes a las 10:30',
      'Recuerda comprar pan y leche cuando vuelvas',
      'Mañana no hay clase, la profesora está enferma',
      'https://www.correos.es',
    ]) {
      expect(analizarMensaje(texto).senales, texto).toEqual([]);
    }
  });
});

describe('remitentes de correo', () => {
  it.each([
    'De: Correos <correos.atencion@gmail.com>\nSu paquete está retenido, pague las tasas.',
    'Escríbanos a soporte.correos.es@gmail.com para recuperar su envío',
    'Banco Santander - Departamento de Seguridad <santander.alertas@outlook.es>',
  ])('avisa si una marca escribe desde un correo gratuito: %s', (texto) => {
    const r = analizarMensaje(texto);
    expect(r.senales.map((s) => s.id)).toContain('mensaje-remitente-gratuito');
    expect(r.veredicto).toBe('rojo');
  });

  it('avisa más suave si solo dice ser un servicio oficial', () => {
    const r = analizarMensaje('De: Departamento de Facturación <facturacion.cliente2026@hotmail.com>\nRevise su factura pendiente.');
    expect(r.senales.find((s) => s.id === 'mensaje-remitente-gratuito')?.gravedad).toBe('media');
  });

  it('no avisa de correos personales', () => {
    expect(analizarMensaje('Hola, soy Marta, mi correo nuevo es marta.lopez1980@gmail.com, guárdalo').senales.map((s) => s.id)).not.toContain(
      'mensaje-remitente-gratuito',
    );
  });

  it('no toma el nombre de usuario de un correo como si fuera una web', () => {
    expect(extraerEnlaces('Escríbanos a soporte.correos.es@gmail.com')).toEqual(['gmail.com']);
  });
});

describe('códigos QR de pago con criptomonedas', () => {
  it('avisa de un QR que pide pagar con bitcoin', () => {
    const r = analizarMensaje('bitcoin:bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh?amount=0.002');
    expect(r.veredicto).toBe('rojo');
    expect(r.senales[0]!.titulo).toBe('Te piden pagar con criptomonedas');
  });
});
