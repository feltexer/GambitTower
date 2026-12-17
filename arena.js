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
    audio.setHall(next === 'wolf');
    if (next) motion.show(next);
  }

  function updateLanguage() {
    feedback.textContent = message ? translate(message) : '';
  }

  return { show, updateLanguage, dismissNote, gust: motion.gust };
};
