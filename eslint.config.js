import js from '@eslint/js';
import tsParser from '@typescript-eslint/parser';
import tsPlugin from '@typescript-eslint/eslint-plugin';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
const browserGlobals = Object.fromEntries([
  'window', 'document', 'navigator', 'console', 'fetch', 'URL', 'URLSearchParams',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame',
  'cancelAnimationFrame', 'localStorage', 'sessionStorage', 'HTMLElement', 'Event',
  'File', 'FileReader', 'Blob', 'FormData', 'AbortController', 'IntersectionObserver',
].map(name => [name, 'readonly']));
const nodeGlobals = Object.fromEntries([
  'process', 'console', '__dirname', '__filename', 'Buffer', 'require', 'module',
  'exports', 'setTimeout', 'clearTimeout', 'URL', 'fetch',
].map(name => [name, 'readonly']));

export default [
  {
    ignores: ['dist/**', 'node_modules/**', 'app/**', 'Halloween-Complete/**', 'tools/**', 'coverage/**', 'netlify/**', '**/*.cjs', 'scripts/**', '.lighthouseci/**'],
  },
  {
    files: ['src/**/*.{ts,tsx}', '*.{js,ts}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: browserGlobals,
    },
    rules: { ...js.configs.recommended.rules, 'no-unused-vars': 'warn', 'no-empty': 'warn', 'no-prototype-builtins': 'warn' },
  },
  { files: ['*.{js,ts}'], languageOptions: { globals: nodeGlobals } },
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { parser: tsParser },
    plugins: { '@typescript-eslint': tsPlugin, 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...tsPlugin.configs.recommended.rules,
      // TypeScript checks names and declarations; lint highlights cleanup opportunities.
      'no-undef': 'off',
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': 'warn',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/ban-ts-comment': 'warn',
      '@typescript-eslint/no-empty-function': 'warn',
      '@typescript-eslint/no-empty-interface': 'warn',
      '@typescript-eslint/no-non-null-assertion': 'warn',
      '@typescript-eslint/ban-types': 'warn',
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
];
