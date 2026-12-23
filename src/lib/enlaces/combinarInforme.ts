import { analizarEnlace, calcularVeredicto } from './analizarEnlace';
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
  let senales: Senal[] = [...local.senales];
  let comprobaciones = [...local.comprobaciones];
  let destino: string | undefined;

  // Enlace acortado cuyo destino conocemos: se analiza el destino con las mismas
  // reglas y deja de ser «un enlace que no se sabe adónde lleva».
  const analisisDestino = remoto.destino ? analizarEnlace(remoto.destino) : null;
  if (analisisDestino) {
    destino = analisisDestino.enlace;
    const vistas = new Set<string>();
    senales = [...senales.filter((s) => s.id !== 'acortador'), ...analisisDestino.senales].filter((s) =>
      vistas.has(s.id) ? false : (vistas.add(s.id), true),
    );
    comprobaciones = [
      { id: 'destino', texto: `Es un enlace acortado. Hemos mirado adónde lleva: ${analisisDestino.servidor}.` },
      ...analisisDestino.comprobaciones,
    ];
  }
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

  const algunaPeligrosa = remoto.safeBrowsing === 'peligroso' || remoto.urlhaus === 'malware';
  const dias = remoto.dominioCreado ? Math.floor((ahora.getTime() - new Date(remoto.dominioCreado).getTime()) / DIA_MS) : NaN;

  if (remoto.listas === 'listada' && !esOficial) {
    // Una web antigua en la lista suele ser una web real que alguien atacó: se avisa sin
    // acusarla de estafa. Una web nueva o de edad desconocida en la lista es peligro claro.
    const antigua = Number.isFinite(dias) && dias >= 2 * 365;
    senales.unshift(
      antigua
        ? {
            id: 'lista-engano',
            gravedad: 'media',
            titulo: 'Aparece en una lista de webs de engaño',
            detalle: 'Puede ser una web real que alguien atacó para engañar desde ella. No escribas datos ni pagues ahí.',
          }
        : {
            id: 'lista-engano',
            gravedad: 'alta',
            titulo: 'Aparece en una lista de webs de engaño',
            detalle: 'Figura en Phishing.Database, una lista pública de webs que se hacen pasar por otras para robar datos.',
          },
    );
  }

  if (remoto.inversion === 'advertida' && !esOficial) {
    senales.unshift({
      id: 'inversion-advertida',
      gravedad: 'alta',
      titulo: 'Un supervisor financiero advierte sobre esta web',
      detalle:
        'Figura en la lista de alertas a inversores de ASIC (el supervisor financiero de Australia): ofrece inversiones sin autorización o se hace pasar por una empresa real. No le des dinero ni datos.',
    });
  }

  if (remoto.virustotal === 'peligroso' || remoto.virustotal === 'sospechoso') {
    const n = remoto.virustotalMotores ?? 0;
    senales.unshift(
      remoto.virustotal === 'peligroso'
        ? {
            id: 'virustotal',
            gravedad: 'alta',
            titulo: `${n} antivirus la marcan como peligrosa`,
            detalle: 'Según VirusTotal, que reúne los análisis de decenas de antivirus.',
          }
        : {
            id: 'virustotal',
            gravedad: 'media',
            titulo: 'Algunos antivirus desconfían de esta web',
            detalle: `Según VirusTotal, ${n} antivirus la consideran peligrosa. No es concluyente, pero conviene tener cuidado.`,
          },
    );
  }

  // Fuentes que han respondido sin encontrar nada: se nombran para que se vea qué se ha mirado.
  const fuentesLimpias = [
    remoto.safeBrowsing === 'limpio' && 'Google Safe Browsing',
    remoto.urlhaus === 'limpio' && 'URLhaus',
    remoto.listas === 'limpio' && 'Phishing.Database',
    remoto.virustotal === 'limpio' && 'VirusTotal',
  ].filter((f): f is string => Boolean(f));
  const algunaMarca = algunaPeligrosa || remoto.listas === 'listada' || remoto.virustotal === 'peligroso' || remoto.inversion === 'advertida';
  if (fuentesLimpias.length > 0 && !algunaMarca) {
    comprobaciones.push({ id: 'listas', texto: `No aparece en las listas de webs peligrosas: ${unirFuentes(fuentesLimpias)}.` });
  }

  // Entre las webs más visitadas del mundo, y sin ninguna marca de peligro: punto a favor.
  if (remoto.popular === true && !algunaMarca && !esOficial) {
    comprobaciones.push({ id: 'popular', texto: 'Es una de las 100.000 webs más visitadas del mundo (según la lista Tranco).' });
  }

  // Sin fecha de alta (p. ej. en .es): solo se informa de desde cuándo hay copias archivadas.
  // No cuenta como garantía: un dominio caducado puede comprarlo otra persona con su historial.
  if (!remoto.dominioCreado && remoto.archivadaDesde) {
    const desde = new Date(remoto.archivadaDesde);
    const anios = (ahora.getTime() - desde.getTime()) / (365.25 * DIA_MS);
    if (Number.isFinite(anios) && anios >= 1) {
      comprobaciones.push({
        id: 'archivo',
        texto: `Hay copias de esta web en el archivo de Internet desde ${desde.getUTCFullYear()}.`,
      });
    }
  }

  if (remoto.dominioCreado) {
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

  // Reputación: entre las webs más visitadas y con al menos 5 años de historia (fecha de alta
  // o, sin ella, copias en el archivo de Internet), sin ninguna marca de peligro.
  // El registro .es no da la fecha y el archivo falla a menudo: en un .es muy visitado, no saberla
  // no cuenta en contra (antes Tiendanimal o Conforama salían en rojo por esto).
  const desde = remoto.dominioCreado ?? remoto.archivadaDesde;
  const aniosHistoria = desde ? (ahora.getTime() - new Date(desde).getTime()) / (365.25 * DIA_MS) : 0;
  const sinFechaEs = !desde && local.dominio.endsWith('.es');
  const reputada = remoto.popular === true && !algunaMarca && (sinFechaEs || (Number.isFinite(aniosHistoria) && aniosHistoria >= 5));

  return {
    ...local,
    ...(destino ? { destino } : {}),
    ...(reputada ? { reputada } : {}),
    senales: ordenadas,
    comprobaciones,
    veredicto: calcularVeredicto(ordenadas, esOficial),
  };
}

function unirFuentes(fuentes: string[]): string {
  return fuentes.length === 1 ? fuentes[0]! : `${fuentes.slice(0, -1).join(', ')} y ${fuentes.at(-1)}`;
}
