'use strict';

// Original material sounds synthesized offline in the browser as short PCM buffers.
window.createTowerAudio = function createTowerAudio(enabled) {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  const rate = 24000;
  const wood = [[178, .50, .016], [346, .34, .011], [588, .24, .008], [989, .16, .005], [1717, .12, .003]];
  const bone = [[291, .41, .019], [632, .39, .012], [1081, .32, .008], [2013, .19, .004]];
  const brass = [[1, .45, .34], [2.01, .19, .20], [2.74, .11, .13], [4.23, .07, .065], [5.47, .04, .035]];
  const pieceWeight = { p: 0, n: .36, b: .44, r: .64, q: .86, k: 1 };

  let context, master, room, wind, windBuffer;
  let inHall = false;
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
        output.gain.value = .84;
        output.connect(audio.destination);
        context = audio;
        master = output;
        room = reflections;
      }
      if (context.state !== 'running') context.resume().catch(() => {});
      return true;
    } catch { return false; }
  }

  function play(kind, { delay = 0, pan = cues[kind].pan ?? 0, piece } = {}) {
    if (!enabled || document.hidden || !open()) return;
    const cue = cues[kind];
    const weight = pieceWeight[piece] ?? 0;
    // Rotate through different strikes before applying subtle playback variation.
    const takes = cue.buffers ??= new Array(cue.takes);
    const take = cue.last === undefined ? Math.floor(random(0, cue.takes))
      : (cue.last + 1 + Math.floor(random(0, cue.takes - 1))) % cue.takes;
    cue.last = take;
    if (!takes[take]) {
      const buffer = context.createBuffer(1, Math.ceil(cue.length * rate), rate);
      const out = buffer.getChannelData(0);
      cue.render(out);
      const fade = Math.round(.032 * rate);
      for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
      takes[take] = buffer;
    }

    const source = context.createBufferSource();
    source.buffer = takes[take];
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

  function renderWind() {
    const length = rate * 11;
    const buffer = context.createBuffer(2, length, rate);
    const shared = Float32Array.from({ length }, bipolar);
    const lower = coefficient(95, rate);
    const upper = coefficient(485, rate);
    const higher = coefficient(1150, rate);
    // Warm the filters with the sound immediately before the loop boundary.
    for (let channel = 0; channel < 2; channel++) {
      const out = buffer.getChannelData(channel);
      const detail = Float32Array.from({ length }, bipolar);
      let slow = 0, middle = 0, high = 0;
      for (let i = -1200; i < length; i++) {
        const index = (i + length) % length;
        slow += lower * (shared[index] - slow);
        middle += upper * (shared[index] - middle);
        high += higher * (detail[index] - high);
        if (i < 0) continue;
        const angle = 2 * Math.PI * i / length;
        const gust = .65 + .19 * Math.cos(angle * 2) + .13 * Math.sin(angle * 3);
        out[i] = (middle - slow) * gust * .43 + high * .048;
      }
    }
    return buffer;
  }

  function updateWind() {
    const wanted = enabled && inHall && !document.hidden;
    if (wanted && !wind && open()) {
      windBuffer ??= renderWind();
      const source = context.createBufferSource();
      source.buffer = windBuffer;
      source.loop = true;
      const gain = context.createGain();
      gain.gain.value = 0;
      source.connect(gain).connect(master);
      source.start(0, random(0, windBuffer.duration));
      gain.gain.setTargetAtTime(.12, context.currentTime, .35);
      wind = { source, gain };
    } else if (!wanted && wind) {
      const { source, gain } = wind;
      const now = context.currentTime;
      gain.gain.setTargetAtTime(0, now, .11);
      source.stop(now + .65);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      wind = null;
    }
  }

  function updateOutput() {
    const audible = enabled && !document.hidden;
    if (master) master.gain.setTargetAtTime(audible ? .84 : 0, context.currentTime, .006);
    if (!audible) stopCues();
    updateWind();
  }

  document.addEventListener('visibilitychange', updateOutput);

  return {
    play,
    stopCues,
    setHall(visible) {
      if (inHall === visible) return;
      inHall = visible;
      if (!visible) stopCues();
      updateWind();
    },
    setEnabled(value) {
      enabled = value;
      updateOutput();
    }
  };
};
