'use strict';

(() => {
  const { Chess } = window.ChessLib;
  const { rivals, lessons, grimmTrial } = window.towerContent;
  const locales = window.towerLocales;
  const defaultLanguage = 'en';
  const supports = code => typeof code === 'string' && Object.hasOwn(locales, code);
  let locale = locales[defaultLanguage];
  const t = (key, values = {}) => locale.ui[key].replace(/\{(\w+)\}/g, (_, name) => values[name]);
  const lessonText = index => locale.lessons[index];
  const $ = id => document.getElementById(id);
  const icon = name => '<svg aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  const roman = ['I', 'II', 'III'];
  const storageKey = 'gambit-tower-v1';
  const friendHintLimit = 3;
  const pieceValues = { q: 9, r: 5, b: 3, n: 3, p: 1, k: 0 };
  const pieceGlyphs = { q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  const emptyMatch = () => ({ moves: [], resigned: false });
  const friendHintBudget = () => ({ w: friendHintLimit, b: friendHintLimit });
  const cleanStart = () => ({
    mode: 'tower', floor: 0, wins: 0, floors: rivals.map(emptyMatch),
    free: { ...emptyMatch(), enemy: 0, level: 0 }, friend: emptyMatch(), completed: [],
    sound: true, volume: 100, language: defaultLanguage, boardView: 'perspective', coordinates: true,
    grimmTrialSeen: false
  });

  function restore() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey));
      const validIndex = (i, count) => Number.isInteger(i) && i >= 0 && i < count;
      if (data && ['tower', 'free', 'friend'].includes(data.mode) && validIndex(data.floor, rivals.length)
          && (data.free?.enemy === 'rowan' || validIndex(data.free?.enemy, rivals.length))
          && validIndex(data.free.level, locales[defaultLanguage].levels.length)
          && Number.isInteger(data.wins) && data.wins >= data.floor && data.wins <= rivals.length
          && Array.isArray(data.completed) && Array.isArray(data.floors)
          && data.floors.length === rivals.length && [...data.floors, data.free].every(m => Array.isArray(m.moves))) {
        data.completed = lessons.map((_, i) => i).filter(i => data.completed.includes(i));
        // Older friend saves start with a full allowance. An unplayed slot is still empty.
        const friend = data.friend;
        data.friend = emptyMatch();
        if (friend && Array.isArray(friend.moves)) {
          const restored = data.friend;
          restored.moves = friend.moves;
          restored.resigned = ['w', 'b'].includes(friend.resigned) ? friend.resigned : false;
          if (friend.hintsLeft === null) restored.hintsLeft = null;
          else if (friend.hintsLeft !== undefined || restored.moves.length || restored.resigned) {
            restored.hintsLeft = friendHintBudget();
            for (const side of ['w', 'b']) {
              const remaining = friend.hintsLeft?.[side];
              if (Number.isInteger(remaining)) {
                restored.hintsLeft[side] = Math.min(friendHintLimit, Math.max(0, remaining));
              }
            }
          }

          const lastHint = friend.hint;
          if (restored.hintsLeft
              && typeof lastHint?.from === 'string' && /^[a-h][1-8]$/.test(lastHint.from)
              && typeof lastHint.to === 'string' && /^[a-h][1-8]$/.test(lastHint.to)) {
            const { from, to, promotion, revealed } = lastHint;
            restored.hint = { from, to, promotion, revealed: revealed === true };
          }
        }
        data.language = supports(data.language) ? data.language : defaultLanguage;
        data.boardView = data.boardView === 'flat' ? 'flat' : 'perspective';
        data.coordinates = data.coordinates !== false;
        data.sound = data.sound !== false;
        data.volume = Number.isInteger(data.volume) ? Math.min(100, Math.max(0, data.volume)) : 100;
        data.grimmTrialSeen = data.grimmTrialSeen === true;
        return data;
      }
    } catch { /* Start locally if the browser blocks storage or the save is unreadable. */ }
    return cleanStart();
  }

  let noticeTimer, noticeMessage;
  function notify(message) {
    clearTimeout(noticeTimer);
    noticeMessage = message;
    $('notice').textContent = t(noticeMessage);
    $('notice').hidden = false;
    noticeTimer = setTimeout(() => { $('notice').hidden = true; }, 3500);
  }
  let warned = false;
  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); }
    catch {
      if (!warned) notify('storageBlocked');
      warned = true;
    }
  }

  const state = restore();
  const historyWindow = window.createHistoryWindow($('match-history'));
  const captureRows = Object.fromEntries(['w', 'b'].map(color => {
    const card = $(color + '-captures');
    const history = card.cloneNode(true);
    history.id = 'history-' + color + '-captures';
    $('history-captures').append(history);
    return [color, [card, history]];
  }));
  let historyTrigger;
  const free = () => state.mode === 'free';
  const friend = () => state.mode === 'friend';
  const tower = () => state.mode === 'tower';
  const rowanMatch = () => free() && state.free.enemy === 'rowan';
  const atTavern = () => !lesson && !trial && (friend() || rowanMatch());
  // Two people share the device: both colours are played here, and no bot replies.
  const duo = () => friend() && !lesson && !trial;
  const canAskFriendHint = () => state.friend.hintsLeft
    && (state.friend.hintsLeft[game.turn()] > 0 || Boolean(state.friend.hint));
  const match = () => free() ? state.free : friend() ? state.friend : state.floors[state.floor];
  const enemy = () => free() ? state.free.enemy : state.floor;
  const rival = () => locale.rivals[enemy()];
  const taunts = () => locale.lines[level()];
  const floorName = index => t('floor', { floor: roman[index] });
  const level = () => free() ? state.free.level : friend() ? 0 : state.floor;
  const colorName = color => t(color === 'w' ? 'white' : 'black');
  const board = window.createBoard(select);
  board.setView(state.boardView);
  board.setCoordinates(state.coordinates);
  let game, played, selected, options, hint, result, lesson, trial, pending;
  let thinkingHint = false;
  // In a friend game the board turns to the next player shortly after each move.
  let turning = false;
  let turnTimer;
  let turnRun = 0;
  let lastReply = 0;
  let dismissedReply = null;
  const volumeLevel = () => state.sound ? state.volume / 100 : 0;
  const audio = window.createTowerAudio(volumeLevel());
  const hall = window.createHall({ audio, translate: t });
  const tavern = window.createTavern({ audio, translate: t, onRing: renderSpeech });
  const cover = window.createCoverMotion($('cover-motion'), document.querySelector('.home-art'));
  const guardian = window.createGuardianMotion($('guardian-motion'));
  let towerLightPending = false;
  let resultTimer;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function applyLanguage(code) {
    state.language = code;
    locale = locales[code];
    document.documentElement.lang = code;
    document.title = t('pageTitle');

    for (const element of document.querySelectorAll('[data-text]')) {
      element.textContent = t(element.dataset.text);
    }
    for (const element of document.querySelectorAll('[data-label]')) {
      element.setAttribute('aria-label', t(element.dataset.label));
    }
    $('tower').title = t('openTower');
    $('home-button').title = t('homeMenu');
    $('home-settings').title = t('settings');
    $('stage-settings').title = t('settings');
    $('chip-portrait').alt = t('chipPortrait');
    $('hint').title = t('hint') + ' (H)';
    $('undo').title = t('undo') + ' (U)';
    $('log').title = t('log') + ' (L)';
    $('history-close').title = t('close');
    $('history-move').title = t('moveHistory');
    $('history-resize').title = t('resizeHistory');
    $('speech-close').title = t('dismissQuote');
    $('close').title = t('close');
    $('hall-note-close').title = t('close');
    hall.updateLanguage();
    tavern.updateLanguage();
    renderMaterialGuide();
    if (!$('notice').hidden && noticeMessage) $('notice').textContent = t(noticeMessage);
    renderHome();
  }

  function campaignFloor() {
    return Math.min(state.wins, rivals.length - 1);
  }

  function offerGrimmTrial() {
    const first = state.floors[0];
    return !state.grimmTrialSeen && state.wins === 0 && !first.moves.length && !first.resigned;
  }

  function openFloor(index) {
    if (index === 0 && offerGrimmTrial()) {
      if (!trial) return startGrimmTrial();
      const cameFromMenu = enterStage();
      $('dialog').close();
      render();
      startOpponent();
      if (cameFromMenu) focusBoard();
      return;
    }
    state.floor = index;
    state.mode = 'tower';
    loadMatch();
  }

  function towerMatchSummary(index) {
    const stored = state.floors[index];
    if (stored.resigned) return { ended: 'resigned' };
    if (stored.moves.length) {
      try {
        const { position } = replayMatch(stored);
        return { turn: position.turn(), ended: outcome(position, stored)?.title };
      } catch {
        // Opening the floor will recover the save and show the existing notice.
      }
    }
    return {};
  }

  function friendMatchSummary() {
    const stored = state.friend;
    if (stored.hintsLeft === undefined && !stored.moves.length && !stored.resigned) return {};
    try {
      const { position } = replayMatch(stored);
      return { turn: position.turn(), ended: outcome(position, stored)?.title };
    } catch {
      return {};
    }
  }

  function campaignButton() {
    if (state.wins === rivals.length) return [t('returnTower'), t('summit')];
    const index = campaignFloor();
    const floor = floorName(index);
    if (offerGrimmTrial()) {
      return [t(trial ? 'resume' : 'startClimb'), floor + ' · ' + t('grimmTrial')];
    }

    const hall = floor + ' · ' + locale.rivals[index].hall;
    const { turn, ended } = towerMatchSummary(index);
    if (ended) return [t('viewResult'), hall + ' · ' + t(ended)];
    if (turn) return [t('resumeGame'), hall + ' · ' + t(turn === 'w' ? 'yourTurn' : 'homeOpponentTurn')];
    return state.wins > 0 ? [t('openFloor', { floor: roman[index] }), locale.rivals[index].hall]
      : [t('startClimb'), hall];
  }

  function renderHome() {
    const [title, subtitle] = campaignButton();
    $('home-campaign-title').textContent = title;
    $('home-floor').textContent = subtitle;

    const { turn: friendTurn, ended: friendEnded } = friendMatchSummary();
    $('home-friend-status').textContent = friendEnded ? t(friendEnded)
      : friendTurn ? t('resume') + ' · ' + t(friendTurn === 'w' ? 'whiteToMove' : 'blackToMove') : t('friendChoice');

    const done = state.completed.length;
    const total = lessons.length;
    const progress = t('homeLessonsDone', { done, total });
    $('home-lessons').style.setProperty('--lesson-progress', done / total);
    $('home-lessons-title').textContent = t(lesson ? 'resumeLesson' : 'lessons');
    $('home-progress').textContent = lesson ? lessonText(lesson.index).title : progress;
    $('home-lessons-summary').textContent = progress;
    $('home-lessons-summary').hidden = !lesson;

    const floors = [...$('home-floors').children];
    const description = floors.map((marker, index) => {
      const status = index < state.wins ? 'cleared' : index === state.wins ? 'currentFloor' : 'locked';
      marker.dataset.status = status;
      return floorName(index) + ' · ' + t(status);
    });
    $('home-floor-summary').textContent = description.join(', ');
    cover.setWins(state.wins, towerLightPending);
    towerLightPending = false;
  }

  function enterStage() {
    if (!$('stage').hidden) return false;
    cover.setVisible(false);
    $('home').hidden = true;
    $('stage').hidden = false;
    window.scrollTo(0, 0);
    return true;
  }

  function focusBoard() {
    if (!$('dialog').open) $('board').querySelector('[tabindex="0"]').focus({ preventScroll: true });
  }

  function showHome() {
    setHistoryOpen(false);
    clearTimeout(resultTimer);
    cancelSearch();
    stopTurn();
    audio.setScene('menu');
    hall.show(null);
    tavern.show(null);
    guardian.show(null);
    $('notice').hidden = true;
    renderHome();
    $('stage').hidden = true;
    $('home').hidden = false;
    cover.setVisible(true);
    window.scrollTo(0, 0);
    $('home-campaign').focus({ preventScroll: true });
  }

  function clearSelection({ keepHint = false } = {}) {
    selected = null;
    options = [];
    if (!keepHint) hint = null;
  }

  function cancelSearch() {
    pending?.abort();
    pending = null;
    thinkingHint = false;
  }

  function stopTurn() {
    clearTimeout(turnTimer);
    turnRun++;
    turning = false;
    board.setOrientation(board.orientation()); // Stops a turn that is already fading.
  }

  // Show the side to move at the bottom. A finished game shows the winner, or after a draw the side that moved last.
  function placeBoard() {
    stopTurn();
    const bottom = !duo() ? 'w' : result ? result.winner ?? (game.turn() === 'w' ? 'b' : 'w') : game.turn();
    board.setOrientation(bottom);
  }

  // Wait until the move has landed, then turn the board to the player whose move it is.
  function turnBoard(delay = 0) {
    stopTurn();
    const side = game.turn();
    if (!duo() || result || board.orientation() === side) return;
    const run = turnRun;
    turning = true;
    turnTimer = setTimeout(async () => {
      await board.setOrientation(side, true);
      if (run !== turnRun) return;
      turning = false;
      render();
    }, delay * 1000);
  }

  function replayMatch(stored) {
    const position = new Chess();
    const moves = [];
    for (const move of stored.moves) {
      if (!move || typeof move !== 'object' || position.isGameOver()) throw Error('Invalid save');
      moves.push(position.move(move));
    }
    return { position, moves };
  }

  function loadMatch() {
    setHistoryOpen(false);
    clearTimeout(resultTimer);
    cancelSearch();
    $('dialog').close();
    const cameFromMenu = enterStage();
    guardian.show(null);
    lesson = null;
    trial = null;
    clearSelection();
    try {
      ({ position: game, moves: played } = replayMatch(match()));
    } catch {
      Object.assign(match(), emptyMatch());
      if (friend()) delete state.friend.hint;
      game = new Chess();
      played = [];
      notify('invalidSave');
    }
    if (rowanMatch()) tavern.show(null);
    else if (!friend()) $('painting').style.setProperty('--hall-painting', 'url("assets/' + rivals[enemy()] + '.png")');
    lastReply = 0;
    dismissedReply = null;
    result = outcome(game, match());
    if (duo() && !result && state.friend.hint) {
      if (state.friend.hintsLeft[game.turn()] === friendHintLimit
          || !setHint(state.friend.hint, state.friend.hint.revealed)) delete state.friend.hint;
    }
    placeBoard();
    afterMove();
    if (cameFromMenu) focusBoard();
  }

  function outcome(position, stored) {
    if (stored === state.friend) {
      // Here a resignation records the colour that resigned, and the other colour wins.
      const winner = stored.resigned ? (stored.resigned === 'w' ? 'b' : 'w')
        : position.isCheckmate() ? (position.turn() === 'w' ? 'b' : 'w') : null;
      if (winner) {
        return { win: false, winner, title: winner === 'w' ? 'whiteWins' : 'blackWins',
          cause: stored.resigned ? (stored.resigned === 'w' ? 'whiteResigned' : 'blackResigned') : 'friendMate' };
      }
    } else if (stored.resigned) return { win: false, title: 'resigned', cause: 'botWin' };
    if (position.isCheckmate()) {
      const win = position.turn() === 'b';
      return { win, title: win ? 'victory' : 'defeat', cause: win ? 'rivalDefeat' : 'botWin' };
    }
    let cause;
    if (position.isStalemate()) cause = 'stalemate';
    else if (position.isThreefoldRepetition()) cause = 'repetition';
    else if (position.isDrawByFiftyMoves()) cause = 'fiftyMoves';
    else if (position.isInsufficientMaterial()) cause = 'insufficientMaterial';
    return cause ? { win: false, title: 'draw', cause } : null;
  }

  function afterMove(animate) {
    result = outcome(game, match());
    if (result?.win && tower() && state.wins <= state.floor) {
      state.wins = state.floor + 1;
      towerLightPending = true;
    }
    save();
    if (!result && game.turn() === 'w') lastReply = played.length;
    const contact = render(animate);
    if (duo()) turnBoard(animate ? contact : 0);
    if (!result) startOpponent();
    else if (animate && result.win && rivals[enemy()] === 'stag' && !reducedMotion.matches) {
      // Let the final portrait settle before the result covers it.
      resultTimer = setTimeout(showResult, (contact + .7) * 1000);
    } else showResult();
  }

  function resultMessage() {
    if (result.cause === 'botWin') return rowanMatch() ? t('rowanWin') : taunts().win;
    if (result.cause === 'rivalDefeat') return rowanMatch() ? t('rowanLoss') : rival().defeat;
    return t(result.cause);
  }

  function opponentLine() {
    if (!lastReply) return rival().intro[level()];
    const last = played[lastReply - 1], previous = played[lastReply - 2];
    const kind = last.san.endsWith('+') ? 'check' : last.captured ? 'take' : previous?.captured ? 'loss' : 'quiet';
    if (rivals[enemy()] === 'wolf' && kind === 'quiet') return '';
    const phrases = taunts()[kind];
    return phrases[(lastReply / 2 - 1) % phrases.length];
  }

  function trialSolved() {
    return !!trial && played.length === grimmTrial.moves.length;
  }

  function trialLine() {
    if (trialSolved()) return t('trialSuccessLine');
    if (game.turn() === 'b') return t('trialReplyLine');
    return t(played.length ? 'trialCaptureLine' : 'trialForkLine');
  }

  function replyPly() {
    return trial ? played.length : lastReply;
  }

  function status(ragnarThinking) {
    if (trialSolved()) return t('trialComplete');
    if (lesson) return t(lesson.solved ? 'correct' : 'yourTurn');
    if (result) return t(result.title);
    if (ragnarThinking) return t(game.isCheck() ? 'ragnarInCheck' : 'ragnarThinking');
    const twoPlayers = duo();
    if (!twoPlayers && game.turn() === 'b') {
      if (trial) return t('trialWaiting');
      if (rowanMatch()) return t(game.isCheck() ? 'rowanInCheck' : 'rowanThinking');
      return t(game.isCheck() ? 'theirCheck' : 'theirTurn');
    }
    if (thinkingHint) return t('searching');
    if (hint?.revealed) {
      const { from, to, piece, promotion } = hint.move;
      return locale.names[piece] + '  ' + from + ' → ' + to + (promotion ? ' · ' + locale.names[promotion] : '');
    }
    if (twoPlayers) {
      const side = game.turn() === 'w' ? 'white' : 'black';
      return t(side + (game.isCheck() ? 'InCheck' : 'ToMove'));
    }
    return t(game.isCheck() ? 'yourCheck' : 'yourTurn');
  }

  function explainHint(move) {
    // These hints name Black as the opponent, so a friend game uses wording that suits either side.
    const advise = (key, values) => {
      const shared = 'friend' + key[0].toUpperCase() + key.slice(1);
      return t(duo() && Object.hasOwn(locale.ui, shared) ? shared : key, values);
    };
    const white = move.color === 'w';
    if (move.san.endsWith('#')) return advise('hintMate');
    if (move.promotion) return t('hintPromotion', { piece: locale.names[move.promotion] });
    if (move.isKingsideCastle() || move.isQueensideCastle()) return t('hintCastle');
    if (game.isCheck()) return t(move.captured ? 'hintAnswerCapture' : 'hintEscape');
    if (move.san.endsWith('+')) return t('hintCheck');
    if (move.captured) return advise('hintCapture', { piece: locale.names[move.captured] });
    if (played.length < 14 && move.piece === 'p' && (white ? ['d4', 'e4'] : ['d5', 'e5']).includes(move.to)) {
      return t('hintCenter');
    }
    if (played.length < 14 && ['b', 'n'].includes(move.piece) && move.from[1] === (white ? '1' : '8')) {
      return advise('hintDevelop');
    }
    return advise('hintGeneral');
  }

  function reactToMove(move, contact, guardianKey) {
    if (move.color !== 'w') return;
    if (guardianKey === 'raven' && game.isCheck()
        && !played.slice(0, -1).some(previous => previous.color === 'w' && /[+#]$/.test(previous.san))) {
      guardian.react(contact);
    }
    if (guardianKey === 'wolf' && move.captured === 'q') {
      guardian.react(contact, () => {
        hall.gust(0);
        audio.play('ragnarGrowl');
      });
    }
  }

  function renderSpeech() {
    if (lesson) {
      $('speech').hidden = true;
      return;
    }
    const trialActive = !!trial;
    const twoPlayers = duo();
    const tavernScene = atTavern();
    const tip = !trialActive && !!hint;
    $('rival').textContent = trialActive ? locale.rivals[0].name
      : tavernScene ? t(tip ? 'chip' : 'tavernKeeper') : rival().name;
    $('strength').textContent = locale.levels[level()];
    const quote = result && !twoPlayers ? resultMessage()
      : trialActive ? trialLine() : tavernScene ? tavern.quote() : opponentLine();
    const showQuote = !tip && Boolean(quote) && (tavernScene || Boolean(result) || dismissedReply !== replyPly());
    const quoteNode = $('quote');
    quoteNode.hidden = !showQuote;
    if (quoteNode.textContent !== quote) quoteNode.textContent = quote;
    $('strength').hidden = tip || trialActive || twoPlayers;
    $('speech-close').hidden = (!twoPlayers && Boolean(result)) || !showQuote;
    const advice = $('advice');
    const adviceLine = tip ? explainHint(hint.move) : '';
    advice.hidden = !tip;
    if (advice.textContent !== adviceLine) advice.textContent = adviceLine;
    const showTrialFeedback = Boolean(trial?.feedback);
    $('trial-feedback').hidden = !showTrialFeedback;
    if (showTrialFeedback) {
      $('trial-feedback').textContent = t(trial.feedback);
      $('trial-feedback').classList.toggle('error', trial.error);
    }
    $('speech').hidden = !tip && !showQuote && !showTrialFeedback;
  }

  function render(animate) {
    const learning = !!lesson;
    const trialActive = !!trial;
    const practicing = learning || trialActive;
    const solved = lesson?.solved || trialSolved();
    const twoPlayers = duo();
    const tavernScene = atTavern();
    const guardianKey = learning || tavernScene ? null : trialActive ? rivals[0] : rivals[enemy()];
    const player = twoPlayers ? game.turn() : 'w';
    const bottom = twoPlayers ? board.orientation() : 'w';
    const ragnarThinking = guardianKey === 'wolf' && !result && game.turn() === 'b' && Boolean(pending);
    const stage = $('stage');
    stage.classList.toggle('learning', learning);
    stage.classList.toggle('ragnar-thinking', ragnarThinking);
    stage.classList.toggle('tavern-match', tavernScene);
    hall.show(guardianKey);
    tavern.show(tavernScene ? (twoPlayers ? 'tavernWelcome' : 'rowanWelcome') : null);
    guardian.show(guardianKey);
    guardian.setThinking(ragnarThinking);
    audio.setScene(tavernScene ? 'tavern' : guardianKey ?? 'lesson');
    $('exercise').hidden = !learning;
    if (learning) {
      const taskCount = lessons[lesson.index].puzzles.length;
      const number = lesson.step + 1;
      $('step').textContent = t('lesson', { number: lesson.index + 1 }) + ' · ' + t('puzzleNumber', { number, total: taskCount });
      $('lesson-title').textContent = lessonText(lesson.index).title;
      $('goal').textContent = lessonText(lesson.index).puzzles[lesson.step][0];
      $('goal').hidden = lesson.solved;
      renderFeedback();
      $('mastery').max = lessons[lesson.index].puzzles.length;
      $('mastery').value = lesson.step + Number(lesson.solved);
    }
    $('floor').textContent = trialActive ? t('grimmTrial') : tavernScene ? t('tavernName') : free() ? t('freeMatch')
      : t('floorOf', { floor: roman[state.floor], total: roman.at(-1) });
    renderSpeech();
    $('match-menu').hidden = practicing || !!result;
    $('tools').hidden = practicing;
    $('return').hidden = !learning;
    $('skip-trial').hidden = !trialActive || solved;
    const hintButton = $('hint');
    const hintLabel = t((!practicing && hint) || trial?.hintUsed ? 'revealHint' : 'hint');
    if ($('hint-label').textContent !== hintLabel) $('hint-label').textContent = hintLabel;
    const showHintCount = twoPlayers && Boolean(state.friend.hintsLeft);
    const remaining = showHintCount ? state.friend.hintsLeft[player] : 0;
    const hintCount = $('hint-count');
    hintCount.hidden = !showHintCount;
    if (showHintCount) hintCount.textContent = remaining + '/' + friendHintLimit;
    const hintDescription = showHintCount
      ? t('friendHintCount', { action: hintLabel, count: remaining, total: friendHintLimit })
      : hintLabel;
    hintButton.title = hintDescription + ' (H)';
    hintButton.setAttribute('aria-label', hintDescription);
    hintButton.hidden = !!result || solved || (twoPlayers && !showHintCount);
    hintButton.disabled = game.turn() !== player || (twoPlayers && (bottom !== player || !canAskFriendHint()));
    hintButton.setAttribute('aria-disabled', String(hintButton.disabled || thinkingHint));
    $('undo').disabled = !played.length || !!result;
    $('advance').hidden = !solved && !result;
    $('advance').innerHTML = t(trialActive ? 'playGrimm' : result ? 'result' : 'next') + icon('next');
    const statusNode = $('status');
    const line = status(ragnarThinking);
    if (statusNode.textContent !== line) statusNode.textContent = line;
    statusNode.classList.toggle('alert', game.isCheck() && !result && !lesson?.solved);
    $('board').setAttribute('aria-label', t(bottom === 'w' ? 'board' : 'boardBlack'));
    renderPlayerState(twoPlayers, bottom);
    renderHistory();
    const contact = board.render(game, {
      selected, options, last: played.at(-1), hint: hint?.revealed ? hint.move : null, animate, names: locale.names, t,
      target: lesson && !lesson.solved && lesson.index === 0 ? puzzle()[1].slice(2, 4) : null, player
    });
    renderCaptures(animate, contact, bottom);
    guardian.setDefeated(Boolean(result?.win), animate ? contact : 0);
    if (animate) {
      if (guardianKey) reactToMove(animate, contact, guardianKey);
      const file = 'abcdefgh'.indexOf(animate.to[0]);
      const pan = (file - 3.5) * .075;
      audio.play(animate.captured ? 'capture' : 'move', {
        delay: Math.max(0, contact - (animate.captured ? .03 : 0)),
        pan,
        piece: animate.promotion ?? animate.piece
      });
      if (solved || result?.win || result?.winner) audio.play('success', { delay: contact + .12 });
    }
    return contact;
  }

  function play(move) {
    clearSelection();
    const actual = game.move(move);
    if (trial) return playTrial(actual);
    if (lesson) {
      const correct = lessons[lesson.index].mate ? game.isCheckmate() : actual.lan === puzzle()[1];
      if (!correct) {
        game.undo();
        lesson.feedback = 'tryAgain';
        render();
        return;
      }
      lesson.solved = true;
      if (lesson.step + 1 === lessons[lesson.index].puzzles.length && !state.completed.includes(lesson.index)) {
        state.completed.push(lesson.index);
        save();
      }
      played.push(actual);
      render(actual);
      return;
    }
    played.push(actual);
    match().moves.push({ from: actual.from, to: actual.to, promotion: actual.promotion });
    if (duo()) delete state.friend.hint;
    afterMove(actual);
  }

  function choose(sq) {
    selected = sq;
    options = game.moves({ square: sq, verbose: true });
  }
  function select(sq, from) {
    const side = duo() ? game.turn() : 'w';
    if (result || lesson?.solved || trialSolved() || game.turn() !== side || turning || $('dialog').open) return;
    cancelSearch();
    const practicing = !!(lesson || trial);
    if (from && game.get(from)?.color === side) {
      if (practicing) hint = null;
      choose(from);
    }
    if (game.get(sq)?.color === side) {
      if (selected === sq) clearSelection({ keepHint: !practicing });
      else {
        if (practicing && hint?.move.from !== sq) hint = null;
        choose(sq);
        if (!options.length) {
          const message = game.isCheck() ? 'defendKing' : 'noMoves';
          if (lesson) lesson.feedback = message;
          else if (trial) trialFeedback(message, true);
          else notify(message);
        }
      }
    } else {
      const move = options.find(m => m.to === sq);
      if (move?.promotion) return promote(move);
      if (move) return play(move);
      if (lesson) lesson.feedback = selected ? 'illegal' : 'chooseWhite';
      else if (trial) trialFeedback(selected ? 'illegal' : 'chooseWhite', true);
      else if (!selected) notify(duo() ? 'choosePiece' : 'chooseToSee');
      else if (!options.length) notify('noMoves');
    }
    render();
  }

  function undo() {
    if (lesson || trial || result || !played.length) return;
    cancelSearch();
    guardian.clearReaction();
    hall.gust();
    clearSelection();
    // Against the bot, take back the bot's reply too. With a friend, take back one move.
    do {
      game.undo();
      played.pop();
      match().moves.pop();
    } while (!duo() && game.turn() === 'b' && played.length);
    if (duo()) delete state.friend.hint;
    lastReply = 0;
    dismissedReply = null;
    save();
    render();
    turnBoard();
  }

  async function search(forHint) {
    cancelSearch();
    const request = new AbortController();
    pending = request;
    thinkingHint = forHint;
    if (forHint || !rowanMatch()) render();
    let move;
    try {
      const delay = new Promise(resolve => setTimeout(resolve, forHint ? 180 : 740));
      // Yield before calculating so that the last move is visible immediately.
      await new Promise(resolve => setTimeout(resolve, 55));
      if (request.signal.aborted) return;
      move = await window.findMove(game.fen(), forHint ? 2 : level(), request.signal);
      await delay;
    } catch {
      if (!request.signal.aborted) {
        move = game.moves({ verbose: true })[0];
        notify('searchInterrupted');
      }
    }
    if (request.signal.aborted) return;
    pending = null;
    thinkingHint = false;
    if (!move) return render();
    if (forHint) showHint(move, false);
    else play(move);
  }
  function startOpponent() {
    if ($('stage').hidden || lesson || duo() || result || $('dialog').open || pending || game.turn() !== 'b') return;
    if (trial) replyInTrial();
    else search(false);
  }
  function setHint(move, revealed) {
    const legal = game.moves({ square: move.from, verbose: true });
    const candidate = legal.find(m => m.to === move.to && m.promotion === move.promotion);
    hint = candidate ? { move: candidate, revealed } : null;
    if (candidate && revealed) {
      selected = candidate.from;
      options = legal;
    }
    return candidate;
  }
  function showHint(move, revealed = true) {
    const twoPlayers = duo();
    if (twoPlayers && !canAskFriendHint()) return;
    const candidate = setHint(move, revealed);
    if (twoPlayers && candidate) {
      const { from, to, promotion, color } = candidate;
      if (!state.friend.hint) state.friend.hintsLeft[color]--;
      state.friend.hint = { from, to, promotion, revealed };
      save();
    }
    if (lesson) lesson.feedback = hint ? 'hint' : null;
    render();
  }
  function suggest() {
    if ((!duo() && game.turn() !== 'w') || turning || result || lesson?.solved || trialSolved() || thinkingHint) return;
    if (duo() && !canAskFriendHint()) return;
    if (trial) {
      const isCapture = played.length > 0;
      const reveal = trial.hintUsed;
      trialFeedback(reveal ? (isCapture ? 'trialShowCapture' : 'trialShowFork')
        : (isCapture ? 'trialHintCapture' : 'trialHintFork'));
      trial.hintUsed = true;
      if (reveal) showHint(grimmTrial.moves[played.length]);
      else render();
    } else if (lesson) {
      const code = puzzle()[1];
      showHint({ from: code.slice(0, 2), to: code.slice(2, 4), promotion: code[4] });
    } else if (hint) {
      showHint(hint.move);
    } else if (duo() && state.friend.hint) {
      showHint(state.friend.hint, state.friend.hint.revealed);
    } else {
      clearSelection();
      search(true);
    }
  }

  function startGrimmTrial() {
    setHistoryOpen(false);
    cancelSearch();
    $('dialog').close();
    enterStage();
    guardian.show(null);
    lesson = null;
    result = null;
    trial = { hintUsed: false, feedback: null, error: false };
    placeBoard();
    clearSelection();
    game = new Chess(grimmTrial.fen);
    played = [];
    dismissedReply = null;
    $('painting').style.setProperty('--hall-painting', 'url("assets/' + rivals[0] + '.png")');
    render();
    focusBoard();
  }

  function trialFeedback(key, error = false) {
    trial.feedback = key;
    trial.error = error;
  }

  function playTrial(move) {
    const expected = grimmTrial.moves[played.length];
    if (move.from !== expected.from || move.to !== expected.to) {
      game.undo();
      trialFeedback(played.length ? 'trialMissCapture' : 'trialMissFork', true);
      render();
      return;
    }
    played.push(move);
    trial.hintUsed = false;
    trialFeedback(null);
    const solved = trialSolved();
    if (solved) {
      state.grimmTrialSeen = true;
      save();
    }
    render(move);
    if (solved) $('advance').focus({ preventScroll: true });
    else startOpponent();
  }

  async function replyInTrial() {
    const request = new AbortController();
    pending = request;
    await new Promise(resolve => setTimeout(resolve, 570));
    if (request.signal.aborted) return;
    pending = null;
    play(grimmTrial.moves[played.length]);
  }

  function finishTrial() {
    state.grimmTrialSeen = true;
    state.mode = 'tower';
    state.floor = 0;
    loadMatch();
    focusBoard();
  }

  function returnToMatch() {
    if (tower()) openFloor(state.floor);
    else loadMatch();
  }

  function modal(title, body, kind = '') {
    clearTimeout(resultTimer);
    cancelSearch();
    if (!$('stage').hidden) render();
    $('dialog').className = kind;
    $('notice').hidden = true;
    $('modal').innerHTML = '<h2 id="modal-heading">' + title + '</h2>' + body;
    if (!$('dialog').open) $('dialog').showModal();
    $('dialog').scrollTop = 0;
    $('dialog').querySelector('.close').focus({ preventScroll: true });
  }
  function dismiss() {
    $('dialog').close();
    startOpponent();
  }
  function action(label, click, cls = 'metal lit', container = $('modal')) {
    const button = document.createElement('button');
    button.className = cls;
    button.textContent = label;
    button.onclick = click;
    container.append(button);
    return button;
  }
  function promote(move) {
    modal(t('promotion'), '<p>' + t('choosePromotion') + '</p><div id="promotions"></div>');
    for (const type of ['q', 'r', 'b', 'n']) {
      const button = action(locale.names[type], () => {
        dismiss();
        play({ from: move.from, to: move.to, promotion: type });
      }, 'choice');
      button.insertAdjacentHTML('afterbegin', '<i class="sprite w' + type + '"></i>');
      $('promotions').append(button);
    }
  }

  function showTower() {
    modal(t('title'), '<p>' + t('towerIntro') + '</p>' +
      '<div class="eyebrow">' + t('towerWins', { wins: state.wins, total: rivals.length }) + '</div>' +
      '<div id="tower-rows"></div>', 'map');
    const rows = $('tower-rows');
    locale.rivals.forEach((opponent, i) => {
      const locked = i > state.wins;
      const won = i < state.wins;
      const { turn, ended } = locked || won ? {} : towerMatchSummary(i);
      const info = locked ? t('locked') : won ? t('cleared') : ended ? t(ended)
        : turn ? t('resume') : locale.levels[i];
      const button = action('', () => {
        if (locked) return;
        openFloor(i);
      }, 'choice row', rows);
      button.disabled = locked;
      button.innerHTML = '<b>' + roman[i] + '</b><span>' + opponent.name + '<small>' + opponent.hall +
        ' · ' + info + '</small></span>' + icon(locked ? 'lock' : won ? 'done' : 'next');
    });
    const trialButton = action(t('grimmTrial'), startGrimmTrial, 'choice row trial-banner', rows);
    trialButton.insertAdjacentHTML('beforeend', icon('next'));
  }

  function showMatchMenu() {
    if (result || lesson || trial) return;
    modal(t('matchMenu'), '');
    action(t('keepPlaying'), dismiss);
    const resign = action(t('resign'), confirmResignation, 'link resign-action');
    resign.insertAdjacentHTML('afterbegin', icon('flag'));
  }

  function confirmResignation() {
    // With a friend, the player whose move it is resigns.
    const side = duo() ? game.turn() : null;
    const details = side ? (side === 'w' ? 'whiteResignDetails' : 'blackResignDetails') : 'resignDetails';
    modal(t('confirmResign'), '<p>' + t(details) + '</p>');
    action(t('keepPlaying'), dismiss);
    action(t('resign'), () => {
      match().resigned = side ?? true;
      clearSelection();
      afterMove();
    }, 'link resign-action');
  }

  function showSettings() {
    modal(t('settings'), `
      <div class="setting-row">
        <label for="language" data-text="language">${t('language')}</label>
        <select id="language" class="metal">
          <option value="en" lang="en">English</option>
          <option value="uk" lang="uk">Українська</option>
        </select>
      </div>
      <div class="setting-row">
        <label for="board-view" data-text="boardView">${t('boardView')}</label>
        <select id="board-view" class="metal">
          <option value="perspective" data-text="boardPerspective">${t('boardPerspective')}</option>
          <option value="flat" data-text="boardFlat">${t('boardFlat')}</option>
        </select>
      </div>
      <div class="setting-row">
        <label for="show-coordinates" data-text="showCoordinates">${t('showCoordinates')}</label>
        <input id="show-coordinates" type="checkbox">
      </div>
      <div class="setting-row">
        <label for="sound-enabled" data-text="sound">${t('sound')}</label>
        <input id="sound-enabled" type="checkbox">
      </div>
      <div class="setting-row volume-setting">
        <label for="master-volume" data-text="volume">${t('volume')}</label>
        <output id="volume-value" for="master-volume" aria-hidden="true"></output>
        <input id="master-volume" type="range" min="0" max="100">
      </div>
    `, 'settings');
    $('modal-heading').dataset.text = 'settings';

    const language = $('language');
    language.value = state.language;
    language.onchange = () => {
      if (!supports(language.value)) return;
      applyLanguage(language.value);
      save();
      if (!$('stage').hidden) render();
    };

    const view = $('board-view');
    view.value = state.boardView;
    view.onchange = () => {
      state.boardView = view.value;
      board.setView(state.boardView);
      save();
    };

    const coordinates = $('show-coordinates');
    coordinates.checked = state.coordinates;
    coordinates.onchange = () => {
      state.coordinates = coordinates.checked;
      board.setCoordinates(state.coordinates);
      save();
    };

    const sound = $('sound-enabled');
    sound.checked = state.sound;
    sound.onchange = () => {
      state.sound = sound.checked;
      audio.setVolume(volumeLevel());
      save();
      audio.play('move');
    };

    const slider = $('master-volume');
    const value = $('volume-value');
    function showVolume() {
      value.value = state.volume + '%';
      slider.setAttribute('aria-valuetext', value.value);
    }
    slider.value = state.volume;
    showVolume();
    slider.oninput = () => {
      state.volume = slider.valueAsNumber;
      showVolume();
      audio.setVolume(volumeLevel());
    };
    slider.onchange = () => {
      save();
      audio.play('move');
    };
  }

  function duelName(opponent) {
    return opponent === 'rowan' ? t('rowan') : locale.rivals[opponent].name;
  }

  function showDuel(selection) {
    const saved = state.free;
    const useSaved = free() || saved.moves.length;
    let pick = selection?.pick ?? (useSaved ? saved.enemy : enemy());
    let difficulty = selection?.difficulty ?? (useSaved ? saved.level : level());
    modal(t('vsBot'), '<p>' + t('duelIntro') + '</p>' +
      '<div class="eyebrow">' + t('opponent') + '</div><div class="picks" id="enemies"></div>' +
      '<div class="eyebrow">' + t('difficulty') + '</div><div class="picks" id="levels"></div><p id="sample"></p>', 'duel');
    function refresh() {
      for (const option of $('enemies').children) {
        option.setAttribute('aria-pressed', String(option.dataset.enemy === String(pick)));
      }
      Array.from($('levels').children).forEach((item, i) => item.setAttribute('aria-pressed', String(i === difficulty)));
      const line = pick === 'rowan' ? t('rowanWelcome') : locale.rivals[pick].intro[difficulty];
      $('sample').textContent = t('quote', { line });
    }
    for (const [opponent, painting] of [['rowan', 'tavern'], ...rivals.entries()]) {
      const option = action(duelName(opponent), () => { pick = opponent; refresh(); }, 'choice', $('enemies'));
      option.dataset.enemy = opponent;
      const art = document.createElement('i');
      art.style.backgroundImage = 'url("assets/' + painting + '.png")';
      option.prepend(art);
    }
    locale.levels.forEach((name, i) => {
      $('levels').append(action(name, () => { difficulty = i; refresh(); }, 'choice'));
    });
    refresh();
    function start() {
      state.mode = 'free';
      state.free = { ...emptyMatch(), enemy: pick, level: difficulty };
      loadMatch();
    }
    const ongoing = saved.moves.length && !saved.resigned && !(free() && result);
    action(t('startMatch'), () => {
      if (!ongoing) return start();
      modal(t('newMatch'), '<p>' + t('replaceMatch') + '</p>');
      action(t('startOver'), start);
      action(t('back'), () => showDuel({ pick, difficulty }), 'link');
    });
    if (ongoing) {
      action(t('resume') + ' · ' + duelName(saved.enemy) + ' · ' + locale.levels[saved.level], () => {
        state.mode = 'free';
        loadMatch();
      }, 'link');
    }
    if (free()) action(t('returnTower'), () => openFloor(state.floor), 'link');
  }

  function friendModeButtons(withHints, container = $('modal')) {
    const choices = document.createElement('div');
    choices.className = 'friend-modes';
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', t('friendHints'));
    container.append(choices);
    const enabled = action(t('friendHintsOn', { count: friendHintLimit }), () => selectMode(true), 'choice', choices);
    const disabled = action(t('friendHintsOff'), () => selectMode(false), 'choice', choices);
    function selectMode(allowHints) {
      withHints = allowHints;
      enabled.setAttribute('aria-pressed', String(withHints));
      disabled.setAttribute('aria-pressed', String(!withHints));
    }
    selectMode(withHints);
    return () => withHints;
  }

  function startFriend(withHints) {
    state.mode = 'friend';
    state.friend = { ...emptyMatch(), hintsLeft: withHints ? friendHintBudget() : null };
    loadMatch();
  }

  function showFriend(withHints = state.friend.hintsLeft !== null) {
    modal(t('tavernName'),
      '<img class="tavern-preview" src="assets/tavern.png" width="1774" height="887" alt="">' +
      '<div class="friend-setup"><p>' + t('friendIntro') + '</p></div>', 'friend-intro');
    const selectedMode = friendModeButtons(withHints, document.querySelector('.friend-setup'));
    const { turn, ended } = friendMatchSummary();
    const ongoing = Boolean(turn) && !ended;
    action(t('startMatch'), () => {
      const allowHints = selectedMode();
      if (!ongoing) return startFriend(allowHints);
      modal(t('newMatch'), '<p>' + t('replaceFriendMatch') + '</p>');
      action(t('startOver'), () => startFriend(allowHints));
      action(t('back'), () => showFriend(allowHints), 'link');
    });
    if (ongoing) {
      action(t('resume') + ' · ' + t(turn === 'w' ? 'whiteToMove' : 'blackToMove'), () => {
        state.mode = 'friend';
        loadMatch();
      }, 'link');
    }
    if (friend()) action(t('returnTower'), () => openFloor(state.floor), 'link');
  }

  function showResult() {
    const summit = tower() && result.win && state.floor === rivals.length - 1;
    const next = tower() && result.win && !summit;
    const title = t(summit ? 'summit' : result.title);
    let message = resultMessage();
    if (summit) message += ' ' + t('summitMessage');
    if (next) message += ' ' + t('unlockedFloor', { hall: locale.rivals[state.floor + 1].hall });
    modal(title, '<p>' + message + '</p>', summit ? 'map finale' : '');
    if (next) action(t('climb', { floor: roman[state.floor + 1] }), () => { state.floor++; loadMatch(); });
    if (summit) action(t('towerMap'), showTower);
    const selectedMode = duo() ? friendModeButtons(state.friend.hintsLeft !== null) : null;
    action(t('rematch'), () => {
      if (selectedMode) return startFriend(selectedMode());
      Object.assign(match(), emptyMatch());
      loadMatch();
    }, next || summit ? 'link' : 'metal lit');
    action(t('viewBoard'), dismiss, 'link');
    if (free()) action(t('chooseOpponent'), () => showDuel(), 'link');
  }

  // Chip plays against a guardian. In a friend game the card shows the colour at the bottom of the board.
  function renderPlayerState(twoPlayers, bottom) {
    let mode = 'waiting';
    if (result?.win || result?.winner === bottom) mode = 'victory';
    else if (lesson?.solved || trialSolved()) mode = 'complete';
    else if (!result && game.turn() === bottom) mode = game.isCheck() ? 'check' : 'ready';
    $('player-card').dataset.playerState = mode;
    $('chip-portrait').hidden = twoPlayers;
    $('side-portrait').hidden = !twoPlayers;
    $('side-portrait').className = 'sprite ' + bottom + 'k';
    $('player-name').textContent = twoPlayers ? colorName(bottom) : t('chip');
    $('player-role').textContent = twoPlayers ? t('playerNumber', { number: bottom === 'w' ? 1 : 2 }) : t('youWhite');
  }

  function renderMaterialGuide() {
    const values = $('material-guide').querySelector('.material-values');
    values.replaceChildren();
    for (const type of ['q', 'r', 'b', 'n', 'p']) {
      const value = document.createElement('span');
      const label = t('pieceValue', { piece: locale.names[type], points: pieceValues[type] });
      value.setAttribute('role', 'img');
      value.setAttribute('aria-label', label);
      value.title = label;
      const glyph = document.createElement('i');
      glyph.className = 'capture-icon';
      glyph.setAttribute('aria-hidden', 'true');
      glyph.textContent = pieceGlyphs[type];
      const number = document.createElement('span');
      number.textContent = pieceValues[type];
      number.setAttribute('aria-hidden', 'true');
      value.append(glyph, number);
      values.append(value);
    }
  }

  function renderCaptures(animate, contact = 0, bottom = 'w') {
    // The player card holds the captures of the colour at the bottom, the controls hold the other colour.
    const top = bottom === 'w' ? 'b' : 'w';
    const [ownRow] = captureRows[bottom];
    const [otherRow] = captureRows[top];
    if (ownRow.parentElement !== $('player-capture-slot')) {
      $('player-capture-slot').append(ownRow);
      $('rival-capture-slot').append(otherRow);
    }
    const taken = { w: {}, b: {} };
    for (const { color, captured } of played) {
      if (captured) taken[color][captured] = (taken[color][captured] || 0) + 1;
    }
    const hasCaptures = played.some(move => move.captured);
    let balance = 0;
    if (!lesson && !trial) {
      for (const rank of game.board()) {
        for (const piece of rank) {
          if (piece) balance += (piece.color === 'w' ? 1 : -1) * pieceValues[piece.type];
        }
      }
    }

    for (const color of ['w', 'b']) {
      const counts = Object.entries(taken[color]).sort(([a], [b]) => pieceValues[b] - pieceValues[a] || a.localeCompare(b));
      const key = state.language + JSON.stringify(counts);
      const labels = counts.map(([type, count]) => locale.names[type] + (count > 1 ? ' ×' + count : ''));
      const total = counts.reduce((sum, [, count]) => sum + count, 0);
      const points = color === 'w' ? balance : -balance;
      const signed = points > 0 ? '+' + points : points < 0 ? '−' + Math.abs(points) : '0';
      for (const row of captureRows[color]) {
        row.hidden = !!lesson;
        if (row.hidden) continue;
        const pieces = row.querySelector('.capture-pieces');
        const changed = pieces.dataset.counts !== key;
        pieces.hidden = !counts.length;
        pieces.disabled = !!trial;
        pieces.title = t('captureDetails');
        pieces.dataset.summary = t('capturedShort', { count: total });
        pieces.setAttribute('aria-label', [t('captureHistory'), ...labels].join('. '));
        if (changed) {
          pieces.dataset.counts = key;
          pieces.replaceChildren();
          for (const [type, count] of counts) {
            const group = document.createElement('span');
            group.className = 'captured-piece';
            group.dataset.piece = type;
            group.title = locale.names[type] + (count > 1 ? ' ×' + count : '');
            group.setAttribute('role', 'img');
            group.setAttribute('aria-label', group.title);
            const glyph = document.createElement('i');
            glyph.className = 'capture-icon';
            glyph.setAttribute('aria-hidden', 'true');
            glyph.textContent = pieceGlyphs[type];
            group.append(glyph);
            if (count > 1) {
              const amount = document.createElement('span');
              amount.className = 'capture-count';
              amount.textContent = '×' + count;
              amount.setAttribute('aria-hidden', 'true');
              group.append(amount);
            }
            pieces.append(group);
          }
        }
        if (changed && animate?.captured && animate.color === color && !reducedMotion.matches
            && row.getClientRects().length) {
          const group = pieces.querySelector('[data-piece="' + animate.captured + '"]');
          if (group) {
            const effect = group.getClientRects().length ? group : pieces;
            effect.style.setProperty('--capture-delay', Math.max(0, contact) + 's');
            effect.classList.add('capture-new');
            effect.addEventListener('animationend', () => {
              effect.classList.remove('capture-new');
              effect.style.removeProperty('--capture-delay');
            }, { once: true });
          }
        }
        row.querySelector('.capture-empty').hidden = counts.length > 0;
        const advantage = row.querySelector('.material-ahead');
        advantage.hidden = !!trial || (color === bottom ? !hasCaptures && balance === 0 : points <= 0);
        advantage.dataset.balance = points > 0 ? 'ahead' : points < 0 ? 'behind' : 'level';
        advantage.querySelector('.material-value').textContent = signed;
        const label = t('materialBalance', { points: signed });
        advantage.title = label;
        advantage.setAttribute('aria-label', label);
      }
    }
  }

  function renderHistory(follow = false) {
    if ($('match-history').hidden) return;
    const body = $('history-moves');
    const scroll = $('history-scroll');
    const atBottom = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 28;
    const notation = played.map(move => move.san).join(' ');
    const changed = body.dataset.moves !== notation;
    if (changed) {
      body.dataset.moves = notation;
      body.replaceChildren();
      for (let index = 0; index < played.length; index += 2) {
        const row = body.insertRow();
        const number = document.createElement('th');
        number.scope = 'row';
        number.textContent = index / 2 + 1;
        row.append(number);
        for (let offset = 0; offset < 2; offset++) {
          const cell = row.insertCell();
          cell.textContent = played[index + offset]?.san || '…';
          if (index + offset === played.length - 1) {
            cell.className = 'latest-move';
            cell.setAttribute('aria-current', 'true');
          }
        }
      }
      const hasMoves = played.length > 0;
      $('history-first').hidden = hasMoves;
      scroll.hidden = !hasMoves;
      $('history-notation').hidden = !hasMoves;
    }
    if (follow || (changed && atBottom)) scroll.scrollTop = scroll.scrollHeight;
  }

  function setHistoryOpen(open, trigger = $('log')) {
    const panel = $('match-history');
    if (panel.hidden === !open) return;
    const hadFocus = panel.contains(document.activeElement);
    panel.hidden = !open;
    for (const button of [$('log'), ...document.querySelectorAll('.capture-pieces')]) {
      button.setAttribute('aria-expanded', String(open));
    }
    if (open) {
      historyTrigger = trigger;
      historyWindow.open();
      renderHistory(true);
      $('history-close').focus({ preventScroll: true });
      if (getComputedStyle(panel).position !== 'fixed') panel.scrollIntoView({ block: 'end' });
    } else {
      historyWindow.close();
      if (hadFocus) {
        const target = historyTrigger?.getClientRects().length && !historyTrigger.disabled ? historyTrigger : $('log');
        target.focus({ preventScroll: true });
      }
    }
  }

  function toggleHistory() {
    if (!$('tools').hidden) setHistoryOpen($('match-history').hidden);
  }

  function showLessons() {
    const progress = t('courseProgress', { done: state.completed.length, total: lessons.length });
    modal(t('chessLessons'), '<p>' + progress + '</p><div id="curriculum"></div>', 'school');
    lessons.forEach((item, i) => {
      const done = state.completed.includes(i);
      const button = action('', () => startLesson(i, 0), 'choice row');
      const label = t('lesson', { number: i + 1 }) + (done ? ' · ' + t('lessonSolved') : '');
      button.innerHTML = '<i class="sprite w' + item.icon + '"></i><span><small>' + label +
        '</small>' + lessonText(i).title + '</span>' + icon(done ? 'done' : 'next');
      $('curriculum').append(button);
    });
    if (lesson) action(t('backToMatch'), returnToMatch, 'link');
  }
  function puzzle() { return lessons[lesson.index].puzzles[lesson.step]; }
  function renderFeedback() {
    const key = lesson.feedback;
    const hintNote = key === 'hint';
    let message = '';
    if (lesson.solved) {
      message = t('correct') + ' ' + lessonText(lesson.index).puzzles[lesson.step][1];
    } else if (hintNote && hint?.revealed) {
      const { from, to, promotion } = hint.move;
      message = from + ' → ' + to + (promotion ? ' · ' + locale.names[promotion] : '');
    } else if (key && !hintNote) {
      message = t(key);
    }
    $('feedback').textContent = message;
    $('feedback').classList.toggle('error', !!key && !hintNote && !lesson.solved);
  }
  function startLesson(index, step) {
    setHistoryOpen(false);
    cancelSearch();
    $('dialog').close();
    const cameFromMenu = enterStage();
    clearSelection();
    lesson = { index, step, solved: false, feedback: null };
    trial = null;
    result = null;
    placeBoard();
    played = [];
    game = new Chess(puzzle()[0]);
    render();
    if (cameFromMenu) focusBoard();
  }

  $('advance').onclick = () => {
    if (trialSolved()) return finishTrial();
    if (result) return showResult();
    const { index, step } = lesson;
    if (step + 1 < lessons[index].puzzles.length) return startLesson(index, step + 1);
    const remaining = lessons.findIndex((_, i) => !state.completed.includes(i));
    const next = index + 1 < lessons.length ? index + 1 : remaining;
    const summary = remaining < 0 ? t('allSolved') : t('lessonsDone', { done: state.completed.length, total: lessons.length });
    modal(t('lessonComplete'), '<p>' + lessonText(index).title + '</p><p>' + summary + '</p>');
    if (next >= 0 && remaining >= 0) action(t('next') + ' · ' + lessonText(next).title, () => startLesson(next, 0));
    action(t('backToMatch'), returnToMatch, remaining < 0 ? 'metal lit' : 'link');
    action(t('allLessons'), showLessons, 'link');
  };
  $('match-menu').onclick = showMatchMenu;
  $('speech-close').onclick = () => {
    if (atTavern()) tavern.dismissQuote();
    else dismissedReply = replyPly();
    renderSpeech();
    focusBoard();
  };
  $('home-button').onclick = showHome;
  $('home-settings').onclick = showSettings;
  $('stage-settings').onclick = showSettings;
  $('home-campaign').onclick = () => {
    if (state.wins === rivals.length) return showTower();
    openFloor(campaignFloor());
  };
  $('home-lessons').onclick = () => {
    if (!lesson) return showLessons();
    enterStage();
    render();
    focusBoard();
  };
  $('home-duel').onclick = () => showDuel();
  $('home-friend').onclick = () => showFriend();
  $('home-map').onclick = showTower;
  $('tower').onclick = showTower;
  $('return').onclick = returnToMatch;
  $('skip-trial').onclick = finishTrial;
  $('log').onclick = toggleHistory;
  for (const button of document.querySelectorAll('.capture-pieces')) {
    button.addEventListener('click', () => {
      if (!$('tools').hidden) setHistoryOpen($('match-history').hidden, button);
    });
  }
  $('history-close').onclick = () => setHistoryOpen(false);
  reducedMotion.addEventListener('change', () => {
    if (!reducedMotion.matches) return;
    for (const effect of document.querySelectorAll('.capture-new')) {
      effect.classList.remove('capture-new');
      effect.style.removeProperty('--capture-delay');
    }
  });
  $('hint').onclick = suggest;
  $('undo').onclick = undo;
  $('close').onclick = dismiss;
  $('dialog').addEventListener('cancel', e => { e.preventDefault(); dismiss(); });
  $('dialog').addEventListener('click', e => {
    if (e.target !== $('dialog')) return;
    const rect = $('dialog').getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dismiss();
  });
  document.addEventListener('keydown', e => {
    if ($('stage').hidden || $('dialog').open || $('material-guide').matches(':popover-open')
        || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.code === 'KeyH') suggest();
    if (e.code === 'KeyU') undo();
    if (e.code === 'KeyL') toggleHistory();
    if (e.key === 'Escape') {
      if (!$('match-history').hidden) {
        setHistoryOpen(false);
        return;
      }
      if (hall.dismissNote()) return;
      cancelSearch();
      clearSelection();
      render();
      startOpponent();
    }
  });

  for (let i = 0; i < 30; i++) {
    const particle = document.createElement('i');
    particle.style.left = Math.random() * 100 + '%';
    particle.style.animationDelay = -Math.random() * 12 + 's';
    particle.style.animationDuration = 5 + Math.random() * 9 + 's';
    $('dust').append(particle);
  }
  for (let i = 0; i < 13; i++) {
    const ember = document.createElement('i');
    ember.style.left = 47 + Math.random() * 51 + '%';
    ember.style.top = 53 + Math.random() * 45 + '%';
    ember.style.animationDelay = -Math.random() * 11 + 's';
    ember.style.animationDuration = 7 + Math.random() * 6 + 's';
    $('home-embers').append(ember);
  }
  applyLanguage(state.language);
  cover.setVisible(true);
})();
