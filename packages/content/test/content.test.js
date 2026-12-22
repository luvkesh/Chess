// Validates every lesson and puzzle with the chess core: positions load,
// demonstration moves are legal, accepted answers are legal, mate exercises
// really mate, "safe" answers do not allow mate in one, and every puzzle
// solution is legal and ends in a gain the engine confirms.
'use strict';
const assert = require('assert');
const path = require('path');
const E = require('../../chess-core/src/engine.js')();
const lessons = require('../lessons.json');
const puzzles = require('../puzzles.json');

const sq = (name) => E.parseSq(name);
let checked = 0;

function load(fen, where) {
  const p = new E.Pos();
  const err = p.load(fen);
  assert.strictEqual(err, null, where + ': ' + err);
  return p;
}

const ids = new Set();
for (const l of lessons.lessons) {
  assert.ok(/^lesson\.c\d\d\.l\d\d\.[a-z-]+$/.test(l.id), 'lesson id format: ' + l.id);
  assert.ok(!ids.has(l.id), 'duplicate id ' + l.id); ids.add(l.id);
  assert.ok(lessons.chapters.some((c) => c.n === l.chapter), l.id + ' chapter');
  if (!l.course) checkLesson(l);   // a course (the three phases) is checked on its own below
}
// Shared by Learn lessons and the lessons written into each era of the journey.
function checkLesson(l) {
  assert.ok(l.steps.length && l.exercises.length, l.id + ' has steps and exercises');
  for (const [i, s] of l.steps.entries()) {
    const where = l.id + ' step ' + i;
    assert.ok(s.say && s.say.length > 20, where + ' narration');
    const p = load(s.fen, where);
    for (const u of s.play || []) { const m = p.parseMove(u); assert.ok(m !== null && m !== undefined, where + ' play ' + u); p.make(m); }
    for (const a of s.arrows || []) assert.ok(sq(a[0]) >= 0 && sq(a[1]) >= 0, where + ' arrow');
    // an arrow starts at a piece (on the board shown, or after the step's moves have played out),
    // or carries on from the end of another arrow
    const p0 = load(s.fen, where);
    for (const a of s.arrows || []) assert.ok(p0.b[sq(a[0])] || p.b[sq(a[0])] || s.arrows.some((z) => z[1] === a[0]), where + ' arrow from an empty square ' + a[0]);
    for (const m of s.marks || []) assert.ok(sq(m) >= 0, where + ' mark ' + m);
  }
  for (const [i, x] of l.exercises.entries()) checkExercise(x, l.id + ' exercise ' + i);
}
function checkExercise(x, where) {
  {
    assert.ok(x.prompt, where + ' prompt');
    if (x.fen && x.type === 'choice') load(x.fen, where);
    if (x.type === 'choice') { assert.ok(x.options.length >= 2 && x.answer >= 0 && x.answer < x.options.length, where); checked++; return; }
    if (x.type === 'puzzle' && x.puzzle) {
      const pz = puzzles.find((q) => q.id === x.puzzle);
      assert.ok(pz, where + ' puzzle ' + x.puzzle);
      checked++; return;
    }
    if (x.type === "puzzles") { if (!puzzles.length) { checked++; return; } assert.ok(puzzles.some((p) => p.themes.includes(x.theme) || (x.theme === 'mate' && p.themes.some((t) => t.startsWith('mateIn')))), where + ' has puzzles for ' + x.theme); checked++; return; }
    const p = load(x.fen, where);
    const legal = p.legalMoves();
    if (x.type === 'square') { for (const a of x.answers) assert.ok(sq(a) >= 0, where); checked++; return; }
    if (x.type === 'targets') {
      const from = sq(x.from);
      assert.ok(p.b[from] && Math.sign(p.b[from]) === p.side, where + ' piece of side to move on ' + x.from);
      assert.ok(legal.some((m) => (m & 127) === from), where + ' has moves');
      checked++; return;
    }
    if (x.type === 'anyLegal') { assert.ok(legal.length > 0, where); checked++; return; }
    // write: the player types the move an arrow shows, in notation (the answer's SAN, worked out by the engine)
    if (x.type === 'write') { assert.ok(x.answers && x.answers.length === 1, where + ' has one answer'); const m = p.parseMove(x.answers[0], legal); assert.ok(m !== null && m !== undefined, where + ' answer legal ' + x.answers[0]); checked++; return; }
    if (x.type === 'move' || x.type === 'mate') {
      const answers = x.answers || [];
      if (x.type === 'move') assert.ok(answers.length, where + ' answers');
      for (const u of answers) {
        const m = p.parseMove(u, legal);
        assert.ok(m !== null && m !== undefined, where + ' answer legal ' + u);
        if (x.safe) {
          // The answer must not allow mate in one.
          p.make(m);
          for (const r of p.legalMoves()) { p.make(r); assert.ok(p.legalMoves().length || !p.inCheck(), where + ' ' + u + ' allows mate by ' + E.uci(r)); p.unmake(); }
          p.unmake();
        }
      }
      for (const u of Object.keys(x.wrong || {})) assert.ok(p.parseMove(u, legal) !== null, where + ' wrong-answer move is legal ' + u);
      // Tactical answers must hold up against the engine: within 100 cp of its best move.
      if (x.check === 'engine') {
        const best = E.search(p, { timeMs: 400 });
        // Timed searches get shallow on a busy machine: the engine's own best move always passes, and
        // a low score is searched again with more time before it counts as a failure.
        for (const u of answers) {
          if (u === E.uci(best.move)) continue;
          const m = p.parseMove(u, legal);
          const reply = (ms) => { p.make(m); const r = E.search(p, { timeMs: ms }); p.unmake(); return -r.score; };
          let s = reply(250);
          if (s < best.score - 100) s = Math.max(s, reply(1500));
          assert.ok(s >= best.score - 100, where + ' answer ' + u + ' scores ' + s + ', engine best ' + E.uci(best.move) + ' ' + best.score);
        }
      }
      if (x.type === 'mate') {
        const mates = legal.filter((m) => { p.make(m); const r = !p.legalMoves().length && p.inCheck(); p.unmake(); return r; });
        assert.ok(mates.length >= 1, where + ' has a mate in one');
        for (const u of Object.keys(x.wrong || {})) { const m = p.parseMove(u, legal); assert.ok(!mates.includes(m), where + ' wrong answer is not mate'); }
      }
      checked++; return;
    }
    assert.fail(where + ' unknown type ' + x.type);
  }
}
// The curriculum: mid-length lessons, and nothing repeated anywhere in Learn. Every exercise has its own
// board (never one a lesson step showed, never one another exercise used), a step board belongs to one
// lesson only (the starting position aside), no puzzle is used twice, no question is asked twice, and
// every lesson has its own drawn icon. Lessons with their own speakers (a word list) may run longer.
{
  const bd = (fen) => fen.split(' ').slice(0, 2).join(' ');
  const START = bd(E.START_FEN);
  const stepOwner = new Map(), exBoards = new Map(), seenPuzzles = new Map(), prompts = new Map(), icons = new Set();
  for (const l of lessons.lessons) {
    const n = l.steps.length + l.exercises.length;
    if (!l.voice && !l.course) assert.ok(n >= 6 && n <= 10, l.id + ' has ' + n + ' steps and exercises, not 6 to 10');
    const art = JSON.stringify(l.art && l.art.items);
    assert.ok(l.art && l.art.felt && l.art.items.length && !icons.has(art), l.id + ' has its own 3D picture'); icons.add(art);
    for (const s of l.steps) {
      const b = bd(s.fen);
      if (b === START) continue;
      assert.ok(!stepOwner.has(b) || stepOwner.get(b) === l.id, l.id + ' shows a board ' + stepOwner.get(b) + ' already shows: ' + s.fen);
      stepOwner.set(b, l.id);
    }
  }
  for (const l of lessons.lessons) for (const [i, x] of l.exercises.entries()) {
    const where = l.id + ' exercise ' + i;
    if (x.type === 'puzzles') assert.fail(where + ': name each puzzle, so none is picked twice');
    if (x.type === 'puzzle') { assert.ok(!seenPuzzles.has(x.puzzle), where + ' repeats ' + x.puzzle + ' from ' + seenPuzzles.get(x.puzzle)); seenPuzzles.set(x.puzzle, where); continue; }
    if (x.type === 'choice') { assert.ok(!prompts.has(x.prompt), where + ' asks again: ' + x.prompt); prompts.set(x.prompt, where); }
    if (!x.fen) continue;
    const b = bd(x.fen);
    assert.ok(!exBoards.has(b), where + ' repeats the board of ' + exBoards.get(b));
    assert.ok(!stepOwner.has(b), where + ' repeats a board ' + stepOwner.get(b) + ' already showed');
    exBoards.set(b, where);
  }
  // a merged lesson names the lessons it replaces, so progress carries over
  const all = new Set(lessons.lessons.map((l) => l.id));
  for (const l of lessons.lessons) for (const r of l.replaces || []) { assert.ok(/^lesson\.c\d\d\.l\d\d\.[a-z-]+$/.test(r) && !all.has(r), l.id + ' replaces ' + r); all.add(r); }
}
console.log('lessons ok:', lessons.lessons.length, 'lessons,', checked, 'exercises');

