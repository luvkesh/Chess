// Chackmate sound: the pieces meeting the board are real recordings, one recording per material
// (made by tools/sfx.py from CC0 recordings, see sfx/SOURCES.md), chosen by the set and board in
// play, never by the player; the chimes and the ambient
// score are synthesised with the Web Audio API; the coach's lines are recorded voices.
function ChacklateAudio() {
  'use strict';
  // every sound file is fetched by a short address beside the page (see ChackmateRouter.asset)
  const fetch = (typeof window !== 'undefined' && window.fetch)
    ? (u, o) => window.fetch(typeof ChackmateRouter !== 'undefined' ? ChackmateRouter.asset(window, u) : u, o) : undefined;
  let ctx = null, master = null, sfxBus = null, musicBus = null, musicWet = null, verb = null, verbSend = null;
  let sfxVol = 0.8, musicVol = 0.35, sfxOn = true, musicOn = true, pack = 'wood', under = 'wood';
  let music = null;

  function init() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    // iPhone and iPad: play like a media app, so the ring/silent switch doesn't mute the game (Safari 17+)
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* older Safari */ }
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.2;
    master = ctx.createGain(); master.gain.value = 0.9;
    master.connect(comp).connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = sfxVol; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(master);
    // the music's own reverb send follows the music's volume, so ducking, the slider and
    // switching music off quieten its echo too
    musicWet = ctx.createGain(); musicWet.gain.value = 0;
    // Small hall made from decaying stereo noise.
    verb = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 2.6);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 200 ? i / 200 : 1);
    }
    verb.buffer = ir;
    const verbOut = ctx.createGain(); verbOut.gain.value = 0.5;
    verb.connect(verbOut).connect(master);
    verbSend = ctx.createGain(); verbSend.gain.value = 0.18; verbSend.connect(verb);
    musicWet.connect(verbSend);
    return ctx;
  }
  // Nothing is made before the player's first tap or key: a context made earlier (a dialog's sound
  // as the page opens) starts suspended and the browser warns about it in the console.
  const gestured = () => !!ctx || typeof navigator === 'undefined' || !navigator.userActivation || navigator.userActivation.hasBeenActive;
  function ready() {
    if (!gestured() || !init()) return false;
    // iOS may leave it 'suspended' or 'interrupted' (a call, the lock screen); a tap brings it back
    if (ctx.state !== 'running') { const r = ctx.resume(); if (r && r.catch) r.catch(() => {}); }
    bank(pack); bank(under);   // decode the set's and the board's materials ahead of the first move
    return true;
  }

  // ------------------------------------------------------------- primitives
  function noiseBuf(sec) {
    const b = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * sec)), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  let nb = null;
  function noise(t, dur, f, q, gain, type, out) {
    nb = nb || noiseBuf(1);
    const s = ctx.createBufferSource(); s.buffer = nb;
    const filt = ctx.createBiquadFilter(); filt.type = type || 'bandpass'; filt.frequency.value = f; filt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(filt).connect(g).connect(out || sfxBus);
    s.start(t, Math.random() * 0.5, dur + 0.05);
    return g;
  }
  function partial(t, hz, dur, gain, type, out, attack) {
    const o = ctx.createOscillator(); o.type = type || 'sine'; o.frequency.value = hz;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + (attack || 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out || sfxBus);
    o.start(t); o.stop(t + dur + 0.05);
    return g;
  }
  const wetFor = (out) => (out && out.wet) || verbSend;
  // FM bell / electric piano voice.
  function bell(t, hz, dur, gain, ratio, index, out) {
    const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain(), g = ctx.createGain();
    car.frequency.value = hz; mod.frequency.value = hz * (ratio || 3.5);
    mg.gain.setValueAtTime(hz * (index || 2), t); mg.gain.exponentialRampToValueAtTime(hz * 0.05, t + dur * 0.6);
    mod.connect(mg).connect(car.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    car.connect(g);
    g.connect(out || sfxBus);
    const send = ctx.createGain(); send.gain.value = 0.6; g.connect(send).connect(wetFor(out));
    car.start(t); mod.start(t); car.stop(t + dur + 0.1); mod.stop(t + dur + 0.1);
  }

  // Material models for a piece meeting the board ('marble' stands for every stone).
  const PACKS = {
    wood: { click: [2400, 1.2], body: [[190, 0.5, 0.09], [420, 0.25, 0.06], [930, 0.12, 0.035]], felt: 2600, gain: 0.9 },
    marble: { click: [4200, 2.5], body: [[520, 0.35, 0.18], [1210, 0.22, 0.14], [2650, 0.12, 0.1]], felt: 7000, gain: 0.75 },
    glass: { click: [6200, 4], body: [[1320, 0.3, 0.45], [2960, 0.2, 0.35], [4410, 0.12, 0.3]], felt: 9000, gain: 0.55 },
    soft: { click: [1200, 0.8], body: [[160, 0.4, 0.07], [320, 0.15, 0.05]], felt: 1100, gain: 0.5 },
    metal: { click: [5200, 3], body: [[880, 0.3, 0.3], [2340, 0.18, 0.22], [3710, 0.1, 0.16]], felt: 8000, gain: 0.6 },
    ceramic: { click: [3600, 2], body: [[640, 0.32, 0.12], [1540, 0.2, 0.09], [3100, 0.1, 0.06]], felt: 6500, gain: 0.7 },
  };
  function knock(t, weight, pitch) {
    const p = PACKS[pack] || PACKS.wood;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = p.felt; lp.connect(sfxBus);
    const send = ctx.createGain(); send.gain.value = 0.35; lp.connect(send).connect(verbSend);
    const k = (pitch || 1) * (0.96 + Math.random() * 0.08);
    noise(t, 0.025 + weight * 0.02, p.click[0] * k, p.click[1], 0.55 * p.gain * weight, 'bandpass', lp);
    for (const [hz, g, d] of p.body) partial(t, hz * k, d * (0.8 + weight * 0.4), g * p.gain * weight, 'sine', lp, 0.0015);
  }

  // ------------------------------------------------- recorded piece sounds
  // Each pack is one short MP3 holding four takes for each weight: L1 king and queen, L2 rook,
  // bishop and knight, L3 pawn. A pack is decoded the first time it is needed; until then (or
  // where decoding fails) the synthesised knock above stands in.
  const SFX = (typeof CHACKLATE_SFX !== 'undefined') ? CHACKLATE_SFX : null;
  const banks = {};
  const TIER = { 1: 'L3', 2: 'L2', 3: 'L2', 4: 'L2', 5: 'L1', 6: 'L1' };
  const tierOf = (piece) => TIER[Math.abs(piece | 0)] || 'L2';
  function bank(id) {
    if (!SFX || !SFX[id] || !ctx) return null;
    let b = banks[id];
    if (!b) {
      b = banks[id] = { buf: null, last: {} };
      try {
        const bin = atob(SFX[id].mp3), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const done = (buf) => { b.buf = buf; b.at = onsets(buf, SFX[id].clips); };
        const p = ctx.decodeAudioData(bytes.buffer, done, () => { b.failed = true; });
        if (p && p.catch) p.catch(() => { b.failed = true; });
      } catch (e) { b.failed = true; }
    }
    return b.buf ? b : null;
  }
  // Where each take really starts: the encoder may shift the audio by a few ms, so look for the
  // strike near where the index says it is.
  function onsets(buf, clips) {
    const d = buf.getChannelData(0), sr = buf.sampleRate, at = {};
    for (const [tier, list] of Object.entries(clips)) {
      at[tier] = list.map(([ms, len]) => {
        const a = Math.max(0, Math.floor((ms - 30) / 1000 * sr)), b = Math.min(d.length, Math.floor((ms + len) / 1000 * sr));
        let pk = 0;
        for (let i = a; i < b; i++) pk = Math.max(pk, Math.abs(d[i]));
        let i = a;
        while (i < b && Math.abs(d[i]) < pk * 0.08) i++;
        const start = Math.max(0, i - Math.floor(0.0015 * sr)) / sr;
        return [start, len / 1000];
      });
    }
    return at;
  }
  // One take of a tier: never the same take twice running, with a touch of pitch and level.
  // id: the material's recording; filter: [type, hz] keeps only part of it (see land).
  function sample(t, tier, gain, rate, id, filter) {
    const b = bank(id || pack);
    if (!b) return false;
    const takes = b.at[tier] || b.at.L2;
    let i = Math.floor(Math.random() * takes.length);
    if (takes.length > 1 && i === b.last[tier]) i = (i + 1 + Math.floor(Math.random() * (takes.length - 1))) % takes.length;
    b.last[tier] = i;
    const [start, len] = takes[i];
    const s = ctx.createBufferSource(); s.buffer = b.buf;
    s.playbackRate.value = (rate || 1) * (0.97 + Math.random() * 0.06);
    const g = ctx.createGain(); g.gain.value = (gain || 1) * (0.86 + Math.random() * 0.14);
    if (filter) {
      const f = ctx.createBiquadFilter(); f.type = filter[0]; f.frequency.value = filter[1]; f.Q.value = 0.6;
      s.connect(f).connect(g);
    } else s.connect(g);
    g.connect(sfxBus);
    // close and dry, as if the board were right by your ear, with only a breath of the room
    const send = ctx.createGain(); send.gain.value = 0.12; g.connect(send).connect(verbSend);
    s.start(t, start, len + 0.02);
    return true;
  }
  // A piece landing: a recorded take for its weight, or the synthesised knock until it is ready.
  // When the piece and the board are different materials, both are heard, as in a real set: the
  // piece's own click and ring from the set's recording (its top end), and the board's body from
  // the board's (its low end): a glass piece on a wooden board rings over a warm knock, a wooden
  // piece on marble knocks over a hard stony thud. A soft club mat damps the piece's top end too.
  function land(t, piece, gain, rate) {
    const tier = tierOf(piece);
    if (under !== pack && bank(under) && bank(pack)) {
      const g = gain || 1;
      sample(t, tier, g * 0.95, rate, pack, under === 'soft' ? ['lowpass', 2600] : ['highpass', 650]);
      sample(t, tier, g * (under === 'soft' ? 0.6 : 0.8), rate, under, ['lowpass', 900]);
      return;
    }
    if (sample(t, tier, gain, rate)) return;
    knock(t, ({ L1: 1.15, L2: 0.9, L3: 0.7 })[tier] * (gain || 1), ({ L1: 0.85, L2: 1, L3: 1.15 })[tier] * (rate || 1));
  }

  // ----------------------------------------------------------------- effects
  const FX = {
    move(t, o) { land(t, o.mover); },
    // the captured piece is nudged aside with a light tap, then the capturer sets down firmly
    capture(t, o) { land(t, o.captured || 1, 0.38, 1.12); land(t + 0.085, o.mover, 1.05, 0.97); },
    castle(t) { land(t, 6); land(t + 0.13, 4, 0.85); },
    check(t, o) { this.move(t, o); bell(t + 0.05, 1046.5, 0.9, 0.09, 3.5, 1.5); bell(t + 0.05, 1568, 0.7, 0.04, 2, 1); },
    promote(t, o) { this.move(t, o); [1046.5, 1318.5, 1568, 2093].forEach((hz, i) => bell(t + 0.06 + i * 0.07, hz, 0.8, 0.07, 3, 1.2)); },
    select(t) { noise(t, 0.018, 5200, 2, 0.12, 'bandpass'); },
    illegal(t) { partial(t, 110, 0.18, 0.25, 'sine'); noise(t, 0.05, 400, 1, 0.12, 'lowpass'); },
    tap(t) { noise(t, 0.012, 3800, 1.5, 0.15, 'bandpass'); partial(t, 1800, 0.03, 0.04, 'sine'); },
    open(t) {
      nb = nb || noiseBuf(1);
      const s = ctx.createBufferSource(); s.buffer = nb;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
      f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(2400, t + 0.22);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.08, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      s.connect(f).connect(g).connect(sfxBus); s.start(t, 0, 0.3);
    },
    tick(t) { noise(t, 0.01, 6000, 3, 0.1, 'bandpass'); },
    // The beaten king falling (scene.js): each knock is a real take from the set's pack, as heavy
    // as the part that hits: his base landing (the king's own weight), his crown knocking the
    // board (lighter and higher), the small taps of a piece rocking still; and a soft rumble of
    // wood or stone while he rolls, through the pack's own felt.
    fall(t, o) {
      const v = Math.max(0, Math.min(1, o.v || 0.5));
      if (o.kind === 'land') land(t, 6, 0.35 + 0.75 * v, 0.9 + 0.08 * (1 - v));
      else if (o.kind === 'knock') land(t, 3, 0.3 + 0.6 * v, 1.12);
      else if (o.kind === 'tap') land(t, 1, 0.12 + 0.4 * v, 1.2 + 0.2 * (1 - v));
      else if (o.kind === 'roll') {
        const p = PACKS[pack] || PACKS.wood, d = Math.max(0.2, Math.min(2.5, o.dur || 0.5));
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(900, p.felt * 0.3); lp.connect(sfxBus);
        nb = nb || noiseBuf(1);
        const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true;
        const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9; f.frequency.setValueAtTime(320, t); f.frequency.linearRampToValueAtTime(190, t + d);
        const g = ctx.createGain(), peak = 0.05 + 0.08 * v;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.06); g.gain.exponentialRampToValueAtTime(peak * 0.5, t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        s.connect(f).connect(g).connect(lp); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05);
      }
    },
    correct(t) { bell(t, 1318.5, 0.5, 0.08, 3, 1); bell(t + 0.08, 1975.5, 0.6, 0.07, 3, 1); },
    wrong(t) { bell(t, 392, 0.35, 0.07, 1.5, 1.5); bell(t + 0.1, 370, 0.4, 0.06, 1.5, 1.5); },
    win(t) { [523.25, 659.25, 783.99, 987.77, 1174.66].forEach((hz, i) => bell(t + i * 0.09, hz, 1.8, 0.09, 1, 1.1)); bell(t + 0.5, 261.63, 2.2, 0.08, 1, 0.8); },
    loss(t) { [440, 392, 349.23, 329.63].forEach((hz, i) => bell(t + i * 0.16, hz, 1.4, 0.07, 1, 0.9)); },
    draw(t) { bell(t, 523.25, 1.2, 0.08, 1, 1); bell(t + 0.18, 659.25, 1.3, 0.07, 1, 1); },
    levelUp(t) { [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach((hz, i) => bell(t + i * 0.06, hz, 1.2, 0.08, 3, 1.4)); },
    achievement(t) { bell(t, 1567.98, 1.1, 0.09, 3.5, 2); bell(t + 0.12, 2093, 1.2, 0.08, 3.5, 2); bell(t + 0.24, 2637, 1.4, 0.07, 3.5, 2); },
    coach(t) { bell(t, 880, 0.5, 0.05, 2, 1); bell(t + 0.07, 1318.5, 0.6, 0.045, 2, 1); },
    low(t) { partial(t, 1760, 0.06, 0.08, 'square'); },
    // The puzzle solve streak. Each solve adds a bright step that climbs a little with the streak;
    // a broken streak is a glassy crack and a falling chime; a milestone rings bigger as the tier rises.
    streakUp(t, o) { const n = Math.min(12, (o.n || 1) - 1); bell(t, 1046.5 * Math.pow(2, n / 24), 0.45, 0.06, 3, 1.3); },
    streakBreak(t) {
      noise(t, 0.05, 5200, 1.2, 0.16, 'highpass'); noise(t + 0.03, 0.09, 2400, 2, 0.1, 'bandpass');
      [784, 659.25, 523.25, 392, 311.13].forEach((hz, i) => bell(t + 0.1 + i * 0.11, hz, 0.9, 0.07 - i * 0.008, 1.2, 1.6));
      partial(t + 0.12, 82.4, 0.6, 0.14, 'sine');
    },
    streakMilestone(t, o) {
      const tier = Math.max(0, [10, 25, 50, 100].indexOf(o.n || 10));
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093].slice(0, 4 + tier);
      notes.forEach((hz, i) => bell(t + i * 0.075, hz, 1.4 + tier * 0.3, 0.085, 3, 1.3));
      bell(t + notes.length * 0.075, 261.63, 2 + tier * 0.4, 0.07 + tier * 0.01, 1, 0.8);
      if (tier >= 2) [2637, 3136, 3520].forEach((hz, i) => bell(t + 0.5 + i * 0.09, hz, 1.2, 0.04, 4, 2));
    },
  };

  // info: the move (its mover and captured piece), so each piece sounds its own weight.
  function play(kind, info) {
    if (!sfxOn || !ready() || !FX[kind] || ctx.state !== 'running') return;   // never a burst of late sounds on wake
    try { FX[kind].call(FX, ctx.currentTime + 0.005, info || {}); } catch (e) { /* audio is optional */ }
  }

  // ---------------------------------------------------------- ambient score
  // Slow chords on a warm pad with a sparse melody over them. Each era room has its own
  // mood: the mode it is written in and the instrument that carries the tune (a harp on
  // the Nile, a sitar by the Taj, a guzheng in the Ming palace, a harpsichord in Venice).
  // A new voicing every few seconds; the melody wanders the scale, so nothing repeats exactly.
  const MOODS = {
    salon: { chords: [[48, 55, 62, 64, 71], [45, 52, 59, 60, 67], [41, 48, 55, 57, 64], [43, 50, 57, 59, 66], [40, 47, 54, 55, 62], [41, 48, 53, 57, 64]],
      scale: [60, 62, 64, 67, 69, 72, 74, 76, 79, 81], voice: 'ep', every: 8000 },
    library: { chords: [[45, 52, 57, 60, 64], [41, 48, 53, 57, 64], [43, 50, 55, 59, 62], [40, 47, 52, 55, 59]],
      scale: [57, 59, 60, 62, 64, 65, 67, 69, 71, 72], voice: 'ep', every: 9000 },
    marble: { chords: [[36, 48, 52, 55, 64], [41, 48, 53, 57, 65], [43, 50, 55, 59, 67], [45, 52, 57, 60, 64]],
      scale: [72, 74, 76, 77, 79, 81, 83, 84, 86, 88], voice: 'harp', every: 8000 },
    harvest: { chords: [[43, 50, 55, 59, 62], [36, 48, 52, 55, 64], [38, 50, 54, 57, 62], [40, 52, 55, 59, 64]],
      scale: [67, 69, 71, 74, 76, 79, 81, 83, 86, 88], voice: 'lyre', every: 7000 },
    // D hijaz, over a held D
    nile: { chords: [[38, 45, 50, 54, 57], [38, 46, 51, 55, 58], [38, 46, 50, 55, 58], [38, 48, 51, 55, 60]],
      scale: [62, 63, 66, 67, 69, 70, 72, 74, 75, 78], voice: 'harp', every: 8000 },
    // D dorian, open and bright
    athens: { chords: [[38, 50, 53, 57, 64], [43, 50, 55, 59, 62], [45, 52, 57, 60, 64], [36, 48, 52, 55, 62]],
      scale: [62, 64, 65, 67, 69, 71, 72, 74, 76, 77], voice: 'lyre', every: 8000 },
    // G mixolydian, stately
    roma: { chords: [[43, 50, 55, 59, 62], [41, 48, 53, 57, 60], [36, 48, 52, 55, 60], [43, 50, 55, 57, 62]],
      scale: [67, 69, 71, 72, 74, 76, 77, 79, 81, 83], voice: 'horn', every: 8000 },
    // an evening raga (yaman) over a drone of C and G
    mughal: { chords: [[36, 43, 48, 55, 64], [36, 43, 48, 54, 59], [36, 43, 47, 55, 62], [36, 43, 48, 57, 64]],
      scale: [59, 62, 64, 66, 69, 71, 72, 74, 76, 78], voice: 'sitar', every: 9000 },
    // the five-note scale, in open fifths
    ming: { chords: [[36, 43, 50, 55, 62], [33, 40, 45, 52, 57], [31, 38, 43, 50, 55], [36, 43, 45, 52, 57]],
      scale: [67, 69, 72, 74, 76, 79, 81, 84, 86, 88], voice: 'guzheng', every: 8000 },
    // D minor, as Vivaldi might have it
    venice: { chords: [[38, 50, 53, 57, 62], [34, 46, 50, 53, 58], [31, 43, 50, 55, 58], [33, 45, 49, 52, 57]],
      scale: [62, 64, 65, 67, 69, 70, 73, 74, 76, 77], voice: 'harpsichord', every: 7000 },
    // E minor, a ballet in the snow
    winter: { chords: [[40, 52, 55, 59, 64], [36, 48, 52, 55, 64], [33, 45, 52, 57, 60], [35, 47, 51, 54, 57]],
      scale: [64, 66, 67, 69, 71, 72, 75, 76, 78, 79], voice: 'celesta', every: 8000 },
    // a musette waltz in G, as on the Champ de Mars in 1889
    paris: { chords: [[31, 43, 47, 50, 55], [36, 43, 48, 52, 57], [38, 45, 50, 54, 60], [31, 43, 47, 50, 59]],
      scale: [67, 69, 71, 72, 74, 76, 78, 79, 81, 83], voice: 'harp', every: 7500 },
    // ninth chords and a blue note, late at night
    deco: { chords: [[36, 47, 52, 55, 62], [33, 43, 48, 52, 59], [38, 48, 53, 57, 64], [31, 41, 47, 52, 57]],
      scale: [60, 62, 63, 64, 67, 69, 72, 74, 75, 76], voice: 'ep', every: 7000 },
    // in-sen: a Japanese five-note scale, light and high
    tokyo: { chords: [[40, 47, 52, 57, 59], [45, 52, 57, 59, 64], [41, 48, 53, 57, 60], [40, 47, 52, 53, 59]],
      scale: [64, 65, 69, 71, 72, 76, 77, 81, 83, 84], voice: 'guzheng', every: 8000 },
    // F major, a chocolate shop waltz
    brussels: { chords: [[41, 48, 53, 57, 64], [38, 45, 50, 53, 60], [34, 46, 50, 53, 58], [36, 48, 52, 55, 58]],
      scale: [65, 67, 69, 70, 72, 74, 76, 77, 79, 81], voice: 'celesta', every: 7500 },
    // E lydian, floating under the sea
    reef: { chords: [[40, 52, 56, 59, 63], [42, 54, 58, 61, 64], [37, 49, 52, 56, 59], [40, 52, 58, 59, 66]],
      scale: [64, 66, 68, 70, 71, 73, 75, 76, 78, 80], voice: 'harp', every: 9000 },
    // raga bhairav at a desert fort
    amber: { chords: [[36, 43, 48, 55, 61], [36, 43, 49, 55, 60], [36, 43, 48, 52, 59], [36, 43, 47, 53, 60]],
      scale: [60, 61, 64, 65, 67, 68, 71, 72, 73, 76], voice: 'sitar', every: 9000 },
    // raga kalyani, festive and bright
    mysore: { chords: [[38, 45, 50, 57, 66], [38, 45, 50, 56, 61], [38, 45, 49, 57, 64], [38, 45, 50, 59, 66]],
      scale: [61, 62, 64, 66, 68, 69, 71, 73, 74, 76], voice: 'sitar', every: 8500 },
    // open fifths over the mountains
    greatwall: { chords: [[31, 38, 43, 50, 57], [36, 43, 48, 55, 62], [33, 40, 45, 52, 59], [31, 38, 45, 50, 55]],
      scale: [62, 64, 67, 69, 71, 74, 76, 79, 81, 83], voice: 'guzheng', every: 9000 },
    // a slow Alpine song in D
    swiss: { chords: [[38, 50, 54, 57, 62], [43, 50, 55, 59, 62], [45, 52, 57, 61, 64], [38, 50, 54, 57, 66]],
      scale: [62, 64, 66, 67, 69, 71, 73, 74, 76, 78], voice: 'horn', every: 8000 },
    // D hijaz kar, warm desert night
    dubai: { chords: [[38, 45, 50, 54, 57], [38, 46, 51, 54, 58], [38, 45, 50, 53, 61], [38, 46, 50, 55, 58]],
      scale: [62, 63, 66, 67, 69, 70, 73, 74, 75, 78], voice: 'harp', every: 8500 },
    // bright and glassy, C major sevenths
    crystal: { chords: [[36, 48, 52, 59, 64], [41, 48, 53, 57, 64], [43, 50, 55, 59, 66], [45, 52, 57, 60, 67]],
      scale: [72, 74, 76, 79, 81, 83, 84, 86, 88, 91], voice: 'celesta', every: 8000 },
    // slow and wide, under the northern lights
    aurora: { chords: [[33, 45, 52, 59, 64], [29, 41, 48, 55, 64], [36, 48, 55, 59, 67], [31, 43, 50, 57, 62]],
      scale: [64, 67, 69, 71, 72, 74, 76, 79, 81, 83], voice: 'ep', every: 10000 },
    // a fairy-tale in B flat
    castle: { chords: [[34, 46, 50, 53, 58], [39, 46, 51, 55, 58], [41, 48, 53, 57, 60], [31, 43, 50, 55, 58]],
      scale: [70, 72, 74, 75, 77, 79, 81, 82, 84, 86], voice: 'harp', every: 7500 },
    // a drone and a horn call at dawn
    stonehenge: { chords: [[33, 40, 45, 52, 57], [33, 40, 45, 50, 57], [33, 40, 43, 52, 55], [33, 40, 45, 52, 59]],
      scale: [57, 60, 62, 64, 67, 69, 72, 74, 76, 79], voice: 'horn', every: 10000 },
    // a drone and an old pentatonic tune
    indus: { chords: [[36, 43, 48, 55, 60], [36, 43, 50, 55, 62], [36, 43, 48, 53, 57], [36, 43, 47, 55, 59]],
      scale: [60, 62, 65, 67, 69, 72, 74, 77, 79, 81], voice: 'lyre', every: 9500 },
    // Andean pentatonic in A minor
    inca: { chords: [[33, 45, 52, 57, 60], [36, 48, 52, 55, 60], [31, 43, 50, 55, 59], [28, 40, 47, 52, 55]],
      scale: [57, 60, 62, 64, 67, 69, 72, 74, 76, 79], voice: 'lyre', every: 8500 },
    // a low drone and a slow northern tune on the horn, by the fire
    norse: { chords: [[26, 38, 45, 50, 57], [26, 38, 45, 48, 55], [24, 36, 43, 48, 55], [26, 38, 45, 50, 53]],
      scale: [50, 53, 55, 57, 60, 62, 65, 67, 69, 72], voice: 'horn', every: 9000 },
    // the lyre in the Dorian mode, over the sea
    sounion: { chords: [[38, 50, 57, 62, 65], [36, 48, 55, 60, 64], [41, 48, 53, 57, 62], [43, 50, 55, 59, 62]],
      scale: [62, 64, 65, 67, 69, 71, 72, 74, 76, 77], voice: 'lyre', every: 8000 },
    // slow, floating whole-tone bells, far out in space
    saturn: { chords: [[36, 48, 55, 62, 66], [34, 46, 53, 60, 64], [38, 50, 57, 62, 66], [32, 44, 51, 58, 62]],
      scale: [66, 68, 70, 72, 74, 76, 78, 80, 82, 84], voice: 'celesta', every: 9500 },
    // a heroic tune on the horn in D minor, between the two kingdoms
    twinrealms: { chords: [[26, 38, 45, 50, 53], [22, 34, 41, 46, 50], [24, 36, 43, 48, 52], [21, 33, 40, 45, 49]],
      scale: [50, 52, 53, 55, 57, 58, 60, 62, 64, 65], voice: 'horn', every: 8500 },
    // a bouncy storybook tune on the harp in C major, among the clouds
    skyisles: { chords: [[36, 48, 55, 60, 64], [41, 48, 53, 57, 60], [43, 50, 55, 59, 62], [33, 45, 52, 57, 60]],
      scale: [60, 62, 64, 65, 67, 69, 71, 72, 74, 76], voice: 'harp', every: 6500 },
    // wide, shining chords on the electric piano, out among the star fleets
    starbridge: { chords: [[33, 45, 52, 59, 64], [29, 41, 48, 55, 60], [36, 48, 55, 62, 67], [31, 43, 50, 57, 62]],
      scale: [57, 59, 60, 62, 64, 67, 69, 71, 72, 76], voice: 'ep', every: 8500 },
    // a warm Arabian (Hijaz) tune on a plucked string, above the clouds
    burj: { chords: [[38, 50, 57, 62, 66], [38, 50, 55, 62, 67], [36, 48, 55, 60, 63], [38, 50, 57, 62, 66]],
      scale: [62, 63, 66, 67, 69, 70, 72, 74, 75, 78], voice: 'lyre', every: 8000 },
    // slow Lydian bells under the stars
    observatory: { chords: [[38, 50, 57, 64, 68], [40, 52, 59, 64, 68], [36, 48, 55, 62, 66], [38, 50, 57, 62, 69]],
      scale: [62, 64, 66, 68, 69, 71, 73, 74, 76, 78], voice: 'celesta', every: 9000 },
    // a dark minor drone with a horn call between the fire and the ice
    rift: { chords: [[28, 40, 47, 52, 55], [29, 41, 48, 53, 57], [26, 38, 45, 50, 53], [28, 40, 47, 52, 59]],
      scale: [52, 55, 57, 59, 60, 62, 64, 67, 69, 71], voice: 'horn', every: 8500 },
    // a music box in a bright major, ticking along
    clocktower: { chords: [[36, 48, 55, 60, 64], [41, 48, 53, 57, 60], [43, 50, 55, 59, 62], [36, 48, 55, 60, 64]],
      scale: [60, 62, 64, 67, 69, 72, 74, 76, 79, 81], voice: 'celesta', every: 6500 },
    // soft synth chords in the rain, minor ninths
    neonroof: { chords: [[33, 45, 52, 55, 59], [29, 41, 48, 52, 55], [36, 48, 55, 59, 62], [31, 43, 50, 53, 57]],
      scale: [57, 59, 60, 62, 64, 67, 69, 71, 72, 76], voice: 'ep', every: 7500 },
    // wide, floating fifths between light and dark
    citadel: { chords: [[38, 50, 57, 62, 69], [34, 46, 53, 58, 65], [36, 48, 55, 60, 67], [41, 53, 60, 65, 72]],
      scale: [62, 64, 65, 67, 69, 72, 74, 76, 77, 79], voice: 'harp', every: 9000 },
    // deep drums of fifths and a slow, wondering tune on the horn, in the valley of giants
    dinoval: { chords: [[29, 41, 48, 53, 57], [27, 39, 46, 51, 55], [32, 44, 51, 56, 60], [29, 41, 48, 53, 60]],
      scale: [53, 55, 57, 60, 62, 65, 67, 69, 72, 74], voice: 'horn', every: 9500 },
    // a fairy-tale harp in E Lydian, soft and sparkling
    forest: { chords: [[28, 40, 47, 52, 56], [30, 42, 49, 54, 58], [33, 45, 52, 56, 61], [28, 40, 47, 51, 56]],
      scale: [64, 66, 68, 70, 71, 73, 75, 76, 78, 80], voice: 'harp', every: 7000 },
    // open fifths and a bright folk tune on the lyre, over the water
    fjord: { chords: [[31, 43, 50, 55, 62], [29, 41, 48, 53, 60], [34, 46, 53, 58, 62], [31, 43, 50, 55, 59]],
      scale: [55, 57, 58, 60, 62, 65, 67, 69, 70, 72], voice: 'lyre', every: 8000 },
    // a horn call at sunrise over a low drone, in the Dorian mode
    longhouse: { chords: [[26, 38, 45, 50, 57], [24, 36, 43, 48, 55], [26, 38, 45, 50, 53], [29, 41, 48, 53, 57]],
      scale: [50, 52, 53, 55, 57, 59, 60, 62, 64, 65], voice: 'horn', every: 8500 },
    // a bright Lydian air on the celesta, among white marble
    studio: { chords: [[41, 53, 60, 65, 69], [43, 55, 62, 67, 71], [41, 53, 60, 64, 69], [36, 48, 55, 60, 64]],
      scale: [65, 67, 69, 71, 72, 74, 76, 77, 79, 81], voice: 'celesta', every: 8500 },
    // a stately court air in D major, under the blue vaults
    keep: { chords: [[38, 50, 57, 62, 66], [43, 55, 59, 62, 67], [45, 57, 61, 64, 69], [38, 50, 57, 62, 66]],
      scale: [62, 64, 66, 67, 69, 71, 73, 74, 76, 78], voice: 'harpsichord', every: 8000 },
    // a slow sea shanty in A minor, the ship rocking at anchor
    admiral: { chords: [[33, 45, 52, 57, 60], [38, 50, 57, 62, 65], [40, 52, 56, 59, 64], [33, 45, 52, 57, 60]],
      scale: [57, 59, 60, 62, 64, 65, 67, 69, 71, 72], voice: 'horn', every: 9000 },
    // soft star-gazing bells in E minor
    emeraldhall: { chords: [[28, 40, 47, 52, 55], [36, 48, 55, 59, 64], [31, 43, 50, 55, 59], [35, 47, 54, 59, 63]],
      scale: [64, 66, 67, 69, 71, 72, 74, 76, 78, 79], voice: 'harp', every: 9500 },
    // a pentatonic tune on a plucked string by the falls
    pavilion: { chords: [[31, 43, 50, 55, 62], [36, 48, 55, 60, 64], [33, 45, 52, 57, 64], [31, 43, 50, 55, 59]],
      scale: [62, 64, 67, 69, 71, 74, 76, 79, 81, 83], voice: 'guzheng', every: 8000 },
  };
  let mood = MOODS.salon;
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
  // A plucked string: a bright tone whose filter closes as it rings. bend (in semitones)
  // slides into the note, vib adds a late vibrato, as on a guzheng or a sitar.
  function pluck(t, hz, dur, gain, bright, out, o) {
    o = o || {};
    const a = ctx.createOscillator(), b = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    a.type = 'sawtooth'; b.type = 'triangle';
    for (const [osc, k] of [[a, 1], [b, 2.003]]) {
      if (o.bend) { osc.frequency.setValueAtTime(hz * k * Math.pow(2, -o.bend / 12), t); osc.frequency.exponentialRampToValueAtTime(hz * k, t + 0.09); } else osc.frequency.value = hz * k;
    }
    if (o.vib) {
      const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.2;
      lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(hz * 0.012, t + 0.5);
      l.connect(lg); lg.connect(a.frequency); lg.connect(b.frequency); l.start(t); l.stop(t + dur + 0.1);
    }
    f.type = 'lowpass'; f.Q.value = o.buzz ? 6 : 1.5;
    f.frequency.setValueAtTime(Math.min(16000, hz * bright), t); f.frequency.exponentialRampToValueAtTime(hz * 1.1, t + dur * 0.55);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    a.connect(f); b.connect(f); f.connect(g).connect(out);
    const send = ctx.createGain(); send.gain.value = 0.7; g.connect(send).connect(wetFor(out));
    a.start(t); b.start(t); a.stop(t + dur + 0.1); b.stop(t + dur + 0.1);
  }
  // A soft brass voice: the filter opens with the breath and closes again.
  function horn(t, hz, dur, gain, out) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = hz;
    f.type = 'lowpass'; f.Q.value = 0.7;
    f.frequency.setValueAtTime(hz * 1.2, t); f.frequency.linearRampToValueAtTime(hz * 3.2, t + 0.25); f.frequency.exponentialRampToValueAtTime(hz * 1.4, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.18); g.gain.setValueAtTime(gain, t + dur * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(out);
    const send = ctx.createGain(); send.gain.value = 0.8; g.connect(send).connect(wetFor(out));
    o.start(t); o.stop(t + dur + 0.1);
  }
  function note(voice, t, hz, gain, out) {
    switch (voice) {
      case 'harp': return pluck(t, hz, 2.8, gain * 1.3, 7, out);
      case 'lyre': return pluck(t, hz, 3.4, gain * 1.2, 4, out);
      case 'sitar': return pluck(t, hz, 3.2, gain * 1.1, 14, out, { bend: 1, buzz: true, vib: true });
      case 'guzheng': return pluck(t, hz, 2.6, gain * 1.2, 9, out, { vib: true });
      case 'harpsichord': pluck(t, hz, 1.4, gain * 1.1, 16, out); return pluck(t, hz * 2, 1.0, gain * 0.4, 12, out);
      case 'celesta': bell(t, hz * 2, 2.4, gain, 4, 0.6, out); return bell(t, hz * 4, 1.2, gain * 0.25, 4, 0.4, out);
      case 'horn': return horn(t, hz / 2, 2.6, gain * 0.9, out);
      default: return bell(t, hz, 3, gain, 1, 0.9, out);
    }
  }
  function startMusic() {
    if (music || !ready()) return;
    const out = ctx.createGain(); out.gain.value = 1; out.connect(musicBus);
    out.wet = musicWet;
    const wet = ctx.createGain(); wet.gain.value = 1.6; out.connect(wet).connect(musicWet);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.4; lp.connect(out);
    const lfo = ctx.createOscillator(), lfoG = ctx.createGain(); lfo.frequency.value = 0.05; lfoG.gain.value = 350; lfo.connect(lfoG).connect(lp.frequency); lfo.start();
    music = { out, lp, lfo, timer: 0, step: 0, at: 4, mood: null };
    musicLevel(talkingNow ? DUCKED : 1, 1.5);
    const chord = () => {
      if (!music) return;
      const m = mood, t = ctx.currentTime + 0.05;
      if (music.mood !== m) { music.mood = m; music.step = 0; music.at = 3 + Math.floor(Math.random() * 4); }
      const c = m.chords[music.step % m.chords.length];
      music.step += 1 + (Math.random() < 0.3 ? 1 : 0);
      // Each chord swells in while the last one fades out under it (straight-line fades that overlap
      // by 3.5 s), so the pad never drops out between chords.
      const len = m.every / 1000 + 3.5;
      for (const n of c) {
        for (const det of [-6, 6]) {
          const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = midi(n); o.detune.value = det + (Math.random() - 0.5) * 4;
          const g = ctx.createGain();
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.018, t + 2.5); g.gain.setValueAtTime(0.018, t + len - 3.5); g.gain.linearRampToValueAtTime(0, t + len);
          o.connect(g).connect(music.lp); o.start(t); o.stop(t + len + 0.2);
        }
      }
      // The melody wanders up and down the scale, mostly by step, on a slow beat.
      const notes = 2 + Math.floor(Math.random() * 3), beat = m.voice === 'harpsichord' ? 0.2 : 0.75;
      let when = t + 1 + Math.random();
      for (let i = 0; i < notes; i++) {
        music.at = Math.max(0, Math.min(m.scale.length - 1, music.at + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
        note(m.voice, when, midi(m.scale[music.at]), 0.05 + Math.random() * 0.03, out);
        when += beat * (1 + Math.floor(Math.random() * (m.voice === 'harpsichord' ? 2 : 3)));
      }
      music.timer = setTimeout(chord, m.every);
    };
    music.next = chord;
    chord();
  }
  // The room on the table sets the mood; a new one comes in on the next chord, soon after.
  function setMood(id) {
    const m = MOODS[id] || MOODS.salon;
    if (m === mood) return;
    mood = m;
    if (music) { clearTimeout(music.timer); music.timer = setTimeout(music.next, 1500); }
  }
  function stopMusic() {
    if (!music) return;
    const m = music; music = null;
    clearTimeout(m.timer);
    if (ctx) {
      musicLevel(0, 0.6);
      setTimeout(() => { try { m.lfo.stop(); m.out.disconnect(); } catch (e) { /* already stopped */ } }, 3000);
    }
  }

  // Recorded voices: one pack per voice (voice/<id>.mp3, made by tools/voice) holding every clip
  // back to back, and voice/index.json giving each clip's size. A clip is fetched as a byte range;
  // where the host ignores ranges, the first request brings the whole pack and later clips are cut
  // from it. A host with a file size limit can split a pack into parts, each a run of whole clips
  // (index entry parts: [{ url, n, b64 }]), and a host that only serves text gets parts as base64.
  // When the game runs from the single offline file there are no recordings, and lessons fall back
  // to the device's speech engine.
  const V = (typeof CHACKLATE_VOICE !== 'undefined') ? CHACKLATE_VOICE : { voices: [], events: {}, moves: {} };
  const OLD_IDS = { mira: 'heart', arthur: 'george' };
  let coachVoice = 'toby', callVoice = 'toby', announceOn = false, deviceFallback = true;
  let index = null, indexLoad = null, current = null, queueId = 0;
  let samples = null, previewId = 0; const sampleBufs = new Map();
  const clips = new Map(), packs = new Map();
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
  function loadIndex() {
    if (indexLoad) return indexLoad;
    if (typeof fetch === 'undefined' || location.protocol === 'file:') { index = {}; return (indexLoad = Promise.resolve(index)); }
    indexLoad = fetch('voice/index.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((j) => {
      index = {};
      for (const [id, v] of Object.entries(j.voices || {})) {
        const keys = (j.keys || {})[v.lang] || [];
        if (keys.length !== v.sizes.length) continue;
        // a part may start part-way into a file it shares with other voices (at: its first character)
        const parts = (v.parts || [{ url: 'voice/' + id + '.mp3' + (v.v ? '?v=' + v.v : ''), n: keys.length }]).map((p) => ({ url: p.url, b64: !!p.b64, n: p.n, at: p.at || 0 }));
        if (parts.reduce((t, p) => t + p.n, 0) !== keys.length) continue;
        const at = new Map();
        let part = 0, left = parts[0].n, start = parts[0].at;
        keys.forEach((k, i) => {
          if (!left) { part++; left = parts[part].n; start = parts[part].at; }
          const n = parts[part].b64 ? 4 * Math.ceil(v.sizes[i] / 3) : v.sizes[i];
          at.set(k, [parts[part], start, start + n]);
          start += n; left--;
        });
        index[id] = { at };
      }
      return fetch('coach/index.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    }).then((c) => {
      // The coach packs, one per coach voice: the pieces of every coach line, one after another (see coach()).
      for (const [id, v] of Object.entries((c && c.voices) || {})) {
        if (!c.keys || c.keys.length !== v.sizes.length) continue;
        const p = { url: 'coach/' + id + '.mp3' + (v.v ? '?v=' + v.v : ''), n: c.keys.length };
        const at = new Map();
        let start = 0;
        c.keys.forEach((k, i) => { at.set(k, [p, start, start + v.sizes[i]]); start += v.sizes[i]; });
        index['coach:' + id] = { at, name: v.name };
      }
      return index;
    });
    return indexLoad;
  }
  function has(id, key) { return !!(index && index[id] && index[id].at.has(key)); }
  function unbase64(s) {
    const bin = atob(s), out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out.buffer;
  }
  // A whole pack (or part), fetched once.
  function whole(p) {
    if (!packs.has(p.url)) {
      packs.set(p.url, fetch(p.url).then((r) => { if (!found(r)) throw new Error('missing'); return p.b64 ? r.text() : r.arrayBuffer(); })
        .catch((e) => { packs.delete(p.url); throw e; }));
    }
    return packs.get(p.url);
  }
  const cut = (p, data, a, b) => (p.b64 ? unbase64(data.slice(a, b)) : data.slice(a, b));
  // The bytes of one clip: a range request while the host honours them, else a cut of the whole pack.
  async function bytes(id, key) {
    const [p, a, b] = index[id].at.get(key);
    if (packs.has(p.url) || p.ranges === false) return cut(p, await whole(p), a, b);
    // Until the first answer shows whether ranges work, other clips wait rather than each
    // risking a download of the whole pack.
    if (p.ranges === undefined && p.probe) { await p.probe.catch(() => {}); return bytes(id, key); }
    const req = fetch(p.url, { headers: { Range: 'bytes=' + a + '-' + (b - 1) } });
    if (p.ranges === undefined) p.probe = req;
    const r = await req.catch((e) => { p.probe = null; throw e; });
    if (!found(r)) { p.probe = null; throw new Error('missing'); }
    if (r.status === 206) { p.ranges = true; return p.b64 ? unbase64(await r.text()) : r.arrayBuffer(); }
    p.ranges = false;
    if (!packs.has(p.url)) packs.set(p.url, p.b64 ? r.text() : r.arrayBuffer());
    return cut(p, await whole(p), a, b);
  }
  function clip(id, key) {
    const k = id + '/' + key;
    if (!clips.has(k)) {
      clips.set(k, bytes(id, key).then((b) => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej))).catch((e) => { clips.delete(k); throw e; }));
    }
    return clips.get(k);
  }
  // The music sits about 14 dB under the voices (it was 26 dB under, too quiet to hear on a phone),
  // and dips a further 10 dB while anyone talks.
  const MUSIC_LIFT = 4, DUCKED = 0.32;
  let talkingNow = false;
  function musicLevel(k, tc) {
    if (!ctx) return;
    const v = musicVol * 0.5 * MUSIC_LIFT * k, now = ctx.currentTime;
    for (const g of [musicBus.gain, musicWet.gain]) { g.cancelScheduledValues(now); g.setTargetAtTime(v, now, tc); }
  }
  function duck(on) {
    talkingNow = on;
    if (music && ctx) musicLevel(on ? DUCKED : 1, on ? 0.3 : 0.8);
  }
  function stopSpeech() {
    queueId++;
    if (whoTalks) talking(false, whoTalks);
    if (current) { try { current.stop(); } catch (e) { /* already ended */ } current = null; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }
  // Every recording plays at the same loudness. A quick measure of a clip's loud parts (50 ms frames,
  // gated like a loudness meter: frames under -50 dB, or 20 dB under the loudest, don't count) sets
  // its gain, within limits and never past full scale. The first 8 ms fade in, so a clip that starts
  // right on a word never clicks. LEVEL is the gated level of the median recorded clip.
  const LEVEL = -17.6;
  const levels = new WeakMap();
  function energy(b) {
    if (!levels.has(b)) {
      const d = b.getChannelData(0), w = Math.max(1, Math.floor(b.sampleRate * 0.05)), ms = [];
      let peak = 0;
      for (let i = 0; i + w <= d.length; i += w) {
        let e = 0;
        for (let j = i; j < i + w; j++) { const x = d[j]; e += x * x; if (x > peak) peak = x; else if (-x > peak) peak = -x; }
        ms.push(e / w);
      }
      levels.set(b, { ms, peak });
    }
    return levels.get(b);
  }
  function gainFor(bufs) {
    const all = [];
    let peak = 0;
    for (const b of bufs) { const m = energy(b); all.push(...m.ms); peak = Math.max(peak, m.peak); }
    const top = all.reduce((a, x) => Math.max(a, x), 0);
    const kept = all.filter((x) => x > 1e-5 && x > top * 0.01);
    if (!kept.length || !peak) return 1;
    const db = 10 * Math.log10(kept.reduce((a, x) => a + x, 0) / kept.length);
    return Math.min(2.2, Math.max(0.6, Math.pow(10, (LEVEL - db) / 20)), 0.98 / peak);
  }
  function voiceOut(bufs, t) {
    const g = ctx.createGain(), k = gainFor(bufs);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(k, t + 0.008);
    g.connect(master);
    return g;
  }
  // Plays recordings back to back with a short breath between them. Resolves false if any is missing.
  async function playKeys(id, keys, gap) {
    if (!ready()) return false;
    await loadIndex();
    if (!keys.every((k) => has(id, k))) return false;
    const my = ++queueId;
    let bufs;
    try { bufs = await Promise.all(keys.map((k) => clip(id, k))); } catch (e) { return false; }
    if (my !== queueId) return true;
    if (current) { try { current.stop(); } catch (e) { /* already ended */ } }
    let t = ctx.currentTime + 0.03, last = null;
    const voiceBus = voiceOut(bufs, t);
    for (const b of bufs) {
      const s = ctx.createBufferSource(); s.buffer = b; s.connect(voiceBus); s.start(t);
      t += b.duration + (gap || 0.06); last = s;
    }
    current = last;
    duck(true);
    last.onended = () => { if (current === last) { current = null; duck(false); } };
    return true;
  }

  // The player's language (src/i18n.js). Everything Rooky and the friends say follows it: the
  // text is translated with I18N.text, a recording in that language plays when there is one
  // (<folder>/<lang>/...), and otherwise the device's own voice for that language reads it.
  const I18N = typeof ChacklateI18n !== 'undefined' ? ChacklateI18n : null;
  const here = () => (I18N ? I18N.info : { id: 'en', speech: 'en-IN' });
  const inLang = (text) => (I18N ? I18N.text(text) : text);
  const speechTag = (lang) => ((I18N && I18N.LANGS.find((l) => l.id === lang)) || { speech: 'en-IN' }).speech;

  // Device speech engine, used only when there is no recording.
  const deviceVoices = {};
  function pickVoice(lang) {
    if (!('speechSynthesis' in window)) return null;
    if (deviceVoices[lang]) return deviceVoices[lang];
    const vs = speechSynthesis.getVoices();
    let v = null;
    if (lang === 'en') v = vs.find((x) => /en-(IN|GB)/i.test(x.lang) && /female|natural|neural|samantha|serena|veena/i.test(x.name)) || vs.find((x) => /^en/i.test(x.lang)) || null;
    else {
      const tag = speechTag(lang).toLowerCase().replace('_', '-');
      const mine = vs.filter((x) => x.lang.toLowerCase().replace('_', '-').split('-')[0] === lang);
      v = mine.find((x) => x.lang.toLowerCase().replace('_', '-') === tag && /natural|neural|enhanced|premium|google/i.test(x.name)) ||
        mine.find((x) => x.lang.toLowerCase().replace('_', '-') === tag) || mine[0] || null;
    }
    if (v) deviceVoices[lang] = v;
    return v;
  }
  // Sentences and clauses are spoken one at a time with a breath between them (longer after a full
  // stop than after a comma), because device voices tend to run a whole paragraph together.
  function phrases(text) {
    return (String(text).match(/[^,;:.!?]+(?:[,;:]|[.!?]+["”’)]*|$)/g) || []).map((p) => p.trim()).filter(Boolean);
  }
  function device(text, rate, lang, onEnd) {
    if (!('speechSynthesis' in window)) return false;
    speechSynthesis.cancel();
    const v = pickVoice(lang || 'en');
    const parts = phrases(text), my = queueId;
    if (music) duck(true);
    let over = false;
    const finish = () => { if (over) return; over = true; if (onEnd) onEnd(); };
    const next = (i) => {
      if (over) return;
      if (my !== queueId) { finish(); return; }   // cut short by something else: still finished
      if (i >= parts.length) { duck(false); finish(); return; }
      const u = new SpeechSynthesisUtterance(parts[i]);
      if (v) u.voice = v;
      u.lang = v ? v.lang : speechTag(lang || 'en');
      u.rate = rate || 1; u.pitch = 1;
      u.onend = () => setTimeout(() => next(i + 1), /[,;:]$/.test(parts[i]) ? PAUSE.comma : PAUSE.stop);
      // cut short, or the device refused to speak (no voice, not allowed yet): the line is over, so
      // the speaking ring, the ducked music and whoever waits on the line are not left hanging
      u.onerror = () => { if (my === queueId) duck(false); finish(); };
      speechSynthesis.speak(u);
    };
    next(0);
    return true;
  }
  const voiceInfo = (id) => V.voices.find((v) => v.id === id) || null;
  // The device's own voice stands in only where no recorded voice can play at all (the page opened
  // as a file) or when the player picked it. Once the recorded voices are in, a line that has no
  // recording stays unspoken (its words are still on screen) instead of a stranger's voice cutting in.
  const recorded = () => !!(index && Object.keys(index).length);
  const mayUseDevice = (id) => deviceFallback && (id === 'device' || !recorded());
  // In a language with no recording yet, the device's voice for that language is the only way to
  // hear it, so it always stands in there.
  const mayUseDeviceIn = (id, lang) => mayUseDevice(id) || (deviceFallback && !!lang && lang !== 'en');
  // Lesson and coach lines (English text from the content files, or the coach's own words, which
  // are already in the player's language). In another language: the voice recorded in that
  // language for lessons, else the device's voice.
  async function say(text, rate) {
    if (!canTalk()) return false;   // nothing speaks before the first tap
    stopSpeech();
    const L = here();
    if (L.id !== 'en') {
      const said = inLang(text);
      const v = V.voices.find((x) => x.lang === L.id && x.lessons);
      if (v && await playKeys(v.id, [voiceKey(said)])) return true;
      return deviceFallback ? device(said, rate, L.id) : false;
    }
    const id = coachVoice;
    if (id !== 'device' && await playKeys(id, [voiceKey(text)])) return true;
    // a line the chosen voice hasn't recorded yet is said by Rooky's own voice rather than not at all
    if (id !== 'device' && id !== 'toby' && await playKeys('toby', [voiceKey(text)])) return true;
    return mayUseDevice(id) ? device(text, rate, 'en') : false;
  }
  // Rooky's coach lines. The game cuts each English line into recorded pieces (setCoachSplit:
  // fixed words, names and numbers, moves and squares said word by word) and they are played back to
  // back from the coach pack, with a breath at each comma and full stop. Nothing is made up on the
  // fly: a line with a piece that has no recording goes to the device voice only where that is
  // allowed, else stays unsaid. Resolves when the line ends or is cut short; a new line or hush()
  // cuts it short, and calling it again says it again.
  let coachSplit = null, coachWho = 'rooky';
  const coachId = () => 'coach:' + (index && index['coach:' + coachWho] ? coachWho : 'rooky');
  function coachKeys(text) {
    const parts = coachSplit ? coachSplit(text) : null;
    const B = V.moves.en;
    if (!parts || !B) return null;
    const keys = [], gaps = [];
    parts.forEach((p, i) => {
      if (p.pause) { if (keys.length) gaps[keys.length - 1] = Math.max(gaps[keys.length - 1] || 0, PAUSE[p.pause] / 1000); return; }
      const next = parts[i + 1];
      // a square the line goes on after is said the way it sounds mid-sentence ("on e4 and attacks"),
      // not with the fall of a sentence's last word
      const sq = p.sq && B.file[p.sq[0]] + ' ' + B.rank[p.sq[1]];
      const sqKey = sq && next && !next.pause && index && index[coachId()] && index[coachId()].at.has(voiceKey('mid:' + sq)) ? 'mid:' + sq : sq;
      let w = p.line ? [p.line] : p.san ? moveWords(p.san, 'en') : p.sq ? [sqKey] : [B.file[p.file]];
      // Said the way a person says it: "exd4 wins a knight" is "Pawn takes on d4, and wins a knight",
      // not "Pawn takes d4 wins a knight" in one breath.
      if (p.san && /x/.test(p.san) && w[1] === B.takes) w = [w[0], w[1], 'on'].concat(w.slice(2));
      // the words of one phrase run together, the way a person says them (the clips' own silence is trimmed)
      // the pieces of one phrase run on into each other, the way a person says them: each piece was
      // recorded in the middle of a sentence (tools/voice/carry.py) and its own silence is trimmed
      for (const x of w) if (x) { keys.push(voiceKey(x)); gaps.push(0); }
      // a breath after a sentence or clause that ends inside a recorded piece ("Beautifully done!")
      if (p.line && next) {
        if (/[.!?]$/.test(p.line)) gaps[keys.length - 1] = PAUSE.stop / 1000;
        else if (/[,;:]$/.test(p.line)) gaps[keys.length - 1] = PAUSE.comma / 1000;
      }
      // a new clause ("... on e4, and attacks the knight") gets a small lift of breath; the next item
      // of a list ("the king on e8 and the rook on a8") a shorter one
      if (next && next.line && /^and /i.test(next.line) && keys.length && gaps[keys.length - 1] < 0.05) {
        gaps[keys.length - 1] = /^and (the |your )?(pawn|knight|bishop|rook|queen|king)\b/i.test(next.line) ? 0.06 : 0.16;
      }
      if (p.san && next && next.line && /^(wins|takes|attacks|forks|pins|skewers|uncovers|gives|promotes|tucks)\b/.test(next.line)) {
        gaps[keys.length - 1] = PAUSE.comma / 1000;
        keys.push(voiceKey('and')); gaps.push(0);
      }
    });
    return keys.length ? { keys, gaps } : null;
  }
  // A recorded piece without the hush before and after it: the coach strings pieces into one sentence,
  // and each clip's own lead-in and tail would otherwise put a gap after every word.
  const trimmed = new WeakMap();
  function trimClip(b) {
    if (trimmed.has(b)) return trimmed.get(b);
    const d = b.getChannelData(0), n = d.length, th = 0.012;
    let a = 0, z = n - 1;
    while (a < n && Math.abs(d[a]) < th) a++;
    while (z > a && Math.abs(d[z]) < th) z--;
    a = Math.max(0, a - Math.round(b.sampleRate * 0.012));
    z = Math.min(n, z + Math.round(b.sampleRate * 0.04));
    let out = b;
    if (z - a > b.sampleRate * 0.05 && (a > 0 || z < n)) {
      out = ctx.createBuffer(b.numberOfChannels, z - a, b.sampleRate);
      for (let c = 0; c < b.numberOfChannels; c++) {
        const src = b.getChannelData(c).subarray(a, z), dst = out.getChannelData(c);
        dst.set(src);
        // a few milliseconds of fade at each end, so the cut never clicks
        const f = Math.min(Math.round(b.sampleRate * 0.006), dst.length >> 2);
        for (let i = 0; i < f; i++) { const g = i / f; dst[i] *= g; dst[dst.length - 1 - i] *= g; }
      }
    }
    trimmed.set(b, out);
    return out;
  }
  function coach(text) {
    stopSpeech();
    const my = queueId;
    return new Promise((done) => {
      const end = () => { if (my === queueId) { current = null; duck(false); talking(false, 'coach'); } done(); };
      if (!text || !ready()) return done();
      talking(true, 'coach');
      const viaDevice = () => { if (my !== queueId) return done(); if (!(deviceFallback && device(text, 1, 'en', end))) end(); };
      loadIndex().then(async () => {
        const plan = coachKeys(text);
        const id = coachId();
        if (coachWho === 'device' || !plan || !index[id] || !plan.keys.every((k) => index[id].at.has(k))) return viaDevice();
        let bufs;
        try { bufs = (await Promise.all(plan.keys.map((k) => clip(id, k)))).map(trimClip); } catch (e) { return viaDevice(); }
        if (my !== queueId) return done();
        let t = ctx.currentTime + 0.03, last = null;
        const bus = voiceOut(bufs, t);
        const srcs = bufs.map((b, i) => { const src = ctx.createBufferSource(); src.buffer = b; src.connect(bus); src.start(t); t += b.duration + plan.gaps[i]; return (last = src); });
        // cut short: every piece still waiting stops too
        current = { stop() { for (const x of srcs) { try { x.stop(); } catch (e) { /* not started */ } } try { bus.disconnect(); } catch (e) { /* gone */ } done(); } };
        const mine = current;
        duck(true);
        last.onended = () => { if (current === mine) end(); else done(); };
      });
    });
  }
  // A game call such as "check" or "mate.win", in the language of the chosen call voice.
  async function event(key) {
    if (callVoice === 'off' || !canTalk()) return false;
    let v = voiceInfo(callVoice);
    // A language with no recorded call voice says its calls with the device's voice.
    if (here().id !== 'en' && (!v || v.lang !== here().id) && V.events[here().id]) v = null;
    const lang = v ? v.lang : here().id;
    const text = (V.events[lang] || {})[key] || (V.events.en || {})[key];
    if (!text) return false;
    stopSpeech();
    if (v && await playKeys(v.id, [voiceKey(text)])) return true;
    return mayUseDeviceIn(callVoice, lang) ? device(text, 1, lang) : false;
  }
  // The words for a move in SAN, e.g. "Nxe5+" becomes Knight, takes, ee five, check.
  // old: an old variation (Chaturanga), whose pieces keep their old names (Mantri, Gaja...).
  function moveWords(san, lang, old) {
    const B = V.moves[lang] || V.moves.en;
    if (!B) return [];
    const M = old && B.old ? Object.assign({}, B, { piece: B.old.piece, promote: Object.assign({}, B.promote, B.old.promote) }) : B;
    const s = String(san).replace(/[!?]+$/, '');
    const tail = /#$/.test(s) ? [M.mate] : /\+$/.test(s) ? [M.check] : [];
    if (/^O-O-O/.test(s)) return [M.castleQ].concat(tail);
    if (/^O-O/.test(s)) return [M.castleK].concat(tail);
    const m = s.match(/^([KQRBN])?([a-h])?([1-8])?(x)?([a-h])([1-8])(?:=([QRBN]))?/);
    if (!m) return [];
    const words = [M.piece[m[1] || 'P']];
    if (m[4]) words.push(M.takes);
    words.push(M.file[m[5]] + ' ' + M.rank[m[6]]);
    if (m[7]) words.push(M.promote[m[7]]);
    return words.concat(tail);
  }
  async function announce(san, old) {
    if (!announceOn || callVoice === 'off' || !canTalk()) return false;
    let v = voiceInfo(callVoice);
    if (here().id !== 'en' && (!v || v.lang !== here().id) && V.moves[here().id]) v = null;
    const lang = v ? v.lang : here().id;
    const words = moveWords(san, lang, old).filter(Boolean);
    if (!words.length) return false;
    stopSpeech();
    if (v && await playKeys(v.id, words.map(voiceKey), 0.02)) return true;
    return mayUseDeviceIn(callVoice, lang) ? device(words.join(' '), 1.1, lang) : false;
  }
  // The audio guide (guide/<key>.mp3, recorded by tools/voice/record-guide.py in the voice of whoever
  // says the line) and Rooky's word on each Collection item (pitch/...). onTalk(fn) hears
  // fn(true, what) when someone starts talking ('guide' or 'pitch') and fn(false, what) when they stop.
  const PAUSE = { comma: 260, stop: 480 };
  const lineClips = new Map();
  const talkers = [];
  // who is talking now: a line cut short by another sound (a game call, a lesson word, the coach)
  // is heard to stop, so Rooky's ring and bubble don't stay up after his words were cut
  let whoTalks = null;
  function talking(on, what) { whoTalks = on ? what : null; for (const fn of talkers) fn(on, what); }
  // A host that caps how many files a page may serve gets a folder's clips bundled: bundle/index.json
  // maps each clip's path to [part, start, end] in base64 text parts (tools/voice/bundle.js). Without a
  // bundle index every clip is fetched on its own.
  let bundles = null;
  const bundleParts = new Map();
  // A host that answers a missing file with the page itself (status 200, text/html, many MB) is
  // told apart by the type, and the page is not downloaded.
  function found(r) {
    if (r.ok && !/text\/html/i.test((r.headers && r.headers.get && r.headers.get('content-type')) || '')) return true;
    try { if (r.body) r.body.cancel().catch(() => {}); } catch (e) { /* nothing to drop */ }
    return false;
  }
  function bundled(url) {
    if (!bundles) bundles = fetch('bundle/index.json').then((r) => (found(r) ? r.json() : null)).catch(() => null);
    return bundles.then((b) => {
      const at = b && b.clips && b.clips[url];
      if (!at) return null;
      const p = b.parts[at[0]];
      if (!bundleParts.has(p)) bundleParts.set(p, fetch(p).then((r) => { if (!found(r)) throw new Error('missing'); return r.text(); }).catch((e) => { bundleParts.delete(p); throw e; }));
      return bundleParts.get(p).then((t) => unbase64(t.slice(at[1], at[2])));
    });
  }
  function lineClip(url) {
    if (!lineClips.has(url)) {
      lineClips.set(url, bundled(url).then((own) => own || fetch(url).then((r) => { if (!found(r)) throw new Error('missing'); return r.arrayBuffer(); }))
        .then((b) => new Promise((res, rej) => ctx.decodeAudioData(b, res, rej))).catch((e) => { lineClips.delete(url); throw e; }));
    }
    return lineClips.get(url);
  }
  // Says one recorded line; falls back to the device's voice where the recording can't be fetched
  // (the single offline file). Resolves when the line has finished or was cut short, or at once if nothing was said.
  function line(url, text, what, lang) {
    stopSpeech();
    const my = queueId;
    return new Promise((done) => {
      const end = () => { if (my === queueId) talking(false, what); done(); };
      if (!canTalk() || !ready()) return done();
      talking(true, what);
      const viaDevice = () => loadIndex().then(() => { if (my !== queueId) return done(); if (!(mayUseDeviceIn(null, lang) && device(text, 0.95, lang || 'en', end))) end(); });
      // url may list several clips, best first (the chosen voice's, then Rooky's own)
      const urls = [].concat(url).filter(Boolean);
      // a language nobody is recorded in yet (ar, bn, ru, ur) has no clips to look for
      const inRecorded = !lang || lang === 'en' || V.voices.some((v) => v.lang === lang);
      if (typeof fetch === 'undefined' || location.protocol === 'file:' || !urls.length || !inRecorded) return viaDevice();
      const clip = (i) => (i >= urls.length ? Promise.reject(new Error('missing')) : lineClip(urls[i]).catch(() => clip(i + 1)));
      clip(0).then((b) => {
        if (my !== queueId) return done();
        const t = ctx.currentTime + 0.03, bus = voiceOut([b], t);
        const s = ctx.createBufferSource(); s.buffer = b; s.connect(bus); s.start(t);
        current = s;
        duck(true);
        s.onended = () => { if (current === s) { current = null; duck(false); } end(); };
      }, viaDevice);
    });
  }
  // Rooky's lines in every English coach voice (rooky/<voice>/<key>.mp3, recorded by
  // tools/voice/record-rooky.py), so the voice the player picks says the guide, his item pitches and
  // his lesson words too. rooky/index.json names the voices and the words of every key; a line it
  // doesn't hold, or the default voice (Toby, Rooky's own), plays Rooky's own clip.
  let rooky = null, rookyLoad = null;
  function loadRooky() {
    if (!rookyLoad) rookyLoad = (typeof fetch === 'undefined' || location.protocol === 'file:' ? Promise.resolve(null)
      : fetch('rooky/index.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)).then((j) => (rooky = j));
    return rookyLoad;
  }
  function inVoice(text, url) {
    if (here().id !== 'en' || !rooky || !rooky.voices || !rooky.voices[coachVoice]) return url;
    const k = voiceKey(text);
    return rooky.lines[k] === text ? ['rooky/' + coachVoice + '/' + k + '.mp3', url] : url;
  }
  // Recordings in another language sit in a folder named for it: guide/hi/<key>.mp3, pitch/hi/...
  const localUrl = (url) => (here().id === 'en' || !url ? url : url.replace(/^(guide|pitch|tale)\//, '$1/' + here().id + '/'));
  const guide = (key, text) => line(inVoice(text, localUrl('guide/' + key + '.mp3')), I18N && I18N.has('guide.' + key) ? I18N.t('guide.' + key) : inLang(text), 'guide', here().id);
  const pitch = (url, text) => { const said = inLang(text); return line(here().id === 'en' ? inVoice(text, url) : 'pitch/' + here().id + '/' + voiceKey(said) + '.mp3', said, 'pitch', here().id); };
  // Lessons with their own speakers (words/<who>/<key>.mp3, recorded by tools/voice/record-words.py):
  // Rooky in English, Priya in Hindi.
  // In another language Rooky's part is said in that language; Priya's Hindi word stays Hindi.
  const words = (who, text) => {
    if (who === 'priya' || here().id === 'en') return line(who === 'rooky' ? inVoice(text, 'words/rooky/' + voiceKey(text) + '.mp3') : 'words/' + who + '/' + voiceKey(text) + '.mp3', text, 'words', who === 'priya' ? 'hi' : 'en');
    const said = inLang(text);
    // a word kept as it is in this language (J'adoube!) has no recording of its own: Rooky's says it
    const own = said === text && who === 'rooky' ? ['words/rooky/' + voiceKey(text) + '.mp3'] : [];
    return line(['words/' + here().id + '/' + who + '/' + voiceKey(said) + '.mp3'].concat(own), said, 'words', here().id);
  };
  // An era's story, read by that era's friend (tale/<era>/<key>.mp3, recorded by tools/voice/record-tales.py).
  const tale = (era, text) => { const said = inLang(text); return line(localUrl('tale/' + era + '/' + voiceKey(said) + '.mp3'), said, 'tale', here().id); };
  // True once the browser lets the game make sound (from the first tap on).
  let tapped = false;
  const canTalk = () => tapped || !!(ctx && ctx.state === 'running');
  function hush() { stopSpeech(); duck(false); talking(false, null); }

  // Leaving the page on iPhone or iPad (another tab or app, the lock screen, a call): iOS can hand back
  // a context that says "running" but makes no sound, so there it is let go on the way out and a
  // fresh one is made by the next tap. Decoded clips and sound packs are kept and reused.
  const IOS = typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
  let away = false;
  function leave() {
    if (!ctx || !IOS || away) return;
    away = true;
    hush();
    if (music) { const m = music; music = null; clearTimeout(m.timer); }
    const old = ctx;
    ctx = null; tapped = false;
    try { old.close(); } catch (e) { /* already closed */ }
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); });
    addEventListener('pagehide', leave);
    // the first tap or key anywhere lets sound in (a touch's pointerdown does not count as one for
    // the browser yet, so the game's own unlock there can come too early); after a return (or an
    // interruption) the first tap brings the sound and music back
    const wake = () => {
      if (!away && tapped && !(ctx && ctx.state !== 'running')) return;
      away = false;
      if (ready()) { tapped = true; if (musicOn && !music) startMusic(); }
    };
    document.addEventListener('click', wake, true);
    document.addEventListener('keydown', wake, true);
  }

  return {
    play,
    // The materials of the set and the board in play (catalog data.sound); nothing the player picks.
    setMaterials(piece, board) {
      pack = PACKS[piece] ? piece : 'wood'; under = PACKS[board] ? board : pack;
      if (ctx) { bank(pack); bank(under); }
    },
    setMood,
    setSfx(on, vol) { sfxOn = on; if (vol !== undefined) sfxVol = vol; if (sfxBus) sfxBus.gain.value = sfxVol; },
    setMusic(on, vol) {
      musicOn = on; if (vol !== undefined) musicVol = vol;
      if (!ctx) return;
      if (on) { if (music) musicLevel(talkingNow ? DUCKED : 1, 0.4); else startMusic(); } else stopMusic();
    },
    // Browsers only allow sound after a user gesture; call this from one.
    unlock() { if (ready()) { tapped = true; if (musicOn && !music) startMusic(); } },
    say, hush, event, announce, coach, setCoachSplit(fn) { coachSplit = fn; }, coachKeys,
    // Who says the coach's lines: a recorded coach voice ('rooky', or one marked "coach" in voice.json), or 'device'.
    setCoachVoice(id) { coachWho = id || 'rooky'; },
    coachVoices: () => loadIndex().then(() => Object.keys(index).filter((k) => k.startsWith('coach:')).map((k) => ({ id: k.slice(6), name: index[k].name }))), voiceKey, moveWords, guide, pitch, words, tale, canTalk, phrases,
    onTalk(fn) { talkers.push(fn); },
    voices: () => V.voices.slice(),
    setVoices(o) {
      if (o.coach) { coachVoice = OLD_IDS[o.coach] || o.coach; loadRooky(); }
      if (o.calls) callVoice = OLD_IDS[o.calls] || o.calls;
      if (o.announce !== undefined) announceOn = !!o.announce;
      if (o.deviceFallback !== undefined) deviceFallback = !!o.deviceFallback;
    },
    // Plays a short sample of a voice, for the settings screen.
    // The samples come from one small file (voice/samples.json, made by tools/voice/samples.js:
    // every voice's welcome line), so a sample starts at once and never waits on a whole voice
    // pack. Without that file the line is cut from the pack; if that fails too the device's own
    // voice reads it, so the button is never silent. Resolves 'clip', 'device' or false.
    async preview(id) {
      const v = voiceInfo(id);
      const line = (V.events[v ? v.lang : (I18N ? here().id : 'en')] || V.events.en || {}).welcome || 'Hello';
      const viaDevice = () => (device(line, 1, v ? v.lang : undefined) === false ? false : 'device');
      if (!v || !ready()) return viaDevice();
      stopSpeech();
      const my = ++previewId;      // only a newer sample replaces this one: a line that starts meanwhile is cut short instead
      if (typeof fetch !== 'undefined' && location.protocol !== 'file:') {
        if (!samples) samples = fetch('voice/samples.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
        const all = await samples;
        const b64 = all && all.clips && all.clips[id];
        if (b64) {
          try {
            if (!sampleBufs.has(id)) sampleBufs.set(id, await new Promise((res, rej) => ctx.decodeAudioData(unbase64(b64), res, rej)));
            if (my !== previewId) return 'clip';
            stopSpeech();
            const buf = sampleBufs.get(id), t = ctx.currentTime + 0.03, src = ctx.createBufferSource();
            src.buffer = buf; src.connect(voiceOut([buf], t)); src.start(t);
            current = src; duck(true);
            src.onended = () => { if (current === src) { current = null; duck(false); } };
            return 'clip';
          } catch (e) { /* a clip this browser cannot decode: try the pack */ }
        }
        if (my !== previewId) return 'clip';
        if (await playKeys(id, [voiceKey(line)])) return 'clip';
      }
      return viaDevice();
    },
    get musicOn() { return musicOn; },
  };
}
