"""Render the original Tower Vigil loop with Python 3 and the standard library."""

import argparse
from array import array
from math import cos, exp, pi, sin, sqrt, tau
from pathlib import Path
from random import Random
import wave

RATE = 22050
BEAT = 60 / 58
BEATS_PER_BAR = 3

# Each bar contains beat, pitch and pluck strength. Empty bars leave space for the board.
LUTE = (
    ((.38, 'D3', .54), (1.55, 'A3', .50), (2.27, 'D4', .61)),
    ((.61, 'F4', .65), (1.51, 'E4', .51), (2.26, 'D4', .55)),
    ((.36, 'Bb3', .53), (1.64, 'D4', .57), (2.35, 'A3', .44)),
    ((.85, 'G3', .49), (2.08, 'D4', .55)),
    ((.40, 'D3', .60), (1.39, 'A3', .47), (2.29, 'F4', .60)),
    ((.55, 'E4', .51), (1.42, 'D4', .54), (2.36, 'A3', .45)),
    ((.47, 'C4', .53), (1.51, 'G3', .51), (2.29, 'Eb4', .45)),
    ((.81, 'D4', .58),),
    ((.27, 'Bb3', .50), (1.52, 'F4', .60), (2.27, 'A4', .54)),
    ((.92, 'G4', .53), (2.53, 'F4', .47)),
    ((.42, 'G3', .51), (1.64, 'D4', .56), (2.33, 'F4', .52)),
    ((.52, 'Eb4', .54), (1.80, 'D4', .61)),
    ((.52, 'C4', .49), (1.62, 'G4', .56), (2.43, 'D4', .45)),
    ((.49, 'F4', .62), (1.46, 'D4', .52), (2.49, 'Bb3', .46)),
    ((.44, 'A3', .49), (1.73, 'E4', .52)),
    (),
    ((.33, 'D3', .62), (1.55, 'A3', .46), (2.36, 'D4', .57)),
    ((.73, 'F4', .61), (1.82, 'D4', .54), (2.58, 'A3', .42)),
    ((.46, 'Bb3', .52), (1.80, 'F4', .54)),
    ((.51, 'G3', .48), (1.57, 'D4', .54), (2.37, 'C4', .45)),
    ((.63, 'F4', .55), (1.82, 'E4', .49)),
    ((.53, 'D4', .55), (2.03, 'A3', .45)),
    ((.38, 'E4', .45), (1.68, 'D4', .53)),
    ((.27, 'D3', .42),),
)

# Bar, beat, pitch, held beats and dynamic. The low strings enter after the lute.
BOW = (
    (0, 1.31, 'D2', 4.65, .49),
    (2, .28, 'Bb2', 2.45, .34),
    (3, .11, 'G2', 3.09, .40),
    (4, .58, 'D3', 4.23, .42),
    (6, .21, 'C3', 2.72, .34),
    (7, .31, 'A2', 2.10, .36),
    (8, .37, 'Bb2', 4.51, .42),
    (8, 1.48, 'D3', 2.76, .25),
    (10, .49, 'G2', 3.13, .43),
    (11, .38, 'Bb2', 2.38, .32),
    (12, .48, 'C3', 2.72, .39),
    (13, .32, 'F3', 2.37, .31),
    (14, .23, 'A2', 3.89, .43),
    (16, .64, 'D2', 4.92, .48),
    (18, .24, 'F3', 2.23, .30),
    (19, .49, 'G2', 2.65, .36),
    (20, 1.08, 'A2', 3.35, .39),
    (22, .39, 'D3', 3.66, .35),
)

# Asymmetric inharmonic partials give the two hammered notes a bronze edge.
BRONZE = ((7, 1.22, 'D5', .27), (15, 2.02, 'A4', .24), (21, 2.29, 'D5', .22))

SEMITONES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
FRAMES = round(len(LUTE) * BEATS_PER_BAR * BEAT * RATE)


def pitch(note):
    semitone = SEMITONES[note[0]] + ('#' in note) - ('b' in note)
    midi = (int(note[-1]) + 1) * 12 + semitone
    return 440 * 2 ** ((midi - 69) / 12)


def pluck(frequency, strength, rng):
    length = round(RATE * 2.95)
    out = array('f', [0]) * length
    position = rng.uniform(.17, .24)
    for partial in range(1, 13):
        hz = frequency * partial * (1 + .000095 * partial ** 2)
        step = tau * hz / RATE
        decay = (1.54 - .46 * strength) / (1 + .36 * (partial - 1))
        fall = exp(-1 / (RATE * decay))
        level = sin(pi * partial * position) * strength / partial ** 1.39
        # The wooden body emphasizes the first few hundred hertz.
        level *= 1 + .33 * exp(-((hz - 312) / 158) ** 2)
        for i in range(length):
            out[i] += sin(i * step) * level * min(1, i / 40)
            level *= fall
    return out


