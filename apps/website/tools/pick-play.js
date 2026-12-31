// Picks the positions the site lets a visitor play, from the game's own content, and proves
// each one again with the game's engine before it is written to ../play.json:
//   - Mate in 1: exactly one legal move mates.
//   - Puzzle themes (fork, pin, skewer, discovered attack, free piece, deflection): the answer shows
//     that theme on the coach's fact sheet, and beats every other move by a clear margin.
//   - Six exercises for each training module (a round is six in the game too), from packages/content/
//     trainers.json and puzzles.json. Each has a name that says what it shows ("Ruy Lopez", "Rook
//     Endings", "Smothered Mate"), and the name is proved as well: see MODULES.
// node apps/website/tools/pick-play.js, then node apps/website/tools/shoot-puzzles.js for their pictures.
'use strict';
const path = require('path'), fs = require('fs');
const root = path.resolve(__dirname, '../../..');
const E = require(path.join(root, 'packages/chess-core/src/engine.js'))();
const Coach = require(path.join(root, 'packages/chess-core/src/coach.js'))(E);
const puzzles = require(path.join(root, 'packages/content/puzzles.json'));
const T = require(path.join(root, 'packages/content/trainers.json'));

const uciOf = (m) => E.uci(m);
function posAfter(fen, ucis) { return E.positionFrom(fen, ucis || []); }
function findMove(pos, u) { return pos.legalMoves().find((m) => uciOf(m) === u); }
// every legal move scored from the mover's side, best first
function ranked(pos, ms) {
  const out = [];
  for (const m of pos.legalMoves()) {
    pos.make(m);
    const reply = pos.legalMoves();
    let s;
    if (!reply.length) s = pos.inCheck() ? E.MATE : 0;
    else s = -E.search(pos, { depth: 5, timeMs: ms || 120 }).score;
    pos.unmake();
    out.push({ u: uciOf(m), s });
  }
  return out.sort((a, b) => b.s - a.s);
}
function material(pos) {
  let w = 0, b = 0;
  for (let s = 0; s < 64; s++) { const p = E.pieceAt(pos, s); if (p > 0) w++; else if (p < 0) b++; }
  return [w, b];
}
const fenOf = (fen, ucis) => { const p = posAfter(fen, ucis); return p.fen ? p.fen() : null; };

// ---------------------------------------------------------------- mates in one
const mates = [];
for (const p of puzzles.filter((x) => x.themes.includes('mateIn1')).sort((a, b) => b.rating - a.rating)) {
  const pos = posAfter(p.fen, [p.moves[0]]);
  const mating = pos.legalMoves().filter((m) => { pos.make(m); const ok = pos.inCheck() && !pos.legalMoves().length; pos.unmake(); return ok; });
  if (mating.length !== 1 || uciOf(mating[0]) !== p.moves[1]) continue;
  const [w, b] = material(pos);
  if (w + b < 12 || pos.legalMoves().length < 25) continue;          // a real middlegame, with plenty of other moves to weigh
  const f = Coach.facts(pos, mating[0]);
  if (f.piece === 5 && f.capture) continue;                           // not just "queen takes with mate"
  mates.push({ id: p.id, fen: p.fen, pre: p.moves[0], line: [p.moves[1]], kind: f.piece });
}
// four, with different mating pieces where the content allows
const pickedMates = [];
for (const k of [2, 4, 3, 5, 1, 6]) { const m = mates.find((x) => x.kind === k && !pickedMates.includes(x)); if (m) pickedMates.push(m); }
for (const m of mates) if (pickedMates.length < 5 && !pickedMates.includes(m)) pickedMates.push(m);

