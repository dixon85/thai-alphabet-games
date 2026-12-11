// @ts-check
import vueI18n from '@intlify/eslint-plugin-vue-i18n'
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(
  {
    rules: {
      'vue/multi-word-component-names': 'off',
      '@typescript-eslint/no-explicit-any': 'error',
      // A component's code (not its styles or template) stays under about 300 lines; anything beyond that moves
      // into composables or utilities with their own tests (Non-functional spec → Maintainability).
      'vue/max-lines-per-block': ['error', { script: 300 }],
    },
  },
  // Translations (Non-functional spec → Internationalisation): no English written into a template, and every
  // key used exists in the English messages. Text with no Latin letters (symbols, emoji, numbers, sample Thai) is
  // the same in every language, so it may be written in place. Unused keys aren't checked: many keys are built
  // at run time (`content.class.${cls}`), which the rule can't follow.
  ...vueI18n.configs['flat/base'],
  {
    files: ['app/**/*.vue'],
    rules: {
      '@intlify/vue-i18n/no-raw-text': ['error', { ignorePattern: '^[^A-Za-z]*$' }],
      '@intlify/vue-i18n/no-missing-keys': 'error',
    },
    settings: {
      'vue-i18n': { localeDir: './i18n/locales/en/*.json', messageSyntaxVersion: '^11.0.0' },
    },
  },
  {
    ignores: ['.wrangler/**', 'playwright-report/**', 'test-results/**'],
  },
)
