/**
 * Copia a dist/ocr/ lo necesario para leer capturas de pantalla en el propio móvil
 * (tesseract.js, licencia Apache-2.0; datos en español, licencia Apache-2.0/MIT).
 * Se sirve desde la propia app: ni la imagen ni el texto pasan por otros servidores.
 */
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const DESTINO = join('dist', 'ocr');
mkdirSync(DESTINO, { recursive: true });

const archivos: [string, string][] = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  // Solo el motor LSTM (el más preciso); el navegador elige la variante que admite.
  ['node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js', 'tesseract-core-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'tesseract-core-simd-lstm.wasm.js'],
  ['node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js', 'tesseract-core-relaxedsimd-lstm.wasm.js'],
  ['node_modules/@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz', 'spa.traineddata.gz'],
];
for (const [origen, nombre] of archivos) copyFileSync(origen, join(DESTINO, nombre));
console.log(`[ocr] ${archivos.length} archivos copiados.`);
