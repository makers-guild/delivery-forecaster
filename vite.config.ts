import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative, so the site works from any folder, as on GitHub Pages.
  base: './',
  plugins: [react()],
  test: {
    // Only these folders, so that copies of the project under .relay/ are never picked up.
    include: ['src/**/*.test.{ts,tsx}', 'test/**/*.test.{ts,tsx}'],
    setupFiles: ['./test/setup.ts'],
  },
});
