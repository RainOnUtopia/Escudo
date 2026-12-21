# Estudio de caso: Defens@

**Una app gratuita para que personas sin conocimientos técnicos detecten estafas, construida con un enfoque de seguridad desde el diseño y con coste cero.**

## El problema

Las estafas por SMS, WhatsApp y tiendas falsas afectan sobre todo a personas mayores o con poca experiencia digital. Las herramientas que existen suelen ser técnicas, en inglés o de pago. Además, las estafas cambian de forma cada semana.

## La solución

Una aplicación web instalable (PWA), pensada para personas mayores:

- Se pega un mensaje, un enlace o una **captura de pantalla** y la app responde con un semáforo (rojo, ámbar o verde), frases sencillas y qué hacer.
- Revisa **compras**: lee la página del producto y explica el precio, el envío y las formas de pago.
- Sección **«Estafas que circulan»**, con avisos de INCIBE y una guía que **se actualiza sola** cada semana.
- Accesibilidad: letra grande, botón «Escuchar», botón «Pregunta a alguien de confianza» y 0 fallos WCAG 2.2 AA (axe).

## Arquitectura

- **App** (React + TypeScript): analiza el texto **en el propio móvil**. El texto y las capturas nunca salen del dispositivo.
- **Servidor** (Cloudflare Worker, plan gratuito): solo recibe enlaces y consulta Google Safe Browsing, URLhaus, una lista de ~385.000 webs de engaño (guardada dentro del propio servidor), RDAP para la antigüedad de la web y, en los casos dudosos, VirusTotal (solo el nombre de la web).
- **IA** (Workers AI y GitHub Models, gratis): solo copia datos a campos fijos o redacta guías. **El veredicto nunca lo decide la IA**, sino reglas fijas.
- **Automatización:** listas y avisos renovados dos veces al día, guía semanal, vigilancia diaria con avisos y pruebas en cada cambio.

## Decisiones de seguridad

| Riesgo | Decisión |
| --- | --- |
| SSRF: usar el servidor para visitar redes internas | Solo dominios públicos, redirecciones revisadas una a una, topes de tamaño y tiempo |
| Inyección de instrucciones en la IA | La IA solo rellena campos tipados que se validan; el semáforo lo deciden reglas |
| ReDoS y límite de 10 ms de CPU | Lectura lineal del HTML y expresiones acotadas: de 2,8 s a ~10 ms en el peor caso |
| Cadena de suministro | Acciones fijadas por huella, instalación sin scripts, permisos mínimos y separación entre el código de terceros y el permiso de escritura |
| Privacidad | Análisis en el móvil, sin cuentas ni cookies; VirusTotal solo recibe el nombre de la web |
| Falsos avisos que hacen perder la confianza | Filtrado de plataformas, lista «nunca marcar» y lenguaje de «señales», nunca «estafa segura» |

Documentación: [modelo de amenazas](modelo-de-amenazas.md), [auditoría general](auditoria-2026-12.md) y [auditoría de seguridad y fiabilidad](auditoria-seguridad-2026-12.md).

## Resultados medidos

- **Pruebas:** más de 180 pruebas unitarias y de robustez, y 7 pruebas en navegador con accesibilidad y política de seguridad, en cada cambio.
- **Aciertos** con una batería propia de 155 mensajes: ver [aciertos](aciertos.md). Es una batería escrita por el proyecto, así que la cifra real será menor.
- **Coste:** 0 € (salvo un dominio propio opcional).

## Qué aprendí

- El mayor riesgo de una herramienta de seguridad para el público es **perder la confianza**: un falso aviso en una web conocida hace más daño que no detectar algo dudoso.
- Los límites del plan gratuito (10 ms de CPU) obligan a escribir código eficiente y revelaron fallos de ReDoS que, si no, habrían pasado desapercibidos.
- Automatizar sin supervisión exige **más** controles, no menos: validación, segunda revisión, pruebas y vigilancia.

## Siguientes pasos

Pruebas con personas mayores reales ([guía](guia-prueba-usuarios.md)), mensajes reales anonimizados para medir mejor y un dominio propio.
