# Thai Alphabet (working name)

Learn to read and type the Thai alphabet: a lesson path, games and a Kedmanee typing trainer.
Built with Nuxt 4, Vue 3 (Composition API), TypeScript, Pinia, @nuxtjs/i18n and SCSS. No UI library.
Version 1 is a static site with no server and no accounts, hosted on Cloudflare (see [DEPLOY.md](DEPLOY.md)).

The product, functional, technical, non-functional and design specs live in the "Thai Alphabet Games — Product Specification" doc.

## Build stages

| Stage | Contents | Status |
| --- | --- | --- |
| 1. Foundation | Project setup, SCSS tokens, layout, content data, tone rules, grading, Kedmanee mapping, Thai text handling, audio | Done |
| 2. Shared components and explorers | Cards, quiz options, keyboard, Letter and Vowel Explorers, home game cards | Done |
| 3. Games | All eight games, freestyle pages, settings | Done |
| 3.1 UX fixes | Start card in every game, remembered options, explorer arrows, Thai voice help, phone layout | Done |
| 3.2 Fit on one screen | Game bar with Quit, play mode, menu header, shorter cards, swipe, games sized to the screen | Done |
| 3.3 Explorer and game polish | Filters kept across letters, x of N, back link, any-key Next, hear the answer, docked keyboard, Letter Rain lives and combo | Done |
| 3.4 Fits an iPhone SE | Shorter cards, chants with 🔊 and highlights, scores and icon buttons in the game bar, keystroke highlighting | Done |
| 3.5 Difficulty levels | Easy–Expert in seven games, bests per level, one-line feedback, chants with Paiboon+, Letter Rain timed in seconds | Done |
| 3.6 Typing help and Nuxt 4.7 | Nuxt 4.7 on Nitro v3, Typing Dojo help levels and lesson drop-down, finger guide, key names for your keyboard, bests split by keyboard/tapping, feedback and answer-list fixes | Done |
| 3.7 Keyboard realism | Round lesson fix, next key in its finger's colour, the other hand's Shift, real key proportions on wide keyboards | Done |
| 4. Lesson path | Keyboard basics, lessons with warm-ups, set practice, grades and recommendations, placement check, Practise my weakest, mastery and spaced review, home hero | Done |
| 4.1 Lesson fixes | Learned-only review, typing kept separate, placement checks class, auto-advance, Continue in results, bar shows set and lesson, highlighted next step, keyboard shortcuts, theme setting, full-width text | Done |
| 4.2 Bars and sound | One shared game bar (title left, progress beside it), placement check full screen with set and question, Next up on the home page, keep speakers awake, spoken names for every key | Done |
| 4.3 Pause and speech | Game bar centred at every size, Next up on its own row, Typing Dojo says keys or words as marked (sentences word by word, Hear the whole sentence), pause for the timed games (Esc, hidden tab, 2 minutes idle), speed counts typing time only | Done |
| 4.3.1 Vowel names respelled | Device voices read vowel names as สะหระ (sà-rà), not สระ (sà, "pool") | Done |
| 5.1 Static site on Cloudflare | pnpm; a static build with a page file for every browser-only route and real 404s; Cloudflare's `_headers` written at build time (CSP from the inline-script hashes, noindex unless on a real domain); `wrangler.jsonc` for Workers Builds; Playwright and GitHub Actions; the working name "Thai Alphabet" | Done |
| 5.1.1 Up to date | Nuxt 4.7.1, Vue 3.5.47, @nuxtjs/i18n 10.8.0, vue-router 5.6.1, @nuxt/devtools 4.3.0, TypeScript 6.0.3; versions checked with `pnpm outdated` at the start of every stage | Done |
| 5.1.2 Keyboard basics and clean output | Bumps on F and J on every keyboard; Find the bumps marks both keys; A colour for each finger fills the home row and shows both hands; ◌ under lone Thai marks in text; no build warnings; WebKit end-to-end fixes; full deploy guide | Done |
| 5.2 AI voice clips | Generation script (Google Cloud Chirp 3 HD), voice audition, clip review page for the Thai friend; Worker renamed `thai-alphabet-games` | Done |
| 5.2.1 Clearer review page, sara for AI voices | The first voice in the audition starts open; the empty clip list says the clips come once a voice is chosen. The AI clips read vowel names as สระอา (Chirp 3 HD read สะหระ as sà-hà-rà); `pnpm voices try` compares spellings | Done |
| 5.3 Progress file | Save and load (combine, then Undo), Send to myself, backup file, save card, Safari reminders, persistent storage; last saved on the home page | Done |
| 5.3.1 Progress file fixes | Load and combine works after playing (the Undo copy); backup file updated after every lesson; id guard test (tests/unit/ids.test.ts); Lessons done counts only lessons that exist; a new sound stops the last (no overlapping clips) | Done |
| 5.3.2 Lesson practice | × on Lesson complete no longer leaves a Resume; Listening Quiz keys (any key starts, Space replays); lesson games mix letters (the new one first, then about half the time, never three in a row, weak ones more often); Find the key's support fades in three stages; set practice typing on your own; Typing Dojo sound: Auto, Full name, Sound only, Off; 44 sound-only clips | Done |
| 5.3.3 Voices and every word | Review split into Choose a voice (`/review/voices`) and Check every clip (`/review/clips`); clips for every word, syllable, example and chant; the space bar named (เว้นวรรค) in Guided help, Keyboard basics or after a pause; slide examples moved to `content/slides.ts` | Done |
| 5.3.4 Find the key, revised | Groups of 2–4 keys in syllable shapes; every key shown with its finger; help after a mistake shows the keyboard and the finger; adaptive fallback; a home-row note after a mistake; accuracy, not speed, in lessons and set practice | Done |
| 5.3.5 Sound on time, no finger teaching on phones | On your own says each name before its key, like the other stages; clips play through Web Audio, decoded in advance, and start at the voice (`pnpm voices trim`); no hands, finger colours or home-row note when typing on a phone, a two-thumbs tip instead | Done |
| 5.4 Installable and offline | Manifest and icons; a service worker that caches the whole site and updates at the next page change; Add to Home Screen card, button in Settings and on Safari's save cards, and the iPhone and iPad how-to; Get the newest version for a newer progress file | Done |
| 5.4.1 Install banner and Settings → App | The home page's install card becomes a slim banner below the hero, after the first lesson and not beside Safari's save card; Settings → App says when the app is installed (as the app, or in this browser) and how to install from Firefox and Safari on a Mac | Done |
| 5.4.2 Updates and install fixes | A reload or a fresh start switches to a waiting new version, and never by forcing a page load before it can take over; a tab that becomes the app window says so; the build refuses a workers.dev address naming another Worker | Done |
| 5.4.3 Audio latency test | `/review/latency` on the trial site: times clicks through the microphone to measure the delay a speaker adds (a car's Bluetooth, say) against the phone's own speaker | Done |
| 5.5 Privacy, terms, tips and analytics | Full privacy notice and terms with the owner's details (`content/owner.ts`); Support this app links once a Ko-fi page is set; Umami usage statistics once a website id is set, with an off switch in Settings that takes effect at once; a real-domain build stops without a postal address | Done |
| 5.5.2 Footer support button | The footer loses its note; Support this app becomes an outlined button under the links (never on lesson or game pages); About says why to support it | Done |
| 6.1 Accessibility and quality | axe on every kind of page and the states reached by playing, in light and dark; a manual checklist (`A11Y-CHECKLIST.md`); a pseudo-locale test at 320px and i18n lint; Typing Dojo split into composables; 95% line coverage of the logic, checked on every build; the offline test says why when the service worker fails to install | Done |
| 6.2 Performance, security and docs | Download budgets per page; Lighthouse CI (LCP, layout shift, SEO; blocking time as a warning); responsiveness while playing (key presses within 50 ms, answers within 200 ms, Letter Rain at 60 fps); layout shift fixed on the home page and the learning path, the set page's list prerendered; links fetch code on interaction, games load when needed; `pnpm audit` and the live Observatory grade in GitHub Actions; pages readable without JavaScript; unit topics in lesson order on two lines; Nitro v3 kept; handover docs | Done |
| 6.3 Tester trial | Tester guide, feedback and fixes on the workers.dev address | |
| 6.4 Public launch | Domain, domain email, indexing on, workers.dev off, sitemap submitted | |

## Requirements

- Node.js 22.22.3+, 24.15+ or 26+ (check with `node -v`); `.node-version` says 24, which Cloudflare's build uses too
- pnpm 12.29.0, the version in `package.json` (`npm install -g pnpm@12.29.0`; Node 25 and later no longer ship Corepack)
- Recommended: WSL Ubuntu on Windows, with the project inside the WSL file system (for example `~/projects`), not under `/mnt/c`

## Run it in VS Code (WSL)

1. Unzip inside WSL, not with Windows Explorer: files Explorer writes into the WSL file system can arrive filled with null bytes. Each stage's zip holds the project files directly, so unzip it into a new folder named after the stage:
   ```bash
   cd ~/projects
   unzip /mnt/c/Users/<your Windows user>/Downloads/thai-alphabet-games-stage-<n>.zip -d thai-alphabet-games-stage-<n>
   cd thai-alphabet-games-stage-<n> && code .
   ```
   VS Code opens connected to WSL (install the WSL extension if it asks). `sudo apt install unzip` if `unzip` is missing. If the folder already exists, delete it first. To carry the Git history over from the previous stage, see DEPLOY.md.
2. Install the recommended extensions when VS Code asks (WSL, Vue - Official, ESLint, i18n Ally, Vitest, Playwright).
3. Install dependencies:
   ```bash
   pnpm install
   ```
   This also runs `nuxt prepare`, which generates the types in `.nuxt/`. pnpm runs install scripts only for the packages approved in `pnpm-workspace.yaml`.
4. Start the dev server:
   ```bash
   pnpm dev
   ```
   Open http://localhost:3000.

To try the dev server on your phone, start it with `pnpm dev --host` and turn on WSL's mirrored networking (`networkingMode=mirrored` under `[wsl2]` in `%UserProfile%\.wslconfig`, then `wsl --shutdown`), so the phone can reach it on your network.

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Dev server with hot reload at http://localhost:3000 |
| `pnpm generate` | Static build into `.output/public`, with Cloudflare's `_headers` |
| `pnpm preview` | Serves the built site at http://localhost:8787 the way Cloudflare does (`wrangler dev`) |
| `pnpm typecheck` | TypeScript check of the whole project (vue-tsc) |
| `pnpm lint` | ESLint |
| `pnpm test` | Unit and component tests (Vitest) |
| `pnpm coverage` | The same tests, measuring which lines they run; fails if the logic falls below 95% (report: `coverage/index.html`) |
| `pnpm check` | Typecheck, lint, and the tests with coverage together |
| `pnpm e2e` | End-to-end tests (Playwright) against the built site; run `pnpm generate` first |
| `pnpm lighthouse` | Builds as for the real domain, then runs Lighthouse CI on one page of each kind (reports in `.lighthouseci/`); run `pnpm generate` afterwards before `pnpm e2e` |
| `pnpm ci:build` | What Workers Builds runs: `check`, then `generate` |
| `pnpm voices …` | Makes the AI voice clips with Google Cloud (`list`, `audition`, `generate`, `try`, `trim`; needs ffmpeg): DEPLOY.md → Voice clips |

The end-to-end tests need Playwright's browsers: `pnpm exec playwright install --with-deps` once, and again after Playwright updates (it asks for your WSL password to install system libraries). `pnpm lighthouse` needs Chrome or Chromium installed; set `CHROME_PATH` if Lighthouse can't find it.

## Tests

`pnpm check` and `pnpm e2e` between them run every test in the project.

| Kind | Tool | What it covers | Why this tool |
| --- | --- | --- | --- |
| Static checks | vue-tsc (`nuxt typecheck`), ESLint with @intlify/eslint-plugin-vue-i18n | Type errors in every `.ts` and `.vue` file; code rules (including the 300-line script limit); no English written into a template, and no translation key that doesn't exist | Catch whole classes of mistakes without running anything |
| Unit (`tests/unit`) | Vitest, Node | Pure logic: tone rules, grading, mastery, curriculum, Kedmanee mapping, typing plans and stages, question mixing, speech text and sounds, message rules, build headers; the progress file (format, checks, combining); the voice-clip plan, and that every clip matches the app's current text; the service worker's file list and versions | No browser needed, so hundreds of tests run in seconds |
| Component (`tests/components`) | Vitest + @nuxt/test-utils + @vue/test-utils, happy-dom | Each game, card, the keyboard, the save card, Settings → Progress file, the clip review list and Add to Home Screen and Settings → App in each kind of browser, mounted in a real Nuxt app with a simulated page | Tests behaviour (clicks, keys, what is shown) quickly, without a real browser |
| End-to-end (`tests/e2e`) | Playwright: Chromium, Firefox, WebKit, iPhone SE (WebKit) | The built site as Cloudflare serves it (`wrangler dev`): every page type by its own address (the clip review page included) and after a refresh, 404s, headers, the Content-Security-Policy; a progress file saved in one browser and loaded in another; the site offline after one visit (Chromium), the manifest and icons | Only real browser engines run the real build, routing, headers and security policy; WebKit stands in for Safari |
| Accessibility (`tests/e2e/a11y.spec.ts`) | Playwright + axe-core | WCAG 2.2 A and AA rules on every kind of page in light and dark, every game mid-round and answered, the pause menu and quit confirmation, every step of a lesson, and the iPhone install steps (Chromium and iPhone SE) | axe finds what a program can see; `A11Y-CHECKLIST.md` lists the checks by hand |
| Translation-ready (`tests/e2e/pseudo-locale.spec.ts`) | Playwright | Every message served accented and 40% longer: no English left on any page, nothing cut off or scrolling sideways at 320px (Chromium) | Shows text that wouldn't translate, and layouts too tight for longer languages, before there's a second language |
| Download budgets (`tests/e2e/budgets.spec.ts`) | Playwright | Every script, stylesheet and font each kind of page fetches, gzipped: JavaScript 180 KB, CSS 25 KB, fonts 140 KB at most; the sizes are attached to the report | Catches a page growing, from what a browser actually downloads |
| Responsiveness (`tests/e2e/responsiveness.spec.ts`) | Playwright, Event Timing, CPU slowed 4× | Key presses in Typing Dojo and Letter Rain on screen within 50 ms, quiz answers within 200 ms, Letter Rain at 60 fps. Runs as the `timing` project, alone after every other test (skipped in a run where another test failed) | INP is made of these interactions; a lab can't measure real visitors' INP |
| Layout and no-JavaScript (`lessons.spec.ts`, `no-javascript.spec.ts`) | Playwright | The learning path doesn't move while loading (first visit and returning learner, scripts slowed); unit topics fit at 320px; explorer and info pages read with JavaScript off | Layout shift and prerendered content only show in a real browser |
| Lighthouse (`lighthouserc.cjs`, GitHub Actions) | Lighthouse CI, mobile profile | One page of each kind, built as for the real domain: LCP under 2.0 s, layout shift under 0.05, SEO 100 on indexable pages; Total Blocking Time shown as a warning above 200 ms | The spec's speed and SEO targets, measured the way Google does |
| Security (GitHub Actions) | `pnpm audit`, the HTTP Observatory | No dependency with a high or critical advisory, on every push; the live site's Observatory grade (A+), weekly and by hand | The audit changes as advisories appear; the grade depends on Cloudflare as well as the build |

Coverage counts the lines the unit and component tests run. The logic (`shared/utils`, `app/utils`, `content`,
`app/stores`) must stay at 95% or more, and `pnpm check` fails below it. Composables and components are reported
but not gated: much of them is wiring to the browser, which the end-to-end tests cover.

### What runs where

| When | Where | What |
| --- | --- | --- |
| Every deploy | Cloudflare Workers Builds (`pnpm ci:build`) | Typecheck, lint, unit and component tests with coverage, then the build. Any failure stops the deploy. |
| Every push | GitHub Actions (`.github/workflows/e2e.yml`) | End-to-end tests in all four browsers; `pnpm audit`; Lighthouse CI. Each is its own job, with its report kept 14 days. These don't stop a deploy: check the Actions tab after pushing. |
| Mondays, and by hand | GitHub Actions (`.github/workflows/observatory.yml`) | The live site's HTTP Observatory grade. The address is the repository variable `SITE_HOST` (the trial address until it's set). |
| Before launch, and after a change to how a page or game works | You | `A11Y-CHECKLIST.md` |

