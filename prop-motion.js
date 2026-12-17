'use strict';

window.createHallMotion = function createHallMotion(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { show() {}, hide() {}, candles() {}, book() {}, skull() {}, clearSkull() {}, gust() {} };

  // Coordinates use the original 1774 × 887 painting. Only these small areas move.
  const wicks = [
    { x: 69, y: 337, flame: 24, reach: 51, width: 14 },
    { x: 121, y: 223, flame: 34, reach: 66, width: 18 },
    { x: 178, y: 111, flame: 47, reach: 92, width: 23 },
    { x: 243, y: 256, flame: 36, reach: 73, width: 18 },
    { x: 291, y: 338, flame: 28, reach: 57, width: 16 },
    { x: 1498, y: 458, flame: 30, reach: 68, width: 16 },
    { x: 1704, y: 471, flame: 40, reach: 79, width: 18 }
  ];
  const image = new Image();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const stage = canvas.closest('main');
  const radius = Math.PI * 2;
  let loaded = false, started = false, visible = false, frame;
  let lastFrame = -Infinity;
  let patches = [];
  let lit = true, flameChanged = -Infinity, gustAt = Infinity;
  let bookTarget = 0, bookFrom = 0, bookChanged = -Infinity;
  let skullStarted = -Infinity, moon = false;

  function polygon(points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
  }

  function linear(x0, y0, x1, y1, stops) {
    const ink = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([at, color]) => ink.addColorStop(at, color));
    return ink;
  }

  function glow(x, y, spread, color, edge) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, spread);
    light.addColorStop(0, color);
    light.addColorStop(1, edge);
    ctx.fillStyle = light;
    ctx.fillRect(x - spread, y - spread, spread * 2, spread * 2);
  }

  function cleanFlame(wick) {
    const { x, y, reach, width } = wick;
    const left = x - width;
    const top = y - reach;
    const w = width * 2, h = reach;
    const patch = document.createElement('canvas');
    patch.width = w;
    patch.height = h;
    const paint = patch.getContext('2d');
    // Borrow the stone and shadow next to each flame. Feather the seam into the source art.
    paint.filter = 'blur(1.6px) brightness(.77) saturate(.8)';
    paint.drawImage(image, left - 11, top - 4, 12, h + 8, -4, -4, w + 8, h + 8);
    paint.globalAlpha = .46;
    paint.drawImage(image, x + width - 2, top - 4, 11, h + 8, -4, -4, w + 8, h + 8);
    paint.globalAlpha = 1;
    paint.filter = 'none';
    paint.globalCompositeOperation = 'destination-in';
    const across = paint.createLinearGradient(0, 0, w, 0);
    across.addColorStop(0, 'transparent');
    across.addColorStop(.24, '#000');
    across.addColorStop(.76, '#000');
    across.addColorStop(1, 'transparent');
    paint.fillStyle = across;
    paint.fillRect(0, 0, w, h);
    const down = paint.createLinearGradient(0, 0, 0, h);
    down.addColorStop(0, 'transparent');
    down.addColorStop(.12, '#000');
    down.addColorStop(.991, '#000');
    down.addColorStop(1, 'transparent');
    paint.fillStyle = down;
    paint.fillRect(0, 0, w, h);
    return { patch, left, top };
  }

  function flame(wick, time, size, gust) {
    if (size <= .02) return;
    const { x, y, flame: height } = wick;
    const flutter = reduced.matches ? 0 : Math.sin(time * 10 + x * .2) + .43 * Math.sin(time * 17 + x * .08);
    const h = height * size * (1 + flutter * .11);
    const lean = flutter * 2.8 + gust;
    const half = Math.max(2.4, height * .123) * (.79 + size * .21);
    ctx.save();
    ctx.translate(x, y);
    const lightSize = 10 + h * .78;
    glow(lean * .25, -h * .52, lightSize, 'rgba(255,154,42,.53)', 'rgba(255,106,23,0)');
    ctx.fillStyle = linear(0, -h, 0, 4, [[0, '#fb9a3e80'], [.31, '#ffa83c'], [.79, '#ffd779'], [1, '#73617d']]);
    ctx.beginPath();
    ctx.moveTo(0, -1);
    ctx.bezierCurveTo(-half * 1.32, -h * .04, -half, -h * .35, -half * .58 + lean * .3, -h * .56);
    ctx.quadraticCurveTo(lean * .82 + half * .11, -h * .79, lean, -h);
    ctx.bezierCurveTo(lean + half * .79, -h * .78, half * 1.36 + lean * .22, -h * .27, half * .71, -h * .11);
    ctx.quadraticCurveTo(half * .21, 1, 0, -1);
    ctx.fill();
    ctx.fillStyle = linear(0, -h * .7, 0, 1, [[0, '#fff0ad'], [.52, '#fff7dd'], [1, '#fdce6d']]);
    ctx.beginPath();
    ctx.moveTo(-.5, -2);
    ctx.bezierCurveTo(-half * .74, -h * .13, -half * .18, -h * .37, lean * .66, -h * .71);
    ctx.bezierCurveTo(half * .46 + lean * .56, -h * .49, half * .64, -h * .12, -.5, -2);
    ctx.fill();
    ctx.restore();
  }

  function smoke(wick, age, time) {
    const shift = age - .08;
    if (shift < 0 || shift > 1.35 || reduced.matches) return;
    ctx.save();
    ctx.translate(wick.x, wick.y - 5);
    ctx.globalAlpha = Math.min(1, shift * 8) * (1 - shift / 1.35) * .52;
    const drift = shift * 16;
    ctx.lineWidth = 2 + age * 3.8;
    ctx.strokeStyle = linear(0, 0, drift, -80 * shift, [[0, '#b4aa9c36'], [.42, '#bdb6ac9c'], [1, '#bdb7aa00']]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-3, -12, drift + 10 * Math.sin(time * 3 + wick.x), -28 * shift, drift - 14, -52 * shift);
    ctx.quadraticCurveTo(drift - 21, -64 * shift, drift + 10, -80 * shift);
    ctx.stroke();
    ctx.restore();
  }

  function drawCandles(time) {
    const age = Math.max(0, time - flameChanged);
    const gustAge = time - gustAt;
    const gust = gustAge > 0 && gustAge < .55 ? 11 * Math.sin(gustAge / .55 * Math.PI) : 0;
    for (const [i, wick] of wicks.entries()) {
      if (!reduced.matches || !lit) {
        const { patch, left, top } = patches[i];
        ctx.drawImage(patch, left, top);
      }
      if (!reduced.matches) {
        const size = lit ? Math.min(1, Math.max(0, age - i * .025) / .16) : Math.max(0, 1 - age / .16) ** 2;
        const lean = lit ? gust * (wick.x < canvas.width / 2 ? -1 : 1) : -14 * Math.min(1, age / .16);
        flame(wick, time, size, lean);
        if (!lit) smoke(wick, age, time);
      }
      if (!lit && age > .1) {
        ctx.fillStyle = '#322024';
        ctx.fillRect(wick.x - .9, wick.y - 4, 1.8, 4);
        if (age < .65 && !reduced.matches) {
          ctx.fillStyle = 'rgba(224,112,44,' + (.67 * (1 - age / .65)) + ')';
          ctx.fillRect(wick.x - .75, wick.y - 4, 1.5, 2);
        }
      }
    }
  }


  function bookPosition(time) {
    if (reduced.matches) return bookTarget;
    const t = Math.min(1, Math.max(0, (time - bookChanged) / .46));
    const eased = t * t * (3 - 2 * t);
    return bookFrom + (bookTarget - bookFrom) * eased;
  }

  function drawPaper(amount) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, amount * 3);
    polygon([[6, 412], [22, 385], [105, 373], [193, 386], [211, 405], [115, 423]]);
    ctx.fillStyle = linear(14, 378, 97, 429, [[0, '#7f5533'], [.29, '#b99561'], [.67, '#d6b981'], [1, '#856141']]);
    ctx.fill();
    ctx.clip();
    // Bound sections curl down to the spine. The original, painted spine remains underneath.
    ctx.fillStyle = linear(15, 390, 214, 397, [[0, '#a98b59'], [.27, '#dbc28d'], [.47, '#cba670'], [.53, '#8b6341'], [.61, '#c9ac75'], [1, '#c19c62']]);
    ctx.beginPath();
    ctx.moveTo(12, 405);
    ctx.quadraticCurveTo(48, 366, 110, 387);
    ctx.quadraticCurveTo(164, 369, 209, 396);
    ctx.lineTo(211, 405);
    ctx.quadraticCurveTo(161, 397, 114, 416);
    ctx.quadraticCurveTo(69, 394, 9, 414);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5338229c';
    ctx.lineWidth = .85;
    for (let b = 0; b < 5; b++) {
      const row = b * 3.1;
      ctx.beginPath();
      ctx.moveTo(25 + b * 2, 394 + row);
      ctx.quadraticCurveTo(52, 382 + row, 97 - (b % 3) * 7, 396 + row);
      ctx.moveTo(121, 395 + row);
      ctx.quadraticCurveTo(153, 383 + row, 193 - (b % 2) * 7, 393 + row);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffe9b782';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(15, 409);
    ctx.quadraticCurveTo(57, 392, 109, 414);
    ctx.quadraticCurveTo(162, 393, 207, 402);
    ctx.stroke();
    ctx.lineWidth = 1.15;
    ctx.strokeStyle = '#5b3e31';
    ctx.beginPath();
    ctx.moveTo(109, 384);
    ctx.quadraticCurveTo(114, 400, 114, 417);
    ctx.stroke();
    ctx.restore();
  }

  function drawBook(time) {
    const amount = bookPosition(time);
    if (amount <= .003) return;
    drawPaper(amount);
    // Rotate the cover around its far edge. The leather is sampled from the painted binding.
    const angle = amount * 1.73;
    const dx = -10 * Math.cos(angle), dy = 25 * Math.cos(angle) - 69 * Math.sin(angle);
    const hingeX = 25, hingeY = 386, width = 171, rib = 5;
    if (Math.abs(dy) < .7) return;
    ctx.save();
    ctx.transform(width, rib, dx, dy, hingeX, hingeY);
    ctx.drawImage(image, 49, 399, 158, 53, 0, 0, 1, 1);
    ctx.fillStyle = linear(0, 0, 0, 1, [[0, '#110c10a3'], [.35, '#411f1661'], [1, '#da8e4633']]);
    ctx.fillRect(0, 0, 1, 1);
    ctx.restore();
    // A fine gold line and a shaded thickness follow the moving free edge.
    polygon([[hingeX, hingeY], [hingeX + width, hingeY + rib],
      [hingeX + width + dx, hingeY + rib + dy], [hingeX + dx, hingeY + dy]]);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#261410';
    ctx.lineWidth = 3.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(hingeX + dx + 2, hingeY + dy);
    ctx.lineTo(hingeX + width + dx - 2, hingeY + rib + dy);
    ctx.strokeStyle = '#d5a779ae';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(hingeX + 1, hingeY + 1);
    ctx.lineTo(hingeX + width, hingeY + rib + 1);
    ctx.strokeStyle = '#160e0e';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  const jawOutline = new Path2D('M1530 494Q1538 499 1551 501L1568 502 1583 499 1595 491 1607 483 1614 485 1613 498Q1605 517 1580 524L1554 525Q1531 523 1529 511Z');

  function jawAmount(age) {
    if (reduced.matches || age < 0 || age > 1.5) return 0;
    if (moon) return .1 * Math.sin(Math.PI * Math.min(1, age / 1.35)) ** 1.8;
    if (age >= .456) return 0;
    const phase = age % .152 / .152;
    return .16 * Math.sin(Math.PI * phase) ** 1.7 * (1 - age * .88);
  }

  function drawSkull(time) {
    const age = time - skullStarted;
    if (age < 0 || age > 1.78) return;
    const drop = jawAmount(age);
    if (drop > .009) {
      // Occlude the painted closed jaw, then swing the original crop as one rigid piece.
      ctx.fillStyle = linear(1540, 495, 1585, 526, [[0, '#221310'], [.55, '#100c0d'], [1, '#392017']]);
      ctx.fill(jawOutline);
      ctx.save();
      ctx.translate(1614, 485);
      ctx.rotate(-drop);
      ctx.translate(-1614, -485);
      ctx.clip(jawOutline);
      ctx.drawImage(image, 1527, 481, 89, 46, 1527, 481, 89, 46);
      ctx.restore();
    }
    const intensity = moon
      ? Math.sin(Math.PI * Math.min(1, age / 1.78)) ** 1.3
      : Math.max(0, 1 - age / .91) * (.53 + .47 * Math.abs(Math.sin(age * 19)));
    if (intensity <= .01) return;
    ctx.save();
    ctx.globalAlpha = intensity;
    ctx.globalCompositeOperation = 'screen';
    const color = moon ? 'rgba(126,194,249,.88)' : 'rgba(213,101,41,.65)';
    for (const [x, y, spread] of [[1544, 408, 11], [1604, 428, 15]]) {
      glow(x, y, spread, color, 'rgba(0,0,0,0)');
      ctx.fillStyle = moon ? '#d2ecf6' : '#f1a064';
      ctx.beginPath();
      ctx.ellipse(x - 1, y + 1, moon ? 2 : 1.65, 1.35, 0, 0, radius);
      ctx.fill();
    }
    ctx.restore();
  }

  function paint(time) {
    // The center of the arena never changes. Repaint only the two prop clusters.
    ctx.clearRect(0, 0, 355, 555);
    ctx.clearRect(1440, 290, canvas.width - 1440, 285);
    drawCandles(time);
    drawBook(time);
    drawSkull(time);
    lastFrame = time;
  }

  function requestFrame() {
    if (!visible || !loaded || document.hidden || frame !== undefined) return;
    frame = requestAnimationFrame(stamp => {
      frame = undefined;
      if (!visible || document.hidden) return;
      const time = stamp / 1000;
      const moving = !reduced.matches && (
        lit || time - flameChanged < 1.48 || time - bookChanged < .46 || time - skullStarted < 1.8
      );
      if (!moving || time - lastFrame >= .032) paint(time);
      if (moving) requestFrame();
    });
  }

  function wake() {
    if (!visible || !loaded) return;
    lastFrame = -Infinity;
    requestFrame();
  }

  image.addEventListener('load', () => {
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    patches = wicks.map(cleanFlame);
    loaded = true;
    if (visible) {
      stage.classList.add('live-props');
      wake();
    }
  });

  function show() {
    visible = true;
    if (loaded) stage.classList.add('live-props');
    if (!started) {
      started = true;
      image.src = 'assets/wolf.png';
    }
    wake();
  }

  function hide() {
    visible = false;
    stage.classList.remove('live-props');
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    lit = true;
    flameChanged = -Infinity;
    gustAt = Infinity;
    bookFrom = bookTarget = 0;
    bookChanged = skullStarted = -Infinity;
  }

  document.addEventListener('visibilitychange', wake);
  reduced.addEventListener('change', wake);
  return {
    show,
    hide,
    gust(delay) {
      gustAt = delay === undefined ? Infinity : performance.now() / 1000 + delay;
      wake();
    },
    candles(on) {
      lit = on;
      flameChanged = performance.now() / 1000;
      wake();
    },
    book(open) {
      const now = performance.now() / 1000;
      bookFrom = bookPosition(now);
      bookTarget = Number(open);
      bookChanged = now;
      wake();
    },
    skull(dark) {
      moon = dark;
      skullStarted = performance.now() / 1000;
      wake();
    },
    clearSkull() {
      skullStarted = -Infinity;
      wake();
    }
  };
};
