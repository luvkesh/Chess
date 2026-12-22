// Coach: fact detection (forks, mates, hanging pieces) and review classifications.
const assert = require('assert');
const E = require('../src/engine.js')();
const C = require('../src/coach.js')(E);

const at = (fen) => { const p = new E.Pos(); assert.strictEqual(p.load(fen), null); return p; };
const factsFor = (fen, mv) => { const p = at(fen); return C.facts(p, p.parseMove(mv, p.legalMoves())); };

// Knight fork of king and rook.
let f = factsFor('4k3/8/8/1r6/8/8/8/2N1K3 w - - 0 1', 'c1d3');
assert.deepStrictEqual(f.forks, [], 'Nd3 attacks only the rook');
f = factsFor('r3k3/8/8/1N6/8/8/8/4K3 w - - 0 1', 'b5c7');
assert(f.check);
assert.deepStrictEqual(f.forks.map((t) => t.kind).sort(), [E.R, E.K].sort());
assert(/fork/i.test(C.describe(f)), C.describe(f));

// Back-rank mate.
f = factsFor('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', 'a1a8');
assert(f.mate && f.check);
assert(/checkmate/i.test(C.describe(f)), C.describe(f));

// Hanging piece after the move.
f = factsFor('4k3/8/8/3p4/8/8/8/3QK3 w - - 0 1', 'd1d4');
assert(f.hangs.length === 0 || f.hangs.every((h) => h.kind !== E.Q), 'queen on d4 is not hanging: pawn d5 does not attack d4');
const p = at('4k3/8/8/8/2p5/8/8/3QK3 w - - 0 1');
const hang = C.facts(p, p.parseMove('d1d3', p.legalMoves()));
assert(hang.hangs.some((h) => h.kind === E.Q), 'Qd3 puts the queen en prise to the c4 pawn');

// Win probability is symmetric and monotonic.
assert(Math.abs(C.winProb(0) - 0.5) < 1e-9);
assert(C.winProb(300) > C.winProb(100));
assert(Math.abs(C.winProb(250) + C.winProb(-250) - 1) < 1e-9);
assert.strictEqual(C.mateIn(E.MATE - 3), 2);

// Review of a short game: the move that allows mate in one is a blunder, and the mating move is best.
const r = C.review(E.START_FEN, ['f2f3', 'e7e5', 'g2g4', 'd8h4'], { timeMs: 60 });
assert.strictEqual(r.plies.length, 4);
assert.strictEqual(r.plies[2].cls, 'blunder');
assert(/checkmate/i.test(r.plies[2].text), r.plies[2].text);
assert(['best', 'excellent', 'brilliant'].includes(r.plies[3].cls), r.plies[3].cls);
assert(r.summary.accuracy[E.BLACK] > r.summary.accuracy[E.WHITE]);
assert(r.summary.key.includes(2));

// Hint ladder: a theme first, then the piece, then the move.
const mp = at('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1');
const ladder = C.hintLadder(mp, mp.parseMove('a1a8', mp.legalMoves()));
assert(/checkmate/i.test(ladder.theme));
assert.strictEqual(ladder.piece, 'rook on a1');
assert.strictEqual(ladder.san, 'Ra8#');

console.log('coach ok');

// Chaturanga: the coach knows the old moves and names. A Mantri (counsellor) on d4 attacks only
// its four diagonal neighbours, a Gaja (elephant) jumps two squares, and nothing slides diagonally.
{
  const p = E.positionFrom('chaturanga:4k3/8/8/8/3q4/8/8/B3K3 w - - 0 1', []);
  assert.deepStrictEqual(C.attacksFrom(p, E.parseSq('d4')).map((s) => E.sqName(s)).sort(), ['c3', 'c5', 'e3', 'e5']);
  assert.deepStrictEqual(C.attacksFrom(p, E.parseSq('a1')).map((s) => E.sqName(s)).sort(), ['c3']);
  assert.deepStrictEqual(C.attackers(p, E.parseSq('e5'), -1).map((a) => a.kind), [E.Q]);
  const h = C.hintLadder(E.positionFrom('chaturanga:4k3/8/8/8/8/8/3r4/K2R4 w - - 0 1', []), E.positionFrom('chaturanga:4k3/8/8/8/8/8/3r4/K2R4 w - - 0 1', []).parseMove('Rxd2'));
  assert.ok(/chariot/.test(h.piece) && /chariot/.test(h.text), h.text);
}
console.log('coach chaturanga ok');

