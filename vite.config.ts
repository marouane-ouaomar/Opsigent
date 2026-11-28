import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'node:path';

export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icons/favicon-64.png', 'icons/apple-touch-icon.png', 'images/opsigent-logo.png'],
      manifest: {
        name: 'Opsigent',
        short_name: 'Opsigent',
        description: 'Operational continuity, powered by AI. Every shift leaves the next shift informed.',
        theme_color: '#4B3520',
        background_color: '#F6E1C9',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // App shell + static assets only. Firestore/Auth/AI traffic is never routed through the service worker cache.
        globPatterns: ['**/*.{js,css,html,png,svg,woff2,webmanifest}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/__\//, /^\/api\//],
        runtimeCaching: [],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        // Narrow, explicit vendor chunks. @firebase/ai and recharts are deliberately NOT listed so they stay
        // in their own lazily-loaded chunks (dynamic import) and never enter the initial route.
        manualChunks(id: string) {
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//.test(id)) return 'react';
          if (/node_modules\/(@firebase\/(app|auth|firestore|util|component|logger|remote-config|app-check|installations|webchannel-wrapper)|firebase\/(app|auth|firestore|remote-config|app-check))\//.test(id)) return 'firebase-core';
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
