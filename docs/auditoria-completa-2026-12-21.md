# Auditoría completa · 21 de diciembre de 2026

Revisión de la funcionalidad y la seguridad del proyecto (GitHub, flujos, dependencias), del servidor (Worker y API) y de la app, incluida la versión publicada en https://escudo.defensa.workers.dev.

## Resumen

| Área | Resultado |
| --- | --- |
| Repositorio y cuentas | Correcto. `main` protegida, detección de claves y bloqueo al subir activos, avisos de Dependabot activos (0 abiertos), avisos privados de fallos activos. |
| Flujos de GitHub | Bien configurados (permisos mínimos, acciones fijadas por huella, `--ignore-scripts`). **Las tareas programadas no se han ejecutado nunca** (hallazgo 1). |
| Dependencias | `npm audit`: 0 fallos. Solo actualizaciones menores pendientes, que Dependabot propondrá. |
| Servidor (API) | Correcto frente a origen falso, métodos, JSON roto, cuerpos grandes, SSRF y abuso (límite por IP). **Falso «listado» en enlaces de bit.ly** (hallazgo 2). |
| App | Cabeceras de seguridad correctas, sin scripts ni peticiones a terceros, OCR y QR servidos desde la propia app, texto compartido fuera de la barra de direcciones. |
| Funcionamiento real | Todas las pantallas funcionan en la web publicada. Un enlace de SEUR apuntaba a una dirección que no se pudo verificar (hallazgo 3). **Tiendas legítimas en rojo al revisar una compra** (hallazgo 4). |
| Pruebas | 303 unitarias, 15 en navegador (con revisión de accesibilidad WCAG 2.2 AA) y medición de aciertos sin cambios. |

## Hallazgos

### 1. Las tareas programadas de GitHub no se habían ejecutado nunca · Importante · Resuelto a mano

La vigilancia diaria (`vigilancia.yml`), la guía semanal (`guias.yml`) y la búsqueda de huecos (`huecos.yml`) no tienen ninguna ejecución en GitHub Actions, aunque están en `main` desde el 20 de diciembre y hoy tocaban la vigilancia (6:43 UTC) y la guía (7:17 UTC). El análisis CodeQL y la CI sí funcionan porque se lanzan con cada cambio.

Mientras no se ejecuten, nadie avisa si la web deja de funcionar o empeora la detección, y la guía de estafas no se actualiza sola.

Se lanzaron a mano el 21 de diciembre: las tres terminan bien (la guía se publicó sola y la búsqueda de huecos no encontró fallos). La vigilancia abrió el aviso #28, que llevó al hallazgo 4. Queda comprobar que mañana aparecen las ejecuciones programadas.

### 2. Un enlace de bit.ly sin destino conocido salía como «Aparece en una lista de webs de engaño» · Importante · Corregido

La lista pública Phishing.Database incluye el dominio `bit.ly` entero. Cuando no se podía averiguar adónde llevaba un enlace acortado (caducado, o el acortador no responde), se buscaba `bit.ly` en la lista y la app afirmaba que figuraba en una lista de webs de engaño. Comprobado en la web publicada con un enlace inventado.

Arreglo, en dos capas:
- Al generar la lista, nunca se marca un acortador entero (`sePuedeMarcar`).
- En el servidor, si el destino de un acortador no se conoce, no se busca el acortador en la lista (sirve también si la compilación reutiliza la lista antigua).

El enlace sigue avisando con «No se ve adónde lleva». Pruebas nuevas en `tests/worker/fuentes.test.ts`; la del servidor falla con el código anterior.

### 3. El botón de SEUR apuntaba a una dirección sin verificar · Leve · Corregido

`https://www.seur.com/livetracking/` no se pudo comprobar (SEUR bloquea los navegadores automáticos). Ahora el botón lleva a la página principal oficial, `https://www.seur.com/`, donde está el buscador de envíos. Correos, GLS, MRW y DHL se comprobaron y funcionan.

### 4. Tiendas legítimas en rojo al revisar una compra · Grave · Corregido

