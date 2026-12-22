// Finds mistakes, not matters of taste. Run with: npm run lint

import globals from 'globals';

const rules = {
  'no-async-promise-executor': 'error', 'no-const-assign': 'error', 'no-constant-condition': ['error', { checkLoops: false }], 'no-dupe-else-if': 'error', 'no-dupe-keys': 'error',
  'no-empty-pattern': 'error', 'no-fallthrough': 'error', 'no-func-assign': 'error', 'no-import-assign': 'error', 'no-irregular-whitespace': 'error', 'no-loss-of-precision': 'error',
  'no-redeclare': 'error', 'no-self-assign': 'error', 'no-shadow-restricted-names': 'error', 'no-sparse-arrays': 'error', 'no-template-curly-in-string': 'error', 'no-undef': 'error',
  'no-unreachable': 'error', 'no-unsafe-finally': 'error', 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }], 'no-useless-backreference': 'error',
  'use-isnan': 'error', 'valid-typeof': 'error',
};

export default [
  { ignores: ['demo/', 'desktop/app/', 'desktop/dist/'] },
  { files: ['public/js/**/*.js'], languageOptions: { ecmaVersion: 2025, sourceType: 'module', globals: { ...globals.browser, Highlight: 'readonly' } }, rules },
  { files: ['server.js', 'eslint.config.js', 'src/**/*.js', 'scripts/**/*.js', 'test/**/*.js', 'desktop/*.js'], languageOptions: { ecmaVersion: 2025, sourceType: 'module', globals: globals.node }, rules },
];
