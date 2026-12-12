# Deploying Thai Alphabet

How the pieces fit:

```text
your PC (WSL)  ──git push──▶  GitHub  ──▶  Workers Builds (Cloudflare): type check, lint, unit tests,
                                 │          generate, deploy  ──▶  https://thai-alphabet-games.<you>.workers.dev
                                 └──────▶  GitHub Actions: end-to-end tests in Chromium, Firefox, WebKit;
                                           dependency audit; Lighthouse. Weekly: the live site's Observatory grade
```

Version 1 is a static site. Cloudflare serves it as a Worker with static assets only (no Worker code), so every
request is answered straight from a file. Static requests are free and unlimited, and nothing here costs money
until you buy a domain.

Cloudflare and GitHub change their screens from time to time, so a label may differ slightly from the one below.

---

## 1. Set up Git in WSL (once)

```bash
sudo apt update && sudo apt install -y git unzip
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
git config --global init.defaultBranch main
git config --global core.autocrlf input      # keep Linux line endings, even if a file was touched on Windows
```

For `user.email` you can use GitHub's private address (GitHub → **Settings → Emails → Keep my email addresses
private** shows it, ending `@users.noreply.github.com`), so your real address never appears in the history.

### Connect WSL to GitHub with an SSH key

```bash
ssh-keygen -t ed25519 -C "you@example.com"   # press Enter to accept the file name; a passphrase is optional
cat ~/.ssh/id_ed25519.pub                     # copy the whole line it prints
```

On GitHub: **Settings → SSH and GPG keys → New SSH key**, give it a title such as "WSL", paste the line, save.
Then check it works:

```bash
ssh -T git@github.com
# "Hi <username>! You've successfully authenticated…"  (answer "yes" the first time it asks about the host)
```

## 2. Create the GitHub repository

1. On github.com: **+ → New repository**.
2. Name: `thai-alphabet-games`. Visibility: **Private**.
3. Leave **Add a README**, **.gitignore** and **license** all off: the project already has its own files, and
   an extra first commit on GitHub would block your first push.
4. **Create repository**. Keep the page open: it shows the SSH address, `git@github.com:<you>/thai-alphabet-games.git`.

The end-to-end workflow (`.github/workflows/e2e.yml`) runs by itself on every push: the browser tests, the
dependency audit and Lighthouse, as three jobs side by side. It uses GitHub's own actions only, which the default
setting (**Settings → Actions → General → Allow all actions**) permits. Private repositories get a monthly
allowance of free Actions minutes on GitHub's free plan; a push uses about 15 minutes of it across the three jobs
(the browser tests' install and Lighthouse's three runs of each page take most). The Observatory workflow
(`.github/workflows/observatory.yml`) runs on Mondays and by hand, about a minute each time.

## 3. Put the project in the repository (first time)

