// Two players on two "devices" (two pages) play through the page's live room: a friend code
// game to checkmate with a reaction, worldwide matchmaking with a resignation, and a game lost
// on time. Run after the build: node apps/web-prototype/test/online.e2e.js
// With RT=ws://127.0.0.1:8787 the pages are a plain site meeting through a local copy of the
// public relay (services/realtime: `npx wrangler dev`) instead of the stand-in room.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const html = fs.readFileSync(path.join(__dirname, '../dist/chackmate.html'));
const fake = fs.readFileSync(path.join(__dirname, 'fake-room.js'), 'utf8');

(async () => {
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(html); }).listen(0);
  const url = 'http://127.0.0.1:' + srv.address().port + '/';
  const browser = await chromium.launch({ args: ['--disable-3d-apis'] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  // a player who drops out may come back for 15 seconds here (55 in the game), and loses at 20 (60)
  await ctx.addInitScript('window.__SHOT = true; window.__awayMs = 20000;');
  const RT = process.env.RT || '';
  if (!RT) await ctx.addInitScript(fake);
  const open = async () => {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => console.error('page error:', e.message));
    await p.goto(url + (RT ? '?rt=' + RT : ''));
    await p.waitForFunction(() => window.ChacklateNet && ChacklateNet.available() && ChacklateNet.mode() === 'room', null, { timeout: 20000 });
    // Pages here share one browser's storage; give each its own Club id, as separate devices have.
    // A new player is offered the placement test once, on Home; say "skip" so it can't cover the cards.
    await p.waitForTimeout(1800);
    await p.evaluate(() => document.querySelectorAll('#modals [data-close]').forEach((b) => b.click()));
    await p.evaluate(() => { ChacklateClub.data().cid = Math.random().toString(36).slice(2, 12); delete ChacklateApp.state.settings.netName; ChacklateClub.publish(); });
    return p;
  };
  const inGame = (p) => p.waitForFunction(() => { const G = ChacklateApp.state.game; return G && G.kind === 'online' && G.online && !G.online.ended && !G.g.outcome; }, null, { timeout: 20000 });
  const color = (p) => p.evaluate(() => (ChacklateApp.state.game.human === 1 ? 'white' : 'black'));
  const moves = (p) => p.evaluate(() => ChacklateApp.state.game.g.uciMoves().join(' '));
  async function play(p, other, uci) {
    const n = (await moves(p)).split(' ').filter(Boolean).length;
    await p.evaluate((u) => { ChacklateApp.tap(u.slice(0, 2)); ChacklateApp.tap(u.slice(2, 4)); }, uci);
    await other.waitForFunction((k) => ChacklateApp.state.game.g.moves.length === k, n + 1, { timeout: 10000 });
  }
  const outcome = (p) => p.waitForFunction(() => { const G = ChacklateApp.state.game; return G && G.g.outcome && G.online.ended && G.g.outcome; }, null, { timeout: 15000 }).then((h) => h.jsonValue());

  // Both players press Start on the Table Joined card; the game begins once both have.
  const startBoth = async (x, y) => { for (const p of [x, y]) { await p.waitForSelector('#tb-start:not([disabled])', { timeout: 20000 }); await p.click('#tb-start'); } };
  // 1. A friend code: one device makes a game, the other joins with the code.
  const a = await open(), b = await open();
  // Through the screens, as a player would: Play a Friend, then Create table / Join.
  await a.click('#h-friend'); await a.click('label:has(input[name=frtc][value="3+2"])'); await a.click('#fr-create');
  const code = await (await a.waitForSelector('.code2')).textContent();
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.ok(await a.isDisabled('.sh-foot .cta'), 'Start waits for the friend');
  await b.click('#h-friend'); await b.click('[data-tab=join]'); await b.fill('#fr-code', code.toLowerCase()); await b.click('#fr-join');
  // Table Joined on both sides, with the other player's name
  await a.waitForSelector('.opp-line b'); await b.waitForSelector('.opp-line b');
  assert.strictEqual(await a.textContent('.opp-line b'), await b.evaluate(() => ChacklateApp.state.settings.netName));
  await startBoth(a, b);
  await inGame(a); await inGame(b);
  const [ca, cb] = [await color(a), await color(b)];
  assert.notStrictEqual(ca, cb, 'one white, one black');
  assert.strictEqual(await a.evaluate(() => ChacklateApp.state.game.online.tc), '3+2');
  const [w, k] = ca === 'white' ? [a, b] : [b, a];
  for (const [p, o, u] of [[w, k, 'e2e4'], [k, w, 'e7e5'], [w, k, 'f1c4'], [k, w, 'b8c6'], [w, k, 'd1h5'], [k, w, 'g8f6']]) await play(p, o, u);
  // a reaction reaches the other device as a bubble on the sender's card
  await k.evaluate(() => ChacklateNet.send({ type: 'emote', id: 'wow' }));
  await w.waitForSelector('.emote-bubble', { timeout: 5000 });
  assert.match(await w.textContent('.emote-bubble'), /Wow!/);
  // the reactions list works from the keyboard: focus goes in, Escape closes it and comes back
  await k.focus('#g-emote'); await k.keyboard.press('Enter');
  assert.ok(await k.evaluate(() => document.activeElement.matches('.emote-pop [data-emote]')), 'focus in the reactions list');
  await k.keyboard.press('ArrowDown');
  assert.strictEqual(await k.evaluate(() => document.activeElement.dataset.emote), 'luck');
  await k.keyboard.press('Escape');
  assert.deepStrictEqual(await k.evaluate(() => [!!document.querySelector('.emote-pop'), document.activeElement.id]), [false, 'g-emote']);
  await play(w, k, 'h5f7');
  const [ow, ok] = [await outcome(w), await outcome(k)];
  assert.deepStrictEqual([ow.result, ow.reason], ['1-0', 'checkmate']);
  assert.deepStrictEqual([ok.result, ok.reason], ['1-0', 'checkmate']);
  console.log('ok friend code game to checkmate, with a reaction');
  // The code made them friends in the Club, on both devices.
  const fw = await w.evaluate(() => ChacklateClub.data().friends.map((f) => f.name));
  assert.deepStrictEqual(fw, [await k.evaluate(() => ChacklateApp.state.settings.netName)]);
  assert.strictEqual((await k.evaluate(() => ChacklateClub.data().friends.length)), 1);
  console.log('ok friends from a code');
  // 2. A wrong code tells the player nobody is waiting.
  await b.evaluate(() => { document.querySelectorAll('.modal [data-close]').forEach((x) => x.click()); ChacklateNet.joinFriend('ZZZZZZ'); });
  await b.waitForFunction(() => /No game is waiting/.test(document.body.textContent), null, { timeout: 20000 });
  console.log('ok unknown code');

  // 3. Worldwide: two players seeking the same clock are paired.
  const c = await open(), d = await open();
  await c.evaluate(() => ChacklateNet.quickMatch('5+0'));
  await d.evaluate(() => ChacklateNet.quickMatch('5+0'));
  await inGame(c); await inGame(d);
  assert.notStrictEqual(await color(c), await color(d));
  const cw = (await color(c)) === 'white';
  await play(cw ? c : d, cw ? d : c, 'd2d4');
  await play(cw ? d : c, cw ? c : d, 'd7d5');
  await d.evaluate(() => ChacklateNet.send({ type: 'resign' }));
  const [rc, rd] = [await outcome(c), await outcome(d)];
  assert.strictEqual(rc.reason, 'resignation'); assert.strictEqual(rd.reason, 'resignation');
  assert.strictEqual(rc.result, cw ? '1-0' : '0-1');
  console.log('ok worldwide pairing and resignation');
  // A world game moves the Club rating on this device; the winner goes up, the loser down. (Pages
  // here share one browser's storage, which keeps two tabs of one player in step, so read each
  // page's own result rather than the stored rating.)
  const delta = async (p) => p.evaluate(() => ChacklateApp.state.game.online.ratingDelta);
  const [wd, ld] = [await delta(c), await delta(d)];   // d resigned, so c won whatever its colour
  assert.ok(wd > 0 && ld < 0, JSON.stringify([wd, ld]));
  console.log('ok world game rated in the Club');

  // 4. The clock: a player who runs out of time loses on both devices. The same two pages that
  // played the first game play again: a finished game never blocks the next one.
  const e = a, f = b;
  for (const p of [e, f]) await p.evaluate(() => document.querySelectorAll('#modals [data-close]').forEach((x) => x.click()));
  await e.evaluate(() => ChacklateNet.createFriend({ tc: '10+0', rule: 'standard', undo: 0 }));
  const code2 = await (await e.waitForSelector('.code2')).textContent();
  await f.evaluate((x) => ChacklateNet.joinFriend(x), code2);
  // A third player with the same code finds the table full, and the seat stays with the friend.
  await e.waitForSelector('.opp-line b');
  const seated = await e.textContent('.opp-line b');
  const third = await open();
  await third.evaluate((x) => ChacklateNet.joinFriend(x), code2);
  await third.waitForFunction(() => /already started/.test(document.getElementById('toasts').textContent), null, { timeout: 15000 });
  assert.ok(!(await third.$('#tb-start')), 'no Start for a third player');
  assert.strictEqual(await e.textContent('.opp-line b'), seated);
  await third.close();
  console.log('ok a full table turns a third player away');
  await startBoth(e, f);
  await inGame(e); await inGame(f);
  const ew = (await color(e)) === 'white';
  const [W, B] = ew ? [e, f] : [f, e];
  await play(W, B, 'g1f3'); await play(B, W, 'g8f6');
  // What the other side puts in its presence is checked: a move out of turn, an illegal move,
  // malformed values and a draw with no reason behind it change nothing on this page.
  const cheat = (p, patch) => p.evaluate((x) => ChacklateNet._relay.state().game.room.presence(x), patch);
  const still = async (n) => { await W.waitForTimeout(1200); assert.deepStrictEqual(await W.evaluate(() => [ChacklateApp.state.game.g.moves.length, !!ChacklateApp.state.game.online.ended]), [n, false]); };
  await cheat(B, { moves: 'g1f3 g8f6 e2e4' });
  await cheat(B, { moves: 123, clock: 'x', emote: { id: '<b>hi</b>', n: 99 }, toss: 7, undo: 'x', drawOffer: 'x', drawAccept: {}, end: 'x' });
  await cheat(B, { end: { result: '1/2-1/2', reason: null } });
  await still(2);
  assert.strictEqual(await W.evaluate(() => document.querySelectorAll('.emote-bubble').length), 0);
  await cheat(B, { end: null, moves: 'g1f3 g8f6', clock: { w: 600000, b: 600000 } });
  await play(W, B, 'e2e4');
  await cheat(B, { moves: 'g1f3 g8f6 e2e4 e8e6' });
  await still(3);
  await play(B, W, 'e7e5');
  console.log('ok out-of-turn, illegal and malformed moves from the other side are ignored');
  // White thinks for "ten minutes".
  await W.evaluate(() => { ChacklateNet._relay.state().game.clock.w = 300; });
  const [tw, tb] = [await outcome(W), await outcome(B)];
  assert.deepStrictEqual([tw.result, tw.reason], ['0-1', 'timeout']);
  assert.deepStrictEqual([tb.result, tb.reason], ['0-1', 'timeout']);
  console.log('ok time runs out, in a second game on the same pages');
  // Names: only the made-up ones show; anything typed reads "Player".
  assert.strictEqual(await e.evaluate(() => [ChacklateKidName('Brave Otter'), ChacklateKidName('text me 9876543210'), ChacklateKidName('Brave <b>Otter</b>')].join('|')), 'Brave Otter|Player|Player');
  console.log('ok only made-up names');

  // 4b. Play Online's lobby: a hosted table with Three-check and one take-back each is listed,
  // another player joins it from the list, and a take-back goes through on both pages.
  for (const p of [c, d]) await p.evaluate(() => document.querySelectorAll('#modals [data-close]').forEach((x) => x.click()));
  await c.evaluate(() => __modal.world());
  await c.click('#lb-host');
  await c.click('#htrule .dd-btn'); await c.click('#htrule label:has(input[value=threecheck])');
  await c.click('label:has(input[name=httc][value="5+0"])'); await c.click('label:has(input[name=htundo][value="1"])');
  await c.click('#ht-go');
  await c.waitForSelector('.code2');
  await d.evaluate(() => __modal.world());
  await d.waitForSelector('.lb-row [data-join]', { timeout: 10000 });
  assert.match(await d.textContent('.lb-row'), /Three-check/);
  assert.match(await d.textContent('#lb-count'), /1 table available/);
  // the filters hide it and bring it back
  await d.click('#lb-rule .dd-btn'); await d.click('#lb-rule label:has(input[value=koth])');
  await d.waitForSelector('.lb-empty'); await d.click('#lb-rule label:has(input[value=koth])');
  await d.waitForSelector('.lb-row [data-join]');
  await d.click('.lb-row [data-join]');
  await startBoth(c, d);
  await inGame(c); await inGame(d);
  assert.strictEqual(await c.evaluate(() => ChacklateApp.state.game.g.variant), 'threecheck');
  assert.strictEqual(await d.evaluate(() => ChacklateApp.state.game.g.variant), 'threecheck');
  // the listing is gone once the table filled
  assert.strictEqual(await d.evaluate(() => ChacklateNet.tables().length), 0);
  const cW = (await color(c)) === 'white';
  const [LW, LB] = cW ? [c, d] : [d, c];
  await play(LW, LB, 'e2e4'); await play(LB, LW, 'e7e5'); await play(LW, LB, 'g1f3');
  assert.ok(await LW.isEnabled('#g-undo'), 'take back offered');
  // White takes back Nf3: both pages are back to two moves and it is White's turn again
  await LW.click('#g-undo');
  for (const p of [LW, LB]) await p.waitForFunction(() => ChacklateApp.state.game.g.moves.length === 2, null, { timeout: 10000 });
  assert.ok(await LW.isDisabled('#g-undo'), 'only one take-back');
  await play(LW, LB, 'b1c3');
  assert.strictEqual(await LB.evaluate(() => ChacklateApp.state.game.g.uciMoves().join(' ')), 'e2e4 e7e5 b1c3');
  await LB.evaluate(() => ChacklateNet.send({ type: 'resign' }));
  await outcome(LW); await outcome(LB);
  console.log('ok lobby table: listed, filtered, joined, Three-check, one take-back each');

  // 6. Coming back: a reloaded page and a closed tab pick the game up again; a player who never
  // comes back loses once the time is up, and the next visit says so.
  // The pages of the finished games close first: a browser with many busy tabs stops drawing some of them.
  for (const p of [a, b, c, d]) await p.close();
  const h = await open(), i = await open();
  await h.evaluate(() => ChacklateNet.createFriend({ tc: '5+3', rule: 'standard', undo: 0 }));
  const code3 = await (await h.waitForSelector('.code2')).textContent();
  await i.evaluate((x) => ChacklateNet.joinFriend(x), code3);
  await startBoth(h, i);
  await inGame(h); await inGame(i);
  let [RW, RB] = (await color(h)) === 'white' ? [h, i] : [i, h];
  await play(RW, RB, 'e2e4'); await play(RB, RW, 'e7e5');
  // White reloads: Black sees the countdown, White is offered the game back
  await RW.reload();
  await RB.waitForFunction(() => /Opponent away · 0:\d\d/.test(document.getElementById('g-chip').textContent), null, { timeout: 10000 });
  await RW.waitForSelector('#rs-go', { timeout: 20000 });
  assert.match(await RW.textContent('.modal'), /Time left to come back/);
  await RW.click('#rs-go');
  await inGame(RW);
  assert.strictEqual(await color(RW), 'white');
  assert.strictEqual(await moves(RW), 'e2e4 e7e5');
  await play(RW, RB, 'g1f3');
  await RB.waitForFunction(() => !/away/.test(document.getElementById('g-chip').textContent), null, { timeout: 10000 });
  await play(RB, RW, 'b8c6');
  console.log('ok reload and resume');
  // Black closes the tab and opens the game again in a new one
  await RB.close();
  RB = await open();
  await RB.waitForSelector('#rs-go', { timeout: 20000 });
  await RB.click('#rs-go');
  await inGame(RB);
  assert.strictEqual(await color(RB), 'black');
  assert.strictEqual(await moves(RB), 'e2e4 e7e5 g1f3 b8c6');
  await play(RW, RB, 'f1b5'); await play(RB, RW, 'a7a6');
  console.log('ok closed tab, game picked up in a new tab');
  // Black leaves for good: White wins once the time is up, and Black's next visit is told.
  await RB.close();
  const gone = await outcome(RW).catch(() => null) || await outcome(RW);
  assert.deepStrictEqual([gone.result, gone.reason], ['1-0', 'abandoned']);
  const back = await open();
  await back.waitForFunction(() => /ended while you were away/.test(document.body.textContent), null, { timeout: 15000 });
  assert.strictEqual(await back.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('chackmate.online.')).length), 0);
  console.log('ok no reconnect in time: the game is lost, and the next visit says so');

  // 5. A page with no live room (a downloaded file) still offers the buttons and says why they cannot work.
  const lone = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await lone.addInitScript('window.__SHOT = true;');
  const g = await lone.newPage();
  await g.goto(url);
  await g.waitForFunction(() => window.__go);
  await g.evaluate(() => document.querySelectorAll('#modals [data-close]').forEach((b) => b.click()));
  await g.waitForTimeout(500);
  await g.click('#h-friend');
  // without a live room, Play a Friend opens on taking turns on this device
  await g.waitForSelector('#fr-local');
  console.log('ok no live room: take turns on this device');

  await browser.close(); srv.close();
  console.log('online e2e: all passed');
})().catch((e) => { console.error(e); process.exit(1); });
