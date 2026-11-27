import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './careerlaunch/frontend/src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: false,
    include: ['careerlaunch/frontend/src/__tests__/**/*.test.{ts,tsx}'],
  },
});
