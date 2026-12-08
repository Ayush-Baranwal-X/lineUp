import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@scribble/shared': path.resolve(__dirname, './shared/src/index.ts'),
    },
  },
  test: {
    include: ['server/src/**/*.test.ts', 'shared/src/**/*.test.ts'],
  },
});
