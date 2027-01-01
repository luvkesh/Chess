#!/usr/bin/env node
// Writes apps/web-prototype/public/voice/samples.json: every voice's welcome line, cut from its
// pack, as base64. Settings plays a voice's sample from this one small file, so the "Hear this
// voice" buttons start at once and never wait on a whole voice pack.
//   node tools/voice/samples.js          write the file
//   node tools/voice/samples.js --check  fail if the file is missing a voice or out of date
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', '..');
const dir = path.join(root, 'apps', 'web-prototype', 'public', 'voice');
const V = require(path.join(root, 'packages', 'content', 'voice.json'));
const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));

// the same key as voiceKey in apps/web-prototype/src/audio.js
function voiceKey(text) {
  let h = 0x811c9dc5;
  for (const ch of String(text).normalize('NFC')) {
    const c = ch.codePointAt(0);
    h ^= c & 0xff; h = Math.imul(h, 0x01000193);
    if (c > 0xff) { h ^= (c >>> 8) & 0xff; h = Math.imul(h, 0x01000193); }
    if (c > 0xffff) { h ^= (c >>> 16) & 0xff; h = Math.imul(h, 0x01000193); }
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

const clips = {};
for (const v of V.voices) {
  const entry = index.voices[v.id];
  if (!entry) throw new Error('no pack for voice ' + v.id);
  const keys = index.keys[entry.lang], at = keys.indexOf(voiceKey(V.events[entry.lang].welcome));
  if (at < 0) throw new Error('no welcome line recorded for ' + v.id);
  // a pack over the host's file size limit is split into parts of whole clips (voice/<id>.p1.mp3 ...)
  let file = v.id + '.mp3', first = 0;
  for (const p of entry.parts || []) {
    if (at < first + p.n) { file = p.url.replace(/^voice\//, '').replace(/\?.*$/, ''); break; }
    first += p.n;
  }
  const start = entry.sizes.slice(first, at).reduce((a, n) => a + n, 0);
  const fd = fs.openSync(path.join(dir, file), 'r'), buf = Buffer.alloc(entry.sizes[at]);
  fs.readSync(fd, buf, 0, buf.length, start); fs.closeSync(fd);
  clips[v.id] = buf.toString('base64');
}
const out = JSON.stringify({ line: 'welcome', clips }) + '\n';
const file = path.join(dir, 'samples.json');
if (process.argv.includes('--check')) {
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== out) { console.error('voice/samples.json is out of date: run node tools/voice/samples.js'); process.exit(1); }
  console.log('voice samples: ' + Object.keys(clips).length + ' voices, up to date');
} else {
  fs.writeFileSync(file, out);
  console.log('voice/samples.json: ' + Object.keys(clips).length + ' voices, ' + out.length + ' bytes');
}