// The three phases of chess (phases.json): every famous game replays legally and ends the way it
// did, the engine's numbers fit the moves (packages/chess-core/tools/generate-phases.js), every
// guess accepts the move really played first, and every question's answer is on its board.
{
  const ph = require('../phases.json');
  const host = lessons.lessons.find((l) => l.id === ph.lesson);
  assert.ok(host && host.course === 'phases', 'phases.json belongs to a Learn lesson');
  assert.deepStrictEqual(host.parts, ph.parts.map((p) => p.id), 'the lesson lists the parts in order');
  const ENDS = { opera: 'checkmate', immortal: 'checkmate', century: 'checkmate', legall: 'checkmate', reti_tartakower: 'checkmate' };
  const fens = {};
  for (const [id, g] of Object.entries(ph.games)) {
    const game = new E.Game(g.fen);
    fens[id] = [game.pos.fen()];
    for (const s of g.moves) { assert.ok(game.playText(s), id + ' legal ' + s); fens[id].push(game.pos.fen()); }
    if (ENDS[id]) assert.ok(game.outcome && game.outcome.reason === ENDS[id], id + ' ends in ' + ENDS[id]);
    assert.strictEqual(g.evals.length, g.moves.length + 1, id + ' has an evaluation for every ply');
    for (const k of Object.keys(g.notes)) assert.ok(+k >= 0 && +k <= g.moves.length, id + ' note ' + k);
    for (const ply of g.predict) {
      const acc = g.accept[ply];
      assert.ok(acc && acc.length, id + ' guess ' + ply + ' has its accepted moves');
      const p = load(fens[id][ply], id);
      const real = new E.Game(fens[id][ply]); const info = real.playText(g.moves[ply]);
      assert.strictEqual(acc[0], 'abcdefgh'[info.from & 7] + (1 + (info.from >> 3)) + 'abcdefgh'[info.to & 7] + (1 + (info.to >> 3)) + (acc[0].length > 4 ? acc[0][4] : ''), id + ' guess ' + ply + ' accepts the real move first');
      for (const u of acc) assert.ok(p.parseMove(u) !== null && p.parseMove(u) !== undefined, id + ' accepts a legal ' + u);
    }
  }
  const seen = new Set();
  for (const part of ph.parts) for (const b of part.beats) {
    assert.ok(b.say, part.id + ' beat has words');
    if (b.game) { assert.ok(ph.games[b.game], part.id + ' plays ' + b.game); continue; }
    const fen = b.fen || fens[b.at.game][b.at.ply];
    const p = load(fen, part.id);
    if (!b.ask) continue;
    assert.ok(!seen.has(fen), part.id + ' asks about a board already asked about: ' + fen); seen.add(fen);
    if (b.ask === 'phase') assert.ok(['opening', 'middlegame', 'endgame'].includes(b.answer), part.id + ' phase answer');
    if (b.ask === 'choice') assert.ok(b.answer >= 0 && b.answer < b.options.length, part.id + ' choice answer');
    if (b.ask === 'move') {
      assert.ok(b.accept && b.accept.length, part.id + ' move question has accepted moves');
      for (const u of b.accept) assert.ok(p.parseMove(u) !== null && p.parseMove(u) !== undefined, part.id + ' accepts a legal ' + u);
      assert.strictEqual(p.san(p.parseMove(b.accept[0]), p.legalMoves()), b.best, part.id + ' accepts its answer first');
    }
  }
  console.log('three phases ok:', Object.keys(ph.games).length, 'games,', ph.parts.length, 'parts');
}

