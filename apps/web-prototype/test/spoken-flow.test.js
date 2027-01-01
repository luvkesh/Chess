// Spoken lessons make sense in the order a player hears them (tools/spoken-flow.js lays it out).
// Written after a player heard "Move a piece on the board to answer" before "Tap the e4 square",
// and two openings back to back ("Listen ... Then tap Next" followed by "Welcome to Chackmate").
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const G = require('../../../packages/content/guide.json');
const LS = require('../../../packages/content/lessons.json');
const C = require('../../../packages/content/campaign.json');
const { all } = require('../tools/spoken-flow');

const app = fs.readFileSync(path.join(__dirname, '../src/app.js'), 'utf8');
const words = (s) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, ' ').split(/\s+/).filter(Boolean);
const shared = (a, b, n) => { // the first run of n words that both lines say
  const wa = words(a), sb = ' ' + words(b).join(' ') + ' ';
  for (let i = 0; i + n <= wa.length; i++) { const run = wa.slice(i, i + n).join(' '); if (sb.includes(' ' + run + ' ')) return run; }
  return null;
};

// The line before the first exercise fits every kind of exercise: tapping squares, choosing,
// writing a move or playing one, and the 360 lesson where the first question is about the opponent.
const ex = G.lines['lesson.ex'].text;
assert(!/\b(move|piece|board|your turn)\b/i.test(ex), 'lesson.ex must suit every exercise type: ' + ex);
// The general "how a lesson works" opener is gone: each lesson's own first line introduces it.
assert(!G.lines['lesson.steps'], 'lesson.steps would play on top of a lesson\'s own opening');
assert(!/'lesson\.steps'/.test(app), 'app.js still plays lesson.steps');

// "Tap Next lesson" only where the end card's button is Next lesson.
assert(/Next lesson/.test(G.lines['lesson.done'].text));
assert(!/\btap\b/i.test(G.lines['lesson.done.back'].text), 'lesson.done.back names no button');
assert(/guideSay\(S\.nx \? 'lesson\.done' : 'lesson\.done\.back'/.test(app), 'the end line follows the end card\'s button');
assert(/Another round/.test(G.lines['trainer.done'].text), 'trainer.done names the trainer card\'s button');

let n = 0;
for (const f of all()) {
  const L = f.lines;
  // nobody greets the player after the lesson has already started
  L.forEach((s, i) => { if (i > 0) assert(!/^(welcome|hello|hi)\b/i.test(s.text), f.id + ' ' + s.where + ' greets mid-lesson: ' + s.text); });
  // only Learn lessons get an opener before step 1; era and variation lessons start with their own step
  const openers = L.filter((s) => s.key && s.key.startsWith('lesson.open.'));
  assert.strictEqual(openers.length, f.kind === 'learn' ? 1 : 0, f.id + ' openers');
  // the opener and step 1 don't say the same thing twice
  if (openers.length && L[1]) {
    const run = shared(L[0].text, L[1].text, 4);
    assert(!run, f.id + ': opener and step 1 both say "' + run + '"');
  }
  // never the same words twice in a row ("Here's another one" between exercises is fine)
  for (let i = 1; i < L.length; i++) if (L[i].key !== 'lesson.again') assert.notStrictEqual(L[i].text, L[i - 1].text, f.id + ' ' + L[i].where + ' repeats the line before');
  // Rooky speaks Learn lessons, so a Learn line never talks about Rooky as someone else
  if (f.kind === 'learn') for (const s of L) if (!s.key) assert(!/\bRooky\b/.test(s.text), f.id + ' ' + s.where + ': Rooky would talk about himself: ' + s.text);
  n += L.length;
}

// One word for touching the board everywhere: Tap (the guide says Tap, so prompts do too).
for (const l of LS.lessons) for (const x of l.exercises) assert(!/\bclick/i.test(x.prompt || ''), l.id + ': ' + x.prompt);
for (const e of C.eras) for (const s of e.stages) for (const x of s.exercises || []) assert(!/\bclick/i.test(x.prompt || ''), e.id + ': ' + x.prompt);
// An exercise asks for the action its type takes: no "move" for a square to tap, no "tap" for a move to play.
for (const l of LS.lessons) for (const x of l.exercises) {
  if (x.type === 'square' || x.type === 'targets') assert(!/^(move|play)\b/i.test(x.prompt), l.id + ' asks to move on a tap exercise: ' + x.prompt);
}

console.log('spoken flow tests passed:', all().length, 'lessons,', n, 'lines');
