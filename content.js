'use strict';

// Board positions and solution moves are shared across languages.
// The solution supplies the hint. Mate puzzles accept any mate.
window.towerContent = {
  rivals: ["raven", "wolf", "stag"],
  grimmTrial: {
    fen: 'r3k3/5ppp/8/1N6/8/8/5PPP/6K1 w - - 0 1',
    moves: [
      { from: 'b5', to: 'c7' },
      { from: 'e8', to: 'd7' },
      { from: 'c7', to: 'a8' }
    ]
  },
  lessons: [
    {
      icon: 'p',
      puzzles: [
        ['6k1/8/8/8/8/8/3P4/6K1 w - - 0 1', 'd2d4'],
        ['6k1/8/8/4p3/3P4/8/8/6K1 w - - 0 1', 'd4e5']
      ]
    },
    {
      icon: 'r',
      puzzles: [
        ['6k1/n7/8/8/8/8/8/R5K1 w - - 0 1', 'a1a7'],
        ['6k1/8/8/8/8/1p2R3/8/6K1 w - - 0 1', 'e3b3']
      ]
    },
    {
      icon: 'b',
      puzzles: [
        ['6k1/8/8/6p1/8/8/8/2B3K1 w - - 0 1', 'c1g5'],
        ['4k3/3p4/8/8/8/8/8/5BK1 w - - 0 1', 'f1b5']
      ]
    },
    {
      icon: 'n',
      puzzles: [
        ['6k1/8/8/8/8/8/5PPP/4K1N1 w - - 0 1', 'g1f3'],
        ['6k1/8/8/5r2/3N4/8/8/6K1 w - - 0 1', 'd4f5']
      ]
    },
    {
      icon: 'q',
      puzzles: [
        ['6k1/3r4/8/8/8/8/8/3Q2K1 w - - 0 1', 'd1d7'],
        ['6k1/8/5n2/8/8/8/1Q6/6K1 w - - 0 1', 'b2f6']
      ]
    },
    {
      icon: 'k',
      puzzles: [
        ['k3r3/8/8/8/8/8/8/4K3 w - - 0 1', 'e1d2'],
        ['k7/8/8/8/8/8/5p2/4K3 w - - 0 1', 'e1f2']
      ]
    },
    {
      icon: 'r',
      puzzles: [
        ['4k3/8/8/8/8/8/8/4K2R w K - 0 1', 'e1g1'],
        ['4k3/8/8/8/8/8/8/R3K3 w Q - 0 1', 'e1c1']
      ]
    },
    {
      icon: 'p',
      puzzles: [
        ['7k/3P4/8/8/8/8/8/6K1 w - - 0 1', 'd7d8q'],
        ['6k1/8/8/3Pp3/8/8/8/6K1 w - e6 0 2', 'd5e6']
      ]
    },
    {
      icon: 'p',
      puzzles: [
        ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', 'e2e4'],
        ['rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2', 'g1f3']
      ]
    },
    {
      icon: 'n',
      puzzles: [
        ['r3k3/8/8/1N6/8/8/8/6K1 w - - 0 1', 'b5c7'],
        ['7k/8/2b1n3/8/3P4/8/8/6K1 w - - 0 1', 'd4d5']
      ]
    },
    {
      icon: 'q',
      mate: true,
      puzzles: [
        ['7k/5Q2/6K1/8/8/8/8/8 w - - 0 1', 'f7g7'],
        ['6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1', 'd1d8']
      ]
    }
  ]
};
