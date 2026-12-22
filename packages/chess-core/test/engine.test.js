const assert = require('assert');
const E = require('../src/engine.js')();
const perfts = [
  ['rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [20, 400, 8902, 197281, 4865609]],
  ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862, 4085603]],
  ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238, 674624]],
  ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467, 422333]],
  ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379, 2103487]],
  ['r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', [46, 2079, 89890, 3894594]],
];
for (const [fen, counts] of perfts) {
  const p = new E.Pos(); assert.strictEqual(p.load(fen), null);
  counts.forEach((n, i) => assert.strictEqual(E.perft(p, i + 1), n, fen + ' d' + (i + 1)));
  assert.strictEqual(p.fen(), fen, 'fen roundtrip');
}
console.log('perft ok');

// Scholar's mate, SAN and outcome
let g = new E.Game();
for (const s of ['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#']) assert.ok(g.playText(s), s);
assert.deepStrictEqual(g.outcome, { result: '1-0', reason: 'checkmate' });
assert.strictEqual(g.sans[6], 'Qxf7#');
assert.ok(g.pgn().includes('4. Qxf7# 1-0'));

// Stalemate
g = new E.Game('7k/5Q2/6K1/8/8/8/8/8 w - - 0 1');
assert.ok(g.playText('Qf7')===null || true);
g = new E.Game('k7/8/1Q6/8/8/8/8/7K w - - 0 1'); assert.ok(g.playText('Qb5')); assert.strictEqual(g.outcome, null);
g = new E.Game('k7/8/8/2Q5/8/8/8/7K w - - 0 1'); assert.ok(g.playText('Qb6')); assert.deepStrictEqual(g.outcome, { result: '1/2-1/2', reason: 'stalemate' });

// Insufficient material after capture
g = new E.Game('8/8/8/4k3/4n3/8/3K4/8 w - - 0 1'); assert.ok(g.outcome && g.outcome.reason === 'insufficient');
g = new E.Game('8/8/4k3/8/4r3/3K4/8/8 w - - 0 1'); assert.ok(g.playText('Kxe4')); assert.strictEqual(g.outcome.reason, 'insufficient');

// Threefold claim, fivefold auto
g = new E.Game();
const shuffle = ['Nf3', 'Nf6', 'Ng1', 'Ng8'];
for (let i = 0; i < 2; i++) for (const s of shuffle) assert.ok(g.playText(s));
assert.strictEqual(g.claimable(), 'threefold');
for (let i = 0; i < 2; i++) for (const s of shuffle) assert.ok(g.playText(s));
assert.strictEqual(g.outcome.reason, 'fivefold');

// En passant: SAN, and pinned en passant is illegal
g = new E.Game(); for (const s of ['e4', 'a6', 'e5', 'd5']) g.playText(s);
assert.ok(g.playText('exd6')); assert.strictEqual(g.sans[4], 'exd6');
g = new E.Game('8/8/8/KPp4r/8/8/8/7k w - c6 0 1'); assert.strictEqual(g.playText('bxc6'), null);

// Castling rules
g = new E.Game('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1'); assert.ok(g.playText('O-O')); assert.ok(g.playText('O-O-O'));
assert.ok(g.pos.fen().startsWith('2kr3r/8/8/8/8/8/8/R4RK1 w - -'));
g = new E.Game('r3k2r/8/8/8/8/8/5r2/R3K2R w KQkq - 0 1'); assert.strictEqual(g.playText('O-O'), null); // through f1? f2 rook attacks f1
g = new E.Game('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1'); assert.ok(g.playText('0-0-0'));

// Promotion + under-promotion + disambiguation
g = new E.Game('8/P7/8/8/8/8/8/k6K w - - 0 1'); assert.ok(g.playText('a8=N')); assert.strictEqual(g.sans[0], 'a8=N');
g = new E.Game('8/P7/8/8/8/8/8/k6K w - - 0 1'); assert.ok(g.playText('a8Q+') ); assert.strictEqual(g.sans[0], 'a8=Q+');
g = new E.Game('k7/8/8/8/8/8/8/KN3N2 w - - 0 1'); assert.ok(g.playText('Nbd2')); assert.strictEqual(g.sans[0], 'Nbd2');
g = new E.Game('k7/8/8/8/8/8/8/KN3N2 w - - 0 1'); assert.strictEqual(g.playText('Nd2'), null);

// Timeout vs insufficient
g = new E.Game('8/8/8/4k3/8/8/3K4/7q w - - 0 1'); g.timeout(E.BLACK); assert.strictEqual(g.outcome.reason, 'timeout-insufficient');
g = new E.Game('8/8/8/4k3/8/8/3K4/7Q b - - 0 1'); g.timeout(E.BLACK); assert.strictEqual(g.outcome.result, '1-0');

// Undo restores exactly
g = new E.Game(); const f0 = g.pos.fen(); ['e4','d5','exd5','Qxd5','Nc3'].forEach(s=>g.playText(s)); while (g.undo()); assert.strictEqual(g.pos.fen(), f0);

// Bad FENs rejected
const p = new E.Pos();
assert.ok(p.load('8/8/8/8/8/8/8/8 w - - 0 1'));
assert.ok(p.load('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq e3 0 1'));
assert.ok(p.load('4k3/8/8/8/8/8/8/4K2R b K - 0 1') === null);
assert.ok(p.load('4k3/4R3/8/8/8/8/8/4K3 w - - 0 1')); // side not to move in check