En cuanto se lanzó la vigilancia diaria, el banco de tiendas reales marcó en **rojo** cinco tiendas españolas legítimas (Druni, Primor, Tiendanimal, Perfumes Club y Conforama). Comprobado en la web publicada con perfumesclub.com: «Mejor no compres aquí», aunque es una de las 100.000 webs más visitadas y existe desde hace 18 años. Además decía que la portada era «un anuncio que lleva a otra web» y ofrecía «Avisar a Google para que la bloquee».

Causas y arreglos:
- **Lectura de textos legales poco fiable.** «No dicen qué empresa vende» o «No da una dirección» suelen deberse a que no podemos leer bien su aviso legal, no a que falte. Unidas a «No conocemos esta tienda» y a señales leves (descuentos, prisa), sumaban rojo.
  Ahora una web **reputada** (entre las 100.000 más visitadas según Tranco, con al menos 5 años de historia y sin ninguna marca en listas) no se llama «desconocida». Esos hallazgos de lectura cuentan como leves, y solo sale en rojo con una señal grave: listas de webs peligrosas, NIF inventado, sello falso o pago solo por transferencia.
- **«Te manda a comprar a otra web».** Se activaba con «consultar disponibilidad», que también usan las tiendas con stock en tienda física. Ya no se activa si la página tiene su propio carrito o cesta.
- **«Avisar a Google para que la bloquee»** en una compra solo aparece si hay una señal grave. Varias leves bastan para no comprar, pero no para acusar a una tienda de fraude.
- El archivo de Internet a veces tarda más de 2,5 s (la vigilancia lo marcó). Ahora tiene 3,5 s, igual que el registro de dominios.

Las tiendas sin reputación siguen igual: con las mismas señales salen en rojo (hay pruebas para los dos casos). La vigilancia de mañana dirá si queda alguna tienda legítima en rojo.

### Observaciones sin riesgo (no requieren cambios)

- `/api/estado` dice qué claves están configuradas (sí o no) y la fecha de las listas. No muestra ninguna clave; se mantiene para el diagnóstico.
- El límite de peticiones es por copia del Worker y por IP: frena el abuso casual, no un ataque distribuido. En el plan gratuito, el exceso se bloquea sin coste.
- Los avisos de detección de claves con patrones genéricos y de comprobación de validez de GitHub están desactivados. Son opcionales.

## Pruebas realizadas

**Proyecto**
- Reglas de `main` (activa: impide borrar y reescribir), avisos de seguridad, avisos privados, PR e *issues* abiertos.
- Flujos: permisos, acciones fijadas, disparadores (sin `pull_request_target`), inyección en scripts.
- `npm audit`, `npm outdated`, licencias de las dependencias de producción, búsqueda de claves en el código.

**Servidor** (Worker en local con `wrangler dev`, igual que en producción salvo las claves)
- Cabeceras: CSP estricta, HSTS, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP; API con `Cache-Control: no-store`.
- `/api/comprobar`: `GET` (405), sin `Origin` (403), `Origin` ajeno (403), sin JSON (415), 300 KB (413), JSON roto (400), tipos incorrectos (400), `__proto__` (ignorado), petición previa CORS (405, sin cabeceras CORS).
- `/api/producto`, `/api/condiciones` y `/api/sello` con 17 direcciones hostiles: `127.0.0.1`, `localhost`, `169.254.169.254`, `[::1]`, IP decimal y hexadecimal, red privada, credenciales en la URL, puerto raro, `file:`, `javascript:`, `ftp:`, nombres internos y dominios que apuntan a `127.0.0.1`. Todas rechazadas o sin acceso. El límite de 12 por minuto saltó como se esperaba.
- Revisión del código: sin registros de enlaces, errores genéricos, `/api/sello` solo consulta `confianzaonline.es`.

**App**
- Sin `dangerouslySetInnerHTML`, `eval` ni `innerHTML`; todos los enlaces dinámicos validados o codificados.
- OCR con `workerBlobURL: false` y archivos propios (compatible con la CSP); el servicio de estadísticas solo se activa con un *token* válido.
- El *service worker* no guarda la API; el texto compartido desde otra app se quita de la barra de direcciones.
- Datos guardados en el móvil: solo preferencias (letra, bienvenida, instalación, lista «Revisa tu móvil»).

