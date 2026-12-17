'use strict';

window.createHallMotion = function createHallMotion(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { show() {}, hide() {}, candles() {}, book() {}, skull() {}, clearSkull() {}, gust() {} };

  // All three 1774 × 887 paintings share the same candle, book and skull placement.
  const wicks = [
    { x: 69, y: 337, flame: 24, reach: 51, width: 14 },
    { x: 121, y: 223, flame: 34, reach: 66, width: 18 },
    { x: 178, y: 111, flame: 47, reach: 92, width: 23 },
    { x: 243, y: 256, flame: 36, reach: 73, width: 18 },
    { x: 291, y: 338, flame: 28, reach: 57, width: 16 },
    { x: 1498, y: 458, flame: 30, reach: 68, width: 16 },
    { x: 1704, y: 471, flame: 40, reach: 79, width: 18 }
  ];
  const paintings = new Map();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const stage = canvas.closest('main');
  const radius = Math.PI * 2;
  const lightFade = .24;
  const bookLanding = .38;
  const bookSettle = .14;
  const bookDustDuration = .98;
  let image, patches, frame;
  let lastFrame = -Infinity;
  let lit = true, flameFrom = 1, flameChanged = -Infinity, gustAt = Infinity;
  let bookStarted = -Infinity;
  let skullStarted = -Infinity, moon = false;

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
    // Feather the nearby stone and leather over the painted flame.
    paint.filter = 'blur(1.2px)';
    paint.drawImage(image, left - 11, top - 4, 12, h + 8, -4, -4, w + 8, h + 8);
    paint.globalAlpha = .5;
    paint.drawImage(image, x + width - 1, top - 4, 12, h + 8, -4, -4, w + 8, h + 8);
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
    ctx.globalAlpha = size;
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
    ctx.globalAlpha = Math.min(1, shift * 8) * (1 - shift / 1.35) * .78;
    const drift = shift * 16;
    ctx.lineWidth = 1.4 + age * 3.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = linear(0, 0, drift, -80 * shift, [[0, '#b4aa9c55'], [.42, '#d1c9bdad'], [1, '#bdb7aa00']]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-3, -12, drift + 10 * Math.sin(time * 3 + wick.x), -28 * shift, drift - 14, -52 * shift);
    ctx.quadraticCurveTo(drift - 21, -64 * shift, drift + 10, -80 * shift);
    ctx.stroke();
    ctx.restore();
  }

  function candleStrength(time) {
    if (reduced.matches) return Number(lit);
    const t = Math.min(1, Math.max(0, (time - flameChanged) / lightFade));
    const eased = 1 - (1 - t) ** 2;
    return flameFrom + (Number(lit) - flameFrom) * eased;
  }

  function candleShade(strength) {
    return 'saturate(' + (.24 + strength * .76) + ') brightness(' + (.70 + strength * .30) + ')';
  }

  function drawWick(x, y, ember) {
    ctx.save();
    ctx.strokeStyle = '#2c2120';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y + 1);
    ctx.quadraticCurveTo(x + 1.1, y - 2, x - .8, y - 5);
    ctx.stroke();
    ctx.fillStyle = '#8b7665';
    ctx.fillRect(x - 1.4, y - 5.5, 1.2, 1.2);
    if (ember > 0) {
      ctx.globalAlpha = ember;
      ctx.fillStyle = '#ee8d48';
      ctx.fillRect(x - 1.6, y - 5.7, 1.9, 1.6);
    }
    ctx.restore();
  }

  function drawCandles(time, strength, shade) {
    if (reduced.matches && lit) return;
    const age = Math.max(0, time - flameChanged);
    const gustAge = time - gustAt;
    const gust = gustAge > 0 && gustAge < .55 ? 11 * Math.sin(gustAge / .55 * Math.PI) : 0;
    for (const [i, wick] of wicks.entries()) {
      const { patch, left, top } = patches[i];
      ctx.filter = shade;
      ctx.drawImage(patch, left, top);
      ctx.filter = 'none';
      if (strength < .55) {
        const ember = !lit && !reduced.matches ? Math.max(0, .66 - age) : 0;
        drawWick(wick.x, wick.y, ember);
      }
      const lean = lit ? gust * (wick.x < canvas.width / 2 ? -1 : 1) : -12 * (1 - strength);
      flame(wick, time, strength, lean);
      if (!lit) smoke(wick, age, time);
    }
  }

  // The lower edge follows the seam above the second book in all three paintings.
  const bookOutline = new Path2D(
    'M0 386Q23 384 48 386L119 389Q150 388 174 392L196 393' +
    'Q208 394 210 414Q213 438 205 450Q179 450 158 454' +
    'L104 462Q78 465 49 466Q24 466 0 463Z'
  );

  function drawBookJump(lift, shade) {
    // The part left behind by the jump is a shadowed gap above the stationary lower book.
    ctx.save();
    ctx.clip(bookOutline);
    ctx.fillStyle = linear(0, 422, 210, 448, [[0, '#1b1411'], [.48, '#242326'], [.85, '#242c33'], [1, '#2c3740']]);
    ctx.fillRect(0, 384, 215, 85);
    // Reuse a patch of masonry from the rear wall for texture in the gap.
    ctx.globalAlpha = .52;
    ctx.filter = 'brightness(.70)';
    ctx.drawImage(image, 1605, 270, 74, 54, 0, 409, 215, 61);
    ctx.globalAlpha = 1;
    ctx.filter = 'none';
    ctx.fillStyle = linear(92, 430, 98, 470, [[0, '#16100e00'], [1, '#130d0ac9']]);
    ctx.fillRect(0, 384, 215, 85);
    ctx.restore();

    ctx.save();
    ctx.translate(0, -lift);
    ctx.clip(bookOutline);
    ctx.filter = shade;
    ctx.drawImage(image, 0, 384, 214, 84, 0, 384, 214, 84);
    ctx.restore();
  }

  function drawBookDust(age) {
    if (age <= 0 || age > bookDustDuration) return;
    const fade = 1 - age / bookDustDuration;

    ctx.save();
    for (let i = 0; i < 7; i++) {
      const t = age - i % 3 * .04;
      if (t <= 0) continue;
      const x = 20 + i * 27 + (i - 2) * 7 * t;
      const y = 461 - i * 2.2 - (19 + (i % 3) * 8) * t;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, .52);
      ctx.globalAlpha = Math.min(1, t * 9) * fade ** 1.4 * .42;
      glow(0, 0, 15 + t * 36 + (i % 3) * 6, '#cab494', '#cab49400');
      ctx.restore();
    }

    for (let i = 0; i < 42; i++) {
      const t = age - (i % 6) * .026;
      if (t <= 0) continue;
      const alongSpine = (i * 53 % 193) / 193;
      const velocity = i * 17 % 77 - 30;
      const x = 6 + alongSpine * 202 + velocity * t;
      const y = 464 - 15 * alongSpine - (18 + i * 11 % 61) * t + 59 * t * t;
      ctx.globalAlpha = Math.min(1, t * 22) * fade * (.56 + (i % 4) * .12);
      ctx.fillStyle = i % 3 === 0 ? '#ead3ad' : '#c1ad8c';
      ctx.beginPath();
      ctx.ellipse(x, y, 1 + (i % 5) * .43, .75 + (i % 4) * .31, velocity * .026, 0, radius);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBook(time, shade) {
    const age = time - bookStarted;
    if (reduced.matches || age < 0 || age > bookLanding + bookDustDuration) return;
    const rebound = age >= bookLanding;
    const progress = rebound ? (age - bookLanding) / bookSettle : age / bookLanding;
    if (progress < 1) {
      const height = rebound ? 4 : 28;
      const lift = height * 4 * progress * (1 - progress);
      if (lift > .25) drawBookJump(lift, shade);
    }
    drawBookDust(age - bookLanding);
  }

  const jawOutline = new Path2D('M1530 494Q1538 499 1551 501L1568 502 1583 499 1595 491 1607 483 1614 485 1613 498Q1605 517 1580 524L1554 525Q1531 523 1529 511Z');

  function jawAmount(age) {
    if (reduced.matches || age < 0 || age > 1.5) return 0;
    if (moon) return .1 * Math.sin(Math.PI * Math.min(1, age / 1.35)) ** 1.8;
    if (age >= .456) return 0;
    const phase = age % .152 / .152;
    return .16 * Math.sin(Math.PI * phase) ** 1.7 * (1 - age * .88);
  }

  function drawSkull(time, shade) {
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
      ctx.filter = shade;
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
    const strength = candleStrength(time);
    const shade = strength === 1 ? 'none' : candleShade(strength);
    drawCandles(time, strength, shade);
    drawBook(time, shade);
    drawSkull(time, shade);
    lastFrame = time;
  }

  function requestFrame() {
    if (!patches || document.hidden || frame !== undefined) return;
    frame = requestAnimationFrame(stamp => {
      frame = undefined;
      if (!patches || document.hidden) return;
      const time = stamp / 1000;
      const moving = !reduced.matches && (
        lit || time - flameChanged < 1.48 || time - bookStarted < bookLanding + bookDustDuration || time - skullStarted < 1.8
      );
      if (!moving || time - lastFrame >= .032) paint(time);
      if (moving) requestFrame();
    });
  }

  function wake() {
    lastFrame = -Infinity;
    requestFrame();
  }

  function preparePainting() {
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    patches = wicks.map(cleanFlame);
    stage.classList.add('live-props');
    wake();
  }

  function show(guardian) {
    if (!paintings.has(guardian)) {
      const painting = new Image();
      painting.addEventListener('load', () => {
        if (image === painting && !patches) preparePainting();
      }, { once: true });
      painting.src = 'assets/' + guardian + '.png';
      paintings.set(guardian, painting);
    }
    image = paintings.get(guardian);
    if (image.complete && image.naturalWidth) preparePainting();
  }

  function hide() {
    image = undefined;
    patches = undefined;
    stage.classList.remove('live-props');
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    lit = true;
    flameFrom = 1;
    flameChanged = -Infinity;
    gustAt = Infinity;
    bookStarted = skullStarted = -Infinity;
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
      const now = performance.now() / 1000;
      flameFrom = candleStrength(now);
      lit = on;
      flameChanged = now;
      wake();
    },
    book() {
      if (!patches || reduced.matches) return 0;
      const now = performance.now() / 1000;
      if (now - bookStarted >= bookLanding) bookStarted = now;
      wake();
      return (bookLanding - (now - bookStarted)) * 1000;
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