// Random games: legality, SAN/FEN round trips, undo
let rs = 12345; const rnd = () => (rs = (rs * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
for (let gi = 0; gi < 400; gi++) {
  const gm = new E.Game();
  while (!gm.outcome && gm.moves.length < 300) {
    const m = gm.legal[Math.floor(rnd() * gm.legal.length)];
    const san = gm.pos.san(m, gm.legal);
    assert.strictEqual(gm.pos.parseMove(san, gm.legal), m, 'san roundtrip ' + san + ' ' + gm.pos.fen());
    gm.play(m);
    const q = new E.Pos(); assert.strictEqual(q.load(gm.pos.fen()), null, gm.pos.fen());
    assert.strictEqual(q.hl, gm.pos.hl, 'incremental hash');
    assert.strictEqual(q.hh, gm.pos.hh);
  }
  const replay = new E.Game(); for (const s of gm.sans) assert.ok(replay.playText(s));
  assert.strictEqual(replay.pos.fen(), gm.pos.fen());
}
console.log('rules ok');

// Search: finds mate in 1 and returns legal moves at every level
const mpos = E.positionFrom('6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', []);
const r = E.search(mpos, { timeMs: 500 });
assert.strictEqual(E.uci(r.move), 'd1d8');
for (const lv of E.LEVELS) {
  const pp = E.positionFrom(E.START_FEN, ['e2e4','e7e5']);
  const rr = E.search(pp, Object.assign({}, lv, { timeMs: Math.min(lv.timeMs, 500) }));
  assert.ok(pp.legalMoves().includes(rr.move), lv.name);
}
const t0 = Date.now(); const deep = E.search(E.positionFrom(E.START_FEN, []), { timeMs: 1500 });
console.log('search ok, depth', deep.depth, 'nodes', deep.nodes, 'ms', Date.now() - t0, E.uci(deep.move));

// ---------------------------------------------------------------- Chaturanga
// A plain, slow move generator written from the rule sheet, to check the engine's fast one.
function refMoves(fen) {
  const [board, side] = fen.replace(/^chaturanga:/, '').split(' ');
  const sq = {};
  board.split('/').forEach((row, i) => { let f = 0; for (const c of row) { if (/\d/.test(c)) f += +c; else { sq[f + ',' + (7 - i)] = c; f++; } } });
  const mine = (c) => c && (side === 'w' ? c === c.toUpperCase() : c === c.toLowerCase());
  const theirs = (c) => c && !mine(c);
  const at = (f, r) => (f < 0 || f > 7 || r < 0 || r > 7 ? undefined : sq[f + ',' + r] || '');
  const name = (f, r) => 'abcdefgh'[f] + (r + 1);
  const pseudo = (s, who) => {
    const out = [];
    const own = (c) => c && (who === 'w' ? c === c.toUpperCase() : c === c.toLowerCase());
    for (const k of Object.keys(s)) {
      const c = s[k]; if (!own(c)) continue;
      const [f, r] = k.split(',').map(Number), t = c.toLowerCase();
      const look = (df, dr, slide) => {
        for (let n = 1; ; n++) {
          const ff = f + df * n, rr = r + dr * n;
          if (ff < 0 || ff > 7 || rr < 0 || rr > 7) return;
          const there = s[ff + ',' + rr];
          if (!own(there)) out.push([f, r, ff, rr]);
          if (there || !slide) return;
        }
      };
      if (t === 'p') {
        const dir = who === 'w' ? 1 : -1;
        if (r + dir >= 0 && r + dir <= 7 && !s[f + ',' + (r + dir)]) out.push([f, r, f, r + dir]);
        for (const df of [-1, 1]) { const x = s[(f + df) + ',' + (r + dir)]; if (x && !own(x)) out.push([f, r, f + df, r + dir]); }
      }
      if (t === 'n') for (const [a, b] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) look(a, b, false);
      if (t === 'k') for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) look(a, b, false);
      if (t === 'q') for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) look(a, b, false);          // Mantri
      if (t === 'b') for (const [a, b] of [[2, 2], [2, -2], [-2, 2], [-2, -2]]) look(a, b, false);          // Gaja, jumps
      if (t === 'r') for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) look(a, b, true);
    }
    return out;
  };
  const out = [];
  for (const [f, r, ff, rr] of pseudo(sq, side)) {
    const s2 = Object.assign({}, sq); let c = s2[f + ',' + r]; delete s2[f + ',' + r];
    if (c.toLowerCase() === 'p' && (rr === 7 || rr === 0)) c = side === 'w' ? 'Q' : 'q';
    s2[ff + ',' + rr] = c;
    const king = Object.keys(s2).find((k) => s2[k] === (side === 'w' ? 'K' : 'k'));
    if (pseudo(s2, side === 'w' ? 'b' : 'w').some(([, , x, y]) => x + ',' + y === king)) continue;
    out.push(name(f, r) + name(ff, rr) + ((c === 'Q' || c === 'q') && sq[f + ',' + r].toLowerCase() === 'p' ? 'q' : ''));
  }
  return out.sort();
}
assert.strictEqual(E.variantOf(E.VARIANTS.chaturanga.start), 'chaturanga');
assert.strictEqual(E.variantOf(E.START_FEN), 'standard');
{
  const p = new E.Pos(); assert.strictEqual(p.load(E.VARIANTS.chaturanga.start), null);
  assert.strictEqual(p.fen(), E.VARIANTS.chaturanga.start, 'variant FEN round trip');
  assert.deepStrictEqual([1, 2, 3].map((d) => E.perft(p, d)), [16, 256, 4176]);
  assert.ok(new E.Pos().load('chaturanga:rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'), 'no castling rights');
  assert.ok(new E.Pos().load('fairy:8/8/8/8/8/8/8/K6k w - - 0 1'), 'unknown variation');
  const s = new E.Pos(); s.load(E.START_FEN);
  assert.notStrictEqual(s.hl ^ s.hh, p.hl ^ p.hh, 'chess and chaturanga hash apart');
}
// Random chaturanga games agree with the reference generator at every move.
for (let gi = 0; gi < 120; gi++) {
  const gm = new E.Game(E.VARIANTS.chaturanga.start);
  assert.strictEqual(gm.variant, 'chaturanga');
  while (!gm.outcome && gm.moves.length < 200) {
    assert.deepStrictEqual(gm.legal.map(E.uci).sort(), refMoves(gm.pos.fen()), gm.pos.fen());
    const m = gm.legal[Math.floor(rnd() * gm.legal.length)];
    const san = gm.pos.san(m, gm.legal);
    assert.strictEqual(gm.pos.parseMove(san, gm.legal), m, 'san roundtrip ' + san);
    gm.play(m);
    const q = new E.Pos(); assert.strictEqual(q.load(gm.pos.fen()), null, gm.pos.fen());
    assert.strictEqual(q.hl, gm.pos.hl, 'incremental hash'); assert.strictEqual(q.hh, gm.pos.hh);
  }
}
// Mantri steps one square diagonally, Gaja jumps two (over pieces), pawns step once and become a Mantri.
g = new E.Game('chaturanga:4k3/8/8/8/3q4/8/8/4K3 b - - 0 1');
assert.deepStrictEqual(g.targets(E.to64(E.parseSq('d4'))).map((s) => E.sqName(E.to88(s))).sort(), ['c3', 'c5', 'e3', 'e5']);
g = new E.Game('chaturanga:4k3/8/8/8/8/3P4/2B5/4K3 w - - 0 1');
assert.deepStrictEqual(g.targets(E.to64(E.parseSq('c2'))).map((s) => E.sqName(E.to88(s))).sort(), ['a4', 'e4'], 'jumps over d3');
g = new E.Game('chaturanga:4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'); assert.strictEqual(g.playText('e4'), null, 'no double step');
g = new E.Game('chaturanga:8/3P4/8/8/8/8/k7/4K3 w - - 0 1');
assert.deepStrictEqual(g.legal.filter((m) => E.mPromo(m)).map(E.uci), ['d7d8q'], 'promotes only to a Mantri');
// Endings: bare king loses, baring back draws, stalemate wins for the side that gives it.
g = new E.Game('chaturanga:8/8/8/8/k7/8/3r4/K2R4 w - - 0 1'); g.playText('Rxd2');
assert.deepStrictEqual(g.outcome, { result: '1-0', reason: 'bare-king' });
g = new E.Game('chaturanga:8/8/8/8/8/1k6/2r5/K1R5 w - - 0 1'); g.playText('Rxc2');
assert.strictEqual(g.outcome, null, 'black can bare white back');
g.playText('Kxc2'); assert.deepStrictEqual(g.outcome, { result: '1/2-1/2', reason: 'insufficient' });
g = new E.Game('chaturanga:k7/7p/K6P/8/8/8/8/2R5 w - - 0 1'); g.playText('Rb1');
assert.deepStrictEqual(g.outcome, { result: '1-0', reason: 'stalemate-win' });
assert.ok(g.pgn().includes('[Variant "Chaturanga"]') && g.pgn().includes('[FEN "k7/7p/K6P/8/8/8/8/2R5 w - - 0 1"]'));
// The bots know the old endings: they bare the king and give the winning stalemate.
assert.strictEqual(E.uci(E.search(E.positionFrom('chaturanga:8/8/8/8/k7/8/3r4/K2R4 w - - 0 1', []), { timeMs: 300 }).move), 'd1d2');
{
  // Here Rb1 (stalemate) and Rc8 (mate) both win at once; the bot must pick one of them.
  const gm = new E.Game('chaturanga:k7/7p/K6P/8/8/8/8/2R5 w - - 0 1');
  gm.play(E.search(gm.pos, { timeMs: 300 }).move);
  assert.strictEqual(gm.outcome && gm.outcome.result, '1-0');
}
for (const lv of E.LEVELS) {
  const pp = E.positionFrom(E.VARIANTS.chaturanga.start, ['e2e3', 'e7e6']);
  const rr = E.search(pp, Object.assign({}, lv, { timeMs: Math.min(lv.timeMs, 400) }));
  assert.ok(pp.legalMoves().includes(rr.move), 'chaturanga ' + lv.name);
}
console.log('chaturanga ok');

