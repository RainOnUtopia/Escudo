# Aciertos del análisis

Medición automática del análisis que hace la app **en el móvil, sin servidor** (sin listas externas ni VirusTotal), con la batería de mensajes inventados de `tests/datos/mensajes.json`. Se repite en cada cambio.

| | Mensajes | Rojo | Ámbar | Verde |
| --- | --- | --- | --- | --- |
| Estafas | 75 | 62 (83 %) | 13 (17 %) | 0 (0 %) |
| Mensajes normales | 80 | 0 (0 %) | 0 (0 %) | 80 (100 %) |

- **Estafas detectadas** (rojo o ámbar): 100 %.
- **Falsos avisos** (mensajes normales en rojo o ámbar): 0 %.

Límites: los mensajes los ha escrito el propio proyecto siguiendo patrones públicos y las reglas se han ajustado con esta misma batería, así que con mensajes reales la cifra será peor. Para medirlo mejor, añade mensajes reales **anonimizados** (sin nombres, teléfonos ni datos de nadie). Con el servidor (listas, Google Safe Browsing, VirusTotal) la detección real de enlaces es mayor.
