import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

const MIN_COVERAGE_PERCENT = 80

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['test/setup.ts'],
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.test.{ts,tsx}', 'src/index.ts', 'src/pdfWorker.js'],
      thresholds: {
        statements: MIN_COVERAGE_PERCENT,
        branches: MIN_COVERAGE_PERCENT,
        functions: MIN_COVERAGE_PERCENT,
        lines: MIN_COVERAGE_PERCENT,
      },
    },
  },
})