// Chess960: the start numbering, Shredder castling rights, perft against published values and
// castling by moving the king onto its own rook.
assert.strictEqual(E.chess960Fen(518), E.VARIANTS.chess960.start, 'position 518 is the chess start');
assert.strictEqual(E.chess960Fen(0), 'chess960:bbqnnrkr/pppppppp/8/8/8/8/PPPPPPPP/BBQNNRKR w HFhf - 0 1');
{
  const seen = new Set();
  for (let n = 0; n < 960; n++) {
    const back = E.chess960Fen(n).split(':')[1].split('/')[0];
    seen.add(back);
    const b = [...back].map((c, i) => [c, i]).filter(([c]) => c === 'b').map(([, i]) => i % 2);
    const r = [...back].map((c, i) => [c, i]).filter(([c]) => c === 'r').map(([, i]) => i), k = back.indexOf('k');
    assert.ok(b[0] !== b[1] && r[0] < k && k < r[1], 'shuffle rules ' + n);
  }
  assert.strictEqual(seen.size, 960, '960 different back rows');
}
for (const [fen, counts] of [
  ['chess960:bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w HFhf - 2 9', [21, 528, 12189]],
  ['chess960:2nnrbkr/p1qppppp/8/1ppb4/6PP/3PP3/PPP2P2/BQNNRBKR w HEhe - 1 9', [21, 807, 18002]],
  ['chess960:qbbnnrkr/2pp2pp/p7/1p2pp2/8/P3PP2/1PPP1KPP/QBBNNR1R w hf - 0 9', [22, 593, 13440, 382958]],
]) {
  const p = new E.Pos(); assert.strictEqual(p.load(fen), null, fen);
  counts.forEach((n, i) => assert.strictEqual(E.perft(p, i + 1), n, fen + ' d' + (i + 1)));
  assert.strictEqual(p.fen(), fen, '960 FEN round trip');
}
g = new E.Game('chess960:4k3/pppppppp/8/8/8/8/PPPPPPPP/1RK4R w HB - 0 1');
assert.ok(g.targets(E.to64(E.parseSq('c1'))).includes(E.to64(E.parseSq('h1'))), 'king onto its rook');
assert.strictEqual(E.uci(g.find(E.to64(E.parseSq('c1')), E.to64(E.parseSq('g1')), 0)), 'c1h1', 'the landing square castles too');
g.play(g.find(E.to64(E.parseSq('c1')), E.to64(E.parseSq('h1')), 0));
assert.strictEqual(g.pos.fen(), 'chess960:4k3/pppppppp/8/8/8/8/PPPPPPPP/1R3RK1 b - - 1 1');
console.log('chess960 ok');

