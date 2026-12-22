// The rules of one room, kept free of Cloudflare so a plain Node test can run them.
// Each connected page has a peer id and one presence object; every change goes to everyone.
// Nothing persists: when the last page leaves, the room is empty.
'use strict';

const MAX_PRESENCE = 8 * 1024;   // bytes of JSON a page may keep in its presence
const MAX_PEERS = 400;           // pages in one room (the lobby is the big one)
const RATE = { burst: 30, perSec: 10 };   // presence updates a page may send

// Applies a patch the way the artifact room does: a key set to null is removed.
function merge(old, patch) {
  const out = Object.assign({}, old);
  for (const [k, v] of Object.entries(patch)) { if (v === null) delete out[k]; else out[k] = v; }
  return out;
}

// Reads one message from a page. Returns the new presence, or null to ignore the message.
function readPatch(text, old) {
  if (typeof text !== 'string' || text.length > MAX_PRESENCE + 64) return null;
  let m;
  try { m = JSON.parse(text); } catch (e) { return null; }
  if (!m || m.t !== 'presence' || !m.patch || typeof m.patch !== 'object' || Array.isArray(m.patch)) return null;
  const next = merge(old || {}, m.patch);
  if (new TextEncoder().encode(JSON.stringify(next)).length > MAX_PRESENCE) return null;   // bytes, not characters
  return next;
}

// A token bucket per page: a page that floods the room is slowed down, not disconnected.
function allow(bucket, now) {
  const b = bucket || { tokens: RATE.burst, at: now };
  b.tokens = Math.min(RATE.burst, b.tokens + ((now - b.at) / 1000) * RATE.perSec);
  b.at = now;
  if (b.tokens < 1) return { ok: false, bucket: b };
  b.tokens -= 1;
  return { ok: true, bucket: b };
}

// Room names the game uses: the lobby and "cm-<code>" tables.
const goodRoom = (name) => typeof name === 'string' && /^(lobby|cm-[a-z0-9]{4,12})$/.test(name);
// Pages from the game's own sites (and a local copy for testing) may connect.
function goodOrigin(origin) {
  if (!origin) return false;
  try {
    const u = new URL(origin);
    if (u.hostname === 'localhost' || u.hostname === '127.0.0.1') return true;
    return u.protocol === 'https:' && (u.hostname === 'chacklate.com' || u.hostname.endsWith('.chacklate.com') || u.hostname.endsWith('.pages.dev'));
  } catch (e) { return false; }
}

// A page's peer id. Every page sees every other page's id, so an id a page could simply ask for
// would let anyone in a room take over someone else's line (and their place in a game). A page
// instead keeps a secret key that never leaves its line, and its id is derived from that key: the
// same key always gets the same id back after a dropped line, and nobody else can make it.
// `taken(id)` says whether a line with that id is open now.
const goodKey = (k) => typeof k === 'string' && /^[a-z0-9]{16,64}$/.test(k);
async function peerOf(key) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('chackmate-peer:' + key));
  return 'p' + Array.from(new Uint8Array(d).slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('');
}
const randomPeer = () => 'p' + crypto.randomUUID().replace(/-/g, '').slice(0, 12);
async function peerFor(params, taken) {
  const key = params.get('key');
  if (goodKey(key)) return { peer: await peerOf(key), replace: true };
  // Pages built before keys asked for their id outright (8 characters): they still get it, but
  // only while nobody holds it, so they cannot push another page off its line.
  const asked = params.get('peer');
  if (asked && /^p[a-z0-9]{8}$/.test(asked) && !taken(asked)) return { peer: asked, replace: false };
  return { peer: randomPeer(), replace: false };
}

module.exports = { merge, readPatch, allow, goodRoom, goodOrigin, goodKey, peerOf, peerFor, MAX_PRESENCE, MAX_PEERS };
