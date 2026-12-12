# Accessibility: the checks by hand

The automated tests catch what a program can see: axe (`tests/e2e/a11y.spec.ts`) checks every kind of page and
the states reached by playing, in light and dark, and the pseudo-locale test (`tests/e2e/pseudo-locale.spec.ts`)
checks that longer translations still fit at 320px. That's about a third of real accessibility problems. The rest
need a person: whether the order makes sense, whether a screen reader's words help, whether anything gets in the
way.

Run these before the public launch, and again after a change to how a page or game works. Each takes a few
minutes. The target is WCAG 2.2 AA (Non-functional spec → Accessibility). Note anything that fails, with the page,
the browser and what happened.

## 1. Keyboard only (a computer, no mouse)

Put the mouse out of reach. Use Tab, Shift+Tab, Enter, Space, the arrow keys and Esc.

- [ ] The first Tab on every page shows **Skip to main content**, and Enter on it moves to the page's content.
- [ ] Focus is always visible (the outline), and never disappears behind a sticky header or the game bar.
- [ ] The Tab order follows the page as it reads, top to bottom.
- [ ] Every game can be started, played to the end and played again: Sound Quiz, Listening Quiz (number keys),
      Class Sort, Vowel Match, Memory, Tone Calculator, Typing Dojo, Letter Rain.
- [ ] On a letter or vowel page, the arrow keys move to the next and previous one.
- [ ] Esc pauses a timed game, and the pause menu's buttons all work from the keyboard.
- [ ] A whole lesson can be done from the keyboard, including leaving and resuming it.
- [ ] The shortcuts (Stage 6.3) do what the list says (press ?): Enter moves on from every lesson screen (cards,
      slides, Next, Lesson complete), 1–4 answer, R plays, ← → move through slides and card tips. Try them once
      with the Thai keyboard layout switched on too: they should still work.
- [ ] With Settings → Keyboard shortcuts off, R, 1–4, ? and "any key" do nothing, and every button still works
      with Tab and Enter.
- [ ] The first letter card's tips: Enter and → step through them, ← goes back, Esc closes; the outlined part is
      never under the tip panel.
- [ ] Settings: every switch, list and button works; the progress file can be saved and loaded.
- [ ] A dialog (the iPhone install steps) keeps focus inside it, closes with Esc, and returns focus to the
      button that opened it.
- [ ] Nothing traps focus (you can always Tab out), except an open dialog.

## 2. Screen reader

Use at least one on a computer and one on a phone:

- Windows: **NVDA** (free, nvaccess.org) with Chrome or Firefox.
- iPhone: **VoiceOver** (Settings → Accessibility → VoiceOver; triple-click the side button to switch it).
- Android: **TalkBack** (Settings → Accessibility).

Check:

- [ ] Each page's title is read when it opens, and when moving between pages inside the app.
- [ ] Headings (H in NVDA, the rotor on iPhone) list the page's sections in a sensible order.
- [ ] Every button and link says what it does ("Hear gɔɔ gài", not "button" or "speaker").
- [ ] A Thai letter on its own is read as a Thai character, not skipped. (Screen readers vary; note what each does.)
- [ ] In a quiz: the question, the choices with their numbers, then whether the answer was right, and the right
      answer when it wasn't.
- [ ] The first card's tips: each tip's heading is read when it appears ("Tip 2 of 5" before it), and the card
      can still be read and played around it.
- [ ] Concept slides: each new slide's title is read when Next or Enter moves on.
- [ ] In Typing Dojo: "Text to type:" and the text, the stage ("Guided", "On your own"), and the next key's hint.
- [ ] In Letter Rain and the timed games: the score and lives are announced without talking over everything else.
- [ ] Progress (✓ done, Next up, grades) is read as words, not only shown by colour or symbols.
- [ ] The install banner, the save card and the Ko-fi button are each read once and make sense alone.

## 3. Zoom and small screens

- [ ] Browser zoom at **200%** on a computer: no text is cut off or overlaps; nothing needs scrolling sideways
      except the on-screen keyboard where the spec allows it.
- [ ] Browser zoom at **400%** (as narrow as a 320px phone): the same, every page.
- [ ] The phone's own larger text (iPhone Settings → Display & Brightness → Text Size, Android font size at
      the largest): text grows and still fits.
- [ ] Turned sideways (landscape) on a phone: every page works; nothing is locked to one orientation.

## 4. Colour, contrast and motion

- [ ] Light, dark and "match the system" themes all look right, including the game feedback colours.
- [ ] Windows **contrast themes** (Settings → Accessibility → Contrast themes) in Edge: buttons, focus outlines,
      key highlights and the right/wrong marks are still visible.
- [ ] Nothing relies on colour alone: right and wrong answers also show ✓/✗ and words; letter classes also show
      their names; the next key also has an outline.
- [ ] With **Reduce motion** on (system setting, or Settings → Animation in the app), nothing slides, bounces or
      falls quickly; Letter Rain still works.
- [ ] Nothing flashes more than three times a second.

## 5. Sound, timing and touch

- [ ] Everything said aloud is also shown as text (letter names, words, feedback). The Listening Quiz can be
      switched off in Settings for anyone who can't use sound.
- [ ] Timed games can be paused, and slower levels exist; nothing important happens on a timer the learner can't
      control.
- [ ] On a phone, every button is easy to tap without hitting its neighbour (at least 44 by 44 points), including
      the on-screen keyboard's keys at the smallest screen.
- [ ] Nothing needs a gesture with two fingers or a precise drag; swiping between letters also has buttons.

## When something fails

Note it in the issue list with the page, the device and browser, the assistive technology and its version, and
what happened. If axe could have caught it, add the case to `tests/e2e/a11y.spec.ts` when fixing it.
