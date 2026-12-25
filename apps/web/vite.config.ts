import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@uunoo/shared-types': path.resolve(__dirname, '../../packages/shared-types/src/index.ts'),
      '@uunoo/game-engine': path.resolve(__dirname, '../../packages/game-engine/src/index.ts'),
      '@uunoo/networking': path.resolve(__dirname, '../../packages/networking/src/index.ts'),
      '@uunoo/ui': path.resolve(__dirname, '../../packages/ui/src/index.ts'),
      '@uunoo/assets': path.resolve(__dirname, '../../packages/assets/src/index.ts'),
    },
  },
  server: {
    port: 5173,
    host: true,
  },
});