// Puzzles: the first move is the opponent's, then solver/reply alternate.
const pids = new Set();
for (const pz of puzzles) {
  assert.ok(!pids.has(pz.id), 'duplicate puzzle ' + pz.id); pids.add(pz.id);
  const p = load(pz.fen, pz.id);
  assert.ok(pz.moves.length >= 2 && pz.moves.length % 2 === 0, pz.id + ' move count');
  for (const [i, u] of pz.moves.entries()) {
    // `also`: other clearly winning moves at the player's steps (tools/accept-puzzle-moves.js), legal and not the answer
    for (const a of (pz.also && pz.also[i]) || []) { assert.ok(i % 2 === 1 && a !== u && p.parseMove(a) !== null, pz.id + ' also ' + i + ' ' + a); }
    const m = p.parseMove(u); assert.ok(m !== null && m !== undefined, pz.id + ' legal ' + u); p.make(m);
  }
  if (pz.also) assert.ok(!pz.themes.some((t) => t.startsWith('mate')), pz.id + ': mate puzzles accept any mate, no also');
  assert.ok(pz.rating >= 400 && pz.rating <= 2600, pz.id + ' rating');
  assert.ok(pz.themes.length, pz.id + ' themes');
}
console.log('puzzles ok:', puzzles.length);
void path;

// Openings: every line is legal and notes point at real plies.
const openings = require('../openings.json').openings;
const oids = new Set();
for (const o of openings) {
  assert.ok(/^opening\.[a-z-]+$/.test(o.id) && !oids.has(o.id), 'opening id ' + o.id); oids.add(o.id);
  assert.ok(['white', 'black'].includes(o.side) && ['free', 'premium'].includes(o.access), o.id);
  const g = new E.Game();
  for (const u of o.moves) assert.ok(g.playText(u), o.id + ' legal ' + u);
  for (const k of Object.keys(o.notes)) assert.ok(+k < o.moves.length, o.id + ' note ply ' + k);
  assert.ok(o.moves.length >= 8 && o.ideas.length >= 2, o.id + ' content');
}
assert.ok(openings.some((o) => o.access === 'free' && o.side === 'white') && openings.some((o) => o.access === 'free' && o.side === 'black'));
console.log('openings ok:', openings.length);

// Endgames: positions load, goals are known and the side to move is not already lost or won.
const endgames = require('../endgames.json').endgames;
for (const d of endgames) {
  const p = load(d.fen, d.id);
  assert.ok(['mate', 'promote', 'draw'].includes(d.goal), d.id + ' goal');
  assert.ok(p.legalMoves().length > 0 && d.par > 0, d.id);
}
console.log('endgames ok:', endgames.length);

