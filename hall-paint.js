'use strict';

// Original artwork for the Moonlit Hall. The paths, palette and lighting are authored here.
window.moonlitPainting = (() => {
  const paths = new Map();
  const ink = '#100f15';

  function shape(ctx, outline, fill, stroke, width = 1) {
    let path = paths.get(outline);
    if (!path) {
      path = new Path2D(outline);
      paths.set(outline, path);
    }
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill(path);
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke(path);
    }
    return path;
  }

  function oval(ctx, x, y, rx, ry, fill, stroke, width = 1) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.lineWidth = width;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function linear(ctx, x0, y0, x1, y1, stops) {
    const light = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(([at, color]) => light.addColorStop(at, color));
    return light;
  }

  function glow(ctx, x, y, radius, center, edge = '#00000000') {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, center);
    light.addColorStop(1, edge);
    return light;
  }

  function seeded(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function lancet(x, top, shoulder, width, bottom) {
    const half = width / 2;
    return 'M' + (x - half) + ' ' + bottom + 'V' + shoulder +
      'Q' + (x - half) + ' ' + (top + 75) + ' ' + x + ' ' + top +
      'Q' + (x + half) + ' ' + (top + 75) + ' ' + (x + half) + ' ' + shoulder +
      'V' + bottom + 'Z';
  }

  function architecture(ctx, width, height, horizon) {
    ctx.save();
    ctx.scale(width / 1440, horizon / 410);
    ctx.lineJoin = 'round';
    ctx.fillStyle = linear(ctx, 0, 0, 0, 480, [[0, '#111422'], [.57, '#232735'], [1, '#161720']]);
    ctx.fillRect(0, 0, 1440, height * 410 / horizon);

    const random = seeded(193);
    const masonry = ['#232733', '#1d2230', '#242734', '#1c202b', '#292b38', '#20232f'];
    for (let row = 0; row < 11; row++) {
      const y = row * 42 - 22;
      for (let x = (row % 2 ? -51 : -14); x < 1440; x += 95) {
        const rise = random() * 4;
        const span = 88 + random() * 5;
        shape(ctx, `M${x + 2} ${y + rise}h${span - 4}l4 4v31l-5 5h-${span - 9}l-4 -5Z`,
          masonry[Math.floor(random() * masonry.length)], '#12141e', 1.3);
        ctx.strokeStyle = random() > .5 ? '#8294a11c' : '#a07c6224';
        ctx.beginPath();
        ctx.moveTo(x + 8, y + rise + 1);
        ctx.lineTo(x + span - 10, y + rise + 1);
        ctx.stroke();
      }
    }

    [92, 323, 1117, 1348].forEach((x, i) => {
      const top = i % 3 === 0 ? 20 : 88;
      shape(ctx, lancet(x, top, 244, 224, 437), '#171923', '#11111b', 14);
      shape(ctx, lancet(x, top + 8, 244, 205, 437), '#11141d', '#444453', 4);
      const recess = shape(ctx, lancet(x, top + 19, 244, 178, 437), '#10121c', '#262a39', 3);
      ctx.save();
      ctx.clip(recess);
      ctx.fillStyle = glow(ctx, x + (x < 720 ? 55 : -55), 305, 139, '#44506a64');
      ctx.fillRect(x - 109, top + 20, 218, 430);
      shape(ctx, `M${x - 33} 431v-125l33-52 31 52v125ZM${x - 70} 423h145M${x - 44} 411h89m-76-10h64`,
        '#171a28', '#292e41', 2);
      shape(ctx, `M${x - 76} 357l53-41m21 98 68-50M${x - 41} 271l46-63`,
        null, '#58627532', 1);
      ctx.restore();
      shape(ctx, `M${x - 99} 252v185m18-177v171m161-171v171m18-179v185`,
        null, '#564b49', 1.4);
      for (let n = 0; n < 6; n++) {
        const y = 260 + n * 27;
        shape(ctx, `M${x - 107} ${y}l24 2m164 0l24 -2`, null, '#0f111b', 2);
      }
    });

    shape(ctx, lancet(720, -36, 265, 481, 453), '#1b202e', '#10121a', 18);
    shape(ctx, lancet(720, -17, 260, 441, 453), '#181f31', '#4b4c5d', 8);
    shape(ctx, lancet(720, 1, 257, 405, 453), '#263c57', '#151a2a', 6);

    ctx.save();
    ctx.clip(new Path2D(lancet(720, 6, 258, 391, 447)));
    ctx.fillStyle = linear(ctx, 0, 0, 0, 439, [[0, '#2b4964'], [.55, '#537084'], [1, '#222a3c']]);
    ctx.fillRect(518, 0, 404, 451);
    ctx.fillStyle = glow(ctx, 711, 112, 220, '#8fc0d58f');
    ctx.fillRect(495, 0, 451, 331);
    oval(ctx, 719, 101, 48, 48, '#d6d4bb');
    oval(ctx, 716, 97, 45, 44, '#e3dfc5');
    for (let i = 0; i < 145; i++) {
      const x = 515 + random() * 400, y = 10 + random() * 246;
      if (Math.hypot(x - 717, y - 100) < 51) oval(ctx, x, y, 1 + random() * 5, 1 + random() * 2, '#8e8d842e');
      else oval(ctx, x, y, .7 + random(), .6 + random() * .45, '#d9e3da44');
    }
    shape(ctx, 'M504 283l64-60 36 31 48-49 57 29 44-27 35 33 51-38 95 64v164H504Z', '#2c3d53');
    shape(ctx, 'M505 332l97-58 58 57 54-45 63 36 48-28 91 45v99H505Z', '#222b3d');
    for (let x = 575; x < 876; x += 72) {
      shape(ctx, lancet(x, 119 + Math.abs(720 - x) * .42, 262, 65, 451), null, '#151e32', 6);
      shape(ctx, `M${x} 220v235M${x - 31} 283l62 54-62 58`, null, '#1d2b41', 4);
    }
    shape(ctx, 'M523 355h391M524 275h392M720 9v82m-21-46h42', null, '#172137', 4);
    oval(ctx, 720, 106, 63, 63, '#00000000', '#263448', 6);
    ctx.restore();

    for (const x of [425, 1015]) {
      shape(ctx, `M${x - 27} -2h54v394l19 11v22h-92v-22l19-11Z`, '#1b1b26', '#0d0f18', 5);
      shape(ctx, `M${x - 24} 0v394m17-366v343m15-366v387m13-384v375m-45 15h49m-61 8h74`,
        null, '#424555', 2);
    }

    for (const [x, sign] of [[420, 1], [1020, -1]]) {
      ctx.save();
      ctx.translate(x, 30);
      ctx.scale(sign, 1);
      shape(ctx, 'M-65 6h134l-8 12H-58Z', '#5a463d', '#14121b', 2);
      shape(ctx, 'M-57 17l-2 226 13-13 9 23 14-7 12 26 19-16 21 5 17-11 13 14-5-246Z',
        linear(ctx, -60, 0, 62, 0, [[0, '#2d4166'], [.29, '#1d2b4d'], [.59, '#303e60'], [1, '#17243e']]),
        '#121524', 3);
      shape(ctx, 'M-49 25l-1 200M46 25l6 195M-45 34h85', null, '#897052', 1.4);
      shape(ctx, 'M10 80c-28 4-38 26-28 43 9 15 31 19 46 3-37 12-51-26-18-46ZM0 153l6 8-6 10-6-10Z',
        '#a99267');
      shape(ctx, 'M-35 42q12 72 8 139m59-140-8 126m-59 31 4 25', null, '#536381', 2);
      ctx.restore();
    }

    ctx.fillStyle = glow(ctx, 715, 178, 639, '#00000000', '#090911bf');
    ctx.fillRect(0, 0, 1440, 490);
    ctx.restore();
  }

  function tabletop(ctx, width, height, horizon) {
    const h = height - horizon;
    ctx.save();
    ctx.translate(0, horizon);
    ctx.fillStyle = linear(ctx, 0, 0, 0, h, [[0, '#3a261f'], [.19, '#35231f'], [.75, '#201719'], [1, '#121116']]);
    ctx.fillRect(0, 0, width, h);
    const center = width * .5;
    const random = seeded(404);
    for (let i = -10; i <= 10; i++) {
      const near = center + i * width * .157, far = center + i * width * .068;
      const farNext = far + width * .068, nearNext = near + width * .157;
      ctx.beginPath();
      ctx.moveTo(far, 0); ctx.lineTo(farNext, 0); ctx.lineTo(nearNext, h); ctx.lineTo(near, h); ctx.closePath();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = random() > .5 ? '#b77b4212' : '#0e0a122d';
      ctx.fillRect(0, 0, width, h);
      for (let n = 0; n < 34; n++) {
        const fraction = random();
        const x = far + fraction * (farNext - far);
        const end = near + fraction * (nearNext - near);
        const curl = (random() - .5) * width * .017;
        const initial = n % 6 === 0 ? 0 : random() * .82;
        const finish = Math.min(1, initial + .12 + random() * .53);
        const point = t => x + (end - x) * t + Math.sin(t * Math.PI) * curl;
        const shade = random() > .43 ? '#120e1492' : '#ac805244';
        ctx.strokeStyle = shade;
        ctx.lineWidth = .5 + random() * 1.25;
        ctx.beginPath();
        ctx.moveTo(point(initial), h * initial);
        for (let j = 1; j <= 9; j++) {
          const t = initial + (finish - initial) * j / 9;
          ctx.lineTo(point(t), t * h);
        }
        ctx.stroke();
      }
      ctx.restore();
      ctx.strokeStyle = '#100e14b8';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(far, 0); ctx.lineTo(near, h); ctx.stroke();
      ctx.strokeStyle = '#a87a4e42';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(far + 1, 0); ctx.lineTo(near + 2, h); ctx.stroke();
    }
    ctx.fillStyle = linear(ctx, 0, 0, 0, h, [[0, '#a2795428'], [.03, '#00000016'], [.63, '#00000000'], [1, '#0b0a10bd']]);
    ctx.fillRect(0, 0, width, h);
    ctx.restore();
  }


  function shoulder(ctx, mirrored) {
    ctx.save();
    if (mirrored) {
      ctx.translate(1440, 0);
      ctx.scale(-1, 1);
    }
    shape(ctx, 'M324 384Q340 323 381 275l35-39 49-11 38 11 43 48 77 19-9 114H334Z',
      mirrored ? '#1a2030' : '#27252d', ink, 5);
    shape(ctx, 'M358 356q13-57 68-110l53-12 47 45 26 55-32 44-50-14-55 4Z',
      linear(ctx, 367, 247, 535, 351, [[0, mirrored ? '#363d51' : '#5e514a'], [.31, '#394052'], [.66, '#282836'], [1, '#1b1b26']]),
      '#120f16', 6);
    shape(ctx, 'M372 345q31-70 72-93l38-5 36 42-5 19q-52-43-110 43Z',
      mirrored ? '#50586b' : '#6d6258', '#21212b', 4);
    shape(ctx, 'M379 343q36-73 70-87l31-5 29 32M391 358q51-36 103-15m-87 20q46-14 78-7',
      null, mirrored ? '#9a9ba8' : '#bca287', 1.65);
    shape(ctx, 'M431 299l24-23 29 12-6 28-23 12-24-11Z', '#2a2a3a', '#987d5f', 1.4);
    shape(ctx, 'M439 302l16-17 19 9-5 17-15 9-15-8Zm14-8v22m-9-10 20-6',
      null, '#a08a6d', 1.2);
    for (const [x, y] of [[387, 337], [400, 318], [416, 296], [484, 278], [497, 290], [510, 331], [467, 346]]) {
      oval(ctx, x, y, 3.2, 3.2, '#4b392f', '#14111a', 1);
      oval(ctx, x - .8, y - .8, 1.45, 1.45, mirrored ? '#85898f' : '#c6a579');
    }
    shape(ctx, 'M379 357l68-19 38 6 39 25 64 30-58 30-36-17-24 13-38-11-33 10-13-19-40-7Z',
      mirrored ? '#263451' : '#344461', '#14141e', 5);
    shape(ctx, 'M373 362l72-14 39 7 59 34-32-3-47-21-46 5 1 11-27-6-38 13Zm32 34 31-16 34 2 47 28-24 2-26-12-34 7Z',
      mirrored ? '#49577a' : '#546887');
    shape(ctx, 'M382 377l62-18 37 9m-72 29 31-15 32 4 22 14m-123-34 24-12',
      null, '#8793aa78', 1.8);
    shape(ctx, 'M496 357q36 8 68 39l-25 34-32-4-38-36Z', '#302a29', '#1b171e', 5);
    shape(ctx, 'M505 367l34 19 12 13-15 18-21-6-29-24Z', '#55504c', '#94806a', 1.8);

    // Claws rest on the table. Fur breaks the edge of the gauntlet.
    shape(ctx, 'M384 404l30-6 21 9 23 10 16 28-5 12-16 11-12-14-3 15-21 7-14-21-12 14-18-8-4-16-13 12-15-12 9-29Z',
      '#332b2c', '#141017', 5);
    shape(ctx, 'M361 429l13-16 15-2-4 14 15-11 16 6-1 13 14-9 15 7-1 13 15-5 8 9-8 9-20-10-11 5-13-11-7 11-19-12-12 6-10-6Z',
      mirrored ? '#565764' : '#786052');
    shape(ctx, 'M355 443q-4 11-8 16 13-3 18-13m14 4q-3 11 0 17 10-3 12-13m18-6q1 14 7 19 8-7 6-14m24-6q3 10 10 15 6-8 1-15',
      '#c1ab84', '#47352c', 1.6);
    ctx.restore();
  }

  function guardian(ctx, width, horizon) {
    ctx.save();
    ctx.scale(width / 1440, horizon / 410);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    shape(ctx, 'M272 418l36-41 21-60 66-71 39-23 76-29 63-51 45-19h202l49 20 57 42 76 31 69 44 31 51 24 52 33 49H297Z',
      linear(ctx, 290, 200, 1160, 408, [[0, '#101725'], [.44, '#2b3345'], [.68, '#242537'], [1, '#101622']]),
      '#101018', 9);
    shape(ctx, 'M374 318l47-78 102-63 63 18 43-34 99 19 102-18 101 47 92 44 81 96-72-45 19 52-80-41 15 61-97-31-68 58H612l-110-54-73 12 23-38Z',
      linear(ctx, 406, 207, 1000, 371, [[0, '#304766'], [.28, '#253553'], [.62, '#18253e'], [1, '#3a5374']]), '#151726', 5);
    shape(ctx, 'M409 263l102-60 72 9 33-27 46 32-76 21-49 14-75 3-66 44Zm455-65 79 42 62 20 54 54-47-17-34-31-51-5-72-32Z',
      '#4f6481');
    shape(ctx, 'M493 217l80 8m-113 18 75-6m377-18 43 28m17 11 61 39m-20 1 30 33m-605-69-27 23',
      null, '#8a9db7a1', 1.7);
    shape(ctx, 'M505 306l65-58 58 34 74 31 70-15 64-31 63-14 41 68-18 87H525Z',
      linear(ctx, 555, 263, 905, 430, [[0, '#3a3238'], [.38, '#252530'], [1, '#1d1b25']]), '#101018', 4);
    shape(ctx, 'M508 322l31-29 268 78 87 28-19 17-138-29Zm425-16-31-16-150 83-90 38 58 4 89-50Z',
      '#574032', '#1a171b', 5);
    shape(ctx, 'M526 315l280 72 68 23m49-105-154 89-29 11', null, '#a6865d', 1.7);
    shape(ctx, 'M580 313q86 72 140 68 66-5 140-63m-239 27q101 56 194 0',
      null, '#977e5a', 1.9);
    for (let i = 0; i < 13; i++) {
      const t = i / 12;
      oval(ctx, 590 + 260 * t, 324 + 59 * Math.sin(Math.PI * t), 6.4, 3.6, '#00000000', '#b19b73', 1.1);
    }
    oval(ctx, 721, 388, 26, 24, '#44352e', '#15131b', 4);
    oval(ctx, 721, 388, 20, 18, '#2f2d36', '#a18c65', 2);
    shape(ctx, 'M711 392l1-17 9 8 10-8v17l-10 8Zm3-4 7 6 7-6',
      null, '#c2a87b', 1.8);
    shoulder(ctx, false);
    shoulder(ctx, true);

    // Head silhouette, neck ruff, face planes and etched hair.
    shape(ctx, 'M547 198l18-29 25-16-3-38-17-56 34 14 36 26 28 7 21-9 34 6 39-13 30 16 37-41 30-14-9 53-4 44 31 22 20 38-15-2 19 33-23 1 9 27-19 4-2 31-26-1 1 22-29-8-23 21-20-8-23 23-20-20-20 11-22-21-26 7-16-22-19 3-2-31-18 10 5-27-22-10 14-28-18 6 19-31-15 4Z',
      linear(ctx, 571, 101, 878, 316, [[0, '#625349'], [.27, '#34333d'], [.59, '#4a4650'], [1, '#21222e']]),
      '#111019', 7);
    shape(ctx, 'M584 73l25 16 30 29-34 30-10-36Zm262-10-34 26-18 27 35 36 15-43Z',
      '#39303b', '#15131c', 3);
    shape(ctx, 'M595 86l32 29-16 5-11 18Zm244-5-30 30 15 12 13 16Z', '#9c7368');
    shape(ctx, 'M599 97l18 15-11 16Zm236-5-18 22 14 15Z', '#60434b');
    shape(ctx, 'M608 143l40-38 27 10 28-12 25 6 29-12 32 14 39 33 35 51-12-4 15 34-32-9-5 39-33-4-11 41-47 15-24 23-32-23-40 1-23-37-29 1 9-37-31 7 17-37-17 3Z',
      linear(ctx, 600, 126, 814, 303, [[0, '#827064'], [.32, '#61565b'], [.69, '#554c51'], [1, '#35313b']]), '#25202b', 3);
    shape(ctx, 'M641 126l41-7 27 29 11-32 32 18 35-11 35 31 20 37-34-17-41-8-43 34-38-23-32-5-46 25 10-35Z',
      '#777078');
    shape(ctx, 'M615 154l36-27 29 0 18 15-21-4-46 15Zm123-25 20 6 24-7 31 27-28-13-22 5Zm-99 31-30 39 27-12 21-18Zm142 1 30 16 29 22-16-31Z',
      '#9b8b82');
    shape(ctx, 'M620 196q31-23 64-9l25 37-34-17-28-1-30 13Zm200-1q-33-24-65-9l-21 38 31-17 28-1 29 13Z',
      '#211c28', '#17141e', 3);
    shape(ctx, 'M642 193l36 6 13 10-25 0q-17-2-24-16Zm156 0-35 6-13 10h25q17-2 23-16Z',
      '#cf7d37', '#171217', 2);
    shape(ctx, 'M651 198l25 4 7 4h-17l-12-5Zm138 0-24 4-7 4h17l12-5Z', '#f3bd72');
    oval(ctx, 670, 202.6, 2.2, 3.9, '#1d1319');
    oval(ctx, 772, 202.6, 2.2, 3.9, '#1d1319');
    oval(ctx, 667.5, 202.7, 1.05, .8, '#fff0bd');
    oval(ctx, 769.5, 202.7, 1.05, .8, '#fff0bd');

    shape(ctx, 'M692 198l19-17 11 13 12-14 18 18 18 35 29 16-9 18-22 15-46 20-46-19-25-16-10-21 29-12Z',
      linear(ctx, 658, 205, 781, 282, [[0, '#a58c77'], [.33, '#897975'], [.71, '#64575c'], [1, '#493e47']]), '#30252c', 3);
    shape(ctx, 'M694 205l19-12 9 12 13-14 12 28-27 6-31-4Zm-31 47 32-17 20 18-3 20-33 2-20-12Zm113-3-28-14-15 16 3 19 31 2 16-11Z',
      '#b09985');
    shape(ctx, 'M681 270l17 4 23-8 29 8 15-3-11 24-32 13-33-13Z', '#1f171e', '#161118', 3);
    shape(ctx, 'M689 299l23 3 12 6 16-7 12-2-16 17-17 3-18-8Z', '#795353');
    shape(ctx, 'M687 274l8 3 5 11 5-8 9 1 6 3 7-3 9-1 5 8 6-11 10-3-5 15-9 10-7-5-12 5-10-5-7 4-13-10Z',
      '#cdb791', '#6a5349', 1.4);
    shape(ctx, 'M701 237l16-8 13 2 17 7-4 13-19 13-19-11-7-8Z',
      linear(ctx, 702, 228, 741, 260, [[0, '#51454d'], [.35, '#2e2933'], [1, '#1a1721']]), '#1d1720', 2.6);
    shape(ctx, 'M706 239l13-6 15 6-11 3Zm-12 20-14 3m74-2 14 3',
      null, '#d3b39b', 1.15);
    shape(ctx, 'M722 259v9m-64-30 13 1m-21 10 14-1m122-13-15 2m25 11-20-2',
      null, '#463139', 1.5);
    shape(ctx, 'M631 216l-30 23 25-5-21 27 31-6-12 18 21-4 7 27-19-12-10 1-15-10-13 2 4-20-17 4 9-20-11 6 14-31Zm181 3 29 26-23-6 20 22-24 1 6 15-22-3-9 24 20-13 9 6 17-13 12 6 7-19 13 3-3-19 14 5-14-25Z',
      '#2e2937');
    shape(ctx, 'M655 301l23 14 5 17 19-7 16 18 12-11 15-4 20-17 23-16-10 26-24 25-29 14-16-12-19 3-9-17-17-4Z',
      '#655259', '#24212c', 2.4);

    const random = seeded(209);
    for (const sign of [-1, 1]) {
      for (let n = 0; n < 37; n++) {
        const y = 131 + random() * 174;
        const x = 720 + sign * (91 + random() * 38 - Math.max(0, y - 245) * .27);
        const dx = sign * (4 + random() * 13);
        const len = 4 + random() * 13;
        ctx.beginPath();
        ctx.moveTo(x, y); ctx.quadraticCurveTo(x + dx * .5, y + len * .51, x + dx, y + len);
        ctx.strokeStyle = n % 4 === 0 ? '#b1a19572' : n % 2 ? '#211e2cbd' : '#84757a60';
        ctx.lineWidth = .7 + random() * 1.45;
        ctx.stroke();
      }
    }
    shape(ctx, 'M635 151l17-7 13-3m103-3 22 7 15 11m-165 36 22-7 14 2m91 0 17-4 24 10m-199-49-10-36m238 36 7-34',
      null, '#b8a093', 1.45);
    ctx.restore();
  }


  function candlestick(ctx, x, height, time, lit, still) {
    ctx.save();
    ctx.translate(x, 0);
    oval(ctx, 0, 3, 29, 9, '#1b1416af');
    oval(ctx, 0, 0, 24, 6, '#2b2223', '#0d0e15', 2);
    oval(ctx, 0, -2.6, 20, 4.1, '#514238', '#90765a', 1);
    shape(ctx, 'M-6 -2l2-19-9-4v-4h26v4l-9 4 2 19Z', '#584538', '#151219', 2);
    oval(ctx, 0, -28, 15, 5, '#a78c64', '#392b25', 2);
    shape(ctx, `M-11 -29l2 ${29 - height}q9 -5 19 0l1 ${height - 29} 6 3-13 3-22-3Z`,
      linear(ctx, -15, 0, 14, 0, [[0, '#9d704b'], [.38, '#dac498'], [.64, '#c19e71'], [1, '#8b6552']]),
      '#493229', 1.65);
    oval(ctx, .4, -height + 1, 9.5, 3.6, '#dec99e', '#977653', 1);
    shape(ctx, `M-8 ${-height + 4}v14q2 4 4 0v-8m9-7v23q3 5 5 0v-15m-9 19v13q2 4 4 0v-9`,
      null, '#eee0af96', 2.2);
    ctx.strokeStyle = '#2c2120';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, -height + 1);
    ctx.quadraticCurveTo(-1, -height - 2, 1, -height - 6);
    ctx.stroke();
    if (lit) {
      const sway = still ? 0 : Math.sin(time * 8 + x * .21) * 2.6 + Math.sin(time * 13 + x * .1) * 1.3;
      ctx.save();
      ctx.translate(0, -height - 5);
      oval(ctx, 0, -7, 27, 38, glow(ctx, 0, -7, 30, '#ffb55656'));
      ctx.rotate(sway * .048);
      shape(ctx, 'M0 3c-7-2-9-7-4-16 2-4 5-9 5-13 5 5 7 11 7 16 0 7-3 11-8 13Z',
        linear(ctx, 0, -25, 0, 3, [[0, '#facc7d'], [.46, '#ffb259'], [.79, '#f47a37'], [1, '#59729a']]));
      shape(ctx, 'M0 1c-3-3-4-7-1-12l3-7c4 7 4 15-2 19Z', '#fff1be');
      ctx.restore();
    }
    ctx.restore();
  }

  function candles(ctx, time, lit, fade, still) {
    candlestick(ctx, -25, 65, time, lit, still);
    candlestick(ctx, 22, 111, time, lit, still);
    candlestick(ctx, 49, 53, time, lit, still);
    if (!lit && fade < 1 && !still) {
      ctx.save();
      ctx.globalAlpha = Math.sin(fade * Math.PI) * .63;
      ctx.translate(24 + fade * 18, -118 - fade * 35);
      ctx.scale(1 + fade * .4, 1 + fade * .5);
      shape(ctx, 'M0 1C-11-7 12-10 5-19S-10-25 3-43', null, '#c3c0be80', 3.1);
      shape(ctx, 'M1 0C-8-7 15-12 8-20S-5-26 5-34', null, '#d6d3ce4a', 5.2);
      ctx.restore();
    }
  }

  function book(ctx, openness) {
    oval(ctx, 0, 2, 79, 14, '#181017a6');
    // The rear part of the book is the hinge line. Both covers pivot around it.
    shape(ctx, 'M-69 -20l68-17 63 14-1 19-61 13-65-13Z', '#57313a', '#1d161e', 3.2);
    shape(ctx, 'M-63 -15l62-16 56 13v11L2 4l-64-12Z', '#9d8064', '#463530', 1.5);
    shape(ctx, 'M-61 -12l61 13 54-12m-113 3L0 2l54-11m-107-15-3 4L0 -8l50-11',
      null, '#d6b3848f', 1);
    if (openness < .001) {
      shape(ctx, 'M-70-20l68-19 65 15L1-10Z', '#542b35', '#211720', 2.4);
      shape(ctx, 'M-59-21l57-15 54 12L1-13Z', null, '#af8454', 1);
      shape(ctx, 'M-16-26l17-4 18 5-16 4Zm6 0 13 3 10-3-11-2Z', '#b18555');
      oval(ctx, 4, -20.5, 5, 2.2, '#945052', '#643236');
      return;
    }
    const a = openness;
    const left = -69 - a * 16;
    const right = 63 + a * 21;
    const back = -32 - a * 8;
    const fold = -19 - a * 24;
    ctx.beginPath();
    ctx.moveTo(left, -14); ctx.lineTo(-2, fold - 13); ctx.lineTo(right, -16);
    ctx.lineTo(right - 3, -3); ctx.lineTo(1, 11); ctx.lineTo(left + 3, -2); ctx.closePath();
    ctx.fillStyle = '#542b35'; ctx.fill(); ctx.strokeStyle = '#251921'; ctx.lineWidth = 2.1; ctx.stroke();
    ctx.fillStyle = linear(ctx, left, 0, right, 0, [[0, '#b39b74'], [.43, '#e3ca9d'], [.51, '#a58462'], [.63, '#d8b98a'], [1, '#e2c89d']]);
    ctx.beginPath();
    ctx.moveTo(left + 5, -12);
    ctx.quadraticCurveTo(left + 33, back - 12, 0, fold);
    ctx.quadraticCurveTo(right - 23, back - 14, right - 5, -13);
    ctx.lineTo(right - 9, -5); ctx.quadraticCurveTo(right - 36, -19, 0, 6);
    ctx.quadraticCurveTo(left + 31, -16, left + 10, -5);
    ctx.closePath(); ctx.fill();
    ctx.lineWidth = 1; ctx.strokeStyle = '#5c4436'; ctx.stroke();
    ctx.strokeStyle = '#52373080';
    for (let i = 0; i < 5; i++) {
      const y = -24 + 3.15 * i;
      ctx.beginPath(); ctx.moveTo(-59 + 5 * i, y + 4); ctx.quadraticCurveTo(-36, y - 6 - a * 5, -12, y + 1); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(15, y + 1); ctx.quadraticCurveTo(41, y - 12 - a * 5, 57 - 4 * i, y + 1); ctx.stroke();
    }
    shape(ctx, 'M-32 -11l7 10 5-4-3-8Zm51-12 2-13 5 2-4 10Z', '#86464b');
  }

  function skull(ctx, eye, bounce, moon) {
    ctx.save();
    ctx.translate(0, -bounce * 3);
    ctx.rotate(.026 * bounce);
    oval(ctx, 0, 1, 40, 10, '#130f16bc');
    shape(ctx, 'M-48-36l2-21 17-17 29-8 24 6 17 13 7 20-6 15-10 3-5 18-21 10-27-6-10-20-13-3Z',
      linear(ctx, -38, -66, 35, -7, [[0, '#e2cca5'], [.37, '#ad977b'], [.69, '#857062'], [1, '#5d4b46']]),
      '#1b181f', 3.4);
    shape(ctx, 'M-41-53l17-13 25-8 16 4-10 7-26 1-13 10-10 12Zm37 32 10-4 12 3 4 12-11 5-19-6Z',
      '#decaab');
    shape(ctx, 'M-34-49q10-4 23 3l-1 16-9 5-13-6-6-11Zm42 5q16-10 27-4l-1 13-10 10-12-2-7-8Z',
      '#211b22', '#5a4741', 2.3);
    shape(ctx, 'M-2-38l-8 20 9-2 7 4 1-10Zm-26 11 6 10-2 8-7-12m55-4-8 10-1 10 10-8',
      '#2f2228');
    shape(ctx, 'M-31-16l12 8 17 4 14-1 12-9-1 9-12 11-18 2-16-7Z', '#a99375', '#403238', 1.6);
    shape(ctx, 'M-21-10l2 9m5-7 1 11m6-9v11m6-10v10m7-12-1 10m8-13-2 10m8-15-4 9m15-60-6 7 5 4-5 4m-29-28 3 10-7 7 4 8',
      null, '#4e3b39', 1.4);
    if (eye > 0) {
      ctx.globalAlpha = eye;
      for (const [x, y] of [[-25, -37], [21, -37]]) {
        const color = moon ? '#aaddffbb' : '#f6b766b6';
        oval(ctx, x, y, 13, 16, glow(ctx, x, y, 14, color));
        oval(ctx, x, y, 3, 3, moon ? '#dff6ff' : '#ffba67');
      }
    }
    ctx.restore();
  }

  function objects(ctx, frame) {
    const { width, height, places, candleLight, bookOpen, echo, time, still, smoke } = frame;
    const candle = places.candles;
    if (candleLight > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = candleLight * .84;
      const radius = Math.max(145, candle.size * 3.2);
      ctx.fillStyle = glow(ctx, candle.x, candle.y - candle.size * .52, radius, '#b566245f');
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
    const draw = (kind, render) => {
      const at = places[kind];
      ctx.save();
      ctx.translate(at.x, at.y);
      ctx.scale(at.size / 100, at.size / 100);
      render();
      ctx.restore();
    };
    draw('candles', () => candles(ctx, time, frame.lit, smoke, still));
    draw('book', () => book(ctx, bookOpen));
    const wave = echo.age < 1.8 ? Math.sin(Math.PI * echo.age / 1.8) : 0;
    const eye = wave > 0 ? (echo.moon ? .64 + wave * .34 : wave * .62) : 0;
    draw('skull', () => skull(ctx, eye, still || !wave ? 0 : Math.sin(echo.age * 20) * wave, echo.moon));
  }

  return { architecture, tabletop, guardian, objects };
})();
