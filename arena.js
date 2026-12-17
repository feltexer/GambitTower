'use strict';

window.createMoonlitHall = function createMoonlitHall({ sound, translate }) {
  const root = document.getElementById('moonlit-hall');
  const candles = document.getElementById('hall-candles');
  const book = document.getElementById('hall-book');
  const skull = document.getElementById('hall-skull');
  const note = document.getElementById('hall-note');
  const close = document.getElementById('hall-note-close');
  const feedback = document.getElementById('hall-feedback');
  let dark = false;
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
  }

  function setNote(open, focus = false) {
    note.hidden = !open;
    book.setAttribute('aria-expanded', String(open));
    if (focus) (open ? close : book).focus({ preventScroll: true });
  }

  function clearEcho() {
    clearTimeout(echoTimer);
    root.removeAttribute('data-echo');
    echoing = false;
  }

  candles.addEventListener('click', () => {
    extinguish(!dark);
    sound(dark ? 'snuff' : 'flame');
    tell(dark ? 'hallDimmed' : 'hallLit');
  });

  book.addEventListener('click', () => {
    setNote(note.hidden, true);
    sound('folio');
  });

  close.addEventListener('click', () => {
    setNote(false, true);
    sound('folio');
  });

  skull.addEventListener('click', () => {
    if (echoing) return;
    echoing = true;
    root.dataset.echo = dark ? 'moon' : 'ember';
    sound(dark ? 'moon' : 'knock');
    tell(dark ? 'hallMoonEcho' : 'hallKnock');
    echoTimer = setTimeout(clearEcho, 1850);
  });

  function dismissNote() {
    if (root.hidden || note.hidden) return false;
    setNote(false, true);
    return true;
  }

  function setVisible(visible) {
    if (visible === !root.hidden) return;
    root.hidden = !visible;
    if (visible) return;
    setNote(false);
    extinguish(false);
    clearEcho();
    message = null;
    feedback.textContent = '';
  }

  function updateLanguage() {
    feedback.textContent = message ? translate(message) : '';
  }

  return { setVisible, updateLanguage, dismissNote };
};