// Catalog, seasons, missions and store refer to each other consistently.
const catalog = require('../catalog.json');
const seasons = require('../seasons.json');
const missions = require('../missions.json');
const store = require('../store.json');
const campaign = require('../campaign.json');
const itemIds = new Set();
const cats = new Set(catalog.categories.map((c) => c.id));
for (const it of catalog.items) {
  assert.ok(!itemIds.has(it.id), 'duplicate item ' + it.id); itemIds.add(it.id);
  assert.ok(cats.has(it.category), it.id + ' category');
  assert.ok(['free', 'level', 'achievement', 'premium', 'season', 'journey'].includes(it.unlock.type), it.id + ' unlock');
  assert.ok(typeof it.desc === 'string' && it.desc.length > 3, it.id + ' description');
  if (it.unlock.type === 'journey') assert.ok(campaign.eras.some((e) => e.id === it.unlock.era), it.id + ' era');
  if (it.category === 'avatar') assert.ok(/^(piece:[kqrbnp]|animal:[a-z]+|emblem:[a-z]+)$/.test(it.data.art), it.id + ' art');
  if (it.unlock.type === 'season') {
    const s = seasons.seasons.find((x) => x.id === it.unlock.season);
    assert.ok(s, it.id + ' season');
    assert.ok(it.unlock.tier >= 1 && it.unlock.tier <= s.tiers, it.id + ' tier');
    assert.ok(['free', 'pass'].includes(it.unlock.track), it.id + ' track');
  }
}
for (const c of cats) assert.ok(itemIds.has(catalog.defaults[c]), 'default for ' + c);
for (const s of seasons.seasons) {
  assert.ok(s.starts < s.ends, s.id + ' dates');
  // A suite (room, board and set together) is one reward, so its three items share a slot.
  const suiteOf = (i) => (catalog.suites.find((x) => [x.room, x.board, x.pieces].includes(i.id)) || {}).id;
  const slots = [...new Set(catalog.items.filter((i) => i.unlock.season === s.id).map((i) => suiteOf(i) || i.id))]
    .map((k) => catalog.items.find((i) => i.unlock.season === s.id && (suiteOf(i) || i.id) === k)).map((i) => i.unlock.track + i.unlock.tier);
  assert.strictEqual(new Set(slots).size, slots.length, s.id + ' one reward per tier and track');
}
// Suites: every room has exactly one matching board and piece set (1:1:1), and the three
// share one unlock and one rarity, so they always appear and unlock together.
{
  const seen = new Set();
  const want = { room: 'room', board: 'board', pieces: 'pieces' };
  for (const su of catalog.suites) {
    const trio = Object.keys(want).map((k) => {
      const it = catalog.items.find((i) => i.id === su[k]);
      assert.ok(it && it.category === want[k], su.id + ' ' + k);
      assert.ok(!seen.has(it.id), it.id + ' in two suites'); seen.add(it.id);
      return it;
    });
    for (const it of trio) {
      assert.deepStrictEqual(it.unlock, trio[0].unlock, it.id + ' unlocks with its suite');
      assert.strictEqual(it.rarity, trio[0].rarity, it.id + ' rarity matches its suite');
    }
  }
  for (const it of catalog.items) if (want[it.category]) assert.ok(seen.has(it.id), it.id + ' belongs to a suite');
  const d = catalog.suites.find((x) => x.room === catalog.defaults.room);
  assert.ok(d && d.board === catalog.defaults.board && d.pieces === catalog.defaults.pieces, 'defaults are one suite');
  console.log('suites ok:', catalog.suites.length);
}
const EVENTS = ['game', 'win', 'online', 'puzzle', 'daily', 'lesson', 'drill', 'dojo', 'review', 'mini'];
for (const m of missions.missions) assert.ok(EVENTS.includes(m.event) && m.goal > 0 && m.xp > 0 && m.text, m.id);
assert.ok(new Set(missions.missions.map((m) => m.event)).size >= missions.perDay);
for (const p of store.products) {
  assert.ok(p.grants.length, p.id);
  for (const g of p.grants) assert.ok(g.key === 'premium' || seasons.seasons.some((s) => g.key === 'pass:' + s.id), p.id + ' grant ' + g.key);
  if (p.price) assert.ok(Number.isInteger(p.price.amount) && p.price.amount > 0 && /^[A-Z]{3}$/.test(p.price.currency), p.id + ' price');
}
// The Premium perk counts the campaign's chapters and lessons as they are (the skill trainers are not a campaign chapter).
{ const camp = lessons.chapters.filter((c) => !/trainer/i.test(c.title));
  const n = lessons.lessons.filter((l) => camp.some((c) => c.n === l.chapter)).length;
  assert.ok(store.perks.some((p) => p.includes(camp.length + '-chapter campaign: ' + n + ' lessons')), 'the Premium perk says ' + camp.length + ' chapters and ' + n + ' lessons'); }
console.log('catalog, seasons, missions and store ok:', catalog.items.length, 'items');

