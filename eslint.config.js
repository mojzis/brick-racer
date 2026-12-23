import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

// The sim and its data run headless (docs/architecture.md, invariants).
const noUi = {
  patterns: [{ regex: '(^|/)(ui|render)(/|$)', message: 'sim and data must not use ui/ or render/' }],
};
const domGlobals = ['window', 'document', 'localStorage', 'performance'];

export default defineConfig(
  globalIgnores(['dist/', 'dist-qa/', 'coverage/', 'test-results/', 'playwright-report/']),
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['src/data/**', 'src/sim/**'],
    rules: {
      'no-restricted-imports': ['error', noUi],
      'no-restricted-globals': ['error', ...domGlobals],
    },
  },
  {
    // The garage model is pure; saving will use localStorage here.
    files: ['src/game/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ regex: noUi.patterns[0].regex, message: 'game must not use ui/ or render/' }] },
      ],
      'no-restricted-globals': ['error', 'window', 'document'],
    },
  },
  {
    // Runs must be reproducible: no clock, no unseeded randomness.
    files: ['src/sim/**'],
    rules: {
      'no-restricted-globals': ['error', ...domGlobals, 'Date'],
      'no-restricted-properties': ['error', { object: 'Math', property: 'random' }],
    },
  },
);
