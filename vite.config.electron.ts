import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Vite config specifically for Electron builds
export default defineConfig({
  plugins: [react()],
  // Use relative paths for Electron
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    rollupOptions: {
      output: {
        manualChunks: undefined,
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
  },
});
