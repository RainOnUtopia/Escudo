/**
 * Dirección pública de la app. Es la única copia: los scripts de compilación (que reutilizan
 * las listas ya publicadas si una fuente falla), la vigilancia diaria y las pruebas con
 * tiendas reales la leen de aquí. Se puede cambiar sin tocar código con la variable de
 * entorno URL_PRODUCCION.
 */
export const URL_PRODUCCION = (process.env.URL_PRODUCCION || 'https://escudo.defensa.workers.dev').replace(/\/$/, '');
