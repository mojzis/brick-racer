import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/brick-racer/',
  test: {
    include: ['tests/**/*.test.ts'],
    // Sim tests take seconds; a loaded machine pushes them past the default 5 s.
    testTimeout: 30_000,
  },
});
