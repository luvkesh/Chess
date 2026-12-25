// Progression rules: XP, levels, achievements, streaks, unlocks and puzzle ratings.
const assert = require('assert');
const ChacklateProgress = require('../src/progress.js');
const catalog = require('../../../packages/content/catalog.json');
const lessons = require('../../../packages/content/lessons.json').lessons;

const PG = ChacklateProgress(catalog);
const day = (d) => Date.parse('2026-10-' + String(d).padStart(2, '0') + 'T12:00:00');

// Levels are monotonic and titled.
let prev = 0;
for (let xp = 0; xp < 20000; xp += 137) { const l = PG.levelFor(xp); assert(l.level >= prev); assert(l.title); assert(l.into >= 0 && l.into < l.need); prev = l.level; }
assert.strictEqual(PG.levelFor(0).level, 1);
// The top level keeps its bar full instead of running past 100%; bad XP reads as none.
{ const top = PG.levelFor(1e9); assert.strictEqual(top.level, 99); assert(top.max && top.into === top.need); }
for (const x of [-5, NaN, undefined, 'x']) { const l = PG.levelFor(x); assert(l.level === 1 && l.into === 0, String(x)); }

// A first win against Truffle grants achievements and XP; instant resignations do not farm XP.
let s = PG.fresh();
const win = { mode: 'ai', level: 0, won: true, plies: 30, sans: [], firstIsMine: true, reason: 'checkmate' };
const r = PG.gameFinished(s, win, day(1));
const ids = r.achievements.map((a) => a.id);
for (const id of ['first-game', 'first-win', 'beat-truffle', 'quick-mate']) assert(ids.includes(id), id);
assert(s.xp > 40 && s.stats.wins === 1 && s.stats.byLevel[0].w === 1);
const s2 = PG.fresh();
PG.gameFinished(s2, { mode: 'ai', level: 7, won: true, plies: 2, sans: [], firstIsMine: true, reason: 'resignation' }, day(1));
assert(s2.xp <= 5 + 20, 'short games are capped');
assert(!s2.achievements['beat-gm']);

// Streaks: consecutive days count up, a gap resets.
s = PG.fresh();
for (const d of [1, 2, 3]) PG.gameFinished(s, Object.assign({}, win, { plies: 60 }), day(d));
assert.strictEqual(s.streak.count, 3);
assert(s.achievements['streak-3']);
PG.gameFinished(s, Object.assign({}, win, { plies: 60 }), day(6));
assert.strictEqual(s.streak.count, 1);
// One missed day a week is forgiven; a second one inside the same week is not.
s = PG.fresh();
for (const d of [1, 2, 4]) PG.gameFinished(s, Object.assign({}, win, { plies: 60 }), day(d));
assert.strictEqual(s.streak.count, 3, 'shield covers one missed day');
PG.gameFinished(s, Object.assign({}, win, { plies: 60 }), day(6));
assert.strictEqual(s.streak.count, 1, 'only one shield a week');

// Puzzle rating moves toward the result and never below 100.
s = PG.fresh();
const before = s.stats.puzzles.rating;
assert(PG.puzzleFinished(s, { id: 'p1', rating: 1200 }, true, null, day(1)).ratingDelta > 0);
assert(s.stats.puzzles.rating > before);
for (let i = 0; i < 200; i++) PG.puzzleFinished(s, { id: 'p' + i, rating: 2500 }, false, null, day(1));
assert(s.stats.puzzles.rating >= 100);
assert.strictEqual(s.stats.puzzles.seen.length, 200);
// Solution warns with the exact cost: puzzleRating says what a miss would do, and a miss does just that.
{
  const w = PG.fresh(), pz = { id: 'warn', rating: 915 };
  const from = w.stats.puzzles.rating, to = PG.puzzleRating(w, pz, false);
  assert(to < from, 'a shown solution lowers the rating');
  assert.strictEqual(w.stats.puzzles.rating, from, 'asking changes nothing');
  assert.strictEqual(PG.puzzleFinished(w, pz, false, { daily: true }, day(2)).ratingDelta, to - from);
  PG.puzzleFinished(w, pz, true, null, day(2));
  assert.strictEqual(PG.puzzleRating(w, pz, false), w.stats.puzzles.rating, 'a puzzle solved once costs nothing');
  // a puzzle missed once and come back (a set brings it round again) is not rated twice, so Solution warns of no cost
  const m = { id: 'missed-once', rating: 700 };
  PG.puzzleFinished(w, m, false, null, day(2));
  const r = w.stats.puzzles.rating;
  assert.strictEqual(PG.puzzleRating(w, m, false), r, 'a puzzle missed once costs nothing more');
  assert.strictEqual(PG.puzzleFinished(w, m, false, null, day(2)).ratingDelta, 0);
}

// Lessons: mastery at 80% first-try, chapter achievements, spaced reviews.
s = PG.fresh();
const ch1 = lessons.filter((l) => l.chapter === 1);
for (const l of ch1) PG.lessonFinished(s, l, 4, 5, lessons, day(1));
assert(s.achievements['chapter-1']);
assert(Object.values(s.lessons).every((x) => x.mastered && x.stars === 2 && x.reviews.length === 3));

// Level unlocks: every level-gated cosmetic unlocks once the level is reached.
s = PG.fresh();
const gated = catalog.items.filter((i) => i.unlock.type === 'level');
assert(gated.length > 0);
for (const it of gated) assert(!PG.isUnlocked(s, it) || it.unlock.level <= 1, it.id);
s.xp = 1e6;
for (const it of gated) assert(PG.isUnlocked(s, it), it.id);

// Opening lab: three clean runs master a line; three mastered lines earn Repertoire.
s = PG.fresh();
PG.openingFinished(s, 'opening.a', false, day(1));
for (let i = 0; i < 3; i++) PG.openingFinished(s, 'opening.a', true, day(1));
assert(s.openings['opening.a'].mastered && s.openings['opening.a'].runs === 4);
for (const id of ['opening.b', 'opening.c']) for (let i = 0; i < 3; i++) PG.openingFinished(s, id, true, day(1));
assert(s.achievements.repertoire);

// Endgame dojo: stars against par, best kept, failures recorded without XP.
s = PG.fresh();
const eg = { id: 'endgame.x', goal: 'mate', par: 10 };
assert.strictEqual(PG.dojoFinished(s, eg, false, 30, day(1)).stars, 0);
assert.strictEqual(s.xp, 0);
assert.strictEqual(PG.dojoFinished(s, eg, true, 14, day(1)).stars, 2);
assert.strictEqual(PG.dojoFinished(s, eg, true, 9, day(1)).stars, 3);
assert.strictEqual(PG.dojoFinished(s, eg, true, 25, day(1)).stars, 1);
assert.deepStrictEqual(s.dojo['endgame.x'], { stars: 3, best: 9, tries: 4 });
assert.strictEqual(PG.dojoFinished(s, { id: 'endgame.d', goal: 'draw', par: 20 }, true, 20, day(1)).stars, 3);