**Web publicada** (navegador en la nube, tamaño móvil)
- Portada, «Comprobar algo» (paquete retenido en rojo; Wallapop «ya te he pagado» en rojo; decathlon.es en verde), revisión de compra, «Estafas que circulan» (avisos de INCIBE cargados), dirección antigua desactivada, `/api/estado` con las tres claves y la IA activas.
- Datos de contacto verificados con fuentes oficiales: 017 (8:00–23:00, todos los días), WhatsApp 900 116 117 e `incidencias@incibe-cert.es`.

## Lo que no se ha podido comprobar desde aquí

- Ejecutar a mano los flujos programados (hallazgo 1).
- Los colaboradores, claves de despliegue y aplicaciones con acceso al repositorio (la API no lo permite): revisarlos según `docs/configuracion-github.md`.
- El panel de Cloudflare (miembros, tokens, registros).

## Segunda revisión completa (21-12-2026, tarde)

| # | Hallazgo | Corrección |
| --- | --- | --- |
| 1 | Con 70 mensajes nuevos (40 normales y 30 estafas), 5 normales salían en ámbar (Bizum o transferencia **recibidos**, «caduca el 03/03», «llega en 10 minutos», «en 48 h») y 5 estafas en verde (inversión en bitcoin, trabajo «valorando hoteles» por Telegram, iPhone a 9,99 €, falso cargo de PayPal y renovación de Norton que piden llamar). | Reglas ajustadas (`prisa`, `pide-dinero`, `trabajo-facil`, `inversion-milagro`) y nuevas (`chollo-imposible`, `llamar-por-cargo`, `mensaje-enlace-no-oficial`: dice ser de un organismo o empresa y el enlace es de otra web). Los 70 mensajes pasan a la batería fija: 155 mensajes, 100 % de estafas detectadas y 0 % de falsos avisos. |
| 2 | Sin conexión con las listas de webs peligrosas, un enlace salía en verde («Sin peligro detectado») aunque solo se había mirado la dirección. | Ahora sale en ámbar: «No hemos podido comprobarlo del todo». Prueba en navegador añadida. |
| 3 | En producción, la portada de perfumesclub.com (ya en verde tras #29) decía «Esta página es un anuncio» y «No dicen qué empresa vende». | El texto de anuncio solo sale si la página lleva a comprar a otra web; en webs reputadas se dice «No hemos encontrado…» en vez de acusar a la tienda. |
| 4 | Lighthouse (móvil): rendimiento 91, SEO 91 (faltaba `robots.txt`), registro del service worker bloqueaba el primer dibujo. | `robots.txt` y registro diferido: rendimiento 94, accesibilidad 100, buenas prácticas 100, SEO 100. |
| 5 | La pantalla y la política de privacidad no mencionaban el seguimiento de enlaces acortados, la IA de Cloudflare, el uso de la IP para el límite de consultas, archive.org ni Confianza Online. README con «versión 0.1» y cifras viejas. | Textos actualizados y tabla de fuentes completa. |

Pruebas: tipos, 318 unitarias, aciertos, build y 16 en navegador (con accesibilidad) correctas. Textos hostiles (miles de cifras, enlaces o emojis) se analizan en menos de 250 ms.

## Análisis completo de compras (23-12-2026)

- **Causa de los análisis cortos:** los formularios de compra de los anuncios no se reconocían como tienda (no se leían producto ni precio) y solo se mostraban 3 motivos; el resto quedaba en un desplegable. Ahora se leen, y toda compra se muestra en los mismos 7 apartados con todos los motivos.
- **Precio habitual:** no hay una fuente de precios gratuita y oficial (Google cerró la suya; las demás son de pago o de prueba). Se usa una tabla propia orientativa y enlaces para comparar. El precio que lee la IA se descarta si no aparece en la página.
- **Vigilancia:** se añaden Primor y Druni a las tiendas conocidas (Primor salía en rojo) y un fallo pasajero de archive.org ya no abre un aviso.