## Handover

Everything needed to carry on is in the repository and the spec doc:

- **Decisions and requirements:** the spec doc (Product, Functional, Technical, Non-functional, Design tabs). Code comments say why where the code alone can't, with the stage that made the change.
- **Running and changing it:** this README (setup, scripts, tests, layout) and `DEPLOY.md` (GitHub, Cloudflare, voice clips, launch).
- **Who runs it:** `content/owner.ts` (name, contact, address, Ko-fi, analytics region, when the notices changed).
- **Secrets:** only `GOOGLE_TTS_API_KEY` in `.env`, for `pnpm voices` on your own machine. Nothing else needs one; the build and the site have none.
- **Accounts:** GitHub (the repository and Actions), Cloudflare (the Worker, Workers Builds and its variables, later the domain and email routing), Umami (statistics), Google Cloud (the voice), Ko-fi (tips).
- **Updating dependencies:** `pnpm outdated`, then releases at least a day old (`pnpm-workspace.yaml` enforces it). Nitro is a pinned release candidate (v3, kept in Stage 6.2), updated deliberately. One override in `pnpm-workspace.yaml` (tar 8 for node-pre-gyp) can go once node-pre-gyp moves to tar 8.

## Project layout

```text
app/                 Nuxt app (pages, components, composables, layouts, utils, SCSS)
  assets/scss/       main.scss (global), _tokens.scss, _mixins.scss, _a11y.scss, _games.scss
shared/              Types and pure functions (tone rules, grading, mastery, site indexing)
content/             Language-neutral content: letters, vowels, words, curriculum, audio settings
i18n/locales/en/     All English text: ui.json (interface), content.json (meanings, concepts)
modules/static-host/ Writes Cloudflare's _headers and the service worker (sw.js, from worker.js) at build time;
                     leaves the voice audition out of a public build
scripts/voices/      pnpm voices: makes the AI voice clips with Google Cloud Text-to-Speech
public/              Static files: favicon, robots.txt, manifest.webmanifest, apple-touch-icon.png, icons/,
                     audio/ (voice clips), voice-review/ (the voice audition)
tests/unit/          Vitest unit tests (pure logic)
tests/components/    Vitest component tests (Nuxt environment, happy-dom), including every game
tests/e2e/           Playwright tests against the built site (a11y.spec.ts: axe; pseudo-locale.spec.ts)
A11Y-CHECKLIST.md    The accessibility checks done by hand
wrangler.jsonc       The Cloudflare Worker (static assets only)
```

