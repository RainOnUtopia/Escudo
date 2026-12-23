/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync, writeFileSync } from 'node:fs';
import type { Plugin } from 'vite';

/**
 * Estadísticas sin cookies (Cloudflare Web Analytics), solo si se define
 * VITE_CF_ANALYTICS_TOKEN al compilar (el código es público, no es un secreto).
 * Sin él no se añade nada y la política de seguridad no permite scripts externos.
 */
function analiticas(): Plugin {
  const token = process.env.VITE_CF_ANALYTICS_TOKEN ?? '';
  const activo = /^[a-f0-9]{32}$/.test(token);
  return {
    name: 'defensa-analiticas',
    transformIndexHtml(html) {
      if (!activo) return html;
      const etiqueta = `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token":"${token}","spa":true}'></script>`;
      return html.replace('</body>', `${etiqueta}\n</body>`);
    },
    closeBundle() {
      if (!activo) return;
      const ruta = 'dist/_headers';
      const cabeceras = readFileSync(ruta, 'utf8')
        .replace("script-src 'self'", "script-src 'self' https://static.cloudflareinsights.com")
        .replace("connect-src 'self'", "connect-src 'self' https://cloudflareinsights.com");
      writeFileSync(ruta, cabeceras);
    },
  };
}

export default defineConfig({
  plugins: [
    react(),
    analiticas(),
    VitePWA({
      registerType: 'autoUpdate',
      // Registrar el service worker sin bloquear el primer dibujo de la página.
      injectRegister: 'script-defer',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Defens@ — ¿Esto es de fiar?',
        short_name: 'Defens@',
        description:
          'Comprueba si un mensaje, un enlace o una compra es de fiar. Gratis y sin cuentas.',
        lang: 'es',
        dir: 'ltr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        background_color: '#F4F6FA',
        theme_color: '#1D4ED8',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Android: permite «Compartir → Defens@» desde otras apps.
        share_target: {
          action: '/',
          method: 'GET',
          params: { title: 'titulo', text: 'texto', url: 'enlace' },
        },
      },
      workbox: {
        // La versión nueva se activa en cuanto se descarga. Con 'script-defer' el plugin no lo
        // pone por su cuenta, y sin esto la app se queda en la versión antigua hasta cerrarla del todo.
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        navigateFallback: '/index.html',
        // Las consultas a la API nunca se guardan en caché del navegador.
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
