import { availableParallelism } from 'node:os';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: '/brick-racer/',
  test: {
    include: ['tests/**/*.test.ts'],
    // Sim tests take seconds; a loaded machine pushes them past the default 5 s.
    testTimeout: 30_000,
    // More of the long sweeps at once than the machine has real cores only slow each other down:
    // on 8 cores with 16 threads 8 workers take 46 s, the usual 15 take 53 s.
    maxWorkers: Math.min(8, Math.max(1, availableParallelism() - 1)),
  },
});
