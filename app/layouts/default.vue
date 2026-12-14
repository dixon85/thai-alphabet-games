<script setup lang="ts">
import { owner } from '#content/owner'

const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const header = ref<HTMLElement | null>(null)
const menuButton = ref<HTMLButtonElement | null>(null)
useHeaderHeight(header)

// While a game board is showing, the header and breadcrumbs step aside so the game fits on one screen.
const playing = usePlaying()

// Narrow screens: one row with a menu button. Open/close, and close on navigation, Escape or a click outside.
const menuOpen = ref(false)
const menuId = useId()
function closeMenu(returnFocus = false) {
  if (!menuOpen.value) return
  menuOpen.value = false
  if (returnFocus) menuButton.value?.focus()
}
watch(() => route.fullPath, () => closeMenu())

// The header slides away while scrolling down and comes back on the way up.
const tucked = ref(false)
let lastY = 0
function onScroll() {
  const y = window.scrollY
  const el = header.value
  if (Math.abs(y - lastY) < 6) return
  const down = y > lastY
  lastY = y
  // Stay put while the menu is open or a keyboard user is tabbing through the header.
  if (menuOpen.value || el?.querySelector(':focus-visible')) {
    tucked.value = false
    return
  }
  tucked.value = down && y > (el?.offsetHeight ?? 0)
}
function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && menuOpen.value) closeMenu(true)
}
function onPointerDown(e: PointerEvent) {
  if (menuOpen.value && header.value && !header.value.contains(e.target as Node)) closeMenu()
}
onMounted(() => {
  lastY = window.scrollY
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('pointerdown', onPointerDown)
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('pointerdown', onPointerDown)
})

// Only pages that exist are linked; games and lessons join the nav in later stages.
const mainNav = [
  { key: 'nav.lessons', to: '/lessons' },
  { key: 'nav.games', to: '/games' },
  { key: 'nav.letters', to: '/explore/letters' },
  { key: 'nav.vowels', to: '/explore/vowels' },
  { key: 'nav.settings', to: '/settings' },
]
// The tip link never appears inside a lesson, set practice, results or a game (Stage 5.5).
const inLessonOrGame = computed(() => /\/(lessons|games)\/./.test(route.path))
// The shortcuts list: ? on any page, or the footer button (offered where a keyboard is likely). Its code loads
// when it's first opened.
const shortcutsHelp = useShortcutsHelp()
// Report a problem (Stage 6.5), trial builds only. A game or lesson bar carries its own button instead.
const feedbackOn = useFeedbackOn()
const feedbackOpen = useFeedbackOpen()
const feedbackBars = useFeedbackBars()
useShortcuts({ help: () => void (shortcutsHelp.value = true) })
const footerNav = [
  { key: 'nav.about', to: '/about' },
  { key: 'nav.settings', to: '/settings' },
  { key: 'nav.privacy', to: '/privacy' },
  { key: 'nav.terms', to: '/terms' },
  { key: 'nav.accessibility', to: '/accessibility' },
  { key: 'voiceHelp.crumb', to: '/help/thai-voice' },
  // The introduction, from anywhere (Stage 6.4): it's on the path too, but a learner past it may want it again.
  { key: 'nav.howThaiWorks', to: '/lessons/intro/how-thai-works' },
]
</script>

<template>
  <div class="layout">
    <a class="skip-link" href="#main">{{ t('a11y.skipToContent') }}</a>

    <header v-show="!playing" ref="header" class="site-header" :class="{ 'site-header--tucked': tucked }" @focusin="tucked = false">
      <div class="container site-header__inner">
        <NuxtLink :to="localePath('/')" class="brand">
          <ThaiText class="brand__glyphs" aria-hidden="true">กขค</ThaiText>
          <span class="brand__name">{{ t('site.name') }}</span>
        </NuxtLink>
        <nav class="main-nav" :aria-label="t('a11y.mainNav')">
          <button
            ref="menuButton"
            type="button"
            class="main-nav__toggle"
            :aria-expanded="menuOpen"
            :aria-controls="menuId"
            @click="menuOpen = !menuOpen"
          >
            <span class="main-nav__icon" aria-hidden="true">{{ menuOpen ? '✕' : '☰' }}</span>
            <span class="visually-hidden">{{ t('nav.menu') }}</span>
          </button>
          <ul :id="menuId" class="nav-list main-nav__list" :class="{ 'main-nav__list--open': menuOpen }">
            <li v-for="item in mainNav" :key="item.to">
              <NuxtLink :to="localePath(item.to)">{{ t(item.key) }}</NuxtLink>
            </li>
          </ul>
        </nav>
      </div>
    </header>

    <AppBreadcrumbs v-show="!playing" :class="{ 'breadcrumbs--wide-only': route.meta.breadcrumbsWideOnly }" />

    <main id="main" class="container site-main" :class="{ 'site-main--playing': playing }" tabindex="-1">
      <slot />
    </main>

    <footer v-show="!playing" class="site-footer">
      <div class="container">
        <nav :aria-label="t('a11y.footerNav')">
          <ul class="nav-list">
            <li v-for="item in footerNav" :key="item.to">
              <NuxtLink :to="localePath(item.to)">{{ t(item.key) }}</NuxtLink>
            </li>
            <KeysOnly as="li">
              <button type="button" class="site-footer__keys-button" @click="shortcutsHelp = true">{{ t('shortcuts.heading') }}</button>
            </KeysOnly>
          </ul>
        </nav>
        <!-- A modest button for adults, under the links; never on lesson or game pages (Stage 5.5.2). -->
        <p v-if="owner.koFi && !inLessonOrGame" class="site-footer__support">
          <SupportLink variant="button" />
        </p>
      </div>
    </footer>
    <LazyShortcutsHelp v-if="shortcutsHelp" />
    <FeedbackButton v-if="feedbackOn && !playing && feedbackBars === 0" />
    <LazyFeedbackDialog v-if="feedbackOpen" />
  </div>
