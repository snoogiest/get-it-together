import { defineConfig } from 'vite';
import localServices from './dev/local-services.mjs';

export default defineConfig({
  root: 'app',
  plugins: [localServices()],
  server: { port: 3000 },
  preview: { port: 3000 },
  // Styles are shipped as written. The minifier can rewrite light-dark(), which light and dark mode depend on.
  build: { outDir: '../dist', emptyOutDir: true, target: 'esnext', cssMinify: false },
});
