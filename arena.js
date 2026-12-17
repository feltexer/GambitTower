'use strict';

window.createMoonlitHall = function createMoonlitHall({ sound, translate }) {
  const root = document.getElementById('moonlit-hall');
  const stage = root.closest('main');
  const board = document.getElementById('board');
  const candles = document.getElementById('hall-candles');
  const book = document.getElementById('hall-book');
  const skull = document.getElementById('hall-skull');
  const note = document.getElementById('hall-note');
  const close = document.getElementById('hall-note-close');
  const feedback = document.getElementById('hall-feedback');
  const painting = window.moonlitPainting;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const layers = Object.fromEntries(['architecture', 'table', 'guardian', 'objects'].map(name => {
    const canvas = document.getElementById('hall-' + name);
    return [name, { canvas, brush: canvas.getContext('2d') }];
  }));

  let layout, frame, lastFrame;
  let lit = true, candleLight = 1, bookOpen = 0;
  let lastSnuff = -Infinity, echoStart = -Infinity, echoTimer, echoMoon = false;
  let message;

  const canPaint = Object.values(layers).every(layer => layer.brush);
  const buttons = { candles, book, skull };
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function fitLayer(layer, width, height, density) {
    layer.canvas.width = Math.round(width * density);
    layer.canvas.height = Math.round(height * density);
    layer.brush.setTransform(density, 0, 0, density, 0, 0);
  }

  function resize() {
    if (root.hidden || !canPaint) return;
    const width = root.clientWidth;
    const height = root.clientHeight;
    const roomWidth = layers.architecture.canvas.clientWidth;
    if (!width || !height || !roomWidth) return;

    const compact = width / height <= 1.12 || width <= 680;
    const boardTop = board.offsetTop;
    const horizon = clamp(boardTop - (compact ? 11 : 22), height * .32, height * .54);
    const edge = (width - board.clientWidth) / 2;
    const size = compact ? clamp(width * .136, 35, 67) : clamp(Math.min(edge * .43, height * .12), 55, 121);
    const row = Math.min(boardTop - 8, horizon + 16);
    const places = compact ? {
      candles: { x: width * .17, y: row, size: size * .82 },
      book: { x: width * .49, y: row + 2, size: size * .91 },
      skull: { x: width * .82, y: row, size: size * .77 }
    } : {
      candles: { x: edge * .33, y: horizon + height * .1, size },
      book: { x: edge * .68, y: horizon + height * .179, size: size * .94 },
      skull: { x: width - edge * .46, y: horizon + height * .132, size: size * 1.06 }
    };
    layout = { width, height, places };
    for (const [key, at] of Object.entries(places)) {
      const button = buttons[key];
      const hitWidth = Math.max(45, at.size * (key === 'book' ? 1.65 : key === 'candles' ? 1.34 : 1.04));
      const hitHeight = Math.max(44, at.size * (key === 'book' ? .61 : key === 'candles' ? 1.13 : .89));
      button.style.setProperty('--prop-left', at.x - hitWidth * .5 + 'px');
      button.style.setProperty('--prop-top', at.y - hitHeight + 'px');
      button.style.setProperty('--prop-width', hitWidth + 'px');
      button.style.setProperty('--prop-height', hitHeight + 'px');
    }

    const density = Math.min(1.7, window.devicePixelRatio || 1);
    fitLayer(layers.architecture, roomWidth, height, density);
    fitLayer(layers.guardian, roomWidth, height, density);
    fitLayer(layers.table, width, height, density);
    fitLayer(layers.objects, width, height, density);
    painting.architecture(layers.architecture.brush, roomWidth, height, horizon);
    painting.tabletop(layers.table.brush, width, height, horizon);
    painting.guardian(layers.guardian.brush, roomWidth, horizon);
    draw(performance.now());
    requestFrame();
  }

  function draw(now) {
    if (!layout) return;
    const elapsed = lastFrame === undefined ? 0 : Math.min(32, Math.max(0, now - lastFrame));
    const advance = (value, target, duration) => {
      if (reducedMotion.matches) return target;
      const delta = elapsed / duration;
      return value < target ? Math.min(target, value + delta) : Math.max(target, value - delta);
    };
    candleLight = advance(candleLight, Number(lit), 230);
    bookOpen = advance(bookOpen, Number(!note.hidden), 260);
    lastFrame = now;

    const echoAge = (now - echoStart) / 1000;
    const brush = layers.objects.brush;
    brush.clearRect(0, 0, layout.width, layout.height);
    painting.objects(brush, {
      ...layout, lit, candleLight, bookOpen,
      time: now / 1000,
      still: reducedMotion.matches,
      smoke: (now - lastSnuff) / 900,
      echo: { age: reducedMotion.matches && echoAge < 1.8 ? .75 : echoAge, moon: echoMoon }
    });
  }

  function requestFrame() {
    if (!canPaint || !layout || root.hidden || document.hidden || frame !== undefined) return;
    frame = requestAnimationFrame(now => {
      frame = undefined;
      if (root.hidden || document.hidden) return;
      if (lastFrame === undefined || now - lastFrame >= 1000 / 31 || reducedMotion.matches) draw(now);
      if (!reducedMotion.matches) requestFrame();
    });
  }

  function stopFrame() {
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    lastFrame = undefined;
  }

  function tell(key) {
    message = key;
    feedback.textContent = translate(key);
  }

  function setNote(open, focus = false) {
    note.hidden = !open;
    book.setAttribute('aria-expanded', String(open));
    if (focus) (open ? close : book).focus({ preventScroll: true });
    requestFrame();
  }

  function clearEcho() {
    clearTimeout(echoTimer);
    echoStart = -Infinity;
    root.removeAttribute('data-echo');
    requestFrame();
  }

  candles.addEventListener('click', () => {
    lit = !lit;
    candles.setAttribute('aria-pressed', String(!lit));
    if (!lit) lastSnuff = performance.now();
    sound(lit ? 'flame' : 'snuff');
    tell(lit ? 'hallLit' : 'hallDimmed');
    requestFrame();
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
    const now = performance.now();
    if (now - echoStart < 1850) return;
    echoMoon = !lit;
    echoStart = now;
    root.dataset.echo = echoMoon ? 'moon' : 'ember';
    sound(echoMoon ? 'moon' : 'knock');
    tell(echoMoon ? 'hallMoonEcho' : 'hallKnock');
    echoTimer = setTimeout(clearEcho, 1850);
    requestFrame();
  });

  function dismissNote() {
    if (root.hidden || note.hidden) return false;
    setNote(false, true);
    return true;
  }

  function setVisible(visible) {
    if (!canPaint || visible === !root.hidden) return;
    root.hidden = !visible;
    if (visible) return resize();
    lit = true;
    candleLight = 1;
    bookOpen = 0;
    lastSnuff = -Infinity;
    candles.setAttribute('aria-pressed', 'false');
    setNote(false);
    clearEcho();
    stopFrame();
    layout = null;
    message = null;
    feedback.textContent = '';
  }

  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  observer.observe(board);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopFrame();
    else requestFrame();
  });
  reducedMotion.addEventListener('change', requestFrame);

  function drawPortrait(container) {
    if (!canPaint) return false;
    const canvas = document.createElement('canvas');
    const brush = canvas.getContext('2d');
    if (!brush) return false;
    canvas.width = 300;
    canvas.height = 234;
    const scale = .54;
    brush.scale(scale, scale);
    brush.translate(-720 + canvas.width / scale / 2, -16);
    painting.architecture(brush, 1440, 500, 410);
    painting.tabletop(brush, 1440, 520, 410);
    painting.guardian(brush, 1440, 410);
    container.append(canvas);
    return true;
  }

  function updateLanguage() {
    feedback.textContent = message ? translate(message) : '';
  }

  return { setVisible, updateLanguage, dismissNote, drawPortrait };
};