// Seasons: XP earned while a season runs fills its track; pass items need the pass (or Premium).
const seasons = require('../../../packages/content/seasons.json');
const missions = require('../../../packages/content/missions.json');
const PS = ChacklateProgress(catalog, { seasons, missions });
const S1 = seasons.seasons[0];
const inSeason = Date.parse(S1.starts + 'T12:00:00') + 86400000;
s = PS.fresh();
assert.strictEqual(PS.setSeason(s, Date.parse('2000-01-01')), null);
assert.strictEqual(s.season, '');
PS.gameFinished(s, Object.assign({}, win, { plies: 60 }), day(1));
assert.deepStrictEqual(s.seasons, {}, 'no season XP between seasons');
assert.strictEqual(PS.setSeason(s, inSeason).id, S1.id);
const freeItem = catalog.items.filter((i) => i.unlock.type === 'season' && i.unlock.track === 'free').sort((x, y) => x.unlock.tier - y.unlock.tier)[0];
const passItem = catalog.items.find((i) => i.unlock.type === 'season' && i.unlock.track === 'pass' && i.unlock.tier >= freeItem.unlock.tier);
assert(freeItem && passItem);
const top = Math.max(freeItem.unlock.tier, passItem.unlock.tier);
let sawTier = 0, sawFree = false, sawPass = false, px = 0;
while (PS.tierOf(s, S1.id) < top) {
  const out = PS.puzzleFinished(s, { id: 'px' + px++, rating: 2000 }, true, null, inSeason);   // a solved puzzle pays once
  if (out.seasonTier) sawTier = out.seasonTier;
  if (out.unlocked.some((u) => u.id === freeItem.id)) sawFree = true;
  if (out.unlocked.some((u) => u.id === passItem.id)) sawPass = true;
}
assert(sawTier >= top && sawFree && !sawPass);
assert(PS.isUnlocked(s, freeItem) && !PS.isUnlocked(s, passItem));
s.passes.push(S1.id);
assert(PS.isUnlocked(s, passItem), 'buying the pass later unlocks earned pass tiers');
s.passes = []; s.premium = true;
assert(PS.isUnlocked(s, passItem), 'Premium includes the pass');
const info = PS.seasonInfo(s, S1.id);
assert(info.tier >= top && info.into >= 0 && info.into <= info.need && info.items.length >= 10);
assert(/tier \d+ · Season Pass/.test(PS.unlockText(passItem)));
s.seasons[S1.id] = 1e9;
assert.strictEqual(PS.tierOf(s, S1.id), S1.tiers, 'tier caps at the last one');

// Daily missions: the same three for a date, different events, online only when available.
s = PS.fresh();
const ml = PS.missionList(s, day(3));
assert.strictEqual(ml.length, missions.perDay);
assert.strictEqual(new Set(ml.map((x) => x.event)).size, ml.length);
assert(ml.every((x) => x.event !== 'online'));
assert.deepStrictEqual(PS.missionList(PS.fresh(), day(3)).map((x) => x.id), ml.map((x) => x.id));
let anyOnline = false;
for (let d = 1; d <= 28; d++) if (PS.missionList(PS.fresh(), day(d), { online: true }).some((x) => x.event === 'online')) anyOnline = true;
assert(anyOnline);
// Complete whatever today's missions are and collect the all-done bonus once.
s = PS.fresh();
const todays = PS.missionList(s, day(4));
const doEvent = (ev) => {
  if (ev === 'game' || ev === 'win') return PS.gameFinished(s, Object.assign({}, win, { plies: 60 }), day(4));
  if (ev === 'puzzle') return PS.puzzleFinished(s, { id: 'q', rating: 900 }, true, null, day(4));
  if (ev === 'daily') return PS.puzzleFinished(s, { id: 'q', rating: 900 }, true, { daily: true }, day(4));
  if (ev === 'lesson') return PS.lessonFinished(s, lessons[0], 3, 3, lessons, day(4));
  if (ev === 'drill') return PS.openingFinished(s, 'opening.a', true, day(4));
  if (ev === 'dojo') return PS.dojoFinished(s, eg, true, 5, day(4));
  if (ev === 'review') return PS.reviewFinished(s, { summary: { accuracy: { 0: 80 } }, plies: [] }, 0, 30, day(4));
  if (ev === 'mini') return PS.miniFinished(s, 'tour', 40, day(4));
};
let bonus = 0, done = [];
for (let k = 0; k < 10 && !s.missions.list.every((x) => x.done); k++) for (const t of todays) { const o = doEvent(t.event); if (o) { done.push(...o.missions.map((x) => x.id)); if (o.missionsAll) bonus++; } }
assert(s.missions.list.every((x) => x.done));
assert.strictEqual(bonus, 1);
assert.deepStrictEqual([...new Set(done)].sort(), todays.map((x) => x.id).sort());
// Short games do not count.
s = PS.fresh();
const shortDay = PS.missionList(s, day(5));
PS.gameFinished(s, Object.assign({}, win, { plies: 2 }), day(5));
assert(s.missions.list.every((x) => x.n === 0 || !['game', 'win'].includes(shortDay.find((d) => d.id === x.id).event)));

// Migration keeps known fields and fills new ones.
const m = PG.migrate({ v: 1, xp: 123, stats: { games: 4 } });
assert.strictEqual(m.xp, 123);
assert.strictEqual(m.stats.games, 4);
assert.strictEqual(m.stats.puzzles.rating, 800);
assert.deepStrictEqual(PG.migrate({ v: 99 }), PG.fresh());
// Sound packs left the game (pieces sound like their material): a bought Marble pack gives its
// 400 coins back once, and nothing equipped or owned still names a pack.
{ const old = PG.migrate({ v: 1, coins: 50, bought: ['sound.marble.v1', 'board.night-marble.v1'], equipped: { sound: 'sound.glass.v1' }, granted: { 'sound.glass.v1': 1 } });
  assert.strictEqual(old.coins, 450); assert.deepStrictEqual(old.bought, ['board.night-marble.v1']);
  assert(!('sound' in old.equipped) && !old.granted['sound.glass.v1']);
  assert.strictEqual(PG.migrate(JSON.parse(JSON.stringify(old))).coins, 450, 'refunded once');
  assert(!catalog.items.some((i) => i.category === 'sound'), 'no sound packs in the catalog'); }
assert.deepStrictEqual(PG.migrate({ v: 1, xp: 5 }).journey, {}, 'old saves get an empty journey');

