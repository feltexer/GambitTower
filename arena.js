'use strict';

window.createHall = function createHall({ audio, translate }) {
  const { play: sound } = audio;
  const root = document.getElementById('hall-scene');
  const candles = document.getElementById('hall-candles');
  const book = document.getElementById('hall-book');
  const skull = document.getElementById('hall-skull');
  const note = document.getElementById('hall-note');
  const close = document.getElementById('hall-note-close');
  const feedback = document.getElementById('hall-feedback');
  const motion = window.createHallMotion(document.getElementById('hall-motion'));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let guardian = null;
  let dark = false;
  let bookOpen = false;
  let noteTimer;
  let echoTimer;
  let echoing = false;
  let message;

  function tell(key) {
    message = key;
    feedback.textContent = translate(key);
  }

  function extinguish(dim) {
    dark = dim;
    root.classList.toggle('dimmed', dark);
    candles.setAttribute('aria-pressed', String(dark));
    motion.candles(!dark);
  }

  function setNote(open, focus = false) {
    clearTimeout(noteTimer);
    bookOpen = open;
    if (!open) {
      note.hidden = true;
      book.setAttribute('aria-expanded', 'false');
      if (focus) book.focus({ preventScroll: true });
      return;
    }
    function reveal() {
      if (!bookOpen || root.hidden) return;
      note.hidden = false;
      book.setAttribute('aria-expanded', 'true');
      if (focus && (document.activeElement === book || document.activeElement === document.body)) {
        close.focus({ preventScroll: true });
      }
    }
    const landingDelay = motion.book();
    if (landingDelay) noteTimer = setTimeout(reveal, landingDelay);
    else reveal();
  }

  function clearEcho() {
    clearTimeout(echoTimer);
    root.removeAttribute('data-echo');
    echoing = false;
    motion.clearSkull();
  }

  candles.addEventListener('click', () => {
    extinguish(!dark);
    sound(dark ? 'snuff' : 'flame');
    tell(dark ? 'hallDimmed' : 'hallLit');
  });

  function closeBook(restoreFocus) {
    setNote(false, restoreFocus);
    sound('bookClose');
  }

  book.addEventListener('click', event => {
    const keyboard = event.detail === 0;
    if (bookOpen) closeBook(keyboard);
    else {
      setNote(true, keyboard);
      sound('bookOpen');
    }
  });

  close.addEventListener('click', event => closeBook(event.detail === 0));

  skull.addEventListener('click', () => {
    if (echoing) return;
    echoing = true;
    root.dataset.echo = dark ? 'moon' : 'ember';
    motion.skull(dark);
    sound(dark ? 'moon' : 'knock', reduced.matches || dark ? 0 : .12);
    tell(dark ? 'hallMoonEcho' : 'hallKnock');
    echoTimer = setTimeout(clearEcho, 1850);
  });

  function dismissNote() {
    if (root.hidden || !bookOpen) return false;
    closeBook(true);
    return true;
  }

  function show(next) {
    if (next === guardian) return;
    if (guardian) {
      motion.hide();
      setNote(false);
      dark = false;
      root.classList.remove('dimmed');
      candles.setAttribute('aria-pressed', 'false');
      clearEcho();
      message = null;
      feedback.textContent = '';
    }
    guardian = next;
    root.hidden = !next;
    if (next) motion.show(next);
  }

  function updateLanguage() {
    feedback.textContent = message ? translate(message) : '';
  }

  return { show, updateLanguage, dismissNote, gust: motion.gust };
};

window.createTavern = function createTavern({ audio, translate, onRing }) {
  const root = document.getElementById('tavern-scene');
  const feedback = document.getElementById('tavern-feedback');
  const motion = window.createTavernMotion(document.getElementById('tavern-motion'));
  const replies = ['tavernBellReply', 'tavernBellStory', 'tavernBellToast'];
  const timers = new Map();
  let reply = 0;
  let welcome = null;
  let line;

  function bind(prop, cue, lifetime, react) {
    const button = document.getElementById('tavern-' + prop);
    button.addEventListener('click', () => {
      if (root.hidden || timers.has(prop)) return;
      root.setAttribute('data-' + prop, '');
      timers.set(prop, setTimeout(() => {
        root.removeAttribute('data-' + prop);
        timers.delete(prop);
        if (prop === 'mug') updateLanguage();
      }, lifetime));
      audio.play(cue);
      motion.react(prop);
      react();
    });
  }

  bind('mug', 'tavernMug', 1400, updateLanguage);
  bind('bell', 'tavernBell', 1160, () => {
    line = replies[reply];
    reply = (reply + 1) % replies.length;
    onRing();
  });

  function updateLanguage() {
    feedback.textContent = root.hasAttribute('data-mug') ? translate('tavernMugSwirl') : '';
  }

  function show(greeting) {
    if (welcome === greeting) return;
    welcome = line = greeting;
    const visible = Boolean(greeting);
    root.hidden = !visible;
    motion.show(visible);
    reply = 0;
    for (const [prop, timer] of timers) {
      clearTimeout(timer);
      root.removeAttribute('data-' + prop);
    }
    timers.clear();
    updateLanguage();
  }

  return {
    show,
    updateLanguage,
    quote: () => line ? translate(line) : '',
    dismissQuote() { line = null; }
  };
};
