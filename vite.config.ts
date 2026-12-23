import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/brick-racer/',
  test: {
    include: ['tests/**/*.test.ts'],
  },
});