// Journey Through Time: eras open in order, the premium ones need Premium, and finishing an
// era's stages unlocks its set, board, room and avatar.
const campaign = require('../../../packages/content/campaign.json');
const PJ = ChacklateProgress(catalog, { seasons, missions, campaign });
s = PJ.fresh();
const [egypt, greece] = campaign.eras;
const ming = campaign.eras.find((e) => e.access === 'premium');
assert(PJ.eraOpen(s, egypt.id) && !PJ.eraOpen(s, greece.id), 'only the first era is open at the start');
assert(!PJ.eraOpen(s, ming.id));
const reward = catalog.items.filter((i) => i.unlock.type === 'journey' && i.unlock.era === egypt.id);
assert(reward.some((i) => i.category === 'pieces') && reward.some((i) => i.category === 'board') && reward.some((i) => i.category === 'avatar'));
assert(reward.every((i) => !PJ.isUnlocked(s, i)));
assert(/^Journey: Ancient Egypt$/.test(PJ.unlockText(reward[0])));
let jr;
for (let i = 0; i < egypt.stages.length - 1; i++) { jr = PJ.journeyStage(s, egypt.id, i, day(7)); assert(jr.xp > 0 && !jr.eraDone, 'stage ' + i); }
assert.strictEqual(PJ.journeyInfo(s, egypt.id).count, egypt.stages.length - 1);
assert.strictEqual(PJ.journeyInfo(s, egypt.id).next, egypt.stages.length - 1);
assert.strictEqual(PJ.journeyStage(s, egypt.id, 0, day(7)).xp, 0, 'a stage pays out once');
jr = PJ.journeyStage(s, egypt.id, egypt.stages.length - 1, day(7));
assert.strictEqual(jr.eraDone.id, egypt.id);
assert(jr.achievements.some((a) => a.id === 'era-1'));
assert(reward.every((i) => jr.unlocked.includes(i)), 'the era rewards are announced');
assert(reward.every((i) => PJ.isUnlocked(s, i)));
assert(PJ.journeyInfo(s, egypt.id).done && PJ.eraOpen(s, greece.id));
assert.strictEqual(PJ.journeyStage(s, ming.id, 0, day(7)).xp, 0, 'a closed era records nothing');
// an era a player already started stays open, even if a new era is later added before it
{
  const t = PJ.fresh(); t.premium = true; t.journey = { russia: { stages: [true], done: false } };
  assert(PJ.eraOpen(t, 'russia') && !PJ.eraOpen(t, 'paris'), 'a started era stays open');
}
for (const e of campaign.eras) if (e.access === 'free') for (let i = 0; i < e.stages.length; i++) PJ.journeyStage(s, e.id, i, day(7));
assert(!PJ.eraOpen(s, ming.id), 'premium eras need Premium');
s.premium = true;
assert(PJ.eraOpen(s, ming.id));
assert(/Premium/.test(PJ.unlockText(catalog.items.find((i) => i.unlock.type === 'journey' && i.unlock.era === ming.id))));
for (const e of campaign.eras) for (let i = 0; i < e.stages.length; i++) PJ.journeyStage(s, e.id, i, day(8));
assert(s.achievements['era-4'] && s.achievements['era-all']);
assert(catalog.items.filter((i) => i.unlock.type === 'journey').every((i) => PJ.isUnlocked(s, i)));
// the journey survives a save and reload, and a finished era pays nothing again
{
  const back = PJ.migrate(JSON.parse(JSON.stringify(s)));
  assert(campaign.eras.every((e) => PJ.journeyInfo(back, e.id).done && PJ.journeyInfo(back, e.id).count === e.stages.length), 'journey restored');
  back.missions = { date: PJ.today(new Date(day(9))), list: [{ id: 'win-1', n: 0, done: false }], bonus: false };
  back.streak.last = PJ.today(new Date(day(9)));
  const xp = back.xp;
  for (const e of campaign.eras) for (let i = 0; i < e.stages.length; i++) { const o = PJ.journeyStage(back, e.id, i, day(9)); assert(!o.eraDone && !o.achievements.length && !o.unlocked.length); }
  assert.strictEqual(back.xp, xp, 'replaying the journey grants no XP');
  // a damaged era record cannot stop the Journey page drawing, or an era from being finished
  const bad = PJ.migrate({ v: 1, journey: { egypt: { done: '2026-10-01' }, greece: { stages: 'x', done: false } } });
  assert.strictEqual(PJ.journeyInfo(bad, egypt.id).done, true);
  for (let i = 0; i < greece.stages.length; i++) PJ.journeyStage(bad, greece.id, i, day(9));
  assert(PJ.journeyInfo(bad, greece.id).done, 'a damaged era can still be finished');
}
// an era's lesson counts toward the lesson missions
{
  const t = PJ.fresh(); const d = PJ.today(new Date(day(9)));
  t.missions = { date: d, list: [{ id: 'lesson-1', n: 0, done: false }], bonus: false };
  const li = egypt.stages.findIndex((x) => x.kind === 'lesson');
  assert(PJ.journeyStage(t, egypt.id, li, day(9)).missions.some((m) => m.id === 'lesson-1'), 'era lesson completes a lesson mission');
  t.missions = { date: d, list: [{ id: 'lesson-1', n: 0, done: false }], bonus: false };
  assert(!PJ.journeyStage(t, egypt.id, 0, day(9)).missions.length, 'a tale is not a lesson');
}
// a damaged mission list (or one naming a mission no longer in the game) never breaks the day
{
  const d = PJ.today(new Date(day(9)));
  const t = PJ.migrate({ v: 1, missions: { date: d, list: [null, 5, { id: 'win-1', n: 'x' }, { id: 'gone-mission', n: 0 }], bonus: false } });
  assert.deepStrictEqual(t.missions.list.map((r) => r.id), ['win-1']);
  assert.strictEqual(t.missions.list[0].n, 0);
  const o = PJ.gameFinished(t, { mode: 'ai', level: 0, won: true, plies: 30, sans: [] }, day(9));
  assert(o.missions.some((m) => m.id === 'win-1') && o.missionsAll, 'the day can still be completed');
}

// Choco Coins: earned by play in fixed amounts with daily limits, spent only on level looks in reach.
s = PG.fresh();
assert.strictEqual(s.coins, 0);
assert.strictEqual(PG.dailyBonus(s, day(10)).coins, 20);
assert.strictEqual(PG.dailyBonus(s, day(10)).coins, 0, 'one daily bonus a day');
assert.strictEqual(PG.dailyBonus(s, day(11)).coins, 20, 'a new day, a new bonus');
s = PG.fresh();
assert.strictEqual(PG.gameFinished(s, Object.assign({}, win, { plies: 40 }), day(10)).coins, 20, 'a win pays 20');
assert.strictEqual(PG.gameFinished(s, { mode: 'ai', level: 0, lost: true, plies: 40, sans: [] }, day(10)).coins, 10, 'any finished game pays 10');
assert.strictEqual(PG.gameFinished(s, { mode: 'ai', level: 0, lost: true, plies: 2, sans: [] }, day(10)).coins, 0, 'instant resignations pay nothing');
for (let i = 0; i < 12; i++) PG.gameFinished(s, { mode: 'ai', level: 0, lost: true, plies: 40, sans: [] }, day(10));
assert.strictEqual(s.earned.n.game, 10, 'ten paid games a day');
assert.strictEqual(PG.gameFinished(s, { mode: 'ai', level: 0, lost: true, plies: 40, sans: [] }, day(11)).coins, 10, 'the limit resets the next day');
// lessons pay once, the daily puzzle once a day
s = PG.fresh();
assert(PG.lessonFinished(s, lessons[0], 3, 3, lessons, day(10)).coins >= 25);
assert.strictEqual(s.earned.by.lesson, 25);
PG.lessonFinished(s, lessons[0], 3, 3, lessons, day(10));
assert.strictEqual(s.earned.by.lesson, 25, 'a replayed lesson does not pay again');
const pz = { id: 'pz-coin', rating: 900 };
assert(PG.puzzleFinished(s, pz, true, { daily: true }, day(10)).coins >= 30);
assert.strictEqual(s.earned.by['daily-puzzle'], 30);
assert.strictEqual(PG.puzzleFinished(s, pz, true, { daily: true }, day(10)).coins || 0, 0, 'the daily puzzle pays once a day');
assert.strictEqual(PG.puzzleFinished(s, { id: 'pz-coin2', rating: 900 }, true, { daily: true }, day(11)).coins >= 30, true, 'and again the next day');
// a puzzle solved again moves neither XP nor the rating; short games and repeat runs have a daily XP limit
s = PG.fresh();
const r1 = PG.puzzleFinished(s, { id: 'again', rating: 1200 }, true, null, day(12));
const r2 = PG.puzzleFinished(s, { id: 'again', rating: 1200 }, true, null, day(12));
assert(r1.xp > 0 && r2.xp === 0 && r2.ratingDelta === 0, 'a solved puzzle pays once');
// A revealed (missed) puzzle is rated once: reopening the daily puzzle and revealing it again costs nothing more
{
  const d = PG.fresh(), dp = { id: 'daily-miss', rating: 1400 };
  const m1 = PG.puzzleFinished(d, dp, false, { daily: true }, day(13));
  assert(m1.ratingDelta < 0, 'the first miss moves the rating');
  assert.strictEqual(d.daily.id, 'daily-miss'); assert.strictEqual(d.daily.result, 'missed'); assert.strictEqual(d.daily.delta, m1.ratingDelta);
  const m2 = PG.puzzleFinished(d, dp, false, { daily: true }, day(13));
  assert.strictEqual(m2.ratingDelta, 0, 'a second reveal of the same daily puzzle is not rated');
  assert.strictEqual(d.daily.delta, m1.ratingDelta, 'the day keeps its first result');
  const r = d.stats.puzzles.rating, st = d.stats.puzzles.streak;
  const u = PG.puzzleFinished(d, dp, true, { daily: true, unrated: true }, day(13));
  assert(u.ratingDelta === 0 && d.stats.puzzles.rating === r && d.stats.puzzles.streak === st && !u.coins, 'an unrated replay changes nothing');
}
const quick = () => PG.gameFinished(s, { mode: 'ai', level: 0, lost: true, plies: 0, sans: [] }, day(12)).xp;
quick();   // the first game also earns its badge
let shortXp = 0; for (let i = 0; i < 50; i++) shortXp += quick();
assert.strictEqual(shortXp, 10, 'instant resignations: 15 XP a day at most');
PG.trainerFinished(s, 'tr', 50, day(12));
let trXp = 0; for (let i = 0; i < 100; i++) trXp += PG.trainerFinished(s, 'tr', 50, day(12)).xp;
assert(trXp <= 150, 'trainer XP is capped: ' + trXp);
// turning the clock back cannot reopen a day already paid
s = PG.fresh();
assert.strictEqual(PG.dailyBonus(s, day(12)).coins, 20);
assert.strictEqual(PG.dailyBonus(s, day(11)).coins, 0, 'no bonus for going back a day');
assert.strictEqual(PG.dailyBonus(s, day(12)).coins, 0, 'nor for coming forward again');
assert.strictEqual(PG.dailyBonus(s, day(13)).coins, 20);
// the generic earn API with a per-source daily cap (mini-games use this)
s = PG.fresh();
const got = [1, 2, 3, 4, 5, 6].map(() => PG.earn(s, 'mini:test', 10, { cap: 50, now: day(10) }));
assert.deepStrictEqual(got, [10, 10, 10, 10, 10, 0]);
assert.strictEqual(PG.earn(s, 'mini:other', 10, { cap: 50, now: day(10) }), 10, 'caps are per source');
assert.strictEqual(s.coins, 60);
// spending: level items only, within two levels, never journey, season, achievement or premium items
const lvItems = catalog.items.filter((i) => i.unlock.type === 'level').sort((a, b) => a.unlock.level - b.unlock.level);
for (const t of ['journey', 'season', 'achievement', 'premium', 'free']) for (const it of catalog.items.filter((i) => i.unlock.type === t)) assert.strictEqual(PG.coinPrice(it), null, it.id);
s = PG.fresh(); s.coins = 100000;
const far = lvItems.find((i) => i.unlock.level >= 6);
assert.strictEqual(PG.coinOffer(s, far).reason, 'too-far');
assert(!PG.buyWithCoins(s, far) && s.coins === 100000);
const near = lvItems.find((i) => i.unlock.level <= 3);
assert(!PG.isUnlocked(s, near));
assert(PG.coinOffer(s, near).ok);
assert(PG.buyWithCoins(s, near));
assert(PG.isUnlocked(s, near) && s.coins === 100000 - PG.coinPrice(near));
assert.strictEqual(PG.coinOffer(s, near).reason, 'owned');
assert(!PG.buyWithCoins(s, near), 'cannot buy twice');
// a room, its board and its set are one suite: buying one buys all three. Equipping one equips only
// that one; the other two are offered and equipped only when the player picks them.
const su = PG.suiteOf(near);
assert(su && [su.room, su.board, su.pieces].every((id) => PG.isUnlocked(s, PG.item(id))), 'the whole suite is bought');
{ const before = Object.assign({}, s.equipped);
  assert(PG.equip(s, PG.item(su.board)) && s.equipped.board === su.board, 'the board is equipped');
  assert(s.equipped.room === before.room && s.equipped.pieces === before.pieces, 'the room and set stay as they were');
  assert.deepStrictEqual(PG.suiteMatches(s, PG.item(su.board)).map((i) => i.id).sort(), [su.room, su.pieces].filter((id) => before[PG.item(id).category] !== id).sort(), 'the matching room and set are offered');
  assert(PG.equip(s, PG.item(su.board), ['room']) && s.equipped.room === su.room && s.equipped.pieces === before.pieces, 'only the picked match is added');
  assert(PG.equip(s, PG.item(su.board), ['pieces', 'room']) && s.equipped.pieces === su.pieces, 'both matches when both are picked');
  assert.deepStrictEqual(PG.suiteMatches(s, PG.item(su.board)), [], 'nothing left to offer'); }
{ const mixed = PG.fresh(); mixed.equipped.board = su.board; const m = PG.migrate(mixed);
  assert(m.equipped.board === su.board && m.equipped.pieces === catalog.defaults.pieces, 'a mixed look is kept'); }
