'use strict';

// The tiles form one plane. Figures are drawn upright above it.
window.createBoard = function createBoard(onSquare) {
  const box = document.getElementById('board');
  const plane = document.getElementById('surface');
  const grid = document.getElementById('tiles');
  const layer = document.getElementById('figures');
  const hintArrow = document.getElementById('hint-arrow');
  const arrowInk = hintArrow.getContext('2d');
  const cells = new Map();
  const figures = new Map();
  const squares = window.ChessLib.SQUARES;
  let focus = 'e2';
  let drag = null;
  let shownHint = null;
  // The colour at the bottom of the board, and the colour whose pieces can be dragged.
  let orientation = 'w';
  let order = squares;
  let side = 'w';
  let fade = null, fadeTimer, finishTurn = null;
  box.dataset.side = side;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  paintGrain();

  function paintGrain() {
    const grain = document.createElement('canvas');
    grain.width = 512;
    grain.height = 384;
    const brush = grain.getContext('2d');
    if (!brush) return;

    // Fixed seed so the board has the same grain in every room and after reload.
    let seed = 59;
    function vary() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    for (let y = -4; y < grain.height + 4; y += 0.7 + vary() * 2.4) {
      brush.beginPath();
      const sway = 0.35 + vary() * 4.2;
      const shift = vary() * 2;
      brush.moveTo(0, y);
      for (let x = 10; x <= grain.width + 10; x += 10) {
        const rise = sway * (Math.sin(x / 88 + shift + y * .026) - Math.sin(shift + y * .026));
        brush.lineTo(x, y + rise + Math.sin(x / 37 + y * .09) * .63);
      }
      brush.lineWidth = 0.28 + vary() * .95;
      brush.strokeStyle = 'rgba(42, 24, 16, ' + (0.022 + vary() * .11) + ')';
      brush.stroke();
    }
    box.style.setProperty('--board-grain', 'url("' + grain.toDataURL() + '")');
  }

  function addCoordinates(kind, values) {
    const rail = document.createElement('div');
    rail.className = 'coordinate-rail ' + kind;
    rail.setAttribute('aria-hidden', 'true');
    for (const value of values) {
      const label = document.createElement('span');
      label.textContent = value;
      rail.append(label);
    }
    plane.append(rail);
    return rail;
  }

  const fileRail = addCoordinates('coordinate-files', 'abcdefgh');
  const rankRail = addCoordinates('coordinate-ranks', '87654321');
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
    if (box.classList.contains('flat')) {
      plane.style.transform = '';
    } else {
      const ratio = Number(getComputedStyle(box).getPropertyValue('--ratio'));
      const inset = (1 - ratio) * w / 2;
      plane.style.transform = 'matrix3d(' + [
        ratio, 0, 0, 0, -inset / h, ratio, 0, (ratio - 1) / h, 0, 0, 1, 0, inset, 0, 0, 1
      ].join(',') + ')';
    }
    placeFigures(figures);
    paintHintArrow();
  }

  function setView(view) {
    cancelDrag();
    box.classList.toggle('flat', view === 'flat');
    project();
  }

  function placeFigures(entries) {
    const area = box.getBoundingClientRect();
    const flat = box.classList.contains('flat');
    // Measure all the squares before writing figure positions.
    const positions = Array.from(entries, ([sq, node]) => ({
      sq, node, cell: cells.get(sq).getBoundingClientRect()
    }));
    for (const { sq, node, cell } of positions) {
      // Count rows from the near edge so that a turned board keeps its depth.
      const row = orientation === 'w' ? Number(sq[1]) : 9 - Number(sq[1]);
      const heightRatio = 1.29 - .14 * (8 - row) / 7;
      const size = flat ? Math.min(cell.width, cell.height) * .86 : Math.min(cell.width * .97, cell.height * heightRatio);
      const base = flat ? .93 : .86;
      node.style.left = (cell.left + cell.width / 2 - area.left) + 'px';
      node.style.top = (cell.top + cell.height * base - area.top) + 'px';
      node.style.width = size + 'px';
      node.style.setProperty('--depth', 9 - row);
    }
  }

  function orient(color) {
    if (color === orientation) return;
    cancelDrag();
    // A move animation starts from the old layout, so let it land before the squares move.
    for (const animation of layer.getAnimations({ subtree: true })) animation.finish();
    orientation = color;
    order = color === 'w' ? squares : [...squares].reverse();
    // Reordering the squares moves them in the document, which would drop keyboard focus.
    const focused = grid.contains(document.activeElement);
    grid.append(...order.map(sq => cells.get(sq)));
    if (focused) cells.get(focus).focus({ preventScroll: true });
    const files = color === 'w' ? 'abcdefgh' : 'hgfedcba';
    [...fileRail.children].forEach((label, i) => { label.textContent = files[i]; });
    [...rankRail.children].forEach((label, i) => { label.textContent = color === 'w' ? 8 - i : i + 1; });
    project();
  }

  function stopFade() {
    clearTimeout(fadeTimer);
    fade?.cancel();
    fade = null;
    finishTurn?.();
    finishTurn = null;
  }

  // Put a colour at the bottom. With animate, the board fades out, turns and fades back in.
  // Timers drive the turn, so it completes even when the page draws no frames.
  function setOrientation(color, animate = false) {
    stopFade();
    if (color === orientation) return Promise.resolve();
    if (!animate || reducedMotion.matches || !box.getClientRects().length) {
      orient(color);
      return Promise.resolve();
    }
    const fadeOut = 100, fadeIn = 140;
    return new Promise(resolve => {
      finishTurn = resolve;
      fade = box.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: .985 }],
        { duration: fadeOut, easing: 'ease-in', fill: 'forwards' });
      fadeTimer = setTimeout(() => {
        fade.cancel();
        orient(color);
        fade = box.animate([{ opacity: 0, scale: .985 }, { opacity: 1, scale: 1 }], { duration: fadeIn, easing: 'ease-out' });
        fadeTimer = setTimeout(stopFade, fadeIn);
      }, fadeOut);
    });
  }

  function paintHintArrow() {
    hintArrow.hidden = !shownHint || !arrowInk;
    if (hintArrow.hidden) return;
    const board = box.getBoundingClientRect();
    if (!board.width || !board.height) return;

    const from = cells.get(shownHint.from).getBoundingClientRect();
    const to = cells.get(shownHint.to).getBoundingClientRect();
    const startX = from.left + from.width / 2 - board.left;
    const startY = from.top + from.height / 2 - board.top;
    const tipX = to.left + to.width / 2 - board.left;
    const tipY = to.top + to.height / 2 - board.top;
    const dx = tipX - startX;
    const dy = tipY - startY;
    const distance = Math.hypot(dx, dy);
    if (!distance) return;
    const bend = Math.min(distance * .18, 30) / distance;
    const curveX = (startX + tipX) / 2 - dy * bend;
    const curveY = (startY + tipY) / 2 + dx * bend;
    const angle = Math.atan2(tipY - curveY, tipX - curveX);
    const headLength = Math.min(distance * .45, 17, Math.min(to.width, to.height) * .44);
    const headHalfWidth = headLength * .53;
    const headX = tipX - Math.cos(angle) * headLength;
    const headY = tipY - Math.sin(angle) * headLength;

    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.ceil(board.width * scale);
    const height = Math.ceil(board.height * scale);
    if (hintArrow.width !== width) hintArrow.width = width;
    if (hintArrow.height !== height) hintArrow.height = height;
    arrowInk.setTransform(width / board.width, 0, 0, height / board.height, 0, 0);
    arrowInk.clearRect(0, 0, board.width, board.height);
    arrowInk.lineCap = 'round';
    arrowInk.lineJoin = 'round';

    const lineWidth = Math.max(2, Math.min(5, headLength * .34));
    arrowInk.beginPath();
    arrowInk.moveTo(startX, startY);
    arrowInk.quadraticCurveTo(curveX, curveY, headX, headY);
    arrowInk.strokeStyle = '#281808';
    arrowInk.lineWidth = lineWidth + 2;
    arrowInk.stroke();
    arrowInk.strokeStyle = '#f9cc71';
    arrowInk.lineWidth = lineWidth;
    arrowInk.stroke();

    arrowInk.beginPath();
    arrowInk.moveTo(tipX, tipY);
    arrowInk.lineTo(headX - Math.sin(angle) * headHalfWidth, headY + Math.cos(angle) * headHalfWidth);
    arrowInk.lineTo(headX + Math.sin(angle) * headHalfWidth, headY - Math.cos(angle) * headHalfWidth);
    arrowInk.closePath();
    arrowInk.strokeStyle = '#281808';
    arrowInk.lineWidth = 2;
    arrowInk.stroke();
    arrowInk.fillStyle = '#ffe1a0';
    arrowInk.fill();
  }

  function render(game, { selected, options, last, hint, target, animate, names, t, player = 'w' }) {
    cancelDrag();
    side = player;
    box.dataset.side = side;
    box.classList.toggle('has-selection', Boolean(selected));
    const checked = game.isCheck() ? game.turn() : null;
    const origin = animate && figures.get(animate.from)?.getBoundingClientRect();
    const added = [];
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
      cell.classList.toggle('hint-target', sq === hint?.to);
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
        added.push([sq, node]);
      }
      node.classList.toggle('picked', sq === selected);
    }
    if (added.length) placeFigures(added);
    const moved = origin && figures.get(animate.to);
    const contactDelay = moved && !reducedMotion.matches ? animateMove(moved, origin) : 0;
    shownHint = hint;
    paintHintArrow();
    return contactDelay;
  }

  function animateMove(node, origin) {
    const finish = node.getBoundingClientRect();
    const x = origin.left + origin.width / 2 - finish.left - finish.width / 2;
    const y = origin.bottom - finish.bottom;
    const lift = Math.min(20, finish.width * .29);
    const duration = 225;
    const contact = .82;
    node.classList.add('in-flight');
    const flight = node.animate([
      { translate: x + 'px ' + y + 'px', offset: 0 },
      { translate: x * .57 + 'px ' + (y * .57 - lift) + 'px', offset: .42 },
      { translate: '0 0', offset: .84 },
      { translate: '0 0', offset: 1 }
    ], { duration, easing: 'ease-out' });
    const land = () => node.classList.remove('in-flight');
    flight.finished.then(land, land);
    node.firstChild.animate([
      { scale: '1' },
      { scale: '1', offset: contact },
      { scale: '1.035 .964', offset: .91 },
      { scale: '1' }
    ], { duration });
    return duration * contact / 1000;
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
      if (!node?.dataset.key.startsWith(side)) return;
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
    if (ghost && to && from !== to) onSquare(to, from);
    else if (!ghost && from === to) onSquare(from);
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
    const i = order.indexOf(focus);
    if ((i % 8 === 0 && delta === -1) || (i % 8 === 7 && delta === 1)) return;
    cells.get(order[i + delta])?.focus();
  });
  new ResizeObserver(project).observe(box);
  project();
  return {
    render,
    setView,
    setOrientation,
    orientation: () => orientation,
    setCoordinates(visible) {
      box.classList.toggle('coordinates-hidden', !visible);
    }
  };
};