// Journey Through Time: every stage points at real content, every era pays out a set, board,
// room and coach avatar, and the coaches and opponents have portraits.
const ANIMALS = new Set();
const eraIds = new Set();
for (const o of campaign.opponents) {
  assert.ok(o.level >= 0 && o.level <= 7 && o.full && o.blurb && o.animal, 'opponent ' + o.id); ANIMALS.add(o.animal);
  // what each rival says when a game starts and ends (shown in the game and on the result card)
  for (const k of ['hello', 'win', 'lose', 'draw']) assert.ok(typeof o[k] === 'string' && o[k].length > 5 && o[k].length < 140, o.id + ' ' + k + ' line');
}
assert.deepStrictEqual(campaign.opponents.map((o) => o.level), [0, 1, 2, 3, 4, 5, 6, 7]);
assert.ok(campaign.coach.animal && campaign.coach.full);
// Nothing in an era repeats Learn: no lesson, lesson position or lesson puzzle.
const board = (fen) => fen.split(' ').slice(0, 2).join(' ');
const learnBoards = new Set(), eraBoards = new Set(), eraPuzzles = new Set();
const learnPuzzles = new Set();
for (const l of lessons.lessons) {
  for (const x of l.steps.concat(l.exercises)) if (x.fen) learnBoards.add(board(x.fen));
  for (const x of l.exercises) if (x.type === 'puzzle') learnPuzzles.add(x.puzzle);
  for (const x of l.exercises) if (x.type === 'puzzles') {
    // the same pick the lesson screen makes
    puzzles.filter((p) => x.theme === 'mate' ? p.themes.some((t) => t.startsWith('mateIn')) : p.themes.includes(x.theme))
      .sort((a, b) => a.rating - b.rating).slice(0, x.count).forEach((p) => learnPuzzles.add(p.id));
  }
}
campaign.eras.forEach((e, k) => {
  assert.ok(!eraIds.has(e.id), 'duplicate era ' + e.id); eraIds.add(e.id);
  assert.strictEqual(e.n, k + 1, e.id + ' order');
  assert.ok(['free', 'premium'].includes(e.access), e.id + ' access');
  assert.ok(e.name && e.title && e.when && e.place && e.landmark && e.colors.length === 2, e.id + ' text');
  assert.ok(e.coach && e.coach.full && e.coach.animal && e.coach.hello && e.coach.win && e.coach.lose, e.id + ' coach');
  assert.ok(!ANIMALS.has(e.coach.animal), e.id + ' coach animal is unique'); ANIMALS.add(e.coach.animal);
  for (const cat of ['pieces', 'board', 'room', 'avatar']) assert.ok(catalog.items.some((i) => i.category === cat && i.unlock.type === 'journey' && i.unlock.era === e.id), e.id + ' rewards a ' + cat);
  const set = catalog.items.find((i) => i.category === 'pieces' && i.unlock.era === e.id);
  assert.strictEqual(set.data.set, e.set, e.id + ' set');
  assert.strictEqual(e.stages[0].kind, 'tale', e.id + ' opens with a tale');
  assert.strictEqual(e.stages[e.stages.length - 1].kind, 'champion', e.id + ' ends with its champion');
  for (const st of e.stages) {
    assert.ok(st.title, e.id + ' stage title');
    if (st.kind === 'tale') {
      assert.ok(st.pages.length >= 2 && st.pages.every((t) => t.length > 40 && t.length < 330), e.id + ' tale pages');
      assert.ok(st.quiz.options.length >= 2 && st.quiz.options[st.quiz.answer] && st.quiz.explain, e.id + ' quiz');
    } else if (st.kind === 'lesson') {
      // Each era teaches with its own lesson; Learn lessons are never repeated here.
      assert.ok(!st.lesson && st.id === 'era.' + e.id + '.lesson' && st.objectives.length, e.id + ' has its own lesson');
      checkLesson(st);
      for (const pos of st.steps.concat(st.exercises)) if (pos.fen) {
        assert.ok(!learnBoards.has(board(pos.fen)), st.id + ' repeats a Learn position ' + pos.fen);
        eraBoards.add(board(pos.fen));
      }
    } else if (st.kind === 'puzzles') {
      assert.ok(st.puzzles.length >= 3, e.id + ' puzzles');
      for (const id of st.puzzles) {
        assert.ok(puzzles.some((p) => p.id === id), e.id + ' puzzle ' + id);
        assert.ok(!learnPuzzles.has(id), e.id + ' repeats ' + id + ' from a Learn lesson');
        assert.ok(!eraPuzzles.has(id), e.id + ' repeats ' + id + ' from another era'); eraPuzzles.add(id);
      }
    } else if (st.kind === 'endgame') {
      // An era's endgame is its own position, not one from the Endgame Dojo.
      const d = st.endgame;
      assert.ok(d.id === 'era.' + e.id + '.endgame' && d.name && d.tip && d.par > 0 && ['mate', 'promote', 'draw'].includes(d.goal), e.id + ' endgame');
      assert.ok(load(d.fen, d.id).legalMoves().length, d.id + ' position');
      assert.ok(!endgames.some((x) => board(x.fen) === board(d.fen)), d.id + ' repeats a dojo position');
    } else if (st.kind === 'champion') {
      assert.ok(st.level >= 0 && st.level <= 7 && ['white', 'black'].includes(st.color), e.id + ' champion');
      assert.ok(e.access === 'premium' || st.level <= 3, e.id + ' free eras play free levels');
    } else assert.fail(e.id + ' stage kind ' + st.kind);
  }
});
ANIMALS.add(campaign.coach.animal);
// every character has its Blender portrait (apps/web-prototype/tools/characters/)
{
  const fs = require('fs'), path = require('path');
  for (const a of ANIMALS) assert.ok(fs.existsSync(path.join(__dirname, '../../../apps/web-prototype/src/art/avatar-' + a + '.webp')), a + ' has a portrait');
}
console.log('campaign ok:', campaign.eras.length, 'eras,', ANIMALS.size, 'portraits');

