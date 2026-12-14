# Modelo de amenazas de Defens@

Versión 0.1 · Alcance: PWA, función `/api/comprobar` y servicios externos del comprobador de enlaces.

Defens@ protege a personas sin conocimientos técnicos, así que un fallo de la app no solo es un fallo técnico: puede hacer que alguien confíe en una estafa. Este documento recoge qué puede salir mal y cómo se mitiga. Se revisa en cada fase.

## Activos

| Activo | Por qué importa |
| --- | --- |
| Texto que pega la persona | Puede contener datos personales (nombres, teléfonos, direcciones). |
| Enlaces que se consultan | Revelan qué mensajes recibe alguien. |
| Claves de Google Safe Browsing y abuse.ch | Su robo permitiría agotar las cuotas gratuitas. |
| Integridad del resultado | Un «verde» falso puede costar dinero a quien lo cree. |
| Reputación del nombre Defens@ | Una copia falsa de la app podría usarse para estafar. |

## Flujo de datos

1. La persona pega texto en la PWA. El texto **se analiza en el navegador** y no sale del dispositivo.
2. Solo los enlaces extraídos se envían a `/api/comprobar` (Cloudflare Pages Function).
3. La función envía el enlace a Google Safe Browsing y URLhaus, y el dominio a RDAP. **Nunca visita el enlace.**
4. La respuesta vuelve a la PWA, que combina el informe con su análisis local.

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
| Divulgación (I) | SSRF: usar la función para que visite direcciones internas. | La función no descarga el enlace; solo lo envía a APIs fijas por HTTPS. | Hecho |
| Denegación de servicio (D) | Agotar el plan gratuito (100.000 peticiones al día) o las cuotas de las APIs. | Caché de resultados; tamaño máximo de petición; tiempo máximo de 4 s por servicio; la app sigue funcionando solo con reglas locales si la función falla. | Parcial |
| Elevación de privilegios (E) | Dependencia de npm comprometida. | Pocas dependencias; Dependabot; `npm ci` con archivo de bloqueo en CI. | Hecho |
| Integridad del resultado | Falso negativo: una estafa sale en verde. | Lenguaje prudente («no hemos encontrado señales»), recordatorio fijo en los verdes, pruebas automáticas con casos reales. | Parcial |
| Integridad del resultado | Falso positivo: se acusa a una tienda legítima. | Se habla de «señales», nunca de «estafa»; se muestran los motivos; botón «Creo que es un error» (pendiente). | Parcial |

## Riesgos residuales y próximos pasos

- [ ] Configurar una regla de limitación de peticiones para `/api/*` en Cloudflare.
- [ ] Añadir el botón «Creo que es un error» y un canal para reportar falsos positivos.
- [ ] Ampliar las pruebas con 100 mensajes reales anonimizados y medir la tasa de aciertos.
- [ ] Pasar OWASP ZAP contra la versión desplegada y documentar los hallazgos en `docs/`.
- [ ] Revisar este modelo al añadir el analizador de mensajes y la base de datos de avisos.
