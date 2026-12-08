import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Relative base keeps the build working on both:
// - username.github.io/llm-rank/
// - a custom domain such as llmrank.io
export default defineConfig({
  plugins: [react()],
  base: './',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  test: {
    // Playwright specs live in e2e/ and run through `npm run test:e2e`.
    exclude: [...configDefaults.exclude, 'e2e/**'],
  },
});
