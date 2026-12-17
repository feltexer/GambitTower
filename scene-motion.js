'use strict';

(() => {
  function sceneFrames(draw, interval = .038) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false, frame, last = -Infinity;

    function request() {
      if (!visible || document.hidden || frame !== undefined) return;
      frame = requestAnimationFrame(stamp => {
        frame = undefined;
        if (!visible || document.hidden) return;
        const time = stamp / 1000;
        if (time - last < interval) return request();
        last = time;
        if (draw(time, reduced.matches) && !reduced.matches) request();
      });
    }

    function repaint() {
      last = -Infinity;
      request();
    }

    function setVisible(on) {
      if (visible === on) return;
      visible = on;
      if (on) repaint();
      else {
        if (frame !== undefined) cancelAnimationFrame(frame);
        frame = undefined;
      }
    }

    document.addEventListener('visibilitychange', repaint);
    reduced.addEventListener('change', repaint);
    return { repaint, setVisible };
  }

  // Blend a small transformed patch back into the original painted scene.
  function paintedPatch(left, top, width, height, pivotX, pivotY) {
    const layer = document.createElement('canvas');
    const ink = layer.getContext('2d');
    layer.width = width;
    layer.height = height;
    if (!ink) return () => {};

    const masks = [[width, 0], [0, height]].map(([x, y]) => {
      const fade = ink.createLinearGradient(0, 0, x, y);
      fade.addColorStop(0, '#0000');
      fade.addColorStop(.21, '#000');
      fade.addColorStop(.79, '#000');
      fade.addColorStop(1, '#0000');
      return fade;
    });

    return (ctx, image, angle, x = 0, y = 0, detail) => {
      ink.clearRect(0, 0, width, height);
      ink.save();
      ink.translate(pivotX - left + x, pivotY - top + y);
      ink.rotate(angle);
      ink.translate(-pivotX, -pivotY);
      ink.drawImage(image, 0, 0);
      detail?.(ink);
      ink.restore();
      ink.globalCompositeOperation = 'destination-in';
      for (const mask of masks) {
        ink.fillStyle = mask;
        ink.fillRect(0, 0, width, height);
      }
      ink.globalCompositeOperation = 'source-over';
      ctx.drawImage(layer, left, top);
    };
  }

  function glow(ctx, x, y, width, height, color, intensity) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(width, height);
    const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    light.addColorStop(0, color);
    light.addColorStop(1, '#0000');
    ctx.fillStyle = light;
    ctx.globalAlpha = intensity;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  window.createCoverMotion = function createCoverMotion(canvas, image) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return { setVisible() {}, setWins() {} };

    // Coordinates in cover-v2.png. The loose fabric ends at the left of the clasp.
    const windows = [[1445, 358], [1437, 268], [1438, 177]];
    const cape = paintedPatch(729, 565, 355, 211, 1128, 624);
    const emblems = [
      { x: 977, y: 666, art: new Path2D('M-6 2 0-5 5-6 3-2 7-1 1 4-2 6-1 2Z') },
      { x: 1002, y: 656, art: new Path2D('M-6-4-2-2 0-4 2-2 6-4 5 3 0 6-5 3ZM-3 0h1m4 0h1') },
      { x: 1027, y: 645, art: new Path2D('M-6-4-3 0 0-5 3 0 6-4 5 4H-5Z') }
    ];
    let wins = 0, flashAt = -Infinity, pendingFlash = false;
    const frames = sceneFrames(paint);

    function drawEmblems(angle) {
      ctx.save();
      ctx.translate(1128, 624);
      ctx.rotate(angle);
      ctx.translate(-1128, -624);
      for (const { x, y, art } of emblems.slice(0, wins)) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-.43);
        ctx.lineWidth = 1.35;
        ctx.strokeStyle = '#e5b878';
        ctx.fillStyle = '#642623';
        ctx.beginPath();
        ctx.roundRect(-9, -9, 18, 18, 3);
        ctx.fill();
        ctx.stroke();
        ctx.stroke(art);
        ctx.restore();
      }
      ctx.restore();
    }

    function paint(time, still) {
      if (!image.complete || !image.naturalWidth) return false;
      if (canvas.width !== image.naturalWidth || canvas.height !== image.naturalHeight) {
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
      }
      if (pendingFlash) {
        pendingFlash = false;
        flashAt = time;
      }
      ctx.clearRect(710, 130, 785, 660);
      const wind = still ? 0 : .013 * Math.sin(time * 1.38) + .008 * Math.sin(time * 2.71);
      if (!still) cape(ctx, image, wind);
      drawEmblems(wind);

      for (const [index, [x, y]] of windows.entries()) {
        if (index > wins) continue;
        const active = index === wins;
        const flicker = still ? 0 : .035 * Math.sin(time * (3.4 + index * .7));
        const flash = active && !still ? .38 * Math.max(0, 1 - (time - flashAt) / 1.1) : 0;
        glow(ctx, x, y, 35, 40, '#ffb34a', (active ? .45 : .23) + flicker + flash);
      }
      return true;
    }

    image.addEventListener('load', frames.repaint);
    return {
      setVisible: frames.setVisible,
      setWins(count, justWon) {
        if (wins !== count) {
          wins = count;
          pendingFlash = justWon;
        }
        frames.repaint();
      }
    };
  };

  window.createGuardianMotion = function createGuardianMotion(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return { show() {}, react() {}, clearReaction() {}, setDefeated() {}, setThinking() {} };

    // The patches use the native 1774 × 887 portraits and stay above the board.
    const grimmHead = paintedPatch(707, 43, 360, 312, 882, 302);
    const grimmChain = paintedPatch(762, 314, 265, 109, 885, 327);
    const ragnarHead = paintedPatch(718, 50, 365, 369, 896, 390);
    const leftEar = paintedPatch(744, 67, 117, 150, 820, 180);
    const rightEar = paintedPatch(936, 62, 115, 145, 973, 178);
    const kingLeftMantle = paintedPatch(345, 245, 501, 223, 786, 320);
    const kingRightMantle = paintedPatch(923, 246, 508, 222, 989, 320);
    const kingCrown = paintedPatch(735, 48, 304, 278, 890, 258);
    const paintings = new Map();
    const frames = sceneFrames(paint);
    let enemy, image, reactionAt = Infinity, defeatedAt = Infinity;
    let contactTimer, reactionTimer;
    let thinking = false;

    function clearReaction() {
      clearTimeout(contactTimer);
      clearTimeout(reactionTimer);
      reactionAt = Infinity;
      frames.repaint();
    }

    function show(next) {
      if (enemy === next) return;
      enemy = next;
      thinking = false;
      clearReaction();
      defeatedAt = Infinity;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      frames.setVisible(Boolean(next));
      if (!next) return;
      if (!paintings.has(next)) {
        const portrait = new Image();
        portrait.addEventListener('load', frames.repaint);
        portrait.src = 'assets/' + next + '.png';
        paintings.set(next, portrait);
      }
      image = paintings.get(next);
      frames.repaint();
    }

    function paint(time, still) {
      if (!image?.complete || !image.naturalWidth) return false;
      if (canvas.width !== image.naturalWidth || canvas.height !== image.naturalHeight) {
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
      }
      ctx.clearRect(340, 42, 1095, 434);
      const age = time - reactionAt;
      const reacting = age >= 0 && age < 1;
      const breath = still ? 0 : Math.sin(time * 2.05);

      if (enemy === 'raven') {
        const lift = reacting ? (still ? .68 : Math.sin(Math.PI * Math.min(1, age * 1.65))) : 0;
        const chain = reacting && !still ? Math.sin(age * 19) * (1 - age) : 0;
        if (!still || reacting) {
          grimmHead(ctx, image, .022 * lift, 1.7 * breath, -12 * lift);
          grimmChain(ctx, image, .042 * chain, 2 * chain, -2 * lift);
        }
        return true;
      }
      if (enemy === 'wolf') {
        const snarl = reacting ? (still ? .76 : Math.sin(Math.PI * age) ** .68) : 0;
        if (!still || reacting) {
          const lean = thinking && !still ? (1 - snarl) : 0;
          ragnarHead(ctx, image, .014 * lean - .009 * snarl, 0, -2.4 * breath + 4 * snarl + 3 * lean);
          if (snarl) {
            leftEar(ctx, image, -.11 * snarl, -2 * snarl, 2 * snarl);
            rightEar(ctx, image, .11 * snarl, 2 * snarl, 2 * snarl);
          }
        }
        return true;
      }

      if (defeatedAt === Infinity) return false;
      if (time < defeatedAt) return true;
      const settle = still ? 1 : 1 - Math.max(0, 1 - (time - defeatedAt) / .64) ** 3;
      kingLeftMantle(ctx, image, -.012 * settle, 0, 8 * settle);
      kingRightMantle(ctx, image, .012 * settle, 0, 8 * settle);
      kingCrown(ctx, image, .021 * settle, 0, 6 * settle);
      for (const [x, y] of [[846, 234], [932, 232], [850, 241], [934, 239]]) {
        glow(ctx, x, y, 17, 15, '#100b0b', .92 * settle);
      }
      return settle < 1;
    }

    return {
      show,
      clearReaction,
      setThinking(on) {
        if (thinking === on) return;
        thinking = on;
        frames.repaint();
      },
      react(delay, onContact) {
        clearReaction();
        reactionAt = performance.now() / 1000 + delay;
        // A still pose is painted at contact and cleared after the same brief beat.
        contactTimer = setTimeout(() => {
          frames.repaint();
          if (!document.hidden) onContact?.();
        }, delay * 1000);
        reactionTimer = setTimeout(clearReaction, (delay + 1) * 1000);
      },
      setDefeated(defeated, delay = 0) {
        if (enemy !== 'stag' || defeated === (defeatedAt !== Infinity)) return;
        clearTimeout(contactTimer);
        defeatedAt = defeated ? performance.now() / 1000 + delay : Infinity;
        if (defeated && delay) contactTimer = setTimeout(frames.repaint, delay * 1000);
        frames.repaint();
      }
    };
  };

  window.createTavernMotion = function createTavernMotion(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return { show() {}, react() {} };

    // Locations in the original 1774 × 887 Copper Oak painting.
    // Keep the flame tips inside the fireplace and behind the logs.
    const hearth = new Path2D('M171 382 C172 317 164 273 195 227 Q222 193 253 215 C276 240 302 329 287 391 Q263 379 248 375 Q241 355 232 349 Q226 347 218 354Z');
    const tongues = [
      { x: 188, y: 383, height: 82, width: 10, phase: 3.2 },
      { x: 231, y: 370, height: 126, width: 15, phase: 2.4 },
      { x: 213, y: 374, height: 133, width: 16, phase: .6 },
      { x: 256, y: 384, height: 89, width: 12, phase: 4.8 },
      { x: 271, y: 385, height: 51, width: 8, phase: 1.5 }
    ];
    const shoulders = paintedPatch(550, 227, 694, 204, 894, 418);
    const head = paintedPatch(702, 36, 308, 283, 875, 267);
    const handle = paintedPatch(1309, 337, 112, 90, 1363, 399);
    const eyes = [
      {
        lid: new Path2D('M832 178 Q847 158 876 166 Q863 178 832 178Z'),
        seam: new Path2D('M835 177 Q858 177 874 166'),
        x: 852, top: 161, bottom: 181
      },
      {
        lid: new Path2D('M887 154 Q899 130 923 145 Q909 155 887 154Z'),
        seam: new Path2D('M889 153 Q910 154 921 145'),
        x: 903, top: 138, bottom: 156
      }
    ];
    const embers = Array.from({ length: 19 }, (_, i) => ({
      phase: i / 19,
      x: 173 + Math.random() * 89,
      y: 366 + Math.random() * 43,
      drift: -32 + Math.random() * 92,
      rise: 44 + Math.random() * 140,
      period: 1.8 + Math.random() * 2.3,
      size: .7 + Math.random() * 1.45
    }));
    const frames = sceneFrames(paint, .026);
    let image, start;
    let rangAt = -Infinity, stirredAt = -Infinity;

    function show(visible) {
      canvas.hidden = !visible;
      frames.setVisible(visible);
      if (!visible) {
        start = undefined;
        rangAt = stirredAt = -Infinity;
        return;
      }
      if (image) return;
      image = new Image();
      image.addEventListener('load', frames.repaint, { once: true });
      image.src = 'assets/tavern.png';
    }

    function drawFlames(time) {
      ctx.save();
      ctx.clip(hearth);
      ctx.filter = 'blur(1.7px)';
      for (const { x, y, height, width, phase } of tongues) {
        const wave = time * 5 + phase;
        const h = height * (1 + .14 * Math.sin(wave) + .1 * Math.sin(time * 8.3 + phase * 2));
        const curl = width * (.72 * Math.sin(wave - .7) + .39 * Math.sin(wave * 1.6));
        const bend = width * Math.sin(wave - 2.1) * .66;
        const flame = ctx.createLinearGradient(0, y - h, 0, y);
        flame.addColorStop(0, '#ff962c00');
        flame.addColorStop(.14, '#ff8b339e');
        flame.addColorStop(.44, '#ffb34cb8');
        flame.addColorStop(.74, '#fff3a7c7');
        flame.addColorStop(1, '#fff3a700');
        ctx.fillStyle = flame;
        ctx.globalAlpha = .64 + .2 * Math.sin(wave - 1.1);
        ctx.beginPath();
        ctx.moveTo(x - width, y);
        ctx.bezierCurveTo(x - width * 1.25, y - h * .33, x + bend - width, y - h * .44, x + bend - width * .48, y - h * .58);
        ctx.bezierCurveTo(x + bend + width * .2, y - h * .74, x + curl - width * .84, y - h * .84, x + curl, y - h);
        ctx.bezierCurveTo(x + curl - width * .25, y - h * .84, x + bend + width * .95, y - h * .76, x + bend + width * .57, y - h * .58);
        ctx.bezierCurveTo(x + bend + width * .32, y - h * .39, x + width * 1.17, y - h * .27, x + width, y);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawHearth(time) {
      const flicker = Math.sin(time * 4.6) * .52 + Math.sin(time * 7.3) * .31 + Math.sin(time * 11.8) * .17;
      drawFlames(time);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      glow(ctx, 210, 334, 245, 231, '#f76c21', .10 + flicker * .052);
      glow(ctx, 230, 565, 225, 125, '#ff962c', .14 + flicker * .061);
      glow(ctx, 643, 368, 120, 139, '#e17634', .043 + flicker * .025);
      for (const ember of embers) {
        const age = (time / ember.period + ember.phase) % 1;
        const x = ember.x + ember.drift * age + 6 * Math.sin(age * 8 + ember.phase * 10);
        const y = ember.y - ember.rise * age;
        ctx.globalAlpha = Math.sin(Math.PI * age) ** 1.5 * (.6 + .3 * Math.sin(time * 12 + ember.x));
        ctx.strokeStyle = '#ffab46';
        ctx.lineWidth = ember.size * 1.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - ember.drift * .023, y + ember.size * 2.6);
        ctx.stroke();
        ctx.fillStyle = '#ffdf9a';
        ctx.fillRect(x - ember.size / 2, y - .5, ember.size, ember.size);
      }
      ctx.restore();
    }

    function drawSteam(time, stirAge) {
      const stirred = Math.max(0, 1 - stirAge / 1.1) * Math.min(1, stirAge * 12);
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const cycle = (time / (2.8 + i * .37) + i / 3) % 1;
        const top = 369 - cycle * 110 - stirred * 20;
        const bottom = 380 - cycle * 50;
        const x = 438 + (i - 1) * 11;
        const drift = Math.sin(time * 1.38 + i * 1.8) * 17;
        const alpha = Math.sin(Math.PI * cycle) * (.16 + stirred * .26);
        const mist = ctx.createLinearGradient(0, bottom, 0, top);
        mist.addColorStop(0, '#fce4c200');
        mist.addColorStop(.31, '#fce4c2b0');
        mist.addColorStop(.74, '#eedad064');
        mist.addColorStop(1, '#eedad000');
        ctx.beginPath();
        ctx.moveTo(x, bottom);
        ctx.bezierCurveTo(x + 24 + drift, bottom - 14, x - 27 + drift, top + 20, x + drift * 1.6, top);
        ctx.strokeStyle = mist;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 10 + cycle * 8;
        ctx.filter = 'blur(3px)';
        ctx.stroke();
        ctx.globalAlpha = alpha * .65;
        ctx.lineWidth = 3 + cycle * 4;
        ctx.filter = 'blur(1px)';
        ctx.stroke();
      }
      ctx.restore();
    }

    function drawKeeper(time, ringAge) {
      const breath = Math.sin(time * 1.55);
      const sway = Math.sin(time * .92);
      const nod = Math.sin(Math.PI * Math.min(1, Math.max(0, (ringAge - .08) / .86))) ** 2;
      const blinkAge = (time + 2.4 + 1.4 * Math.sin(time * .37)) % 5.85;
      const blink = Math.max(0, 1 - Math.abs(blinkAge - .13) / .13);
      shoulders(ctx, image, sway * .004, .75 * sway, -2.45 * breath + 1.6 * nod);
      head(ctx, image, .012 * sway + .03 * nod, 2.5 * sway - 2.5 * nod, -2.4 * breath + 8.5 * nod,
        blink > 0 ? ink => {
          ink.globalAlpha = Math.min(1, blink * 1.8);
          for (const eye of eyes) {
            const skin = ink.createLinearGradient(eye.x, eye.top, eye.x, eye.bottom);
            skin.addColorStop(0, '#71331e');
            skin.addColorStop(.67, '#c47750');
            skin.addColorStop(1, '#b56b4a');
            ink.fillStyle = skin;
            ink.fill(eye.lid);
            ink.strokeStyle = '#512a1b';
            ink.lineWidth = 1.75;
            ink.stroke(eye.seam);
          }
        } : undefined);
    }

    function paint(stamp, still) {
      if (!image?.complete || !image.naturalWidth) return false;
      if (canvas.width !== image.naturalWidth || canvas.height !== image.naturalHeight) {
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
      }
      ctx.clearRect(0, 0, 1475, 692);
      if (still) return false;

      start ??= stamp;
      const time = stamp - start;
      const ringAge = Math.max(0, stamp - rangAt);
      drawKeeper(time, ringAge);
      drawHearth(time);
      drawSteam(time, Math.max(0, stamp - stirredAt));
      if (ringAge < .93) {
        handle(ctx, image, .075 * Math.sin(ringAge * 41) * Math.exp(-5.3 * ringAge));
      }
      return true;
    }

    return {
      show,
      react(prop) {
        const time = performance.now() / 1000;
        if (prop === 'bell') rangAt = time;
        else stirredAt = time;
        frames.repaint();
      }
    };
  };
})();
