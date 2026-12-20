# Política de seguridad

Defens@ ayuda a personas sin conocimientos técnicos a evitar estafas, así que un fallo de seguridad puede afectar a gente vulnerable. Gracias por avisar con responsabilidad.

## Cómo avisar de un fallo

- **Preferible:** en este repositorio, pestaña **Security** → **Report a vulnerability** (aviso privado de GitHub).
- No publiques el fallo en un *issue* abierto hasta que esté corregido.

Incluye, si puedes: qué parte afecta (app, Worker, flujos de GitHub), cómo reproducirlo y qué impacto tiene.

## Qué cubre

- La app web y su Worker de Cloudflare (`/api/*`).
- Los flujos de GitHub Actions del repositorio (cadena de suministro).
- Los datos que se publican con la app (listas de webs de engaño, avisos, guías).

Ejemplos de fallos especialmente importantes: que la app diga «sin peligro» de forma manipulable, que se pueda usar el Worker para atacar a terceros (SSRF), fugas de datos de quien usa la app, o inyección de código.

## Qué no hacer al investigar

- No uses datos reales de otras personas ni mensajes de terceros.
- No hagas pruebas de carga ni de denegación de servicio contra la web pública: funciona en un plan gratuito con límites.
- No intentes acceder a cuentas ni claves del proyecto.

## Respuesta

Es un proyecto personal sin ánimo de lucro: se responde en cuanto sea posible, normalmente en unos días. Los fallos confirmados se corrigen con prioridad y se documentan en `docs/` cuando ya no suponen un riesgo.
