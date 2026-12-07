import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { renderComponentsHtml } from './apps/shared/generateMarkup.js';

export default defineConfig({
  root: resolve(__dirname, 'apps/baseline'),
  base: './',
  build: {
    outDir: resolve(__dirname, 'dist/baseline'),
    emptyOutDir: true,
    minify: 'esbuild',
    sourcemap: false,
  },
  plugins: [
    {
      name: 'inject-200-components-baseline',
      transformIndexHtml(html) {
        return html.replace('<!-- COMPONENTS_GRID -->', renderComponentsHtml('baseline', 200));
      },
    },
  ],
});
