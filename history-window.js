'use strict';

window.createHistoryWindow = panel => {
  const storageKey = 'gambit-tower-history-window-v1';
  const heading = panel.querySelector('.history-heading');
  const move = panel.querySelector('#history-move');
  const resize = panel.querySelector('#history-resize');
  const reset = panel.querySelector('#history-reset');
  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  let frame = null;
  let gesture = null;

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && ['left', 'top', 'width', 'height'].every(key => Number.isFinite(saved[key]))
        && saved.width > 0 && saved.height > 0) frame = saved;
  } catch { /* Window controls also work when browser storage is unavailable. */ }
  reset.hidden = !frame;

  function bounds() {
    const viewport = window.visualViewport;
    return {
      left: (viewport?.offsetLeft || 0) + 12,
      top: (viewport?.offsetTop || 0) + 12,
      width: Math.max(1, (viewport?.width || document.documentElement.clientWidth) - 24),
      height: Math.max(1, (viewport?.height || window.innerHeight) - 24)
    };
  }

  function place(next) {
    const area = bounds();
    const width = clamp(next.width, Math.min(260, area.width), area.width);
    const height = clamp(next.height, Math.min(280, area.height), area.height);
    frame = {
      left: clamp(next.left, area.left, area.left + area.width - width),
      top: clamp(next.top, area.top, area.top + area.height - height),
      width, height
    };
    panel.classList.add('history-floating');
    Object.assign(panel.style, {
      inset: `${frame.top}px auto auto ${frame.left}px`,
      width: `${frame.width}px`, height: `${frame.height}px`
    });
    reset.hidden = false;
  }

  function remember() {
    try { localStorage.setItem(storageKey, JSON.stringify(frame)); }
    catch { /* Keep the current position in memory for this session. */ }
  }

  function currentFrame() {
    const rect = panel.getBoundingClientRect();
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  }

  function changeSize(start, dx, dy) {
    const area = bounds();
    place({
      ...start,
      width: clamp(start.width + dx, Math.min(260, area.width), area.left + area.width - start.left),
      height: clamp(start.height + dy, Math.min(280, area.height), area.top + area.height - start.top)
    });
  }

  function finish() {
    if (!gesture) return;
    const { handle, pointerId } = gesture;
    gesture = null;
    panel.classList.remove('history-dragging');
    if (handle.hasPointerCapture(pointerId)) handle.releasePointerCapture(pointerId);
    remember();
  }

  function begin(event, kind, handle) {
    if (gesture || !event.isPrimary || event.button !== 0) return;
    const button = event.target.closest('button');
    if (kind === 'move' && button && button !== move) return;
    event.preventDefault();
    place(currentFrame());
    gesture = { kind, handle, pointerId: event.pointerId, x: event.clientX, y: event.clientY, start: { ...frame } };
    (kind === 'move' ? move : resize).focus({ preventScroll: true });
    if (kind === 'move') panel.classList.add('history-dragging');
    handle.setPointerCapture(event.pointerId);
  }

  function follow(event) {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    const start = gesture.start;
    if (gesture.kind === 'resize') changeSize(start, dx, dy);
    else place({ ...start, left: start.left + dx, top: start.top + dy });
  }

  for (const [handle, kind] of [[heading, 'move'], [resize, 'resize']]) {
    handle.addEventListener('pointerdown', event => begin(event, kind, handle));
    handle.addEventListener('pointermove', follow);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      handle.addEventListener(type, event => {
        if (gesture?.pointerId === event.pointerId) finish();
      });
    }
  }

  function keyboard(event, kind) {
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (!Object.hasOwn(directions, event.key) || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    event.stopPropagation();
    finish();
    place(currentFrame());
    const step = event.shiftKey ? 40 : 10;
    const [x, y] = directions[event.key];
    if (kind === 'resize') changeSize(frame, x * step, y * step);
    else place({ ...frame, left: frame.left + x * step, top: frame.top + y * step });
    remember();
  }
  move.addEventListener('keydown', event => keyboard(event, 'move'));
  resize.addEventListener('keydown', event => keyboard(event, 'resize'));

  reset.addEventListener('click', () => {
    finish();
    frame = null;
    try { localStorage.removeItem(storageKey); }
    catch { /* The automatic layout can be restored without persistent storage. */ }
    panel.classList.remove('history-floating');
    for (const property of ['inset', 'width', 'height']) panel.style.removeProperty(property);
    reset.hidden = true;
    move.focus({ preventScroll: true });
    if (getComputedStyle(panel).position !== 'fixed') panel.scrollIntoView({ block: 'nearest' });
  });

  function fitVisible() {
    if (panel.hidden || !frame) return;
    finish();
    place(frame);
  }
  window.addEventListener('resize', fitVisible);
  window.visualViewport?.addEventListener('resize', fitVisible);
  window.visualViewport?.addEventListener('scroll', fitVisible);

  return {
    open() { if (frame) place(frame); },
    close: finish
  };
};
