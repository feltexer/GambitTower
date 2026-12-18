---
name: gambittower-frontend
description: How to change Gambit Tower, the offline browser chess game in this repository - its HTML, CSS and vanilla JavaScript scenes, menus, board, dialogs, animation, sound, English/Ukrainian text, saves and layout - and how to check the result in a real browser. Use it for any edit to index.html, *.js, *.css or locales/, for layout or "it scrolls / overlaps / looks wrong" reports, for new modes, props or rivals, and before claiming a visual change works, even when the request sounds like a one-line tweak.
---

# Gambit Tower frontend

Gambit Tower is a single-page chess game in plain HTML, CSS and JavaScript. Players open `index.html` straight from a folder (file://) or from GitHub Pages (https://feltexer.github.io/GambitTower/, published from `main`). README.md is the player-facing description and lists what each file does; read its "Project files" section before touching a file you have not seen.

For a new visual direction, use the `frontend-design` skill alongside this one. For scripted clicks through the game, the `webapp-testing` skill has Playwright patterns; open `index.html` by file URL, no server is needed.

## Keep it running offline

The game must work from a double-clicked `index.html` with no network. That rules out things that look harmless:

- **No ES modules, `fetch` or XHR of local files.** Chrome blocks both on file://. Files are classic `<script defer>` tags that publish one factory or table on `window` (`window.createBoard`, `window.findMove`, `window.towerLocales`, `window.towerContent`). `game.js` loads last and wires everything together, so a new file goes into index.html in dependency order before it.
- **No CDN, npm package, bundler or framework.** Third-party code is vendored under `vendor/` with its licence beside it, and the README's licence section names it.
- **chess.js is pinned at 1.4.0.** `bot.js` reaches into its internals (`_board` and make/unmake) on a disposable copy of the position. Do not upgrade it as a side effect; an upgrade needs those internals checked.

### Bump the cache token

Every stylesheet and script in index.html carries a `?v=` token (`board.js?v=batched-layout`). When you change one of those files, give its token a new short slug naming the change. GitHub Pages lets browsers keep files for up to ten minutes, and without a new token a returning player gets the new index.html mixed with an old script or stylesheet. Both locale files share one token; change it on both when either changes. If someone reports that a merged change "did not apply", check the Pages build (`gh api repos/feltexer/GambitTower/pages/builds/latest`) and suggest a hard refresh (Ctrl+F5) before debugging the code.

## Saves

All progress and settings live in one `state` object, saved under `gambit-tower-v1` in localStorage (the history window keeps its frame under its own key). `restore()` in game.js trusts nothing it reads: it validates every field, clamps numbers, migrates older saves and falls back to a clean start.

- A new setting or progress field needs a default in `cleanStart()` and a normalising line in `restore()`. A save written before your change must still load into the same place; check one by hand.
- Saved data is never inserted as HTML. Replay stored moves through chess.js, as `replayMatch()` does, so a damaged save fails loudly and resets that one match with a notice.
- Blocked storage is normal (private windows, some file:// setups). The game keeps playing in memory and shows one notice; keep any new write inside the same `try`.

## Text and languages

Every word a player sees or hears from a screen reader exists in both `locales/en.js` and `locales/uk.js`, with the same keys. Static markup takes its text from `data-text` and its `aria-label` from `data-label`, which `applyLanguage()` fills; titles and tooltips are set there too. Look up strings with `t(key, { name: value })`. After editing, compare the key sets of the two files, and look at the result in Ukrainian: its lines run longer and are the ones that break a layout.

`innerHTML` appears only with strings from the locale files, `content.js` and fixed icon markup, which are authored text. Anything that comes from the player, a save or the URL goes in through `textContent` or `setAttribute`.

## Async work, timers and animation

The game is full of delays: the bot thinks, the board turns, portraits react, results wait for a piece to land. Most bugs here are late callbacks acting on a scene the player has already left. The code has settled patterns; use them rather than adding a new mechanism.

- **Cancel on every change of scene or position.** The bot search runs under an `AbortController` kept in `pending`; `cancelSearch()` aborts it. Loading a match, undo, opening a dialog and leaving the stage all cancel it and clear the pending timers (`resultTimer`, `turnTimer`). After every `await`, check that the request is still the current one before touching state.
- **Clear before you reschedule.** A timer kept in a variable is cleared before it is set again. A sequence that awaits an animation takes a run number (see `turnRun` in `turnBoard()`) and does nothing if the number has moved on when it resumes.
- **Keep the main thread free.** `findMove` runs on the main thread and yields with `setTimeout(0)` between steps so that pieces keep moving and input stays live. A new long loop has to yield the same way and honour the abort signal.
- **Stop drawing when nobody can see it.** Animation loops (`scene-motion.js`, `prop-motion.js`) run on `requestAnimationFrame` only while their scene is visible and `document.hidden` is false, and restart on `visibilitychange`. A new loop does the same.
- **Respect reduced motion.** Each module reads `matchMedia('(prefers-reduced-motion: reduce)')` and checks `.matches` when it animates, because the setting can change while the page is open. With it on, portraits hold still poses, the board turns without the fade, and nothing flashes.
- **Sound needs a gesture.** Browsers block audio until the player clicks, taps or presses a key, so the menu can open silent; `audio.js` retries on the first input. Effects are synthesised in `audio.js`; music is a WAV rendered by `tools/render_*.py`. To change music, change the script and render again rather than editing the WAV.

## Input and accessibility

Everything works with a mouse, touch and the keyboard. The board takes clicks and pointer drags, and arrow keys with Enter or Space; H, U and L are the hint, undo and history shortcuts, and Esc closes dialogs and clears the selection. Props in the halls and tavern are real `<button>`s with localised labels, so Tab reaches them. Dialogs use the shared `<dialog>` opened with `showModal()`, which focuses its close button. Move focus with `focus({ preventScroll: true })` so the page does not jump. Remarks and advice are announced through the existing `aria-live` paragraphs. While the board turns between players (`turning`), clicks on it are ignored; respect the same flag in new board input.

When a change alters what players can do or which keys do it, update the README's Play section and controls table in the same change.

## Layout and art

- **Nothing scrolls.** The main menu and the stage fit one screen, from 360x740 phones to 2560x1440 monitors, in both languages; the owner treats a scrolling menu as a bug. Size things against the smaller of width and height (`min()`, `svh`/`dvh`), and use `em` for spacing inside a component so it scales with its text. A media query for one device is a last resort.
- **Both board views.** The board has a perspective and a flat view and optional coordinates. Check a board change in both views, and with the board turned for Black in a friend game.
- **The paintings set the geometry.** Hall paintings are 2:1 with a fixed composition (the back of the table starts 39% down), and the board, props and motion patches are placed in percentages of that painting. Moving them means checking every hall, not one.
- **New or replaced art** goes into `assets/`, and its generation prompt goes into ART.md next to the others.

## Check it in a real browser

Reading the code shows what should happen; only a rendered page shows what does. For layout, motion, focus and scrolling, look at the page before saying it works.

`scripts/check_layout.py` opens the game in headless Chrome at a set of window sizes in English and Ukrainian, saves a screenshot of each, and reports scrolling, script errors, console errors and files that failed to load:

```sh
uv run --no-project --with playwright python .claude/skills/gambittower-frontend/scripts/check_layout.py --out <scratch dir>/shots
```

`--sizes`, `--lang`, `--click` (repeat to walk into a scene, such as `--click "#home-friend"`), `--save` (load a full save) and `--reduced-motion` change what it opens; `--help` lists them. Look at the screenshots, not only the summary line. Put output in the session scratchpad, not in the repository. For a flow (a full game, undo, a turned board, keyboard play), write a short Playwright script with the `webapp-testing` skill.

When you report, name what you checked and how: "screenshots at 1366x768 and 390x844 in uk, no scroll" is evidence; "the CSS should fit" is not.

## Hand-off

Commit, push, open a pull request and merge only when asked. A branch comes from `origin/main` as `feature/<slug>` or `fix/<slug>`. The commit subject is a short imperative sentence about what players get ("Fit the main menu on one screen"); the body explains the problem and the change in plain words and ends with a "Checked in headless Chrome: ..." line naming the sizes, languages and flows actually checked. After a merge, Pages publishes in about a minute.