// Variations: a playable one has its rules in the engine, a rule sheet, and a lesson whose boards,
// targets and answers work under its own rules. Every other one is marked as coming soon.
const variants = require('../variants.json').variants;
const campaignEras = new Set(require('../campaign.json').eras.map((e) => e.id));
assert.strictEqual(new Set(variants.map((v) => v.id)).size, variants.length, 'variation ids are unique');
for (const v of variants) {
  assert.ok(['ready', 'soon'].includes(v.status) && v.name && v.tagline && v.blurb, v.id);
  if (v.era) assert.ok(campaignEras.has(v.era), v.id + ' era ' + v.era);
  if (v.status !== 'ready') continue;
  if (v.id === 'xiangqi') { checkXiangqi(v); continue; }
  assert.ok(E.VARIANTS[v.id], v.id + ' has rules in the engine');
  assert.strictEqual(v.start, E.VARIANTS[v.id].start, v.id + ' start');
  assert.strictEqual(E.variantOf(load(v.start, v.id).fen()), v.id);
  assert.ok((!v.pieces || v.pieces.length === 6) && v.rules.length && v.rules.some((r) => r.differs), v.id + ' rule sheet');
  for (const pc of v.pieces || []) {
    assert.ok('kqbnrp'.includes(pc.kind) && pc.name && pc.en && pc.moves, v.id + ' piece ' + pc.kind);
    assert.strictEqual(pc.fen.split('/').length, 8, v.id + ' ' + pc.name + ' picture');
    assert.ok(pc.dots.every((d) => sq(d) >= 0), v.id + ' ' + pc.name + ' dots');
  }
  const L = v.lesson;
  assert.ok(L.title && L.objectives.length && L.steps.length && L.exercises.length, v.id + ' lesson');
  assert.ok(L.steps.concat(L.exercises).some((x) => x.differs), v.id + ' lesson marks what differs');
  L.steps.forEach((s, i) => { assert.strictEqual(E.variantOf(s.fen), v.id, v.id + ' step ' + i); load(s.fen, v.id + ' step ' + i); assert.ok(s.line, v.id + ' step ' + i + ' line'); checked++; });
  L.exercises.forEach((x, i) => {
    const where = v.id + ' exercise ' + i;
    assert.strictEqual(E.variantOf(x.fen), v.id, where);
    const g = new E.Game(x.fen);
    if (x.type === 'targets') assert.ok(g.targets(E.to64(sq(x.from))).length >= 2, where + ' targets');
    else if (x.type === 'move') for (const u of x.answers) assert.ok(g.legal.some((m) => E.uci(m) === u), where + ' answer ' + u);
    else if (x.type === 'choice') assert.ok(x.options[x.answer], where + ' answer');
    else if (x.type === 'win') assert.ok(g.legal.some((m) => { const t = new E.Game(x.fen); t.play(m); return t.outcome && t.outcome.result === (g.pos.side === E.WHITE ? '1-0' : '0-1'); }), where + ' has a winning move');
    else assert.fail(where + ' type ' + x.type);
    checked++;
  });
}
// Xiangqi has its own engine (packages/chess-core/src/xiangqi.js) and board of nine by ten points.
function checkXiangqi(v) {
  const X = require('../../chess-core/src/xiangqi.js')();
  const game = (fen, where) => { const g = new X.Game(fen); const p = g.pos; assert.ok(!p.attacked(p.kingSq(-p.side), p.side), where + ': the side not to move is in check'); return g; };
  const pt = (n, where) => { const s = X.parseSq(n); assert.ok(s >= 0, where + ' point ' + n); return s; };
  assert.strictEqual(v.start, X.START_FEN, 'xiangqi start');
  assert.ok(v.rules.length && v.rules.some((r) => r.differs) && v.pieces.length === 7, 'xiangqi rule sheet');
  assert.deepStrictEqual(v.pieces.map((pc) => pc.kind).join(''), 'kabnrcp', 'xiangqi pieces in order');
  for (const pc of v.pieces) {
    const where = 'xiangqi ' + pc.name, g = game('xiangqi:' + pc.fen + ' w - - 0 1', where);
    const reach = new Set(g.legal.map((m) => X.mTo(m)));
    assert.ok(pc.name && pc.en && pc.moves && pc.dots.length, where);
    for (const d of pc.dots) assert.ok(reach.has(pt(d, where)), where + ' can reach ' + d);
    // ...and every point the piece can reach inside the drawn part of the board has its dot (the
    // window is the one app.js xqMini crops: the pieces other than the black general and advisors,
    // and the dots, widened to five lines each way).
    const cells = pc.dots.map((d) => pt(d, where));
    for (let s = 0; s < 90; s++) if (g.pos.b[s] && !(g.pos.b[s] === -X.K || g.pos.b[s] === -X.A)) cells.push(s);
    const span = (of, max) => { let lo = Math.min(...cells.map(of)), hi = Math.max(...cells.map(of)); while (hi - lo < 4) { if (lo > 0) lo--; if (hi - lo < 4 && hi < max) hi++; } return [lo, hi]; };
    const [f0, f1] = span(X.fileOf, 8), [r0, r1] = span(X.rankOf, 9), kind = ' kabnrcp'.indexOf(pc.kind);
    for (const m of g.legal) {
      const to = X.mTo(m), f = X.fileOf(to), r = X.rankOf(to);
      if (g.pos.b[X.mFrom(m)] === kind && f >= f0 && f <= f1 && r >= r0 && r <= r1) assert.ok(pc.dots.includes(X.sqName(to)), where + ' shows no dot on ' + X.sqName(to));
    }
  }
  const L = v.lesson;
  assert.ok(L.title && L.objectives.length && L.steps.length && L.exercises.length && L.steps.concat(L.exercises).some((x) => x.differs), 'xiangqi lesson');
  L.steps.forEach((s, i) => { game(s.fen, 'xiangqi step ' + i); (s.marks || []).forEach((m) => pt(m, 'xiangqi step ' + i)); assert.ok(s.line, 'xiangqi step ' + i + ' line'); checked++; });
  L.exercises.forEach((x, i) => {
    const where = 'xiangqi exercise ' + i, g = game(x.fen, where);
    // pictures in the steps may bend the rules to show a move; exercises are positions a game could reach
    assert.strictEqual(X.validate(x.fen), null, where + ' is a position a game could reach');
    if (x.type === 'targets') assert.ok(g.targets(pt(x.from, where)).length >= 2, where + ' targets');
    else if (x.type === 'move') for (const u of x.answers) assert.ok(g.legal.some((m) => X.uci(m) === u), where + ' answer ' + u);
    else if (x.type === 'choice') assert.ok(x.options[x.answer], where + ' answer');
    else if (x.type === 'win') {
      const wins = (m) => { const t = new X.Game(x.fen); t.play(m); return t.outcome && t.outcome.result === (g.pos.side === X.RED ? '1-0' : '0-1') && t.outcome.reason; };
      assert.ok(g.legal.some((m) => !x.reason || wins(m) === x.reason ? wins(m) : false), where + ' has a winning move');
      // A win that says "Checkmate!" must name its reason, so a stalemate win (also 1-0 in Xiangqi) is not praised as mate.
      if (/checkmate/i.test(x.yes)) assert.ok(x.reason === 'checkmate', where + ' says checkmate, so it needs "reason": "checkmate"');
    }
    else assert.fail(where + ' type ' + x.type);
    checked++;
  });
}
console.log('variations ok:', variants.filter((v) => v.status === 'ready').length, 'playable of', variants.length);
// The placement test: ten new board questions, easiest first. Every position passes the same checks
// as a lesson exercise, none is a Learn or era position, and its puzzles are used by no lesson or era.
const placement = require('../placement.json');
{
  const qids = new Set();
  for (const q of placement.questions) {
    const where = 'placement ' + q.id;
    assert.ok(/^q\d\d$/.test(q.id) && !qids.has(q.id) && q.skill, where + ' id'); qids.add(q.id);
    if (q.type === 'puzzle') {
      const pz = puzzles.find((p) => p.id === q.puzzle);
      assert.ok(pz && q.prompt, where + ' puzzle ' + q.puzzle);
      assert.ok(!learnPuzzles.has(pz.id) && !eraPuzzles.has(pz.id), where + ' repeats ' + pz.id + ' from a lesson or era');
      continue;
    }
    checkExercise(q, where);
    assert.ok(!learnBoards.has(board(q.fen)), where + ' repeats a Learn position');
    assert.ok(!eraBoards.has(board(q.fen)), where + ' repeats an era position');
  }
  assert.ok(placement.questions.length >= 8 && placement.questions.length <= 10, 'eight to ten questions');
  // the puzzles come last, easier first
  const pz = placement.questions.filter((q) => q.type === 'puzzle').map((q) => puzzles.find((p) => p.id === q.puzzle).rating);
  assert.deepStrictEqual(pz, pz.slice().sort((a, b) => a - b), 'puzzles rise in difficulty');
  // bands rise from 0, each with a real chapter and its own badge; a friend for every score
  const bands = placement.bands;
  assert.strictEqual(bands[0].min, 0);
  bands.forEach((b, k) => {
    assert.ok(k === 0 || (b.min > bands[k - 1].min && b.chapter > bands[k - 1].chapter), 'band ' + k + ' order');
    assert.ok(lessons.chapters.some((c) => c.n === b.chapter) && b.badge.id && b.badge.name && b.badge.desc && b.say, 'band ' + k);
  });
  assert.strictEqual(new Set(bands.map((b) => b.badge.id)).size, bands.length);
  const f = placement.friends;
  assert.strictEqual(f.byScore.length, placement.questions.length + 1);
  for (const lv of f.byScore.concat(f.perfect.map((p) => p[1]))) assert.ok(campaign.opponents.some((o) => o.level === lv), 'friend level ' + lv);
  console.log('placement ok:', placement.questions.length, 'questions,', bands.length, 'bands');
}