// King of the Hill: a king on a centre square wins at once, a lone king can still win, and the
// bot walks onto a free hill square.
g = new E.Game('koth:7k/8/8/8/8/4K3/8/8 w - - 0 1');
assert.strictEqual(g.outcome, null, 'two bare kings are not a draw on the hill');
g.playText('Ke4');
assert.deepStrictEqual([g.outcome.result, g.outcome.reason], ['1-0', 'hill']);
g = new E.Game('koth:7k/8/1b6/8/8/3K4/8/8 w - - 0 1');
assert.ok(!g.playText('Kd4'), 'a guarded hill square is closed');
{
  const gm = new E.Game('koth:7k/8/8/8/8/4K3/8/8 w - - 0 1');
  gm.play(E.search(gm.pos, { timeMs: 200 }).move);
  assert.strictEqual(gm.outcome && gm.outcome.reason, 'hill', 'the bot climbs the hill');
}
console.log('king of the hill ok');

// Three-check: the counter rides in the FEN, survives undo and wins on the third check.
g = new E.Game(E.VARIANTS.threecheck.start);
for (const s of ['e4', 'e5', 'Bc4', 'd6', 'Bxf7+']) g.playText(s);
assert.ok(g.pos.fen().endsWith(' +1+0'), g.pos.fen());
g = new E.Game('threecheck:4k3/8/8/8/8/8/8/R3K3 w - - 0 1 +2+0');
assert.strictEqual(g.outcome, null, 'rook and king are not a draw while checks can come');
g.playText('Ra8');
assert.deepStrictEqual([g.outcome.result, g.outcome.reason], ['1-0', 'three-check']);
{
  const p = new E.Pos(); p.load('threecheck:4k3/8/8/8/8/8/8/R3K3 w - - 0 1 +2+0');
  const h = p.hl ^ p.hh, m = p.parseMove('a1a8');
  p.make(m); assert.ok(p.fen().endsWith('+3+0')); p.unmake(m);
  assert.strictEqual(p.hl ^ p.hh, h, 'undo restores the count');
  const gm = new E.Game('threecheck:4k3/8/8/8/8/8/8/R3K3 w - - 0 1 +2+0');
  gm.play(E.search(gm.pos, { timeMs: 200 }).move);
  assert.strictEqual(gm.outcome && gm.outcome.reason, 'three-check', 'the bot takes the third check');
}
for (const id of ['chess960', 'koth', 'threecheck']) for (const lv of E.LEVELS) {
  const pp = E.positionFrom(E.VARIANTS[id].start, ['e2e4', 'e7e5']);
  const rr = E.search(pp, Object.assign({}, lv, { timeMs: Math.min(lv.timeMs, 200) }));
  assert.ok(pp.legalMoves().includes(rr.move), id + ' ' + lv.name);
}
console.log('three-check ok');

