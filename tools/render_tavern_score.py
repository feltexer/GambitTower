"""Render Seat by the Hearth, a chamber arrangement of Chip's Lantern."""

import argparse
from array import array
from pathlib import Path
from random import Random

from render_menu_score import LUTE, MELODY, flute
from render_score import RATE, bowed, pitch, place, pluck, write_loop

BEAT = 60 / 64
BEATS_PER_BAR = 3


def score():
    frames = round(len(LUTE) * BEATS_PER_BAR * BEAT * RATE)
    channels = [array('f', [0]) * frames for _ in range(2)]
    rng = Random(251)
    for bar, chord in enumerate(LUTE):
        start = bar * BEATS_PER_BAR * BEAT
        # A low lute alternates between an arpeggio and a gentler answering pattern.
        picking = ((.06, .43), (.93, .26), (1.66, .32), (2.37, .22)) if bar % 2 == 0 else (
            (.13, .38), (.70, .29), (1.43, .29), (2.22, .25)
        )
        for (beat, strength), note in zip(picking, chord):
            hertz = pitch(note) * rng.uniform(.9988, 1.0012)
            place(channels, pluck(hertz, strength, rng), start + beat * BEAT, -.27)

        # The wooden flute plays the menu melody an octave lower, with space for the lute.
        if bar not in (3, 7, 11, 14):
            for beat, note, duration, strength in MELODY[bar]:
                place(channels, flute(pitch(note) / 2, duration * BEAT, strength * .60, rng),
                      start + beat * BEAT, .16)
        if bar in (1, 4, 6, 8, 10, 12, 15):
            bass = pitch(chord[0]) / 2
            place(channels, bowed(bass, 2.45 * BEAT, .21, rng), start + .20 * BEAT, .06)
    return channels


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destination', type=Path, help='Output path, for example assets/seat-by-the-hearth.wav')
    write_loop(parser.parse_args().destination, score())