// ---------------------------------------------------------------- six exercises per training module
const O = require(path.join(root, 'packages/content/openings.json')).openings;
const VAL = [0, 1, 3, 3, 5, 9, 0], [P, N, B, R, Q, K] = [1, 2, 3, 4, 5, 6];
const cells = (pos) => { const l = []; for (let s = 0; s < 64; s++) { const p = E.pieceAt(pos, s); if (p) l.push([s, p]); } return l; };
const men = (pos, side) => cells(pos).filter(([, p]) => Math.sign(p) === side).map(([, p]) => Math.abs(p));
// a position by its id: a trainer's exercise as it is stored, a puzzle after its first move
function item(id) {
  for (const k of Object.keys(T.items)) { const it = T.items[k].find((x) => x.id === id); if (it) return it; }
  const p = puzzles.find((x) => x.id === 'puzzle.' + id);
  if (!p) throw new Error('no position ' + id);
  return { id: p.id, fen: posAfter(p.fen, [p.moves[0]]).fen(), last: p.moves[0], answers: [p.moves[1]], mate: /^mateIn1$/.test(p.themes[0]) || undefined };
}
// what a name may be proved with: the position, the answer's fact sheet and the squares it moves between
function look(it) {
  const pos = posAfter(it.fen, []), a = it.answers[0], m = findMove(pos, a);
  return { it, pos, side: pos.side, m, f: Coach.facts(pos, m), from: a.slice(0, 2), to: a.slice(2, 4) };
}
const at = (pos, sq) => pos.b[E.parseSq(sq)];
const guards = (x, sq, after) => { if (after) x.pos.make(x.m); const n = Coach.attackers(x.pos, E.parseSq(sq), x.side).length; if (after) x.pos.unmake(); return n; };
const between = (a, b) => {
  const dx = b.charCodeAt(0) - a.charCodeAt(0), dy = b[1] - a[1], n = Math.max(Math.abs(dx), Math.abs(dy)), l = [];
  if (dx && dy && Math.abs(dx) !== Math.abs(dy)) return l;
  for (let i = 1; i < n; i++) l.push(String.fromCharCode(a.charCodeAt(0) + (dx / n) * i) + (+a[1] + (dy / n) * i));
  return l;
};
// Endgames: the men that are left. Openings: the position stands on that opening's line in openings.json.
const only = (mine, theirs) => (x) => {
  const ok = (l, want) => { const big = l.filter((t) => t !== K && t !== P); return big.length === want.length && want.every((t) => big.includes(t)); };
  return cells(x.pos).length <= 9 && (ok(men(x.pos, x.side), mine) && ok(men(x.pos, -x.side), theirs) || ok(men(x.pos, x.side), theirs) && ok(men(x.pos, -x.side), mine));
};
const opening = (name) => (x) => {
  const o = O.find((y) => y.name === name), here = (p) => p.fen().split(' ').slice(0, 2).join(' ');
  return !!x.it.note && !!o && o.moves.some((u, i) => here(posAfter('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', o.moves.slice(0, i))) === here(x.pos) && u === x.it.answers[0]);
};
// Defence: the stored threat (the red arrow) and what the answer does about it.
const tf = (x) => x.it.threat.slice(0, 2), tt = (x) => x.it.threat.slice(2, 4);
const threatened = (kind) => (x) => { const t = Coach.threat(x.pos); return !!t && t.facts.capture === kind && Math.abs(at(x.pos, t.facts.capSq)) === kind; };
// Chess Patterns: the mate as the books name it.
function mated(x) {
  const { pos, side } = x; pos.make(x.m);
  const k = cells(pos).find(([, p]) => p === -side * K)[0], kf = k & 7, kr = k >> 3, near = [];
  for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) if ((df || dr) && kf + df >= 0 && kf + df < 8 && kr + dr >= 0 && kr + dr < 8) near.push([df, dr, E.pieceAt(pos, (kr + dr) * 8 + kf + df)]);
  const name = String.fromCharCode(97 + kf) + (kr + 1), to = E.parseSq(x.to);
  const r = { kf, kr, near, own: near.filter(([, , p]) => Math.sign(p) === -side), checks: Coach.attackers(pos, E.parseSq(name), side).length,
    beside: Math.max(Math.abs(kf - (x.to.charCodeAt(0) - 97)), Math.abs(kr - (x.to[1] - 1))) === 1, helpers: Coach.attackers(pos, to, side).map((a) => Math.abs(pos.b[a.sq])),
    heavy: cells(pos).filter(([s, p]) => (p === side * R || p === side * Q) && s !== (x.to[1] - 1) * 8 + x.to.charCodeAt(0) - 97), row: +x.to[1] - 1 };
  pos.unmake();
  return x.f.mate ? r : null;
}
const pattern = (test) => (x) => { const w = mated(x); return !!w && !!test(w, x); };
const slip = (kind) => (x) => Math.abs(at(x.pos, x.it.played.slice(0, 2))) === kind;                    // the piece that went wrong
const pieces = (...kinds) => (x) => { const l = new Set(x.it.options.map((u) => Math.abs(at(x.pos, u.slice(0, 2))))); return l.size === 2 && kinds.every((k) => l.has(k)); };
const passed = (x) => {
  const f = x.to.charCodeAt(0) - 97, r = +x.to[1] - 1;
  return x.f.piece === P && !x.f.capture && !x.f.promotion && !cells(x.pos).some(([s, p]) => p === -x.side * P && Math.abs((s & 7) - f) <= 1 && ((s >> 3) - r) * x.side > 0);
};
const move = (it) => +it.fen.split(' ')[5];
// Every module: [name, position, proof, more]. The names are the page's words, translated with it
// (i18n/, and packages/content/i18n for the openings). Two modules name theirs from the position:
// Retry Mistakes shows the mistake itself in the coach's words, Game Review the move it looks at.
const MODULES = {
  openings: [['Ruy Lopez', 'a3e9c28da2'], ['Sicilian Najdorf', '2593db9211'], ['French Defence', '110847430d'], ['London System', '0235b400db'], ['Caro-Kann Defence', '9e688589b7'], ["King's Indian Defence", '4cafe42b38']].map(([n, id]) => [n, id, opening(n)]),
  endgame: [
    ['Pawn Endings', '8843c86a6b', only([], [])],
    ['Rook Endings', '5aabc1dbd0', only([R], [R])],
    ['Queen Endings', '53d1d6d45b', only([Q], [Q])],
    ['Bishop Endings', '4c33891cd1', only([B], [B])],
    ['Knight Endings', '807060d4a8', only([N], [])],
    ['Queen Against Rook', '3bb030b87f', only([Q], [R])],
  ],
  defences: [
    ['Take the Attacker', '1000b962a6', (x) => x.to === tf(x)],
    ['Block the Line', 'abd109af7e', (x) => between(tf(x), tt(x)).includes(x.to)],
    ['Pin the Attacker', 'bfb2bae2ec', (x) => !!x.f.pin && x.f.pin.at === tf(x)],
    ['Guard Your Piece', '1e02e33665', (x) => at(x.pos, tt(x)) * x.side > 0 && !guards(x, tt(x)) && !!guards(x, tt(x), true)],
    ['Check First', '165b471c83', (x) => x.f.check && x.to !== tf(x) && x.from !== tt(x)],
    ['Strike Back', 'ffb11cb5ae', (x) => x.to !== tf(x) && VAL[x.f.capture] > VAL[Math.abs(at(x.pos, tt(x)))]],
  ],
  // the clock starts at the seconds in the name
  time: [['453b9e8444', 60], ['4deff14832', 45], ['b1cff5d5c4', 30], ['7fe69e4e0e', 20], ['df8a631ecc', 15], ['104a7e4ee3', 10]].map(([id, seconds]) => [seconds + ' seconds', id, () => true, { seconds }]),
  advantage: [
    ['Trade Pieces', '77990130c6', (x) => VAL[x.f.capture] === VAL[x.f.piece] && guards({ pos: x.pos, side: -x.side }, x.to) > 0],
    ['Passed Pawn', 'ae097ca312', passed],
    ['New Queen', '5cf03e0d07', (x) => x.f.promotion === Q],
    ['Fork and Win', '5e0798a7fd', (x) => x.f.forks.length >= 2],
    ['Pin and Win', '9278a49af2', (x) => !!x.f.pin],
    ['Check and Win', '6ab07f1d93', (x) => x.f.check && !!x.f.skewer],
  ],
  blunders: [
    ['Mate Threat', '064ddbe8ea', (x) => Coach.threat(x.pos).facts.mate],
    ['Queen in Danger', '68dd140527', threatened(Q)],
    ['Rook in Danger', '6256ce1fae', threatened(R)],
    ['Bishop in Danger', '097cd55fcc', threatened(B)],
    ['Knight in Danger', '7471210314', threatened(N)],
    ['Check Threat', '571567328e', (x) => { const t = Coach.threat(x.pos).facts; return t.check && !t.mate; }],
  ],
  intuition: [
    ['Knight or Rook?', '3fd127a702', pieces(N, R)],
    ['Knight or Bishop?', 'f23053e5a8', pieces(N, B)],
    ['Rook or Queen?', 'baec0de9ee', pieces(R, Q)],
    ['Pawn or Queen?', '3406ebacd0', pieces(P, Q)],
    ['Bishop or Rook?', '626dd40dc3', pieces(B, R)],
    ['Pawn or Knight?', '9d5451424d', pieces(P, N)],
  ],
  retry: [['916a18e491', N], ['071aac46d1', K], ['3bf43c5fa9', Q], ['e366c2aefa', R], ['bf445b15f2', P], ['8fcf0fd88a', N]].map(([id, kind]) => [null, id, slip(kind)]),
  patterns: [
    ['Back-Rank Mate', '64a0d7637c', pattern((w, x) => w.kr === (x.side > 0 ? 7 : 0) && w.row === w.kr && !w.beside && w.own.filter(([, dr]) => dr === (x.side > 0 ? -1 : 1)).length >= 2)],
    ['Smothered Mate', 'm156b1dc4170', pattern((w, x) => x.f.piece === N && w.own.length === w.near.length)],
    ['Ladder Mate', 'a4f87230ef', pattern((w) => w.row === w.kr && !w.beside && (w.kr === 0 || w.kr === 7) && w.heavy.some(([s]) => Math.abs((s >> 3) - w.kr) === 1))],
    ['Queen and Bishop', 'e916c5f07c', pattern((w, x) => x.f.piece === Q && w.beside && w.helpers.length === 1 && w.helpers[0] === B)],
    ['Epaulette Mate', '95399b3e07', pattern((w, x) => x.f.piece === Q && w.near.filter(([df, dr, p]) => dr === 0 && p === -x.side * R).length === 2)],
    ['Double Check', 'm1681edd36f2', pattern((w) => w.checks === 2)],
  ],
  review: ['3483afec1f', '9a33a349e1', '5677284a8a', '3b53f2cc0f', 'e926eee43e', 'b43c6676cc'].map((id) => ['Move ' + move(item(id)), id, (x) => !!findMove(x.pos, x.it.played)]),
};
const modules = {}, seen = new Set();
for (const [mod, list] of Object.entries(MODULES)) {
  modules[mod] = list.map(([name, id, proof, more]) => {
    const it = item(id), x = look(it), say = mod + ' "' + (name || it.played) + '" (' + id + '): ';
    if (!it.answers.every((u) => findMove(x.pos, u))) throw new Error(say + 'an answer is not a legal move');
    if (!proof(x)) throw new Error(say + 'the position does not show what its name says');
    if (seen.has(it.fen)) throw new Error(say + 'the position is used twice');
    seen.add(it.fen);
    // the engine, thinking as briefly as it does on the page, must agree with the stored answer
    // (an opening's book moves are close to one another, so there the book decides)
    if (mod !== 'openings') { const best = uciOf(E.search(x.pos, { depth: 6, timeMs: 400 }).move); if (!it.answers.includes(best)) throw new Error(say + 'the engine prefers ' + best); }
    if (it.mate && x.pos.legalMoves().filter((m) => { x.pos.make(m); const ok = x.pos.inCheck() && !x.pos.legalMoves().length; x.pos.unmake(); return ok; }).length !== 1) throw new Error(say + 'more than one move mates');
    const o = { id: it.id, fen: it.fen, last: it.last, answers: it.answers };
    if (name) o.name = name;
    for (const k of ['note', 'threat', 'played', 'options', 'mate']) if (it[k] !== undefined) o[k] = it[k];
    return Object.assign(o, more);
  });
  if (modules[mod].length !== 6) throw new Error(mod + ' has ' + modules[mod].length + ' exercises, not six');
}
// ---------------------------------------------------------------- themes
// every position the game ships with a single stored answer, as { fen, pre, line }, but none that a
// training module above already shows
const used = new Set(Object.values(modules).flat().map((o) => o.id));
const pool = [];
for (const p of puzzles) if (!/^mateIn/.test(p.themes[0]) && !used.has(p.id)) pool.push({ id: p.id, fen: p.fen, pre: p.moves[0], line: p.moves.slice(1), themes: p.themes });
for (const k of ['tactics', 'advantage', 'patterns', 'resource']) for (const it of T.items[k]) if (it.answers.length === 1 && !it.mate && !used.has(it.id)) pool.push({ id: it.id, fen: it.fen, pre: null, line: [it.answers[0]], themes: [], last: it.last });