def bowed(frequency, duration, strength, rng):
    hold = round(duration * RATE)
    release = round(.82 * RATE)
    out = array('f', [0]) * (hold + release)
    weights = (.71, .35, .23, .14, .087, .054, .034, .023)
    phases = [rng.uniform(0, tau) for _ in weights]
    vibrato_start = rng.uniform(0, tau)
    phase = 0
    base_step = tau * frequency / RATE

    for i in range(len(out)):
        seconds = i / RATE
        attack = min(1, seconds / .58)
        tail = min(1, (len(out) - i) / release)
        swell = sin(pi * min(1, i / hold)) ** .65
        vibrato = .0027 * attack * sin(tau * 4.57 * seconds + vibrato_start)
        phase += base_step * (1 + vibrato + .00065 * sin(tau * .68 * seconds))
        tone = sum(weight * sin((j + 1) * phase + phases[j]) for j, weight in enumerate(weights))
        out[i] = tone * (.60 + .40 * swell) * attack ** 1.6 * tail ** 2 * strength * .61
    return out


def struck_bronze(frequency, strength):
    out = array('f', [0]) * round(RATE * 2.92)
    for ratio, level, decay in ((1, .52, .48), (1.51, .19, .32), (2.28, .11, .13), (3.37, .046, .075)):
        step = tau * frequency * ratio / RATE
        fall = exp(-1 / (RATE * decay))
        level *= strength
        for i in range(len(out)):
            out[i] += sin(i * step) * level * min(1, i / 70)
            level *= fall
    return out


def place(channels, note, at, pan):
    left, right = channels
    angle = (pan + 1) * pi / 4
    left_gain, right_gain = cos(angle), sin(angle)
    start = round(at * RATE)
    frames = len(left)
    fade_frames = round(.085 * RATE)
    for i, sample in enumerate(note):
        index = (start + i) % frames
        sample *= min(1, (len(note) - 1 - i) / fade_frames)
        left[index] += sample * left_gain
        right[index] += sample * right_gain


def score():
    channels = [array('f', [0]) * FRAMES for _ in range(2)]
    rng = Random(231)
    for bar, notes in enumerate(LUTE):
        for beat, note, strength in notes:
            hertz = pitch(note) * rng.uniform(.9986, 1.0014)
            at = (bar * BEATS_PER_BAR + beat) * BEAT + rng.uniform(-.019, .019)
            place(channels, pluck(hertz, strength, rng), at, rng.uniform(-.29, -.09))
    for bar, beat, note, duration, strength in BOW:
        at = (bar * BEATS_PER_BAR + beat) * BEAT
        pan = rng.uniform(.06, .23)
        place(channels, bowed(pitch(note), duration * BEAT, strength, rng), at, pan)
    for bar, beat, note, strength in BRONZE:
        at = (bar * BEATS_PER_BAR + beat) * BEAT
        place(channels, struck_bronze(pitch(note), strength), at, .24)
    return channels


def mix_room(dry):
    frames = len(dry[0])
    stereo = [array('f', [0]) * frames for _ in range(2)]
    # Decorrelated stone reflections. Wrap the soft tail across the loop boundary.
    early = (((.031, .14), (.079, .095), (.146, .056), (.258, .027), (.435, .014)),
             ((.042, .13), (.093, .099), (.171, .053), (.281, .026), (.472, .012)))
    for channel, wet in enumerate(stereo):
        direct = dry[channel]
        opposite = dry[1 - channel]
        taps = [(round(seconds * RATE), gain) for seconds, gain in early[channel]]
        low = 0
        high = 0
        remove_rumble = 1 - exp(-tau * 57 / RATE)
        tame_brightness = 1 - exp(-tau * 3100 / RATE)
        for i in range(-RATE // 20, frames):
            reflection = sum((direct[i - delay] * .38 + opposite[i - delay] * .62) * gain
                             for delay, gain in taps)
            mixed = .94 * direct[i] + reflection
            low += remove_rumble * (mixed - low)
            high += tame_brightness * (mixed - low - high)
            if i >= 0:
                wet[i] = high
    return stereo


def write_loop(destination, dry):
    channels = mix_room(dry)
    frames = len(channels[0])
    peak = max(max(map(abs, channel)) for channel in channels)
    rms = sqrt(sum(sum(sample * sample for sample in channel) for channel in channels) / (2 * frames))
    # Leave headroom for game sounds at the same volume setting.
    gain = min(.145 / peak, .026 / rms)
    pcm = array('h', (round(sample * gain * 32767) for frame in zip(*channels) for sample in frame))
    destination.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(destination), 'wb') as output:
        output.setparams((2, 2, RATE, frames, 'NONE', 'not compressed'))
        output.writeframes(pcm.tobytes())
    print(f'{destination.name}: {frames / RATE:.2f} seconds, {frames:,} stereo frames')


def render(destination):
    write_loop(destination, score())


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destination', type=Path, help='Output path, for example assets/tower-vigil.wav')
    render(parser.parse_args().destination)

