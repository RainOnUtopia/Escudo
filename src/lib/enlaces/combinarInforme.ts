import { calcularVeredicto } from './analizarEnlace';
import type { AnalisisEnlace, InformeRemoto, Senal } from './tipos';

const DIA_MS = 24 * 60 * 60 * 1000;

/**
 * Añade al análisis local lo que ha respondido el servidor
 * (listas de amenazas y antigüedad del dominio) y recalcula el semáforo.
 */
export function combinarInforme(
  local: AnalisisEnlace,
  remoto: InformeRemoto,
  ahora: Date = new Date(),
): AnalisisEnlace {
  const senales: Senal[] = [...local.senales];
  const comprobaciones = [...local.comprobaciones];
  const esOficial = comprobaciones.some((c) => c.id === 'oficial');

  if (remoto.safeBrowsing === 'peligroso') {
    senales.unshift({
      id: 'safe-browsing',
      gravedad: 'alta',
      titulo: 'Google la marca como posiblemente peligrosa',
      // Google exige lenguaje prudente y atribución en estos avisos.
      detalle: 'Según Google Safe Browsing, esta web podría intentar engañarte o dañar tu dispositivo.',
    });
  }

  if (remoto.urlhaus === 'malware') {
    senales.unshift({
      id: 'urlhaus',
      gravedad: 'alta',
      titulo: 'Aparece en una lista de webs con virus',
      detalle: 'Este enlace figura en URLhaus, una base de datos de enlaces que distribuyen programas maliciosos.',
    });
  }

  const listasConsultadas = [remoto.safeBrowsing, remoto.urlhaus].filter(
    (estado) => estado === 'limpio',
  ).length;
  const algunaPeligrosa = remoto.safeBrowsing === 'peligroso' || remoto.urlhaus === 'malware';
  if (listasConsultadas > 0 && !algunaPeligrosa) {
    comprobaciones.push({ id: 'listas', texto: 'No aparece en las listas de webs peligrosas consultadas.' });
  }

  if (remoto.dominioCreado) {
    const creado = new Date(remoto.dominioCreado);
    const dias = Math.floor((ahora.getTime() - creado.getTime()) / DIA_MS);
    if (Number.isFinite(dias) && dias >= 0) {
      if (dias < 30 && !esOficial) {
        senales.push({
          id: 'dominio-nuevo',
          gravedad: 'alta',
          titulo: dias <= 1 ? 'La web se creó ayer o hoy' : `La web se creó hace ${dias} días`,
          detalle: 'Las webs fraudulentas suelen durar poco y casi siempre son muy recientes.',
        });
      } else if (dias < 180 && !esOficial) {
        senales.push({
          id: 'dominio-reciente',
          gravedad: 'media',
          titulo: 'La web es bastante nueva',
          detalle: `Se creó hace unos ${Math.round(dias / 30)} meses. No es grave por sí solo, pero conviene fijarse más.`,
        });
      } else if (dias >= 365) {
        const anios = Math.floor(dias / 365);
        comprobaciones.push({
          id: 'antiguedad',
          texto: anios === 1 ? 'La web existe desde hace más de un año.' : `La web existe desde hace ${anios} años.`,
        });
      }
    }
  }

  const ordenadas = [...senales].sort(
    (a, b) => ['alta', 'media', 'baja'].indexOf(a.gravedad) - ['alta', 'media', 'baja'].indexOf(b.gravedad),
  );

  return {
    ...local,
    senales: ordenadas,
    comprobaciones,
    veredicto: calcularVeredicto(ordenadas, esOficial),
  };
}
