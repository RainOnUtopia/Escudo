# Defens@

Kit de ciberseguridad **gratuito** para que cualquier persona, sin conocimientos técnicos, pueda comprobar si un mensaje, un enlace o una compra es de fiar.

**Dirección oficial:** https://escudo.defensa.workers.dev — Defens@ nunca te pedirá datos personales, contraseñas ni pagos. Si una copia lo hace, no es la oficial.

> Estado: en uso. Comprueba mensajes, enlaces, compras online y llamadas; incluye guías de contraseñas y ajustes del móvil.

## Qué hace

- **Comprobar algo sospechoso:** pegas un SMS, un WhatsApp, un correo o un enlace y recibes un semáforo (rojo, ámbar o verde), los motivos y qué hacer.
- **Revisar una compra:** pegas el enlace de un producto de cualquier tienda (grande, pequeña o desconocida) y la app lee la página por ti: precio, plazo de entrega, formas de pago, vendedor y opiniones, explicados en frases sencillas, con consejos antes de pagar. Si la web no es una tienda, se muestra el resultado normal del enlace y no se usa la IA.
- **Detectar anuncios engañosos:** reconoce las falsas noticias que venden un producto (publirreportajes), las tiendas de embudo con descuentos enormes, prisas, opiniones puestas por la propia página, modelos haciéndose pasar por clientes y suscripciones escondidas. Muchas lo admiten en letra pequeña, y la app lo busca con reglas fijas (sin IA). También avisa de enlaces de redes de afiliados y de páginas de anuncio por su dirección.
- **Condiciones de la tienda:** además del producto, lee sus páginas de envíos, devoluciones, condiciones y aviso legal (solo de la misma web) y avisa, con reglas fijas, si no aceptan devoluciones o dan menos de 14 días, si solo devuelven vales o cobran por devolver, si hay que devolverlo a Asia, si piden un vídeo del desembalaje, si no dejan cancelar, si la entrega tarda más de 3 semanas, si los textos son una plantilla sin rellenar o si no dicen qué empresa vende. También reconoce las herramientas típicas de tiendas de reventa (dropshipping) y de contadores de prisa automáticos.
- **Análisis completo, siempre igual:** toda compra se revisa en los mismos 7 apartados (precio, producto y opiniones, quién vende, envío y devoluciones, pago, trucos de venta y seguridad de la web), con todos los motivos explicados. Lo que no se ha podido comprobar se dice, con qué mirar. También se leen los formularios de compra de los anuncios, aunque no parezcan una tienda.
- **También en tiendas que no se dejan leer:** si la dirección es la de un producto o una compra, se hace el mismo análisis; la persona escribe el precio y se compara igual. Lo mismo con el texto de un anuncio reenviado.
- **Precio habitual:** compara el precio con lo normal para ese tipo de producto (tabla propia de unos 70 tipos, `src/lib/compras/precioHabitual.ts`; cifras orientativas) y enlaza a Google Shopping y a la búsqueda de la misma foto en otras webs. El precio que lee la IA solo se usa si aparece de verdad en la página.
- **Productos que suelen decepcionar:** crecepelos, adelgazantes, «ahorradores de luz», mini aires acondicionados, relojes que «miden» la glucosa, etc.
- **Más comprobaciones de la tienda:** precios imposibles en productos muy imitados (un iPhone a 99 €), NIF/CIF con el dígito de control mal calculado, aviso legal sin dirección, sello de Confianza Online que la tienda no tiene (se comprueba en su buscador público) y si la web está entre las 100.000 más visitadas del mundo ([lista Tranco](https://tranco-list.eu), Le Pochat et al., NDSS 2019).
- **Marcas copiadas:** avisa si la página se llama como una tienda conocida (Lidl, Aldi, Zara, Decathlon…) y no está en su web oficial, aunque la dirección no lo diga.
- **Compartir desde otras apps (Android):** con Defens@ instalada, «Compartir → Defens@» desde WhatsApp o el navegador lo comprueba al momento.
- **Webs .es:** su registro no da la fecha de alta, así que se informa de desde cuándo hay copias en el archivo de Internet (Wayback Machine).
- **Huecos en la detección:** cada semana se copian los mensajes de ejemplo de los avisos de INCIBE y se comprueba que la app los detecta; si alguno se escapa, se abre un aviso en GitHub.
- **Códigos QR:** se hace una foto al código (parquímetro, multa, cartel) y se revisa adónde lleva antes de abrirlo; también si aparece dentro de una captura. Avisa si el código pide pagar con criptomonedas. Se lee en el móvil.
- **Estafas de inversión:** las webs que el supervisor financiero de Australia (ASIC) incluye en su lista pública de alertas a inversores salen en rojo.
- **Enlace que no es de la entidad:** si el mensaje dice ser de un banco, una empresa de paquetería o un organismo (Seguridad Social, DGT…) y el enlace lleva a otra web, avisa.
- **Chollos imposibles y falsos cargos:** un iPhone o una Thermomix «por 9,99 €», o un «cargo de PayPal / renovación de Norton» que pide llamar a un número.
- **Sin conexión:** si no se han podido consultar las listas de webs peligrosas, el resultado no sale en verde, sino «No hemos podido comprobarlo del todo».
- **Webs reputadas:** las tiendas muy visitadas y con años de historia no salen en rojo por detalles leves (descuentos, textos legales que no se dejan leer); sí con señales graves.
- **Remitentes de correo:** avisa si un mensaje dice ser de una marca o de un «servicio oficial» pero escribe desde Gmail, Hotmail u Outlook.
- **Avisar para proteger a otros:** en los resultados en rojo, botones para avisar a Google Safe Browsing y a INCIBE-CERT con todo preparado (nada se envía solo).
- **Compras con pocas garantías:** con 0–2 opiniones, si la tienda no deja leer su página o si una tienda desconocida no confirma ni plazo de devolución ni empresa, nunca sale en verde.
- **Estafas que circulan:** avisos recientes de INCIBE para la ciudadanía (título, fecha y enlace al aviso original) y una guía de las estafas más comunes en España, con cómo reconocerlas y qué hacer. Desde un resultado, el botón «Cómo funciona este engaño» abre la guía correspondiente.
- **La guía se actualiza sola:**
  - Dos veces al día, cada aviso nuevo de INCIBE se enlaza con su guía (palabras clave, sin IA) y la guía se marca como «Circula ahora».
  - Cada lunes, `.github/workflows/guias.yml` redacta con IA (GitHub Models, gratis) guías para los tipos de estafa nuevos. Una segunda consulta a la IA las revisa y unas reglas fijas las validan (sin enlaces ni teléfonos salvo el 017). Si pasan las pruebas, se publican solas.
  - En la app, esas guías indican que se redactaron automáticamente y enlazan al aviso original.
- **Capturas de pantalla:** si no sabes copiar el mensaje, haz una captura y elígela. El texto se lee en el propio móvil (tesseract.js, alojado en la app) y la imagen no se envía.
- **Teléfonos y cuentas:** avisa de números de pago (803, 806, 807, 905), números extranjeros y redes internacionales caras, y de cuentas bancarias (IBAN válidos) de otros países.
- **Pregunta a alguien de confianza:** envía el resultado a un familiar por WhatsApp o el menú de compartir, con los enlaces desactivados para que nadie los pulse por error.
- **Primeros pasos:** tarjeta de bienvenida la primera vez y dos ejemplos inventados para practicar.
- **Accesible:** botón «Escuchar el resultado» (voz del propio móvil) y botón «Aa» para agrandar la letra.
- **Me han llamado:** el número (si se sabe) y seis preguntas de sí o no (¿te pidió un código?, ¿instalar algo?, ¿mover dinero?…). Avisa de números de pago, de ofertas comerciales que no llaman desde un 400 (obligatorio desde el 17 de octubre de 2026) y de que el número que se ve se puede falsificar. Todo se revisa en el móvil.
- **Paquetería:** si un mensaje habla de un envío, botones a las webs oficiales de seguimiento (Correos, SEUR, GLS, MRW, DHL y Amazon) para comprobarlo sin usar el enlace del mensaje.
- **SMS desde un móvil:** si un mensaje dice ser de un banco, una empresa de paquetería u otra marca y llega desde un número de móvil (o pide llamar a uno), avisa: las empresas envían sus SMS con su nombre. Si se pegó solo el texto, pregunta «¿Quién te lo envió?».
- **Wallapop y Vinted:** avisa de «ya te he pagado, pulsa para cobrar», de enlaces o formularios aparte para el envío y de quien quiere seguir la conversación por WhatsApp.
- **Opiniones sospechosas:** en las tiendas, avisa si todas las opiniones tienen 5 estrellas, si casi todas son del mismo día o si la nota es perfecta con muchísimas opiniones.
- **Mis contraseñas:** guía paso a paso (Android o iPhone) para usar el gestor de contraseñas que ya trae el móvil: cifrado en el dispositivo, revisión de contraseñas filtradas o repetidas, cambiar primero correo y banco, llaves de acceso y verificación en dos pasos de WhatsApp. Defens@ no pide ni guarda contraseñas: no tiene sentido guardarlas en una web, y la app enseña justo a no escribirlas en ninguna.
- **Revisa tu móvil:** lista de ajustes para Android o iPhone que frenan las estafas más comunes: móvil actualizado, Play Protect, no instalar apps desde enlaces, apps de control remoto (AnyDesk, TeamViewer…), bloqueo de pantalla, filtro de llamadas de spam, avisos de cada pago, límites de Bizum y compras online y tarjeta aparte para internet. Lo marcado se guarda solo en el móvil.
- **Me han estafado:** pasos concretos según lo ocurrido (solo pulsé el enlace, di la tarjeta, di claves o un código, hice un pago o Bizum, instalé algo, di otra contraseña) y contacto con el 017 de INCIBE.
- Se instala en el móvil como una app (PWA) y funciona sin conexión con las reglas locales.

El comprobador combina dos capas:

1. **Reglas en el móvil** (`src/lib/enlaces/` y `src/lib/mensajes/`): suplantación de marcas y bancos españoles, imitaciones con letras cambiadas, letras de otros alfabetos (sin confundirlas con la ñ o las tildes), webs gratuitas y formularios, descargas de apps… y en el texto del mensaje: «Hola mamá», peticiones de códigos o datos de tarjeta, prisas, amenazas, premios, paquetes retenidos, multas, inversiones milagro.
2. **Consulta al servidor** (`worker/comprobar.ts`): Google Safe Browsing, URLhaus, la fecha de alta del dominio (RDAP), la lista pública de webs de engaño [Phishing.Database](https://github.com/Phishing-Database/Phishing.Database) (guardada dentro del propio servidor) y, en los casos dudosos, una segunda opinión de VirusTotal (solo el nombre de la web). Si el enlace está acortado, también averigua adónde lleva.

### Fuentes y por qué

| Fuente | Qué aporta | Privacidad |
| --- | --- | --- |
| Google Safe Browsing | Webs de engaño y malware detectadas por Google | Se envía el enlace |
| URLhaus (abuse.ch) | Enlaces que reparten virus | Se envía el enlace |
| Phishing.Database (MIT) | ~385.000 webs de engaño activas | Nada sale del servidor: la lista va dentro de la app |
| VirusTotal (API pública, no comercial) | Opinión de decenas de antivirus | Solo el nombre de la web, nunca el enlace; nunca se pide un análisis nuevo |
| RDAP | Antigüedad de la web | Solo el dominio |
| Archivo de Internet (Wayback Machine) | Antigüedad de las webs .es | Solo el dominio |
| Lista Tranco | Si es una de las 100.000 webs más visitadas | Nada sale del servidor: la lista va dentro de la app |
| ASIC (Australia) | Webs de inversión fraudulentas | Nada sale del servidor: la lista va dentro de la app |
| Confianza Online | Si el sello de confianza es real | Solo el nombre de la web |
| Cloudflare Workers AI | Leer los datos del producto en la página de una tienda | El texto de esa página, no el del usuario |

No se usan OpenPhish (sus condiciones no permiten usar su lista para detección sin permiso escrito), PhishTank (no admite registros nuevos) ni urlscan.io (sus análisis pueden ser públicos).

Para no acusar a webs legítimas, de la lista se quitan las plataformas grandes (Google, Microsoft, SharePoint…), las webs oficiales y las administraciones. Una web antigua que aparece en la lista se marca con un aviso prudente («puede ser una web real que alguien atacó»), no como estafa. Si no hay conexión, la app sigue funcionando con la primera capa.

## Documentación

- [Estudio de caso](docs/estudio-de-caso.md): el proyecto explicado de principio a fin.
- [Guía para probar la app con personas mayores](docs/guia-prueba-usuarios.md).
- [Ajustes de seguridad en GitHub](docs/configuracion-github.md) y [cómo pasar a un dominio propio](docs/dominio-propio.md).
- Borradores de [política de privacidad](docs/legal/politica-privacidad.md) y [aviso legal](docs/legal/aviso-legal.md) (pendientes de completar).
- Estadísticas sin cookies (opcional): crea un sitio en Cloudflare → **Web Analytics** con la opción de instalación manual, copia el código (*token*) y añádelo como variable de compilación `VITE_CF_ANALYTICS_TOKEN` (Worker → Configuración → Compilaciones → Variables y secretos). Sin esa variable no se carga nada externo.

## Calidad y vigilancia

- **Aciertos medidos** en cada cambio con una batería de 155 mensajes inventados (75 estafas y 80 normales): ver [docs/aciertos.md](docs/aciertos.md).
- **Pruebas**: unitarias y de robustez (`npm test`) y en navegador con Playwright (`npm run test:e2e`), incluida accesibilidad (axe) y la política de seguridad.
- **Vigilancia diaria** (`.github/workflows/vigilancia.yml`): comprueba la web publicada, las claves, que Google Safe Browsing responde y que las listas y los avisos se han renovado. Si algo falla abre un aviso en GitHub (te llega por correo) y lo cierra solo cuando se arregla.

## Privacidad

- El texto pegado **no sale del dispositivo**; al servidor solo viajan los enlaces.
- El servidor **no guarda ni registra** enlaces. Solo visita la página (y sus páginas de condiciones de la misma web) cuando se revisa una compra, sin cookies y sin los parámetros de seguimiento del enlace.
- La IA solo copia datos de la página a un formato fijo; el semáforo lo deciden reglas fijas, nunca la IA.
- Sin cuentas, sin anuncios, sin rastreadores. La tipografía se sirve desde la propia app.
- La app incluye una pantalla «Tu privacidad» que lo explica en lenguaje sencillo.

Más detalle en el [modelo de amenazas](docs/modelo-de-amenazas.md) y en las auditorías de [diciembre de 2026](docs/auditoria-2026-12.md) y de [seguridad y fiabilidad](docs/auditoria-seguridad-2026-12.md).

## Mantener las listas al día

Las listas se descargan al compilar (`npm run listas`). Para renovarlas dos veces al día:

1. En Cloudflare: Worker **escudo** → **Configuración** → **Compilaciones** → **Deploy Hooks** → crea uno para la rama `main` y copia la dirección.
2. En **Configuración** → **Variables y secretos** (el apartado principal, no el de Compilaciones), añade el secreto `DEPLOY_HOOK_URL` con esa dirección.
3. La tarea programada del Worker (`triggers` en `wrangler.jsonc`) llamará a esa dirección a las 5:23 y a las 17:23 (hora UTC). Compruébalo en `/api/estado`: `actualizacionListas` debe ser `true`.

Para activar VirusTotal, crea una cuenta gratuita en virustotal.com, copia tu clave de API y añádela como secreto `VIRUSTOTAL_API_KEY` en el mismo apartado.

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

Todo el proyecto cabe en el plan gratuito de Cloudflare, sin tarjeta. La configuración está en `wrangler.jsonc`: la web se sirve como archivos estáticos (gratis y sin límite), solo `/api/*` ejecuta el Worker (100.000 peticiones al día gratis) y el análisis de compras usa Workers AI (10.000 «neuronas» al día gratis; al agotarlas, deja de responder hasta el día siguiente sin cobrar nada).

1. En Cloudflare: **Workers & Pages → Create application → Import a repository** y elige este repositorio, rama `main`.
2. Nombre del proyecto: `escudo` (debe coincidir con `name` en `wrangler.jsonc`).
3. Build command: `npm run build` · Deploy command: `npx wrangler deploy`.
4. En el Worker: **Settings → Variables and Secrets**, añade como **Secret** `SAFE_BROWSING_API_KEY` y `URLHAUS_AUTH_KEY`.

Cloudflare vuelve a publicar la app sola cada vez que cambia `main`. La IA no necesita ninguna clave: se activa con la línea `"ai"` de `wrangler.jsonc`.

Para comprobar que todo funciona:
- Abre `/api/estado` en tu dirección (por ejemplo, `https://escudo.<tu-subdominio>.workers.dev/api/estado`): debe decir `true` en `safeBrowsing`, `urlhaus` e `ia`. Si alguna dice `false`, falta esa clave o esa configuración.
- Comprueba `www.renfe.com`: deberían aparecer «No aparece en las listas de webs peligrosas consultadas» y la antigüedad de la web.
- Comprueba el enlace de un producto de una tienda online: debería aparecer «Lo que dice la página» con el precio, el envío y las formas de pago.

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
