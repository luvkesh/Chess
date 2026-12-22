// Live tables on the public site. Inside its Claude link the game meets other players through
// the page's `room` capability; a page served from its own site has none, so this file offers
// the same room (presence, peers, named rooms) over a WebSocket to the Chackmate relay
// (services/realtime, a Cloudflare Worker). relay.js uses whichever one the page has, and the
// game server (net.js) still takes over once it is connected.
(function () {
  'use strict';
  // Where the relay lives (services/realtime, deployed 2026-12-11); `?rt=ws://localhost:8787` points a test
  // page at a local copy.
  const DEFAULT_URL = 'wss://chackmate-rt.luvkesh.workers.dev';
  const url = () => {
    let u = '';
    try { u = new URLSearchParams(location.search).get('rt') || ''; } catch (e) { /* no location */ }
    if (u && !/^wss?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(u)) u = '';   // only a local copy may be named in the address
    // the relay only answers pages from the game's own sites, which are all served over https
    const site = typeof location !== 'undefined' && location.protocol === 'https:';
    return (u || (site ? DEFAULT_URL : '')).replace(/\/$/, '');
  };
  // One id per page, kept across a dropped line so a game in progress keeps its player. The relay
  // derives the id from a secret key that only this page's line carries, so no other page can take
  // it over (services/realtime/src/room-core.js); the id it says in its hello is the one that counts.
  const rnd = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join('');
  const key = rnd(24);
  let me = 'p' + rnd(8);
  const named = (async () => {
    try {
      const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('chackmate-peer:' + key));
      me = 'p' + Array.from(new Uint8Array(d).slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
    } catch (e) { /* no digest here (not a secure page): the relay names this page itself */ }
  })();

  const all = new Set();
  // The device is back online: rooms waiting to dial again do it now, not after their back-off.
  addEventListener('online', () => { for (const r of all) if (!r.on && !r.left && r.retry) { clearTimeout(r.retry); r.retry = null; r.dial(); } });
  // Tests cut every line, as a dropped Wi-Fi would.
  if (window.__SHOT) window.__rtDrop = () => { for (const r of all) { try { r.ws.close(); } catch (e) { /* closed */ } } };
  function open(name) {
    const r = { name, self: me, mine: {}, others: new Map(), fns: new Set(), conn: new Set(), ws: null, on: false, left: false, tries: 0, hello: null };
    const snapshot = () => Object.freeze([{ peer: r.self, isMe: true, sameTab: true, kind: 'viewer', guest: false, presence: r.mine },
      ...[...r.others].map(([peer, presence]) => ({ peer, isMe: false, sameTab: false, kind: 'viewer', guest: false, presence }))]);
    let firing = false;
    const fire = () => { if (firing) return; firing = true; setTimeout(() => { firing = false; if (!r.left) for (const f of [...r.fns]) { try { f({ peers: snapshot() }); } catch (e) { console.error(e); } } }, 0); };
    const setOn = (v) => { if (r.on === v) return; r.on = v; for (const [f] of r.conn) { try { f(v); } catch (e) { console.error(e); } } };
    const send = (patch) => { if (r.ws && r.ws.readyState === 1) r.ws.send(JSON.stringify({ t: 'presence', patch })); };
    let ping = null;
    async function dial() {
      await named;
      if (r.left) return;
      if (!r.heard) r.self = me;   // until the relay names this page in its hello
      const ws = new WebSocket(url() + '/rt/' + encodeURIComponent(name) + '?peer=' + me + '&key=' + key);
      r.ws = ws;
      ws.onmessage = (e) => {
        if (e.data === 'pong') return;
        let m; try { m = JSON.parse(e.data); } catch (err) { return; }
        if (!m || typeof m !== 'object') return;
        if (m.t === 'hello') {
          r.tries = 0; r.others.clear();
          if (typeof m.you === 'string' && m.you) { r.self = m.you; r.heard = true; }
          for (const p of Array.isArray(m.peers) ? m.peers : []) if (p && typeof p.peer === 'string' && p.peer !== r.self) r.others.set(p.peer, Object.freeze(p.presence && typeof p.presence === 'object' ? p.presence : {}));
          if (Object.keys(r.mine).length) send(r.mine);   // after a dropped line: say again who this page is
          setOn(true); fire();
          if (r.hello) { r.hello(api); r.hello = null; }
        } else if (m.t === 'state' && typeof m.peer === 'string' && m.peer !== r.self) { r.others.set(m.peer, Object.freeze(m.presence && typeof m.presence === 'object' ? m.presence : {})); fire(); }
        else if (m.t === 'bye' && typeof m.peer === 'string') { if (r.others.delete(m.peer)) fire(); }
      };
      ws.onclose = () => {
        clearInterval(ping);
        if (r.ws !== ws) return;
        setOn(false);
        if (r.left) return;
        // try again, waiting longer each time; the room says it cannot connect after a few misses
        r.tries++;
        if (r.tries === 4) for (const [, fail] of r.conn) if (fail) { try { fail(); } catch (e) { console.error(e); } }
        r.retry = setTimeout(() => { r.retry = null; dial(); }, Math.min(15000, 500 * 2 ** r.tries));
      };
      ws.onopen = () => { clearInterval(ping); ping = setInterval(() => { if (ws.readyState === 1) ws.send('ping'); }, 25000); };
    }
    const api = {
      name,
      presence(patch) {
        const n = Object.assign({}, r.mine);
        for (const [k, v] of Object.entries(patch || {})) { if (v === null) delete n[k]; else n[k] = JSON.parse(JSON.stringify(v)); }
        r.mine = Object.freeze(n);
        send(patch);
        fire();
        return Promise.resolve();
      },
      peers: snapshot,
      onPeers(fn) { r.fns.add(fn); fire(); return () => r.fns.delete(fn); },
      connected: () => r.on,
      onConnection(fn, fail) { const k = [fn, fail]; r.conn.add(k); if (r.on) setTimeout(() => fn(true), 0); return () => r.conn.delete(k); },
      leave() { r.left = true; all.delete(r); clearTimeout(r.retry); clearInterval(ping); try { r.ws.close(1000); } catch (e) { /* closed */ } return Promise.resolve(); },
      emit() { return Promise.resolve(); },
      on() { return () => {}; },
    };
    const ready = new Promise((res, rej) => { r.hello = res; setTimeout(() => { if (r.hello) { r.hello = null; rej(new Error('no answer')); } }, 10000); });
    r.dial = dial;
    all.add(r);
    dial();
    return { api, ready };
  }

  let lobby = null;
  window.ChacklateRT = {
    // Whether this page knows where the relay is.
    url,
    // The lobby, once its line answers (rejects after ten seconds without one).
    lobby() {
      if (!lobby) {
        const o = open('lobby');
        // a table whose line never answers stops dialling, instead of trying again for ever
        o.api.join = (name) => { const t = open(name); return t.ready.catch((e) => { t.api.leave(); throw e; }); };
        lobby = o.ready.catch((e) => { lobby = null; o.api.leave(); throw e; });
      }
      return lobby;
    },
  };
})();