// The coach names only checkmates the exact solver proves. The engine scores Chaturanga's bare-king and
// stalemate wins as "mate" too; those must not be called checkmate (a player once pressed "Show me" on a
// "checkmate in one" and the move did not mate).
{
  const p = E.positionFrom('chaturanga:8/7K/3r1k2/8/8/7q/8/8 b - - 47 100', []);
  const r = E.search(p, { timeMs: 150, quiesce: true });
  assert(C.mateIn(r.score) > 0, 'the engine sees a decisive win');
  p.make(r.move); const mates = p.inCheck() && !p.legalMoves().length; p.unmake();
  assert(!mates, 'this win is by bare king, not checkmate');
  assert.strictEqual(C.mateAfter(p, r.move, r.score), 0, 'a bare-king win is not called checkmate');
  // Plain chess: a real mate in one and a quiet mate in two keep their counts.
  const m1 = at('6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1');
  const r1 = E.search(m1, { timeMs: 150, quiesce: true });
  assert.strictEqual(C.mateAfter(m1, r1.move, r1.score), 1);
  assert.strictEqual(C.mateOf(m1, r1.score), 1);
  const m2 = E.positionFrom('8/2k5/R1N5/6Q1/1P3P2/4P3/2p3PP/2B2RK1 b - f3 0 34', ['c7d6']);
  // (the move is given, not searched: a loaded machine's short search can pick another move)
  assert.strictEqual(C.mateAfter(m2, m2.parseMove('a6a7'), E.MATE - 3), 2);
  // The engine can call a mate longer than it is; the coach names the shortest mate the solver proves.
  assert.strictEqual(C.mateAfter(m2, m2.parseMove('a6a7'), E.MATE - 7), 2, 'a mate in 2 is not called a mate in 4');
  assert.strictEqual(C.mateOf(m2, E.MATE - 7), 2, 'nor is the position');
  {
    const q = E.positionFrom('5b1r/ppk2ppp/2n5/8/n7/P1P5/KP6/3q4 b - - 4 26', []);
    assert.strictEqual(C.mateAfter(q, q.parseMove('d1e2'), E.MATE - 7), 3, 'Qe2 mates in 3, not in 4');
    q.make(q.parseMove('d1e2'));
    assert.strictEqual(C.mateOf(q, -(E.MATE - 6)), -2, 'after Qe2, White is mated in 2 more moves');
    q.unmake();
    // the mating line is the solver's forced one and really ends in checkmate
    const line = C.mateLine(q, q.parseMove('d1e2'), 3);
    assert(line && line.length === 5, JSON.stringify(line));
    const r = E.positionFrom(q.fen(), line.map((x) => x.uci));
    assert(r.inCheck() && !r.legalMoves().length, 'the line ends in checkmate');
    assert.strictEqual(q.fen(), '5b1r/ppk2ppp/2n5/8/n7/P1P5/KP6/3q4 b - - 4 26', 'the board is left as it was');
  }
  // King of the Hill and Three-check wins are not checkmates: an unproven long "mate" is not named there.
  assert.strictEqual(C.mateOf(E.positionFrom('threecheck:4k3/8/8/8/8/8/8/R3K2Q w - - 0 1', []), E.MATE - 11), 0);
  // Castling with check says it castled; a promotion is said before what the new piece does.
  {
    const p = E.positionFrom('5k2/8/8/8/8/8/8/4K2R w K - 0 1', []);
    assert.strictEqual(C.describe(C.facts(p, p.parseMove('e1g1')), true), 'Your king is now tucked away safely. Your rook gives check.');
    const q = E.positionFrom('3r1k2/2P5/8/8/8/8/8/4K3 w - - 0 1', []);
    assert.strictEqual(C.describe(C.facts(q, q.parseMove('c7c8q')), true), 'Your pawn on c8 promotes to a queen and pins the rook on d8 to the king.');
  }
  // A piece left loose by a move it does not attack itself is not said to be "attacked" by the mover:
  // here the king steps off the back rank and uncovers the queen's line to the bishop on h8.
  {
    const p = E.positionFrom('r1qk3B/2p1nP2/2b1p3/1pPpP2N/1p6/P4P2/1r1N3R/R2K1B2 b - - 0 35', []);
    assert.strictEqual(C.describe(C.facts(p, p.parseMove('d8d7')), true), 'Your king on d7 uncovers an attack on the bishop on h8.');
  }
  // A skewer "wins the piece behind" only when that piece can be taken at a profit.
  {
    const guarded = E.positionFrom('3bk3/8/3q4/8/8/8/8/R3K3 w - - 0 1', []);
    assert.strictEqual(C.facts(guarded, guarded.parseMove('a1d1')).skewer, null, 'the king guards the bishop: rook for bishop is no win');
    const loose = E.positionFrom('3b3k/8/3q4/8/8/8/8/R3K3 w - - 0 1', []);
    assert(C.facts(loose, loose.parseMove('a1d1')).skewer, 'a loose bishop behind the queen is won');
  }
  // En passant: the pawn taken stood beside the landing square.
  {
    const p = E.positionFrom('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1', []);
    assert.strictEqual(C.describe(C.facts(p, p.parseMove('e5d6')), true), 'Your pawn takes the pawn on d5.');
  }
  // A wrong claim is dropped and the board is left as it was, even when the solver stops part-way.
  const fen = m2.fen();
  assert.strictEqual(C.mateAfter(m2, m2.parseMove('g5d8'), 30000 - 1), 0, 'Qd8+ is not mate');
  assert.strictEqual(C.mateOf(m2, -(30000 - 1)), 0, 'White is not getting mated');
  assert.strictEqual(m2.fen(), fen);
}
// Review: two ways to mate in one, and the player took the other one: a best move, nothing missed.
{
  const fen = '6k1/5ppp/8/8/8/8/8/RR4K1 w - - 0 1';
  const best = E.uci(E.search(E.positionFrom(fen, []), { timeMs: 100, quiesce: true }).move);
  const rv = C.review(fen, [best === 'a1a8' ? 'b1b8' : 'a1a8'], { timeMs: 80 });
  assert(rv.plies[0].isBest && rv.plies[0].cls === 'best' && !/missed|mate in/.test(rv.plies[0].text), JSON.stringify(rv.plies[0].text));
}
// A defended queen next to the enemy king is still lost to the rook behind it (the king is listed first).
{
  const pos = E.positionFrom('4r3/8/5k2/4Q3/3P4/8/8/4K3 b - - 0 1', []);
  assert.strictEqual(C.isHanging(pos, E.to88(36)), true, 'Re8 takes the queen on e5');
  const safe = E.positionFrom('8/8/5k2/4Q3/3P4/8/8/4K3 b - - 0 1', []);
  assert.strictEqual(C.isHanging(safe, E.to88(36)), false, 'the king alone cannot take a defended queen');
}
console.log('coach proven mates ok');