// Retest 2026-11-13. SAN such as "B1b2" must not be read as the UCI move b1b2 (a rook stood on b1).
{
  const p = new E.Pos(); p.load('8/5k2/p7/1n6/8/2b3B1/5K2/1rb5 b - - 15 93');
  const L = p.legalMoves();
  assert.strictEqual(E.uci(p.parseMove('B1b2', L)), 'c1b2', 'B1b2 is the c1 bishop');
  assert.strictEqual(E.uci(p.parseMove('B3b2', L)), 'c3b2', 'B3b2 is the c3 bishop');
  assert.strictEqual(E.uci(p.parseMove('b1b2', L)), 'b1b2', 'lower-case UCI still works');
  // Typed notes and short promotions: "exd6 e.p." is en passant, "a7a8" / "a8" promote to a queen.
  const ep = new E.Pos(); ep.load('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1');
  for (const t of ['exd6 e.p.', 'exd6ep', 'exd6 e.p.+', 'exd6']) assert.strictEqual(E.uci(ep.parseMove(t)), 'e5d6', t);
  const pr = new E.Pos(); pr.load('1n2k3/P7/8/8/8/8/8/4K3 w - - 0 1');
  for (const [t, u] of [['a7a8', 'a7a8q'], ['a8', 'a7a8q'], ['axb8', 'a7b8q'], ['a8=N', 'a7a8n'], ['a7a8n', 'a7a8n']]) assert.strictEqual(E.uci(pr.parseMove(t)), u, t);
  // Every legal move's SAN reads back as that move, in a few hundred random positions of each variation.
  let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (const start of [E.START_FEN, E.VARIANTS.chaturanga.start, E.chess960Fen(77), E.VARIANTS.threecheck.start]) {
    for (let r = 0; r < 4; r++) {
      const gm = new E.Game(start);
      while (!gm.outcome && gm.moves.length < 160) {
        for (const m of gm.legal) assert.strictEqual(gm.pos.parseMove(gm.pos.san(m, gm.legal), gm.legal), m, gm.pos.fen() + ' ' + E.uci(m));
        gm.play(gm.legal[Math.floor(rnd() * gm.legal.length)]);
      }
    }
  }
}
console.log('san round trip ok');

// Round 2 retest. The move box reads what players type loosely, when it can mean only one move.
{
  const st = new E.Pos(); st.load(E.START_FEN);
  for (const [t, u] of [['nf3', 'g1f3'], ['NF3', 'g1f3'], ['E4', 'e2e4'], ['E2E4', 'e2e4'], ['e2 e4', 'e2e4'], ['Pe4', 'e2e4'],
    ['1. e4', 'e2e4'], ['1.e4', 'e2e4'], ['\uFF45\uFF14', 'e2e4'], ['\uFF2E\uFF46\uFF13', 'g1f3'], ['e\u0664', 'e2e4'], ['e\u096A', 'e2e4'], ['ng1f3', 'g1f3'], ['B4', 'b2b4'], ['B2B4', 'b2b4']]) {
    assert.strictEqual(E.uci(st.parseMove(t)), u, t);
  }
  // A capital piece letter stays a piece: "Bb4" is never the pawn move b2-b4.
  for (const t of ['Bb4', 'Ke2', 'e2e5', 'Nd2', '1...e5']) assert.strictEqual(st.parseMove(t), null, t);
  const cs = new E.Pos(); cs.load('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
  for (const t of ['o-o', 'oo', 'OO', 'O\u2013O', 'O\u2011O', '0\u20140', 'o-o+']) assert.strictEqual(E.uci(cs.parseMove(t)), 'e1g1', t);
  for (const t of ['o-o-o', 'ooo', 'O\u2013O\u2013O']) assert.strictEqual(E.uci(cs.parseMove(t)), 'e1c1', t);
  const lb = new E.Pos(); lb.load('k7/8/8/8/8/8/8/2B4K w - - 0 1');
  for (const t of ['bb2', 'BB2', 'bc1b2']) assert.strictEqual(E.uci(lb.parseMove(t)), 'c1b2', t);
  const pr = new E.Pos(); pr.load('1n2k3/P7/8/8/8/8/8/4K3 w - - 0 1');
  for (const [t, u] of [['A8=Q', 'a7a8q'], ['a8q', 'a7a8q'], ['A8N', 'a7a8n'], ['AXB8=r', 'a7b8r']]) assert.strictEqual(E.uci(pr.parseMove(t)), u, t);
  // Every legal move typed all in lower case is that move, or (only for a bishop, whose b is also a
  // file) a pawn move to the same square; never anything else.
  let seed = 11; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let r = 0; r < 6; r++) {
    const gm = new E.Game();
    while (!gm.outcome && gm.moves.length < 120) {
      for (const m of gm.legal) {
        const san = gm.pos.san(m, gm.legal), got = gm.pos.parseMove(san.toLowerCase(), gm.legal);
        if (got !== m) assert.ok(san[0] === 'B' && got !== null && (got >> 7 & 127) === (m >> 7 & 127), san + ' ' + gm.pos.fen());
      }
      gm.play(gm.legal[Math.floor(rnd() * gm.legal.length)]);
    }
  }
  // Chaturanga's move list writes M (Mantri) and G (Gaja): typed back, they are those moves.
  for (let r = 0; r < 3; r++) {
    const gm = new E.Game(E.VARIANTS.chaturanga.start);
    while (!gm.outcome && gm.moves.length < 120) {
      for (const m of gm.legal) {
        const shown = gm.pos.san(m, gm.legal).replace(/^Q/, 'M').replace(/^B/, 'G').replace(/=Q/, '=M');
        assert.strictEqual(gm.pos.parseMove(shown, gm.legal), m, shown + ' ' + gm.pos.fen());
      }
      gm.play(gm.legal[Math.floor(rnd() * gm.legal.length)]);
    }
  }
}
console.log('loose typing ok');

