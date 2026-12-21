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
| Funcionamiento real | Todas las pantallas funcionan en la web publicada. Un enlace de SEUR apuntaba a una dirección que no se pudo verificar (hallazgo 3). |
| Pruebas | 303 unitarias, 15 en navegador (con revisión de accesibilidad WCAG 2.2 AA) y medición de aciertos sin cambios. |

## Hallazgos

### 1. Las tareas programadas de GitHub no se han ejecutado nunca · Importante · Pendiente (propietaria)

La vigilancia diaria (`vigilancia.yml`), la guía semanal (`guias.yml`) y la búsqueda de huecos (`huecos.yml`) no tienen ninguna ejecución en GitHub Actions, aunque están en `main` desde el 20 de diciembre y hoy tocaban la vigilancia (6:43 UTC) y la guía (7:17 UTC). El análisis CodeQL y la CI sí funcionan porque se lanzan con cada cambio.

Mientras no se ejecuten, nadie avisa si la web deja de funcionar o empeora la detección, y la guía de estafas no se actualiza sola.

Qué hacer: en GitHub, **Actions → Vigilancia diaria → Run workflow** (y lo mismo con «Actualizar guía de estafas» y «Buscar huecos en la detección»). Si funcionan a mano, revisar al día siguiente que la ejecución programada aparece. Desde aquí no se pueden lanzar: la API de Actions está bloqueada para este asistente.

### 2. Un enlace de bit.ly sin destino conocido salía como «Aparece en una lista de webs de engaño» · Importante · Corregido

La lista pública Phishing.Database incluye el dominio `bit.ly` entero. Cuando no se podía averiguar adónde llevaba un enlace acortado (caducado, o el acortador no responde), se buscaba `bit.ly` en la lista y la app afirmaba que figuraba en una lista de webs de engaño. Comprobado en la web publicada con un enlace inventado.

Arreglo, en dos capas:
- Al generar la lista, nunca se marca un acortador entero (`sePuedeMarcar`).
- En el servidor, si el destino de un acortador no se conoce, no se busca el acortador en la lista (sirve también si la compilación reutiliza la lista antigua).

El enlace sigue avisando con «No se ve adónde lleva». Pruebas nuevas en `tests/worker/fuentes.test.ts`; la del servidor falla con el código anterior.

### 3. El botón de SEUR apuntaba a una dirección sin verificar · Leve · Corregido

`https://www.seur.com/livetracking/` no se pudo comprobar (SEUR bloquea los navegadores automáticos). Ahora el botón lleva a la página principal oficial, `https://www.seur.com/`, donde está el buscador de envíos. Correos, GLS, MRW y DHL se comprobaron y funcionan.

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
