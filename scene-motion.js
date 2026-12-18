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

    return (ctx, image, angle, x = 0, y = 0) => {
      ink.clearRect(0, 0, width, height);
      ink.save();
      ink.translate(pivotX - left + x, pivotY - top + y);
      ink.rotate(angle);
      ink.translate(-pivotX, -pivotY);
      ink.drawImage(image, 0, 0);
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

  window.createTavernMotion = function createTavernMotion(root) {
    const patches = document.createElement('div');
    root.append(patches);
    const tableLight = document.getElementById('tavern-table-light');
    const [tableDim, tableGlow] = tableLight.children;

    // Let the browser paint the small moving patches without copying them onto the panorama canvas.
    function addPatch(left, top, width, height, parent = patches) {
      const patch = document.createElement('canvas');
      patch.width = width;
      patch.height = height;
      patch.style.left = (100 * left / 1774) + '%';
      patch.style.top = (100 * top / 887) + '%';
      patch.style.width = (100 * width / 1774) + '%';
      patch.style.height = (100 * height / 887) + '%';
      parent.append(patch);
      return patch.getContext('2d');
    }

    const flowMargin = 18;
    const hearthX = 134, hearthY = 225;
    const hearth = document.createElement('canvas');
    hearth.width = 180;
    hearth.height = 225;
    const hearthInk = hearth.getContext('2d');
    hearthInk.translate(-hearthX, -hearthY);
    // Hot seams around the logs and below the iron grate, in painting coordinates.
    const coalSeams = [
      { x: 182, y: 408, width: 22, height: 11, delay: .82 },
      { x: 218, y: 420, width: 31, height: 12, delay: .34 },
      { x: 245, y: 393, width: 20, height: 15, delay: .1 },
      { x: 256, y: 426, width: 29, height: 12, delay: .51 },
      { x: 278, y: 414, width: 20, height: 11, delay: 1 }
    ];
    const spill = document.createElement('canvas');
    spill.width = 390;
    spill.height = 340;
    const lightInk = addPatch(0, 0, spill.width * 2, spill.height * 2, root);
    if (!lightInk) return { show() {}, react() {} };
    const spillInk = spill.getContext('2d');
    spillInk.scale(.5, .5);
    glow(spillInk, 216, 347, 274, 211, '#ff873b', .42);
    glow(spillInk, 228, 419, 122, 79, '#ffa54a', .25);
    glow(spillInk, 397, 406, 167, 130, '#f08038', .13);
    glow(spillInk, 403, 493, 205, 137, '#e67f36', .16);
    glow(spillInk, 619, 361, 146, 132, '#e17634', .12);

    const vapor = flowingPatch(388, 250, 96, 123, 7,
      'M411 357 C420 340 409 330 410 308 C407 287 422 277 445 266' +
      'Q457 266 453 280 C431 290 418 302 427 316' +
      'Q436 327 453 334 Q474 343 463 358 Q453 368 434 370 L405 369Z'
    );
    // Soften the plume once. Each wisp can then bend and rise using the same image.
    const steamX = 365, steamY = 214;
    const steamInk = addPatch(steamX, steamY, 139, 179);
    steamInk.translate(-steamX, -steamY);
    const wisp = document.createElement('canvas');
    const wispPadding = 12, wispLength = 100;
    wisp.width = 74;
    wisp.height = wispLength + 2 * wispPadding;
    const wispInk = wisp.getContext('2d');
    const wispTop = wispPadding, wispBottom = wispTop + wispLength;
    const mist = wispInk.createLinearGradient(0, wispBottom, 0, wispTop);
    mist.addColorStop(0, '#fce4c200');
    mist.addColorStop(.31, '#fce4c2b0');
    mist.addColorStop(.74, '#eedad064');
    mist.addColorStop(1, '#eedad000');
    wispInk.lineCap = 'round';
    wispInk.strokeStyle = mist;
    wispInk.moveTo(37, wispBottom);
    wispInk.bezierCurveTo(55, wispBottom - 10, 18, wispTop + 15, 37, wispTop);
    wispInk.lineWidth = 14;
    wispInk.filter = 'blur(3px)';
    wispInk.stroke();
    wispInk.globalAlpha = .65;
    wispInk.lineWidth = 5;
    wispInk.filter = 'blur(1px)';
    wispInk.stroke();

    const shouldersY = 251;
    const shoulders = flowingPatch(604, shouldersY, 574, 146, 6,
      'M628 339 Q659 291 707 274 Q731 265 750 280 L781 309' +
      'Q769 338 750 367 Q705 341 650 357Z' +
      'M1024 271 Q1066 264 1108 295 Q1140 319 1154 343' +
      'Q1129 341 1097 357 L1045 372 Q1032 330 1024 271Z', 18
    );
    // Eye corners and the vertical Bézier controls of the open and closed upper lids.
    const eyes = [
      { x: 838.8, y: 170.8, right: 874.5, end: 160.8, upper: [152.2, 154.6], closed: [171.4, 168.1] },
      { x: 898.4, y: 153.6, right: 926.4, end: 144.6, upper: [139.6, 139.5], closed: [154.2, 150.5] }
    ];
    const blinkX = 830, blinkY = 140;
    const blinkInk = addPatch(blinkX, blinkY, 110, 42);
    blinkInk.translate(-blinkX, -blinkY);
    const bellWidth = 87, bellHeight = 67;
    const bellInk = addPatch(1322, 342, bellWidth, bellHeight);
    const bell = new Image();
    const frames = sceneFrames(paint, .03);
    let image, start, eyelids;
    let blinking = false, displayedBellFrame = -1;
    let blinkAt = 2.3;
    let rangAt = -Infinity, stirredAt = -Infinity;

    function show(visible) {
      root.hidden = !visible;
      tableLight.hidden = !visible;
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
      bell.src = 'assets/tavern-bell.png';
    }

    function flowingPatch(left, top, width, height, feather, outline, strip = 9) {
      const ink = addPatch(left, top, width, height);
      const stencil = document.createElement('canvas');
      stencil.width = width;
      stencil.height = height;
      const mask = stencil.getContext('2d');
      mask.translate(-left, -top);
      mask.filter = 'blur(' + feather + 'px)';
      mask.fill(new Path2D(outline));

      // Resample adjacent strips of the painting so the motion leaves no gaps.
      return offset => {
        ink.clearRect(0, 0, width, height);
        let [drift, sourceTop] = offset(0);
        for (let row = 0; row < height; row += strip) {
          const [nextDrift, sourceBottom] = offset(row + strip);
          const shear = (nextDrift - drift) / strip;
          ink.setTransform(1, 0, shear, 1, drift - shear * row, 0);
          ink.drawImage(image, left - flowMargin, top + sourceTop,
            width + 2 * flowMargin, sourceBottom - sourceTop, -flowMargin, row, width + 2 * flowMargin, strip);
          drift = nextDrift;
          sourceTop = sourceBottom;
        }
        ink.resetTransform();
        ink.globalCompositeOperation = 'destination-in';
        ink.drawImage(stencil, 0, 0);
        ink.globalCompositeOperation = 'source-over';
      };
    }

    function hearthHeat(time) {
      return .5 + .32 * Math.sin(time * 1.75) + .18 * Math.sin(time * 2.64 + .7);
    }

    function drawHearth(time) {
      const heat = hearthHeat(time);
      const light = hearthHeat(time - .16);
      // Relight the original pixels in place so the flames, iron and stone stay registered.
      hearthInk.globalCompositeOperation = 'source-over';
      hearthInk.drawImage(image, hearthX, hearthY, hearth.width, hearth.height,
        hearthX, hearthY, hearth.width, hearth.height);
      hearthInk.globalCompositeOperation = 'multiply';
      glow(hearthInk, 225, 412, 79, 35, '#633924', .72 - heat * .58);
      hearthInk.globalCompositeOperation = 'color-dodge';
      for (const { x, y, width, height, delay } of coalSeams) {
        const pulse = hearthHeat(time - delay);
        glow(hearthInk, x, y, width, height, '#de9a4c', .07 + pulse ** 1.45 * .88);
      }
      glow(hearthInk, 220, 334, 76, 96, '#c67c35', .04 + light * .33);
      lightInk.clearRect(0, 0, lightInk.canvas.width, lightInk.canvas.height);
      lightInk.drawImage(hearth, hearthX, hearthY);
      lightInk.save();
      lightInk.globalCompositeOperation = 'screen';
      lightInk.globalAlpha = .15 + light * .83;
      lightInk.drawImage(spill, 0, 0, lightInk.canvas.width, lightInk.canvas.height);
      lightInk.restore();

      // Relight the visible wood, including the stretched foreground under the board.
      const flutter = .06 * Math.sin(time * 8.9) + .035 * Math.sin(time * 13.7 + .9);
      const reflection = smoothstep(light + flutter);
      tableDim.style.opacity = (.05 + (1 - reflection) * .66).toFixed(3);
      tableGlow.style.opacity = (.05 + reflection * .74).toFixed(3);
    }

    function drawSteam(time, stirAge) {
      const stirred = Math.max(0, 1 - stirAge / 1.1) * Math.min(1, stirAge * 12);
      vapor(row => {
        const rise = Math.max(0, 1 - row / 116);
        const drift = 8.5 * Math.sin(time * 2.4 + row * .071) + 4 * Math.sin(time * 3.2 + row * .047);
        const lift = 9 * Math.sin(time * 2.2 + row * .048);
        return [rise * (drift + stirred * 12), row + rise * (lift + stirred * 9)];
      });
      steamInk.clearRect(steamX, steamY, steamInk.canvas.width, steamInk.canvas.height);
      for (let i = 0; i < 3; i++) {
        const cycle = (time / (2.8 + i * .37) + i / 3) % 1;
        const top = 359 - cycle * 112 - stirred * 20;
        const bottom = 369 - cycle * 58;
        const x = 431 + (i - 1) * 7;
        const drift = Math.sin(time * 1.66 + i * 1.8) * (8 + 7 * cycle);
        const height = bottom - top;
        const scale = height / wispLength;
        const width = wisp.width * (.78 + cycle * .42);
        steamInk.save();
        steamInk.translate(x, bottom);
        steamInk.transform(1, 0, -drift * 1.6 / height, 1, 0, 0);
        steamInk.globalAlpha = Math.sin(Math.PI * cycle) ** 2 * (.15 + stirred * .16);
        steamInk.drawImage(wisp, -width / 2, -wispBottom * scale, width, wisp.height * scale);
        steamInk.restore();
      }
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

    function drawKeeper(time) {
      const breath = Math.sin(time * 1.55);
      const sway = Math.sin(time * .92);
      if (time > blinkAt + .235) blinkAt = time + 2.5 + Math.random() * 3.5;
      const blinkAge = time - blinkAt;
      if (blinking) blinkInk.clearRect(blinkX, blinkY, blinkInk.canvas.width, blinkInk.canvas.height);
      blinking = blinkAge > 0 && blinkAge < .233;
      if (blinking) {
        eyelids ??= eyes.map(makeEyelid);
        for (const [index, lid] of eyelids.entries()) {
          const amount = blinkAmount(blinkAge - index * .008);
          if (amount > 0) lid(blinkInk, amount);
        }
      }

      // Move the folds within the shirt and keep the rim-lit silhouette registered.
      shoulders(row => {
        const y = shouldersY + row;
        const amount = smoothstep((y - 263) / 52) * (1 - smoothstep((y - 330) / 66));
        return [amount * .65 * sway, row + amount * 1.45 * breath];
      });
    }

    function drawBell(stamp) {
      // The atlas contains only the moving hoop and the strip of wall it reveals.
      const frame = Math.floor((stamp - rangAt) * 30);
      const visibleFrame = frame > 0 && frame < 24 && bell.complete && bell.naturalWidth ? frame : -1;
      if (visibleFrame === displayedBellFrame) return;
      displayedBellFrame = visibleFrame;
      bellInk.clearRect(0, 0, bellWidth, bellHeight);
      if (visibleFrame < 0) return;
      bellInk.drawImage(bell, (frame % 6) * bellWidth, Math.floor(frame / 6) * bellHeight,
        bellWidth, bellHeight, 0, 0, bellWidth, bellHeight);
    }

    function paint(stamp, still) {
      if (!image?.complete || !image.naturalWidth) return false;
      patches.hidden = still;
      if (still) {
        drawHearth(.22);
        return false;
      }

      start ??= stamp;
      const time = stamp - start;
      drawKeeper(time);
      drawSteam(time, Math.max(0, stamp - stirredAt));
      drawHearth(time);
      drawBell(stamp);
      return true;
    }

    return {
      show,
      react(prop) {
        const time = performance.now() / 1000;
        if (prop === 'bell') {
          rangAt = time;
          if (start !== undefined) blinkAt = time - start + .1;
        } else stirredAt = time;
      }
    };
  };
})();
