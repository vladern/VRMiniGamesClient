import eslint from '@eslint/js';
import boundaries from 'eslint-plugin-boundaries';
import tseslint from 'typescript-eslint';

/** Same page section as the importing file. */
const sameSection = {
  page: '{{ from.element.captured.page }}',
  section: '{{ from.element.captured.section }}',
};
const section = (...types) => ({ element: { type: types, captured: sameSection } });
const shared = (...types) => ({ element: { type: types } });
const allow = (from, ...to) => ({ from: { element: { type: from } }, allow: { to } });

const SHARED_CORE = ['shared-domain', 'shared-utils'];
/** What anything drawn on screen may use from `src/shared`; never its infrastructure. */
const SHARED_FOR_UI = [...SHARED_CORE, 'shared-application', 'shared-di'];

const TYPE_DECLARATIONS = ['TSInterfaceDeclaration', 'TSTypeAliasDeclaration'];
/** One thing per file: markup, styles, types, functions and classes don't share one. */
const ONE_THING_PER_FILE = [
  {
    selector: "Decorator > CallExpression[callee.name='Component'] > ObjectExpression > Property[key.name=/^(template|styles)$/]",
    message: 'Put the markup in a .component.html file and the styles in a .component.scss file.',
  },
  {
    selector:
      'Program:has(ClassDeclaration) > FunctionDeclaration, Program:has(ClassDeclaration) > ExportNamedDeclaration > FunctionDeclaration',
    message: 'Put functions in their own file, not next to a class.',
  },
];
const TYPES_APART = TYPE_DECLARATIONS.map((type) => ({
  selector: `Program > ${type}, Program > ExportNamedDeclaration > ${type}`,
  message: 'Put types in a .types.ts file, or in the port they belong to.',
}));

export default tseslint.config(
  { ignores: ['dist/**', 'coverage/**', 'node_modules/**', '.angular/**', 'public/**'] },
  {
    files: ['src/**/*.ts'],
    extends: [eslint.configs.recommended, ...tseslint.configs.recommended],
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  {
    // A-Frame and three.js come from a global script without types.
    files: ['src/components/**/*.ts', 'src/**/*.spec.ts'],
    rules: { '@typescript-eslint/no-explicit-any': 'off' },
  },
  {
    // Specs wire real adapters to the code under test, so layer rules don't apply to them.
    files: ['src/**/*.ts'],
    ignores: ['src/**/*.spec.ts'],
    plugins: { boundaries },
    settings: {
      'import/resolver': { typescript: { alwaysTryTypes: true, project: './tsconfig.json' } },
      'boundaries/elements': [
        { type: 'router', pattern: 'src/app/**' },
        { type: 'environment', pattern: 'src/environments/**' },
        { type: 'layout', pattern: 'src/layout/**' },
        ...['domain', 'application', 'infrastructure', 'ui'].map((layer) => ({
          type: `section-${layer}`,
          pattern: `src/components/pages/*/*/${layer}/**`,
          capture: ['page', 'section'],
        })),
        { type: 'shared-component', pattern: 'src/components/shared/**' },
        ...['domain', 'application', 'infrastructure', 'di', 'utils'].map((layer) => ({
          type: `shared-${layer}`,
          pattern: `src/shared/${layer}/**`,
        })),
      ],
      'boundaries/files': [
        { pattern: ['src/app/composition-root.ts', 'src/components/pages/*/*/ui/composition-root.ts'], category: 'composition-root' },
      ],
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          checkAllOrigins: false,
          policies: [
            allow('router', shared('router', 'layout', 'section-ui')),
            allow('layout', shared('layout', 'shared-component', ...SHARED_FOR_UI)),
            allow('section-domain', section('section-domain'), shared(...SHARED_CORE)),
            allow('section-application', section('section-application', 'section-domain'), shared(...SHARED_CORE, 'shared-application')),
            allow('section-infrastructure', section('section-infrastructure', 'section-domain'), shared(...SHARED_CORE)),
            allow('section-ui', section('section-ui', 'section-application', 'section-domain'), shared('shared-component', ...SHARED_FOR_UI)),
            allow('shared-component', shared('shared-component', ...SHARED_FOR_UI)),
            allow('shared-domain', shared(...SHARED_CORE)),
            allow('shared-application', shared('shared-application', ...SHARED_CORE)),
            allow('shared-infrastructure', shared('shared-infrastructure', ...SHARED_CORE)),
            allow('shared-di', shared(...SHARED_CORE)),
            allow('shared-utils', shared('shared-utils')),
            // Composition roots are the only files that join use cases with their adapters.
            {
              from: { element: { type: 'router' }, file: { categories: 'composition-root' } },
              allow: { to: shared('environment', 'shared-infrastructure', ...SHARED_FOR_UI) },
            },
            {
              from: { element: { type: 'section-ui' }, file: { categories: 'composition-root' } },
              allow: { to: [section('section-infrastructure'), shared('shared-infrastructure')] },
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/**/domain/**/*.ts', 'src/**/application/**/*.ts'],
    ignores: ['src/**/*.spec.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['@angular/*', 'rxjs', 'rxjs/*'], message: 'Keep domain and application framework-agnostic.' }] },
      ],
      'no-restricted-globals': [
        'error',
        ...['window', 'document', 'localStorage', 'fetch', 'BroadcastChannel', 'RTCPeerConnection', 'AudioContext'].map((name) => ({
          name,
          message: 'Reach the browser through a port.',
        })),
      ],
    },
  },
  {
    files: ['src/**/*.ts'],
    ignores: ['src/**/*.spec.ts'],
    rules: {
      'max-classes-per-file': ['error', 1],
      'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }],
      'no-restricted-syntax': ['error', ...ONE_THING_PER_FILE, ...TYPES_APART],
    },
  },
  {
    files: ['src/**/*.types.ts', 'src/**/*.port.ts'],
    rules: { 'no-restricted-syntax': ['error', ...ONE_THING_PER_FILE] },
  }
);