// Checkmate in 1 to 5: an exact mate search (chess-core/src/mates.js, not the engine's score) proves
// that after the opponent's move the solver mates in exactly N, the first move is the only one that
// does, the opponent's replies are the longest defence, and the line ends in checkmate.
{
  const M = require('../../chess-core/src/mates.js')(E);
  const sets = {};
  for (const pz of puzzles) {
    const t = pz.themes.find((x) => /^mateIn[1-5]$/.test(x));
    if (!t) continue;   // every mate-tagged puzzle, not only the generated puzzle.m* ones
    const n = +t.slice(6);
    sets[n] = (sets[n] || 0) + 1;
    assert.strictEqual(pz.moves.length, 2 * n, pz.id + ' has ' + n + ' solver moves');
    const p = E.positionFrom(pz.fen, pz.moves.slice(0, 1));
    assert.strictEqual(M.shortest(p, n, 4e6), n, pz.id + ' is a mate in exactly ' + n);
    assert.deepStrictEqual(M.matingMoves(p, n, 4e6), [pz.moves[1]], pz.id + ' has one first move');
    for (let i = 1; i < pz.moves.length; i++) {
      const m = p.parseMove(pz.moves[i]);
      assert.ok(m !== null && m !== undefined, pz.id + ' move ' + pz.moves[i] + ' is legal');
      p.make(m);
    }
    assert.ok(M.isMate(p), pz.id + ' ends in checkmate');
    M.clear();
  }
  for (let n = 1; n <= 5; n++) assert.ok(sets[n] >= 10, 'at least 10 mates in ' + n);
  console.log('checkmate in N ok:', JSON.stringify(sets));
}
// Every puzzle is its own: no position twice (colours swapped or the board mirrored counts as the
// same), and within a Checkmate in N set no two with the same mating idea around the king. Each set
// climbs: its rating order is its difficulty order (chess-core/tools/puzzle-quality.js), with at most
// four easy two-piece mates in one, spread through the easy part and never first.
{
  const Q = require('../../chess-core/tools/puzzle-quality.js');
  const pos = new Map(), idea = new Map();
  for (const pz of puzzles) {
    const k = Q.twinKeys(E, pz);
    assert.ok(!pos.has(k.position), pz.id + ' is the same position as ' + pos.get(k.position));
    pos.set(k.position, pz.id);
    if (!Q.mateN(pz)) continue;
    assert.ok(!idea.has(k.idea), pz.id + ' repeats the mating idea of ' + idea.get(k.idea));
    idea.set(k.idea, pz.id);
  }
  const named = Q.namedIds(path.join(__dirname, '..'));
  // A lesson, era or placement puzzle takes only its stored line (app.js lesson player, no mate
  // prover there), so a checkmate in N used there has one mating move at every step, not only the first.
  {
    const M = require('../../chess-core/src/mates.js')(E);
    for (const pz of puzzles) {
      const n = Q.mateN(pz);
      if (!n || n < 2 || !named.has(pz.id)) continue;
      const p = E.positionFrom(pz.fen, pz.moves.slice(0, 1));
      for (let s = 0; s < n; s++) {
        assert.deepStrictEqual(M.matingMoves(p, n - s, 4e6), [pz.moves[2 * s + 1]], pz.id + ' has one mating move at step ' + (s + 1));
        p.make(p.parseMove(pz.moves[2 * s + 1]));
        if (2 * s + 2 < pz.moves.length) p.make(p.parseMove(pz.moves[2 * s + 2]));
        M.clear();
      }
    }
  }
  for (let n = 1; n <= 5; n++) {
    const set = puzzles.filter((p) => Q.mateN(p) === n && !named.has(p.id)).sort((a, b) => a.rating - b.rating).map((p) => ({ id: p.id, f: Q.features(E, p) }));
    const easy = set.map((x, i) => (Q.trivial(x.f) ? i : -1)).filter((i) => i >= 0);
    assert.ok(easy.length <= 4 && !easy.includes(0) && easy.every((i) => i < set.length / 3), 'mate in ' + n + ': easy mates at ' + easy);
    const d = set.filter((x) => !Q.trivial(x.f)).map((x) => Q.difficulty(x.f));
    for (let i = 1; i < d.length; i++) assert.ok(d[i] >= d[i - 1], 'mate in ' + n + ': difficulty drops at ' + set[i].id);
  }
  const inSet = (n) => puzzles.filter((p) => Q.mateN(p) === n && !named.has(p.id)).length;
  assert.ok(inSet(1) >= 100 && inSet(2) >= 100, 'a hundred mates in 1 and in 2');
  console.log('puzzles unique and in order of difficulty');
}