## The site's name

"Thai Alphabet" is a working name. In the app it is one message, `site.name` in `i18n/locales/en/ui.json`; every other message that mentions it links to it. Installing uses it too: `name` and `short_name` in `public/manifest.webmanifest` and `apple-mobile-web-app-title` in `nuxt.config.ts` (the name under the home-screen icon). The install card's wording in `ui.json` (`install.*`) names it as well.

Who runs the site lives in `content/owner.ts`: name, email, postal address, Ko-fi page, the analytics region and the date the privacy notice and terms last changed. /privacy, /terms, /about, the footer and Settings all read it. The notices' wording is in `ui.json` (`privacy.*`, `terms.*`).

The app icon is an orange ก on the dark green tile. The letter is drawn as an outline (Loma Bold's glyph), so the icon looks the same on devices without a Thai font. `public/favicon.svg` and `public/icons/icon.svg` and `icon-maskable.svg` are the sources. The PNGs were made from them with `rsvg-convert` (`sudo apt install librsvg2-bin`):

```bash
rsvg-convert -w 192 -h 192 public/icons/icon.svg -o public/icons/icon-192.png
rsvg-convert -w 512 -h 512 public/icons/icon.svg -o public/icons/icon-512.png
rsvg-convert -w 512 -h 512 public/icons/icon-maskable.svg -o public/icons/icon-maskable-512.png
rsvg-convert -w 180 -h 180 public/icons/icon-maskable.svg -o public/apple-touch-icon.png
```

## Letter sounds

Every letter name and sound, vowel and key name, and every word, syllable, example and chant has an AI voice clip in `public/audio/<id>.mp3`, made by `pnpm voices generate` (DEPLOY.md → Voice clips) and listed with its voice in `content/recorded.json`. The app plays them through Web Audio, decoded in advance for typing, so a name sounds as its key comes up (`app/utils/clipPlayer.ts`). Anything without a clip (a learner's own sentence, and everything until the clips are made) uses the device's own Thai voice. The text comes from `spokenText` in `content/audio.ts`, which spells some names differently for the two (vowel names are สะหระ อา for device voices and สระอา for the clips). If a clip is misread, compare spellings with `pnpm voices try`, add the one that works to `respellings`, then regenerate the clip.

The Thai friend who checks the clips uses two pages on the trial site: `/review/voices` to choose a voice from the audition, then `/review/clips` to check every clip in it. Each takes an OK or Wrong mark and a note for each clip, and copies the notes into a message. They aren't linked anywhere, and a build for the real domain leaves them out.

`/review/latency` (also trial site only) measures how long sound takes to reach a speaker: it plays clicks and times them back through the microphone, first on the phone's own speaker, then on the one being tested (a car's Bluetooth, say). The microphone's sound never leaves the page.

Every word, syllable, example and chant the app says has a clip too, one per distinct Thai text (`phrase-<hash>`, `content/phrases.ts`); `content/clips.ts` lists every clip. The Thai examples on lesson slides live in `content/slides.ts`, with their English notes in i18n.

## Adding a language later

1. Copy `i18n/locales/en/` to a new folder, for example `i18n/locales/es/`, and translate the JSON files.
2. Add the locale to `i18n.locales` in `nuxt.config.ts`.

No code changes are needed: every user-facing string is in those files. The lint rules keep it that way, and the
pseudo-locale test checks that every page still fits when the words are 40% longer.
