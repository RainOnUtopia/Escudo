# Modelo de amenazas de Defens@

Versión 0.2 · Alcance: PWA, API `/api/comprobar` y `/api/producto`, servicios externos y Workers AI.

Defens@ protege a personas sin conocimientos técnicos, así que un fallo de la app no solo es un fallo técnico: puede hacer que alguien confíe en una estafa. Este documento recoge qué puede salir mal y cómo se mitiga. Se revisa en cada fase.

## Activos

| Activo | Por qué importa |
| --- | --- |
| Texto que pega la persona | Puede contener datos personales (nombres, teléfonos, direcciones). |
| Enlaces que se consultan | Revelan qué mensajes recibe alguien. |
| Claves de Google Safe Browsing y abuse.ch | Su robo permitiría agotar las cuotas gratuitas. |
| Integridad del resultado | Un «verde» falso puede costar dinero a quien lo cree. |
| Cuota gratuita de Workers AI | Si se agota, la revisión de compras deja de leer páginas hasta el día siguiente. |
| Reputación del nombre Defens@ | Una copia falsa de la app podría usarse para estafar. |

## Flujo de datos

1. La persona pega texto en la PWA. El texto **se analiza en el navegador** y no sale del dispositivo.
2. Solo los enlaces extraídos se envían a `/api/comprobar` (Worker de Cloudflare).
3. La función envía el enlace a Google Safe Browsing y URLhaus, y el dominio a RDAP. Busca el servidor en la lista de Phishing.Database, que va dentro de la app (no sale de Cloudflare). Solo si nada lo ha marcado y la web tiene menos de 5 años, consulta a VirusTotal el informe del **nombre de la web** (nunca el enlace ni un análisis nuevo). **Nunca visita la web del enlace.** Si es un enlace acortado (bit.ly, tinyurl…), solo pregunta al acortador adónde lleva (petición `HEAD`, sin seguir hasta el destino) y revisa también esa dirección.
4. La respuesta vuelve a la PWA, que combina el informe con su análisis local.
5. Solo al revisar una compra, `/api/producto` quita los parámetros de seguimiento del enlace, **descarga la página del producto** y pide a Workers AI que copie sus datos (precio, envío, pagos…) a un formato fijo.
6. La PWA decide el semáforo con reglas fijas a partir de esos datos. **La IA nunca decide si una tienda es fiable.**

Límite de confianza: todo lo que llega a la función desde Internet se considera hostil; todo lo que devuelven los servicios externos se valida antes de usarlo.

## Amenazas (STRIDE)

