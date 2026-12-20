/**
 * Lee el texto de una captura de pantalla en el propio móvil (tesseract.js).
 * La librería y los datos en español se cargan solo cuando hacen falta, desde la
 * propia app (dist/ocr): la imagen no se envía a ningún sitio.
 */
export type Progreso = (fraccion: number) => void;

/** Tamaño máximo de imagen aceptado (las capturas suelen ocupar menos de 5 MB). */
export const MAX_BYTES_IMAGEN = 15 * 1024 * 1024;

export async function leerTextoDeImagen(imagen: Blob, alProgresar?: Progreso): Promise<string> {
  if (!imagen.type.startsWith('image/')) throw new Error('no es una imagen');
  if (imagen.size > MAX_BYTES_IMAGEN) throw new Error('imagen demasiado grande');

  const { createWorker, OEM } = await import('tesseract.js');
  const trabajador = await createWorker('spa', OEM.LSTM_ONLY, {
    workerPath: '/ocr/worker.min.js',
    corePath: '/ocr',
    langPath: '/ocr',
    gzip: true,
    // Sin «blob:»: la política de seguridad (CSP) solo permite código de la propia app.
    workerBlobURL: false,
    logger: (m: { status: string; progress: number }) => {
      if (m.status === 'recognizing text') alProgresar?.(m.progress);
    },
  });
  try {
    const { data } = await trabajador.recognize(imagen);
    return limpiarTextoLeido(data.text);
  } finally {
    await trabajador.terminate();
  }
}

/** Une las líneas cortadas y quita restos típicos del reconocimiento. */
export function limpiarTextoLeido(texto: string): string {
  return texto
    .replace(/[|¦]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 20_000);
}