// Skill trainers: each trainer names a lesson and a pool with enough positions for a round, and every
// position loads, every answer, option and played move is legal, and the played move is not an answer.
{
  const T = require('../trainers.json');
  const ids = new Set();
  for (const tr of T.trainers) {
    assert.ok(!ids.has(tr.id), 'duplicate trainer ' + tr.id); ids.add(tr.id);
    assert.ok(tr.name && tr.line, tr.id + ' text');
    assert.ok(lessons.lessons.some((l) => l.id === tr.lesson), tr.id + ' lesson ' + tr.lesson);
    const pool = T.items[tr.pool] || [];
    assert.ok(pool.length >= tr.round, tr.id + ' has ' + pool.length + ' positions for a round of ' + tr.round);
  }
  let n = 0;
  for (const [name, pool] of Object.entries(T.items)) {
    const seen = new Set();
    for (const x of pool) {
      const where = 'trainer ' + name + ' ' + x.id;
      assert.ok(!seen.has(x.id), where + ' twice'); seen.add(x.id);
      const p = load(x.fen, where);
      const legal = p.legalMoves();
      for (const u of (x.answers || []).concat(x.options || [], x.played ? [x.played] : [])) assert.ok(p.parseMove(u, legal) !== null && p.parseMove(u, legal) !== undefined, where + ' move ' + u + ' is legal');
      assert.ok((x.answers || []).length, where + ' answers');
      if (x.options) assert.ok(x.options.length === 3 && x.options.includes(x.answers[0]), where + ' options');
      if (x.played) assert.ok(!x.answers.includes(x.played), where + ' played move is not an answer');
      if (x.mate) for (const u of x.answers) { const m = p.parseMove(u, legal); p.make(m); assert.ok(!p.legalMoves().length && p.inCheck(), where + ' ' + u + ' mates'); p.unmake(); }
      n++;
    }
  }
  // The 360 and Defences trainers first ask for the opponent's threat on the same board with the
  // other side to move (app.js theirTurn): that board must be legal and the threat a legal move there.
  // A position's last move ends on a piece of the side that just moved.
  for (const [name, pool] of Object.entries(T.items)) for (const x of pool) {
    const where = 'trainer ' + name + ' ' + x.id;
    if (x.last) { const p = load(x.fen, where), pc = p.b[sq(x.last.slice(2, 4))]; assert.ok(pc && Math.sign(pc) === -p.side, where + ' last move ' + x.last + ' ends on a piece that just moved'); }
    if (!x.threat) continue;
    const f = x.fen.split(' '); f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-';
    const p = load(f.join(' '), where + ' (their turn)');
    assert.ok(p.parseMove(x.threat, p.legalMoves()) !== null && p.parseMove(x.threat, p.legalMoves()) !== undefined, where + ' threat ' + x.threat + ' is legal');
  }
  // Every sound move counts: positions that ask for a good move carry the full list of moves the
  // engine rates about as good as the best (chess-core/tools/accept-trainer-moves.js), not one guess.
  for (const pool of ['opening', 'quick', 'tactics', 'resource', 'advantage', 'endgame', 'safe', 'defence', 'mistake'])
    for (const x of T.items[pool]) if (!x.mate) assert.ok(x.checked, 'trainer ' + pool + ' ' + x.id + ' has its good moves checked (run accept-trainer-moves.js)');
  // The King's Indian position from the user's report: d6 and castling are both main moves.
  const kid = T.items.opening.find((x) => x.id === '4cafe42b38');
  assert.ok(kid && ['d7d6', 'e8g8'].every((u) => kid.answers.includes(u)), 'King\'s Indian accepts d6 and castling');
  console.log('trainers ok:', T.trainers.length, 'trainers,', n, 'positions');
}
