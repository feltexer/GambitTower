'use strict';

(() => {
  const { Chess } = window.ChessLib;
  const { names, levels, rivals, lines, lessons } = window.towerContent;
  const $ = id => document.getElementById(id);
  const icon = name => '<svg aria-hidden="true"><use href="#i-' + name + '"/></svg>';
  const roman = ['I', 'II', 'III'];
  const storageKey = 'gambit-tower-v1';
  const emptyMatch = () => ({ moves: [], resigned: false });
  const cleanStart = () => ({
    mode: 'tower', floor: 0, wins: 0, floors: rivals.map(emptyMatch),
    free: { ...emptyMatch(), enemy: 0, level: 0 }, completed: [], sound: true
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
        return data;
      }
    } catch { /* Start locally if the browser blocks storage or the save is unreadable. */ }
    return cleanStart();
  }

  let noticeTimer;
  function notify(message) {
    clearTimeout(noticeTimer);
    $('notice').textContent = message;
    $('notice').hidden = false;
    noticeTimer = setTimeout(() => { $('notice').hidden = true; }, 3500);
  }
  let warned = false;
  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); }
    catch {
      if (!warned) notify('Браузер запретил сохранение. Прогресс доступен до закрытия страницы.');
      warned = true;
    }
  }

  const state = restore();
  const free = () => state.mode === 'free';
  const match = () => free() ? state.free : state.floors[state.floor];
  const enemy = () => free() ? state.free.enemy : state.floor;
  const rival = () => rivals[enemy()];
  const level = () => free() ? state.free.level : state.floor;
  const board = window.createBoard(select, names);
  let game, played, selected, options, hint, result, lesson, pending;
  let thinkingHint = false;
  let audio;

  function sound(kind) {
    if (!state.sound || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const bells = kind === 'success';
      const tones = bells ? [392, 523, 784] : kind === 'capture' ? [184, 82] : [365, 155];
      tones.forEach((hz, i) => {
        const osc = audio.createOscillator(), gain = audio.createGain();
        const t = audio.currentTime + i * (bells ? 0.13 : 0.019);
        osc.type = bells ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(hz, t);
        if (!bells) osc.frequency.exponentialRampToValueAtTime(hz * 0.48, t + 0.06);
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.13, t + 0.004);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + (bells ? 0.72 : 0.11));
        osc.connect(gain).connect(audio.destination);
        osc.start(t);
        osc.stop(t + 0.8);
      });
    } catch { /* Audio may be disabled by browser policy. */ }
  }

  function volume() {
    $('volume').title = state.sound ? 'Выключить звук' : 'Включить звук';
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
    lesson = null;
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
      notify('Не удалось прочитать запись этой партии. Начинаем её заново.');
    }
    $('painting').style.backgroundImage = 'url("assets/' + rival().art + '.png")';
    $('floor').textContent = free() ? 'Свободная партия' : 'Этаж ' + roman[state.floor] + ' из III';
    $('strength').textContent = levels[level()];
    $('quote').textContent = rival().intro[level()];
    afterMove();
  }

  function outcome() {
    if (match().resigned) return { win: false, title: 'Вы сдались', cause: lines[level()].win };
    if (game.isCheckmate()) {
      const win = game.turn() === 'b';
      return { win, title: win ? 'Победа!' : 'Поражение', cause: win ? rival().defeat : lines[level()].win };
    }
    let cause;
    if (game.isStalemate()) cause = 'Пат. Королю не объявлен шах, но его стороне нечем ходить.';
    else if (game.isThreefoldRepetition()) cause = 'Позиция повторилась три раза.';
    else if (game.isDrawByFiftyMoves()) cause = 'Пятьдесят ходов без взятий и движения пешек.';
    else if (game.isInsufficientMaterial()) cause = 'На доске недостаточно фигур для мата.';
    return cause ? { win: false, title: 'Ничья', cause } : null;
  }

  function afterMove(animate) {
    result = outcome();
    if (result?.win && !free()) state.wins = Math.max(state.wins, state.floor + 1);
    save();
    if (result) $('quote').textContent = result.cause;
    else if (game.turn() === 'w' && played.length) speak();
    render(animate);
    if (result) {
      if (result.win && animate) sound('success');
      showResult();
    } else startOpponent();
  }

  function speak() {
    const last = played.at(-1), previous = played.at(-2);
    const kind = game.isCheck() ? 'check' : last.captured ? 'take' : previous?.captured ? 'loss' : 'quiet';
    const phrases = lines[level()][kind];
    $('quote').textContent = phrases[(played.length / 2 - 1) % phrases.length];
  }

  function status() {
    if (lesson) return lesson.solved ? 'Верно!' : 'Ваш ход';
    if (result) return result.title;
    if (game.turn() === 'b') return game.isCheck() ? 'Шах сопернику' : 'Ход соперника…';
    if (thinkingHint) return 'Ищем ход…';
    if (hint) return names[hint.piece] + '  ' + hint.from + ' → ' + hint.to;
    return game.isCheck() ? 'Шах! Ваш ход' : 'Ваш ход';
  }

  function explainHint(move) {
    if (move.san.endsWith('#')) return 'Этот ход ставит мат. У чёрных не останется защиты от шаха.';
    if (move.promotion) return 'Доведите пешку до края доски. Выберите фигуру «' + names[move.promotion] + '».';
    if (move.isCastle()) return 'Сделайте рокировку. Король уйдёт с центральной линии, а ладья окажется ближе к центру.';
    if (game.isCheck()) return move.captured ? 'Заберите атакующую фигуру и спасите короля.' : 'Этот ход выводит короля из-под шаха.';
    if (move.san.endsWith('+')) return 'Объявите шах. Сопернику придётся сначала спасти короля.';
    if (move.captured) return 'Можно взять фигуру «' + names[move.captured] + '». Посмотрите, кто сможет ответить взятием.';
    if (played.length < 14 && move.piece === 'p' && ['d4', 'e4'].includes(move.to)) return 'Займите центр пешкой. С этой клетки она контролирует две диагонали впереди.';
    if (played.length < 14 && ['b', 'n'].includes(move.piece) && move.from[1] === '1') return 'Выведите лёгкую фигуру с первого ряда. Посмотрите, какие поля она начнёт атаковать.';
    return 'Попробуйте этот ход. Перед тем как пойти, посмотрите, какие поля контролируют чёрные.';
  }

  function render(animate) {
    const learning = !!lesson;
    $('stage').classList.toggle('learning', learning);
    $('exercise').hidden = !learning;
    if (learning) {
      $('goal').hidden = lesson.solved;
      $('mastery').max = lessons[lesson.index].puzzles.length;
      $('mastery').value = lesson.step + Number(lesson.solved);
    }
    const tip = !learning && !!hint;
    $('rival').textContent = tip ? 'Подсказка' : rival().name;
    $('strength').hidden = tip;
    $('quote').hidden = tip;
    $('advice').hidden = !tip;
    if (tip) $('advice').textContent = explainHint(hint);
    $('speech').hidden = learning;
    $('tools').hidden = learning;
    $('return').hidden = !learning;
    $('hint').hidden = !!result || !!lesson?.solved;
    $('hint').disabled = thinkingHint || game.turn() !== 'w';
    $('undo').disabled = !played.length || !!result;
    $('resign').disabled = !!result;
    $('advance').hidden = !lesson?.solved && !result;
    $('advance').innerHTML = (result ? 'Итог партии' : 'Дальше') + icon('next');
    $('status').textContent = status();
    $('status').classList.toggle('alert', game.isCheck() && !result && !lesson?.solved);
    $('captures').replaceChildren();
    if (!lesson) {
      for (const move of played.filter(m => m.color === 'w' && m.captured)) {
        const image = document.createElement('i');
        image.className = 'sprite b' + move.captured;
        image.title = names[move.captured];
        $('captures').append(image);
      }
    }
    board.render(game, { selected, options, last: played.at(-1), hint, animate,
      target: lesson && !lesson.solved && lesson.index === 0 ? puzzle()[1].slice(2, 4) : null });
  }

  function play(move) {
    clearSelection();
    const actual = game.move(move);
    if (lesson) {
      const correct = lessons[lesson.index].mate ? game.isCheckmate() : actual.lan === puzzle()[1];
      if (!correct) {
        game.undo();
        feedback('Допустимый ход, но цель задания другая. Попробуйте ещё раз.', false);
        render();
        return;
      }
      lesson.solved = true;
      if (lesson.step + 1 === lessons[lesson.index].puzzles.length && !state.completed.includes(lesson.index)) {
        state.completed.push(lesson.index);
        save();
      }
      played.push(actual);
      feedback('Верно! ' + puzzle()[3], true);
      sound('success');
      render(actual);
      return;
    }
    played.push(actual);
    match().moves.push({ from: actual.from, to: actual.to, promotion: actual.promotion });
    sound(actual.captured ? 'capture' : 'move');
    afterMove(actual);
  }

  function choose(sq) {
    selected = sq;
    options = game.moves({ square: sq, verbose: true });
  }
  function select(sq, from) {
    if (result || lesson?.solved || game.turn() !== 'w' || $('dialog').open) return;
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
          const message = game.isCheck() ? 'Шах! Выберите фигуру, которая может защитить короля.' : 'У этой фигуры пока нет доступных ходов.';
          if (lesson) feedback(message, false);
          else notify(message);
        }
      }
    } else {
      const move = options.find(m => m.to === sq);
      if (move?.promotion) return promote(move);
      if (move) return play(move);
      if (lesson) feedback(selected ? 'Так ходить нельзя. Выберите одну из отмеченных клеток.' : 'Сначала выберите белую фигуру.', false);
      else if (!selected) notify('Вы играете белыми. Выберите фигуру, чтобы увидеть её ходы.');
      else if (!options.length) notify('Эта фигура сейчас не может ходить.');
    }
    render();
  }

  function undo() {
    if (lesson || result || !played.length) return;
    cancelSearch();
    clearSelection();
    do {
      game.undo();
      played.pop();
      match().moves.pop();
    } while (game.turn() === 'b' && played.length);
    $('quote').textContent = rival().intro[level()];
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
        notify('Поиск прерван. Выбран доступный ход.');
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
    if (!lesson && !result && game.turn() === 'b' && !$('dialog').open && !pending) search(false);
  }
  function showHint(move) {
    choose(move.from);
    hint = options.find(m => m.to === move.to && m.promotion === move.promotion);
    if (lesson) feedback(move.from + ' → ' + move.to + (move.promotion ? ' · ' + names[move.promotion] : ''), true);
    render();
  }
  function suggest() {
    if (game.turn() !== 'w' || result || lesson?.solved || thinkingHint) return;
    if (lesson) {
      const code = puzzle()[1];
      showHint({ from: code.slice(0, 2), to: code.slice(2, 4), promotion: code[4] });
    } else {
      clearSelection();
      search(true);
    }
  }

  function modal(title, body, kind = '') {
    cancelSearch();
    render();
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
    modal('Превращение', '<p>Кем станет пешка?</p><div id="promotions"></div>');
    for (const type of ['q', 'r', 'b', 'n']) {
      const button = action(names[type], () => {
        dismiss();
        play({ from: move.from, to: move.to, promotion: type });
      }, 'choice');
      button.insertAdjacentHTML('afterbegin', '<i class="sprite w' + type + '"></i>');
      $('promotions').append(button);
    }
  }

  function showTower() {
    modal('Башня гамбита',
      '<p>Помогите Чипу добраться до короны. Победите стража каждого этажа, чтобы пройти выше.</p>' +
      '<div class="eyebrow">Победы в башне · ' + state.wins + ' / 3</div>', 'map');
    rivals.forEach((opponent, i) => {
      const locked = i > state.wins;
      const won = i < state.wins;
      const stored = state.floors[i];
      const info = locked ? 'Закрыто' : won ? 'Пройдено' : stored.resigned ? 'Итог партии'
        : stored.moves.length ? 'Продолжить' : levels[i];
      const button = action('', () => {
        if (locked) return;
        state.floor = i;
        state.mode = 'tower';
        loadMatch();
      }, 'choice row');
      button.disabled = locked;
      button.innerHTML = '<b>' + roman[i] + '</b><span>' + opponent.name + '<small>' + opponent.hall +
        ' · ' + info + '</small></span>' + icon(locked ? 'lock' : won ? 'done' : 'next');
    });
    action('Открыть уроки', showLessons, 'link');
  }

  function showDuel() {
    let pick = free() || state.free.moves.length ? state.free.enemy : enemy();
    let difficulty = free() || state.free.moves.length ? state.free.level : level();
    modal('Против бота',
      '<p>В свободной партии можно сразиться с любым стражем. Этажи открываются только в башне.</p>' +
      '<div class="eyebrow">Соперник</div><div class="picks" id="enemies"></div>' +
      '<div class="eyebrow">Сложность</div><div class="picks" id="levels"></div><p id="sample"></p>', 'duel');
    function refresh() {
      for (const [id, index] of [['enemies', pick], ['levels', difficulty]]) {
        Array.from($(id).children).forEach((item, i) => item.setAttribute('aria-pressed', String(i === index)));
      }
      $('sample').textContent = '«' + rivals[pick].intro[difficulty] + '»';
    }
    rivals.forEach((opponent, i) => {
      const option = action(opponent.name, () => { pick = i; refresh(); }, 'choice');
      const art = document.createElement('i');
      art.style.backgroundImage = 'url("assets/' + opponent.art + '.png")';
      option.prepend(art);
      $('enemies').append(option);
    });
    levels.forEach((name, i) => {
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
    action('Начать партию', () => {
      if (!ongoing) return start();
      modal('Новая партия', '<p>Текущая свободная партия будет заменена. Подъём по башне сохранится.</p>');
      action('Начать заново', start);
      action('Назад', showDuel, 'link');
    });
    if (ongoing) {
      action('Продолжить · ' + rivals[saved.enemy].name + ' · ' + levels[saved.level], () => {
        state.mode = 'free';
        loadMatch();
      }, 'link');
    }
    if (free()) action('Вернуться в башню', () => { state.mode = 'tower'; loadMatch(); }, 'link');
  }

  function showResult() {
    const summit = !free() && result.win && state.floor === rivals.length - 1;
    const next = !free() && result.win && !summit;
    const title = summit ? 'Башня покорена!' : result.title;
    let message = result.cause;
    if (summit) message += ' Маленький чихуахуа добрался до вершины башни.';
    if (next) message += ' Открыт следующий этаж — ' + rivals[state.floor + 1].hall + '.';
    modal(title, '<p>' + message + '</p>', summit ? 'map finale' : '');
    if (next) action('Подняться на этаж ' + roman[state.floor + 1], () => { state.floor++; loadMatch(); });
    if (summit) action('Карта башни', showTower);
    action('Реванш', () => {
      Object.assign(match(), emptyMatch());
      loadMatch();
    }, next || summit ? 'link' : 'metal lit');
    action('Посмотреть доску', dismiss, 'link');
    if (free()) action('Выбрать соперника', showDuel, 'link');
  }

  function history() {
    modal('Запись партии', '<p>' + (free() ? 'Свободная партия' : 'Этаж ' + roman[state.floor]) +
      ' · Чип и ' + rival().name + '</p>');
    if (!played.length) {
      $('modal').insertAdjacentHTML('beforeend', '<p>Сделайте первый ход за белых.</p>');
    } else {
      const table = document.createElement('table');
      table.innerHTML = '<thead><tr><th>№</th><th>Белые</th><th>Чёрные</th></tr></thead>';
      const body = table.createTBody();
      for (let i = 0; i < played.length; i += 2) {
        const row = body.insertRow();
        for (const text of [i / 2 + 1, played[i].san, played[i + 1]?.san || '…']) {
          row.insertCell().textContent = text;
        }
      }
      $('modal').append(table);
      $('modal').insertAdjacentHTML('beforeend', '<p class="notation">K — король · Q — ферзь · R — ладья<br>B — слон · N — конь · × — взятие<br>+ — шах · # — мат · O-O — рокировка</p>');
    }
    action('К доске', dismiss);
  }

  function showLessons() {
    modal('Уроки шахмат', '<p>Пройдено ' + state.completed.length + ' из ' + lessons.length +
      ' · По две задачи на урок. Ваша партия сохранится.</p><div id="curriculum"></div>', 'school');
    lessons.forEach((item, i) => {
      const done = state.completed.includes(i);
      const button = action('', () => startLesson(i, 0), 'choice row');
      button.innerHTML = '<i class="sprite w' + item.icon + '"></i><span><small>Урок ' + (i + 1) +
        (done ? ' · Пройден' : '') + '</small>' + item.title + '</span>' + icon(done ? 'done' : 'next');
      $('curriculum').append(button);
    });
    if (lesson) action('К партии', loadMatch, 'link');
  }
  function puzzle() { return lessons[lesson.index].puzzles[lesson.step]; }
  function feedback(text, ok) {
    $('feedback').textContent = text;
    $('feedback').classList.toggle('error', !ok);
  }
  function startLesson(index, step) {
    cancelSearch();
    $('dialog').close();
    clearSelection();
    lesson = { index, step, solved: false };
    result = null;
    played = [];
    game = new Chess(puzzle()[0]);
    $('step').textContent = 'Урок ' + (index + 1) + ' · Задача ' + (step + 1) + ' из ' + lessons[index].puzzles.length;
    $('lesson-title').textContent = lessons[index].title;
    $('goal').textContent = puzzle()[2];
    feedback('', true);
    render();
  }

  $('advance').onclick = () => {
    if (result) return showResult();
    const { index, step } = lesson;
    if (step + 1 < lessons[index].puzzles.length) return startLesson(index, step + 1);
    const remaining = lessons.findIndex((_, i) => !state.completed.includes(i));
    const next = index + 1 < lessons.length ? index + 1 : remaining;
    modal('Урок пройден', '<p>' + lessons[index].title + ' · 2 из 2</p><p>' +
      (remaining < 0 ? 'Вы решили все задачи. Чип готов к восхождению!' :
        'Уроков пройдено ' + state.completed.length + ' из ' + lessons.length + '.') + '</p>');
    if (next >= 0 && remaining >= 0) action('Далее · ' + lessons[next].title, () => startLesson(next, 0));
    action('К партии', loadMatch, remaining < 0 ? 'metal lit' : 'link');
    action('Все уроки', showLessons, 'link');
  };
  $('resign').onclick = () => {
    modal('Сдаться?', '<p>Партия закончится поражением. Открытые этажи и пройденные уроки сохранятся.</p>');
    action('Продолжить игру', dismiss);
    action('Сдаться', () => {
      match().resigned = true;
      clearSelection();
      afterMove();
    }, 'link');
  };
  $('tower').onclick = showTower;
  $('duel').onclick = showDuel;
  $('lessons').onclick = showLessons;
  $('return').onclick = loadMatch;
  $('log').onclick = history;
  $('hint').onclick = suggest;
  $('undo').onclick = undo;
  $('volume').onclick = () => {
    state.sound = !state.sound;
    volume();
    save();
    sound('move');
  };
  $('dialog').querySelector('.close').onclick = dismiss;
  $('dialog').addEventListener('cancel', e => { e.preventDefault(); dismiss(); });
  $('dialog').addEventListener('click', e => {
    if (e.target !== $('dialog')) return;
    const rect = $('dialog').getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dismiss();
  });
  document.addEventListener('keydown', e => {
    if ($('dialog').open || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.code === 'KeyH') suggest();
    if (e.code === 'KeyU') undo();
    if (e.key === 'Escape') { cancelSearch(); clearSelection(); render(); startOpponent(); }
  });

  for (let i = 0; i < 30; i++) {
    const particle = document.createElement('i');
    particle.style.left = Math.random() * 100 + '%';
    particle.style.animationDelay = -Math.random() * 12 + 's';
    particle.style.animationDuration = 5 + Math.random() * 9 + 's';
    $('dust').append(particle);
  }
  volume();
  loadMatch();
})();
