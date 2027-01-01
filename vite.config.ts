/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  base: './',
  // Cambia los emojis por los íconos del juego en todos los textos (ver src/ui/iconos/jsx-runtime.js).
  plugins: [react({ jsxImportSource: '@iconos' }), viteSingleFile()],
  resolve: { alias: { '@iconos': fileURLToPath(new URL('./src/ui/iconos', import.meta.url)) } },
  test: { globals: true, environment: 'node', testTimeout: 120000 },
});
