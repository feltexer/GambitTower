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

    const flowMargin = 18;
    const hearthLeft = 92, hearthTop = 198;
    const hearth = document.createElement('canvas');
    hearth.width = 260;
    hearth.height = 255;
    const hearthOutline = new Path2D('M179 223 Q220 204 250 220 Q266 237 267 278' +
      'Q274 315 288 346 Q295 371 291 407 Q268 423 237 418' +
      'L193 417 Q171 406 172 379 Q166 365 172 345 Q154 323 166 294 Q171 255 179 223Z');
    const coals = new Image();
    const fire = new Image();
    const plumes = [
      { x: 188, y: 400, width: 73, height: 130, period: .61, phase: .13, drift: -9 },
      { x: 232, y: 391, width: 102, height: 183, period: .54, phase: .62, drift: 9 },
      { x: 210, y: 394, width: 94, height: 171, period: .48, phase: .34, drift: -6 },
      { x: 254, y: 409, width: 83, height: 133, period: .72, phase: .88, drift: 7 }
    ];
    const vapor = flowingPatch(388, 250, 96, 123, 7,
      'M411 357 C420 340 409 330 410 308 C407 287 422 277 445 266' +
      'Q457 266 453 280 C431 290 418 302 427 316' +
      'Q436 327 453 334 Q474 343 463 358 Q453 368 434 370 L405 369Z'
    );

    const keeperX = 509, keeperY = 18, keeperWidth = 768, keeperHeight = 414;
    const keeper = flowingPatch(keeperX, keeperY, keeperWidth, keeperHeight, 11,
      'M803 38 Q884 23 950 64 Q1005 91 995 146 Q992 180 977 210' +
      'Q1017 229 1083 231 Q1175 248 1229 328 L1261 413' +
      'Q1102 431 892 421 L530 423 Q536 346 617 281' +
      'Q666 234 723 224 Q686 196 709 145 Q713 103 757 82Z',
      6
    );
    const portrait = document.createElement('canvas');
    const portraitX = keeperX - flowMargin;
    portrait.width = keeperWidth + 2 * flowMargin;
    portrait.height = keeperY + keeperHeight + 8;
    const face = portrait.getContext('2d');
    face.translate(-portraitX, 0);
    const head = paintedPatch(669, 5, 394, 311, 875, 270);
    const handle = paintedPatch(1309, 337, 112, 90, 1363, 399);
    // Eye corners and the vertical Bézier controls of the open and closed upper lids.
    const eyes = [
      { x: 838.8, y: 170.8, right: 874.5, end: 160.8, upper: [152.2, 154.6], closed: [171.4, 168.1] },
      { x: 898.4, y: 153.6, right: 926.4, end: 144.6, upper: [139.6, 139.5], closed: [154.2, 150.5] }
    ];
    const embers = Array.from({ length: 16 }, (_, i) => ({
      phase: i / 16,
      x: 183 + Math.random() * 77,
      y: 370 + Math.random() * 40,
      drift: -25 + Math.random() * 51,
      rise: 85 + Math.random() * 116,
      period: 1.25 + Math.random() * 2.2,
      size: .55 + Math.random() * 1.15
    }));
    const frames = sceneFrames(paint, .016);
    let image, start, eyelids;
    let fireReady = false;
    let blinkAt = 2.3;
    let rangAt = -Infinity, stirredAt = -Infinity;

    function show(visible) {
      canvas.hidden = !visible;
      frames.setVisible(visible);
      if (!visible) {
        start = undefined;
        blinkAt = 2.3;
        rangAt = stirredAt = -Infinity;
        return;
      }
      if (image) return;
      image = new Image();
      image.addEventListener('load', frames.repaint, { once: true });
      image.src = 'assets/tavern.png';
      coals.addEventListener('load', prepareHearth, { once: true });
      fire.addEventListener('load', prepareHearth, { once: true });
      coals.src = 'assets/tavern-coals.png';
      fire.src = 'assets/tavern-flames.png';
    }

    function prepareHearth() {
      if (fireReady || !coals.complete || !fire.complete || !coals.naturalWidth || !fire.naturalWidth) return;
      const ink = hearth.getContext('2d');
      if (!ink) return;
      // Feather the new interior into the existing stonework and grate.
      ink.save();
      ink.translate(-hearthLeft, -hearthTop);
      ink.filter = 'blur(7px)';
      ink.fill(hearthOutline);
      ink.restore();
      ink.globalCompositeOperation = 'source-in';
      ink.drawImage(coals, 0, 0);
      fireReady = true;
      frames.repaint();
    }

    function flowingPatch(left, top, width, height, feather, outline, strip = 3) {
      const layer = document.createElement('canvas');
      const stencil = document.createElement('canvas');
      layer.width = stencil.width = width;
      layer.height = stencil.height = height;
      const ink = layer.getContext('2d');
      const mask = stencil.getContext('2d');
      mask.translate(-left, -top);
      mask.filter = 'blur(' + feather + 'px)';
      mask.fill(new Path2D(outline));

      // Resample adjacent strips of the painting so the motion leaves no gaps.
      return (offset, source = image, sourceX = left, sourceY = top) => {
        let [drift, sourceTop] = offset(0);
        for (let row = 0; row < height; row += strip) {
          const [nextDrift, sourceBottom] = offset(row + strip);
          const shear = (nextDrift - drift) / strip;
          ink.setTransform(1, 0, shear, 1, drift - shear * row, 0);
          ink.drawImage(source, sourceX - flowMargin, sourceY + sourceTop,
            width + 2 * flowMargin, sourceBottom - sourceTop, -flowMargin, row, width + 2 * flowMargin, strip);
          drift = nextDrift;
          sourceTop = sourceBottom;
        }
        ink.resetTransform();
        ink.globalCompositeOperation = 'destination-in';
        ink.drawImage(stencil, 0, 0);
        ink.globalCompositeOperation = 'source-over';
        ctx.drawImage(layer, left, top);
      };
    }

    function drawFlames(time) {
      const frameWidth = fire.naturalWidth / 4;
      const frameHeight = fire.naturalHeight;
      let light = 0;
      ctx.globalAlpha = .46;
      ctx.drawImage(fire, frameWidth, 0, frameWidth, frameHeight, 169, 343, 113, 77);
      // A tongue grows upward around its fixed ignition point, then fades as the hot gas rises.
      for (const [index, plume] of plumes.entries()) {
        const cycle = time / plume.period + plume.phase;
        const generation = Math.floor(cycle);
        const age = cycle - generation;
        const frame = (generation + index) % 4;
        const heat = smoothstep(age / .22) * (1 - smoothstep((age - .56) / .44));
        const height = plume.height * (.44 + .56 * smoothstep(age));
        const width = plume.width * (1.06 - .24 * age);
        const lean = plume.drift * (.2 + age);
        light += heat * height / 580;
        ctx.save();
        ctx.translate(plume.x, plume.y);
        ctx.transform(1, 0, -lean / height, 1, 0, 0);
        ctx.globalAlpha = heat * .94;
        ctx.drawImage(fire, frame * frameWidth, 0, frameWidth, frameHeight, -width / 2, -height, width, height);
        ctx.restore();
      }
      return light;
    }

    function drawHearth(time, still) {
      if (fireReady) ctx.drawImage(hearth, hearthLeft, hearthTop);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const light = fireReady ? drawFlames(time) : .48;
      glow(ctx, 212, 325, 218, 179, '#f56a20', .065 + light * .16);
      glow(ctx, 225, 355, 90, 84, '#ffac4d', .065 + light * .13);
      glow(ctx, 225, 527, 220, 91, '#ff9b3b', .07 + light * .16);
      glow(ctx, 418, 421, 76, 80, '#e9873c', .024 + light * .053);
      glow(ctx, 637, 362, 107, 123, '#e17634', .028 + light * .069);
      for (const [x, y, span] of [[167, 415, 32], [214, 430, 42], [269, 424, 33]]) {
        glow(ctx, x, y, span, 14, '#ff611b', .16 + .10 * Math.sin(time * 6 + x) + light * .12);
      }
      ctx.lineCap = 'round';
      for (const ember of still ? [] : embers) {
        const age = (time / ember.period + ember.phase) % 1;
        const x = ember.x + age * (ember.drift + 6 * Math.sin(age * 7 + ember.phase * 10));
        const speed = 1.4 - .8 * age;
        const y = ember.y - ember.rise * age * (1.4 - .4 * age);
        ctx.globalAlpha = smoothstep(age / .09) * (1 - age) ** 2;
        ctx.strokeStyle = '#ff9f3f';
        ctx.lineWidth = ember.size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - ember.drift * .026, y + ember.rise / ember.period * speed * .026);
        ctx.stroke();
        ctx.fillStyle = '#ffdf9a';
        ctx.beginPath();
        ctx.arc(x, y, ember.size * .47, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    function drawSteam(time, stirAge) {
      const stirred = Math.max(0, 1 - stirAge / 1.1) * Math.min(1, stirAge * 12);
      vapor(row => {
        const rise = Math.max(0, 1 - row / 116);
        const drift = 8.5 * Math.sin(time * 2.4 + row * .071) + 4 * Math.sin(time * 3.2 + row * .047);
        const lift = 9 * Math.sin(time * 2.2 + row * .048);
        return [rise * (drift + stirred * 12), row + rise * (lift + stirred * 9)];
      });
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const cycle = (time / (2.8 + i * .37) + i / 3) % 1;
        const top = 359 - cycle * 112 - stirred * 20;
        const bottom = 369 - cycle * 58;
        const x = 431 + (i - 1) * 7;
        const drift = Math.sin(time * 1.66 + i * 1.8) * (8 + 7 * cycle);
        const alpha = Math.sin(Math.PI * cycle) ** 2 * (.15 + stirred * .16);
        const mist = ctx.createLinearGradient(0, bottom, 0, top);
        mist.addColorStop(0, '#fce4c200');
        mist.addColorStop(.31, '#fce4c2b0');
        mist.addColorStop(.74, '#eedad064');
        mist.addColorStop(1, '#eedad000');
        ctx.beginPath();
        ctx.moveTo(x, bottom);
        ctx.bezierCurveTo(x + 18 + drift, bottom - 10, x - 19 + drift, top + 15, x + drift * 1.6, top);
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

    function makeEyelid(eye) {
      const { x, y, right, end, upper, closed } = eye;
      const layer = document.createElement('canvas');
      const left = Math.floor(x);
      const top = Math.floor(Math.min(...upper)) - 2;
      layer.width = Math.ceil(right) - left;
      layer.height = Math.ceil(Math.max(y, end, ...closed)) - top + 2;
      const ink = layer.getContext('2d');

      // Stretch the painted skin above the lash into the space the eyelid covers.
      for (let col = 0; col < layer.width; col++) {
        const across = Math.min(1, Math.max(0, (left + col + .5 - x) / (right - x)));
        const back = 1 - across;
        const arch = y * back ** 3 + 3 * upper[0] * back ** 2 * across
          + 3 * upper[1] * back * across ** 2 + end * across ** 3;
        ink.drawImage(image, left + col, arch - 5.2, 1, 4.6,
          col, arch - top - 1, 1, layer.height - (arch - top) + 1);
      }

      return (face, amount) => {
        const third = (right - x) / 3;
        const a = upper[0] + (closed[0] - upper[0]) * amount;
        const b = upper[1] + (closed[1] - upper[1]) * amount;
        face.save();
        face.beginPath();
        face.moveTo(x, y);
        face.bezierCurveTo(x + third, a, right - third, b, right, end);
        face.bezierCurveTo(right - third, upper[1], x + third, upper[0], x, y);
        face.clip();
        face.drawImage(layer, left, top);
        face.restore();
        face.beginPath();
        face.moveTo(x, y);
        face.bezierCurveTo(x + third, a, right - third, b, right, end);
        face.strokeStyle = '#462215';
        face.lineWidth = 1.35;
        face.stroke();
      };
    }

    function blinkAmount(age) {
      if (age <= 0 || age >= .225) return 0;
      if (age < .073) return 1 - (1 - age / .073) ** 2;
      if (age < .099) return 1;
      return 1 - smoothstep((age - .099) / .126);
    }

    function smoothstep(value) {
      const progress = Math.max(0, Math.min(1, value));
      return progress * progress * (3 - 2 * progress);
    }

    function drawKeeper(time, ringAge) {
      const breath = Math.sin(time * 1.55);
      const sway = Math.sin(time * .92);
      const nod = smoothstep((ringAge - .07) / .22) * (1 - smoothstep((ringAge - .31) / .52));
      if (time > blinkAt + .235) blinkAt = time + 2.5 + Math.random() * 3.5;
      const blinkAge = time - blinkAt;
      face.drawImage(image, portraitX, 0, portrait.width, portrait.height,
        portraitX, 0, portrait.width, portrait.height);
      eyelids ??= eyes.map(makeEyelid);
      // Move the face and eyelids together about the neck during the greeting.
      head(face, image, .006 * sway + .033 * nod, .55 * sway - 1.6 * nod,
        .45 * breath + 4.2 * nod, ink => {
          for (const [index, lid] of eyelids.entries()) {
            const amount = blinkAmount(blinkAge - index * .008);
            if (amount > 0) lid(ink, amount);
          }
        });

      // Breathing stays in the shoulders and fades out at the collar and table.
      keeper(row => {
        const y = keeperY + row;
        const shoulders = smoothstep((y - 263) / 52) * (1 - smoothstep((y - 330) / 89));
        return [shoulders * .65 * sway, row + shoulders * 1.45 * breath];
      }, portrait, keeperX - portraitX, keeperY);
    }

    function paint(stamp, still) {
      if (!image?.complete || !image.naturalWidth) return false;
      if (canvas.width !== image.naturalWidth || canvas.height !== image.naturalHeight) {
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
      }
      ctx.clearRect(0, 0, 1475, 692);
      if (still) {
        drawHearth(.22, true);
        return false;
      }

      start ??= stamp;
      const time = stamp - start;
      const ringAge = Math.max(0, stamp - rangAt);
      drawKeeper(time, ringAge);
      drawSteam(time, Math.max(0, stamp - stirredAt));
      drawHearth(time, false);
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
