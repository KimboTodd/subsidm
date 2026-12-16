import { fileURLToPath } from 'node:url';
import eslintConfigPrettier from 'eslint-config-prettier';
import nextCoreWebVitals from 'eslint-config-next/core-web-vitals';
import tailwindcss from 'eslint-plugin-tailwindcss';
import tsParser from '@typescript-eslint/parser';

const eslintConfig = [
  {
    ignores: ['.next/**', 'node_modules/**', 'out/**', 'build/**'],
  },
  ...nextCoreWebVitals,
  eslintConfigPrettier,
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parser: tsParser,
    },
  },
  {
    plugins: {
      tailwindcss,
    },
    rules: {
      ...tailwindcss.configs.recommended.rules,
      // Prettier sorts Tailwind classes.
      'tailwindcss/classnames-order': 'off',
      'tailwindcss/no-custom-classname': 'off',
      eqeqeq: ['warn', 'smart'],
      'no-console': 'warn',
      'no-unused-vars': 'warn',
      'prefer-const': 'warn',
      'prefer-template': 'warn',
    },
    settings: {
      tailwindcss: {
        functions: ['cn', 'cva'],
        cssConfigPath: fileURLToPath(new URL('./app/globals.css', import.meta.url)),
      },
    },
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          args: 'after-used',
          ignoreRestSiblings: false,
        },
      ],
    },
  },
];

export default eslintConfig;
