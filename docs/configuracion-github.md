# Ajustes de seguridad de las cuentas (una sola vez)

La app solo puede cambiarla quien controle la cuenta de GitHub (que publica `main`) o la de Cloudflare (que sirve la web). Quien visita la web o usa la API solo puede leer: no hay base de datos ni nada que se pueda modificar desde fuera. Por eso lo más importante es proteger esas dos cuentas.

Estos ajustes no se pueden activar desde el código: hay que marcarlos en la web de GitHub y en el panel de Cloudflare.

## 0. Verificación en dos pasos en las dos cuentas (lo más importante)
- **GitHub:** foto de perfil → **Settings** → **Password and authentication** → activa **Two-factor authentication** y, si puedes, añade una **passkey**. Guarda los códigos de recuperación fuera del ordenador.
- **Cloudflare:** foto de perfil → **Profile** → **Authentication** → **Two-Factor Authentication** → activa una app de autenticación o una llave de seguridad.
- En las dos, usa una contraseña única guardada en un gestor de contraseñas.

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

## 5. Avisos de dependencias con fallos
**Settings** → **Advanced Security** (o **Code security**) → **Dependabot alerts** → **Enable**, y **Dependabot security updates** → **Enable**.
Así GitHub avisa si una librería que usa la app tiene un fallo conocido y propone el arreglo en un *pull request*.

## 6. Avisos por correo
Para recibir los avisos de la vigilancia diaria: en el repositorio, botón **Watch** → **All Activity** (o **Custom** → **Issues**), y en **github.com/settings/notifications** comprueba que el correo está activado.

## 7. Cloudflare: quién puede publicar
- **Manage Account** → **Members**: comprueba que solo estás tú.
- **My Profile** → **API Tokens**: borra los tokens que no reconozcas o ya no uses.
- **Workers & Pages** → `escudo` → **Settings** → **Build**: la rama de producción debe ser `main`. Los secretos (`SAFE_BROWSING_API_KEY`, `URLHAUS_AUTH_KEY`, `VIRUSTOTAL_API_KEY`, `DEPLOY_HOOK_URL`) deben estar como **Secret** (cifrados), nunca como texto normal.

## 8. Aplicaciones con acceso al repositorio
En GitHub: **Settings** (de tu perfil) → **Applications** → **Installed GitHub Apps** y **Authorized OAuth Apps**. Revisa de vez en cuando qué aplicaciones pueden escribir en el repositorio y quita las que no uses.