</template>

<style scoped lang="scss">
.layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.site-header {
  position: sticky;
  top: 0;
  z-index: 10;
  background: var(--surface);
  border-bottom: 1px solid var(--line);
  transition: transform 0.2s ease;

  &--tucked {
    transform: translateY(-100%);
  }

  &__inner {
    position: relative;
    display: flex;
    flex-wrap: nowrap;
    align-items: center;
    justify-content: space-between;
    gap: $space-3;
    padding-block: $space-2;
  }
}

@media (prefers-reduced-motion: reduce) {
  .site-header {
    transition: none;
  }
}

:global(:root[data-motion='reduce'] .site-header) {
  transition: none;
}

// Explorer detail pages show "← All letters" instead of the trail on narrower screens (the trail's
// structured data stays in the page).
:deep(.breadcrumbs--wide-only) {
  @include below(1000px) {
    display: none;
  }
}

// Up to 720px the links live behind the menu button.
$menu-below: 720px;

.main-nav {
  &__toggle {
    display: none;
    place-items: center;
    width: 44px;
    height: 44px;
    border: 2px solid currentColor;
    border-radius: $radius-control;
    background: var(--surface);
    color: var(--ink);
    font-size: $text-lg;
    cursor: pointer;
  }

  @include below($menu-below) {
    &__toggle {
      display: grid;
    }

    // Doubled class: beats the shared .nav-list display rule further down the file.
    &__list.nav-list {
      display: none;
      position: absolute;
      top: 100%;
      right: 0;
      left: 0;
      flex-direction: column;
      gap: 0;
      padding: $space-2 $space-4 $space-3;
      border-bottom: 1px solid var(--line);
      background: var(--surface);
      box-shadow: 0 8px 16px rgb(0 0 0 / 8%);

      &.main-nav__list--open {
        display: flex;
      }

      a {
        width: 100%;
        font-size: $text-lg;
      }
    }
  }
}

.brand {
  display: inline-flex;
  align-items: baseline;
  gap: $space-2;
  color: var(--ink);
  text-decoration: none;
  min-height: 44px;
  align-content: center;

  &__glyphs {
    font-size: $text-xl;
    font-weight: 700;
    color: var(--accent);
  }

  &__name {
    font-family: $font-display;
    font-size: clamp(1rem, 4.2vw, #{$text-lg});
    font-weight: 800;
    white-space: nowrap;
  }
}

.nav-list {
  display: flex;
  flex-wrap: wrap;
  gap: $space-2 $space-4;
  margin: 0;
  padding: 0;
  list-style: none;

  a {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    font-weight: 600;
  }
}

.site-main {
  flex: 1;
  // --dock-h: room for an on-screen keyboard fixed to the bottom of a phone screen during a game. The
  // footer is hidden then, so only a small gap is kept above the keyboard (--dock-gap), not the usual 48px,
  // which would make the page scroll when the game already fits.
  padding-block: $space-5 calc(var(--dock-gap, #{$space-7}) + var(--dock-h, 0px));

  &:focus {
    outline: none;
  }
}

// While a game or lesson plays, the header and breadcrumbs are hidden, so the box starts near the top of the
// screen without having to scroll there (every step fits an iPhone SE in Safari, 375 × 548).
.site-main--playing {
  padding-top: $space-2;
  // The footer is hidden too, so no room is kept under the game but a small gap (and the docked keyboard's
  // height): the usual 48px made Memory and Letter Rain scroll by 15–21px on an iPhone SE (Stage 6.4).
  padding-bottom: calc(var(--dock-gap, #{$space-2}) + var(--dock-h, 0px));
}

.site-footer {
  border-top: 1px solid var(--line);
  background: var(--surface);
  padding-block: $space-5;
  font-size: $text-sm;

  &__support {
    margin: $space-4 0 0;
  }

  // Shown where a keyboard is likely (KeysOnly); a link's look, as it sits among links.
  &__keys-button {
    min-height: 44px;
    padding: 0;
    border: 0;
    background: none;
    color: var(--accent);
    font: inherit;
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 0.2em;
    cursor: pointer;

    &:hover {
      text-decoration-thickness: 2px;
    }
  }
}
</style>
