# Defens@

Kit de ciberseguridad **gratuito** para que cualquier persona, sin conocimientos técnicos, pueda comprobar si un mensaje, un enlace o una compra es de fiar.

> Estado: versión 0.1 en desarrollo. Ya funciona el **comprobador de enlaces**.

## Qué hace ahora

- **Comprobar algo sospechoso:** pegas un SMS, un WhatsApp, un correo o un enlace y recibes un semáforo (rojo, ámbar o verde), los motivos y qué hacer.
- **Me han estafado:** pasos ordenados según lo ocurrido y contacto con el 017 de INCIBE.
- Se instala en el móvil como una app (PWA) y funciona sin conexión con las reglas locales.

El comprobador combina dos capas:

1. **Reglas en el móvil** (`src/lib/enlaces/`): suplantación de marcas españolas, imitaciones con letras cambiadas, enlaces acortados, direcciones numéricas, letras de otros alfabetos, descargas de apps, terminaciones de riesgo…
2. **Consulta al servidor** (`worker/comprobar.ts`): Google Safe Browsing, URLhaus y la fecha de alta del dominio (RDAP). Si no hay conexión, la app sigue funcionando con la primera capa.

## Privacidad

- El texto pegado **no sale del dispositivo**; al servidor solo viajan los enlaces.
- El servidor **no guarda ni registra** enlaces y nunca los visita.
- Sin cuentas, sin anuncios, sin rastreadores. La tipografía se sirve desde la propia app.

Más detalle en el [modelo de amenazas](docs/modelo-de-amenazas.md).

## Probarlo en tu ordenador

Necesitas [Node.js](https://nodejs.org) 20 o superior.

```bash
npm install        # instala las dependencias
npm run dev        # abre la app en http://localhost:5173
npm test           # ejecuta las pruebas del comprobador
npm run build      # genera la versión para publicar en dist/
```

Con `npm run dev` solo funcionan las reglas locales. Para probar también la API del Worker:

```bash
cp .dev.vars.example .dev.vars      # y rellena tus claves (opcional)
npm run build
npx wrangler dev                    # abre http://localhost:8787
```

## Publicarlo gratis en Cloudflare Workers

Todo el proyecto cabe en el plan gratuito de Cloudflare, sin tarjeta. La configuración está en `wrangler.jsonc`: la web se sirve como archivos estáticos (gratis y sin límite) y solo `/api/*` ejecuta el Worker (100.000 peticiones al día gratis).

La publicación es automática: el flujo `.github/workflows/publicar.yml` compila, prueba y publica la app en cada cambio de `main`. Solo hay que configurarlo una vez:

1. En Cloudflare: **Mi perfil → API Tokens → Create Token**, plantilla **Edit Cloudflare Workers**. Copia el token.
2. En Cloudflare: copia tu **Account ID** (aparece en la página de Workers & Pages).
3. En GitHub: **Settings → Secrets and variables → Actions → New repository secret** y crea:
   - `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID`
   - `SAFE_BROWSING_API_KEY` y `URLHAUS_AUTH_KEY` (opcionales; el flujo las guarda como secretos del Worker)
4. En GitHub: **Actions → Publicar en Cloudflare → Run workflow**, o simplemente fusiona un cambio en `main`.

La app queda en `escudo.<tu-subdominio>.workers.dev`. Para comprobar que la API funciona, comprueba `www.renfe.com` en la app y espera unos segundos: deberían aparecer «No aparece en las listas de webs peligrosas consultadas» y la antigüedad de la web.

### Conseguir las claves (gratis)

- **Google Safe Browsing:** en [Google Cloud Console](https://console.cloud.google.com/) crea un proyecto, activa «Safe Browsing API» y crea una clave de API. Restríngela a esa API.
- **URLhaus (abuse.ch):** inicia sesión en [auth.abuse.ch](https://auth.abuse.ch/) y genera tu Auth-Key.

Nunca pegues las claves en el código, en una incidencia ni en un chat.

## Estructura

```
src/
  lib/enlaces/        motor de reglas, extracción de enlaces y combinación de informes
  pantallas/          Inicio, Comprobar, Resultado y Me han estafado
  componentes/        iconos
worker/               Worker de Cloudflare: sirve la app y la API que consulta las listas de amenazas
tests/                pruebas con Vitest
docs/                 modelo de amenazas y documentación técnica
public/               iconos, cabeceras de seguridad
```

## Seguridad

¿Has encontrado un fallo? Lee [SECURITY.md](SECURITY.md) para avisar de forma privada.

## Licencia

[AGPL-3.0](LICENSE). Puedes usar, estudiar y modificar Defens@, pero si publicas una versión modificada debes compartir su código con la misma licencia.

Defens@ es un proyecto sin ánimo de lucro: no tiene ingresos ni anuncios, y así debe seguir para cumplir las condiciones de uso no comercial de los servicios que consulta.
