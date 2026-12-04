#!/usr/bin/env node
// A second winning move counts. Tactic puzzles (every puzzle that is not a checkmate puzzle) stored
// one answer per step, so a player who found another move that also wins clearly was told
// "not the strongest move". This tool scores every legal move at each of the player's steps and
// stores, under `also`, the other moves that still leave the player clearly winning (at least
// MIN centipawns after a longer think). The app accepts them: "Good move, that works too", names
// the stored move, and counts the puzzle solved. Checkmate puzzles already accept any mate.
//   node tools/accept-puzzle-moves.js [part/of]          writes JSON lines to stdout
//   node tools/accept-puzzle-moves.js --merge file...    updates packages/content/puzzles.json
'use strict';
const fs = require('fs');
const path = require('path');
const E = require('../src/engine.js')();
const C = require('../src/coach.js')(E);

const FILE = path.join(__dirname, '../../content/puzzles.json');
const THINK = Number(process.env.THINK || 1500);
const MIN = 250;
const isMate = (p) => (p.themes || []).some((t) => /^mate/.test(t));

function scoreStep(pos) {
  const one = (m, ms) => {
    pos.make(m);
    let s;
    if (!pos.legalMoves().length) s = pos.inCheck() ? E.MATE : 0;
    else s = -E.search(pos, { timeMs: ms, quiesce: true }).score;
    pos.unmake();
    return { u: E.uci(m), m, cp: C.toCp(s) };
  };
  const quick = pos.legalMoves().map((m) => one(m, 120));
  return quick.map((q) => (q.cp >= MIN - 100 ? one(q.m, THINK) : q));
}

if (process.argv[2] === '--merge') {
  const text = fs.readFileSync(FILE, 'utf8');
  const D = JSON.parse(text);
  const arr = D.puzzles || D;
  let n = 0;
  for (const f of process.argv.slice(3)) {
    for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      const r = JSON.parse(line);
      const p = arr.find((x) => x.id === r.id);
      if (!p) continue;
      if (Object.keys(r.also).length) { p.also = r.also; n++; } else delete p.also;
    }
  }
  fs.writeFileSync(FILE, JSON.stringify(D, null, 1) + '\n');
  console.error('puzzles with a second winning move:', n);
} else {
  const [part, of] = (process.argv[2] || '0/1').split('/').map(Number);
  const D = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  const list = (D.puzzles || D).filter((p) => !isMate(p)).filter((_, i) => i % of === part);
  for (const p of list) {
    const g = new E.Game(p.fen);
    g.playText(p.moves[0]);
    const also = {};
    for (let i = 1; i < p.moves.length; i += 2) {
      const ok = scoreStep(g.pos).filter((s) => s.u !== p.moves[i] && s.cp >= MIN).sort((a, b) => b.cp - a.cp).map((s) => s.u);
      if (ok.length) also[i] = ok;
      g.playText(p.moves[i]);
      if (p.moves[i + 1]) g.playText(p.moves[i + 1]);
    }
    process.stdout.write(JSON.stringify({ id: p.id, also }) + '\n');
  }
}
