/** Konfigurasi ESLint JasaKita: `npm run lint` harus bersih (0 error, 0 warning). */
module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  plugins: ['@typescript-eslint'],
  extends: ['next/core-web-vitals', 'plugin:@typescript-eslint/recommended'],
  rules: {
    '@typescript-eslint/no-explicit-any': 'error',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
    '@typescript-eslint/consistent-type-imports': ['error', { prefer: 'type-imports', fixStyle: 'inline-type-imports' }],
    // Avatar berupa data URL (mode demo) / URL Supabase Storage berparameter cache-busting; <img> disengaja.
    '@next/next/no-img-element': 'off',
  },
  ignorePatterns: ['.next/', 'node_modules/', 'next-env.d.ts', 'supabase/'],
};
