// @ts-check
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
  {
    // Over the limit until it is split in Stage 6.1.
    files: ['app/components/games/TypingDojo.vue'],
    rules: { 'vue/max-lines-per-block': 'off' },
  },
  {
    ignores: ['.wrangler/**', 'playwright-report/**', 'test-results/**'],
  },
)
