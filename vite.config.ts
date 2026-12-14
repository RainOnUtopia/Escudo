/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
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
