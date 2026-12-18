'use strict';

// chess.js 1.4.0 exposes a compact 0x88 board and make/unmake operations.
// Keep this version-specific code on a disposable board, never the live game.
function createMoveSearch(Chess) {
  const values = { p: 100, n: 320, b: 335, r: 500, q: 920, k: 0 };
  const mate = 100000;
  const nextFrame = () => new Promise(resolve => setTimeout(resolve, 0));
  const randomItem = items => items[Math.floor(Math.random() * items.length)];
  const square = i => 'abcdefgh'[i & 7] + (8 - (i >> 4));

  function evaluate(game) {
    let score = 0;
    for (let i = 0; i < 120; i++) {
      if (i & 8) { i += 7; continue; }
      const man = game._board[i];
      if (!man) continue;
      const file = i & 7;
      const rank = i >> 4;
      const advance = man.color === 'w' ? 7 - rank : rank;
      const center = 7 - Math.abs(file - 3.5) - Math.abs(rank - 3.5);
      let value = values[man.type];
      switch (man.type) {
        case 'p': value += advance * advance * 2 + center * 4; break;
        case 'n': value += center * 9; break;
        case 'b': value += center * 5 + (advance ? 12 : 0); break;
        case 'r': value += advance === 6 ? 25 : center; break;
        case 'q': value += center * 2; break;
        case 'k': value += !advance && (file === 6 || file === 2) ? 42 : -center * 4; break;
      }
      score += man.color === game.turn() ? value : -value;
    }
    return score;
  }

  function priority(m) {
    return (m.captured ? 10 * values[m.captured] - values[m.piece] : 0)
      + (values[m.promotion] || 0);
  }

  async function findMove(fen, level, signal) {
    const game = new Chess(fen);
    const choices = game._moves().map(move => ({ move, score: priority(move) + Math.random() }));
    if (!choices.length) return null;
    const toPublic = ({ move }) => ({
      from: square(move.from), to: square(move.to), promotion: move.promotion
    });
    if (level === 0 && Math.random() < 0.53) return toPublic(randomItem(choices));

    const end = performance.now() + [100, 440, 1050][level];
    const maxDepth = [1, 2, 4][level];
    const expired = Symbol('search timeout');
    let nodes = 0;

    function search(depth, alpha, beta, ply) {
      if ((++nodes & 63) === 0 && performance.now() >= end) throw expired;
      const moves = game._moves();
      if (!moves.length) return game.isCheck() ? -mate + ply : 0;
      if (game.isDrawByFiftyMoves() || game.isInsufficientMaterial()) return 0;
      if (!depth) return evaluate(game);
      moves.sort((a, b) => priority(b) - priority(a));
      let best = -Infinity;
      for (const move of moves) {
        game._makeMove(move);
        const score = -search(depth - 1, -beta, -alpha, ply + 1);
        game._undoMove();
        best = Math.max(best, score);
        alpha = Math.max(alpha, best);
        if (alpha >= beta) break;
      }
      return best;
    }

    // Only publish complete iterations. On timeout the entire search board is discarded.
    let ranked = choices.sort((a, b) => b.score - a.score);
    let slice = performance.now();
    try {
      for (let depth = 1; depth <= maxDepth; depth++) {
        const round = [];
        let best = -Infinity;
        for (const { move } of ranked) {
          if (signal && performance.now() - slice > 15) {
            await nextFrame();
            slice = performance.now();
          }
          if (signal?.aborted) return null;
          game._makeMove(move);
          const score = -search(depth - 1, -Infinity, level === 2 ? -best : Infinity, 1);
          game._undoMove();
          round.push({ move, score });
          best = Math.max(score, best);
        }
        ranked = round.sort((a, b) => b.score - a.score);
        if (best >= mate - depth) break;
      }
    } catch (error) {
      if (error !== expired) throw error;
    }
    if (level === 2 || ranked[0].score >= mate - 10) return toPublic(ranked[0]);
    const tolerance = level === 0 ? 140 : 32;
    const pool = ranked.filter(m => ranked[0].score - m.score <= tolerance);
    return toPublic(randomItem(pool));
  }
  return findMove;
}

window.findMove = (() => {
  const { Chess, createChessLib } = window.ChessLib;
  const localSearch = createMoveSearch(Chess);
  let workerUrl;

  return async (fen, level, signal) => {
    if (signal.aborted) return null;
    let worker;
    let abort;
    try {
      // Include the loaded code so the worker also runs when index.html is opened offline.
      workerUrl ??= URL.createObjectURL(new Blob([`
        const search = (${createMoveSearch})((${createChessLib})().Chess);
        self.onmessage = async ({ data: { fen, level } }) => {
          try {
            self.postMessage({ move: await search(fen, level) });
          } catch (error) {
            self.postMessage({ error: error.message });
          }
        };
      `], { type: 'text/javascript' }));
      worker = new Worker(workerUrl);
      return await new Promise((resolve, reject) => {
        abort = () => resolve(null);
        signal.addEventListener('abort', abort, { once: true });
        worker.onmessage = ({ data }) => {
          if ('error' in data) reject(new Error(data.error));
          else resolve(data.move);
        };
        worker.onerror = event => {
          event.preventDefault();
          reject(new Error(event.message));
        };
        worker.postMessage({ fen, level });
      });
    } catch {
      return signal.aborted ? null : localSearch(fen, level, signal);
    } finally {
      if (abort) signal.removeEventListener('abort', abort);
      worker?.terminate();
    }
  };
})();