s.coins = 10;
const near2 = lvItems.find((i) => i.unlock.level <= 3 && PG.suiteOf(i) !== PG.suiteOf(near));
assert.strictEqual(PG.coinOffer(s, near2).reason, 'short');
// old saves gain an empty purse; bought items survive a save
const back = PG.migrate(JSON.parse(JSON.stringify(s)));
assert(back.bought.includes(near.id) && back.coins === 10);
const old = PG.fresh(); delete old.coins; delete old.earned; delete old.bought;
const mig = PG.migrate(old);
assert(mig.coins === 0 && Array.isArray(mig.bought) && mig.earned.by);
// a look you do not own cannot be equipped, and one Premium gave goes back to the default when Premium ends
{ const q = PG.fresh(), prem = catalog.items.find((i) => i.unlock.type === 'premium' && i.category === 'board');
  assert(!PG.equip(q, prem) && q.equipped.board === catalog.defaults.board, 'cannot equip what you do not own');
  q.premium = true; assert(PG.equip(q, prem) && PG.equipped(q, 'board').id === prem.id);
  q.premium = false; assert.strictEqual(PG.equipped(q, 'board').id, catalog.defaults.board, 'a lapsed Premium board falls back');
  const neg = PG.migrate(Object.assign(PG.fresh(), { coins: -500 })); assert.strictEqual(neg.coins, 0, 'a purse never loads negative'); }

// Developer mode can grant any item on this device; grants survive a save and reload.
{
  const g = PG.fresh();
  const item = catalog.items.find((i) => i.unlock.type === 'premium');
  assert(!PG.isUnlocked(g, item));
  g.granted[item.id] = true;
  assert(PG.isUnlocked(g, item));
  assert(PG.isUnlocked(PG.migrate(JSON.parse(JSON.stringify(g))), item));
  assert.deepStrictEqual(PG.migrate({ v: 1 }).granted, {});
}

// Mini-games: best and daily best, a capped reward per game per day, a mission event, and no rating.
{
  const t = PS.fresh();
  const before = JSON.stringify(t.stats);
  const first = PS.miniFinished(t, 'rush', 30, day(9));
  assert.strictEqual(first.paid, 10);
  assert(!first.newBest, 'the first round is not called a new best');
  assert(PS.miniFinished(t, 'rush', 50, day(9)).newBest);
  assert.strictEqual(PS.miniFinished(t, 'rush', 0, day(9)).paid, 0, 'a round that scores nothing pays nothing');
  let paid = 0;
  for (let k = 0; k < 8; k++) paid += PS.miniFinished(t, 'rush', 20, day(9)).paid;
  assert.strictEqual(paid + 20, 50, 'capped at 50 coins a day from one game');
  assert.strictEqual(PS.miniFinished(t, 'tour', 20, day(9)).paid, 10, 'each game has its own cap');
  assert.deepStrictEqual(PS.miniToday(t, 'rush', day(9)), { best: 50, earned: 50 });
  assert.strictEqual(PS.miniFinished(t, 'rush', 10, day(10)).paid, 10, 'the cap starts again the next day');
  assert.deepStrictEqual(PS.miniToday(t, 'rush', day(10)), { best: 10, earned: 10 });
  assert.strictEqual(t.mini.best.rush, 50);
  assert.strictEqual(JSON.stringify(t.stats), before, 'mini-games never change a rating or game stats');
  assert(t.coins >= 70, 'the coins land in the purse');
  assert(missions.missions.some((m) => m.event === 'mini'), 'there is a mini-game mission');
  assert.deepStrictEqual(PG.migrate({ v: 1, xp: 5 }).mini.best, {}, 'old saves get empty mini-game records');

}

