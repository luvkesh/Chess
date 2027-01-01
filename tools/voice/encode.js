'use strict';
// Turns the recorded WAV files into the voice packs the game ships, and writes voice/index.json.
//   node tools/voice/encode.js /tmp/voice/wav [toby,heart]
// With voice ids, only those packs are rebuilt and every other pack is kept as it is.
// A pack is one MP3 per voice: every clip encoded on its own, then joined in the order of the
// voice's key list. Joined MP3 files still play as one file, and clip i is the byte range
// sizes[0..i-1] .. +sizes[i], so the game fetches (or slices) only the clip it needs.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const crypto = require('crypto');
const { jobs } = require('./lines');
const V = require('../../packages/content/voice.json');

const wavDir = process.argv[2];
const cache = path.join(wavDir, '.mp3');
const out = path.join(__dirname, '..', '..', 'apps', 'web-prototype', 'public', 'voice');
const PAGES_MAX = 25 * 1024 * 1024;
const only = process.argv[3] ? new Set(process.argv[3].split(',')) : null;
const index = { version: 2, engine: 'Kokoro-82M (Apache-2.0)', keys: {}, voices: {} };
if (only) Object.assign(index.voices, JSON.parse(fs.readFileSync(path.join(out, 'index.json'), 'utf8')).voices);

const want = new Map();
for (const j of jobs()) {
  if (!want.has(j.voice)) want.set(j.voice, []);
  want.get(j.voice).push(j.key);
}
// Voices of one language say the same lines, so they share one key list.
for (const v of V.voices) {
  const keys = want.get(v.id).slice().sort();
  if (!index.keys[v.lang]) index.keys[v.lang] = keys;
  else if (index.keys[v.lang].join() !== keys.join()) throw new Error(v.id + ' says different lines from other ' + v.lang + ' voices');
}

fs.mkdirSync(out, { recursive: true });
let made = 0;
const missing = [];
for (const v of V.voices) {
  if (only && !only.has(v.id)) continue;
  const parts = [];
  for (const key of index.keys[v.lang]) {
    const wav = path.join(wavDir, v.id, key + '.wav');
    const mp3 = path.join(cache, v.id, key + '.mp3');
    if (!fs.existsSync(mp3)) {
      if (!fs.existsSync(wav)) { missing.push(v.id + '/' + key); continue; }
      fs.mkdirSync(path.dirname(mp3), { recursive: true });
      // Trim leading silence, even out loudness, mono 24 kHz at 40 kb/s: clear speech, small files.
      // A few clips hang ffmpeg with the trim before the loudness filter; the other order works for them.
      const enc = (af) => execFileSync('ffmpeg', ['-nostdin', '-v', 'error', '-y', '-i', wav, '-af', af, '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '40k', '-map_metadata', '-1', '-write_xing', '0', '-id3v2_version', '0', mp3], { timeout: 60000 });
      try { enc('silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-18:TP=-2:LRA=7'); } catch (e) { enc('loudnorm=I=-18:TP=-2:LRA=7,silenceremove=start_periods=1:start_threshold=-50dB'); }
      made++;
    }
    parts.push(fs.readFileSync(mp3));
  }
  if (parts.length !== index.keys[v.lang].length) continue;
  const pack = Buffer.concat(parts);
  // v: a hash of the pack, so its URL changes whenever it is re-recorded and can be cached for good.
  index.voices[v.id] = { lang: v.lang, v: crypto.createHash('sha1').update(pack).digest('hex').slice(0, 10), sizes: parts.map((p) => p.length) };
  if (pack.length <= PAGES_MAX) { fs.writeFileSync(path.join(out, v.id + '.mp3'), pack); continue; }
  // Cloudflare Pages refuses files over 25 MiB, so a bigger pack is cut into files of whole clips
  // (voice/<id>.p1.mp3, .p2 ...), each under the limit; audio.js reads a pack's parts in order.
  // (Before 25 Dec 2026 such packs went to R2 storage with tools/voice/r2-upload.py, which needed the
  // owner's keys for every re-recording.)
  index.voices[v.id].parts = [];
  for (let i = 0; i < parts.length;) {
    let j = i, size = 0;
    while (j < parts.length && size + parts[j].length <= PAGES_MAX - 1024 * 1024) size += parts[j++].length;
    const name = v.id + '.p' + (index.voices[v.id].parts.length + 1) + '.mp3';
    fs.writeFileSync(path.join(out, name), Buffer.concat(parts.slice(i, j)));
    index.voices[v.id].parts.push({ url: 'voice/' + name + '?v=' + index.voices[v.id].v, n: j - i });
    i = j;
  }
}
// Packs of voices that are no longer in voice.json are deleted.
for (const f of fs.readdirSync(out)) {
  const p = path.join(out, f);
  const id = f.replace(/(\.p\d+)?\.mp3$/, ''), v = index.voices[id];
  const keep = f.endsWith('.mp3') && v && (v.parts ? v.parts.some((q) => q.url.startsWith('voice/' + f + '?')) : f === id + '.mp3');
  if (fs.statSync(p).isDirectory() || (f.endsWith('.mp3') && !keep)) fs.rmSync(p, { recursive: true });
}
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index));
console.log('encoded', made, 'new clips;', Object.keys(index.voices).length, 'voice packs;', missing.length, 'lines not recorded yet');
if (missing.length) process.exitCode = 1;
