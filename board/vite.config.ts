import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The host listens on 127.0.0.1:5180 (see BoardArguments.cs of GrayFactory.Board).
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: '../src/GrayFactory.Board/wwwroot',
    emptyOutDir: true,
  },
  server: {
    proxy: { '/api': 'http://127.0.0.1:5180' },
  },
});
