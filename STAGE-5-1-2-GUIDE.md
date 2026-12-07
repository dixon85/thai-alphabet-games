# Stage 5.1.2: run and review

## Unzip

The zip holds the project files directly (no folder inside), so unzip it into a new folder named after the stage.
Do it inside WSL, not with Windows Explorer.

```bash
cd ~/projects
unzip /mnt/c/Users/<your Windows user>/Downloads/thai-alphabet-games-stage-5-1-2.zip -d thai-alphabet-games-stage-5-1-2
cd thai-alphabet-games-stage-5-1-2
mv ../thai-alphabet-games-stage-5-1-1/.git .   # only if you've already made a Git repository (DEPLOY.md, step 3)
pnpm install
pnpm dev
```

If `thai-alphabet-games-stage-5-1-2` already exists, delete it first (`rm -rf thai-alphabet-games-stage-5-1-2`).

Checks:

```bash
pnpm check                 # type check, lint, 256 unit and component tests
pnpm generate              # should print no warnings
pnpm e2e                   # 60 browser tests (15 checks × Chromium, Firefox, WebKit, iPhone SE), 4 browsers at a time
```

## What to try

- **Keyboard basics → Home position** (`/lessons/keyboard/home-position`):
  - *Find the bumps*: both ด (F) and ◌่ (J) are marked, with both index fingers on the hands. The text reads
    "ด and ◌่" and "ฟ ห ก ด and ◌่ า ส ว", with the mark on its dotted circle and a space after "and".
  - *A colour for each finger*: the eight home-row keys are filled in their fingers' deeper colours, with normal
    borders, and both hands show every finger.
- **The bumps everywhere:** F and J have a small line near the bottom edge on every keyboard: the letter card's
  key map, Typing Dojo, Letter Rain and the lesson typing steps.
- `pnpm generate` and `pnpm dev` no longer print the `css.devSourcemap` caution or the plugin-timings report.

## What changed, and why

**The bumps are on every keyboard.** Every physical keyboard has them on F and J, so the picture should always
match the learner's own keyboard. A learner who only saw them in typing lessons wouldn't connect the two. They are a
short line near the bottom edge, in the key's text colour, and hidden from screen readers like the rest of the
keys' decoration.

**"and่" instead of "and ◌่".** A Thai tone mark is a combining character: written after a space, it attaches to
the space, so the space seems to vanish and the mark sits after "and". Written on the dotted circle ◌ (as the keys
show it), it stands alone. A unit test now fails if any English message has a Thai mark with nothing to sit on.

**The home-row slide** fills the eight keys instead of outlining them. An outline on four neighbouring keys would
overlap, as you expected, so the keyboard has a new "resting" style for this slide: the finger's deeper shade with
the normal border.

**The `css.devSourcemap` caution.** Nuxt 4.7.1 still hands Vite its CSS source-map choice as `css.devSourcemap`.
Vite 8.4 deprecated that option in favour of `dev.sourcemap.css`, so every build and dev start warned. It wasn't
our setting: it comes from Nuxt's own Vite configuration. A small hook in `nuxt.config.ts` moves the value to its
new place before Vite reads it (same behaviour, no warning). Remove it when a Nuxt release does the same.

**The plugin-timings report** (`[PLUGIN_TIMINGS] JavaScript callbacks ran for 3.8s…`) is turned off. Rolldown
prints it when JavaScript plugins take most of the build time. Here they are Nuxt's own resolve hooks and Vite's
Sass compile, which the project can't change, in a build of about 4 seconds, so there is nothing to act on.

**Not changed: `[DF0021] RPC function "devframes:service:open:open-in-editor" is already registered`** during
`pnpm dev`. It was already there before the upgrades. Nuxt DevTools and the Vue DevTools plugin it includes both
register the same "open in editor" action. It only affects the DevTools panel, which still works, and the fix
belongs in those packages, so I've left it rather than patch around it.

**The failed WebKit tests**, three causes:

1. *Launch timeouts (WebKit: lesson, placement check).* Playwright ran 12 browsers at once (its default is half
   your CPU threads). WebKit is the heaviest to start, and two launches timed out after 3 minutes under WSL. Local
   runs now use at most 4 browsers at a time; GitHub's runners keep Playwright's default of 2.
2. *"Frame load interrupted" (WebKit: refresh).* The test refreshed as soon as the page's load event fired. This
   app is still starting at that point: its translations (`/_i18n/…/messages.json`) are fetched afterwards.
   WebKit reports a reload that cuts that short as an interrupted load. Chromium and Firefox don't.
3. *"…messages.json due to access control checks" and NUXT_E1005 (iPhone SE: refresh).* The same cause. When the
   reload cancelled the translations request, WebKit reported it as an "access control" error. Nuxt then logged
   NUXT_E1005, its code for "error during app initialisation".

The tests now wait until the app has started (the page is drawn and nothing is still loading) before refreshing,
as a learner would. This was a test problem, not an app one: a learner who refreshes mid-load just gets the page
again.

I couldn't run WebKit here (its download is blocked in my workspace). Chromium passes all 15, so please run
`pnpm e2e` to confirm WebKit and iPhone SE.

## The tests

`pnpm check` and `pnpm e2e` between them run every test in the project. There are no others.

| Kind | Tool | What it covers | Why this tool |
| --- | --- | --- | --- |
| Static checks | vue-tsc (`nuxt typecheck`), ESLint | Type errors in every `.ts` and `.vue` file; code rules (including the 300-line script limit) | Catch whole classes of mistakes without running anything |
| Unit: 190 tests in 11 files | Vitest, in Node | Pure logic: tone rules, grading, mastery, curriculum, Kedmanee mapping, typing plans, spoken text, message rules, the build's security headers | No browser needed, so they run in seconds |
| Component: 66 tests in 5 files | Vitest + @nuxt/test-utils + @vue/test-utils, in happy-dom | Each game, card and the keyboard mounted inside a real Nuxt app with a simulated page: clicks, keys, what is shown | Fast behaviour tests without starting a browser |
| End-to-end: 15 checks × 4 | Playwright: Chromium, Firefox, WebKit, and an iPhone SE profile (WebKit) | The built site served the way Cloudflare serves it (`wrangler dev`): every kind of page by its own address and after a refresh, real 404s, the headers, and nothing blocked by the security policy | Only real browser engines run the real build, routing, headers and Content-Security-Policy. WebKit stands in for Safari on Mac, iPhone and iPad |

- `pnpm check` = static checks + every Vitest test (unit and component).
- `pnpm e2e` = every Playwright test. Run `pnpm generate` first.
- Workers Builds runs `pnpm check` before every deploy; GitHub Actions runs `pnpm e2e` on every push.
- Stage 6 adds accessibility checks (axe, inside Playwright), Lighthouse CI, a pseudo-locale test and coverage.

## Deploy

See `DEPLOY.md` (in the project folder, and sent separately). It now covers the whole process: Git and an SSH key
in WSL, the GitHub repository, carrying the history from stage to stage, the Cloudflare account and subdomain,
Workers Builds settings, checking the live site, rollbacks and troubleshooting, testers, and launch.

## Spec changes

| Tab | What changed |
|---|---|
| Functional | Keyboard basics: both bumps marked; the home row filled with both hands |
| Technical | Build settings (the Vite option move, the timings report off); a Static checks row in the testing table; how `pnpm check` and `pnpm e2e` divide the tests; coverage measured from Stage 6 |
| Design | KeyboardKedmanee: bumps on F and J on every keyboard, several marked keys, the resting style; FingerHands: one sentence when all eight fingers are shown |