// The placement test: the score picks the band (chapter and badge) and a friend; only a perfect,
// quick test suggests Onyx or Ember; free players are offered free friends; a retake replaces the
// result and adds that band's badge; until a game is played Quick Play follows the suggestion.
{
  const placement = require('../../../packages/content/placement.json');
  const PP = ChacklateProgress(catalog, { placement });
  const n = placement.questions.length;
  assert.strictEqual(PP.placementResult(0, 200, 7).chapter, 1);
  assert.strictEqual(PP.placementResult(0, 200, 7).level, 0);
  let last = 0;
  for (let k = 0; k <= n; k++) { const r = PP.placementResult(k, 500, 7); assert(r.chapter >= last && r.band.badge); last = r.chapter; }
  assert.strictEqual(PP.placementResult(n, 500, 7).level, 5, 'a slow perfect score suggests Ivy');
  assert.strictEqual(PP.placementResult(n, 100, 7).level, 6);
  assert.strictEqual(PP.placementResult(n, 50, 7).level, 7, 'a fast perfect score suggests Ember');
  assert.strictEqual(PP.placementResult(n - 1, 50, 7).level, 4);
  const free = PP.placementResult(n, 50, 3);
  assert(free.level === 3 && free.capped && free.wanted === 7, 'free players are offered free friends');
  const t = PP.fresh();
  assert.strictEqual(t.placement, null);
  const pr = PP.placementFinished(t, 7, 150, 3, day(9));
  assert(t.placement.chapter === 4 && t.placement.level === 3 && t.placement.score === 7 && t.placement.total === n);
  assert(pr.achievements.some((a) => a.id === 'placed-4') && pr.xp >= 50);
  assert.strictEqual(PP.personalLevel(t, 3), 3, 'Quick Play follows the placement before any game');
  const again = PP.placementFinished(t, 2, 150, 3, day(9));
  assert(t.placement.chapter === 1 && t.achievements['placed-4'] && t.achievements['placed-1'], 'a retake keeps earlier badges');
  assert.strictEqual(again.xp, 20, 'the first-test XP is paid once');
  PP.gameFinished(t, Object.assign({}, win, { won: false, plies: 40 }), day(9));
  assert.strictEqual(PP.personalLevel(t, 3), 0, 'real games take over from the placement');
}


// A variation keeps its own record: no friend records or friend achievements, and its lesson has no reviews.
{
  const t = PG.fresh();
  const vg = { mode: 'ai', level: 2, won: true, drawn: false, lost: false, reason: 'bare-king', plies: 60, sans: [], firstIsMine: true, startFen: 'chaturanga:rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w - - 0 1', variant: 'chaturanga' };
  const r = PG.gameFinished(t, vg, day(1));
  assert(r.xp > 0 && t.stats.games === 1 && t.stats.wins === 1);
  assert.deepStrictEqual(t.stats.variants.chaturanga, { w: 1, d: 0, l: 0 });
  assert(!t.stats.byLevel[2] && !t.achievements['beat-rusher'], 'friend records are for chess');
  assert.strictEqual(t.history[0].variant, 'chaturanga');
  const l1 = PG.variantLessonFinished(t, 'chaturanga', 5, 5, day(1));
  assert(l1.xp === 30 && l1.stars === 3 && PG.variantLessonFinished(t, 'chaturanga', 3, 5, day(2)).xp === 0);
  assert.deepStrictEqual(PG.dueReviews(t, day(40)), [], 'no reviews for a variation lesson');
  assert.deepStrictEqual(PG.migrate(JSON.parse(JSON.stringify(t))).stats.variants, t.stats.variants);
}
console.log('progress ok');

// Regrouped lessons: done only when every part was done; records of lessons that are gone are dropped.
{
  const ls = [{ id: 'lesson.c01.l01.a', chapter: 1, replaces: ['lesson.c01.l02.b'] }, { id: 'lesson.c01.l03.c', chapter: 1, replaces: ['lesson.c01.l04.d'] }];
  const s = PG.fresh(); delete s.lessonsV;   // a player from before the regrouping
  const rec = (stars) => ({ stars, attempts: 1, mastered: stars > 1, completed: '2026-11-01', reviews: [] });
  s.lessons['lesson.c01.l01.a'] = rec(3); s.lessons['lesson.c01.l02.b'] = rec(2);
  s.lessons['lesson.c01.l03.c'] = rec(3); s.lessons['lesson.c09.l09.gone'] = rec(1);
  PG.mergeLessons(s, ls);
  assert.strictEqual(s.lessons['lesson.c01.l01.a'].stars, 2, 'a merged lesson keeps the lowest stars of its parts');
  assert(!s.lessons['lesson.c01.l03.c'], 'half a merged lesson is not a finished lesson');
  assert.deepStrictEqual(Object.keys(s.lessons), ['lesson.c01.l01.a'], 'old and missing lessons are dropped');
  s.lessons['lesson.c01.l03.c'] = rec(3);   // played after the regrouping
  PG.mergeLessons(s, ls);
  assert(s.lessons['lesson.c01.l03.c'] && s.lessons['lesson.c01.l01.a'].stars === 2, 'it runs once: new results stay');
  const f = PG.fresh(); f.lessons['lesson.c01.l03.c'] = rec(3); PG.mergeLessons(f, ls);
  assert(f.lessons['lesson.c01.l03.c'], 'a new player is never regrouped');
  const old = PG.fresh(); delete old.lessonsV; old.lessons['lesson.c01.l03.c'] = rec(3);
  PG.mergeLessons(PG.migrate(JSON.parse(JSON.stringify(old))), ls);
  const m = PG.migrate(JSON.parse(JSON.stringify(old))); PG.mergeLessons(m, ls);
  assert(!m.lessons['lesson.c01.l03.c'] && m.lessonsV === 2, 'a saved game from before is regrouped after loading');
  console.log('lesson regrouping ok');
}

