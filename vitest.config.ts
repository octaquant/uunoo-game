import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  resolve: {
    alias: {
      '@uunoo/shared-types': path.resolve(__dirname, 'packages/shared-types/src/index.ts'),
      '@uunoo/game-engine': path.resolve(__dirname, 'packages/game-engine/src/index.ts'),
      '@uunoo/networking': path.resolve(__dirname, 'packages/networking/src/index.ts'),
      '@uunoo/ui': path.resolve(__dirname, 'packages/ui/src/index.ts'),
      '@uunoo/assets': path.resolve(__dirname, 'packages/assets/src/index.ts'),
    },
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts', 'tests/multiplayer/**/*.test.ts', 'tests/performance/**/*.test.ts'],
    testTimeout: 15000,
  },
});
