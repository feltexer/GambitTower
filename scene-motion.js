'use strict';

(() => {
  function sceneFrames(draw) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let visible = false, frame, last = -Infinity;

    function request() {
      if (!visible || document.hidden || frame !== undefined) return;
      frame = requestAnimationFrame(stamp => {
        frame = undefined;
        if (!visible || document.hidden) return;
        const time = stamp / 1000;
        if (time - last < .038) return request();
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
      ink.drawImage(image, -pivotX, -pivotY);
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
})();
