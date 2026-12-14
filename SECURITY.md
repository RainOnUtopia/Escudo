# Política de seguridad

## Cómo informar de una vulnerabilidad

Si encuentras un fallo de seguridad en Defens@, **no abras una incidencia pública**. Usa el botón «Report a vulnerability» de la pestaña **Security** de este repositorio (avisos privados de GitHub).

Incluye, si puedes:

- Qué parte se ve afectada (app, función `/api/comprobar`, cabeceras…).
- Pasos para reproducirlo.
- El impacto que crees que tiene.

Respuesta orientativa: acuse de recibo en 7 días y una valoración en 30 días. Es un proyecto personal sin ánimo de lucro, así que no hay recompensas económicas, pero se agradecerá públicamente tu ayuda si lo deseas.

## Qué entra en el alcance

- El código de este repositorio y la versión publicada oficialmente.
- Falsos negativos graves del comprobador (una estafa evidente marcada en verde) también se tratan como problemas de seguridad.

## Qué no entra

- Ataques de denegación de servicio por volumen contra la infraestructura de Cloudflare.
- Fallos en servicios de terceros (Google Safe Browsing, URLhaus, RDAP).
