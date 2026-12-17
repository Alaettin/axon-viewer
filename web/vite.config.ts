import { defineConfig } from 'vitest/config';
import vue from '@vitejs/plugin-vue';
import vuetify from 'vite-plugin-vuetify';

export default defineConfig({
  plugins: [vue(), vuetify({ autoImport: true })],
  server: {
    port: 5290,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:3240',
      '/v1': 'http://localhost:3240',
      '/swagger': 'http://localhost:3240',
    },
  },
  build: {
    chunkSizeWarningLimit: 1500,
  },
  test: {
    environment: 'happy-dom',
    include: ['test/**/*.test.ts'],
    server: { deps: { inline: ['vuetify'] } },
  },
});
