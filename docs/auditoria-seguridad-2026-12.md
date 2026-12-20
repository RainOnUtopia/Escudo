# Auditoría de seguridad y fiabilidad — diciembre de 2026

Objetivo: comprobar que Defens@ es segura (no se puede usar para atacar a nadie ni filtra datos) y fiable (no se bloquea, no falla en silencio y no da resultados erróneos por un fallo externo).

## Resumen

| Gravedad | Hallazgo | Estado |
| --- | --- | --- |
| Alta | Un texto largo sin espacios congelaba la app al analizar el mensaje (expresión regular con crecimiento explosivo) | Corregido |
| Alta | Un texto con guiones repetidos tardaba 12 s en buscar enlaces | Corregido |
| Alta | Una página con miles de `<script>` sin cerrar consumía 2,8 s de CPU en el servidor | Corregido |
| Alta | Leer una tienda de 2 MB costaba unos 150 ms de CPU; el plan gratuito corta a los 10 ms (error 1102) | Corregido (~9-12 ms) |
| Alta | En la tarea semanal de la guía, el permiso de escritura estaba disponible mientras se instalaban dependencias | Corregido |
| Media | `ci.yml` con pasos duplicados y versiones mezcladas tras una fusión de Dependabot | Corregido |
| Media | Peor caso de espera en el servidor: ~31 s (la app abandona a los 9-10 s) | Corregido (~8,5 s) |
| Media | Si fallaba la descarga de Phishing.Database al recompilar, se publicaban listas vacías | Corregido |
| Media | Una lista externa manipulada podría marcar como estafa webs muy usadas | Corregido |
| Baja | Un error inesperado del Worker mostraba la página de error de Cloudflare | Corregido |
| Baja | Un error al pintar una pantalla dejaba la app en blanco | Corregido |
| Baja | El enlace de origen de las guías automáticas no se validaba al mostrarlo | Corregido |

## Método

- Pruebas de rendimiento con textos y HTML hostiles (200.000 caracteres repetitivos, etiquetas sin cerrar, comentarios abiertos, cadenas de guiones y puntos) y con páginas de 0,3, 1 y 2 MB.
- *Fuzzing*: 3.000 entradas aleatorias (letras de otros alfabetos, caracteres de control, emojis, punycode) contra todos los analizadores.
- Revisión del Worker: validación de entrada, SSRF (IP de metadatos `169.254.169.254`, `localhost`), Origin, tamaños, cabeceras, errores.
- Revisión de los flujos de GitHub Actions y de la cadena de suministro.
- Búsqueda de secretos en el código publicado y en el repositorio; `npm audit`.
- Prueba en navegador con la CSP real y axe (WCAG 2.2 AA).

## Detalle de las correcciones

### Bloqueos por expresiones regulares (ReDoS)
- `analizarMensaje`: la expresión que quitaba los enlaces del texto (`\S*[a-z0-9-]+\.…`) retrocedía de forma cúbica. Ahora se recorre palabra a palabra y el texto se limita a 20.000 caracteres.
- `extraerEnlaces`: las partes del nombre tenían repeticiones sin tope. Ahora tienen el tope del estándar DNS (63) y se analizan como mucho 20.000 caracteres y 50 enlaces.
- Resultado: todos los casos hostiles tardan menos de 6 ms (antes, de 12 s a varios minutos).

### Lectura de páginas en el servidor
- Nuevo `prepararHtml`: una sola pasada con `indexOf` que separa cabecera, bloques JSON-LD y cuerpo sin scripts ni comentarios (con topes de 100 KB, 10 × 200 KB y 150 KB). Una etiqueta sin cerrar descarta el resto en vez de obligar a buscar miles de veces.
- Todas las expresiones restantes tienen cuantificadores con tope y se aplican a trozos pequeños; el texto visible se calcula una sola vez.
- La descarga se limita a 1 MB.
- Resultado: 7-12 ms por página (antes 150 ms) y 2-11 ms con HTML hostil (antes 2,8 s).

### Cadena de suministro (GitHub Actions)
- La tarea semanal se divide en dos trabajos. El que instala dependencias y llama a la IA solo puede leer. El que publica no instala nada y solo acepta los dos archivos JSON de la guía.
- `npm ci --ignore-scripts`: ninguna dependencia ejecuta código al instalarse.
- Acciones fijadas por huella SHA (Dependabot las mantiene al día) y `persist-credentials: false`.

### Fiabilidad ante fallos externos
- Tiempo total por consulta: acortador 2,5 s + listas y RDAP 3,5 s + VirusTotal 2,5 s. La app espera 10 s.
- Listas de webs de engaño: si la descarga falla o trae menos de la mitad de entradas que la versión publicada, se reutilizan las listas publicadas.
- Avisos de INCIBE: si el canal no responde, se reutilizan los publicados (validados de nuevo).
- Lista «nunca marcar» con unas 150 webs muy usadas en España, por si la lista externa se equivoca o la manipulan.
- El Worker responde con un error JSON genérico ante cualquier fallo inesperado; la app sigue con su análisis local.
- La app muestra «Algo no ha ido bien — Volver a empezar» en vez de una pantalla en blanco.

## Comprobado sin problemas

- Cabeceras: CSP estricta sin `unsafe-inline`, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy`.
- SSRF: direcciones IP, `localhost` y metadatos de la nube se rechazan sin visitarlas; las redirecciones se revisan una a una.
- Origin obligatorio y límite por persona en la API.
- Sin secretos en el código publicado ni en el repositorio; `.dev.vars` y `.env` ignorados.
- `npm audit --omit=dev`: 0 vulnerabilidades.
- Accesibilidad: 0 infracciones en todas las pantallas.

## Riesgos aceptados

- El límite de peticiones vive en la memoria de cada copia del Worker: frena abusos desde un mismo origen, pero no es global.
- Las guías nuevas las redacta y revisa una IA sin supervisión humana (decisión del proyecto). Hay validación por reglas, una segunda revisión por IA y un aviso visible en la app.
- 4 avisos moderados de `npm audit` en herramientas de compilación (`glob`, `minimatch`, `workbox-build`). No llegan ni a la app ni al Worker.
- El consumo real de CPU en Cloudflare no se puede medir desde aquí. Las medidas locales están por debajo del límite, pero conviene vigilarlo (ver abajo).

## Recomendaciones

1. **Vigilar los errores de CPU:** en Cloudflare, Worker **escudo** → **Métricas** → **Errores**, comprobar de vez en cuando que «Exceeded CPU Time Limits» está a cero.
2. **Dominio propio:** evita que una copia en otra dirección `workers.dev` parezca la oficial.
3. **Plantilla para avisar de errores** en GitHub (falsos avisos o estafas no detectadas).
4. Repetir esta auditoría cada 6 meses o tras cambios grandes.
