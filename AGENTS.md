# Gambit Tower

Gambit Tower is an offline chess game written in plain HTML, CSS and JavaScript. Open `index.html` directly in a modern browser. See [README.md](README.md#project-files) for the file map and [ART.md](ART.md) for artwork references.

## Project rules

- Keep the game working from a `file://` URL without a server or network. Use classic `defer` scripts in dependency order, with `game.js` last. Dependencies live in `vendor/` with their licenses. The bot uses internals of the bundled chess.js 1.4.0, so verify bot play before upgrading it.
- Preserve existing saves under `gambit-tower-v1`. Give new fields defaults in `cleanStart()` and normalize them in `restore()`. Keep the in-memory fallback for blocked storage.
- Add or update player-facing text and accessible labels in both `locales/en.js` and `locales/uk.js`, using the same keys. Update existing `?v=` values in `index.html` when their files change. Keep the two locale versions in sync.
- Keep controls usable with keyboard, mouse and touch. Respect reduced motion, and check that the main menu and game scenes fit the viewport without page scrolling.

## Working on the game

- Read the [Gambit Tower frontend skill](.claude/skills/gambittower-frontend/SKILL.md) before changing the interface, gameplay, saves or localization. It documents the project's conventions and the browser layout checker.
- Verify the affected flow in a real browser opened from `index.html`. For layout changes, check desktop and mobile in English and Ukrainian. Use the [Playwright skill](.claude/skills/webapp-testing/SKILL.md) for scripted flows.
- Update `README.md` when player-facing behavior or controls change. Record new or replaced artwork and its generation prompt in `ART.md`.
