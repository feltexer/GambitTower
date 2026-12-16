'use strict';

// The grid is a single projected plane. The upright pieces share its hit targets.
window.createBoard = function createBoard(onSquare) {
  const box = document.getElementById('board');
  const plane = document.getElementById('surface');
  const grid = document.getElementById('tiles');
  const layer = document.getElementById('figures');
  const cells = new Map();
  const figures = new Map();
  const files = 'abcdefgh';
  const squares = window.ChessLib.SQUARES;
  let focus = 'e2';
  let drag = null;

  function label(text, side, index) {
    const span = document.createElement('span');
    span.textContent = text;
    span.className = 'coordinate ' + side;
    span.style.setProperty('--pos', (index + 0.5) * 12.5 + '%');
    span.ariaHidden = 'true';
    grid.append(span);
  }

  for (let i = 0; i < 8; i++) {
    label(files[i], 'south', i);
    label(files[i], 'north', i);
    label(8 - i, 'west', i);
    label(8 - i, 'east', i);
  }
  for (const corner of ['nw', 'ne', 'sw', 'se']) {
    const ornament = document.createElement('i');
    ornament.className = 'corner ' + corner;
    plane.append(ornament);
  }

  squares.forEach((sq, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.sq = sq;
    button.className = 'tile ' + ((i + (i >> 3)) % 2 ? 'dark' : 'light');
    button.tabIndex = focus === sq ? 0 : -1;
    button.addEventListener('focus', () => {
      cells.get(focus).tabIndex = -1;
      focus = sq;
      button.tabIndex = 0;
    });
    grid.append(button);
    cells.set(sq, button);
  });

  function project() {
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    const r = Number(getComputedStyle(box).getPropertyValue('--ratio'));
    const dx = (1 - r) * w / 2;
    plane.style.transform = 'matrix3d(' + [
      r, 0, 0, 0, -dx / h, r, 0, (r - 1) / h, 0, 0, 1, 0, dx, 0, 0, 1
    ].join(',') + ')';
    for (const [sq, node] of figures) place(node, sq);
  }

  function place(node, sq) {
    const area = box.getBoundingClientRect();
    const cell = cells.get(sq).getBoundingClientRect();
    const size = Math.min(cell.width * 1.02, cell.height * 1.47);
    node.style.left = (cell.left + cell.width / 2 - area.left) + 'px';
    node.style.top = (cell.top + cell.height * 0.86 - area.top) + 'px';
    node.style.width = size + 'px';
    node.style.zIndex = 9 - Number(sq[1]);
  }

  function render(game, { selected, options, last, hint, target, animate, names, t }) {
    cancelDrag();
    const checked = game.isCheck() ? game.turn() : null;
    const origin = animate && figures.get(animate.from)?.getBoundingClientRect();
    for (const [sq, cell] of cells) {
      const man = game.get(sq);
      const legal = options.find(move => move.to === sq);
      const check = man?.type === 'k' && man.color === checked;
      const isTarget = sq === target || sq === hint?.to;
      cell.classList.toggle('last', sq === last?.from || sq === last?.to);
      cell.classList.toggle('selected', sq === selected);
      cell.classList.toggle('open', !!legal && !legal.captured);
      cell.classList.toggle('attack', !!legal?.captured);
      cell.classList.toggle('check', check);
      cell.classList.toggle('target', isTarget);
      cell.classList.toggle('source', sq === hint?.from);
      cell.setAttribute('aria-pressed', String(sq === selected));
      const desc = man ? names[man.type] + ', ' + t(man.color === 'w' ? 'white' : 'black') : t('empty');
      cell.setAttribute('aria-label', [sq, desc, legal && t('legal'), isTarget && t('target'), check && t('check')]
        .filter(Boolean).join(', '));

      let node = figures.get(sq);
      const key = man && man.color + man.type;
      if (node && node.dataset.key !== key) {
        node.remove();
        figures.delete(sq);
        node = null;
      }
      if (!man) continue;
      if (!node) {
        node = document.createElement('div');
        node.className = 'figure';
        node.dataset.key = key;
        node.dataset.sq = sq;
        const sprite = document.createElement('i');
        sprite.className = 'sprite ' + key;
        node.append(sprite);
        layer.append(node);
        figures.set(sq, node);
        place(node, sq);
      }
      node.classList.toggle('picked', sq === selected);
      if (origin && sq === animate.to && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const finish = node.getBoundingClientRect();
        const x = origin.left + origin.width / 2 - finish.left - finish.width / 2;
        const y = origin.bottom - finish.bottom;
        node.animate([
          { translate: x + 'px ' + y + 'px', zIndex: 12 },
          { translate: '0px 0px', zIndex: 12 }
        ], { duration: 255, easing: 'cubic-bezier(.2,.8,.25,1)' });
      }
    }
  }

  function squareAt(element) {
    return element?.closest('[data-sq]')?.dataset.sq;
  }
  function cancelDrag() {
    if (drag?.ghost) drag.ghost.remove();
    drag = null;
    box.classList.remove('moving');
  }
  box.addEventListener('pointerdown', e => {
    const from = squareAt(e.target);
    if (!from || !e.isPrimary || e.button !== 0) return;
    drag = { from, id: e.pointerId, x: e.clientX, y: e.clientY };
    box.setPointerCapture(e.pointerId);
  });
  box.addEventListener('pointermove', e => {
    if (drag?.id !== e.pointerId) return;
    if (!drag.ghost) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 8) return;
      const node = figures.get(drag.from);
      if (!node?.dataset.key.startsWith('w')) return;
      drag.ghost = node.firstChild.cloneNode();
      drag.ghost.classList.add('ghost');
      drag.ghost.style.width = node.style.width;
      document.body.append(drag.ghost);
      box.classList.add('moving');
    }
    drag.ghost.style.left = e.clientX + 'px';
    drag.ghost.style.top = e.clientY + 'px';
  });
  box.addEventListener('pointerup', e => {
    if (drag?.id !== e.pointerId) return;
    const to = squareAt(document.elementFromPoint(e.clientX, e.clientY));
    const { from, ghost } = drag;
    cancelDrag();
    if (from === to) onSquare(from);
    else if (ghost && to) onSquare(to, from);
  });
  box.addEventListener('lostpointercapture', cancelDrag);
  box.addEventListener('pointercancel', cancelDrag);
  box.addEventListener('click', e => {
    const sq = squareAt(e.target);
    if (!e.detail && sq) onSquare(sq); // keyboard / assistive activation
  });
  box.addEventListener('keydown', e => {
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[e.key];
    if (!delta) return;
    e.preventDefault();
    const i = squares.indexOf(focus);
    if ((i % 8 === 0 && delta === -1) || (i % 8 === 7 && delta === 1)) return;
    cells.get(squares[i + delta])?.focus();
  });
  new ResizeObserver(project).observe(box);
  project();
  return { render };
};
