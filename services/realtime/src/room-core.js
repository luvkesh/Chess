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
  if (JSON.stringify(next).length > MAX_PRESENCE) return null;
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

module.exports = { merge, readPatch, allow, goodRoom, goodOrigin, MAX_PRESENCE, MAX_PEERS };
