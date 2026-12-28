import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// DEMO_DATA is the folder with the data of one language, DEMO_OUT the folder to build into; `stage.json` stands beside the data.
declare const process: { env: Record<string, string | undefined> };
const folder = (path: string) => decodeURIComponent(new URL(path, import.meta.url).pathname).replace(/^\/(?=[A-Za-z]:)/, '');
const data = process.env.DEMO_DATA?.replaceAll('\\', '/') ?? folder('./demo/tasks');

// The public demo: the same page, with demo/api.ts in place of src/api.ts.
export default defineConfig({
  // Relative addresses: the page is served from a subfolder.
  base: './',
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^(?:\.{1,2}\/)+api(?:\.ts)?$/, replacement: '/demo/api.ts' },
      { find: '@demo-data', replacement: data },
      { find: '@demo-stage', replacement: data.replace(/\/[^/]+\/?$/, '') },
    ],
  },
  // The texts of the licenses of the bundled packages; no leading dot, hidden files are not always published.
  build: { outDir: process.env.DEMO_OUT ?? 'dist-demo', license: { fileName: 'license.md' } },
});