| Categoría | Amenaza | Mitigación | Estado |
| --- | --- | --- | --- |
| Suplantación (S) | Una web copia la app con el mismo nombre para robar datos. | Un único dominio oficial anunciado en el README y en la app; la app nunca pide datos personales ni de pago. | Parcial |
| Suplantación (S) | Otra web usa nuestra API como servicio gratuito. | Cabecera `Origin` obligatoria e igual a la de la app; límite por IP en memoria (30/min en `/api/comprobar`, 12/min en `/api/producto`). Un script puede falsificar `Origin`: el límite es lo que protege la cuota. | Parcial |
| Manipulación (T) | Respuesta alterada de un servicio externo. | HTTPS hacia todos los servicios; validación de forma de la respuesta en la función y en la PWA. | Hecho |
| Manipulación (T) | Inyección de código mediante el texto pegado (XSS). | React escapa todo el texto; CSP estricta sin `unsafe-inline` ni `unsafe-eval` (ni en scripts ni en estilos); respuestas de la API con `nosniff`. | Hecho |
| Repudio (R) | Sin registros, no se pueden investigar abusos. | Decisión consciente: se prioriza no registrar enlaces. Solo métricas agregadas de Cloudflare. | Aceptado |
| Divulgación (I) | Los enlaces consultados revelan la vida privada de la persona. | Ningún registro de enlaces; la caché usa una huella SHA-256 y caduca a los 30 minutos; `Referrer-Policy: no-referrer`. | Hecho |
| Divulgación (I) | Fuga de las claves de API. | Claves solo como secretos de Cloudflare; nunca en el repositorio ni en el navegador; `.dev.vars` en `.gitignore`. | Hecho |
| Divulgación (I) | SSRF: usar `/api/producto` para que el servidor visite direcciones internas. | Solo dominios públicos de la lista de sufijos públicos (sin IPs, nombres internos, credenciales ni puertos raros); redirecciones seguidas a mano y revisadas una a una (máx. 3); solo `text/html`; máx. 2 MB y 7 s; sin cookies. Además, un dominio público podría apuntar a una IP interna: como defensa extra, la plataforma de Workers no da acceso a redes internas. `/api/comprobar` no descarga nada. | Hecho |
| Manipulación (T) | Inyección de instrucciones: la página del vendedor intenta convencer a la IA de que la tienda es segura. | La IA solo rellena campos tipados; el texto de la página va marcado como datos; cada campo se valida (tipos, rangos, longitud, sin caracteres de control); el semáforo lo calculan reglas fijas; los datos se muestran como «lo que dice la página». | Hecho |
| Integridad del resultado | La IA se equivoca al leer un dato (precio, plazo). | Prioridad a los datos estándar de la página (schema.org); aviso visible de que lo ha leído un programa automático; las reglas graves (pago solo por transferencia) dependen de datos explícitos. | Parcial |
| Repudio / reputación | Visitar páginas de tiendas puede ir contra sus condiciones. | Solo cuando la persona lo pide; agente identificado con honestidad (`DefensaBot`); una visita por producto y caché de 6 h; si la tienda bloquea, se respeta y se informa. | Aceptado |
| Denegación de servicio (D) | Agotar el plan gratuito (100.000 peticiones al día, 10.000 neuronas de IA al día) o las cuotas de las APIs. | Límite por IP; caché de resultados (en memoria del Worker, porque la caché de Cloudflare no actúa en `*.workers.dev`); cuerpo leído por trozos con tope; tamaño máximo de petición y de texto enviado a la IA; tiempos máximos; en el plan gratuito el exceso se bloquea sin coste; la app sigue funcionando con reglas locales y fichas de tiendas. | Parcial |
| Integridad del resultado | Una lista pública incluye una web legítima (atacada en el pasado o plataforma compartida). | Se quitan plataformas grandes, webs oficiales y administraciones; un dominio con 25 o más webs listadas debajo se trata como plataforma; una web de más de 2 años en la lista recibe un aviso prudente, no «estafa». | Parcial |
| Divulgación (I) | VirusTotal comparte con su comunidad lo que se le envía. | Solo se consulta el informe existente del dominio (GET); nunca se envía el enlace ni se pide un análisis. | Hecho |
| Denegación de servicio (D) | Agotar la cuota gratuita de VirusTotal (4/min, 500/día). | Solo casos dudosos; caché de 6 h por dominio; límite por copia del Worker; ante un 429 se pausa un minuto y la app sigue con el resto de fuentes. | Hecho |
| Manipulación (T) | El canal RSS de INCIBE devuelve contenido alterado o malicioso. | Se descarga al compilar, nunca desde el navegador; solo se guardan título (texto plano, sin etiquetas ni caracteres de control, máx. 200), fecha y enlace, que debe ser `https://www.incibe.es/…`; la app vuelve a validarlo y React lo muestra como texto. | Hecho |
| Integridad del resultado | La IA redacta una guía con un consejo erróneo y se publica sin revisión humana (decisión del proyecto). | La IA solo puede usar el aviso de INCIBE y consejos generales; el aviso va marcado como dato; una segunda consulta revisa la guía y ante la duda la rechaza; reglas fijas (longitudes, sin enlaces, sin teléfonos salvo el 017, identificadores únicos); comprobación de tipos y pruebas antes de publicar; la app indica que la guía es automática y enlaza al aviso original. | Aceptado |
| Elevación de privilegios (E) | La tarea semanal puede escribir en el repositorio. | Dos trabajos: el que instala dependencias y llama a la IA solo puede leer; el que publica no instala nada y solo acepta los dos JSON de la guía. `npm ci --ignore-scripts` y acciones fijadas por huella. | Hecho |
| Denegación de servicio (D) | Texto o HTML hostil diseñado para bloquear expresiones regulares (ReDoS) o agotar los 10 ms de CPU. | Lectura lineal del HTML con topes; cuantificadores acotados; textos limitados a 20.000 caracteres; descarga limitada a 1 MB; pruebas de robustez con tiempo máximo en cada cambio. | Hecho |
| Integridad del resultado | Una fuente externa falla o llega incompleta al recompilar. | Se reutilizan las listas y avisos ya publicados; lista «nunca marcar» con webs muy usadas. | Hecho |
| Divulgación (I) | Las capturas de pantalla contienen datos personales. | Se leen en el navegador con tesseract.js servido desde la propia app; la imagen nunca sale del dispositivo. La CSP añade solo `wasm-unsafe-eval` (necesario para WebAssembly), no `unsafe-eval`. | Hecho |
| Integridad del resultado | Al pedir ayuda a un familiar, este pulsa el enlace peligroso. | El texto compartido lleva los enlaces desactivados («dominio[.]top») y un recorte de 600 caracteres. | Hecho |
| Elevación de privilegios (E) | Dependencia de npm comprometida. | Pocas dependencias; Dependabot; `npm ci --ignore-scripts` con archivo de bloqueo en CI; `npm audit` sin fallos (las versiones con fallos de `glob` y `minimatch` que traía la herramienta de la PWA se sustituyen con `overrides`). | Hecho |
| Manipulación (T) | Alguien entra en la cuenta de GitHub o de Cloudflare y cambia la app o la API. | Verificación en dos pasos y contraseña única en las dos cuentas; revisar miembros, tokens y aplicaciones con acceso (ver `docs/configuracion-github.md`). Quien visita la web o usa la API no puede modificar nada: no hay base de datos ni rutas de escritura. | Pendiente (propietaria) |
| Manipulación (T) | Se borra `main` o se reescribe su historial para colar un cambio. | Conjunto de reglas en GitHub: impedir borrar la rama y los *force push*. Los cambios entran por *pull request* con pruebas y CodeQL. | Pendiente (propietaria) |
| Suplantación (S) | Una copia de la app (el código es abierto) se publica en otra dirección para engañar. | No se puede impedir copiar el código, pero la app nunca pide datos personales, contraseñas ni pagos; el README anuncia la dirección oficial; un dominio propio la haría más fácil de reconocer (`docs/dominio-propio.md`). | Parcial |
| Integridad del resultado | Falso negativo: una estafa sale en verde. | Lenguaje prudente («no hemos encontrado señales»), recordatorio fijo en los verdes, pruebas automáticas con casos reales. | Parcial |
| Integridad del resultado | Falso positivo: se acusa a una tienda legítima. | Se habla de «señales», nunca de «estafa»; se muestran los motivos; prueba automática con 65 webs legítimas (0 falsos avisos en la auditoría de diciembre de 2026); canal para reportar errores (pendiente). | Parcial |

## Riesgos residuales y próximos pasos

- [x] Limitar peticiones por persona (en memoria). Mejora posible: el binding de Rate Limiting de Workers, si está disponible en el plan gratuito.
- [ ] Un canal para reportar falsos positivos (p. ej. una plantilla de *issue* en GitHub).
- [ ] Ampliar las pruebas con 100 mensajes reales anonimizados y medir la tasa de aciertos.
- [ ] Pasar OWASP ZAP contra la versión desplegada y documentar los hallazgos en `docs/`.
- [x] Analizador de mensajes: funciona en el navegador, el texto sigue sin salir del dispositivo.
- [ ] Revisar este modelo al añadir la base de datos de avisos.
- [ ] Medir cuántas revisiones de compra caben al día en la cuota gratuita de IA y ajustar la caché.
- [ ] Revisar las fichas de tiendas (`src/lib/compras/tiendas.ts`) cada pocos meses.
