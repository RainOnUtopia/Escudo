# Pasar a un dominio propio

Un dominio propio (por ejemplo `defensa-app.es`) da confianza y evita que una copia en otra dirección `workers.dev` parezca la oficial. Es el único coste del proyecto: un pago anual pequeño.

1. **Compra el dominio** en cualquier registrador. En Cloudflare Registrar se paga a precio de coste y queda ya conectado.
2. Si lo compraste fuera, **añádelo a Cloudflare** (plan Free) y cambia los servidores DNS en tu registrador por los que te indique Cloudflare.
3. **Conéctalo al Worker**: Workers y Pages → **escudo** → **Configuración** → **Dominios y rutas** → **Agregar** → **Dominio personalizado** → escribe el dominio.
4. **Indica la nueva dirección** en dos sitios (sin barra final, por ejemplo `https://defensa-app.es`):
   - Cloudflare: Worker **escudo** → **Configuración** → **Compilaciones** → **Variables y secretos** → variable `URL_PRODUCCION`.
   - GitHub: **Settings** → **Secrets and variables** → **Actions** → pestaña **Variables** → `URL_PRODUCCION`.
5. **Anúncialo** en el README y, si quieres, desactiva la dirección `workers.dev` (Worker → Configuración → Dominios y rutas).

Con el dominio en Cloudflare, además, la caché de Cloudflare empieza a funcionar y ahorra consultas.
