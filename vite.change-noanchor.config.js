import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { renderComponentsHtml } from './apps/shared/generateMarkup.js';

export default defineConfig({
  root: resolve(__dirname, 'apps/change-noanchor'),
  base: './',
  build: {
    outDir: resolve(__dirname, 'dist/change-noanchor'),
    emptyOutDir: true,
    minify: 'esbuild',
    sourcemap: false,
  },
  plugins: [
    {
      name: 'inject-200-components-change-noanchor',
      transformIndexHtml(html) {
        return html.replace('<!-- COMPONENTS_GRID -->', renderComponentsHtml('change-noanchor', 200));
      },
    },
  ],
});
