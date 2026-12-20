/**
 * Pasa por las reglas de la app los mensajes de ejemplo de los avisos recientes de INCIBE
 * (scripts/buscar-huecos.ts) y avisa de los que salen en verde. Solo se ejecuta en el flujo
 * semanal (HUECOS=1); en las pruebas normales se comprueban las funciones auxiliares.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { apareceEnAviso, textoPagina, validarEjemplos, type Ejemplo } from '../../scripts/buscar-huecos';
import { analizarLocal } from '../../src/lib/analizarLocal';
import { desactivarEnlaces } from '../../src/lib/enlaces/desactivar';

describe('extracción de ejemplos', () => {
  const aviso = 'Se ha detectado una campaña. Ejemplo: "Correos: su paquete está retenido por tasas impagadas, pague 1,99 € aquí". Consejos: no pulses.';

  it('solo acepta ejemplos que están de verdad en el aviso', () => {
    const datos = {
      ejemplos: [
        { canal: 'sms', texto: 'Correos: su paquete está retenido por tasas impagadas, pague 1,99 € aquí' },
        { canal: 'sms', texto: 'Mensaje inventado por la IA que no aparece en ningún sitio del aviso' },
      ],
    };
    expect(validarEjemplos(datos, aviso).map((e) => e.texto)).toEqual(['Correos: su paquete está retenido por tasas impagadas, pague 1,99 € aquí']);
    expect(validarEjemplos('no es json', aviso)).toEqual([]);
    expect(apareceEnAviso('corto', aviso)).toBe(false);
  });

  it('saca el texto visible de una página', () => {
    expect(textoPagina('<p>Hola<script>x()</script></p><div>Adiós&nbsp;ya</div>')).toBe('Hola\nAdiós ya');
  });
});

describe.skipIf(process.env.HUECOS !== '1')('huecos en los avisos recientes de INCIBE', () => {
  it('todos los ejemplos se detectan', () => {
    const ruta = 'huecos-ejemplos.json';
    const { revisados, ejemplos } = existsSync(ruta)
      ? (JSON.parse(readFileSync(ruta, 'utf8')) as { revisados: number; ejemplos: Ejemplo[] })
      : { revisados: 0, ejemplos: [] };
    const sinDetectar = ejemplos.filter((e) => analizarLocal(e.texto).veredicto === 'verde');
    writeFileSync(
      'huecos.md',
      [
        sinDetectar.length === 0
          ? `✅ Defens@ detecta los ${ejemplos.length} mensajes de ejemplo de los ${revisados} avisos recientes de INCIBE.`
          : `⚠️ Defens@ no detecta ${sinDetectar.length} de los ${ejemplos.length} mensajes de ejemplo de los avisos recientes de INCIBE.`,
        '',
        ...sinDetectar.flatMap((e) => [
          `### ${e.aviso}`,
          `Aviso: ${e.enlace} · Canal: ${e.canal}`,
          '',
          ...desactivarEnlaces(e.texto).split('\n').map((l) => `> ${l}`),
          '',
        ]),
        sinDetectar.length > 0
          ? '**Qué hacer**: pide a Claude que añada estos ejemplos a tests/datos/mensajes.json y ajuste las reglas. El aviso se cerrará solo cuando se detecten.'
          : '',
      ].join('\n'),
    );
    expect(sinDetectar.map((e) => e.texto.slice(0, 60))).toEqual([]);
  });
});
