import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'drizzle/**', 'node_modules/**'] },
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // Persistence belongs to the database layer: modules inject a repository and never
    // touch the query builder or the schema. Enforced so the boundary cannot drift again.
    // Test fixtures under test/ are intentionally out of scope; they build their own rows.
    files: ['src/**/*.ts'],
    ignores: ['src/database/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['drizzle-orm', 'drizzle-orm/*'],
              message:
                'Drizzle is only used in src/database/repositories/. Inject a repository instead.',
            },
            {
              group: ['**/database/schema', '**/database/schema.ts'],
              message:
                'Do not build queries outside src/database/repositories/. Inject a repository.',
            },
          ],
        },
      ],
    },
  },
);
