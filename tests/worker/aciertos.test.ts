/**
 * Mide los aciertos del análisis local con una batería de mensajes inventados
 * (tests/datos/mensajes.json). Con ESCRIBIR=1 actualiza docs/aciertos.md.
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import datos from '../datos/mensajes.json';
import { analizarLocal } from '../../src/lib/analizarLocal';

function contar(lista: string[]) {
  const veredictos = lista.map((m) => analizarLocal(m).veredicto);
  return {
    total: lista.length,
    rojo: veredictos.filter((v) => v === 'rojo').length,
    ambar: veredictos.filter((v) => v === 'ambar').length,
    verde: veredictos.filter((v) => v === 'verde').length,
  };
}

const pct = (n: number, d: number) => `${Math.round((n / d) * 100)} %`;

describe('aciertos con la batería de mensajes', () => {
  const estafas = contar(datos.estafas);
  const legitimos = contar(datos.legitimos);

  it('detecta casi todas las estafas (ninguna debería salir en verde)', () => {
    const fallos = datos.estafas.filter((m) => analizarLocal(m).veredicto === 'verde');
    expect(fallos, fallos.join('\n')).toHaveLength(0);
    expect(estafas.rojo / estafas.total).toBeGreaterThanOrEqual(0.8);
  });

  it('casi no da falsos avisos en mensajes normales', () => {
    const enRojo = datos.legitimos.filter((m) => analizarLocal(m).veredicto === 'rojo');
    expect(enRojo, enRojo.join('\n')).toHaveLength(0);
    expect(legitimos.ambar / legitimos.total).toBeLessThanOrEqual(0.1);
  });

  it('informe', () => {
    const texto = [
      '# Aciertos del análisis',
      '',
      'Medición automática del análisis que hace la app **en el móvil, sin servidor** (sin listas externas ni VirusTotal), con la batería de mensajes inventados de `tests/datos/mensajes.json`. Se repite en cada cambio.',
      '',
      '| | Mensajes | Rojo | Ámbar | Verde |',
      '| --- | --- | --- | --- | --- |',
      `| Estafas | ${estafas.total} | ${estafas.rojo} (${pct(estafas.rojo, estafas.total)}) | ${estafas.ambar} (${pct(estafas.ambar, estafas.total)}) | ${estafas.verde} (${pct(estafas.verde, estafas.total)}) |`,
      `| Mensajes normales | ${legitimos.total} | ${legitimos.rojo} (${pct(legitimos.rojo, legitimos.total)}) | ${legitimos.ambar} (${pct(legitimos.ambar, legitimos.total)}) | ${legitimos.verde} (${pct(legitimos.verde, legitimos.total)}) |`,
      '',
      `- **Estafas detectadas** (rojo o ámbar): ${pct(estafas.rojo + estafas.ambar, estafas.total)}.`,
      `- **Falsos avisos** (mensajes normales en rojo o ámbar): ${pct(legitimos.rojo + legitimos.ambar, legitimos.total)}.`,
      '',
      'Límites: los mensajes los ha escrito el propio proyecto siguiendo patrones públicos y las reglas se han ajustado con esta misma batería, así que con mensajes reales la cifra será peor. Para medirlo mejor, añade mensajes reales **anonimizados** (sin nombres, teléfonos ni datos de nadie). Con el servidor (listas, Google Safe Browsing, VirusTotal) la detección real de enlaces es mayor.',
      '',
    ].join('\n');
    console.log(texto);
    if (process.env.ESCRIBIR) writeFileSync('docs/aciertos.md', texto);
  });
});
