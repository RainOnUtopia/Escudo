import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** Falla si la política de seguridad (CSP) bloquea algo o si hay errores en la consola. */
function vigilarConsola(page: Page): string[] {
  const problemas: string[] = [];
  page.on('console', (m) => {
    const texto = m.text();
    if (/Content Security Policy|Refused to/.test(texto) || (m.type() === 'error' && !/favicon|accounts\.google/.test(texto))) problemas.push(texto);
  });
  page.on('pageerror', (e) => problemas.push(e.message));
  return problemas;
}

async function accesible(page: Page) {
  // Se espera a que terminen las animaciones de entrada (si no, el contraste se mide a medias).
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  // Los resultados no dependen de servicios externos: la lectura de tiendas se simula.
  await page.route('**/api/producto', (r) =>
    r.fulfill({ json: { estadoPagina: 'no_es_tienda', estadoIA: 'no_usada', datos: null } }),
  );
});

test('portada con bienvenida que se recuerda al cerrarla', async ({ page }) => {
  const problemas = vigilarConsola(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Así funciona' })).toBeVisible();
  await accesible(page);
  await page.getByRole('button', { name: 'Entendido' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Así funciona' })).toBeHidden();
  expect(problemas).toEqual([]);
});

test('un SMS de paquete retenido sale en rojo y se puede consultar con alguien de confianza', async ({ page }) => {
  const problemas = vigilarConsola(page);
  await page.goto('/');
  await page.getByRole('button', { name: /Comprobar algo/ }).click();
  await page.getByLabel('Pega aquí el mensaje o el enlace').fill(
    'Correos: su paquete está retenido. Abone 1,99 € en las próximas 24 h en correos-envio-pendiente.top/pago',
  );
  await page.getByRole('button', { name: 'Comprobar', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Probablemente es una estafa');
  await expect(page.getByText('Se hace pasar por Correos')).toBeVisible();
  // Paquetería: la web oficial de seguimiento (primero la que nombra) y «¿Quién te lo envió?».
  await expect(page.locator('#titulo-seguimiento + p + .lista-ejemplos a').first()).toHaveAttribute('href', /^https:\/\/www\.correos\.es\//);
  await page.getByRole('button', { name: 'Sí, de un número' }).click();
  await expect(page.getByRole('alert')).toContainText('Es casi seguro un engaño');
  await accesible(page);

  // Avisar para proteger a otros: Google (con la dirección) e INCIBE (correo con los enlaces desactivados).
  const google = await page.getByRole('link', { name: 'Avisar a Google para que la bloquee' }).getAttribute('href');
  expect(google).toContain('safebrowsing.google.com/safebrowsing/report_phish/');
  expect(decodeURIComponent(google!)).toContain('correos-envio-pendiente.top');
  const incibe = decodeURIComponent((await page.getByRole('link', { name: 'Avisar a INCIBE por correo' }).getAttribute('href'))!);
  expect(incibe).toContain('mailto:incidencias@incibe-cert.es');
  expect(incibe).toContain('correos-envio-pendiente[.]top');

  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    window.open = ((url: string) => {
      (window as unknown as { abierto: string }).abierto = url;
      return null;
    }) as typeof window.open;
  });
  await page.getByRole('button', { name: 'Enviar a un familiar o amigo' }).click();
  const abierto = decodeURIComponent(await page.evaluate(() => (window as unknown as { abierto: string }).abierto));
  expect(abierto).toContain('https://wa.me/?text=');
  expect(abierto).toContain('correos-envio-pendiente[.]top');

  await page.getByRole('button', { name: /Cómo funciona este engaño/ }).click();
  await expect(page.locator('#guia-paquete')).toHaveAttribute('open', '');
  expect(problemas).toEqual([]);
});

test('los ejemplos y un mensaje sin enlace («Hola mamá»)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Comprobar algo/ }).click();
  await page.getByRole('button', { name: /Hola mamá/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Probablemente es una estafa');
  await expect(page.getByText('Dice ser un familiar con un número nuevo')).toBeVisible();
  await expect(page.getByText('No respondas ni hagas lo que te pide')).toBeVisible();
});

test('una web oficial sale en verde', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Comprobar algo/ }).click();
  await page.getByLabel('Pega aquí el mensaje o el enlace').fill('https://www.renfe.com/es/es');
  await page.getByRole('button', { name: 'Comprobar', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sin señales de peligro');
  await expect(page.getByText('Es la web oficial de Renfe.')).toBeVisible();

  // «Listo» vuelve al inicio y la siguiente comprobación empieza con el campo vacío.
  await page.getByRole('button', { name: 'Listo' }).click();
  await page.getByRole('button', { name: /Comprobar algo/ }).click();
  await expect(page.getByLabel('Pega aquí el mensaje o el enlace')).toHaveValue('');

  // «Comprobar otra cosa» sí conserva el texto, por si se quiere corregir.
  await page.getByLabel('Pega aquí el mensaje o el enlace').fill('https://www.renfe.com/es/es');
  await page.getByRole('button', { name: 'Comprobar', exact: true }).click();
  await page.getByRole('button', { name: /Comprobar otra cosa/ }).click();
  await expect(page.getByLabel('Pega aquí el mensaje o el enlace')).toHaveValue('https://www.renfe.com/es/es');
});

test('un anuncio disfrazado con su enlace corto de Google sale en rojo', async ({ page }) => {
  const problemas = vigilarConsola(page);
  await page.route('**/api/producto', (r) =>
    r.fulfill({ json: { estadoPagina: 'no_es_tienda', estadoIA: 'no_usada', datos: null, publicidad: ['publirreportaje', 'urgencia'] } }),
  );
  await page.goto('/');
  await page.getByRole('button', { name: /Comprobar algo/ }).click();
  await page
    .getByLabel('Pega aquí el mensaje o el enlace')
    .fill('lp.ratgeber-gadgets.com/fgu-adv-es-v9?rtkcid=6aee326a&rtkcmpid=6ae8ec78 https://share.google/PO6GlRNQWc3zSxyLR');
  await page.getByRole('button', { name: 'Comprobar', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mejor no compres aquí');
  await expect(page.getByText('Es un anuncio disfrazado').first()).toBeVisible();
  await expect(page.locator('.apartado')).toHaveCount(7);
  await expect(page.getByText('Se hace pasar por Google')).toBeHidden();
  await accesible(page);
  expect(problemas).toEqual([]);
});

test('una tienda que no deja leer su página no sale en verde', async ({ page }) => {
  await page.route('**/api/producto', (r) => r.fulfill({ json: { estadoPagina: 'bloqueada', estadoIA: 'no_usada', datos: null } }));
  await page.goto('/');
  await page.getByRole('button', { name: /Comprobar algo/ }).click();
  await page.getByLabel('Pega aquí el mensaje o el enlace').fill('https://www.joom.com/es/products/6748207b0f8f210197c9a281');
  await page.getByRole('button', { name: 'Comprobar', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('No podemos asegurar que sea fiable');
  await expect(page.getByText('No hemos podido ver el producto')).toBeVisible();
  await accesible(page);
});

test('una tienda que no acepta devoluciones y no dice quién vende sale en rojo', async ({ page }) => {
  const problemas = vigilarConsola(page);
  await page.route('**/api/producto', (r) =>
    r.fulfill({
      json: {
        estadoPagina: 'leida', estadoIA: 'ok', publicidad: [], tecnicas: ['dropshipping'], plataforma: null,
        urlFinal: 'https://lamparas-ejemplo.com/p/1', paginasCondiciones: ['https://lamparas-ejemplo.com/devoluciones', 'https://lamparas-ejemplo.com/aviso-legal'],
        datos: {
          producto: 'Lámpara solar', precio: 19.9, moneda: 'EUR', gastosEnvio: 0, entregaDiasMin: null, entregaDiasMax: null,
          formasPago: ['tarjeta'], vendedor: null, notaVendedor: null, opinionesProducto: 120, notaProducto: 4.8, devolucionDias: null,
        },
      },
    }),
  );
  await page.route('**/api/condiciones', async (r) => {
    const { pagina } = r.request().postDataJSON() as { pagina: string };
    const legal = pagina.endsWith('aviso-legal');
    await r.fulfill({
      json: { leida: true, hallazgos: legal ? [] : ['sin-devoluciones'], devolucionDias: null, entregaDiasMax: 25, empresa: false, esLegal: legal },
    });
  });
  await page.goto('/');
  await page.getByRole('button', { name: /Comprobar algo/ }).click();
  await page.getByLabel('Pega aquí el mensaje o el enlace').fill('https://lamparas-ejemplo.com/p/1');
  await page.getByRole('button', { name: 'Comprobar', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mejor no compres aquí');
  // Resumen de motivos, precio frente a lo normal y análisis con todos sus apartados.
  await expect(page.getByRole('heading', { name: 'Por qué no comprar aquí' })).toBeVisible();
  await expect(page.getByText('8 a 120 €', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ver cuánto cuesta en otras tiendas' })).toHaveAttribute('href', /google\.com\/search.*L%C3%A1mpara%20solar/);
  await expect(page.locator('.apartado')).toHaveCount(7);
  await expect(page.locator('.apartado', { hasText: 'Envío y devoluciones' }).getByText('No aceptan devoluciones', { exact: true })).toBeVisible();
  await accesible(page);
  expect(problemas).toEqual([]);
});

test('lo compartido desde otra app se comprueba al momento', async ({ page }) => {
  await page.goto('/?texto=' + encodeURIComponent('Correos: su paquete está retenido, pague 1,99 € en https://correos-envio-pendiente.top/pago'));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Probablemente es una estafa');
});

test('un código QR se lee en el móvil y se revisa adónde lleva', async ({ page }) => {
  const problemas = vigilarConsola(page);
  await page.goto('/');
  await page.getByRole('button', { name: /Comprobar algo/ }).click();
  await page.locator('input[capture]').setInputFiles('tests/e2e/qr-parquimetro.png');
  await expect(page.locator('.enlace-analizado').first()).toContainText('pago-parquimetro-madrid.top', { timeout: 20_000 });
  expect(problemas).toEqual([]);
});

test('una captura de pantalla se lee en el móvil', async ({ page }) => {
  const problemas = vigilarConsola(page);
  await page.goto('/');
  await page.getByRole('button', { name: /Comprobar algo/ }).click();
  await page.locator('input[type=file]:not([capture])').setInputFiles('tests/e2e/captura-sms.png');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Probablemente es una estafa', { timeout: 45_000 });
  await expect(page.locator('.enlace-analizado').first()).toContainText('correos-envio-pendiente.top');
  expect(problemas).toEqual([]);
});

test('sección «Estafas que circulan», privacidad y «Me han estafado»', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Estafas que circulan/ }).click();
  await expect(page.getByRole('heading', { name: 'Las estafas más comunes' })).toBeVisible();
  // Con o sin avisos de INCIBE (depende de la red), la sección debe verse bien.
  await expect(page.getByText(/Leer el aviso completo|la web de INCIBE/).first()).toBeVisible();
  await page.getByText('Te piden un código: robo de tu cuenta de WhatsApp').click();
  await expect(page.getByText('Activa la «Verificación en dos pasos»', { exact: false })).toBeVisible();
  await accesible(page);

  await page.getByRole('button', { name: 'Inicio' }).click();
  await page.getByRole('button', { name: 'Tu privacidad' }).click();
  await expect(page.getByRole('heading', { name: 'Tu privacidad' })).toBeVisible();
  await accesible(page);

  await page.goto('/');
  await page.getByRole('button', { name: 'Me han estafado' }).click();
  await page.getByRole('button', { name: 'He dado las claves del banco o un código SMS' }).click();
  await expect(page.getByText('Llama a tu banco ahora')).toBeVisible();
  await accesible(page);
});

test('«Me han llamado»: pidió un código, es una estafa', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Me han llamado/ }).click();
  await page.getByRole('textbox', { name: /Número que te ha llamado/ }).fill('612 345 678');
  await page.locator('.preguntas-llamada li').first().getByRole('button', { name: 'Sí' }).click();
  await page.getByRole('button', { name: 'Ver qué hacer' }).click();
  await expect(page.locator('#resultado-llamada h2')).toContainText('estafa');
  await accesible(page);
});

test('cabeceras de seguridad', async ({ request }) => {
  const r = await request.get('/');
  const csp = r.headers()['content-security-policy'] ?? '';
  expect(csp).toContain("default-src 'self'");
  expect(csp).not.toContain("'unsafe-inline'");
  expect(csp).not.toContain("'unsafe-eval'");
  expect(r.headers()['x-frame-options']).toBe('DENY');
  const api = await request.post('/api/comprobar', { headers: { 'Content-Type': 'application/json' }, data: { enlace: 'https://x.com' } });
  expect(api.status()).toBe(403); // Sin Origin: rechazada.
});

test('«Mis contraseñas»: pasos para Android y para iPhone', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Mis contraseñas/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Una contraseña distinta para cada cosa');
  await page.getByRole('button', { name: 'Android', exact: true }).click();
  await expect(page.getByText('Activa el cifrado en el dispositivo')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Abrir el Gestor de contraseñas' })).toHaveAttribute('href', 'https://passwords.google.com/');
  await page.getByRole('button', { name: 'iPhone', exact: true }).click();
  await expect(page.getByText(/Autorrelleno y contraseñas/)).toBeVisible();
  // La guía no tiene ningún campo para escribir contraseñas.
  await expect(page.locator('input, textarea')).toHaveCount(0);
  await accesible(page);
});

test('«Revisa tu móvil»: se marcan los puntos y se recuerdan', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: /Revisa tu móvil/ }).click();
  await page.getByRole('button', { name: 'Android', exact: true }).click();
  await expect(page.getByText('Has revisado 0 de 9')).toBeVisible();
  await page.getByRole('checkbox', { name: /Play Protect está activado/ }).check();
  await expect(page.getByText('Has revisado 1 de 9')).toBeVisible();
  await page.getByRole('button', { name: 'iPhone', exact: true }).click();
  await expect(page.getByText(/VPN y gestión de dispositivos/)).toBeVisible();
  await accesible(page);

  // Al volver, lo marcado sigue ahí (se guarda solo en este móvil).
  await page.reload();
  await page.getByRole('button', { name: /Revisa tu móvil/ }).click();
  await page.getByRole('button', { name: 'Android', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: /Play Protect está activado/ })).toBeChecked();
});

test('sin poder consultar las listas, un enlace no sale en verde', async ({ page }) => {
  await page.route('**/api/comprobar', (r) => r.abort('internetdisconnected'));
  await page.goto('/');
  await page.getByRole('button', { name: /Comprobar algo/ }).click();
  await page.getByLabel('Pega aquí el mensaje o el enlace').fill('Mira esto https://www.ejemplo-de-prueba.com/pagina');
  await page.getByRole('button', { name: 'Comprobar', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('No hemos podido comprobarlo del todo');
  await accesible(page);
});

test('las versiones nuevas de la app se activan solas', async ({ request }) => {
  const sw = await (await request.get('/sw.js')).text();
  expect(sw).toMatch(/self\.skipWaiting\(\)[,;]/);
  expect(sw).not.toContain('SKIP_WAITING');
  expect(sw).toContain('clientsClaim');
});

test('un producto de una tienda que no se deja leer recibe el mismo análisis', async ({ page }) => {
  const problemas = vigilarConsola(page);
  await page.route('**/api/producto', (r) => r.fulfill({ json: { estadoPagina: 'bloqueada', estadoIA: 'no_usada', datos: null } }));
  await page.goto('/');
  await page.getByRole('button', { name: /Comprobar algo/ }).click();
  // Con el texto de un anuncio reenviado, no solo el enlace.
  await page.getByLabel('Pega aquí el mensaje o el enlace').fill('Mira qué oferta, ¡últimas horas! https://hogar-ejemplo.com/p/robot-aspirador-laser-pro-9988');
  await page.getByRole('button', { name: 'Comprobar', exact: true }).click();
  await expect(page.locator('.apartado')).toHaveCount(7);
  await expect(page.getByLabel('¿Qué producto es?')).toHaveValue('robot aspirador laser pro');
  await page.getByLabel(/¿Cuánto cuesta\?/).fill('19,99');
  await page.getByRole('button', { name: 'Comparar el precio' }).click();
  await expect(page.getByText('90 a 900 €', { exact: true })).toBeVisible();
  await expect(page.getByText('Precio mucho más bajo de lo normal').first()).toBeVisible();
  await accesible(page);
  expect(problemas).toEqual([]);
});
