# Gambit Tower

Chip is a Chihuahua in a red cloak. Beat Grimm the Raven, Ragnar the Werewolf, and the Bone King at chess to reach the crown.

## Run locally

If you received a ZIP, extract the whole archive. Open `index.html` in a modern browser. Keep the rest of the files beside it. The game runs offline without a server or installation.

Open **Settings** with the gear in the main menu or at the board to choose a language, a board view, whether to display coordinates, and the sound level. The browser remembers your preferences. English, perspective and visible coordinates are the defaults. If the menu opens quietly, click, tap or use the keyboard to start the music.

## Play

- **Tower.** Chip plays White. Win a full game to unlock the next floor. The crest opens the tower map. The main menu shows the next floor or the status of your saved game. A tower victory adds an embroidered emblem to Chip’s cloak and lights the way up.
- **Grimm’s Trial.** This optional warm-up appears before the first tower game. Give check and attack the rook with one knight move. After Grimm responds, take his rook. Ask for a hint twice to reveal the move. You can skip the trial or replay it from the tower map.
- **Lessons.** Start with First steps if you are new to chess. Each of the 11 lessons has two puzzles and allows retries. You can resume an open lesson from the main menu until you close the page.
- **Play the bot.** Choose a guardian or challenge Rowan at the Copper Oak, then pick a difficulty. Play White and resume your free game from this menu. Tower floors unlock through tower games.
- **Play a friend.** Two players share a table at the Copper Oak, where Rowan the innkeeper keeps you company. Touch the mug to stir the spiced cider or ring the bell to hear from Rowan. Both work with Tab and Enter. After each move the board turns so that the player to move sits at the bottom. Start a game without hints or give each player three hints. Revealing the suggested move uses the same hint. Both players' remaining hints are saved with the game and stay the same when you undo a move. Undo takes back one move, and Resign ends the game for the player to move.
- **Explore the halls.** Click the candles, books or skull in any guardian's hall to discover their reactions. They also work with Tab and Enter. Each hall uses its own painting for the moving parts.

Select a piece and its destination or drag the piece. Dots mark open destinations and rings mark captures. To castle, move the king two squares. When a pawn promotes, choose the new piece.

| Control | Action |
| --- | --- |
| Lantern or H | Ask for advice, then press again to show the move in a match or Grimm’s Trial. In a lesson, reveal the move immediately. |
| Back arrow or U | Undo your last move and the bot’s reply, or one move in a friend game |
| Scroll icon or L | Open the live move history, captured pieces and notation guide |
| Match | Open the match menu and the resignation confirmation |
| Tab, arrow keys, Enter or Space | Focus the board, navigate and select squares |
| Esc | Close a dialog or move history, or clear the board selection |

Use **Tower map** above the board to see your tower progress. Close a Ragnar remark with its × button. His next remark and hints appear when available.

The move history opens beside the board on wide screens and below it on smaller screens. Drag its heading to move the window, or drag the lower-right grip to resize it. Focus the move or resize grip and use the arrow keys for keyboard control; hold Shift for larger steps. The browser remembers its position and size separately from game progress. Use Reset window to restore the automatic layout. The window stays within the visible screen when the browser is resized. Captures are grouped by piece for each side. The material lead is calculated from the pieces on the board, including promoted pieces.

The line under the board shows whose turn it is. Chip's portrait glows when it is his turn and shifts to red when he is in check. Captures use grouped silhouettes and counts; a new capture briefly highlights after the piece reaches its destination, unless reduced motion is enabled. Click the captures to open or close the move history. Both views keep their capture counts visible. Click Material to see the piece values and an explanation of the balance; this is a count of the pieces remaining on the board, not a prediction of the result. Narrow screens show a compact capture total next to Chip's portrait.

Game moves, completed lessons, trial completion or skip, language, and sound use the browser’s local storage under `gambit-tower-v1`. Existing saves with a retired language setting open in English. If storage is blocked, progress lasts until the page closes. Opening a copy from a different path may use a different save.

## Project files

- `index.html` and `style.css` lay out the scenes and menus.
- `board.js` projects the board, draws the hint arrow and grain, animates the pieces, and turns the board for the player to move in a friend game.
- `arena.js` and `arena.css` connect the halls’ and tavern’s props to input and sound. `prop-motion.js` animates the candle flames, upper book and skull jaw using the original painting.
- `scene-motion.js` animates the cover and guardian portraits from the original paintings. Grimm reacts to his first check, Ragnar leans toward the board while he thinks and reacts when you capture his queen, and the Bone King’s eyes fade when you checkmate him. The browser’s reduced-motion preference uses still poses.
- `content.js` holds positions and solutions for the lessons and Grimm’s Trial. Mate puzzles accept any mate.
- `locales/` holds English and Ukrainian text for the interface, dialogue and exercises.
- `audio.js` plays Chip's Lantern in the menu, Tower Vigil in the guardian halls and Seat by the Hearth at the Copper Oak. The sound controls in Settings apply to music, effects and room ambience. Rerender the tavern's arrangement of the menu theme with `python tools/render_tavern_score.py assets/seat-by-the-hearth.wav`. The other scores use `tools/render_menu_score.py` and `tools/render_score.py`.
- `game.js` manages scenes, games, saves and dialogs.
- `bot.js` runs offline. Easy sometimes picks a random legal move. Medium searches up to two plies. Hard searches up to four within its time budget. These levels have no measured ratings.
- [ART.md](ART.md) lists the artwork and image generation prompts.

## Dependencies and licenses

[chess.js 1.4.0](https://www.npmjs.com/package/chess.js/v/1.4.0) implements the chess rules under the [BSD-2-Clause license](vendor/chess.LICENSE). Its bundled CommonJS build exposes `window.ChessLib`. The bot uses internal methods on a copy of the position, so check their compatibility when upgrading the library.

[Alegreya](vendor/alegreya.LICENSE) and [Vollkorn SC](vendor/vollkorn-sc.LICENSE) use the SIL Open Font License 1.1.
