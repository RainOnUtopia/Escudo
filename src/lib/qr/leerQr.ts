/**
 * Lee un código QR de una foto o una captura, en el propio móvil (no se envía nada).
 * Usa el lector del navegador si lo tiene (Chrome en Android) y, si no, jsQR.
 */
const MAX_LADO = 1600;

interface DetectorQr {
  detect(imagen: ImageBitmap): Promise<{ rawValue: string }[]>;
}
type ConstructorDetector = new (opciones: { formats: string[] }) => DetectorQr;

async function conNavegador(imagen: ImageBitmap): Promise<string | null> {
  const Detector = (globalThis as { BarcodeDetector?: ConstructorDetector & { getSupportedFormats?: () => Promise<string[]> } }).BarcodeDetector;
  if (!Detector) return null;
  try {
    const formatos = (await Detector.getSupportedFormats?.()) ?? [];
    if (!formatos.includes('qr_code')) return null;
    const codigos = await new Detector({ formats: ['qr_code'] }).detect(imagen);
    return codigos[0]?.rawValue?.trim() || null;
  } catch {
    return null;
  }
}

async function conJsQr(imagen: ImageBitmap): Promise<string | null> {
  const escala = Math.min(1, MAX_LADO / Math.max(imagen.width, imagen.height));
  const ancho = Math.max(1, Math.round(imagen.width * escala));
  const alto = Math.max(1, Math.round(imagen.height * escala));
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const contexto = lienzo.getContext('2d', { willReadFrequently: true });
  if (!contexto) return null;
  contexto.drawImage(imagen, 0, 0, ancho, alto);
  const { data } = contexto.getImageData(0, 0, ancho, alto);
  const { default: jsQR } = await import('jsqr');
  return jsQR(data, ancho, alto, { inversionAttempts: 'attemptBoth' })?.data?.trim() || null;
}

/** Contenido del código QR de la imagen, o null si no hay ninguno. */
export async function leerQr(archivo: Blob): Promise<string | null> {
  let imagen: ImageBitmap;
  try {
    imagen = await createImageBitmap(archivo);
  } catch {
    return null;
  }
  try {
    return ((await conNavegador(imagen)) ?? (await conJsQr(imagen)))?.slice(0, 4000) ?? null;
  } finally {
    imagen.close();
  }
}
