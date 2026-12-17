'use strict';

window.createMoonlitHall = function createMoonlitHall({ audio, translate }) {
  const { play: sound } = audio;
  const root = document.getElementById('moonlit-hall');
  const candles = document.getElementById('hall-candles');
  const book = document.getElementById('hall-book');
  const skull = document.getElementById('hall-skull');
  const note = document.getElementById('hall-note');
  const close = document.getElementById('hall-note-close');
  const feedback = document.getElementById('hall-feedback');
  const motion = window.createHallMotion(document.getElementById('hall-motion'));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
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

  function closeBook() {
    setNote(false, true);
    sound('bookClose');
  }

  book.addEventListener('click', () => {
    if (bookOpen) closeBook();
    else {
      setNote(true, true);
      sound('bookOpen');
    }
  });

  close.addEventListener('click', closeBook);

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
    closeBook();
    return true;
  }

  function setVisible(visible) {
    if (visible === !root.hidden) return;
    root.hidden = !visible;
    audio.setHall(visible);
    if (visible) {
      motion.show();
      return;
    }
    motion.hide();
    clearTimeout(noteTimer);
    bookOpen = false;
    note.hidden = true;
    book.setAttribute('aria-expanded', 'false');
    dark = false;
    root.classList.remove('dimmed');
    candles.setAttribute('aria-pressed', 'false');
    clearEcho();
    message = null;
    feedback.textContent = '';
  }

  function updateLanguage() {
    feedback.textContent = message ? translate(message) : '';
  }

  return { setVisible, updateLanguage, dismissNote, gust: motion.gust };
};
