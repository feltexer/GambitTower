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
  const emptyMatch = () => ({ moves: [], resigned: false });
  const cleanStart = () => ({
    mode: 'tower', floor: 0, wins: 0, floors: rivals.map(emptyMatch),
    free: { ...emptyMatch(), enemy: 0, level: 0 }, completed: [], sound: true, language: defaultLanguage, grimmTrialSeen: false
  });

  function restore() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey));
      const validIndex = i => Number.isInteger(i) && i >= 0 && i < rivals.length;
      if (data && ['tower', 'free'].includes(data.mode) && validIndex(data.floor)
          && validIndex(data.free.enemy) && validIndex(data.free.level)
          && Number.isInteger(data.wins) && data.wins >= data.floor && data.wins <= rivals.length
          && Array.isArray(data.completed) && Array.isArray(data.floors)
          && data.floors.length === rivals.length && [...data.floors, data.free].every(m => Array.isArray(m.moves))) {
        data.completed = lessons.map((_, i) => i).filter(i => data.completed.includes(i));
        data.language = supports(data.language) ? data.language : defaultLanguage;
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
  const free = () => state.mode === 'free';
  const match = () => free() ? state.free : state.floors[state.floor];
  const enemy = () => free() ? state.free.enemy : state.floor;
  const rival = () => locale.rivals[enemy()];
  const taunts = () => locale.lines[level()];
  const floorName = index => t('floor', { floor: roman[index] });
  const level = () => free() ? state.free.level : state.floor;
  const board = window.createBoard(select);
  let game, played, selected, options, hint, result, lesson, trial, pending;
  let thinkingHint = false;
  let lastReply = 0;
  let audio, noise;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const hall = window.createMoonlitHall({ sound, translate: t });

  function applyLanguage(code) {
    state.language = code;
    locale = locales[code];
    document.documentElement.lang = code;
    document.title = t('pageTitle');
    $('language').value = code;

    for (const element of document.querySelectorAll('[data-text]')) {
      element.textContent = t(element.dataset.text);
    }
    for (const element of document.querySelectorAll('[data-label]')) {
      element.setAttribute('aria-label', t(element.dataset.label));
    }
    $('tower').title = t('openTower');
    $('chip-portrait').alt = t('chipPortrait');
    $('hint').title = t('hint') + ' (H)';
    $('undo').title = t('undo') + ' (U)';
    $('log').title = t('log');
    $('resign').title = t('resign');
    $('close').title = t('close');
    $('hall-note-close').title = t('close');
    hall.updateLanguage();
    if (!$('notice').hidden && noticeMessage) $('notice').textContent = t(noticeMessage);
    volume();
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

  function renderHome() {
    const floor = campaignFloor();
    const started = state.wins > 0 || state.floors.some(entry => entry.moves.length || entry.resigned);
    $('home-campaign-title').textContent = state.wins === rivals.length ? t('returnTower')
      : t(started ? 'continueClimb' : 'startClimb');
    $('home-floor').textContent = state.wins === rivals.length ? t('summit')
      : floorName(floor) + ' · ' + (offerGrimmTrial() ? t('grimmTrial') : locale.rivals[floor].hall);
    $('home-lessons-title').textContent = t(lesson ? 'resumeLesson' : 'lessons');
    $('home-progress').textContent = lesson ? lessonText(lesson.index).title
      : t('lessonsDone', { done: state.completed.length, total: lessons.length });
    $('home-wins').textContent = state.wins + ' / ' + rivals.length;
    $('home-wins').setAttribute('aria-label', t('towerWins', { wins: state.wins, total: rivals.length }));
  }

  function enterStage() {
    if (!$('stage').hidden) return false;
    $('game-nav').append($('preferences'));
    $('home').hidden = true;
    $('stage').hidden = false;
    window.scrollTo(0, 0);
    return true;
  }

  function focusBoard() {
    if (!$('dialog').open) $('board').querySelector('[tabindex="0"]').focus({ preventScroll: true });
  }

  function showHome() {
    cancelSearch();
    hall.setVisible(false);
    $('notice').hidden = true;
    renderHome();
    $('home-settings').append($('preferences'));
    $('stage').hidden = true;
    $('home').hidden = false;
    window.scrollTo(0, 0);
    $('home-campaign').focus({ preventScroll: true });
  }

  // Brief envelopes separate a wood tap, a paper scrape and a hollow knock.
  const cues = {
    move:    { tones: [155], body: .075, gain: .10, noise: [850, .055, .056] },
    capture: { tones: [211, 115], body: .09, gain: .12, noise: [670, .08, .10] },
    success: { tones: [392, 523, 784], body: .58, gain: .10, gap: .13 },
    snuff:   { noise: [820, .24, .12] },
    flame:   { noise: [1400, .14, .09] },
    folio:   { noise: [2160, .17, .095] },
    knock:   { tones: [129, 128, 112], body: .105, gain: .12, gap: .14, noise: [405, .055, .075] },
    moon:    { tones: [293.66, 440, 523.25], body: .61, gain: .035, gap: .10 }
  };

  function envelope(start, duration, volume) {
    const gain = audio.createGain();
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + .006);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    gain.connect(audio.destination);
    return gain;
  }

  function playNoise(start, center, duration, volume) {
    if (!noise) {
      noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * .28), audio.sampleRate);
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const source = audio.createBufferSource(), filter = audio.createBiquadFilter();
    source.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = center;
    filter.Q.value = .75;
    source.connect(filter).connect(envelope(start, duration, volume));
    source.start(start);
    source.stop(start + duration);
  }

  function sound(kind, delay = 0) {
    if (!state.sound || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const cue = cues[kind];
      const start = audio.currentTime + delay;
      if (cue.noise) playNoise(start, ...cue.noise);
      cue.tones?.forEach((hz, i) => {
        const osc = audio.createOscillator(), at = start + i * (cue.gap ?? .019);
        osc.type = cue.body > .25 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(hz, at);
        if (cue.body < .25) osc.frequency.exponentialRampToValueAtTime(hz * .65, at + .06);
        osc.connect(envelope(at, cue.body, cue.gain));
        osc.start(at);
        osc.stop(at + cue.body);
      });
    } catch { /* Audio may be disabled by browser policy. */ }
  }

  function volume() {
    const label = t(state.sound ? 'mute' : 'unmute');
    $('volume').title = label;
    $('volume').setAttribute('aria-label', label);
    $('volume').setAttribute('aria-pressed', String(state.sound));
    $('volume').innerHTML = icon(state.sound ? 'sound' : 'mute');
  }

  function clearSelection() {
    selected = null;
    options = [];
    hint = null;
  }

  function cancelSearch() {
    pending?.abort();
    pending = null;
    thinkingHint = false;
  }

  function loadMatch() {
    cancelSearch();
    $('dialog').close();
    const cameFromMenu = enterStage();
    lesson = null;
    trial = null;
    clearSelection();
    game = new Chess();
    played = [];
    try {
      for (const move of match().moves) {
        if (!move || typeof move !== 'object' || game.isGameOver()) throw Error('Invalid save');
        played.push(game.move(move));
      }
    } catch {
      Object.assign(match(), emptyMatch());
      game = new Chess();
      played = [];
      notify('invalidSave');
    }
    $('painting').style.backgroundImage = 'url("assets/' + rivals[enemy()] + '.png")';
    lastReply = 0;
    afterMove();
    if (cameFromMenu) focusBoard();
  }

  function outcome() {
    if (match().resigned) return { win: false, title: 'resigned', cause: 'botWin' };
    if (game.isCheckmate()) {
      const win = game.turn() === 'b';
      return { win, title: win ? 'victory' : 'defeat', cause: win ? 'rivalDefeat' : 'botWin' };
    }
    let cause;
    if (game.isStalemate()) cause = 'stalemate';
    else if (game.isThreefoldRepetition()) cause = 'repetition';
    else if (game.isDrawByFiftyMoves()) cause = 'fiftyMoves';
    else if (game.isInsufficientMaterial()) cause = 'insufficientMaterial';
    return cause ? { win: false, title: 'draw', cause } : null;
  }

  function afterMove(animate) {
    result = outcome();
    if (result?.win && !free()) state.wins = Math.max(state.wins, state.floor + 1);
    save();
    if (!result && game.turn() === 'w') lastReply = played.length;
    render(animate);
    if (result) {
      if (result.win && animate) sound('success');
      showResult();
    } else startOpponent();
  }

  function resultMessage() {
    if (result.cause === 'botWin') return taunts().win;
    if (result.cause === 'rivalDefeat') return rival().defeat;
    return t(result.cause);
  }

  function opponentLine() {
    if (result) return resultMessage();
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

  function status() {
    if (trialSolved()) return t('trialComplete');
    if (lesson) return t(lesson.solved ? 'correct' : 'yourTurn');
    if (result) return t(result.title);
    if (game.turn() === 'b') return t(trial ? 'trialWaiting' : game.isCheck() ? 'theirCheck' : 'theirTurn');
    if (thinkingHint) return t('searching');
    if (hint) return locale.names[hint.piece] + '  ' + hint.from + ' → ' + hint.to;
    return t(game.isCheck() ? 'yourCheck' : 'yourTurn');
  }

  function explainHint(move) {
    if (move.san.endsWith('#')) return t('hintMate');
    if (move.promotion) return t('hintPromotion', { piece: locale.names[move.promotion] });
    if (move.isCastle()) return t('hintCastle');
    if (game.isCheck()) return t(move.captured ? 'hintAnswerCapture' : 'hintEscape');
    if (move.san.endsWith('+')) return t('hintCheck');
    if (move.captured) return t('hintCapture', { piece: locale.names[move.captured] });
    if (played.length < 14 && move.piece === 'p' && ['d4', 'e4'].includes(move.to)) return t('hintCenter');
    if (played.length < 14 && ['b', 'n'].includes(move.piece) && move.from[1] === '1') return t('hintDevelop');
    return t('hintGeneral');
  }

  function render(animate) {
    const learning = !!lesson;
    const trialActive = !!trial;
    const practicing = learning || trialActive;
    hall.setVisible(!practicing && rivals[enemy()] === 'wolf');
    const solved = lesson?.solved || trialSolved();
    $('stage').classList.toggle('learning', learning);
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
    const tip = !practicing && !!hint;
    $('floor').textContent = trialActive ? t('grimmTrial') : free() ? t('freeMatch')
      : t('floorOf', { floor: roman[state.floor], total: roman.at(-1) });
    $('rival').textContent = trialActive ? locale.rivals[0].name : tip ? t('hint') : rival().name;
    $('strength').textContent = locale.levels[level()];
    const quote = learning ? '' : trialActive ? trialLine() : opponentLine();
    if ($('quote').textContent !== quote) $('quote').textContent = quote;
    $('strength').hidden = tip || trialActive;
    $('quote').hidden = tip;
    $('advice').hidden = !tip;
    if (tip) $('advice').textContent = explainHint(hint);
    $('trial-feedback').hidden = !trial?.feedback;
    if (trial?.feedback) {
      $('trial-feedback').textContent = t(trial.feedback);
      $('trial-feedback').classList.toggle('error', trial.error);
    }
    $('speech').hidden = learning || (!tip && !quote);
    $('tools').hidden = practicing;
    $('return').hidden = !learning;
    $('skip-trial').hidden = !trialActive || solved;
    $('hint').hidden = !!result || solved;
    $('hint').disabled = thinkingHint || game.turn() !== 'w';
    $('undo').disabled = !played.length || !!result;
    $('resign').disabled = !!result;
    $('advance').hidden = !solved && !result;
    $('advance').innerHTML = t(trialActive ? 'playGrimm' : result ? 'result' : 'next') + icon('next');
    $('status').textContent = status();
    $('status').classList.toggle('alert', game.isCheck() && !result && !lesson?.solved);
    $('captures').replaceChildren();
    if (!lesson) {
      for (const move of played.filter(m => m.color === 'w' && m.captured)) {
        const image = document.createElement('i');
        image.className = 'sprite b' + move.captured;
        image.title = locale.names[move.captured];
        $('captures').append(image);
      }
    }
    board.render(game, { selected, options, last: played.at(-1), hint, animate, names: locale.names, t,
      target: lesson && !lesson.solved && lesson.index === 0 ? puzzle()[1].slice(2, 4) : null });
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
      sound('success');
      render(actual);
      return;
    }
    played.push(actual);
    match().moves.push({ from: actual.from, to: actual.to, promotion: actual.promotion });
    sound(actual.captured ? 'capture' : 'move', reducedMotion.matches ? 0 : .18);
    afterMove(actual);
  }

  function choose(sq) {
    selected = sq;
    options = game.moves({ square: sq, verbose: true });
  }
  function select(sq, from) {
    if (result || lesson?.solved || trialSolved() || game.turn() !== 'w' || $('dialog').open) return;
    cancelSearch();
    if (from && game.get(from)?.color === 'w') {
      clearSelection();
      choose(from);
    }
    if (game.get(sq)?.color === 'w') {
      if (selected === sq) clearSelection();
      else {
        if (hint?.from !== sq) hint = null;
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
      else if (!selected) notify('chooseToSee');
      else if (!options.length) notify('noMoves');
    }
    render();
  }

  function undo() {
    if (lesson || trial || result || !played.length) return;
    cancelSearch();
    clearSelection();
    do {
      game.undo();
      played.pop();
      match().moves.pop();
    } while (game.turn() === 'b' && played.length);
    lastReply = 0;
    save();
    render();
  }

  async function search(forHint) {
    cancelSearch();
    const request = new AbortController();
    pending = request;
    thinkingHint = forHint;
    render();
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
    if (forHint) showHint(move);
    else play(move);
  }
  function startOpponent() {
    if ($('stage').hidden || lesson || result || $('dialog').open || pending || game.turn() !== 'b') return;
    if (trial) replyInTrial();
    else search(false);
  }
  function showHint(move) {
    choose(move.from);
    hint = options.find(m => m.to === move.to && m.promotion === move.promotion);
    if (lesson) lesson.feedback = hint ? 'hint' : null;
    render();
  }
  function suggest() {
    if (game.turn() !== 'w' || result || lesson?.solved || trialSolved() || thinkingHint) return;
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
    } else {
      clearSelection();
      search(true);
    }
  }

  function startGrimmTrial() {
    cancelSearch();
    $('dialog').close();
    enterStage();
    lesson = null;
    result = null;
    trial = { hintUsed: false, feedback: null, error: false };
    clearSelection();
    game = new Chess(grimmTrial.fen);
    played = [];
    $('painting').style.backgroundImage = 'url("assets/' + rivals[0] + '.png")';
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
    sound(solved ? 'success' : 'move', reducedMotion.matches ? 0 : .18);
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
    if (free()) loadMatch();
    else openFloor(state.floor);
  }

  function modal(title, body, kind = '') {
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
  function action(label, click, cls = 'metal lit') {
    const button = document.createElement('button');
    button.className = cls;
    button.textContent = label;
    button.onclick = click;
    $('modal').append(button);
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
      '<div class="eyebrow">' + t('towerWins', { wins: state.wins, total: rivals.length }) + '</div>', 'map');
    locale.rivals.forEach((opponent, i) => {
      const locked = i > state.wins;
      const won = i < state.wins;
      const stored = state.floors[i];
      const info = locked ? t('locked') : won ? t('cleared') : stored.resigned ? t('result')
        : stored.moves.length ? t('resume') : locale.levels[i];
      const button = action('', () => {
        if (locked) return;
        openFloor(i);
      }, 'choice row');
      button.disabled = locked;
      button.innerHTML = '<b>' + roman[i] + '</b><span>' + opponent.name + '<small>' + opponent.hall +
        ' · ' + info + '</small></span>' + icon(locked ? 'lock' : won ? 'done' : 'next');
    });
    action(t('grimmTrial'), startGrimmTrial, 'link');
    action(t('openLessons'), showLessons, 'link');
  }

  function showDuel() {
    let pick = free() || state.free.moves.length ? state.free.enemy : enemy();
    let difficulty = free() || state.free.moves.length ? state.free.level : level();
    modal(t('vsBot'), '<p>' + t('duelIntro') + '</p>' +
      '<div class="eyebrow">' + t('opponent') + '</div><div class="picks" id="enemies"></div>' +
      '<div class="eyebrow">' + t('difficulty') + '</div><div class="picks" id="levels"></div><p id="sample"></p>', 'duel');
    function refresh() {
      for (const [id, index] of [['enemies', pick], ['levels', difficulty]]) {
        Array.from($(id).children).forEach((item, i) => item.setAttribute('aria-pressed', String(i === index)));
      }
      $('sample').textContent = t('quote', { line: locale.rivals[pick].intro[difficulty] });
    }
    locale.rivals.forEach((opponent, i) => {
      const option = action(opponent.name, () => { pick = i; refresh(); }, 'choice');
      const art = document.createElement('i');
      if (rivals[i] !== 'wolf' || !hall.drawPortrait(art)) {
        art.style.backgroundImage = 'url("assets/' + rivals[i] + '.png")';
      }
      option.prepend(art);
      $('enemies').append(option);
    });
    locale.levels.forEach((name, i) => {
      $('levels').append(action(name, () => { difficulty = i; refresh(); }, 'choice'));
    });
    refresh();
    function start() {
      state.mode = 'free';
      state.free = { ...emptyMatch(), enemy: pick, level: difficulty };
      loadMatch();
    }
    const saved = state.free;
    const ongoing = saved.moves.length && !saved.resigned && !(free() && result);
    action(t('startMatch'), () => {
      if (!ongoing) return start();
      modal(t('newMatch'), '<p>' + t('replaceMatch') + '</p>');
      action(t('startOver'), start);
      action(t('back'), showDuel, 'link');
    });
    if (ongoing) {
      action(t('resume') + ' · ' + locale.rivals[saved.enemy].name + ' · ' + locale.levels[saved.level], () => {
        state.mode = 'free';
        loadMatch();
      }, 'link');
    }
    if (free()) action(t('returnTower'), () => openFloor(state.floor), 'link');
  }

  function showResult() {
    const summit = !free() && result.win && state.floor === rivals.length - 1;
    const next = !free() && result.win && !summit;
    const title = t(summit ? 'summit' : result.title);
    let message = resultMessage();
    if (summit) message += ' ' + t('summitMessage');
    if (next) message += ' ' + t('unlockedFloor', { hall: locale.rivals[state.floor + 1].hall });
    modal(title, '<p>' + message + '</p>', summit ? 'map finale' : '');
    if (next) action(t('climb', { floor: roman[state.floor + 1] }), () => { state.floor++; loadMatch(); });
    if (summit) action(t('towerMap'), showTower);
    action(t('rematch'), () => {
      Object.assign(match(), emptyMatch());
      loadMatch();
    }, next || summit ? 'link' : 'metal lit');
    action(t('viewBoard'), dismiss, 'link');
    if (free()) action(t('chooseOpponent'), showDuel, 'link');
  }

  function history() {
    modal(t('log'), '<p>' + (free() ? t('freeMatch') : floorName(state.floor)) +
      ' · ' + t('versus', { rival: rival().name }) + '</p>');
    if (!played.length) {
      $('modal').insertAdjacentHTML('beforeend', '<p>' + t('firstMove') + '</p>');
    } else {
      const table = document.createElement('table');
      table.innerHTML = '<thead><tr><th>' + t('moveNumber') + '</th><th>' + t('white') + '</th><th>' + t('black') + '</th></tr></thead>';
      const body = table.createTBody();
      for (let i = 0; i < played.length; i += 2) {
        const row = body.insertRow();
        for (const text of [i / 2 + 1, played[i].san, played[i + 1]?.san || '…']) {
          row.insertCell().textContent = text;
        }
      }
      $('modal').append(table);
      const notation = document.createElement('p');
      notation.className = 'notation';
      notation.textContent = t('notation');
      $('modal').append(notation);
    }
    action(t('backToBoard'), dismiss);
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
    } else if (hintNote && hint) {
      message = hint.from + ' → ' + hint.to + (hint.promotion ? ' · ' + locale.names[hint.promotion] : '');
    } else if (key && !hintNote) {
      message = t(key);
    }
    $('feedback').textContent = message;
    $('feedback').classList.toggle('error', !!key && !hintNote && !lesson.solved);
  }
  function startLesson(index, step) {
    cancelSearch();
    $('dialog').close();
    const cameFromMenu = enterStage();
    clearSelection();
    lesson = { index, step, solved: false, feedback: null };
    trial = null;
    result = null;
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
  $('resign').onclick = () => {
    modal(t('confirmResign'), '<p>' + t('resignDetails') + '</p>');
    action(t('keepPlaying'), dismiss);
    action(t('resign'), () => {
      match().resigned = true;
      clearSelection();
      afterMove();
    }, 'link');
  };
  $('home-button').onclick = showHome;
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
  $('home-duel').onclick = showDuel;
  $('home-map').onclick = showTower;
  $('tower').onclick = showTower;
  $('duel').onclick = showDuel;
  $('lessons').onclick = showLessons;
  $('return').onclick = returnToMatch;
  $('skip-trial').onclick = finishTrial;
  $('log').onclick = history;
  $('hint').onclick = suggest;
  $('undo').onclick = undo;
  $('volume').onclick = () => {
    state.sound = !state.sound;
    volume();
    save();
    sound('move');
  };
  $('language').addEventListener('change', event => {
    const code = event.target.value;
    if (!supports(code)) return;
    applyLanguage(code);
    save();
    if (!$('stage').hidden) render();
  });
  $('close').onclick = dismiss;
  $('dialog').addEventListener('cancel', e => { e.preventDefault(); dismiss(); });
  $('dialog').addEventListener('click', e => {
    if (e.target !== $('dialog')) return;
    const rect = $('dialog').getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dismiss();
  });
  document.addEventListener('keydown', e => {
    if ($('stage').hidden || $('dialog').open || e.target === $('language')
        || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.code === 'KeyH') suggest();
    if (e.code === 'KeyU') undo();
    if (e.key === 'Escape') {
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
})();
