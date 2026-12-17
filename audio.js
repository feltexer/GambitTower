'use strict';

// Original material sounds synthesized offline in the browser as short PCM buffers.
window.createTowerAudio = function createTowerAudio(volume) {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  const effectsGain = .84;
  const rate = 24000;
  const wood = [[178, .50, .016], [346, .34, .011], [588, .24, .008], [989, .16, .005], [1717, .12, .003]];
  const bone = [[291, .41, .019], [632, .39, .012], [1081, .32, .008], [2013, .19, .004]];
  const brass = [[1, .45, .34], [2.01, .19, .20], [2.74, .11, .13], [4.23, .07, .065], [5.47, .04, .035]];
  const pieceWeight = { p: 0, n: .36, b: .44, r: .64, q: .86, k: 1 };

  const scorePaths = {
    menu: 'assets/chip-lantern.wav',
    tower: 'assets/tower-vigil.wav',
    tavern: 'assets/seat-by-the-hearth.wav'
  };
  const scores = new Map();
  const ambienceBuffers = new Map();
  let context, master, room, ambience;
  let scene = 'menu';
  const voices = new Map();

  const random = (min, max) => min + Math.random() * (max - min);
  const bipolar = () => random(-1, 1);
  const coefficient = (frequency, sampleRate) => 1 - Math.exp(-2 * Math.PI * frequency / sampleRate);

  function resonance(out, offset, modes, pitch, level, attack = .0006) {
    const start = Math.round(offset * rate);
    for (const [frequency, amplitude, decay] of modes) {
      const phase = random(0, Math.PI * 2);
      const step = 2 * Math.PI * frequency * pitch / rate;
      const end = Math.min(out.length - start, Math.ceil(decay * 7 * rate));
      const fall = Math.exp(-1 / (decay * rate));
      let envelope = amplitude * level;
      for (let i = 0; i < end; i++) {
        out[start + i] += Math.sin(i * step + phase) * envelope * Math.min(1, i / (attack * rate));
        envelope *= fall;
      }
    }
  }

  // Two one-pole filters shape the noise before the motion envelope is applied.
  function texture(out, offset, length, low, high, level, attack = .16) {
    const start = Math.round(offset * rate);
    const count = Math.min(out.length - start, Math.round(length * rate));
    const lower = coefficient(low, rate);
    const upper = coefficient(high, rate);
    let slow = 0, fast = 0;
    for (let i = 0; i < count; i++) {
      const input = bipolar();
      slow += lower * (input - slow);
      fast += upper * (input - fast);
      const progress = i / count;
      const rise = Math.min(1, progress / attack);
      out[start + i] += (fast - slow) * level * rise * (1 - progress) ** 2;
    }
  }

  function woodenTap(out, offset, level, pitch) {
    resonance(out, offset, wood, pitch, level);
    texture(out, offset, .017, 510, 4200, level * .62, .035);
    texture(out, offset + .009, .048, 230, 1600, level * .21);
  }

  function pages(out, start, spread, level) {
    texture(out, start, spread + .10, 290, 3800, level * .40, .27);
    for (let i = 0; i < 10; i++) {
      texture(out, start + spread * (i + random(0, 1)) / 10, random(.016, .058),
        random(380, 1250), random(2800, 6500), random(.22, .62) * level);
    }
  }

  function wick(out, offset, level) {
    for (let i = 0; i < 4; i++) {
      texture(out, offset + random(0, .11), random(.008, .028), 1000, 4800, level, .09);
    }
  }

  const cues = {
    move: { length: .16, send: .20, takes: 5, render(out) {
      woodenTap(out, 0, .36, random(.91, 1.12));
      woodenTap(out, random(.014, .028), .076, random(.88, 1.16));
    } },
    capture: { length: .23, send: .25, takes: 5, render(out) {
      texture(out, 0, .084, 370, 2900, .36, .12);
      woodenTap(out, .006, .205, random(1.13, 1.33));
      woodenTap(out, random(.026, .035), .47, random(.84, .99));
    } },
    bookOpen: { length: .51, send: .37, pan: -.56, takes: 2, render(out) {
      texture(out, 0, .19, 170, 1050, .39, .14);
      resonance(out, .02, wood, .81, .10, .016);
      pages(out, .095, .27, .32);
      woodenTap(out, .378, .14, .78);
    } },
    bookClose: { length: .48, send: .40, pan: -.56, takes: 2, render(out) {
      pages(out, .022, .22, .27);
      woodenTap(out, .29, .30, .67);
      texture(out, .296, .086, 300, 2400, .17);
    } },
    snuff: { length: .53, send: .36, pan: -.46, takes: 2, render(out) {
      texture(out, 0, .30, 115, 680, .67, .21);
      texture(out, .034, .26, 560, 2700, .31, .18);
      wick(out, .139, .088);
    } },
    flame: { length: .52, send: .40, pan: -.46, takes: 2, render(out) {
      texture(out, 0, .23, 390, 3500, .43, .14);
      texture(out, .038, .32, 180, 950, .52, .26);
      wick(out, .03, .32);
    } },
    knock: { length: .48, send: .61, pan: .57, takes: 2, render(out) {
      for (const [i, level] of [.37, .30, .24].entries()) {
        const offset = i * .152;
        resonance(out, offset, bone, random(.90, 1.03), level);
        texture(out, offset, .023, 450, 4800, level * .72, .055);
        resonance(out, offset + .013, wood, .68, level * .42);
      }
    } },
    moon: { length: 1.62, send: .78, pan: .38, takes: 1, render(out) {
      texture(out, 0, 1.45, 115, 1250, .48, .38);
      resonance(out, .09, brass, 146.83, .20, .14);
      resonance(out, .28, brass, 220, .115, .19);
    } },
    tavernMug: { length: .84, send: .22, pan: -.49, takes: 3, render(out) {
      texture(out, 0, .30, 190, 1600, .42, .22);
      texture(out, .17, .27, 540, 3100, .25, .18);
      for (let i = 0; i < 6; i++) {
        const frequency = random(320, 570);
        resonance(out, .08 + i * .042, [[frequency, 1, .017]], 1, .047, .004);
      }
      resonance(out, .35, [[496, .57, .025], [862, .44, .016], [1253, .21, .011]], 1, .24);
      woodenTap(out, .36, .12, .84);
    } },
    tavernBell: { length: 1.62, send: .35, pan: .48, takes: 2, render(out) {
      const modes = [[1, .53, .42], [1.71, .21, .25], [2.41, .12, .12], [3.77, .05, .06]];
      texture(out, 0, .021, 680, 3700, .18, .05);
      resonance(out, .012, modes, 692, .34, .002);
      resonance(out, .068, modes, 702, .083, .003);
    } },
    ragnarGrowl: { length: .66, send: .32, takes: 2, render(out) {
      // A low, voiced rumble with uneven breath through the teeth.
      texture(out, 0, .61, 110, 1250, .20, .29);
      for (let i = 0; i < out.length; i++) {
        const time = i / rate;
        const breath = Math.min(1, time / .075) * Math.max(0, 1 - time / .64) ** 1.45;
        const pitch = 2 * Math.PI * (81 * time - 18 * time * time);
        const throat = Math.sin(pitch) + .43 * Math.sin(2 * pitch) + .24 * Math.sin(3 * pitch);
        out[i] += .11 * breath * throat * (.73 + .27 * Math.sin(time * 92));
      }
    } },
    success: { length: 1.74, send: .54, takes: 1, render(out) {
      resonance(out, 0, brass, 293.66, .38, .008);
      resonance(out, .18, brass, 440, .31, .011);
    } }
  };

  function roomResponse(audio) {
    const sampleRate = audio.sampleRate;
    const impulse = audio.createBuffer(2, Math.ceil(sampleRate * .84), sampleRate);
    const damp = coefficient(2300, sampleRate);
    const scale = .017 * Math.sqrt(48000 / sampleRate);
    const reflections = [
      [[.022, .20], [.044, .12], [.071, -.09], [.102, .058]],
      [[.029, .18], [.051, .14], [.082, -.08], [.121, .062]]
    ];
    for (const [channel, taps] of reflections.entries()) {
      const out = impulse.getChannelData(channel);
      let diffuse = 0;
      for (let i = Math.round(sampleRate * .06); i < out.length; i++) {
        const seconds = i / sampleRate - .06;
        diffuse += damp * (bipolar() - diffuse);
        out[i] = diffuse * scale * Math.min(1, seconds / .04) * Math.exp(-seconds / .12);
      }
      for (const [offset, level] of taps) {
        const sample = Math.round(offset * sampleRate);
        out[sample] += level * .70;
        out[sample + 1] += level * .30;
      }
    }
    return impulse;
  }

  function open() {
    if (!AudioContext) return false;
    try {
      if (!context) {
        const audio = new AudioContext();
        const output = audio.createGain();
        const reflections = audio.createConvolver();
        reflections.normalize = false;
        reflections.buffer = roomResponse(audio);
        reflections.connect(output);
        output.gain.value = effectsGain * volume;
        output.connect(audio.destination);
        context = audio;
        master = output;
        room = reflections;
      }
      if (context.state !== 'running') context.resume().catch(() => {});
      return true;
    } catch { return false; }
  }

  function cueBuffer(cue, take) {
    const takes = cue.buffers ??= new Array(cue.takes);
    if (!takes[take]) {
      const buffer = context.createBuffer(1, Math.ceil(cue.length * rate), rate);
      const out = buffer.getChannelData(0);
      cue.render(out);
      const fade = Math.round(.032 * rate);
      for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
      takes[take] = buffer;
    }
    return takes[take];
  }

  function prepareBellSound() {
    const cue = cues.tavernBell;
    for (let take = 0; take < cue.takes; take++) {
      if (cue.buffers?.[take]) continue;
      const prepare = () => cueBuffer(cue, take);
      if (window.requestIdleCallback) window.requestIdleCallback(prepare, { timeout: 800 });
      else setTimeout(prepare, 24);
    }
  }

  function play(kind, { delay = 0, pan = cues[kind].pan ?? 0, piece } = {}) {
    if (!volume || document.hidden || !open()) return;
    const cue = cues[kind];
    const weight = pieceWeight[piece] ?? 0;
    // Rotate through different strikes before applying subtle playback variation.
    const take = cue.last === undefined ? Math.floor(random(0, cue.takes))
      : (cue.last + 1 + Math.floor(random(0, cue.takes - 1))) % cue.takes;
    cue.last = take;
    const source = context.createBufferSource();
    source.buffer = cueBuffer(cue, take);
    source.playbackRate.value = cue.takes > 1 ? random(.969, 1.031) - weight * .09 : 1;
    const level = context.createGain();
    level.gain.value = (cue.takes > 1 ? random(.92, 1.05) : 1) + weight * .14;
    source.connect(level);
    const stereo = context.createStereoPanner();
    stereo.pan.value = pan;
    level.connect(stereo).connect(master);
    const send = context.createGain();
    send.gain.value = cue.send;
    level.connect(send).connect(room);
    voices.set(source, level);
    source.onended = () => {
      voices.delete(source);
      source.disconnect();
      level.disconnect();
      stereo.disconnect();
      send.disconnect();
    };
    source.start(context.currentTime + delay);
  }

  function stopCues() {
    for (const [source, level] of voices) {
      const now = context.currentTime;
      level.gain.setTargetAtTime(0, now, .004);
      source.stop(now + .022);
    }
    voices.clear();
  }

  function makeAmbience(hearth) {
    const seconds = hearth ? 13 : 6;
    const buffer = context.createBuffer(1, rate * seconds, rate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = bipolar() * (hearth ? .065 : 1);
    if (hearth) {
      for (let at = .14; at < seconds - .22; at += random(.075, .52)) {
        texture(samples, at, random(.016, .12), 160, random(950, 3400), random(.12, .41), .045);
      }
    }
    return buffer;
  }

  function updateAmbience() {
    const wantsRoom = scene === 'wolf' || scene === 'tavern';
    const wanted = volume > 0 && wantsRoom && !document.hidden ? scene : null;
    if (ambience && ambience.scene !== wanted) {
      const { source, gain } = ambience;
      const now = context.currentTime;
      gain.gain.setTargetAtTime(0, now, .11);
      source.stop(now + .65);
      ambience = null;
    }
    if (wanted && !ambience && open()) {
      const hearth = wanted === 'tavern';
      if (!ambienceBuffers.has(wanted)) ambienceBuffers.set(wanted, makeAmbience(hearth));

      const source = context.createBufferSource();
      source.buffer = ambienceBuffers.get(wanted);
      source.loop = true;

      const filter = context.createBiquadFilter();
      filter.type = hearth ? 'lowpass' : 'bandpass';
      filter.frequency.value = hearth ? 1450 : 620;
      filter.Q.value = hearth ? .66 : 1.25;

      const gain = context.createGain();
      gain.gain.value = 0;
      const stereo = context.createStereoPanner();
      stereo.pan.value = hearth ? -.58 : 0;
      source.connect(filter).connect(stereo).connect(gain).connect(master);
      source.onended = () => {
        source.disconnect();
        filter.disconnect();
        stereo.disconnect();
        gain.disconnect();
      };
      source.start(0, random(0, source.buffer.duration));
      gain.gain.setTargetAtTime(hearth ? .11 : .007, context.currentTime, .35);
      ambience = { scene: wanted, source, gain };
      if (hearth) prepareBellSound();
    }
  }

  function createScore(source) {
    const track = new Audio();
    track.preload = 'none';
    track.loop = true;
    track.src = source;
    return track;
  }

  const scoreKey = () => scene === 'menu' || scene === 'tavern' ? scene : 'tower';

  function updateScore() {
    const wanted = volume && !document.hidden ? scoreKey() : null;
    for (const [key, track] of scores) {
      if (key !== wanted) track.pause();
    }
    if (!wanted) return;
    if (!scores.has(wanted)) scores.set(wanted, createScore(scorePaths[wanted]));
    const track = scores.get(wanted);
    track.volume = volume;
    if (track.paused) track.play().catch(() => {});
  }

  function retryScore(event) {
    // Browsers can require a click, tap or key press before playing music.
    if (event.isTrusted && !event.repeat && scores.get(scoreKey())?.paused) updateScore();
  }

  function updateOutput() {
    const level = document.hidden ? 0 : volume;
    if (master) master.gain.setTargetAtTime(effectsGain * level, context.currentTime, .006);
    if (!level) stopCues();
    updateAmbience();
    updateScore();
  }

  document.addEventListener('visibilitychange', updateOutput);
  document.addEventListener('click', retryScore);
  document.addEventListener('keydown', retryScore);
  updateScore();

  return {
    play,
    stopCues,
    setScene(next) {
      if (scene === next) return;
      scene = next;
      stopCues();
      updateAmbience();
      updateScore();
    },
    setVolume(value) {
      volume = value;
      updateOutput();
    }
  };
};
