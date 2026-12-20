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
3. La función envía el enlace a Google Safe Browsing y URLhaus, y el dominio a RDAP. **Nunca visita el enlace.**
4. La respuesta vuelve a la PWA, que combina el informe con su análisis local.
5. Solo al revisar una compra, `/api/producto` quita los parámetros de seguimiento del enlace, **descarga la página del producto** y pide a Workers AI que copie sus datos (precio, envío, pagos…) a un formato fijo.
6. La PWA decide el semáforo con reglas fijas a partir de esos datos. **La IA nunca decide si una tienda es fiable.**

Límite de confianza: todo lo que llega a la función desde Internet se considera hostil; todo lo que devuelven los servicios externos se valida antes de usarlo.

## Amenazas (STRIDE)

| Categoría | Amenaza | Mitigación | Estado |
| --- | --- | --- | --- |
| Suplantación (S) | Una web copia la app con el mismo nombre para robar datos. | Un único dominio oficial anunciado en el README y en la app; la app nunca pide datos personales ni de pago. | Parcial |
| Suplantación (S) | Otra web usa nuestra API como servicio gratuito. | Comprobación de la cabecera `Origin`; regla de limitación de peticiones en Cloudflare (pendiente). | Parcial |
| Manipulación (T) | Respuesta alterada de un servicio externo. | HTTPS hacia todos los servicios; validación de forma de la respuesta en la función y en la PWA. | Hecho |
| Manipulación (T) | Inyección de código mediante el texto pegado (XSS). | React escapa todo el texto; CSP estricta sin `unsafe-eval` ni scripts externos. | Hecho |
| Repudio (R) | Sin registros, no se pueden investigar abusos. | Decisión consciente: se prioriza no registrar enlaces. Solo métricas agregadas de Cloudflare. | Aceptado |
| Divulgación (I) | Los enlaces consultados revelan la vida privada de la persona. | Ningún registro de enlaces; la caché usa una huella SHA-256 y caduca a los 30 minutos; `Referrer-Policy: no-referrer`. | Hecho |
| Divulgación (I) | Fuga de las claves de API. | Claves solo como secretos de Cloudflare; nunca en el repositorio ni en el navegador; `.dev.vars` en `.gitignore`. | Hecho |
| Divulgación (I) | SSRF: usar `/api/producto` para que el servidor visite direcciones internas. | Solo dominios públicos de la lista de sufijos públicos (sin IPs, nombres internos, credenciales ni puertos raros); redirecciones seguidas a mano y revisadas una a una (máx. 3); solo `text/html`; máx. 2 MB y 7 s; sin cookies. Además, un dominio público podría apuntar a una IP interna: como defensa extra, la plataforma de Workers no da acceso a redes internas. `/api/comprobar` no descarga nada. | Hecho |
| Manipulación (T) | Inyección de instrucciones: la página del vendedor intenta convencer a la IA de que la tienda es segura. | La IA solo rellena campos tipados; el texto de la página va marcado como datos; cada campo se valida (tipos, rangos, longitud, sin caracteres de control); el semáforo lo calculan reglas fijas; los datos se muestran como «lo que dice la página». | Hecho |
| Integridad del resultado | La IA se equivoca al leer un dato (precio, plazo). | Prioridad a los datos estándar de la página (schema.org); aviso visible de que lo ha leído un programa automático; las reglas graves (pago solo por transferencia) dependen de datos explícitos. | Parcial |
| Repudio / reputación | Visitar páginas de tiendas puede ir contra sus condiciones. | Solo cuando la persona lo pide; agente identificado con honestidad (`DefensaBot`); una visita por producto y caché de 6 h; si la tienda bloquea, se respeta y se informa. | Aceptado |
| Denegación de servicio (D) | Agotar el plan gratuito (100.000 peticiones al día, 10.000 neuronas de IA al día) o las cuotas de las APIs. | Caché de resultados; tamaño máximo de petición y de texto enviado a la IA; tiempos máximos; en el plan gratuito el exceso se bloquea sin coste; la app sigue funcionando con reglas locales y fichas de tiendas. | Parcial |
| Elevación de privilegios (E) | Dependencia de npm comprometida. | Pocas dependencias; Dependabot; `npm ci` con archivo de bloqueo en CI. | Hecho |
| Integridad del resultado | Falso negativo: una estafa sale en verde. | Lenguaje prudente («no hemos encontrado señales»), recordatorio fijo en los verdes, pruebas automáticas con casos reales. | Parcial |
| Integridad del resultado | Falso positivo: se acusa a una tienda legítima. | Se habla de «señales», nunca de «estafa»; se muestran los motivos; botón «Creo que es un error» (pendiente). | Parcial |

## Riesgos residuales y próximos pasos

- [ ] Configurar una regla de limitación de peticiones para `/api/*` en Cloudflare.
- [ ] Añadir el botón «Creo que es un error» y un canal para reportar falsos positivos.
- [ ] Ampliar las pruebas con 100 mensajes reales anonimizados y medir la tasa de aciertos.
- [ ] Pasar OWASP ZAP contra la versión desplegada y documentar los hallazgos en `docs/`.
- [ ] Revisar este modelo al añadir el analizador de mensajes y la base de datos de avisos.
- [ ] Medir cuántas revisiones de compra caben al día en la cuota gratuita de IA y ajustar la caché.
- [ ] Revisar las fichas de tiendas (`src/lib/compras/tiendas.ts`) cada pocos meses.
