import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      // `server-only` melempar error di luar React Server Components; di unit test cukup modul kosong.
      'server-only': path.resolve(import.meta.dirname, 'tests/stubs/server-only.ts'),
    },
  },
  test: { environment: 'node', include: ['tests/**/*.test.ts'], restoreMocks: true },
});