function themed(test, n, need) {
  const out = [];
  for (const c of pool) {
    if (out.length >= n) break;
    if (need && !c.themes.includes(need)) continue;
    const pos = posAfter(c.fen, c.pre ? [c.pre] : []);
    const m = findMove(pos, c.line[0]);
    if (!m) continue;
    const f = Coach.facts(pos, m);
    if (f.mate || !test(f, pos, c)) continue;
    const r = ranked(pos, 150);
    if (r[0].u !== c.line[0] || (r[1] && r[0].s - r[1].s < 150)) continue;   // one clear answer
    if (out.some((o) => o.fen === c.fen)) continue;
    out.push({ id: c.id, fen: c.fen, pre: c.pre, last: c.last || c.pre, line: c.line.slice(0, 3) });
  }
  return out;
}
// A deflection: a check drives a guard away (here the king), and the next move takes or mates on
// the square it was guarding. Taken from the game's proved mates in two and three, whose first move
// is the only one that mates in time.
function deflections() {
  const out = [];
  for (const p of puzzles) {
    const line = p.moves.slice(1);
    if (!/^mateIn[23]$/.test(p.themes[0]) || line.length < 3) continue;
    const p0 = posAfter(p.fen, [p.moves[0]]), m1 = findMove(p0, line[0]);
    const f1 = Coach.facts(p0, m1);
    if (!f1.check || f1.capture) continue;
    const p2 = posAfter(p.fen, p.moves.slice(0, 3)), f3 = Coach.facts(p2, findMove(p2, line[2]));
    if (!(f3.capture || f3.mate)) continue;
    const guard = line[1].slice(0, 2), moved = line[1].slice(2, 4), target = line[2].slice(2, 4);
    const guards = (pos) => Coach.attackers(pos, E.parseSq(target), -p0.side).map((a) => E.sqName(a.sq));
    if (!guards(p0).includes(guard) || moved === target || guards(p2).includes(moved)) continue;
    out.push({ id: p.id, fen: p.fen, pre: p.moves[0], last: p.moves[0], line });
  }
  return out.slice(0, 3);
}
const themes = {
  fork: themed((f) => f.forks.length >= 2 && !f.capture, 3),
  pin: themed((f) => !!f.pin, 3),
  skewer: themed((f) => !!f.skewer, 3),
  discovered: themed((f) => f.discovered.length > 0, 3),
  free: themed((f, pos) => f.capture >= 2 && !f.forks.length && !f.pin && !f.skewer && !f.discovered.length, 3, 'hangingPiece'),
  deflect: deflections(),
};

// Tactics is the page's six puzzle themes, one position of each (the page takes them from themes, at this place)
modules.tactics = Object.keys(themes).map((k) => ({ theme: k, at: 1 }));
for (const t of modules.tactics) if (!themes[t.theme][t.at]) throw new Error('no position ' + t.at + ' for ' + t.theme);
for (const k of Object.keys(themes)) for (const t of themes[k]) if (seen.has(t.fen)) throw new Error(k + ' and a module share ' + t.id);
// the 360° Trainer is a mixed round: one position from six different skills, [module, its place there]
const round = [['openings', 1], ['tactics', 1], ['defences', 1], ['endgame', 1], ['blunders', 1], ['patterns', 1]];

const out = { note: 'Made by tools/pick-play.js from packages/content; every position is proved with the game engine.', mate: pickedMates.map(({ kind, ...m }) => m), themes, modules, round };
for (const k of Object.keys(themes)) console.log(k, themes[k].length);
console.log('mates', out.mate.length);
for (const k of Object.keys(modules)) console.log(k, modules[k].map((o) => o.name || o.theme || o.played).join(' | '));
fs.writeFileSync(path.join(__dirname, '..', 'play.json'), JSON.stringify(out, null, 1) + '\n');
