# Ajustes de seguridad en GitHub (una sola vez)

Estos ajustes no se pueden activar desde el código: hay que marcarlos en la web de GitHub, en el repositorio **RainOnUtopia/Escudo**.

## 1. Avisos privados de fallos de seguridad
**Settings** → **Advanced Security** (o **Code security**) → **Private vulnerability reporting** → **Enable**.
Así funciona el botón «Report a vulnerability» que explica `SECURITY.md`.

## 2. Detección de claves subidas por error
En la misma página: **Secret Protection** (o **Secret scanning**) → **Enable**, y **Push protection** → **Enable**.
GitHub bloqueará un cambio que incluya una clave de API antes de que se publique.

## 3. Análisis de código (CodeQL)
Ya está configurado en `.github/workflows/codeql.yml`. Los resultados aparecen en **Security** → **Code scanning**. Si GitHub pide activarlo, elige **Advanced** (no *Default*), para que use ese archivo.

## 4. Proteger la rama `main`
**Settings** → **Rules** → **Rulesets** → **New ruleset** → **New branch ruleset**:
- Nombre: `Proteger main`. **Enforcement status**: *Active*.
- **Target branches** → **Add target** → **Include default branch**.
- Marca **Restrict deletions** y **Block force pushes**. No marques nada más.
- **Create**.

Así nadie puede borrar la rama ni reescribir su historial. No se exige pasar por *pull request* para que la actualización automática de la guía (que publica en `main`) siga funcionando.

## 5. Avisos por correo
Para recibir los avisos de la vigilancia diaria: en el repositorio, botón **Watch** → **All Activity** (o **Custom** → **Issues**), y en **github.com/settings/notifications** comprueba que el correo está activado.
