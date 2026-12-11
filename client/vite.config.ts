import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

/**
 * Конфігурація Vite.
 * У режимі розробки (`npm run dev`) запити /api проксюються на backend,
 * у production цю роль виконує Nginx (див. nginx.conf).
 */
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': { target: process.env.VITE_API_PROXY ?? 'http://localhost:4000', changeOrigin: true },
    },
  },
  build: { outDir: 'dist', chunkSizeWarningLimit: 1500 },
});
