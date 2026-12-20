import { describe, expect, it } from 'vitest';
import { diasDesde, informe, revisarEstado } from '../../scripts/vigilar';

const ahora = Date.parse('2026-12-21T08:00:00Z');

describe('vigilancia', () => {
  it('todo correcto cuando claves, IA y listas están al día', () => {
    const r = revisarEstado(
      { safeBrowsing: true, urlhaus: true, virustotal: true, ia: true, actualizacionListas: true, listas: { fecha: '2026-12-21T05:30:00Z', entradas: 385000 }, popularidad: { fecha: '2026-12-21T05:30:00Z', entradas: 100000 }, inversion: { fecha: '2026-12-21T05:30:00Z', entradas: 4000 } },
      ahora,
    );
    expect(r.every((c) => c.ok)).toBe(true);
  });

  it('detecta claves que faltan y listas viejas', () => {
    const r = revisarEstado({ safeBrowsing: false, urlhaus: true, virustotal: true, ia: true, actualizacionListas: true, listas: { fecha: '2026-12-10T05:30:00Z', entradas: 385000 }, popularidad: { fecha: '2026-12-21T05:30:00Z', entradas: 100000 }, inversion: { fecha: '2026-12-21T05:30:00Z', entradas: 4000 } }, ahora);
    expect(r.filter((c) => !c.ok).map((c) => c.nombre)).toEqual(['Clave de Google Safe Browsing', 'Lista de webs de engaño']);
    expect(revisarEstado({ listas: null }, ahora).find((c) => c.nombre === 'Lista de webs de engaño')!.detalle).toBe('no publicada');
  });

  it('calcula antigüedades y escribe un informe sencillo', () => {
    expect(diasDesde('2026-12-20T08:00:00Z', ahora)).toBe(1);
    expect(diasDesde('no es fecha', ahora)).toBe(Infinity);
    const texto = informe([{ nombre: 'Web', ok: true, detalle: 'HTTP 200' }, { nombre: 'Clave de URLhaus', ok: false, detalle: 'falta' }]);
    expect(texto).toContain('Hay 1 problema(s)');
    expect(texto).toContain('| Clave de URLhaus | ❌ | falta |');
    expect(texto).toContain('se cerrará solo');
  });
});
