// Online play without the game server: friend codes and worldwide matchmaking over the
// published page's live room (the `room` capability, the same link Jong Club's code tables
// use). net.js stays in charge whenever a Chackmate game server is connected; this file only
// takes over when none is, so the backend can be swapped for the server in India at launch
// without touching the game screens.
//
// Each player keeps the whole game in their room presence (absolute state: the moves so far,
// both clocks, a result), and each side checks the other's moves with the shared engine.
// Nothing typed is ever sent: names are made up, and the only messages are preset reactions.
(function () {
  'use strict';
  const A = () => window.ChacklateApp;
  const t = (k, v) => ChacklateI18n.t(k, v);
  const server = window.ChacklateNet || null;
  const serverOn = () => !!(server && server.available());

  // Every online game is timed, ten minutes a side at most.
  const TIME_CONTROLS = ['3+2', '5+0', '5+3', '10+0'];
  // The ways to play a table can be set to: chess and the four variations the shared engine plays
  // with ordinary pieces (Xiangqi has its own board and stays on one device).
  const RULES = ['standard', 'chess960', 'koth', 'threecheck', 'chaturanga'];
  const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const FIRST_MOVE_MS = 30000;   // each side has this long for its first move, or the game is called off
  const TOSS_MS = 15000;         // a friend's table adds this for the pick-a-hand before the first move
  const AWAY_MS = (window.__SHOT && window.__awayMs) || 60000;   // an opponent who leaves for this long loses the game (tests shorten it)
  // A player whose line drops, or who closes or reloads the page, may come back to the game for this
  // long (a little less than AWAY_MS, so both pages agree on who lost when nobody comes back).
  const RESUME_MS = AWAY_MS - 5000;
  const SAVE_KEY = 'chackmate.online.';   // + the player's id for the game: two tabs may each play one
  const FLAG_GRACE_MS = 3000;    // how far past zero an opponent's clock runs here before we call it
  const LATENCY_MS = 2000;       // the most an opponent's own clock report may give back for the network
  const ADJ = ['Brave', 'Clever', 'Happy', 'Swift', 'Quiet', 'Lucky', 'Bright', 'Gentle', 'Bold', 'Merry', 'Sunny', 'Witty', 'Calm', 'Jolly', 'Kind', 'Nimble'];
  const ANIMAL = ['Otter', 'Panda', 'Falcon', 'Koala', 'Tiger', 'Dolphin', 'Fox', 'Owl', 'Rabbit', 'Lynx', 'Turtle', 'Robin', 'Badger', 'Heron', 'Bear', 'Yak'];

  // link: 'connecting' until the page's live room answers, then 'ready', or 'unavailable' for good.
  let link = 'connecting', linkWaiters = [];
  const lobbyFns = new Set();
  let lobby = null, ready = false, game = null, seek = null, hosting = null, waitModal = null, ticker = null;

  // ---------------------------------------------------------------- the link
  // One try at a time. A page that could not reach the room at load (no network yet, the relay
  // briefly down) tries again when the device comes back online or the player returns to the tab,
  // so online play does not stay Coming soon until a reload.
  let dialling = false, lastTry = 0;
  async function connect() {
    if (dialling || lobby) return;
    dialling = true; lastTry = Date.now();
    try { await openLobby(); } finally { dialling = false; }
  }
  const tryAgain = () => { if (link === 'unavailable' && !lobby && !dialling && Date.now() - lastTry > 20000) connect(); };
  addEventListener('online', () => { lastTry = 0; tryAgain(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tryAgain(); });
  async function openLobby() {
    let c = null;
    // The live room only exists inside the published preview, which always runs in a frame. A page
    // that is the top window (the public site before its game server, a downloaded file) has none,
    // so it says so at once and the online cards show Coming soon.
    let framed = true;
    try { framed = window.top !== window.self; } catch (e) { framed = true; }
    // On its own site the page meets players through the Chackmate relay (wsroom.js) instead.
    const RT = window.ChacklateRT;
    if (!framed && !window.claude) {
      if (!RT || !RT.url()) return setLink('unavailable');
      try { lobby = await RT.lobby(); } catch (e) { lobby = null; }
      if (!lobby) return setLink('unavailable');
    } else {
      // The page's runtime arrives a moment after load, or never when the file is opened on its own.
      for (let i = 0; i < 20 && !c; i++) {
        const g = window.claude;
        if (g && typeof g.use === 'function') c = g;
        else await new Promise((r) => setTimeout(r, 500));
      }
      if (!c) return setLink('unavailable');
      try { lobby = await c.use('room'); } catch (e) { lobby = null; }
      if (!lobby) return setLink('unavailable');
    }
    lobby.onConnection((on) => {
      const was = ready; ready = on;
      if (on) { setLink('ready'); clubCard(); setTimeout(offerResume, 300); }
      if (was !== on) redrawCards();
    }, () => { ready = false; setLink('unavailable'); });
    // A room that never says it is connected is as good as none.
    setTimeout(() => { if (link === 'connecting') setLink('unavailable'); }, 15000);
    lobby.onPeers(() => { if (seek) matchmake(); for (const f of [...lobbyFns]) { try { f(); } catch (e) { /* a closed list */ } } });
    clearInterval(ticker);
    ticker = setInterval(tick, 250);
  }

  function setLink(v) {
    if (link === v || (link === 'ready' && v === 'unavailable' && ready)) return;
    const was = link;
    link = v;
    // The online cards on Home, Play and the Club follow: Coming soon once the room cannot be reached.
    if (v === 'unavailable' && was === 'connecting') setTimeout(redrawCards, 0);
    const w = linkWaiters; linkWaiters = [];
    if (v !== 'connecting') for (const f of w) f(v === 'ready');
  }
  // Home's and Play's online cards show the link as it is now. A card open on top (the daily bonus,
  // the placement offer) is left alone, and the cards are redrawn once it closes.
  let redrawWait = null;
  function redrawCards() {
    clearTimeout(redrawWait); redrawWait = null;
    if (serverOn() || !A() || !['home', 'play'].includes(A().state.screen)) return;
    if (document.querySelector('.modal')) { redrawWait = setTimeout(redrawCards, 1000); return; }
    A().go(A().state.screen);
  }
  // Resolves true once the room is connected, false when it cannot be.
  function whenReady() { return ready ? Promise.resolve(true) : link === 'unavailable' ? Promise.resolve(false) : new Promise((r) => linkWaiters.push(r)); }
  // Online buttons always work: while the room is still connecting they wait for it, with a note.
  async function needLink(go) {
    if (ready) return go();
    showWait(A().waitSheet({ medals: 'crowns', title: t('online.connecting'), sub: t('online.connectingSub'), waiting: ' ', buttons: '<button class="cta2" data-close>' + t('common.cancel') + '</button>' }));
    const m = waitModal;
    const ok = await whenReady();
    if (waitModal !== m) return;   // cancelled
    closeWait(true);
    if (ok) return go();
    A().modal('<h2>' + t('online.soonTitle') + '</h2><p class="sub">' + t('online.soonSub') + '</p>' +
      '<div class="row"><button class="btn primary" data-close>' + t('common.ok') + '</button></div>');
  }

  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function myPeer(room) { const p = room.peers().find((x) => x.isMe && x.sameTab); return p ? p.peer : null; }
  // The Club's card in the lobby (club.js): a made-up name, a country and ratings, never a city.
  const Club = () => window.ChacklateClub;
  function clubCard() { if (Club()) { nickname(); Club().publish(); } }
  // A made-up player name, so nobody can tell who a child is from it.
  function nickname() {
    const st = A().state;
    if (!st.settings.netName) { st.settings.netName = ADJ[Math.floor(Math.random() * ADJ.length)] + ' ' + ANIMAL[Math.floor(Math.random() * ANIMAL.length)]; A().save(); }
    return st.settings.netName;
  }
  // Another player's name shows only when it is one of the made-up names (two words from the
  // lists above): nothing typed (a real name, a phone number, a rude word) reaches a child.
  const kidName = (s) => { const m = typeof s === 'string' && /^([A-Z][a-z]+) ([A-Z][a-z]+)$/.exec(s); return m && ADJ.includes(m[1]) && ANIMAL.includes(m[2]) ? m[0] : 'Player'; };
  window.ChacklateKidName = kidName;
  const clean = (s) => kidName(s);
  const newCode = () => Array.from({ length: 6 }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('');
  const parseTc = (tc) => { const [m, s] = tc.split('+').map(Number); return { base: m * 60000, inc: s * 1000 }; };
  // The rating pool of a time control, as the server counts it.
  const poolFor = (tc) => { const { base, inc } = parseTc(tc); const est = base / 1000 + 40 * inc / 1000; return est < 180 ? 'bullet' : est < 480 ? 'blitz' : 'rapid'; };
  // A table's rules: the clock, the way to play and whether each player may take back one move.
  // Anything another page sends is checked against these lists before it is used.
  const tableRules = (o) => { o = o && typeof o === 'object' ? o : { tc: o }; return { tc: TIME_CONTROLS.includes(o.tc) ? o.tc : '5+3', rule: RULES.includes(o.rule) ? o.rule : 'standard', undo: o.undo === 1 ? 1 : 0 }; };
  const goodRules = (o) => !!o && TIME_CONTROLS.includes(o.tc) && RULES.includes(o.rule) && (o.undo === 0 || o.undo === 1);
  // Where a game starts: Chess960 deals one of its 960 back rows (never number 518, the usual start).
  function startFen(rule, n960) {
    const E = A().E;
    if (rule === 'chess960') return E.chess960Fen(n960);
    return rule === 'standard' ? E.START_FEN : E.VARIANTS[rule].start;
  }
  const deal960 = () => { let n = Math.floor(Math.random() * 959); if (n >= 518) n++; return n; };
  const good960 = (rule, n) => (rule === 'chess960' ? Number.isInteger(n) && n >= 0 && n < 960 : n === undefined || n === null || n === -1);
  const facts = (r) => [['bolt', r.tc.replace('+', ' + '), t('play.clock')], ['pawn', A().ruleName(r.rule), t('menu.gameType')], ['undo', t(r.undo ? 'online.undoOnce' : 'online.undoNone'), t('online.undoLabel')]];

  // One online game at a time: a new table or search waits until the one on the board is over.
  function busy() {
    if (!game || game.ended) return false;
    A().toast(t('online.finishFirst'), 'bad');
    if (A().backToGame) A().backToGame();
    return true;
  }

  // ---------------------------------------------------------------- worldwide matchmaking
  // Seekers wait in the lobby with their time control in presence. Every page sorts the
  // seekers the same way and pairs them two by two; a pair meets in a room named after both.
  function quickMatch(tc) {
    if (busy()) return true;
    if (!ready) { needLink(() => quickMatch(tc)); return true; }
    tc = TIME_CONTROLS.includes(tc) ? tc : '5+3';
    cancelAll();
    seek = { tc, since: Date.now(), tried: new Set() };
    lobby.presence({ seek: { tc, at: Date.now() }, app: 'chackmate' }).catch(() => {});
    showWait(A().waitSheet({ medals: 'crowns', title: t('play.w.title'), sub: tc.replace('+', ' + ') + ' · ' + t('online.world'), waiting: t('menu.searching'), timer: true,
      buttons: '<button class="cta2" data-close>' + t('common.cancel') + '</button><button class="cta" id="sk-ai">' + t('online.computer') + '</button>' }),
    (m) => {
      m.timer = setInterval(() => { const s = Math.floor((Date.now() - seek.since) / 1000), el = m.querySelector('#sk-t'); if (el && seek) el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }, 1000);
      m.querySelector('#sk-ai').onclick = () => { m.close(); A().quickPlayOffline(); };
    });
    matchmake();
    return true;
  }
  function matchmake() {
    if (!seek || seek.pairing || !lobby) return;
    const me = myPeer(lobby);
    if (!me) return;
    const peers = lobby.peers();
    const list = peers.filter((p) => p.kind === 'viewer' && p.presence && p.presence.seek && p.presence.seek.tc === seek.tc && !seek.tried.has(p.peer) || (p.isMe && p.sameTab))
      .map((p) => p.peer).sort();
    const i = list.indexOf(me), j = i ^ 1;
    if (i < 0 || j >= list.length) return;
    const other = list[j];
    // Each pairing meets in its own room: the two seeks' start times go into the name, so two
    // players who meet again straight away never land in their last game's room.
    const at = (peer) => { const p = peers.find((x) => x.peer === peer); const v = p && p.presence && p.presence.seek && p.presence.seek.at; return Number.isFinite(v) ? v : 0; };
    const code = 'W' + (hash([me + ':' + at(me), other + ':' + at(other)].sort().join('|')).toString(36).toUpperCase() + 'XXXXX').slice(0, 5);
    seek.pairing = other;
    meet(code, { tc: seek.tc, rule: 'standard', undo: 0, host: me < other, expect: other, kind: 'world' });
  }

  // ---------------------------------------------------------------- tables
  // A friend's table is private: only its code brings someone in. An online table is listed in
  // the lobby for anyone to join. Both wait until the two players have pressed Start.
  function createFriend(rules) { return openTable(rules, 'friend'); }
  function hostTable(rules) { return openTable(rules, 'table'); }
  function openTable(rules, kind) {
    if (busy()) return true;
    if (!ready) return needLink(() => openTable(rules, kind));
    cancelAll();
    meet(newCode(), Object.assign(tableRules(rules), { host: true, expect: null, kind }));
  }
  function joinFriend(code) { return joinAt(code, null, 'friend'); }
  // A table from the lobby's list: its host's page, and its code.
  function joinTable(code, peer) { return joinAt(code, peer, 'table'); }
  function joinAt(code, peer, kind) {
    if (busy()) return true;
    if (!ready) return needLink(() => joinAt(code, peer, kind));
    code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    cancelAll();
    meet(code, { host: false, expect: peer || null, kind });
  }

  // The open tables in the lobby, for Play Online's list: only what checks out, never this page's own.
  function tables() {
    if (!lobby) return [];
    let peers = [];
    try { peers = lobby.peers(); } catch (e) { return []; }
    const out = [], seen = new Set();
    for (const p of peers) {
      const tb = p.presence && p.presence.table, c = (p.presence && p.presence.club) || {};
      if (p.isMe || p.kind !== 'viewer' || !tb || typeof tb !== 'object' || typeof tb.code !== 'string' || !/^[A-Z0-9]{6}$/.test(tb.code) || seen.has(tb.code) || !goodRules(tb)) continue;
      seen.add(tb.code);
      const r = c.r && typeof c.r === 'object' ? c.r[poolFor(tb.tc)] : null;
      out.push({ peer: p.peer, code: tb.code, tc: tb.tc, rule: tb.rule, undo: tb.undo, at: Number.isFinite(tb.at) ? tb.at : 0,
        name: clean(c.name), cc: typeof c.cc === 'string' && /^[A-Z]{2}$/.test(c.cc) ? c.cc : null, rating: Number.isFinite(r) ? Math.max(400, Math.min(2400, Math.round(r))) : 1500 });
    }
    return out;
  }
  // Play Online's list redraws whenever someone opens, fills or closes a table.
  function onLobby(fn) { lobbyFns.add(fn); return () => lobbyFns.delete(fn); }
  // The lobby lists this page's online table while it waits for a player, and drops it once one sits down.
  function listTable(h, on) {
    if (!lobby || h.kind !== 'table') return;
    lobby.presence({ table: on ? { code: h.code, tc: h.tc, rule: h.rule, undo: h.undo, at: h.since } : null }).catch(() => {});
  }

  // Opens the game room and waits for the other player. The host deals the colours and starts.
  // o: { tc, rule, undo, host, expect, kind: 'friend' | 'table' | 'world' }
  async function meet(code, o) {
    const world = o.kind === 'world';
    let room;
    try { room = await lobby.join('cm-' + code.toLowerCase()); } catch (e) { room = null; }
    if (!room) { if (world) { if (seek) { seek.tried.add(o.expect); seek.pairing = null; } return; } return A().toast(t('online.roomFail'), 'bad'); }
    const me = myPeer(room) || myPeer(lobby);
    const h = { pid: newPid(), code, tc: o.tc || null, rule: o.rule || 'standard', undo: o.undo || 0, host: o.host, expect: o.expect, kind: o.kind, world, room, me, since: Date.now(), unsub: null, opp: null, oppName: '', myReady: false };
    hosting = h;
    const cc = Club() ? Club().card() : {};
    room.presence(Object.assign({ role: o.host ? 'host' : 'guest', pid: h.pid, name: nickname(), cid: cc.cid || null, cc: cc.cc || null, r: cc.r || null, ready: null },
      o.host ? { tc: h.tc, rule: h.rule, undo: h.undo } : { tc: null })).catch(() => {});
    if (!world && o.host) { hostWaits(h); listTable(h, true); }
    else if (!world) showWait(A().waitSheet({ medals: h.kind === 'table' ? 'crowns' : 'medals', title: t('online.joining', { code }), code, waiting: t('online.waiting'), buttons: '<button class="cta2" data-close>' + t('common.cancel') + '</button>' }));
    h.unsub = room.onPeers(() => lookAtRoom(h));
    lookAtRoom(h);
    // A worldwide partner who never turns up is skipped; a code with nobody behind it is reported.
    if (world || !o.host) setTimeout(() => {
      if (hosting !== h || h.opp || (game && !game.ended)) return;
      if (world) { hosting = null; if (h.unsub) h.unsub(); room.leave().catch(() => {}); if (seek) { seek.tried.add(o.expect); seek.pairing = null; matchmake(); } return; }
      cancelAll(); A().toast(t(h.kind === 'table' ? 'online.tableGone' : 'online.noGame', { code }), 'bad');
    }, world ? 8000 : 12000);
  }

  // The host's card while the table is empty: the code to share, the rules, Start not yet possible.
  function hostWaits(h) {
    const table = h.kind === 'table';
    showWait(A().waitSheet({ medals: table ? 'crowns' : 'medals', title: t(table ? 'online.tableWaitTitle' : 'menu.fr.waitTitle'), sub: t(table ? 'online.tableWaitSub' : 'online.shareSub2'), code: h.code, copy: table ? null : 'fc-copy',
      waiting: t(table ? 'online.tableWaiting' : 'menu.fr.waiting'), facts: facts(h),
      buttons: '<button class="cta2" data-close>' + t('common.cancel') + '</button><button class="cta" disabled>' + A().crownIco() + ' ' + t('menu.startGame') + '</button>' }),
    (m) => { const b = m.querySelector('#fc-copy'); if (b) b.onclick = () => { try { navigator.clipboard.writeText(h.code); A().toast(t('online.copied')); } catch (e) { /* clipboard blocked */ } }; });
  }
  // Both players see who sat down and the rules, and press Start; the game begins when both have.
  function bothSeated(h) {
    showWait(A().waitSheet({ medals: h.kind === 'table' ? 'crowns' : 'medals', title: t('online.joinedTitle'), sub: t('online.joinedSub'), code: h.code, opponent: h.oppName, facts: facts(h),
      buttons: '<button class="cta2" data-close>' + t('common.cancel') + '</button><button class="cta" id="tb-start">' + A().crownIco() + ' ' + t('menu.startGame') + '</button>' }),
    (m) => {
      const b = m.querySelector('#tb-start');
      b.onclick = () => {
        A().AU.play('tap');
        h.myReady = true;
        b.disabled = true; b.textContent = t('online.readyWait', { name: h.oppName });
        h.room.presence({ ready: true }).catch(() => {});
        lookAtRoom(h);
      };
    });
  }

  function lookAtRoom(h) {
    if (hosting !== h || (game && !game.ended)) return;
    const peers = h.room.peers().filter((p) => !(p.isMe && p.sameTab) && p.kind === 'viewer');
    if (h.host) {
      const guests = peers.filter((p) => p.presence && p.presence.role === 'guest' && (!h.expect || p.peer === h.expect));
      // The player who sat down first keeps the seat; anyone else with the code finds the table full.
      const guest = guests.find((p) => p.peer === h.opp) || guests[0];
      if (h.world) { if (guest) deal(h, guest); return; }
      if (!guest) {
        // The player who sat down left again: the table is open once more.
        if (h.opp) { h.opp = null; h.myReady = false; h.room.presence({ ready: null, seat: null }).catch(() => {}); hostWaits(h); listTable(h, true); }
        return;
      }
      if (h.opp !== guest.peer) { h.opp = guest.peer; h.oppName = clean(guest.presence.name); h.myReady = false; h.room.presence({ seat: guest.peer }).catch(() => {}); listTable(h, false); bothSeated(h); }
      if (h.myReady && guest.presence.ready === true) deal(h, guest);
      return;
    }
    const host = peers.find((p) => p.presence && p.presence.role === 'host' && (!h.expect || p.peer === h.expect));
    if (!host) { if (h.opp) { cancelAll(); A().toast(t('online.hostLeft'), 'bad'); } return; }
    const hp = host.presence;
    // Another player already has the seat at this table: it is full.
    if (!h.world && typeof hp.seat === 'string' && hp.seat !== h.me && !hp.start) { cancelAll(); A().toast(t(h.kind === 'table' ? 'online.tableGone' : 'online.started'), 'bad'); return; }
    const s = hp.start;
    if (s && typeof s === 'object') {
      const r = { tc: s.tc, rule: s.rule || 'standard', undo: s.undo || 0 };
      if ((s.white === h.me || s.black === h.me) && goodRules(r) && good960(r.rule, s.n960) && typeof s.id === 'string' && !(game && game.id === s.id.slice(0, 40)))
        return begin(h, { id: s.id.slice(0, 40), tc: r.tc, rule: r.rule, n960: r.rule === 'chess960' ? s.n960 : -1, undo: r.undo, white: s.white, black: s.black, picker: s.picker === h.me || s.picker === host.peer ? s.picker : host.peer }, host);
      if (!(s.white === h.me || s.black === h.me)) { cancelAll(); A().toast(t('online.started'), 'bad'); }
      return;
    }
    // The host's table: its rules, and Start for this player too.
    if (!h.world && !h.opp) {
      const r = { tc: hp.tc, rule: hp.rule || 'standard', undo: hp.undo || 0 };
      if (!goodRules(r)) return;
      Object.assign(h, r);
      h.opp = host.peer; h.oppName = clean(hp.name);
      bothSeated(h);
    }
  }

  // The host deals: colours at random, a Chess960 row, and which friend picks a hand.
  function deal(h, guest) {
    const meWhite = Math.random() < 0.5;
    const start = { id: h.code + '-' + Date.now().toString(36), tc: h.tc, rule: h.rule, undo: h.undo, n960: h.rule === 'chess960' ? deal960() : -1,
      white: meWhite ? h.me : guest.peer, black: meWhite ? guest.peer : h.me, picker: Math.random() < 0.5 ? h.me : guest.peer };
    h.room.presence({ start }).catch(() => {});
    begin(h, start, guest);
  }

  function begin(h, start, opp) {
    closeWait(true);
    if (game && game.unsub) game.unsub();   // the last game's room stops talking to this one
    if (h.world) lobby.presence({ seek: null }).catch(() => {});
    listTable(h, false);
    seek = null; hosting = null;
    if (h.unsub) h.unsub();
    const color = start.white === h.me ? 'white' : 'black';
    const { base, inc } = parseTc(start.tc);
    const op = opp.presence || {};
    // A friend's code puts each player on the other's friends list; games with players from the
    // lobby (quick match or an online table) are rated on this device.
    const rated = h.kind !== 'friend';
    if (!rated && Club()) Club().addFriend({ cid: op.cid, name: op.name, cc: op.cc, r: op.r });
    game = {
      id: start.id, room: h.room, me: h.me, opp: opp.peer, pid: h.pid, oppPid: goodPid(op.pid) ? op.pid : null, code: h.code,
      oppName: clean(op.name), oppLabel: h.kind === 'friend' ? 'online.yourFriend' : 'online.worldPlayer', color, mine: color === 'white' ? 'w' : 'b', tc: start.tc, inc, world: rated,
      rule: start.rule || 'standard', n960: start.n960, fen: startFen(start.rule || 'standard', start.n960), undo: start.undo === 1 ? 1 : 0, myUndo: false, oppUndo: false,
      moves: [], clock: { w: base, b: base }, turnAt: performance.now(), startedAt: performance.now(), seen: {}, oppAway: 0, emoteN: 0, lastEmote: 0, ended: false,
      toss: h.kind === 'friend' ? start.picker === h.me ? 'pick' : 'watch' : null,
      oppRating: op.r && typeof op.r === 'object' ? op.r[poolFor(start.tc)] : undefined,
    };
    game.unsub = h.room.onPeers(() => fromOpponent());
    watchLine(game);
    h.room.presence({ game: game.id, moves: '', clock: game.clock, end: null, drawOffer: null, drawAccept: null, emote: null, toss: null, undo: null, ready: null }).catch(() => {});
    A().startOnline({ id: game.id, color, tc: start.tc, friend: h.kind === 'friend', toss: game.toss, rule: game.rule, fen: game.fen, n960: game.n960, undo: game.undo,
      opponent: { name: game.oppName, label: t(game.oppLabel) }, moves: [], clock: clockMsg() });
    keep();
    fromOpponent();
  }

  // ---------------------------------------------------------------- coming back to a game
  // The game on the board is written down on this device after every change, so a dropped line, a
  // reload or a closed tab can pick it up again within RESUME_MS. Each player has an id for the game
  // (pid) in its presence: a page that comes back has a new peer id, and the other side knows it by that.
  const newPid = () => 'g' + Array.from(crypto.getRandomValues(new Uint8Array(9)), (b) => (b % 36).toString(36)).join('');
  const goodPid = (v) => typeof v === 'string' && /^g[a-z0-9]{9}$/.test(v);
  function keep(left) {
    if (!game || game.ended) return;
    try {
      localStorage.setItem(SAVE_KEY + game.pid, JSON.stringify({ v: 1, at: Date.now(), left: left || 0, id: game.id, code: game.code, pid: game.pid, opp: game.oppPid, oppPeer: game.opp,
        oppName: game.oppName, oppLabel: game.oppLabel, color: game.color, tc: game.tc, world: game.world, rule: game.rule, n960: game.n960, undo: game.undo,
        myUndo: game.myUndo, oppUndo: game.oppUndo, moves: game.moves, clock: { w: Math.round(game.clock.w), b: Math.round(game.clock.b) },
        turnWall: Date.now() - (performance.now() - game.turnAt), emoteN: game.emoteN, seenEmote: game.seen.emote || 0, oppRating: game.oppRating }));
    } catch (e) { /* storage blocked: the game just cannot come back after a reload */ }
  }
  function dropSaved(pid) { try { localStorage.removeItem(SAVE_KEY + (pid || game.pid)); } catch (e) { /* storage blocked */ } }
  // The games saved on this device that no open tab is playing, newest first.
  function savedGames() {
    let keys = [];
    try { keys = Object.keys(localStorage).filter((k) => k.startsWith(SAVE_KEY)); } catch (e) { keys = []; }
    const out = [];
    for (const k of keys) {
      const s = readSaved(k);
      // Still being played in another tab of this browser (it writes every few seconds).
      if (s && (s.left || Date.now() - s.at >= 6000)) out.push(s);
    }
    return out.sort((x, y) => (y.left || y.at) - (x.left || x.at));
  }
  // A saved game, when it is one this page can trust.
  function readSaved(key) {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { s = null; }
    if (!s || typeof s !== 'object' || s.v !== 1 || !goodPid(s.pid) || key !== SAVE_KEY + s.pid) { try { localStorage.removeItem(key); } catch (e) { /* blocked */ } return null; }
    const r = { tc: s.tc, rule: s.rule, undo: s.undo };
    const ok = typeof s.id === 'string' && s.id.length <= 40 && typeof s.code === 'string' && /^[A-Z2-9]{4,12}$/.test(s.code) && goodPid(s.pid) && (s.opp === null || goodPid(s.opp)) &&
      (s.color === 'white' || s.color === 'black') && goodRules(r) && good960(s.rule, s.n960) && Array.isArray(s.moves) && s.moves.length < 1200 &&
      s.moves.every((u) => typeof u === 'string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(u)) && s.clock && Number.isFinite(s.clock.w) && Number.isFinite(s.clock.b) &&
      Number.isFinite(s.at) && Number.isFinite(s.turnWall);
    if (!ok) { dropSaved(s.pid); return null; }
    return s;
  }
  // The page's own line to the game room: lost, the player has RESUME_MS to get it back.
  function watchLine(g) {
    const r = g.room;
    if (r && typeof r.onConnection === 'function') g.lineUnsub = r.onConnection((on) => { if (game === g) lineIs(on); });
  }
  function lineIs(on) {
    if (!game || game.ended) return;
    if (!on && !game.lostAt) { game.lostAt = Date.now(); game.meAway = { from: game.lostAt, to: 0 }; }
    else if (on && game.lostAt) { game.lostAt = 0; if (game.meAway) game.meAway.to = Date.now(); publish(); }
    status();
  }
  addEventListener('offline', () => lineIs(false));
  addEventListener('online', () => { if (game && game.room && (typeof game.room.connected !== 'function' || game.room.connected())) lineIs(true); });
  // The countdowns on the board's status line: this page's own line, and the opponent's.
  function status() {
    if (!game || game.ended) return;
    A().onlineStatus({ lostUntil: game.lostAt ? game.lostAt + RESUME_MS : 0, opponentAway: !!game.oppAway, awayUntil: game.oppAway ? game.oppAway + AWAY_MS : 0 });
  }

  // On a new page: the game left behind, to come back to or give up, while there is time.
  let offered = false;
  function offerResume() {
    if (offered || (game && !game.ended) || hosting) return;
    const list = savedGames();
    // Games nobody came back to in time are lost; the newest one still open is offered.
    for (const x of list) if (Date.now() - (x.left || x.at) > RESUME_MS) expired(x);
    const s = list.find((x) => Date.now() - (x.left || x.at) <= RESUME_MS);
    if (!s) return;
    const leftAt = s.left || s.at;
    offered = true;
    const until = leftAt + RESUME_MS;
    const left = () => { const n = Math.max(0, Math.ceil((until - Date.now()) / 1000)); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };
    const m = A().modal(A().waitSheet({ medals: s.world ? 'crowns' : 'medals', title: t('online.resumeTitle'), sub: t('online.resumeSub'), opponent: clean(s.oppName),
      waiting: t('online.resumeLeft'), timer: true,
      buttons: '<button class="cta2" id="rs-resign">' + t('play.btn.resign') + '</button><button class="cta" id="rs-go">' + A().crownIco() + ' ' + t('online.resumeBtn') + '</button>' }),
    { sticky: true, cls: 'sheet narrow resume', onClose() { clearInterval(m.timer); } });
    const draw = () => {
      const el = m.querySelector('#sk-t'); if (el) el.textContent = left();
      if (Date.now() > until) { m.close(); expired(s); }
    };
    m.timer = setInterval(draw, 500); draw();
    m.querySelector('#rs-go').onclick = () => { A().AU.play('tap'); m.close(); resume(s, false); };
    m.querySelector('#rs-resign').onclick = () => { A().AU.play('tap'); m.close(); resume(s, true); };
  }
  // Nobody came back in time: the game is lost, and a rated one counts.
  function expired(s) {
    dropSaved(s.pid);
    if (s.world && s.moves.length >= 2 && Club()) Club().rated(poolFor(s.tc), s.oppRating, 0);
    if (Date.now() - (s.left || s.at) < 86400000) A().toast(t(s.moves.length >= 2 ? 'online.resumeGone' : 'online.resumeOff'), 'bad');
  }
  async function resume(s, resign) {
    if (Date.now() - (s.left || s.at) > RESUME_MS) return expired(s);
    const app = A(), E = app.E;
    const fen = startFen(s.rule, s.n960);
    const g = new E.Game(fen);
    if (!s.moves.every((u) => g.playText(u))) { dropSaved(s.pid); return; }
    let room = null;
    try { room = await lobby.join('cm-' + s.code.toLowerCase()); } catch (e) { room = null; }
    if (Date.now() - (s.left || s.at) > RESUME_MS) { if (room) room.leave().catch(() => {}); return expired(s); }
    if (!room) { app.toast(t('online.roomFail'), 'bad'); offered = false; setTimeout(offerResume, 1500); return; }
    if (game && game.unsub) game.unsub();
    const { base, inc } = parseTc(s.tc);
    const most = base + 600 * inc;
    const clock = { w: Math.min(most, Math.max(0, s.clock.w)), b: Math.min(most, Math.max(0, s.clock.b)) };
    game = {
      id: s.id, room, me: myPeer(room) || myPeer(lobby), opp: typeof s.oppPeer === 'string' ? s.oppPeer : null, pid: s.pid, oppPid: s.opp, code: s.code,
      oppName: clean(s.oppName), oppLabel: s.oppLabel === 'online.yourFriend' ? s.oppLabel : 'online.worldPlayer', color: s.color, mine: s.color === 'white' ? 'w' : 'b',
      tc: s.tc, inc, world: !!s.world, rule: s.rule, n960: s.n960, fen, undo: s.undo, myUndo: !!s.myUndo, oppUndo: !!s.oppUndo,
      moves: s.moves.slice(), clock, turnAt: performance.now() - Math.max(0, Date.now() - s.turnWall), startedAt: performance.now(),
      seen: { toss: true, myToss: true, emote: Number.isInteger(s.seenEmote) ? s.seenEmote : 0, emoteAt: Date.now(), drawOffer: -1 }, oppAway: 0,
      emoteN: Number.isInteger(s.emoteN) ? s.emoteN : 0, lastEmote: 0, ended: false, toss: null, myDrawOffer: -1,
      oppRating: Number.isFinite(s.oppRating) ? s.oppRating : undefined, meAway: { from: s.left || s.at, to: Date.now() }, lostAt: 0,
    };
    game.unsub = room.onPeers(() => fromOpponent());
    watchLine(game);
    room.presence({ role: null, start: null, pid: game.pid, name: nickname(), game: game.id, moves: game.moves.join(' '), clock: { w: Math.round(clock.w), b: Math.round(clock.b) },
      end: null, drawOffer: null, drawAccept: null, emote: null, toss: null, undo: null, ready: null }).catch(() => {});
    app.startOnline({ id: game.id, color: game.color, tc: game.tc, friend: false, rule: game.rule, fen, n960: game.n960, undo: game.undo,
      opponent: { name: game.oppName, label: t(game.oppLabel) }, moves: game.moves.slice(), clock: clockMsg() });
    keep();
    fromOpponent();
    if (resign) return send({ type: 'resign' });
    app.toast(t('online.resumed'));
  }

  // ---------------------------------------------------------------- the game
  const toMove = () => (game.moves.length % 2 === 0 ? 'w' : 'b');
  const running = () => game.moves.length >= 2;
  // The app's clocks count down from `at` for the side to move, once both sides have moved.
  function clockMsg() { return { w: Math.max(0, game.clock.w), b: Math.max(0, game.clock.b), at: game.turnAt }; }
  function left(side) { return game.clock[side] - (running() && toMove() === side ? performance.now() - game.turnAt : 0); }

  // A move went in (ours or theirs): stop the mover's clock and start the other one.
  function pressed(reported) {
    const now = performance.now(), side = game.moves.length % 2 === 1 ? 'w' : 'b';
    if (game.moves.length > 2) {
      // The opponent's report already has the increment in it: add it to our own count only.
      let t = game.clock[side] - (now - game.turnAt) + game.inc;
      // While their room was out of reach both sides ran their clock; their own report wins back
      // up to that much time, so the two pages agree again.
      if (reported !== undefined) { t = Math.max(t, Math.min(reported, t + LATENCY_MS + (game.awayMs || 0))); game.awayMs = 0; }
      game.clock[side] = t;
    }
    game.turnAt = now;
  }
  // Both pages cut the moves back to the same ply; the clock of the side that was thinking stops
  // where it stood, and the side to move now thinks from here.
  function takeBack(to) {
    if (running()) { const side = toMove(); game.clock[side] = left(side); }
    game.moves = game.moves.slice(0, to);
    game.turnAt = performance.now();
    game.myDrawOffer = -1; game.seen.drawOffer = -1;
  }
  function publish() {
    keep();
    game.room.presence({ moves: game.moves.join(' '), clock: { w: Math.round(game.clock.w), b: Math.round(game.clock.b) } }).catch(() => {});
  }

  function onMyMove(uci) {
    const G = A().state.game;
    if (!game || game.ended || !G) return;
    game.moves = G.g.uciMoves();
    pressed();
    publish();
    A().onlineStatus({ clock: clockMsg() });
    if (G.g.outcome) boardOver(G.g.outcome);
  }

  // The opponent: by the peer that sat down, or, after they came back on a new page, by their game id.
  function oppPeer() {
    const ps = game.room.peers().filter((p) => !p.isMe);
    if (game.oppPid) {
      const back = ps.find((p) => p.presence && p.presence.pid === game.oppPid && p.presence.game === game.id);
      if (back) { game.opp = back.peer; return back; }
    }
    return ps.find((p) => p.peer === game.opp);
  }
  function fromOpponent() {
    if (!game || game.ended) return;
    const p = oppPeer();
    const app = A();
    if (!p) { if (!game.oppAway) { game.oppAway = Date.now(); status(); } return; }
    if (game.oppAway) { game.awayMs = (game.awayMs || 0) + (Date.now() - game.oppAway); game.oppAway = 0; status(); }
    const s = p.presence || {};
    if (s.game !== game.id) return;
    const theirs = typeof s.moves === 'string' && s.moves ? s.moves.split(' ') : [];
    // Their one take-back, when the table allows it: their own last move (and our reply to it, if
    // we already made one), so it is their turn again on a position both pages have played.
    if (game.undo && !game.oppUndo && !game.over && s.undo && typeof s.undo === 'object' && Number.isInteger(s.undo.to)) {
      const to = s.undo.to, n = game.moves.length;
      if (to >= 0 && to < n && to >= n - 2 && theirs.length === to && theirs.join(' ') === game.moves.slice(0, to).join(' ') && (to % 2 === 0 ? 'w' : 'b') !== game.mine) {
        game.oppUndo = true;
        takeBack(to);
        app.onlineUndo(game.moves, clockMsg(), false);
        keep();
      }
    }
    // Their move: exactly one more than we have, theirs to make, and legal.
    if (theirs.length === game.moves.length + 1 && toMove() !== game.mine && theirs.slice(0, -1).join(' ') === game.moves.join(' ')) {
      const uci = theirs[theirs.length - 1];
      const g = new app.E.Game(game.fen);
      for (const u of game.moves) g.playText(u);
      if (/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci) && g.playText(uci)) {
        game.moves = theirs;
        const side = game.mine === 'w' ? 'b' : 'w';
        pressed(s.clock && Number.isFinite(s.clock[side]) ? s.clock[side] : undefined);
        app.onlineMove(uci, clockMsg());
        keep();
        const G = app.state.game;
        if (G && G.g.outcome) return boardOver(G.g.outcome);
      }
    }
    // The friend who picks a hand: which one, so this side can watch the same paw open.
    if (game.toss === 'watch' && !game.seen.toss && s.toss && (s.toss.hand === 'left' || s.toss.hand === 'right')) {
      game.seen.toss = true;
      app.onlineToss(s.toss.hand);
    }
    // Reactions: preset ids only, a fresh number each time.
    if (s.emote && typeof s.emote === 'object' && Number.isInteger(s.emote.n) && s.emote.n > (game.seen.emote || 0) && EMOTE_IDS.includes(s.emote.id)) {
      game.seen.emote = s.emote.n;
      if (Date.now() - (game.seen.emoteAt || 0) >= 1500) { game.seen.emoteAt = Date.now(); app.onlineEmote(s.emote.id, false); }
    }
    // A draw offer for the position on the board now.
    if (Number.isInteger(s.drawOffer) && s.drawOffer === game.moves.length && game.seen.drawOffer !== s.drawOffer) {
      game.seen.drawOffer = s.drawOffer;
      if (game.myDrawOffer === game.moves.length) return finish('1/2-1/2', 'agreement', true);
      app.drawOffered();
    }
    if (Number.isInteger(s.drawAccept) && game.myDrawOffer === s.drawAccept && game.moves.length - s.drawAccept <= 1 && game.moves.length >= s.drawAccept) return finish('1/2-1/2', 'agreement', true);
    // Their result counts only when it goes against them, or it is a draw the board allows.
    const e = s.end;
    if (e && typeof e === 'object') {
      const theyLose = game.mine === 'w' ? '1-0' : '0-1';
      const g = new app.E.Game(game.fen); for (const u of game.moves) g.playText(u);
      // A game can be called off only before both sides have moved; a draw on time only when
      // this side's own clock shows that side out of time (it then calls it itself).
      const early = game.moves.length < 2;
      const iLose = game.mine === 'w' ? '0-1' : '1-0';
      // This page was away (line down, or closed) for about as long as the limit: their word that it was too long counts.
      const wasAway = game.meAway && ((game.meAway.to || Date.now()) - game.meAway.from >= RESUME_MS - 10000) && Date.now() - game.meAway.from < 3 * AWAY_MS;
      if (e.result === theyLose && e.reason === 'disconnected') finish(e.result, 'abandoned', true);
      else if (e.result === iLose && e.reason === 'abandoned' && wasAway) finish(e.result, 'disconnected', true);
      else if (e.result === theyLose && (['resignation', 'timeout'].includes(e.reason) || (e.reason === 'aborted' && early))) finish(e.result, e.reason, true);
      else if (e.result === '1/2-1/2' && ((e.reason === 'aborted' && early) || (e.reason === 'timeout-insufficient' && running() && left(toMove()) <= 0) || (g.claimable() !== null && e.reason === g.claimable()))) finish(e.result, e.reason, true);
    }
  }

  let lastKeep = 0, lastStatus = 0;
  function tick() {
    if (!game || game.ended || game.over) return;
    // This page's line has been down too long: the game is lost (or called off before it began).
    if (game.lostAt && Date.now() - game.lostAt > RESUME_MS) return running() ? finish(game.mine === 'w' ? '0-1' : '1-0', 'disconnected', false) : finish('1/2-1/2', 'aborted', false);
    if ((game.lostAt || game.oppAway) && Date.now() - lastStatus >= 1000) { lastStatus = Date.now(); status(); }
    // a heartbeat, so another tab can tell this game is still being played here
    if (Date.now() - lastKeep > 2000) { lastKeep = Date.now(); keep(); }
    const now = performance.now();
    const side = toMove();
    if (!running()) {
      if (now - game.turnAt > FIRST_MOVE_MS + (game.toss && !game.moves.length ? TOSS_MS : 0) + (side === game.mine ? 0 : FLAG_GRACE_MS)) finish('1/2-1/2', 'aborted', false);
      return;
    }
    if (left(side) <= (side === game.mine ? 0 : -FLAG_GRACE_MS)) {
      const g = new (A().E.Game)(game.fen); for (const u of game.moves) g.playText(u);
      g.timeout(side === 'w' ? A().E.WHITE : A().E.BLACK);
      game.clock[side] = 0;
      return finish(g.outcome.result, g.outcome.reason, false);
    }
    if (game.oppAway && Date.now() - game.oppAway > AWAY_MS) finish(game.mine === 'w' ? '1-0' : '0-1', 'abandoned', false);
  }

  // Mate, stalemate and the like: both sides see it on the board; let the last move land first.
  function boardOver(o) { if (game.over) return; game.over = true; const g = game; setTimeout(() => { if (game === g) finish(o.result, o.reason, false); }, 1200); }

  function finish(result, reason, fromThem) {
    if (!game || game.ended) return;
    game.ended = true;
    dropSaved();
    if (game.lineUnsub) game.lineUnsub();
    if (!fromThem) game.room.presence({ end: { result, reason } }).catch(() => {});
    game.room.presence({ start: null, role: null }).catch(() => {});   // nobody can join this game again
    let rating = null;
    if (game.world && reason !== 'aborted' && Club()) rating = Club().rated(poolFor(game.tc), game.oppRating, result === '1/2-1/2' ? 0.5 : result === (game.mine === 'w' ? '1-0' : '0-1') ? 1 : 0);
    A().onlineEnd(result, reason, rating);
    const g = game;
    // Stay a little so the other side hears the result, then free the room.
    setTimeout(() => { if (g.unsub) g.unsub(); g.room.leave().catch(() => {}); }, 8000);
  }

  function send(m) {
    if (!game) return;
    if (m.type === 'move') return onMyMove(m.uci);
    if (game.ended) return;
    const G = A().state.game;
    switch (m.type) {
      case 'resign': return game.moves.length < 2 ? finish('1/2-1/2', 'aborted', false) : finish(game.mine === 'w' ? '0-1' : '1-0', 'resignation', false);
      case 'draw-offer': game.myDrawOffer = game.moves.length; game.room.presence({ drawOffer: game.moves.length }).catch(() => {}); return;
      case 'draw-accept': if (game.seen.drawOffer !== game.moves.length) return;
        game.room.presence({ drawAccept: game.moves.length }).catch(() => {}); return finish('1/2-1/2', 'agreement', false);
      case 'claim': if (G && G.g.outcome) finish(G.g.outcome.result, G.g.outcome.reason, false); return;
      case 'emote': {
        if (!EMOTE_IDS.includes(m.id) || Date.now() - game.lastEmote < 1500) return;
        game.lastEmote = Date.now();
        game.room.presence({ emote: { id: m.id, n: ++game.emoteN } }).catch(() => {});
        A().onlineEmote(m.id, true);
        return;
      }
      case 'toss':
        if (game.toss !== 'pick' || game.seen.myToss || (m.hand !== 'left' && m.hand !== 'right')) return;
        game.seen.myToss = true;
        game.room.presence({ toss: { hand: m.hand } }).catch(() => {});
        return;
      case 'undo': {
        if (!game.undo || game.myUndo || game.over) return;
        const n = game.moves.length, to = toMove() === game.mine ? n - 2 : n - 1;   // back to before this player's last move
        if (to < 0) return;
        game.myUndo = true;
        takeBack(to);
        game.room.presence({ moves: game.moves.join(' '), clock: { w: Math.round(game.clock.w), b: Math.round(game.clock.b) }, undo: { to } }).catch(() => {});
        A().onlineUndo(game.moves, clockMsg(), true);
        keep();
        return;
      }
      case 'sync': return;
    }
  }

  // ---------------------------------------------------------------- waiting modals
  function showWait(html, wire) {
    closeWait(true);   // one card replaces another: the table stays open
    const m = A().modal(html, { sticky: true, cls: 'sheet narrow', onClose() { clearInterval(m.timer); if (waitModal === m) waitModal = null; if (!m.matched) cancelAll(); } });
    waitModal = m;
    if (wire) wire(m);
  }
  function closeWait(matched) { if (waitModal) { const m = waitModal; m.matched = !!matched; waitModal = null; m.close(); } }
  function cancelAll() {
    if (seek) { seek = null; if (lobby) lobby.presence({ seek: null }).catch(() => {}); }
    if (hosting) { const h = hosting; hosting = null; listTable(h, false); if (h.unsub) h.unsub(); h.room.leave().catch(() => {}); }
    closeWait(true);
  }
  // A reload or a closed tab keeps the game: the player has RESUME_MS to come back to it.
  window.addEventListener('pagehide', () => { if (game && !game.ended) keep(Date.now()); });

  // ---------------------------------------------------------------- one face for the app
  const EMOTE_IDS = ['hello', 'luck', 'nice', 'wow', 'think', 'gg'];
  const relay = {
    available: () => ready,
    quickMatch, createFriend, joinFriend, hostTable, joinTable, send,
    report() { A().toast(t('online.reported')); },
  };
  // The server when it is connected, the room when it is not.
  const pick = () => (serverOn() ? server : relay);
  window.ChacklateNet = Object.assign({}, server || {}, {
    available: () => serverOn() || ready,
    mode: () => (serverOn() ? 'server' : ready ? 'room' : 'offline'),
    // 'ready', 'connecting' or 'unavailable': whether codes and world games can work on this page.
    link: () => (serverOn() ? 'ready' : link),
    timeControls: TIME_CONTROLS,
    rules: RULES,
    // Play Online's lobby: the open tables, and a call whenever the list may have changed.
    tables: () => (serverOn() ? [] : tables()),
    onLobby,
    hostTable(r) { if (!serverOn()) relay.hostTable(r); },
    joinTable(code, peer) { if (!serverOn()) relay.joinTable(code, peer); },
    // Whether this player may still take a move back in the online game on the board.
    canUndo: () => !!(game && !game.ended && !game.over && game.undo && !game.myUndo && game.moves.length >= (toMove() === game.mine ? 2 : 1)),
    quickMatch(tc) { const p = pick(); return p ? p.quickMatch(tc) : false; },
    createFriend(tc) { const p = pick(); if (p) p.createFriend(tc); },
    joinFriend(code) { const p = pick(); if (p) p.joinFriend(code); },
    send(m) { if (game && !game.ended || (game && m.type === 'move')) return relay.send(m); if (server) server.send(m); },
    report(reason, id) { if (game && game.id === id) return relay.report(); if (server) server.report(reason, id); },
    connect() { if (server && server.connect) server.connect(); if (!lobby) connect(); },
  });
  Object.defineProperty(window.ChacklateNet, '_relay', { value: { state: () => ({ ready, game, seek, hosting }), lobbyRef: () => lobby } });
})();
