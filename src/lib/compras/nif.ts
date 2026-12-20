/**
 * Validación de NIF, NIE y CIF españoles por su dígito de control.
 * Un número con el control mal calculado no existe: o está mal copiado o es inventado.
 */
const LETRAS_DNI = 'TRWAGMYFPDXBNJZSQVHLCKE';
const LETRAS_CIF = 'JABCDEFGHI';

/** Quita espacios, guiones, puntos y el prefijo de país «ES». */
export function limpiarNif(texto: string): string {
  return texto.toUpperCase().replace(/[\s.\-/]/g, '').replace(/^ES(?=[0-9A-Z]{9}$)/, '');
}

export function esNifValido(entrada: string): boolean {
  const nif = limpiarNif(entrada);
  if (/^\d{8}[A-Z]$/.test(nif)) return LETRAS_DNI[Number(nif.slice(0, 8)) % 23] === nif[8];
  if (/^[XYZ]\d{7}[A-Z]$/.test(nif)) {
    const numero = Number(`${'XYZ'.indexOf(nif[0]!)}${nif.slice(1, 8)}`);
    return LETRAS_DNI[numero % 23] === nif[8];
  }
  if (/^[ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J]$/.test(nif)) {
    const digitos = nif.slice(1, 8);
    let suma = 0;
    for (let i = 0; i < 7; i++) {
      const d = Number(digitos[i]);
      if (i % 2 === 0) {
        const doble = d * 2;
        suma += Math.floor(doble / 10) + (doble % 10);
      } else {
        suma += d;
      }
    }
    const control = (10 - (suma % 10)) % 10;
    const letra = nif[0]!;
    const final = nif[8]!;
    // Unos tipos de entidad llevan siempre letra; otros, siempre número; el resto, cualquiera.
    if ('PQRSNW'.includes(letra)) return final === LETRAS_CIF[control];
    if ('ABEH'.includes(letra)) return final === String(control);
    return final === String(control) || final === LETRAS_CIF[control];
  }
  return false;
}

/** ¿Tiene forma de NIF/NIE/CIF español (aunque el control esté mal)? */
export function pareceNif(entrada: string): boolean {
  const nif = limpiarNif(entrada);
  return /^(\d{8}[A-Z]|[XYZ]\d{7}[A-Z]|[ABCDEFGHJNPQRSUVW]\d{7}[0-9A-J])$/.test(nif);
}