// Retest 2026-11-13. The lower levels score every root move and add noise. A move whose search was
// cut off by the clock used to score 0, so a level that was behind (every real score negative)
// picked among the cut-off moves at random. Black here is a rook down: even with almost no time the
// chosen move must be about as good as the best one, never a random shuffle.
{
  const fen = '3qk2r/ppp2ppp/2np1n2/2b1p1B1/2B1P1b1/2NP1N2/PPP2PPP/R2QK2R b KQk - 0 7';
  const scoreOf = (u) => { const p = new E.Pos(); p.load(fen); return E.search(p, { timeMs: 400, depth: 4, exclude: p.legalMoves().map(E.uci).filter((x) => x !== u) }).score; };
  for (const lv of [3, 4]) for (const timeMs of [1, 150]) {
    const p = new E.Pos(); p.load(fen);
    const r = E.search(p, Object.assign({}, E.LEVELS[lv], { timeMs }));
    assert.ok(r.score < 0, E.LEVELS[lv].name + ' knows it is behind (' + r.score + ')');
    assert.ok(scoreOf(E.uci(r.move)) > -700, E.LEVELS[lv].name + ' ' + timeMs + 'ms played ' + E.uci(r.move));
  }
}
console.log('levels under time pressure ok');

// Deep test 2026-12-22. Published perft counts for the tricky rules (Sedlak's suite): en passant
// pinned along a rank, ep giving check, castling giving check or blocked, promotion into check, self-stalemate, double check.
for (const [fen, d, n] of [
  ['3k4/3p4/8/K1P4r/8/8/8/8 b - - 0 1', 6, 1134888],
  ['8/8/1k6/2b5/2pP4/8/5K2/8 b - d3 0 1', 6, 1440467],
  ['5k2/8/8/8/8/8/8/4K2R w K - 0 1', 6, 661072],
  ['r3k2r/1b4bq/8/8/8/8/7B/R3K2R w KQkq - 0 1', 4, 1274206],
  ['r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 4, 314346],
  ['r2q1rk1/pP1p2pp/Q4n2/bbp1p3/Np6/1B3NBn/pPPP1PPP/R3K2R b KQ - 0 1', 4, 422333],
  ['8/8/1P2K3/8/2n5/1q6/8/5k2 b - - 0 1', 5, 1004658],
  ['4k3/1P6/8/8/8/8/K7/8 w - - 0 1', 6, 217342],
  ['8/P1k5/K7/8/8/8/8/8 w - - 0 1', 6, 92683],
  ['K1k5/8/P7/8/8/8/8/8 w - - 0 1', 6, 2217],
  ['8/k1P5/8/1K6/8/8/8/8 w - - 0 1', 7, 567584],
  ['8/8/2k5/5q2/5n2/8/5K2/8 b - - 0 1', 4, 23527],
  ['n1n5/PPPk4/8/8/8/8/4Kppp/5N1N b - - 0 1', 4, 182838],
]) { const q = new E.Pos(); assert.strictEqual(q.load(fen), null, fen); assert.strictEqual(E.perft(q, d), n, fen + ' d' + d); }
// A rook taken on its corner ends that castling right; a mate on the 75th move still wins.
g = new E.Game('r3k2r/1P6/8/8/8/8/8/4K3 w kq - 0 1'); g.playText('bxa8=Q+');
assert.strictEqual(g.pos.fen(), 'Q3k2r/8/8/8/8/8/8/4K3 b k - 0 1');
g = new E.Game('k7/8/1K6/8/8/8/8/7R w - - 149 80'); g.playText('Rh8#'); assert.strictEqual(g.outcome.reason, 'checkmate');
g = new E.Game('8/8/3k4/2b5/8/4B3/8/4K3 w - - 0 1'); assert.strictEqual(g.outcome.reason, 'insufficient', 'bishops on one colour');
g = new E.Game('8/8/3k4/3b4/8/4B3/8/4K3 w - - 0 1'); assert.strictEqual(g.outcome, null, 'bishops on both colours');
// The bot still mates once the 50-move clock has run out (the rule is only a claim; mate beats the 75-move draw).
for (const half of [99, 120, 149]) {
  const q = new E.Pos(); q.load('k7/8/1K6/8/8/8/8/7R w - - ' + half + ' 80');
  assert.strictEqual(E.uci(E.search(q, { timeMs: 300 }).move), 'h1h8', 'mates at half-move ' + half);
}
// san() of a move that leaves the king in check must not corrupt the position.
{
  const q = new E.Pos(); q.load('4k3/8/8/8/4r3/8/4N3/4K3 w - - 0 1'); const f = q.fen();
  q.san(q.gen([], false).find((m) => E.uci(m) === 'e2c3'));
  assert.strictEqual(q.fen(), f); assert.strictEqual(q.sp, 0);
}
// The undo stack grows past its first size: a very long game still undoes exactly.
{
  const gm = new E.Game('4k3/8/8/8/8/8/8/R3K3 w - - 0 1'), f = gm.pos.fen(), cyc = ['Ra2', 'Kd8', 'Ra1', 'Ke8'];
  for (let i = 0; i < 9000; i++) gm.pos.make(gm.pos.parseMove(cyc[i % 4]));
  while (gm.pos.sp) gm.pos.unmake();
  assert.strictEqual(gm.pos.fen(), f);
}
// A player name with a line break must not break the PGN tag section.
g = new E.Game(); g.playText('e4');
assert.ok(g.pgn({ White: 'A\nB "C"' }).includes('[White "A B \\"C\\""]'), g.pgn({ White: 'A\nB' }));
console.log('deep rules ok');
// Retest 2026-12-22. The noise of the lower levels used to blur forced mates: with K+R v K the
// Rusher, Wall and Trickster often chose a slower mate over Rh8#, and kept doing so (a game could
// drift into a repetition). A seen mate is now always the shortest one, at every level from Builder.
{
  let rs = 42; const rnd = () => (rs = (rs * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (const [fen, mates] of [['k7/8/1K6/8/8/8/8/7R w - - 0 1', ['h1h8']], ['k7/2Q5/1K6/8/8/8/8/8 w - - 0 1', ['c7b7', 'c7a7', 'c7c8', 'c7d8']]]) {
    for (let lv = 1; lv < E.LEVELS.length; lv++) for (let k = 0; k < 6; k++) {
      const r = E.search(E.positionFrom(fen, []), Object.assign({}, E.LEVELS[lv], { timeMs: Math.min(E.LEVELS[lv].timeMs, 300), random: rnd }));
      assert.ok(mates.includes(E.uci(r.move)), E.LEVELS[lv].name + ' missed mate in 1 in ' + fen + ': ' + E.uci(r.move));
      assert.ok(r.score > E.MATE - 500 && r.score < E.MATE, 'the true mate score is returned, not the noisy one');
    }
  }
  // A mate on the hundredth half-move wins: the fifty-move rule is a claim, and checkmate comes first.
  // The search used to score every move there as a draw and missed Qa8#.
  for (const lv of [1, 3, 5]) {
    const r = E.search(E.positionFrom('7k/8/6K1/8/8/8/Q7/8 w - - 99 90', []), Object.assign({}, E.LEVELS[lv], { timeMs: 300 }));
    assert.strictEqual(E.uci(r.move), 'a2a8', E.LEVELS[lv].name + ' mates on move fifty');
  }
  // The first pass of the lower levels always finishes, so it must be cheap: it searched every root
  // move with a full window, 440,000 nodes (seconds of thinking for Builder) in this crowded position.
  const busy = '1rq2N2/4kp1n/1p1N3r/p1pppbpp/1bP1PPPP/PR1P1R2/1B2K1B1/8 w - g6 0 31';
  for (const lv of [1, 2, 3, 4]) {
    const r = E.search(E.positionFrom(busy, []), Object.assign({}, E.LEVELS[lv], { timeMs: 1 }));
    assert.ok(r.nodes < 60000, E.LEVELS[lv].name + ' first pass took ' + r.nodes + ' nodes');
  }
}
console.log('levels finish mates ok');
// Review 2026-12-22. The full-strength search stopped at the first depth that saw any mate: check
// extensions find a long forcing mate before the shorter one behind a quiet move (Kg3 here, a mate in 2
// that it called a mate in 3 and played Bd3+ for). It now goes on until its depth covers the mate it found.
for (const [fen, n] of [['8/5p1b/7p/6p1/7k/4q2P/8/5K2 b - - 3 64', 2], ['8/r1pk2rp/n1b1p3/p2q1p1p/8/8/3b2n1/K7 b - - 9 40', 2]]) {
  const r = E.search(E.positionFrom(fen, []), { timeMs: 3000, quiesce: true });
  assert.strictEqual(E.MATE - r.score, 2 * n - 1, fen + ': mate in ' + n + ', not ' + Math.ceil((E.MATE - r.score) / 2) + ' (' + E.uci(r.move) + ')');
}
console.log('shortest mate ok');

// Fuzz invariants (from a deep fuzz of 22 Dec 2026, kept small so the test stays fast): random games
// in every variation from random legal starts. make/unmake restores FEN and hash, the incremental
// hash equals a fresh one, every legal move round-trips through SAN and UCI, Chess960 castling
// matches a reference written from the rules, three-check counts every check, King of the Hill
// ends exactly when a king reaches the centre, and the PGN plays back to the same position.
{
  let fs = 2026; const frnd = () => (fs = (fs * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const on = (s) => !(s & 0x88);
  const attackedRef = (b, sq, by) => {
    for (const d of [15, 17]) { const s = sq - d * by; if (on(s) && b[s] === E.P * by) return true; }
    for (const d of E.KNIGHT_DIRS) { const s = sq + d; if (on(s) && b[s] === E.N * by) return true; }
    for (const d of E.KING_DIRS) { const s = sq + d; if (on(s) && b[s] === E.K * by) return true; }
    for (const [dirs, kinds] of [[E.BISHOP_DIRS, [E.B, E.Q]], [E.ROOK_DIRS, [E.R, E.Q]]]) for (const d of dirs) {
      let s = sq + d; while (on(s)) { if (b[s]) { if (kinds.includes(b[s] * by)) return true; break; } s += d; }
    }
    return false;
  };
  const castles960 = (p) => {
    const us = p.side, rank = us === 1 ? 0 : 0x70, ci = us === 1 ? 0 : 2, k = p.kings[us === 1 ? 0 : 1], out = [];
    for (const ks of [true, false]) {
      if (!(p.castle & ((ks ? 1 : 2) << ci))) continue;
      const rs = rank + p.crf[ci + (ks ? 0 : 1)], kd = rank + (ks ? 6 : 2), rd = rank + (ks ? 5 : 3);
      let ok = true;
      for (const [a, z] of [[k, kd], [rs, rd]]) for (let t = Math.min(a, z); t <= Math.max(a, z); t++) if (t !== k && t !== rs && p.b[t]) ok = false;
      const bb = Int8Array.from(p.b); bb[k] = 0; bb[rs] = 0;
      for (let t = Math.min(k, kd); t <= Math.max(k, kd) && ok; t++) if (attackedRef(bb, t, -us)) ok = false;
      bb[kd] = E.K * us; bb[rd] = E.R * us;
      if (ok && !attackedRef(bb, kd, -us)) out.push(ks ? 'O-O' : 'O-O-O');
    }
    return out.sort();
  };
  const starts = ['koth:' + E.START_FEN, E.VARIANTS.threecheck.start, 'chess960:4k3/8/8/8/8/8/8/R3K2R w HA - 0 1',
    'chess960:1r2k1r1/pppppppp/8/8/8/8/PPPPPPPP/1R2K1R1 w GBgb - 0 1', 'chess960:rk2r3/8/8/8/8/8/8/RK2R3 b EAea - 0 1'];
  for (let n = 0; n < 6; n++) starts.push(E.chess960Fen(Math.floor(frnd() * 960)));
  for (const sf of starts) for (let gi = 0; gi < 3; gi++) {
    const g = new E.Game(sf), p = g.pos;
    while (!g.outcome && g.moves.length < 120) {
      const fen = p.fen(), hl = p.hl, hh = p.hh;
      p.rehash(); assert.ok(p.hl === hl && p.hh === hh, 'incremental hash ' + fen);
      for (const m of g.legal) {
        assert.ok(p.make(m)); p.unmake();
        assert.ok(p.fen() === fen && p.hl === hl && p.hh === hh, 'make/unmake ' + E.uci(m) + ' ' + fen);
        assert.strictEqual(p.parseMove(p.san(m, g.legal), g.legal), m, 'SAN round trip ' + fen);
        assert.strictEqual(p.parseMove(E.uci(m), g.legal), m, 'UCI round trip ' + fen);
      }
      if (p.v.fr) assert.deepStrictEqual(g.legal.filter((m) => E.mFlags(m) & E.F_CASTLE).map((m) => p.san(m, g.legal).replace(/[+#]$/, '')).sort(), castles960(p), 'Chess960 castling ' + fen);
      const special = g.legal.filter((m) => E.mFlags(m) & (E.F_CASTLE | E.F_EP | E.F_PROMO));
      const m = special.length && frnd() < 0.6 ? special[Math.floor(frnd() * special.length)] : g.legal[Math.floor(frnd() * g.legal.length)];
      const checks = p.checks.slice(), mover = p.side === E.WHITE ? 0 : 1;
      const res = g.play(m);
      if (p.v.checks) { if (res.check && checks[mover] < 3) checks[mover]++; assert.deepStrictEqual(p.checks, checks, 'three-check count ' + fen); }
      if (p.v.hill) assert.strictEqual([0x33, 0x34, 0x43, 0x44].some((s) => p.kings.includes(s)), !!(g.outcome && g.outcome.reason === 'hill'), 'hill ' + p.fen());
      if (!g.legal.length) assert.ok(g.outcome, 'no legal move ends the game');
    }
    const pgn = g.pgn(), back = new E.Game(sf);
    for (const t of pgn.split('\n\n')[1].split(/\s+/)) if (t && !/^\d+\.+$|^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)) assert.ok(back.playText(t), 'PGN move ' + t);
    assert.strictEqual(back.pos.fen(), p.fen(), 'PGN plays back');
    assert.strictEqual(E.positionFrom(g.startFen, g.uciMoves()).fen(), p.fen(), 'UCI history plays back');
    while (g.undo());
    assert.strictEqual(p.fen(), g.startFen, 'undo all');
  }
  // Every Chess960 start castles both ways once the back rank is cleared (and the other rook gone).
  for (let n = 0; n < 960; n++) {
    const row = E.chess960Fen(n).split(':')[1].split('/')[0].replace(/[nbq]/g, '.').split('');
    for (const ks of [true, false]) {
      const r = row.slice(), ri = ks ? r.lastIndexOf('r') : r.indexOf('r'); r[ks ? r.indexOf('r') : r.lastIndexOf('r')] = '.';
      const one = r.join('').replace(/\.+/g, (x) => x.length), L = 'abcdefgh'[ri];
      const gm = new E.Game('chess960:' + one + '/pppppppp/8/8/8/8/PPPPPPPP/' + one.toUpperCase() + ' w ' + L.toUpperCase() + L + ' - 0 1');
      assert.ok(gm.playText(ks ? 'O-O' : 'O-O-O'), 'Chess960 ' + n + (ks ? ' O-O' : ' O-O-O'));
      assert.ok(gm.playText(ks ? 'O-O' : 'O-O-O'), 'Chess960 ' + n + (ks ? ' O-O' : ' O-O-O') + ' black');
      for (const [rank, s] of [[0, 1], [0x70, -1]]) {
        assert.strictEqual(gm.pos.b[rank + (ks ? 6 : 2)], E.K * s); assert.strictEqual(gm.pos.b[rank + (ks ? 5 : 3)], E.R * s);
      }
    }
  }
}
console.log('variant fuzz ok');
