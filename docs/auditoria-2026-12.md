# Auditoría de Defens@ — diciembre de 2026

Revisión completa del sistema (versión de la rama `analisis-compras`, PR #7) y mejoras aplicadas.

## Resumen

| Área | Antes | Después |
| --- | --- | --- |
| Estafas de prueba que salían en verde | 8 de 36 | 0 de 37 |
| Webs legítimas con falso aviso | 1 de 65 (españa.es en rojo) | 0 de 65 |
| Mensajes sin enlace («Hola mamá», códigos…) | No se analizaban | Se analizan en el móvil |
| Enlaces acortados (bit.ly…) | Solo «no se ve adónde lleva» | Se descubre el destino y se revisa |
| Límite de peticiones a la API | No había | 30/min y 12/min por IP |
| CSP | `style-src 'unsafe-inline'` | Sin `unsafe-inline` |
| Pruebas automáticas | 90 | 122 |
| Accesibilidad (axe, WCAG 2.2 AA) | 0 infracciones | 0 infracciones (también en las pantallas nuevas) |
| Dependencias en producción (`npm audit --omit=dev`) | 0 vulnerabilidades | 0 vulnerabilidades |

## Método

- Comprobación de tipos (`tsc`), pruebas (`vitest`), compilación y `wrangler deploy --dry-run`.
- `npm audit` con y sin dependencias de desarrollo.
- Sonda de detección: 65 webs legítimas españolas y 37 enlaces con forma de estafa (bancos, Correos, DGT, Hacienda, acortadores, formularios, webs gratuitas, letras de otros alfabetos).
- axe-core (WCAG 2.0/2.1/2.2 A y AA y buenas prácticas) en todas las pantallas, con el navegador en tamaño de móvil.
- Prueba en navegador contra el Worker local con la CSP real, vigilando infracciones.
- Revisión manual del código del Worker (validación de entrada, SSRF, abuso de cuota, cabeceras).

## Hallazgos y correcciones

### Detección de enlaces

1. **Falso aviso con la ñ y las tildes (grave).** Cualquier dominio internacional (`xn--…`) salía en rojo, incluido `españa.es`. Ahora se descodifica el nombre (Punycode, `src/lib/enlaces/punycode.ts`) y solo se avisa si usa letras de otros alfabetos. Además, las tildes ya no sirven de disfraz: `corréos.es` se detecta como suplantación de Correos.
2. **Bancos españoles sin cubrir (grave).** ING, Openbank, Unicaja, Ibercaja, Abanca, Kutxabank, Bankinter, Cajamar, Caja Rural, Laboral Kutxa, EVO y Revolut no estaban en la lista de marcas: `abanca-acceso.com` salía en verde. Añadidos.
3. **Webs gratuitas y formularios.** `unicaja-seguridad.web.app` o `forms.gle/…` salían en verde. Nueva señal leve para servicios de webs gratuitas (Netlify, Vercel, Firebase, GitHub Pages…) y señal media para formularios en línea. En webs gratuitas ya no se muestra la antigüedad del servicio como si fuera la de la web.
4. **Palabras en catalán** (`pagament`, `compte`, `seguretat`…) añadidas a las palabras sensibles.

### Análisis de mensajes (nuevo)

`src/lib/mensajes/analizarMensaje.ts`: 13 reglas explicables (familiar con número nuevo, petición de códigos, datos de tarjeta, acceso remoto, tarjetas regalo, inversiones milagro, petición de dinero, paquete retenido, organismos públicos, premios, amenazas, prisa, trabajos fáciles), en castellano y algo de catalán. Funciona en el navegador: el texto sigue sin salir del dispositivo. Tres señales medias juntas cuentan como peligro claro. Si el mensaje trae enlace, sus señales se suman a las del enlace.

### Servidor (Worker)

1. **Abuso de cuota.** No había límite: un script podía agotar las 10.000 neuronas diarias de IA. Ahora hay un límite por IP en memoria (`worker/http.ts`). No es exacto (cada copia del Worker lleva su cuenta), pero frena el abuso desde un mismo origen.
2. **Origin opcional.** Una petición sin `Origin` se aceptaba. Ahora es obligatoria e igual a la de la app.
3. **Lectura del cuerpo.** Se leía entero antes de comprobar el tamaño. Ahora se rechaza por `Content-Length` y se lee por trozos con tope.
4. **Caché sin efecto.** La caché de Cloudflare no actúa en `*.workers.dev`, así que cada revisión de compra gastaba IA. Se añade una caché en memoria (300 resultados, 6 h).
5. **Código duplicado** (respuestas, errores, huellas) unificado en `worker/http.ts`. Las respuestas de la API llevan ahora `X-Content-Type-Options: nosniff` y `Referrer-Policy: no-referrer`.
6. **Enlaces acortados.** `worker/desacortar.ts` pregunta solo al acortador (petición `HEAD`, hasta 4 acortadores encadenados) y nunca visita el destino. El destino se consulta en las listas y se analiza con las reglas locales.

### Interfaz

1. Pantalla **«Tu privacidad»** enlazada desde el inicio.
2. Aviso visible cuando no se han podido consultar las listas (sin conexión o servicio caído); antes el resultado no lo decía.
3. Textos ajustados para mensajes sin enlace («No respondas ni hagas lo que te pide», «Ya respondí o pagué: ayúdame»).
4. CSP sin `unsafe-inline` en estilos, comprobado en navegador sin infracciones.

## Riesgos aceptados

- **4 avisos moderados de `npm audit`** en `glob`, `minimatch` y `workbox-build`, dependencias de compilación de `vite-plugin-pwa`. No llegan al navegador ni al Worker. La corrección propuesta por npm baja `vite-plugin-pwa` a una versión antigua; se espera a una versión nueva.
- **Tamaño del JavaScript:** 551 KB (204 KB comprimido). La mayor parte es React y la lista de sufijos públicos (`tldts`). Se descarga una vez y queda en el móvil para usarse sin conexión.
- **Las reglas de texto no entienden el mensaje.** Reconocen frases típicas; una estafa redactada de otra forma puede pasar. Por eso los verdes siempre recuerdan las normas básicas.

## Puntos de mejora propuestos

Ordenados por impacto para las personas usuarias y coste (todo sigue siendo gratuito).

### Prioridad alta

1. **Dominio propio** (el único coste del proyecto: un pago anual pequeño). Da confianza, evita que una copia en otro `workers.dev` parezca la oficial y activa la caché de Cloudflare.
2. **Canal para avisar de errores**: plantilla de *issue* en GitHub o un formulario sin datos personales. Sin él no se sabe qué falla en la vida real.
3. **Batería de mensajes reales anonimizados** (100 o más, de fuentes públicas como INCIBE u OSI) para medir aciertos y fallos del analizador de mensajes.
4. **Revisar el error de compilación de vista previa** de Workers Builds en las PR (los registros solo se ven desde el panel de Cloudflare).

### Prioridad media

5. **Versión en catalán** de la interfaz (el público principal está en Cataluña).
6. **Comprobador de teléfonos**: prefijos de tarificación especial (803, 806, 807, 905) y llamadas internacionales sospechosas.
7. **Lector de códigos QR** (estafas en parquímetros y cartas), con la cámara solo si la persona lo pide.
8. **«Revisar mi seguridad»**: lista guiada de 5 pasos (verificación en dos pasos de WhatsApp, bloqueo del móvil, copias de seguridad…).
9. **Binding de Rate Limiting de Cloudflare** en lugar del límite en memoria, si el plan gratuito lo permite.
10. **Pruebas de extremo a extremo** con Playwright en la integración continua (las de esta auditoría se hicieron a mano).

### Prioridad baja

11. Pasar **OWASP ZAP** contra la versión desplegada y guardar el informe en `docs/`.
12. **Vigilar la cuota de IA** (Analytics de Workers AI) durante el primer mes y ajustar la caché.
13. Revisar las **fichas de tiendas** cada pocos meses.
14. Cerrar o fusionar las PR de **Dependabot** (#2–#4) tras comprobar que la integración continua pasa.
15. Dividir el JavaScript por pantallas para que la primera carga sea más rápida en móviles antiguos.
