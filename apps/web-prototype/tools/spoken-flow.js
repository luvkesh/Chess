// Every lesson as a player hears it: the lines in the order they are spoken, on the screen they are
// spoken on. It follows the rules in src/app.js (SCREENS.lesson's speak() and the end card), so a
// change there belongs here too; test/spoken-flow.test.js checks the result makes sense.
//
//   node apps/web-prototype/tools/spoken-flow.js            all lessons
//   node apps/web-prototype/tools/spoken-flow.js board      lessons whose id contains "board"
const G = require('../../../packages/content/guide.json');
const LS = require('../../../packages/content/lessons.json');
const C = require('../../../packages/content/campaign.json');
const VR = require('../../../packages/content/variants.json');
const TR = require('../../../packages/content/trainers.json');

const line = (key, where) => ({ key, who: G.lines[key].who, text: G.lines[key].text, where });

// One lesson on the lesson screen: opener (Learn lessons only), steps, the practice line, exercises,
// and the line on the end card, which depends on the card's button.
function lessonFlow(L, o) {
  const out = [];
  const say = (text, where, key) => out.push({ key: key || null, who: o.who, text, where });
  const open = 'lesson.open.' + L.id.split('.').pop();
  if (o.learn && G.lines[open]) out.push(line(open, 'step 1'));
  L.steps.forEach((s, i) => say(o.variant ? G.lines[s.line].text : s.say, 'step ' + (i + 1), s.line));
  L.exercises.forEach((x, i) => {
    if (i === 0) out.push(line('lesson.ex', 'exercise 1'));
    const p = o.variant ? G.lines[x.line].text : x.prompt;
    const prev = i > 0 ? (o.variant ? G.lines[L.exercises[i - 1].line].text : L.exercises[i - 1].prompt) : null;
    if (!o.variant && p === prev) out.push(line('lesson.again', 'exercise ' + (i + 1)));
    else say(p, 'exercise ' + (i + 1) + ' (' + (x.type || 'move') + ')', x.line);
  });
  out.push(line(o.next ? 'lesson.done' : 'lesson.done.back', 'end card: ' + (o.next ? 'Next lesson' : o.button)));
  return out;
}

function all() {
  const flows = [];
  const learn = LS.lessons.filter((l) => !l.course);
  learn.forEach((l, i) => flows.push({ id: l.id, kind: 'learn', title: l.title, lines: lessonFlow(l, { learn: true, who: l.voice || 'rooky', next: !!learn[i + 1], button: 'Back to Learn' }) }));
  for (const e of C.eras) e.stages.forEach((s) => {
    if (s.steps) flows.push({ id: e.id + '.' + s.title, kind: 'era', title: s.title, lines: lessonFlow(Object.assign({ id: 'era.' + e.id }, s), { who: e.coach.id, button: 'Back to ' + e.name }) });
  });
  for (const v of VR.variants) if (v.lesson) flows.push({ id: 'variant.' + v.id, kind: 'variant', title: v.lesson.title, lines: lessonFlow(Object.assign({ id: 'variant.' + v.id }, v.lesson), { variant: true, who: 'rooky', button: 'Play ' + v.name }) });
  // A trainer round: no steps; each prompt is read only when it differs from the one before.
  for (const t of TR.trainers || []) flows.push({ id: 'trainer.' + t.id, kind: 'trainer', title: t.name, lines: [{ key: null, who: 'rooky', text: '(prompts of the round, each read once)', where: 'exercises' }, line('trainer.done', 'end card: Another round')] });
  return flows;
}

module.exports = { all, lessonFlow };

if (require.main === module) {
  const f = process.argv[2];
  for (const l of all().filter((x) => !f || x.id.includes(f))) {
    console.log('\n== ' + l.kind + ': ' + l.title + ' (' + l.id + ')');
    for (const s of l.lines) console.log('  [' + s.where + '] ' + s.who + ': ' + s.text);
  }
}
