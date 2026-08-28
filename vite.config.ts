import { defineConfig } from 'vite';
import path from 'path';
import { API_PORT, CLIENT_PORT } from './src/shared/ports';

export default defineConfig({
  root: 'src/client',
  server: {
    port: CLIENT_PORT,
    // Fail loudly instead of silently bumping to the next free port — a
    // silent bump means the browser sits on a stale server on the old one.
    strictPort: true,
    proxy: {
      '/api/': `http://localhost:${API_PORT}`,
    },
  },
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, 'src/shared'),
    },
  },
  build: {
    outDir: '../../dist/client',
    emptyOutDir: true,
  },
});