// Performance over time: one entry per game against a friend or online, a practice rating that
// moves by Elo against the friend's strength, and eight skills from Rooky's review of the game.
{
  const E = require('../../../packages/chess-core/src/engine.js')();
  const C = require('../../../packages/chess-core/src/coach.js')(E);
  const M = require('../../../packages/chess-core/src/mentor.js')(E, C);
  const P2 = ChacklateProgress(catalog);
  const st = P2.fresh();
  assert.deepStrictEqual(P2.perfView(st, 0).games, [], 'no games yet');
  assert.strictEqual(P2.perfView(st, 0).ratingNow, P2.FRIEND_RATING[0], 'a new player starts at Truffle');
  const g = (o) => Object.assign({ mode: 'ai', level: 2, plies: 40, sans: [], firstIsMine: true, reason: 'checkmate' }, o);
  const r0 = P2.perfOf(st).r;
  const e1 = P2.gameFinished(st, g({ won: true }), day(1)).perf;
  assert(e1 && e1.res === 'w' && e1.r > r0, 'a win against a stronger friend raises the rating');
  assert.strictEqual(P2.gameFinished(st, g({ mode: 'local', won: true }), day(1)).perf, null, 'games at one table are not tracked');
  assert.strictEqual(P2.gameFinished(st, g({ won: true, plies: 4 }), day(1)).perf, null, 'nor quick resignations');
  assert.strictEqual(P2.gameFinished(st, g({ won: true, variant: 'chess960' }), day(1)).perf, null, 'nor variations');
  const e2 = P2.gameFinished(st, g({ lost: true, level: 0 }), day(2)).perf;
  assert(e2.r < e1.r, 'losing to Truffle lowers it');
  P2.gameFinished(st, g({ online: true, mode: 'online', drawn: true, oppRating: 1500 }), day(3));
  assert.deepStrictEqual(P2.perfView(st, 0, day(3)).wdl, { w: 1, d: 1, l: 1 });
  // a real game, reviewed: a quick Scholar's mate for White
  const ucis = ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6', 'h5f7'];
  const rv = C.review(E.START_FEN, ucis, { timeMs: 40 });
  for (const side of [1, -1]) {
    const rep = M.report(rv, E.START_FEN, ucis, { side, result: '1-0' });
    const sc = P2.skillScores(rv, rep, side, { trouble: false, rushed: 1, slowEasy: 0 });
    for (const [k, v] of Object.entries(sc)) { assert(P2.SKILLS.includes(k), k); assert(v >= 0 && v <= 100 && Number.isInteger(v), k + ' ' + v); }
    assert('defence' in sc && 'blunders' in sc && sc.time === 90, 'every game scores defence, blunders and (with a clock) time');
    if (side === -1) assert(sc.defence < 100 && sc.blunders < 100, 'walking into mate shows up');
  }
  const sc = P2.skillScores(rv, M.report(rv, E.START_FEN, ucis, { side: -1, result: '1-0' }), -1, null);
  assert(!('time' in sc) && !('endgame' in sc), 'untested skills are left out, not guessed');
  assert(P2.perfSkills(st, e1.t, sc) && !P2.perfSkills(st, e1.t, sc), 'scores are added once');
  const v = P2.perfView(st, 0, day(3));
  assert.strictEqual(v.skills.defence.pts.length, 1);
  assert.strictEqual(P2.perfView(st, 1, day(3) + 1).games.length, 1, 'the period filters games');
  // Practice points at a lesson that exists (or took that id over), a page, or a trainer.
  const lessonIds = new Set(lessons.flatMap((l) => [l.id].concat(l.replaces || [])));
  for (const id of P2.SKILLS) {
    const p = P2.PRACTICE_FOR[id];
    assert(p && (p.trainer || p.screen || p.lesson), id + ' has practice');
    if (p.lesson) assert(lessonIds.has(p.lesson), id + ': ' + p.lesson);
  }
  // saves from before keep working, and the log stays small
  const old = JSON.parse(JSON.stringify(st)); delete old.perf;
  assert.deepStrictEqual(P2.migrate(old).perf.games, []);
  for (let i = 0; i < 450; i++) P2.gameFinished(st, g({ won: i % 2 === 0, lost: i % 2 === 1 }), day(4) + i);
  assert(P2.perfOf(st).games.length <= 400, 'at most 400 games kept');
  // all time still counts every game, not only the 400 kept for the charts
  const all = P2.perfView(st, 0, day(4) + 1000).wdl;
  assert.deepStrictEqual(all, { w: 1 + 225, d: 1, l: 1 + 225 }, 'all-time record counts past the kept games');
  // a save from before the all-time record starts it from the games it has
  const noTot = JSON.parse(JSON.stringify(st)); delete noTot.perf.tot;
  const nt = P2.perfView(P2.migrate(noTot), 0, day(4) + 1000).wdl;
  assert.strictEqual(nt.w + nt.d + nt.l, 400);
  // a damaged save never shows a rating below the floor, NaN points or a made-up result
  const bad = P2.migrate({ v: 1, perf: { r: -500, n: 3, tot: { w: 'x' }, games: [{ t: day(1), res: 'w', r: -500 }, { t: 'x', res: 'w', r: 900 }, { t: day(1), res: 'zz', r: 900 }, { t: day(2), res: 'd', r: 820, s: { tactics: NaN, defence: 70 } }] } });
  const bv = P2.perfView(bad, 0, day(3));
  assert.strictEqual(bv.games.length, 1, 'damaged entries are dropped');
  assert(bv.ratingNow >= 100, 'rating starts again from the friend\'s, never negative');
  assert.deepStrictEqual(bv.wdl, { w: 0, d: 1, l: 0 });
  assert.strictEqual(bv.skills.tactics.pts.length, 0, 'a NaN skill score is not drawn');
  assert.strictEqual(bv.skills.defence.avg, 70);
  // a placement level out of range still starts the rating at a friend's strength
  const odd = P2.fresh(); odd.placement = { chapter: 1, level: 12 };
  assert.strictEqual(P2.perfOf(odd).r, P2.FRIEND_RATING[7]);
  odd.perf.r = 0; odd.placement.level = 2.5;
  assert.strictEqual(P2.perfOf(odd).r, P2.FRIEND_RATING[2]);
  console.log('performance over time ok');
}

// An era champion is not the animal friend of the same level; a trainer round with nothing solved earns nothing.
{
  const st = PG.fresh();
  const rc = PG.gameFinished(st, { mode: 'ai', level: 0, champion: true, won: true, plies: 12, sans: [], firstIsMine: true, reason: 'checkmate' }, day(1));
  assert.deepStrictEqual(st.stats.byLevel, {}, 'champion games stay out of the friend record');
  assert(!st.achievements['beat-truffle'] && !rc.achievements.some((a) => a.id === 'beat-truffle'), 'no friend medal for a champion');
  const xp0 = st.xp;
  const r0 = PG.trainerFinished(st, 'tactics', 0, day(2));
  assert.strictEqual(st.xp, xp0, 'a round with nothing solved gives no XP');
  assert(!r0.xp);
  PG.trainerFinished(st, 'tactics', 50, day(2));
  assert(st.xp > xp0, 'a real round gives XP');
  console.log('champion and trainer rewards ok');
}

// Numbered puzzle sets: Next always moves forward. A puzzle missed, or opened with Solution, is
// not solved, and it must not come straight back as the next one (the 18 Nov "Next puzzle is
// broken" bug); it returns only once the rest of the set is done.
{
  const order = ['a', 'b', 'c', 'd', 'e'];
  assert.strictEqual(PG.nextInSet(order, [], null), 'a', 'a set opens at its first unsolved puzzle');
  assert.strictEqual(PG.nextInSet(order, ['a'], 'a'), 'b');
  assert.strictEqual(PG.nextInSet(order, ['a'], 'b'), 'c', 'after a miss on b, Next goes on to c');
  assert.strictEqual(PG.nextInSet(order, ['a', 'c'], 'c'), 'd', 'b, missed, does not jump back in front of d');
  assert.strictEqual(PG.nextInSet(order, ['a', 'c', 'd', 'e'], 'e'), 'b', 'the missed one comes back at the end');
  assert.strictEqual(PG.nextInSet(order, ['b', 'c', 'd', 'e'], null), 'a', 'reopening the set starts at the first unsolved');
  assert.strictEqual(PG.nextInSet(order, order, 'c'), 'd', 'all solved: on round the set');
  assert.strictEqual(PG.nextInSet(order, order, 'e'), 'a');
  for (let k = 0; k < 200; k++) {   // never the same puzzle twice in a row, whatever was solved
    const solved = order.filter(() => Math.random() < 0.5), cur = order[k % 5];
    assert.notStrictEqual(PG.nextInSet(order, solved, cur), cur, 'Next repeated ' + cur);
  }
  console.log('puzzle sets move forward ok');
}

// The solve streak: +1 for each puzzle solved first time, a hint holds it, a wrong move or a shown
// solution breaks it at once; best kept; milestones at 10, 25, 50 and 100 give their achievement.
{
  const st = PG.fresh();
  const pz = (i) => ({ id: 'puzzle.s' + i, rating: 800, themes: ['fork'] });
  for (let i = 0; i < 9; i++) PG.puzzleFinished(st, pz(i), true, {}, day(1));
  assert.strictEqual(st.stats.puzzles.streak, 9);
  const r10 = PG.puzzleFinished(st, pz(9), true, {}, day(1));
  assert.deepStrictEqual(r10.streak, { n: 10, best: 10, milestone: 10 });
  assert(st.achievements['pstreak-10'] && r10.achievements.some((a) => a.id === 'pstreak-10'), 'ten in a row is an achievement');
  PG.puzzleFinished(st, pz(10), false, { hinted: true }, day(1));
  assert.strictEqual(st.stats.puzzles.streak, 10, 'a hint holds the streak');
  const br = PG.puzzleMiss(st);
  assert.deepStrictEqual(br, { lost: 10, best: 10 }, 'a wrong move breaks it and says how long it was');
  assert.strictEqual(st.stats.puzzles.streak, 0);
  const rs = PG.puzzleFinished(st, pz(11), false, {}, day(1));
  assert.strictEqual(rs.streak.n, 0, 'a shown solution counts as a miss');
  PG.puzzleFinished(st, pz(12), true, {}, day(1));
  assert.strictEqual(st.stats.puzzles.streak, 1);
  assert.strictEqual(st.stats.puzzles.bestStreak, 10, 'the best is kept');
  const back = PG.migrate(JSON.parse(JSON.stringify(st)));
  assert.strictEqual(back.stats.puzzles.bestStreak, 10, 'the streak is saved');
  console.log('puzzle streak ok');
}