From the stage folder you unzipped (see the stage's run guide):

```bash
cd ~/projects/thai-alphabet-games-stage-5-1-2
pnpm install
pnpm check                      # type check, lint and tests must pass, or Cloudflare's build will stop too
git init
git add .
git status                      # check: no node_modules, .nuxt, .output or .wrangler listed (.gitignore keeps them out)
git commit -m "Stage 5.1.2"
git remote add origin git@github.com:<you>/thai-alphabet-games.git
git push -u origin main
```

On GitHub, the **Actions** tab now shows **End-to-end tests** running.

### Each new stage after that

Every stage arrives as a new folder. Bring the history across by moving the `.git` folder from the previous
stage's folder into the new one; `git status` then shows exactly what the stage changed, deleted files included:

```bash
cd ~/projects/thai-alphabet-games-stage-<new>
mv ../thai-alphabet-games-stage-<previous>/.git .
pnpm install
pnpm check
git add -A
git commit -m "Stage <new>"
git push
```

## 4. Cloudflare account and workers.dev subdomain (once)

1. Sign up at cloudflare.com (the **Free** plan) and confirm your email address.
2. In the dashboard open **Workers & Pages**. The first visit asks you to choose your account's **workers.dev
   subdomain**; later you can change it on the Workers & Pages overview under **Your subdomain**.
3. Choose something neutral, such as `thai-alphabet-trial`: it is part of the address testers will see.

The site's address will be `https://thai-alphabet-games.<your-subdomain>.workers.dev`. `thai-alphabet-games` is the
Worker's name, the same as the repository's, and the `name` in `wrangler.jsonc`.

## 5. Connect the repository (Workers Builds)

1. **Workers & Pages → Create application**, then **Import a repository** (or **Connect to Git**).
2. **Connect GitHub**. GitHub asks you to install the Cloudflare app: choose **Only select repositories**, pick
   `thai-alphabet-games`, **Install & Authorize**.
3. Back in Cloudflare, select the repository and fill in:

   | Setting | Value |
   | --- | --- |
   | Project (Worker) name | `thai-alphabet-games`: must match `name` in `wrangler.jsonc`, or the build fails |
   | Production branch | `main` |
   | Build command | `pnpm run ci:build` |
   | Deploy command | leave the default, `npx wrangler deploy` |
   | Builds for non-production branches | on |
   | Preview command (other branches) | leave the default |
   | Root directory | `/` (leave empty) |
   | Build variable | `NUXT_PUBLIC_SITE_URL` = `https://thai-alphabet-games.<your-subdomain>.workers.dev` |

   The variable must be a **build** variable (used while the site is generated), not a runtime variable or
   secret: there is no Worker code to read one.

   **Usage statistics (Stage 5.5), when you're ready:** make a free account at `https://cloud.umami.is/signup`,
   choose the **EU** region (the privacy notice says the EU: if you pick the US, change `analyticsRegion` in
   `content/owner.ts`), add the website, and copy its **Website ID**. Add a second build variable,
   `NUXT_PUBLIC_UMAMI_WEBSITE_ID` = that id, and redeploy. Without it the site has no analytics at all.
4. **Save and Deploy**. The build log shows: dependencies installed with pnpm (Cloudflare reads the version from
   `packageManager` in `package.json` and Node 24 from `.node-version`), then `pnpm run ci:build` (type check,
   lint, 435 tests with the coverage check, then generate, about 3 minutes), then the deploy.

If the variable couldn't be set before the first build: **Worker → Settings → Build → Variables and secrets**,
add it, then run the build again from **Deployments** (or push any commit).

## 6. Check the live site

Open `https://thai-alphabet-games.<your-subdomain>.workers.dev` on your computer and phone, then:

- open a lesson address directly, for example `/lessons/set-1/ko_kai`, and refresh it;
- open a made-up address: you should see "We couldn't find that page";
- DevTools → Network → select the page → **Response Headers**: `content-security-policy` (with three
  `sha256-…` hashes) and `x-robots-tag: noindex`;
- the Console shows no "Refused to execute" (Content-Security-Policy) errors;
- **offline (Stage 5.4):** DevTools → Application → Service workers shows `sw.js` *activated and running*, and
  Cache storage a `site-…` cache with about 500 entries (more with the clips). Then tick **Offline** on the Network
  tab and open other pages: they still load;
- **installing:** Chrome or Edge on a computer, after doing one lesson: the home page shows the banner *Put Thai
  Alphabet on your home screen*, and Add to Home Screen opens the browser's install box. On an iPhone, in Safari,
  it opens the how-to instead. Settings → App says when it's installed. That needs `NUXT_PUBLIC_SITE_URL` to be
  exactly the address you're visiting, because the build writes it into the manifest.

## 7. Day to day

- **Deploying:** push to `main`. Workers Builds checks, builds and deploys; if a check fails, nothing is deployed
  and the live site stays as it was.
- **Trying a change first:** push a branch (`git switch -c try-x`, then `git push -u origin try-x`). Cloudflare
  builds it at its own preview address (listed on the Worker's **Deployments**), without touching the live site.
- **Going back:** **Worker → Deployments**, pick an earlier version, **Rollback**.
- **How a deploy reaches people (Stage 5.4):** a browser that has visited before keeps a copy of the whole site
  and checks for a new version on each visit. It downloads only the files that changed, in the background, then
  switches when the app next starts (a reload, or opening the installed app again) or at the next page change.
  So right after a deploy, the first page you open may still be the old version; click to another page, or
  reload, and you normally have the new one. Now and then the browser holds the switch back: then it happens
  once every tab of the site is closed. To check which version a page is running: DevTools → Application →
  Service workers shows "waiting to activate" while a newer one is ready. An installed app left open checks when
  it comes back to the screen, at most once an hour.
- **A Cloudflare build failed:** open it under **Deployments** to read the log.
  - *The name in your Wrangler configuration file must match…*: the Worker's name and `wrangler.jsonc` differ.
    Change `name` in `wrangler.jsonc` to the Worker's name and push: the repository's name doesn't matter.
  - Type check, lint or a test failed: run `pnpm check` locally, fix, push.
  - `Coverage for lines (…) does not meet "app/utils/**" threshold (95%)`: new logic without enough tests. Open
    `coverage/index.html` after `pnpm coverage` to see the untested lines, add tests, push.
  - *NUXT_PUBLIC_SITE_URL (…) is the address of a Worker called "…"*: the build variable names another Worker.
    Set it to `https://thai-alphabet-games.<your-subdomain>.workers.dev` (section 5), then retry the build.
  - `ERR_PNPM_OUTDATED_LOCKFILE`: run `pnpm install` locally and commit `pnpm-lock.yaml`.
- **End-to-end tests failed on GitHub:** **Actions → the run → Artifacts → playwright-report**. Unzip it and run
  `pnpm exec playwright show-report <folder>` to see each failure with a trace. The download budgets test
  attaches every page's sizes there (`sizes.txt`).
- **The audit failed:** a dependency has a new high or critical advisory. The log names it and the path to it.
  Update the package that brings it in, once a fixed release is a day old; if none exists yet and the code
  involved never runs (a build tool's unused command), an override in `pnpm-workspace.yaml` with a comment saying
  why, as for tar.
- **Lighthouse failed:** **Actions → the run → Artifacts → lighthouse-reports**; open a page's `.report.html`.
  Run `pnpm lighthouse` locally to try a fix.
- **Observatory below A+:** the run's summary links the full report, which names each failing test. The headers
  come from `modules/static-host/headers.ts`; HTTPS redirection is Cloudflare's (section 10).

## 8. Testers

Send testers the workers.dev address. The trial is `noindex`, so it stays out of search results. Progress is kept
per address, so when the site moves to its domain, testers bring their progress across with a progress file
(Stage 5.3).

## 9. Voice clips (Stage 5.2)

The letter, vowel and key names are AI clips from Google Cloud Text-to-Speech (Chirp 3 HD), made on your machine
by `pnpm voices` and committed like any other file. Google's first 1 million Chirp 3 HD characters each month are
free; all the clips together are about 1,200 characters and the audition about 1,600, so this costs nothing.

The script needs **ffmpeg** on your machine (it trims the silence each clip starts with, so a name is heard as
its key comes up): `sudo apt install -y ffmpeg` in WSL, once.

### Google Cloud setup (once)

1. Go to console.cloud.google.com and sign in with your Google account.
2. **Create a project**: the project picker at the top → **New project**, name `thai-alphabet-games`, **Create**,
   then select it.
3. **Billing:** Text-to-Speech only works on a project with billing turned on, even inside the free allowance.
   **Billing → Link a billing account** (or create one; new accounts get free trial credit). To be safe, add a
   budget: **Billing → Budgets & alerts → Create budget**, £1, alerts at 50% and 100%.
4. **Turn the API on:** search for **Cloud Text-to-Speech API** at the top, open it, **Enable**.
5. **API key:** **APIs & Services → Credentials → Create credentials → API key**. Then edit the key:
   - **API restrictions → Restrict key**, tick only **Cloud Text-to-Speech API**, **Save**;
   - leave application restrictions at **None** (the script runs from your PC).
6. In the project folder in WSL: `cp .env.example .env`, then paste the key after `GOOGLE_TTS_API_KEY=`. `.env`
   is in `.gitignore`, so the key never reaches GitHub. Never put it anywhere else in the project.

If your organisation's policy blocks API keys, use the gcloud CLI instead: install it, run `gcloud auth login`,
and put the project id after `GOOGLE_CLOUD_PROJECT=` in `.env` (leave the key empty).

### Choose the voice

```bash
pnpm voices list        # the female Thai Chirp 3 HD voices
pnpm voices audition    # 14 tricky names in each voice → public/voice-review/
git add public/voice-review && git commit -m "Voice audition" && git push
```

Send your Thai friend the **Choose a voice** page, `https://thai-alphabet-games.<your-subdomain>.workers.dev/review/voices`.
They listen to each voice, mark names it gets wrong, choose a favourite and press **Copy my notes**, then send you
the notes. That page shows only the audition, so the clips you've already made in another voice don't confuse
anything. To audition only some voices: `pnpm voices audition --voices Kore,Aoede`.

### Make every clip

```bash
pnpm voices generate --voice Kore    # about 260 clips: every name and sound, and every word, syllable,
                                     # example and chant → public/audio/, content/recorded.json (about 1,200 characters)
pnpm check                           # the tests check every clip matches the app's text
git add public/audio content/recorded.json && git commit -m "Voice clips" && git push
```

Once pushed, the app plays these clips instead of the device voice. Then send your friend the **Check every clip**
page, `…/review/clips`, which lists them all (it remembers where they got to, and can show only the unchecked ones).
For each one they mark wrong:

1. Try spellings until one sounds right: `pnpm voices try "ฝอ ฝา" "ฝอ ฝ๋า" --voices Kore` writes each into
   `voice-try/` (not committed); open it from Windows with `explorer.exe voice-try`. Then add the one that works
   for its id to `respellings` in `content/audio.ts` (a word, syllable or chant: to `phraseRespellings` in
   `content/phrases.ts`, keyed by its Thai text), with a comment saying what the voice did wrong. It changes the clip
   only; device voices keep the normal text. Or, if a fresh take might be enough, skip this step.
2. `pnpm voices generate --only fo_fa,do_dek` (the ids are in the notes).
3. Commit and push. The regenerated clips show as unchecked again on the review page.

Clips made before Stage 5.3.5 start with a short silence. `pnpm voices trim` trims them on your machine (no Google
calls, no characters used), and a `pnpm check` failure ("run pnpm voices trim") says when it's needed. New clips
are trimmed as they're made.

`pnpm voices generate` with no options only makes clips whose text has changed (after editing `content/audio.ts`
or the letters, say) and deletes clips for items that no longer exist. A `pnpm test` failure in
`tests/unit/voices.test.ts` names any clip that is out of date.

When the voice is settled, delete the audition (`git rm -r public/voice-review`). A build for the real domain
leaves out the review page and the audition anyway.

## 10. At launch (Stage 6.4)

1. **Domain:** buy it in Cloudflare (**Domain Registration → Register Domains**, sold at cost), or move its DNS to
   Cloudflare if you buy it elsewhere.
2. **Attach it:** **Worker → Settings → Domains & Routes → Add → Custom domain**, enter the domain.
3. **Switch indexing on:** change the build variable `NUXT_PUBLIC_SITE_URL` to `https://<the domain>` and redeploy.
   The build stops until `content/owner.ts` has a postal address (the E-Commerce Regulations ask for one on
   /privacy and /terms): set `address`, push, then redeploy. Update `legalUpdated` there whenever the notices change.
   Every page then becomes indexable and the canonical links point at the domain.
4. **One address:** set `"workers_dev": false` in `wrangler.jsonc` and push, so the workers.dev address stops serving.
5. **Email on the domain:** **the domain → Email → Email Routing**: create `hello@<the domain>` and forward it to
   your own inbox (free).
6. **HTTPS only:** **the domain → SSL/TLS → Edge Certificates → Always Use HTTPS** on, so `http://` addresses
   redirect (the Observatory checks it).
7. **Observatory on the domain:** GitHub → **Settings → Secrets and variables → Actions → Variables → New
   repository variable**: `SITE_HOST` = the domain (no `https://`). Then **Actions → Observatory → Run workflow**
   and check the grade is A+.
