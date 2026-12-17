"""Render Chip's Lantern, the original Gambit Tower title theme."""

import argparse
from array import array
from math import pi, sin, tau
from pathlib import Path
from random import Random

from render_score import RATE, pitch, place, pluck, struck_bronze, write_loop

BEAT = 60 / 78
BEATS_PER_BAR = 3

# D major keeps the opening D-A-D from Tower Vigil and gives it a brighter answer.
LUTE = (
    ('D3', 'A3', 'D4', 'F#4'),
    ('B2', 'G3', 'B3', 'D4'),
    ('B2', 'F#3', 'A3', 'D4'),
    ('A2', 'E3', 'A3', 'C#4'),
    ('F#3', 'A3', 'D4', 'E4'),
    ('G3', 'B3', 'D4', 'G4'),
    ('E3', 'B3', 'D4', 'G4'),
    ('A2', 'E3', 'A3', 'C#4'),
    ('G3', 'B3', 'D4', 'G4'),
    ('F#3', 'A3', 'D4', 'A4'),
    ('E3', 'G3', 'B3', 'D4'),
    ('A2', 'E3', 'A3', 'C#4'),
    ('D3', 'A3', 'D4', 'F#4'),
    ('B2', 'G3', 'B3', 'E4'),
    ('A2', 'E3', 'G3', 'C#4'),
    ('D3', 'A3', 'D4'),
)
PICKING = ((.06, .53), (.82, .33), (1.43, .40), (2.19, .34))

# Each note has an onset, pitch, held beats and dynamic.
MELODY = (
    ((.48, 'D5', .39, .49), (1.03, 'E5', .36, .44), (1.62, 'F#5', .89, .58)),
    ((.12, 'A5', .48, .56), (.78, 'G5', .34, .48), (1.31, 'F#5', .34, .45), (1.94, 'D5', .72, .47)),
    ((.43, 'F#5', .60, .51), (1.29, 'E5', .35, .43), (1.87, 'D5', .62, .46)),
    ((.04, 'E5', .54, .52), (.76, 'D5', .39, .44), (1.36, 'C#5', .99, .49)),
    ((.40, 'D5', .39, .47), (.96, 'F#5', .37, .49), (1.53, 'A5', .85, .58)),
    ((.13, 'B5', .45, .55), (.76, 'A5', .33, .50), (1.28, 'G5', .39, .51), (1.94, 'F#5', .73, .45)),
    ((.34, 'G5', .53, .52), (1.05, 'F#5', .37, .43), (1.65, 'E5', .92, .48)),
    ((.12, 'E5', .46, .49), (.95, 'C#5', 1.15, .41)),
    ((.33, 'B4', .45, .45), (.96, 'D5', .40, .49), (1.57, 'G5', .97, .55)),
    ((.13, 'F#5', .51, .52), (.94, 'E5', .39, .44), (1.56, 'D5', .93, .49)),
    ((.27, 'E5', .44, .49), (.90, 'G5', .37, .53), (1.46, 'F#5', .34, .42), (1.99, 'E5', .65, .49)),
    ((.08, 'D5', .54, .47), (.84, 'E5', .36, .51), (1.43, 'C#5', .80, .42)),
    ((.47, 'D5', .39, .49), (1.04, 'E5', .36, .44), (1.62, 'F#5', .90, .58)),
    ((.12, 'A5', .64, .54), (1.04, 'G5', .38, .47), (1.67, 'D5', .87, .50)),
    ((.14, 'E5', .54, .49), (.91, 'D5', .39, .45), (1.54, 'C#5', .62, .43)),
    ((.12, 'D5', 1.57, .51),),
)

BELLS = ((3, 2.60, 'A5', .22), (7, 2.28, 'E6', .18), (12, .09, 'D6', .20), (15, 1.54, 'A5', .19))


def flute(frequency, duration, strength, rng):
    hold = round(duration * RATE)
    release = round(.16 * RATE)
    out = array('f', [0]) * (hold + release)
    step = tau * frequency / RATE
    vibrato_start = rng.uniform(0, tau)
    phase = breath = 0
    for i in range(len(out)):
        time = i / RATE
        attack = min(1, time / .042)
        tail = min(1, (len(out) - 1 - i) / release)
        swell = .83 + .17 * sin(pi * min(1, i / hold))
        vibrato = .0022 * min(1, time / .42) * sin(tau * 4.7 * time + vibrato_start)
        phase += step * (1 + vibrato)
        breath += .23 * (rng.uniform(-1, 1) - breath)
        tone = .64 * sin(phase) + .13 * sin(2 * phase) + .066 * sin(3 * phase) + .035 * breath
        out[i] = tone * attack * tail ** 2 * swell * strength
    return out


def score():
    frames = round(len(LUTE) * BEATS_PER_BAR * BEAT * RATE)
    channels = [array('f', [0]) * frames for _ in range(2)]
    rng = Random(82)
    for bar, chord in enumerate(LUTE):
        for (beat, strength), note in zip(PICKING, chord):
            at = (bar * BEATS_PER_BAR + beat) * BEAT + rng.uniform(-.015, .015)
            hertz = pitch(note) * rng.uniform(.9988, 1.0012)
            place(channels, pluck(hertz, strength, rng), at, rng.uniform(-.29, -.17))
    for bar, phrase in enumerate(MELODY):
        for beat, note, duration, strength in phrase:
            at = (bar * BEATS_PER_BAR + beat) * BEAT
            place(channels, flute(pitch(note), duration * BEAT, strength, rng), at, .11)
    for bar, beat, note, strength in BELLS:
        at = (bar * BEATS_PER_BAR + beat) * BEAT
        place(channels, struck_bronze(pitch(note), strength), at, .32)
    return channels


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destination', type=Path, help='Output path, for example assets/chip-lantern.wav')
    write_loop(parser.parse_args().destination, score())

