import { defineConfig } from 'vite';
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
});
