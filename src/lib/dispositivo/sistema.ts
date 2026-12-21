export type Sistema = 'android' | 'iphone';

/** Sistema del móvil según el navegador (solo para elegir qué pasos enseñar primero). */
export function sistemaProbable(): Sistema {
  const ua = navigator.userAgent;
  const esIpad = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
  return /iPhone|iPad|iPod/.test(ua) || esIpad ? 'iphone' : 'android';
}