// The words around every puzzle match what it asks: a checkmate puzzle never says "find the best
// move" or "look for checks, captures and threats", wherever it is opened; a tactic never promises
// a checkmate. Every key exists in English and the English says the right thing.
{
  const I = require('../../../packages/content/i18n/learn.json');
  const en = (k) => { const v = I[k.replace(/^learn\./, '')]; assert(v && v.en, 'no string ' + k); return v.en; };
  const puzzles = require('../../../packages/content/puzzles.json');
  let mates = 0;
  for (const p of puzzles) {
    const n = +((p.themes.find((t) => /^mateIn\d$/.test(t)) || 'x0').slice(6)) || 0;
    for (let step = 0; step < Math.max(1, n); step++) {
      const c = PG.puzzleCopy(p, step, step ? true : null);
      const all = ['white', 'black', 'intro', 'wrong', 'keep', 'solved', 'solvedMiss', 'hint'].map((k) => en(c[k]));
      if (n) {
        mates++;
        assert(/checkmate/i.test(en(c.white)) && /checkmate/i.test(en(c.intro)) && /checkmate|mate/i.test(en(c.solved)), p.id + ' talks about checkmate');
        assert(!all.some((s) => /best move|checks, captures and threats/i.test(s)), p.id + ' has generic text');
      } else assert(!all.some((s) => /checkmate/i.test(s)), p.id + ' promises a checkmate');
    }
  }
  assert.strictEqual(en(PG.puzzleCopy({ themes: ['mateIn3'] }, 0).intro).includes('{n}'), true, 'mate in N says how many moves');
  assert.strictEqual(PG.puzzleCopy({ themes: ['mateIn2'] }, 1, true).keep, 'learn.pz.keepMate1', 'one move left: finish it');
  assert.strictEqual(PG.puzzleCopy({ themes: ['mateIn2'] }, 0, false).hint, 'learn.pzh.mateQuiet', 'a quiet first move gets its own hint');
  console.log('puzzle words ok:', mates, 'checkmate steps');
}

// Two tabs on one device (app.js save/adopt): the stored copy from the other tab is folded in.
{
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const now = Date.parse('2026-12-22T09:00:00');
  // Both tabs read yesterday's save at the same moment, so both pay today's daily bonus.
  const start = PG.migrate(Object.assign(PG.fresh(), { coins: 1000, earned: { date: '2026-12-21', by: { daily: 20 }, n: { daily: 1 }, xp: {} } }));
  const baseOf = (s) => ({ coins: s.coins, xp: s.xp, earned: clone(s.earned) });
  const a = PG.migrate(clone(start)), b = PG.migrate(clone(start)), bBase = baseOf(b);
  PG.dailyBonus(a, now); PG.dailyBonus(b, now);
  // B also wins a game and solves a mini-game today, which A never saw
  PG.earn(b, 'game', 20, { times: 10, now });
  PG.earn(b, 'mini:knight-tour', 10, { cap: 50, now });
  const m = PG.mergeTabs(b, PG.migrate(clone(a)), bBase);
  assert.strictEqual(m.coins, 1000 + 20 + 20 + 10, 'the daily bonus is paid once; what B earned besides stays');
  assert.strictEqual(m.earned.n.daily, 1);
  assert.strictEqual(PG.dailyBonus(m, now).coins || 0, 0, 'no third bonus later that day');
  // A capped mini-game paid in both tabs stays inside its cap
  const c = PG.migrate(clone(start)), d = PG.migrate(clone(start)), dBase = baseOf(d);
  for (let i = 0; i < 5; i++) { PG.earn(c, 'mini:rush', 10, { cap: 50, now }); PG.earn(d, 'mini:rush', 10, { cap: 50, now }); }
  assert.strictEqual(PG.mergeTabs(d, PG.migrate(clone(c)), dBase).coins, 1000 + 50, 'one cap for both tabs');
  // An era stage passed in the other tab is kept even though this tab holds an older record
  const j1 = PG.migrate(clone(start)); j1.journey = { egypt: { stages: ['2026-12-20', '2026-12-21'], done: false } };
  const j2 = PG.migrate(clone(j1)); j2.journey.egypt.stages.push('2026-12-22');
  const mj = PG.mergeTabs(j1, PG.migrate(clone(j2)), baseOf(j1));
  assert.deepStrictEqual(mj.journey.egypt.stages, ['2026-12-20', '2026-12-21', '2026-12-22'], 'no stage lost');
  // A tab already on a newer day keeps that day's ledger (yesterday's would pay today's bonus again)
  const y = PG.migrate(clone(start)), t2 = PG.migrate(clone(start)), tBase = baseOf(t2);
  PG.dailyBonus(t2, now);
  const my = PG.mergeTabs(t2, y, tBase);
  assert.strictEqual(my.coins, 1020); assert.strictEqual(my.earned.date, '2026-12-22');
  // Season XP earned in this tab goes on top of the other tab's, like XP
  const sa = PG.migrate(clone(start)); sa.seasons = { s1: 500 }; sa.xp = 500;
  const sb = PG.migrate(clone(sa)), sbBase = Object.assign(baseOf(sb), { seasons: { s1: 500 } });
  sa.seasons.s1 += 100; sa.xp += 100; sb.seasons.s1 += 40; sb.xp += 40;
  const ms = PG.mergeTabs(sb, PG.migrate(clone(sa)), sbBase);
  assert.strictEqual(ms.xp, 640); assert.strictEqual(ms.seasons.s1, 640, 'season XP from both tabs');
  console.log('two tabs ok');
}

// The level road (December 2026): something new at every level from 2 to 50, at most one world
// (room, board and set) a level, chess ranks, a coin gift with each level, the next prize, and
// nothing a save already had is taken away by the re-pacing.
{
  const levelItems = catalog.items.filter((i) => i.unlock.type === 'level');
  for (let lv = 2; lv <= PG.ROAD_END; lv++) {
    const at = levelItems.filter((i) => i.unlock.level === lv);
    const worlds = new Set(at.map((i) => (PG.suiteOf(i) || {}).id).filter(Boolean));
    assert(worlds.size <= 1, 'level ' + lv + ' opens ' + worlds.size + ' worlds');
    assert(at.length || PG.rankAt(lv).title !== PG.rankAt(lv - 1).title, 'level ' + lv + ' brings nothing new');
  }
  assert(levelItems.every((i) => i.unlock.level <= PG.ROAD_END), 'every level item sits on the road');
  for (const k of [10, 20, 30, 40, 50]) assert(levelItems.some((i) => i.unlock.level === k && PG.suiteOf(i)), 'milestone ' + k + ' opens a world');
  // ranks
  assert.strictEqual(PG.levelFor(0).title, 'Pawn I');
  assert.strictEqual(PG.levelFor(PG.xpFor(7)).rank, 'knight');
  assert.strictEqual(PG.levelFor(PG.xpFor(50)).title, 'Grandmaster');
  assert.strictEqual(PG.levelFor(PG.xpFor(61)).stars, 2, 'a gold star every five levels past 50');
  // the gift: each level pays, milestones more, and the coins land in the purse
  const g = PG.fresh(); g.xp = PG.xpFor(9) + 5; g.earned.date = '2026-12-25';
  const before = g.coins;
  const r = PG.gameFinished(g, { mode: 'ai', level: 7, won: true, plies: 40, sans: [] }, Date.parse('2026-12-25T12:00:00'));
  assert.strictEqual(r.levelUp, 10);
  assert.strictEqual(r.levelCoins, PG.LEVEL_GIFT.milestone);
  assert.strictEqual(g.coins - before, r.levelCoins + r.coins, 'the gift and the game pay apart');
  // the next prize
  const n = PG.fresh(); const nr = PG.nextReward(n);
  assert.strictEqual(nr.level, 2); assert(nr.items.length && nr.xpLeft === PG.xpFor(2));
  n.xp = PG.xpFor(PG.ROAD_END); assert(PG.nextReward(n).star && PG.nextReward(n).level === PG.ROAD_END + PG.STAR_EVERY, 'past the road, the next gold star');
  // an old save keeps what it had reached under the old road; a new one does not get it early
  const lumen = catalog.items.find((i) => i.id === 'pieces.lumen.v1');
  assert(lumen.unlock.level > 22);
  const old = PG.migrate({ v: 1, xp: PG.xpFor(22) });
  assert(PG.isUnlocked(old, lumen) && PG.isUnlocked(old, catalog.items.find((i) => i.id === 'room.citadel.v1')), 'a level 22 save keeps Light and Void');
  const fresh22 = PG.migrate(Object.assign(PG.fresh(), { xp: PG.xpFor(22) }));
  assert(!PG.isUnlocked(fresh22, lumen), 'a save made on the new road waits for level ' + lumen.unlock.level);
  assert.strictEqual(PG.migrate(JSON.parse(JSON.stringify(old))).kept.length, old.kept.length, 'kept once');
  // reaching the level later does not announce a kept item again
  old.xp = PG.xpFor(lumen.unlock.level) - 1;
  const r2 = PG.gameFinished(old, { mode: 'ai', level: 7, won: true, plies: 40, sans: [] }, Date.parse('2026-12-26T12:00:00'));
  assert(!r2.unlocked.some((i) => i.id === lumen.id), 'no second reveal for a kept world');
  console.log('level road ok');
}

// Stars (wave 2): a win, no undo or hint, and a quick win, against each friend and champion; three on
// a champion open the Golden Rematch, whose clean win wins the trophy once.
{
  const T = Date.parse('2026-12-26T12:00:00');
  const s = PG.fresh(); s.earned.date = '2026-12-26';
  const win = (o) => PG.gameFinished(s, Object.assign({ mode: 'ai', level: 2, won: true, plies: 90, sans: [] }, o), T);
  let r = win({ undos: 1 });
  assert.deepStrictEqual(r.stars.have, [1, 0, 0]); assert.deepStrictEqual(r.stars.got, [0]);
  r = win({}); assert.deepStrictEqual(r.stars.got, [1], 'the clean win adds the second star');
  r = win({ plies: 50 }); assert.deepStrictEqual(r.stars.have, [1, 1, 1]);
  r = win({ plies: 50 }); assert.deepStrictEqual(r.stars.got, [], 'a star is earned once');
  assert(!PG.gameFinished(s, { mode: 'ai', level: 2, lost: true, plies: 40, sans: [] }, T).stars, 'no stars for a loss');
  assert(!win({ dojo: true, level: 7 }).stars && !win({ custom: true, level: 6 }).stars, 'no stars for dojo or set-up positions');
  // a champion: three stars open the rematch, and its clean win brings the trophy once
  r = win({ champion: true, era: 'egypt', plies: 50 });
  assert.strictEqual(r.goldenOpen, 'egypt'); assert(PG.goldenOpen(s, 'egypt'));
  assert.deepStrictEqual(PG.starsOf(s, 'friend:2'), [1, 1, 1], 'a champion keeps its own stars');
  assert(!win({ champion: true, era: 'egypt', golden: true, hints: 1 }).trophy, 'no trophy with a hint');
  r = win({ champion: true, era: 'egypt', golden: true });
  assert.strictEqual(r.trophy, 'egypt'); assert(s.trophies.egypt);
  assert(!win({ champion: true, era: 'egypt', golden: true }).trophy, 'one trophy an era');
  assert.strictEqual(PG.starTotal(s), 6);
  const back = PG.migrate(JSON.parse(JSON.stringify(s)));
  assert.deepStrictEqual(back.stars, s.stars); assert.deepStrictEqual(back.trophies, s.trophies);
  console.log('stars ok');
}

// Wave 3: the streak road and calendar, the weekly chest, tiered and hidden badges.
{
  const PM = ChacklateProgress(catalog, { missions });
  const s = PM.fresh();
  const at = (d) => Date.parse('2026-11-' + String(d).padStart(2, '0') + 'T12:00:00');
  let coins3 = 0;
  for (let d = 1; d <= 14; d++) {
    const r = PM.gameFinished(s, { mode: 'ai', level: 0, lost: true, plies: 10, sans: [] }, at(d));
    if (d === 3) { assert.strictEqual(r.streakMilestone.n, 3); coins3 = r.coins; }
    if (d === 4) assert(!r.streakMilestone);
    if (d === 14) assert.strictEqual(r.streakMilestone.n, 14);
  }
  assert(coins3 >= 30, 'the 3-day milestone pays coins');
  for (const id of ['streak-3', 'streak-7', 'streak-14', 'games-10']) assert(s.achievements[id], id);
  assert(!s.achievements['streak-30']);
  assert.strictEqual(PM.nextStreak(s).n, 30);
  assert.strictEqual(s.played.length, 14);
  const cal = PM.streakCalendar(s, at(14), 4);
  assert.strictEqual(cal.length, 28); assert.strictEqual(cal.filter((c) => c.played).length, 14);
  assert.strictEqual(cal.filter((c) => c.today).length, 1);
  assert.strictEqual(new Date(cal[0].date + 'T12:00').getDay(), 1, 'calendar starts on a Monday');
  // weekly chest: every mission done on 5 days of one week (Mon 2 Nov .. Sun 8 Nov 2026)
  const w = PM.fresh();
  let opened = 0;
  for (let d = 2; d <= 8; d++) {
    const ms = PM.missionList(w, at(d));
    const out = { xp: 0, coins: 0, levelUp: 0, achievements: [], unlocked: [], missions: [] };
    if (d === 4 || d === 7) continue;   // two days off
    w.missions.list.forEach((r) => { r.n = 99; r.done = true; });
    w.missions.bonus = false;
    const r = PM.gameFinished(w, { mode: 'ai', level: 0, won: true, plies: 10, sans: [] }, at(d));
    if (r.weekly) opened++;
    void ms; void out;
  }
  // the bonus fires through track(): set missions done manually above, the next tracked event closes the day
  const wk = PM.weekOf(w, at(8));
  assert.strictEqual(wk.days.length, 5); assert(wk.open); assert.strictEqual(opened, 1);
  assert.strictEqual(PM.weekOf(w, at(9)).days.length, 0, 'a new week starts empty');
  // hidden badges
  const h = PM.fresh();
  PM.gameFinished(h, { mode: 'ai', level: 1, won: true, reason: 'checkmate', plies: 41, firstIsMine: true, sans: ['e4', 'e5', 'f8=N', 'a6', 'exf7#'].concat(Array(36).fill('x')).slice(0, 40).concat(['exf7#']) }, Date.parse('2026-11-03T02:30:00'));
  for (const id of ['pawn-mate', 'under-promote', 'night-owl']) assert(h.achievements[id], id);
  assert(PM.ACHIEVEMENTS.filter((a) => a.secret).length >= 6);
  assert(PM.ACHIEVEMENTS.filter((a) => a.tier === 3).length >= 5);
  const m = PM.migrate(JSON.parse(JSON.stringify(s)));
  assert.deepStrictEqual(m.played, s.played); assert.strictEqual(m.streak.best, 14);
  console.log('wave 3 ok');
}
