// Chackmate app: the menus, the Journey Through Time, games against the animal
// opponents, the coach, lessons, puzzles, training, the collection and progression, wired to
// the 3D table, the engine workers and (when a server is reachable) online play.
(function () {
  'use strict';
  const E = ChacklateEngine();
  // The coach speaks the player's language (its sentences: i18n/coach.json). Rebuilt when that changes.
  const areaStrings = (area) => { const out = {}; const c = ChacklateI18n.strings[area] || {}; for (const k in c) out[k] = c[k][ChacklateI18n.lang] || c[k].en; return out; };
  const coachStrings = () => areaStrings('coach');
  let C = ChacklateCoach(E);
  // The mentor (packages/chess-core/src/mentor.js) teaches on top of the coach: M speaks the player's
  // language on screen; ME is the same mentor in English, for Rooky's recorded voice.
  let M = ChacklateMentor(E, C);
  const CE = ChacklateCoach(E), ME = ChacklateMentor(E, CE);
  const CATALOG = CHACKLATE_CATALOG, LESSONS = CHACKLATE_LESSONS, PUZZLES = CHACKLATE_PUZZLES, TRAINERS = CHACKLATE_TRAINERS;
  const OPENINGS = CHACKLATE_OPENINGS.openings, ENDGAMES = CHACKLATE_ENDGAMES.endgames;
  const STORE = CHACKLATE_STORE, CAMPAIGN = CHACKLATE_CAMPAIGN;
  const VARIANTS = CHACKLATE_VARIANTS.variants;
  const PG = ChacklateProgress(CATALOG, { seasons: CHACKLATE_SEASONS, missions: CHACKLATE_MISSIONS, campaign: CAMPAIGN, placement: CHACKLATE_PLACEMENT });
  const PLACEMENT = CHACKLATE_PLACEMENT;
  const PLACE_ART = ['piece:p', 'piece:n', 'piece:b', 'piece:r', 'piece:q'];   // the badge of each placement band
  const AU = ChacklateAudio();
  AU.setCoachSplit((en) => ME.speechParts(en));   // Rooky says the coach's English lines from recordings
  const ART = ChacklateArt;
  const I18N = ChacklateI18n, t = I18N.t;
  const RULES = ChacklateRules(E);
  RULES.setSay((k, v) => (I18N.lang !== 'en' && I18N.has('rules.' + k) ? t('rules.' + k, v) : null));
  const { WHITE, BLACK, LEVELS } = E;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // A plain end date rather than a countdown: no ticking clocks aimed at children.
  // A season runs until the start of its end date, so its last day is the day before.
  const seasonEnd = (s) => ChacklateI18n.date(new Date(new Date(s.ends + 'T00:00:00').getTime() - 86400e3), { day: 'numeric', month: 'short' });
  const STORE_KEY = 'chacklate-chess:v2';
  const APP_VERSION = '0.9 beta';
  const BUILD = typeof CHACKLATE_BUILD !== 'undefined' ? CHACKLATE_BUILD : 'dev';
  const VALUE = [0, 1, 3, 3, 5, 9, 0];
  const VALUE_OLD = [0, 1, 3, 1, 5, 2, 0];   // Chaturanga: the Gaja and the Mantri are short-range pieces
  // Chaturanga's drawn pieces: the Mantri sits on the Q code, the Gaja on the B code (art.js PIECE).
  const pieceArt = (t, old) => (old && { q: 'mantri', b: 'gaja' }[t]) || t;
  const TYPE = { 1: 'p', 2: 'n', 3: 'b', 4: 'r', 5: 'q', 6: 'k' };
  const PIECE_NAME = new Proxy({}, { get: (o, k) => t('common.piece.' + k) });
  const OLD_NAME = new Proxy({}, { get: (o, k) => t('common.oldPiece.' + k) });   // Chaturanga's pieces
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  const REASON_TEXT = new Proxy({}, { get: (o, k) => (I18N.has('play.reason.' + k) ? t('play.reason.' + k) : undefined) });
  const I = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    learn: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>',
    improve: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
    collection: '<path d="M6 3h12l4 6-10 12L2 9z"/><path d="M2 9h20M9 3l3 6 3-6M12 9v12"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    hint: '<path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/>',
    flag: '<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>',
    pin: '<path d="M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
    city: '<path d="M3 21h18M5 21V8l6-3v16M11 21V3l8 4v14"/><path d="M14 9h2M14 13h2M14 17h2M7.5 11h1M7.5 15h1"/>',
    locate: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    draw: '<path d="M5.5 5.5l3-2v8M18.5 3.5l-13 17M13.5 14.2a2.8 2.8 0 0 1 5.6 0c0 1.3-.8 2.1-1.9 3.1l-3.7 3.2h5.8"/>',   // one half, a draw in chess, drawn as big as the other icons
    eye: '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
    bag: '<path d="M4.5 8h15l-1.3 12.2a2 2 0 0 1-2 1.8H7.8a2 2 0 0 1-2-1.8z"/><path d="M8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5"/>',
    flip: '<path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
    cam: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    first: '<path d="M18 18l-6-6 6-6M6 6v12"/>', prev: '<path d="M15 18l-6-6 6-6"/>', next: '<path d="M9 18l6-6-6-6"/>', last: '<path d="M6 18l6-6-6-6M18 6v12"/>',
    play: '<path d="M6 4l14 8-14 8z"/>', speaker: '<path d="M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    speakerOff: '<path d="M11 5L6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6"/>', replay: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/>', pause: '<path d="M9 5v14M15 5v14"/>', down: '<path d="M6 9l6 6 6-6"/>', up: '<path d="M6 15l6-6 6 6"/>',
    smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14.5c1 1.4 2.3 2 4 2s3-.6 4-2M9 9.5h.01M15 9.5h.01"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>',
    bolt: '<path d="M13 2L3 14h9l-1 8 10-12h-9z"/>', users: '<circle cx="9" cy="8" r="4"/><path d="M2 21c1-4 3.5-6 7-6s6 2 7 6M16 4a4 4 0 0 1 0 8M22 21c-.6-2.6-2-4.4-4-5.3"/>',
    star: '<path d="M12 2l3 7h7l-5.5 4.5 2 7.5L12 17l-6.5 4 2-7.5L2 9h7z"/>', trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H3a4 4 0 0 0 4 4M17 6h4a4 4 0 0 1-4 4"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>', crown: '<path d="M3 18h18M4 18L3 7l5 4 4-7 4 7 5-4-1 11"/>', target: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', season: '<path d="M12 2c3 4 6 6 6 11a6 6 0 0 1-12 0c0-5 3-7 6-11z"/><path d="M12 22v-6"/>', copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>', check: '<path d="M20 6L9 17l-5-5"/>', refresh: '<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.8-3.4L23 10M1 14l4.7 4.4A9 9 0 0 0 20.5 15"/>',
    journey: '<path d="M6 2h12M6 22h12"/><path d="M7 2c0 5 5 6.5 5 10S7 17 7 22M17 2c0 5-5 6.5-5 10s5 5 5 10"/><path d="M9.5 19.5h5"/>',
    puzzle: '<path d="M4 8h3.5a2.5 2.5 0 1 1 5 0H16v3.5a2.5 2.5 0 1 1 0 5V20H4v-3.5a2.5 2.5 0 1 0 0-5z"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    musicOff: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/><path d="M2 2l20 20"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    grid: '<rect x="3" y="3" width="18" height="18" rx="1.5"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    pawn: '<circle cx="12" cy="6.5" r="3"/><path d="M9.6 10h4.8M10.5 10l-1.5 8h6l-1.5-8M6.5 21h11l-1.5-3h-8z"/>',
    frame: '<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="6"/>',
    sparkle: '<path d="M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z"/><path d="M18.5 15l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
    wave: '<path d="M2 12c2.5-4 5-4 7.5 0s5 4 7.5 0c1.5-2.4 3.2-3 5-2"/><path d="M2 17.5c2.5-3 5-3 7.5 0"/>',
    clock: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    flame: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-6 0 2 1 3 2 3 0-3 0-6 1-9z"/>',
    percent: '<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
    scroll: '<path d="M7 4h11a2 2 0 0 1 2 2v1h-3"/><path d="M7 4a2 2 0 0 0-2 2v12a2 2 0 0 1-2 2h11a2 2 0 0 0 2-2V6a2 2 0 0 1 2-2"/><path d="M9 9h5M9 13h5"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    chart: '<path d="M4 20V11M10 20V5M16 20v-6M2 20h20"/>',
    bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
    book: '<path d="M12 6.5C10.5 5 8 4.5 3 4.5v14c5 0 7.5.5 9 2 1.5-1.5 4-2 9-2v-14c-5 0-7.5.5-9 2z"/><path d="M12 6.5v14"/>',
    medal: '<circle cx="12" cy="15" r="6"/><path d="M8.5 3l2.5 6.2M15.5 3L13 9.2"/><path d="M12 12.5l.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3z"/>',
    swords: '<path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"/><path d="M14.5 6.5L18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2"/>',
    rotate: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    shield: '<path d="M12 3L5 6v5.5c0 4.2 3 7.6 7 9 4-1.4 7-4.8 7-9V6z"/><path d="M9 12l2 2 4-4"/>',
    coin: '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="3.6" ry="5.4" transform="rotate(30 12 12)"/><path d="M10.2 7.8c1.4 1.6 1.4 6.8 3.6 8.4"/>',
    cc: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 10.2a2.2 2.2 0 1 0 0 3.6M17 10.2a2.2 2.2 0 1 0 0 3.6"/>',
    ccOff: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10.5 10.2a2.2 2.2 0 1 0 0 3.6M17 10.2a2.2 2.2 0 1 0 0 3.6M3 3l18 18"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', shrink: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
    flask: '<path d="M9 3h6M10 3v6.2L4.6 18.4A1.7 1.7 0 0 0 6.1 21h11.8a1.7 1.7 0 0 0 1.5-2.6L14 9.2V3"/><path d="M7.2 14h9.6"/><circle cx="10.5" cy="17.3" r=".8"/><circle cx="13.8" cy="16.6" r=".6"/>',
    board: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 12h18M12 3v18M7.5 3v4.5H3M16.5 21v-4.5H21"/>',
    access: '<circle cx="12" cy="4.5" r="2"/><path d="M4 8.5l8 1.5 8-1.5M12 10v5M12 15l-3.5 6M12 15l3.5 6"/>',
    family: '<circle cx="8" cy="6" r="2.6"/><circle cx="16.5" cy="8.5" r="2"/><path d="M3 20c.6-4 2.6-6.5 5-6.5s4.4 2.5 5 6.5M13.5 20c.4-2.8 1.6-4.6 3-4.6s2.6 1.8 3 4.6"/>',
    app: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M10.5 18.5h3"/>',
    infinity: '<path d="M12 12c-2-2.7-3.9-4-5.7-4a4 4 0 0 0 0 8c1.8 0 3.7-1.3 5.7-4zm0 0c2 2.7 3.9 4 5.7 4a4 4 0 0 0 0-8c-1.8 0-3.7 1.3-5.7 4z"/>',
    hourglass: '<path d="M6 2h12M6 22h12M7 2c0 5 5 6.5 5 10s-5 5-5 10M17 2c0 5-5 6.5-5 10s5 5 5 10"/><path d="M9.5 19h5"/>',
    zoomIn: '<path d="M12 5v14M5 12h14"/>',
    zoomOut: '<path d="M5 12h14"/>',
    sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5V22M4.2 4.2l1.8 1.8M18 18l1.8 1.8M2 12h2.5M19.5 12H22M4.2 19.8L6 18M18 6l1.8-1.8"/>',
    moon: '<path d="M20.4 14.6A8.6 8.6 0 0 1 9.4 3.6a8.6 8.6 0 1 0 11 11z"/>',
    halves: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
  };
  // The options of a question in a fresh order each time, so the right answer is never always in the same place.
  const shuffled = (a) => { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
  // How far across its 24-unit square an icon is drawn (left and right, half the stroke added).
  // Its box is cut to that width, so the drawing sits in the middle of a square box, and beside
  // words (a button with a label: .btn > .ico is as wide as its drawing) every icon keeps the same
  // gap to its words, whether it is drawn wide like Flip or narrow like Hint.
  const INK = new Map();
  function inkX(k) {
    if (INK.has(k)) return INK.get(k);
    let lo = 24, hi = 0;
    const put = (x) => { if (x < lo) lo = x; if (x > hi) hi = x; };
    const src = I[k] || '';
    const arc = (x1, y1, rx, ry, phi, fa, fs, x2, y2) => {   // SVG arc, end points to centre (SVG 1.1, F.6.5)
      rx = Math.abs(rx); ry = Math.abs(ry);
      if (!rx || !ry) { put(x2); return; }
      const c = Math.cos(phi * Math.PI / 180), s = Math.sin(phi * Math.PI / 180), dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
      const xp = c * dx + s * dy, yp = -s * dx + c * dy, l = xp * xp / (rx * rx) + yp * yp / (ry * ry);
      if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
      const den = rx * rx * yp * yp + ry * ry * xp * xp;
      let co = den ? Math.sqrt(Math.max(0, (rx * rx * ry * ry - den) / den)) : 0; if (fa === fs) co = -co;
      const cxp = co * rx * yp / ry, cyp = -co * ry * xp / rx, cx = c * cxp - s * cyp + (x1 + x2) / 2;
      const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
      const t1 = ang(1, 0, (xp - cxp) / rx, (yp - cyp) / ry);
      let dt = ang((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
      if (!fs && dt > 0) dt -= 2 * Math.PI; else if (fs && dt < 0) dt += 2 * Math.PI;
      for (let n = 0; n <= 32; n++) { const a = t1 + dt * n / 32; put(cx + rx * Math.cos(a) * c - ry * Math.sin(a) * s); }
    };
    for (const m of src.matchAll(/<path d="([^"]+)"/g)) {
      const t = m[1].match(/[a-zA-Z]|-?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/g) || [];
      let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, qx = 0, qy = 0;
      const n = () => +t[i++];
      while (i < t.length) {
        if (/[a-zA-Z]/.test(t[i])) cmd = t[i++];
        const C = cmd.toUpperCase(), ox = cmd === C ? 0 : x, oy = cmd === C ? 0 : y;
        if (C === 'Z') { x = sx; y = sy; if (i < t.length && !/[a-zA-Z]/.test(t[i])) break; continue; }
        if (C === 'M' || C === 'L') { x = ox + n(); y = oy + n(); put(x); if (C === 'M') { sx = x; sy = y; cmd = cmd === 'M' ? 'L' : 'l'; } qx = x; qy = y; }
        else if (C === 'H') { x = ox + n(); put(x); qx = x; qy = y; }
        else if (C === 'V') { y = oy + n(); qx = x; qy = y; }
        else if (C === 'C' || C === 'S') {
          const x1 = C === 'C' ? ox + n() : 2 * x - qx, y1 = C === 'C' ? oy + n() : 2 * y - qy;
          const x2 = ox + n(), y2 = oy + n(), ex = ox + n(), ey = oy + n();
          for (let s = 0; s <= 24; s++) { const u = s / 24, v = 1 - u; put(v * v * v * x + 3 * v * v * u * x1 + 3 * v * u * u * x2 + u * u * u * ex); }
          qx = x2; qy = y2; x = ex; y = ey;
        } else if (C === 'A') { const rx = n(), ry = n(), phi = n(), fa = n(), fs = n(), ex = ox + n(), ey = oy + n(); arc(x, y, rx, ry, phi, fa, fs, ex, ey); x = ex; y = ey; qx = x; qy = y; }
        else break;   // a command these icons never use
      }
    }
    for (const m of src.matchAll(/<circle cx="([\d.]+)" cy="[\d.]+" r="([\d.]+)"/g)) { put(+m[1] - +m[2]); put(+m[1] + +m[2]); }
    for (const m of src.matchAll(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"/g)) { put(+m[1]); put(+m[1] + +m[2]); }
    for (const m of src.matchAll(/<ellipse cx="([\d.]+)" cy="([\d.]+)" rx="([\d.]+)" ry="([\d.]+)"(?: transform="rotate\(([-\d.]+) ([\d.]+) ([\d.]+)\)")?/g)) {
      const a = (+m[5] || 0) * Math.PI / 180, ox = m[6] ? +m[6] : 0, oy = m[7] ? +m[7] : 0;
      for (let s = 0; s < 36; s++) { const u = s / 36 * 2 * Math.PI, ex = +m[1] + +m[3] * Math.cos(u) - ox, ey = +m[2] + +m[4] * Math.sin(u) - oy; put(ox + ex * Math.cos(a) - ey * Math.sin(a)); }
    }
    const r = hi > lo ? [Math.max(0, lo - 0.9), Math.min(24, hi + 0.9)] : [0, 24];
    INK.set(k, r);
    return r;
  }
  // arrow and back point the way the page reads, so they turn round in right-to-left languages.
  const icon = (k, cls) => { const [x0, x1] = inkX(k); return '<svg class="ico ' + (k === 'arrow' || k === 'back' || k === 'prev' || k === 'next' || k === 'first' || k === 'last' ? 'ico-dir ' : '') + (cls || '') + '" viewBox="' + +x0.toFixed(2) + ' 0 ' + +(x1 - x0).toFixed(2) + ' 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (I[k] || '') + '</svg>'; };
  // Full screen: one round button beside Settings on the menu bar and on every game and lesson
  // screen, always there. Where the browser can do it for the page (desktop, Android, iPad) it
  // toggles full screen; Esc, or the browser's own control, leaves it too, and every button
  // follows along. iPhone Safari keeps full screen for videos, and a page shown inside another
  // window may be refused it, so there the button says how: add to Home Screen, or open the
  // game in its own tab. Only an installed app, already full screen, leaves the button out.
  const FS = {
    can: () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled),
    on: () => !!(document.fullscreenElement || document.webkitFullscreenElement),
    show: () => FS.can() || !((window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true),
    toggle() {
      if (!FS.can()) { FS.how(); return; }
      const d = document, el = d.documentElement;
      const run = FS.on() ? (d.exitFullscreen || d.webkitExitFullscreen) : (el.requestFullscreen || el.webkitRequestFullscreen);
      try { const r = run && run.call(FS.on() ? d : el); if (r && r.catch) r.catch(() => {}); } catch (e) { /* refused: nothing changes */ }
    },
    how() {
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      let framed = false; try { framed = window.self !== window.top; } catch (e) { framed = true; }
      const tab = framed && !ios;
      modal('<div class="eyebrow">' + t('settings.fullscreen') + '</div><h2>' + t(ios ? 'settings.fs.iosTitle' : 'settings.fs.blockedTitle') + '</h2>' +
        '<p class="sub">' + t(ios ? 'settings.fs.ios' : tab ? 'settings.fs.frame' : 'settings.fs.browser') + '</p>' +
        '<div class="row">' + (tab ? '<a class="btn primary" href="https://chackmate.chacklate.com/" target="_blank" rel="noopener">' + t('settings.fs.open') + '</a>' : '') +
        '<button class="btn' + (tab ? ' ghost' : ' primary') + '" data-close>' + t('common.ok') + '</button></div>', { x: true });
    },
    label: () => t(FS.on() ? 'settings.exitFullscreen' : 'settings.fullscreen'),
    sync() {
      document.querySelectorAll('[data-fs]').forEach((b) => {
        b.innerHTML = icon(FS.on() ? 'shrink' : 'expand'); b.setAttribute('aria-label', FS.label()); b.title = FS.label(); b.setAttribute('aria-pressed', String(FS.on()));
      });
    },
  };
  const fsBtn = () => (FS.show() ? '<button class="round" data-fs aria-pressed="' + FS.on() + '" aria-label="' + FS.label() + '" title="' + FS.label() + '">' + icon(FS.on() ? 'shrink' : 'expand') + '</button>' : '');
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('[data-fs]'); if (b) { AU.play('tap'); FS.toggle(); } });
  document.addEventListener('fullscreenchange', FS.sync);
  document.addEventListener('webkitfullscreenchange', FS.sync);
  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const netOn = () => !!(window.ChacklateNet && ChacklateNet.available());
  // Online play that cannot work on this page (no game server yet, and not the preview's live room):
  // its cards say Coming soon before anyone opens a setup, and taking turns on this device is offered.
  const onlineSoon = () => !(window.ChacklateNet && ChacklateNet.link) || ChacklateNet.link() === 'unavailable';
  const soonTag = () => '<span class="pill soon-tag">' + t('play.var.soon') + '</span>';

  // ------------------------------------------------------------ characters
  // Eight animal opponents (one per engine level), Rooky the coach, and a champion in
  // every era of the journey. Portraits are drawn by art.js.
  const OPP = CAMPAIGN.opponents, COACH = CAMPAIGN.coach;
  const persona = (lv) => OPP[lv] || OPP[0];
  const species = (p) => (p.species || (p.full || '').replace(p.name, '')).trim().replace(/^the /, '');
  const face = (who, o) => ART.portraitUri(who.animal, Object.assign({ from: who.colors[0], to: who.colors[1] }, o || {}));
  const faceImg = (who, cls) => '<img class="portrait ' + (cls || '') + '" src="' + face(who) + '" alt="' + esc(fullName(who)) + '">';   // in the player's language, as the name beside it
  const eraById = (id) => CAMPAIGN.eras.find((e) => e.id === id) || null;
  // the friends' portraits breathe, sway and blink; Rooky nods and talks when his voice plays (live.js)
  if (typeof ChacklateLive !== 'undefined' && typeof document !== 'undefined') { ChacklateLive.start(ART.liveOf); AU.onTalk((on) => ChacklateLive.talk(on)); }
  const eraCoach = (e) => Object.assign({}, e.coach, { colors: e.colors, era: e.id });
  // Who sits across the board in a computer game: an opponent, or an era's champion.
  const rival = (G) => (G.setup.rival || persona(G.setup.level));
  const whoKey = (who) => 'content.' + (who.era ? 'coach.' : 'opp.') + who.id + '.';
  const sayLine = (who, kind) => (who[kind] ? tx(whoKey(who) + kind, who[kind]) : t('play.say.' + kind));
  const fullName = (who) => tx(whoKey(who) + 'full', who.full || who.name);
  const oppFull = fullName;
  const oppBlurb = (o) => tx(whoKey(o) + 'blurb', o.blurb);
  const speciesName = (o) => tx(whoKey(o) + 'species', 'the ' + species(o));
  const bandName = (lv) => (LEVELS[lv].band === 'Strongest' ? t('play.strongest') : LEVELS[lv].band);
  const eraText = (e, f) => tx('content.era.' + e.id + '.' + f, e[f]);
  const eraName = (e) => eraText(e, 'name'), eraWhen = (e) => eraText(e, 'when');
  const stageTitle = (e, k) => tx('content.era.' + e.id + '.stage' + k, e.stages[k].title);

  // ------------------------------------------------------------ persistence
  // What the server lets this account do (setSafety below); null with no server.
  let safety = null;
  const isMinor = () => !!(safety && safety.kind === 'minor');
  // Labs (testing tools, see labsModal) is hidden from players: a tester turns it on for their own
  // device with seven taps on the version line in Settings, App (behind the grown-up check).
  const LABS_DEFAULT = false;
  // A save that is not an object (damaged, or hand-edited to a bare value) reads as no save; so does each part.
  const plain = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
  const saved = plain((() => { try { return JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) { return null; } })()) || {};
  const state = {
    settings: Object.assign({ quality: 'high', animations: !reducedMotion, sfx: true, sfxVol: 0.8, music: true, musicVol: 0.35, narration: true, guide: true, captions: false, voiceCoach: 'toby', voiceCalls: 'toby', announce: false, coach: 'normal', captureScenes: true, elements: true, colourToss: true,
      legal: true, turnBoard: true, view: 'player', evalBar: false, server: '', name: 'You', lang: I18N.guess(navigator.languages || [navigator.language]) }, plain(saved.settings) || {}),
    setup: Object.assign({ mode: 'ai', color: 'white', level: 1, tc: 'none', fen: '', personal: false }, plain(saved.setup) || {}),
    progress: PG.migrate(saved.progress),
    screen: 'home',
    screenArg: undefined,
    game: null,
    account: plain(saved.account),
  };
  if (!plain(saved.game)) saved.game = null;
  if (!plain(saved.xq)) saved.xq = null;
  // A damaged or hand-edited save cannot break sound or the screens: settings get the type they need.
  {
    const st = state.settings, vol = (v, def) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.min(1, Math.max(0, +v)) : def);
    st.sfxVol = vol(st.sfxVol, 0.8); st.musicVol = vol(st.musicVol, 0.35);
    if (!['high', 'low'].includes(st.quality)) st.quality = 'high';
    // The look: light, dark, or the device's (auto). A new player starts on the device's; a player from
    // before the light look keeps the dark one they know until they choose (shell.html reads the same).
    if (!['auto', 'light', 'dark'].includes(st.scheme)) st.scheme = plain(saved.settings) ? 'dark' : 'auto';
    if (!I18N.ALL.some((l) => l.id === st.lang)) st.lang = I18N.guess(navigator.languages || [navigator.language]);
    if (typeof st.name !== 'string' || !st.name.trim()) st.name = 'You';
    if (typeof st.server !== 'string') st.server = '';
    const su = state.setup;
    if (!LEVELS[su.level]) su.level = 1;
    if (!['ai', 'local', 'online'].includes(su.mode)) su.mode = 'ai';
    if (!['white', 'black', 'random'].includes(su.color)) su.color = 'white';
    if (typeof su.tc !== 'string') su.tc = 'none';
    if (typeof su.fen !== 'string') su.fen = '';
  }
  PG.mergeLessons(state.progress, LESSONS.lessons);
  // Premium comes from the account's entitlements on the server. The device-only preview switch
  // (for testing without a server) sits on top of that.
  // The preview lives in Labs only, never for a child's account and never on top of a signed-in
  // account, whose entitlements are the truth (a lapsed plan must not stay open through it).
  if (state.settings.previewPremium === undefined) state.settings.previewPremium = false;
  const previewOn = () => !!state.settings.previewPremium && labsOn() && !(state.account && state.account.token);
  function setEntitlements(ent) {
    if (state.account || ent) state.account = Object.assign({}, state.account || {}, { ent: ent || null });
    const e = ent || {};
    state.progress.premium = !!(previewOn() || e.premium);
    state.progress.passes = e.passes || [];
  }
  if (state.account && state.account.safety && typeof state.account.safety === 'object') safety = state.account.safety;
  setEntitlements(state.account && state.account.ent);
  // Languages: Hindi brings Priya for the game calls (check, results); another language with a recorded
  // voice (Spanish, French, Portuguese, Mandarin) brings Rooky's voice in it. The coach voice stays as chosen.
  const CALLS_DEFAULT = 'toby';
  const langVoice = (lang) => (lang === 'en' ? null : lang === 'hi' ? 'priya' : (AU.voices().find((v) => v.lang === lang) || {}).id || null);
  // Rooky's own voice (Toby) replaced Mira as the default; players still on the old default move over once.
  if (!state.settings.voiceRev) {
    if (state.settings.voiceCoach === 'mira') state.settings.voiceCoach = 'toby';
    if (state.settings.voiceCalls === 'mira') state.settings.voiceCalls = 'toby';
    state.settings.voiceRev = 1;
  }
  const callsFor = (lang, cur) => (cur === 'off' ? cur : langVoice(lang) ? langVoice(lang) : AU.voices().some((v) => v.id === cur && v.lang === 'en') ? cur : CALLS_DEFAULT);
  if (!(saved.settings && saved.settings.lang)) state.settings.voiceCalls = callsFor(state.settings.lang, state.settings.voiceCalls);
  // One voice: in English the game calls are said in the voice picked for Rooky, so the game never
  // switches between two voices. (A language with its own recorded voice keeps it for the calls.) Players with two different
  // voices from before move over once.
  const englishVoice = (id) => AU.voices().some((v) => v.id === id && v.lang === 'en');
  function oneVoice(s) { if (!langVoice(s.lang) && s.voiceCalls !== 'off' && englishVoice(s.voiceCoach)) s.voiceCalls = s.voiceCoach; }
  if (state.settings.voiceRev < 2) { oneVoice(state.settings); state.settings.voiceRev = 2; }
  // Spanish, French, Portuguese and Mandarin gained Rooky's recorded voice: players already in one move over once.
  if (state.settings.voiceRev < 3) { const lv = langVoice(state.settings.lang); if (lv && state.settings.voiceCalls !== 'off' && englishVoice(state.settings.voiceCalls)) state.settings.voiceCalls = lv; state.settings.voiceRev = 3; }
  I18N.set(state.settings.lang);
  I18N.watch(document.body);   // content text written straight from the content files
  if (I18N.lang !== 'en') { C = ChacklateCoach(E, coachStrings()); M = ChacklateMentor(E, C, areaStrings('mentor'), (n) => I18N.text(n)); }
  // The coach's settings (the spec's table): filled from the old one-word setting on first run.
  state.settings.coachCfg = ME.migrate(state.settings.coach, state.settings.coachCfg);
  const myName = () => (state.settings.name === 'You' ? t('common.you') : state.settings.name);
  // Names and lines from the content files (eras, the animal friends, missions) are English there;
  // i18n/content.json holds the other languages, and the test keeps its English in step.
  const tx = (key, en) => (I18N.lang !== 'en' && I18N.has(key) ? t(key) : I18N.text(en));
  const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  // The chess rank of a level (Pawn I ... King III, Grandmaster), in the player's language.
  const RANK_ROMAN = ['', 'I', 'II', 'III'];
  const levelTitle = (lv) => tx('content.rank.' + lv.rank, PG.rankAt(lv.level).title.replace(/ I+$/, '')) + (lv.step ? ' ' + RANK_ROMAN[lv.step] : '');
  // The rank's 3D emblem: its chess piece in bronze (step I), silver (II) or gold (III, Grandmaster).
  const RANK_METAL = ['#ffcf5a', '#c8875a', '#d9dee8', '#ffd27a'];
  const rankEmblem = (lv, w, h, cls) => snap({ kind: 'piece', set: 'regency', type: lv.piece, side: 'w', gild: RANK_METAL[lv.step], floor: false }, w, h || w, medal('piece:' + lv.piece, RANK_METAL[lv.step], '#3a2410'), 'fit' + (cls ? ' ' + cls : ''));
  // The next prize on the level road and how near it is, for the Home rank card and the game's end.
  function nextPrize() {
    const P = state.progress, nr = PG.nextReward(P);
    if (!nr) return null;
    const wins = Math.max(1, Math.ceil(nr.xpLeft / PG.winXp(PG.personalLevel(P, P.premium ? 7 : 3))));
    const it = nr.items[0] || null;
    const name = it ? it.name : nr.rank ? t('home.next.rank', { rank: levelTitle(PG.levelFor(PG.xpFor(nr.level))) }) : t('home.next.star');
    return { nr, it, name, wins, away: t(wins === 1 ? 'home.next.wins1' : 'home.next.winsN', { n: I18N.num(wins) }) };
  }
  // One line under the XP bar at a game's end: what the next level brings.
  function nextPrizeLine() {
    const np = nextPrize();
    return np ? '<div class="np-line"><span>' + t('home.next.title') + ' · ' + t('common.level', { n: np.nr.level }) + '</span><b>' + esc(np.name) + '</b></div>' : '';
  }
  function nextPrizeHtml(cls) {
    const np = nextPrize();
    if (!np) return '<span class="nextprize ' + (cls || '') + '"><span class="np-tx"><b>' + t('home.road.done') + '</b></span></span>';
    const pic = np.it ? itemArt(np.it) : rankEmblem(PG.levelFor(PG.xpFor(np.nr.level)), 120, 120);
    return '<span class="nextprize ' + (cls || '') + '"><span class="np-pic">' + pic + '</span><span class="np-tx"><small>' + t('home.next.title') + ' · ' + t('common.level', { n: np.nr.level }) + '</small><b>' + esc(np.name) + '</b><small>' + esc(np.away) + '</small></span></span>';
  }
  const achName = (a) => tx('content.ach.' + a.id + '.name', a.name), achDesc = (a) => tx('content.ach.' + a.id + '.desc', a.desc);
  const missionText = (m) => tx('content.mission.' + m.id, m.text);
  const seasonName = (s) => tx('content.season.' + s.id + '.name', s.name);
  // What unlocks an item, as progress.js words it, in the player's language.
  function unlockText(item) {
    const u = item.unlock;
    if (u.type === 'level') return t('collection.unlock.level', { n: u.level });
    if (u.type === 'achievement') { const a = PG.ACHIEVEMENTS.find((x) => x.id === u.achievement); return t('collection.unlock.achievement', { name: a ? achName(a) : u.achievement }); }
    if (u.type === 'premium') return t('common.premium');
    if (u.type === 'season') { const s = PG.SEASONS.seasons.find((x) => x.id === u.season); return t('collection.unlock.season', { name: s ? seasonName(s) : t('season.eyebrow'), n: u.tier }) + (u.track === 'pass' ? ' · ' + t('season.pass') : ''); }
    if (u.type === 'journey') { const e = eraById(u.era); return t('collection.unlock.journey', { era: e ? eraName(e) : u.era }) + (e && e.access === 'premium' ? ' · ' + t('common.premium') : ''); }
    return t('collection.unlock.free');
  }
  PG.setSeason(state.progress);
  // Two tabs on one device share one save. Each save bumps a counter in its own small key; a tab
  // that sees a newer one (the storage event, or before its own save) takes that copy first, so
  // a tab left open never writes old progress over what the other tab earned or bought.
  const REV_KEY = 'chacklate-chess:rev';
  const readRev = () => { try { return +localStorage.getItem(REV_KEY) || 0; } catch (e) { return 0; } };
  let rev = readRev(), saveWarned = false;
  // Coins, XP and the day's ledger as last saved or taken from the other tab: what this tab added
  // since is its delta (PG.mergeTabs folds the other tab's save in with it).
  const tabBase = () => ({ coins: state.progress.coins, xp: state.progress.xp, earned: JSON.parse(JSON.stringify(state.progress.earned || {})), seasons: Object.assign({}, state.progress.seasons) });
  let base = tabBase();
  const mergeProgress = (mine, theirs) => PG.mergeTabs(mine, theirs, base);
  // Takes the stored copy (from the other tab) into this tab. The progress object is refilled in
  // place, so a screen holding it (a puzzle, a "Buy?" box) keeps writing into the live one.
  function adopt(merge) {
    let cur = null;
    try { cur = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); } catch (e) { cur = null; }
    rev = readRev();
    if (!plain(cur)) return false;
    const st = state.settings, lang = st.lang;   // each tab keeps the language it shows
    if (plain(cur.settings)) {
      const wasReset = st.resetAt;
      for (const k of Object.keys(st)) if (k !== 'lang' && !(k in cur.settings)) delete st[k];
      Object.assign(st, cur.settings, { lang });
      // That tab's language brought its game-calls voice: this tab's language picks its own.
      if (cur.settings.lang !== lang) { st.voiceCalls = callsFor(lang, cur.settings.voiceCalls); oneVoice(st); }
      // Started again in the other tab: the game left here goes too.
      if (st.resetAt && st.resetAt !== wasReset) { state.game = null; saved.game = null; state.xq = null; saved.xq = null; if (!document.querySelector('.modal')) go('home'); }
    }
    let p = PG.migrate(cur.progress);
    if (merge) p = mergeProgress(state.progress, p);
    for (const k of Object.keys(state.progress)) delete state.progress[k];
    Object.assign(state.progress, p);
    PG.mergeLessons(state.progress, LESSONS.lessons);
    PG.setSeason(state.progress);
    base = tabBase();
    state.account = plain(cur.account);
    if (!state.game) saved.game = plain(cur.game);
    if (!state.xq) saved.xq = plain(cur.xq);
    setEntitlements(state.account && state.account.ent);
    return true;
  }
  window.addEventListener('storage', (e) => {
    if (e.key !== REV_KEY || readRev() <= rev || !adopt(false)) return;
    // Only the bar is redrawn: the screen stays as it is under the player (typing, scrolling, a voice).
    applySettings(); renderNav();
  });
  function save() {
    // The other tab saved and this one has not heard yet: fold that in, keeping this tab's change.
    if (readRev() > rev) adopt(true);
    try {
      const g = state.game && state.game.kind !== 'online' && !state.game.g.outcome ? state.game : null;
      // a game not picked up again since the page loaded stays as it was saved (Home's Continue)
      const kept = !state.game && saved.game && Array.isArray(saved.game.moves) && saved.game.moves.length ? saved.game : null;
      // a Xiangqi game in play is kept too; one not opened since the page loaded stays as it was saved
      const Q = state.xq, xq = Q ? (!Q.g.outcome && Q.g.moves.length ? { moves: Q.g.moves.map(X.uci), human: Q.human, kind: Q.kind, level: Q.level, setup: Q.setup } : null) : saved.xq || null;
      localStorage.setItem(STORE_KEY, JSON.stringify({ settings: state.settings, setup: state.setup, progress: state.progress, account: state.account,
        game: g ? { start: g.g.startFen, moves: g.g.uciMoves(), human: g.human, kind: g.kind, setup: g.setup, clock: g.clock ? { w: g.clock.w, b: g.clock.b, inc: g.clock.inc } : null } : kept, xq }));
      localStorage.setItem(REV_KEY, String(rev = Math.max(rev, readRev()) + 1));
      base = tabBase();
    } catch (e) {
      // Storage full or blocked: everything still works for this visit; say so once.
      if (!saveWarned) { saveWarned = true; setTimeout(() => { try { toast(t('common.saveFail'), 'bad'); } catch (e2) { /* not drawn yet */ } }, 0); }
    }
    if (window.ChacklateNet) ChacklateNet.syncProgress();
  }

  // ------------------------------------------------------------ children's safety
  // The server says what this account may do (see services/game-server/src/family.js); null
  // means no server, which is offline play with nothing to buy or share.
  function setSafety(s) {
    // The server's word for this account is kept with it, so a child's limits still hold with no
    // connection (airplane mode, a wrong server address) until the server says otherwise.
    if (s && state.account) state.account.safety = s;
    else if (!s && state.account && state.account.safety && state.account.safety.kind === 'minor') s = state.account.safety;
    safety = s || null;
    if (isMinor()) {   // no testing tools stay open on a child's account
      document.querySelectorAll('.modal .labs-card').forEach((c) => { const w = c.closest('.modal'); if (w && w.close) w.close(); });
      if (state.settings.labsFast) state.settings.labsFast = false;
    }
    setEntitlements(state.account && state.account.ent);   // a child's account never keeps the Labs preview
    if ($('topnav')) { renderNav(); refreshScreenTools(); }   // nor the Labs button
    if (safety && !safety.reminders && state.settings.reminder && state.settings.reminder.on) { state.settings.reminder = Object.assign({}, state.settings.reminder, { on: false }); save(); }
    checkPlayTime();
    if (['store', 'home'].includes(state.screen) && !document.querySelector('.modal')) go(state.screen);
  }

  // Parent gate: a sum written in words, which a young child cannot read and an adult answers in
  // a second. The game is for every age (user, 2026-11-17), so the store, purchases, reminders and
  // location are open to all; this now guards only what a parent set themselves (more play time
  // past a daily limit on an account they manage) and the testers' Labs menu.
  const WORDS = (n) => t('store.gate.n' + n);
  let gatePassed = 0;
  // Answers typed in the player's own digits (Devanagari, Arabic-Indic, Bengali...) count too.
  const DIGIT_ZEROS = [0x30, 0x660, 0x6F0, 0x966, 0x9E6, 0xA66, 0xAE6, 0xB66, 0xBE6, 0xC66, 0xCE6, 0xD66, 0xE50, 0xFF10];
  const asciiDigits = (v) => String(v || '').replace(/\p{Nd}/gu, (d) => { const c = d.codePointAt(0), z = DIGIT_ZEROS.find((x) => c >= x && c < x + 10); return z === undefined ? d : String(c - z); }).replace(/\s+/g, '');
  function parentGate(why, opts) {
    const always = !!(opts && opts.always);
    if (!always && Date.now() - gatePassed < 10 * 60e3) return Promise.resolve(true);
    return new Promise((resolve) => {
      const a = 3 + Math.floor(Math.random() * 7), b = 3 + Math.floor(Math.random() * 7);
      let done = false;
      const m = modal('<div class="eyebrow">' + t('store.gate.eyebrow') + '</div><h2>' + t('store.gate.title') + '</h2><p class="sub">' + esc(why) + '</p>' +
        '<form id="pg"><div class="field"><label for="pg-a">' + t('store.gate.question', { a: WORDS(a), b: WORDS(b) }) + '</label><input class="text-in" id="pg-a" inputmode="numeric" autocomplete="off" maxlength="3" required></div>' +
        '<div class="row"><button class="btn" type="button" data-close>' + t('common.cancel') + '</button><button class="btn primary" type="submit">' + t('common.continue') + '</button></div></form>',
      { onClose() { if (!done) resolve(false); } });
      m.querySelector('#pg').onsubmit = (e) => {
        e.preventDefault();
        done = true; m.close();
        const v = asciiDigits(m.querySelector('#pg-a').value);
        if (/^\d+$/.test(v) && +v === a * b) { if (!always) gatePassed = Date.now(); resolve(true); }
        else { toast(t('store.gate.wrong'), 'bad'); resolve(false); }
      };
    });
  }
  function askPin() {
    return new Promise((resolve) => {
      let done = false;
      const m = modal('<div class="eyebrow">' + t('store.pin.eyebrow') + '</div><h2>' + t('store.pin.title') + '</h2><p class="sub">' + t('store.pin.sub') + '</p>' +
        '<form id="pp"><div class="field"><label for="pp-pin">' + t('store.pin.label') + '</label><input class="text-in" id="pp-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="8" required></div>' +
        '<div class="row"><button class="btn" type="button" data-close>' + t('common.cancel') + '</button><button class="btn gold" type="submit">' + t('store.pin.approve') + '</button></div></form>',
      { onClose() { if (!done) resolve(null); } });
      m.querySelector('#pp').onsubmit = (e) => { e.preventDefault(); done = true; const v = m.querySelector('#pp-pin').value; m.close(); resolve(v); };
    });
  }

  // Daily time limit a parent can set. Counts minutes with the page visible, per local day.
  const PLAY_KEY = 'chacklate-chess:playtime';
  const localDay = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  function playTime() {
    let pt = null; try { pt = JSON.parse(localStorage.getItem(PLAY_KEY) || 'null'); } catch (e) { pt = null; }
    return pt && pt.day === localDay() ? pt : { day: localDay(), ms: 0, extra: 0 };
  }
  let breakModal = null;
  function checkPlayTime() {
    const lim = safety && safety.dailyMinutes;
    if (!lim) { if (breakModal) { breakModal.close(); breakModal = null; } return; }
    const pt = playTime();
    if (pt.ms < (lim + pt.extra) * 60e3 || breakModal) return;
    if (state.game && state.game.kind === 'online' && !state.game.g.outcome) return; // let the game finish
    // A game against the computer waits on its clock while the break is up; Rooky's card hides.
    const G0 = state.game && !state.game.g.outcome ? state.game : null;
    if (G0) pauseClock(G0, true);
    document.body.classList.add('breaktime');
    breakModal = modal('<div class="result-hero">' + faceImg(COACH) + '<span class="result-badge">' + t('home.break.badge') + '</span><h2 class="result-title">' + t('home.break.title') + '</h2>' +
      '<p class="sub">' + t('home.break.sub', { n: lim }) + '</p>' +
      '<div class="row mid"><button class="btn" id="br-more">' + t('home.break.more') + '</button></div></div>', { sticky: true, onClose() { breakModal = null; document.body.classList.remove('breaktime'); if (G0 && state.game === G0) pauseClock(G0, false); } });
    breakModal.querySelector('#br-more').onclick = async () => {
      const m = breakModal; m.style.visibility = 'hidden';
      if (await parentGate(t('home.break.gate'), { always: true })) {
        const t2 = playTime(); t2.extra += 15; try { localStorage.setItem(PLAY_KEY, JSON.stringify(t2)); } catch (e) { /* not stored */ }
        breakModal = null; m.close();
      } else m.style.visibility = '';
    };
  }
  setInterval(() => {
    if (document.hidden || !(safety && safety.dailyMinutes)) return;
    const pt = playTime(); pt.ms += 30e3;
    try { localStorage.setItem(PLAY_KEY, JSON.stringify(pt)); } catch (e) { /* not stored */ }
    checkPlayTime();
  }, 30e3);

  // ------------------------------------------------------------ engine workers
  // Two workers: one plays and hints, one analyses (reviews, coach) so a long
  // review never delays the computer's move.
  function makeWorker() {
    try {
      // mates.js goes in as a plain function: the coach proves every checkmate it names with it
      const src = ChacklateMates.toString() + ';const E=(' + ChacklateEngine.toString() + ')();const C=(' + ChacklateCoach.toString() + ')(E,' + JSON.stringify(coachStrings()) + ');' +
        'const M=(' + ChacklateMentor.toString() + ')(E,C);' +
        'onmessage=function(e){var d=e.data;try{var p=E.positionFrom(d.fen,d.moves);var r;' +
        'if(d.type==="search"){var s=E.search(p,d.opts);r={uci:s.move?E.uci(s.move):null,score:s.score,depth:s.depth};}' +
        'else if(d.type==="analyse"){var a=C.engineAnalyser({timeMs:d.timeMs||200})(p);r={cp:a.cp,mate:a.mate,best:a.best?E.uci(a.best):null,bestSan:a.best?p.san(a.best,p.legalMoves()):null};}' +
        'else if(d.type==="review"){r={review:C.review(d.fen,d.moves,{timeMs:d.timeMs||150},function(i,n){postMessage({id:d.id,progress:i/n});})};}' +
        'else if(d.type==="threat"){r={threat:C.threat(p,{timeMs:d.timeMs||250})};}' +
        'else if(d.type==="hint"){var b=E.search(p,{timeMs:d.timeMs||900});r={hint:b.move?C.hintLadder(p,b.move):null,uci:b.move?E.uci(b.move):null};}' +
        'else if(d.type==="line"){r={line:C.line(p,d.plies||5,d.timeMs||150)};}' +
        'else if(d.type==="study"){r={study:M.study(d.fen,d.moves,d.opts)};}' +
        'else if(d.type==="look"){r={look:M.look(d.fen,d.moves,d.opts)};}' +
        'else if(d.type==="check"){r={check:M.check(d.fen,d.moves,d.uci,d.opts)};}' +
        'else if(d.type==="checkLine"){r={line:M.checkLine(d.fen,d.moves,d.line,d.opts)};}' +
        'r.id=d.id;postMessage(r);}catch(err){postMessage({id:d.id,error:String(err)});}};';
      const w = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      // One job at a time, so a job that is no longer wanted (an old game, an undone move) can be
      // dropped before it starts instead of making a hint wait behind it.
      const pending = new Map(), queue = [];
      let busy = false;
      const pump = () => {
        while (!busy && queue.length) {
          const q = queue.shift();
          if (q.cb.stale && q.cb.stale()) continue;
          busy = true; pending.set(q.m.id, q.cb); w.postMessage(q.m);
        }
      };
      w.onmessage = (e) => {
        const d = e.data, cb = pending.get(d.id);
        if (!cb) return;
        if (d.progress !== undefined) { if (cb.progress) cb.progress(d.progress); return; }
        pending.delete(d.id); busy = false; cb.done(d); pump();
      };
      w.onerror = () => { const all = [...pending.values(), ...queue.map((q) => q.cb)]; pending.clear(); queue.length = 0; busy = false; for (const cb of all) cb.done({ error: 'worker' }); };
      return { w, pending, queue, send: (m, cb) => { queue.push({ m, cb }); pump(); } };
    } catch (e) { return null; }
  }
  const workers = { play: makeWorker(), analysis: makeWorker() };
  // A new language: the coach and its workers start again with the new sentences.
  function coachLanguage() {
    C = ChacklateCoach(E, coachStrings());
    M = ChacklateMentor(E, C, areaStrings('mentor'), (n) => I18N.text(n));
    const G = state.game;   // a hint already started carries on in the new language
    if (G && G.hintData && G.looks && G.looks[G.hintKey]) { try { [G.hintData, G.hintEn] = both('hints', G.looks[G.hintKey]); } catch (e) { G.hintData = null; } }
    for (const k of Object.keys(workers)) {
      const old = workers[k];
      workers[k] = makeWorker();
      if (old) { for (const cb of [...old.pending.values(), ...old.queue.map((q) => q.cb)]) cb.done({ error: 'worker' }); old.w.terminate(); }
    }
  }
  let reqId = 0;
  // Runs a job on a worker; falls back to the page if workers are unavailable.
  // Moves a job that has not started yet to the front of its worker's queue.
  function jobFirst(which, id) {
    const wk = workers[which]; if (!wk) return;
    const i = wk.queue.findIndex((q) => q.m.id === id);
    if (i > 0) wk.queue.unshift(wk.queue.splice(i, 1)[0]);
  }
  // `stale`, when given, says the answer is no longer wanted; such a job is skipped if it has not started.
  function job(which, msg, done, progress, stale) {
    const id = ++reqId;
    const wk = workers[which];
    const m = Object.assign({ id }, msg);
    if (typeof m.stale === 'function') { stale = stale || m.stale; delete m.stale; }
    if (wk) wk.send(m, { done, progress, stale });
    else setTimeout(() => {
      try {
        const p = E.positionFrom(m.fen, m.moves);
        let r;
        if (m.type === 'search') { const s = E.search(p, m.opts); r = { uci: s.move ? E.uci(s.move) : null, score: s.score }; }
        else if (m.type === 'analyse') { const a = C.engineAnalyser({ timeMs: m.timeMs || 200 })(p); r = { cp: a.cp, mate: a.mate, best: a.best ? E.uci(a.best) : null }; }
        else if (m.type === 'review') r = { review: C.review(m.fen, m.moves, { timeMs: Math.min(80, m.timeMs || 80) }) };
        else if (m.type === 'threat') r = { threat: C.threat(p, { timeMs: 150 }) };
        else if (m.type === 'hint') { const b = E.search(p, { timeMs: 500 }); r = { hint: b.move ? C.hintLadder(p, b.move) : null, uci: b.move ? E.uci(b.move) : null }; }
        else if (m.type === 'line') r = { line: C.line(p, m.plies || 5, 100) };
        else if (m.type === 'study') r = { study: M.study(m.fen, m.moves, Object.assign({}, m.opts, { timeMs: 90 })) };
        else if (m.type === 'look') r = { look: M.look(m.fen, m.moves, Object.assign({}, m.opts, { timeMs: 90 })) };
        else if (m.type === 'check') r = { check: M.check(m.fen, m.moves, m.uci, { timeMs: 90 }) };
        else if (m.type === 'checkLine') r = { line: M.checkLine(m.fen, m.moves, m.line, { timeMs: 80 }) };
        r.id = id; done(r);
      } catch (err) { done({ id, error: String(err) }); }
    }, 30);
    return id;
  }

  // ------------------------------------------------------------------ tooltips
  // Hover (or hold on a touch screen) to read what a control does, in words a child knows.
  // Every tip lives in packages/content/i18n/tips.json, so it is translated with the rest.
  // Icon-only buttons fall back to their aria-label.
  const TIP_STRINGS = (typeof CHACKLATE_STRINGS !== 'undefined' && CHACKLATE_STRINGS.tips) || {};
  const TIP_I = ChacklateTips.icon;   // the drawn (i) that opens a tip with a tap on touch screens
  function tip(key, vars) {
    let s = typeof ChacklateI18n !== 'undefined' ? ChacklateI18n.t('tips.' + key, vars) : null;
    if (!s || s === 'tips.' + key) {
      const e = TIP_STRINGS[key];
      if (!e) return null;
      s = e.en.replace(/\{(\w+)\}/g, (m, k) => (vars && k in vars ? vars[k] : m));
    }
    return s;
  }
  // "3+2" means 3 minutes each, plus 2 seconds back on your clock after every move you make.
  function clockTip(tc) {
    if (!tc || tc === 'none') return tip('clock.none');
    const [m, inc] = tc.split('+').map(Number);
    return inc ? tip('clock.bonus', { m, s: inc }) : m === 1 ? tip('clock.one') : tip('clock.plain', { m });
  }
  // A settings row: what it does, then what the chosen option means. A row of chips
  // (data-radio) lists every option, each named as on its chip.
  function settingTip(key, el) {
    const head = tip(key);
    if (!head) return null;
    const line = (v, label) => { const t = tip(key + '.' + v) || tip('voice.' + v); return t && label ? label + ': ' + t : t; };
    const sel = el.querySelector('select');
    const more = sel ? [line(sel.value, sel.selectedOptions[0] && sel.selectedOptions[0].textContent.split(' · ')[0])]
      : el.dataset.radio ? [...el.parentElement.querySelectorAll('input[name=' + el.dataset.radio + ']')].map((r) => line(r.value, r.nextElementSibling.textContent.split(':')[0])) : [];
    return [head].concat(more.filter(Boolean)).join('\n\n');
  }
  function tipFor(el) {
    if (el.dataset.tk) return settingTip(el.dataset.tk, el);
    if (el.id) { const t = tip('control.' + el.id); if (t) return t; }
    if (el.tagName === 'LABEL') {
      const r = el.querySelector('input[type=radio]');
      // A clock row with its own explaining box under it needs no tip on top.
      if (r && el.closest('.blk, .opt') && el.closest('.card') && el.closest('.card').querySelector('.infobox')) return '';
      if (r) return /^(tc|wtc|frtc)$/.test(r.name) ? clockTip(r.value) : tip('chip.' + r.name + '.' + r.value);
    }
    if (el.classList.contains('clock') && el.dataset.side) {
      const inc = state.game ? +(String(state.game.setup.tc || '').split('+')[1] || 0) : 0;
      return tip('game.clock') + (inc ? ' ' + tip('game.clock.bonus', { s: inc }) : '');
    }
    return null;
  }
  ChacklateTips.init({ resolve: tipFor });

  // ------------------------------------------------------------------ the 3D table
  const canvas = $('board');
  let view = null;
  const ctlHooks = { onSquare() {}, canDrag() { return false; }, canMove() { return false; }, onDrop() { return false; } };
  try {
    view = ChacklateScene(canvas, {
      onSquare: (sq, how) => ctlHooks.onSquare(sq, how),
      canDrag: (sq) => ctlHooks.canDrag(sq),
      canMove: (sq) => ctlHooks.canMove(sq),
      onDrop: (f, t) => ctlHooks.onDrop(f, t),
      onContextLost() { $('nogl').hidden = false; },
      onContextRestored() { $('nogl').hidden = true; },
      onPerf: (level) => document.body.classList.toggle('lite', level >= 2),
      onExplore: (on, name) => exploreChanged(on, name),
      quality: state.settings.quality,
      // the equipped look is built first, not the default one and then this one
      look: { room: PG.equipped(state.progress, 'room').data.room, board: PG.equipped(state.progress, 'board').data.board, set: PG.equipped(state.progress, 'pieces').data.set },
    });
  } catch (e) { console.error(e); view = null; }
  // No 3D on this device: every game, lesson and puzzle is played on a flat board instead.
  if (!view) {
    let flat = null;
    try {
      flat = ChacklateBoard2D($('stage'), {
        onSquare: (sq, how) => ctlHooks.onSquare(sq, how), canDrag: (sq) => ctlHooks.canDrag(sq), onDrop: (f, t2) => ctlHooks.onDrop(f, t2),
        label: t('common.flatLabel'), caption: t('common.flatBoard'), captionKey: 'common.flatBoard',
        say: (sq, p, target) => {
          const s = p ? sq + ', ' + t(p > 0 ? 'play.capWhite' : 'play.capBlack', { piece: PIECE_NAME[' pnbrqk'[Math.abs(p)]].toLowerCase() }) : sq;
          return target ? t('common.flatTarget', { sq: s }) : s;
        },
      });
    } catch (e) { console.error(e); flat = null; }
    view = Object.assign(nullView(), flat || {});
    if (flat) document.body.classList.add('flat'); else $('nogl').hidden = false;
  }
  else if (view.perf) document.body.classList.toggle('lite', view.perf() >= 2);
  if (window.__SHOT) window.__view = view;   // screenshot tooling drives the table directly
  if (state.settings.devFps && labsOn()) setTimeout(() => fpsMeter(true), 0);
  function nullView() {
    const noop = () => {};
    let sets = null;
    return { setBoard: noop, setHighlights: noop, setArrows: noop, setTheme: noop, setRoom: noop, setFx: noop, fxReady: () => Promise.resolve(), setCaptureEffects: noop, setElements: noop, playElement: noop, storming: () => false, calm: noop, setQuality: noop, setAnimations: noop,
      zoomBy: noop, zoom: () => null, setAttract: noop, setInsets: noop, setView: noop, setPaused: noop, intro(done) { if (done) done(); return 0; }, skipIntro: noop, celebrate: noop, setClock: noop, showcase: noop, setFullDetail: noop, setFocus: noop, setAlt: noop, stage: () => null, cancelDrag: noop, requestRender: noop, resize: noop,
      animateMove(info, done) { done(); }, snapshot: () => Promise.resolve(null), boards: () => ({}), rooms: () => ({}),
      sets() { if (!sets) { try { sets = ChacklatePieces(window.THREE, ChacklateKit(window.THREE)).list(); } catch (e) { sets = []; } } return sets; } };
  }
  function setHooks(h) { ctlHooks.onSquare = h.onSquare || (() => {}); ctlHooks.canDrag = h.canDrag || (() => false); ctlHooks.canMove = h.canMove || ctlHooks.canDrag; ctlHooks.onDrop = h.onDrop || (() => false); }
  const setInfo = (id) => view.sets().find((s) => s.id === id) || null;

  function piecesOf(pos) {
    const out = [];
    for (let sq = 0; sq < 64; sq++) { const p = E.pieceAt(pos, sq); if (p) out.push([sq, p]); }
    return out;
  }
  function kingSquare(pos, side) {
    for (let sq = 0; sq < 64; sq++) if (E.pieceAt(pos, sq) === E.K * side) return sq;
    return -1;
  }
  const sqIndex = (name) => { const s = E.parseSq(name); return s < 0 ? -1 : E.to64(s); };
  const sqName = (sq64) => 'abcdefgh'[sq64 & 7] + (1 + (sq64 >> 3));

  // Cosmetics: whatever is equipped (or previewed) dresses the table. A journey game sets
  // its era's board, pieces and room for the length of the game.
  let preview = null, lookOverride = null, clockSkin = null;
  const MATERIAL = { pieces: {}, board: {} };
  for (const it of CATALOG.items) if (MATERIAL[it.category] && it.data) MATERIAL[it.category][it.category === 'pieces' ? it.data.set : it.data.board] = it.data.sound;
  const materialOf = (cat, id) => MATERIAL[cat][id] || 'wood';
  function applyLook() {
    // Trying on a room, board or set shows just that one, with whatever else is equipped.
    const pick = (cat) => (preview && preview.category === cat ? preview : PG.equipped(state.progress, cat));
    const o = (preview ? null : lookOverride) || {};
    view.setTheme(o.board ? { board: o.board } : pick('board').data, o.set ? { set: o.set } : pick('pieces').data);
    const room = o.room ? { room: o.room } : pick('room').data;
    view.setRoom(room);
    AU.setMood(room.room);
    view.setFx({ capture: pick('capture').data, victory: pick('victory').data, trail: pick('trail').data });
    // The pieces sound like what they are made of, on what the board is made of (catalog data.sound).
    AU.setMaterials(materialOf('pieces', o.set || pick('pieces').data.set), materialOf('board', o.board || pick('board').data.board));
    clockSkin = pick('clock').data;
  }
  function setLook(o) { lookOverride = o || null; applyLook(); }
  const equippedSet = () => (lookOverride && lookOverride.set) || PG.equipped(state.progress, 'pieces').data.set;
  // Voices from before the 42-voice set: Mira was Heart and Arthur was George.
  for (const k of ['voiceCoach', 'voiceCalls']) state.settings[k] = ({ mira: 'heart', arthur: 'george' })[state.settings[k]] || state.settings[k];
  // The look of the menus and panels: light or dark, chosen in Settings, Look (or the device's own).
  // shell.html sets it before the first paint; this keeps it in step with the setting and the device.
  const LIGHT_MQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  const schemeNow = () => (state.settings.scheme === 'light' || (state.settings.scheme === 'auto' && LIGHT_MQ && LIGHT_MQ.matches) ? 'light' : 'dark');
  function applyScheme(fade) {
    const root = document.documentElement, k = schemeNow();
    const set = () => {
      root.setAttribute('data-scheme', k);
      const m = document.querySelector('meta[name="theme-color"]'), bg = getComputedStyle(root).getPropertyValue('--bg').trim();
      if (m && bg) m.setAttribute('content', bg);
    };
    if (root.getAttribute('data-scheme') === k) return;
    // a short cross-fade when the player changes it, where the browser can and motion is welcome
    if (fade && document.startViewTransition && !REDUCED() && !window.__SHOT) document.startViewTransition(set); else set();
  }
  if (LIGHT_MQ) {
    const follow = () => { if (state.settings.scheme === 'auto') applyScheme(true); };
    if (LIGHT_MQ.addEventListener) LIGHT_MQ.addEventListener('change', follow); else if (LIGHT_MQ.addListener) LIGHT_MQ.addListener(follow);
  }
  // A slider is gold up to its knob: kit.css draws the fill from --fill, kept here in step with the value.
  const sliderFill = (el) => el.style.setProperty('--fill', ((el.value - el.min) / ((el.max - el.min) || 1)) * 100 + '%');
  document.addEventListener('input', (e) => { if (e.target instanceof HTMLInputElement && e.target.type === 'range') sliderFill(e.target); });
  function applySettings() {
    const s = state.settings;
    applyScheme();
    view.setQuality(s.quality);
    view.setAnimations(s.animations && (!window.__SHOT || !!window.__ANIM));   // tooling can ask for motion (the opening shot)
    view.setElements(s.elements !== false);
    if (XQ) XQ.setAnimations(s.animations && !REDUCED());   // the Xiangqi table too, in a game on show
    document.body.classList.toggle('lowfx', s.quality === 'low');
    AU.setSfx(s.sfx, s.sfxVol);
    AU.setMusic(s.music, s.musicVol);
    AU.setVoices({ coach: s.voiceCoach, calls: s.voiceCalls, announce: s.announce });
    if (s.coachCfg) AU.setCoachVoice(s.coachCfg.voice);
    applyLook();
  }

  // ------------------------------------------------------------------ menu art
  // 3D renders of real pieces for cards and the collection, drawn by the scene into images.
  // Each starts as a drawn medal and swaps to the render once it is ready.
  const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  // shown: [width, height] to show it at, when that differs from the size it is drawn at
  function snap(spec, w, h, fallback, cls, shown) {
    return '<img class="snap' + (cls ? ' ' + cls : '') + '" alt="" width="' + (shown ? shown[0] : w) + '" height="' + (shown ? shown[1] : h) + '" src="' + (fallback || BLANK) + '" data-snap="' + esc(JSON.stringify([spec, w, h])) + '">';
  }
  let snapObserver = null;
  function hydrate(root, lazy) {
    const imgs = [...(root || $('screens')).querySelectorAll('img[data-snap]')];
    const run = (img) => {
      if (!img.dataset.snap) return;
      const raw = img.dataset.snap, [spec, w, h] = JSON.parse(raw);
      delete img.dataset.snap;
      // small menu-card art doesn't need the full sculpt (and building it slows the first screen)
      if (w <= 240 && !spec.detail) spec.detail = 'play';
      const k = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1));
      view.snapshot(spec, Math.round(w * k), Math.round(h * k), () => img.isConnected).then((url) => {
        // a picture asked for while the game is still starting can come back empty: it is asked once more
        if (!url && img.isConnected && !img.dataset.again) { img.dataset.again = '1'; setTimeout(() => { if (img.isConnected) { img.dataset.snap = raw; run(img); } }, 3000); return; }
        if (!url || !img.isConnected) return;
        // if the browser cannot show the picture, keep the drawn medal rather than a broken image
        const before = img.src;
        img.onerror = () => { img.onerror = null; img.src = before; };
        img.src = url; img.classList.add('in');
      });
    };
    if (!lazy || !('IntersectionObserver' in window)) { imgs.forEach(run); return; }
    if (snapObserver) snapObserver.disconnect();
    snapObserver = new IntersectionObserver((list) => list.forEach((en) => { if (en.isIntersecting) { snapObserver.unobserve(en.target); run(en.target); } }), { rootMargin: '240px' });
    imgs.forEach((img) => snapObserver.observe(img));
  }
  // Little arrangements on a velvet plinth with a gold rim.
  const VIGN = {
    duo: (set) => ({ kind: 'vignette', felt: '#4a0f20', items: [{ set, type: 'k', side: 'w', x: -0.42, z: 0.06, rot: 0.35 }, { set, type: 'q', side: 'b', x: 0.44, z: -0.12, rot: -0.5 }] }),
    fork: (set) => ({ kind: 'vignette', felt: '#173a2a', sheen: '#6aa88a', items: [{ set, type: 'n', side: 'w', x: 0.04, z: 0.5, rot: -1.15 }, { set, type: 'k', side: 'b', x: -0.62, z: -0.4, rot: 0.3 }, { set, type: 'r', side: 'b', x: 0.66, z: -0.36, rot: -0.2 }] }),
    trio: (set, felt, sheen) => ({ kind: 'vignette', felt: felt || '#5c1428', sheen: sheen || '#b86a80', items: [{ set, type: 'q', side: 'b', x: -0.66, z: -0.2, rot: 0.45 }, { set, type: 'k', side: 'w', x: 0.02, z: 0.04, rot: 0.1 }, { set, type: 'n', side: 'w', x: 0.68, z: 0.2, rot: -1.25 }] }),
    endgame: (set) => ({ kind: 'vignette', felt: '#2a2440', sheen: '#9a8cc8', items: [{ set, type: 'k', side: 'w', x: -0.5, z: 0.05, rot: 0.3 }, { set, type: 'p', side: 'w', x: 0.12, z: 0.42 }, { set, type: 'k', side: 'b', x: 0.6, z: -0.42, rot: -0.4 }] }),
    opening: (set) => ({ kind: 'vignette', felt: '#14304a', sheen: '#7a9cc8', items: [{ set, type: 'p', side: 'w', x: -0.62, z: 0.3 }, { set, type: 'b', side: 'w', x: -0.05, z: -0.05, rot: 0.6 }, { set, type: 'n', side: 'w', x: 0.6, z: 0.24, rot: -1.2 }] }),
    review: (set) => ({ kind: 'vignette', felt: '#3a2414', sheen: '#c8a47a', items: [{ set, type: 'q', side: 'w', x: -0.4, z: 0.1, rot: 0.2 }, { set, type: 'k', side: 'b', x: 0.46, z: -0.08, tilt: 1.2, y: 0.36, rot: 0.6 }] }),
  };
  const medal = (art, from, to, o) => ART.medalUri(art, Object.assign({ from, to }, o || {}));
  const eraFelt = (e) => [ART.dim(e.colors[1], 0.15), e.colors[0]];
  function porthole(e, coach) {
    return '<span class="porthole"><img src="' + ART.bannerUri(e.landmark, { from: e.colors[0], to: e.colors[1] }) + '" alt=""></span>' +
      (coach === false ? '' : '<img class="portrait mini" src="' + face(eraCoach(e)) + '" alt="">');
  }
  // A glass card in the Jong Club manner: art, a gold caps title, a line, a round arrow.
  function lux(o) {
    return '<button class="lux h' + (o.feature ? ' feature' : '') + (o.locked ? ' locked' : '') + '" id="' + o.id + '"' + (o.disabled ? ' disabled' : '') + '>' +
      (o.tag ? '<span class="tag">' + o.tag + '</span>' : '') +
      '<div class="art">' + o.art + '</div><h3>' + esc(o.title) + '</h3><p>' + esc(o.text) + '</p><span class="go">' + icon(o.locked ? 'lock' : 'arrow') + '</span></button>';
  }
  const sec = (ic, title, extra) => '<h2 class="sec">' + icon(ic) + '<span>' + esc(title) + '</span>' + (extra ? '<small>' + extra + '</small>' : '') + '</h2>';
  // Every page opens the same way: its 3D medal, a gold bar, the title with an italic line under it,
  // and anything that page needs on the right. (The eyebrow is kept for screen readers only.)
  const PAGE_PIC = { learn: 'academy', puzzles: 'puzzle', trainers: 'goal', training: 'goal', progress: 'rank', dojo: 'goal', openings: 'academy', collection: 'season', season: 'season', club: 'friend2', store: 'crowns', minis: 'minis' };
  const pageHead = (eyebrow, title, text, aside) => { const pic = ART.uiUri(PAGE_PIC[state.screen] || ''); return '<header class="mh ph2">' + (pic ? '<img class="medal" src="' + pic + '" alt=""><span class="bar-v"></span>' : '') +
    '<div class="tx"><span class="sr">' + esc(eyebrow) + '</span><h1>' + esc(title) + '</h1>' + (text ? '<p class="line">' + text + '</p>' : '') + '</div>' + (aside ? '<div class="aside">' + aside + '</div>' : '') + '</header>'; };
  const meter = (n, total, label) => '<div class="meter">' + icon('collection') + '<b><em>' + n + '</em> / ' + total + ' ' + esc(label) + '</b><div class="bar"><i style="width:' + Math.round(n / Math.max(1, total) * 100) + '%"></i></div></div>';

  // ---------------------------------------------------------------- the menu system (src/menu.css)
  // Every menu screen and pop-up is built from these few parts, so they all look and behave alike:
  // a page head (medal, title, italic line), gold section labels, action cards (3D picture, title,
  // line, round arrow), chips, gold buttons and the pop-up head (medals, title between two rules).
  const uiPic = (n, cls) => { const u = ART.uiUri(n); return u ? '<img' + (cls ? ' class="' + cls + '"' : '') + ' src="' + u + '" alt="">' : ''; };
  function acard(o) {
    return '<button class="ac' + (o.cls ? ' ' + o.cls : '') + (o.locked ? ' locked' : '') + '"' + (o.id ? ' id="' + o.id + '"' : '') + (o.attrs || '') + (o.disabled ? ' disabled' : '') + '>' +
      (o.scene ? '<span class="scene" style="background-image:url(\'' + o.scene + '\')"></span>' : '') +
      '<span class="pic">' + (o.pic || '') + '</span>' +
      '<span class="tx">' + (o.badge ? '<span class="badge' + (o.live ? ' live' : '') + '">' + o.badge + '</span>' : '') + '<h3>' + esc(o.title) + '</h3>' + (o.line ? '<p>' + esc(o.line) + '</p>' : '') +
      (o.cta ? '<span class="cta">' + o.cta + '</span>' : '') + '</span>' +
      (o.after || '') + (o.noGo ? '' : '<span class="go2">' + icon(o.locked ? 'lock' : 'arrow') + '</span>') + '</button>';
  }
  const mhead = (o) => '<header class="mh">' + (o.back ? '<button class="back" data-nav="' + o.back[0] + '">' + icon('back') + ' ' + esc(o.back[1]) + '</button><span class="bar-v"></span>' : '') +
    (o.medal ? '<img class="medal" src="' + o.medal + '" alt=""><span class="bar-v"></span>' : '') +
    '<div class="tx"><h1>' + esc(o.title) + '</h1>' + (o.line ? '<p class="line">' + esc(o.line) + '</p>' : '') + '</div>' + (o.aside ? '<div class="aside">' + o.aside + '</div>' : '') + '</header>';
  const lbl = (text, small) => '<h2 class="lbl">' + esc(text) + (small ? '<small>' + esc(small) + '</small>' : '') + '</h2>';
  const shHead = (o) => '<div class="sh-head' + (o.left ? ' left' : '') + '">' + (o.medals ? '<img class="medals" src="' + o.medals + '" alt="">' : '') + '<h2>' + esc(o.title) + '</h2>' + (o.sub ? '<p class="sub">' + esc(o.sub) + '</p>' : '') + '</div>';
  const crownIco = () => '<svg class="crown" viewBox="0 0 30 22" aria-hidden="true"><path d="M2 6l6.5 5L15 2l6.5 9L28 6l-2.6 12H4.6z" fill="currentColor"/><rect x="4.4" y="19" width="21.2" height="2.6" rx="1" fill="currentColor"/></svg>';
  // The clocks: an icon each, and the words that explain one (the same tips the clock buttons show)
  const CLOCK_ICON = (v) => (v === 'none' ? 'infinity' : v === '1+0' || v === '3+2' ? 'bolt' : v === '30+0' ? 'hourglass' : 'clock');
  function clockInfo(v) {
    const tipText = (k, vars) => (I18N.has('tips.' + k) ? t('tips.' + k, vars) : '').split('|');
    if (v === 'none') return tipText('clock.none');
    const [m, s] = v.split('+').map(Number);
    return s ? tipText('clock.bonus', { m, s }) : m === 1 ? tipText('clock.one') : tipText('clock.plain', { m });
  }
  const clockChips = (name, list, pick) => '<div class="seg">' + list.map(([v, l]) => '<label><input type="radio" name="' + name + '" value="' + v + '"' + (pick === v ? ' checked' : '') + '><span>' + icon(CLOCK_ICON(v)) + clockName(l) + '</span></label>').join('') + '</div>';
  const clockBox = (v, popular) => { const [h, p] = clockInfo(v); return '<div class="infobox">' + uiPic('watch') + '<span class="bar-v"></span><div><b>' + esc(v === 'none' ? h : v.replace('+', ' + ').replace(' + 0', ' ' + t('menu.min'))) + (popular ? '<span class="tag">' + t('menu.popular') + '</span>' : '') + '</b><p>' + esc(p || '') + '</p></div></div>'; };
  function wireClockBox(root, name, popular) {
    // the box is found afresh each time: outerHTML puts a new one in place of the old
    const sync = () => { const v = root.querySelector('input[name=' + name + ']:checked'), box = root.querySelector('.infobox'); if (v && box) box.outerHTML = clockBox(v.value, popular && popular === v.value); };
    root.querySelectorAll('input[name=' + name + ']').forEach((i) => i.addEventListener('change', () => { sync(); }));
  }
  // Academy: lessons, puzzles, skill trainers and practice live side by side under one name.
  const ACADEMY = [['learn', 'learn', 'common.nav.learn'], ['puzzles', 'puzzle', 'common.nav.puzzles'], ['trainers', 'bolt', 'common.nav.trainers'], ['training', 'improve', 'menu.practice'], ['progress', 'chart', 'menu.progress']];
  const ACADEMY_OF = { learn: 'learn', puzzles: 'puzzles', trainers: 'trainers', training: 'training', dojo: 'training', openings: 'training', progress: 'progress' };
  const academyNav = (cur) => '<nav class="subnav" aria-label="' + esc(t('menu.academy')) + '">' + ACADEMY.map(([k, ic, l]) => '<button data-nav="' + k + '"' + (k === cur ? ' aria-current="page"' : '') + '>' + icon(ic) + t(l) + '</button>').join('') + '</nav>';

  // ------------------------------------------------------------------ toasts
  function toast(msg, kind) {
    const el = document.createElement('div');
    el.className = 'toast glass' + (kind ? ' ' + kind : '');
    el.innerHTML = msg;
    $('toasts').appendChild(el);
    const out = () => { if (el.classList.contains('out')) return; el.classList.add('out'); setTimeout(() => el.remove(), 400); };
    el.out = out;
    setTimeout(out, kind === 'ach' ? 3600 : 2400);
    // a burst (a won game's coins, achievements and missions) shows three at a time, not a pile
    // over the result card: the oldest makes room
    const live = [...$('toasts').children].filter((n) => !n.classList.contains('out'));
    if (live.length > 3 && live[0].out) live[0].out();
  }
  // Show XP, level-ups, achievements and unlocks from a progress result.
  function celebrate(res, quiet) {
    if (!res) return;
    if (res.coins) setTimeout(() => { AU.play('select'); toast('<i class="coin-i">' + icon('coin') + '</i><div><small>' + t('common.coins') + '</small><b>+' + res.coins + '</b> · ' + t('home.coins.inAll', { n: coinCount(state.progress.coins) }) + '</div>', 'ach'); }, 300);
    res.achievements.forEach((a, i) => setTimeout(() => {
      AU.play('achievement');
      toast('<i>★</i><div><small>' + t('home.toast.achievement') + '</small><b>' + esc(achName(a)) + '</b> · +' + t('common.xp', { n: a.xp }) + '</div>', 'ach');
    }, 600 + i * 900));
    const lag = 600 + res.achievements.length * 900;
    (res.missions || []).forEach((m, i) => setTimeout(() => {
      AU.play('achievement');
      toast('<i>✓</i><div><small>' + t('home.toast.mission') + '</small><b>' + esc(missionText(m)) + '</b> · +' + t('common.xp', { n: m.xp }) + '</div>', 'ach');
    }, lag + i * 900));
    if (res.missionsAll) setTimeout(() => toast(t('home.toast.allMissions', { n: CHACKLATE_MISSIONS.allDoneXp })), lag + (res.missions || []).length * 900);
    if (res.streakMilestone) setTimeout(() => { AU.play('achievement'); toast('<i>' + icon('flame') + '</i><div><small>' + t('home.streak.toast') + '</small><b>' + t('home.streak.days', { n: res.streakMilestone.n }) + '</b></div>', 'ach'); }, lag + 150);
    if (res.weekly) setTimeout(() => { AU.play('achievement'); toast('<i>' + icon('trophy') + '</i><div><small>' + t('home.week.toast') + '</small><b>+' + t('common.xp', { n: PG.WEEK_CHEST.xp }) + '</b></div>', 'ach'); }, lag + (res.missions || []).length * 900 + 600);
    if (res.seasonTier && !res.levelUp) setTimeout(() => toast(t('home.toast.tier', { n: res.seasonTier })), lag + 300);
    const fromLevel = PG.levelFor(state.progress.xp - (res.xp || 0)).level;
    if (res.levelUp) setTimeout(() => levelUpModal(res.levelUp, res.unlocked, fromLevel), lag + (res.missions || []).length * 900);
    else if (res.unlocked.length && !quiet) toast(t('home.toast.unlocked', { list: res.unlocked.map((u) => esc(u.name)).join(', ') }));
    save();
    renderNav();
  }

  // ------------------------------------------------------------------ modals
  let modalIds = 0;
  // A tap on a phone sends its click after the finger lifts: when that lift opened a pop-up (a
  // pawn tapped onto the last rank), the click landed on the new pop-up and shut it at once, or
  // picked whatever piece was under the finger. A click whose press began before the pop-up opened is not for it.
  let lastPress = 0;
  document.addEventListener('pointerdown', () => { lastPress = performance.now(); }, true);
  function modal(html, opts) {
    opts = opts || {};
    const born = performance.now();
    const wrap = document.createElement('div');
    wrap.className = 'modal';
    wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true');
    wrap.innerHTML = '<div class="card' + (opts.cls ? ' ' + opts.cls : '') + '">' + (opts.x ? '<button class="round sm x" data-close aria-label="' + t('common.close') + '">' + icon('x') + '</button>' : '') + html + '</div>';
    // Focus comes back to whatever opened the pop-up once it closes.
    const opener = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    $('modals').appendChild(wrap);
    AU.play('open');
    const close = () => {
      const had = wrap.contains(document.activeElement);
      wrap.remove(); if (opts.onClose) opts.onClose();
      wrap.dispatchEvent(new Event('closed'));
      if (had && opener && opener.isConnected && !document.querySelector('.modal')) opener.focus({ preventScroll: true });
    };
    wrap.addEventListener('click', (e) => { if (e.detail && lastPress < born) { e.stopPropagation(); e.preventDefault(); } }, true);
    wrap.addEventListener('click', (e) => {
      if ((e.target === wrap && !opts.sticky) || e.target.closest('[data-close]')) close();
    });
    const f = wrap.querySelector('[autofocus]') || wrap.querySelector('.btn.primary, button:not(.x), input');
    if (f) setTimeout(() => f.focus({ preventScroll: true }), 30);
    // A screen reader names the pop-up by its title (some cards fill theirs in just after).
    const title = () => {
      const h = wrap.querySelector('h1, h2, h3');
      if (!h || wrap.hasAttribute('aria-labelledby')) return;
      if (!h.id) h.id = 'modal-t' + (++modalIds);
      wrap.setAttribute('aria-labelledby', h.id);
    };
    title(); setTimeout(title, 30);
    wrap.close = close;
    wrap.sticky = !!opts.sticky;
    return wrap;
  }
  // Tab stays inside the open pop-up (it used to walk on to the page behind it).
  const focusables = (root) => [...root.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
    .filter((el) => !el.disabled && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      const open = [...document.querySelectorAll('.modal')].pop();
      if (!open) return;
      const list = focusables(open);
      if (!list.length) { e.preventDefault(); return; }
      const i = list.indexOf(document.activeElement);
      if (i < 0 || (e.shiftKey && i === 0) || (!e.shiftKey && i === list.length - 1)) { e.preventDefault(); list[e.shiftKey ? list.length - 1 : 0].focus(); }
      return;
    }
    if (e.key === 'Escape') {
      const open = [...document.querySelectorAll('.modal')].pop();
      if (open) { if (!open.sticky || open.querySelector('[data-close]')) open.close(); }   // a sticky card with no way out (the time-limit break) stays
      else if (peeking) endPeek();
      else if (current && current.escape) current.escape();
    } else if (peeking && !document.querySelector('.modal') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !/input|textarea|select/i.test((e.target.tagName || ''))) {
      // in Arabic and Urdu the bar runs right to left: Previous sits on the right
      e.preventDefault(); peekStep((e.key === 'ArrowLeft' ? -1 : 1) * (document.documentElement.dir === 'rtl' ? -1 : 1));
    } else if (document.body.classList.contains('ingame') && !document.querySelector('.modal') && !e.ctrlKey && !e.metaKey && !e.altKey && /^[-+=_]$/.test(e.key) && !/input|textarea|select/i.test((e.target.tagName || ''))) {
      e.preventDefault(); zoomStep(e.key === '-' || e.key === '_' ? 1 : -1);   // + and - zoom the table, as the buttons do
    } else if (!document.querySelector('.modal') && current && current.key && !/input|textarea|select/i.test((e.target.tagName || ''))) current.key(e);
  });

  // ------------------------------------------------------------------ zoom buttons
  // Pinching, a trackpad pinch and the mouse wheel zoom the table, but nobody finds those
  // without being told, and a mouse with no wheel can't do it at all. So every 3D game, lesson
  // and puzzle shows a small + and - pair (shell.html #zoomctl); each press is one smooth step.
  const ZOOM_STEP = 1.25;
  function zoomStep(dir) { if (!view.zoom()) return; view.zoomBy(dir < 0 ? 1 / ZOOM_STEP : ZOOM_STEP); zoomButtons(); }
  function zoomButtons() {
    const z = view.zoom(), zi = $('zm-in'), zo = $('zm-out');
    if (!z || !zi) return;
    zi.disabled = z.now <= z.min * 1.001; zo.disabled = z.now >= z.max * 0.999;
  }
  (function zoomControl() {
    const box = $('zoomctl');
    if (!box) return;
    if (!view.zoom()) { box.remove(); return; }   // the flat board has no camera to move
    box.innerHTML = '<button type="button" id="zm-in" aria-label="' + t('play.btn.zoomIn') + '" title="' + t('play.btn.zoomIn') + ' (+)">' + icon('zoomIn') + '</button>' +
      '<button type="button" id="zm-out" aria-label="' + t('play.btn.zoomOut') + '" title="' + t('play.btn.zoomOut') + ' (−)">' + icon('zoomOut') + '</button>';
    box.setAttribute('aria-label', t('play.btn.zoom'));
    $('zm-in').onclick = () => { AU.play('tap'); zoomStep(-1); };
    $('zm-out').onclick = () => { AU.play('tap'); zoomStep(1); };
    // a pinch or the wheel moves the camera too, so the ends are checked again after them
    canvas.addEventListener('wheel', () => requestAnimationFrame(zoomButtons), { passive: true });
    canvas.addEventListener('pointerup', () => requestAnimationFrame(zoomButtons));
    canvas.addEventListener('gestureend', () => requestAnimationFrame(zoomButtons));
    // Flip, Top view, a new game and the like put the camera back to 1, so both ends are
    // looked at again after any tap in a game
    document.addEventListener('click', () => { if (document.body.classList.contains('ingame')) setTimeout(zoomButtons, 50); }, true);
    box.hidden = false;
  })();

  // ------------------------------------------------------------------ the audio guide
  // Built like the website's guided tour: one card in the corner. On every screen it says, in one or
  // two short sentences, what to do next. On an era page the era's friend says it; everywhere else
  // Rooky does. The card has Hear that again, the voice on or off, and hide (it tucks into the
  // portrait). The voice switch is the same one as story and lesson narration, so one tap quiets
  // every spoken line. Lines are recorded (packages/content/guide.json, public/guide/).
  const GUIDE = CHACKLATE_GUIDE;
  const GUIDE_WHO = { rooky: COACH };
  for (const e of CAMPAIGN.eras) GUIDE_WHO[e.coach.id] = eraCoach(e);
  const GUIDE_AGAIN = 120000;   // a screen's line is said again only after two minutes
  const guideSt = { key: null, said: {}, idle: null, run: 0 };
  // Like the website's tour: Rooky's round face sits in the bottom right corner. While he talks a
  // ring pulses round it and a small bubble opens beside it with Hear that again, subtitles on or
  // off, and his voice on or off. Subtitles are off unless the player turns them on (or turns the
  // voice off, when the words are the only way to hear him). A tap on the face stops him while he
  // talks, and says the line again when he is quiet. Hovering or focusing the face opens the bubble.
  const captionsOn = () => !!state.settings.captions || !state.settings.narration;
  function guideCard() {
    let el = $('guide');
    if (el.dataset.ready) return el;
    el.dataset.ready = '1';
    el.innerHTML = '<div class="gd-bubble" id="gd-bubble" role="status"><div class="gd-words"><p class="gd-who" id="gd-who"></p><p class="gd-text" id="gd-text"></p><p class="gd-extra" id="gd-extra"></p></div>' +
      '<div class="gd-tools"><button class="gd-btn" id="gd-again" aria-label="' + t('common.guide.again') + '" title="' + t('common.guide.again') + '">' + icon('replay') + '</button>' +
      '<button class="gd-btn" id="gd-cc"></button><button class="gd-btn" id="gd-voice"></button></div></div>' +
      '<button class="narrator" id="gd-show" aria-describedby="gd-text"><img alt=""><i class="ring" aria-hidden="true"></i></button>';
    $('gd-again').onclick = () => { AU.unlock(); if (guideSt.key) { if (!state.settings.narration) setVoice(true, true); guideSay(guideSt.key, { force: true }); } };
    $('gd-voice').onclick = () => { AU.unlock(); setVoice(!state.settings.narration); guidePeek(4000); };
    $('gd-cc').onclick = () => { state.settings.captions = !state.settings.captions; save(); guideCaptions(); guidePeek(4000); };
    $('gd-show').onclick = () => {
      AU.unlock();
      if (el.classList.contains('edge')) { el.classList.remove('edge'); return; }
      if (el.classList.contains('speaking')) { AU.hush(); guidePeek(2500); return; }
      if (guideSt.key) { if (!state.settings.narration) guidePeek(6000); else guideSay(guideSt.key, { force: true }); }
    };
    el.addEventListener('mouseenter', () => guidePeek(0)); el.addEventListener('mouseleave', () => guidePeek(1200));
    el.addEventListener('focusin', () => guidePeek(0)); el.addEventListener('focusout', () => guidePeek(1200));
    AU.onTalk((on, what) => {
      if (what === 'coach') return;   // the coach card shows its own words while Rooky talks
      // only his own line: a lesson's words, a variation's step, a story or an item's word are shown
      // in their own panel, and his bubble would show this screen's line under them as subtitles
      const mine = on && what === 'guide' && !!guideSt.own && guideSt.own === guideSt.key;
      if (on) guideSt.own = null;
      el.classList.toggle('speaking', mine);
      if (mine) el.classList.remove('edge');
      if (!on) guidePeek(captionsOn() ? 2500 : 600);
    });
    el.classList.toggle('off', !state.settings.guide);
    guideCaptions();
    guideEdge(el);
    return el;
  }
  // Rooky's face floats over the page, so it would sit on top of the arrow buttons at the right of
  // the cards as they scroll past (on phones, and on laptops too: a trainer's Lesson button, an era
  // stage's arrow). While the page scrolls he slides to the edge, leaving a sliver to tap; when it
  // stops he comes back only if nothing tappable is under his spot. With a mouse he stays put while
  // the page scrolls, and steps aside only once it stops with a button under him.
  function guideEdge(el) {
    const phone = matchMedia('(max-width: 900px), (max-height: 500px) and (orientation: landscape) and (pointer: coarse)');
    let tm = 0;
    // small controls only (arrow buttons, chips, a wide but short button such as "See the store"):
    // a whole card that is a button can sit under him
    const tappable = (x, y) => document.elementsFromPoint(x, y).some((n) => {
      const c = !el.contains(n) && n.closest('#screens') && (n.closest('.go') || n.closest('button, a, [role="button"], input, select, label'));
      if (!c) return false; const r = c.getBoundingClientRect(); return (r.width < 160 || r.height < 60) && r.height < 140;
    });
    const blocked = () => {
      const n = $('gd-show'); if (!n) return false;
      const r = n.getBoundingClientRect(), w = r.width, x0 = innerWidth - parseFloat(getComputedStyle(el).right) - w, y0 = r.top;
      const pts = [[0.5, 0.5], [0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85], [0, 0.5], [0.5, 0], [0.5, 1]];
      const hit = pts.some(([a, b]) => tappable(x0 + a * w, y0 + b * w));
      // his bubble comes back with him while he talks, so its spot has to be clear too
      const bb = el.matches('.open, .speaking') && $('gd-bubble').getBoundingClientRect();
      const bHit = bb && bb.width && [0.1, 0.5, 0.9].some((a) => [0.2, 0.8].some((b) => tappable(bb.left + a * bb.width, bb.top + b * bb.height)));
      return hit || bHit;
    };
    const settle = () => { if (el.classList.contains('edge') && !blocked()) el.classList.remove('edge'); };
    const dodge = (now) => {
      if (document.body.classList.contains('ingame') || el.hidden || el.matches(':not(.nocap):is(.open, .speaking)')) return;   // not while his words are showing
      clearTimeout(tm);
      if (!phone.matches) { if (now === true) el.classList.add('edge'); else tm = setTimeout(() => el.classList.toggle('edge', blocked()), 250); return; }
      el.classList.add('edge');
      tm = setTimeout(settle, 650);
    };
    document.addEventListener('scroll', dodge, { capture: true, passive: true });
    // a new screen can put a button right under his spot before anything scrolls: look once he is
    // shown and quiet (a pop-up or his words can be up first), and again once pictures have come in
    guideSt.dodge = () => {
      let tries = 0, looks = 0;
      const check = () => {
        const n = $('gd-show'), away = !n || !n.getBoundingClientRect().width || el.matches(':not(.nocap):is(.open, .speaking)');
        if (away) { if (++tries < 40) tm = setTimeout(check, 1000); return; }
        if (el.classList.contains('edge')) { settle(); return; }   // aside from the last screen: back if this one is clear
        if (blocked()) dodge(true);
        else if (++looks < 3) tm = setTimeout(check, 1200);
      };
      clearTimeout(tm); tm = setTimeout(check, 700);
    };
  }
  // the bubble shows for a while (ms), or until the pointer or focus leaves (0)
  function guidePeek(ms) {
    const el = guideCard();
    clearTimeout(guideSt.peekT);
    el.classList.add('open');
    if (ms) guideSt.peekT = setTimeout(() => { if (!el.matches(':hover') && !el.contains(document.activeElement)) el.classList.remove('open'); }, ms);
  }
  function guideCaptions() {
    const el = guideCard(), on = !!state.settings.captions, b = $('gd-cc');
    el.classList.toggle('nocap', !captionsOn());
    b.innerHTML = icon(on ? 'cc' : 'ccOff');
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', t(on ? 'common.guide.ccHide' : 'common.guide.ccShow'));
    b.title = b.getAttribute('aria-label');
  }
  function guideTuck() {
    const el = guideCard();
    el.classList.toggle('off', !state.settings.guide);
    applyInsets();
  }
  function voiceIcon(btn, who) {
    const on = !!state.settings.narration;
    btn.innerHTML = icon(on ? 'speaker' : 'speakerOff');
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', t(on ? 'common.voice.turnOff' : 'common.voice.turnOn'));
    btn.title = on ? t('common.voice.onTip') : t('common.voice.offTip', { who });
  }
  // The one voice switch: the guide, stories and lessons. Every button that shows it follows along.
  function setVoice(on, quiet) {
    state.settings.narration = !!on; save();
    if (!on) AU.hush();
    document.querySelectorAll('[data-voice]').forEach((b) => voiceIcon(b, b.dataset.voice));
    const el = guideCard();
    voiceIcon($('gd-voice'), (GUIDE_WHO[(GUIDE.lines[guideSt.key] || {}).who] || COACH).name);
    guideCaptions();
    if (guideSt.key) guideShow(guideSt.key);
    if (on && !quiet && guideSt.key && !document.querySelector('.modal')) guideSay(guideSt.key, { force: true });
    return el;
  }
  function guideShow(key) {
    const line = GUIDE.lines[key], who = GUIDE_WHO[line.who] || COACH;
    const el = guideCard();
    el.hidden = false;
    $('gd-who').textContent = fullName(who);
    const img = el.querySelector('#gd-show img'); const src = face(who);
    if (img.getAttribute('src') !== src) img.src = src;
    // the caption is in the player's language; the recorded voice stays English for now
    $('gd-text').textContent = t('guide.' + key);
    $('gd-extra').textContent = !state.settings.narration ? t('common.guide.tapSpeaker', { who: who.name }) : AU.canTalk() ? '' : t('common.guide.tapAnywhere', { who: who.name });
    voiceIcon($('gd-voice'), who.name);
    if (guideSt.key !== key) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); if (captionsOn()) guidePeek(7000); }
    guideSt.key = key;
    $('gd-show').setAttribute('aria-label', t('common.guide.face', { who: who.name }));
    $('gd-show').title = $('gd-show').getAttribute('aria-label');
  }
  // Show a line and say it. opts.force says it even if it was said a moment ago; opts.delay waits
  // first (to let a sound or a game call finish); opts.then runs once it has been said.
  function guideSay(key, opts) {
    opts = opts || {};
    if (!GUIDE.lines[key]) { if (opts.then) opts.then(); return; }
    const run = ++guideSt.run, screen = state.screen;
    const go = () => {
      if (run !== guideSt.run || state.screen !== screen) return;
      guideShow(key);
      const fresh = opts.force || !guideSt.said[key] || Date.now() - guideSt.said[key] > GUIDE_AGAIN;
      if (state.settings.narration && fresh && !AU.canTalk()) guideSt.pending = key;
      if (!state.settings.narration || !fresh || !AU.canTalk()) { if (opts.then) opts.then(); return; }
      guideSt.pending = null;
      guideSt.said[key] = Date.now();
      guideSt.own = key;
      AU.guide(key, GUIDE.lines[key].text).then(() => { if (guideSt.own === key) guideSt.own = null; if (run === guideSt.run && opts.then) opts.then(); });
    };
    if (opts.delay) setTimeout(go, opts.delay); else go();
  }
  const guideFresh = (key) => !!state.settings.narration && (!guideSt.said[key] || Date.now() - guideSt.said[key] > GUIDE_AGAIN);
  // Browsers keep quiet until the first tap, so a line shown before then is said after it, unless
  // that tap moved on to another screen with its own line.
  document.addEventListener('click', (e) => {
    const key = guideSt.pending;
    if (!key) return;
    AU.unlock();
    // the first tap on the speaker means "let me hear it", not "be quiet"
    if (e.target.closest && e.target.closest('#gd-voice')) e.stopPropagation();
    setTimeout(() => { if (guideSt.pending === key && guideSt.key === key) guideSay(key, { force: true }); guideSt.pending = null; }, 0);
  }, true);
  // A nudge when nothing happens for a while: once for each wait, cleared by the next move or screen.
  function guideIdle(key, ms) {
    clearTimeout(guideSt.idle);
    if (key) guideSt.idle = setTimeout(() => { if (!document.querySelector('.modal')) guideSay(key, { force: true }); }, ms || 30000);
  }
  // The line for a menu screen. Era, lesson, puzzle and game screens choose their own as things change.
  function guideScreen(name) {
    // a game on the table: its own line, not the last screen's (resumed games, dojo games, back from review)
    // ("tap Hint" only where there is a Hint button: not online, nor with the coach switched off; there
    // he keeps quiet rather than show the last screen's words)
    if (name === 'game') {
      const G = state.game;
      if (G && (G.g.moves.length || G.setup.dojo)) {
        const hintable = G.kind !== 'online' && !(G.kind === 'ai' && !(state.settings.coachCfg || {}).on);
        if (G.g.outcome) guideShow('game.over'); else if (hintable) guideShow('game.idle'); else guideCard().hidden = true;
      }
      return;
    }
    if (['era', 'lesson', 'puzzle', 'drill'].includes(name)) return;
    let key = name;
    if (name === 'home') {
      const resume = resumable();
      key = resume ? 'home.resume' : state.progress.xp ? 'home' : 'home.first';
    }
    if (GUIDE.lines[key]) guideSay(key);
  }
  function eraGuideKey(e) {
    const info = PG.journeyInfo(state.progress, e.id), champ = e.stages.length - 1;
    if (info.done) return 'era.' + e.id + '.done';
    if (e.stages.every((s, k) => k === champ || info.stages[k])) return 'era.' + e.id + '.champion';
    return 'era.' + e.id + '.' + e.stages[info.next].kind;
  }

  // ------------------------------------------------------------------ navigation
  // Pages float over the blurred room; the home hero shows the room itself; game screens
  // (the HUD) hide the menus and hand the whole screen to the table.
  // Six places, the same on every screen size: Home, Play, Journey, Academy (lessons, puzzles,
  // trainers, practice and progress), Collection and the Club. Profile, Premium, Choco Coins, music
  // and Settings sit on the right of the bar.
  const NAV = [['home', 'home'], ['play', 'play'], ['journey', 'journey'], ['academy', 'learn'], ['collection', 'collection'], ['club', 'users']];
  const navName = (k) => (k === 'academy' ? t('menu.academy') : t('common.nav.' + k));
  const NAV_GO = { academy: 'learn' };
  const SECTION = { learn: 'academy', trainers: 'academy', puzzles: 'academy', training: 'academy', progress: 'academy', dojo: 'academy', openings: 'academy',
    era: 'journey', season: 'collection', store: 'none', profile: 'none', minis: 'play', variants: 'play', variant: 'play', xiangqi: 'play', xqlesson: 'play' };
  const KIND = { home: 'hero', game: 'hud', review: 'hud', lesson: 'hud', puzzle: 'hud', drill: 'hud', mini: 'hud', xiangqi: 'hud', xqlesson: 'hud' };
  const SCREENS = {};
  let current = null;   // the active screen controller
  function renderNav() {
    const secId = SECTION[state.screen] || state.screen;
    const lv = PG.levelFor(state.progress.xp);
    const btn = (k, ic) => '<button data-nav="' + k + '"' + (k === secId ? ' aria-current="page"' : '') + '>' + icon(ic) + '<span>' + navName(k) + '</span></button>';
    $('topnav').innerHTML = '<button class="brand" data-nav="home" aria-label="' + t('common.nav.brand') + '"><img src="' + ART.crestUri() + '" alt=""><span>Chackmate</span></button>' +
      '<nav class="links" aria-label="' + t('common.mainNav') + '">' + NAV.map(([k, ic]) => btn(k, ic)).join('') + '</nav>' +
      '<div class="tools">' + (state.progress.premium ? '' : '<button class="prem-btn" data-nav="store" aria-label="' + t('common.premium') + '">' + icon('crown') + '<span>' + t('common.premium') + '</span></button>') +
      '<button class="round" id="nv-music" aria-pressed="' + !!state.settings.music + '" aria-label="' + t('settings.music') + '" title="' + t('settings.music') + '">' + icon(state.settings.music ? 'music' : 'musicOff') + '</button>' +
      labsBtn('nv-labs') +
      fsBtn() + '<button class="round" id="nv-set" aria-label="' + t('settings.title') + '" title="' + t('settings.title') + '">' + icon('gear') + '</button><span class="sep"></span>' +
      '<button class="mepill" data-nav="profile" aria-label="' + t('common.nav.yourProfile') + '">' + avatarHtml('sm') + '<span class="who"><b>' + esc(myName()) + '</b><small>' + t('common.level', { n: lv.level }) + '</small></span></button>' +
      '<button class="coinpill" id="nv-coins" aria-label="' + esc(coinCount(state.progress.coins)) + '" title="' + esc(t('common.coins')) + '"><i>' + icon('coin') + '</i><span>' + I18N.num(state.progress.coins) + '</span></button></div>';
    $('tabbar').innerHTML = NAV.map(([k, ic]) => btn(k, ic)).join('');
    document.querySelectorAll('#topnav [data-nav], #tabbar [data-nav]').forEach((b) => { b.onclick = () => { AU.unlock(); AU.play('tap'); go(NAV_GO[b.dataset.nav] || b.dataset.nav); }; });
    $('nv-music').onclick = () => { state.settings.music = !state.settings.music; AU.unlock(); applySettings(); save(); renderNav(); };
    $('nv-set').onclick = () => { AU.play('tap'); settingsModal(); };
    $('nv-coins').onclick = () => { AU.play('tap'); go('store', 'coins'); };
    if ($('nv-labs')) $('nv-labs').onclick = () => { AU.play('tap'); labsModal(); };
    fitNav();
  }
  // The menu bar has ten sections whose names change length with the language, so fixed
  // breakpoints cannot keep it on screen: at 1280-1440 px the settings and profile buttons
  // used to fall off the right edge. Tighten it a step at a time until it fits.
  function fitNav() {
    const n = $('topnav'); if (!n) return;
    for (let i = 1; i <= 5; i++) n.classList.remove('fit' + i);
    if (innerWidth <= 900 || !n.offsetWidth) return;
    for (let i = 1; i <= 5 && n.scrollWidth > n.clientWidth + 1; i++) n.classList.add('fit' + i);
  }
  // ---------------------------------------------------------------- addresses
  // Every screen has its own link (router.js): go() writes it, Back and Forward come back
  // through onRoutePop, and a link opened cold goes through openRoute. Play's own menus
  // (Play a Friend, Play the World, Custom Game, an opponent) and Settings are pop-ups with
  // links too: Back closes them. Each screen keeps its own checks when opened from a link
  // (a Premium lesson still says so, the shop still asks a grown-up).
  const RT = ChackmateRouter;
  // Where the player is in each lesson they opened in this visit, by the lesson's link. Kept for
  // the tab (sessionStorage), so a refresh finds it too; never sent anywhere.
  const LESSON_MEMO_KEY = 'chackmate.lessonSteps';
  function lessonMemo(key, val) {
    let all = {};
    try { all = JSON.parse(sessionStorage.getItem(LESSON_MEMO_KEY) || '{}') || {}; } catch (e) { all = lessonMemo.mem || {}; }
    if (val === undefined) return all[key] || null;
    if (val) all[key] = val; else delete all[key];
    lessonMemo.mem = all;
    try { sessionStorage.setItem(LESSON_MEMO_KEY, JSON.stringify(all)); } catch (e) { /* private mode: kept in memory */ }
    return val;
  }
  const ROUTE = { how: 'hash', path: null, ready: false, at: 0, popping: false, skip: null, modal: null, args: {} };
  let routeTable = null;
  function routesNow() {
    if (!routeTable) {
      routeTable = RT.routes({
        lessons: LESSONS.lessons, trainers: TRAINERS.trainers.map((x) => x.id), eras: CAMPAIGN.eras.map((e) => e.id),
        variants: VARIANTS.filter((v) => v.status === 'ready').map((v) => v.id), openings: OPENINGS, minis: MINI.GAMES.map((g) => g.id),
        opponents: OPP.map((o, i) => ({ name: o.name, level: o.level != null ? o.level : i })), cats: CAT_ORDER,
        themes: THEMES.map((x) => x[0]).concat(...PUZZLES.map((p) => p.themes)), settings: SET_SECTIONS.map((x) => x[0]), profile: ['games', 'account'],
      });
    }
    return routeTable;
  }
  // The tab's title names the screen (and what is on it, where that is a name of its own).
  function routeTitle(name, arg) {
    let top = { home: 'home', play: 'play', game: 'play', review: 'play', minis: 'play', mini: 'play', variants: 'play', variant: 'play', xiangqi: 'play', xqlesson: 'play',
      journey: 'journey', era: 'journey', learn: 'learn', lesson: 'learn', trainers: 'trainers', trainer: 'trainers', puzzles: 'puzzles', puzzle: 'puzzles',
      training: 'training', progress: 'training', dojo: 'training', openings: 'training', drill: 'training', collection: 'collection', club: 'club', profile: 'profile' }[name];
    let own = '';
    // a lesson opened from a variation or an era's stage sits under Play or Journey, not Learn
    const la = name === 'lesson' && arg && typeof arg === 'object' ? arg : null;
    if (la && la.variant) top = 'play';
    else if (la && la.journey) top = 'journey';
    else if (la && (la.trainer || la.back === 'trainers')) top = 'trainers';
    try {
      if (la && la.variant) { const v = variantById(la.variant); if (v) own = varName(v); }
      else if (la && la.journey) { const e = eraById(la.journey.era); if (e) own = eraName(e); }
      else if (la && la.id) { const l = LESSONS.lessons.find((x) => x.id === la.id); if (l) own = I18N.text(l.title); }
      else if (name === 'xqlesson') { const v = variantById('xiangqi'); if (v) own = varName(v); }
      else if (name === 'xiangqi') { const v = variantById('xiangqi'); if (v) own = varName(v); }
      else if (name === 'era') { const e = eraById(arg); if (e) own = eraName(e); }
      else if (name === 'variant') { const v = variantById(arg); if (v) own = varName(v); }
      else if (name === 'mini') { const g = MINI.game(arg && arg.id); if (g) own = mg(g, 'title'); }
      else if (name === 'lesson' && typeof arg === 'string') { const l = LESSONS.lessons.find((x) => x.id === arg); if (l) own = I18N.text(l.title); }
      else if (name === 'puzzle' && arg && arg.title) own = arg.title;
      else if (name === 'drill') { const o = OPENINGS.find((x) => x.id === arg); if (o) own = I18N.text(o.name); }
      else if (name === 'store') own = t('common.premium');
      else if (name === 'season') own = t('season.title');
    } catch (e) { own = ''; }
    const parts = [own, top && top !== 'home' ? navName(top) : ''].filter((x, i, a) => x && a.indexOf(x) === i);
    return parts.length ? parts.concat('Chackmate').join(' · ') : 'Chackmate · ' + t('home.tagline');   // home carries the tagline
  }
  function urlWrite(path, opts) {
    opts = opts || {};
    const here = RT.current(window, ROUTE.how);
    const onModal = !!(history.state && history.state.ckm && history.state.modal);
    // A screen that opens straight from another (a redirect, a game starting from a pop-up)
    // takes the place of the step before instead of adding a Back step that leads nowhere.
    const replace = opts.replace || here === path || (ROUTE.backTo && !opts.modal) ||
      (!opts.modal && (!ROUTE.ready || performance.now() - ROUTE.at < 150 || (onModal && !ROUTE.modal)));
    // Each step remembers the link it was opened from, so a Back button can step back to it.
    const from = replace ? (history.state && history.state.ckm ? history.state.from || null : null) : here;
    // Each step is numbered too, so Back and Forward can tell which way they went (onRoutePop).
    const i = (history.state && history.state.ckm && typeof history.state.i === 'number' ? history.state.i : 0) + (replace ? 0 : 1);
    const url = RT.href(window, ROUTE.how, path), st = { ckm: 1, modal: !!opts.modal, from, i };
    try { history[replace ? 'replaceState' : 'pushState'](st, '', url); ROUTE.i = i; }
    catch (e) {
      // a sandboxed frame may refuse history: the part after the # still makes a Back step
      try { if (ROUTE.how === 'hash') { if (replace) location.replace('#' + path); else location.hash = path; } } catch (e2) { /* no address bar here */ }
    }
    ROUTE.path = path;
    if (!opts.modal) ROUTE.at = performance.now();
    if (ROUTE.how === 'path') {
      let c = document.querySelector('link[rel="canonical"]');
      if (!c) { c = document.createElement('link'); c.rel = 'canonical'; document.head.appendChild(c); }
      c.href = location.origin + path;
    }
  }
  function routeWrite(name, arg) {
    const path = routesNow().toPath(name, arg);
    ROUTE.args[path] = { name, arg };
    // a screen drawn again under an open menu (after a sync, say) leaves the menu's link alone
    const again = path === ROUTE.screenPath;
    ROUTE.screenPath = path;
    document.title = routeTitle(name, arg);   // in the language now on show, even under a menu
    // (or under one just closed that is about to step back off its link, or is opened again,
    // as Settings is when the language changes)
    if (again && (ROUTE.modal || (history.state && history.state.ckm && history.state.modal))) return;
    if (ROUTE.popping) { ROUTE.path = RT.current(window, ROUTE.how) || path; return; }
    urlWrite(path);
  }
  // A pop-up with a link of its own. Closing it by hand takes its Back step away again.
  function routedModal(kind, arg, wrap) {
    const path = routesNow().modalPath(kind, arg);
    if (!wrap || !path) return wrap;
    const rec = { kind, wrap, path };
    ROUTE.modal = rec;
    if (!ROUTE.popping) urlWrite(path, { modal: true });
    else ROUTE.path = path;
    wrap.addEventListener('closed', () => {
      if (ROUTE.modal !== rec) return;
      ROUTE.modal = null;
      if (ROUTE.popping) return;
      setTimeout(() => {
        // still on the pop-up's step (nothing opened from it): step back off it, unless a pop-up
        // took its place on that same step (Settings drawn again in a new language)
        if (ROUTE.modal) return;
        if (history.state && history.state.ckm && history.state.modal && RT.current(window, ROUTE.how) === rec.path) { ROUTE.skip = rec.path; history.back(); }
      }, 0);
    });
    return wrap;
  }
  // A pop-up menu's own tabs (Settings' sections) change its link in place.
  function routedModalArg(wrap, arg) {
    const rec = ROUTE.modal;
    if (!rec || rec.wrap !== wrap) return;
    const path = routesNow().modalPath(rec.kind, arg);
    if (!path || path === rec.path) return;
    rec.path = path;
    if (!ROUTE.popping) urlWrite(path, { modal: true, replace: true });
  }
  // A page's own tabs (Collection's shelves, the Opening lab's sides) get a step of their own.
  function routeSync(name, arg) {
    if (state.screen !== name) return;
    state.screenArg = arg;
    routeWrite(name, arg);
  }
  function openRouteModal(md) {
    if (md.kind === 'friend') openFriend();
    else if (md.kind === 'world') openWorld();
    else if (md.kind === 'custom') newGameModal();
    else if (md.kind === 'opponent') opponentModal(md.arg);
    else if (md.kind === 'settings') settingsModal(md.arg);
  }
  // Opens what a link names. `cold`: the page has just loaded on it.
  function openScreen(r) {
    const spec = r.spec || {};
    if (r.name === 'game') {
      if (state.game) backToGame();
      else if (resumable()) resumeSaved();
      else go('play');
      return;
    }
    if (r.name === 'review') { go(state.game && state.game.g.moves.length ? 'game' : 'play'); return; }
    // a Xiangqi game comes back on its own link after a refresh, as a chess game does
    if (r.name === 'xiangqi') {
      if (state.xq) go('xiangqi');
      else if (xqResumable()) resumeXq();
      else go('variant', 'xiangqi');
      return;
    }
    if (r.name === 'era') {
      go('era', r.arg);
      const e = eraById(r.arg);
      if (spec.stage != null && state.screen === 'era' && e && e.stages[spec.stage] && PG.eraOpen(state.progress, e.id)) {
        // the champion waits for the other stages, as on the era's page
        const info = PG.journeyInfo(state.progress, e.id);
        const ready = e.stages.every((st, k) => st.kind === 'champion' || info.stages[k]);
        if (e.stages[spec.stage].kind !== 'champion' || ready || info.stages[spec.stage]) runStage(e, spec.stage);
      }
      return;
    }
    if (r.name === 'puzzle') {
      const d = spec.daily && dailyPuzzle();
      if (spec.daily) { if (d) go('puzzle', { list: [d], daily: true, title: t('learn.dailyPuzzle') }); else go('puzzles'); return; }
      if (spec.mate) { go('puzzle', { mate: spec.mate, title: t(spec.mate === 1 ? 'learn.mateIn1' : 'learn.mateInN', { n: spec.mate }) }); return; }
      if (spec.theme) { go('puzzle', { theme: spec.theme, rated: true, title: themeName(spec.theme) }); return; }
      go('puzzle', { rated: true, title: t('learn.trainerTitle') });
      return;
    }
    if (r.name === 'lesson') {
      // a lesson that is not open yet says why over its own list
      const a = r.arg, home = a && a.trainer || a && a.back === 'trainers' ? 'trainers' : a && a.variant ? 'variant' : 'learn';
      if (go('lesson', a) === false) go(home, home === 'variant' ? a.variant : undefined);
      return;
    }
    if (r.name === 'drill') {
      if (go('drill', r.arg) === false) { const o = OPENINGS.find((x) => x.id === r.arg); go('openings', o ? o.side : 'white'); }
      return;
    }
    if (r.name === 'store' && r.arg === 'coins') { go('store', 'coins'); return; }
    go(r.name, r.arg);
  }
  function openRoute(r, cold) {
    if (!r) { go('home'); return; }
    if (r.action === 'quick') { if (cold) { go('play'); setTimeout(() => quickPlay(), 300); } else quickPlay(); return; }
    if (!r.over || cold) {
      const want = r.modal ? routesNow().toPath(r.name, r.arg) : RT.current(window, ROUTE.how);
      const now = state.screen ? routesNow().toPath(state.screen, state.screenArg) : null;
      if (cold || want !== now) {
        const keep = !cold && ROUTE.args[want];
        if (keep && keep.name === r.name && !['game', 'review', 'era'].includes(r.name)) go(keep.name, keep.arg);
        else openScreen(r);
      }
    }
    if (r.modal) openRouteModal(r.modal);
  }
  function onRoutePop() {
    const path = RT.current(window, ROUTE.how) || '/home';
    if (ROUTE.skip) { const s = ROUTE.skip; ROUTE.skip = null; if (path !== s) { ROUTE.path = path; return; } }
    if (path === ROUTE.path) return;
    ROUTE.popping = true;
    try {
      ROUTE.path = path;
      // Back closes the pop-ups that are open (not the ones waiting on an answer, like a promotion)
      document.querySelectorAll('#modals .modal').forEach((m) => { if (!m.sticky && m.close) m.close(); });
      const r = routesNow().fromPath(path);
      if (!r) { go('home'); return; }
      openRoute(r, false);
    } finally { ROUTE.popping = false; }
  }
  // A step the browser made itself (a "#/screen" link followed or typed) gets its number here.
  function routeStamp() {
    if (history.state || ROUTE.i == null) return;
    try { history.replaceState({ ckm: 1, modal: false, from: ROUTE.path, i: ROUTE.i + 1 }, ''); } catch (e) { /* sandboxed frame */ }
  }
  window.addEventListener('popstate', () => {
    routeStamp();
    const was = ROUTE.i, shown = ROUTE.path, st = history.state;
    ROUTE.i = st && st.ckm && typeof st.i === 'number' ? st.i : null;
    onRoutePop();
    // A step that shows the very page already on screen (a link that opened another page when the
    // game was refreshed on it: a finished game, a review) would make Back look dead: go on past it.
    if (ROUTE.i != null && was != null && Math.abs(ROUTE.i - was) === 1 && !st.modal && !ROUTE.modal && ROUTE.path === shown &&
      RT.current(window, ROUTE.how) === shown) history.go(ROUTE.i - was);
  });
  window.addEventListener('hashchange', () => {
    if (ROUTE.how === 'hash') { routeStamp(); if (history.state && history.state.ckm && typeof history.state.i === 'number') ROUTE.i = history.state.i; onRoutePop(); return; }
    // a "#/screen" link opened on a page with clean links (an installed app's shortcut, an old link)
    const h = location.hash || '';
    if (h.startsWith('#/')) { try { history.replaceState({ ckm: 1, modal: false }, '', h.slice(1) + location.search); } catch (e) { return; } onRoutePop(); }
  });
  // First screen: the link the page was opened on (old app links like /play#daily still work).
  function startRoute() {
    ROUTE.how = RT.mode(window);
    let start = RT.current(window, ROUTE.how);
    const h = location.hash || '';
    const LEGACY = { '#quick': '/play/quick', '#daily': '/puzzles/daily', '#journey': '/journey' };
    if (LEGACY[h]) start = LEGACY[h];
    // A screen after the # opens on any host (the installed app's start and shortcuts use it), and
    // on a server with clean links it becomes one.
    if (ROUTE.how === 'path' && h.startsWith('#/')) start = h.slice(1);
    // A host that sent the game for a clean link it does not promise to keep serving (a static
    // host's fallback page): open what the link names, and write the next ones after the #.
    if (ROUTE.how === 'hash' && !start && routesNow().fromPath(location.pathname) && location.pathname.replace(/\/+$/, '') !== '/play') start = location.pathname;
    const r = start ? routesNow().fromPath(start) : { name: 'home' };
    ROUTE.i = history.state && history.state.ckm && typeof history.state.i === 'number' ? history.state.i : null;
    ROUTE.cold = true;
    try { openRoute(r, true); } finally { ROUTE.cold = false; }
    ROUTE.ready = true;
    if (window.__SHOT) window.__route = { table: routesNow(), state: ROUTE };
  }

  // A screen's own Back button (the arrow at its top left). When the step before this one is
  // the screen Back leads to, it steps back in the history, so the browser's or phone's Back
  // afterwards does not land on the screen just left (a puzzle, a lesson). Otherwise the screen
  // Back leads to takes this step's place.
  function goBack(fn) {
    ROUTE.back = true;
    try { fn(); } finally { ROUTE.back = false; ROUTE.backTo = false; }
  }
  function go(name, arg) {
    if (name === 'improve') name = 'puzzles';
    // go('trainer', id): a round of that skill trainer, played in the lesson player
    if (name === 'trainer') { name = 'lesson'; arg = { trainer: arg }; }
    if (ROUTE.back) {
      ROUTE.back = false;
      const want = routesNow().toPath(name, arg === undefined && name === state.screen ? state.screenArg : arg), hs = history.state;
      if (want && hs && hs.ckm && !hs.modal && hs.from === want && !ROUTE.modal && RT.current(window, ROUTE.how) === ROUTE.path && ROUTE.args[want]) {
        try { history.back(); return; } catch (e) { /* no history here: open it below */ }
      }
      ROUTE.backTo = true;
    }
    // Premium lessons and trainers stay shut whichever link leads there (puzzles, reviews, the rule book, Progress)
    if (name === 'lesson') { const lk = lockedLesson(arg); if (lk) { premiumModal(arg && arg.trainer ? t('learn.tr.usedWhy', { title: lk.title }) : t('learn.lockedLesson', { title: lk.title, n: lk.chapter }), COACH); return false; } }
    // and so do Premium opening lines (the lab's list disables them; a link or Back reaches them too)
    if (name === 'drill') { const o = OPENINGS.find((x) => x.id === arg); if (o && locked(o)) { premiumModal(t('collection.get.premium'), COACH); return false; } }
    if (arg === undefined && name === state.screen) {
      // A refresh of the screen on show (after a sync, say). Game screens keep their state.
      if (KIND[name] === 'hud') { renderNav(); return; }
      arg = state.screenArg;
    }
    if (peeking) endPeek(true);
    if (current && current.leave) current.leave();
    AU.hush();
    guideIdle(null);
    view.setArrows([]);
    setHooks({});
    preview = null; lookOverride = null; applyLook();
    state.screen = name; state.screenArg = arg;
    const kind = KIND[name] || 'page';
    document.body.classList.toggle('paged', kind === 'page');
    document.body.classList.toggle('ingame', kind === 'hud');
    document.body.classList.toggle('heroic', kind === 'hero');
    view.setPaused(kind === 'page');
    renderNav();
    current = SCREENS[name](arg) || {};
    guideScreen(name);
    applyInsets();
    if (guideSt.dodge) guideSt.dodge();
    const scr = $('screens').querySelector('.screen');
    if (scr) scr.classList.add('enter');
    routeWrite(state.screen, state.screenArg);
  }
  function mount(html) {
    // Academy's pages share one row of section tabs under their head.
    const ac = ACADEMY_OF[state.screen];
    if (ac && html.indexOf('class="subnav"') < 0 && /<div class="page-in[^"]*">/.test(html)) html = html.replace(/<div class="page-in[^"]*">/, (m) => m + academyNav(ac));
    $('screens').innerHTML = '<div class="screen">' + html + '</div>';
  }
  // Tell the camera which parts of the screen the menus cover, so the board is framed in
  // the space that is left.
  function applyInsets() {
    if (peeking) { view.setInsets(peekInsets(peeking.it)); return; }   // an item on the table: a turned phone or a resized window
    const kind = KIND[state.screen] || 'page';
    const W = innerWidth, H = innerHeight;
    const ins = { top: 0, right: 0, bottom: 0, left: 0 };
    const rect = (sel) => { const el = document.querySelector('#screens ' + sel); return el && el.offsetParent !== null ? el.getBoundingClientRect() : null; };
    if (kind === 'hero') { const m = document.querySelector('#screens .motto'); ins.top = m ? m.getBoundingClientRect().bottom - 4 : $('topnav').getBoundingClientRect().bottom; }
    else if (kind === 'hud') {
      const side = rect('.rulebook') || rect('.side') || rect('.lesson');   // the rule book stands over the side panel, taller on iPads
      // The button bar shares the width left of the side panel: where its words do not fit
      // (about 1024-1200 px) it shows icons only, as on phones, instead of hiding Draw and
      // Resign past its edge.
      const abar = document.querySelector('#screens .actionbar');
      if (abar) {
        abar.classList.remove('tight');
        if (abar.scrollWidth > abar.clientWidth + 1) abar.classList.add('tight');
      }
      const bar = rect('.actionbar');
      const sheet = side && side.top > H * 0.4 && side.width > W * 0.6;   // phone: a sheet along the bottom
      let top = 0;
      document.querySelectorAll('#screens .hud-top > *, #screens .player-card').forEach((el) => {
        // with the sheet the status chip sits just above it, in the bottom room (on short phones it
        // used to count as a top bar and shrink the board to its least size)
        if (sheet && el.classList.contains('status-chip')) return;
        const r = el.getBoundingClientRect();
        if (r.width && r.bottom < H * 0.5 && (sheet || r.left < W * 0.5)) top = Math.max(top, r.bottom);
      });
      ins.top = top + 8;
      // Rooky's face: bottom right of the table, clear of the side panel (above the sheet on phones)
      const gd = $('guide'), gdOn = gd && !gd.hidden && !gd.classList.contains('off');
      document.body.style.setProperty('--sheet-top', (sheet ? H - side.top + 8 : 0) + 'px');
      document.body.style.setProperty('--gd-right', (side && !sheet ? W - side.left + 14 : 16) + 'px');
      document.body.style.setProperty('--gd-right-ph', (side && !sheet ? Math.min(W - side.left + 10, W - 58) : 10) + 'px');
      // where the button bar runs on under his spot (laptops and iPads about 1024-1200 px wide), he
      // sits just above it instead of on Draw, Resign or Play from here
      const phoneUi = matchMedia('(max-width: 900px), (max-height: 500px) and (orientation: landscape) and (pointer: coarse)').matches;
      const faceL = W - (side && !sheet ? W - side.left + (phoneUi ? 10 : 14) : phoneUi ? 10 : 16) - (phoneUi ? 46 : 58);
      const lift = bar && !sheet && bar.right > faceL - 6;
      document.body.style.setProperty('--gd-bottom', lift ? (H - bar.top + 10) + 'px' : '');
      // beside the bar his bubble would open over its last buttons (Resign, then its Sure?): it opens above him
      if (gd) gd.classList.toggle('up', !!(bar && !sheet && !lift && bar.right > faceL - 400));
      if (sheet) ins.bottom = H - side.top + 8 + (gdOn ? 64 : 0);
      else {
        if (side) ins.right = W - side.left + 12;
        ins.bottom = bar ? H - bar.top + 10 : 16;
        const eb = rect('.evalbar');
        ins.left = eb ? eb.right + 10 : 10;
        // the zoom pill: top left, under the top bar and right of the eval bar, the board kept clear of it
        const zc = $('zoomctl');
        if (zc && !zc.hidden) {
          document.body.style.setProperty('--zoom-top', Math.round(top + 10) + 'px');
          if (eb) document.body.style.setProperty('--zoom-left', Math.round(eb.right + 8) + 'px');
          else document.body.style.removeProperty('--zoom-left');   // the CSS edge, clear of a notch
          const zl = zc.getBoundingClientRect().left;
          ins.left = Math.max(ins.left, zl + (zc.offsetWidth || 48) + 8);
        }
      }
    }
    view.setInsets(ins, kind !== 'hud');
  }
  window.addEventListener('resize', () => { fitNav(); applyInsets(); });

  function avatarHtml(cls, avatarId, frameId) {
    const a = (avatarId && PG.item(avatarId)) || PG.equipped(state.progress, 'avatar') || PG.item(CATALOG.defaults.avatar);
    const f = (frameId && PG.item(frameId)) || (avatarId ? null : PG.equipped(state.progress, 'frame')) || PG.item(CATALOG.defaults.frame);
    const ring = !!(f && f.data.ring !== 'transparent');
    // the frame is the 3D gold bezel picture where the build has it, else the flat gradient ring
    const img = ring && ART.frameUri(f.id);
    const bezel = img ? '<img class="frame3d" src="' + img + '" alt="">' : '';
    return '<div class="avatar ' + (cls || '') + (ring && !img ? ' ringed" style="--ring:' + f.data.ring : '') + (img ? ' framed' : '') + '"><img src="' + medal(a.data.art, a.data.from, a.data.to, { ring: !ring }) + '" alt="">' + bezel + '</div>';
  }

  // The three seats at a game, one after the other: the player's, the Room view (low across the board, the place
  // standing above it) and from the top. The button names the one that comes next.
  const VIEWS = ['player', 'room', 'top'], VIEW_WORD = { player: 'play.btn.playerView', room: 'play.btn.roomView', top: 'play.btn.topView' };
  const nextView = () => VIEWS[(VIEWS.indexOf(state.settings.view) + 1) % VIEWS.length];

  // A calm table behind the menus: the start position, slowly circling.
  function idleBoard() {
    const pos = new E.Pos(); pos.load(E.START_FEN);
    view.setBoard(piecesOf(pos), null);
    view.setHighlights({});
    view.setClock(null);
    view.setAttract(true);
  }

  // "Try it on the table": the menus step aside and the room shows the item for real.
  // A set is seen from just above its own back rank, a board from a little closer than in
  // play, and the rest (clocks, effects, sounds) from the player's seat, a step nearer.
  const PEEK_FOCUS = {
    pieces: { pitch: 0.62, zoom: 0.6, lookY: 0.45, lookZ: 1.4 },
    piecesTall: { pitch: 0.62, zoom: 0.7, lookY: 0.45, lookZ: 1.2 },   // a phone held upright: all eight files still fit
    board: { pitch: 0.95, zoom: 0.72, lookZ: 0.6 },
    move: { pitch: 0.7, zoom: 0.62, lookY: 0.3, lookZ: 0.2 },   // capture effects and trails, close to the move
    clock: { pitch: 0.78, zoom: 1.08, lookY: 0.3, lookZ: 0.9 },   // pulled back, so the chess clock beside the board is in view
    other: { zoom: 0.8 },
  };
  // What the bars cover while an item is on the table. A room on a wide window is framed as Home frames
  // it, the table small and low, or the board would hide the very room that is being tried.
  const roomWide = (it) => it.category === 'room' && innerWidth / innerHeight >= 0.8;
  function peekInsets(it) {
    const top = $('topnav').getBoundingClientRect().bottom, bottom = 110, side = 0.15 * innerWidth;
    return roomWide(it) ? { top: top + 0.4 * (innerHeight - top - bottom), bottom, left: side, right: side } : { top, bottom };
  }
  // Capture effects and trails only show on a move, so the preview plays them again and again.
  // A capture effect is shown on each level of capture in turn (a pawn, then a knight, then the
  // queen), so its 1, 2 and 4 second scenes can all be seen; a trail on the queen, a rook and a
  // pawn, its three strengths. The next round starts a second after the last one ends.
  // The picture of a capture, a win or a trail on its card: the effect itself at its best moment, filmed in the game
  // (tools/fx/cards.js). One pack for each of the three, asked for when the first of its cards is drawn; the drawing
  // stands there until it arrives, and where it cannot be had.
  const fxPics = {}, fxPacks = {};
  const fxDrawn = (it) => ART.fxUri(it.category === 'trail' ? (it.data ? 'trail:' + (it.data.style || 'dust') : 'none') : (it.data.art || it.data.kind), it.data ? it.data.colors : []);
  function fxPack(family) {
    return fxPacks[family] || (fxPacks[family] = window.fetch(ChackmateRouter.asset(window, 'meshes/fxcards-' + family + '.wasm')).then((r) => (r.ok && !/html/.test(r.headers.get('content-type') || '') ? r.arrayBuffer() : Promise.reject(new Error(r.status)))).then((b) => {
      const n = new DataView(b).getUint32(0, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
      for (const id of Object.keys(list)) fxPics[id] = URL.createObjectURL(new Blob([new Uint8Array(b, 4 + n + list[id][0], list[id][1])], { type: 'image/webp' }));
      for (const el of document.querySelectorAll('img[data-fx]')) if (fxPics[el.dataset.fx]) { el.src = fxPics[el.dataset.fx]; el.classList.add('film'); }
    }).catch(() => { setTimeout(() => { fxPacks[family] = null; }, 20000); }));
  }
  const fxImg = (it, cls) => {
    const pic = fxPics[it.id], none = !it.data || !it.data.colors || !it.data.colors.length;
    if (!pic && !none) fxPack(it.category);
    return '<img class="' + cls + (pic ? ' film' : '') + '" src="' + (pic || fxDrawn(it)) + '"' + (none ? '' : ' data-fx="' + it.id + '"') + ' alt="">';
  };
  function peekDemo(it) {
    const capture = it.category === 'capture';
    const rounds = capture ? [['e4', 'd5', 1, -1], ['f3', 'e5', 2, -2], ['h2', 'e5', 3, -5]] : [['d1', 'h5', 5], ['a1', 'a6', 4], ['e2', 'e4', 1]];
    const live = () => peeking && peeking.it === it;
    let n = 0;
    const play = () => {
      if (!live()) return;
      const [from, to, piece, prey] = rounds[n++ % rounds.length];
      const start = [[sqIndex('e1'), 6], [sqIndex('e8'), -6], [sqIndex(from), piece]], set = performance.now();
      if (prey) start.push([sqIndex(to), prey]);
      view.setBoard(start, null);
      // (the first time, the effect is made ready first, so that it runs smoothly)
      (capture ? view.fxReady(n > 1 ? 1 : 2500) : Promise.resolve()).then(() => live() && peeking.timers.push(setTimeout(() => {
        if (!live()) return;
        view.animateMove({ from: sqIndex(from), to: sqIndex(to), capturedSq: prey ? sqIndex(to) : -1, mover: piece },
          () => { if (!live()) return; peeking.timers.push(setTimeout(play, 1000)); },
          { skipHint: false, elements: !!(it.category === 'capture' && it.data && it.data.strike) });
      }, Math.max(0, 450 - (performance.now() - set)))));
    };
    play();
    peeking.demo = true;
  }
  // A victory effect is shown on a won game's last moment: the beaten king's fall, the
  // winners' jumps and, for an effect with its own storm, the storm.
  function peekWin(it) {
    const live = () => peeking && peeking.it === it, storm = !!(it.data && it.data.storm);
    const play = () => {
      if (!live()) return;
      // a real checkmate: Qa2-a8 mates the king on h8 (the white king on g6 takes g7 and h7)
      const sq = sqIndex;
      view.setHighlights({});
      view.setBoard([[sq('g6'), 6], [sq('a2'), 5], [sq('f2'), 1], [sq('g2'), 1], [sq('h8'), -6], [sq('b7'), -1], [sq('c7'), -1], [sq('d5'), -2]], null);
      const set = performance.now();
      (storm ? view.fxReady(2500) : Promise.resolve()).then(() => live() && peeking.timers.push(setTimeout(() => {
        if (!live()) return;
        view.animateMove({ from: sq('a2'), to: sq('a8'), capturedSq: -1, mover: 5 }, () => {
          if (!live()) return;
          view.setHighlights({ lastFrom: sq('a2'), lastTo: sq('a8'), check: sq('h8') });
          peeking.timers.push(setTimeout(() => { if (live()) view.celebrate('win', sq('h8'), null, sq('g6'), { storm }); }, 450));
          peeking.timers.push(setTimeout(play, storm ? 14000 : 6000));
        }, { skipHint: false });
      }, Math.max(0, 500 - (performance.now() - set)))));
    };
    play();
    peeking.demo = true;
  }
  let peeking = null;
  // list: the items to step through with the bar's arrows (the arrow keys and a swipe on the bar do the
  // same), so a child can watch one animation after another without leaving the table. By default,
  // everything in the item's category.
  function peek(it, list, stepped) {
    if (peeking) endPeek(true);   // one item on the table at a time
    list = list && list.includes(it) ? list.filter((x) => x.category === it.category) : CATALOG.items.filter((x) => x.category === it.category);
    peeking = { it, list, timers: [] };
    preview = it; applyLook();
    document.body.classList.add('peeking');
    view.setPaused(false);
    view.setInsets(peekInsets(it), true);
    // full resolution while the item is on show, and a camera that starts close to it
    view.setFullDetail(true);
    if (it.category === 'room') { view.setAttract(true); view.setFocus({ zoom: roomWide(it) ? 1 : 0.8 }); }
    else {
      const moving = it.category === 'capture' || it.category === 'trail';
      view.setAttract(false); view.setView('white', 'player');
      view.setFocus((it.category === 'pieces' && innerWidth / innerHeight < 0.8 && PEEK_FOCUS.piecesTall) || PEEK_FOCUS[moving ? 'move' : it.category] || PEEK_FOCUS.other);
    }
    if (it.category === 'capture' || it.category === 'trail') peekDemo(it);
    if (it.category === 'victory') peekWin(it);
    // a set or board on show is heard too: a knight set down, in its own material
    if (it.category === 'pieces' || it.category === 'board') AU.play('move', { mover: 2 });
    // Clocks, pictures and frames are not on the table, so they show on a player card above the bar,
    // the way they look in a game; a clock counts down there and on the chess clock by the board.
    if (['clock', 'avatar', 'frame'].includes(it.category)) peekCard(it);
    const un = PG.isUnlocked(state.progress, it), on = PG.equipped(state.progress, it.category).id === it.id;
    const bar = document.createElement('div');
    bar.className = 'peekbar glass' + (stepped ? ' still' : '');
    const many = list.length > 1, at = list.indexOf(it);
    bar.innerHTML = (many ? '<button class="round sm pk-nav" id="pk-prev" aria-label="' + esc(t('collection.prevItem')) + '">' + icon('prev') + '</button>' : '') +
      '<div class="pk-name"><small>' + t(un ? 'collection.trying' : 'collection.preview') + (many ? ' · ' + t('collection.count', { n: at + 1, of: list.length }) : '') + '</small><b>' + esc(it.name) + '</b></div>' +
      (many ? '<button class="round sm pk-nav" id="pk-next" aria-label="' + esc(t('collection.nextItem')) + '">' + icon('next') + '</button>' : '') +
      (un ? (on ? '<span class="pill gold">' + icon('check') + ' ' + t('collection.equipped') + '</span>' : '<button class="btn primary small" id="pk-eq">' + t('collection.equip') + '</button>') : '<span class="pill lock">' + icon('lock') + ' ' + esc(unlockText(it)) + '</span>') +
      '';
    document.body.appendChild(bar);
    peeking.bar = bar;
    // Back sits top left, where every other screen keeps it
    const back = document.createElement('button');
    back.className = 'backbtn pk-back'; back.id = 'pk-back';
    back.innerHTML = icon('back') + '<span>' + t('common.back') + '</span>';
    document.body.appendChild(back);
    peeking.back = back;
    back.onclick = () => endPeek();
    if (many) {
      bar.querySelector('#pk-prev').onclick = () => peekStep(-1);
      bar.querySelector('#pk-next').onclick = () => peekStep(1);
      // a sideways swipe on the bar (not on the board, where a drag turns the camera)
      let sw = null;
      bar.addEventListener('pointerdown', (e) => { sw = e.target.closest('button') ? null : { x: e.clientX, y: e.clientY }; });
      bar.addEventListener('pointerup', (e) => {
        if (!sw) return;
        const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) peekStep((dx < 0 ? 1 : -1) * (document.documentElement.dir === 'rtl' ? -1 : 1));
        sw = null;
      });
      bar.addEventListener('pointercancel', () => { sw = null; });
    }
    const eq = bar.querySelector('#pk-eq');
    // endPeek redraws the screen before the item is equipped, so redraw it again once it is
    if (eq) eq.onclick = () => { endPeek(); const redraw = current && current.refresh; equipItem(it, redraw); if (redraw) redraw(); };
  }
  function peekCard(it) {
    const P = state.progress, card = document.createElement('div');
    const avatar = it.category === 'avatar' ? it.id : PG.equipped(P, 'avatar').id;
    const frame = it.category === 'frame' ? it.id : PG.equipped(P, 'frame').id;
    const isClock = it.category === 'clock';
    card.className = 'peekcard glass' + (isClock ? ' timed' : '');
    card.innerHTML = '<div class="pp">' + avatarHtml(isClock ? 'sm' : 'lg', avatar, frame) + '</div><div class="who"><div class="name">' + esc(t('common.you')) + '</div><div class="sub">' + esc(t('common.level', { n: PG.levelFor(P.xp).level })) + '</div></div>' +
      (isClock ? '<div class="clock running skin-' + esc(it.data.css) + '" id="pk-clock">5:00</div><div class="clock skin-' + esc(it.data.css) + '">5:00</div>' : '');
    document.body.appendChild(card);
    peeking.card = card;
    if (!isClock) return;
    let ms = 300000;
    const tick = () => {
      const el = card.querySelector('#pk-clock');
      el.textContent = Math.floor(ms / 60000) + ':' + String(Math.floor(ms / 1000) % 60).padStart(2, '0');
      view.setClock({ whiteMs: ms, blackMs: 300000, active: 'w', running: true }, it.data);
      ms = ms > 1000 ? ms - 1000 : 300000;
    };
    tick();
    peeking.timers.push(setInterval(tick, 1000));
  }
  function peekStep(dir) {
    if (!peeking || peeking.list.length < 2) return;
    const list = peeking.list, at = list.indexOf(peeking.it);
    AU.play('tap');
    peek(list[(at + dir + list.length) % list.length], list, true);
  }
  function endPeek(silent) {
    if (!peeking) return;
    peeking.timers.forEach((t) => { clearTimeout(t); clearInterval(t); });
    if (view.calm) view.calm();
    peeking.bar.remove();
    if (peeking.back) peeking.back.remove();
    if (peeking.card) { peeking.card.remove(); view.setClock(null); }
    const demo = peeking.demo;
    peeking = null;
    if (demo) idleBoard();
    document.body.classList.remove('peeking');
    view.setFullDetail(false);
    preview = null; applyLook();
    if (silent) return;
    view.setAttract(true);
    view.setPaused((KIND[state.screen] || 'page') === 'page');
    applyInsets();
    if (current && current.refresh) current.refresh();
    renderNav();
  }

  // ---------------------------------------------------------------- home
  // The next lesson on the path. After the placement test the path starts at the chapter it chose:
  // the first open lesson from there on, else the nearest open chapter before it. Earlier chapters
  // stay open to anyone who wants them.
  function nextLesson() {
    const todo = LESSONS.lessons.filter((l) => !state.progress.lessons[l.id] && lessonOpen(l));
    const from = state.progress.placement ? state.progress.placement.chapter : 1;
    return todo.find((l) => l.chapter >= from) || todo.filter((l) => l.chapter < from).sort((a, b) => b.chapter - a.chapter)[0] || null;
  }
  // The Learn lesson or trainer behind a go('lesson', arg) that this player can't open yet (null when it is open).
  // Era stages, variations and the placement test are not Learn lessons and are gated where they start.
  function lockedLesson(arg) {
    if (!arg || state.progress.premium) return null;
    if (typeof arg === 'object' && arg.trainer) { const tr = trainerById(arg.trainer), l = tr && trainerLesson(tr); return tr && trainerLocked(tr) ? { title: I18N.text(tr.name), chapter: l.chapter } : null; }
    if (typeof arg === 'object' && (arg.journey || arg.variant || arg.placement)) return null;
    const id = typeof arg === 'string' ? arg : arg.id, l = id && LESSONS.lessons.find((x) => x.id === id);
    return l && !lessonOpen(l) ? { title: I18N.text(l.title), chapter: l.chapter } : null;
  }
  const lessonOpen = (l) => LESSONS.chapters.find((c) => c.n === l.chapter).access === 'free' || state.progress.premium;
  function dailyPuzzle() {
    if (!PUZZLES.length) return null;
    const d = PG.today();
    let h = 0; for (const c of d) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    const pool = PUZZLES.filter((p) => p.rating <= 1600);
    return (pool.length ? pool : PUZZLES)[h % (pool.length || PUZZLES.length)];
  }
  const dailyDone = () => state.progress.daily.date === PG.today() && state.progress.daily.done;
  const nextEra = () => CAMPAIGN.eras.find((e) => !PG.journeyInfo(state.progress, e.id).done) || null;
  function wireLinks() {
    document.querySelectorAll('#screens [data-nav]').forEach((b) => {
      const back = b.classList.contains('back') || b.classList.contains('backlink');
      b.onclick = () => { AU.unlock(); AU.play('tap'); if (back) goBack(() => go(b.dataset.nav)); else go(b.dataset.nav); };
    });
    const ms = $('a-missions'); if (ms) ms.onclick = () => { AU.play('tap'); missionsModal(); };
    const ss = $('a-season'); if (ss) ss.onclick = () => { AU.play('tap'); go('season'); };
    const cs = $('a-coins'); if (cs) cs.onclick = () => { AU.play('tap'); go('store', 'coins'); };
  }
  SCREENS.home = function () {
    idleBoard();
    const P = state.progress;
    const resume = resumable(), live = resume && resume.live;
    const nl = nextLesson();
    const daily = dailyPuzzle();
    const ne = nextEra();
    const lv = PG.levelFor(P.xp);
    const lessonsDone = LESSONS.lessons.filter((l) => P.lessons[l.id]).length;
    const owned = CATALOG.items.filter((i) => PG.isUnlocked(P, i)).length;
    const named = state.settings.name && state.settings.name !== 'You';
    // The big card picks up what was left: a game on the board first, else the next lesson.
    const cont = resume
      ? acard({ id: 'h-cont', cls: 'tall g-cont', pic: uiPic('quick'), badge: t('menu.lastActivity'), title: t('home.resume'), line: resume.n === 0 ? t('home.resumeNone') : resume.n === 1 ? t('home.resumeOne') : t('home.resumeText', { n: resume.n }), cta: t('menu.continue') + ' ' + icon('arrow'), noGo: true })
      : acard({ id: 'h-cont', cls: 'tall g-cont', pic: uiPic('academy'), badge: nl ? t('menu.nextLesson') : '', title: t('menu.continueAcademy'), line: nl ? I18N.text(nl.title) : t('home.learnDone'), cta: t('menu.continue') + ' ' + icon('arrow'), noGo: true });
    mount('<section class="hero home2" aria-label="' + t('common.nav.home') + '">' +
      '<div class="top"><div class="brandblock"><img class="crest" src="' + ART.crestUri() + '" alt="">' +
      '<h1 class="wordmark">Chackmate</h1><p class="tagline">' + t('home.tagline') + '</p>' +
      '<p class="welcome">' + (named ? t('menu.welcomeBack', { name: '<em>' + esc(myName()) + '</em>' }) : t('menu.welcome')) + '</p></div>' +
      '<button class="rankcard" id="h-rank"><span class="head">' + rankEmblem(lv, 240, 240, 'rk-emb') + '<span><span class="lvl">' + t('common.level', { n: lv.level }) + '</span><span class="name block">' + esc(levelTitle(lv)) + '</span><span class="what">' + t('menu.rank') + '</span></span>' +
      '<span class="xp"><span>' + t('menu.xpOf', { n: I18N.num(lv.into), of: I18N.num(lv.need) }) + '</span><span class="mbar"><i style="width:' + Math.round(lv.into / Math.max(1, lv.need) * 100) + '%"></i></span></span></span>' + nextPrizeHtml('rk-next') +
      '<span class="stats"><span>' + icon('flame') + '<span><b>' + I18N.num(P.streak.count) + '</b><small>' + t('menu.streak') + '</small></span></span>' +
      '<span>' + icon('puzzle') + '<span><b>' + I18N.num(P.stats.puzzles.rating) + '</b><small>' + t('menu.rating') + '</small></span></span>' +
      '<span>' + icon('book') + '<span><b>' + I18N.num(lessonsDone) + ' / ' + I18N.num(LESSONS.lessons.length) + '</b><small>' + t('menu.lessons') + '</small></span></span>' +
      '<span>' + icon('collection') + '<span><b>' + I18N.num(owned) + ' / ' + I18N.num(CATALOG.items.length) + '</b><small>' + t('menu.items') + '</small></span></span></span></button></div>' +
      '<div class="grid">' + cont +
      acard({ id: 'h-quick', cls: 'g-quick', pic: uiPic('quick'), title: t('home.quick'), line: t('menu.quickLine') }) +
      acard({ id: 'h-journey', cls: 'g-journey', pic: uiPic('journey'), title: t('common.nav.journey'), line: ne ? t('menu.nextStop', { era: eraName(ne) }) : t('home.journeyDone') }) +
      acard({ id: 'h-daily', cls: 'stack g-daily', pic: uiPic('puzzle'), title: t('home.daily'), line: !daily ? t('home.dailyNone') : dailyDone() ? t('menu.dailyDone') : t('menu.dailyLine') }) +
      acard({ id: 'h-friend', cls: 'stack g-friend', pic: uiPic('friend2'), badge: onlineSoon() ? t('play.var.soon') : '', title: t('play.friend'), line: t('menu.friendLine') }) +
      acard({ id: 'h-minis', cls: 'stack g-minis', pic: uiPic('minis'), title: t('home.minis'), line: t('menu.minisLine') }) +
      '</div><div class="foot">' + missionsStrip() + seasonStrip() + '</div>' +
      '</section>');
    hydrate();
    wireLinks();
    $('h-cont').onclick = () => { AU.unlock(); AU.play('tap'); if (live) backToGame(); else if (resume) resumeSaved(); else if (nl) go('lesson', nl.id); else go('learn'); };
    $('h-rank').onclick = () => { AU.play('tap'); go('profile'); };
    $('h-quick').onclick = () => { AU.unlock(); AU.play('tap'); quickPlay(); };
    $('h-journey').onclick = () => { AU.unlock(); AU.play('tap'); if (ne && PG.eraOpen(P, ne.id)) go('era', ne.id); else go('journey'); };
    $('h-daily').onclick = () => { AU.unlock(); AU.play('tap'); const d = dailyPuzzle(); if (d) go('puzzle', { list: [d], daily: true, title: t('learn.dailyPuzzle') }); else go('puzzles'); };
    $('h-friend').onclick = () => { AU.unlock(); AU.play('tap'); openFriend(); };
    $('h-minis').onclick = () => { AU.unlock(); AU.play('tap'); go('minis'); };
    // The first steps, one at a time: light or dark, then the placement offer.
    const offer = () => { if (!P.placement && !P.xp && !P.seen.placementOffer && state.screen === 'home' && !document.querySelector('.modal')) placementOffer('home'); };
    if (!state.settings.schemeAsked) setTimeout(() => { if (state.screen === 'home' && !document.querySelector('.modal') && !state.settings.schemeAsked) schemeAsk(() => setTimeout(offer, window.__SHOT ? 0 : 500)); }, window.__SHOT ? 0 : 1100);
    else if (!P.placement && !P.xp && !P.seen.placementOffer) setTimeout(offer, window.__SHOT ? 0 : 1600);
    return { leave() { view.setAttract(false); } };
  };

  // A new player is asked once, after Rooky's welcome: take the short placement test, or skip it.
  // Learn offers it again at any time.
  function placementOffer(from) {
    const P = state.progress;
    P.seen.placementOffer = true; save();
    const retake = !!P.placement;
    const m = modal('<div class="result-hero">' + faceImg(COACH) + '<span class="result-badge">' + t('learn.place.badge', { n: PLACEMENT.questions.length, min: PLACEMENT.minutes }) + '</span>' +
      '<h2 class="result-title">' + t(retake ? 'learn.place.retake' : 'learn.place.before') + '</h2>' +
      '<p class="sub">' + esc(t('guide.placement.offer')) + '</p>' +
      '<div class="offer-tools"><button class="round sm" id="po-again" aria-label="' + t('common.guide.again') + '" title="' + t('common.guide.again') + '">' + icon('replay') + '</button><button class="round sm" id="po-voice" data-voice="' + esc(COACH.name) + '"></button></div></div>' +
      '<div class="row"><button class="btn" data-close>' + t(retake ? 'common.notNow' : 'learn.place.skip') + '</button><button class="btn primary" id="po-go" autofocus>' + t('learn.place.go') + '</button></div>', { onClose() {
        // Skip (or a tap beside the card) must not have the question said again by the first-tap
        // catch-up, and Rooky's card goes back to the screen's own line
        AU.hush(); guideSt.pending = null;
        if (!going && state.screen === from && (from === 'home' || from === 'learn')) guideScreen(from);
      } });
    let going = false;
    const voice = m.querySelector('#po-voice');
    voiceIcon(voice, COACH.name);
    voice.onclick = () => { AU.unlock(); setVoice(!state.settings.narration, true); if (state.settings.narration) guideSay('placement.offer', { force: true }); };
    m.querySelector('#po-again').onclick = () => { AU.unlock(); if (!state.settings.narration) setVoice(true, true); guideSay('placement.offer', { force: true }); };
    m.querySelector('#po-go').onclick = () => { AU.unlock(); AU.play('tap'); guideSt.pending = null; going = true; m.close(); go('lesson', { placement: true, from }); };
    guideSay('placement.offer', { force: true });
  }

  // ---------------------------------------------------------------- choco coins
  // Coins are earned by playing and spent on looks. They are never sold, so spending them needs no
  // parent gate; every real-money step stays in the gated part of the store.
  const coinCount = (n) => I18N.num(n) + ' ' + t(n === 1 ? 'common.coin' : 'common.coins');
  const coinsPill = () => '<span class="pill gold coins" title="' + t('home.coins.pillTip', { coins: t('common.coins') }) + '">' + icon('coin') + '<b>' + I18N.num(state.progress.coins) + '</b> ' + t('common.coins') + '</span>';
  // Level items the player can buy now or soon, nearest first.
  function coinShelf() {
    const P = state.progress;
    return CATALOG.items.filter((i) => PG.coinPrice(i) !== null && !PG.isUnlocked(P, i))
      .sort((a, b) => a.unlock.level - b.unlock.level || PG.coinPrice(a) - PG.coinPrice(b));
  }

  // Ask once before spending; returns true when bought.
  function buyWithCoins(it, after) {
    const P = state.progress, o = PG.coinOffer(P, it);
    if (o.reason === 'owned') { if (after) after(); return; }   // a card drawn before it became yours (a level up, the other tab)
    if (!o.ok) { toast(o.reason === 'short' ? t('store.coin.short', { n: coinCount(o.short) }) : o.reason === 'too-far' ? t('store.coin.far', { reach: PG.COIN_REACH, level: it.unlock.level }) : t('store.coin.never'), 'bad'); return; }
    const m = modal('<div class="eyebrow">' + t('common.coins') + '</div><h2>' + t('store.coin.ask', { name: esc(it.name) }) + '</h2><p class="sub">' + t('store.coin.costs', { price: coinCount(o.price), have: coinCount(P.coins) }) + '</p>' +
      '<div class="row"><button class="btn" data-close>' + t('common.notNow') + '</button><button class="btn gold" id="cb-ok">' + icon('coin') + ' ' + t('store.coin.buyFor', { n: I18N.num(o.price) }) + '</button></div>');
    m.querySelector('#cb-ok').onclick = () => {
      m.close();
      // another tab may have spent coins since this one last heard: take its save first, then the live progress
      if (readRev() > rev) adopt(true);
      if (!PG.buyWithCoins(state.progress, it)) { const o2 = PG.coinOffer(state.progress, it); if (o2.reason === 'short') toast(t('store.coin.short', { n: coinCount(o2.short) }), 'bad'); return; }
      AU.play('achievement');
      toast('<i>★</i><div><small>' + t('store.coin.yours') + '</small><b>' + esc(it.name) + '</b></div>', 'ach');
      save(); renderNav();
      if (after) after();
    };
  }
  function coinShopHtml() {
    const P = state.progress, shelf = coinShelf();
    const reach = shelf.filter((i) => PG.coinOffer(P, i).reason !== 'too-far');
    const later = shelf.find((i) => PG.coinOffer(P, i).reason === 'too-far');
    const lv = PG.levelFor(P.xp).level;
    return '<p class="sub">' + t('store.coin.how', { coins: t('common.coins'), reach: PG.COIN_REACH }) + '</p>' +
      (reach.length ? '<div class="items">' + reach.map((it) => {
        const o = PG.coinOffer(P, it);
        return '<div class="item locked" data-item="' + it.id + '"><button class="sw" aria-label="' + esc(it.name) + '"' + tintStyle(it) + '>' + itemArt(it) + '</button><span class="rar ' + it.rarity + '">' + rarity(it) + '</span>' +
          '<div class="ib"><b>' + esc(it.name) + '</b><span class="d">' + esc(catName(it.category)) + ' · ' + t('store.coin.levelReward', { n: it.unlock.level }) + '</span><span class="st">' +
          '<button class="btn small ' + (o.ok ? 'gold' : '') + '" data-coinbuy="' + it.id + '"' + (o.ok ? '' : ' aria-disabled="true"') + '>' + icon('coin') + ' ' + I18N.num(o.price) + '</button>' +
          (o.ok ? '' : '<span class="lk">' + t('store.coin.more', { n: I18N.num(o.short) }) + '</span>') + '</span></div></div>';
      }).join('') + '</div>' : '<p class="muted">' + (later ? t('store.coin.later', { name: esc(later.name), at: Math.max(1, later.unlock.level - PG.COIN_REACH), lv }) : t('store.coin.all')) + '</p>');
  }
  function wireCoinShop(root, after) {
    root.querySelectorAll('.item').forEach((el) => {
      el.onclick = (e) => {
        const it = PG.item(el.dataset.item);
        AU.play('tap');
        if (e.target.closest('[data-coinbuy]')) buyWithCoins(it, after); else itemModal(it, after);
      };
    });
    hydrate(root, true);
  }

  // ---------------------------------------------------------------- missions and season
  function missionsStrip() {
    const list = PG.missionList(state.progress, undefined, { online: netOn() });
    if (!list.length) return '';
    const done = list.filter((m) => m.done).length;
    return acard({ id: 'a-missions', cls: 'strip2', pic: uiPic('missions'), title: t('menu.missions'), line: done === list.length ? t('home.missions.allDone') : t('menu.missionsLine'),
      after: '<span class="steprow" aria-hidden="true">' + list.map((m) => '<i' + (m.done ? ' class="on"' : '') + '>' + (m.done ? icon('check') : '') + '</i>').join('') + '</span><span class="count">' + t('menu.nOf', { n: done, of: list.length }) + '</span>' });
  }
  function seasonStrip() {
    const s = state.progress.season && PG.seasonInfo(state.progress, state.progress.season);
    if (!s) return '';
    const total = s.season.tiers;
    // the season card is a plum evening in both looks (data-scheme: its inside takes the dark look)
    return '<button class="ac strip2 season" id="a-season" data-scheme="dark"><span class="pic">' + uiPic('season') + '</span><span class="sn"><span class="lblx">' + t('menu.seasons') + '<span class="badge live">' + t('menu.live') + '</span></span><h3>' + esc(seasonName(s.season)) + '</h3></span>' +
      '<span class="meta"><span>' + icon('star') + t('menu.tierOf', { n: s.tier, of: total }) + '</span><span class="mbar violet"><i style="width:' + Math.round(s.tier / Math.max(1, total) * 100) + '%"></i></span><span>' + icon('calendar') + t('menu.endsIn', { n: s.daysLeft }) + '</span></span>' +
      '<span class="go2">' + icon('arrow') + '</span></button>';
  }
  function missionsCard() {
    const list = PG.missionList(state.progress, undefined, { online: netOn() });
    if (!list.length) return '<p class="sub">' + t('home.missions.none') + '</p>';
    return '<div class="missions">' + list.map((m) => '<div class="mission' + (m.done ? ' done' : '') + '"><i>' + (m.done ? icon('check') : icon('target')) + '</i><div><b>' + esc(missionText(m)) + '</b><div class="bar"><i style="width:' + Math.round(m.n / m.goal * 100) + '%"></i></div></div><small>' + (m.done ? t('home.missions.done') : m.n + '/' + m.goal) + '<br><span>+' + t('common.xp', { n: m.xp }) + '</span></small></div>').join('') + '</div>';
  }
  // The week's chest: a dot for each day of this week with every mission done.
  function weekCard() {
    const wk = PG.weekOf(state.progress), n = Math.min(wk.days.length, wk.goal);
    return '<div class="weekchest' + (wk.open ? ' open' : '') + '"><span class="wc-pic">' + snap({ kind: 'emblem', what: 'trophy' }, 160, 160, '', 'wc-emb') + '</span><div class="wc-tx"><b>' + t(wk.open ? 'home.week.open' : 'home.week.title') + '</b>' +
      '<span class="wc-dots" aria-hidden="true">' + Array.from({ length: wk.goal }, (_, i) => '<i' + (i < n ? ' class="on"' : '') + '></i>').join('') + '</span>' +
      '<small>' + (wk.open ? t('home.week.again') : t('home.week.line', { n: wk.goal, xp: PG.WEEK_CHEST.xp, coins: PG.WEEK_CHEST.coins })) + '</small></div></div>';
  }
  // The streak: this run, the next milestone and the last four weeks played.
  function streakCard() {
    const P = state.progress, nx = PG.nextStreak(P), cal = PG.streakCalendar(P, undefined, 4);
    const wd = [1, 2, 3, 4, 5, 6, 0].map((d) => new Date(2026, 10, 1 + d).toLocaleDateString(I18N.lang, { weekday: 'narrow' }));
    return '<div class="streakcal"><div class="sc-head">' + icon('flame') + '<b>' + t('home.streak.days', { n: I18N.num(P.streak.count || 0) }) + '</b>' +
      (nx ? '<small>' + t('home.streak.next', { n: nx.n, coins: nx.coins }) + '</small>' : '<small>' + t('home.streak.top') + '</small>') + '</div>' +
      '<div class="sc-grid" role="img" aria-label="' + esc(t('home.streak.cal', { n: cal.filter((c) => c.played).length })) + '">' + wd.map((w) => '<span class="sc-wd">' + esc(w) + '</span>').join('') +
      cal.map((c) => '<i class="' + (c.played ? 'on' : '') + (c.today ? ' today' : '') + (c.future ? ' fut' : '') + '"></i>').join('') + '</div>' +
      '<div class="sc-road">' + PG.STREAK_ROAD.map((r) => '<span class="' + ((P.streak.best || 0) >= r.n ? 'got' : '') + '">' + I18N.num(r.n) + '</span>').join('') + '</div></div>';
  }
  function missionsModal() {
    const m = modal('<div class="eyebrow">' + t('home.missions.eyebrow') + '</div><h2>' + t('home.missions.title') + '</h2><p class="sub">' + t('home.missions.sub', { n: CHACKLATE_MISSIONS.allDoneXp }) + '</p>' + missionsCard() + weekCard() + streakCard() +
      '<div class="row"><button class="btn primary" data-close>' + t('common.letsGo') + '</button></div>', { x: true });
    hydrate(m);
  }

  // ---------------------------------------------------------------- play
  // ---------------------------------------------------------------- play
  // The three stars after a win against a friend or a champion: which are earned, which are new,
  // and the Golden Rematch or trophy they lead to.
  const STAR_TEXT = ['play.star.win', 'play.star.clean', 'play.star.fast'];
  function starBlock(res) {
    const st = res.stars;
    return '<div class="starblock">' + [0, 1, 2].map((i) => '<span class="sb' + (st.have[i] ? ' on' : '') + (st.got.includes(i) ? ' new' : '') + '"><i>★</i><small>' + t(STAR_TEXT[i], { n: PG.STAR_MOVES }) + '</small></span>').join('') + '</div>' +
      (st.got.length ? '<p class="sb-line">' + t(st.got.length === 1 ? 'play.star.new1' : 'play.star.newN', { n: st.got.length, xp: PG.STAR_XP * st.got.length }) + '</p>' : '') +
      (res.goldenOpen ? '<p class="sb-line gold">' + icon('trophy') + ' ' + t('journey.goldenOpen') + '</p>' : '') +
      (res.trophy ? '<p class="sb-line gold">' + icon('trophy') + ' ' + t('journey.trophyWon') + '</p>' : '');
  }
  // A rival's card in Play vs AI: the portrait, name, rating band and how strong they are.
  const TIER_TINT = ['#2f9a4a', '#1e78c8', '#d89a20', '#8a3ad0', '#159e8e', '#c2395f', '#3d4fc4', '#b8261c'];
  function rivalCard(o, pick) {
    const P = state.progress, lv = LEVELS[o.level], locked = lv.premium && !P.premium;
    return '<button type="button" class="rival' + (locked ? ' locked' : '') + '" data-rival="' + o.level + '" aria-pressed="' + (pick === o.level) + '" style="--tint:' + o.colors[1] + '">' +
      '<img src="' + face(o) + '" alt="">' + (locked ? '<span class="lock">' + icon('lock') + t('common.premium') + '</span>' : '') +
      '<b>' + esc(o.name) + '</b><i>' + esc(speciesName(o)) + '</i>' + stars(PG.starsOf(P, 'friend:' + o.level).filter(Boolean).length) + '<span class="rt">' + icon('chart') + esc(bandName(o.level)) + '</span>' +
      '<span class="lv" style="--tint:' + TIER_TINT[o.level] + '">' + t('menu.tier.' + o.level) + '</span></button>';
  }
  SCREENS.play = function () {
    idleBoard();
    const P = state.progress;
    const resume = resumable(), live = resume && resume.live;
    const best = persona(PG.personalLevel(P, P.premium ? 7 : 3));
    const open = (o) => !(LEVELS[o.level].premium && !P.premium), unbeaten = (o) => !(P.stats.byLevel[o.level] && P.stats.byLevel[o.level].w);
    // Quick match already plays your own level, so the next-rival card offers someone else.
    const next = OPP.find((o) => o.level !== best.level && unbeaten(o) && open(o)) || OPP.find((o) => o.level > best.level && open(o)) || OPP.find((o) => o.level !== best.level && open(o)) || best;
    const goal = PG.missionList(P, undefined, { online: netOn() }).find((m) => m.event === 'game' || /^play-/.test(m.id));
    const goalBar = goal ? '<div class="goalbar">' + uiPic('goal') + '<b>' + t('menu.dailyGoal') + '<small>' + esc(missionText(goal)) + '</small></b><span class="mbar"><i style="width:' + Math.round(Math.min(goal.n, goal.goal) / goal.goal * 100) + '%"></i></span><span class="n">' + t('menu.nOf', { n: Math.min(goal.n, goal.goal), of: goal.goal }) + '</span></div>' : '';
    const vReady = VARIANTS.filter((v) => v.status === 'ready');
    const gs = live ? state.game.setup : resume && saved.game && saved.game.setup;
    // the opponent really at the table: an era's champion in a Journey game, else the animal friend
    const resumeWho = gs && gs.mode === 'ai' && LEVELS[gs.level] ? (gs.rival && gs.rival.animal && Array.isArray(gs.rival.colors) ? gs.rival : persona(gs.level)) : null;
    mount('<div class="page"><div class="page-in">' +
      mhead({ medal: ART.uiUri('playmedal'), title: t('common.nav.play'), line: t('menu.playLine'), aside: goalBar }) +
      lbl(resume ? t('menu.pickUp') : t('menu.jumpIn')) +
      '<div class="ac-grid two">' +
      (resume ? acard({ id: 'p-resume', cls: 'char', pic: resumeWho ? '<img src="' + face(resumeWho) + '" alt="" class="face">' : uiPic('quick'), badge: t('menu.resume'), title: resumeWho ? t('menu.continueVs', { name: resumeWho.name }) : t('home.resume'), line: t('menu.ongoing') })
        : acard({ id: 'p-next', cls: 'char', pic: '<img src="' + face(next) + '" alt="" class="face">', badge: t('menu.nextRival'), title: t('menu.playVs', { name: next.name }), line: esc(bandName(next.level)) + ' · ' + speciesName(next) })) +
      acard({ id: 'p-quick', cls: 'char', pic: '<img src="' + face(best) + '" alt="" class="face">', badge: t('menu.quickMatch'), title: t('menu.playVs', { name: best.name }), line: t('menu.jumpLine') }) +
      '</div>' +
      lbl(t('menu.challenge')) +
      '<div class="ac-grid three">' +
      acard({ id: 'p-ai', pic: '<span class="faces">' + [0, 2, 3].map((i, k) => '<img class="fc f' + (k + 1) + '" src="' + face(OPP[i]) + '" alt="">').join('') + '</span>', title: t('menu.vsAi'), line: t('menu.vsAiLine', { n: OPP.length }) }) +
      acard({ id: 'p-friend', pic: uiPic('friend2'), badge: onlineSoon() ? t('play.var.soon') : '', title: t('play.friend'), line: t('menu.friendLine') }) +
      acard({ id: 'p-world', pic: uiPic('online'), badge: onlineSoon() ? t('play.var.soon') : '', title: t('menu.online'), line: t('menu.onlineLine') }) +
      '</div>' +
      lbl(t('menu.explore')) +
      '<div class="ac-grid two">' +
      acard({ id: 'p-var', cls: 'slim', pic: uiPic('variants'), title: t('menu.variants'), line: t('menu.varsLine', { list: vReady.slice(0, 3).map(varName).join(', ') }) }) +
      acard({ id: 'p-minis', cls: 'slim', pic: uiPic('minis'), title: t('home.minis'), line: t('menu.minisLine') }) +
      '</div></div></div>');
    hydrate();
    wireLinks();
    const tap = () => { AU.unlock(); AU.play('tap'); };
    if ($('p-resume')) $('p-resume').onclick = () => { tap(); if (live) backToGame(); else resumeSaved(); };
    if ($('p-next')) $('p-next').onclick = () => { tap(); aiModal({ level: next.level }); };
    $('p-quick').onclick = () => { tap(); quickPlay(); };
    $('p-ai').onclick = () => { tap(); aiModal({}); };
    $('p-friend').onclick = () => { tap(); openFriend(); };
    $('p-world').onclick = () => { tap(); openWorld(); };
    $('p-var').onclick = () => { tap(); go('variants'); };
    $('p-minis').onclick = () => { tap(); go('minis'); };
    return {};
  };
  const CLOCKS = [['none', 'play.clock.none'], ['1+0', 'play.clock.1'], ['3+2', '3 + 2'], ['5+0', 'play.clock.5'], ['10+5', '10 + 5'], ['15+10', '15 + 10'], ['30+0', 'play.clock.30']];
  const clockName = (l) => (I18N.has(l) ? t(l) : l);
  // Links and older callers open the same pop-up: an opponent's link picks that rival.
  function opponentModal(level, variant) { aiModal({ level, variant }); }
  function newGameModal() { aiModal({ custom: true }); }
  // Play vs AI: one pop-up for every game against the animal friends, a variation's too.
  // o: { level, variant, custom (open the starting-position field), inline (a root to draw into instead of a pop-up) }
  function aiModal(o) {
    o = o || {};
    const s = state.setup, P = state.progress, v = o.variant ? variantById(o.variant) : null, xq = v && v.id === 'xiangqi';
    let pick = o.level != null ? o.level : (s.level != null && !(LEVELS[s.level].premium && !P.premium) ? s.level : PG.personalLevel(P, P.premium ? 7 : 3));
    if (o.level != null && LEVELS[o.level].premium && !P.premium) { premiumModal(t('play.premiumOpp', { name: oppFull(persona(o.level)) }), persona(o.level)); return; }
    const colors = xq ? [['white', 'play.xq.red'], ['black', 'play.xq.black'], ['random', 'menu.surprise']] : [['white', 'play.color.white'], ['black', 'play.color.black'], ['random', 'menu.surprise']];
    const pawn = (c) => c === 'random' ? uiPic('surprise') : '<img src="' + ART.pieceUri('p', CAP_INK[c === 'white' ? 'w' : 'b']) + '" alt="">';
    const tc = CLOCKS.some((c) => c[0] === s.tc) ? s.tc : '10+5';
    const body = '<form id="ai"' + (o.inline ? ' class="aiform"' : '') + '>' +
      '<div class="blk row-lbl">' + lbl(t('play.playAs')) + '<div class="seg">' + colors.map(([c, l]) => '<label><input type="radio" name="color" value="' + c + '"' + ((s.color || 'random') === c ? ' checked' : '') + '><span>' + pawn(c) + t(l) + '</span></label>').join('') + '</div></div>' +
      '<div class="blk">' + lbl(t('menu.rival'), v ? t((E.VARIANTS[v.id] || {}).old ? 'play.var.oldRules' : 'play.var.knowRules') : '') +
      '<div class="rivals"><button type="button" class="nav prev" aria-label="' + t('menu.prev') + '">' + icon('arrow') + '</button><div class="track">' + OPP.map((x) => rivalCard(x, pick)).join('') + '</div><button type="button" class="nav next" aria-label="' + t('menu.next') + '">' + icon('arrow') + '</button></div><div class="dots"></div></div>' +
      (xq ? '' : '<div class="blk">' + lbl(t('play.clock'), t('menu.clockLine')) + clockChips('tc', CLOCKS, tc) + '</div>' + clockBox(tc, tc === '10+5')) +
      (v ? '' : '<details class="more"' + (o.custom || s.fen ? ' open' : '') + '><summary>' + t('menu.moreOptions') + '</summary><div class="field"><label for="ng-fen">' + t('play.ng.fen') + '</label><input class="text-in" id="ng-fen" placeholder="' + t('play.ng.fenHint') + '" spellcheck="false" value="' + esc(s.fen || '') + '"><p class="err" id="ng-err" role="alert"></p></div></details>') +
      '<div class="sh-foot">' + (o.inline ? '' : '<button type="button" class="cta2" data-close>' + t('common.cancel') + '</button>') + '<button class="cta">' + crownIco() + ' ' + t('menu.letsPlay') + '</button></div></form>';
    // On a variation's own page the same form sits in the Play tab, with no pop-up around it.
    const m = o.inline ? Object.assign(o.inline, { close() {} }) : modal(shHead({ medals: ART.uiUri('playmedal'), title: v ? varName(v) + ' · ' + t('menu.vsAi') : t('menu.vsAi'), sub: t('menu.vsAiSub') }) + body, { cls: 'sheet wide', x: true });
    if (o.inline) o.inline.innerHTML = body;
    if (!v) routedModal(o.custom ? 'custom' : 'opponent', o.custom ? null : pick, m);
    const track = m.querySelector('.track'), dots = m.querySelector('.dots');
    const pages = () => Math.max(1, Math.round(track.scrollWidth / Math.max(1, track.clientWidth)));
    const page = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    const syncDots = () => { const n = pages(), p = Math.min(n - 1, Math.abs(page())); dots.innerHTML = n > 1 ? Array.from({ length: n }, (_, i) => '<i' + (i === p ? ' class="on"' : '') + '></i>').join('') : ''; m.querySelector('.nav.prev').disabled = p <= 0; m.querySelector('.nav.next').disabled = p >= n - 1; };
    const dir = document.documentElement.dir === 'rtl' ? -1 : 1;
    m.querySelector('.nav.prev').onclick = () => track.scrollBy({ left: -track.clientWidth * dir, behavior: reducedMotion ? 'auto' : 'smooth' });
    m.querySelector('.nav.next').onclick = () => track.scrollBy({ left: track.clientWidth * dir, behavior: reducedMotion ? 'auto' : 'smooth' });
    track.addEventListener('scroll', () => requestAnimationFrame(syncDots), { passive: true });
    setTimeout(() => { const el = track.querySelector('[aria-pressed="true"]'); if (el) track.scrollLeft = el.offsetLeft - track.offsetLeft - 4; syncDots(); }, 0);
    track.querySelectorAll('[data-rival]').forEach((b) => {
      b.onclick = () => {
        const lv = +b.dataset.rival;
        if (LEVELS[lv].premium && !P.premium) { premiumModal(t('play.premiumOpp', { name: oppFull(persona(lv)) }), persona(lv)); return; }
        AU.play('select'); pick = lv;
        if (!v && !o.custom) routedModalArg(m, lv);   // the address names the rival picked now
        track.querySelectorAll('[data-rival]').forEach((x) => x.setAttribute('aria-pressed', String(+x.dataset.rival === lv)));
      };
    });
    const form = m.querySelector('#ai');
    if (!xq) wireClockBox(form, 'tc', '10+5');
    form.onsubmit = (e) => {
      e.preventDefault();
      const fenIn = m.querySelector('#ng-fen'), fen = fenIn ? fenIn.value.trim() : '';
      // a position that does not load, or where the game is already over (mate or stalemate), is
      // not started: the engine's reason is in English, so other languages get the general line
      if (fen) {
        let err = new E.Pos().load(fen);
        if (!err) { try { if (new E.Game(fen).outcome) err = ' '; } catch (x) { err = String(x.message || x); } }
        if (err) { m.querySelector('#ng-err').textContent = t('play.ng.fenBad') + (I18N.lang === 'en' && err.trim() ? ' ' + err : ''); m.querySelector('details.more').open = true; return; }
      }
      m.close(); AU.unlock();
      if (xq) { startXq({ mode: 'ai', color: form.color.value, level: pick }); return; }
      startGame(Object.assign({ mode: 'ai', color: form.color.value, level: pick, tc: form.tc.value, fen, look: v ? variantLook(v) : undefined }, v ? variantStart(v) : {}));
    };
  }
  // Premium things a player taps are explained, with a way to the store.
  function premiumModal(why, who) {
    const m = modal('<div class="result-hero">' + (who ? faceImg(who) : '<img class="portrait" src="' + medal('emblem:crown', '#ffd27a', '#b8862b') + '" alt="">') +
      '<span class="result-badge">' + t('common.premium') + '</span><h2 class="result-title">' + t('store.more.title') + '</h2><p class="sub">' + esc(why) + ' ' + t('store.more.sub') + '</p>' +
      '<div class="row mid"><button class="btn" data-close>' + t('common.ok') + '</button><button class="btn primary" id="pm-store">' + icon('crown') + ' ' + t('store.more.see') + '</button></div></div>');
    m.querySelector('#pm-store').onclick = () => { m.close(); go('store', 'premium'); };
  }
  function quickPlay() {
    if (netOn()) { ChacklateNet.quickMatch('5+3'); return; }
    quickPlayOffline();
  }
  function quickPlayOffline() {
    const lv = PG.personalLevel(state.progress, state.progress.premium ? 7 : 3);
    // "picked from your recent games" only once there are some (a new player's first game has none)
    toast(t(Object.keys(state.progress.stats.byLevel).length ? 'play.quickToast' : 'play.playName', { name: esc(oppFull(persona(lv))) }));
    startGame({ mode: 'ai', color: 'random', level: lv, tc: 'none', fen: '', personal: true });
  }

  // ---------------------------------------------------------------- variations
  // Other ways to play (packages/content/variants.json). Each has its rules in the engine (the
  // variation rides in the FEN, e.g. "chaturanga:rnbq..."), a one-page rule sheet, a short lesson
  // with Rooky and the animal friends as bots. Rules that are not like chess are marked in gold.
  // There is no online play or rating for a variation yet.
  const varText = (v, f) => tx('content.var.' + v.id + '.' + f, v[f]);
  const varName = (v) => I18N.text(v.name);
  const variantById = (id) => VARIANTS.find((v) => v.id === id) || null;
  const variantOfGame = (g) => (g.variant === 'standard' ? null : variantById(g.variant));
  // Chaturanga's old Mantri and Gaja have their own shapes in the era's jade set (pieces3d.js, CHATURANGA).
  const variantLook = (v) => { const l = v.era ? eraLook(v.era) : null; return l && E.VARIANTS[v.id] && E.VARIANTS[v.id].old ? Object.assign(l, { set: 'chaturanga' }) : l; };
  // Chess960 deals a new back row for every game (number 518 is the usual chess start, so skip it).
  const variantStart = (v) => { if (!v.shuffle) return { fen: v.start }; let n = Math.floor(Math.random() * 959); if (n >= 518) n++; return { fen: E.chess960Fen(n), n960: n }; };
  const variantArt = (v) => { const e = v.era && eraById(v.era); return e ? ART.bannerUri(e.landmark, { from: e.colors[0], to: e.colors[1] }) : medal('piece:' + ({ koth: 'k', threecheck: 'q', chess960: 'n' }[v.id] || 'r'), '#5b4a8a', '#2c2248'); };

  // A small flat board for the rule sheet: pieces from the FEN's board field and dots on the
  // squares they reach, cropped to the squares that matter (at least 5 by 5).
  function miniBoard(fen, dots, label, old) {
    const at = {};
    String(fen).replace(/^[a-z0-9]+:/, '').split(' ')[0].split('/').forEach((row, i) => { let f = 0; for (const c of row) { if (/\d/.test(c)) f += +c; else { at[f + ',' + (7 - i)] = c; f++; } } });
    const spots = (dots || []).map((d) => [d.charCodeAt(0) - 97, +d[1] - 1]);
    const cells = Object.keys(at).map((k) => k.split(',').map(Number)).concat(spots);
    const span = (i) => { let lo = Math.min(...cells.map((c) => c[i])), hi = Math.max(...cells.map((c) => c[i])); while (hi - lo < 4) { if (lo > 0) lo--; if (hi - lo < 4 && hi < 7) hi++; } return [lo, hi]; };
    const [f0, f1] = span(0), [r0, r1] = span(1);
    let html = '<div class="mini" role="img" aria-label="' + esc(label || '') + '" style="--cols:' + (f1 - f0 + 1) + '">';
    for (let r = r1; r >= r0; r--) {
      for (let f = f0; f <= f1; f++) {
        const c = at[f + ',' + r], dot = spots.some((d) => d[0] === f && d[1] === r);
        html += '<i class="' + ((f + r) % 2 ? 'l' : 'd') + (dot ? (c ? ' hit' : ' dot') : '') + '">' + (c ? '<img src="' + ART.pieceUri(pieceArt(c.toLowerCase(), old), CAP_INK[c === c.toUpperCase() ? 'w' : 'b']) + '" alt="">' : '') + '</i>';
      }
    }
    return html + '</div>';
  }
  const differs = () => '<span class="differs">' + icon('sparkle') + ' ' + t('play.var.differs') + '</span>';
  function ruleSheet(v) {
    return '<div class="rulesheet' + (v.pieces ? '' : ' no-pieces') + '">' + (v.pieces ? '<section><h3>' + t('play.var.pieces') + '</h3><div class="rs-pieces">' + (v.id === 'xiangqi' ? xqPieces(v) : v.pieces.map((pc) =>
      '<div class="rs-piece' + (pc.differs ? ' diff' : '') + '">' + miniBoard(pc.fen, pc.dots, pc.name + ': ' + pc.moves, (E.VARIANTS[v.id] || {}).old) +
      '<div><h4>' + esc(pc.name) + ' <small>' + esc(pc.en) + '</small></h4>' + (pc.differs ? differs() : '') + '<p>' + esc(pc.moves) + '</p></div></div>').join('')) + '</div></section>' : '') +
      '<section><h3>' + t('play.var.rules') + '</h3><ul class="rs-rules">' + v.rules.map((r) => '<li' + (r.differs ? ' class="diff"' : '') + '><b>' + esc(r.title) + '</b>' + (r.differs ? differs() : '') + '<p>' + esc(r.text) + '</p></li>').join('') + '</ul>' +
      (v.notes || []).map((n) => '<p class="fine">' + esc(n) + '</p>').join('') + '</section></div>';
  }
  const variantRecord = (id) => { const r = (state.progress.stats.variants || {})[id]; return r && r.w + r.d + r.l ? r : null; };
  SCREENS.variants = function () {
    idleBoard();
    mount('<div class="page"><div class="page-in">' +
      mhead({ back: ['play', t('common.nav.play')], medal: ART.uiUri('playmedal'), title: t('menu.variants'), line: t('menu.variantsLine') }) +
      '<div class="vgrid">' + VARIANTS.map((v) => {
        const ready = v.status === 'ready', rec = ready && variantRecord(v.id), pic = ART.uiUri('var-' + v.id);
        return '<button class="vcard' + (ready ? '' : ' soon') + '" data-variant="' + v.id + '"' + (ready ? '' : ' disabled') + '>' +
          '<span class="art"><img' + (pic || v.era ? '' : ' class="medal"') + ' src="' + (pic || variantArt(v)) + '" alt=""></span>' +
          '<span class="tx"><h3>' + esc(varName(v)) + '</h3><p>' + esc(varText(v, 'tagline')) + '</p>' + (rec ? '<p class="rec">' + t('play.won', { n: rec.w }) + ' · ' + t('play.drawn', { n: rec.d }) + ' · ' + t('play.lost', { n: rec.l }) + '</p>' : '') + '</span>' +
          (ready ? '<span class="go2">' + icon('arrow') + '</span>' : '<span class="pill soonpill">' + icon('clock') + ' ' + t('play.var.soon') + '</span>') + '</button>';
      }).join('') + '</div>' +
      '<p class="fine">' + t('play.var.sub', { coach: COACH.name }) + '</p></div></div>');
    wireLinks();
    document.querySelectorAll('[data-variant]').forEach((b) => { b.onclick = () => { AU.unlock(); AU.play('tap'); go('variant', b.dataset.variant); }; });
    return {};
  };
  SCREENS.variant = function (id) {
    const v = variantById(id);
    if (!v || v.status !== 'ready') { setTimeout(() => go('variants'), 0); return {}; }
    idleBoard();
    if (variantLook(v)) setLook(variantLook(v));
    const e = v.era && eraById(v.era), host = e ? eraCoach(e) : COACH;
    const learned = !!state.progress.variantLessons[v.id];
    const xqBack = v.id === 'xiangqi' ? xqResumable() : null;
    const banner = ART.uiUri('banner-' + v.id) || ART.uiUri('var-' + v.id) || variantArt(v);
    mount('<div class="page"><div class="page-in">' +
      '<button class="backlink" data-nav="variants">' + icon('back') + ' ' + t('menu.allVariants') + '</button>' +
      '<section class="vhead"><span class="banner"><img src="' + banner + '" alt=""></span>' + faceImg(host, 'host') + '<span class="bar-v"></span>' +
      '<div><h2>' + esc(varName(v)) + '<span class="tag">' + esc(varText(v, 'when')) + '</span></h2><p class="line">' + esc(varText(v, 'tagline')) + (e ? ' · ' + esc(eraName(e)) : '') + '</p><p>' + esc(varText(v, 'blurb')) + '</p>' +
      // Where the game was born and where Chackmate sets it are two different things: say both, apart.
      (v.origin ? '<dl class="var-facts"><div><dt>' + t('play.var.origin') + '</dt><dd>' + esc(varText(v, 'origin')) + '</dd></div>' +
        (e ? '<div><dt>' + t('play.var.setting') + '</dt><dd>' + esc(eraName(e)) + ', ' + esc(eraWhen(e)) + '</dd></div>' : '') + '</dl>' : '') +
      '</div></section>' +
      '<div class="tabs2" role="tablist"><button role="tab" data-vt="play">' + icon('play') + t('common.nav.play') + '</button><button role="tab" data-vt="learn">' + icon('book') + t('common.nav.learn') + '</button></div>' +
      '<div class="vbody" id="v-play">' + (xqBack ? '<div class="ac-grid two mb-18">' + acard({ id: 'v-resume', cls: 'slim', pic: uiPic('quick'), badge: t('menu.resume'), title: t('home.resume'), line: t('home.resumeText', { n: xqBack.n }) }) + '</div>' : '') +
      '<div id="v-ai"></div>' +
      '<div class="ac-grid two mt-27">' + acard({ id: 'v-local', cls: 'slim', pic: uiPic('turns'), title: t('menu.fr.turns'), line: t('play.var.localText') }) +
      (xqBack ? '' : acard({ id: 'v-learn', cls: 'slim', pic: faceImg(COACH, 'face'), title: learned ? t('play.var.again') : t('play.var.learn', { coach: COACH.name }), line: t('play.var.lessonText', { title: v.lesson.title }) })) +
      '</div><p class="fine">' + t('play.var.deviceOnly', { name: esc(varName(v)) }) + '</p></div>' +
      '<div class="vbody" id="v-learnp" hidden>' + (xqBack ? '<div class="ac-grid two mb-18">' + acard({ id: 'v-learn', pic: faceImg(COACH, 'face'), title: learned ? t('play.var.again') : t('play.var.learn', { coach: COACH.name }), line: t('play.var.lessonText', { title: v.lesson.title }) }) + '</div>' : '') +
      lbl(t('play.var.sheet'), t('play.var.gold')) + '<div class="rs-card">' + ruleSheet(v) + '</div></div>' +
      '</div></div>');
    hydrate();
    wireLinks();
    const tab = (k) => {
      document.querySelectorAll('[data-vt]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.vt === k)));
      $('v-play').hidden = k !== 'play'; $('v-learnp').hidden = k !== 'learn';
    };
    document.querySelectorAll('[data-vt]').forEach((b) => { b.onclick = () => { AU.play('select'); tab(b.dataset.vt); }; });
    tab('play');
    $('v-learn').onclick = () => { AU.unlock(); AU.play('tap'); go(v.id === 'xiangqi' ? 'xqlesson' : 'lesson', { variant: v.id }); };
    if ($('v-resume')) $('v-resume').onclick = () => { AU.unlock(); AU.play('tap'); if (xqBack.live) go('xiangqi'); else resumeXq(); };
    aiModal({ variant: v.id, inline: $('v-ai') });
    $('v-local').onclick = () => { AU.unlock(); AU.play('tap'); if (v.id === 'xiangqi') { startXq({ mode: 'local' }); return; } startGame(Object.assign({ mode: 'local', color: 'white', level: 0, tc: 'none', look: variantLook(v) }, variantStart(v))); };
    return {};
  };

  // ---------------------------------------------------------------- Xiangqi
  // Chinese chess has its own rules (xiangqi.js), its own table in the Ming room (xiangqi3d.js,
  // put in place of the chessboard), and its own game screen and lesson below. Red moves first;
  // the player is Red unless they pick Black.
  const X = ChacklateXiangqi();
  const XQ_NAME = { 1: 'General', 2: 'Advisor', 3: 'Elephant', 4: 'Horse', 5: 'Chariot', 6: 'Cannon', 7: 'Soldier' };
  const XQ_LETTER = ' GAEHRCS';
  const XQ_CHAR = { 1: ['帥', '將'], 2: ['仕', '士'], 3: ['相', '象'], 4: ['傌', '馬'], 5: ['俥', '車'], 6: ['炮', '砲'], 7: ['兵', '卒'] };
  let XQ = null, xqFontAsked = false;
  // The carved names need their font (a small Noto Serif SC cut, inlined by build.py).
  function xqFont() {
    if (xqFontAsked || typeof CHACKLATE_XQ_FONT === 'undefined' || typeof FontFace === 'undefined') return;
    xqFontAsked = true;
    new FontFace('XQ Han', 'url(' + CHACKLATE_XQ_FONT + ')', { weight: '900' }).load().then((f) => document.fonts.add(f), () => {});
  }
  function xqTable(on) {
    const flat = document.body.classList.contains('flat');
    if (!on) { view.setAlt(null); if (flat) $('nogl').hidden = true; return null; }
    xqFont();
    if (!XQ && typeof ChacklateXiangqiTable !== 'undefined' && view.three) { XQ = ChacklateXiangqiTable(THREE); XQ.bindRender(view.requestRender); }
    // The flat board is a chessboard: rather than chess pieces under a Xiangqi game, it steps
    // away and the notice says 3D graphics could not start here.
    if (!XQ) { if (flat) { view.setAlt(true); $('nogl').hidden = false; } return null; }
    XQ.setAnimations(state.settings.animations && !REDUCED());
    view.setAlt(XQ);
    if (window.__SHOT) window.__xq = XQ;
    view.setClock(null); view.setBoard([], null); view.setHighlights({});
    return XQ;
  }
  const REDUCED = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  // A small flat picture of a few points for the rule sheet, like miniBoard for chess. The black
  // general and advisor that only keep a picture legal are left out of the crop.
  function xqMini(board, dots, label) {
    const at = {};
    board.split('/').forEach((row, i) => { let f = 0; for (const c of row) { if (/\d/.test(c)) f += +c; else { at[f + ',' + (9 - i)] = c; f++; } } });
    const spots = (dots || []).map((d) => [d.charCodeAt(0) - 97, +d.slice(1)]);
    const cells = Object.keys(at).map((k) => k.split(',').map(Number)).filter(([f, r]) => !'ka'.includes(at[f + ',' + r])).concat(spots);
    const span = (i, max) => { let lo = Math.min(...cells.map((c) => c[i])), hi = Math.max(...cells.map((c) => c[i])); while (hi - lo < 4) { if (lo > 0) lo--; if (hi - lo < 4 && hi < max) hi++; } return [lo, hi]; };
    const [f0, f1] = span(0, 8), [r0, r1] = span(1, 9);
    const U = 40, P = 26, W = (f1 - f0) * U + P * 2, H = (r1 - r0) * U + P * 2;
    const X0 = (f) => P + (f - f0) * U, Y0 = (r) => P + (r1 - r) * U;
    let s = '<svg class="xq-mini" width="' + Math.round(W * 0.62) + '" height="' + Math.round(H * 0.62) + '" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(label || '') + '"><rect width="' + W + '" height="' + H + '" rx="10" fill="#d9b072"/>';
    s += '<g stroke="#4a2c14" stroke-width="1.6">';
    for (let r = r0; r <= r1; r++) s += '<line x1="' + X0(f0) + '" y1="' + Y0(r) + '" x2="' + X0(f1) + '" y2="' + Y0(r) + '"/>';
    for (let f = f0; f <= f1; f++) for (let r = r0; r < r1; r++) if (!(r === 4 && f > 0 && f < 8)) s += '<line x1="' + X0(f) + '" y1="' + Y0(r) + '" x2="' + X0(f) + '" y2="' + Y0(r + 1) + '"/>';
    for (const [ra, rb] of [[0, 2], [7, 9]]) for (const [fa, fb2] of [[3, 5], [5, 3]]) if (ra >= r0 && rb <= r1 && f0 <= 3 && f1 >= 5) s += '<line x1="' + X0(fa) + '" y1="' + Y0(ra) + '" x2="' + X0(fb2) + '" y2="' + Y0(rb) + '"/>';
    s += '</g>';
    for (const [f, r] of spots) if (f >= f0 && f <= f1 && r >= r0 && r <= r1) s += '<circle cx="' + X0(f) + '" cy="' + Y0(r) + '" r="' + (at[f + ',' + r] ? 17 : 7) + '" fill="' + (at[f + ',' + r] ? 'none' : '#2a5a3a') + '" stroke="#2a8a50" stroke-width="' + (at[f + ',' + r] ? 3 : 0) + '"/>';
    for (const k of Object.keys(at)) {
      const [f, r] = k.split(',').map(Number); if (f < f0 || f > f1 || r < r0 || r > r1) continue;
      const c = at[k], red = c === c.toUpperCase(), t = ' kabnrcp'.indexOf(c.toLowerCase());
      s += '<g transform="translate(' + X0(f) + ' ' + Y0(r) + ')"><circle r="16" fill="#f0d7a6" stroke="' + (red ? '#9e1d16' : '#1a1410') + '" stroke-width="3"/>' +
        '<text y="6.5" text-anchor="middle" font-size="18" font-weight="900" font-family="\'XQ Han\', serif" fill="' + (red ? '#a3201a' : '#18110c') + '">' + XQ_CHAR[t][red ? 0 : 1] + '</text></g>';
    }
    return s + '</svg>';
  }
  function xqPieces(v) {
    xqFont();
    return v.pieces.map((pc) => '<div class="rs-piece' + (pc.differs ? ' diff' : '') + '">' + xqMini(pc.fen, pc.dots, pc.name + ': ' + pc.moves) +
      '<div><h4>' + esc(pc.name) + ' <small>' + esc(pc.en) + '</small></h4>' + (pc.differs ? differs() : '') + '<p>' + esc(pc.moves) + '</p></div></div>').join('');
  }
  // The computer player runs in a worker of its own, like the chess one.
  let xqWorker = null, xqReq = 0;
  const xqPending = new Map();
  function xqSearch(fen, moves, opts, done) {
    const id = ++xqReq;
    if (!xqWorker) {
      try {
        const src = 'const X=(' + ChacklateXiangqi.toString() + ')();onmessage=function(e){var d=e.data;try{var r=X.search(X.positionFrom(d.fen,d.moves),d.opts);postMessage({id:d.id,uci:r.move!==null?X.uci(r.move):null});}catch(err){postMessage({id:d.id,error:String(err)});}};';
        xqWorker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
        xqWorker.onmessage = (e) => { const cb = xqPending.get(e.data.id); if (cb) { xqPending.delete(e.data.id); cb(e.data); } };
      } catch (e) { xqWorker = false; }
    }
    if (xqWorker) { xqPending.set(id, done); xqWorker.postMessage({ id, fen, moves, opts }); }
    else setTimeout(() => { try { const r = X.search(X.positionFrom(fen, moves), opts); done({ uci: r.move !== null ? X.uci(r.move) : null }); } catch (err) { done({ error: String(err) }); } }, 30);
  }
  const xqSide = (side) => t(side === X.RED ? 'play.xq.red' : 'play.xq.black');
  // A Xiangqi game left unfinished: the one still in memory, or the one saved before a reload.
  function xqResumable() {
    const Q = state.xq;
    if (Q) return !Q.g.outcome && Q.g.moves.length ? { live: true, n: Q.g.moves.length } : null;
    const s = saved.xq;
    return s && Array.isArray(s.moves) && s.moves.length ? { live: false, n: s.moves.length } : null;
  }
  function resumeXq() {
    const s = saved.xq; saved.xq = null;
    const kind = s.kind === 'local' ? 'local' : 'ai', level = X.LEVELS[s.level] ? s.level : 0;
    const setup = Object.assign({}, s.setup && typeof s.setup === 'object' ? s.setup : {}, { mode: kind, level });
    const g = new X.Game();
    for (const u of s.moves) if (typeof u !== 'string' || !g.playText(u)) break;   // a damaged record keeps the moves that still make sense
    if (!g.moves.length || g.outcome) { save(); go('variant', 'xiangqi'); return; }
    const human = kind === 'local' ? 0 : s.human === X.BLACK ? X.BLACK : X.RED;
    state.xq = { setup, g, human, kind, level, selected: -1, busy: false, thinking: false, request: 0, resultShown: false, viewSide: human === X.BLACK ? 'black' : 'white' };
    go('xiangqi');
  }
  function startXq(setup) {
    const g = new X.Game();
    const human = setup.mode === 'local' ? 0 : setup.color === 'black' ? X.BLACK : setup.color === 'random' ? (Math.random() < 0.5 ? X.RED : X.BLACK) : X.RED;
    state.xq = { setup, g, human, kind: setup.mode, level: setup.level || 0, selected: -1, busy: false, thinking: false, request: 0, resultShown: false, viewSide: human === X.BLACK ? 'black' : 'white' };
    go('xiangqi');
  }
  SCREENS.xiangqi = function () {
    const Q = state.xq, v = variantById('xiangqi');
    if (!Q) { setTimeout(() => go('variant', 'xiangqi'), 0); return {}; }
    view.setAttract(false);
    setLook(variantLook(v));
    const T = xqTable(true);
    const ai = Q.kind === 'ai', who = ai ? persona(Q.level) : null;
    mount('<div class="hud-top"><button class="backbtn" id="x-back">' + icon('back') + '<span>' + esc(varName(v)) + '</span></button>' +
      '<div class="status-chip glass" id="x-chip" role="status"></div><span class="spacer"></span>' +
      '<button class="round rb" id="x-rules" aria-label="' + t('play.rules.variant', { name: esc(varName(v)) }) + '"><img src="' + ART.ruleBookUri() + '" alt=""></button>' +
      fsBtn() + '<button class="round" id="x-settings" aria-label="' + t('settings.title') + '" title="' + t('settings.title') + '">' + icon('gear') + '</button></div>' +
      '<div class="player-card glass top" id="x-top"></div><div class="player-card glass bottom" id="x-bottom"></div>' +
      '<aside class="side glass" id="side"><header><b>' + t('play.hud.moves') + '</b></header><div class="moves-wrap" id="moves-wrap"><ol class="moves" id="x-moves" aria-label="' + t('play.hud.played') + '"></ol></div></aside>' +
      '<div class="actionbar glass" id="actionbar">' +
      '<button class="btn" id="x-undo">' + icon('undo') + '<span class="btn-lbl">' + t('play.btn.undo') + '</span></button>' +
      '<span class="sep"></span>' +
      '<button class="btn" id="x-flip">' + icon('flip') + '<span class="btn-lbl">' + t('play.btn.flip') + '</span></button>' +
      '<button class="btn" id="x-view">' + icon('cam') + '<span class="btn-lbl">' + t(state.settings.view === 'top' ? 'play.btn.playerView' : 'play.btn.topView') + '</span></button>' +
      '<span class="sep"></span>' +
      '<button class="btn" id="x-resign">' + icon('flag') + '<span class="btn-lbl">' + t('play.btn.resign') + '</span></button>' +
      '<button class="btn" id="x-new" hidden>' + icon('play') + '<span>' + t('play.btn.new') + '</span></button>' +
      '</div>');
    const cards = () => {
      const bottom = Q.viewSide === 'black' ? X.BLACK : X.RED;
      for (const [id, side] of [['x-bottom', bottom], ['x-top', -bottom]]) {
        const you = Q.kind !== 'local' && side === Q.human;
        const pp = you ? avatarHtml('sm') : who && side !== Q.human ? '<img class="portrait" src="' + face(who) + '" alt="">' : '<svg class="xq-chip" viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#f0d7a6" stroke="' + (side === X.RED ? '#9e1d16' : '#1a1410') + '" stroke-width="3"/><text x="20" y="27" text-anchor="middle" font-size="20" font-weight="900" font-family="\'XQ Han\', serif" fill="' + (side === X.RED ? '#a3201a' : '#18110c') + '">' + XQ_CHAR[1][side === X.RED ? 0 : 1] + '</text></svg>';
        const name = you ? myName() : who && side !== Q.human ? who.name : xqSide(side);
        const sub = you ? xqSide(side) : who && side !== Q.human ? t('common.level', { n: Q.level + 1 }) + ' · ' + xqSide(side) : t(side === X.RED ? 'play.xq.redPieces' : 'play.xq.blackPieces');
        const el = $(id);
        el.innerHTML = '<div class="pp">' + pp + '</div><div class="who"><div class="name">' + esc(name) + '</div><div class="sub"><span class="tl">' + esc(sub) + '</span></div></div>';
        el.dataset.side = side;
      }
    };
    const humanTurn = () => !Q.g.outcome && !Q.busy && (Q.kind === 'local' || Q.g.pos.side === Q.human);
    const kingAt = () => (Q.g.pos.inCheck() ? Q.g.pos.kingSq(Q.g.pos.side) : -1);
    function marks() {
      if (!T) return;
      const g = Q.g, last = g.moves.length ? g.moves[g.moves.length - 1] : -1;
      const h = { selected: Q.selected, lastFrom: last >= 0 ? X.mFrom(last) : -1, lastTo: last >= 0 ? X.mTo(last) : -1, check: kingAt(), targets: [], captures: [] };
      if (Q.selected >= 0 && state.settings.legal) for (const s of g.targets(Q.selected)) (g.pos.b[s] ? h.captures : h.targets).push(s);
      T.setMarks(h);
    }
    const moveText = (m, piece, cap) => XQ_LETTER[Math.abs(piece)] + ' ' + X.sqName(X.mFrom(m)) + (cap ? '×' : '–') + X.sqName(X.mTo(m));
    function hud() {
      const g = Q.g;
      const ol = $('x-moves'); if (!ol) return;
      let html = '';
      const replay = new X.Game();
      g.moves.forEach((m, i) => {
        const piece = replay.pos.b[X.mFrom(m)], cap = replay.pos.b[X.mTo(m)];
        replay.play(m);
        if (i % 2 === 0) html += '<li><span class="n">' + (i / 2 + 1) + '.</span>';
        html += '<span class="mv' + (i === g.moves.length - 1 ? ' cur' : '') + '">' + esc(moveText(m, piece, cap)) + '</span>';
        if (i % 2 === 1) html += '</li>';
      });
      ol.innerHTML = html;
      const wrap = $('moves-wrap'); if (wrap) wrap.scrollTop = wrap.scrollHeight;
      const chip = $('x-chip'); chip.className = 'status-chip glass';
      let text;
      if (g.outcome) text = t(g.outcome.result === '1/2-1/2' ? 'play.chip.draw' : g.outcome.result === '1-0' ? 'play.xq.redWins' : 'play.xq.blackWins');
      else if (Q.thinking) { text = t('play.chip.thinking', { name: who.name }); chip.classList.add('thinking'); }
      else {
        text = Q.kind === 'local' ? t(g.pos.side === X.RED ? 'play.xq.redToMove' : 'play.xq.blackToMove') : t('play.chip.yourMove');
        if (g.pos.inCheck()) { text = t('play.chip.check') + ' ' + text; chip.classList.add('check'); }
      }
      chip.textContent = text;
      $('x-undo').disabled = !g.moves.length || !!g.outcome || Q.busy;
      $('x-resign').hidden = !!g.outcome; $('x-new').hidden = !g.outcome;
      for (const id of ['x-top', 'x-bottom']) { const el = $(id); if (el) el.classList.toggle('to-move', !g.outcome && g.pos.side === +el.dataset.side); }
    }
    function after(info) {
      AU.play(info.captured ? 'capture' : info.check ? 'check' : 'move', info);
      Q.selected = -1; marks(); hud();
      if (Q.g.outcome) { end(); return; }
      if (Q.kind === 'ai' && Q.g.pos.side !== Q.human) think();
    }
    function play(m) {
      const info = Q.g.play(m);
      if (!info) return;
      Q.busy = true; Q.selected = -1; marks();
      const req = ++Q.request;
      save();
      if (T) T.move(info, () => { if (req !== Q.request || state.screen !== 'xiangqi') return; Q.busy = false; after(info); });
      else { Q.busy = false; after(info); }
    }
    function think() {
      Q.thinking = true; hud();
      const req = Q.request, t0 = Date.now(), lv = X.LEVELS[Q.level] || X.LEVELS[0];
      xqSearch(Q.g.startFen, Q.g.moves.map(X.uci), lv, (r) => {
        if (req !== Q.request || state.screen !== 'xiangqi' || Q.g.outcome) return;
        const wait = Math.max(0, 450 - (Date.now() - t0));
        setTimeout(() => {
          if (req !== Q.request || state.screen !== 'xiangqi') return;
          Q.thinking = false;
          const m = r.uci ? Q.g.find(X.parseSq(r.uci.slice(0, 2)), X.parseSq(r.uci.slice(2, 4))) : null;
          if (m === null) { hud(); return; }
          play(m);
        }, wait);
      });
    }
    function onPoint(s) {
      if (!humanTurn()) return;
      const g = Q.g, p = g.pos.b[s];
      if (Q.selected >= 0 && g.targets(Q.selected).includes(s)) { play(g.find(Q.selected, s)); return; }
      if (p && Math.sign(p) === g.pos.side) { if (Q.selected !== s) AU.play('select'); Q.selected = s; if (!g.targets(s).length) toast(t('play.noMoves')); }
      else { if (Q.selected >= 0 && !p) AU.play('illegal'); Q.selected = -1; }
      marks();
    }
    function why(o, winner) {
      const loserSide = winner ? -winner : 0;
      const nameOf = (side) => (Q.kind === 'local' ? xqSide(side) : side === Q.human ? myName() : who.name);
      if (o.reason === 'checkmate') return t('play.xq.why.checkmate', { name: nameOf(winner) });
      if (o.reason === 'stalemate-loss') return t('play.xq.why.stalemate', { name: nameOf(loserSide) });
      if (o.reason === 'perpetual-check') return t('play.xq.why.perpetual', { name: nameOf(loserSide) });
      if (o.reason === 'resignation') return Q.kind !== 'local' && loserSide === Q.human ? t('play.why.youResigned') : t('play.why.resigned', { name: nameOf(loserSide) });
      if (o.reason === 'sixty') return t('play.xq.why.sixty');
      if (o.reason === 'insufficient') return t('play.xq.why.insufficient');
      return I18N.has('play.why.' + o.reason) ? t('play.why.' + o.reason) : '';
    }
    function end() {
      if (Q.resultShown) return;
      Q.resultShown = true;
      const g = Q.g, o = g.outcome;
      const winner = o.result === '1-0' ? X.RED : o.result === '0-1' ? X.BLACK : 0;
      const youWon = Q.kind !== 'local' && winner === Q.human, youLost = Q.kind !== 'local' && winner === -Q.human;
      AU.play(winner ? (youLost ? 'loss' : 'win') : 'draw');
      if (T) T.setMarks({ check: winner ? g.pos.kingSq(-winner) : -1 });
      hud();
      let res = null;
      if (Q.kind !== 'local' || g.moves.length >= 10) {
        res = PG.gameFinished(state.progress, { mode: Q.kind, level: Q.level, won: youWon, drawn: !winner, lost: youLost, reason: o.reason, plies: g.moves.length, sans: [], firstIsMine: Q.human !== X.BLACK, startFen: g.startFen, ucis: [], pgn: '', color: Q.human === X.BLACK ? BLACK : WHITE, variant: 'xiangqi' });
      }
      save();
      const title = !winner ? t('play.end.draw') : who ? (youWon ? t('play.end.youBeat', { name: who.name }) : t('play.end.wins', { name: who.name })) : t(winner === X.RED ? 'play.xq.redWins' : 'play.xq.blackWins');
      const lv = PG.levelFor(state.progress.xp);
      const art = who ? '<img class="portrait big" src="' + face(who) + '" alt="">' : '<img class="portrait big" src="' + ART.crestUri() + '" alt="">';
      const html = '<div class="result-hero">' + art + '<span class="result-badge' + (youWon ? ' win' : youLost ? ' loss' : '') + '">' + esc(REASON_TEXT[o.reason] || t('play.end.over')) + '</span>' +
        '<h2 class="result-title">' + esc(title) + '</h2>' +
        (who ? '<p class="quote"><b>' + esc(fullName(who)) + '</b>“' + esc(sayLine(who, youWon ? 'win' : youLost ? 'lose' : 'draw')) + '”</p>' : '') +
        '<p class="sub">' + esc(why(o, winner)) + '</p>' +
        (res ? '<div class="xpline"><div class="top"><span>' + t('common.level', { n: lv.level }) + ' · ' + esc(levelTitle(lv)) + '</span><b>+' + t('common.xp', { n: res.xp }) + '</b></div><div class="bar"><i id="xpfill" style="width:0%"></i></div>' + nextPrizeLine() + '</div>' : '') +
        '<div class="row mid"><button class="btn" data-close>' + t('play.end.look') + '</button><button class="btn" id="xr-home">' + icon('back') + ' ' + esc(varName(v)) + '</button>' +
        '<button class="btn primary" id="xr-again">' + icon('refresh') + ' ' + t('play.end.rematch') + '</button></div></div>';
      setTimeout(() => {
        if (state.xq !== Q || state.screen !== 'xiangqi') return;
        const mdl = modal(html, { cls: 'narrow' });
        setTimeout(() => { const f = $('xpfill'); if (f) f.style.width = Math.round((lv.into / lv.need) * 100) + '%'; }, 120);
        mdl.querySelector('#xr-home').onclick = () => { mdl.close(); go('variant', 'xiangqi'); };
        mdl.querySelector('#xr-again').onclick = () => { mdl.close(); const s = Object.assign({}, Q.setup); if (s.mode === 'ai' && s.color !== 'random') s.color = s.color === 'black' ? 'red' : 'black'; startXq(s); };
        celebrate(res);
      }, state.settings.animations ? 1200 : 200);
    }
    $('x-back').onclick = () => { AU.play('tap'); goBack(() => go('variant', 'xiangqi')); };
    $('x-settings').onclick = () => settingsModal();
    $('x-rules').onclick = () => {
      AU.play('tap');
      const m = modal('<div class="rulebook xq-rules"><header><img class="rb-ico" src="' + ART.ruleBookUri() + '" alt=""><b>' + t('play.rules.variant', { name: esc(varName(v)) }) + '</b></header>' + ruleSheet(v) +
        '<button class="btn small ghost rb-link" id="xr-lesson">' + icon('learn') + '<span>' + t('play.rules.lesson', { title: esc(v.lesson.title) }) + '</span>' + icon('next') + '</button></div>', { x: true, cls: 'wide' });
      m.querySelector('#xr-lesson').onclick = () => { m.close(); go('xqlesson'); };
    };
    $('x-undo').onclick = () => {
      if (Q.busy || Q.g.outcome || !Q.g.moves.length) return;
      AU.play('tap'); Q.request++; Q.thinking = false;
      Q.g.undo();
      if (Q.kind === 'ai' && Q.g.pos.side !== Q.human && Q.g.moves.length) Q.g.undo();
      if (T) T.setPosition(Q.g.pos.b);
      Q.selected = -1; marks(); hud(); save();
      if (Q.kind === 'ai' && Q.g.pos.side !== Q.human) think();
    };
    const setCam = () => { view.setView(Q.viewSide, state.settings.view === 'top' ? 'top' : 'player'); if (T) T.setSide(Q.viewSide === 'black' ? 'black' : 'red'); };
    $('x-flip').onclick = () => { AU.play('tap'); Q.viewSide = Q.viewSide === 'black' ? 'white' : 'black'; setCam(); cards(); hud(); applyInsets(); };
    $('x-view').onclick = () => {
      AU.play('tap'); state.settings.view = state.settings.view === 'top' ? 'player' : 'top'; save(); setCam();
      $('x-view').querySelector('.btn-lbl').textContent = t(state.settings.view === 'top' ? 'play.btn.playerView' : 'play.btn.topView');
    };
    $('x-resign').onclick = () => {
      if (Q.g.outcome) return;
      const m = modal('<h2>' + t('play.resign.title') + '</h2><p class="sub">' + t('play.resign.sub') + '</p><div class="row"><button class="btn" data-close>' + t('play.resign.keep') + '</button><button class="btn primary" id="xr-yes">' + icon('flag') + ' ' + t('play.btn.resign') + '</button></div>', { cls: 'narrow' });
      m.querySelector('#xr-yes').onclick = () => { m.close(); Q.request++; Q.thinking = false; Q.busy = false; Q.g.resign(Q.kind === 'local' ? Q.g.pos.side : Q.human); end(); };
    };
    $('x-new').onclick = () => { AU.play('tap'); go('variant', 'xiangqi'); };
    if (T) { T.setPosition(Q.g.pos.b); T.onPoint(onPoint); }
    setCam(); cards(); marks(); hud();
    if (!Q.g.moves.length) guideSay(Q.kind === 'local' || Q.human === X.RED ? 'game.white' : 'game.black', { delay: 600 });
    if (Q.g.outcome) end();
    else if (Q.kind === 'ai' && Q.g.pos.side !== Q.human) setTimeout(() => { if (state.xq === Q && state.screen === 'xiangqi') think(); }, 900);
    return { leave() { Q.request++; Q.thinking = false; Q.busy = false; if (T) T.onPoint(null); xqTable(false); } };
  };

  // The Xiangqi lesson: Rooky's recorded lines on the Xiangqi table, then a few exercises.
  SCREENS.xqlesson = function () {
    const v = variantById('xiangqi'), L = v.lesson;
    const said = (x) => Object.assign({}, x, { say: GUIDE.lines[x.line].text, shown: I18N.has('guide.' + x.line) ? t('guide.' + x.line) : I18N.text(GUIDE.lines[x.line].text) });
    const steps = L.steps.map(said), ex = L.exercises.map(said);
    view.setAttract(false);
    setLook(variantLook(v));
    const T = xqTable(true);
    const S = { phase: 'steps', i: 0, results: [], tries: 0, found: [], hintN: 0, pos: null, selected: -1, answered: false, talk: 0 };
    mount('<div class="hud-top"><button class="backbtn" id="ls-back">' + icon('back') + '<span>' + esc(varName(v)) + '</span></button>' +
      '<div class="title"><img class="portrait" src="' + face(COACH) + '" alt=""><span>' + esc(varName(v)) + ' · ' + esc(I18N.text(L.title)) + '</span></div><span class="spacer"></span>' +
      '<button class="round" id="ls-again" aria-label="' + t('common.guide.again') + '" title="' + t('common.guide.again') + '">' + icon('replay') + '</button><button class="round" id="ls-voice" data-voice="' + esc(COACH.name) + '"></button>' +
      labsBtn('ls-labs') + fsBtn() + '<button class="round" id="ls-set" aria-label="' + t('settings.title') + '" title="' + t('settings.title') + '">' + icon('gear') + '</button></div>' +
      '<aside class="lesson glass"><header>' + faceImg(COACH) + '<div><div class="eyebrow" id="ls-phase"></div><h3>' + esc(I18N.text(L.title)) + '</h3></div></header><div class="content" id="ls-content"></div>' +
      '<footer><div class="dots" id="ls-dots"></div><div class="grow"></div><button class="btn" id="ls-prev" aria-label="' + t('common.back') + '">' + icon('prev') + '</button><button class="btn primary" id="ls-next">' + t('common.next') + '</button></footer></aside>');
    $('ls-back').onclick = () => { AU.play('tap'); goBack(() => go('variant', 'xiangqi')); };
    $('ls-set').onclick = () => settingsModal();
    if ($('ls-labs')) $('ls-labs').onclick = () => labsModal();
    voiceIcon($('ls-voice'), COACH.name);
    $('ls-voice').onclick = () => { AU.unlock(); setVoice(!state.settings.narration, true); if (state.settings.narration) speak(true); };
    $('ls-again').onclick = () => { AU.unlock(); if (!state.settings.narration) setVoice(true, true); speak(true); };
    $('ls-prev').onclick = () => { if (S.phase === 'steps' && S.i > 0) { S.i--; renderStep(); } };
    $('ls-next').onclick = () => next();
    const guided = {};
    function speak(now) {
      const cur = S.phase === 'steps' ? steps[S.i] : S.phase === 'ex' ? ex[S.i] : null;
      const say = () => { if (cur && state.settings.narration) AU.guide(cur.line, cur.say); };
      // the first step introduces the variation itself, so no general opener goes before it
      const g = S.phase === 'ex' ? 'lesson.ex' : null;
      if (S.phase === 'ex' && !now) guideIdle('lesson.idle', 40000);
      if (!now && g && !guided[g]) { guided[g] = true; guideSay(g, { force: true, then: say }); } else say();
    }
    const setPos = (fen) => { S.pos = new X.Game(fen); if (T) T.setPosition(S.pos.pos.b); view.setView('white', state.settings.view === 'top' ? 'top' : 'player'); if (T) T.setSide('red'); };
    const pt = (n) => X.parseSq(n);
    const fb = (kind, text) => { const el = $('ls-fb'); if (el) el.innerHTML = '<div class="feedback ' + kind + '">' + esc(text) + '</div>'; };
    function dots() {
      let html = '';
      for (let k = 0; k < steps.length + ex.length; k++) {
        const isEx = k >= steps.length, r = isEx ? S.results[k - steps.length] : null;
        const cur = (S.phase === 'steps' && k === S.i) || (S.phase === 'ex' && isEx && k - steps.length === S.i);
        html += '<i class="' + (r === true ? 'ok' : r === false ? 'bad' : cur || (S.phase !== 'steps' && !isEx) ? 'on' : '') + '"></i>';
      }
      $('ls-dots').innerHTML = html;
    }
    function renderStep() {
      const st = steps[S.i];
      $('ls-phase').textContent = t('learn.ls.step', { n: S.i + 1, of: steps.length });
      $('ls-content').innerHTML = (st.differs ? differs() : '') + '<p class="say">' + esc(st.shown) + '</p>' +
        (S.i === 0 ? '<div class="objectives"><small>' + t('learn.ls.inLesson') + '</small>' + L.objectives.map((o) => '<span>' + icon('check') + esc(I18N.text(o)) + '</span>').join('') + '</div>' : '');
      $('ls-prev').disabled = S.i === 0;
      $('ls-next').textContent = S.i === steps.length - 1 ? t('learn.ls.startEx') : t('common.next');
      setPos(st.fen);
      if (T) { T.onPoint(null); T.setMarks({ spots: (st.marks || []).map((m) => ({ sq: pt(m), pulse: true })) }); }
      dots(); speak();
    }
    function renderEx() {
      const x = ex[S.i];
      S.tries = 0; S.found = []; S.hintN = 0; S.selected = -1; S.answered = false;
      $('ls-phase').textContent = t('learn.ls.exercise', { n: S.i + 1, of: ex.length });
      $('ls-prev').disabled = true;
      $('ls-next').textContent = t('learn.ls.skip');
      setPos(x.fen);
      if (T) T.setMarks({});
      if (x.type === 'choice') {
        $('ls-content').innerHTML = (x.differs ? differs() : '') + '<p class="prompt">' + esc(x.shown) + '</p><div class="choices">' + shuffled(x.options.map((o, k) => k)).map((k) => '<button class="btn" data-opt="' + k + '">' + esc(I18N.text(x.options[k])) + '</button>').join('') + '</div><div id="ls-fb"></div>';
        document.querySelectorAll('[data-opt]').forEach((b) => {
          b.onclick = () => {
            if (S.answered) return;
            const ok = +b.dataset.opt === x.answer, why = x.explain ? ' ' + I18N.text(x.explain) : '';
            if (ok) answer(true, t('learn.ls.correct') + why);
            else { S.answered = true; if (S.results[S.i] === undefined) S.results[S.i] = false; AU.play('wrong'); fb('bad', t('learn.ls.notQuite', { answer: I18N.text(x.options[x.answer]) }) + why); $('ls-next').textContent = S.i === ex.length - 1 ? t('learn.ls.finish') : t('common.next'); dots(); }
            b.classList.add(ok ? 'right' : 'wrong');
          };
        });
        if (T) T.onPoint(null);
        dots(); speak();
        return;
      }
      $('ls-content').innerHTML = (x.differs ? differs() : '') + '<p class="prompt">' + esc(x.shown) + '</p>' + (x.type === 'targets' ? '<div class="pill" id="ls-count"></div>' : '') +
        '<div class="mt-9"><button class="btn small" id="ls-hint">' + icon('hint') + ' ' + t('learn.ls.hint') + '</button></div><div id="ls-fb"></div>';
      $('ls-hint').onclick = () => { if (S.hintN < (x.hints || []).length) { fb('hint', I18N.text(x.hints[S.hintN])); S.hintN++; } AU.play('coach'); };
      if (x.type === 'targets') count();
      if (T) T.onPoint(exPoint);
      dots(); speak();
    }
    function count() {
      const x = ex[S.i], all = S.pos.targets(pt(x.from));
      const c = $('ls-count'); if (c) c.textContent = t('learn.ls.found', { n: S.found.length, of: all.length });
      if (T) T.setMarks({ selected: pt(x.from), spots: S.found.map((s) => ({ sq: s, color: '#3ee07a' })) });
      return all;
    }
    function exPoint(s) {
      const x = ex[S.i];
      if (S.answered) return;
      if (x.type === 'targets') {
        const all = count();
        if (all.includes(s)) { if (!S.found.includes(s)) { S.found.push(s); AU.play('select'); } }
        else if (s !== pt(x.from)) { S.tries++; AU.play('wrong'); fb('bad', t('learn.ls.unreachable', { sq: X.sqName(s), from: x.from })); }
        const left = count();
        if (S.found.length === left.length) answer(S.tries === 0, t('learn.ls.allPoints', { n: left.length }));
        return;
      }
      const g = S.pos, p = g.pos.b[s];
      if (S.selected >= 0 && g.targets(S.selected).includes(s)) { exMove(S.selected, s); return; }
      if (p && Math.sign(p) === g.pos.side) {
        S.selected = s; AU.play('select');
        const ts = g.targets(s);
        if (T) T.setMarks({ selected: s, targets: ts.filter((q) => !g.pos.b[q]), captures: ts.filter((q) => g.pos.b[q]) });
      }
    }
    function exMove(from, to) {
      const x = ex[S.i], g = S.pos, m = g.find(from, to);
      S.selected = -1;
      if (m === null) return;
      let ok = false, msg = '';
      if (x.type === 'move') { ok = x.answers.includes(X.uci(m)); msg = ok ? t('learn.ls.wellPlayed') : t('learn.ls.notTheMove') + ' ' + t('learn.ls.tryAgain'); }
      else if (x.type === 'win') { const tg = new X.Game(x.fen); tg.play(m); ok = !!(tg.outcome && tg.outcome.result === (g.pos.side === X.RED ? '1-0' : '0-1') && (!x.reason || tg.outcome.reason === x.reason)); msg = I18N.text(ok ? x.yes : x.no); }
      if (ok) {
        const info = g.play(m);
        AU.play(info.captured ? 'capture' : info.check ? 'check' : 'move', info);
        if (T) T.move(info, () => T.setMarks({ lastFrom: info.from, lastTo: info.to, check: g.pos.inCheck() ? g.pos.kingSq(g.pos.side) : -1 }));
        answer(S.tries === 0, msg);
      } else { S.tries++; AU.play('wrong'); fb('bad', msg); if (T) T.setMarks({}); }
    }
    // After a wrong pick or a timeout the button moves on.
    function finishedEx() { $('ls-next').textContent = S.i === ex.length - 1 ? t('learn.ls.finish') : t('common.next'); dots(); }
    function answer(firstTry, msg) {
      S.answered = true;
      clearTimeout(S.clock); clearTimeout(S.peekT);
      if (S.hidden) { S.hidden = false; view.setBoard(piecesOf(S.pos), null); } guideIdle(null);
      if (S.results[S.i] === undefined) S.results[S.i] = firstTry;
      AU.play('correct'); fb('ok', firstTry ? msg : t('learn.ls.afterRetry', { msg }));
      $('ls-next').textContent = S.i === ex.length - 1 ? t('learn.ls.finish') : t('common.next');
      dots();
    }
    function next() {
      AU.play('tap');
      if (S.phase === 'steps') { if (S.i < steps.length - 1) { S.i++; renderStep(); } else { S.phase = 'ex'; S.i = 0; renderEx(); } return; }
      if (S.phase === 'ex') { if (S.results[S.i] === undefined) S.results[S.i] = false; if (S.i < ex.length - 1) { S.i++; renderEx(); } else finish(); return; }
      go('variant', 'xiangqi');
    }
    function finish() {
      S.phase = 'done';
      if (T) T.onPoint(null);
      const first = S.results.filter((r) => r === true).length, pct = Math.round((first / ex.length) * 100);
      const res = PG.variantLessonFinished(state.progress, v.id, first, ex.length);
      save();
      $('ls-phase').textContent = t('learn.ls.complete');
      $('ls-content').innerHTML = '<div class="done-card"><p class="big-stars">' + stars(res.stars) + '</p><p class="prompt">' + (pct >= 80 ? t('learn.ls.mastered') : t('learn.ls.complete')) + '</p>' +
        '<p class="say">' + esc(t('learn.ls.firstTime', { n: first, of: ex.length, pct }) + ' ' + t('learn.ls.nowRules', { name: I18N.text(v.name) })) + '</p>' + (res.xp ? '<span class="pill gold">+' + res.xp + ' XP</span>' : '') + '</div>';
      $('ls-next').textContent = t('learn.ls.play', { name: I18N.text(v.name) });
      $('ls-prev').hidden = true;
      AU.play('win'); AU.event('lesson.passed'); guideIdle(null); guideSay('lesson.done', { delay: 2200 });
      dots(); celebrate(res);
    }
    renderStep();
    return { leave() { if (T) T.onPoint(null); xqTable(false); } };
  };

  // ---------------------------------------------------------------- the Journey Through Time
  // Nine eras in order. Each has a story, a lesson, a trial and a champion; beating the
  // champion brings that era's chess set, board, room and portrait home.
  const STAGE = { tale: 'scroll', lesson: 'learn', puzzles: 'puzzle', endgame: 'crown', champion: 'swords' };
  const eraRewards = (e) => CATALOG.items.filter((it) => it.unlock.type === 'journey' && it.unlock.era === e.id);
  function eraCard(e, i) {
    const P = state.progress, info = PG.journeyInfo(P, e.id);
    const cur = nextEra() === e && info.open;
    const scene = ART.eraUri(e.id), view = ART.bannerUri(e.landmark, { from: e.colors[0], to: e.colors[1] });
    const why = info.open ? '' : info.premium && !P.premium ? t('menu.premiumLocked') : t('menu.locked');
    const state2 = info.done ? '<span class="state done">' + icon('check') + t('menu.complete') + '</span>'
      : info.open ? '<span class="steprow pips">' + info.stages.map((d) => '<i' + (d ? ' class="on"' : '') + '>' + (d ? icon('check') : '') + '</i>').join('') + '</span>'
      : '<span class="state">' + icon(info.premium && !P.premium ? 'crown' : 'lock') + esc(why) + '</span>';
    return '<button class="ecard' + (info.open ? '' : ' locked') + (cur ? ' current' : '') + (info.done ? ' done' : '') + '" data-era="' + e.id + '">' +
      '<span class="bg" style="background-image:url(\'' + view + '\')"></span>' + (scene ? '<span class="who" style="background-image:url(\'' + scene + '\')"></span>' : '') +
      '<span class="n">' + ROMAN[i] + '</span><span class="yr">' + esc(eraWhen(e).replace(/^c\.\s*/, '')) + '</span>' +
      '<h3>' + esc(eraName(e)) + '</h3><span class="sub2">' + esc(fullName(eraCoach(e))) + ' · ' + esc(eraText(e, 'place').split(/[,،，]/)[0]) + '</span>' +
      '<span class="st">' + state2 + '</span></button>';
  }
  SCREENS.journey = function () {
    idleBoard();
    const P = state.progress;
    const done = CAMPAIGN.eras.filter((e) => PG.journeyInfo(P, e.id).done).length, ne = nextEra();
    mount('<div class="page"><div class="page-in">' +
      '<div class="jtop">' + mhead({ medal: ART.uiUri('laurel'), title: t('common.nav.journey'), line: t('home.tagline') }) + '<p class="intro">' + t('menu.journeyIntro', { n: CAMPAIGN.eras.length }) + '</p></div>' +
      '<section class="jprog" aria-label="' + esc(t('journey.passport')) + '">' + uiPic('passport', 'pp') +
      '<div class="yp"><b>' + t('menu.yourProgress') + '</b><span>' + t('menu.erasDone', { n: done, of: CAMPAIGN.eras.length }) + '</span><span class="mbar"><i style="width:' + Math.round(done / CAMPAIGN.eras.length * 100) + '%"></i></span></div>' +
      '<div class="trail">' + CAMPAIGN.eras.map((e) => { const inf = PG.journeyInfo(P, e.id); return '<button class="' + (inf.done ? 'done' : e === ne && inf.open ? 'on' : '') + '" data-era="' + e.id + '" title="' + esc(eraName(e)) + '" aria-label="' + esc(eraText(e, 'place') + ' · ' + (inf.done ? t('journey.stampOn') : t('journey.stampOff', { name: eraCoach(e).name }))) + '"><img src="' + stampSrc(e) + '" alt=""><span>' + esc(eraText(e, 'place').split(/[,،，]/)[0]) + '</span></button>'; }).join('') + '</div>' +
      '<div class="rw"><b>' + t('menu.rewards') + '</b><span>' + icon('pawn') + t('menu.rw.sets') + '</span><span>' + icon('medal') + t('menu.rw.stamps') + '</span><span>' + icon('crown') + t('menu.rw.final') + '</span></div></section>' +
      // The route climbs in difficulty (each champion is stronger), so the dates do not always run in order.
      '<p class="order-note">' + icon('compass') + '<span>' + t('journey.order') + '</span></p>' +
      '<div class="egrid">' + CAMPAIGN.eras.map(eraCard).join('') + '</div>' +
      '<p class="jfoot">' + t('menu.journeyFoot', { n: CAMPAIGN.eras.length }) + '</p>' +
      '</div></div>');
    wireLinks();
    document.querySelectorAll('[data-era]').forEach((b) => { b.onclick = () => { AU.unlock(); AU.play('tap'); openEra(b.dataset.era); }; });
    return {};
  };
  // The passport: one stamp per era, given when its champion is beaten (the same place badges as the website).
  const stampSrc = (e) => (typeof CHACKLATE_STAMPS !== 'undefined' && CHACKLATE_STAMPS[e.id]) || medal('piece:k', e.colors[0], e.colors[1]);
  function passport() {
    const P = state.progress, got = CAMPAIGN.eras.filter((e) => PG.journeyInfo(P, e.id).done).length;
    return '<section class="passport glass" aria-label="' + esc(t('journey.passport')) + '"><header><h2>' + t('journey.passport') + '</h2><span class="muted">' + t('journey.stamps', { n: got, of: CAMPAIGN.eras.length }) + '</span></header><div class="stamps">' +
      CAMPAIGN.eras.map((e) => {
        const on = PG.journeyInfo(P, e.id).done;
        return '<button class="stamp' + (on ? ' on' : '') + '" data-era="' + e.id + '" aria-label="' + esc(eraText(e, 'place') + ' · ' + (on ? t('journey.stampOn') : t('journey.stampOff', { name: eraCoach(e).name }))) + '" data-tip="' + esc(eraText(e, 'place') + '|' + (on ? t('journey.stampOn') : t('journey.stampOff', { name: eraCoach(e).name }))) + '">' +
          '<img src="' + stampSrc(e) + '" alt="" width="64" height="64"><small>' + esc(eraText(e, 'place').split(/[,،，]/)[0]) + '</small></button>';
      }).join('') + '</div></section>';
  }
  function openEra(id) {
    const info = PG.journeyInfo(state.progress, id);
    if (info.open) return go('era', id);
    const e = info.era, i = CAMPAIGN.eras.indexOf(e);
    if (info.premium && !state.progress.premium) return premiumModal(t('journey.premium', { era: eraName(e) }), eraCoach(e));
    toast(t('journey.finishToast', { prev: esc(eraName(CAMPAIGN.eras[i - 1])), era: esc(eraName(e)) }));
  }
  function rewardRow(it) {
    const d = it.data || {};
    // the item's own picture, the same one its Collection card shows (and shares the cache with)
    const art = it.category === 'avatar' ? '<img src="' + medal(d.art, d.from, d.to) + '" alt="">' : '<span class="thumb">' + itemArt(it) + '</span>';
    return '<li>' + art + '<span><b>' + esc(it.name) + '</b><small>' + esc(catName(it.category)) + '</small></span></li>';
  }
  const catName = (id) => t('collection.one.' + id);
  SCREENS.era = function (id) {
    const e = eraById(id) || CAMPAIGN.eras[0];
    const P = state.progress;
    if (!PG.eraOpen(P, e.id)) { setTimeout(() => go('journey'), 0); return {}; }
    idleBoard();
    setLook({ set: e.set, board: e.board, room: e.room });
    const info = PG.journeyInfo(P, e.id);
    const co = eraCoach(e), set = setInfo(e.set) || { name: e.set, story: '' };
    const i = CAMPAIGN.eras.indexOf(e);
    const champ = e.stages.length - 1;
    const ready = e.stages.every((s, k) => k === champ || info.stages[k]);
    const quote = info.done ? sayLine(co, 'win') : ready ? sayLine(co, 'hello') : info.count ? t('journey.soFar') : t('journey.welcome', { era: eraName(e), name: co.name });
    const [felt, sheen] = eraFelt(e);
    mount('<div class="page"><div class="page-in">' +
      '<button class="backlink" data-nav="journey">' + icon('back') + ' ' + t('journey.allEras') + '</button>' +
      '<section class="era-hero"><img class="bg" src="' + ART.bannerUri(e.landmark, { from: e.colors[0], to: e.colors[1] }) + '" alt="">' +
      '<div class="in">' + faceImg(co, 'coach-big') + '<div><div class="eyebrow">' + t('journey.era', { n: ROMAN[i] }) + ' · ' + esc(eraWhen(e)) + ' · ' + esc(eraText(e, 'place')) + '</div><h1>' + esc(eraText(e, 'title')) + '</h1>' +
      '<p class="quote"><b>' + esc(fullName(co)) + '</b>“' + esc(quote) + '”</p></div></div></section>' +
      '<div class="era-layout"><div class="stages">' + e.stages.map((s, k) => {
        const done = info.stages[k], locked = k === champ && !ready && !done;
        const next = !done && !locked && (k === champ ? ready : info.next === k);
        const desc = { tale: t('journey.taleDesc', { name: co.name }), lesson: (s.objectives || []).map((o) => I18N.text(o)).join(I18N.stop + ' ') + I18N.stop, puzzles: s.intro, endgame: s.intro, champion: t('journey.champDesc', { name: co.name, set: set.name }) }[s.kind];
        return '<button class="stage' + (done ? ' done' : '') + (next ? ' next' : '') + '" data-stage="' + k + '"' + (locked ? ' disabled' : '') + '>' +
          '<span class="badge-ic">' + (s.kind === 'champion' ? '<img src="' + face(co) + '" alt="">' : icon(STAGE[s.kind])) + '</span>' +
          '<span><span class="k">' + t('journey.stageN', { n: k + 1 }) + ' · ' + t('journey.stage.' + s.kind) + '</span><h4>' + esc(stageTitle(e, k)) + '</h4><small>' + esc(locked ? t('journey.lockedDesc', { name: co.name }) : desc) + '</small></span>' +
          (done ? (k === champ ? '<span class="st-end">' + stars(PG.starsOf(P, 'champ:' + e.id).filter(Boolean).length) : '') + '<span class="pill ok">' + icon('check') + ' ' + t('home.missions.done') + '</span>' + (k === champ ? '</span>' : '') : '<span class="go">' + icon(locked ? 'lock' : 'arrow') + '</span>') + '</button>';
      }).join('') + goldenTile(e, co) + '</div>' +
      '<aside class="reward-card glass"><div class="eyebrow">' + t(info.done ? 'journey.keep' : 'journey.thePrize') + '</div>' +
      '<div class="vign">' + snap(VIGN.trio(e.set, felt, sheen), 320, 200, medal('piece:k', e.colors[0], e.colors[1])) + '</div>' +
      '<h3>' + esc(set.name) + '</h3><p class="muted">' + esc(set.story) + '</p>' +
      '<ul class="reward-list">' + eraRewards(e).map(rewardRow).join('') + '</ul></aside></div>' +
      VARIANTS.filter((v) => v.era === e.id && v.status === 'ready').map((v) => '<button class="tile wide var-tile" data-era-variant="' + v.id + '"><span class="ic face">' + faceImg(co) + '</span><span><span class="eyebrow">' + t('journey.var.eyebrow', { when: varText(v, 'when') }) + '</span><b>' + esc(t('journey.var.play', { name: varName(v) })) + '</b><small>' + esc(t('journey.var.learn', { tagline: varText(v, 'tagline'), coach: COACH.name })) + '</small></span><span class="go">' + icon('arrow') + '</span></button>').join('') +
      '</div></div>');
    hydrate();
    wireLinks();
    document.querySelectorAll('[data-era-variant]').forEach((b) => { b.onclick = () => { AU.unlock(); AU.play('tap'); go('variant', b.dataset.eraVariant); }; });
    document.querySelectorAll('[data-stage]').forEach((b) => { b.onclick = () => { AU.unlock(); AU.play('tap'); runStage(e, +b.dataset.stage); }; });
    const gb = $('era-golden'); if (gb) gb.onclick = () => { AU.unlock(); AU.play('tap'); goldenRematch(e); };
    guideSay(eraGuideKey(e));
    return {};
  };
  // The Golden Rematch: open once all three stars against the era's champion are earned. The other
  // colour, a level stronger where the plan allows; won with no undo or hint, it wins the gold trophy.
  function goldenTile(e, co) {
    const P = state.progress, champ = e.stages.length - 1;
    if (!PG.journeyInfo(P, e.id).stages[champ]) return '';
    const open = PG.goldenOpen(P, e.id), won = (P.trophies || {})[e.id];
    return '<button class="stage golden' + (won ? ' done' : open ? ' next' : '') + '" id="era-golden"' + (open ? '' : ' disabled') + '>' +
      '<span class="badge-ic">' + icon('trophy') + '</span>' +
      '<span><span class="k">' + t('journey.golden') + '</span><h4>' + esc(t('journey.goldenTitle', { name: co.name })) + '</h4><small>' + esc(open ? t('journey.goldenDesc', { name: co.name }) : t('journey.goldenLocked')) + '</small></span>' +
      (won ? '<span class="pill gold">' + icon('trophy') + ' ' + t('journey.trophy') + '</span>' : '<span class="go">' + icon(open ? 'arrow' : 'lock') + '</span>') + '</button>';
  }
  function goldenRematch(e) {
    const s = e.stages[e.stages.length - 1], P = state.progress;
    const level = Math.max(s.level, Math.min(s.level + 1, P.premium ? 7 : 3));
    startGame({ mode: 'ai', color: (s.color || 'white') === 'white' ? 'black' : 'white', level, tc: 'none', fen: '', rival: eraCoach(e), look: { set: e.set, board: e.board, room: e.room }, journey: { era: e.id, stage: e.stages.length - 1 }, golden: true });
  }
  function runStage(e, k) {
    const s = e.stages[k];
    const journey = { era: e.id, stage: k };
    if (s.kind === 'tale') return taleModal(e, k);
    if (s.kind === 'lesson') return go('lesson', { journey });
    if (s.kind === 'puzzles') return go('puzzle', { list: stagePuzzles(s), title: stageTitle(e, k), intro: s.intro, journey });
    if (s.kind === 'endgame') return startDojo(s.endgame.id, journey);
    if (s.kind === 'champion') return startGame({ mode: 'ai', color: s.color || 'white', level: s.level, tc: 'none', fen: '', rival: eraCoach(e), look: { set: e.set, board: e.board, room: e.room }, journey });
  }
  // Each era names its own puzzles, none of which a Learn lesson or another era uses.
  const stagePuzzles = (s) => s.puzzles.map((id) => PUZZLES.find((p) => p.id === id)).filter(Boolean);
  // Marks a stage done and shows what it brought. Finishing the champion completes the era.
  function stageDone(journey) {
    const e = eraById(journey.era);
    const res = PG.journeyStage(state.progress, journey.era, journey.stage, Date.now());
    save();
    if (res.eraDone) setTimeout(() => eraDoneModal(e, res), 400);
    else celebrate(res);
    return res;
  }
  function eraDoneModal(e, res, game) {
    const ach = (game ? game.achievements : []).concat(res.achievements || []);
    const lu = Math.max(res.levelUp || 0, (game && game.levelUp) || 0), unl = ((game && game.unlocked) || []).concat(res.unlocked || []);
    const co = eraCoach(e), set = setInfo(e.set) || { name: e.set };
    const [felt, sheen] = eraFelt(e);
    AU.play('levelUp');
    AU.event('lesson.passed');
    const m = modal('<div class="result-hero">' +
      '<div class="vign sm">' + snap(VIGN.trio(e.set, felt, sheen), 360, 220, medal('piece:k', e.colors[0], e.colors[1])) + '</div>' +
      '<div class="stamp-moment" role="img" aria-label="' + esc(t('journey.stamped', { place: eraText(e, 'place') })) + '"><img src="' + stampSrc(e) + '" alt=""><span>' + esc(t('journey.stamped', { place: eraText(e, 'place') })) + '</span></div>' +
      '<span class="result-badge win">' + t('journey.eraDone', { n: ROMAN[CAMPAIGN.eras.indexOf(e)] }) + '</span><h2 class="result-title">' + esc(set.name) + '</h2>' +
      '<p class="quote"><b>' + esc(fullName(co)) + '</b>“' + esc(sayLine(co, 'win')) + '”</p>' +
      '<ul class="reward-list">' + eraRewards(e).map(rewardRow).join('') + '</ul>' +
      (ach.length ? '<div class="unlocks">' + ach.map((a) => '<span class="pill gold">★ ' + esc(achName(a)) + '</span>').join('') + '</div>' : '') +
      '<div class="row mid"><button class="btn" id="ed-map">' + icon('journey') + ' ' + t('journey.map') + '</button><button class="btn primary" id="ed-use">' + icon('check') + ' ' + t('journey.useSet') + '</button></div></div>', { cls: 'narrow', onClose() { if (lu) setTimeout(() => levelUpModal(lu, unl), 300); } });
    hydrate(m);
    m.querySelector('#ed-map').onclick = () => { m.close(); go('journey'); };
    m.querySelector('#ed-use').onclick = () => {
      // the new set only; its board and room are offered on the Collection page, not put on unasked
      const own = eraRewards(e).find((it) => it.category === 'pieces');
      if (own) PG.equip(state.progress, own);
      save(); applyLook(); m.close(); toast(t('journey.setToast', { set: esc(set.name) })); go('collection', 'pieces');
      if (own) offerMatches(own);
    };
    // the level-up card waits until the era card is closed, so the stamp moment has the stage
    celebrate(Object.assign({}, res, { achievements: [], missions: (game && game.missions || []).concat(res.missions || []), coins: (res.coins || 0) + ((game && game.coins) || 0), levelUp: 0, seasonTier: 0, unlocked: [] }), true);
  }
  // The story: parchment pages read aloud, then one question.
  function taleModal(e, k) {
    const s = e.stages[k], co = eraCoach(e);
    let page = 0, solved = !!PG.journeyInfo(state.progress, e.id).stages[k];
    const m = modal('<div class="parch"><div class="head"><img src="' + face(co) + '" alt=""><div><div class="k">' + esc(eraName(e)) + ' · ' + esc(eraWhen(e)) + '</div><h2>' + esc(stageTitle(e, k)) + '</h2></div>' +
      '<div class="tl-tools"><button class="tl-btn" id="tl-again" aria-label="' + t('common.guide.again') + '" title="' + t('common.guide.again') + '">' + icon('replay') + '</button><button class="tl-btn" id="tl-voice" data-voice="' + esc(co.name) + '"></button></div></div>' +
      '<div id="tl-body"></div><div class="nav"><span class="pdots" id="tl-dots"></span><span class="grow"></span><button class="btn" id="tl-prev">' + icon('prev') + ' ' + t('common.back') + '</button><button class="btn primary" id="tl-next">' + t('common.next') + '</button></div></div>',
    { cls: 'tale', onClose() {
      AU.hush();
      // the era page shows the stage done once the story's Back step is gone, however the story was
      // closed (Finish, Escape, a tap outside or the browser's Back)
      if (m.dataset.won && state.screen === 'era') setTimeout(() => { if (state.screen === 'era' && state.screenArg === e.id) go('era', e.id); }, 80);
    } });
    routedModal('tale', { era: e.id, stage: k }, m);
    const body = m.querySelector('#tl-body'), next = m.querySelector('#tl-next'), prev = m.querySelector('#tl-prev');
    const line = () => (page < s.pages.length ? s.pages[page] : s.quiz.q);
    voiceIcon(m.querySelector('#tl-voice'), co.name);
    m.querySelector('#tl-voice').onclick = () => { AU.unlock(); setVoice(!state.settings.narration, true); if (state.settings.narration) AU.tale(e.id, line()); };
    m.querySelector('#tl-again').onclick = () => { AU.unlock(); if (!state.settings.narration) setVoice(true, true); AU.tale(e.id, line()); };
    function render() {
      m.querySelector('#tl-dots').innerHTML = s.pages.concat([0]).map((_, j) => '<i' + (j <= page ? ' class="on"' : '') + '></i>').join('');
      prev.disabled = page === 0;
      AU.hush();
      if (page < s.pages.length) {
        body.innerHTML = '<p class="text">' + esc(s.pages[page]) + '</p>';
        next.hidden = false; next.textContent = t(page === s.pages.length - 1 ? 'journey.question' : 'common.next');
        if (state.settings.narration) AU.tale(e.id, s.pages[page]);
        return;
      }
      body.innerHTML = '<p class="text q">' + esc(s.quiz.q) + '</p><div class="opts">' + s.quiz.options.map((o, j) => '<button data-o="' + j + '">' + esc(o) + '</button>').join('') + '</div><div id="tl-ex"></div>';
      next.hidden = !solved; next.textContent = t('common.finish');
      if (state.settings.narration) AU.tale(e.id, s.quiz.q);
      body.querySelectorAll('[data-o]').forEach((b) => {
        b.onclick = () => {
          const right = +b.dataset.o === s.quiz.answer;
          b.classList.add(right ? 'right' : 'wrong');
          b.disabled = true;
          AU.play(right ? 'correct' : 'wrong');
          body.querySelector('#tl-ex').innerHTML = '<p class="explain">' + '<b>' + t(right ? 'journey.yes' : 'journey.notQuite') + '</b> ' + esc(right ? s.quiz.explain : t('journey.tryAgain')) + '</p>';
          if (!right) return;
          body.querySelectorAll('[data-o]').forEach((x) => { x.disabled = true; });
          next.hidden = false;
          if (state.settings.narration) AU.tale(e.id, s.quiz.explain);
          if (!solved) { solved = true; m.dataset.won = '1'; stageDone({ era: e.id, stage: k }); }   // saved now: Esc or a tap outside keeps it
        };
      });
    }
    prev.onclick = () => { if (page > 0) { page--; AU.play('tap'); render(); } };
    next.onclick = () => {
      AU.play('tap');
      if (page < s.pages.length) { page++; render(); return; }
      m.close();
    };
    render();
  }

  // ---------------------------------------------------------------- learn, puzzles, training
  const subnav = (cur) => academyNav(ACADEMY_OF[cur] || cur);
  const stars = (n) => '<span class="stars" aria-label="' + t('learn.stars', { n }) + '">' + [1, 2, 3].map((k) => k <= n ? '★' : '<span class="off">★</span>').join('') + '</span>';
  const locked = (item) => item.access === 'premium' && !state.progress.premium;
  // Each lesson's own 3D picture: pieces, arrows and target rings on a velvet plinth, in the player's
  // own set (lessons.json "art"). A drawn medal in the chapter's colours shows until it is rendered.
  function lessonArt(l, size) {
    if (!l.art) return '';
    const set = equippedSet();
    const spec = { kind: 'vignette', felt: l.art.felt, sheen: l.art.sheen, fov: 21, items: l.art.items.map((it) => (it.kind ? it : Object.assign({ set }, it))) };
    const lead = l.art.items.find((it) => !it.kind);
    return '<span class="node-art">' + snap(spec, size, size, medal('piece:' + (lead ? lead.type : 'k'), l.art.sheen, l.art.felt)) + '</span>';
  }
  SCREENS.learn = function () {
    idleBoard();
    const P = state.progress;
    const nl = nextLesson();
    const due = PG.dueReviews(P).filter((id) => { const l = LESSONS.lessons.find((x) => x.id === id); return l && lessonOpen(l); });
    const total = LESSONS.lessons.length, done = LESSONS.lessons.filter((l) => P.lessons[l.id]).length;
    mount('<div class="page"><div class="page-in">' + subnav('learn') +
      pageHead(t('learn.eyebrow'), t('learn.title'), t('learn.sub', { n: done, of: total }),
        due.length ? '<button class="btn outline" id="l-review">' + icon('refresh') + ' ' + t(due.length > 1 ? 'learn.reviewsDue' : 'learn.reviewDue', { n: due.length }) + '</button>' : '') +
      '<div class="bar path-bar"><i style="width:' + Math.round(done / total * 100) + '%"></i></div>' +
      '<div class="learn-next">' + placementTile() + courseTile() +
      (nl ? '<button class="tile wide" id="l-next"><span class="ic face">' + faceImg(COACH) + '</span><span><span class="eyebrow">' + t('learn.now', { n: nl.chapter }) + '</span><b>' + esc(nl.title) + '</b><small>' + esc(nl.objectives.join(' · ')) + '</small></span><span class="go">' + icon('arrow') + '</span></button>' : '') + '</div>' +
      '<div class="chapters">' + LESSONS.chapters.map((ch) => {
        const ls = LESSONS.lessons.filter((l) => l.chapter === ch.n);
        const n = ls.filter((l) => P.lessons[l.id]).length;
        const lock = ch.access !== 'free' && !P.premium;
        return '<section class="chapter glass"><header><span class="cn">' + ch.n + '</span><div><h3>' + esc(ch.title) + (lock ? ' <span class="pill lock">' + icon('lock') + ' ' + t('common.premium') + '</span>' : '') + '</h3><div class="meta">' + t('learn.chapterDone', { n, of: ls.length }) + '</div></div>' +
          '<div class="bar"><i style="width:' + Math.round(n / ls.length * 100) + '%"></i></div></header><div class="lessons">' +
          ls.map((l) => {
            const r = P.lessons[l.id];
            return '<button class="node' + (r ? ' done' : '') + (nl && nl.id === l.id ? ' next' : '') + '" data-lesson="' + l.id + '"' + (lock ? ' disabled' : '') + '>' + lessonArt(l, 72) + '<span><b>' + esc(l.title) + '</b><small>' + esc(l.objectives[0]) + '</small></span>' +
              (r ? stars(r.stars) : '<small>' + t('learn.min', { n: l.minutes }) + '</small>') + '</button>';
          }).join('') + '</div></section>';
      }).join('') + '</div></div></div>');
    wireLinks(); hydrate(null, true);
    document.querySelectorAll('[data-lesson]').forEach((b) => { b.onclick = () => { AU.unlock(); AU.play('tap'); go('lesson', b.dataset.lesson); }; });
    if ($('l-next')) $('l-next').onclick = () => { AU.unlock(); AU.play('tap'); go('lesson', nl.id); };
    if ($('l-course')) $('l-course').onclick = () => { AU.unlock(); AU.play('tap'); go('lesson', $('l-course').dataset.id); };
    if ($('l-review')) $('l-review').onclick = () => { AU.unlock(); go('lesson', due[0]); };
    $('l-place').onclick = () => { AU.unlock(); AU.play('tap'); if (P.placement) placementOffer('learn'); else go('lesson', { placement: true, from: 'learn' }); };
    return {};
  };

  // The lesson in parts (the three phases of chess), shown beside the placement test.
  function courseTile() {
    const l = LESSONS.lessons.find((x) => x.course && lessonOpen(x));
    if (!l) return '';
    const rec = state.progress.courses[l.id], n = rec ? l.parts.filter((p) => rec.parts[p]).length : 0;
    return '<button class="tile wide course" id="l-course" data-id="' + l.id + '"><span class="ic art">' + lessonArt(l, 64) + '</span><span><span class="eyebrow">' + esc(t('learn.ph.course', { n: l.parts.length })) + '</span><b>' + esc(I18N.text(l.title)) + '</b><small>' +
      esc(n ? t('learn.ph.partsDone', { n, of: l.parts.length }) : I18N.text(l.objectives[0])) + '</small></span><span class="go">' + icon('arrow') + '</span></button>';
  }
  function placementTile() {
    const r = state.progress.placement;
    const ch = r && LESSONS.chapters.find((c) => c.n === r.chapter);
    return '<button class="tile wide" id="l-place"><span class="ic"><img src="' + medal(PLACE_ART[r ? r.chapter - 1 : 0], '#ffd27a', '#b8862b') + '" alt=""></span><span><span class="eyebrow">' + t('learn.place.eyebrow') + '</span>' +
      (r ? '<b>' + t('learn.place.score', { n: r.score, of: r.total, ch: ch.n }) + '</b><small>' + t('learn.place.again', { title: esc(ch.title) }) + '</small>'
        : '<b>' + t('learn.place.before') + '</b><small>' + t('learn.place.text', { n: PLACEMENT.questions.length, min: PLACEMENT.minutes, coach: COACH.name }) + '</small>') +
      '</span><span class="go">' + icon(r ? 'refresh' : 'arrow') + '</span></button>';
  }
  const THEMES = [['fork', 'piece:n'], ['pin', 'piece:b'], ['skewer', 'piece:r'], ['discoveredAttack', 'piece:q'], ['hangingPiece', 'piece:p'], ['mate', 'piece:k']];
  const themeName = (th) => { const m = /^mateIn(\d)$/.exec(th); if (m) return +m[1] === 1 ? t('learn.mateIn1') : t('learn.mateInN', { n: +m[1] }); return I18N.has('learn.theme.' + th) ? t('learn.theme.' + th) : th; };
  const themePuzzles = (th) => PUZZLES.filter((p) => th === 'mate' ? p.themes.some((x) => x.startsWith('mateIn')) : p.themes.includes(th));
  SCREENS.puzzles = function () {
    idleBoard();
    const P = state.progress, set = equippedSet();
    const daily = dailyPuzzle();
    const plan = trainingPlan();
    mount('<div class="page"><div class="page-in">' + subnav('puzzles') +
      pageHead(t('learn.sub.puzzles'), t('learn.sub.puzzles'), t('learn.puzzlesSub'), '<div class="meter">' + icon('star') + '<b>' + t('learn.rating', { n: '<em>' + I18N.num(P.stats.puzzles.rating) + '</em>' }) + '</b><span class="faint">' + t('learn.solved', { n: I18N.num(P.stats.puzzles.solved) }) + '</span><span class="faint">' + t('learn.streakMeter', { n: I18N.num(P.stats.puzzles.streak || 0), best: I18N.num(P.stats.puzzles.bestStreak || 0) }) + '</span></div>') +
      sec('play', t('learn.startSolving')) +
      '<div class="lux-row three">' +
      lux({ id: 'z-daily', feature: !dailyDone(), art: snap(VIGN.fork(set), 240, 150, medal('piece:n', '#1f5a3e', '#0b2418')), title: t('home.daily'), text: !daily ? t('home.dailyNone') : dailyDone() ? t('home.dailyDone') : t('learn.dailyText', { n: daily.rating }) }) +
      lux({ id: 'z-rated', art: snap(VIGN.duo(set), 240, 150, medal('piece:q', '#5b4a8a', '#2c2248')), title: t('learn.trainer'), text: t('learn.trainerText', { n: PUZZLES.length }) }) +
      lux({ id: 'z-plan', art: faceImg(COACH), title: t('learn.plan'), text: plan.summary }) +
      '</div>' +
      sec('crown', t('learn.mates'), t('learn.matesSub')) +
      '<div class="mate-sets">' + [1, 2, 3, 4, 5].map((n) => {
        const all = mateSet(n), r = (P.mates || {})[n] || { solved: [] }, done = all.filter((p) => r.solved.includes(p.id)).length;
        return '<button class="mate-set glass" data-mate="' + n + '"' + (all.length ? '' : ' disabled') + '><span class="ms-art">' + snap(MATE_ART(n, set), 150, 120, medal('piece:' + 'kqrbn'[n - 1], MATE_FELT[n - 1][0], '#1a0a10')) + '<b class="ms-n">' + n + '</b></span>' +
          '<span class="ms-t"><b>' + esc(t(n === 1 ? 'learn.mateIn1' : 'learn.mateInN', { n })) + '</b><small>' + t('learn.mateDone', { n: done, of: all.length }) + '</small></span>' +
          '<span class="bar"><i style="width:' + Math.round(done / Math.max(1, all.length) * 100) + '%"></i></span></button>';
      }).join('') + '</div>' +
      sec('puzzle', t('learn.themes')) +
      '<div class="cards">' + THEMES.map(([th, art]) => { const c = themePuzzles(th).length; return '<button class="tile" data-theme="' + th + '"' + (c ? '' : ' disabled') + '><span class="ic"><img src="' + medal(art, '#a3294f', '#4a0c1e', { ring: false }) + '" alt=""></span><b>' + themeName(th) + '</b><small>' + esc(t('learn.themeText.' + th)) + ' ' + (c === 1 ? '' : t('learn.nPuzzles', { n: c }) + ' · ') + t('learn.mateDone', { n: themePuzzles(th).filter((p) => (P.stats.puzzles.done || []).includes(p.id)).length, of: c }) + '</small><span class="go">' + icon('arrow') + '</span></button>'; }).join('') + '</div>' +
      '</div></div>');
    hydrate();
    wireLinks();
    $('z-daily').onclick = () => { AU.unlock(); const d = dailyPuzzle(); if (d) go('puzzle', { list: [d], daily: true, title: t('learn.dailyPuzzle') }); };
    $('z-rated').onclick = () => { AU.unlock(); go('puzzle', { rated: true, title: t('learn.trainerTitle') }); };
    $('z-plan').onclick = () => { AU.unlock(); go('puzzle', { theme: plan.theme, rated: true, title: t('learn.planTitle', { name: plan.name }) }); };
    document.querySelectorAll('[data-theme]').forEach((b) => { b.onclick = () => { AU.unlock(); go('puzzle', { theme: b.dataset.theme, rated: true, title: b.querySelector('b').textContent }); }; });
    document.querySelectorAll('[data-mate]').forEach((b) => { b.onclick = () => { AU.unlock(); AU.play('tap'); const n = +b.dataset.mate; go('puzzle', { mate: n, title: t(n === 1 ? 'learn.mateIn1' : 'learn.mateInN', { n }) }); }; });
    return {};
  };
  // Checkmate in N: the set, easiest first. Its picture has one attacker for each move to find.
  // Checkmate in N puzzles accept any move that still mates in time, proved by the same exact
  // search that made them (mates.js); off the stored line the defence is the one that lasts longest.
  const MS = ChacklateMates(E);
  const mateOf = (pz) => { const th = (pz.themes || []).find((x) => /^mateIn\d$/.test(x)); return th ? +th.slice(6) : 0; };
  // Puzzles a lesson, an era or the placement test already uses stay out of the sets, so nothing
  // there is a repeat (the same rule as chess-core/tools/puzzle-quality.js namedIds).
  const NAMED = new Set(JSON.stringify([LESSONS, CAMPAIGN, PLACEMENT]).match(/puzzle\.[0-9a-fm][0-9a-f]{9,}/g) || []);
  const mateSet = (n) => PUZZLES.filter((p) => p.themes.includes('mateIn' + n) && !NAMED.has(p.id)).sort((a, b) => a.rating - b.rating);
  const MATE_FELT = [['#5c1428', '#c06a80'], ['#14304a', '#7a9cc8'], ['#173a2a', '#6aa88a'], ['#3a2414', '#c8a47a'], ['#2a2440', '#9a8cc8']];
  const MATE_ART = (n, set) => {
    const pcs = ['q', 'r', 'n', 'b', 'p'].slice(0, n);
    const xs = pcs.map((_, i) => (pcs.length === 1 ? 0.45 : -0.05 + (i / (pcs.length - 1)) * 0.95));
    const felts = MATE_FELT[n - 1];
    return { kind: 'vignette', felt: felts[0], sheen: felts[1], items: [{ set, type: 'k', side: 'b', x: -0.62, z: -0.1, tilt: 1.2, y: 0.36, rot: 0.5 }].concat(pcs.map((type, i) => ({ set, type, side: 'w', x: xs[i], z: i % 2 ? -0.32 : 0.28, rot: type === 'n' ? -1.2 : 0.2 }))) };
  };
  // Personalised plan: the motif that has cost you the most in reviewed games and puzzles.
  function trainingPlan() {
    const counts = state.progress.seen.motifs || {};
    const order = Object.entries(counts).sort((a, b) => b[1] - a[1]);
    if (!order.length) return { theme: null, name: t('learn.mix'), summary: t('learn.planNone') };
    const [th] = order[0];
    return { theme: th, name: themeName(th), summary: t('learn.planText', { theme: themeName(th).toLowerCase() }) };
  }
  function noteMotif(theme) { const m = state.progress.seen.motifs || (state.progress.seen.motifs = {}); m[theme] = (m[theme] || 0) + 1; }

  function gameRow(h, i) {
    const who = h.mode === 'ai' ? persona(h.level) : null;
    return '<button class="row-item" data-game="' + i + '"><span class="res ' + h.result + '">' + (h.result === '-' ? '-' : t('learn.result.' + h.result)) + '</span>' +
      '<span class="gr">' + (who ? '<img class="portrait mini" src="' + face(who) + '" alt="">' : '') + '<span><b>' + (who ? t('learn.vs', { name: esc(oppFull(who)) }) : t(h.mode === 'online' ? 'learn.online' : 'learn.local')) + '</b><small>' +
      esc(REASON_TEXT[h.reason] || h.reason || '') + ' · ' + t('learn.moves', { n: Math.ceil(h.plies / 2) }) + ' · ' + esc(I18N.date(new Date(h.date))) + '</small></span></span><span class="pill">' + icon('eye') + ' ' + t('learn.review') + '</span></button>';
  }
  function wireGames(list) {
    document.querySelectorAll('[data-game]').forEach((b) => {
      b.onclick = () => {
        const h = list[+b.dataset.game];
        if (h.ucis && h.ucis.length) go('review', { start: h.start || E.START_FEN, ucis: h.ucis, side: h.color || WHITE, title: h.mode === 'ai' ? t('learn.vs', { name: persona(h.level).name }) : t(h.mode === 'online' ? 'learn.online' : 'learn.local'), level: h.level, outcome: h.result, summary: true });
      };
    });
  }
  // The Training page's way into Progress: the rating now, its little line, and the record.
  function progressTeaser() {
    const V = PG.perfView(state.progress, 0), r = V.rating.slice(-20);
    const spark = r.length >= 2 ? (() => { const lo = Math.min(...r.map((p) => p.v)), hi = Math.max(...r.map((p) => p.v)); return '<svg class="spark" viewBox="0 0 200 50" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="currentColor" stroke-width="2" points="' + r.map((p, i) => (i / (r.length - 1) * 200).toFixed(1) + ',' + (46 - (p.v - lo) / Math.max(1, hi - lo) * 42).toFixed(1)).join(' ') + '"/></svg>'; })() : '';
    return '<button class="pg-teaser glass" id="t-progress">' + skillIcon('advantage', 'pg-ic big') + '<span class="tx"><b>' + t('learn.pg.title') + '</b><small>' + t('learn.pg.teaser') + '</small></span>' +
      '<span class="nums"><span><small>' + t('learn.pg.rating') + '</small><b>' + I18N.num(V.ratingNow) + '</b></span><span><small>' + t('learn.pg.games') + '</small><b>' + I18N.num(V.wdl.w) + '–' + I18N.num(V.wdl.d) + '–' + I18N.num(V.wdl.l) + '</b></span></span>' + spark + '<span class="go">' + icon('arrow') + '</span></button>';
  }
  SCREENS.training = function () {
    idleBoard();
    const P = state.progress, set = equippedSet();
    const mastered = Object.values(P.openings).filter((r) => r.mastered).length;
    const dojoStars = ENDGAMES.reduce((a, d) => a + (P.dojo[d.id] ? P.dojo[d.id].stars : 0), 0);
    mount('<div class="page"><div class="page-in">' + subnav('training') +
      pageHead(t('learn.sub.training'), t('learn.sub.training'), t('learn.trainingSub')) +
      progressTeaser() +
      sec('play', t('learn.train')) +
      '<div class="lux-row three">' +
      lux({ id: 't-open', art: snap(VIGN.opening(set), 240, 150, medal('piece:b', '#2f4f8a', '#14243e')), title: t('learn.lab'), text: t('learn.labText', { n: OPENINGS.length, m: mastered }) }) +
      lux({ id: 't-dojo', art: snap(VIGN.endgame(set), 240, 150, medal('piece:k', '#5b4a8a', '#2c2248')), title: t('learn.dojo'), text: t('learn.dojoText', { n: ENDGAMES.length, s: dojoStars, of: ENDGAMES.length * 3 }) }) +
      lux({ id: 't-review', art: snap(VIGN.review(set), 240, 150, medal('piece:q', '#8a5a2a', '#3a1e0e')), title: t('learn.reviews'), text: t(P.history.length ? 'learn.reviewsText' : 'learn.reviewsNone') }) +
      '</div>' +
      sec('bulb', t('learn.coachSec')) +
      '<div class="list">' +
      '<button class="row-item" id="t-coach"><span class="sg">' + icon('chart') + '</span><span><b>' + t('learn.coachProfile') + '</b><br><small>' + t('learn.coachProfileText') + '</small></span></button>' +
      '<button class="row-item" id="t-words"><span class="sg">' + icon('book') + '</span><span><b>' + t('learn.coachWords') + '</b><br><small>' + t('learn.coachWordsText') + '</small></span></button>' +
      '</div>' +
      sec('refresh', t('learn.recent')) +
      '<div class="list">' + (P.history.length ? P.history.slice(0, 6).map(gameRow).join('') : '<p class="muted">' + t('learn.recentNone') + '</p>') + '</div>' +
      '</div></div>');
    hydrate();
    wireLinks();
    wireGames(P.history);
    $('t-open').onclick = () => { AU.unlock(); AU.play('tap'); go('openings'); };
    $('t-dojo').onclick = () => { AU.unlock(); AU.play('tap'); go('dojo'); };
    $('t-review').onclick = () => { AU.play('tap'); go('profile', 'games'); };
    $('t-coach').onclick = () => { AU.unlock(); AU.play('tap'); profileModal(); };
    $('t-progress').onclick = () => { AU.unlock(); AU.play('tap'); go('progress'); };
    $('t-words').onclick = () => { AU.unlock(); AU.play('tap'); glossaryModal(); };
    return {};
  };

  // ---------------------------------------------------------------- skill trainers
  // Thirteen trainers (trainers.json). Each has a lesson in Learn's last chapter and a practice
  // round of positions found in engine self-play, scored 0 to 100. Every round's score is kept
  // day by day (PG.trainerFinished), which is what the progress charts draw.
  const trainerById = (id) => TRAINERS.trainers.find((x) => x.id === id);
  const trainerLesson = (tr) => LESSONS.lessons.find((l) => l.id === tr.lesson);
  // Trainers come with Premium; without it each trainer still gives one free round a day.
  const trainerPremium = (tr) => { const l = trainerLesson(tr); const ch = l && LESSONS.chapters.find((c) => c.n === l.chapter); return !!ch && ch.access !== 'free' && !state.progress.premium; };
  const trainerFreeUsed = (tr) => ((state.progress.trainers[tr.id] || {}).log || []).some((e) => e.d === PG.today());
  const trainerLocked = (tr) => trainerPremium(tr) && trainerFreeUsed(tr);
  // A small line of the last ten days' scores.
  function spark(log) {
    const pts = log.slice(-10);
    if (pts.length < 2) return '';
    const w = 120, h = 34, step = w / (pts.length - 1);
    const xy = pts.map((e, i) => [Math.round(i * step), Math.round(h - 3 - (e.s / 100) * (h - 6))]);
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><polyline points="' + xy.map((p) => p.join(',')).join(' ') + '"/><circle cx="' + xy[xy.length - 1][0] + '" cy="' + xy[xy.length - 1][1] + '" r="3"/></svg>';
  }
  // Other screens (the progress page) look for this to link straight into a trainer round.
  SCREENS.trainer = (id) => SCREENS.lesson({ trainer: id });
  SCREENS.trainers = function () {
    idleBoard();
    const P = state.progress;
    const tried = TRAINERS.trainers.filter((tr) => (P.trainers[tr.id] || {}).rounds).length;
    const prem = TRAINERS.trainers.some(trainerPremium);
    // What a trainer is, in three steps, and (without Premium) how much of it is free.
    const how = '<div class="tr-how glass"><ol>' + [1, 2, 3].map((k) => '<li><b>' + k + '</b><span>' + esc(t('learn.tr.how' + k, { coach: COACH.name })) + '</span></li>').join('') + '</ol>' +
      (prem ? '<div class="tr-free"><p>' + icon('crown') + '<span>' + esc(t('learn.tr.freeNote')) + '</span></p><button class="btn small gold" id="tr-store">' + t('learn.tr.seePremium') + '</button></div>' : '') + '</div>';
    mount('<div class="page"><div class="page-in">' + subnav('trainers') +
      pageHead(t('learn.sub.trainers'), t('learn.tr.title'), t('learn.tr.sub', { coach: COACH.name }), meter(tried, TRAINERS.trainers.length, t('learn.tr.tried'))) + how +
      '<div class="trainers">' + TRAINERS.trainers.map((tr) => {
        const r = P.trainers[tr.id] || { best: 0, rounds: 0, log: [] };
        const l = trainerLesson(tr), paid = trainerPremium(tr), lock = trainerLocked(tr), lessonLock = !!(l && lockedLesson(l.id));
        const lastS = r.log.length ? r.log[r.log.length - 1].s : null;
        return '<article class="trainer glass' + (lock ? ' locked' : '') + '">' + (l ? lessonArt(l, 96) : '') +
          '<div class="tr-body"><h3>' + esc(trName(tr)) + '</h3><p>' + esc(I18N.text(tr.line)) + '</p>' +
          '<div class="tr-score">' + (r.rounds ? '<b>' + lastS + '</b><small>' + t('learn.tr.best', { n: r.best }) + '</small>' + spark(r.log) : '<small>' + t('learn.tr.new') + '</small>') + '</div>' +
          '</div>' + (paid ? '<span class="tr-pass' + (lock ? ' used' : '') + '">' + esc(t(lock ? 'learn.tr.freeUsed' : 'learn.tr.freeToday')) + '</span>' : '') +
          '<div class="tr-go"><button class="btn primary small" data-tr="' + tr.id + '">' + icon(lock ? 'lock' : 'play') + ' ' + t('learn.tr.practise') + '</button>' +
          (l ? '<button class="btn outline small" data-trl="' + l.id + '">' + icon(lessonLock ? 'lock' : 'learn') + ' ' + t('learn.tr.lesson') + '</button>' : '') + '</div></article>';
      }).join('') + '</div></div></div>');
    wireLinks(); hydrate(null, true);
    const ts = $('tr-store'); if (ts) ts.onclick = () => { AU.play('tap'); go('store'); };
    document.querySelectorAll('[data-tr]').forEach((b) => { b.onclick = () => { AU.unlock(); AU.play('tap'); go('lesson', { trainer: b.dataset.tr }); }; });
    document.querySelectorAll('[data-trl]').forEach((b) => { b.onclick = () => { AU.unlock(); AU.play('tap'); go('lesson', { id: b.dataset.trl, back: 'trainers' }); }; });
    return {};
  };
  const trName = (tr) => I18N.text(tr.name);
  // The same board with the other side to move: "if it were their turn, what would they play?"
  function theirTurn(fen) {
    const f = fen.split(' ');
    f[1] = f[1] === 'w' ? 'b' : 'w'; f[3] = '-';
    return f.join(' ');
  }
  // One practice round: six positions, ones not seen lately first.
  function trainerRound(tr) {
    const P = state.progress;
    const rec = P.trainers[tr.id] || {};
    const seen = new Set(rec.seen || []);
    const pick = (pool, n) => {
      const all = (TRAINERS.items[pool] || []).slice();
      const fresh = shuffled(all.filter((x) => !seen.has(x.id))), old = shuffled(all.filter((x) => seen.has(x.id)));
      return fresh.concat(old).slice(0, n);
    };
    const prompt = (k) => t('learn.tr.p.' + k);
    const move = (x, extra) => Object.assign({ type: x.mate ? 'mate' : 'move', fen: x.fen, answers: x.answers, checked: !!x.checked, last: x.last, item: x.id, note: x.note, prompt: prompt(tr.id) }, extra || {});
    if (tr.id === 'three-sixty') return pick(tr.pool, 3).flatMap((x) => [move(x, { fen: theirTurn(x.fen), answers: [x.threat], their: true, last: null, prompt: prompt('threat') }), move(x, { item: null, prompt: prompt('stop') })]);
    if (tr.id === 'intuition') return pick(tr.pool, tr.round).map((x) => move(x, { options: shuffled(x.options), seconds: tr.seconds }));
    if (tr.id === 'retry') {
      const mine = (P.mistakes || []).slice(0, tr.round).map((m) => ({ type: 'move', fen: m.fen, answers: [m.best], played: m.played, mistake: m.fen, prompt: prompt('retry') }));
      return mine.concat(pick(tr.pool, Math.max(0, tr.round - mine.length)).map((x) => move(x, { played: x.played, prompt: prompt('retryOthers') })));
    }
    return pick(tr.pool, tr.round).map((x) => move(x, { seconds: tr.seconds, blind: tr.blind }));
  }

  // ---------------------------------------------------------------- Progress over time
  // The player's own dashboard: the practice rating, won / drawn / lost, and eight skills scored
  // from Rooky's review of each game (progress.js perfView). Kept on this device; the dashed
  // lines are the animal friends' strengths and Rooky's grade bars, never other players.
  const SKILL_ART = { opening: ['n', '#2f4f8a', '#14243e'], tactics: ['q', '#7a3f9a', '#2e1440'], endgame: ['k', '#2f7a52', '#0f2e1d'], advantage: ['r', '#b07a22', '#4a2c08'],
    resourcefulness: ['b', '#1f7f86', '#0b3236'], defence: ['p', '#4a5a8a', '#1a2140'], blunders: ['q', '#a8344e', '#3e0f1c'], time: ['k', '#8a6a2a', '#33240a'] };
  const skillName = (id) => t('learn.pg.sk.' + id);
  const skillIcon = (id, cls) => { const a = SKILL_ART[id]; return '<img class="' + (cls || 'pg-ic') + '" src="' + medal('piece:' + a[0], a[1], a[2]) + '" alt="">'; };
  const signed = (n) => (n > 0 ? '+' : n < 0 ? '−' : '±') + I18N.num(Math.abs(n));
  // A smooth line chart: pts [{v}], lines [{v, cls, label}]. Points are spread evenly by game.
  function lineChart(pts, o) {
    // past eight games the line is a three-game running average, so one odd game does not spike it
    // (the last point stays as it is, so the line ends at the value the legend gives)
    if (pts.length > 8) pts = pts.map((p, i) => { if (i === pts.length - 1) return p; const w = pts.slice(Math.max(0, i - 1), i + 2); return { t: p.t, v: Math.round(w.reduce((a, q) => a + q.v, 0) / w.length) }; });
    const W = o.w || 320, H = 150, L = 34, R = 30, T = 12, B = 24;
    const vals = pts.map((p) => p.v).concat((o.lines || []).map((l) => l.v));
    let lo = Math.min(...vals), hi = Math.max(...vals);
    if (o.min !== undefined) lo = Math.min(lo, o.min);
    if (o.max !== undefined) hi = Math.max(hi, o.max);
    // four round grid lines: a tick that is a whole number of steps, covering the values with a margin
    const step = o.step || 5, pad = (hi - lo) * 0.08 + step / 2;
    const tick = step * Math.max(1, Math.ceil((hi - lo + 2 * pad) / 3 / step));
    lo = Math.floor((lo - pad) / tick) * tick;
    if (o.clamp) lo = Math.max(o.clamp[0], Math.min(lo, o.clamp[1] - 3 * tick));
    hi = lo + 3 * tick;
    const x = (i) => L + (pts.length < 2 ? (W - L - R) / 2 : i / (pts.length - 1) * (W - L - R));
    const y = (v) => T + (1 - (v - lo) / Math.max(1, hi - lo)) * (H - T - B);
    let grid = '';
    for (let k = 0; k <= 3; k++) { const v = lo + (hi - lo) * k / 3, yy = y(v).toFixed(1); grid += '<line class="gl" x1="' + L + '" x2="' + (W - R) + '" y1="' + yy + '" y2="' + yy + '"/><text class="ax" x="' + (L - 6) + '" y="' + (+yy + 3.5) + '" text-anchor="end">' + I18N.num(Math.round(v)) + '</text>'; }
    const refs = (o.lines || []).map((l) => '<line class="ref ' + l.cls + '" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(l.v).toFixed(1) + '" y2="' + y(l.v).toFixed(1) + '"/>').join('');
    let path = '';
    if (pts.length >= 2) {
      const P = pts.map((p, i) => [x(i), y(p.v)]);
      path = 'M' + P[0][0].toFixed(1) + ' ' + P[0][1].toFixed(1);
      for (let i = 0; i < P.length - 1; i++) {   // Catmull-Rom as cubic Béziers, kept inside the chart
        const p0 = P[i - 1] || P[i], p1 = P[i], p2 = P[i + 1], p3 = P[i + 2] || p2;
        const c1y = Math.max(T, Math.min(H - B, p1[1] + (p2[1] - p0[1]) / 6)), c2y = Math.max(T, Math.min(H - B, p2[1] - (p3[1] - p1[1]) / 6));
        path += ' C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ' ' + c1y.toFixed(1) + ' ' + (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ' ' + c2y.toFixed(1) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
      }
    }
    const last = pts[pts.length - 1], lx = x(pts.length - 1), ly = y(last.v);
    const d0 = I18N.date(new Date(pts[0].t), { day: 'numeric', month: 'short' }), d1 = I18N.date(new Date(last.t), { day: 'numeric', month: 'short' });
    return '<svg class="pg-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(o.label || '') + '">' + grid + refs +
      (path ? '<path class="you" d="' + path + '"/>' : '') + '<circle class="dot" cx="' + lx.toFixed(1) + '" cy="' + ly.toFixed(1) + '" r="4"/>' +
      '<text class="val" x="' + Math.min(W - 4, lx + 6).toFixed(1) + '" y="' + (ly - 8).toFixed(1) + '" text-anchor="' + (lx > W - R - 2 ? 'end' : 'start') + '">' + I18N.num(last.v) + '</text>' +
      '<text class="ax" x="' + L + '" y="' + (H - 6) + '">' + esc(d0) + '</text>' + (pts.length > 1 ? '<text class="ax" x="' + (W - R) + '" y="' + (H - 6) + '" text-anchor="end">' + esc(d1) + '</text>' : '') + '</svg>';
  }
  const legend = (items) => '<div class="pg-legend">' + items.map(([cls, text]) => '<span class="' + cls + '"><i></i>' + esc(text) + '</span>').join('') + '</div>';
  // Won / drawn / lost as a ring with the total in the middle.
  function wdlRing(w) {
    const n = w.w + w.d + w.l, r = 46, C = 2 * Math.PI * r;
    let at = 0;
    const arc = (v, cls) => { if (!v) return ''; const len = v / n * C, gap = n > v ? 2 : 0; const s = '<circle class="' + cls + '" cx="60" cy="60" r="' + r + '" stroke-dasharray="' + Math.max(0.1, len - gap).toFixed(2) + ' ' + C.toFixed(2) + '" stroke-dashoffset="' + (-at).toFixed(2) + '"/>'; at += len; return s; };
    return '<svg class="pg-ring" viewBox="0 0 120 120" aria-hidden="true"><g transform="rotate(-90 60 60)"><circle class="bg" cx="60" cy="60" r="' + r + '"/>' + arc(w.w, 'w') + arc(w.d, 'd') + arc(w.l, 'l') + '</g>' +
      '<text x="60" y="62" text-anchor="middle" class="n">' + I18N.num(n) + '</text><text x="60" y="80" text-anchor="middle" class="u">' + esc(t('learn.pg.gamesWord')) + '</text></svg>';
  }
  // Practice for a skill: its trainer when the game has trainers, else its lesson or page.
  function skillPractice(id) {
    const p = PG.PRACTICE_FOR[id];
    AU.unlock(); AU.play('tap');
    if (p.trainer && SCREENS.trainer && !lockedLesson({ trainer: p.trainer })) return go('trainer', p.trainer);
    if (p.screen) return go(p.screen);
    if (p.lesson && lessonFor(p.lesson)) go('lesson', lessonFor(p.lesson));
  }
  const PERIODS = [7, 30, 0];
  SCREENS.progress = function (arg) {
    idleBoard();
    const P = state.progress;
    const days = PERIODS.includes(arg) ? arg : PERIODS.includes(state.settings.pgDays) ? state.settings.pgDays : 30;
    const V = PG.perfView(P, days);
    const periodBtns = '<div class="pg-period" role="group" aria-label="' + t('learn.pg.period') + '">' + PERIODS.map((d) => '<button data-days="' + d + '"' + (d === days ? ' aria-pressed="true"' : ' aria-pressed="false"') + '>' + t('learn.pg.days.' + (d || 'all')) + '</button>').join('') + '</div>';
    let body;
    if (!PG.perfOf(P).games.length) {
      body = '<section class="panel glass pg-empty">' + skillIcon('opening', 'pg-ic big') + '<p>' + t('learn.pg.none') + '</p><button class="btn primary" data-nav="play">' + icon('play') + ' ' + t('learn.pg.play') + '</button></section>';
    } else {
      const friend = (b) => b && t('learn.pg.friend', { name: persona(b.level).name, n: I18N.num(b.r) });
      const rLines = [V.below && { v: V.below.r, cls: 'lo' }, V.above && { v: V.above.r, cls: 'hi' }].filter(Boolean);
      const rPts = V.rating.length ? V.rating : [{ t: Date.now(), v: V.ratingNow }];
      const badge = (n) => (n === null || n === undefined ? '' : '<span class="pg-badge ' + (n > 0 ? 'up' : n < 0 ? 'down' : '') + '" aria-label="' + t('learn.pg.change', { n: signed(n) }) + '">' + signed(n) + '</span>');
      const top = '<div class="pg-top">' +
        '<section class="pg-card glass pg-rating"><header><h3>' + t('learn.pg.rating') + '</h3>' + badge(V.rating.length ? V.ratingChange : null) + '</header>' +
        lineChart(rPts, { w: innerWidth > 760 ? 520 : 320, lines: rLines, step: 50, label: t('learn.pg.rating') }) +
        legend([['you', t('learn.pg.you', { n: I18N.num(V.ratingNow) })], V.below && ['lo', friend(V.below)], V.above && ['hi', friend(V.above)]].filter(Boolean)) +
        '<p class="fine">' + t('learn.pg.ratingNote') + '</p></section>' +
        '<section class="pg-card glass pg-games"><header><h3>' + t('learn.pg.games') + '</h3></header><div class="pg-wdl">' + wdlRing(V.wdl) +
        '<dl><div class="w"><dt>' + t('learn.pg.won') + '</dt><dd>' + I18N.num(V.wdl.w) + '</dd></div><div class="d"><dt>' + t('learn.pg.drawn') + '</dt><dd>' + I18N.num(V.wdl.d) + '</dd></div><div class="l"><dt>' + t('learn.pg.lost') + '</dt><dd>' + I18N.num(V.wdl.l) + '</dd></div></dl></div>' +
        (V.games.length ? '' : '<p class="fine">' + t('learn.pg.quiet') + '</p>') + '</section></div>';
      const focus = V.focus ? '<section class="pg-focus glass">' + faceImg(COACH) + '<p>' + t('learn.pg.focus', { coach: esc(COACH.name), skill: '<b>' + esc(skillName(V.focus)) + '</b>' }) + '</p><button class="btn primary small" data-practice="' + V.focus + '">' + t('learn.pg.practice') + '</button></section>' : '';
      const card = (k) => {
        const lines = [{ v: PG.SKILL_LINES.strong, cls: 'hi' }, { v: PG.SKILL_LINES.solid, cls: 'lo' }];
        const chart = k.pts.length ? lineChart(k.pts, { lines, step: 10, clamp: [0, 100], label: skillName(k.id) }) + legend([['you', t('learn.pg.you', { n: I18N.num(k.avg) })], ['hi', t('learn.pg.strong', { n: I18N.num(PG.SKILL_LINES.strong) })], ['lo', t('learn.pg.solid', { n: I18N.num(PG.SKILL_LINES.solid) })]])
          : '<div class="pg-wait"><p>' + t(k.id === 'time' ? 'learn.pg.noClock' : 'learn.pg.noScore') + '</p></div>';
        return '<section class="pg-card glass pg-skill"><header>' + skillIcon(k.id) + '<h3>' + esc(skillName(k.id)) + '</h3>' + badge(k.change) + '</header>' + chart +
          '<div class="pg-acts"><button class="btn small" data-details="' + k.id + '">' + t('learn.pg.details') + '</button><button class="btn small primary" data-practice="' + k.id + '">' + t('learn.pg.practice') + '</button></div></section>';
      };
      body = top + focus + sec('chart', t('learn.pg.skills')) + '<p class="fine pg-sub">' + t('learn.pg.skillsSub') + '</p>' + '<div class="pg-grid">' + PG.SKILLS.map((id) => card(V.skills[id])).join('') + '</div>';
    }
    mount('<div class="page"><div class="page-in pg">' +
      pageHead(t('learn.sub.training'), t('learn.pg.title'), t('learn.pg.sub'), periodBtns) + body +
      '<p class="fine pg-private">' + icon('lock') + ' ' + t('learn.pg.private') + '</p></div></div>');
    wireLinks();
    document.querySelectorAll('[data-days]').forEach((b) => { b.onclick = () => { AU.play('tap'); state.settings.pgDays = +b.dataset.days; save(); go('progress', +b.dataset.days); }; });
    document.querySelectorAll('[data-practice]').forEach((b) => { b.onclick = () => skillPractice(b.dataset.practice); });
    document.querySelectorAll('[data-details]').forEach((b) => { b.onclick = () => { AU.play('tap'); skillDetails(V.skills[b.dataset.details], days); }; });
    return {};
  };
  // One skill up close: what it measures, the numbers, and the games behind it.
  function skillDetails(k, days) {
    const stat = (label, v) => '<div><small>' + label + '</small><b>' + (v === null || v === undefined ? '–' : I18N.num(v)) + '</b></div>';
    const games = PG.perfOf(state.progress).games;
    const recent = k.pts.slice(-6).reverse().map((p) => {
      const e = games.find((x) => x.t === p.t) || {};
      const who = e.m === 'a' ? persona(e.lv || 0) : null;
      return '<li><span class="res ' + ({ w: 'win', d: 'draw', l: 'loss' }[e.res] || '') + '">' + t('learn.result.' + ({ w: 'win', d: 'draw', l: 'loss' }[e.res] || 'draw')) + '</span><span class="gr">' +
        (who ? t('learn.vs', { name: esc(oppFull(who)) }) : t('learn.online')) + '<small>' + esc(I18N.date(new Date(p.t))) + '</small></span><b>' + I18N.num(p.v) + '</b></li>';
    }).join('');
    const tlog = PG.trainerLog && PG.PRACTICE_FOR[k.id].trainer ? PG.trainerLog(state.progress, PG.PRACTICE_FOR[k.id].trainer) : null;
    const tBest = tlog && typeof tlog.best === 'number' && tlog.rounds > 0 ? '<p class="fine">' + t('learn.pg.trainerBest', { n: I18N.num(tlog.best) }) + '</p>' : '';
    const m = modal('<div class="pg-det-h">' + skillIcon(k.id, 'pg-ic big') + '<div><div class="eyebrow">' + t('learn.pg.days.' + (days || 'all')) + '</div><h2>' + esc(skillName(k.id)) + '</h2></div></div>' +
      '<p>' + t('learn.pg.what.' + k.id) + '</p>' +
      '<div class="pf-stats">' + stat(t('learn.pg.avg'), k.avg) + stat(t('learn.pg.best'), k.best) + stat(t('learn.pg.last'), k.last) + stat(t('learn.pg.count'), k.pts.length) + '</div>' + tBest +
      (recent ? '<div class="label set-h">' + t('learn.pg.recent') + '</div><ul class="pg-recent">' + recent + '</ul>' : '<p class="muted">' + t(k.id === 'time' ? 'learn.pg.noClock' : 'learn.pg.noScore') + '</p>') +
      '<div class="row"><button class="btn" data-close>' + t('common.done') + '</button><button class="btn primary" id="pg-go">' + t('learn.pg.practice') + '</button></div>', { x: true, cls: 'narrow' });
    m.querySelector('#pg-go').onclick = () => { m.close(); skillPractice(k.id); };
  }

  // Endgame dojo: play known endgames against full-strength defence, scored against a par.
  SCREENS.dojo = function () {
    idleBoard();
    const P = state.progress;
    const goalText = (g) => t('learn.goal.' + g);
    mount('<div class="page"><div class="page-in">' +
      '<button class="backlink" data-nav="training">' + icon('back') + ' ' + t('learn.sub.training') + '</button>' +
      pageHead(t('learn.sub.training'), t('learn.dojoTitle'), t('learn.dojoSub')) +
      '<div class="list">' + ENDGAMES.map((d) => {
        const r = P.dojo[d.id];
        return '<button class="row-item" data-eg="' + d.id + '"' + (locked(d) ? ' disabled' : '') + '><span class="sg">' + icon(d.goal === 'draw' ? 'draw' : d.goal === 'promote' ? 'pawn' : 'crown') + '</span><span><b>' + esc(d.name) + '</b><br><small>' + esc(tx('learn.level.' + String(d.level).toLowerCase(), d.level)) + ' · ' + goalText(d.goal) + (d.goal === 'draw' ? ' ' + t('learn.forMoves', { n: d.par }) : ' · ' + t('learn.par', { n: d.par })) + (r && r.best ? ' · ' + t('learn.best', { n: r.best }) : '') + '</small></span>' +
          (locked(d) ? '<span class="pill lock">' + icon('lock') + ' ' + t('common.premium') + '</span>' : stars(r ? r.stars : 0)) + '</button>';
      }).join('') + '</div></div></div>');
    wireLinks();
    document.querySelectorAll('[data-eg]').forEach((b) => { b.onclick = () => { AU.unlock(); AU.play('tap'); startDojo(b.dataset.eg); }; });
    return {};
  };
  // The dojo's endgames, plus the ones that live only inside an era.
  const endgameById = (id) => ENDGAMES.find((x) => x.id === id) || CAMPAIGN.eras.flatMap((e) => e.stages).map((s) => s.endgame).find((d) => d && d.id === id);
  function startDojo(id, journey) {
    const d = endgameById(id);
    const side = E.positionFrom(d.fen, []).side;
    startGame({ mode: 'ai', color: side === WHITE ? 'white' : 'black', level: 7, tc: 'none', fen: d.fen, dojo: id, journey: journey || null, look: journey ? eraLook(journey.era) : null });
    coachSay(d.tip, [[t('common.gotIt'), 'dismiss']]);
  }
  const eraLook = (id) => { const e = eraById(id); return e ? { set: e.set, board: e.board, room: e.room } : null; };
  // Called after every move of a dojo game. Returns true once the attempt is decided.
  function dojoCheck(G, info) {
    const d = endgameById(G.setup.dojo);
    if (!d || G.dojoDone) return false;
    const g = G.g, me = G.human, o = g.outcome;
    const firstMine = E.positionFrom(g.startFen, []).side === me;
    const mine = g.moves.filter((_, i) => (i % 2 === 0) === firstMine).length;
    let ok = null, why = '';
    if (o) {
      const w = o.result === '1-0' ? WHITE : o.result === '0-1' ? BLACK : 0;
      ok = w === me || (!w && d.goal === 'draw');
      // lost by resigning (or another way than mate): say that, not "checkmated"
      const lost = o.reason === 'resignation' ? t('play.why.youResigned') : o.reason !== 'checkmate' && REASON_TEXT[o.reason] ? REASON_TEXT[o.reason] + I18N.stop : t('learn.dj.mated');
      why = ok ? t(w ? 'learn.dj.mate' : 'learn.dj.drawn') : w ? lost : t('learn.dj.slip', { reason: REASON_TEXT[o.reason] || t('learn.dj.draw') });
    } else if (info && info.captured && Math.sign(info.captured) === me && Math.abs(info.captured) === E.P && d.goal === 'promote') { ok = false; why = t('learn.dj.pawnLost'); }
    else if (info && info.promo && Math.sign(info.mover) === me && d.goal === 'promote') {
      ok = !C.isHanging(g.pos, E.to88(info.to));
      why = t(ok ? 'learn.dj.promoted' : 'learn.dj.queenHangs');
    } else if (info && info.promo && Math.sign(info.mover) === -me && !C.isHanging(g.pos, E.to88(info.to))) { ok = false; why = t('learn.dj.theyPromoted'); }   // a new queen the player takes at once is no loss
    else if (d.goal === 'draw' && mine >= d.par && g.pos.side === me) { ok = true; why = t('learn.dj.held', { n: d.par }); }
    if (ok === null) return false;
    G.dojoDone = true;
    if (!o) g.finish(ok === (me === WHITE) ? '1-0' : '0-1', 'dojo');
    const res = PG.dojoFinished(state.progress, d, ok, mine);
    save(); renderHud();
    AU.play(ok ? 'win' : 'loss');
    if (ok) { view.celebrate('win', -1, null, -1); AU.event('dojo.won'); }
    const j = G.setup.journey, e = j && eraById(j.era);
    const next = ENDGAMES[ENDGAMES.indexOf(d) + 1];
    const m = modal('<div class="result-hero">' + faceImg(e ? eraCoach(e) : COACH) + '<span class="result-badge' + (ok ? ' win' : ' loss') + '">' + (e ? esc(eraName(e)) : t('learn.dojoTitle')) + '</span><h2 class="result-title">' + t(ok ? 'learn.dj.goal' : 'learn.dj.notThisTime') + '</h2>' +
      '<p class="sub">' + esc(why) + ' ' + (ok && d.goal !== 'draw' ? t('learn.dj.score', { n: mine, par: d.par }) : '') + '</p>' + (ok ? '<p class="big-stars">' + stars(res.stars) + '</p>' : '<p class="sub">' + esc(d.tip) + '</p>') +
      '<div class="row mid">' + (e ? '<button class="btn" id="dj-era">' + icon('journey') + ' ' + t('learn.dj.backTo', { era: esc(eraName(e)) }) + '</button>' : '<button class="btn" id="dj-list">' + t('learn.dj.all') + '</button>') +
      '<button class="btn' + (ok ? '' : ' primary') + '" id="dj-again">' + t('common.tryAgain') + '</button>' +
      (!e && ok && next && !locked(next) ? '<button class="btn primary" id="dj-next">' + t('learn.dj.next', { name: esc(next.name) }) + '</button>' : '') + '</div></div>');
    const on = (id, fn) => { const b = m.querySelector(id); if (b) b.onclick = () => { m.close(); fn(); }; };
    on('#dj-list', () => go('dojo'));
    on('#dj-era', () => go('era', e.id));
    on('#dj-again', () => startDojo(d.id, j));
    on('#dj-next', () => startDojo(next.id));
    celebrate(res);
    if (ok && j) stageDone(j);
    return true;
  }

  // Opening lab: pick a line and drill it until it is automatic.
  SCREENS.openings = function (tab) {
    idleBoard();
    const P = state.progress;
    let side = tab || 'white';
    mount('<div class="page"><div class="page-in">' +
      '<button class="backlink" data-nav="training">' + icon('back') + ' ' + t('learn.sub.training') + '</button>' +
      pageHead(t('learn.sub.training'), t('learn.labTitle'), t('learn.labSub')) +
      '<div class="tabs" role="tablist"><button role="tab" data-side="white">' + icon('pawn') + ' ' + t('learn.asWhite') + '</button><button role="tab" data-side="black">' + icon('pawn') + ' ' + t('learn.asBlack') + '</button></div>' +
      '<div class="list" id="ol"></div></div></div>');
    wireLinks();
    const draw = () => {
      document.querySelectorAll('[data-side]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.side === side)));
      $('ol').innerHTML = OPENINGS.filter((o) => o.side === side).map((o) => {
        const r = P.openings[o.id];
        return '<button class="row-item" data-op="' + o.id + '"' + (locked(o) ? ' disabled' : '') + '><span class="pill">' + esc(o.eco) + '</span><span><b>' + esc(o.name) + '</b><br><small>' + esc(o.summary) + '</small></span>' +
          (locked(o) ? '<span class="pill lock">' + icon('lock') + ' ' + t('common.premium') + '</span>' : r && r.mastered ? '<span class="pill gold">' + icon('check') + ' ' + t('learn.mastered') + '</span>' : '<small>' + (r ? t('learn.clean', { n: r.clean }) : t('learn.moves', { n: Math.ceil(o.moves.length / 2) })) + '</small>') + '</button>';
      }).join('');
      document.querySelectorAll('[data-op]').forEach((b) => { b.onclick = () => { AU.unlock(); AU.play('tap'); go('drill', b.dataset.op); }; });
    };
    document.querySelectorAll('[data-side]').forEach((b) => { b.onclick = () => { side = b.dataset.side; AU.play('tap'); draw(); routeSync('openings', side); }; });
    draw();
    return {};
  };

  // ---------------------------------------------------------------- collection
  const CAT_ORDER = ['pieces', 'board', 'room', 'avatar', 'frame', 'capture', 'victory', 'trail', 'clock'];
  const CAT_ICON = { pieces: 'pawn', board: 'grid', room: 'home', avatar: 'profile', frame: 'frame', capture: 'sparkle', victory: 'trophy', trail: 'wave', clock: 'clock' };
  const rarity = (it) => (I18N.has('collection.rarity.' + it.rarity) ? t('collection.rarity.' + it.rarity) : it.rarity);
  const eraOfRoom = (r) => CAMPAIGN.eras.find((e) => e.room === r) || null;
  // Acquire: things a grown-up can get in the store (Premium, and the Season Pass track). Everything
  // else is earned, and the pop-over says how instead.
  const canAcquire = (it) => it.unlock.type === 'premium' || (it.unlock.type === 'season' && it.unlock.track === 'pass');
  const coinsNow = (it) => PG.coinOffer(state.progress, it).ok;   // a level reward in reach of the player's Choco Coins
  function acquire(it, after) {
    if (coinsNow(it)) buyWithCoins(it, after); else if (it.unlock.type === 'season') go('season'); else go('store', 'premium');
  }
  // How to get an earned item, in a child's words, and where to go to do it.
  function howToGet(it) {
    const u = it.unlock, P = state.progress;
    if (u.type === 'level') return { text: t('collection.get.level', { n: u.level, now: PG.levelFor(P.xp).level }), go: ['play'], label: t('collection.get.play') };
    if (u.type === 'achievement') {
      const a = PG.ACHIEVEMENTS.find((x) => x.id === u.achievement);
      return { text: a ? t('collection.get.badge', { name: achName(a), desc: achDesc(a) }) : unlockText(it) + '.', go: ['play'], label: t('collection.get.play') };
    }
    if (u.type === 'journey') {
      const e = eraById(u.era);
      return { text: e ? t('collection.get.journey', { coach: eraCoach(e).name, era: eraName(e) }) : unlockText(it) + '.', go: e ? ['era', e.id] : ['journey'], label: t('collection.get.goThere') };
    }
    if (u.type === 'season') return { text: t(u.track === 'pass' ? 'collection.get.seasonPass' : 'collection.get.season', { n: u.tier }), go: ['season'], label: t('collection.get.seeSeason') };
    if (u.type === 'premium') return { text: t('collection.get.premium'), go: ['store', 'premium'], label: t('collection.get.seePremium') };
    return { text: t('collection.get.yours'), go: null };
  }
  function equipItem(it, after) {
    if (!PG.equip(state.progress, it)) return false;
    save(); applyLook(); AU.play('select'); toast(t('collection.equippedToast', { name: esc(it.name) })); renderNav();
    offerMatches(it, after);
    return true;
  }
  // A set, board or room equips only itself. If its suite's other two are owned and not in use,
  // the player is asked; nothing is ticked, and only what they tick is added.
  function offerMatches(it, after) {
    const list = PG.suiteMatches(state.progress, it);
    if (!list.length) return;
    const m = modal('<h2>' + t('collection.match.title') + '</h2><p class="fine">' + t('collection.match.text', { name: esc(it.name) }) + '</p>' +
      '<div class="match-list">' + list.map((x) => '<label class="toggle"><span>' + t('collection.match.' + x.category, { name: esc(x.name) }) + '</span><input type="checkbox" data-cat="' + x.category + '"></label>').join('') + '</div>' +
      '<div class="row mt-18"><button class="btn" id="mt-skip">' + t('collection.match.skip') + '</button><button class="btn primary" id="mt-use">' + icon('check') + ' ' + t('collection.match.apply') + '</button></div>', { cls: 'narrow', x: true });
    const use = m.querySelector('#mt-use');
    const sync = () => { use.disabled = !m.querySelector('.match-list input:checked'); };
    m.querySelectorAll('.match-list input').forEach((c) => { c.onchange = sync; }); sync();
    m.querySelector('#mt-skip').onclick = () => { AU.play('tap'); m.close(); };
    use.onclick = () => {
      const cats = [...m.querySelectorAll('.match-list input:checked')].map((c) => c.dataset.cat);
      if (cats.length) { PG.equip(state.progress, it, cats); save(); applyLook(); AU.play('select'); renderNav(); }
      m.close(); if (after) after();
    };
  }
  // The round drawn buttons on a card: View always, then Equip or Acquire when they apply.
  function cardActs(it, un, on) {
    const b = (act, ic, label, tip) => '<button class="round sm" data-act="' + act + '" aria-label="' + esc(label) + '" title="' + esc(tip) + '">' + icon(ic) + '</button>';
    return b('view', 'eye', t('collection.view', { name: it.name }), tip('collection.view', { coach: COACH.name })) +
      (un && !on ? b('equip', 'check', t('collection.equipName', { name: it.name }), tip('collection.equip')) : '') +
      (!un && coinsNow(it) ? b('get', 'bag', t('collection.acquireName', { name: it.name }), tip('collection.coins', { n: I18N.num(PG.coinPrice(it)), coins: t('common.coins') })) :
        !un && canAcquire(it) ? b('get', 'bag', t('collection.acquireName', { name: it.name }), tip(it.unlock.type === 'season' ? 'collection.pass' : 'collection.store')) : '');
  }
  // What Rooky says about each item (packages/content/pitches.json): the clip and its words.
  const PITCH = typeof CHACKLATE_PITCH !== 'undefined' ? CHACKLATE_PITCH : {};
  let pitchTalk = null;   // the open pop-over hears when Rooky stops, or someone else starts talking
  AU.onTalk((on, what) => { if (pitchTalk) pitchTalk(on, what); });
  function soundArt(pack) {
    const h = { wood: [5, 9, 6, 11, 7, 4, 8, 10, 6, 4], soft: [3, 5, 4, 6, 5, 3, 4, 5, 3, 2], marble: [8, 12, 7, 13, 9, 6, 11, 12, 8, 5], glass: [6, 10, 13, 8, 12, 9, 13, 7, 10, 6] }[pack] || [5, 8, 6, 9, 7, 5, 8, 9, 6, 4];
    const bars = h.map((v, i) => '<rect x="' + (38 + i * 13) + '" y="' + (80 - v * 3.6) + '" width="7" height="' + (v * 7.2) + '" rx="3.5" fill="url(#g)"/>').join('');
    return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 160"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="#e8c27a"/><stop offset="1" stop-color="#8a5a1e"/></linearGradient></defs>' + bars + '</svg>');
  }
  // Every chess set has a signature colour (lapis for the Pharaoh's set, cinnabar for the Ming):
  // its pedestal is covered in it and its card glows with it.
  const setTint = (id) => { const s = setInfo(id); return (s && s.tint) || '#50341f'; };
  const tintStyle = (it) => (it.category === 'pieces' ? ' style="--tint:' + ART.lit(setTint(it.data.set), 0.1) + '"' : '');
  // The picture for an item: real renders for sets, boards and rooms, drawn art for the rest.
  // The 3D scene for a set, board or room: the card picture, and the live model on its card.
  function itemSpec(it) {
    const d = it.data || {};
    if (it.category === 'pieces') { const t = setTint(d.set); return Object.assign(VIGN.trio(d.set, ART.dim(t, 0.3), ART.lit(t, 0.55)), { r: 1.32 }); }
    if (it.category === 'board') return { kind: 'board', board: d.board };
    if (it.category === 'room' && view.rooms()[d.room]) return { kind: 'room', room: d.room };
    // an emblem avatar turns on the stage on a velvet plinth in its colours (phones build it a little
    // coarser so it opens quickly); the animal friends show their Blender portrait instead
    if (it.category === 'avatar' && /^emblem:/.test(d.art || '')) {
      const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
      return { kind: 'avatar', art: d.art, felt: d.to, sheen: d.from, detail: touch ? 'play' : 'stage' };
    }
    // a piece avatar is the medal's gold piece itself
    if (it.category === 'avatar' && /^piece:[kqrbnp]$/.test(d.art || '')) return { kind: 'piece', set: 'regency', type: d.art.slice(6), side: 'w', gild: '#ffd27a' };
    return null;
  }
  // The grid's pictures use the pieces' table detail: at card size it looks the same, and the
  // full sculpt took several times as long to build and draw. big: the museum card's picture;
  // cardPic: show the grid card's picture there (already drawn, while the live model loads).
  function itemArt(it, big, cardPic) {
    const d = it.data || {};
    const W = big && !cardPic ? 520 : 260, H = big && !cardPic ? 360 : 180, shown = big && cardPic ? [520, 360] : null;
    const spec = itemSpec(it);
    if (spec && !(big && !cardPic)) spec.detail = 'play';
    if (it.category === 'pieces') return snap(spec, W, H, medal('piece:k', '#8a5a2a', '#2a1408'), 'fit', shown);
    if (it.category === 'board') return snap(spec, W, H, medal('emblem:crown', '#5c3a1e', '#1e120a'), 'cover', shown);
    if (it.category === 'room') {
      const e = eraOfRoom(d.room);
      // a room from no era has no drawn view: a gold rook medal stands in, never an empty card
      const fallback = e ? ART.bannerUri(e.landmark, { from: e.colors[0], to: e.colors[1] }) : medal('piece:r', '#5c3a1e', '#1e120a');
      return spec ? snap(spec, W, H, fallback, 'cover', shown) : '<img class="cover" src="' + fallback + '" alt="">';
    }
    if (it.category === 'avatar') return '<img class="port" src="' + medal(d.art, d.from, d.to) + '" alt="">';
    if (it.category === 'frame') return avatarHtml(big ? 'xl' : 'lg', PG.equipped(state.progress, 'avatar').id, it.id);
    if (it.category === 'capture' || it.category === 'victory' || it.category === 'trail') return fxImg(it, 'cover fx');
    if (it.category === 'clock') return '<img class="cover" src="' + ART.clockUri(d) + '" alt="">';
    return '<img class="cover" src="' + soundArt(d.pack) + '" alt="">';
  }
  SCREENS.collection = function (cat) {
    idleBoard();
    const P = state.progress;
    let active = CAT_ORDER.includes(cat) ? cat : 'pieces', q = '', filter = 'all';
    const owned = () => CATALOG.items.filter((i) => PG.isUnlocked(P, i)).length;
    mount('<div class="page"><div class="page-in">' +
      pageHead(t('common.nav.collection'), t('collection.title'), t('collection.sub'), '<span id="c-meter">' + meter(owned(), CATALOG.items.length, t('collection.collected')) + '</span>') +
      '<div class="cats glass" role="tablist">' + CAT_ORDER.map((c) => '<button role="tab" data-cat="' + c + '">' + icon(CAT_ICON[c]) + '<span>' + t('collection.cat.' + c) + '</span></button>').join('') + '</div>' +
      '<div class="col-tools"><label class="search">' + icon('search') + '<input id="c-q" type="search" placeholder="' + t('collection.search') + '" autocomplete="off" aria-label="' + t('collection.search') + '"></label>' +
      '<div class="seg" id="c-f">' + ['all', 'owned', 'locked'].map((v, k) => '<label><input type="radio" name="cf" value="' + v + '"' + (k ? '' : ' checked') + '><span>' + t('collection.filter.' + v) + '</span></label>').join('') + '</div></div>' +
      '<div class="items" id="items"></div>' +
      '</div></div>');
    wireLinks();
    function render() {
      document.querySelectorAll('[data-cat]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.cat === active)));
      const words = q.toLowerCase().split(/\s+/).filter(Boolean);
      const items = CATALOG.items.filter((i) => (words.length ? true : i.category === active) &&
        words.every((w) => (i.name + ' ' + i.desc + ' ' + I18N.text(i.desc) + ' ' + i.category + ' ' + catName(i.category)).toLowerCase().includes(w)) &&
        (filter === 'all' || (filter === 'owned') === PG.isUnlocked(P, i)));
      $('items').innerHTML = items.length ? items.map((it) => {
        const un = PG.isUnlocked(P, it), on = PG.equipped(P, it.category).id === it.id;   // what is really in use (a lapsed Premium look falls back)
        return '<div class="item' + (on ? ' on' : '') + (un ? '' : ' locked') + '" data-item="' + it.id + '"><button class="sw" aria-label="' + t('collection.view', { name: esc(it.name) }) + '"' + tintStyle(it) + '>' + itemArt(it) + '</button>' +
          '<span class="rar ' + it.rarity + '">' + rarity(it) + '</span>' +
          '<div class="ib"><b>' + esc(it.name) + '</b><span class="d">' + esc(it.desc) + '</span><span class="st">' +
          (un ? '<span>' + (on ? icon('check') + ' ' + t('collection.equipped') : t('collection.filter.owned')) + '</span>' : '<span class="lk">' + icon('lock') + ' ' + esc(unlockText(it)) + '</span>') +
          '<span class="acts">' + cardActs(it, un, on) + '</span></span></div></div>';
      }).join('') : '<p class="muted">' + t('collection.none') + '</p>';
      hydrate($('items'), true);
      // JongClub's cards: round drawn buttons (View, Acquire, Equip), and the whole card opens View.
      $('items').querySelectorAll('.item').forEach((el) => {
        el.onclick = (e) => {
          const it = PG.item(el.dataset.item), act = e.target.closest('[data-act]');
          AU.play('tap'); AU.unlock();
          if (act && act.dataset.act === 'equip') { equipItem(it, render); render(); } else if (act && act.dataset.act === 'get') acquire(it, render); else itemModal(it, render, items);
        };
      });
      $('c-meter').innerHTML = meter(owned(), CATALOG.items.length, t('collection.collected'));
    }
    document.querySelectorAll('[data-cat]').forEach((b) => { b.onclick = () => { active = b.dataset.cat; q = ''; $('c-q').value = ''; AU.play('tap'); render(); routeSync('collection', active); }; });
    $('c-q').oninput = (e) => { q = e.target.value; render(); };
    $('c-f').onchange = (e) => { filter = e.target.value; render(); };
    render();
    return { refresh: render };
  };
  // The museum card: the story of a set and of each of its pieces, or an item's details.
  // list: the items on show, so the arrows, the arrow keys and a swipe step through them.
  function itemModal(it, after, list) {
    const P = state.progress;
    list = list && list.includes(it) ? list : [it];
    let at = list.indexOf(it), live = null;
    const many = list.length > 1;
    // Rooky's round face sits by the close button, like JongClub's narrator: he says his piece about
    // each item as it opens (if the voice is on), his face pulses while he talks, and a tap on it
    // says it again or stops him. The speaker beside it is the game's one voice switch.
    const m = modal('<div class="mu-rooky"><button class="narrator" id="mu-say"><img src="' + face(COACH) + '" alt=""></button>' +
      '<button class="gd-btn" id="mu-voice" data-voice="' + esc(COACH.name) + '"></button></div>' +
      '<div class="museum"><div class="stagecol"><div class="stagebox" id="mu-stage"></div>' +
      (many ? '<button class="round mu-nav prev" aria-label="' + t('collection.prevItem') + '">' + icon('prev') + '</button><button class="round mu-nav next" aria-label="' + t('collection.nextItem') + '">' + icon('next') + '</button><span class="mu-count" id="mu-count"></span>' : '') +
      '</div><div id="mu-info"></div></div>', { cls: 'wide museum-card', x: true, onClose: () => { document.removeEventListener('keydown', keys, true); if (live) live.stop(); quiet(); pitchTalk = null; } });
    const stageEl = m.querySelector('#mu-stage'), info = m.querySelector('#mu-info'), sayBtn = m.querySelector('#mu-say');
    let talk = 0, talkingNow = false;
    function talkState(on) {
      talkingNow = on;
      m.querySelector('.mu-rooky').classList.toggle('speaking', on);
      sayBtn.setAttribute('aria-label', t(on ? 'collection.rooky.stopLabel' : 'collection.rooky.again', { coach: COACH.name }));
      sayBtn.title = tip(on ? 'collection.rooky.stop' : 'collection.rooky', { coach: COACH.name });
    }
    // (a new item's word cuts the last one short: its stop comes first, then the new start)
    pitchTalk = (on, what) => { if (on && what === 'pitch') { if (!talkingNow) talkState(true); } else if (talkingNow) talkState(false); };
    function pitch(it) {
      const p = PITCH[it.id];
      const my = ++talk;
      if (!p || !state.settings.narration || !AU.canTalk()) { talkState(false); return; }
      talkState(true);
      AU.pitch(p.src, p.text).then(() => { if (my === talk) talkState(false); });
    }
    function quiet() { talk++; if (talkingNow) { AU.hush(); talkState(false); } }
    sayBtn.onclick = () => {
      AU.unlock();
      if (talkingNow) { quiet(); return; }
      if (!state.settings.narration) setVoice(true, true);
      pitch(list[at]);
    };
    m.querySelector('#mu-voice').onclick = () => { AU.unlock(); talk++; setVoice(!state.settings.narration, true); if (state.settings.narration) pitch(list[at]); else talkState(false); };
    voiceIcon(m.querySelector('#mu-voice'), COACH.name);
    talkState(false);
    function fill(it, dir) {
      const un = PG.isUnlocked(P, it), on = PG.equipped(P, it.category).id === it.id;   // what is really in use (a lapsed Premium look falls back)
      const offer = un ? null : PG.coinOffer(P, it);
      const d = it.data || {};
      const set = it.category === 'pieces' ? setInfo(d.set) : null;
      info.innerHTML = '<div class="eyebrow">' + esc(catName(it.category)) + '</div><h2>' + esc(it.name) + '</h2>' +
        '<div class="facts"><span class="rar ' + it.rarity + '">' + rarity(it) + '</span>' + (set ? '<span class="pill gold">' + esc(set.era) + '</span><span class="pill">' + esc(set.year) + '</span>' : '') + '</div>' +
        '<p class="lore">' + esc(set ? set.story : it.desc) + '</p>' +
        (set ? '<div class="pieces">' + ['k', 'q', 'b', 'n', 'r', 'p'].map((pt) => '<button data-pt="' + pt + '" aria-pressed="false" title="' + PIECE_NAME[pt] + '">' + snap({ kind: 'piece', set: d.set, type: pt, side: 'w' }, 84, 104, ART.pieceUri(pt)) + '</button>').join('') + '</div>' +
          '<p class="plore" id="mu-lore">' + t('collection.tapPiece') + '</p>' : '') +
        (PG.suiteOf(it) ? (() => { const su = PG.suiteOf(it), nm = (id) => '<b>' + esc(PG.item(id).name) + '</b>'; return '<p class="fine">' + t('collection.suite', { room: nm(su.room), board: nm(su.board), pieces: nm(su.pieces) }) + '</p>'; })() : '') +
        (PITCH[it.id] ? '<p class="mu-quote"><b>' + esc(COACH.name) + ':</b> “' + esc(I18N.text(PITCH[it.id].text)) + '”</p>' : '') +
        '<p class="fine">' + (un ? (on ? icon('check') + ' ' + t('collection.equippedDot') : t('collection.yours')) : icon('lock') + ' ' + t('collection.toUnlock', { how: esc(unlockText(it)) })) + '</p>' +
        (offer && offer.price !== null ? '<p class="fine">' + icon('coin') + ' ' + (offer.reason === 'too-far' ? t('collection.coin.far', { price: coinCount(offer.price), n: Math.max(1, it.unlock.level - PG.COIN_REACH) }) : offer.ok ? t('collection.coin.now', { price: coinCount(offer.price) }) : t('collection.coin.short', { price: coinCount(offer.price), n: I18N.num(offer.short) })) + '</p>' : '') +
        '<div class="mu-how" id="mu-how" hidden></div>' +
        '<div class="row start">' +
        (un ? (on ? '' : '<button class="btn primary" id="mu-eq">' + icon('check') + ' ' + t('collection.equip') + '</button>') :
          offer && offer.ok ? '<button class="btn gold" id="mu-coin">' + icon('coin') + ' ' + t('collection.acquireFor', { n: I18N.num(offer.price) }) + '</button>' :
          canAcquire(it) ? '<button class="btn primary" id="mu-get">' + icon('bag') + ' ' + t('collection.acquire') + '</button>' : '<button class="btn primary" id="mu-howbtn" aria-expanded="false">' + icon('hint') + ' ' + t('collection.howToGet') + '</button>') +
        '<button class="btn outline" id="mu-try">' + icon('eye') + ' ' + t('collection.try') + '</button></div>';
      if (dir) { info.classList.remove('in-l', 'in-r'); void info.offsetWidth; info.classList.add(dir < 0 ? 'in-l' : 'in-r'); }
      if (many) m.querySelector('#mu-count').textContent = t('collection.count', { n: at + 1, of: list.length });
      // The picture is only a placeholder: the item itself turns on the stage in real 3D.
      if (live) { live.stop(); live = null; }
      stageEl.setAttribute('style', tintStyle(it).replace(/^ style="|"$/g, ''));
      const spec = itemSpec(it), staged = !!(spec && view.stage);
      stageEl.innerHTML = itemArt(it, true, staged);
      hydrate(m);
      live = spec && view.stage ? view.stage(stageEl, spec, 520 / 360) : null;
      if (live) stageEl.insertAdjacentHTML('beforeend', '<span class="hint3d">' + icon('rotate') + ' ' + t('collection.drag') + '</span>');
      info.querySelectorAll('[data-pt]').forEach((b) => {
        b.onclick = () => {
          const pt = b.dataset.pt;
          AU.play('select');
          info.querySelectorAll('[data-pt]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
          info.querySelector('#mu-lore').innerHTML = '<b>' + t('collection.thePiece', { piece: PIECE_NAME[pt] }) + '</b> ' + esc(set.lore[pt]);
          const one = { kind: 'piece', set: d.set, type: pt, side: pt === 'q' || pt === 'b' ? 'b' : 'w' };
          if (live) { live.show(one, 360 / 400); return; }
          stageEl.innerHTML = snap(one, 360, 400, ART.pieceUri(pt), 'fit');
          hydrate(stageEl);
        };
      });
      const eq = info.querySelector('#mu-eq');
      if (eq) eq.onclick = () => { m.close(); equipItem(it, after); if (after) after(); };
      const get = info.querySelector('#mu-get');
      if (get) get.onclick = () => { m.close(); acquire(it); };
      const how = info.querySelector('#mu-howbtn');
      if (how) {
        how.onclick = () => {
          const h = howToGet(it), box = info.querySelector('#mu-how');
          AU.play('tap');
          if (!box.hidden) { box.hidden = true; how.setAttribute('aria-expanded', 'false'); return; }
          box.innerHTML = '<p>' + esc(h.text) + '</p>' + (h.go ? '<button class="btn small" id="mu-go">' + esc(h.label) + ' ' + icon('arrow') + '</button>' : '');
          box.hidden = false; how.setAttribute('aria-expanded', 'true');
          const g = box.querySelector('#mu-go');
          if (g) g.onclick = () => { m.close(); if (h.go[0] === 'era') openEra(h.go[1]); else go(...h.go); };   // an era not open yet says why (Premium, or the era before it)
        };
      }
      info.querySelector('#mu-try').onclick = () => { m.close(); peek(it, list); };
      const cb = info.querySelector('#mu-coin');
      if (cb) cb.onclick = () => buyWithCoins(it, () => { fill(it, 0); if (after) after(); });
      pitch(it);
    }
    function step(dir) {
      if (!many) return;
      at = (at + dir + list.length) % list.length;
      AU.play('tap');
      fill(list[at], dir);
    }
    function keys(e) {
      if ([...document.querySelectorAll('.modal')].pop() !== m || /input|textarea|select/i.test(e.target.tagName || '')) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); step(e.key === 'ArrowLeft' ? -1 : 1); }
    }
    if (many) {
      m.querySelector('.mu-nav.prev').onclick = () => step(-1);
      m.querySelector('.mu-nav.next').onclick = () => step(1);
      document.addEventListener('keydown', keys, true);
      // A sideways swipe anywhere but the 3D stage (where a drag turns the model) moves on.
      let sw = null;
      const card = m.querySelector('.card');
      card.addEventListener('pointerdown', (e) => { sw = e.target.closest('canvas, .pieces') ? null : { x: e.clientX, y: e.clientY }; });
      card.addEventListener('pointerup', (e) => {
        if (!sw) return;
        const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
        sw = null;
      });
      card.addEventListener('pointercancel', () => { sw = null; });
    }
    fill(it, 0);
  }

  // ---------------------------------------------------------------- profile
  // A badge on the Profile: tiered ones carry bronze, silver or gold; a secret one shows only a
  // question mark until it is earned.
  const TIER = ['', 'bronze', 'silver', 'gold'];
  function achBadge(a) {
    const got = !!state.progress.achievements[a.id], hide = a.secret && !got;
    return '<div class="badge' + (got ? ' got' : '') + (a.tier ? ' t-' + TIER[a.tier] : '') + (hide ? ' secret' : '') + '"><i>' + (hide ? '?' : got ? '★' : '☆') + '</i><div><b>' + esc(hide ? t('profile.secret') : achName(a)) + '</b><small>' + esc(hide ? t('profile.secretLine') : achDesc(a)) + '</small>' +
      (a.tier ? '<span class="tier">' + t('profile.tier.' + TIER[a.tier]) + '</span>' : '') + '</div></div>';
  }
  SCREENS.profile = function (section) {
    idleBoard();
    const P = state.progress, st = P.stats, lv = PG.levelFor(P.xp);
    const acc = st.accuracy.length ? I18N.num(st.accuracy.reduce((a, b) => a + b, 0) / st.accuracy.length / 100, { style: 'percent', maximumFractionDigits: 0 }) : '–';
    const eras = CAMPAIGN.eras.filter((e) => PG.journeyInfo(P, e.id).done).length;
    // the win rate is over games with a result for the player (a game at one table has none)
    const decided = st.wins + st.draws + st.losses;
    const rate = decided ? I18N.num(st.wins / decided, { style: 'percent', maximumFractionDigits: 0 }) : '–';
    const got = Object.keys(P.achievements).length;
    const stat = (ic, label, v) => '<div class="stat"><span class="ic">' + icon(ic) + '</span><span><small>' + label + '</small><b>' + v + '</b></span></div>';
    mount('<div class="page"><div class="page-in">' +
      '<section class="pbanner glass"><button class="pav" id="pf-av" aria-label="' + t('profile.changePic') + '">' + avatarHtml('xl') + '<span class="round sm">' + icon('edit') + '</span></button>' +
      '<div class="who"><div class="eyebrow">' + esc(levelTitle(lv)) + ' · ' + t('common.level', { n: lv.level }) + '</div><h1' + (myName().length > 12 ? ' class="long"' : '') + '><span class="nm">' + esc(myName()) + '</span> <button class="round sm" id="pf-name" aria-label="' + t('profile.changeName') + '">' + icon('edit') + '</button></h1>' +
      '<div class="xp"><div class="bar"><i style="width:' + Math.round(lv.into / lv.need * 100) + '%"></i></div><small>' + t('profile.xpTo', { n: I18N.num(lv.into), of: I18N.num(lv.need), level: lv.level + 1 }) + '</small></div>' +
      '<div class="chips">' + (P.streak.count > 1 ? '<span class="pill gold">' + icon('flame') + ' ' + t('profile.streak', { n: P.streak.count }) + '</span>' : '') +
      '<span class="pill">' + icon('journey') + ' ' + t('profile.eras', { n: eras, of: CAMPAIGN.eras.length }) + '</span>' + '<span class="pill">' + icon('star') + ' ' + t('profile.stars', { n: I18N.num(PG.starTotal(P)), of: I18N.num(3 * (LEVELS.length + CAMPAIGN.eras.length)) }) + '</span>' +
        (Object.keys(P.trophies || {}).length ? '<span class="pill gold">' + icon('trophy') + ' ' + t('profile.trophies', { n: I18N.num(Object.keys(P.trophies).length) }) + '</span>' : '') + (P.premium ? '<span class="pill gold">' + icon('crown') + ' ' + t('common.premium') + '</span>' : '') + '</div></div></section>' +
      '<section class="stats glass"><div class="stat big"><span class="ic">' + icon('star') + '</span><small>' + t('profile.stat.rating') + '</small><b>' + I18N.num(Math.round(st.puzzles.rating)) + '</b></div>' +
      stat('swords', t('profile.stat.games'), I18N.num(st.games)) + stat('trophy', t('profile.stat.wins'), I18N.num(st.wins)) + stat('percent', t('profile.stat.rate'), rate) + stat('flame', t('profile.stat.streak'), I18N.num(P.streak.count)) +
      stat('learn', t('profile.stat.lessons'), I18N.num(Object.keys(P.lessons).length)) + stat('puzzle', t('profile.stat.puzzles'), I18N.num(st.puzzles.solved)) + stat('chart', t('profile.stat.accuracy'), acc) + stat('collection', t('profile.stat.collected'), I18N.num(CATALOG.items.filter((i) => PG.isUnlocked(P, i)).length)) +
      '</section>' +
      '<div class="row pg-link"><button class="btn" data-nav="progress">' + icon('chart') + ' ' + t('learn.pg.title') + '</button></div>' +
      sec('medal', t('profile.achievements'), t('collection.count', { n: got, of: PG.ACHIEVEMENTS.length })) +
      '<div class="ach">' + PG.ACHIEVEMENTS.map(achBadge).join('') + '</div>' +
      '<h2 class="sec" id="games">' + icon('refresh') + '<span>' + t('learn.recent') + '</span></h2>' +
      '<div class="list">' + (P.history.length ? P.history.map(gameRow).join('') : '<p class="muted">' + t('profile.noGames') + '</p>') + '</div>' +
      '<h2 class="sec" id="acct">' + icon('globe') + '<span>' + t('profile.account') + '</span></h2><div class="panel glass" id="pf-account"></div>' +
      sec('crown', t('common.premium')) + '<div class="panel glass">' + premiumLine() + '</div>' +
      '</div></div>');
    wireLinks();
    wireGames(P.history);
    $('pf-av').onclick = () => { AU.play('tap'); go('collection', 'avatar'); };
    $('pf-name').onclick = () => {
      const m = modal('<div class="eyebrow">' + t('common.nav.profile') + '</div><h2>' + t('profile.nameTitle') + '</h2><form id="nm"><div class="field"><label for="nm-v">' + t('profile.nameLabel') + '</label><input class="text-in" id="nm-v" maxlength="20" value="' + esc(myName()) + '" autofocus></div>' +
        '<p class="fine">' + t('profile.nameFine') + '</p><div class="row"><button type="button" class="btn" data-close>' + t('common.cancel') + '</button><button class="btn primary">' + t('common.save') + '</button></div></form>');
      // The box holds 20 UTF-16 units, so a long emoji can be cut in its middle: drop the broken tail.
      // Saving the shown default ("You" in the player's language) keeps the default, so it follows the language.
      const clean = (s) => s.trim().slice(0, 20).replace(/[\ud800-\udbff]$/, '').replace(/\u200d+$/, '').trim();
      const inp = m.querySelector('#nm-v'), ok = m.querySelector('#nm button.primary');
      inp.oninput = () => { ok.disabled = !clean(inp.value); };
      m.querySelector('#nm').onsubmit = (e) => { e.preventDefault(); let v = clean(inp.value); if (!v) return; if (state.settings.name === 'You' && v === myName()) v = 'You'; state.settings.name = v; save(); m.close(); toast(t('profile.nameSaved')); go('profile'); };
    };
    $('pf-store').onclick = () => go('store');
    if (window.ChacklateNet) ChacklateNet.renderAccount($('pf-account')); else $('pf-account').innerHTML = '<p class="muted">' + t('profile.noOnline') + '</p>';
    if (section === 'games') setTimeout(() => $('games').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' }), 120);
    if (section === 'account') setTimeout(() => $('acct').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' }), 120);
    return {};
  };
  function premiumLine() {
    const e = (state.account && state.account.ent) || {};
    const what = e.premium ? (e.premiumUntil === 'lifetime' ? t('store.lifetime') : t('store.until', { date: I18N.date(new Date(e.premiumUntil)) })) : t((e.passes || []).length ? 'store.freePass' : 'store.free');
    return '<div class="acct-row"><span class="sg gold">' + icon('crown') + '</span><span class="grow"><b>' + esc(what) + '</b><br><small class="muted">' + t('store.belong') + '</small></span><button class="btn small gold" id="pf-store">' + t('store.store') + '</button></div>';
  }


  // ---------------------------------------------------------------- the Club
  // Rankings, leagues, friends and who is here now, like Jong Club's Club (src/club.js has the data).
  const LEAGUE_HUE = { Beginner: ['#b9bec9', '#5d6270'], Bronze: ['#e6a26a', '#7a3f16'], Silver: ['#eef1f6', '#7d8494'], Gold: ['#ffe08a', '#a8761c'],
    Platinum: ['#c9f2ec', '#3f8c86'], Diamond: ['#cfe2ff', '#3a64b8'], Master: ['#ffb3c8', '#8a1f45'] };
  // A small enamel medal for a league: a ringed disc in the league's metal with a star.
  function leagueBadge(name, size) {
    const [a, b] = LEAGUE_HUE[name] || LEAGUE_HUE.Beginner, id = 'lg' + name;
    return '<svg class="lg-badge" width="' + size + '" height="' + size + '" viewBox="0 0 40 40" aria-hidden="true"><defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient></defs>' +
      '<circle cx="20" cy="20" r="18" fill="url(#' + id + ')" stroke="rgba(255,240,200,.55)" stroke-width="1.5"/><circle cx="20" cy="20" r="13" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="1"/>' +
      '<path d="M20 10.5l2.8 6.1 6.6.6-5 4.4 1.5 6.5L20 24.7l-5.9 3.4 1.5-6.5-5-4.4 6.6-.6z" fill="rgba(255,255,255,.85)" stroke="rgba(0,0,0,.25)" stroke-width=".8"/></svg>';
  }
  const rankMedal = (n) => n <= 3 ? '<span class="cl-rk medal m' + n + '" aria-label="' + n + '">' + n + '</span>' : '<span class="cl-rk">' + n + '</span>';
  const initial = (name) => '<span class="cl-av init" aria-hidden="true">' + esc(String(name || '?').trim().charAt(0).toUpperCase() || '?') + '</span>';
  function clubAvatar(r) {
    if (r.me) return avatarHtml('sm');
    if (r.ai && r.member) return '<img class="cl-av" src="' + medal('piece:' + r.member.piece, r.member.from, r.member.to) + '" alt="">';
    return initial(r.name);
  }
  const leagueName = (n) => (I18N.has('club.lg.' + n) ? t('club.lg.' + n) : n);
  const poolName = (p) => t('club.pool.' + p);
  const placeText = (country, city) => esc(city || (country ? ChacklateClub.countryName(country) : ''));
  const clubView = { pool: 'blitz', scope: 'global' };
  SCREENS.club = function () {
    idleBoard();
    const C = ChacklateClub;
    // No place is set until the player picks one (or taps the time-zone guess): nothing is shared unasked.
    const SCOPES = [['global', 'globe'], ['country', 'pin'], ['city', 'city'], ['following', 'users']];
    mount('<div class="page"><div class="page-in club">' +
      pageHead(t('club.title'), t('club.head'), t('club.sub'), '<button class="pill gold" id="cl-where">' + icon('pin') + ' <span id="cl-where-t"></span></button>') +
      '<section class="cl-now glass"><div class="cl-head"><h3>' + t('club.now') + '</h3><p id="cl-now-note" class="muted"></p></div><div class="cl-people" id="cl-people"></div></section>' +
      '<div class="cl-split">' +
      '<section class="cl-panel glass cl-rankings"><div class="cl-head"><h3>' + t('club.rankings') + '</h3><span class="pill cl-src" id="cl-src"></span></div>' +
      '<div class="seg cl-pools" role="radiogroup" aria-label="' + t('club.poolLabel') + '">' + C.POOLS.map((p) => '<label><input type="radio" name="clp" value="' + p + '"' + (p === clubView.pool ? ' checked' : '') + '><span>' + poolName(p) + '</span></label>').join('') + '</div>' +
      '<div class="cl-filters" role="radiogroup" aria-label="' + t('club.who') + '" id="cl-filters"></div>' +
      '<div class="cl-board" role="table" aria-label="' + t('club.rankings') + '" id="cl-board"></div><p class="cl-note" id="cl-note"></p></section>' +
      '<div class="cl-side">' +
      '<section class="cl-panel glass"><div class="cl-head"><h3>' + t('club.leagues') + '</h3><small class="muted" id="cl-lg-pool"></small></div><ol class="cl-tiers" id="cl-tiers"></ol><div id="cl-next"></div></section>' +
      '<section class="cl-panel glass"><div class="cl-head"><h3>' + t('club.friends') + '</h3><span class="pill" id="cl-fr-n" hidden></span></div><div id="cl-friends"><p class="muted">' + t('common.loading') + '</p></div></section>' +
      '<section class="cl-panel glass" id="cl-loc-panel"><div class="cl-head"><h3>' + t('club.place') + '</h3></div><div id="cl-loc"></div></section>' +
      '</div></div></div></div>');
    wireLinks();
    let alive = true, seq = 0;

    function renderWhere() {
      const p = C.place();
      $('cl-where-t').innerHTML = p.country ? placeText(p.country, p.city) : t('club.setPlace');
    }
    function renderFilters() {
      const p = C.place();
      const label = { country: p.country ? esc(C.countryName(p.country)) : t('club.country'), city: esc(p.city || t('club.city')) };
      $('cl-filters').innerHTML = SCOPES.map(([k, ic]) => '<button role="radio" aria-checked="' + (k === clubView.scope) + '" class="' + (k === clubView.scope ? 'on' : '') + '" data-scope="' + k + '">' +
        icon(ic) + '<span>' + (label[k] || t('club.scope.' + k)) + '</span></button>').join('');
      $('cl-filters').querySelectorAll('[data-scope]').forEach((b) => { b.onclick = () => { AU.play('tap'); clubView.scope = b.dataset.scope; renderFilters(); loadBoard(); }; });
    }
    function renderPeople(now) {
      const people = now.people;
      const live = people.filter((x) => x.live).length;
      $('cl-now-note').innerHTML = (live ? t(live === 1 ? 'club.livePeople1' : 'club.livePeople', { n: live }) + ' ' : t('club.aiOnly') + ' ') +
        '<span class="pill">' + icon('sparkle') + ' ' + t('club.aiLabelled') + '</span>';
      $('cl-people').innerHTML = people.map((x) => {
        const f = x.ai && C.following(x.id);
        return '<div class="cl-person' + (x.live ? ' live' : '') + '">' + clubAvatar(x) +
          '<div class="cl-pmain"><div class="cl-pname">' + esc(x.name) + (x.live ? '<span class="cl-tag live">' + t(x.friend ? 'club.tag.friend' : 'club.tag.live') + '</span>' : '<span class="cl-tag ai">' + t('club.tag.ai') + '</span>') + '</div>' +
          '<div class="cl-pmeta">' + placeText(x.country, x.ai ? x.city : null) + ' · ' + esc(leagueName(x.league)) + (x.playing ? ' · ' + t('club.atTable') : '') + '</div></div>' +
          (x.ai ? '<button class="cl-follow' + (f ? ' on' : '') + '" aria-pressed="' + f + '" data-follow="' + esc(x.id) + '">' + icon(f ? 'check' : 'users') + '<span>' + t(f ? 'club.following' : 'club.follow') + '</span></button>' : '') + '</div>';
      }).join('');
      $('cl-people').querySelectorAll('[data-follow]').forEach((b) => {
        b.onclick = () => {
          AU.play('tap');
          const on = C.toggleFollow(b.dataset.follow);
          b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
          b.innerHTML = icon(on ? 'check' : 'users') + '<span>' + t(on ? 'club.following' : 'club.follow') + '</span>';
          if (clubView.scope === 'following') loadBoard();
        };
      });
    }
    function renderLeagues(me) {
      const rating = me ? me.rating : C.myRating(clubView.pool), mine = C.leagueOf(rating);
      $('cl-lg-pool').textContent = poolName(clubView.pool);
      $('cl-tiers').innerHTML = C.LEAGUES.map(([n, min]) => '<li class="' + (n === mine ? 'on' : '') + '">' + leagueBadge(n, 30) + '<b>' + leagueName(n) + '</b><small>' + (n === mine ? t('club.youRating', { n: rating }) : min ? min + '+' : '') + '</small></li>').join('');
      const i = C.LEAGUES.findIndex(([n]) => n === mine);
      if (i <= 0) { $('cl-next').innerHTML = '<p class="cl-next-done">' + icon('crown') + ' ' + t('club.top') + '</p>'; return; }
      const [next, at] = C.LEAGUES[i - 1], from = C.LEAGUES[i][1];
      const pct = Math.max(2, Math.min(100, Math.round((rating - from) / Math.max(1, at - from) * 100)));
      $('cl-next').innerHTML = '<div class="cl-next">' + leagueBadge(next, 40) + '<div><p>' + t('club.next', { league: leagueName(next), n: at }) + '</p><div class="bar"><i style="width:' + pct + '%"></i></div><small class="muted">' + t('club.toGo', { n: at - rating }) + '</small></div></div>';
    }
    function boardNote(res) {
      const n = res.needs;
      if (n === 'country') return t('club.needCountry');
      if (n === 'city') return t('club.needCity');
      if (n === 'account') return t('club.needAccount');
      const me = res.me;
      let note = me && me.rank ? t('club.rank', { n: me.rank, of: res.total }) + ' ' : '';
      if (clubView.scope === 'following' && res.rows.filter((r) => !r.me).length === 0) note = t('club.noFollow') + ' ';
      note += t('club.ratingsMove');
      if (!res.live) note += ' ' + t('club.notLive');
      return note;
    }
    async function loadBoard() {
      const my = ++seq;
      $('cl-board').innerHTML = '<p class="muted cl-loading">' + t('common.loading') + '</p>';
      let res;
      try { res = await C.board(clubView.pool, clubView.scope); } catch (e) { if (alive && my === seq) { $('cl-board').innerHTML = ''; $('cl-note').textContent = e.message; } return; }
      if (!alive || my !== seq) return;
      // Where the table comes from: the game server's live rankings, or sample rankings (AI players
      // and anyone in the live room, rated on this device) until the server opens.
      $('cl-src').innerHTML = res.live ? icon('globe') + ' ' + t('club.src.live') + ' · ' + t('club.src.updated', { time: esc(new Date().toLocaleTimeString(I18N.info.locale, { hour: 'numeric', minute: '2-digit' })) }) : icon('sparkle') + ' ' + t('club.src.sample');
      renderPeople(res.now);
      renderLeagues(res.me);
      $('cl-board').innerHTML = res.needs ? '' :
        '<div class="cl-row head" role="row">' + ['#', t('club.col.player'), t('club.col.place'), t('club.col.league'), t('club.col.rating')].map((h, i) => '<span role="columnheader"' + (['', '', ' class="cl-loc"', ' class="cl-lg"', ' class="num"'][i]) + '>' + h + '</span>').join('') + '</div>' +
        res.rows.map((r, i) => (i && r.rank > res.rows[i - 1].rank + 1 ? '<div class="cl-gap" aria-hidden="true">⋯</div>' : '') + '<div class="cl-row' + (r.me ? ' me' : '') + '" role="row">' + rankMedal(r.rank) +
          '<span class="cl-player">' + clubAvatar(r) + '<span class="cl-nm"><span class="cl-n">' + esc(r.name) + '</span>' + (r.me && r.name !== 'You' ? '<em>' + t('club.you') + '</em>' : '') + (r.ai ? '<span class="cl-tag ai">' + t('club.tag.aiShort') + '</span>' : r.friend ? '<span class="cl-tag live">' + t('club.tag.friend') + '</span>' : '') + '</span></span>' +
          '<span class="cl-loc">' + placeText(r.country, r.city) + '</span>' +
          '<span class="cl-lg">' + leagueBadge(r.league, 20) + '<span>' + esc(leagueName(r.league)) + '</span></span>' +
          '<span class="num">' + r.rating + (r.provisional ? '?' : '') + '</span></div>').join('');
      $('cl-note').innerHTML = boardNote(res);
    }
    async function loadFriends() {
      const list = await C.friends();
      if (!alive) return;
      const n = $('cl-fr-n');
      n.hidden = !list.length; n.textContent = t(list.length === 1 ? 'club.friend1' : 'club.friendN', { n: list.length });
      $('cl-friends').innerHTML = list.length ? '<div class="cl-friend-list">' + list.map((f) => '<div class="cl-friend">' + initial(f.name) +
        '<div class="cl-pmain"><div class="cl-pname">' + esc(f.name) + (f.online ? '<span class="cl-tag live">' + t('club.tag.online') + '</span>' : '') + '</div><div class="cl-pmeta">' + (f.country ? placeText(f.country) + ' · ' : '') +
        t('club.together', { date: I18N.date(new Date(f.since), { day: 'numeric', month: 'short' }) }) + '</div></div>' +
        '<button class="round sm" data-unfriend="' + esc(String(f.id)) + '" aria-label="' + t('club.remove', { name: esc(f.name) }) + '" title="' + t('club.removeShort') + '">' + icon('x') + '</button></div>').join('') + '</div>' +
        '<button class="btn small" id="cl-play-friend">' + icon('users') + ' ' + t('club.playFriend') + '</button>'
        : '<div class="cl-empty">' + icon('users') + '<p>' + t('club.emptyFriends') + '</p><button class="btn small primary" id="cl-play-friend">' + icon('users') + ' ' + t('club.playFriend') + '</button></div>';
      $('cl-play-friend').onclick = () => { AU.unlock(); AU.play('tap'); openFriend(); };
      $('cl-friends').querySelectorAll('[data-unfriend]').forEach((b) => {
        b.onclick = () => {
          const f = list.find((x) => String(x.id) === b.dataset.unfriend);
          const m = modal('<h2>' + t('club.removeQ', { name: esc(f.name) }) + '</h2><p class="sub">' + t('club.removeSub') + '</p><div class="row"><button class="btn" data-close>' + t('club.keep') + '</button><button class="btn warn" id="uf-go">' + t('club.removeShort') + '</button></div>');
          m.querySelector('#uf-go').onclick = async () => { m.close(); await C.removeFriend(f.id); loadFriends(); if (clubView.scope === 'following') loadBoard(); };
        };
      });
    }
    function renderLoc(busy, msg) {
      const p = C.place();
      const NOTE = { tz: t('club.note.tz'), manual: t('club.note.manual'), gps: t('club.note.gps') };
      $('cl-loc').innerHTML = '<div class="cl-loc-row"><label class="cl-select">' + icon('flag') + '<select id="cl-cc" aria-label="' + t('club.country') + '">' + '<option value="">' + t('club.chooseCountry') + '</option>' +
        C.countries().map((cc) => '<option value="' + cc + '"' + (cc === p.country ? ' selected' : '') + '>' + esc(C.countryName(cc)) + '</option>').join('') + '</select></label>' +
        (p.country ? '<label class="cl-select">' + icon('city') + '<select id="cl-city" aria-label="' + t('club.city') + '">' + C.citiesOf(p.country).map((c) => '<option' + (c === p.city ? ' selected' : '') + '>' + esc(c) + '</option>').join('') + '</select></label>' : '') +
        (!C.gpsAllowed() || isMinor() ? '' : '<button class="round" id="cl-gps" aria-label="' + t('club.useLoc') + '" title="' + t('club.useLoc') + '"' + (busy ? ' disabled' : '') + '>' + icon('locate') + '</button>') + '</div>' +
        '<p class="fine">' + (busy ? t('club.finding') : msg || (p.source ? NOTE[p.source] : t('club.chooseLocal'))) +
        (p.source !== 'tz' && !busy ? ' <button class="linkish" id="cl-auto">' + t('club.guessTz') + '</button>' : '') + '</p>';
      $('cl-cc').onchange = (e) => { C.setPlace({ country: e.target.value || null, city: e.target.value ? C.citiesOf(e.target.value)[0] : null, source: 'manual' }); renderAll(); };
      const city = $('cl-city'); if (city) city.onchange = (e) => { C.setPlace({ country: p.country, city: e.target.value, source: 'manual' }); renderAll(); };
      const auto = $('cl-auto'); if (auto) auto.onclick = () => { const g = C.guess(); if (g) { C.setPlace(g); renderAll(); } else renderLoc(false, t('club.tzFail')); };
      const gp = $('cl-gps');
      if (gp) gp.onclick = async () => {
        // An account a parent manages never shares the device's location (no button for it).
        if (isMinor()) return;
        if (!alive) return;
        renderLoc(true);
        const g = await C.gps();
        if (!alive) return;
        if (g) { C.setPlace(g); renderAll(); } else renderLoc(false, t('club.gpsFail', { place: esc(p.city || t('club.yourChoice')) }));
      };
    }
    function renderAll() { renderWhere(); renderFilters(); renderLoc(); loadBoard(); }
    $('cl-where').onclick = () => { $('cl-loc-panel').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' }); };
    document.querySelectorAll('input[name=clp]').forEach((r) => { r.onchange = () => { AU.play('tap'); clubView.pool = r.value; loadBoard(); }; });
    renderAll();
    loadFriends();
    // Who is here changes: refresh "In the club now" and the board every 20 seconds.
    const timer = setInterval(() => { if (!document.querySelector('.modal')) loadBoard(); }, 20000);
    return { leave() { alive = false; clearInterval(timer); } };
  };

  // ---------------------------------------------------------------- season
  function seasonSwatch(it) {
    const d = it.data || {};
    if (it.category === 'avatar') return '<img src="' + medal(d.art, d.from, d.to) + '" alt="">';
    if (it.category === 'pieces' || it.category === 'board' || it.category === 'room') return itemArt(it);
    if (it.category === 'frame') return ART.frameUri(it.id) ? '<img src="' + ART.frameUri(it.id) + '" alt="">' : '<span class="ringdot" style="background:' + d.ring + '"></span>';
    if (it.category === 'clock') return '<img src="' + ART.clockUri(d) + '" alt="">';
    if (it.category === 'capture' || it.category === 'victory' || it.category === 'trail') return fxImg(it, 'fx');
    return icon(CAT_ICON[it.category] || 'star');
  }
  SCREENS.season = function () {
    idleBoard();
    const P = state.progress;
    const id = P.season || (PG.SEASONS.seasons[PG.SEASONS.seasons.length - 1] || {}).id;
    const s = id && PG.seasonInfo(P, id);
    if (!s) { mount('<div class="page"><div class="page-in">' + pageHead(t('season.eyebrow'), t('season.title'), t('season.soon')) + '</div></div>'); return {}; }
    const at = (tier, track) => s.items.find((i) => i.unlock.tier === tier && i.unlock.track === track);
    const cell = (it, track, reached) => {
      if (!it) return '<div class="tcell empty"></div>';
      const un = PG.isUnlocked(P, it);
      return '<button class="tcell' + (un ? ' got' : '') + (track === 'pass' ? ' pass' : '') + '" data-item="' + it.id + '"><span class="sw">' + seasonSwatch(it) + '</span><span><b>' + esc(it.name) + '</b><small>' +
        esc(catName(it.category)) + ' · ' + (un ? t('season.unlocked') : reached && track === 'pass' ? t('season.needsPass') : t('home.season.tier', { n: it.unlock.tier })) + '</small></span></button>';
    };
    const rows = [];
    for (let n = 1; n <= s.season.tiers; n++) {
      const f = at(n, 'free'), p = at(n, 'pass');
      if (!f && !p) continue;
      const reached = s.tier >= n;
      rows.push('<div class="tier' + (reached ? ' reached' : '') + (s.tier + 1 === n ? ' next' : '') + '"><div class="tn">' + n + '</div>' + cell(f, 'free', reached) + cell(p, 'pass', reached) + '</div>');
    }
    mount('<div class="page"><div class="page-in">' +
      pageHead(t('home.season.strip', { n: s.season.number, date: seasonEnd(s.season) }), seasonName(s.season), esc(tx('content.season.' + s.season.id + '.blurb', s.season.blurb)), '<div class="meter">' + icon('season') + '<b>' + t('home.season.tier', { n: '<em>' + s.tier + '</em>' }) + ' / ' + s.season.tiers + '</b><div class="bar"><i style="width:' + Math.round(s.into / s.need * 100) + '%"></i></div></div>') +
      (!P.season ? '<p class="sub">' + t('season.soon') + '</p>' : s.pass ? '<p class="pill gold">' + icon('crown') + ' ' + t(P.premium ? 'season.passIncluded' : 'season.passOwned') + '</p>'
        : '<div class="pass-cta"><div><b>' + t('season.pass') + '</b><small>' + t('season.passText', { n: s.items.filter((i) => i.unlock.track === 'pass').length }) + '</small></div><button class="btn gold" id="se-buy">' + t('store.more.see') + '</button></div>') +
      '<div class="panel glass"><div class="tier head"><div class="tn"></div><div class="eyebrow">' + t('season.free') + '</div><div class="eyebrow">' + t('season.pass') + '</div></div>' + rows.join('') + '</div>' +
      '<p class="fine">' + t('season.fine') + '</p></div></div>');
    hydrate(null, true);
    wireLinks();
    const b = $('se-buy'); if (b) b.onclick = () => go('store', 'pass.' + id);
    document.querySelectorAll('[data-item]').forEach((el) => { el.onclick = () => { AU.play('tap'); itemModal(PG.item(el.dataset.item)); }; });
    return {};
  };

  // ---------------------------------------------------------------- store
  const money = (p) => !p ? t('store.priceLater') : new Intl.NumberFormat(I18N.lang === 'hi' ? 'hi-IN' : 'en-IN', { style: 'currency', currency: p.currency, maximumFractionDigits: 0 }).format(p.amount / 100);
  SCREENS.store = function (focus) {
    idleBoard();
    const P = state.progress;
    let remote = null;
    function render() {
      if (safety && safety.kind === 'minor' && safety.purchases === 'off') {
        $('st-body').innerHTML = '<p class="sub">' + t('store.off') + '</p>';
        return;
      }
      const ent = (state.account && state.account.ent) || {};
      const online = netOn();
      // A season's pass is sold only while that season runs.
      const products = STORE.products.filter((p) => !p.id.startsWith('pass.') || p.id === 'pass.' + P.season).map((p) => Object.assign({}, p, remote ? remote.products.find((r) => r.id === p.id) : { onSale: false }));
      const owned = (p) => p.id.startsWith('pass.') ? PG.hasPass(P, p.id.slice(5)) : p.id === 'premium.lifetime' ? ent.premiumUntil === 'lifetime' : false;
      const status = ent.premium ? (ent.premiumUntil === 'lifetime' ? t('store.lifetime') : t('store.until', { date: I18N.date(new Date(ent.premiumUntil)) })) : t(previewOn() ? 'store.previewStatus' : 'store.freeStatus');
      // Until checkout opens (a game server selling for real), the store is a preview and says so first,
      // in the same words as the website: planned prices, nothing can be bought or charged yet.
      const selling = online && remote && (remote.mode === 'dev' || remote.mode === 'live' || products.some((p) => p.onSale));
      $('st-body').innerHTML =
        (selling ? '' : '<div class="store-preview">' + icon('hint') + '<span><b>' + t('store.preview.title') + '</b>' + t('store.preview.sub') + '</span></div>') +
        '<div class="hero-card"><span class="sg big gold">' + icon('crown') + '</span><span class="grow"><span class="eyebrow">' + t('store.yourPlan') + '</span><b class="plan">' + esc(status) + '</b></span></div>' +
        '<ul class="perks">' + STORE.perks.map((p, k) => '<li>' + icon('check') + esc(t('store.perk' + k)) + '</li>').join('') + '</ul>' +
        '<div class="products">' + products.map((p) => '<div class="product' + (p.id === focus ? ' focus' : '') + '">' + (p.badge ? '<span class="pbadge">' + esc(tx('store.badge.' + p.id, p.badge)) + '</span>' : '') +
          '<span class="eyebrow plain">' + esc(p.kind === 'subscription' ? t('store.every.' + p.period) : t('store.once')) + '</span><b>' + esc(tx('store.name.' + p.id, p.name)) + '</b><div class="price">' + money(p.price) + '</div>' +
          (owned(p) ? '<span class="pill gold">' + t('collection.filter.owned') + '</span>' : '<button class="btn ' + (p.id === 'premium.yearly' || p.id === focus ? 'gold' : '') + '" data-buy="' + p.id + '"' + (p.onSale ? '' : ' disabled') + '>' + t(p.onSale ? 'store.buy' : 'store.atLaunch') + '</button>') + '</div>').join('') + '</div>' +
        (selling ? '<p class="fine">' + t(remote.mode === 'dev' ? 'store.fine.dev' : 'store.fine.live') + ' ' + t('store.fine.restore') + '</p>' +
          '<div class="row start"><button class="btn small" id="st-restore">' + icon('refresh') + ' ' + t('store.restore') + '</button></div>' : '');
      document.querySelectorAll('[data-buy]').forEach((b) => { b.onclick = () => buy(b.dataset.buy); });
      if ($('st-restore')) $('st-restore').onclick = restore;
    }
    async function restore() {
      if (!netOn()) return toast(t('store.connect'), 'bad');
      try { const me = await ChacklateNet.api('/api/me'); setEntitlements(me.entitlements); save(); toast(t(me.entitlements.premium || me.entitlements.passes.length ? 'store.restored' : 'store.nothing')); go('store', focus); }
      catch (e) { toast(esc(e.message), 'bad'); }
    }
    async function buy(id) {
      const acct = state.account || {};
      if (!acct.token || acct.guest) {
        const m = modal('<h2>' + t('store.acct.title') + '</h2><p class="sub">' + t('store.acct.sub') + '</p><div class="row"><button class="btn" data-close>' + t('common.notNow') + '</button><button class="btn primary" id="ca-go">' + t('store.acct.create') + '</button></div>');
        m.querySelector('#ca-go').onclick = () => { m.close(); go('profile', 'account'); };
        return;
      }
      // The game is for every age and the store is open to all. Only an account a parent manages
      // (the server says so) asks for that parent's PIN, which they chose themselves.
      let pin;
      if (isMinor() && safety.purchases === 'pin') { pin = await askPin(); if (pin === null) return; }
      try {
        const o = await ChacklateNet.api('/api/store/checkout', { product: id, pin });
        const p = STORE.products.find((x) => x.id === id);
        if (o.action.type === 'dev-confirm') {
          const m = modal('<h2>' + t('store.test.title') + '</h2><p class="sub">' + esc(tx('store.name.' + p.id, p.name)) + (p.period ? ' (' + t('store.every.' + p.period) + ')' : '') + '. ' + t('store.test.sub') + '</p><div class="row"><button class="btn" data-close>' + t('common.cancel') + '</button><button class="btn gold" id="tp-ok">' + t('common.confirm') + '</button></div>');
          m.querySelector('#tp-ok').onclick = async () => {
            m.close();
            try { const r = await ChacklateNet.api('/api/store/dev/complete', { order: o.order }); thanks(p, r.entitlements); } catch (e) { toast(esc(e.message), 'bad'); }
          };
        } else if (o.action.type === 'redirect' && o.action.url) {
          window.open(o.action.url, '_blank', 'noopener');
          const m = modal('<h2>' + t('store.pay.title') + '</h2><p class="sub">' + t('store.pay.sub') + '</p><div class="row"><button class="btn" data-close>' + t('common.close') + '</button><button class="btn primary" id="pp-check">' + t('store.pay.paid') + '</button></div>');
          m.querySelector('#pp-check').onclick = async () => { const me = await ChacklateNet.api('/api/me'); if (me.entitlements.premium || me.entitlements.passes.length) { m.close(); thanks(p, me.entitlements); } else toast(t('store.pay.wait')); };
        }
      } catch (e) { toast(esc(e.message), 'bad'); }
    }
    function thanks(p, ent) {
      setEntitlements(ent); save();
      AU.play('levelUp');
      const pass = p.id.startsWith('pass.');
      modal('<div class="result-hero"><img class="portrait" src="' + medal('emblem:crown', '#ffd27a', '#b8862b') + '" alt=""><span class="result-badge win">' + t('store.thanks') + '</span><h2 class="result-title">' + t(pass ? 'store.passUnlocked' : 'store.welcome') + '</h2>' +
        '<p class="sub">' + t(pass ? 'store.passText' : 'store.welcomeText') + '</p>' +
        '<div class="row mid"><button class="btn primary" data-close>' + t('common.letsPlay') + '</button></div></div>', { onClose() { go(pass ? 'season' : 'home'); } });
    }
    mount('<div class="page"><div class="page-in">' + pageHead(t('store.store'), t('store.title'), t('store.sub'), '<span id="st-purse">' + coinsPill() + '</span>') +
      sec('coin', t('store.coinShop')) + '<div class="panel glass" id="st-coins"></div>' +
      sec('crown', t('common.premium')) + '<div class="panel glass" id="st-body"></div></div></div>');
    wireLinks();
    function renderCoins() {
      $('st-coins').innerHTML = coinShopHtml();
      $('st-purse').innerHTML = coinsPill();
      wireCoinShop($('st-coins'), renderCoins);
    }
    renderCoins();
    render();
    if (focus === 'coins') $('st-coins').scrollIntoView({ block: 'start' });
    // a Premium item or a Premium question opens on the plans, past the coin shop
    else if (focus === 'premium' || (focus && focus.startsWith('pass.'))) $('st-body').previousElementSibling.scrollIntoView({ block: 'start' });
    if (netOn()) ChacklateNet.api('/api/store').then((r) => { remote = r; if (state.screen === 'store') render(); }).catch(() => {});
    return {};
  };

  // ---------------------------------------------------------------- settings
  function voiceSection(s) {
    const vs = AU.voices();
    const GROUPS = [['US', 'F', 'American · Female'], ['US', 'M', 'American · Male'], ['UK', 'F', 'British · Female'], ['UK', 'M', 'British · Male']];
    const blurb = (v) => tx('settings.voiceBlurb.' + v.id, v.blurb.replace(/ (American|British) English, (fe)?male\.$/, ''));
    const opt = (v, cur) => '<option value="' + v.id + '"' + (cur === v.id ? ' selected' : '') + '>' + esc(varName(v)) + ' · ' + esc(blurb(v)) + '</option>';
    const groups = (cur, pick) => GROUPS.map(([a, g, label]) => '<optgroup label="' + esc(tx('settings.voiceGroup.' + a + g, label)) + '">' + vs.filter((v) => v.accent === a && v.gender === g && pick(v)).map((v) => opt(v, cur)).join('') + '</optgroup>').join('');
    // the voices recorded in other languages, one group each, named in that language
    const others = (cur) => [...new Set(vs.map((v) => v.lang))].filter((l) => l !== 'en').map((l) => '<optgroup label="' + esc(l === 'hi' ? tx('settings.voiceGroup.hi', 'Hindi') : (I18N.ALL.find((x) => x.id === l) || { native: l }).native) + '">' + vs.filter((v) => v.lang === l).map((v) => opt(v, cur)).join('') + '</optgroup>').join('');
    const tryBtn = (id) => '<button type="button" class="btn small" id="' + id + '" aria-label="' + esc(tx('settings.hearVoice', 'Hear this voice')) + '">▶</button>';
    return '<div class="label set-h">' + t('settings.voices') + '</div>' +
      '<label class="toggle" data-tk="settings.narr">' + t('settings.narration') + TIP_I + ' <input type="checkbox" id="s-narr"' + (s.narration ? ' checked' : '') + '></label>' +
      '<label class="toggle" data-tk="settings.guide">' + t('settings.guideCard') + TIP_I + ' <input type="checkbox" id="s-guide"' + (s.guide ? ' checked' : '') + '></label>' +
      '<label class="toggle" data-tk="settings.captions">' + t('settings.captions') + TIP_I + ' <input type="checkbox" id="s-cc"' + (s.captions ? ' checked' : '') + '></label>' +
      '<label class="toggle" data-tk="settings.vcoach">' + t('settings.coachVoice') + TIP_I + ' <span class="voice-pick"><select id="s-vcoach">' + groups(s.voiceCoach, (v) => v.lessons) + '<option value="device"' + (s.voiceCoach === 'device' ? ' selected' : '') + '>' + t('settings.deviceVoice') + '</option></select>' + tryBtn('s-vcoach-try') + '</span></label>' +
      '<label class="toggle" data-tk="settings.vcalls">' + t('settings.calls') + TIP_I + ' <span class="voice-pick"><select id="s-vcalls">' + groups(s.voiceCalls, () => true) + others(s.voiceCalls) + '<option value="off"' + (s.voiceCalls === 'off' ? ' selected' : '') + '>' + t('settings.off') + '</option></select>' + tryBtn('s-vcalls-try') + '</span></label>' +
      '<label class="toggle" data-tk="settings.announce">' + t('settings.announce') + TIP_I + ' <input type="checkbox" id="s-announce"' + (s.announce ? ' checked' : '') + '></label>';
  }
  // Light, dark or the device's look: three tiles, each with a little Home drawn in its own look
  // (an element with data-scheme takes that look inside, whatever the page's: tokens.css). Choosing
  // one changes the page at once, with a short cross-fade.
  const SCHEMES = [['dark', 'moon'], ['light', 'sun'], ['auto', 'halves']];
  const lookMini = (k) => '<span class="look-mini" data-scheme="' + k + '"><i class="lm-bar"></i><i class="lm-crest"></i><i class="lm-title"></i><i class="lm-card"></i><i class="lm-card"></i><i class="lm-btn"></i></span>';
  function schemeTiles(name) {
    return '<div class="looks" role="radiogroup" aria-label="' + t('settings.scheme') + '">' + SCHEMES.map(([k, ic]) =>
      '<label class="look"><input type="radio" name="' + name + '" value="' + k + '"' + (state.settings.scheme === k ? ' checked' : '') + '>' +
      '<span class="look-pic" aria-hidden="true">' + (k === 'auto' ? lookMini('dark') + lookMini('light') : lookMini(k)) + '</span>' +
      '<span class="look-name">' + icon(ic) + '<span>' + t('settings.scheme.' + k) + '</span></span></label>').join('') + '</div>';
  }
  function wireSchemeTiles(root, name) {
    root.querySelectorAll('input[name="' + name + '"]').forEach((r) => r.addEventListener('change', () => {
      AU.play('tap'); state.settings.scheme = r.value; state.settings.schemeAsked = true; applyScheme(true); save();
    }));
  }
  // A new player chooses the look once, as the game opens (Home, before the placement offer); a
  // player from before the light look is asked once too.
  function schemeAsk(then) {
    state.settings.schemeAsked = true; save();
    const m = modal('<div class="look-ask"><h2>' + t('settings.scheme.ask') + '</h2><p class="sub">' + t('settings.scheme.askLine') + '</p>' + schemeTiles('ask-scheme') + '</div>' +
      '<div class="row"><button class="btn primary" data-close autofocus>' + t('common.continue') + '</button></div>', { cls: 'look-card', onClose() { if (then) then(); } });
    wireSchemeTiles(m, 'ask-scheme');
    return m;
  }
  // Settings come in sections, as on Jong Club: a list of sections on the left (each with a drawn
  // icon and a short note), the chosen section on the right. On a phone the list comes first and a
  // section opens over it, with a way back to the list. Labs (testing tools) has its own button.
  const SET_SECTIONS = [['play', 'board'], ['coach', 'bulb'], ['sound', 'speaker'], ['look', 'sparkle'], ['lang', 'globe'], ['app', 'app']];
  function settingsModal(sec) {
    const s = state.settings;
    let cur = sec || (() => { try { return sessionStorage.getItem('chackmate.settings.sec'); } catch (e) { return null; } })() || 'play';
    if (!SET_SECTIONS.some(([k]) => k === cur)) cur = 'play';
    const page = (k, body) => '<section class="set-page" data-sec="' + k + '"><div class="set-page-head"><button type="button" class="set-back">' + icon('back') + '<span>' + t('settings.all') + '</span></button><h3>' + t('settings.sec.' + k) + '</h3></div>' + body + '</section>';
    const pages =
      page('play',
        '<label class="toggle" data-tk="settings.toss">' + t('settings.toss') + TIP_I + ' <input type="checkbox" id="s-toss"' + (s.colourToss !== false ? ' checked' : '') + '></label>' +
        '<label class="toggle" data-tk="settings.legal">' + t('settings.legal') + TIP_I + ' <input type="checkbox" id="s-legal"' + (s.legal ? ' checked' : '') + '></label>' +
        '<label class="toggle" data-tk="settings.turn">' + t('settings.turn') + TIP_I + ' <input type="checkbox" id="s-turn"' + (s.turnBoard ? ' checked' : '') + '></label>' +
        '<label class="toggle" data-tk="settings.eval">' + t('settings.eval') + TIP_I + ' <input type="checkbox" id="s-eval"' + (s.evalBar ? ' checked' : '') + '></label>') +
      page('coach', '<div id="s-coachcfg">' + coachSettingsHtml() + '</div>') +
      page('sound',
        '<label class="toggle" data-tk="settings.sfx">' + t('settings.sfx') + TIP_I + ' <input type="range" id="s-sfxv" min="0" max="1" step="0.05" value="' + s.sfxVol + '" aria-label="' + t('settings.sfxVol') + '"><input type="checkbox" id="s-sfx"' + (s.sfx ? ' checked' : '') + ' aria-label="' + t('settings.sfxOn') + '"></label>' +
        '<label class="toggle" data-tk="settings.music">' + t('settings.music') + TIP_I + ' <input type="range" id="s-musv" min="0" max="1" step="0.05" value="' + s.musicVol + '" aria-label="' + t('settings.musicVol') + '"><input type="checkbox" id="s-mus"' + (s.music ? ' checked' : '') + ' aria-label="' + t('settings.musicOn') + '"></label>' +
        voiceSection(s)) +
      page('look',
        '<div class="label set-h" data-tk="settings.scheme">' + t('settings.scheme') + TIP_I + '</div>' + schemeTiles('s-scheme') +
        '<div class="label set-h" data-tk="settings.quality" data-radio="q">' + t('settings.graphics') + TIP_I + '</div><div class="seg"><label data-tk="settings.quality.high"><input type="radio" name="q" value="high"' + (s.quality === 'high' ? ' checked' : '') + '><span>' + t('settings.high') + '</span></label><label data-tk="settings.quality.low"><input type="radio" name="q" value="low"' + (s.quality === 'low' ? ' checked' : '') + '><span>' + t('settings.low') + '</span></label></div>' +
        '<label class="toggle" data-tk="settings.anim">' + t('settings.anim') + TIP_I + ' <input type="checkbox" id="s-anim"' + (s.animations ? ' checked' : '') + '></label>' +
        '<label class="toggle" data-tk="settings.cine">' + t('settings.cine') + TIP_I + ' <input type="checkbox" id="s-cine"' + (s.captureScenes ? ' checked' : '') + '></label>' +
        '<label class="toggle" data-tk="settings.elements">' + t('settings.elements') + TIP_I + ' <input type="checkbox" id="s-elements"' + (s.elements !== false ? ' checked' : '') + '></label>') +
      page('lang',
        '<label class="toggle">' + t('settings.languageLabel') + ' <select id="s-lang">' + I18N.LANGS.map((l) => '<option value="' + l.id + '" lang="' + l.id + '"' + (s.lang === l.id ? ' selected' : '') + '>' + esc(l.native === l.name ? l.native : l.native + ' · ' + l.name) + '</option>').join('') + '</select></label>') +
      page('app',
        appSection() +
        (isMinor() ? '' : '<div class="field mt-18" data-tk="settings.server"><label for="s-server">' + t('settings.server') + TIP_I + '</label><input class="text-in" id="s-server" placeholder="' + t('settings.serverHint') + '" value="' + esc(s.server) + '"></div>') +
        '<div class="label set-h">' + t('settings.startAgain') + '</div>' +
        '<div class="row set-reset"><button class="btn warn" id="s-reset" data-tk="settings.reset">' + t('settings.reset') + '</button></div>' +
        '<button class="ver" id="s-ver" type="button">Chackmate ' + APP_VERSION + ' · ' + t('settings.build') + ' ' + BUILD + '</button>');
    const nav = SET_SECTIONS.map(([k, ic]) => '<button type="button" class="set-cat" data-sec="' + k + '"' + (k === cur ? ' autofocus' : '') + '><span class="set-ic">' + icon(ic) + '</span><span class="set-cat-t"><b>' + t('settings.sec.' + k) + '</b><small>' + t('settings.sec.' + k + '.note') + '</small></span><span class="set-chev">' + icon('next') + '</span></button>').join('') +
      (labsOn() ? '<button type="button" class="set-cat set-labs" id="s-labs"><span class="set-ic">' + icon('flask') + '</span><span class="set-cat-t"><b>Labs</b><small>Testing tools for this device</small></span><span class="set-chev">' + icon('next') + '</span></button>' : '');
    const m = modal('<div class="set-shell" data-view="list"><div class="set-head"><h2>' + t('settings.title') + '</h2></div>' +
      '<div class="set-body"><nav class="set-nav" aria-label="' + t('settings.title') + '">' + nav + '</nav><div class="set-panel">' + pages + '</div></div>' +
      '<div class="set-foot"><button class="btn primary" data-close>' + t('common.done') + '</button></div></div>', { x: true, cls: 'wide settings-card' });
    const shell = m.querySelector('.set-shell');
    routedModal('settings', cur, m);
    const show = (k, open) => {
      cur = k;
      routedModalArg(m, k);
      try { sessionStorage.setItem('chackmate.settings.sec', k); } catch (e) { /* private mode */ }
      m.querySelectorAll('.set-cat[data-sec]').forEach((b) => { const on = b.dataset.sec === k; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'true' : 'false'); });
      m.querySelectorAll('.set-page').forEach((p) => { p.hidden = p.dataset.sec !== k; });
      m.querySelector('.set-panel').scrollTop = 0;
      if (open) shell.dataset.view = 'panel';
    };
    m.querySelectorAll('.set-cat[data-sec]').forEach((b) => { b.onclick = () => { AU.play('tap'); show(b.dataset.sec, true); }; });
    m.querySelectorAll('.set-back').forEach((b) => { b.onclick = () => { shell.dataset.view = 'list'; }; });
    if (m.querySelector('#s-labs')) m.querySelector('#s-labs').onclick = () => { m.close(); labsModal(); };
    show(cur, !!sec);
    const on = (id, ev, fn) => { const el = m.querySelector(id); if (el) el.addEventListener(ev, fn); };
    m.querySelectorAll('input[type=range]').forEach(sliderFill);
    wireSchemeTiles(m, 's-scheme');
    m.querySelectorAll('input[name=q]').forEach((r) => r.addEventListener('change', () => { s.quality = r.value; applySettings(); save(); }));
    // A new language: Hindi brings Priya for the game calls; the coach voice stays. The menus redraw.
    on('#s-lang', 'change', (e) => { s.lang = I18N.set(e.target.value); coachLanguage(); s.voiceCalls = callsFor(s.lang, s.voiceCalls); oneVoice(s); applySettings(); save(); m.close(); relocalise(); settingsModal('lang'); });
    on('#s-anim', 'change', (e) => { s.animations = e.target.checked; applySettings(); save(); });
    on('#s-cine', 'change', (e) => { s.captureScenes = e.target.checked; save(); });
    on('#s-elements', 'change', (e) => { s.elements = e.target.checked; applySettings(); save(); });
    on('#s-toss', 'change', (e) => { s.colourToss = e.target.checked; save(); });
    on('#s-sfx', 'change', (e) => { s.sfx = e.target.checked; applySettings(); save(); });
    on('#s-sfxv', 'input', (e) => { s.sfxVol = +e.target.value; applySettings(); AU.play('move'); save(); });
    on('#s-mus', 'change', (e) => { s.music = e.target.checked; AU.unlock(); applySettings(); save(); renderNav(); });
    on('#s-musv', 'input', (e) => { s.musicVol = +e.target.value; applySettings(); save(); });
    on('#s-narr', 'change', (e) => { setVoice(e.target.checked, true); });
    on('#s-guide', 'change', (e) => { s.guide = e.target.checked; save(); guideTuck(); });
    on('#s-cc', 'change', (e) => { s.captions = e.target.checked; save(); guideCaptions(); });
    // A voice's sample: the play button shows it is working until the sound starts, and says so if no sound can be made.
    const hear = (btnId, id) => {
      const b = m.querySelector(btnId);
      AU.unlock();
      if (id === 'off') { toast(t('settings.voiceOff')); return; }
      if (b) { b.classList.add('busy'); b.setAttribute('aria-busy', 'true'); }
      Promise.resolve(AU.preview(id)).catch(() => false).then((how) => {
        if (b) { b.classList.remove('busy'); b.removeAttribute('aria-busy'); }
        if (!how) toast(t('settings.voiceNoSound'));
      });
    };
    on('#s-vcoach', 'change', (e) => { s.voiceCoach = e.target.value; oneVoice(s); const c = m.querySelector('#s-vcalls'); if (c) c.value = s.voiceCalls; applySettings(); save(); hear('#s-vcoach-try', s.voiceCoach); });
    on('#s-vcalls', 'change', (e) => { s.voiceCalls = e.target.value; applySettings(); save(); if (s.voiceCalls !== 'off') hear('#s-vcalls-try', s.voiceCalls); });
    on('#s-vcoach-try', 'click', (e) => { e.preventDefault(); hear('#s-vcoach-try', s.voiceCoach); });
    on('#s-vcalls-try', 'click', (e) => { e.preventDefault(); hear('#s-vcalls-try', s.voiceCalls); });
    on('#s-announce', 'change', (e) => { s.announce = e.target.checked; applySettings(); save(); if (s.announce) { AU.unlock(); AU.announce('Nf3'); } });
    { const box = m.querySelector('#s-coachcfg'); const redraw = () => { box.innerHTML = coachSettingsHtml(); wireCoachSettings(box, redraw); }; wireCoachSettings(box, redraw); }
    on('#s-eval', 'change', (e) => { s.evalBar = e.target.checked; save(); renderEval(); applyInsets(); });
    on('#s-legal', 'change', (e) => { s.legal = e.target.checked; save(); refreshHighlights(); });
    on('#s-turn', 'change', (e) => {
      s.turnBoard = e.target.checked; save();
      // switched on in a pass-and-play game: the board turns to the side to move now, not after the next move
      const G = state.game;
      if (s.turnBoard && G && state.screen === 'game' && G.kind === 'local' && !G.g.outcome && !G.busy) { G.viewSide = G.g.pos.side === WHITE ? 'white' : 'black'; view.setView(G.viewSide, s.view); renderCards(); renderHud(); }
    });
    on('#s-server', 'change', (e) => { s.server = e.target.value.trim(); save(); if (window.ChacklateNet) ChacklateNet.connect(); });
    wireAppSection(m);
    on('#s-ver', 'click', () => versionTap(m));
    on('#s-reset', 'click', async () => {
      if (!confirm(t('settings.resetConfirm'))) return;
      resetDevice(); m.close(); applyLook(); go('home');
    });
    return m;
  }

  // Redraw everything a player reads in the new language. A game, lesson or puzzle in progress
  // keeps going: only its panels are drawn again.
  function relocalise() {
    renderNav();
    if (KIND[state.screen] === 'hud') {
      if (current && current.refresh) current.refresh();
      if (state.game && state.screen === 'game') { renderTitle(); renderCards(); renderHud(); renderCoach(); }
      document.title = routeTitle(state.screen, state.screenArg);   // the tab's name in the new language too
    }
    else go(state.screen, state.screenArg);
    if (guideSt.key) guideShow(guideSt.key);
  }

  // ---------------------------------------------------------------- Labs
  // Testing tools, as in Jong Club's Labs and Nibbland's tester tools: coins, levels, unlocks, a
  // faster computer, a frame-rate meter and ways to start parts of the game again. Labs has its own
  // flask button by Settings. It is off for players (LABS_DEFAULT); seven taps on the version line in
  // Settings turn it on for testers on that device, and Hide Labs turns it off again. Everything changes this
  // device only: nothing here reaches the server, the rating board or another player.
  // Never on a child's account (the server says so), whatever the device remembers.
  function labsOn() { return !isMinor() && (state.settings.labs === undefined ? LABS_DEFAULT : !!state.settings.labs); }
  let verTaps = 0, verAt = 0;
  function versionTap(m) {
    const now = Date.now();
    verTaps = now - verAt > 1500 ? 1 : verTaps + 1;
    verAt = now;
    if (labsOn()) { if (verTaps >= 3) toast('Labs is already on.'); return; }
    if (verTaps >= 7) {
      verTaps = 0;
      if (isMinor()) return;
      m.close();
      parentGate('Labs', { always: true }).then((ok) => { if (!ok) return; state.settings.labs = true; save(); renderNav(); refreshScreenTools(); labsModal(); });
    } else if (verTaps >= 4) toast((7 - verTaps) + (7 - verTaps === 1 ? ' more tap' : ' more taps') + ' to Labs.');
  }
  // the flask button in the bar at the top, in games and lessons too
  const labsBtn = (id) => (labsOn() ? '<button class="round labs-btn" id="' + id + '" aria-label="Labs" title="Labs: testing tools">' + icon('flask') + '</button>' : '');
  function refreshScreenTools() {
    for (const [id, gear] of [['g-labs', 'g-settings'], ['ls-labs', 'ls-set']]) {
      const g = $(gear); if (!g) continue;
      const b = $(id);
      if (labsOn() && !b) { g.insertAdjacentHTML('beforebegin', labsBtn(id)); $(id).onclick = () => labsModal(); }
      else if (!labsOn() && b) b.remove();
    }
  }
  function labsModal() {
    if (!labsOn()) return;
    const P = state.progress, s = state.settings;
    const G = state.game && state.screen === 'game' ? state.game : null;
    const fen = G ? G.g.pos.fen() : E.START_FEN;
    const lv = PG.levelFor(P.xp).level;
    const season = PG.activeSeason();
    const btn = (id, label, cls) => '<button type="button" class="btn small' + (cls ? ' ' + cls : '') + '" id="' + id + '">' + label + '</button>';
    const seg = (name, cur, opts) => '<div class="seg">' + opts.map(([v, l]) => '<label><input type="radio" name="' + name + '" value="' + v + '"' + (String(cur) === String(v) ? ' checked' : '') + '><span>' + l + '</span></label>').join('') + '</div>';
    const m = modal('<div class="eyebrow">' + icon('flask') + ' Labs</div><h2>Testing tools</h2>' +
      '<p class="sub">Changes apply to this device only. Nothing here reaches the server, the Club or another player.</p>' +
      '<div class="labs-stats"><span><b>' + P.coins.toLocaleString() + '</b> ' + esc(PG.COIN_NAME) + '</span><span>Level <b>' + lv + '</b></span><span>Puzzle rating <b>' + Math.round(P.stats.puzzles.rating) + '</b></span>' + (P.premium ? '<span><b>Premium</b> on</span>' : '') + '</div>' +
      '<div class="dev-row labs-big">' + btn('lb-all', 'Unlock everything', 'primary') + btn('lb-c100k', '+100,000 ' + esc(PG.COIN_NAME), 'primary') + '</div>' +
      '<div class="label set-h">Coins and levels</div>' +
      '<div class="dev-row">' + btn('lb-c100', '+100') + btn('lb-c1k', '+1,000') + btn('lb-c0', 'Zero coins', 'ghost') + '</div>' +
      '<div class="dev-row">' + btn('lb-l1', '+1 level') + btn('lb-l10', 'Level 10') + btn('lb-l50', 'Level 50') + '</div>' +
      '<div class="dev-row"><label class="labs-inline" for="lb-rating">Puzzle rating</label><input class="text-in labs-num" id="lb-rating" type="number" min="100" max="3000" step="50" value="' + Math.round(P.stats.puzzles.rating) + '">' + btn('lb-rate', 'Set') + '</div>' +
      '<div class="label set-h">Unlocks</div>' +
      '<div class="dev-row">' + btn('lb-items', 'All collection items') + btn('lb-lessons', 'All lessons') + btn('lb-journey', 'Every Journey era') + btn('lb-ach', 'All achievements') + (season ? btn('lb-season', 'Whole season track') : '') + '</div>' +
      '<label class="toggle">Premium preview <input type="checkbox" id="lb-prem"' + (s.previewPremium ? ' checked' : '') + '></label>' +
      '<div class="field"><label for="lb-item">One item</label><div class="dev-row"><select id="lb-item">' + [...new Set(CATALOG.items.map((i) => i.category))].map((c) => { const list = CATALOG.items.filter((i) => i.category === c && !PG.isUnlocked(P, i)); return list.length ? '<optgroup label="' + esc(catName(c)) + '">' + list.map((i) => '<option value="' + esc(i.id) + '">' + esc(i.name) + '</option>').join('') + '</optgroup>' : ''; }).join('') + '</select>' + btn('lb-grant', 'Grant') + '</div></div>' +
      '<div class="label set-h">At the table</div>' +
      '<div class="field"><label for="lb-fen">Play any position (FEN)</label><div class="dev-row"><input class="text-in" id="lb-fen" spellcheck="false" autocapitalize="off" value="' + esc(fen) + '">' + btn('lb-fen-go', 'Play it') + '</div></div>' +
      '<div class="toggle"><span>Computer speed</span>' + seg('lb-speed', s.labsFast ? 'fast' : 'normal', [['normal', 'Normal'], ['fast', 'Instant']]) + '</div>' +
      '<div class="toggle"><span>Graphics</span>' + seg('lb-q', s.quality, [['high', 'High'], ['low', 'Low']]) + '</div>' +
      '<label class="toggle">Frame rate meter <input type="checkbox" id="lb-fps"' + (s.devFps ? ' checked' : '') + '></label>' +
      '<div class="dev-row">' + btn('lb-quick', 'Quick test game') + '</div>' +
      '<div class="label set-h">Start again</div>' +
      '<div class="dev-row">' + btn('lb-missions', 'Replay today\'s missions', 'ghost') + btn('lb-streak', 'Reset streak', 'ghost') + btn('lb-learn', 'Reset Learn', 'ghost') + btn('lb-place', 'Retake the placement test', 'ghost') + btn('lb-journey0', 'Reset the Journey', 'ghost') + btn('lb-wipe', 'Reset profile', 'ghost warn') + '</div>' +
      '<p class="labs-note" id="lb-note" aria-live="polite"></p>' +
      '<div class="row">' + btn('lb-hide', 'Hide Labs', 'ghost') + '<button class="btn" id="lb-set" type="button">' + icon('gear') + ' ' + t('settings.title') + '</button><button class="btn primary" data-close>' + t('common.done') + '</button></div>', { x: true, cls: 'wide labs-card' });
    const q = (sel) => m.querySelector(sel);
    const note = (text) => { q('#lb-note').textContent = text; };
    // apply a change, save, redraw what shows it, and say what happened
    const did = (text, fn) => () => { if (!labsOn()) { m.close(); return; } fn(); state.progress.labs = true; save(); renderNav(); if (current && current.refresh) current.refresh(); else if (KIND[state.screen] === 'page') go(state.screen, state.screenArg); note(text); m.querySelector('.labs-stats').innerHTML = '<span><b>' + state.progress.coins.toLocaleString() + '</b> ' + esc(PG.COIN_NAME) + '</span><span>Level <b>' + PG.levelFor(state.progress.xp).level + '</b></span><span>Puzzle rating <b>' + Math.round(state.progress.stats.puzzles.rating) + '</b></span>' + (state.progress.premium ? '<span><b>Premium</b> on</span>' : ''); };
    const p = () => state.progress;
    const items = () => CATALOG.items.forEach((i) => { if (!PG.isUnlocked(p(), i)) p().granted[i.id] = true; });
    const lessons = () => LESSONS.lessons.forEach((l) => { if (!p().lessons[l.id]) p().lessons[l.id] = { stars: 3, attempts: 1, mastered: true, completed: PG.today(), reviews: [] }; });
    const journey = () => CAMPAIGN.eras.forEach((e) => { p().journey[e.id] = { stages: e.stages.map(() => true), done: true }; });
    const ach = () => PG.ACHIEVEMENTS.forEach((x) => { if (!p().achievements[x.id]) p().achievements[x.id] = PG.today(); });
    const seasonAll = () => { if (season) p().seasons[season.id] = Math.max(p().seasons[season.id] || 0, season.tiers * PG.SEASONS.tierXp); };
    const levelTo = (n) => { p().xp = Math.max(p().xp, PG.xpFor(n)); };
    q('#lb-all').onclick = did('Everything unlocked: every item, lesson, Journey era, achievement and the season track, level 50 and 100,000 ' + PG.COIN_NAME + '.', () => { items(); lessons(); journey(); ach(); seasonAll(); levelTo(50); p().coins += 100000; });
    q('#lb-c100k').onclick = did('Added 100,000 ' + PG.COIN_NAME + '.', () => { p().coins += 100000; });
    q('#lb-c100').onclick = did('Added 100 ' + PG.COIN_NAME + '.', () => { p().coins += 100; });
    q('#lb-c1k').onclick = did('Added 1,000 ' + PG.COIN_NAME + '.', () => { p().coins += 1000; });
    q('#lb-c0').onclick = did(PG.COIN_NAME + ' set to 0, to test prices you cannot afford.', () => { p().coins = 0; });
    q('#lb-l1').onclick = did('Level raised by one.', () => { p().xp = PG.xpFor(PG.levelFor(p().xp).level + 1); });
    q('#lb-l10').onclick = did('Level set to 10.', () => { p().xp = PG.xpFor(10); });
    q('#lb-l50').onclick = did('Level set to 50.', () => { p().xp = PG.xpFor(50); });
    q('#lb-rate').onclick = did('Puzzle rating set.', () => { p().stats.puzzles.rating = Math.max(100, Math.min(3000, Math.round(+q('#lb-rating').value || 800))); });
    q('#lb-items').onclick = did('Every set, board, room and other item is now in your collection.', items);
    q('#lb-lessons').onclick = did('Every lesson is marked done with three stars.', lessons);
    q('#lb-journey').onclick = did('Every Journey era is open and finished.', journey);
    q('#lb-ach').onclick = did('Every achievement is unlocked.', ach);
    if (q('#lb-season')) q('#lb-season').onclick = did('Every step of this season\'s track is reached. Claim the rewards on the Season page.', seasonAll);
    q('#lb-prem').onchange = (e) => { s.previewPremium = e.target.checked; setEntitlements(state.account && state.account.ent); did(e.target.checked ? 'Premium preview is on.' : 'Premium preview is off.', () => {})(); };
    q('#lb-grant').onclick = () => { const it = CATALOG.items.find((i) => i.id === q('#lb-item').value); if (!it) return; did('Granted ' + it.name + '.', () => { p().granted[it.id] = true; })(); const o = q('#lb-item option:checked'); if (o) o.remove(); };
    q('#lb-fen-go').onclick = () => {
      const f = q('#lb-fen').value.trim(), err = new E.Pos().load(f);
      if (err) { note('That FEN does not load: ' + err); return; }
      m.close();
      const mode = state.setup.mode === 'online' ? 'ai' : state.setup.mode;
      startGame(Object.assign({}, state.setup, { mode, fen: f, dev: true, color: f.split(' ')[1] === 'b' ? 'black' : 'white' }));
    };
    m.querySelectorAll('input[name=lb-speed]').forEach((r) => r.addEventListener('change', () => { s.labsFast = r.value === 'fast'; save(); note(s.labsFast ? 'The computer now answers at once.' : 'The computer takes its usual time.'); }));
    m.querySelectorAll('input[name=lb-q]').forEach((r) => r.addEventListener('change', () => { s.quality = r.value; applySettings(); save(); note('Graphics set to ' + r.value + '.'); }));
    q('#lb-fps').onchange = (e) => { s.devFps = e.target.checked; save(); fpsMeter(e.target.checked); };
    q('#lb-quick').onclick = () => { m.close(); startGame({ mode: 'ai', color: 'white', level: 0, tc: 'none', fen: '', dev: true }); };
    q('#lb-missions').onclick = did('Today\'s missions start again.', () => { p().missions = { date: '', list: [], bonus: false }; });
    q('#lb-streak').onclick = did('Streak reset.', () => { p().streak = { count: 0, last: '' }; });
    q('#lb-learn').onclick = did('Every lesson is marked not done, so Learn starts from the first lesson.', () => { p().lessons = {}; });
    q('#lb-place').onclick = did('The placement test and its offer are back.', () => { p().placement = null; delete p().seen.placementOffer; });
    q('#lb-journey0').onclick = did('The Journey starts again from the first era.', () => { p().journey = {}; });
    let wipe = false;
    q('#lb-wipe').onclick = () => {
      if (!wipe) { wipe = true; q('#lb-wipe').textContent = 'Tap again to reset'; return; }
      m.close();
      parentGate('Labs', { always: true }).then((ok) => { if (!ok || !labsOn()) return; resetDevice(); applyLook(); go('home'); toast('Profile reset to a new player.'); });
    };
    q('#lb-hide').onclick = () => { s.labs = false; setEntitlements(state.account && state.account.ent); save(); m.close(); fpsMeter(false); renderNav(); refreshScreenTools(); if (['store', 'home'].includes(state.screen)) go(state.screen); toast('Labs is hidden. Tap the version line in Settings seven times to bring it back.'); };
    q('#lb-set').onclick = () => { m.close(); settingsModal(); };
  }
  // The frame-rate readout: frames the table drew in the last second (it draws only when
  // something moves, so a still table reads low), the average time per frame and the detail level.
  let fpsTimer = 0;
  function fpsMeter(on) {
    clearInterval(fpsTimer); fpsTimer = 0;
    let el = $('fps');
    if (!on) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'fps'; el.className = 'fps'; el.setAttribute('aria-hidden', 'true'); document.body.appendChild(el); }
    let last = view.stats ? view.stats() : null, at = performance.now();
    el.textContent = 'measuring…';
    fpsTimer = setInterval(() => {
      const now = performance.now(), cur = view.stats ? view.stats() : null;
      if (!cur || !last) { el.textContent = 'no 3D table'; return; }
      const n = cur.frames - last.frames, secs = (now - at) / 1000;
      el.textContent = Math.round(n / secs) + ' fps · ' + (n ? ((cur.drawMs - last.drawMs) / n).toFixed(1) : '0.0') + ' ms a frame · detail ' + cur.perf;
      last = cur; at = now;
    }, 1000);
  }

  // ---------------------------------------------------------------- installable app and reminders
  let installPrompt = null, swReg = null;
  const standalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; });
  window.addEventListener('appinstalled', () => { installPrompt = null; toast(t('settings.installed')); });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('/sw.js').then((r) => { swReg = r; }).catch(() => { /* not served by the game server: no offline shell */ });
  }
  const pushReady = () => !!(swReg && 'PushManager' in window && window.Notification && netOn());
  function appSection() {
    const s = state.settings, r = s.reminder || { on: false, hour: 19 };
    const hours = Array.from({ length: 24 }, (_, h) => '<option value="' + h + '"' + (r.hour === h ? ' selected' : '') + '>' + String(h).padStart(2, '0') + ':00</option>').join('');
    return '<div class="label set-h">' + t('settings.app') + '</div>' +
      (standalone() ? '<p class="sub mb-9">' + t('settings.app.installed') + '</p>'
        : installPrompt ? '<button class="btn" id="s-install" type="button" data-tk="settings.install">' + icon('play') + ' ' + t('settings.app.install') + '</button>'
        : isIOS() ? '<p class="sub mb-9">' + t('settings.app.ios') + '</p>'
        : '<p class="sub mb-9">' + t('settings.app.browser') + '</p>') +
      (safety && !safety.reminders ? '<label class="toggle" data-tk="settings.reminder">' + t('settings.reminder') + TIP_I + ' <small class="faint">' + t('settings.reminder.parent') + '</small><input type="checkbox" disabled></label>' :
      '<label class="toggle" data-tk="settings.reminder">' + t('settings.reminder') + TIP_I + (pushReady() ? '' : ' <small class="faint">' + t('settings.reminder.needs') + '</small>') +
      ' <select id="s-rem-h"' + (pushReady() ? '' : ' disabled') + '>' + hours + '</select><input type="checkbox" id="s-rem"' + (r.on ? ' checked' : '') + (pushReady() ? '' : ' disabled') + '></label>');
  }
  function wireAppSection(m) {
    const ib = m.querySelector('#s-install');
    if (ib) ib.onclick = async () => { const p = installPrompt; installPrompt = null; p.prompt(); try { await p.userChoice; } catch (e) { /* dismissed */ } m.close(); };
    const box = m.querySelector('#s-rem'), hr = m.querySelector('#s-rem-h');
    const apply = async () => {
      const want = { on: box.checked, hour: +hr.value };
      try { await setReminder(want); state.settings.reminder = want; save(); toast(want.on ? t('settings.reminder.set', { time: String(want.hour).padStart(2, '0') + ':00' }) : t('settings.reminder.off')); }
      catch (e) { box.checked = false; state.settings.reminder = { on: false, hour: want.hour }; save(); toast(esc(e.message), 'bad'); }
    };
    if (box) { box.onchange = apply; hr.onchange = () => { if (box.checked) apply(); }; }
  }
  async function setReminder(r) {
    const sub = await swReg.pushManager.getSubscription();
    if (!r.on) {
      if (sub) { try { await ChacklateNet.api('/api/push/unsubscribe', { endpoint: sub.endpoint }); } catch (e) { /* removed locally anyway */ } await sub.unsubscribe(); }
      return;
    }
    if (await Notification.requestPermission() !== 'granted') throw new Error(t('settings.reminder.blocked'));
    const { publicKey } = await ChacklateNet.api('/api/push/key');
    const key = Uint8Array.from(atob(publicKey.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const s = sub || await swReg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
    await ChacklateNet.api('/api/push/subscribe', { subscription: s.toJSON(), hour: r.hour, tz: -new Date().getTimezoneOffset() });
  }

  let luOpen = null;
  // from: the level before (when known). "You are now ..." is said only when the rank's title is new,
  // so levels 2 and 4 do not announce the Pawn rank the player already had.
  function levelUpModal(level, unlocked, from) {
    if (luOpen && luOpen.isConnected) { if (luOpen.level >= level) return; unlocked = luOpen.unlocked.concat(unlocked); from = Math.min(from || 0, luOpen.from || 0) || undefined; luOpen.close(); }
    AU.play('levelUp');
    const lv = PG.levelFor(PG.xpFor(level));
    const newTitle = !from || PG.levelFor(PG.xpFor(from)).title !== lv.title;
    // a world (room, board, set) is shown once, by its piece set; other items by their own picture
    const shown = [], seen = new Set();
    for (const u of unlocked) { const su = PG.suiteOf(u), k = su ? su.pieces : u.id; if (seen.has(k)) continue; seen.add(k); shown.push(su ? PG.item(su.pieces) || u : u); }
    const gift = (from ? Array.from({ length: Math.max(0, level - from) }, (_, i) => PG.levelGift(from + 1 + i)) : [PG.levelGift(level)]).reduce((a, b) => a + b, 0);
    // a new world is unveiled: its room, board and set under a silk cloth that lifts away
    const world = shown.find((u) => u.category === 'pieces' && PG.suiteOf(u));
    const worldRoom = world && PG.item(PG.suiteOf(world).room);
    const reveal = worldRoom ? '<div class="reveal" aria-hidden="true"><span class="rv-pic">' + itemArt(worldRoom, true, true) + '</span><span class="rv-cloth"></span></div>' : '';
    const m = modal('<div class="result-hero lvup">' + reveal + (newTitle ? rankEmblem(lv, 240, 240, 'lu-emb') : reveal ? '' : avatarHtml('xl')) + '<span class="result-badge win">' + t(newTitle && from ? 'home.rankUp' : 'home.levelUp') + '</span><h2 class="result-title">' + t('common.level', { n: level }) + '</h2>' + (newTitle ? '<p class="sub">' + t('home.youAreNow', { title: esc(levelTitle(lv)) }) + '</p>' : '') +
      (shown.length ? '<div class="eyebrow">' + t('season.unlocked') + '</div><div class="lu-items">' + shown.map((u) => '<span class="lu-item"><span class="lu-pic">' + itemArt(u) + '</span><b>' + esc(u.name) + '</b><small>' + esc(catName(u.category)) + '</small></span>').join('') + '</div>' : '') +
      (gift ? '<p class="lu-gift">' + icon('coin') + ' ' + t('home.next.gift', { coins: coinCount(gift) }) + '</p>' : '') +
      '<div class="row mid mt-18">' + (unlocked.length ? '<button class="btn" id="lu-col">' + t('home.seeCollection') + '</button>' : '') + (world ? '<button class="btn gold" id="lu-use">' + icon('check') + ' ' + t('journey.useSet') + '</button>' : '') + '<button class="btn primary" data-close>' + t('common.continue') + '</button></div></div>');
    m.level = level; m.unlocked = unlocked; m.from = from; luOpen = m;
    hydrate(m);
    if (KIND[state.screen] === 'hud') view.celebrate('win', -1, null, -1);
    const b = m.querySelector('#lu-col'); if (b) b.onclick = () => { m.close(); go('collection', unlocked[0].category); };
    // Use now: the new world's set, board and room together, at once
    const use = m.querySelector('#lu-use');
    if (use) use.onclick = () => { if (PG.equip(state.progress, world, ['board', 'room'])) { save(); applyLook(); AU.play('select'); renderNav(); toast(t('journey.setToast', { set: esc(world.name) })); } m.close(); };
    const rv = m.querySelector('.reveal');
    // the cloth lifts once the room's picture is in (or after a short wait, over the drawn stand-in)
    if (rv) { const img = rv.querySelector('img'), t0 = Date.now(); const wait = () => { if (!rv.isConnected) return; if ((img && img.classList.contains('in')) || Date.now() - t0 > 2600) setTimeout(() => rv.classList.add('lift'), 250); else setTimeout(wait, 150); }; wait(); }
  }

  // ---------------------------------------------------------------- game
  // One controller for every game at the table: the animal friends, the era champions, the
  // endgame dojo, pass-and-play and online games.
  function parseTc(tc) {
    if (!tc || tc === 'none') return null;
    const [m, s] = tc.split('+').map(Number);
    return { w: m * 60000, b: m * 60000, inc: s * 1000, since: 0 };
  }
  // The spoken call for a finished game, a key into voice.json events.
  // Endings only a variation has: the announcer has no call for them, the result card explains them.
  const VARIANT_END = new Set(['bare-king', 'stalemate-win', 'hill', 'three-check']);
  function resultCall(reason, winner, youWon, youLost) {
    if (!winner) return { stalemate: 'stalemate', threefold: 'draw.repetition', fivefold: 'draw.repetition', fifty: 'draw.fifty', seventyfive: 'draw.fifty',
      insufficient: 'draw.material', 'timeout-insufficient': 'draw.material', agreement: 'draw.agreed' }[reason] || 'draw.agreed';
    if (reason === 'resignation') return youLost ? 'resign.loss' : 'resign.win';
    if (reason === 'timeout') return youLost ? 'time.loss' : 'time.win';
    return youLost ? 'mate.loss' : youWon ? 'mate.win' : 'mate.loss';
  }

  function startGame(setup, restore) {
    // An online game still on the board is never swapped for another one: finish it first.
    const live = state.game;
    if (live && live.kind === 'online' && !live.g.outcome && !(live.online && live.online.ended) && setup.mode !== 'online') {
      toast(t('online.finishFirst'), 'bad');
      backToGame();
      return;
    }
    // Only ordinary games become the defaults for the next one; dojo, journey and online
    // games keep their own setup, and so does a game played on from a drill (its position is no default).
    // Quick match (personal) is one tap that picks for the player: it leaves their choices alone.
    if (!setup.dojo && !setup.journey && !setup.dev && !setup.personal && !setup.study && setup.mode !== 'online' && E.variantOf(setup.fen) === 'standard') {
      // a game at one table keeps the rival and colour last picked against the computer
      state.setup = Object.assign({}, setup, setup.mode === 'local' ? { level: state.setup.level, color: state.setup.color } : {});
    }
    const kind = setup.mode;
    let g;
    try { g = new E.Game(setup.fen || E.START_FEN); } catch (e) { g = new E.Game(); }
    const human = restore && restore.human ? restore.human : setup.color === 'black' ? BLACK : setup.color === 'random' ? (Math.random() < 0.5 ? WHITE : BLACK) : WHITE;
    const game = { kind, setup: Object.assign({}, setup), g, human, clock: parseTc(setup.tc), selected: -1, hint: null, hintStep: 0, busy: false, thinking: false, request: 0,
      viewSide: kind === 'local' ? 'white' : human === WHITE ? 'white' : 'black', coachMsg: null, evals: {}, threat: null, resultShown: false, review: null,
      online: setup.online || null, takebacks: 0, drawOffered: false,
      looks: {}, studies: {}, times: [], noted: [], timeStats: { rushed: 0, slowEasy: 0, low: false }, coachMarks: [], coachArrows: [] };
    if (setup.online && !restore) setTimeout(() => AU.event('online.found'), 400);
    if (restore) {
      for (const u of restore.moves || []) if (!g.playText(u)) break;
      if (restore.clock && game.clock) Object.assign(game.clock, restore.clock, { since: 0 });
      if (kind === 'local' && state.settings.turnBoard) game.viewSide = g.pos.side === WHITE ? 'white' : 'black';
    }
    // "Surprise me": the opponent hides a white and a black pawn in two paws and the player picks
    // one. The table waits (no moves, the camera on White's side) until the pawn is shown.
    // A table with a friend online draws the colours itself, so there the paws only show them,
    // and only one of the two friends (drawn at random) picks; the other hid the pawns and watches.
    const toss = !g.moves.length && state.settings.colourToss !== false && (!window.__SHOT || window.__TOSS) &&
      (kind === 'ai' ? setup.color === 'random' && !setup.dojo && !setup.journey && !restore : kind === 'online' && !!setup.tossBy);
    if (toss) { game.tossing = true; game.viewSide = 'white'; }
    // the picker who skips the paws still picks one, so the friend watching sees it open
    else if (kind === 'online' && setup.tossRole === 'pick' && !g.moves.length && window.ChacklateNet) ChacklateNet.send({ type: 'toss', hand: Math.random() < 0.5 ? 'left' : 'right' });
    state.game = game;
    go('game', game);
    view.setView(game.viewSide, state.settings.view, true);
    // a new game opens on a tour of the place; the opponent waits for it to land in the seat
    let toured = !(!g.moves.length && !toss);
    const afterTour = [];
    if (!toured) openingShot(game, () => { toured = true; afterTour.splice(0).forEach((f) => f()); });
    save();
    // The opponent says hello across the table.
    if (kind === 'ai' && !setup.dojo && !g.moves.length) { const who = rival(game); coachSay(sayLine(who, 'hello'), [[t('play.say.hello'), 'dismiss']], null, who); }
    const begin = () => {
      if (state.game !== game) return;
      // "You go first" or "Your friend moves first": from a set-up position Black may be to move
      if (!setup.dojo && !g.moves.length) guideSay(kind === 'local' || g.pos.side === human ? 'game.white' : 'game.black', { delay: 600 });
      gameNudge(game);
      if (!g.outcome) { maybeComputer(); coachTurn(game); }
    };
    if (toss) colourToss(game, begin); else if (toured) begin(); else afterTour.push(begin);
    preAnalyse();
  }
  // The opening shot: the camera tours the place (scene.js intro) with the screens out of the
  // way, black bars top and bottom and the place's name, like the start of a film. A tap, a
  // key or Skip goes straight to the seat. With reduced motion or animations off there is no
  // tour and the game starts at once.
  function openingShot(G, then) {
    const old = document.querySelector('.cine-bars');
    if (old) old.remove();
    // the room the game is really in: a Journey or variation game's own place, else the one equipped
    const rm = (view.rooms() || {})[(lookOverride && lookOverride.room) || PG.equipped(state.progress, 'room').data.room] || null;
    let bars = null;
    const done = () => {
      document.body.classList.remove('cinematic');
      if (bars) { const b = bars; bars = null; b.classList.add('out'); setTimeout(() => b.remove(), 450); }
      if (state.game === G) then();
    };
    const ms = view.intro(done);
    if (!ms || state.game !== G) return;
    bars = document.createElement('div');
    bars.className = 'cine-bars';
    bars.setAttribute('data-no-tips', '');
    bars.innerHTML = '<div class="cine-top"></div><div class="cine-bottom"><div class="cine-title">' +
      (rm ? '<span class="cine-name">' + esc(rm.name) + '</span>' + (rm.era ? '<span class="cine-era">' + esc(I18N.text(rm.era)) + '</span>' : '') : '') + '</div>' +
      '<button class="btn small ghost cine-go" type="button">' + t('play.skip') + '</button></div>';
    bars.addEventListener('pointerdown', (e) => { e.stopPropagation(); view.skipIntro(); });
    document.body.appendChild(bars);
    document.body.classList.add('cinematic');
  }
  // About three seconds: two closed paws, a tap, the paws open, the pawn in the tapped one is
  // the player's colour. Skip (or Escape) goes straight to the game. The colour was drawn at
  // random when the game was made, so the tapped paw simply holds it.
  // a closed paw seen from the front: four knuckles on top, the thumb tucked along the side
  const PAW_CLOSED = '<svg viewBox="0 0 120 120" aria-hidden="true"><path class="cuff" d="M38 96h44l-4 20H42z"/>' +
    '<path class="fill" d="M16 44c0-10 6-16 14-16 4-8 12-12 20-8 6-6 14-6 20 0 8-4 16 0 20 8 8 0 14 6 14 16v28c0 18-16 30-44 30S16 90 16 72z"/>' +
    '<path class="line" d="M38 30v18M60 22v24M82 30v18"/>' +
    '<path class="fill thumb" d="M10 58c0-8 8-12 14-8l10 10c4 6 2 16-6 18-10 2-18-8-18-20z"/>' +
    '<ellipse class="shine" cx="70" cy="44" rx="18" ry="7" transform="rotate(-12 70 44)"/></svg>';
  const PAW_OPEN = '<svg viewBox="0 0 120 120" aria-hidden="true"><path class="cuff" d="M38 96h44l-4 20H42z"/>' +
    '<ellipse class="fill" cx="60" cy="76" rx="46" ry="26"/>' +
    [[22, 50], [43, 40], [77, 40], [98, 50]].map(([x, y]) => '<ellipse class="fill" cx="' + x + '" cy="' + y + '" rx="10" ry="12"/><ellipse class="pad" cx="' + x + '" cy="' + (y + 2) + '" rx="5.5" ry="6.5"/>').join('') +
    '<path class="pad" d="M38 80c0-12 44-12 44 0 0 10-44 10-44 0z"/></svg>';
  function colourToss(G, then) {
    const host = document.querySelector('#screens .screen');
    const who = G.kind === 'ai' ? rival(G) : null;
    // watch: a friend online picks and this player only sees which paw they opened
    const watch = G.kind === 'online' && G.setup.tossRole === 'watch';
    const name = who ? who.name : G.setup.tossBy || t('online.yourFriend');
    const tint = who ? who.colors : ['#2f6f6a', '#173b39'];
    const set = equippedSet(), quick = !state.settings.animations;
    const pawn = (side) => snap({ kind: 'piece', set, type: 'p', side, floor: false }, 96, 128,
      side === 'w' ? medal('piece:p', '#f4e6cc', '#a08a6a') : medal('piece:p', '#4a2c1d', '#140b07'), 'toss-pawn');
    const mine = G.human === WHITE ? 'w' : 'b', other = mine === 'w' ? 'b' : 'w';
    const el = document.createElement('div');
    el.className = 'toss' + (quick ? ' still' : '');
    el.setAttribute('data-no-tips', '');
    el.style.setProperty('--paw', tint[0]); el.style.setProperty('--paw-2', tint[1]);
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', t('play.toss.label'));
    el.innerHTML = '<div class="toss-in">' + (who ? faceImg(who, 'toss-face') : '') +
      '<div class="eyebrow">' + t('play.toss.eyebrow') + '</div><h2 id="toss-h">' + (watch ? t('play.toss.waitTitle', { name: esc(name) }) : t('play.toss.title')) + '</h2>' +
      '<p class="sub" id="toss-p">' + (watch ? t('play.toss.youHid', { name: esc(name) }) : t('play.toss.hiding', { name: esc(name) })) + '</p>' +
      '<div class="toss-hands' + (watch ? ' watching' : '') + '">' + ['left', 'right'].map((h) => '<button class="toss-hand ' + h + '" data-hand="' + h + '" aria-label="' + t('play.toss.' + h) + '"' + (watch ? ' disabled' : '') + '>' +
        '<span class="paw closed">' + PAW_CLOSED + '</span><span class="paw open">' + PAW_OPEN + '</span><span class="toss-slot"></span></button>').join('') + '</div>' +
      '<button class="btn small" id="toss-skip">' + t('play.toss.skip') + '</button></div>';
    host.appendChild(el);
    document.body.classList.add('tossing');
    let done = false, picked = false, wait = 0, rec = null;
    // a toss drawn again over this one (the table left and come back to before a paw opened) takes
    // over: this one's timers then do nothing, or the game would start (and the pick be sent) twice
    const stale = () => { if (!rec || G.toss === rec) return false; done = true; clearTimeout(wait); return true; };
    const finish = () => {
      if (done || stale()) return;
      done = true;
      clearTimeout(wait);
      G.toss = null;
      el.classList.add('out');
      setTimeout(() => el.remove(), quick ? 0 : 320);
      document.body.classList.remove('tossing');
      if (state.game !== G) return;
      G.tossing = false;
      G.viewSide = G.kind === 'local' || G.human === WHITE ? 'white' : 'black';
      view.setView(G.viewSide, state.settings.view, true);
      renderCards(); refreshHighlights(); renderHud();
      AU.event(G.human === WHITE ? 'start.white' : 'start.black');
      save();
      openingShot(G, then);
    };
    // hand: the paw that was tapped (here, or by the friend when watching). The tapped paw holds
    // the picker's colour, so a watcher finds their own pawn in the other one.
    const pick = (hand) => {
      if (picked || done || stale()) return;
      picked = true;
      clearTimeout(wait);
      if (!watch) { AU.unlock(); AU.play('tap'); }
      if (G.kind === 'online' && !watch && window.ChacklateNet) ChacklateNet.send({ type: 'toss', hand });
      el.querySelectorAll('.toss-hand').forEach((b) => {
        const tapped = b.dataset.hand === hand, yours = watch ? !tapped : tapped;
        b.querySelector('.toss-slot').appendChild(el.querySelector('.toss-pawn.' + (yours ? mine : other)));
        b.classList.add(yours ? 'yours' : 'theirs');
        if (tapped) b.classList.add('tapped');
        b.disabled = true;
      });
      el.classList.add('opened');
      $('toss-h').textContent = mine === 'w' ? t('play.toss.white') : t('play.toss.black', { name });
      $('toss-p').textContent = (watch ? t(hand === 'left' ? 'play.toss.pickedLeft' : 'play.toss.pickedRight', { name }) + ' ' : '') + t(mine === 'w' ? 'play.toss.haveWhite' : 'play.toss.haveBlack');
      AU.play('move');
      setTimeout(finish, quick ? 1400 : watch ? 2600 : 1900);
    };
    // the pawns wait out of sight until a paw opens
    const stash = document.createElement('div');
    stash.className = 'toss-stash'; stash.innerHTML = pawn('w') + pawn('b');
    stash.querySelectorAll('img').forEach((img, i) => img.classList.add(i ? 'b' : 'w'));
    el.appendChild(stash);
    hydrate(stash);
    el.querySelectorAll('.toss-hand').forEach((b) => { if (!watch) b.onclick = () => pick(b.dataset.hand); });
    const randomHand = () => (Math.random() < 0.5 ? 'left' : 'right');
    let skip = finish;
    if (G.kind === 'online' && !watch) {
      // The friend is waiting to see the pick: Skip, or ten quiet seconds, picks a paw at random.
      skip = () => { pick(randomHand()); setTimeout(finish, 600); };
      wait = setTimeout(() => pick(randomHand()), 10000);
    } else if (watch) wait = setTimeout(finish, 14000);  // a friend who never picks does not hold the game up
    $('toss-skip').onclick = () => { AU.play('tap'); skip(); };
    rec = G.toss = { skip: () => skip(), reveal: pick, then };
    if (watch && G.tossHand) pick(G.tossHand);
  }
  // The game Home's big card goes back to: one left on the table for Home (live), or the one
  // saved when the page closed. Null when there is none.
  // Starting again: progress, the game left on the table, the name, the Club (friends, place,
  // ratings and a new id). Language, sound and voices stay, and so does today's play time, which
  // is a grown-up's limit. (The saved pictures are renders of the game itself, nothing personal.)
  function resetDevice() {
    const fresh = PG.fresh();
    for (const k of Object.keys(state.progress)) delete state.progress[k];
    Object.assign(state.progress, fresh);
    PG.mergeLessons(state.progress, LESSONS.lessons);
    PG.setSeason(state.progress);
    state.game = null; saved.game = null;
    state.xq = null; saved.xq = null;   // a Xiangqi game left on the table goes too
    state.settings.name = 'You';
    state.settings.resetAt = Date.now();   // tells another open tab to drop its game too
    delete state.settings.club; delete state.settings.netName; delete state.settings.ageKid;
    try { sessionStorage.clear(); } catch (e) { /* storage blocked */ }
    setEntitlements(state.account && state.account.ent);
    save();
    if (window.ChacklateClub) ChacklateClub.publish();
  }
  function resumable() {
    const G = state.game;
    if (G && !G.g.outcome && (G.kind === 'online' || G.g.moves.length)) return { live: true, n: G.g.moves.length };
    if (!G && saved.game && saved.game.moves && saved.game.moves.length) return { live: false, n: saved.game.moves.length };
    return null;
  }
  function backToGame() {
    const G = state.game;
    go('game', G);
    view.setView(G.viewSide, state.settings.view, true);
  }
  function resumeSaved() {
    const s = saved.game;
    saved.game = null;
    // A saved game is checked before it goes back on the table: a known level, a real clock with
    // times inside it, and moves as text. Anything else starts from what can be trusted.
    const setup = Object.assign({}, state.setup, s.setup && typeof s.setup === 'object' ? s.setup : {});
    if (!LEVELS[setup.level]) setup.level = 1;
    if (setup.rival && !(setup.rival.animal && Array.isArray(setup.rival.colors))) delete setup.rival;   // a damaged champion plays as the animal friend
    if (setup.mode !== 'local') setup.mode = 'ai';   // only these two are saved (an online game never is)
    if (setup.tc !== 'none' && !/^\d{1,2}\+\d{1,2}$/.test(String(setup.tc))) setup.tc = 'none';
    const tc = parseTc(setup.tc);
    let clock = null;
    if (tc && s.clock && Number.isFinite(+s.clock.w) && Number.isFinite(+s.clock.b)) {
      const most = tc.w + 600 * tc.inc;   // a clock never holds more than its start and a long game's increments
      clock = { w: Math.min(most, Math.max(1000, +s.clock.w)), b: Math.min(most, Math.max(1000, +s.clock.b)), inc: tc.inc };
    }
    const moves = Array.isArray(s.moves) ? s.moves.filter((u) => typeof u === 'string') : [];
    startGame(Object.assign(setup, { fen: s.start === E.START_FEN || typeof s.start !== 'string' ? '' : s.start }), { moves, human: s.human === WHITE || s.human === BLACK ? s.human : undefined, clock });
  }

  SCREENS.game = function () {
    const G = state.game;
    view.setAttract(false);
    setLook(G.setup.look || null);
    const online = G.kind === 'online', local = G.kind === 'local';
    const j = G.setup.journey, era = j && eraById(j.era);
    const dojo = G.setup.dojo && endgameById(G.setup.dojo);
    mount(
      '<div class="hud-top"><button class="backbtn" id="g-home">' + icon('back') + '<span>' + esc(era ? eraName(era) : (dojo ? t('play.hud.endgames') : variantOfGame(G.g) ? varName(variantOfGame(G.g)) + (G.setup.n960 >= 0 ? ' · ' + t('play.var.startNo', { n: G.setup.n960 }) : '') : t('common.nav.home'))) + '</span></button>' +
      '<div class="title" id="g-mode"></div><div class="status-chip glass" id="g-chip" role="status"></div><span class="spacer"></span>' +
      '<button class="round rb" id="g-rules" aria-label="' + t('play.rules.title') + '" aria-expanded="false"><img src="' + ART.ruleBookUri() + '" alt=""></button>' +
      '<button class="round" id="g-music" aria-label="' + t('settings.music') + '" aria-pressed="' + !!state.settings.music + '" title="' + t('settings.music') + '">' + icon(state.settings.music ? 'music' : 'musicOff') + '</button>' +
      labsBtn('g-labs') + fsBtn() + '<button class="round" id="g-settings" aria-label="' + t('settings.title') + '" title="' + t('settings.title') + '">' + icon('gear') + '</button></div>' +
      '<div class="player-card glass top" id="p-top"></div><div class="player-card glass bottom" id="p-bottom"></div>' +
      '<div class="evalbar" id="evalbar" hidden><i id="evalfill"></i></div>' +
      '<aside class="side glass' + (state.settings.sheetOpen ? '' : ' min') + '" id="side"><header><b id="side-title">' + esc(dojo ? dojo.name : t('play.hud.moves')) + '</b><button class="btn small ghost" id="g-copy" title="' + t('play.hud.copyPgn') + '">PGN</button>' +
      '<button class="sheet-tog" id="g-sheet" aria-controls="moves-wrap" aria-expanded="' + !!state.settings.sheetOpen + '" aria-label="' + t(state.settings.sheetOpen ? 'play.hud.hideMoves' : 'play.hud.showMoves') + '">' + icon('down') + '</button></header>' +
      '<div id="coach-slot"></div><div class="moves-wrap" id="moves-wrap"><ol class="moves" id="moves" aria-label="' + t('play.hud.played') + '"></ol></div>' +
      '<form id="move-form" class="move-form" autocomplete="off"><label class="sr" for="move-input">' + t('play.hud.type') + '</label><input id="move-input" class="text-in" placeholder="' + esc(moveHint(G.g.pos)) + '" spellcheck="false" autocapitalize="off" autocorrect="off" enterkeyhint="go"><button class="btn small">' + t('common.nav.play') + '</button></form></aside>' +
      '<div class="actionbar glass" id="actionbar">' +
      (online && !G.setup.undoOnce ? '' : '<button class="btn" id="g-undo">' + icon('undo') + '<span class="btn-lbl">' + t(online ? 'online.takeBack' : 'play.btn.undo') + '</span></button>') +
      (online ? '' : '<button class="btn" id="g-hint">' + icon('hint') + '<span class="btn-lbl">' + t('play.btn.hint') + '</span></button>') +
      (G.kind === 'ai' ? '<button class="btn coach-btn" id="g-coach" aria-haspopup="menu" aria-label="' + t('play.btn.coachLabel', { coach: COACH.name }) + '"><img class="portrait" src="' + face(COACH) + '" alt=""><span class="btn-lbl">' + t('play.btn.coach') + '</span></button>' : '') +
      '<span class="sep"></span>' +
      '<button class="btn" id="g-flip">' + icon('flip') + '<span class="btn-lbl">' + t('play.btn.flip') + '</span></button>' +
      '<button class="btn" id="g-view">' + icon('cam') + '<span class="btn-lbl" id="g-view-lbl">' + t(VIEW_WORD[nextView()]) + '</span></button>' +
      '<span class="sep"></span>' +
      (online ? '<button class="btn" id="g-emote" aria-haspopup="true">' + icon('smile') + '<span class="btn-lbl">' + t('play.btn.react') + '</span></button>' : '') +
      (local || dojo ? '' : '<button class="btn" id="g-draw">' + icon('draw') + '<span class="btn-lbl">' + t('play.btn.draw') + '</span></button>') +
      '<button class="btn" id="g-resign">' + icon('flag') + '<span class="btn-lbl">' + t('play.btn.resign') + '</span></button>' +
      '<button class="btn primary" id="g-claim" hidden>' + t('play.btn.claim') + '</button>' +
      '<button class="btn primary" id="g-review" hidden>' + icon('star') + '<span class="btn-lbl">' + t('play.btn.review') + '</span></button>' +
      '<button class="btn" id="g-new" hidden>' + icon('play') + '<span class="btn-lbl">' + t('play.btn.new') + '</span></button>' +
      '<button class="btn" id="g-explore" hidden>' + icon('compass') + '<span class="btn-lbl">' + t('play.btn.explore') + '</span></button>' +
      '</div>');
    const gv = variantOfGame(G.g);
    $('g-home').onclick = () => { AU.play('tap'); goBack(() => { if (era) go('era', era.id); else if (dojo) go('dojo'); else if (gv) go('variant', gv.id); else go('home'); }); };
    $('g-music').onclick = () => {
      state.settings.music = !state.settings.music; AU.unlock(); applySettings(); save();
      $('g-music').innerHTML = icon(state.settings.music ? 'music' : 'musicOff'); $('g-music').setAttribute('aria-pressed', String(!!state.settings.music));
    };
    $('g-settings').onclick = () => settingsModal();
    if ($('g-labs')) $('g-labs').onclick = () => labsModal();
    $('g-rules').onclick = () => { AU.play('tap'); ruleBook(!G.rulebook); };
    $('g-copy').onclick = (e) => { e.stopPropagation(); copy(pgn(), 'PGN'); };
    // Phones: the moves sheet folds down to its title bar (the board first); the choice is kept.
    const sheetTog = (e) => {
      if (!matchMedia('(max-width: 900px) and (orientation: portrait), (max-width: 600px)').matches) return;
      if (e && e.target.closest('#g-copy')) return;
      const open = $('side').classList.toggle('min') === false;
      state.settings.sheetOpen = open; save(); AU.play('tap');
      $('g-sheet').setAttribute('aria-expanded', String(open));
      $('g-sheet').setAttribute('aria-label', t(open ? 'play.hud.hideMoves' : 'play.hud.showMoves'));
      applyInsets();
    };
    $('side').querySelector('header').onclick = sheetTog;
    if ($('g-undo')) $('g-undo').onclick = undo;
    if ($('g-hint')) $('g-hint').onclick = hint;
    if ($('g-coach')) $('g-coach').onclick = () => { AU.unlock(); coachMenu(); };
    $('g-flip').onclick = () => { AU.play('tap'); G.viewSide = G.viewSide === 'white' ? 'black' : 'white'; view.setView(G.viewSide, state.settings.view); renderCards(); renderHud(); };
    $('g-view').onclick = () => { AU.play('tap'); state.settings.view = nextView(); view.setView(G.viewSide, state.settings.view); save(); renderHud(); };
    if ($('g-draw')) $('g-draw').onclick = offerDraw;
    if ($('g-emote')) $('g-emote').onclick = emotePicker;
    $('g-resign').onclick = resign;
    $('g-claim').onclick = () => { if (G.g.claimDraw()) { G.request++; if (online) ChacklateNet.send({ type: 'claim' }); endGame(); } };
    $('g-review').onclick = () => go('review', { start: G.g.startFen, ucis: G.g.uciMoves(), side: local ? WHITE : G.human, title: titleFor(G), review: G.review, level: G.kind === 'ai' ? G.setup.level : undefined, rival: G.kind === 'ai' ? rival(G) : null, times: G.times, report: G.report, summary: true });
    $('g-new').onclick = () => newGameModal();
    $('g-explore').onclick = () => { if (view.explore && view.explore(true)) AU.play('tap'); };
    $('move-form').onsubmit = (e) => {
      e.preventDefault();
      const input = $('move-input'), text = input.value.trim();
      if (!text || !humanTurn()) return;
      const m = G.g.pos.parseMove(text, G.g.legal);
      if (m === null || m === undefined) { toast(t('play.notLegal', { move: esc(text) })); AU.play('illegal'); return; }
      input.value = '';
      guardMove(m, () => playMove(m, true));
    };
    setHooks({
      onSquare: onSquare,
      canDrag: (sq) => humanTurn() && E.pieceAt(G.g.pos, sq) && Math.sign(E.pieceAt(G.g.pos, sq)) === G.g.pos.side,
      canMove: (sq) => humanTurn() && G.g.targets(sq).length > 0,
      onDrop: (from, to) => {
        if (!humanTurn() || !G.g.targets(from).includes(to)) { if (from !== to) AU.play('illegal'); return false; }
        attempt(from, to, true);
        return true;
      },
    });
    view.setBoard(piecesOf(G.g.pos), capturedFor(G.g));
    G.rulebook = false;
    pauseClock(G, false);
    if (G.botDue) { G.botDue = false; setTimeout(() => { if (state.game === G && state.screen === 'game') maybeComputer(); }, 300); }
    renderTitle();
    renderCards();
    refreshHighlights();
    renderHud();
    // back on a table left while the paws were still closed (Back, then Forward): they come back
    if (G.tossing && G.toss && !document.querySelector('.toss')) colourToss(G, G.toss.then);
    return {
      leave() { if (exploring) view.explore(false, true); view.setClock(null); document.body.classList.remove('tossing'); save(); },
      escape() { if (exploring) view.explore(false); else if (G.toss) G.toss.skip(); else if (G.rulebook) ruleBook(false); else if (G.selected >= 0) { G.selected = -1; refreshHighlights(); } },
      key(e) {
        if (exploring) { if (e.key === 'r' || e.key === 'R') view.explore(false); return; }
        if (e.key === 'f') $('g-flip').click();
      },
    };
  };
  function titleFor(G) {
    const v = variantOfGame(G.g);
    if (v) return varName(v) + ' · ' + (G.kind === 'ai' ? t('learn.vs', { name: rival(G).name }) : t('learn.local'));
    if (G.setup.dojo) { const d = endgameById(G.setup.dojo); return t(G.setup.journey ? 'common.nav.journey' : 'learn.dojoTitle') + (d ? ' · ' + I18N.text(d.name) : ''); }
    if (G.kind === 'ai') return t('learn.vs', { name: rival(G).name });
    if (G.kind === 'online') return t('play.onlineTitle', { tc: G.online && G.online.tc || G.setup.tc || '' });
    return t('learn.local');
  }
  function renderTitle() {
    const G = state.game, el = $('g-mode');
    if (!G || !el) return;
    const who = G.kind === 'ai' && !G.setup.dojo ? rival(G) : null;
    const art = who ? face(who) : G.setup.dojo ? medal('piece:k', '#5b4a8a', '#2c2248') : G.kind === 'online' ? medal('emblem:crown', '#2f6f6a', '#173b39') : medal('piece:n', '#a3294f', '#5c1328');
    el.innerHTML = '<img class="portrait" src="' + art + '" alt=""><span>' + esc(titleFor(G)) + (G.setup.tc && G.setup.tc !== 'none' && G.kind !== 'online' ? ' · ' + esc(G.setup.tc) : '') + '</span>';
  }

  // ----- the rule book
  // A sheet over the moves panel with the special rules that matter in this game right now, each
  // with a small board picture and its lesson. The board stays playable underneath. Against a bot
  // the clocks wait while it is open; a game against a person is never paused.
  const againstPerson = (G) => G.kind === 'online' || G.kind === 'local';
  function pauseClock(G, on) {
    if (!G.clock || (on && againstPerson(G))) return;
    G.paused = on;
    G.clock.since = 0;   // the next tick starts counting again from then
  }
  function ruleBook(open) {
    const G = state.game;
    if (!G || state.screen !== 'game') return;
    G.rulebook = open;
    pauseClock(G, open);
    $('g-rules').setAttribute('aria-expanded', String(open));
    $('g-rules').classList.toggle('on', open);
    let el = $('rulebook');
    if (!open) {
      // focus inside the closing book goes back to the button that opened it
      if (el) { const had = el.contains(document.activeElement); el.remove(); if (had) $('g-rules').focus({ preventScroll: true }); }
      applyInsets();
      return;
    }
    if (!el) {
      el = document.createElement('aside');
      el.id = 'rulebook';
      el.className = 'side glass rulebook';
      el.setAttribute('aria-label', t('play.rules.title'));
      $('side').after(el);
    }
    renderRuleBook();
    applyInsets();   // Rooky steps above the rule book, not onto its close button
    const first = el.querySelector('.x'); if (first) first.focus({ preventScroll: true });
  }
  function renderRuleBook() {
    const G = state.game, el = $('rulebook');
    if (!G || !el) return;
    const local = G.kind === 'local';
    const side = local ? G.g.pos.side : G.human;
    const list = RULES.forGame(G.g, side, !local);
    const timedPerson = againstPerson(G) && (G.clock || G.kind === 'online');
    const note = timedPerson ? t('play.rules.running') : G.clock ? t('play.rules.wait') : '';
    const link = (id, title) => '<button class="btn small ghost rb-link" data-rule-lesson="' + esc(id) + '">' + icon('learn') + '<span>' + t('play.rules.lesson', { title: esc(title) }) + '</span>' + icon('next') + '</button>';
    const lessonTitle = (id) => (LESSONS.lessons.find((l) => l.id === id) || {}).title || 'Learn';
    // A variation's rule book is its own rule sheet, with its lesson.
    const v = variantOfGame(G.g);
    el.innerHTML = '<header><img class="rb-ico" src="' + ART.ruleBookUri() + '" alt=""><b>' + (v ? t('play.rules.variant', { name: esc(varName(v)) }) : t('play.rules.title')) + '</b><button class="round sm x" id="rb-close" aria-label="' + t('play.rules.close') + '">' + icon('x') + '</button></header>' +
      '<div class="rb-body">' + (note ? '<p class="rb-note">' + icon('clock') + '<span>' + esc(note) + '</span></p>' : '') +
      (v ? ruleSheet(v) + '<button class="btn small ghost rb-link" data-rule-lesson="variant.' + esc(v.id) + '">' + icon('learn') + '<span>' + t('play.rules.lesson', { title: esc(v.lesson.title) }) + '</span>' + icon('next') + '</button>' : list.map((r) => '<article class="rule' + (r.now ? ' now' : '') + '"><img class="rb-pic" src="' + ART.diagramUri(r.pic) + '" alt="">' +
        '<div><h3>' + esc(r.title) + (r.now ? ' <span class="pill gold">' + t('play.rules.now') + '</span>' : '') + '</h3>' +
        '<p class="rb-line">' + esc(r.line) + '</p><p class="rb-text">' + esc(r.text) + '</p>' +
        link(r.lesson, lessonTitle(r.lesson)) + (r.also ? link(r.also.id, lessonTitle(r.also.id)) : '') + '</div></article>').join('')) + '</div>';
    $('rb-close').onclick = () => { AU.play('tap'); ruleBook(false); };
    el.querySelectorAll('[data-rule-lesson]').forEach((b) => { b.onclick = () => ruleLesson(b.dataset.ruleLesson); });
  }
  // A game against a person keeps going, so its lessons wait for the end of the game; a bot waits
  // for the player, so the lesson opens now and its back button returns to the table.
  function ruleLesson(id) {
    const G = state.game;
    AU.play('tap');
    if (againstPerson(G) && (G.clock || G.kind === 'online') && !G.g.outcome) { toast(t('play.rules.clockWaits')); return; }
    if (!id.startsWith('variant.') && lockedLesson(id)) { go('lesson', id); return; }   // says it is Premium; the clock keeps going
    if (!G.g.outcome) pauseClock(G, true);
    if (id.startsWith('variant.')) go('lesson', { variant: id.slice(8), back: 'game' });
    else go('lesson', { id, back: 'game' });
  }

  function capturedFor(g) {
    const out = { byWhite: [], byBlack: [] };
    g.captured.forEach((p) => { if (p) (p < 0 ? out.byWhite : out.byBlack).push(p); });
    return out;
  }
  function humanTurn() {
    const G = state.game;
    if (!G || G.g.outcome || G.busy || G.thinking || G.tossing) return false;
    if (G.kind === 'local') return true;
    return G.g.pos.side === G.human && !G.checking;
  }
  function sideName(G, side) {
    if (G.kind === 'ai') return side === G.human ? myName() : rival(G).name;
    if (G.kind === 'online') return side === G.human ? myName() : (G.online && G.online.opponent ? G.online.opponent.name : t('play.opponent'));
    return t(side === WHITE ? 'play.color.white' : 'play.color.black');
  }
  // Little drawn pieces for the captured row: ivory for White's, ebony with gold for Black's.
  const CAP_INK = { w: { fill: '#f6ecd9', stroke: '#8a7458', ink: '#5a4630' }, b: { fill: '#2b1c14', stroke: '#d9b46a', ink: '#d9b46a' } };
  const capImg = (pt, color, old) => '<img src="' + ART.pieceUri(pieceArt(pt, old), CAP_INK[color]) + '" alt="' + t(color === 'w' ? 'play.capWhite' : 'play.capBlack', { piece: old ? OLD_NAME[pt] : PIECE_NAME[pt].toLowerCase() }) + '">';

  // The two players' cards: portrait, name, who they are, the pieces they have taken and
  // their clock. The parts that change each move are filled in by renderHud.
  function renderCards() {
    const G = state.game;
    if (!G || state.screen !== 'game') return;
    const bottomSide = G.viewSide === 'black' ? BLACK : WHITE;
    for (const [id, side] of [['p-bottom', bottomSide], ['p-top', -bottomSide]]) {
      const el = $(id);
      const you = G.kind !== 'local' && side === G.human;
      const ai = G.kind === 'ai' && side !== G.human;
      const opp = G.kind === 'online' && side !== G.human && G.online && G.online.opponent;
      const who = ai ? rival(G) : null;
      let pp, sub;
      if (you) { pp = avatarHtml('sm'); sub = t('common.level', { n: PG.levelFor(state.progress.xp).level }) + (G.online && G.online.rating ? ' · ' + t('play.rating', { n: G.online.rating }) : ''); }
      else if (who) { pp = '<img class="portrait" src="' + face(who) + '" alt="">'; sub = G.setup.dojo ? t('play.fullStrength') : who.era ? t('play.championOf', { era: eraName(eraById(who.era) || { name: '' }) }) : t('common.level', { n: G.setup.level + 1 }) + ' · ' + bandName(G.setup.level); }
      else if (opp) { pp = avatarHtml('sm', opp.avatar, opp.frame); sub = opp.label || t('play.rating', { n: opp.rating || '?' }); }
      else { pp = '<img src="' + (side === WHITE ? medal('piece:k', '#f4e6cc', '#a08a6a') : medal('piece:k', '#4a2c1d', '#140b07')) + '" alt="">'; sub = t(side === WHITE ? 'play.lightPieces' : 'play.darkPieces'); }
      el.innerHTML = '<div class="pp">' + pp + '</div><div class="who"><div class="name">' + esc(sideName(G, side)) + '</div><div class="sub"><span class="tl">' + esc(sub) + '</span></div>' +
        '<div class="taken"><span class="checks" hidden></span><span class="caps"></span><span class="adv"></span></div></div>' +
        '<div class="clock skin-' + (clockSkin ? clockSkin.css : 'classic') + '" data-side="' + side + '"' + (G.clock || G.kind === 'online' ? '' : ' hidden') + '></div>';
      el.dataset.side = side;
    }
    renderClocks();
  }

  // A move's landing squares, split into empty ones and enemy pieces: a Chess960 castle lands on
  // the player's own rook, which is not a capture.
  const splitTargets = (pos, ts) => {
    const foe = (s) => { const p = E.pieceAt(pos, s); return p && Math.sign(p) !== pos.side; };
    return { targets: ts.filter((s) => !foe(s)), captures: ts.filter(foe) };
  };
  // King of the Hill: the four centre squares glow green.
  const HILL = ['d4', 'e4', 'd5', 'e5'];
  const hillMarks = (fen) => (E.variantOf(fen) === 'koth' ? HILL.flatMap((n) => [{ sq: sqIndex(n), color: '#5fd39a', alpha: 0.34 }, { sq: sqIndex(n), color: '#8ff0bf', alpha: 0.75, shape: 1 }]) : []);
  function refreshHighlights() {
    const G = state.game;
    if (!G || state.screen !== 'game') return;
    const g = G.g;
    const h = { selected: G.selected, targets: [], captures: [], lastFrom: -1, lastTo: -1, check: -1, hintFrom: -1, hintTo: -1, marks: [] };
    if (g.moves.length) { const last = g.moves[g.moves.length - 1]; h.lastFrom = E.mFrom(last); h.lastTo = E.mTo(last); }
    if (g.pos.inCheck()) h.check = kingSquare(g.pos, g.pos.side);
    if (G.selected >= 0 && state.settings.legal) {
      for (const t of g.targets(G.selected)) {
        const victim = E.pieceAt(g.pos, t) * g.pos.side < 0;
        const isEp = !victim && Math.abs(E.pieceAt(g.pos, G.selected)) === E.P && (t & 7) !== (G.selected & 7);
        (victim || isEp ? h.captures : h.targets).push(t);
      }
    }
    h.marks = hillMarks(g.pos.fen());
    // what the coach points at: its marked squares glow, its arrows show moves (once the player picks up a piece, they step aside)
    if (G.coachMsg && G.selected < 0) h.spots = toSpots(G.coachMarks);
    view.setHighlights(h);
    view.setArrows(G.coachMsg && G.selected < 0 ? toArrows(G.coachArrows) : []);
  }

  function onSquare(sq) {
    const G = state.game;
    if (!humanTurn()) return;
    const g = G.g;
    const piece = E.pieceAt(g.pos, sq);
    if (G.selected >= 0 && G.selected !== sq && g.targets(G.selected).includes(sq)) { attempt(G.selected, sq); return; }
    if (piece && Math.sign(piece) === g.pos.side) {
      if (G.selected !== sq) AU.play('select');
      G.selected = sq;
      if (!g.targets(sq).length) toast(t('play.noMoves'));
    } else { if (G.selected >= 0 && piece === 0) AU.play('illegal'); G.selected = -1; }
    refreshHighlights();
  }
  function attempt(from, to, dropped) {
    const G = state.game, g = G.g;
    // In chaturanga a soldier can only become a Mantri, so there is nothing to choose.
    if (g.needsPromotion(from, to) && g.pos.ch) { const m = g.find(from, to, E.Q); if (m !== null) playMove(m, true, dropped); return; }
    if (g.needsPromotion(from, to)) {
      choosePromotion(g.pos.side, (kind) => {
        const m = kind ? g.find(from, to, kind) : null;
        if (m !== null) guardMove(m, () => playMove(m, true)); else view.setBoard(piecesOf(g.pos), capturedFor(g));
      });
      return;
    }
    const m = g.find(from, to, 0);
    if (m !== null) guardMove(m, () => playMove(m, true, dropped));
  }

  // Lessons, drills and puzzles keep moving: their captures skip the capture scene.
  const quickMove = (info, done) => view.animateMove(info, done, { cinema: false });

  function playMove(m, byHuman, dropped) {
    const G = state.game, g = G.g;
    const moverKey = g.pos.side === WHITE ? 'w' : 'b';
    const before = { fen: g.startFen, moves: g.uciMoves(), side: g.pos.side };
    const info = g.play(m);
    if (!info) return;
    if (byHuman) guideIdle(null);
    if (G.kind === 'online' && byHuman) ChacklateNet.send({ type: 'move', uci: E.uci(m), ply: g.moves.length - 1 });
    if (G.kind !== 'online') pressClock(moverKey);
    G.request++;
    G.selected = -1; G.hint = null; G.hintStep = 0; G.hintData = null; G.threat = null; G.coachArrows = []; G.coachMarks = [];
    // The opponent's hello makes way once the game is under way; the coach's last word folds away.
    if (G.coachMsg && (G.coachMsg.who || G.coachMsg.kind !== 'move' || G.coachMsg.expanded)) G.coachMsg = null;
    G.busy = true;
    const quick = G.clock && G.clock[moverKey] < 10000;   // effects off under 10 s, per the art bible
    // Captures and castling play a short scene, except online, where the server's clock keeps running.
    const cinema = !!(info.captured || info.rook) && !quick && state.settings.captureScenes && G.kind !== 'online';
    const sound = info.check && !g.outcome ? 'check' : info.promo ? 'promote' : cinema ? 'move' : info.rook ? 'castle' : info.captured ? 'capture' : 'move';
    setTimeout(() => AU.play(sound, info), dropped ? 0 : 140);
    if (!g.outcome) setTimeout(() => AU.announce(info.san, !!g.pos.ch).then((said) => { if (!said && info.check) AU.event('check'); }), dropped ? 120 : 260);
    renderHud();
    G.cinema = view.animateMove(info, () => {
      G.busy = false;
      if (G.cinema) { G.cinema = false; if (G.clock) G.clock.since = performance.now(); }
      if (state.game !== G) return;
      view.setBoard(piecesOf(g.pos), capturedFor(g));
      if (G.kind === 'local' && state.settings.turnBoard && !g.outcome) {
        G.viewSide = g.pos.side === WHITE ? 'white' : 'black';
        view.setView(G.viewSide, state.settings.view);
        renderCards();
      }
      refreshHighlights();
      renderHud();
      save();
      if (G.setup.dojo && dojoCheck(G, info)) return;
      if (g.outcome) endGame();
      else { maybeComputer(); gameNudge(G); coachTurn(G); }
    }, { quick, cinema, onImpact: () => AU.play(info.rook ? 'castle' : 'capture', info) });
    // the clocks wait while a capture scene plays (local games; see clockRunning)
    if (G.cinema && G.clock) G.clock.since = 0;
    refreshHighlights();
    if (byHuman && G.kind === 'ai') liveCoach(before, info);
    if (!g.outcome) preAnalyse();
  }

  // ----- clocks (local games; online clocks come from the server)
  function clockRunning(G) { return G.clock && !G.g.outcome && G.g.moves.length > 0 && G.kind !== 'online' && !G.paused && !(G.cinema && view.capturePlaying()); }
  function pressClock(moverKey) {
    const G = state.game, c = G.clock;
    if (!c) return;
    const now = performance.now();
    if (G.g.moves.length > 1 && c.since) c[moverKey] = Math.max(0, c[moverKey] - (now - c.since));
    if (G.g.moves.length > 1) c[moverKey] += c.inc;
    c.since = now;
  }
  let lowTick = 0;
  setInterval(() => {
    const G = state.game;
    if (!G || state.screen !== 'game' || !G.clock) return;
    if (clockRunning(G)) {
      const now = performance.now();
      const k = G.g.pos.side === WHITE ? 'w' : 'b';
      if (G.clock.since) G.clock[k] = Math.max(0, G.clock[k] - (now - G.clock.since));
      G.clock.since = now;
      if (G.clock[k] <= 0) { G.request++; G.thinking = false; G.g.timeout(G.g.pos.side); endGame(); }
      else if (G.clock[k] < 10000 && (G.kind === 'local' || G.g.pos.side === G.human) && Date.now() - lowTick > 1000) {
        G.timeStats.low = true; lowTick = Date.now(); AU.play('low'); if (!G.lowCalled && G.kind !== 'local') { G.lowCalled = true; AU.event('time.low'); } }
    }
    renderClocks();
  }, 100);
  const fmt = (ms) => { const s = Math.max(0, ms) / 1000; if (s < 10) return s.toFixed(1); const m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + String(r).padStart(2, '0'); };

  // ----- the computer
  // The guide helps on the child's turn: a word when their king is in check (the first two times in
  // a game), and the hint button when they have been thinking a long while.
  function gameNudge(G) {
    if (state.game !== G || G.g.outcome || G.kind === 'online' || G.setup.dojo || G.g.pos.side !== G.human && G.kind !== 'local') return;
    if (G.g.pos.inCheck() && (G.checkTips = (G.checkTips || 0) + 1) <= 2) guideSay('game.check', { force: true, delay: 1100 });
    if (G.kind === 'ai' && CFG().on) guideIdle('game.idle', 40000);   // "tap Hint": only with a Hint button
  }
  function maybeComputer() {
    const G = state.game, g = G.g;
    if (G.kind !== 'ai' || g.outcome || g.pos.side === G.human || G.busy) return;
    const level = LEVELS[G.setup.level];
    let timeMs = level.timeMs;
    if (G.clock) { const left = G.clock[g.pos.side === WHITE ? 'w' : 'b']; timeMs = Math.max(120, Math.min(timeMs, left / 30 + G.clock.inc * 0.6)); }
    if (state.settings.labsFast && labsOn()) timeMs = Math.min(timeMs, 80);   // Labs: the computer answers at once
    G.thinking = true;
    renderHud();
    const started = performance.now();
    const id = ++G.request;
    job('play', { type: 'search', fen: g.startFen, moves: g.uciMoves(), opts: Object.assign({}, level, { timeMs }) }, (r) => {
      if (id !== G.request || state.game !== G) return;
      // the workers restart when the language changes: ask again rather than leave the bot frozen
      if (r && r.error) { G.thinking = false; setTimeout(() => { if (state.game === G && id === G.request && !G.g.outcome) maybeComputer(); }, 50); return; }
      const delay = state.settings.labsFast && labsOn() ? 0 : Math.max(0, 420 - (performance.now() - started));
      setTimeout(() => {
        if (id !== G.request || state.game !== G) return;
        G.thinking = false;
        // a rule-book lesson or review is open: the bot waits, like the clock, until the player is back
        if (state.screen !== 'game') { G.botDue = true; return; }
        const m = r.uci ? g.pos.parseMove(r.uci, g.legal) : null;
        if (m !== null && m !== undefined) playMove(m, false); else renderHud();
      }, delay);
    });
  }

  // ----- the coach (computer games only; never during online play)
  function preAnalyse() {
    const G = state.game;
    if (!G || G.kind === 'online' || G.g.outcome) return;
    const key = G.g.moves.length;
    if (G.evals[key]) return;
    const here = G.g.uciMoves().join(' ');
    job('analysis', { type: 'analyse', fen: G.g.startFen, moves: G.g.uciMoves(), timeMs: 260 }, (r) => {
      // the same move count is not the same position after a take-back and new moves
      if (r.error || state.game !== G || G.g.uciMoves().join(' ') !== here) return;
      G.evals[key] = r;
      renderEval();
    }, null, () => state.game !== G || G.g.uciMoves().join(' ') !== here);
  }
  function renderEval() {
    const G = state.game; if (!G) return;
    const bar = $('evalbar'); if (!bar) return;
    const show = state.settings.evalBar && G.kind !== 'online';
    bar.hidden = !show;
    const e = G.evals[G.g.moves.length];
    if (!show || !e) return;
    const white = e.cp * G.g.pos.side;
    $('evalfill').style.height = Math.round(C.winProb(white) * 100) + '%';
    const sideWord = (w) => t(w ? 'play.color.white' : 'play.color.black');
    bar.dataset.tip = t('play.eval.title') + '|' + (e.mate ? t('play.eval.mate', { side: sideWord(e.mate * G.g.pos.side > 0), n: Math.abs(e.mate) })
      : Math.abs(white) < 30 ? t('play.eval.even') : t('play.eval.ahead', { side: sideWord(white > 0), n: I18N.num(Math.abs(white) / 100, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })) + ' ' + t('play.eval.more');
  }
  // ----- Rooky the coach and mentor (games against the computer; never online)
  // The Analyst runs in the analysis worker (mentor.js study, look, check); the Coach grades moves
  // and gives hints; the Mentor plans, thinks ahead and teaches. Every line comes from the engine's
  // facts. M writes on screen in the player's language; ME writes the same line in English for the
  // recorded voice. Settings: state.settings.coachCfg (the coaching spec's table, three modes).
  const CFG = () => state.settings.coachCfg;
  const coachOn = (G) => !!G && G.kind === 'ai' && !!CFG().on;
  const strength = () => Math.max(state.progress.stats.puzzles.rating || 800, 600 + 150 * PG.personalLevel(state.progress, 7));
  const coachLevel = () => M.levelFor(CFG(), strength());
  // What Rooky said lately (so lines are not repeated) and his notes on the player, across games.
  const coachMem = () => state.progress.coach || (state.progress.coach = { said: [], warned: [], noted: [] });
  function remember(list, key, n) { const m = coachMem(); const l = m[list] || (m[list] = []); l.push(key); while (l.length > (n || 24)) l.shift(); }
  const SPOT = { good: '#3ee07a', bad: '#ff4a40', warn: '#f0b44a', target: '#ff8a3d', idea: '#2fd8ff', best: '#7fd6a4', them: '#ff5a50' };
  const toSpots = (marks) => (marks || []).map((m) => ({ sq: sqIndex(m.sq), color: SPOT[m.color] || SPOT.idea, pulse: m.color === 'bad' || m.color === 'idea' })).filter((m) => m.sq >= 0);
  const toArrows = (arrows) => (arrows || []).map((a) => ({ from: sqIndex(a.from), to: sqIndex(a.to), color: SPOT[a.color] || SPOT.idea })).filter((a) => a.from >= 0 && a.to >= 0);
  // The same mentor call in both languages: [on screen, English for the voice].
  const both = (fn, ...args) => [M[fn](...args), ME[fn](...args)];
  // Rooky says a line in his recorded voice (audio.js puts it together from recorded phrases).
  function coachSpeak(en) { if (CFG().audio && en) { AU.unlock(); AU.coach(en); } }

  // When the player's turn starts: look at the position once (threats, chances, the best moves),
  // in the background, so hints, warnings and the move feedback are ready without a wait.
  function coachTurn(G) {
    if (!coachOn(G) || G.g.outcome || G.g.pos.side !== G.human || G.tossing) return;
    const key = G.g.moves.length;
    G.turnStart = performance.now();
    if (G.looks[key]) return;
    lookAt(G, (lk) => proactive(G, lk));
  }
  // A look already on its way for this very position is shared, so a hint does not wait for two.
  function lookAt(G, done, timeMs, urgent) {
    const key = G.g.moves.length, moves = G.g.uciMoves(), here = moves.join(' ');
    if (G.looks[key] && !timeMs) { done(G.looks[key]); return; }
    const wait = G.lookWait || (G.lookWait = {});
    if (wait[here]) { wait[here].push(done); if (urgent) wait[here].urgent(); return; }
    wait[here] = [done];
    const id = job('analysis', { type: 'look', fen: G.g.startFen, moves, opts: { timeMs: timeMs || 200, alts: 3, plies: 4 } }, (r) => {
      const cbs = wait[here] || []; delete wait[here];
      // the same move count is not the same position after a take-back and new moves
      if (r.error || !r.look || state.game !== G || G.g.uciMoves().join(' ') !== here) return;
      r.look.enteredEndgame = r.look.phase === 'endgame' && !G.endgameSaid;
      G.looks[key] = r.look;
      for (const cb of cbs) cb(r.look);
    }, null, () => { const gone = state.game !== G || G.g.uciMoves().join(' ') !== here; if (gone) delete wait[here]; return gone; });
    wait[here].urgent = () => jobFirst('analysis', id);
    if (urgent) wait[here].urgent();
  }
  // Thinking assistance and Mentor mode: at most one word per turn, only when it matters.
  function proactive(G, lk) {
    const cfg = CFG();
    if (lk.over || state.game !== G || !coachOn(G) || G.g.pos.side !== G.human) return;
    // a warning about the player's own last move stays up while it is still the story
    const m = G.coachMsg;
    if (m && m.kind === 'move' && (m.grade === 'blunder' || m.grade === 'mistake') && m.ply === G.g.moves.length - 2) return;
    if (m && (m.kind === 'hint' || m.kind === 'warn')) return;
    const ply = G.g.moves.length;
    let pickd = null;
    if (cfg.think) {
      const [th, the] = both('threats', lk, coachMem().warned);
      if (th.length && th[0].w >= 4) { pickd = { kind: 'threat', group: 'threat', lines: [th[0].text], en: [the[0].text], marks: th[0].marks, id: th[0].id }; remember('warned', th[0].id, 30); }
      if (!pickd && lk.mate && (G.lastChance === undefined || ply - G.lastChance >= 4)) {
        const [r, re] = both('mateRadar', lk);
        pickd = { kind: 'chance', group: 'mate', lines: [r.mine.n === 1 ? M.tr('op.mate1') : M.tr('op.mate', { n: r.mine.n })], en: [r.mine.n === 1 ? ME.tr('op.mate1') : ME.tr('op.mate', { n: r.mine.n })], show: true };
        void re; G.lastChance = ply;
      }
      if (!pickd && (G.lastChance === undefined || ply - G.lastChance >= 4)) {
        const [ch, che] = both('chances', lk);
        if (ch.length && ch[0].real) { pickd = { kind: 'chance', group: 'chance', lines: [ch[0].text], en: [che[0].text], show: true }; G.lastChance = ply; }
      }
    }
    if (!pickd && cfg.mentor) {
      if (lk.trap && !G.noted.includes('trap:' + lk.trap.name)) {
        const [a, b] = [M.tr('o.trap', { name: I18N.text(lk.trap.name), idea: M.tr(lk.trap.idea) }), ME.tr('o.trap', { name: lk.trap.name, idea: ME.tr(lk.trap.idea) })];
        pickd = { kind: 'mentor', group: 'mentor', lines: [a], en: [b] }; G.noted.push('trap:' + lk.trap.name);
      } else if (lk.phase === 'endgame' && !G.endgameSaid) {
        G.endgameSaid = true;
        const [g1, g2] = both('phaseGuide', lk, coachLevel());
        pickd = { kind: 'mentor', group: 'mentor', title: g1.title, lines: g1.lines, en: g2.lines, marks: g1.marks };
      } else if (lk.opening && lk.opening.name && G.openingSaid !== lk.opening.name && lk.phase === 'opening') {
        G.openingSaid = lk.opening.name;
        const [g1, g2] = both('phaseGuide', lk, coachLevel());
        pickd = { kind: 'mentor', group: 'mentor', title: g1.title, lines: g1.lines.slice(0, 2), en: g2.lines.slice(0, 2), marks: g1.marks };
      } else if (ply - (G.lastPlan || 0) >= 10) {
        const [p1, p2] = both('plans', lk);
        if (p1.length && !G.noted.includes(p1[0].text)) { G.lastPlan = ply; G.noted.push(p1[0].text); pickd = { kind: 'mentor', group: 'mentor', lines: [p1[0].text], en: [p2[0].text], marks: p1[0].marks }; }
      }
    }
    if (!pickd && cfg.time && G.clock && G.clock.base) {
      const t1 = M.timeThink(lk, clockFacts(G)), t2 = ME.timeThink(lk, clockFacts(G));
      if (t1 && !G.noted.includes('think:' + ply)) { G.noted.push('think:' + ply); pickd = { kind: 'time', group: 'mentor', lines: [t1.text], en: [t2.text] }; }
    }
    if (!pickd) return;
    const opener = M.lineKey(pickd.group, coachMem().said);
    remember('said', opener);
    say(Object.assign(pickd, { head: M.tr(opener), enHead: ME.tr(opener), lk }));
  }
  function clockFacts(G) {
    const c = G.clock, me = G.human === WHITE ? 'w' : 'b', them = me === 'w' ? 'b' : 'w';
    return { base: c.base, inc: c.inc, left: c[me], oppLeft: c[them] };
  }

  // After the player's move: grade it (five grades) and say as much as the depth setting asks.
  function liveCoach(before, info) {
    const G = state.game, cfg = CFG();
    if (!coachOn(G)) return;
    const ply = G.g.moves.length - 1;
    const spent = G.turnStart ? performance.now() - G.turnStart : 0;
    G.times[ply] = spent;
    const deep = cfg.depth >= 3;
    const pre = G.looks[ply] ? { alts: G.looks[ply].alts, threat: G.looks[ply].threat || null, assess: G.looks[ply].assess } : null;
    job('analysis', { type: 'study', stale: () => state.game !== G, fen: G.g.startFen, moves: G.g.uciMoves().slice(0, ply + 1), opts: { timeMs: 200, alts: deep ? 3 : 2, plies: deep ? 4 : 0, pre } }, (r) => {
      if (r.error || !r.study || state.game !== G || G.g.moves.length < ply + 1) return;
      const st = r.study;
      G.studies[ply] = st;
      const seed = Math.random(), ctx = { style: cfg.style, seen: coachMem().said, rand: () => seed };
      const fb = M.feedback(st, ctx), fe = ME.feedback(st, ctx);
      // the time coach watches clock habits for the profile, and speaks only when it is switched on
      let tm = null;
      if (G.clock && G.clock.base) {
        const easy = (G.looks[ply] && G.looks[ply].legalCount <= 2) || !!st.facts.capture && st.isBest && st.alts.length > 1 && C.winProb(st.alts[0].cp) - C.winProb(st.alts[1].cp) > 0.25;
        const sharp = !!(st.threatBefore || (G.looks[ply] && G.looks[ply].captures >= 3));
        const facts = Object.assign(clockFacts(G), { spent, grade: fb.grade, easy, sharp, saidLow: G.lowSaid });
        if (sharp && spent < 2500 && (fb.grade === 'mistake' || fb.grade === 'blunder')) G.timeStats.rushed++;
        if (easy && spent > 20000) G.timeStats.slowEasy++;
        if (cfg.time) { tm = [M.timeAdvice(facts), ME.timeAdvice(facts)]; if (tm[0] && tm[0].id === 'low') G.lowSaid = true; if (!tm[0]) tm = null; }
      }
      if (!M.shouldComment(cfg, fb.grade)) {
        if (tm && cfg.on) say({ kind: 'time', head: '', enHead: '', lines: [tm[0].text], en: [tm[1].text], ply });
        return;
      }
      remember('said', fb.opener);
      const replied = G.g.moves.length > ply + 1;
      const bad = fb.grade === 'blunder' || fb.grade === 'mistake';
      const actions = [];
      if (bad && !G.setup.dojo) actions.push([t('play.coach.takeBack'), 'takeback']);
      say({
        kind: 'move', ply, grade: fb.grade, label: fb.label, head: fb.head, enHead: fe.head, lines: fb.text, en: fe.text, more: fb.more, enMore: fe.more, deep: fb.deep, enDeep: fe.deep,
        marks: fb.marks, arrows: fb.arrows.filter((a) => !(replied && a.color === 'them')), st, actions,
        after: tm ? { lines: [tm[0].text], en: [tm[1].text] } : null,
      });
    });
  }
  // The coach card in the side panel. A message: { kind, head, lines (level 1), more (2), deep (3),
  // en/enMore/enDeep (the same in English, for the voice), label, grade, marks, arrows, actions }.
  // Text guidance off: the card shows only its badge and buttons; the voice still speaks.
  function say(msg) {
    const G = state.game, cfg = CFG();
    if (!G) return;
    msg.expanded = false;
    // One warning, not two: a line that already starts "Watch out:" keeps no "Look out!" before it.
    if (msg.head && msg.en && /^Watch out\b/.test(msg.en[0] || '') && /^(Watch out|Careful|Look out|Be careful|Heads up|Danger)\b/.test(msg.enHead || '')) { msg.head = ''; msg.enHead = ''; }
    G.coachMsg = msg;
    G.coachMarks = msg.marks || [];
    G.coachArrows = msg.arrows || [];
    AU.play('coach');
    renderCoach();
    refreshHighlights();
    const depth = msg.kind === 'move' ? 1 : 3;
    coachSpeak(spoken(msg, depth));
    void cfg;
  }
  const spoken = (m, depth) => [m.enHead].concat(m.en || [], depth >= 2 ? m.enMore || [] : [], depth >= 3 ? m.enDeep || [] : [], m.after && depth >= 1 ? m.after.en : []).filter(Boolean).join(' ');
  const shownLines = (m, depth) => (m.lines || []).concat(depth >= 2 ? m.more || [] : [], depth >= 3 ? m.deep || [] : []);
  // The opponent's greetings and other plain notes keep the old shape: coachSay(text, actions, cls, who).
  function coachSay(text, actions, cls, who) {
    const G = state.game;
    G.coachMsg = { kind: who ? 'rival' : 'note', lines: [text], actions, who: who || null };
    G.coachMarks = []; G.coachArrows = [];
    AU.play('coach');
    renderCoach();
  }
  function renderCoach() {
    const G = state.game, slot = $('coach-slot');
    if (!slot || !G) return;
    if (!G.coachMsg) { slot.innerHTML = ''; applyInsets(); return; }
    const m = G.coachMsg, who = m.who || COACH, cfg = CFG();
    const rival = m.kind === 'rival';
    const depth = m.kind === 'move' ? (m.expanded ? 3 : Math.min(cfg.depth, 1)) : 3;
    const showText = rival || m.kind === 'note' || cfg.text || m.expanded || m.kind === 'hint' || m.kind === 'warn';
    const lines = shownLines(m, m.kind === 'move' && m.expanded ? cfg.depth : depth);
    const canMore = m.kind === 'move' && cfg.depth >= 2 && ((m.more || []).length || (m.deep || []).length);
    const words = showText && !rival ? M.termsIn([m.enHead].concat(m.en || [], m.expanded ? (m.enMore || []).concat(m.enDeep || []) : []).join(' '), lines.join(' ')).slice(0, 3) : [];
    const kindLabel = m.label ? '<span class="cls g-' + m.grade + '">' + esc(m.label) + '</span>' : m.kind === 'threat' ? '<span class="cls g-blunder">' + t('play.coach.kind.threat') + '</span>'
      : m.kind === 'chance' ? '<span class="cls g-excellent">' + t('play.coach.kind.chance') + '</span>' : m.kind === 'mentor' ? '<span class="cls g-mentor">' + esc(m.title || t('play.coach.kind.mentor')) + '</span>'
      : m.kind === 'hint' ? '<span class="cls g-mentor">' + t('play.coach.kind.hint', { n: G.hintStep }) + '</span>' : m.kind === 'warn' ? '<span class="cls g-mistake">' + t('play.coach.kind.warn') + '</span>'
      : m.kind === 'time' ? '<span class="cls g-mentor">' + t('play.coach.kind.time') + '</span>' : '';
    const btn = (a, label, ic, primary) => '<button class="btn small' + (primary ? ' primary' : '') + '" data-coach="' + a + '"' + (ic ? ' aria-label="' + esc(label) + '"' : '') + '>' + (ic ? icon(ic) : '') + (ic && !label ? '' : '<span>' + esc(label) + '</span>') + '</button>';
    const tools = rival || m.kind === 'note' ? '' :
      '<div class="ctools">' +
      ('<button class="cbtn" data-coach="listen" aria-label="' + t('play.coach.listen') + '" title="' + t('play.coach.listen') + '">' + icon(m.talking ? 'speakerOff' : 'speaker') + '</button>') +
      (canMore ? '<button class="cbtn" data-coach="more" aria-expanded="' + !!m.expanded + '" aria-label="' + t(m.expanded ? 'play.coach.less' : 'play.coach.more') + '" title="' + t(m.expanded ? 'play.coach.less' : 'play.coach.more') + '">' + icon(m.expanded ? 'up' : 'down') + '</button>' : '') +
      '<button class="cbtn" data-coach="dismiss" aria-label="' + t('common.close') + '" title="' + t('common.close') + '">' + icon('x') + '</button></div>';
    slot.innerHTML = '<div class="coach' + (rival ? ' foe' : '') + (m.grade ? ' g-' + m.grade : '') + (m.expanded ? ' open' : '') + (showText ? '' : ' slim') + '" role="status">' +
      '<div class="face"><img class="portrait" src="' + face(who) + '" alt=""></div><div class="cbody"><div class="chead"><b>' + esc(m.who ? fullName(who) : COACH.name) + '</b>' + kindLabel + tools + '</div>' +
      (showText ? '<button class="ctext" data-coach="' + (canMore ? 'more' : 'none') + '"' + (canMore ? '' : ' tabindex="-1"') + '>' + (m.head ? '<strong>' + esc(m.head) + '</strong> ' : '') + lines.map(esc).join(' ') + (m.after ? ' ' + m.after.lines.map(esc).join(' ') : '') + '</button>' : '') +
      (words.length ? '<div class="cwords"><small>' + t('play.coach.words') + '</small>' + words.map((w) => '<button class="chip" data-term="' + w + '">' + esc(M.term(w, coachLevel()).word) + '</button>').join('') + '</div>' : '') +
      // "Take it back" only while that move is still the last one of mine (an old card would undo a later move)
      '<div class="row">' + (m.actions || []).filter(([, a]) => a !== 'takeback' || m.ply === undefined || m.ply >= G.g.moves.length - 2).map(([label, a]) => btn(a, label, null, a === 'takeback' || a === 'play-anyway')).join('') +
      (m.kind === 'move' && m.st ? btn('detail', t('play.coach.detail')) : '') +
      (m.kind === 'hint' && G.hintStep < 3 && !G.g.outcome ? btn('hint-more', t('play.coach.anotherHint')) : '') +
      (m.kind === 'chance' && m.show ? btn('hint', t('play.coach.showMe')) : '') +
      (m.steps ? btn('think-show', t('play.coach.showLine')) : '') +
      // "Try it" only where there is something to try ("No big chance right now" has nothing)
      (m.kind === 'mentor' || m.steps || (m.kind === 'chance' && (m.show || (m.arrows || []).length)) ? btn('practice', t('play.coach.practice')) : '') +
      '</div></div></div>';
    slot.querySelectorAll('[data-coach]').forEach((b) => { b.onclick = () => coachAction(b.dataset.coach); });
    slot.querySelectorAll('[data-term]').forEach((b) => { b.onclick = () => termPop(b.dataset.term, b); });
    applyInsets();
  }
  function coachAction(a) {
    const G = state.game, m = G && G.coachMsg;
    if (!m) return;
    if (a === 'none') return;
    if (a === 'takeback') { const m = G.coachMsg; if (m && m.ply !== undefined && m.ply < G.g.moves.length - 2) return; G.takebacks++; undo(); return; }
    if (a === 'more') { m.expanded = !m.expanded; renderCoach(); if (m.expanded) coachSpeak(spoken(m, CFG().depth)); return; }
    if (a === 'listen') {
      if (m.talking) { AU.hush(); m.talking = false; renderCoach(); return; }
      AU.unlock();
      const p = AU.coach(spoken(m, m.kind === 'move' ? (m.expanded ? CFG().depth : 1) : 3));
      m.talking = true; renderCoach();
      Promise.resolve(p).then(() => { m.talking = false; if (G.coachMsg === m) renderCoach(); });
      return;
    }
    if (a === 'detail') { detailModal(m.st); return; }
    if (a === 'hint-more') { if (!humanTurn()) return; if (G.hintStep < 3) { G.hintStep++; showHintStep(); } return; }
    if (a === 'hint') { hint(); return; }
    if (a === 'think-show') { playThinkLine(m.steps); return; }
    if (a === 'practice') { openPractice(); return; }
    if (a === 'play-anyway') { const mv = G.pendingMove; G.pendingMove = null; G.guardOk = mv; G.coachMsg = null; G.coachArrows = []; G.coachMarks = []; renderCoach(); if (mv !== null && mv !== undefined) playMove(mv, true); return; }
    // dismiss, think-again, ok
    AU.hush();
    if (a === 'think-again') { G.pendingMove = null; view.setBoard(piecesOf(G.g.pos), capturedFor(G.g)); }
    G.coachMsg = null; G.coachArrows = []; G.coachMarks = []; G.coachArrow = null;
    renderCoach(); refreshHighlights();
  }
  // Tapping a chess word: what it means, at the player's level.
  // A move in notation (Ra7, Nxe5+, O-O, e8=Q) as words: "Knight takes on e5, check."
  const SAN_RE = /(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8](?:=[QRBN])?|[a-h][18]=[QRBN]|[a-h][1-8](?=[+#]))[+#]?(?![\w=])/g;
  function readSan(san) {
    const s = String(san), tail = /#$/.test(s) ? t('learn.nt.mate') : /\+$/.test(s) ? t('learn.nt.check') : '';
    let out;
    if (/^O-O-O/.test(s)) out = t('learn.nt.castleQ');
    else if (/^O-O/.test(s)) out = t('learn.nt.castleK');
    else {
      const m = s.match(/^([KQRBN])?([a-h])?([1-8])?(x)?([a-h][1-8])(?:=([QRBN]))?/);
      if (!m) return '';
      const piece = t('learn.nt.pc.' + (m[1] || 'P'));
      out = !m[1] && m[4] ? t('learn.nt.pawnTakes', { file: m[2], sq: m[5] }) : t(m[4] ? 'learn.nt.takes' : 'learn.nt.move', { piece, sq: m[5] });
      if (m[1] && (m[2] || m[3])) out += ' ' + t('learn.nt.from', { from: (m[2] || '') + (m[3] || '') });
      if (m[6]) out += ', ' + t('learn.nt.promo' + m[6]);
    }
    return out + (tail ? ', ' + tail : '') + I18N.stop;
  }
  const termsSeen = () => { const m = coachMem(); return m.terms || (m.terms = []); };
  // Chess words and moves in a block of text get a dotted underline: hover, focus or tap one to read
  // what it means. en: the English the text was translated from (the term stems are English).
  function gloss(el, en) {
    if (!el) return;
    const shown = el.textContent, ids = M.termsIn(en || (I18N.lang === 'en' ? shown : ''), shown);
    const words = ids.map((id) => ({ id, w: M.term(id, coachLevel()) })).filter((x) => x.w.word);
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
    while (walker.nextNode()) if (!walker.currentNode.parentElement.closest('.gl-san,.gl-term,button,input')) nodes.push(walker.currentNode);
    const done = new Set();
    for (const n of nodes) {
      const text = n.nodeValue, cuts = [];
      for (const m of text.matchAll(SAN_RE)) { const r = readSan(m[0]); if (r) cuts.push({ at: m.index, len: m[0].length, html: '<span class="gl-san" tabindex="0" data-san="' + esc(m[0]) + '" data-tip="' + esc(m[0] + '|' + r) + '">' + esc(m[0]) + '</span>' }); }
      const low = text.toLowerCase();
      for (const x of words) {
        if (done.has(x.id)) continue;
        const k = low.indexOf(x.w.word.toLowerCase());
        if (k < 0 || cuts.some((c) => k < c.at + c.len && c.at < k + x.w.word.length)) continue;
        done.add(x.id);
        cuts.push({ at: k, len: x.w.word.length, html: '<span class="gl-term" tabindex="0" data-term="' + x.id + '" data-tip="' + esc(x.w.word + '|' + x.w.text) + '">' + esc(text.substr(k, x.w.word.length)) + '</span>' });
      }
      if (!cuts.length) continue;
      cuts.sort((a, b) => a.at - b.at);
      let html = '', at = 0;
      for (const c of cuts) { if (c.at < at) continue; html += esc(text.slice(at, c.at)) + c.html; at = c.at + c.len; }
      html += esc(text.slice(at));
      const span = document.createElement('span'); span.innerHTML = html;
      n.replaceWith(...span.childNodes);
    }
  }
  // The first time a chess word or a move in notation turns up in training, a short card says what it
  // means before the player has to use it (once per word, kept with the coach's memory).
  const NOTATION_LESSON = 'lesson.c01.l08.notation';
  function newWords(en, shown, skip) {
    if (skip) return '';
    const seen = termsSeen(), out = [];
    for (const id of M.termsIn(en || (I18N.lang === 'en' ? shown : ''), shown)) {
      if (seen.includes(id) || out.length >= 2) continue;
      const w = M.term(id, 'beginner');
      if (!w.word) continue;
      seen.push(id); remember('noted', 'term:' + id, 60);
      out.push('<span><b>' + esc(w.word) + '</b> ' + esc(w.text) + '</span>');
    }
    const san = (String(shown).match(SAN_RE) || [])[0];
    let move = '';
    if (san && !seen.includes('notation') && !state.progress.lessons[NOTATION_LESSON]) {
      seen.push('notation');
      move = '<span>' + esc(t('learn.nt.means', { san, words: readSan(san) })) + '</span><button class="btn small" data-golesson="' + NOTATION_LESSON + '">' + icon('book') + ' ' + t('learn.nt.lesson') + '</button>';
    }
    if (!out.length && !move) return '';
    save();
    return '<div class="new-words"><small>' + t(out.length + (move ? 1 : 0) > 1 ? 'learn.nt.newWords' : 'learn.nt.newWord') + '</small>' + out.join('') + move + '</div>';
  }
  // the first-time card's lesson button: the lesson opens and comes back to Learn
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('[data-golesson]');
    if (b) { AU.unlock(); AU.play('tap'); go('lesson', b.dataset.golesson); return; }
    const g = e.target.closest && e.target.closest('.gl-term,.gl-san');
    if (g) { e.preventDefault(); e.stopPropagation(); if (g.dataset.term) termPop(g.dataset.term, g); else termPop(null, g, { word: g.dataset.san, text: readSan(g.dataset.san) }); }
  }, true);
  document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && (e.target.classList.contains('gl-term') || e.target.classList.contains('gl-san'))) { e.preventDefault(); e.target.click(); } });
  function termPop(id, anchor, own) {
    document.querySelectorAll('.term-pop').forEach((p) => p.remove());
    const tm = own || M.term(id, coachLevel());
    const pop = document.createElement('div');
    pop.className = 'term-pop glass'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', tm.word);
    pop.innerHTML = (own ? '<b><bdi dir="ltr">' + esc(tm.word) + '</bdi></b>' : '<b>' + esc(tm.word) + '</b>') + '<p>' + esc(tm.text) + '</p><div class="row"><button class="btn small" data-x="listen">' + icon('speaker') + ' ' + t('play.coach.listen') + '</button><button class="btn small" data-x="close">' + t('common.gotIt') + '</button></div>';
    document.body.appendChild(pop);
    const r = anchor.getBoundingClientRect();
    pop.style.left = Math.max(12, Math.min(window.innerWidth - pop.offsetWidth - 12, r.left)) + 'px';
    pop.style.top = Math.max(12, r.top - pop.offsetHeight - 8) + 'px';
    const ls = pop.querySelector('[data-x=listen]');
    if (own) ls.remove(); else ls.onclick = () => { AU.unlock(); const en = ME.term(id, coachLevel()); AU.coach(en.word + '. ' + en.text); };
    pop.querySelector('[data-x=close]').onclick = () => pop.remove();
    setTimeout(() => document.addEventListener('pointerdown', function off(e) { if (!pop.contains(e.target)) { pop.remove(); document.removeEventListener('pointerdown', off); } }), 0);
    if (id) { remember('noted', 'term:' + id, 60); if (!termsSeen().includes(id)) termsSeen().push(id); }
  }

  // Against the computer there is something to take back once the player has moved: with Black,
  // the computer's first move alone is not (taking it back only had the computer play again).
  const undoable = (G) => G.kind !== 'ai' || G.g.moves.length >= (E.positionFrom(G.g.startFen, []).side === G.human ? 1 : 2);
  function undo() {
    const G = state.game, g = G.g;
    if (G.kind === 'online') { if (ChacklateNet.canUndo && ChacklateNet.canUndo()) ChacklateNet.send({ type: 'undo' }); return; }
    if (!g.moves.length || g.ended || G.busy || !undoable(G)) return;
    G.request++; G.thinking = false; G.undos = (G.undos || 0) + 1;
    if (G.kind === 'ai') { g.undo(); if (g.moves.length && g.pos.side !== G.human) g.undo(); } else g.undo();
    // the coach's looks and studies of the moves taken back belong to another game now
    const n = g.moves.length;
    for (const k of Object.keys(G.looks || {})) if (+k > n) delete G.looks[k];   // the look at ply n is the same position
    for (const k of Object.keys(G.studies || {})) if (+k >= n) delete G.studies[k];
    for (const k of Object.keys(G.evals || {})) if (+k > n) delete G.evals[k];   // else the eval bar shows the old line's score ("can checkmate in 1")
    if (G.times) G.times.length = Math.min(G.times.length, n);
    G.hintData = null; G.hintKey = -1;
    G.selected = -1; G.hint = null; G.hintStep = 0; G.threat = null; G.coachMsg = null; G.coachArrow = null; G.coachArrows = []; G.coachMarks = []; G.resultShown = false; G.pendingMove = null;
    AU.play('tap'); AU.hush();
    view.setBoard(piecesOf(g.pos), capturedFor(g));
    if (G.kind === 'local' && state.settings.turnBoard) { G.viewSide = g.pos.side === WHITE ? 'white' : 'black'; view.setView(G.viewSide, state.settings.view); renderCards(); }
    refreshHighlights(); renderHud(); renderCoach(); save();
    maybeComputer(); preAnalyse(); coachTurn(G);
  }
  // Suggest my next move: three levels. A direction, then the piece and the idea, then the move and why.
  function hint() {
    const G = state.game;
    if (!humanTurn()) return;
    // the next level, or the last one again once all three are out (not back to the first)
    if (G.hintData && G.hintKey === G.g.moves.length) { if (G.hintStep < 3) G.hintStep++; showHintStep(); return; }
    if ($('g-hint')) $('g-hint').disabled = true;
    const key = G.g.moves.length;
    lookAt(G, (lk) => {
      renderHud();
      const [h, he] = both('hints', lk);
      if (!h) return;
      G.hintData = h; G.hintEn = he; G.hintKey = key; G.hintStep = 1; G.hints = (G.hints || 0) + 1;
      showHintStep();
    }, G.looks[key] ? 0 : 300, true);
  }
  function showHintStep() {
    const G = state.game, h = G.hintData, he = G.hintEn, lv = h.levels[G.hintStep - 1], le = he.levels[G.hintStep - 1];
    G.hint = { from: h.from, to: h.to };
    const opener = G.hintStep === 1 ? M.lineKey('hint', coachMem().said) : null;
    if (opener) remember('said', opener);
    say({ kind: 'hint', head: opener ? M.tr(opener) : '', enHead: opener ? ME.tr(opener) : '', lines: [lv.text], en: [le.text], marks: lv.marks, arrows: lv.arrows || [] });
    renderHud();
  }
  // The coach menu: everything Rooky can do, a tap away. Items that read the position wait for the player's turn.
  function coachMenu() {
    const G = state.game;
    const old = document.querySelector('.coach-pop');
    if (old) { old.remove(); return; }
    const my = humanTurn(), cfg = CFG();
    const lastMine = (() => { for (let i = G.g.moves.length - 1; i >= 0; i--) if ((i % 2 === 0) === (E.positionFrom(G.g.startFen, []).side === G.human)) return i; return -1; })();
    const items = [
      ['hint', 'hint', t('play.coach.m.hint'), t('play.coach.m.hintSub'), my],
      ['mentor', 'scroll', t('play.coach.m.mentor'), t('play.coach.m.mentorSub'), my],
      ['think', 'compass', t('play.coach.m.think'), t('play.coach.m.thinkSub'), my],
      ['chances', 'sparkle', t('play.coach.m.chances'), t('play.coach.m.chancesSub'), my],
      ['threats', 'shield', t('play.coach.m.threats'), t('play.coach.m.threatsSub'), my],
      ['radar', 'target', t('play.coach.m.radar'), t('play.coach.m.radarSub'), my],
      ['last', 'eye', t('play.coach.m.last'), t('play.coach.m.lastSub'), lastMine >= 0 && !G.busy],
      ['analyse', 'chart', t('play.coach.m.analyse'), t('play.coach.m.analyseSub'), G.g.moves.length > 0 && (my || !!G.g.outcome)],
      ['practice', 'grid', t('play.coach.m.practice'), t('play.coach.m.practiceSub'), my || !!G.g.outcome],
      ['words', 'book', t('play.coach.m.words'), t('play.coach.m.wordsSub'), true],
      ['settings', 'gear', t('play.coach.m.settings'), t('play.coach.m.settingsSub', { mode: t('settings.cm.mode.' + M.modeOf(cfg)) }), true],
    ];
    const pop = document.createElement('div');
    pop.className = 'coach-pop glass'; pop.setAttribute('role', 'menu'); pop.setAttribute('aria-label', t('play.coach.m.title'));
    pop.innerHTML = '<header><img class="portrait" src="' + face(COACH) + '" alt=""><div><b>' + t('play.coach.m.title') + '</b><small>' + t('play.coach.m.sub', { coach: COACH.name }) + '</small></div></header>' +
      items.map(([id, ic, label, sub, ok]) => '<button role="menuitem" class="cm-item" data-cm="' + id + '"' + (ok ? '' : ' disabled') + '>' + icon(ic) + '<span><b>' + esc(label) + '</b><small>' + esc(sub) + '</small></span></button>').join('');
    document.body.appendChild(pop);
    const r = $('g-coach').getBoundingClientRect();
    pop.style.left = Math.max(10, Math.min(window.innerWidth - pop.offsetWidth - 10, r.left + r.width / 2 - pop.offsetWidth / 2)) + 'px';
    pop.style.bottom = Math.max(10, window.innerHeight - r.top + 10) + 'px';
    pop.style.maxHeight = Math.max(200, r.top - 20) + 'px';
    AU.play('open');
    pop.querySelectorAll('[data-cm]').forEach((b) => { b.onclick = () => { pop.remove(); AU.play('tap'); coachDo(b.dataset.cm, lastMine); }; });
    const first = pop.querySelector('[data-cm]:not([disabled])'); if (first) first.focus({ preventScroll: true });
    // Keys as in any menu: up and down walk the items, Escape or Tab closes it and goes back to the button.
    pop.addEventListener('keydown', (e) => {
      const btn = $('g-coach');
      if (e.key === 'Escape' || e.key === 'Tab') {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); }
        pop.remove(); if (btn) btn.focus();   // Tab then moves on from the button
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
        const list = [...pop.querySelectorAll('[data-cm]:not([disabled])')];
        if (!list.length) return;
        const i = list.indexOf(document.activeElement), n = list.length;
        const k = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
        list[k].focus(); e.preventDefault();
      }
    });
    setTimeout(() => document.addEventListener('pointerdown', function off(e) { if (!pop.contains(e.target) && e.target !== $('g-coach') && !$('g-coach').contains(e.target)) { pop.remove(); } if (!pop.isConnected) document.removeEventListener('pointerdown', off); }), 0);
  }
  function coachDo(id, lastMine) {
    const G = state.game;
    if (id === 'hint') return hint();
    if (id === 'words') return glossaryModal();
    if (id === 'settings') return coachSettingsModal();
    if (id === 'analyse') return openAnalysis();
    if (id === 'practice') return openPractice();
    if (id === 'last') {
      if (G.studies[lastMine]) return detailModal(G.studies[lastMine]);
      return job('analysis', { type: 'study', stale: () => state.game !== G, fen: G.g.startFen, moves: G.g.uciMoves().slice(0, lastMine + 1), opts: { timeMs: 220, alts: 3, plies: 4 } }, (r) => { if (r.study && state.game === G) { G.studies[lastMine] = r.study; detailModal(r.study); } });
    }
    lookAt(G, (lk) => {
      const opener = M.lineKey(id === 'threats' ? 'threat' : id === 'radar' ? 'mate' : id === 'chances' ? 'chance' : 'mentor', coachMem().said);
      remember('said', opener);
      const base = { head: M.tr(opener), enHead: ME.tr(opener), lk };
      if (id === 'mentor') {
        const [g1, g2] = both('phaseGuide', lk, coachLevel());
        const [c1, c2] = both('chances', lk);
        const real = c1.length && c1[0].real;
        const rec = lk.phase === 'opening' && G.g.moves.length <= 2 && G.g.startFen === E.START_FEN ? both('recommendOpening', coachLevel(), G.human) : [[], []];
        say(Object.assign(base, { kind: 'mentor', title: g1.title, lines: (real ? [c1[0].text] : []).concat(g1.lines, rec[0]), en: (real ? [c2[0].text] : []).concat(g2.lines, rec[1]), marks: g1.marks }));
      } else if (id === 'think') {
        const [a, b] = both('thinkAhead', lk);
        if (!a) return;
        say(Object.assign(base, { kind: 'mentor', title: t('play.coach.m.think'), lines: [a.intro].concat(a.steps.map((s) => s.text), a.notes), en: [b.intro].concat(b.steps.map((s) => s.text), b.notes), steps: a.steps }));
      } else if (id === 'chances') {
        const [a, b] = both('chances', lk);
        const none = [M.tr('op.none'), ME.tr('op.none')];
        if (!a.length) Object.assign(base, { head: '', enHead: '' });   // no "Something good is waiting!" before "No big chance"
        say(Object.assign(base, { kind: 'chance', lines: a.length ? a.map((x) => x.text) : [none[0]], en: b.length ? b.map((x) => x.text) : [none[1]], show: a.length > 0, marks: [] }));
      } else if (id === 'threats') {
        const [a, b] = both('threats', lk, []);
        const none = [M.tr('n.noThreat'), ME.tr('n.noThreat')];
        if (!a.length) Object.assign(base, { head: '', enHead: '' });
        say(Object.assign(base, { kind: 'threat', lines: a.length ? a.slice(0, 2).map((x) => x.text) : [none[0]], en: b.length ? b.slice(0, 2).map((x) => x.text) : [none[1]], marks: a.length ? a[0].marks : [] }));
      } else if (id === 'radar') {
        const [a, b] = both('mateRadar', lk);
        const arrows = a.mine && lk.alts[0] ? [{ from: lk.alts[0].facts.from, to: lk.alts[0].facts.to, color: 'best' }] : a.theirs && lk.threat ? [{ from: lk.threat.facts.from, to: lk.threat.facts.to, color: 'them' }] : [];
        if (!a.mine && !a.theirs) Object.assign(base, { head: '', enHead: '' });
        say(Object.assign(base, { kind: a.theirs ? 'threat' : 'chance', lines: [a.text], en: [b.text], arrows }));
      }
    }, G.looks[G.g.moves.length] ? 0 : 300);
  }
  // Think ahead on the board: the line's moves appear as arrows one after another, the player's in blue, the opponent's in red.
  function playThinkLine(steps) {
    const G = state.game;
    if (!G || !steps) return;
    const run = ++G.request;
    G.coachArrows = [];
    let i = 0;
    const next = () => {
      if (state.game !== G || G.request !== run || i >= steps.length || !G.coachMsg) return;
      const s = steps[i++];
      G.coachArrows = G.coachArrows.concat([{ from: s.from, to: s.to, color: s.mine ? 'idea' : 'them' }]);
      refreshHighlights();
      setTimeout(next, state.settings.animations ? 900 : 200);
    };
    next();
  }
  // Mistake prevention: before a move the engine calls a mistake, ask "Are you sure?". The player decides.
  function guardMove(m, play) {
    const G = state.game, cfg = CFG();
    if (!coachOn(G) || !cfg.prevent || G.guardOk === m || G.setup.dojo) { G.guardOk = null; play(); return; }
    const key = G.g.moves.length, lk = G.looks[key];
    if (lk && lk.alts[0] && lk.alts[0].uci === E.uci(m)) { play(); return; }
    G.checking = true;
    job('play', { type: 'check', fen: G.g.startFen, moves: G.g.uciMoves(), uci: E.uci(m), opts: { timeMs: 170 } }, (r) => {
      G.checking = false;
      if (state.game !== G || G.g.moves.length !== key) return;
      const w = r.check ? M.warning(r.check) : null, we = r.check ? ME.warning(r.check) : null;
      if (!w) { play(); return; }
      G.pendingMove = m; G.warnings = (G.warnings || 0) + 1;
      view.setBoard(piecesOf(G.g.pos), capturedFor(G.g));
      say({ kind: 'warn', head: '', enHead: we.title, lines: [w.text], en: [we.text], marks: w.marks, arrows: w.arrows, actions: [[w.think, 'think-again'], [w.play, 'play-anyway']] });
    });
  }
  // Detailed move analysis: the chess logic behind one move, section by section, with a Listen button.
  function detailModal(st, from) {
    const [d, de] = both('detail', st);
    const moveNo = Math.floor(st.ply / 2) + 1;
    const m = modal('<div class="eyebrow">' + t('play.coach.detailTitle') + '</div><h2>' + esc(moveNo + (st.side === WHITE ? '. ' : '… ') + st.san) + ' <span class="cls g-' + d.grade + '">' + esc(d.label) + '</span></h2>' +
      '<div class="detail">' + d.sections.map((s) => '<section><h3>' + esc(s.head) + '</h3>' + s.lines.map((l) => '<p>' + esc(l) + '</p>').join('') + '</section>').join('') + '</div>' +
      '<div class="row"><button class="btn" id="dt-listen">' + icon('speaker') + ' ' + t('play.coach.listen') + '</button><button class="btn" id="dt-try">' + icon('grid') + ' ' + t('play.coach.practice') + '</button><button class="btn primary" data-close>' + t('common.gotIt') + '</button></div>', { x: true, cls: 'wide-card', onClose: () => AU.hush() });
    m.querySelector('#dt-listen').onclick = () => { AU.unlock(); AU.coach(de.sections.map((s) => s.head + '. ' + s.lines.join(' ')).join(' ')); };
    m.querySelector('#dt-try').onclick = () => { m.close(); const G = state.game; openPractice(from || { start: G.g.startFen, ucis: G.g.uciMoves().slice(0, st.ply) }); };
  }
  // Words to know: every chess word Rooky uses, in simple words (or deeper, for stronger players).
  function glossaryModal() {
    const lv = coachLevel();
    const seenT = new Set(coachMem().noted.filter((n) => n.startsWith('term:')).map((n) => n.slice(5)));
    const m = modal('<div class="eyebrow">' + t('play.coach.m.words') + '</div><h2>' + t('play.coach.wordsTitle') + '</h2><p class="sub">' + t('play.coach.wordsSub') + '</p>' +
      '<div class="gloss">' + M.glossary(lv).map((g, i, all) => (i === 0 || all[i - 1].lv !== g.lv ? '<h4 class="gloss-lv">' + t('learn.nt.level' + g.lv) + '</h4>' : '') + '<div class="gl' + (seenT.has(g.id) ? ' seen' : '') + '"><b>' + esc(g.word) + '</b><p>' + esc(g.text) + '</p><button class="cbtn" data-say="' + g.id + '" aria-label="' + t('play.coach.listen') + ': ' + esc(g.word) + '">' + icon('speaker') + '</button></div>').join('') + '</div>' +
      '<div class="row"><button class="btn primary" data-close>' + t('common.done') + '</button></div>', { x: true, cls: 'wide-card', onClose: () => AU.hush() });
    m.querySelectorAll('[data-say]').forEach((b) => { b.onclick = () => { AU.unlock(); const e = ME.term(b.dataset.say, lv); AU.coach(e.word + '. ' + e.text); }; });
  }
  // The coach's settings, as the spec lists them, with the three ready-made modes on top.
  function coachSettingsHtml() {
    const c = CFG(), mode = M.modeOf(c);
    const tg = (id, key) => '<label class="toggle" data-tk="settings.cm.' + key + '">' + t('settings.cm.' + key) + TIP_I + ' <input type="checkbox" id="' + id + '" data-cfg="' + key + '"' + (c[key] ? ' checked' : '') + '></label>';
    const sel = (id, key, opts) => '<label class="toggle" data-tk="settings.cm.' + key + '">' + t('settings.cm.' + key) + TIP_I + ' <select id="' + id + '" data-cfg="' + key + '">' + opts.map((o) => '<option value="' + o + '"' + (String(c[key]) === String(o) ? ' selected' : '') + '>' + t('settings.cm.' + key + '.' + o) + '</option>').join('') + '</select></label>';
    return '<div class="seg cm-modes" role="radiogroup" aria-label="' + t('settings.cm.modes') + '">' + ['silent', 'learning', 'mentor'].map((k) => '<label data-tk="settings.cm.mode.' + k + '"><input type="radio" name="cm-mode" value="' + k + '"' + (mode === k ? ' checked' : '') + '><span>' + t('settings.cm.mode.' + k) + '</span></label>').join('') + '</div>' +
      '<p class="cm-note">' + (mode === 'custom' ? t('settings.cm.custom') : t('settings.cm.about.' + mode)) + '</p>' +
      tg('cm-on', 'on') + tg('cm-auto', 'auto') + sel('cm-freq', 'freq', ['every', 'important']) + sel('cm-depth', 'depth', [1, 2, 3]) +
      tg('cm-audio', 'audio') + tg('cm-text', 'text') + tg('cm-mentor', 'mentor') + tg('cm-think', 'think') + tg('cm-prevent', 'prevent') + tg('cm-post', 'post') + tg('cm-time', 'time') +
      sel('cm-style', 'style', ['friendly', 'professional', 'encouraging']) + sel('cm-level', 'level', ['auto', 'beginner', 'intermediate', 'advanced']) +
      // who speaks: Rooky, or another recorded coach voice
      '<label class="toggle" data-tk="settings.cm.voice">' + t('settings.cm.voice') + TIP_I + ' <select id="cm-voice" data-cfg="voice">' +
      [['rooky', COACH.name]].concat(AU.voices().filter((v) => v.coach).map((v) => [v.id, v.name])).map(([id, name]) => '<option value="' + id + '"' + ((c.voice || 'rooky') === id ? ' selected' : '') + '>' + esc(name) + '</option>').join('') + '</select></label>';
  }
  function wireCoachSettings(root, redraw) {
    const c = CFG();
    root.querySelectorAll('input[name=cm-mode]').forEach((r) => r.addEventListener('change', () => { Object.assign(c, M.MODES[r.value], { mode: r.value }); save(); redraw(); }));
    root.querySelectorAll('[data-cfg]').forEach((el) => el.addEventListener('change', () => {
      const k = el.dataset.cfg;
      c[k] = el.type === 'checkbox' ? el.checked : k === 'depth' ? +el.value : el.value;
      c.mode = M.modeOf(c);
      save(); redraw();
      if (k === 'voice') AU.setCoachVoice(c.voice);
      if ((k === 'audio' && c.audio) || k === 'voice') { AU.unlock(); AU.coach(ME.tr(ME.openerKey('good', c.style, 'middlegame', []))); }
      if (state.game && state.screen === 'game') { renderHud(); renderCoach(); }
    }));
  }
  function coachSettingsModal() {
    const m = modal('<div class="eyebrow">' + t('settings.title') + '</div><h2>' + t('settings.cm.title', { coach: COACH.name }) + '</h2><div id="cm-body">' + coachSettingsHtml() + '</div>' +
      '<div class="row"><button class="btn primary" data-close>' + t('common.done') + '</button></div>', { x: true });
    const redraw = () => { const b = m.querySelector('#cm-body'); b.innerHTML = coachSettingsHtml(); wireCoachSettings(b, redraw); };
    wireCoachSettings(m, redraw);
  }
  // Analyse all moves, during the game (the clocks wait) or after it.
  function openAnalysis(focusPly) {
    const G = state.game;
    if (!G || !G.g.moves.length) return;
    if (!G.g.outcome) pauseClock(G, true);
    go('review', { start: G.g.startFen, ucis: G.g.uciMoves(), side: G.kind === 'local' ? WHITE : G.human, title: titleFor(G), review: G.g.outcome ? G.review : null, level: G.kind === 'ai' ? G.setup.level : undefined,
      rival: G.kind === 'ai' ? rival(G) : null, live: !G.g.outcome, ply: focusPly, times: G.times, report: G.report });
  }
  // The practice board: try moves (and the opponent's answers) on a copy. The real game never changes.
  function openPractice(from) {
    const G = state.game;
    const start = from ? from.start : G ? G.g.startFen : E.START_FEN, ucis = from ? from.ucis : G ? G.g.uciMoves() : [];
    if (G && !G.g.outcome) pauseClock(G, true);
    go('review', { start, ucis, side: G ? (G.kind === 'local' ? WHITE : G.human) : WHITE, title: G ? titleFor(G) : '', live: !!(G && !G.g.outcome), practice: true, review: null, level: G && G.kind === 'ai' ? G.setup.level : undefined });
  }
  // After the game: the full review runs in the background, then the report, the profile and practice picks.
  function postGame(G) {
    if (!coachOn(G) || G.g.moves.length < 4 || G.review || G.reviewing || G.setup.dojo || G.g.variant !== 'standard') return;
    G.reviewing = true;
    const side = G.human;
    job('analysis', { type: 'review', fen: G.g.startFen, moves: G.g.uciMoves(), timeMs: state.progress.premium ? 300 : 160 }, (r) => {
      G.reviewing = false;
      if (r.error === 'worker') { setTimeout(() => { if (state.game === G) postGame(G); }, 50); return; }   // restarted for a new language
      if (r.error || !r.review) return;
      G.review = r.review;
      // The slips worth another try go to Retry mistakes.
      if (G.kind === 'ai' || G.kind === 'online') { PG.mistakesFound(state.progress, (r.review.plies || []).filter((p) => p.side === side && (p.cls === 'mistake' || p.cls === 'blunder') && p.best && p.best !== p.uci).map((p) => ({ fen: p.fen, played: p.uci, best: p.best, cls: p.cls }))); save(); }
      coachReport(G, r.review, side);
    });
  }
  function coachReport(G, rv, side) {
    const meta = { side, result: G.g.outcome.result, timeTrouble: !!(G.clock && G.clock.base && G.timeStats.low) };
    const [rep, repE] = both('report', rv, G.g.startFen, G.g.uciMoves(), meta);
    G.report = rep; G.reportEn = repE;
    perfFromReview(G, rv, rep, side);
    if (!G.profiled) {
      G.profiled = true;
      const mem = coachMem();
      mem.profile = M.profileAdd(mem.profile, rep, { standard: G.g.startFen === E.START_FEN, time: G.clock && G.clock.base ? { trouble: !!G.timeStats.low, rushed: G.timeStats.rushed, slowEasy: G.timeStats.slowEasy } : null });
      save();
    }
    const box = document.getElementById('r-coach');
    if (box) fillReportBox(box, G);
  }
  // Performance over time: once a reviewed game's report is in, its eight skill scores are kept.
  const timeOf = (G) => (G.clock && G.clock.base ? { trouble: !!G.timeStats.low, rushed: G.timeStats.rushed, slowEasy: G.timeStats.slowEasy } : null);
  function perfFromReview(G, rv, rep, side) {
    if (!G.perfAt || G.perfDone) return;
    G.perfDone = true;
    if (PG.perfSkills(state.progress, G.perfAt, PG.skillScores(rv, rep, side, timeOf(G)))) save();
  }
  // Games the coach does not review (coach off, online games) are still reviewed for the Progress
  // page, quietly in the analysis worker once the game is over. Without workers it is skipped,
  // so the table never stutters.
  function perfReview(G) {
    const g = G.g;
    if (!workers.analysis || g.variant !== 'standard' || g.moves.length < 6) return;
    if (coachOn(G) && CFG().post && g.moves.length >= 4) return;   // postGame reviews it
    const side = G.human, fen = g.startFen, ucis = g.uciMoves();
    job('analysis', { type: 'review', fen, moves: ucis, timeMs: 120 }, (r) => {
      if (r.error || !r.review) return;
      perfFromReview(G, r.review, M.report(r.review, fen, ucis, { side, result: g.outcome.result }), side);
    });
  }
  // The coach's few lines on the result card.
  function fillReportBox(box, G) {
    const r = G.report;
    if (!r) { box.innerHTML = '<div class="progress-ring small">' + faceImg(COACH) + '<span>' + t('learn.rv.looking') + '</span></div>'; return; }
    const key = r.result === 'win' ? 'win' : r.result === 'loss' ? 'loss' : 'draw';
    const opener = M.lineKey(key, coachMem().said);
    remember('said', opener);
    box.innerHTML = '<div class="rc-head"><img class="portrait" src="' + face(COACH) + '" alt=""><div><b>' + esc(M.tr(opener)) + '</b>' + (r.accuracyText ? '<small>' + esc(r.accuracyText) + '</small>' : '') + '</div>' +
      '<button class="cbtn" id="rc-say" aria-label="' + t('play.coach.listen') + '">' + icon('speaker') + '</button></div>' +
      '<div class="rc-grades">' + ['excellent', 'good', 'inaccurate', 'mistake', 'blunder'].map((g) => '<span class="cls g-' + g + '">' + esc(r.labels[g]) + ' ' + r.counts[g] + '</span>').join('') + '</div>' +
      '<p>' + esc([r.well[0], r.struggle[0], r.focus].filter(Boolean).join(' ')) + '</p>';
    box.querySelector('#rc-say').onclick = () => { AU.unlock(); const e = G.reportEn; AU.coach([ME.tr(opener), e.well[0], e.struggle[0] || '', e.focus].filter(Boolean).join(' ')); };
    if (CFG().audio) { const e = G.reportEn; coachSpeak([ME.tr(opener), e.well[0], e.focus].filter(Boolean).join(' ')); }
  }
  // Rooky's notes on the player, across games: strengths, weaknesses, the trend, and what to practise.
  function profileModal() {
    const p = coachMem().profile;
    const [ins, insE] = both('insights', p);
    const avg = ins.avg || {};
    const acc = p && p.acc ? p.acc : [];
    const spark = acc.length >= 2 ? '<svg class="spark" viewBox="0 0 200 50" preserveAspectRatio="none" aria-label="' + t('learn.pf.trend') + '"><polyline fill="none" stroke="currentColor" stroke-width="2" points="' +
      acc.map((a, i) => (i / (acc.length - 1) * 200).toFixed(1) + ',' + (48 - a * 0.46).toFixed(1)).join(' ') + '"/></svg>' : '';
    const m = modal('<div class="result-hero">' + faceImg(COACH) + '<span class="result-badge">' + t('learn.pf.badge') + '</span><h2 class="result-title">' + t('learn.pf.title', { coach: COACH.name }) + '</h2></div>' +
      '<div class="pf-lines">' + ins.lines.map((l) => '<p>' + esc(l) + '</p>').join('') + '</div>' +
      (p && p.games ? '<div class="pf-stats"><div><small>' + t('learn.pf.games') + '</small><b>' + p.games + '</b></div>' +
        ['opening', 'middlegame', 'endgame'].map((ph) => '<div><small>' + M.tr('rp.cat.' + ph) + '</small><b>' + (avg[ph] === null || avg[ph] === undefined ? '–' : Math.round(avg[ph]) + '%') + '</b></div>').join('') + '</div>' : '') +
      spark +
      (ins.recs.length ? '<div class="label set-h">' + t('learn.pf.practise') + '</div><div class="pf-recs">' + ins.recs.map((r, i) => '<button class="btn" data-rec="' + i + '">' + icon(r.theme ? 'puzzle' : 'learn') + ' ' + esc(r.text) + '</button>').join('') + '</div>' : '') +
      '<div class="row"><button class="btn" id="pf-say">' + icon('speaker') + ' ' + t('play.coach.listen') + '</button><button class="btn primary" data-close>' + t('common.done') + '</button></div>', { x: true, cls: 'narrow', onClose: () => AU.hush() });
    m.querySelectorAll('[data-rec]').forEach((b) => { b.onclick = () => { m.close(); practiceGo(ins.recs[+b.dataset.rec]); }; });
    m.querySelector('#pf-say').onclick = () => { AU.unlock(); AU.coach(insE.lines.join(' ')); };
  }
  // A practice pick opens its lesson, or its puzzles when the theme has some.
  function practiceGo(rec) {
    AU.unlock();
    if (rec.theme && PUZZLES.some((p) => p.themes.includes(rec.theme))) go('puzzle', { theme: rec.theme, rated: true, title: rec.text });
    else if (rec.lesson && lessonFor(rec.lesson)) go('lesson', lessonFor(rec.lesson));
  }
  // A lesson id, or the lesson that took it over when Learn was regrouped (its "replaces" list).
  const lessonFor = (id) => { const l = LESSONS.lessons.find((x) => x.id === id) || LESSONS.lessons.find((x) => (x.replaces || []).includes(id)); return l ? l.id : null; };
  // Online reactions: a short preset list, never typed text.
  const EMOTES = { hello: '👋', luck: '🍀', nice: '👍', wow: '😮', think: '🤔', gg: '🤝' };
  const emoteText = (k) => t('play.emote.' + k);
  function emotePicker() {
    const old = document.querySelector('.emote-pop');
    if (old) { old.remove(); return; }
    const pop = document.createElement('div');
    pop.className = 'emote-pop glass'; pop.setAttribute('role', 'menu');
    pop.innerHTML = Object.keys(EMOTES).map((k) => '<button class="btn small" role="menuitem" data-emote="' + k + '"><span aria-hidden="true">' + EMOTES[k] + '</span> ' + emoteText(k) + '</button>').join('');
    // Fixed above the action bar, which scrolls sideways on phones and would clip it.
    const r = $('g-emote').getBoundingClientRect();
    pop.style.left = Math.min(window.innerWidth - 150, Math.max(150, r.left + r.width / 2)) + 'px';
    pop.style.bottom = (window.innerHeight - r.top + 10) + 'px';
    document.body.appendChild(pop);
    const away = (e) => { if (!pop.contains(e.target) && e.target.closest('#g-emote') === null) { pop.remove(); document.removeEventListener('pointerdown', away, true); } };
    document.addEventListener('pointerdown', away, true);
    pop.onclick = (e) => { const b = e.target.closest('[data-emote]'); if (!b) return; pop.remove(); document.removeEventListener('pointerdown', away, true); AU.play('tap'); ChacklateNet.send({ type: 'emote', id: b.dataset.emote }); };
    // Keyboard: focus goes into the list; arrows walk it, Escape or Tab closes it.
    pop.setAttribute('aria-label', t('play.btn.react'));
    const items = [...pop.querySelectorAll('[data-emote]')];
    items[0].focus({ preventScroll: true });
    pop.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' || e.key === 'Tab') {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); }
        pop.remove(); document.removeEventListener('pointerdown', away, true);
        const btn = $('g-emote'); if (btn) btn.focus();
      } else if (/^Arrow/.test(e.key)) {
        const i = items.indexOf(document.activeElement), n = items.length;
        items[(i + (e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1) + n) % n].focus(); e.preventDefault();
      }
    });
  }
  function showEmote(id, mine) {
    const G = state.game, em = Object.prototype.hasOwnProperty.call(EMOTES, id) ? EMOTES[id] : null;   // an id from the network names one of ours
    if (!G || !em || state.screen !== 'game') return;
    const side = mine ? G.human : -G.human;
    const card = document.querySelector('.player-card[data-side="' + side + '"]');
    if (!card) return;
    const old = card.querySelector('.emote-bubble'); if (old) old.remove();
    const b = document.createElement('div');
    b.className = 'emote-bubble'; b.setAttribute('role', 'status');
    b.innerHTML = '<span aria-hidden="true">' + em + '</span> ' + esc(emoteText(id));
    card.appendChild(b);
    if (!mine) AU.play('tap');
    setTimeout(() => b.remove(), 3500);
  }
  function offerDraw() {
    const G = state.game;
    if (G.g.outcome) return;
    if (G.kind === 'online') { ChacklateNet.send({ type: 'draw-offer' }); toast(t('play.drawOffered')); return; }
    // The computer accepts only when it is clearly not better.
    // Without the analysis for this move yet, a quick static count stands in (it used to read as level, so a lost bot took any draw).
    const e = G.evals[G.g.moves.length], cp = e ? e.cp : E.evaluate(G.g.pos) * G.g.pos.side;
    const aiView = cp * (G.g.pos.side === G.human ? -1 : 1);
    // In the endgame dojo the position is the test: a draw agreed is no defence held and no mate found.
    if (G.g.moves.length >= 20 && aiView <= 30 && !G.setup.dojo) { G.g.agreeDraw(); G.request++; endGame(); }
    else { const who = rival(G); coachSay(t(G.g.moves.length < 20 ? 'play.drawEarly' : 'play.drawNo'), [[t('common.ok'), 'dismiss']], null, who); AU.play('illegal'); }
  }
  let resignArmed = 0;
  function resign() {
    const G = state.game;
    if (G.g.outcome) return;
    const btn = $('g-resign');
    if (Date.now() - resignArmed > 3000) {
      // Where the bar shows icons only (phones, narrow windows), a red ring alone does not say "tap again": ask in words.
      const lbl = btn.querySelector('.btn-lbl');
      if (!lbl || lbl.getBoundingClientRect().width < 4) {
        const m = modal('<h2>' + t('play.resign.title') + '</h2><p class="sub">' + t('play.resign.sub') + '</p><div class="row"><button class="btn" data-close>' + t('play.resign.keep') + '</button><button class="btn warn" id="gr-yes">' + icon('flag') + ' ' + t('play.btn.resign') + '</button></div>', { cls: 'narrow' });
        m.querySelector('#gr-yes').onclick = () => { m.close(); resignArmed = Date.now(); resign(); };
        return;
      }
      resignArmed = Date.now();
      btn.classList.add('warn'); btn.querySelector('.btn-lbl').textContent = t('play.sure');
      setTimeout(() => { if (Date.now() - resignArmed >= 3000 && btn.isConnected) { btn.classList.remove('warn'); btn.querySelector('.btn-lbl').textContent = t('play.btn.resign'); } }, 3100);
      return;
    }
    resignArmed = 0;
    G.request++; G.thinking = false;
    if (G.kind === 'online') { ChacklateNet.send({ type: 'resign' }); return; }
    G.g.resign(G.kind === 'ai' ? G.human : G.g.pos.side);
    endGame();
  }

  // ----- the end of a game
  function endGame() {
    const G = state.game, g = G.g;
    if (promoPick) promoPick.close();
    G.selected = -1; G.hint = null; G.thinking = false;
    refreshHighlights(); renderHud();
    // Online results come from the server (with the rating change); wait briefly for it.
    if (G.kind === 'online' && !G.online.ended) {
      clearTimeout(G.online.endWait);
      G.online.endWait = setTimeout(() => { G.online.ended = true; endGame(); }, 2500);
      return;
    }
    if (G.setup.dojo) { if (!G.dojoDone) dojoCheck(G, null); return; }
    if (G.resultShown) return;
    G.resultShown = true;
    guideIdle(null);
    if (CFG().post) postGame(G);
    const o = g.outcome;
    const winner = o.result === '1-0' ? WHITE : o.result === '0-1' ? BLACK : 0;
    const pos = g.pos;
    const vsSomeone = G.kind !== 'local';
    const youWon = vsSomeone && winner === G.human, youLost = vsSomeone && winner === -G.human;
    // the room's storm is for the player's own wins (and either side's in a game at one table)
    // the beaten king's fall is heard knock by knock, in the set's own sound
    if (winner) view.celebrate('win', kingSquare(pos, -winner), null, kingSquare(pos, winner), { storm: youWon || G.kind === 'local', reason: o.reason, sound: (kind, v, dur) => AU.play('fall', { kind, v, dur }) });
    else view.celebrate('draw', -1, [kingSquare(pos, WHITE), kingSquare(pos, BLACK)]);
    AU.play(winner ? (youLost ? 'loss' : 'win') : 'draw');
    if (!VARIANT_END.has(o.reason)) setTimeout(() => AU.event(resultCall(o.reason, winner, youWon, youLost)), 700);
    // Progress
    let res = null;
    // A game called off before both sides moved counts for nobody: no win, loss, XP or coins.
    // Labs games (any position, quick test) count for nothing either, so nothing from them reaches the server.
    if (o.reason !== 'aborted' && !G.setup.dev && (G.kind !== 'local' || g.moves.length >= 10)) {
      res = PG.gameFinished(state.progress, {
        mode: G.kind === 'online' ? 'online' : G.kind, online: G.kind === 'online', level: G.setup.level, champion: !!G.setup.journey, won: youWon, drawn: !winner, lost: youLost, reason: o.reason,
        plies: g.moves.length, sans: g.sans, firstIsMine: G.kind === 'local' ? true : (E.positionFrom(g.startFen, []).side === G.human), startFen: g.startFen, ucis: g.uciMoves(),
        enPassant: g.moves.some((m, i) => (E.mFlags(m) & E.F_EP) && (G.kind === 'local' || (i % 2 === 0) === (E.positionFrom(g.startFen, []).side === G.human))),
        pgn: pgn(), color: G.human, variant: g.variant, oppRating: G.online && G.online.opponent ? G.online.opponent.rating : undefined,
        // for the stars: help used, the era of a champion, a Golden Rematch, and games that start elsewhere
        undos: G.undos || 0, hints: G.hints || 0, era: G.setup.journey ? G.setup.journey.era : undefined, golden: !!G.setup.golden, dojo: !!G.setup.dojo, custom: !!G.setup.fen,
      });
      // Progress over time: the skills come from Rooky's review of the game, in the background.
      if (res && res.perf) { G.perfAt = res.perf.t; perfReview(G); }
    }
    // Beating an era's champion completes that stage of the journey.
    const j = G.setup.journey, era = j && eraById(j.era);
    const jr = era && youWon ? PG.journeyStage(state.progress, j.era, j.stage, Date.now()) : null;
    save();
    const who = G.kind === 'ai' ? rival(G) : null;
    const opp = G.kind === 'online' && G.online && G.online.opponent;
    const badge = jr ? t('play.end.champion') : REASON_TEXT[o.reason] || t('play.end.over');
    let title;
    if (!winner) title = t('play.end.draw');
    else if (who) title = youWon ? t('play.end.youBeat', { name: who.name }) : t('play.end.wins', { name: who.name });
    else if (G.kind === 'online') title = t(youWon ? 'play.end.victory' : 'play.end.defeat');
    else title = t(winner === WHITE ? 'play.end.whiteWins' : 'play.end.blackWins');
    const art = who ? '<img class="portrait big" src="' + face(who) + '" alt="">' : opp ? avatarHtml('xl', opp.avatar, opp.frame) : vsSomeone ? avatarHtml('xl') : '<img class="portrait big" src="' + ART.crestUri() + '" alt="">';
    const lv = PG.levelFor(state.progress.xp);
    const html = '<div class="result-hero">' + art +
      '<span class="result-badge' + (youWon ? ' win' : youLost ? ' loss' : '') + '">' + esc(badge) + '</span>' +
      '<h2 class="result-title">' + esc(title) + '</h2>' +
      (who ? '<p class="quote"><b>' + esc(fullName(who)) + '</b>“' + esc(sayLine(who, youWon ? 'win' : youLost ? 'lose' : 'draw')) + '”</p>' : '') +
      '<p class="sub">' + esc(resultSub(G, o, winner)) + '</p>' + (res && res.stars ? starBlock(res) : '') +
      (coachOn(G) && CFG().post && g.moves.length >= 4 && !G.setup.dojo && g.variant === 'standard' ? '<div class="rc" id="r-coach"></div>' : '') +
      (res ? '<div class="xpline"><div class="top"><span>' + t('common.level', { n: lv.level }) + ' · ' + esc(levelTitle(lv)) + '</span><b>+' + t('common.xp', { n: res.xp }) + '</b></div><div class="bar"><i id="xpfill" style="width:0%"></i></div>' + nextPrizeLine() + '</div>' : '') +
      (G.online && G.online.ratingDelta !== undefined ? '<p class="sub">' + t('play.end.rating', { n: '<b>' + G.online.rating + '</b>', delta: (G.online.ratingDelta >= 0 ? '+' : '') + G.online.ratingDelta }) + '</p>' : '') +
      '<div class="row mid"><button class="btn" data-close>' + t('play.end.look') + '</button>' +
      (era ? '<button class="btn" id="r-era">' + icon('journey') + ' ' + esc(eraName(era)) + '</button>' : '<button class="btn" id="r-home">' + icon('home') + ' ' + t('common.nav.home') + '</button>') +
      (G.kind === 'online' ? '<button class="btn" id="r-report">' + t('play.end.report') + '</button>' : jr ? '' : '<button class="btn' + (era ? ' primary' : '') + '" id="r-rematch">' + icon('refresh') + ' ' + t(era ? 'common.tryAgain' : 'play.end.rematch') + '</button>') +
      (jr ? '<button class="btn primary" id="r-prize">' + icon('trophy') + ' ' + (jr.eraDone ? t('play.end.prize') : t('learn.dj.backTo', { era: esc(eraName(era)) })) + '</button>'
        : !era && g.moves.length >= 4 ? '<button class="btn primary" id="r-review">' + icon('star') + ' ' + t('play.btn.review') + '</button>' : '') + '</div></div>';
    let prizeShown = false, gameRes = null;
    // the result card waits for a win storm to finish (a tap calms it sooner)
    const shown = performance.now();
    const showResult = () => {
      if (state.game !== G || state.screen !== 'game') return;
      if (view.storming() && performance.now() - shown < 13500) { setTimeout(showResult, 250); return; }
      if (exploring) view.explore(false);
      const mdl = modal(html, { cls: 'narrow', onClose() { if (jr && jr.eraDone && !prizeShown) { prizeShown = true; setTimeout(() => eraDoneModal(era, jr, gameRes), 250); } } });
      setTimeout(() => { const f = $('xpfill'); if (f) f.style.width = Math.round((lv.into / lv.need) * 100) + '%'; }, 120);
      const on = (id, fn) => { const b = mdl.querySelector(id); if (b) b.onclick = fn; };
      if (mdl.querySelector('#r-coach')) fillReportBox(mdl.querySelector('#r-coach'), G);
      on('#r-review', () => { mdl.close(); $('g-review').click(); });
      on('#r-home', () => { mdl.close(); go('home'); });
      on('#r-era', () => { mdl.close(); go('era', era.id); });
      on('#r-report', (e) => { e.currentTarget.disabled = true; ChacklateNet.report('Reported from the result screen', G.online && G.online.id); });
      on('#r-rematch', () => { mdl.close(); const s = Object.assign({}, G.setup); if (s.mode === 'ai' && !era && s.color !== 'random') s.color = s.color === 'white' ? 'black' : 'white'; startGame(s); });
      on('#r-prize', () => { mdl.close(); if (!jr.eraDone) go('era', era.id); });
      // an era's last win: the prize card shows everything at once, without toasts over it
      if (jr && jr.eraDone) gameRes = res; else celebrate(res);
      if (jr && !jr.eraDone) celebrate(jr, true);
      if (!era && mdl.querySelector('#r-review')) guideSay('game.over', { delay: 2200 });
    };
    setTimeout(showResult, state.settings.animations ? 1500 : 200);
  }
  // ----- looking round the room after a game
  // Like Jong Club's free camera. Once a game is over, Explore hides the HUD and the table
  // (scene.js) lets the player walk round the room; R, Escape or Back return to the seat. The
  // controls are shown on a small card the first time only.
  let exploring = null;
  function exploreChanged(on, name) {
    document.body.classList.toggle('exploring', on);
    if (exploring) { exploring.remove(); exploring = null; }
    if (!on) { const b = $('g-explore'); if (b) b.focus({ preventScroll: true }); return; }
    const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const el = document.createElement('div');
    el.className = 'explore';
    const hint = state.settings.exploreHint ? '' : '<div class="explorehint glass" role="note"><small>' + t('play.explore.look') + '</small><ul>' +
      (touch ? '<li>' + t('play.explore.drag') + '</li><li>' + t('play.explore.pinch') + '</li><li>' + t('play.explore.walk2') + '</li><li>' + t('play.explore.tapBack') + '</li>'
        : '<li>' + t('play.explore.drag') + '</li><li>' + t('play.explore.scroll') + '</li><li>' + t('play.explore.keys', { keys: '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>' }) + '</li><li>' + t('play.explore.turn', { q: '<kbd>Q</kbd>', e: '<kbd>E</kbd>' }) + '</li><li>' + t('play.explore.ret', { r: '<kbd>R</kbd>', esc: '<kbd>Esc</kbd>' }) + '</li>') +
      '</ul><button class="btn small primary" id="ex-ok">' + t('common.gotIt') + '</button></div>';
    el.innerHTML = hint + '<div class="explorebar glass"><div><small>' + t('play.explore.now') + '</small><b>' + esc(name || t('play.explore.room')) + '</b></div>' +
      '<button class="btn small" id="ex-back">' + icon('back') + ' ' + t('common.back') + (touch ? '' : ' <kbd>R</kbd>') + '</button></div>';
    document.body.appendChild(el);
    exploring = el;
    el.querySelector('#ex-back').onclick = () => { AU.play('tap'); view.explore(false); };
    const ok = el.querySelector('#ex-ok');
    if (ok) ok.onclick = () => { state.settings.exploreHint = true; save(); ok.parentElement.remove(); };
    // the hint has been seen once it is up; it never comes back
    if (ok) { state.settings.exploreHint = true; save(); }
  }
  function resultSub(G, o, winner) {
    const g = G.g;
    const loser = winner ? sideName(G, -winner) : '';
    const mine = G.kind !== 'local' && loser === myName();
    // The number of the mating move, from the board's own move counter (right when a game starts from a position).
    const n = winner === BLACK ? g.pos.full - 1 : g.pos.full;
    if (o.reason === 'checkmate') return winner ? t('play.why.checkmate', { name: sideName(G, winner), n }) : '';
    if (o.reason === 'resignation') return mine ? t('play.why.youResigned') : t('play.why.resigned', { name: loser });
    const vr = variantOfGame(g);
    if (o.reason === 'bare-king' || o.reason === 'stalemate-win') return winner ? t('play.why.' + o.reason, { name: sideName(G, o.reason === 'bare-king' ? winner : -winner), variant: vr ? varName(vr) : '' }) : '';
    if (o.reason === 'hill' || o.reason === 'three-check') return winner ? t('play.why.' + o.reason, { name: sideName(G, winner) }) : '';
    if (o.reason === 'insufficient' && vr && !g.pos.count(WHITE) && !g.pos.count(BLACK)) return t('play.why.insufficientVariant');   // Chess960's K+N v K is not two bare kings
    if (o.reason === 'timeout') return mine ? t('play.why.yourClock') : t('play.why.clock', { name: loser });
    return I18N.has('play.why.' + o.reason) ? t('play.why.' + o.reason) : '';
  }

  // ----- the HUD
  function renderHud() {
    const G = state.game;
    if (!G || state.screen !== 'game') return;
    const g = G.g;
    const taken = { [WHITE]: [], [BLACK]: [] };
    g.captured.forEach((p) => { if (p) taken[-Math.sign(p)].push(Math.abs(p)); });
    const VAL = g.pos.ch ? VALUE_OLD : VALUE;
    let diff = 0;
    for (let sq = 0; sq < 64; sq++) { const p = E.pieceAt(g.pos, sq); if (p) diff += Math.sign(p) * VAL[Math.abs(p)]; }
    for (const id of ['p-bottom', 'p-top']) {
      const el = $(id), side = +el.dataset.side;
      const list = taken[side].slice().sort((a, b) => VAL[b] - VAL[a] || b - a);
      const adv = diff * side;
      const key = list.join('') + '|' + adv;
      if (el.dataset.taken !== key) {
        el.dataset.taken = key;
        el.querySelector('.caps').innerHTML = list.map((k) => '<i>' + capImg(TYPE[k], side === WHITE ? 'b' : 'w', g.pos.ch) + '</i>').join('');
        el.querySelector('.adv').textContent = adv > 0 ? '+' + adv : '';
      }
      // Three-check: three pips per player, one lit for every check they have given.
      const ck = el.querySelector('.checks');
      if (g.pos.v.checks) {
        const n = g.pos.checks[side === WHITE ? 0 : 1];
        if (ck.dataset.n !== String(n)) {
          ck.dataset.n = n; ck.hidden = false;
          ck.setAttribute('aria-label', t('play.checksGiven', { n, of: E.CHECKS_TO_WIN }));
          ck.title = ck.getAttribute('aria-label');
          ck.innerHTML = Array.from({ length: E.CHECKS_TO_WIN }, (_, i) => '<i' + (i < n ? ' class="on"' : '') + '></i>').join('');
        }
      }
      el.classList.toggle('to-move', !g.outcome && g.pos.side === side);
    }
    // status chip
    const chip = $('g-chip');
    chip.className = 'status-chip glass';
    let text;
    if (g.outcome) { const o = g.outcome; text = t(o.result === '1/2-1/2' ? 'play.chip.draw' : o.result === '1-0' ? 'play.chip.whiteWins' : 'play.chip.blackWins') + ' · ' + (REASON_TEXT[o.reason] || ''); }
    else if (G.thinking) { text = t('play.chip.thinking', { name: rival(G).name }); chip.classList.add('thinking'); }
    // A line that dropped: this page's own, or the opponent's, with the time left to come back.
    else if (G.kind === 'online' && G.online && G.online.lostUntil) { text = t('play.chip.lost', { time: countdown(G.online.lostUntil) }); chip.classList.add('check'); }
    else if (G.kind === 'online' && G.online && G.online.opponentAway && G.online.awayUntil) text = t('play.chip.reconnectingIn', { time: countdown(G.online.awayUntil) });
    else if (G.kind === 'online' && g.pos.side !== G.human) text = t(G.online && G.online.opponentAway ? 'play.chip.reconnecting' : 'play.chip.theirMove');
    // the computer's turn before it starts thinking (the opening tour, the colour toss, a lesson open)
    else if (G.kind === 'ai' && g.pos.side !== G.human) text = t('play.chip.theirMove');
    else {
      text = G.kind === 'local' ? t(g.pos.side === WHITE ? 'play.chip.whiteToMove' : 'play.chip.blackToMove') : t('play.chip.yourMove');
      if (g.pos.inCheck()) { text = t('play.chip.check') + ' ' + text; chip.classList.add('check'); }
    }
    // in a span, so a chip too long for a phone ends in an ellipsis (game.css) rather than a cut word
    if (chip.textContent !== text) { chip.innerHTML = ''; const sp = document.createElement('span'); sp.textContent = text; chip.appendChild(sp); }
    // buttons
    const done = !!g.outcome;
    const set = (id, dis) => { const b = $(id); if (b) b.disabled = dis; };
    set('g-undo', G.kind === 'online' ? !(window.ChacklateNet && ChacklateNet.canUndo && ChacklateNet.canUndo()) : !g.moves.length || done || G.busy || !!G.setup.dojo || !undoable(G));
    set('g-hint', !humanTurn());
    if ($('g-hint')) $('g-hint').hidden = G.kind === 'ai' && !CFG().on;
    if ($('g-coach')) $('g-coach').hidden = !CFG().on;
    set('g-draw', done);
    $('g-resign').hidden = done;
    if ($('g-draw')) $('g-draw').hidden = done;
    const claim = !done && g.claimable();
    $('g-claim').hidden = !claim || !humanTurn();
    if (claim) $('g-claim').textContent = t(claim === 'threefold' ? 'play.btn.claim3' : 'play.btn.claim50');
    $('g-review').hidden = !done || g.moves.length < 4;
    $('g-new').hidden = !done || G.kind === 'online' || !!G.setup.journey || !!G.setup.dojo;
    $('g-explore').hidden = !done || !view.explore;
    $('g-view-lbl').textContent = t(VIEW_WORD[nextView()]);
    $('move-input').disabled = !humanTurn();
    renderMoves();
    renderClocks();
    renderEval();
    renderCoach();
    if (G.rulebook) renderRuleBook();
  }
  function renderClocks() {
    const G = state.game;
    if (!G || state.screen !== 'game') return;
    const c = G.kind === 'online' && G.online ? G.online.clockNow() : G.clock;
    document.querySelectorAll('.clock[data-side]').forEach((el) => {
      if (!c) return;
      const side = +el.dataset.side;
      const ms = c[side === WHITE ? 'w' : 'b'];
      // ten times a second: touch the page only when the figures change
      const shown = fmt(ms); if (el.textContent !== shown) el.textContent = shown;
      const running = !G.g.outcome && G.g.moves.length > 0 && G.g.pos.side === side;
      el.classList.toggle('running', running && ms >= 20000);
      el.classList.toggle('low', running && ms < 20000);
    });
    if (c && state.settings.quality === 'high') view.setClock({ whiteMs: c.w, blackMs: c.b, active: G.g.outcome || !G.g.moves.length ? null : G.g.pos.side === WHITE ? 'w' : 'b', running: !G.g.outcome }, clockSkin);
    else view.setClock(null);
  }
  function renderMoves() {
    const G = state.game, g = G.g;
    const ol = $('moves');
    if (!g.sans.length) { ol.innerHTML = '<li><span class="empty">' + t('play.noMovesYet') + '</span></li>'; return; }
    ol.innerHTML = moveRows(g.startFen, g.sans, g.sans.length - 1);
    const wrap = $('moves-wrap'); wrap.scrollTop = wrap.scrollHeight;
  }
  function moveRows(startFen, sans, cur, badges) {
    const start = new E.Pos(); start.load(startFen);
    let num = start.full, white = start.side === WHITE;
    const rows = [];
    let row = null;
    // Chaturanga writes its own letters: M for the Mantri (Q code), G for the Gaja (B code).
    const text = start.ch ? (x) => x.replace(/^Q/, 'M').replace(/^B/, 'G').replace(/=Q/, '=M') : (x) => x;
    const cell = (i) => i < 0 ? '' : '<span class="m' + (i === cur ? ' cur' : '') + '" data-ply="' + i + '">' + esc(text(sans[i])) + (badges && badges[i] ? badges[i] : '') + '</span>';
    sans.forEach((san, i) => {
      if (white || !row) { row = { n: num, w: white ? i : -1, b: -1 }; rows.push(row); if (!white) { row.b = i; num++; } }
      else { row.b = i; num++; }
      white = !white;
    });
    return rows.map((r) => '<li><span class="n">' + r.n + '.</span>' + (r.w < 0 ? '<span class="m">…</span>' : cell(r.w)) + (r.b < 0 ? '<span></span>' : cell(r.b)) + '</li>').join('');
  }
  function pgn() {
    const G = state.game; if (!G) return '';
    const d = new Date();
    const date = d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
    const name = (side) => sideName(G, side) + (G.kind === 'ai' && side !== G.human ? ' (Chackmate)' : '');
    return G.g.pgn({ Date: date, White: name(WHITE), Black: name(BLACK), Event: G.kind === 'online' ? 'Online game' : G.setup.journey ? 'Journey Through Time' : 'Casual game',
      TimeControl: !G.setup.tc || G.setup.tc === 'none' ? '-' : G.setup.tc.split('+').map((x, i) => (i ? x : x * 60)).join('+') });
  }
  function copy(text, label) {
    const fallback = () => { const m = modal('<h2>' + t('play.copy.title', { what: esc(label) }) + '</h2><p class="sub">' + t('play.copy.sub') + '</p><textarea class="share" readonly>' + esc(text) + '</textarea><div class="row"><button class="btn primary" data-close>' + t('common.done') + '</button></div>'); setTimeout(() => m.querySelector('textarea').select(), 40); };
    try { navigator.clipboard.writeText(text).then(() => toast(t('play.copy.done', { what: esc(label) })), fallback); } catch (e) { fallback(); }
  }

  // Typing a move (or a square) instead of using the 3D board: the same field as in games, in
  // puzzles and lessons too. A screen reader hears whose turn it is, every answer (the feedback
  // boxes are live regions) and, on request, where every piece stands.
  const PROMO_OF = { q: E.Q, r: E.R, b: E.B, n: E.N };
  const moveHint = (pos) => t(pos && pos.v && pos.v.old ? 'play.hud.typeHintOld' : 'play.hud.typeHint');
  function keyBox(id, hint) {
    return '<form class="move-form key-box" id="' + id + '" autocomplete="off"><label class="sr" for="' + id + '-in">' + t('play.hud.type') + '</label>' +
      '<input id="' + id + '-in" class="text-in" placeholder="' + esc(hint || t('play.hud.typeHint')) + '" spellcheck="false" autocapitalize="off" autocorrect="off" enterkeyhint="go">' +
      '<button class="btn small">' + t('common.nav.play') + '</button><button type="button" class="btn small ghost" id="' + id + '-list">' + t('play.kb.list') + '</button>' +
      '<p class="sr" id="' + id + '-say" role="status" aria-live="polite"></p></form>';
  }
  // Every piece on the board, in words: "White: King g1, Queen d1, Pawn a2 …"
  function boardWords(pos) {
    const side = (sign) => {
      const out = [];
      for (const k of ['k', 'q', 'r', 'b', 'n', 'p']) for (let sq = 0; sq < 64; sq++) { const pc = E.pieceAt(pos, sq); if (pc && Math.sign(pc) === sign && TYPE[Math.abs(pc)] === k) out.push(PIECE_NAME[k] + ' ' + sqName(sq)); }
      return out.join(', ');
    };
    return t('play.kb.white', { list: side(WHITE) }) + ' ' + t('play.kb.black', { list: side(BLACK) });
  }
  const turnWords = (pos) => t(pos.side === WHITE ? 'learn.ls.whiteToMove' : 'learn.ls.blackToMove').replace(/[()（）]/g, '').trim();
  // o: pos(), ready(), move(from, to, promo); for a square exercise squares() is true and square(sq) answers it.
  function wireKeyBox(id, o) {
    const f = $(id);
    if (!f) return null;
    const input = $(id + '-in'), say = $(id + '-say');
    const tell = (text) => { say.textContent = ''; setTimeout(() => { say.textContent = text; }, 40); };
    f.onsubmit = (e) => {
      e.preventDefault();
      const text = input.value.trim(), pos = o.pos();
      if (!text || !pos || !o.ready()) return;
      if (o.squares && o.squares()) {
        const sq = asciiDigits(text.normalize('NFKC')).toLowerCase();   // full-width letters, the player's own digits
        if (!/^[a-h][1-8]$/.test(sq)) { tell(t('play.kb.badSquare', { sq: text })); AU.play('illegal'); return; }
        input.value = ''; o.square(sqIndex(sq)); return;
      }
      const g = new E.Game(pos.fen()), m = pos.parseMove(text, g.legal);
      if (m === null || m === undefined) { tell(t('play.notLegal', { move: text })); toast(t('play.notLegal', { move: esc(text) })); AU.play('illegal'); return; }
      input.value = '';
      const u = E.uci(m);
      o.move(sqIndex(u.slice(0, 2)), sqIndex(u.slice(2, 4)), PROMO_OF[u[4]] || 0);
    };
    $(id + '-list').onclick = () => { const pos = o.pos(); if (pos && (!o.listable || o.listable())) tell(boardWords(pos)); };
    return {
      // called when it is the player's turn on a new position
      turn(pos, squares) { if (!pos) return; input.placeholder = squares ? t('play.kb.squareHint') : moveHint(pos); tell(squares ? t('play.kb.pickSquare') : turnWords(pos) + I18N.stop); },
    };
  }

  let promoPick = null;   // the open piece picker: a game that ends meanwhile (a clock) takes it away
  function choosePromotion(side, cb) {
    const names = { 5: PIECE_NAME.q, 4: PIECE_NAME.r, 3: PIECE_NAME.b, 2: PIECE_NAME.n };
    const ink = side === WHITE ? ['#f6ead2', '#a68a62'] : ['#4a2c1d', '#140b07'];
    let picked = false;
    const m = modal('<div class="eyebrow">' + t('play.promo.eyebrow') + '</div><h2>' + t('play.promo.title') + '</h2><p class="sub">' + t('play.promo.sub') + '</p><div class="promo">' +
      [5, 4, 3, 2].map((k) => '<button data-k="' + k + '"><img src="' + medal('piece:' + TYPE[k], ink[0], ink[1]) + '" alt=""><span>' + names[k] + '</span></button>').join('') + '</div><div class="row"><button class="btn" data-close>' + t('common.cancel') + '</button></div>',
    { onClose() { if (promoPick === m) promoPick = null; if (!picked) cb(0); } });
    promoPick = m;
    m.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { picked = true; m.close(); AU.play('promote'); cb(+b.dataset.k); }; });
  }

  // ----- new games
  // While online play is coming soon, its cards open this instead of a setup that cannot work:
  // taking turns on this device comes first, then a game with an animal friend.
  function onlineSoonModal() {
    const m = modal(shHead({ medals: ART.uiUri('crowns'), title: t('online.soonTitle'), sub: t('online.soonSub') }) + '<p class="center">' + soonTag() + '</p>' +
      '<div class="sh-foot"><button class="cta2" id="os-ai">' + icon('play') + ' ' + t('online.computer') + '</button><button class="cta" id="os-local">' + icon('users') + ' ' + t('play.fr.local') + '</button></div>', { cls: 'sheet narrow', x: true });
    m.querySelector('#os-local').onclick = () => { m.close(); friendModal('turns'); };
    m.querySelector('#os-ai').onclick = () => { m.close(); quickPlay(); };
    return m;
  }
  // A friend on this device needs no server, so Play a Friend opens on Take turns while online is coming soon.
  const openFriend = () => friendModal(onlineSoon() ? 'turns' : undefined);
  const openWorld = () => (onlineSoon() ? onlineSoonModal() : worldModal());
  // Online clocks: every game is timed, with ten minutes a side at most.
  const ONLINE_TCS = [['3+2', '3 + 2'], ['5+0', 'play.clock.5'], ['5+3', '5 + 3'], ['10+0', 'play.clock.10']];
  const onlineStatus = () => {
    const link = window.ChacklateNet && ChacklateNet.link ? ChacklateNet.link() : 'unavailable';
    return link === 'ready' ? '' : '<p class="fine center">' + t(link === 'connecting' ? 'play.fr.connecting' : 'play.fr.unreachable') + '</p>';
  };
  // ----- online tables
  // A table's rules (Play a Friend's Create a table, Host an Online Table): the clock, the way to
  // play, and whether each player may take back one move.
  const tapOn = () => { AU.unlock(); AU.play('tap'); };
  const ONLINE_RULES = () => (window.ChacklateNet && ChacklateNet.rules) || ['standard'];
  const ruleName = (id) => (id === 'standard' || !variantById(id) ? t('menu.standard') : varName(variantById(id)));
  const RULE_ICON = { standard: 'pawn', chess960: 'refresh', koth: 'crown', threecheck: 'target', chaturanga: 'journey' };
  // A gold-edged drop-down: a button that opens a short list. o: { id, icon, label, items: [[value, text, iconName]], multi, pick }
  // One choice (pick is a value) shows it on the button; many (pick is an array, empty = all) show how many.
  function ddown(o) {
    const picked = (v) => (o.multi ? o.pick.includes(v) : o.pick === v);
    return '<div class="dd' + (o.cls ? ' ' + o.cls : '') + '" id="' + o.id + '"><button type="button" class="dd-btn" aria-haspopup="true" aria-expanded="false">' + (o.icon ? icon(o.icon) : '') +
      (o.label ? '<span class="dd-l">' + esc(o.label) + '</span>' : '') + '<span class="dd-v"></span>' + icon('down', 'dd-chev') + '</button>' +
      '<div class="dd-pop" hidden>' + (o.head || '') + o.items.map(([v, l, ic]) => '<label><input type="' + (o.multi ? 'checkbox' : 'radio') + '" name="' + o.id + '-v" value="' + esc(v) + '"' + (picked(v) ? ' checked' : '') + '><i class="box"></i>' + (ic ? icon(ic) : '') + '<span>' + esc(l) + '</span></label>').join('') + '</div></div>';
  }
  // onChange(values) gets the one value, or the list of ticked values.
  function wireDdown(root, id, o, onChange) {
    const dd = root.querySelector('#' + id); if (!dd) return;
    const btn = dd.querySelector('.dd-btn'), pop = dd.querySelector('.dd-pop'), v = dd.querySelector('.dd-v');
    const vals = () => [...dd.querySelectorAll('input:checked')].map((i) => i.value);
    const show = () => {
      const on = vals();
      v.textContent = o.multi ? (on.length && on.length < o.items.length ? on.length === 1 ? o.items.find((x) => x[0] === on[0])[1] : t('online.nPicked', { n: on.length }) : '') : (o.items.find((x) => x[0] === on[0]) || [, ''])[1];
      dd.classList.toggle('set', !!(o.multi && on.length && on.length < o.items.length));
    };
    const close = () => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); document.removeEventListener('pointerdown', away, true); };
    const away = (e) => { if (!dd.contains(e.target)) close(); };
    btn.onclick = () => {
      if (!pop.hidden) return close();
      root.querySelectorAll('.dd-pop:not([hidden])').forEach((x) => { x.hidden = true; });
      pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); AU.play('tap');
      document.addEventListener('pointerdown', away, true);
    };
    dd.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) { e.stopPropagation(); close(); btn.focus(); } });
    pop.addEventListener('change', () => { show(); if (!o.multi) close(); onChange(o.multi ? vals() : vals()[0]); });
    show();
  }
  const undoChips = (name, pick) => '<div class="seg">' + [[0, 'online.undoNone'], [1, 'online.undoOnce']].map(([v, k]) => '<label><input type="radio" name="' + name + '" value="' + v + '"' + (pick === v ? ' checked' : '') + '><span>' + t(k) + '</span></label>').join('') + '</div>';
  // The three rows every table is set with, and how to read them back.
  function tableOpts(pre) {
    const rules = ONLINE_RULES();
    return '<div class="opt"><span class="k">' + icon('clock') + t('online.gameClock') + '</span>' + clockChips(pre + 'tc', ONLINE_TCS, '5+3') + '</div>' +
      '<div class="opt"><span class="k">' + icon('pawn') + t('online.selectRule') + '</span><div class="rule-row">' +
        ddown({ id: pre + 'rule', items: rules.map((r) => [r, ruleName(r), RULE_ICON[r]]), pick: 'standard', cls: 'grow' }) +
        '<button type="button" class="linkish" id="' + pre + 'how" hidden>' + icon('scroll') + t('online.howToPlay') + '</button></div></div>' +
      '<div class="opt"><span class="k">' + icon('undo') + t('online.undoLabel') + '</span>' + undoChips(pre + 'undo', 0) + '</div>' + clockBox('5+3', true);
  }
  function wireTableOpts(root, pre) {
    let rule = 'standard';
    const how = root.querySelector('#' + pre + 'how');
    const rules = ONLINE_RULES();
    wireDdown(root, pre + 'rule', { items: rules.map((r) => [r, ruleName(r)]) }, (v) => { rule = v; how.hidden = v === 'standard'; });
    how.onclick = () => { const v = variantById(rule); if (v) modal(shHead({ title: varName(v), sub: varText(v, 'tagline') }) + ruleSheet(v) + '<div class="sh-foot"><button class="cta2" data-close>' + t('common.done') + '</button></div>', { cls: 'sheet', x: true }); };
    wireClockBox(root, pre + 'tc', '5+3');
    return () => ({ tc: root.querySelector('input[name=' + pre + 'tc]:checked').value, rule, undo: +root.querySelector('input[name=' + pre + 'undo]:checked').value });
  }
  // A player in the lobby's list: a piece for their strength, from pawn to king.
  const RATING_PIECE = (r) => (r < 1400 ? 'p' : r < 1600 ? 'n' : r < 1750 ? 'b' : r < 1900 ? 'r' : r < 2050 ? 'q' : 'k');
  const tcLabel = (tc) => (/\+0$/.test(tc) ? tc.replace('+0', ' ' + t('menu.min')) : tc.replace('+', ' + '));
  // Play Online: the open tables in the lobby, to sort, filter and join; host one; or a quick match.
  function worldModal() {
    const F = { sort: 'high', cc: [], rule: [], tc: [] };
    const rules = ONLINE_RULES();
    const m = modal(shHead({ medals: ART.uiUri('crowns'), title: t('menu.online'), sub: t('online.lobbySub') }) +
      '<div class="lb-acts"><button class="cta lb-host" id="lb-host">' + uiPic('online') + '<span>' + t('online.hostBtn') + '</span></button>' +
        '<button class="cta2" id="lb-quick">' + icon('bolt') + ' ' + t('online.quick') + '</button></div>' + onlineStatus() +
      '<div class="lb-bar">' + ddown({ id: 'lb-sort', icon: 'chart', label: t('online.sortBy'), items: [['high', t('online.sortHigh'), 'trophy'], ['low', t('online.sortLow'), 'trophy'], ['new', t('online.sortNew'), 'refresh']], pick: 'high' }) +
        '<span class="lb-count" id="lb-count"></span></div>' +
      '<div class="lb-filters" id="lb-filters"></div>' +
      '<div class="lb-head" aria-hidden="true"><span>' + t('online.colPlayer') + '</span><span>' + t('online.colRating') + '</span><span>' + t('online.colRule') + '</span><span>' + t('online.colTime') + '</span><span></span></div>' +
      '<div class="lb-list" id="lb-list" role="list"></div>', { cls: 'sheet wide lobby', x: true, onClose() { off(); } });
    routedModal('world', null, m);
    wireDdown(m, 'lb-sort', { items: [['high', t('online.sortHigh')], ['low', t('online.sortLow')], ['new', t('online.sortNew')]] }, (v) => { F.sort = v; draw(); });
    m.querySelector('#lb-host').onclick = () => { tapOn(); m.close(); hostModal(); };
    m.querySelector('#lb-quick').onclick = () => { tapOn(); m.close(); quickModal(); };
    // The filters list only what is on offer: countries with a table open, every rule and clock.
    let ccs = '';
    const filters = (list) => {
      const have = [...new Set(list.map((x) => x.cc).filter(Boolean))].sort();
      if (have.join() === ccs && m.querySelector('#lb-cc')) return;
      ccs = have.join();
      F.cc = F.cc.filter((c) => have.includes(c));
      const cItems = have.map((c) => [c, ChacklateClub.flag(c) + ' ' + ChacklateClub.countryName(c)]);
      const rItems = rules.map((r) => [r, ruleName(r), RULE_ICON[r]]), tItems = ONLINE_TCS.map(([v]) => [v, tcLabel(v), CLOCK_ICON(v)]);
      m.querySelector('#lb-filters').innerHTML = '<span class="lb-funnel">' + icon('search') + '</span>' +
        ddown({ id: 'lb-cc', icon: 'pin', label: t('online.location'), items: cItems, multi: true, pick: F.cc, head: cItems.length ? '' : '<p class="fine">' + t('online.noCountries') + '</p>' }) +
        ddown({ id: 'lb-rule', icon: 'pawn', label: t('online.rules'), items: rItems, multi: true, pick: F.rule }) +
        ddown({ id: 'lb-tc', icon: 'clock', label: t('online.time'), items: tItems, multi: true, pick: F.tc });
      wireDdown(m, 'lb-cc', { items: cItems, multi: true }, (v) => { F.cc = v; draw(); });
      wireDdown(m, 'lb-rule', { items: rItems, multi: true }, (v) => { F.rule = v; draw(); });
      wireDdown(m, 'lb-tc', { items: tItems, multi: true }, (v) => { F.tc = v; draw(); });
    };
    const shown = { count: '', html: '' };
    const draw = () => {
      if (!m.isConnected) return;
      const all = ChacklateNet.tables ? ChacklateNet.tables() : [];
      filters(all);
      const list = all.filter((x) => (!F.cc.length || F.cc.includes(x.cc)) && (!F.rule.length || F.rule.includes(x.rule)) && (!F.tc.length || F.tc.includes(x.tc)))
        .sort((a, b) => (F.sort === 'new' ? b.at - a.at : F.sort === 'low' ? a.rating - b.rating : b.rating - a.rating) || a.code.localeCompare(b.code));
      const count = icon('users') + ' ' + t(all.length === 1 ? 'online.tablesOne' : 'online.tablesN', { n: I18N.num(all.length) });
      const html = list.length ? list.map((x, i) =>
        '<div class="lb-row" role="listitem"><span class="lb-av"><img src="' + medal('piece:' + RATING_PIECE(x.rating), i % 2 ? '#2f6f6a' : '#a3294f', i % 2 ? '#173b39' : '#5c1328') + '" alt=""><i class="on" title="' + esc(t('online.here')) + '"></i></span>' +
        '<span class="lb-who"><b>' + esc(x.name) + '</b><small>' + (x.cc ? ChacklateClub.flag(x.cc) + ' ' + esc(ChacklateClub.countryName(x.cc)) : t('online.anywhere')) + '</small></span>' +
        '<span class="lb-meta"><span class="lb-r">' + icon('trophy') + I18N.num(x.rating, { useGrouping: false }) + '</span><span class="lb-rule">' + icon(RULE_ICON[x.rule] || 'pawn') + esc(ruleName(x.rule)) + '</span>' +
        '<span class="lb-tc">' + icon(CLOCK_ICON(x.tc)) + esc(tcLabel(x.tc)) + (x.undo ? '<small>' + t('online.undoOnceShort') + '</small>' : '') + '</span></span>' +
        '<button class="cta small" data-join="' + esc(x.code) + '" data-peer="' + esc(x.peer) + '" aria-label="' + esc(t('online.joinName', { name: x.name })) + '">' + t('online.join') + '</button></div>').join('')
        : '<div class="lb-empty">' + uiPic('online') + '<p>' + t(all.length ? 'online.noMatch' : 'online.noTables') + '</p></div>';
      // The lobby changes many times a second (every player's card): the list is redrawn only when
      // what it shows changed, so a Join button is not swapped out under a click or keyboard focus.
      if (count === shown.count && html === shown.html) return;
      shown.count = count; shown.html = html;
      m.querySelector('#lb-count').innerHTML = count;
      m.querySelector('#lb-list').innerHTML = html;
      m.querySelectorAll('[data-join]').forEach((b) => { b.onclick = () => { tapOn(); m.close(); ChacklateNet.joinTable(b.dataset.join, b.dataset.peer); }; });
    };
    const off = ChacklateNet.onLobby ? ChacklateNet.onLobby(draw) : () => {};
    draw();
    return m;
  }
  // Host an Online Table: a public table in the lobby for any player to join.
  function hostModal() {
    const m = modal(shHead({ medals: ART.uiUri('medals'), title: t('online.hostTitle'), sub: t('online.hostSub') }) +
      '<div class="host-pic"><img src="' + medal('piece:k', '#5b3a1c', '#24140a') + '" alt=""></div><div class="sh-rule"></div>' + tableOpts('ht') + onlineStatus() +
      '<div class="sh-foot"><button class="cta wide" id="ht-go">' + icon('users') + ' ' + t('online.hostBtn') + '</button></div>', { cls: 'sheet', x: true });
    const read = wireTableOpts(m, 'ht');
    m.querySelector('#ht-go').onclick = () => { const r = read(); m.close(); ChacklateNet.hostTable(r); };
  }
  // Quick match: the first player waiting for the same clock, standard chess.
  function quickModal() {
    const m = modal(shHead({ medals: ART.uiUri('crowns'), title: t('online.quick'), sub: t('play.w.sub') }) +
      '<div class="opt"><span class="k">' + icon('clock') + t('play.clock') + '</span>' + clockChips('wtc', ONLINE_TCS, '5+3') + '</div>' + clockBox('5+3', true) + onlineStatus() +
      '<div class="sh-foot"><button class="cta2" data-close>' + t('common.cancel') + '</button><button class="cta" id="w-go">' + icon('globe') + ' ' + t('play.w.title') + '</button></div>', { cls: 'sheet narrow', x: true });
    wireClockBox(m, 'wtc', '5+3');
    m.querySelector('#w-go').onclick = () => { const tc = m.querySelector('input[name=wtc]:checked').value; m.close(); ChacklateNet.quickMatch(tc); };
  }
  // Play a Friend: join a table with its code, create one and share the code, or take turns on this device.
  function friendModal(tab) {
    let at = tab || 'create';
    const SUB = { join: 'menu.fr.joinSub', create: 'menu.fr.createSub', turns: 'menu.fr.turnsSub' };
    const panel = (k) => k === 'join'
      ? '<div class="codeline">' + uiPic('joindoor', 'sm') + '<span class="bar-v"></span><span class="k">' + t('menu.fr.enterCode') + '</span></div>' +
        '<input class="codein" id="fr-code" maxlength="9" placeholder="' + esc(t('menu.fr.codeHint')) + '" autocomplete="off" autocapitalize="characters" aria-label="' + esc(t('menu.fr.enterCode')) + '"><p class="err center" id="fr-err"></p>' + onlineStatus() +
        '<div class="sh-foot"><button class="cta wide" id="fr-join">' + icon('users') + ' ' + t('menu.fr.joinBtn') + '</button></div>'
      : k === 'create'
        ? tableOpts('fr') + onlineStatus() +
          '<div class="sh-foot"><button class="cta wide" id="fr-create">' + icon('users') + ' ' + t('menu.fr.createBtn') + '</button></div>'
        : '<div class="opt"><span class="k">' + icon('clock') + t('play.clock') + '</span>' + clockChips('lctc', CLOCKS, 'none') + '</div>' + clockBox('none') +
          '<div class="sh-foot"><button class="cta wide" id="fr-local">' + crownIco() + ' ' + t('menu.startGame') + '</button></div>';
    const m = modal('<div class="sh-head"><img class="medals" src="' + ART.uiUri('medals') + '" alt=""><h2>' + t('play.friend') + '</h2><p class="sub" id="fr-sub"></p></div>' +
      '<div class="picktabs" role="tablist">' + [['join', 'join'], ['create', 'create'], ['turns', 'turns']].map(([k, pic]) => '<button type="button" role="tab" data-tab="' + k + '">' + uiPic(pic) + '<span>' + t('menu.fr.' + k) + '</span></button>').join('') + '</div>' +
      '<div class="sh-rule"></div><div id="fr-panel"></div>', { cls: 'sheet', x: true });
    routedModal('friend', null, m);
    const show = (k) => {
      at = k;
      m.querySelectorAll('[data-tab]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === k)));
      m.querySelector('#fr-sub').textContent = t(SUB[k]);
      const p = m.querySelector('#fr-panel'); p.innerHTML = panel(k);
      if (k === 'join') {
        const join = () => {
          const code = p.querySelector('#fr-code').value.toUpperCase().replace(/[^A-Z0-9]/g, '');   // "abc-123" and "ABC 123" are the same code
          if (!/^[A-Z0-9]{6}$/.test(code)) { p.querySelector('#fr-err').textContent = t('play.fr.badCode'); return; }
          m.close(); ChacklateNet.joinFriend(code);
        };
        p.querySelector('#fr-join').onclick = join;
        p.querySelector('#fr-code').onkeydown = (e) => { if (e.key === 'Enter') join(); };
        setTimeout(() => p.querySelector('#fr-code').focus({ preventScroll: true }), 30);
      } else if (k === 'create') {
        const read = wireTableOpts(p, 'fr');
        p.querySelector('#fr-create').onclick = () => { const r = read(); m.close(); ChacklateNet.createFriend(r); };
      } else {
        wireClockBox(p, 'lctc');
        p.querySelector('#fr-local').onclick = () => { const tc = p.querySelector('input[name=lctc]:checked').value; m.close(); startGame({ mode: 'local', color: 'white', level: 0, tc, fen: '' }); };
      }
    };
    m.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { AU.play('select'); show(b.dataset.tab); }; });
    show(at);
  }
  // The waiting cards of online play (relay.js and net.js draw them through ChacklateApp.waitSheet):
  // o: { medals, title, sub, code, waiting, facts: [[icon, value, label]], buttons }
  // m:ss until a wall-clock time
  function countdown(until) { const n = Math.max(0, Math.ceil((until - Date.now()) / 1000)); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); }
  function waitSheet(o) {
    return shHead({ medals: ART.uiUri(o.medals || 'medals'), title: o.title, sub: o.sub }) +
      (o.code ? '<div class="codeline"><span class="k">' + icon('users') + t('menu.fr.tableCode') + '</span><span class="bar-v"></span><span class="code2">' + esc(o.code) + '</span>' + (o.copy ? '<button class="round" id="' + o.copy + '" aria-label="' + t('online.copy') + '" title="' + t('online.copy') + '">' + icon('copy') + '</button>' : '') + '</div>' : '') +
      (o.opponent ? '<div class="opp-line"><span class="lb-av big"><img src="' + medal('piece:n', '#5b3a1c', '#24140a') + '" alt=""><i class="on"></i></span><span class="bar-v"></span><div><small>' + t('online.opponent') + '</small><b>' + esc(o.opponent) + '</b></div></div>' : '') +
      (o.waiting ? '<div class="waiting"><span class="ring">' + icon('profile') + '</span><p>' + esc(o.waiting) + (o.timer ? ' <span id="sk-t">0:00</span>' : '') + '</p></div>' : '') +
      (o.facts && o.facts.length ? '<div class="sh-rule"></div><h3 class="center sh-sub2">' + t('menu.fr.rules') + '</h3><div class="facts">' + o.facts.map(([ic, v, l]) => '<div><b>' + icon(ic) + esc(v) + '</b><small>' + esc(l) + '</small></div>').join('') + '</div>' : '') +
      '<div class="sh-foot">' + (o.buttons || '') + '</div>';
  }

  // ---------------------------------------------------------------- review
  SCREENS.review = function (arg) {
    view.setAttract(false);
    const start = arg.start, ucis = arg.ucis;
    const R = { ply: arg.ply !== undefined ? arg.ply : ucis.length - 1, data: arg.review || null, side: arg.side || WHITE, line: null, tab: 'moves', studies: {}, ex: null, report: arg.report || null, reportEn: null };
    const sans = ME.sanList(start, ucis);
    const startPos = E.positionFrom(start, []);
    const standardGame = startPos.v === E.positionFrom(E.START_FEN, []).v && !startPos.ch;
    const G0 = state.game;
    const fromGame = G0 && G0.g.startFen === start && G0.g.moves.length === ucis.length && (G0.g.outcome || arg.live);
    if (fromGame) setLook(G0.setup.look || null);
    // who won, for the report: from the game, the history row, or the final position
    const outcome = (() => {
      if (fromGame && G0.g.outcome) return G0.g.outcome.result;
      if (arg.outcome === 'win' || arg.outcome === 'loss') return (arg.outcome === 'win') === (R.side === WHITE) ? '1-0' : '0-1';
      if (arg.outcome === 'draw') return '1/2-1/2';
      const p = E.positionFrom(start, ucis);
      if (!p.legalMoves().length) return p.inCheck() ? (p.side === WHITE ? '0-1' : '1-0') : '1/2-1/2';
      return null;
    })();
    const backLabel = arg.live ? t('learn.rv.backGame') : fromGame ? t('learn.rv.backGame') : t('common.back');
    const rvTitle = () => (arg.practice ? t('learn.rv.practiceTitle') : t('learn.rv.title', { name: esc(arg.title || '') }));
    mount('<div class="hud-top"><button class="backbtn" id="rv-back">' + icon('back') + '<span>' + backLabel + '</span></button>' +
      '<div class="title"><img class="portrait" src="' + face(COACH) + '" alt=""><span id="rv-title">' + rvTitle() + '</span></div><span class="spacer"></span>' +
      fsBtn() + '<button class="round" id="rv-set" aria-label="' + t('settings.title') + '" title="' + t('settings.title') + '">' + icon('gear') + '</button></div>' +
      '<aside class="side glass wide" id="side"><header><div class="rv-tabs" role="tablist">' +
      '<button role="tab" id="rv-tab-moves" aria-selected="true">' + t('learn.rv.tabMoves') + '</button><button role="tab" id="rv-tab-sum" aria-selected="false" hidden>' + t('learn.rv.tabSummary') + '</button></div><span class="pill" id="rv-depth"></span></header>' +
      '<div id="rv-body" class="rv-body"><div class="progress-ring">' + faceImg(COACH) + '<div>' + t('learn.rv.looking') + '</div><div class="bar"><i id="rv-prog" style="width:0%"></i></div></div></div></aside>' +
      '<div class="actionbar glass" id="rv-bar"></div>');
    const leave = () => { AU.hush(); if (arg.live && state.game === G0) backToGame(); else if (fromGame) go('game'); else go('training'); };
    $('rv-back').onclick = () => { AU.play('tap'); goBack(leave); };
    $('rv-set').onclick = () => settingsModal();
    const deep = state.progress.premium;
    $('rv-depth').textContent = t(deep ? 'learn.rv.deep' : 'learn.rv.standard');
    $('rv-tab-moves').onclick = () => { R.tab = 'moves'; renderSide(); };
    $('rv-tab-sum').onclick = () => { R.tab = 'summary'; renderSide(); };
    const sideOf = (i) => ((i % 2 === 0) === (startPos.side === WHITE) ? WHITE : BLACK);
    const moveLabel = (i) => { const n = Math.floor((i + (startPos.side === BLACK ? 1 : 0)) / 2) + startPos.full; return n + (sideOf(i) === WHITE ? '. ' : '… ') + sans[i]; };
    const gradeOf = (pl) => M.gradeOf(pl.cls, pl.facts, false);

    // ---- the board
    function boardAt(ucisNow, last) {
      const p = E.positionFrom(start, ucisNow);
      const cap = { byWhite: [], byBlack: [] };
      { const q = E.positionFrom(start, []); for (const u of ucisNow) { const m = q.parseMove(u); const fl = E.mFlags(m); if (fl & E.F_CAP) { const to = (m >> 7) & 127; const v = fl & E.F_EP ? -E.P * q.side : q.b[to]; (v < 0 ? cap.byWhite : cap.byBlack).push(v); } q.make(m); } }
      view.setBoard(piecesOf(p), cap);
      const h = { lastFrom: -1, lastTo: -1, check: p.inCheck() ? kingSquare(p, p.side) : -1, selected: -1, targets: [], captures: [] };
      if (last) { h.lastFrom = sqIndex(last.slice(0, 2)); h.lastTo = sqIndex(last.slice(2, 4)); }
      return { p, h };
    }
    const show = () => {
      if (R.ex) return showExplore();
      const { h } = boardAt(ucis.slice(0, R.ply + 1), R.ply >= 0 ? ucis[R.ply] : null);
      const arrows = [];
      if (R.data && R.ply >= 0) {
        const pl = R.data.plies[R.ply], g = pl && gradeOf(pl);
        if (pl && pl.best && !pl.isBest && ['inaccurate', 'mistake', 'blunder'].includes(g)) arrows.push({ from: sqIndex(pl.best.slice(0, 2)), to: sqIndex(pl.best.slice(2, 4)), color: SPOT.best });
        if (pl && pl.refutation && ['mistake', 'blunder'].includes(g)) arrows.push({ from: sqIndex(pl.refutation.from), to: sqIndex(pl.refutation.to), color: SPOT.them, alpha: 0.7 });
      }
      view.setHighlights(h); view.setArrows(arrows);
      renderSide(); renderBar();
    };
    const step = (d) => { R.ply = Math.max(-1, Math.min(ucis.length - 1, R.ply + d)); R.line = null; AU.play('move'); show(); };

    // ---- the action bar: stepping through the game, or the practice board's own buttons
    function renderBar() {
      const bar = $('rv-bar');
      if (R.ex) {
        bar.innerHTML = '<button class="btn" id="ex-undo" aria-label="' + t('learn.rv.exUndo') + '">' + icon('undo') + '<span class="btn-lbl">' + t('learn.rv.exUndo') + '</span></button>' +
          '<button class="btn" id="ex-reset">' + icon('refresh') + '<span class="btn-lbl">' + t('learn.rv.exReset') + '</span></button>' +
          '<label class="btn toggle-btn"><input type="checkbox" id="ex-reply"' + (R.ex.reply ? ' checked' : '') + '><span class="btn-lbl">' + t('learn.rv.exReply') + '</span>' + icon('users') + '</label>' +
          '<button class="btn" id="ex-best">' + icon('hint') + '<span class="btn-lbl">' + t('learn.rv.exBest') + '</span></button><span class="sep"></span>' +
          '<button class="btn primary" id="ex-leave">' + icon('back') + '<span class="btn-lbl">' + t(arg.practice && arg.live ? 'learn.rv.backGame' : 'learn.rv.exLeave') + '</span></button>';
        $('ex-undo').disabled = !R.ex.line.length;
        $('ex-undo').onclick = () => { R.ex.line.pop(); R.ex.grades = R.ex.grades.slice(0, R.ex.line.length); R.ex.sel = -1; AU.play('tap'); showExplore(); };
        $('ex-reset').onclick = () => { R.ex.line = []; R.ex.grades = []; R.ex.sel = -1; AU.play('tap'); showExplore(); };
        $('ex-reply').onchange = (e) => { R.ex.reply = e.target.checked; state.settings.practiceReply = R.ex.reply; save(); };
        $('ex-best').onclick = () => exBest();
        $('ex-leave').onclick = () => { if (arg.practice && arg.live) return leave(); R.ex = null; setHooks({}); AU.play('tap'); show(); };
        return;
      }
      bar.innerHTML = '<button class="btn" id="rv-first" aria-label="' + t('learn.rv.first') + '">' + icon('first') + '</button><button class="btn" id="rv-prev" aria-label="' + t('learn.rv.prev') + '">' + icon('prev') + '</button>' +
        '<button class="btn" id="rv-next" aria-label="' + t('learn.rv.next') + '">' + icon('next') + '</button><button class="btn" id="rv-last" aria-label="' + t('learn.rv.last') + '">' + icon('last') + '</button><span class="sep"></span>' +
        '<button class="btn" id="rv-turn">' + icon('star') + '<span class="btn-lbl">' + t('learn.rv.turning') + '</span></button>' +
        '<button class="btn" id="rv-try">' + icon('grid') + '<span class="btn-lbl">' + t('learn.rv.tryHere') + '</span></button>' +
        (arg.live ? '' : '<button class="btn primary" id="rv-practice">' + icon('play') + '<span class="btn-lbl">' + t('learn.rv.fromHere') + '</span></button>');
      $('rv-first').onclick = () => { R.ply = -1; show(); };
      $('rv-prev').onclick = () => step(-1);
      $('rv-next').onclick = () => step(1);
      $('rv-last').onclick = () => { R.ply = ucis.length - 1; show(); };
      $('rv-turn').disabled = !(R.data && R.data.summary.turning >= 0);
      $('rv-turn').onclick = () => { if (R.data && R.data.summary.turning >= 0) { R.ply = R.data.summary.turning; R.tab = 'moves'; show(); } };
      $('rv-try').onclick = () => explore(ucis.slice(0, R.ply + 1));
      if ($('rv-practice')) $('rv-practice').onclick = () => {
        const p = E.positionFrom(start, ucis.slice(0, R.ply + 1));
        if (!p.legalMoves().length) return;
        const lv = arg.level !== undefined ? arg.level : Math.min(state.progress.premium ? 7 : 3, Math.max(2, state.setup.level || 2));
        startGame({ mode: 'ai', color: p.side === WHITE ? 'white' : 'black', level: LEVELS[lv].premium && !state.progress.premium ? 3 : lv, tc: 'none', fen: p.fen() });
      };
    }

    // ---- one move's card: what it did, the best move, the strongest reply, what was missed, how the game changed
    function moveCard(i) {
      const pl = R.data.plies[i], g = gradeOf(pl);
      const mine = pl.side === R.side;
      const sw = (x) => x * pl.side;
      const lines = [], en = [];
      const add = (a, b) => { if (a) { lines.push(a); en.push(b); } };
      const ply = Object.assign({}, pl);
      add(pl.text, CE.explain(ply));
      if (pl.isBest) add(M.tr('r.top'), ME.tr('r.top'));
      else if (pl.bestSan && !['inaccurate', 'mistake', 'blunder'].includes(g)) add(M.tr('d.practical', { san: pl.bestSan }), ME.tr('d.practical', { san: pl.bestSan }));
      if (!pl.isBest && pl.bestFacts && M.notable(pl.bestFacts) && pl.wpLoss >= 0.05 && !/Better was/.test(CE.explain(ply))) {
        const b = C.describe(pl.bestFacts) && C.bits(pl.bestFacts), be = CE.describe(pl.bestFacts) && CE.bits(pl.bestFacts);
        add(M.tr('d.missed', { san: pl.bestSan, bits: b || M.tr('op.win') }), ME.tr('d.missed', { san: pl.bestSan, bits: be || ME.tr('op.win') }));
      }
      const r = pl.refutation;
      if (r && !['mistake', 'blunder'].includes(g)) {
        const b = C.describe(r) && C.bits(r), be = CE.describe(r) && CE.bits(r);
        add(b ? M.tr('d.theyReply', { san: r.san, bits: b }) : M.tr('d.theyReplyPlain', { san: r.san }), be ? ME.tr('d.theyReply', { san: r.san, bits: be }) : ME.tr('d.theyReplyPlain', { san: r.san }));
      }
      const ev = R.data.evals[i + 1];
      add(M.swingWords(sw(pl.cpBefore), sw(pl.cpAfter)), ME.swingWords(sw(pl.cpBefore), sw(pl.cpAfter)));
      if (ev) {
        const cpMe = ev.cp * R.side, mateMe = ev.mate * R.side;
        add(M.evalWords(cpMe, mateMe), ME.evalWords(cpMe, mateMe));
      }
      return { pl, g, mine, lines, en };
    }
    // ---- the side panel
    function renderSide() {
      $('rv-tab-sum').hidden = !(R.data && standardGame && outcome);
      $('rv-tab-moves').setAttribute('aria-selected', String(R.tab === 'moves'));
      $('rv-tab-sum').setAttribute('aria-selected', String(R.tab === 'summary'));
      if (R.ex) return renderExploreSide();
      if (!R.data) return;
      if (R.tab === 'summary' && !$('rv-tab-sum').hidden) return renderSummary();
      const d = R.data, s = d.summary;
      const SYM = { excellent: '!', inaccurate: '?!', mistake: '?', blunder: '??' };
      const badges = d.plies.map((p) => { const g = gradeOf(p); return g === 'good' ? '' : '<span class="cls g-' + g + '" title="' + esc(M.tr('g.' + g)) + '">' + SYM[g] + '</span>'; });
      const cnt = (side, g) => d.plies.filter((p) => p.side === side && gradeOf(p) === g).length;
      const acc = (side, label) => '<div class="acc' + (side === R.side ? ' me' : '') + '"><small>' + label + '</small><b>' + (s.accuracy[side] === null ? '–' : s.accuracy[side] + '%') + '</b><span>' + t('learn.rv.counts', { b: cnt(side, 'blunder'), m: cnt(side, 'mistake') }) + '</span></div>';
      const card = R.ply >= 0 ? moveCard(R.ply) : null;
      $('rv-body').innerHTML = '<svg class="graph" id="rv-graph" viewBox="0 0 300 110" preserveAspectRatio="none" aria-label="' + t('learn.rv.graph') + '"></svg>' +
        '<div class="sum">' + acc(WHITE, t('learn.rv.whiteAcc')) + acc(BLACK, t('learn.rv.blackAcc')) + '</div>' +
        '<div class="comment" aria-live="polite">' + (card ? '<div class="tagline2"><b>' + esc(moveLabel(R.ply)) + '</b><span class="cls g-' + card.g + '">' + esc(M.tr('g.' + card.g)) + '</span>' +
          (s.turning === R.ply ? '<span class="pill ruby">' + t('learn.rv.turning') + '</span>' : '') + '</div>' + card.lines.map((l) => '<p>' + esc(l) + '</p>').join('') +
          '<div class="row rv-acts"><button class="btn small" id="rv-say">' + icon('speaker') + ' ' + t('play.coach.listen') + '</button><button class="btn small" id="rv-detail">' + icon('eye') + ' ' + t('play.coach.detail') + '</button>' +
          '<button class="btn small" id="rv-replay">' + icon('replay') + ' ' + t('learn.rv.replay') + '</button>' +
          (card.pl.bestSan && !card.pl.isBest ? '<button class="btn small" id="rv-better">' + icon('hint') + ' ' + t('learn.rv.tryBest', { san: esc(card.pl.bestSan) }) + '</button>' : '') +
          '<button class="btn small" id="rv-best">' + icon('compass') + ' ' + t('learn.rv.bestLine') + '</button></div>'
          : '<span class="muted">' + t('learn.rv.step') + '</span>') +
        (R.line ? '<div class="bestline">' + t('learn.rv.bestLineIs', { line: esc(R.line.join(' ')) }) + '</div>' : '') + '</div>' +
        '<div class="moves-wrap" id="rv-moves"><ol class="moves">' + moveRows(start, sans, R.ply, badges) + '</ol></div>';
      // the graph of who was winning
      const ev = d.evals.map((e) => C.winProb(e.cp));
      const n = ev.length, X = (i) => (i / Math.max(1, n - 1)) * 300, Y = (v) => 108 - v * 106;
      let path = 'M0 ' + Y(ev[0]);
      ev.forEach((v, i) => { path += ' L' + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); });
      const area = path + ' L300 110 L0 110 Z';
      const marks = d.plies.map((p, i) => { const g = gradeOf(p); return ['mistake', 'blunder', 'excellent'].includes(g) && (g !== 'excellent' || M.notable(p.facts)) ? '<circle cx="' + X(i + 1).toFixed(1) + '" cy="' + Y(ev[i + 1]).toFixed(1) + '" r="3.2" fill="' + (g === 'blunder' ? '#e5484d' : g === 'excellent' ? '#1fb5c9' : '#f08a4b') + '"/>' : ''; }).join('');
      $('rv-graph').innerHTML = '<defs><linearGradient id="rvg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6e4"/><stop offset="1" stop-color="#d9c6a8"/></linearGradient></defs><rect width="300" height="110" fill="#1b1410"/><path d="' + area + '" fill="url(#rvg)" opacity="0.92"/><line x1="0" y1="55" x2="300" y2="55" stroke="rgba(255,235,215,.25)" stroke-dasharray="3 3"/>' +
        marks + '<line x1="' + X(R.ply + 1).toFixed(1) + '" y1="0" x2="' + X(R.ply + 1).toFixed(1) + '" y2="110" stroke="#e3b25a" stroke-width="1.5"/>';
      $('rv-graph').onclick = (e) => { const r = e.currentTarget.getBoundingClientRect(); R.ply = Math.max(-1, Math.min(ucis.length - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)) - 1)); show(); };
      $('rv-moves').querySelectorAll('[data-ply]').forEach((el) => { el.onclick = () => { R.ply = +el.dataset.ply; R.line = null; show(); }; });
      const cur = $('rv-moves').querySelector('.cur'); if (cur) cur.scrollIntoView({ block: 'nearest' });
      if (!card) return;
      const i = R.ply;
      $('rv-say').onclick = () => { AU.unlock(); AU.coach([moveLabelEn(i)].concat(card.en).join('. ')); };
      $('rv-detail').onclick = () => studyPly(i, (st) => detailModal(st, { start, ucis: ucis.slice(0, i) }));
      $('rv-replay').onclick = () => replay(i);
      if ($('rv-better')) $('rv-better').onclick = () => explore(ucis.slice(0, i), [card.pl.best]);
      $('rv-best').onclick = () => {
        job('analysis', { type: 'line', fen: start, moves: ucis.slice(0, i + 1), plies: 5, timeMs: 180 }, (r) => { if (r.line && state.screen === 'review') { R.line = r.line; renderSide(); } });
      };
    }
    // the move's name for the voice: "12. Knight f3" reads well enough as the number and the move words
    const moveLabelEn = (i) => moveLabel(i);
    function studyPly(i, done) {
      if (R.studies[i]) return done(R.studies[i]);
      job('analysis', { type: 'study', fen: start, moves: ucis.slice(0, i + 1), opts: { timeMs: 220, alts: 3, plies: 4 } }, (r) => { if (r.study && state.screen === 'review') { R.studies[i] = r.study; done(r.study); } });
    }
    // Replay one move: the board goes back a move and plays it again.
    function replay(i) {
      boardAt(ucis.slice(0, i), i > 0 ? ucis[i - 1] : null);
      const g = new E.Game(start);
      for (const u of ucis.slice(0, i)) g.playText(u);
      const info = g.playText(ucis[i]);
      if (!info) return;
      setTimeout(() => quickMove(info, () => { AU.play(info.captured ? 'capture' : 'move'); show(); }), 350);
    }

    // ---- the summary: the post-game report
    function renderSummary() {
      if (!R.report) {
        const meta = { side: R.side, result: outcome, timeTrouble: false };
        const [a, b] = both('report', R.data, start, ucis, meta);
        R.report = a; R.reportEn = b;
      } else if (!R.reportEn) R.reportEn = ME.report(R.data, start, ucis, { side: R.side, result: outcome });
      const r = R.report;
      const jump = (x, label) => x ? '<button class="rp-jump" data-jump="' + x.i + '"><b>' + esc(label) + '</b><span>' + esc(x.text) + '</span>' + icon('next') + '</button>' : '';
      $('rv-body').innerHTML = '<div class="rp">' +
        '<div class="rp-top"><span class="result-badge' + (r.result === 'win' ? ' win' : r.result === 'loss' ? ' loss' : '') + '">' + esc(r.resultText) + '</span>' + (r.accuracyText ? '<b>' + esc(r.accuracyText) + '</b>' : '') +
        '<button class="cbtn" id="rp-say" aria-label="' + t('play.coach.listen') + '">' + icon('speaker') + '</button></div>' +
        '<div class="rc-grades">' + ['excellent', 'good', 'inaccurate', 'mistake', 'blunder'].map((g) => '<span class="cls g-' + g + '">' + esc(r.labels[g]) + ' ' + r.counts[g] + '</span>').join('') + '</div>' +
        jump(r.strongest, t('learn.rp.strongest')) + jump(r.biggest, t('learn.rp.biggest')) + jump(r.missed, t('learn.rp.missed')) +
        '<h3>' + t('learn.rp.breakdown') + '</h3><table class="rp-table"><tbody>' + r.breakdown.map((c) => '<tr><th>' + esc(c.name) + '<small>' + esc(c.what) + '</small></th><td><span class="rate ' + c.rating + '">' + esc(c.ratingText) + '</span></td></tr>').join('') + '</tbody></table>' +
        '<h3>' + t('learn.rp.coach', { coach: COACH.name }) + '</h3><div class="rp-words">' + r.well.concat(r.struggle, r.changed).map((l) => '<p>' + esc(l) + '</p>').join('') + (r.focus ? '<p class="focus">' + esc(r.focus) + '</p>' : '') + '</div>' +
        (r.recs.length ? '<h3>' + t('learn.rp.practise') + '</h3><div class="pf-recs">' + r.recs.map((x, i) => '<button class="btn small" data-rec="' + i + '">' + icon(x.theme ? 'puzzle' : 'learn') + ' ' + esc(x.text) + '</button>').join('') + '</div>' : '') +
        (R.data.summary.key.length ? '<h3>' + t('learn.rp.critical') + '</h3><div class="rp-key">' + R.data.summary.key.map((i) => '<button class="btn small" data-jump="' + i + '">' + esc(moveLabel(i)) + '</button>').join('') + '</div>' : '') +
        '<button class="btn small" id="rp-profile">' + icon('chart') + ' ' + t('learn.pf.open') + '</button>' +
        '</div>';
      $('rv-body').querySelectorAll('[data-jump]').forEach((b) => { b.onclick = () => { R.ply = +b.dataset.jump; R.tab = 'moves'; AU.play('tap'); show(); }; });
      $('rv-body').querySelectorAll('[data-rec]').forEach((b) => { b.onclick = () => practiceGo(r.recs[+b.dataset.rec]); });
      $('rp-say').onclick = () => { AU.unlock(); const e = R.reportEn; AU.coach([e.resultText].concat(e.well, e.struggle, e.changed, [e.focus]).filter(Boolean).join(' ')); };
      $('rp-profile').onclick = () => profileModal();
    }

    // ---- the practice board: moves for both sides on a copy of the position; the real game never changes
    function explore(base, first) {
      R.ex = { base: base.slice(), line: [], grades: [], sel: -1, reply: state.settings.practiceReply !== false, busy: false };
      AU.play('tap');
      setHooks({
        onSquare: (sq) => exSquare(sq),
        canDrag: (sq) => { const p = exPos(); return !R.ex.busy && E.pieceAt(p, sq) && Math.sign(E.pieceAt(p, sq)) === p.side; },
        canMove: (sq) => !R.ex.busy && new E.Game(exPos().fen()).targets(sq).length > 0,
        onDrop: (from, to) => exTry(from, to),
      });
      if (first && first[0]) exPlay(first[0]); else showExplore();
    }
    const exPos = () => E.positionFrom(start, R.ex.base.concat(R.ex.line));
    function exSquare(sq) {
      if (!R.ex || R.ex.busy) return;
      const p = exPos(), piece = E.pieceAt(p, sq);
      if (R.ex.sel >= 0 && R.ex.sel !== sq && exTry(R.ex.sel, sq)) return;
      if (piece && Math.sign(piece) === p.side) { R.ex.sel = sq; AU.play('select'); } else R.ex.sel = -1;
      showExplore(true);
    }
    function exTry(from, to) {
      const g = new E.Game(start);
      for (const u of R.ex.base.concat(R.ex.line)) g.playText(u);
      if (!g.targets(from).includes(to)) return false;
      const promo = g.needsPromotion(from, to) ? E.Q : 0;
      const m = g.find(from, to, promo);
      if (m === null) return false;
      R.ex.sel = -1;
      exPlay(E.uci(m));
      return true;
    }
    function exPlay(u, isReply) {
      const g = new E.Game(start);
      for (const x of R.ex.base.concat(R.ex.line)) g.playText(x);
      const info = g.playText(u);
      if (!info) return;
      R.ex.line.push(u);
      R.ex.busy = true;
      quickMove(info, () => {
        R.ex.busy = false;
        AU.play(info.captured ? 'capture' : 'move');
        showExplore();
        grade();
        if (!isReply && R.ex.reply && !g.outcome) {
          R.ex.busy = true;
          job('play', { type: 'search', fen: start, moves: R.ex.base.concat(R.ex.line), opts: { timeMs: 450 } }, (r) => {
            if (!R.ex || state.screen !== 'review') return;
            R.ex.busy = false;
            if (r.uci) exPlay(r.uci, true);
          });
        }
      });
    }
    function exBest() {
      if (!R.ex || R.ex.busy) return;
      job('play', { type: 'search', fen: start, moves: R.ex.base.concat(R.ex.line), opts: { timeMs: 500 } }, (r) => {
        if (!R.ex || !r.uci) return;
        R.ex.hintArrow = { from: sqIndex(r.uci.slice(0, 2)), to: sqIndex(r.uci.slice(2, 4)), color: SPOT.best };
        showExplore();
      });
    }
    function grade() {
      const n = R.ex.line.length;
      job('analysis', { type: 'checkLine', fen: start, moves: R.ex.base, line: R.ex.line.slice(), opts: { timeMs: 140 } }, (r) => {
        if (!R.ex || R.ex.line.length !== n || !r.line) return;
        R.ex.grades = r.line;
        renderExploreSide();
      });
    }
    function showExplore(selOnly) {
      const last = R.ex.line.length ? R.ex.line[R.ex.line.length - 1] : R.ex.base[R.ex.base.length - 1];
      const { p, h } = boardAt(R.ex.base.concat(R.ex.line), last || null);
      if (R.ex.sel >= 0) {
        h.selected = R.ex.sel;
        const g = new E.Game(start); for (const u of R.ex.base.concat(R.ex.line)) g.playText(u);
        for (const tq of g.targets(R.ex.sel)) (E.pieceAt(p, tq) ? h.captures : h.targets).push(tq);
      }
      view.setHighlights(h);
      view.setArrows(R.ex.hintArrow && !selOnly ? [R.ex.hintArrow] : []);
      if (!selOnly) { R.ex.hintArrow = null; renderExploreSide(); renderBar(); }
    }
    function renderExploreSide() {
      const p = exPos();
      const lineSans = ME.sanList(start, R.ex.base.concat(R.ex.line)).slice(R.ex.base.length);
      const last = R.ex.grades[R.ex.grades.length - 1];
      $('rv-body').innerHTML = '<div class="explore-side"><div class="rb-note">' + icon('grid') + '<span>' + t('learn.rv.exNote') + '</span></div>' +
        '<p class="muted">' + t(p.side === WHITE ? 'play.chip.whiteToMove' : 'play.chip.blackToMove') + '</p>' +
        (lineSans.length ? '<ol class="ex-line">' + lineSans.map((s2, i) => { const gr = R.ex.grades[i]; return '<li><b>' + esc(s2) + '</b>' + (gr ? '<span class="cls g-' + gr.grade + '">' + esc(M.tr('g.' + gr.grade)) + '</span>' + (gr.text ? '<small>' + esc(gr.text) + '</small>' : '') : '') + '</li>'; }).join('') + '</ol>' : '<p class="muted">' + t('learn.rv.exEmpty') + '</p>') +
        (last ? '<p class="ex-eval">' + esc(M.evalWords(last.mine ? last.cp : last.cp, 0)) + '</p>' : '') +
        '</div>';
    }

    view.setView(R.side === BLACK ? 'black' : 'white', state.settings.view, true);
    if (arg.practice) { setTimeout(() => explore(ucis.slice()), 0); }
    else show();
    if (!R.data) {
      job('analysis', { type: 'review', fen: start, moves: ucis, timeMs: deep ? 450 : 160 }, (r) => {
        if (state.screen !== 'review') return;
        if (r.error || !r.review) { if (!R.ex) $('rv-body').innerHTML = '<div class="progress-ring">' + faceImg(COACH) + '<div>' + t('learn.rv.failed') + '</div></div>'; return; }
        R.data = r.review;
        if (fromGame && G0.g.outcome) { G0.review = r.review; if (!G0.report && coachOn(G0)) coachReport(G0, r.review, R.side); R.report = G0.report || null; R.reportEn = G0.reportEn || null; }
        const res = PG.reviewFinished(state.progress, r.review, R.side, ucis.length, Date.now());
        celebrate(res);
        if (arg.ply === undefined && r.review.summary.key.length) R.ply = r.review.summary.key[0];
        if (arg.summary && standardGame && outcome) R.tab = 'summary';
        AU.play('correct');
        if (!R.ex) show();
      }, (p) => { const el = $('rv-prog'); if (el) el.style.width = Math.round(p * 100) + '%'; });
    } else if (arg.summary && standardGame && outcome) { R.tab = 'summary'; show(); }
    return {
      // a new language (Settings): the title, the bar and the panel, with the report written again in it
      refresh() {
        $('rv-title').innerHTML = rvTitle();
        $('rv-depth').textContent = t(deep ? 'learn.rv.deep' : 'learn.rv.standard');
        if (R.report) { R.report = null; R.reportEn = null; }
        renderBar(); renderSide();
      },
      key(e) { if (R.ex) return; if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); },
      leave() { setHooks({}); AU.hush(); },
      escape() { if (R.ex && !(arg.practice && arg.live)) { R.ex = null; setHooks({}); show(); } else leave(); },
    };
  };


  // ---------------------------------------------------------------- lessons
  // The lesson player: Rooky's narrated steps, then exercises checked by the chess core.
  // Opened from the learning path (an id) or from an era of the journey ({ id, journey }).
  // The three phases of chess: a lesson in parts with its own screen (src/course.js).
  let course = null;
  const courseScreen = (l, arg) => {
    course = course || ChackmateCourse({ E, view, $, esc, t, icon, AU, fsBtn, data: CHACKLATE_PHASES, state, mount, face, faceImg, COACH, go, goBack, settingsModal, voiceIcon, setVoice,
      piecesOf, sqIndex, kingSquare, splitTargets, choosePromotion, quickMove, setHooks, shuffled, job, save, PG, LESSONS, stars, celebrate, guideSay, guideLines: GUIDE.lines,
      text: (s) => I18N.text(s), reduced: () => REDUCED() || !state.settings.animations });
    return course(l, arg);
  };
  SCREENS.lesson = function (arg) {
    const id = typeof arg === 'string' ? arg : arg && arg.id;
    { const cl = id && LESSONS.lessons.find((l) => l.id === id && l.course); if (cl) return courseScreen(cl, arg); }
    const journey = (arg && arg.journey) || null, era = journey && eraById(journey.era);
    // An era's lesson is written into its stage and is never part of Learn.
    const own = era && era.stages[journey.stage] && era.stages[journey.stage].steps ? era.stages[journey.stage] : null;
    // The placement test runs here too: no steps, one try per question, Rooky reads each question.
    // A variation's lesson: Rooky's recorded guide lines are its words (variants.json names them).
    const vr = arg && arg.variant ? variantById(arg.variant) : null;
    const said = (x) => Object.assign({}, x, { say: GUIDE.lines[x.line].text, prompt: GUIDE.lines[x.line].text });
    const test = !!(arg && arg.placement);
    // A trainer's practice round: no steps, six positions, hints allowed, scored by first tries.
    const trn = arg && arg.trainer ? trainerById(arg.trainer) : null;
    const quiz = test || !!trn;
    const L = test ? { id: 'placement', title: t('learn.place.eyebrow'), steps: [], exercises: PLACEMENT.questions, objectives: [] } : trn ? { id: 'trainer.' + trn.id, title: trn.name, steps: [], exercises: trainerRound(trn), objectives: [] } : vr ? Object.assign({ id: 'variant.' + vr.id }, vr.lesson, { steps: vr.lesson.steps.map(said), exercises: vr.lesson.exercises.map(said) })
      : own || LESSONS.lessons.find((l) => l.id === id);
    const guide = own ? eraCoach(era) : COACH;
    if (!L) { setTimeout(() => go('learn'), 0); return {}; }
    const wordsLesson = /\.(notation|notation-signs|chess-words|tactic-words)$/.test(L.id || '');
    view.setAttract(false);
    if (era) setLook(eraLook(era.id));
    if (vr && variantLook(vr)) setLook(variantLook(vr));
    const ex = [];
    for (const x of L.exercises) {
      if (x.type === 'puzzle' && typeof x.puzzle === 'string') { const p = PUZZLES.find((q) => q.id === x.puzzle); if (p) ex.push(Object.assign({}, x, { puzzle: p })); }
      else if (x.type === 'puzzles') {
        const pool = PUZZLES.filter((p) => x.theme === 'mate' ? p.themes.some((t) => t.startsWith('mateIn')) : p.themes.includes(x.theme)).sort((a, b) => a.rating - b.rating).slice(0, x.count);
        pool.forEach((p) => ex.push({ type: 'puzzle', prompt: x.prompt, puzzle: p }));
      } else ex.push(x);
    }
    const S = { phase: quiz ? 'ex' : 'steps', i: 0, results: [], tries: 0, found: [], hintN: 0, pos: null, done: false, talk: 0, gen: 0, t0: Date.now() };
    // Moves still playing out (a step's moves, an answer, a puzzle's reply) belong to the step or
    // exercise they started in: once the player has moved on, they must not touch the new board.
    const mine = (fn) => { const gen = S.gen; return (...a) => { if (S.gen === gen && state.screen === 'lesson') fn(...a); }; };
    // Back and Forward (and a refresh) come back to the step the player was on, with the answers
    // they had given: the lesson is kept by its link for this visit. A lesson opened from a list
    // or a button starts at the beginning. Trainer rounds and the placement test are drawn fresh.
    const memoKey = quiz ? null : routesNow().toPath('lesson', arg);
    if (memoKey && (ROUTE.popping || ROUTE.cold)) {
      const m = lessonMemo(memoKey);
      if (m && (m.phase === 'steps' ? m.i < L.steps.length : m.phase === 'ex' && m.i < ex.length)) {
        S.phase = m.phase; S.i = m.i; S.results = (m.results || []).slice(0, ex.length);
        // an answered exercise was waiting for Next: open the one after it
        if (S.phase === 'ex' && S.results[S.i] !== undefined && S.results[S.i] !== null && S.i < ex.length - 1) S.i++;
      }
    }
    const remember = () => { if (memoKey) lessonMemo(memoKey, S.phase === 'done' ? null : { phase: S.phase, i: S.i, results: S.results }); };
    // a lesson opened from the rule book goes back to the game it came from
    const toGame = arg && arg.back === 'game' && state.game ? state.game : null;
    const fromTr = !!(arg && arg.back === 'trainers');   // opened from a trainer card's Lesson button
    const headLine = () => (test ? t('common.nav.learn') : trn ? t('learn.sub.trainers') : own ? eraName(era) : vr ? I18N.text(vr.name) : t('learn.ls.chapter', { n: L.chapter })) + ' · ' + I18N.text(L.title);
    mount('<div class="hud-top"><button class="backbtn" id="ls-back">' + icon('back') + '<span>' + esc(toGame ? t('learn.rv.backGame') : era ? eraName(era) : test && arg.from === 'home' ? t('common.nav.home') : vr ? I18N.text(vr.name) : trn || fromTr ? t('learn.sub.trainers') : t('common.nav.learn')) + '</span></button>' +
      '<div class="title"><img class="portrait" src="' + face(guide) + '" alt=""><span id="ls-title">' + esc(headLine()) + '</span></div><span class="spacer"></span>' +
      '<button class="round" id="ls-again" aria-label="' + t('common.guide.again') + '" title="' + t('common.guide.again') + '">' + icon('replay') + '</button><button class="round" id="ls-voice" data-voice="' + esc(guide.name) + '"></button>' +
      labsBtn('ls-labs') + fsBtn() + '<button class="round" id="ls-set" aria-label="' + t('settings.title') + '" title="' + t('settings.title') + '">' + icon('gear') + '</button></div>' +
      '<aside class="lesson glass"><header>' + faceImg(guide) + '<div><div class="eyebrow" id="ls-phase"></div><h3>' + esc(I18N.text(L.title)) + '</h3></div></header><div class="content" id="ls-content"></div>' +
      '<footer><div class="dots" id="ls-dots"></div><div class="grow"></div><button class="btn" id="ls-prev" aria-label="' + t('common.back') + '">' + icon('prev') + '</button><button class="btn primary" id="ls-next">' + t('common.next') + '</button></footer></aside>');
    const leaveTo = () => (toGame && state.game === toGame ? backToGame() : era ? go('era', era.id) : test && arg.from === 'home' ? go('home') : vr ? go('variant', vr.id) : trn || fromTr ? go('trainers') : go('learn'));
    $('ls-back').onclick = () => { AU.play('tap'); goBack(leaveTo); };
    $('ls-set').onclick = () => settingsModal();
    if ($('ls-labs')) $('ls-labs').onclick = () => labsModal();
    voiceIcon($('ls-voice'), guide.name);
    $('ls-voice').onclick = () => { AU.unlock(); setVoice(!state.settings.narration, true); if (state.settings.narration) speak(true); };
    $('ls-again').onclick = () => { AU.unlock(); if (!state.settings.narration) setVoice(true, true); speak(true); };
    $('ls-prev').onclick = () => { if (S.phase === 'steps' && S.i > 0) { S.i--; renderStep(); } };
    $('ls-next').onclick = () => next();
    // The guide's line comes first (how a lesson works, then how to answer), then the step itself.
    const guided = {};
    const speak = (now) => {
      if (test) { const key = S.phase === 'ex' && ex[S.i] ? 'placement.' + ex[S.i].id : null; if (key) guideSay(key, { force: true }); return; }
      if (trn) { if (S.phase === 'ex' && ex[S.i] && state.settings.narration && (S.i === 0 || ex[S.i].prompt !== ex[S.i - 1].prompt)) AU.say(ex[S.i].prompt); return; }
      const cur = S.phase === 'steps' ? L.steps[S.i] : S.phase === 'ex' ? ex[S.i] : null;
      const t = cur ? (S.phase === 'steps' ? cur.say : cur.prompt) : null;
      const w = S.phase === 'steps' && L.steps[S.i].word, run = ++S.talk;
      // The same instruction twice in a row is said in full once; after that Rooky says "Here's another one"
      // (the replay button still reads the instruction itself).
      const again = !now && S.phase === 'ex' && S.i > 0 && ex[S.i - 1] && ex[S.i - 1].prompt === cur.prompt && !cur.line;
      // A lesson with its own speakers: Rooky says the line, then Priya says the word in Hindi.
      const say = () => {
        if (!t || !state.settings.narration) return;
        if (again) { guideSay('lesson.again', { force: true }); return; }
        if (cur.line) { AU.guide(cur.line, t); return; }   // a variation's lesson: Rooky's recorded guide line
        if (!L.voice) { AU.say(t); return; }
        AU.words(L.voice, t).then(() => { if (w && run === S.talk && state.screen === 'lesson' && state.settings.narration) AU.words('priya', w.hi); });
      };
      // every Learn lesson opens with its own line from Rooky; an era or variation lesson's first step
      // already introduces it, so nothing goes before that (two openers back to back sound like a glitch)
      const opener = L.id && !own && !vr && GUIDE.lines['lesson.open.' + L.id.split('.').pop()] ? 'lesson.open.' + L.id.split('.').pop() : null;
      const g = S.phase === 'steps' ? (S.i === 0 ? opener : null) : S.phase === 'ex' ? 'lesson.ex' : null;
      if (S.phase === 'ex' && !now) guideIdle('lesson.idle', 40000);
      if (!now && g && !guided[g]) { guided[g] = true; guideSay(g, { force: true, then: say }); } else say();
    };
    function setPos(fen, playMoves, cb) {
      const p = new E.Pos(); p.load(fen);
      S.pos = p;
      view.setBoard(piecesOf(p), null);
      view.setView(p.side === BLACK && S.phase === 'ex' ? 'black' : 'white', state.settings.view === 'top' ? 'top' : 'player');
      if (playMoves && playMoves.length) {
        let k = 0;
        const stepPlay = mine(() => {
          if (k >= playMoves.length) { if (cb) cb(); return; }
          const g = new E.Game(S.pos.fen());
          const info = g.playText(playMoves[k++]);
          if (!info) return;
          quickMove(info, mine(() => { S.pos = g.pos; view.setBoard(piecesOf(g.pos), null); view.setHighlights({ lastFrom: info.from, lastTo: info.to }); AU.play(info.captured ? 'capture' : 'move', info); setTimeout(stepPlay, 650); }));
        });
        setTimeout(stepPlay, 700);
      } else if (cb) cb();
    }
    // A word at the table: the English that Rooky says beside the Hindi that Priya says. Tap either to hear it.
    function tableWord(w) {
      return '<div class="tw">' +
        '<button class="tw-en" data-word="' + esc(L.voice) + '" data-text="' + esc(w.en) + '" aria-label="' + esc(t('learn.ls.hear', { word: w.en })) + '">' + icon('speaker') + '<b lang="en" translate="no">' + esc(w.en) + '</b>' + (w.note ? '<small>' + esc(w.note) + '</small>' : '') + '</button>' +
        '<button class="tw-hi" data-word="priya" data-text="' + esc(w.hi) + '" aria-label="' + esc(t('learn.ls.hearHindi', { word: w.latin })) + '">' + icon('speaker') + '<b lang="hi">' + esc(w.hi) + '</b><small translate="no">' + esc(w.latin) + '</small></button></div>';
    }
    function dots() {
      remember();
      const total = L.steps.length + ex.length;
      let html = '';
      for (let k = 0; k < total; k++) {
        const isEx = k >= L.steps.length, ei = k - L.steps.length;
        const cur = (S.phase === 'steps' && k === S.i) || (S.phase === 'ex' && isEx && ei === S.i);
        const r = isEx ? S.results[ei] : null;
        html += '<i class="' + (r === true ? 'ok' : r === false ? 'bad' : cur || (S.phase === 'ex' && !isEx) || (S.phase === 'done') ? 'on' : '') + '"></i>';
      }
      $('ls-dots').innerHTML = html;
    }
    function renderStep() {
      const st = L.steps[S.i];
      S.gen++;
      $('ls-phase').textContent = t('learn.ls.step', { n: S.i + 1, of: L.steps.length });
      $('ls-content').innerHTML = (st.differs ? differs() : '') + '<p class="say">' + esc(I18N.text(st.say)) + '</p>' + (st.word ? tableWord(st.word) : '') +
        (st.glossary ? '<div class="tw-list">' + L.steps.filter((x) => x.word).map((x) => tableWord(x.word)).join('') + '</div>' : '') +
        (S.i === 0 ? '<div class="objectives"><small>' + t('learn.ls.inLesson') + '</small>' + L.objectives.map((o) => '<span>' + icon('check') + esc(I18N.text(o)) + '</span>').join('') + '</div>' : '');
      document.querySelectorAll('#ls-content [data-word]').forEach((b) => {
        b.onclick = () => { AU.unlock(); S.talk++; AU.words(b.dataset.word, b.dataset.text); };
      });
      gloss(document.querySelector('#ls-content .say'), st.say);
      $('ls-prev').disabled = S.i === 0;
      $('ls-next').textContent = S.i === L.steps.length - 1 ? t('learn.ls.startEx') : t('common.next');
      setHooks({});
      view.setHighlights({ marks: hillMarks(st.fen), spots: (st.marks || []).map((m) => ({ sq: sqIndex(m) })) });
      view.setArrows((st.arrows || []).map((a) => ({ from: sqIndex(a[0]), to: sqIndex(a[1]), color: '#2fd8ff' })));
      setPos(st.fen, st.play);
      dots(); speak();
    }
    function renderEx() {
      const x = ex[S.i];
      S.gen++;
      S.tries = 0; S.found = []; S.hintN = 0; S.selected = -1; S.answered = false; S.wait = false;
      if (window.__SHOT) window.__ex = x;   // test tooling reads the position on the board
      $('ls-phase').textContent = trn ? t('learn.tr.position', { n: S.i + 1, of: ex.length }) : t(test ? 'learn.ls.question' : 'learn.ls.exercise', { n: S.i + 1, of: ex.length });
      $('ls-prev').disabled = true;
      $('ls-prev').hidden = quiz;
      clearTimeout(S.clock); clearTimeout(S.peekT); S.hidden = false;
      $('ls-next').textContent = test ? t('learn.ls.dontKnow') : t('learn.ls.skip');
      view.setArrows([]); view.setHighlights({ marks: hillMarks(x.fen || '') });
      const sanOf = (u) => { try { const g0 = new E.Game(x.fen); const m0 = g0.pos.parseMove(u, g0.legal); return m0 === null || m0 === undefined ? '' : g0.pos.san(m0, g0.legal); } catch (e) { return ''; } };
      const shownMoves = (x.options || []).concat(x.played ? [x.played] : []).map(sanOf).join(' ');
      const fresh = newWords(x.prompt + ' ' + (x.hints || []).join(' '), I18N.text(x.prompt) + ' ' + shownMoves, wordsLesson || test);
      if (x.type === 'choice') {
        $('ls-content').innerHTML = (x.differs ? differs() : '') + fresh + '<p class="prompt">' + esc(I18N.text(x.prompt)) + '</p><div class="choices">' + shuffled(x.options.map((o, k) => k)).map((k) => '<button class="btn" data-opt="' + k + '">' + esc(I18N.text(x.options[k])) + '</button>').join('') + '</div><div id="ls-fb"></div>';
        document.querySelectorAll('[data-opt]').forEach((b) => {
          b.onclick = () => {
            if (S.answered) return;
            const ok = +b.dataset.opt === x.answer, why = x.explain ? ' ' + I18N.text(x.explain) : '';
            if (ok) answer(true, t('learn.ls.correct') + why);
            else { S.answered = true; if (S.results[S.i] === undefined) S.results[S.i] = false; AU.play('wrong'); fb('bad', t('learn.ls.notQuite', { answer: I18N.text(x.options[x.answer]) }) + why); $('ls-next').textContent = S.i === ex.length - 1 ? t('learn.ls.finish') : t('common.next'); dots(); }
            if (test) $('ls-next').textContent = S.i === ex.length - 1 ? t('learn.ls.seeResult') : t('common.next');
            b.classList.add(ok ? 'right' : 'wrong');
          };
        });
        setHooks({});
        if (x.fen) setPos(x.fen);
        if (x.arrows) view.setArrows(x.arrows.map((a) => ({ from: sqIndex(a[0]), to: sqIndex(a[1]), color: '#2fd8ff' })));
        if (x.marks) view.setHighlights({ spots: x.marks.map((m) => ({ sq: sqIndex(m) })) });
        gloss(document.querySelector('#ls-content .prompt'), x.prompt);
        dots(); speak();
        return;
      }
      // Writing a move: the arrow shows it, the player types it in notation (a row of keys helps on phones).
      if (x.type === 'write') {
        const want = (() => { const g0 = new E.Game(x.fen); return g0.pos.san(g0.pos.parseMove(x.answers[0], g0.legal), g0.legal); })();
        const KEYS = ['K', 'Q', 'R', 'B', 'N', 'x', '+', '#', '=', 'O-O', 'O-O-O'];
        $('ls-content').innerHTML = fresh + '<p class="prompt">' + esc(I18N.text(x.prompt)) + '</p>' +
          '<form class="write-row" id="ls-write" autocomplete="off"><input id="ls-san" class="write-in" dir="ltr" lang="en" inputmode="text" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="10" aria-label="' + t('learn.ls.writeLabel') + '" placeholder="' + t('learn.ls.writeHolder') + '">' +
          '<button class="btn primary" type="submit">' + t('learn.ls.writeCheck') + '</button></form>' +
          '<div class="write-keys" dir="ltr">' + KEYS.map((k) => '<button class="chip" type="button" data-key="' + k + '">' + k + '</button>').join('') + '<button class="chip" type="button" data-key="back" aria-label="' + t('learn.ls.writeErase') + '">' + icon('back') + '</button></div>' +
          '<div class="mt-9"><button class="btn small" id="ls-hint">' + icon('hint') + ' ' + t('learn.ls.hint') + '</button></div><div id="ls-fb"></div>';
        const inp = $('ls-san');
        const norm = (v) => v.replace(/\s+/g, '').replace(/0/g, 'O').replace(/[!?]+$/, '');
        document.querySelectorAll('[data-key]').forEach((b) => { b.onclick = () => { if (S.answered) return; inp.value = b.dataset.key === 'back' ? inp.value.slice(0, -1) : b.dataset.key.startsWith('O') ? b.dataset.key : inp.value + b.dataset.key; AU.play('select'); }; });
        $('ls-write').onsubmit = (e) => {
          e.preventDefault();
          if (S.answered) return;
          const v = norm(inp.value);
          if (!v) { inp.focus(); return; }
          const bare = (z) => z.replace(/[+#]$/, '');
          if (v === want) { view.setArrows([{ from: sqIndex(x.answers[0].slice(0, 2)), to: sqIndex(x.answers[0].slice(2, 4)), color: '#3ee07a' }]); answer(S.tries === 0, t('learn.ls.writeYes', { san: want, words: readSan(want) })); inp.disabled = true; return; }
          S.tries++; AU.play('wrong');
          const caps = v.length > 1 && /^[kqrbn]/.test(v) && v[0].toUpperCase() + v.slice(1) === want;
          fb('bad', caps ? t('learn.ls.writeCaps') : bare(v) === bare(want) ? t('learn.ls.writeSign') : t('learn.ls.writeNo') + ' ' + t('learn.ls.tryAgain'));
        };
        $('ls-hint').onclick = () => {
          if (S.answered) return;
          if (S.hintN < (x.hints || []).length) { fb('hint', I18N.text(x.hints[S.hintN])); S.hintN++; S.tries++; }
          else { fb('hint', t('learn.ls.writeShow', { san: want })); S.tries++; $('ls-hint').disabled = true; }
          AU.play('coach');
        };
        setHooks({});
        setPos(x.fen);
        view.setArrows([{ from: sqIndex(x.answers[0].slice(0, 2)), to: sqIndex(x.answers[0].slice(2, 4)), color: '#2fd8ff' }]);
        gloss(document.querySelector('#ls-content .prompt'), x.prompt);
        dots(); speak();
        return;
      }
      const fen = x.type === 'puzzle' ? x.puzzle.fen : x.fen;
      const prompt = x.type === 'puzzle' ? I18N.text(x.prompt) + ' ' + t(E.positionFrom(fen, [x.puzzle.moves[0]]).side === WHITE ? 'learn.ls.whiteToMove' : 'learn.ls.blackToMove') : I18N.text(x.prompt);
      const san = (fen0, u) => { try { const g0 = new E.Game(fen0); const m0 = g0.pos.parseMove(u, g0.legal); return m0 === null || m0 === undefined ? u : g0.pos.san(m0, g0.legal); } catch (e) { return u; } };
      const OPT = ['#2fd8ff', '#ffb02e', '#c77dff'];
      $('ls-content').innerHTML = (x.differs ? differs() : '') + (x.their ? '<div class="feedback hint tr-their">' + icon('refresh') + ' ' + esc(t('learn.tr.theirSeat')) + '</div>' : '') +
        fresh + '<p class="prompt">' + esc(prompt) + '</p>' + (x.played ? '<p class="say tr-played">' + esc(t('learn.tr.played', { san: san(x.fen, x.played) })) + '</p>' : '') +
        (x.seconds ? '<div class="pill tr-clock" id="ls-clock">' + icon('clock') + ' <b>' + x.seconds + '</b></div>' : '') +
        (x.options ? '<div class="choices tr-opts">' + x.options.map((u, k) => '<button class="btn" data-pick="' + u + '" data-tip="' + esc(san(x.fen, u) + '|' + readSan(san(x.fen, u))) + '"><i style="background:' + OPT[k] + '"></i>' + esc(san(x.fen, u)) + '</button>').join('') + '</div>' : '') +
        (x.type === 'targets' ? '<div class="pill" id="ls-count"></div>' : '') +
        (test ? '' : '<div class="mt-9"><button class="btn small" id="ls-hint">' + icon('hint') + ' ' + t('learn.ls.hint') + '</button></div>') + '<div id="ls-fb" role="status" aria-live="polite"></div>' +
        (x.options ? '' : keyBox('ls-key'));
      // The keyboard way in: a square typed for a square exercise, a move for the rest.
      const sqEx = x.type === 'square' || x.type === 'targets';
      S.key = x.options ? null : wireKeyBox('ls-key', {
        pos: () => S.pos, ready: () => !!S.pos && !S.answered && !S.wait, listable: () => !S.hidden,
        squares: () => sqEx, square: (sq) => exSquare(sq),
        move: (f, to, pr) => { const g = new E.Game(S.pos.fen()); if (!g.targets(f).includes(to)) { AU.play('illegal'); return; } exMove(f, to, pr); },
      });
      if (!test) $('ls-hint').onclick = () => {
        const hints = x.type === 'puzzle' ? [t('learn.ls.hintForcing'), t('learn.ls.hintPiece', { piece: C.NAME[Math.abs(E.pieceAt(S.pos, sqIndex(x.puzzle.moves[S.pz * 2 + 1].slice(0, 2))))] })] : x.hints || (trn && x.answers ? [t('learn.ls.hintPiece', { piece: C.NAME[Math.abs(E.pieceAt(S.pos, sqIndex(x.answers[0].slice(0, 2))))] })] : []);
        // any help costs the first-try credit; the last press shows the answer itself
        if (S.answered || S.wait) return;
        if (S.hintN < hints.length) { fb('hint', I18N.text(hints[S.hintN])); S.hintN++; S.tries++; }
        else {
          const u = hintMove(x);
          if (x.type === 'square' && x.answers) view.setHighlights({ spots: [{ sq: sqIndex(x.answers[0]), color: '#2fd8ff' }] });
          else if (x.type === 'targets') { const g = new E.Game(S.pos.fen()); view.setHighlights({ selected: sqIndex(x.from), spots: S.found.map((q) => ({ sq: q, color: '#3ee07a', pulse: false })).concat(g.targets(sqIndex(x.from)).filter((q) => !S.found.includes(q)).map((q) => ({ sq: q, color: '#2fd8ff' }))) }); }
          else if (u) view.setArrows([{ from: sqIndex(u.slice(0, 2)), to: sqIndex(u.slice(2, 4)), color: '#2fd8ff' }]);
          if ((x.type === 'square' && x.answers) || x.type === 'targets' || u) S.tries++;
          $('ls-hint').disabled = true;
        }
        AU.play('coach');
      };
      if (x.type === 'puzzle') {
        S.pz = 0; S.wait = true;
        setPos(fen, [x.puzzle.moves[0]], () => { S.wait = false; view.setView(S.pos.side === WHITE ? 'white' : 'black', state.settings.view === 'top' ? 'top' : 'player'); if (S.key) S.key.turn(S.pos); });
      } else { setPos(fen); if (S.key) S.key.turn(S.pos, sqEx); }
      if (x.last) view.setHighlights({ lastFrom: sqIndex(x.last.slice(0, 2)), lastTo: sqIndex(x.last.slice(2, 4)), marks: hillMarks(fen) });
      if (x.played) view.setArrows([{ from: sqIndex(x.played.slice(0, 2)), to: sqIndex(x.played.slice(2, 4)), color: '#ff4a40' }]);
      if (x.options) {
        view.setArrows(x.options.map((u, k) => ({ from: sqIndex(u.slice(0, 2)), to: sqIndex(u.slice(2, 4)), color: OPT[k] })));
        document.querySelectorAll('[data-pick]').forEach((b) => {
          b.onclick = () => {
            if (S.answered) return;
            const ok = x.answers.includes(b.dataset.pick);
            b.classList.add(ok ? 'right' : 'wrong');
            if (ok) { clearTimeout(S.clock); answer(S.tries === 0, t('learn.tr.goodEye')); }
            else { S.answered = true; clearTimeout(S.clock); S.results[S.i] = false; AU.play('wrong'); fb('bad', t('learn.tr.itWas', { san: san(x.fen, x.answers[0]) })); finishedEx(); }
            view.setArrows([{ from: sqIndex(x.answers[0].slice(0, 2)), to: sqIndex(x.answers[0].slice(2, 4)), color: '#3ee07a' }]);
          };
        });
      }
      if (x.blind) {
        $('ls-content').insertAdjacentHTML('beforeend', '<div class="tr-blind" id="ls-blind"><span class="pill" id="ls-peekc">' + icon('eye') + ' ' + esc(t('learn.tr.remember', { n: x.blind })) + '</span><button class="btn small" id="ls-peek" hidden>' + icon('eye') + ' ' + t('learn.tr.peek') + '</button></div>');
        const hide = () => { if (state.screen !== 'lesson' || ex[S.i] !== x || S.answered) return; S.hidden = true; view.setBoard([], null); $('ls-peekc').hidden = false; $('ls-peekc').textContent = t('learn.tr.hidden'); $('ls-peek').hidden = false; };
        S.peekT = setTimeout(hide, x.blind * 1000 + 700);
        $('ls-peek').onclick = () => { if (S.answered || !S.hidden) return; S.tries++; S.hidden = false; $('ls-peekc').hidden = true; view.setBoard(piecesOf(S.pos), null); clearTimeout(S.peekT); S.peekT = setTimeout(hide, 1500); AU.play('coach'); };
      }
      if (x.seconds) {
        let left = x.seconds;
        const tick = () => {
          if (state.screen !== 'lesson' || ex[S.i] !== x || S.answered) return;
          const c = $('ls-clock'); if (c) { c.querySelector('b').textContent = left; c.classList.toggle('low', left <= 5); }
          if (left-- <= 0) {
            S.answered = true; S.results[S.i] = false; AU.play('wrong');
            const u = x.answers[0];
            view.setArrows([{ from: sqIndex(u.slice(0, 2)), to: sqIndex(u.slice(2, 4)), color: '#3ee07a' }]);
            fb('bad', t('learn.tr.timeUp', { san: san(x.fen, u) })); finishedEx(); dots(); return;
          }
          S.clock = setTimeout(tick, 1000);
        };
        tick();
      }
      if (x.type === 'targets') updateCount();
      gloss(document.querySelector('#ls-content .prompt'), x.prompt);
      gloss(document.querySelector('#ls-content .tr-played'));
      setHooks({
        onSquare: (sq) => exSquare(sq),
        canDrag: (sq) => ['move', 'mate', 'win', 'anyLegal', 'puzzle'].includes(x.type) && !x.options && !S.hidden && !S.answered && !S.wait && S.pos && E.pieceAt(S.pos, sq) && Math.sign(E.pieceAt(S.pos, sq)) === S.pos.side,
        onDrop: (from, to) => { const g = new E.Game(S.pos.fen()); if (!g.targets(from).includes(to)) return false; exMove(from, to); return true; },
      });
      dots(); speak();
    }
    // The move the last hint draws: the puzzle's next move, the answer, else a mate (or any legal move) found on the board.
    function hintMove(x) {
      if (x.type === 'puzzle') return x.puzzle.moves[S.pz * 2 + 1];
      if (x.answers && x.answers[0] && x.answers[0].length >= 4) return x.answers[0];
      if (!['mate', 'anyLegal', 'win'].includes(x.type)) return null;
      const g = new E.Game(S.pos.fen());
      for (const m of g.legal) { const g2 = new E.Game(S.pos.fen()); g2.play(m); if (x.type === 'anyLegal' || (g2.outcome && (x.type === 'mate' ? g2.outcome.reason === 'checkmate' : g2.outcome.result === (S.pos.side === WHITE ? '1-0' : '0-1')))) return E.uci(m); }
      return null;
    }
    function updateCount() {
      const x = ex[S.i];
      const g = new E.Game(S.pos.fen());
      const all = g.targets(sqIndex(x.from));
      const c = $('ls-count'); if (c) c.textContent = t('learn.ls.found', { n: S.found.length, of: all.length });
      view.setHighlights({ selected: sqIndex(x.from), spots: S.found.map((s) => ({ sq: s, color: '#3ee07a', pulse: false })) });
      return all;
    }
    // a trainer item answered by its buttons or its clock: the main button moves on
    function finishedEx() { $('ls-next').textContent = S.i === ex.length - 1 ? t('learn.ls.finish') : t('common.next'); dots(); }
    function fb(kind, text) { const el = $('ls-fb'); if (el) { el.innerHTML = newWords(null, text, wordsLesson || test || kind === 'hint') + '<div class="feedback ' + kind + '">' + esc(text) + '</div>'; gloss(el.querySelector('.feedback')); if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); } if (S.answered) for (const id of ['ls-peek', 'ls-peekc']) { const el = $(id); if (el) el.hidden = true; } }
    function exSquare(sq) {
      const x = ex[S.i];
      if (S.answered || S.wait) return;
      if (x.type === 'square') {
        const ok = x.answers.map(sqIndex).includes(sq);
        view.setHighlights({ spots: [{ sq, color: ok ? '#3ee07a' : '#ff4a40', pulse: false }] });
        if (ok) answer(S.tries === 0, t('learn.ls.yesSquare', { sq: sqName(sq) }));
        else { S.tries++; AU.play('wrong'); fb('bad', t('learn.ls.thatIs', { sq: sqName(sq) }) + ' ' + t('learn.ls.tryAgain')); }
        return;
      }
      if (x.type === 'targets') {
        const all = updateCount();
        if (all.includes(sq)) { if (!S.found.includes(sq)) { S.found.push(sq); AU.play('select'); } }
        else if (sq !== sqIndex(x.from)) { if (test) { fail(t('learn.ls.unreachable', { sq: sqName(sq), from: x.from })); updateCount(); return; } S.tries++; AU.play('wrong'); fb('bad', t('learn.ls.unreachable', { sq: sqName(sq), from: x.from })); }
        const left = updateCount();
        if (S.found.length === left.length) answer(S.tries === 0, t('learn.ls.allFound', { n: left.length }));
        return;
      }
      // move-style exercises: select, then the target (a pick-one exercise is answered with its buttons)
      if (x.options) return;
      const p = E.pieceAt(S.pos, sq);
      const g = new E.Game(S.pos.fen());
      if (S.selected >= 0 && g.targets(S.selected).includes(sq)) { exMove(S.selected, sq); return; }
      if (p && Math.sign(p) === S.pos.side) {
        S.selected = sq; AU.play('select');
        const t = g.targets(sq);
        view.setHighlights(S.hidden ? { selected: sq } : Object.assign({ selected: sq, marks: hillMarks(S.pos.fen()) }, splitTargets(S.pos, t)));
      }
    }
    function exMove(from, to, promo) {
      const x = ex[S.i];
      const g = new E.Game(S.pos.fen());
      const go2 = (promo) => {
        const m = g.find(from, to, promo || 0);
        if (m === null) return;
        const u = E.uci(m);
        // again: a wrong answer that may be tried again says so (the placement test gives one try)
        let ok = false, msg = '', again = false;
        if (x.type === 'anyLegal') { ok = true; msg = t('learn.ls.kingSafe'); }
        else if (x.type === 'move' && trn && !test) { trainerMove(x, g, m, u); return; }
        else if (x.type === 'move') { ok = x.answers.includes(u); msg = ok ? t('learn.ls.wellPlayed') : (x.wrong && x.wrong[u]) ? I18N.text(x.wrong[u]) : (again = true, t('learn.ls.notTheMove')); }
        else if (x.type === 'win') { const g2 = new E.Game(S.pos.fen()); g2.play(m); const won = g2.outcome && g2.outcome.result === (S.pos.side === WHITE ? '1-0' : '0-1'); ok = !!won; msg = ok ? (g2.outcome.reason === 'checkmate' ? t('learn.ls.mateWinsToo') : x.yes ? I18N.text(x.yes) : t('learn.ls.noMoveWin')) : x.no ? I18N.text(x.no) : (again = true, t('learn.ls.canStillMove')); }
        else if (x.type === 'mate') { const g2 = new E.Game(S.pos.fen()); g2.play(m); ok = g2.outcome && g2.outcome.reason === 'checkmate'; msg = ok ? t('learn.ls.mate') : (x.wrong && x.wrong[u]) ? I18N.text(x.wrong[u]) : g2.outcome && g2.outcome.reason === 'stalemate' ? t('learn.ls.stalemate') : (again = true, t('learn.ls.notMate')); }
        else if (x.type === 'puzzle') {
          const want = x.puzzle.moves[S.pz * 2 + 1];
          const g2 = new E.Game(S.pos.fen()); g2.play(m);
          ok = u === want || (g2.outcome && g2.outcome.reason === 'checkmate');
          // another clearly winning move (puzzles.json `also`) ends the puzzle as solved
          const also = !ok && x.puzzle.also && (x.puzzle.also[S.pz * 2 + 1] || []).includes(u);
          msg = ok ? t('learn.ls.correctBang') : also ? t('learn.tr.alsoGood') + ' ' + t('learn.tr.itWas', { san: S.pos.san(S.pos.parseMove(want)) }) : (again = true, t('learn.ls.notBest'));
          if (also) ok = true;
          else if (ok && S.pz * 2 + 2 < x.puzzle.moves.length) {
            const info = g.play(m);
            AU.play(info.captured ? 'capture' : 'move', info);
            S.wait = true;
            quickMove(info, mine(() => {
              S.pos = g.pos; view.setBoard(piecesOf(g.pos), null);
              const reply = g.playText(x.puzzle.moves[S.pz * 2 + 2]);
              S.pz++;
              fb('ok', t('learn.ls.keepGoing'));
              setTimeout(mine(() => quickMove(reply, mine(() => { S.wait = false; S.pos = g.pos; view.setBoard(piecesOf(g.pos), null); view.setHighlights({ lastFrom: reply.from, lastTo: reply.to }); AU.play(reply.captured ? 'capture' : 'move', reply); }))), 350);
            }));
            return;
          }
        }
        if (ok) {
          const info = g.play(m);
          AU.play(info.captured ? 'capture' : info.check ? 'check' : 'move', info);
          quickMove(info, mine(() => { S.pos = g.pos; view.setBoard(piecesOf(g.pos), null); view.setHighlights({ lastFrom: info.from, lastTo: info.to, check: g.pos.inCheck() ? kingSquare(g.pos, g.pos.side) : -1 }); }));
          answer(S.tries === 0, msg);
        } else if (test) {
          view.setBoard(piecesOf(S.pos), null); view.setHighlights({});
          fail(msg);
        } else {
          S.tries++; AU.play('wrong'); fb('bad', again ? msg + ' ' + t('learn.ls.tryAgain') : msg); view.setBoard(S.hidden ? [] : piecesOf(S.pos), null); view.setHighlights({ marks: hillMarks(x.fen) });
        }
        S.selected = -1;
      };
      if (g.needsPromotion(from, to) && promo) go2(promo);
      else if (g.needsPromotion(from, to) && g.pos.ch) go2(E.Q);
      else if (g.needsPromotion(from, to)) choosePromotion(S.pos.side, (k) => { if (k) go2(k); else view.setBoard(piecesOf(S.pos), null); }); else go2(0);
    }
    // Trainers: every sound move counts, not only the one stored with the position. The list was
    // widened offline (chess-core/tools/accept-trainer-moves.js); a move outside it gets the engine's
    // reason in a sentence, and a slip from the player's own game (no checked list) is judged live.
    function trainerMove(x, g, m, u) {
      const sanOf = (v) => { try { const g0 = new E.Game(x.fen); const m0 = g0.pos.parseMove(v, g0.legal); return m0 === null || m0 === undefined ? v : g0.pos.san(m0, g0.legal); } catch (e) { return v; } };
      const good = (msg) => {
        const info = g.play(m);
        AU.play(info.captured ? 'capture' : info.check ? 'check' : 'move', info);
        quickMove(info, mine(() => { S.pos = g.pos; view.setBoard(piecesOf(g.pos), null); view.setHighlights({ lastFrom: info.from, lastTo: info.to, check: g.pos.inCheck() ? kingSquare(g.pos, g.pos.side) : -1 }); }));
        answer(S.tries === 0, msg);
      };
      const bad = (msg) => { S.tries++; AU.play('wrong'); fb('bad', msg + ' ' + t('learn.ls.tryAgain')); view.setBoard(S.hidden ? [] : piecesOf(S.pos), null); view.setHighlights({ marks: hillMarks(x.fen) }); };
      S.selected = -1;
      if (x.answers.includes(u) && u !== x.played) {
        const note = x.note ? I18N.text(x.note) : '';
        if (u === x.answers[0]) good(t('learn.ls.wellPlayed') + (note ? ' ' + note : ''));
        else good(t('learn.tr.alsoGood') + (note ? ' ' + t('learn.tr.mainIdea', { san: sanOf(x.answers[0]), note }) : ''));
        return;
      }
      if (x.played && u === x.played) { bad(t('learn.tr.sameSlip')); return; }
      const el = $('ls-fb'), tok = String(Date.now() + Math.random());
      if (el) el.dataset.wait = tok;
      S.wait = true;
      job('analysis', { type: 'check', fen: x.fen, moves: [], uci: u, opts: { timeMs: 300 } }, (r) => {
        const now = $('ls-fb');
        if (!now || now.dataset.wait !== tok) return;   // the player has moved on
        S.wait = false; delete now.dataset.wait;
        if (S.answered) return;   // the clock ran out while the engine looked: "Time's up" stands
        const ck = r && r.check;
        if (!x.checked && ck && (ck.grade === 'excellent' || ck.grade === 'good')) { good(t('learn.tr.alsoGood')); return; }
        const w = ck ? M.warning(ck) : null;
        bad(w && w.text ? w.text : t('learn.tr.weaker'));
      });
    }
    function answer(firstTry, msg) {
      S.answered = true;
      guideIdle(null);
      if (S.results[S.i] === undefined) S.results[S.i] = firstTry;
      AU.play('correct');
      fb('ok', firstTry ? msg : t('learn.ls.afterRetry', { msg }));
      $('ls-next').textContent = S.i === ex.length - 1 ? (test ? t('learn.ls.seeResult') : t('learn.ls.finish')) : t('common.next');
      dots();
    }
    // In the placement test a wrong answer ends the question: no second try, no hint.
    function fail(msg) {
      S.answered = true;
      S.results[S.i] = false;
      AU.play('wrong');
      fb('bad', t('learn.ls.onToNext', { msg: msg || t('learn.ls.notThis') }));
      $('ls-next').textContent = S.i === ex.length - 1 ? t('learn.ls.seeResult') : t('common.next');
      dots();
    }
    function next() {
      AU.play('tap');
      if (S.phase === 'steps') { if (S.i < L.steps.length - 1) { S.i++; renderStep(); } else { S.phase = 'ex'; S.i = 0; if (ex.length) renderEx(); else finish(); } return; }
      if (S.phase === 'ex') {
        if (S.results[S.i] === undefined) S.results[S.i] = false;   // skipped
        if (S.i < ex.length - 1) { S.i++; renderEx(); } else finish();
        return;
      }
      if (S.retry) { go('lesson', own ? { journey } : toGame ? { id: L.id, back: 'game' } : fromTr ? { id: L.id, back: 'trainers' } : L.id); return; }
      if (S.nx) { go('lesson', S.nx.id); return; }
      if (S.again === 'premium') { go('store'); return; }
      if (S.again) { go('lesson', { trainer: trn.id }); return; }
      leaveTo();
    }
    function finish() {
      S.phase = 'done';
      S.gen++;
      remember();
      setHooks({});
      if (test) return placed();
      if (trn) return trainerDone();
      const first = S.results.filter((r) => r === true).length;
      const pct = Math.round((first / Math.max(1, ex.length)) * 100);
      let res;
      if (!first && ex.length && !vr) {
        // nothing right first time (every exercise skipped or missed): not complete, have another go
        $('ls-phase').textContent = t('learn.ls.yourResult');
        $('ls-content').innerHTML = '<div class="done-card"><p class="prompt">' + esc(t('learn.ls.firstTime', { n: 0, of: ex.length, pct: 0 })) + '</p><p class="say">' + esc(t('learn.ls.notYet')) + '</p></div>';
        S.retry = true;
        $('ls-next').textContent = t('learn.ls.again');
        $('ls-prev').hidden = false; $('ls-prev').disabled = false; $('ls-prev').classList.add('labelled'); $('ls-prev').removeAttribute('aria-label');
        $('ls-prev').innerHTML = icon('back') + '<span>' + esc(toGame ? t('learn.rv.backGame') : era ? t('learn.dj.backTo', { era: eraName(era) }) : fromTr ? t('learn.sub.trainers') : t('common.nav.learn')) + '</span>';
        $('ls-prev').onclick = () => { AU.play('tap'); leaveTo(); };
        guideIdle(null); dots();
        return;
      } else if (own) res = Object.assign(stageDone(journey), { stars: pct >= 99.9 ? 3 : pct >= 80 ? 2 : 1 });
      else if (vr) res = PG.variantLessonFinished(state.progress, vr.id, first, ex.length);
      else {
        const wasDue = PG.dueReviews(state.progress).includes(L.id);
        res = PG.lessonFinished(state.progress, L, first, ex.length, LESSONS.lessons);
        if (wasDue) PG.reviewDone(state.progress, L.id);
      }
      $('ls-phase').textContent = t('learn.ls.complete');
      $('ls-content').innerHTML = '<div class="done-card"><p class="big-stars">' + stars(res.stars) + '</p>' +
        '<p class="prompt">' + (pct >= 80 ? t('learn.ls.mastered') : t('learn.ls.complete')) + '</p><p class="say">' + esc(t('learn.ls.firstTime', { n: first, of: ex.length, pct })) + ' ' + esc(own ? (pct >= 80 ? t('learn.ls.wellDone') : t('learn.ls.playAgain')) + ' ' + t('learn.ls.waiting', { name: guide.name, era: eraName(era) }) : vr ? t('learn.ls.nowRules', { name: I18N.text(vr.name) }) : pct >= 80 ? t('learn.ls.spaced', { coach: COACH.name }) : t('learn.ls.score80')) + '</p>' +
        (res.xp ? '<span class="pill gold">+' + res.xp + ' XP</span>' : '') + '</div>';
      $('ls-next').textContent = toGame ? t('learn.rv.backGame') : era ? t('learn.dj.backTo', { era: eraName(era) }) : vr ? t('learn.ls.play', { name: I18N.text(vr.name) }) : fromTr ? t('learn.sub.trainers') : t('learn.ls.backLearn');
      // The next lesson is the main button; going back to Learn is the quiet one beside it.
      const nx = LESSONS.lessons[LESSONS.lessons.indexOf(L) + 1];
      if (!era && !vr && !toGame && !fromTr && nx && lessonOpen(nx)) {
        S.nx = nx;
        $('ls-next').textContent = t('learn.ls.nextLesson');
        $('ls-prev').disabled = false; $('ls-prev').classList.add('labelled'); $('ls-prev').removeAttribute('aria-label');
        $('ls-prev').innerHTML = icon('back') + '<span>' + t('common.nav.learn') + '</span>';
        $('ls-prev').onclick = () => { AU.play('tap'); go('learn'); };
      } else $('ls-prev').hidden = true;
      AU.play('win');
      AU.event('lesson.passed');
      guideIdle(null);
      // "Tap Next lesson" only when that is the button on the card
      guideSay(S.nx ? 'lesson.done' : 'lesson.done.back', { delay: 2200 });
      view.celebrate('win', -1, null, -1);
      dots();
      if (!own) { celebrate(res); if (journey) stageDone(journey); }
    }
    // A practice round's score: first tries out of the round, kept day by day for the progress charts.
    function trainerDone() {
      const P = state.progress;
      clearTimeout(S.clock); clearTimeout(S.peekT);
      const first = S.results.filter((r) => r === true).length;
      const score = Math.round((first / Math.max(1, ex.length)) * 100);
      const rec = P.trainers[trn.id] || (P.trainers[trn.id] = { best: 0, rounds: 0, log: [] });
      rec.seen = (rec.seen || []).concat(ex.map((x) => x.item).filter(Boolean)).slice(-200);
      ex.forEach((x, i) => { if (x.mistake) PG.mistakeRetried(P, x.mistake, S.results[i] === true); });
      const res = PG.trainerFinished(P, trn.id, score);
      save();
      $('ls-phase').textContent = t('learn.tr.roundDone');
      $('ls-content').innerHTML = '<div class="done-card"><p class="big-score">' + score + '</p>' +
        '<p class="prompt">' + t(score >= 80 ? 'learn.tr.great' : score >= 50 ? 'learn.tr.good' : 'learn.tr.keep') + '</p>' +
        '<p class="say">' + esc(t('learn.tr.firstTry', { n: first, of: ex.length }) + ' ' + t('learn.tr.bestNow', { n: rec.best })) + '</p>' +
        (res.newBest ? '<span class="pill gold">' + t('learn.tr.newBest') + '</span> ' : '') + (res.xp ? '<span class="pill gold">+' + res.xp + ' XP</span>' : '') +
        (spark(rec.log) ? '<div class="tr-score done">' + spark(rec.log) + '</div>' : '') + '</div>';
      // Without Premium a trainer gives one free round a day: once it is played, the result card
      // says so and offers Premium beside the way back, instead of a round that cannot start.
      const used = trainerLocked(trn);
      if (used) $('ls-content').querySelector('.done-card').insertAdjacentHTML('beforeend', '<p class="fine tr-used">' + icon('crown') + ' ' + esc(t('learn.tr.usedWhy', { title: trName(trn) })) + '</p>');
      S.again = used ? 'premium' : true;
      $('ls-next').textContent = used ? t('learn.tr.seePremium') : t('learn.tr.again');
      $('ls-prev').hidden = false; $('ls-prev').disabled = false; $('ls-prev').classList.add('labelled'); $('ls-prev').removeAttribute('aria-label');
      $('ls-prev').innerHTML = icon('back') + '<span>' + t(used ? 'learn.tr.backTrainers' : 'learn.sub.trainers') + '</span>';
      $('ls-prev').onclick = () => { AU.play('tap'); go('trainers'); };
      AU.play(score >= 50 ? 'win' : 'correct');
      // "Tap the gold button" only when it plays again ("Tap Next puzzle" pointed at a button this card
      // does not have, and with the free round used the gold button is See Premium)
      if (score >= 80 && !used) guideSay('trainer.done', { delay: 1600 });
      if (score >= 80) view.celebrate('win', -1, null, -1);
      dots();
      celebrate(res);
    }
    // The placement result: the chapter the path now starts at, a friend to play and a badge.
    function placed() {
      const P = state.progress;
      const score = S.results.filter((r) => r === true).length;
      const res = PG.placementFinished(P, score, (Date.now() - S.t0) / 1000, P.premium ? 7 : 3);
      save();
      const ch = LESSONS.chapters.find((c) => c.n === res.chapter), o = persona(res.level), nl = nextLesson();
      const chLocked = ch.access !== 'free' && !P.premium;
      $('ls-phase').textContent = t('learn.ls.yourResult');
      $('ls-content').innerHTML = '<div class="done-card placed"><img class="medal" src="' + medal(PLACE_ART[res.chapter - 1], '#ffd27a', '#b8862b') + '" alt="">' +
        '<p class="prompt">' + esc(I18N.text(res.band.badge.name)) + '</p><p class="say">' + esc(t('learn.ls.right', { n: score, of: ex.length }) + ' ' +
        (chLocked ? t('learn.ls.readyPremium', { n: ch.n, title: I18N.text(ch.title) }) : t('learn.ls.startsAt', { n: ch.n, title: I18N.text(ch.title) }))) + '</p>' +
        '<div class="placed-friend">' + faceImg(o) + '<span><small>' + t('learn.ls.goodFriend') + '</small><b>' + esc(tx('content.opp.' + o.id + '.full', o.full)) + '</b>' +
        (res.capped ? '<small>' + esc(t('learn.ls.capped', { name: persona(res.wanted).name })) + '</small>' : '') + '</span></div>' +
        (res.xp ? '<span class="pill gold">+' + res.xp + ' XP</span>' : '') +
        '<div class="row placed-go">' + (nl ? '<button class="btn primary" id="pl-learn">' + icon('learn') + ' ' + esc(t('learn.ls.start', { title: I18N.text(nl.title) })) + '</button>' : '') +
        '<button class="btn" id="pl-play">' + icon('play') + ' ' + esc(t('learn.ls.play', { name: o.name })) + '</button></div></div>';
      $('ls-next').textContent = arg.from === 'home' ? t('common.nav.home') : t('learn.ls.backLearn');
      $('ls-prev').hidden = true;
      if ($('pl-learn')) $('pl-learn').onclick = () => { AU.play('tap'); go('lesson', nl.id); };
      $('pl-play').onclick = () => { AU.play('tap'); startGame({ mode: 'ai', color: 'random', level: res.level, tc: 'none', fen: '' }); };
      AU.play('win');
      guideSay(res.band.say, { force: true, delay: 1200 });
      view.celebrate('win', -1, null, -1);
      dots();
      celebrate(res);
    }
    if (quiz) { if (ex.length) renderEx(); else finish(); } else if (S.phase === 'ex') renderEx(); else renderStep();
    // A new language (Settings): the lines drawn with a number in them are drawn again.
    const relabel = () => {
      if ($('ls-title')) $('ls-title').textContent = headLine();
      if (S.phase === 'steps' && L.steps[S.i]) $('ls-phase').textContent = t('learn.ls.step', { n: S.i + 1, of: L.steps.length });
      else if (S.phase === 'ex' && ex[S.i]) $('ls-phase').textContent = trn ? t('learn.tr.position', { n: S.i + 1, of: ex.length }) : t(test ? 'learn.ls.question' : 'learn.ls.exercise', { n: S.i + 1, of: ex.length });
    };
    return { refresh: relabel, leave() { S.gen++; AU.hush(); clearTimeout(S.clock); clearTimeout(S.peekT); }, key(e) { if (e.key === 'Enter' && e.target && e.target.closest && e.target.closest('button')) return; if (S.phase === 'ex' && !S.answered) return; if (e.key === 'ArrowRight' || e.key === 'Enter') next(); } };
  };

  // ---------------------------------------------------------------- drills
  // The opening lab: play a line move by move until it is automatic.
  SCREENS.drill = function (id) {
    const o = OPENINGS.find((x) => x.id === id);
    if (!o) { setTimeout(() => go('openings'), 0); return {}; }
    const me = o.side === 'white' ? WHITE : BLACK;
    const S = { g: new E.Game(), i: 0, misses: 0, selected: -1, done: false, busy: false };
    view.setAttract(false);
    mount('<div class="hud-top"><button class="backbtn" id="dr-back">' + icon('back') + '<span>' + t('learn.labTitle') + '</span></button>' +
      '<div class="title"><img class="portrait" src="' + face(COACH) + '" alt=""><span>' + esc(o.eco) + ' · ' + esc(I18N.text(o.name)) + '</span></div><span class="spacer"></span>' +
      fsBtn() + '<button class="round" id="dr-set" aria-label="' + t('settings.title') + '" title="' + t('settings.title') + '">' + icon('gear') + '</button></div>' +
      '<aside class="lesson glass"><header>' + faceImg(COACH) + '<div><div class="eyebrow">' + t(o.side === 'white' ? 'learn.dr.white' : 'learn.dr.black') + '</div><h3>' + esc(o.name) + '</h3></div></header><div class="content">' +
      '<p class="say">' + esc(o.summary) + '</p><ul class="ideas">' + o.ideas.map((idea) => '<li>' + esc(idea) + '</li>').join('') + '</ul><div class="drill-moves" id="dr-moves"></div><div id="dr-fb"></div></div>' +
      '<footer><button class="btn" id="dr-hint">' + icon('hint') + ' ' + t('play.btn.hint') + '</button><button class="btn" id="dr-reset">' + icon('refresh') + ' ' + t('learn.dr.restart') + '</button><div class="grow"></div><button class="btn primary" id="dr-play" hidden>' + icon('play') + ' ' + t('learn.rv.fromHere') + '</button></footer></aside>');
    // a move still on its way from a drill that was restarted or left must not land on the new one
    const box = $('dr-moves'), live = () => state.screen === 'drill' && $('dr-moves') === box;
    $('dr-back').onclick = () => { AU.play('tap'); goBack(() => go('openings', o.side)); };
    $('dr-set').onclick = () => settingsModal();
    const fb = (kind, t) => { $('dr-fb').innerHTML = t ? newWords(null, t) + '<div class="feedback ' + kind + '">' + esc(t) + '</div>' : ''; gloss($('dr-fb').querySelector('.feedback')); };
    const san = (k) => { const g = new E.Game(); for (let j = 0; j < k; j++) g.playText(o.moves[j]); return g.sans[k - 1]; };
    function moveList() {
      let h = '';
      S.g.sans.forEach((x, k) => { if (k % 2 === 0) h += '<span class="n">' + (k / 2 + 1) + '.</span>'; h += '<span class="m' + (k === S.g.sans.length - 1 ? ' last' : '') + '">' + esc(x) + '</span>'; });
      $('dr-moves').innerHTML = h || '<span class="n">' + t('learn.dr.yourMove') + '</span>';
    }
    function show(info) {
      view.setBoard(piecesOf(S.g.pos), null);
      view.setHighlights(info ? { lastFrom: info.from, lastTo: info.to } : {});
      moveList();
    }
    function advance() {
      if (S.i >= o.moves.length) return finish();
      if (S.g.pos.side === me) return;
      S.busy = true;
      setTimeout(() => {
        if (!live()) return;
        const info = S.g.playText(o.moves[S.i]);
        const note = o.notes[S.i];
        S.i++;
        quickMove(info, () => { if (!live()) return; S.busy = false; show(info); AU.play(info.captured ? 'capture' : 'move', info); if (note) fb('hint', t('learn.dr.theyPlay', { san: info.san, note })); advance(); });
      }, 450);
    }
    function finish() {
      if (S.done) return;
      S.done = true;
      const res = PG.openingFinished(state.progress, o.id, S.misses === 0);
      save();
      const rec = state.progress.openings[o.id];
      fb('ok', (S.misses ? t(S.misses > 1 ? 'learn.dr.slips' : 'learn.dr.slip', { n: S.misses }) : t('learn.dr.clean')) + (rec.mastered ? (res.mastered ? ' ' + t('learn.dr.mastered') : '') : ' ' + t('learn.dr.runs', { n: rec.clean })));
      AU.play('correct');
      if (res.mastered) view.celebrate('win', -1, null, -1);
      $('dr-play').hidden = false;
      celebrate(res);
    }
    function tryMove(from, to, promo) {
      if (S.done || S.busy) return false;
      const m = S.g.find(from, to, promo || 0);
      if (m === null) return false;
      const want = o.moves[S.i];
      if (E.uci(m) !== want) {
        S.misses++;
        AU.play('wrong');
        fb('bad', t('learn.dr.inLine', { san: san(S.i + 1) }) + (o.notes[S.i] ? ' ' + I18N.text(o.notes[S.i]) : ''));
        view.setArrows([{ from: sqIndex(want.slice(0, 2)), to: sqIndex(want.slice(2, 4)), color: '#2fd8ff' }]);
        show(null);
        return true;
      }
      view.setArrows([]);
      const info = S.g.play(m);
      S.i++;
      AU.play(info.captured ? 'capture' : info.rook ? 'castle' : 'move');
      if (o.notes[S.i - 1]) fb('ok', info.san + ': ' + I18N.text(o.notes[S.i - 1])); else fb('ok', info.san + '. ' + t('learn.ls.wellPlayed'));
      quickMove(info, () => { if (!live()) return; show(info); advance(); });
      return true;
    }
    setHooks({
      onSquare(sq) {
        if (S.done || S.busy || S.g.pos.side !== me) return;
        const g = S.g;
        if (S.selected >= 0 && g.targets(S.selected).includes(sq)) { const f = S.selected; S.selected = -1; tryMove(f, sq); return; }
        const p = E.pieceAt(g.pos, sq);
        if (p && Math.sign(p) === me) { S.selected = sq; AU.play('select'); const t = g.targets(sq); view.setHighlights(Object.assign({ selected: sq }, splitTargets(g.pos, t))); }
      },
      canDrag: (sq) => !S.done && !S.busy && S.g.pos.side === me && E.pieceAt(S.g.pos, sq) && Math.sign(E.pieceAt(S.g.pos, sq)) === me,
      onDrop(from, to) { return S.g.targets(from).includes(to) ? tryMove(from, to) : false; },
    });
    $('dr-hint').onclick = () => {
      if (S.done || S.g.pos.side !== me) return;
      S.misses++;
      const want = o.moves[S.i];
      view.setArrows([{ from: sqIndex(want.slice(0, 2)), to: sqIndex(want.slice(2, 4)), color: '#2fd8ff' }]);
      fb('hint', t('learn.dr.play', { san: san(S.i + 1) }) + (o.notes[S.i] ? ' ' + I18N.text(o.notes[S.i]) : ''));
      AU.play('coach');
    };
    $('dr-reset').onclick = () => { AU.play('tap'); go('drill', id); };
    $('dr-play').onclick = () => {
      const lv = PG.personalLevel(state.progress, state.progress.premium ? 7 : 3);
      startGame({ mode: 'ai', color: o.side, level: lv, tc: 'none', fen: S.g.pos.fen(), study: true });
    };
    view.setView(o.side, state.settings.view === 'top' ? 'top' : 'player');
    show(null);
    fb('', '');
    advance();
    return { leave() { S.gone = true; clearTimeout(S.timer); view.setArrows([]); } };
  };

  // ---------------------------------------------------------------- puzzles
  // The words around a puzzle, chosen by what it asks (PG.puzzleCopy has the rules; tests check them).
  // At step k of a checkmate in N, n moves are left; the first hint says whether the move to find is
  // a check or a quiet move that takes the king's squares away.
  function puzzleCopy(pz, step, want, pos) {
    let gives = null;
    if (want && pos) { const g = new E.Game(pos.fen()); const m = g.pos.parseMove(want, g.legal); if (m !== null && m !== undefined) { g.play(m); gives = g.pos.inCheck(); } }
    return PG.puzzleCopy(pz, step, gives);
  }
  // A broken streak: the count cracks and falls, with how long it was and the best kept.
  function streakBroken(lost, best) {
    const el = $('pz-streak'); if (el) { el.classList.remove('bump'); el.classList.add('broke'); setTimeout(() => el.classList.remove('broke'), 1400); }
    const st = state.progress.stats.puzzles; if (el) el.innerHTML = icon('flame') + ' <span class="full">' + t('learn.pz.streak', { n: '<b>0</b>' }) + '</span><b class="short">0</b><span class="faint">' + t('learn.pz.best', { n: st.bestStreak || 0 }) + '</span>';
    if (lost < 2) return;   // a streak of one is not worth a moment
    AU.play('streakBreak');
    const o = document.createElement('div');
    o.className = 'streak-moment break'; o.setAttribute('role', 'status');
    o.innerHTML = '<div class="sm-card glass"><span class="sm-n"><b>' + lost + '</b><i class="crack"></i></span><b class="sm-t">' + esc(t('learn.pz.streakLost', { n: lost })) + '</b><small>' + esc(lost >= best ? t('learn.pz.streakWasBest') : t('learn.pz.best', { n: best })) + '</small></div>';
    document.body.appendChild(o);
    setTimeout(() => o.classList.add('out'), 2300); setTimeout(() => o.remove(), 2900);
  }
  // 10, 25, 50 and 100 in a row: each bigger than the last.
  function streakMilestone(n) {
    const tier = Math.max(0, PG.STREAK_MILESTONES.indexOf(n));
    setTimeout(() => AU.play('streakMilestone', { n }), 500);
    if (tier >= 2) view.celebrate('win', -1, null, -1);
    const o = document.createElement('div');
    o.className = 'streak-moment ms tier-' + tier; o.setAttribute('role', 'status');
    o.innerHTML = '<div class="sm-rays"></div><div class="sm-card glass"><span class="sm-n">' + icon('flame') + '<b>' + n + '</b></span><b class="sm-t">' + esc(t('learn.pz.streakMs', { n })) + '</b><small>' + esc(t('learn.pz.streakMs' + n)) + '</small></div>' +
      (tier >= 1 ? '<div class="sm-sparks">' + Array.from({ length: 10 + tier * 8 }, (_, i) => '<i style="--a:' + Math.round(i * 360 / (10 + tier * 8)) + 'deg;--d:' + (0.2 + (i % 5) * 0.12).toFixed(2) + 's"></i>').join('') + '</div>' : '');
    document.body.appendChild(o);
    o.onclick = () => o.classList.add('out');
    setTimeout(() => o.classList.add('out'), 2800 + tier * 700); setTimeout(() => o.remove(), 3500 + tier * 700);
  }
  // The puzzle player. arg: { list, title, intro, journey, daily, rated, theme }. A journey
  // trial asks for every puzzle in its list to be solved, with hints but no solutions.
  SCREENS.puzzle = function (arg) {
    arg = arg || {};
    const P = state.progress;
    const j = arg.journey || null, era = j && eraById(j.era);
    const guide = era ? eraCoach(era) : COACH;
    view.setAttract(false);
    if (era) setLook(eraLook(era.id));
    const S = { cur: null, step: 0, pos: null, failed: false, solved: false, selected: -1, idx: -1 };
    if (window.__SHOT) window.__pz = S;   // tooling reads the puzzle on the board
    const list = arg.list || null;
    // A numbered set (Checkmate in N, or one theme): its puzzles in order of difficulty, played
    // one after another. Next always moves on: a puzzle missed comes back after the rest.
    const SET = arg.mate ? { order: mateSet(arg.mate), solved: () => ((P.mates || {})[arg.mate] || { solved: [] }).solved }
      : arg.theme ? { order: themePuzzles(arg.theme).sort((a, b) => a.rating - b.rating), solved: () => P.stats.puzzles.done || [] } : null;
    const pickNext = () => {
      if (list) return list[++S.idx] || null;
      if (SET) {
        const id = PG.nextInSet(SET.order.map((p) => p.id), SET.solved(), S.cur && S.cur.id);
        return SET.order.find((p) => p.id === id) || null;
      }
      let pool = PUZZLES.filter((p) => !arg.theme || (arg.theme === 'mate' ? p.themes.some((t) => t.startsWith('mateIn')) : p.themes.includes(arg.theme)));
      const unseen = pool.filter((p) => !P.stats.puzzles.seen.includes(p.id));
      if (unseen.length) pool = unseen;
      if (!pool.length) return null;
      const r = P.stats.puzzles.rating;
      pool.sort((a, b) => Math.abs(a.rating - r) - Math.abs(b.rating - r));
      return pool[Math.floor(Math.random() * Math.min(5, pool.length))];
    };
    mount('<div class="hud-top"><button class="backbtn" id="pz-back">' + icon('back') + '<span>' + esc(era ? eraName(era) : t('learn.sub.puzzles')) + '</span></button>' +
      '<div class="title"><img class="portrait" src="' + face(guide) + '" alt=""><span>' + esc(arg.title || t('learn.sub.puzzles')) + '</span></div><span class="spacer"></span>' +
      '<div class="pill glass pz-streak" id="pz-streak"></div><div class="pill glass" id="pz-rating"></div>' + fsBtn() + '<button class="round" id="pz-set" aria-label="' + t('settings.title') + '" title="' + t('settings.title') + '">' + icon('gear') + '</button></div>' +
      '<aside class="lesson glass"><header>' + faceImg(guide) + '<div><div class="eyebrow" id="pz-eyebrow">' + t('learn.pz.puzzle') + '</div><h3 id="pz-title">' + t('learn.pz.find') + '</h3>' + (SET ? '<div class="pz-prog" id="pz-prog"><span class="bar"><i></i></span><small></small></div>' : '') + '</div></header><div class="content" id="pz-content"></div>' +
      '<footer><div class="dots" id="pz-dots"></div><button class="btn" id="pz-hint">' + icon('hint') + ' ' + t('play.btn.hint') + '</button>' + (j ? '' : '<button class="btn" id="pz-sol">' + icon('eye') + ' ' + t('learn.pz.solution') + '</button>') +
      '<div class="grow"></div><button class="btn primary" id="pz-next" hidden>' + t('learn.pz.next') + '</button></footer></aside>');
    $('pz-back').onclick = () => { AU.play('tap'); goBack(() => { if (era) go('era', era.id); else go('puzzles'); }); };
    $('pz-set').onclick = () => settingsModal();
    const ratingPill = (delta) => { $('pz-rating').innerHTML = icon('star') + ' ' + t('play.rating', { n: '<b>' + I18N.num(P.stats.puzzles.rating) + '</b>' }) + (delta ? ' <span class="' + (delta > 0 ? 'up' : 'down') + '">' + (delta > 0 ? '+' : '') + delta + '</span>' : ''); };
    ratingPill();
    // The solve streak: now and best, beside the rating.
    const streakPill = (bump) => {
      const st = P.stats.puzzles, el = $('pz-streak');
      if (!el) return;
      el.innerHTML = icon('flame') + ' <span class="full">' + t('learn.pz.streak', { n: '<b>' + (st.streak || 0) + '</b>' }) + '</span><b class="short">' + (st.streak || 0) + '</b><span class="faint">' + t('learn.pz.best', { n: st.bestStreak || 0 }) + '</span>';
      el.classList.toggle('hot', (st.streak || 0) >= 3);
      if (bump) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
    };
    streakPill();
    // Where the player is in a numbered set: "Puzzle 24 of 100" in the eyebrow, and how many are solved.
    const setProgress = () => {
      if (!SET || !$('pz-prog')) return;
      const all = SET.order, done = new Set(SET.solved()), n = all.filter((p) => done.has(p.id)).length;
      $('pz-prog').querySelector('i').style.width = Math.round(n / Math.max(1, all.length) * 100) + '%';
      $('pz-prog').querySelector('small').textContent = t('learn.mateDone', { n, of: all.length });
    };
    // Still today's daily puzzle: opened today, and the one today picks (a Daily card left open
    // over midnight still holds yesterday's, which must not count as today's).
    const isDaily = () => !!arg.daily && S.day === PG.today() && !!S.cur && (dailyPuzzle() || {}).id === S.cur.id;
    const dots = () => { if (list && list.length > 1) $('pz-dots').innerHTML = list.map((_, k) => '<i class="' + (k < S.idx || (k === S.idx && S.solved) ? 'ok' : k === S.idx ? 'on' : '') + '"></i>').join(''); };
    // The eyebrow ("Puzzle 24 of 100 · Rated 1200") and the task, written again when the language changes.
    function heads() {
      const pz = S.cur; if (!pz) return;
      const num = list && list.length > 1 ? t('learn.pz.nOf', { n: S.idx + 1, of: list.length }) : SET ? t('learn.pz.nOf', { n: SET.order.indexOf(pz) + 1, of: SET.order.length }) : '';
      $('pz-eyebrow').textContent = S.unrated ? t('learn.dailyPuzzle') + ' · ' + t('learn.pz.unrated') : (num ? num + ' · ' : arg.daily ? t('learn.dailyPuzzle') + ' · ' : '') + t('learn.pz.rated', { n: pz.rating });
      // Every text follows what the puzzle asks: a checkmate puzzle says so wherever it is opened.
      const copy = puzzleCopy(pz, 0);
      $('pz-title').textContent = t(-E.positionFrom(pz.fen, []).side === WHITE ? copy.white : copy.black, copy.vars);
    }
    function load() {
      const pz = pickNext();
      if (!pz) { $('pz-content').innerHTML = '<p class="say">' + t('learn.pz.noMore') + '</p>'; $('pz-next').hidden = true; return; }
      S.cur = pz; S.step = 0; S.off = false; S.failed = false; S.solved = false; S.selected = -1; S.hints = 0;
      S.day = PG.today();   // a daily puzzle finished after midnight is yesterday's: it no longer counts as the daily
      S.busy = true;   // no moves until the opponent's set-up move has landed (S.pos is still the position before it)
      const pre = E.positionFrom(pz.fen, []);
      S.pos = pre;
      const solverSide = -pre.side;
      view.setBoard(piecesOf(pre), null);
      view.setHighlights({}); view.setArrows([]);
      view.setView(solverSide === WHITE ? 'white' : 'black', state.settings.view === 'top' ? 'top' : 'player');
      const copy = puzzleCopy(pz, 0);
      // Today's daily puzzle, opened again: its result stands and this is a replay that counts for nothing.
      const dd = P.daily;
      S.unrated = !!(arg.daily && dd.date === PG.today() && dd.id === pz.id && dd.result);
      const replay = S.unrated ? '<div class="feedback hint pz-replay"><b>' + t('learn.pz.unrated') + '</b> ' +
        esc(t(dd.result === 'solved' ? 'learn.pz.dailySolved' : 'learn.pz.dailyMissed', { delta: (dd.delta > 0 ? '+' : '') + (dd.delta || 0) })) + '</div>' : '';
      heads();
      $('pz-content').innerHTML = replay + '<p class="say">' + esc(arg.intro && S.idx <= 0 ? arg.intro : t(copy.intro, copy.vars)) + '</p><div id="pz-fb" role="status" aria-live="polite"></div>' +
        keyBox('pz-key', moveHint(pre)) +
        (S.unrated || j ? '' : '<details class="pz-rules"><summary>' + icon('hint') + ' ' + t('learn.pz.rulesQ') + '</summary><p>' + esc(t('learn.pz.rulesClean')) + '</p><p>' + esc(t('learn.pz.rulesHint')) + '</p><p>' + esc(t('learn.pz.rulesMiss')) + '</p></details>');
      S.key = wireKeyBox('pz-key', { pos: () => S.pos, ready: () => !!S.pos && !S.solved && !S.busy, move: (f, to, pr) => { if (!tryMove(f, to, pr || 0) && f >= 0) AU.play('illegal'); } });
      if (arg.intro && S.idx <= 0 && state.settings.narration) AU.say(arg.intro);
      $('pz-next').hidden = true; $('pz-next').parentElement.hidden = false;
      for (const b of [$('pz-hint'), $('pz-sol')]) if (b) { b.disabled = false; b.hidden = false; }
      S.missed = false;
      dots(); setProgress();
      // Animate the opponent's move that sets up the puzzle.
      setTimeout(() => {
        if (S.gone || state.screen !== 'puzzle' || S.cur !== pz) return;
        const g = new E.Game(pz.fen);
        const info = g.playText(pz.moves[0]);
        quickMove(info, () => { if (S.gone || S.cur !== pz) return; S.pos = g.pos; S.busy = false; if (S.key) S.key.turn(g.pos); view.setBoard(piecesOf(g.pos), null); view.setHighlights({ lastFrom: info.from, lastTo: info.to, check: g.pos.inCheck() ? kingSquare(g.pos, g.pos.side) : -1 }); AU.play(info.captured ? 'capture' : 'move', info); if (S.idx <= 0) guideSay(mateOf(pz) === 1 ? 'puzzle.mate' : mateOf(pz) ? 'puzzle.mateN' : 'puzzle.start', { delay: 400 }); guideIdle('puzzle.idle', 35000); });
      }, 600);
    }
    function fb(kind, t) { const el = $('pz-fb'); if (el) { el.innerHTML = newWords(null, t) + '<div class="feedback ' + kind + '">' + esc(t) + '</div>'; gloss(el.querySelector('.feedback')); } }
    function finish(solved) {
      if (S.solved) return;
      S.solved = true;
      guideIdle(null);
      const res = PG.puzzleFinished(P, S.cur, solved && !S.failed, { daily: isDaily(), hinted: S.hints > 0 && !S.missed, unrated: S.unrated });
      save();
      if (!solved || S.failed) for (const t of S.cur.themes) noteMotif(t.startsWith('mateIn') ? 'mate' : t);
      ratingPill(res.ratingDelta);
      // Hint and Solution have nothing left to do: they make way for Next.
      for (const b of [$('pz-hint'), $('pz-sol')]) if (b) { b.disabled = true; b.hidden = true; }
      // a streak milestone has the stage first; the achievement and any level-up follow it
      const ms = res.streak && res.streak.milestone;
      if (ms) setTimeout(() => { if (state.screen === 'puzzle') celebrate(res); }, 3000 + PG.STREAK_MILESTONES.indexOf(ms) * 700); else celebrate(res);
      if (solved && !S.failed) { AU.play('correct'); view.celebrate('win', -1, null, -1); }
      if (res.streak && res.streak.n) { streakPill(true); setTimeout(() => AU.play('streakUp', { n: res.streak.n }), 380); if (ms) streakMilestone(ms); }
      else if (res.streak && res.streak.lost) streakBroken(res.streak.lost, res.streak.best);
      else streakPill();
      dots(); setProgress();
      const last = list && S.idx >= list.length - 1;
      // Why the rating moved down (a wrong move, a hint or the solution), and for a daily, when the next one comes.
      const notes = [res.ratingDelta < 0 ? t('learn.pz.ratingDown', { n: -res.ratingDelta, to: P.stats.puzzles.rating }) : '', arg.daily ? t('learn.pz.tomorrow') : ''].filter(Boolean);
      $('pz-content').insertAdjacentHTML('beforeend', '<div class="themes">' + S.cur.themes.filter((th, k, a) => a.indexOf(th) === k).map((th) => '<span class="pill">' + esc(themeName(th)) + '</span>').join('') + '</div>' + (notes.length ? '<p class="say pz-notes">' + notes.map(esc).join(' ') + '</p>' : ''));
      if (j && last) {
        fb('ok', t('learn.pz.trial', { name: guide.name }));
        $('pz-next').textContent = t('learn.dj.backTo', { era: eraName(era) });
        $('pz-next').hidden = false;
        $('pz-next').onclick = () => { AU.play('tap'); go('era', era.id); };
        stageDone(j);
        return;
      }
      $('pz-next').textContent = t('learn.pz.next');
      $('pz-next').hidden = !!arg.daily || (list && last);
      // With nothing left in the footer (a daily puzzle), it folds away and the words get its room.
      $('pz-next').parentElement.hidden = $('pz-next').hidden && !$('pz-dots').children.length;
      { const c = $('pz-content'); if (c.scrollHeight > c.clientHeight) c.scrollTo({ top: c.scrollHeight, behavior: 'smooth' }); }
      if (solved && !$('pz-next').hidden) guideSay('puzzle.solved', { delay: 1800 });
    }
    function tryMove(from, to, promo) {
      const g = new E.Game(S.pos.fen());
      const m = g.find(from, to, promo || 0);
      if (m === null) return false;
      const want = wantMove();
      // (named tg, not t: t is the translator, and shadowing it froze the puzzle after any move)
      const tg = new E.Game(S.pos.fen()); tg.play(m);
      const mn = mateOf(S.cur), left = mn - S.step;
      let ok = E.uci(m) === want || (tg.outcome && tg.outcome.reason === 'checkmate');
      // Another move that also wins clearly (stored under `also` by tools/accept-puzzle-moves.js) solves the puzzle too.
      const also = !ok && !S.off && S.cur.also && (S.cur.also[S.step * 2 + 1] || []).includes(E.uci(m));
      let wantSan = '';
      if (also) { ok = true; const g0 = new E.Game(S.pos.fen()), m0 = g0.pos.parseMove(want, g0.legal); wantSan = m0 === null ? want : g0.pos.san(m0, g0.legal); }
      if (!ok && mn && left > 1 && MS.defends(tg.pos, left - 1, 4e5) === true) { ok = true; S.off = true; }
      if (!ok) {
        // The wrong move is played on the board for a moment, then taken back, so the player sees it was a real move.
        S.failed = true; S.busy = true; AU.play('wrong'); if (guideFresh('puzzle.wrong')) guideSay('puzzle.wrong', { delay: 300 }); else AU.event('puzzle.wrong'); guideIdle('puzzle.idle', 35000);
        fb('bad', t(puzzleCopy(S.cur, S.step).wrong));
        // One wrong move ends the solve streak there and then.
        if (!S.missed && !S.unrated) { S.missed = true; const br = PG.puzzleMiss(P); save(); if (br.lost) streakBroken(br.lost, br.best); }
        const cur = S.cur;
        view.setBoard(piecesOf(tg.pos), null); view.setHighlights({ spots: [{ sq: to, color: '#ff4a40', pulse: false }] });
        setTimeout(() => { if (S.gone || state.screen !== 'puzzle' || S.cur !== cur) return; S.busy = false; view.setBoard(piecesOf(S.pos), null); view.setHighlights({}); }, 900);
        return true;
      }
      const info = g.play(m);
      AU.play(info.captured ? 'capture' : info.check ? 'check' : 'move', info);
      S.busy = true;   // until the reply has landed
      const cur = S.cur;
      quickMove(info, () => {
        if (S.gone || S.cur !== cur) return;   // left (or another puzzle screen opened) while the move landed
        S.pos = g.pos; view.setBoard(piecesOf(g.pos), null); view.setHighlights({ lastFrom: info.from, lastTo: info.to });
        // A mate puzzle is solved only on the board's checkmate: if its stored line runs out first,
        // the prover keeps defending (S.off) instead of calling it solved with no mate.
        if (also) { fb('ok', t('learn.tr.alsoGood') + ' ' + t('learn.tr.itWas', { san: wantSan })); AU.event(S.failed ? 'puzzle.solved' : 'puzzle.great'); finish(true); return; }
        const lineDone = S.step * 2 + 2 >= S.cur.moves.length;
        if (lineDone && mn && !(tg.outcome && tg.outcome.reason === 'checkmate')) S.off = true;
        else if (lineDone || (tg.outcome && tg.outcome.reason === 'checkmate')) { const cp = puzzleCopy(S.cur, S.step); fb('ok', t(S.failed ? cp.solvedMiss : cp.solved)); AU.event(S.failed ? 'puzzle.solved' : 'puzzle.great'); finish(true); return; }
        const reply = g.playText(S.off ? (MS.longestDefence(g.pos, left - 1, 4e5) || {}).move : S.cur.moves[S.step * 2 + 2]);
        if (!reply) { finish(true); return; }
        S.step++; $('pz-hint').disabled = false;   // a new move to find: its hint is new too
        { const cp = puzzleCopy(S.cur, S.step); fb('ok', t(cp.keep, cp.vars)); }
        setTimeout(() => { if (!S.gone && S.cur === cur) quickMove(reply, () => { if (S.gone || S.cur !== cur) return; S.pos = g.pos; S.busy = false; if (S.key) S.key.turn(g.pos); view.setBoard(piecesOf(g.pos), null); view.setHighlights({ lastFrom: reply.from, lastTo: reply.to }); AU.play(reply.captured ? 'capture' : 'move'); }); }, 380);
      });
      return true;
    }
    setHooks({
      onSquare(sq) {
        if (!S.pos || S.solved || S.busy) return;
        const g = new E.Game(S.pos.fen());
        if (S.selected >= 0 && g.targets(S.selected).includes(sq)) { const f = S.selected; S.selected = -1; if (g.needsPromotion(f, sq)) choosePromotion(S.pos.side, (k) => k && tryMove(f, sq, k)); else tryMove(f, sq); return; }
        const p = E.pieceAt(S.pos, sq);
        if (p && Math.sign(p) === S.pos.side) { S.selected = sq; AU.play('select'); const t = g.targets(sq); view.setHighlights(Object.assign({ selected: sq, marks: hillMarks(S.pos.fen()) }, splitTargets(S.pos, t))); }
      },
      canDrag: (sq) => S.pos && !S.solved && !S.busy && E.pieceAt(S.pos, sq) && Math.sign(E.pieceAt(S.pos, sq)) === S.pos.side,
      onDrop(from, to) {
        if (!S.pos || S.solved || S.busy) return false;
        const g = new E.Game(S.pos.fen());
        if (!g.targets(from).includes(to)) return false;
        if (g.needsPromotion(from, to)) { choosePromotion(S.pos.side, (k) => { if (k) tryMove(from, to, k); else view.setBoard(piecesOf(S.pos), null); }); return true; }
        return tryMove(from, to);
      },
    });
    // The move to find now: the stored line's, or after a different mating move, the prover's.
    function wantMove() {
      if (!S.off) return S.cur.moves[S.step * 2 + 1];
      const ms = MS.matingMoves(S.pos, Math.max(1, mateOf(S.cur) - S.step), 4e5);
      return (ms && ms[0]) || S.cur.moves[S.step * 2 + 1];
    }
    $('pz-hint').onclick = () => {
      if (!S.cur || S.solved || S.busy) return;
      S.failed = true; S.hints++;
      guideIdle(null);
      const u = wantMove();
      if (S.hints === 1) fb('hint', t(puzzleCopy(S.cur, S.step, u, S.pos).hint));
      else if (S.hints === 2 || !j) { view.setHighlights({ selected: sqIndex(u.slice(0, 2)) }); fb('hint', t('learn.pzh.piece', { sq: u.slice(0, 2) })); if (!j) $('pz-hint').disabled = true; }   // the last hint here: Solution shows the rest
      else { view.setArrows([{ from: sqIndex(u.slice(0, 2)), to: sqIndex(u.slice(2, 4)), color: '#2fd8ff' }]); fb('hint', t('learn.pzh.arrow')); }
      AU.play('coach');
    };
    // Showing the answer counts as a miss: it lowers the puzzle rating, ends the solve streak and ends a
    // daily puzzle. When any of that is at stake, the player is told exactly what first and asked.
    if ($('pz-sol')) $('pz-sol').onclick = () => {
      if (!S.cur || S.solved || S.busy) return;
      // An unrated replay puts nothing at stake; a streak a wrong move already ended has nothing left to lose.
      const st = P.stats.puzzles, to = PG.puzzleRating(P, S.cur, false), down = S.unrated ? 0 : st.rating - to;
      const streak = S.unrated || S.missed ? 0 : st.streak || 0, daily = !S.unrated && isDaily();
      if (!down && !streak && !daily) { showSolution(); return; }
      const m = modal('<h2>' + esc(t('learn.pz.solAsk')) + '</h2><p class="sub">' +
        [down ? t('learn.pz.solCost', { n: down, from: st.rating, to }) : '', streak ? t('learn.pz.solStreak', { n: streak }) : '', daily ? t('learn.pz.solDaily') : ''].filter(Boolean).map(esc).join(' ') +
        '</p><div class="row"><button class="btn" data-sol-show>' + icon('eye') + ' ' + esc(t('learn.pz.showIt')) + '</button><button class="btn primary" data-close autofocus>' + esc(t('learn.pz.keepTrying')) + '</button></div>', { cls: 'narrow' });
      m.querySelector('[data-sol-show]').onclick = () => { m.close(); showSolution(); };
    };
    function showSolution() {
      if (!S.cur || S.solved || S.busy) return;
      S.failed = true;
      if (!S.missed && !S.unrated) { S.missed = true; const br = PG.puzzleMiss(P); if (br.lost) streakBroken(br.lost, br.best); }
      const u = wantMove();
      view.setArrows([{ from: sqIndex(u.slice(0, 2)), to: sqIndex(u.slice(2, 4)), color: '#2fd8ff' }]);
      const g = new E.Game(S.pos.fen()); const m = g.pos.parseMove(u, g.legal);
      fb('hint', t('learn.pz.theSolution', { san: g.pos.san(m, g.legal) }) + ' ' + (C.describe(C.facts(g.pos, m), true) || ''));
      finish(false);
    }
    $('pz-next').onclick = () => { AU.play('tap'); load(); };
    load();
    // Leaving after a wrong move or a hint, before the puzzle is over, counts it as missed (as the
    // rules say): otherwise the rating never moves, and the daily puzzle could simply be opened again.
    return { refresh() { heads(); streakPill(); ratingPill(); setProgress(); if (S.key && S.pos && !S.busy && !S.solved) S.key.turn(S.pos); }, leave() {
      S.gone = true;   // this screen's timers and landing moves stop here
      if (!S.cur || S.solved || !S.failed || S.unrated) return;
      S.solved = true;
      PG.puzzleFinished(P, S.cur, false, { daily: isDaily(), hinted: S.hints > 0 && !S.missed });
      for (const th of S.cur.themes) noteMotif(th.startsWith('mateIn') ? 'mate' : th);
      save();
    } };
  };

  // ---------------------------------------------------------------- mini-games
  // Six short games on the table, each training one skill (minigames.js has their rules). They pay
  // coins (PG.COINS.mini), up to a daily cap from each game, keep a best and
  // a best for today, and never change a rating. The how-to card opens by itself the first time.
  const MINI = ChacklateMinis(E, { puzzles: PUZZLES, lessons: LESSONS.lessons, eras: CAMPAIGN.eras });
  const miniUnit = () => t('common.coins');
  const MINI_PAY = PG.COINS.mini;
  const miniArt = (g) => ART.miniUri(g.art, { from: g.colors[0], to: g.colors[1] });
  const miniLevel = (g) => { const l = (state.settings.miniLevels || {})[g.id]; return g.levels.some((x) => x[0] === l) ? l : g.levels.length ? g.levels[0][0] : ''; };
  // The games' own words (title, blurb, how-to, levels) live in minigames.js in English.
  const mg = (g, f) => tx('content.mini.' + g.id + '.' + f, g[f]);
  const mgLevel = (g, v, n) => tx('content.mini.' + g.id + '.lv.' + v, n);
  const howToList = (g) => '<ol class="mini-howto">' + g.howTo.map((s, i) => '<li>' + esc(tx('content.mini.' + g.id + '.how' + i, s)) + '</li>').join('') + '</ol>';
  SCREENS.minis = function () {
    idleBoard();
    const P = state.progress, R = { perRound: MINI_PAY.amount, capPerDay: MINI_PAY.cap };
    const today = MINI.GAMES.map((g) => PG.miniToday(P, g.id));
    const earned = today.reduce((a, tq) => a + tq.earned, 0), plays = Object.values(P.mini.plays).reduce((a, n) => a + n, 0);
    const cell = (ic, k, v) => '<div class="mini-cell"><span class="sg">' + icon(ic) + '</span><span><small>' + esc(k) + '</small><b>' + v + '</b></span></div>';
    mount('<div class="page"><div class="page-in">' +
      pageHead(t('minis.hub.title'), t('minis.hub.head'), t('minis.hub.sub', { coins: esc(miniUnit()) })) +
      '<div class="mini-summary glass">' + cell('coin', t('minis.hub.earned'), earned + ' ' + esc(miniUnit())) + cell('target', t('minis.hub.rounds'), plays) + cell('shield', t('minis.hub.pays'), t('minis.hub.upTo', { n: R.capPerDay })) + '</div>' +
      sec('play', t('minis.hub.games'), t('minis.hub.count', { n: MINI.GAMES.length })) +
      '<div class="lux-row three mini-cards">' + MINI.GAMES.map((g, i) => {
        const best = P.mini.best[g.id], tq = today[i], full = tq.earned >= R.capPerDay;
        return '<button class="lux h mini-card" data-mini="' + g.id + '"><span class="tag pill">' + esc(mg(g, 'skill')) + '</span><div class="art"><img src="' + miniArt(g) + '" alt=""></div><h3>' + esc(mg(g, 'title')) + '</h3><p>' + esc(mg(g, 'blurb')) + '</p>' +
          '<span class="mini-foot"><span>' + icon('clock') + esc(mg(g, 'minutes')) + '</span>' + (best ? '<span>' + icon('trophy') + t('minis.best', { n: best }) + '</span>' : '') + (tq.best !== undefined ? '<span>' + icon('sun') + t('minis.today', { n: tq.best }) + '</span>' : '') +
          '<span class="mini-earn' + (full ? ' full' : '') + '">' + icon('coin') + tq.earned + ' / ' + R.capPerDay + ' ' + esc(miniUnit()) + '</span></span><span class="go">' + icon('arrow') + '</span></button>';
      }).join('') + '</div>' +
      '<p class="muted mini-cap">' + icon('shield') + ' ' + t('minis.hub.cap', { n: R.perRound, coins: esc(miniUnit()), cap: R.capPerDay }) + '</p>' +
      '</div></div>');
    wireLinks();
    document.querySelectorAll('[data-mini]').forEach((b) => { b.onclick = () => { AU.unlock(); AU.play('tap'); miniStart(MINI.game(b.dataset.mini)); }; });
    return {};
  };
  // The start card: the level, the how-to (open the first time) and today's scores.
  function miniStart(g) {
    const P = state.progress, first = !P.mini.seen.includes(g.id), lv = miniLevel(g), tq = PG.miniToday(P, g.id);
    const m = modal('<div class="setup-hero mini-hero"><img class="mini-medal" src="' + miniArt(g) + '" alt=""><div><div class="eyebrow">' + esc(mg(g, 'skill')) + ' · ' + esc(mg(g, 'minutes')) + '</div><h2>' + esc(mg(g, 'title')) + '</h2><p class="sub">' + esc(mg(g, 'blurb')) + '</p></div></div>' +
      '<form id="mn-f">' + (g.levels.length ? '<div class="field"><div class="label">' + t('minis.level') + '</div><div class="seg">' + g.levels.map(([v, n]) => '<label><input type="radio" name="lv" value="' + v + '"' + (v === lv ? ' checked' : '') + '><span>' + esc(mgLevel(g, v, n)) + '</span></label>').join('') + '</div></div>' : '') +
      (first ? '<div class="eyebrow">' + t('minis.howTo') + '</div>' + howToList(g) : '<details class="mini-more"><summary>' + t('minis.howTo') + '</summary>' + howToList(g) + '</details>') +
      '<p class="mini-scores">' + (P.mini.best[g.id] ? icon('trophy') + ' ' + t('minis.bestB', { n: P.mini.best[g.id] }) : t('minis.noScore')) + (tq.best !== undefined ? ' · ' + t('minis.todayB', { n: tq.best }) : '') + '</p>' +
      '<div class="row"><button type="button" class="btn" data-close>' + t('common.notNow') + '</button><button class="btn primary">' + icon('play') + ' ' + t('minis.play') + '</button></div></form>', { x: true, cls: 'mini-sheet' });
    m.querySelector('#mn-f').onsubmit = (e) => {
      e.preventDefault();
      const f = e.target, level = f.lv ? f.lv.value : '';
      state.settings.miniLevels = Object.assign({}, state.settings.miniLevels, { [g.id]: level });
      if (first) P.mini.seen.push(g.id);
      save(); m.close(); AU.unlock(); go('mini', { id: g.id, level });
    };
  }

  // The table for one mini-game. Each game is a small controller with the same hooks:
  // begin, tick(seconds), onSquare, canDrag, onDrop, hint, undo.
  SCREENS.mini = function (arg) {
    const g = MINI.game(arg && arg.id);
    if (!g) { setTimeout(() => go('minis'), 0); return {}; }
    const level = arg && g.levels.some((x) => x[0] === arg.level) ? arg.level : miniLevel(g);   // a level the game has
    view.setAttract(false);
    view.setArrows([]);
    mount('<div class="hud-top"><button class="backbtn" id="mn-back">' + icon('back') + '<span>' + t('minis.hub.title') + '</span></button>' +
      '<div class="title"><img class="portrait" src="' + miniArt(g) + '" alt=""><span>' + esc(mg(g, 'title')) + '</span></div><span class="spacer"></span>' +
      '<div class="pill glass mini-stats" id="mn-stats" aria-live="polite"></div>' +
      '<button class="round" id="mn-help" aria-label="' + t('minis.howTo') + '" title="' + t('minis.howTo') + '">' + icon('scroll') + '</button>' +
      '<button class="round" id="mn-again" aria-label="' + t('minis.again') + '" title="' + t('minis.again') + '">' + icon('refresh') + '</button>' +
      fsBtn() + '<button class="round" id="mn-set" aria-label="' + t('settings.title') + '" title="' + t('settings.title') + '">' + icon('gear') + '</button></div>' +
      '<aside class="lesson glass mini-panel"><header><img src="' + miniArt(g) + '" alt=""><div><div class="eyebrow" id="mn-eyebrow"></div><h3 id="mn-title"></h3></div></header>' +
      '<div class="content"><div id="mn-body"></div><div class="mini-timer" id="mn-timer" hidden><i></i></div><div id="mn-fb"></div></div>' +
      '<footer><span id="mn-tools"></span><div class="grow"></div><button class="btn primary" id="mn-main" hidden></button></footer></aside>');
    const S = { over: false, used: { hints: 0, undos: 0 }, timers: [], gen: 0 };
    const live = (gen) => state.screen === 'mini' && current === ctl && S.gen === gen;
    const H = {
      eyebrow(tq) { $('mn-eyebrow').textContent = tq; },
      title(tq) { $('mn-title').textContent = tq; },
      body(html) { $('mn-body').innerHTML = html; },
      stats(list) { $('mn-stats').innerHTML = list.map(([k, v]) => '<span><small>' + esc(k) + '</small> <b>' + v + '</b></span>').join(''); },
      fb(kind, text) { $('mn-fb').innerHTML = text ? '<div class="feedback ' + kind + '">' + esc(text) + '</div>' : ''; },
      // left: the share of the time still to go (0 to 1), or null to hide the bar
      timer(left) { const el = $('mn-timer'); el.hidden = left === null; if (left !== null) { el.firstChild.style.width = (Math.max(0, left) * 100).toFixed(1) + '%'; el.classList.toggle('low', left < 0.25); } },
      tools(list) {
        $('mn-tools').innerHTML = list.map(([id, ic, label]) => '<button class="btn small" id="mn-t-' + id + '">' + icon(ic) + ' ' + esc(label) + '</button>').join(' ');
        list.forEach(([id, , , fn]) => { $('mn-t-' + id).onclick = () => { if (!S.over) { AU.play('tap'); fn(); } }; });
      },
      main(label, fn) { const b = $('mn-main'); b.hidden = !label; if (label) { b.textContent = label; b.onclick = () => { AU.play('tap'); fn(); }; } },
      later(fn, ms) { const gen = S.gen, id = setTimeout(() => { if (live(gen)) fn(); }, ms); S.timers.push(id); },
      // a piece sliding on the table; a round restarted or left meanwhile never hears back
      move(info, done) { const gen = S.gen; quickMove(info, () => { if (live(gen)) done(); }); },
      side(side) { view.setView(side, state.settings.view === 'top' ? 'top' : 'player'); },
      finish: (score, o) => miniDone(g, level, score, o || {}, S, live),
    };
    let game = null;
    const begin = () => {
      S.timers.forEach(clearTimeout); S.timers = []; S.gen++;
      S.over = false; S.used = { hints: 0, undos: 0 };
      H.fb('', ''); H.timer(null); H.main(null); H.tools([]);
      view.setArrows([]); view.setHighlights({});
      game = MINI_PLAY[g.id](H, level, S, Math.floor(Math.random() * 1e9));
      setHooks({
        onSquare: (sq) => { if (!S.over && game.onSquare) game.onSquare(sq); },
        canDrag: (sq) => !S.over && !!game.canDrag && game.canDrag(sq),
        onDrop: (f, tq) => !S.over && !!game.onDrop && game.onDrop(f, tq),
      });
      applyInsets();
    };
    const help = () => { const m = modal('<div class="eyebrow">' + t('minis.howTo') + '</div><h2>' + esc(mg(g, 'title')) + '</h2>' + howToList(g) + '<div class="row"><button class="btn primary" data-close>' + icon('play') + ' ' + t('minis.play') + '</button></div>', { cls: 'mini-sheet' }); return m; };
    $('mn-back').onclick = () => { AU.play('tap'); goBack(() => go('minis')); };
    $('mn-help').onclick = () => { AU.play('tap'); help(); };
    $('mn-again').onclick = () => { AU.play('tap'); begin(); };
    $('mn-set').onclick = () => settingsModal();
    // time only runs while nothing covers the board
    let last = performance.now();
    const clock = setInterval(() => {
      const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000);
      last = now;
      if (!S.over && game && game.tick && !document.querySelector('.modal') && !document.hidden) game.tick(dt);
    }, 100);
    const ctl = {
      leave() { clearInterval(clock); S.timers.forEach(clearTimeout); S.over = true; view.setArrows([]); view.setHighlights({}); },
      key(e) { if (e.key === 'Enter' && !$('mn-main').hidden) $('mn-main').click(); },
    };
    begin();
    return ctl;
  };
  // A finished round: record it, pay for it and show the result card.
  function miniDone(g, level, score, o, S, live) {
    if (S.over) return;
    S.over = true;
    setHooks({});
    score = Math.max(0, Math.round(score));
    const res = PG.miniFinished(state.progress, g.id, score);
    celebrate(res, true);
    const tq = PG.miniToday(state.progress, g.id), cap = MINI_PAY.cap, unit = esc(miniUnit());
    if (o.won !== false && score > 0) { AU.play('win'); view.celebrate('win', -1, null, -1); } else AU.play('draw');
    const gen = S.gen;
    setTimeout(() => {
      if (!live(gen)) return;   // left, or already playing the next round
      const stat = (k, v) => '<div class="mini-stat"><small>' + esc(k) + '</small><b>' + v + '</b></div>';
      const m = modal('<div class="result-hero"><img class="mini-medal" src="' + miniArt(g) + '" alt=""><span class="result-badge">' + esc(mg(g, 'title')) + '</span>' +
        '<h2 class="result-title">' + esc(o.title || (score ? t('minis.res.well') : t('minis.res.over'))) + '</h2>' + (o.line ? '<p class="sub">' + esc(o.line) + '</p>' : '') +
        '<div class="mini-result">' + stat(t('minis.res.score'), score) + stat(t('minis.res.best'), state.progress.mini.best[g.id] || 0) + stat(t('minis.res.today'), tq.best || 0) + '</div>' +
        (res.newBest ? '<p class="mini-new">' + icon('trophy') + ' ' + t('minis.res.newBest') + '</p>' : res.newDailyBest ? '<p class="mini-new">' + icon('sun') + ' ' + t('minis.res.dayBest') + '</p>' : '') +
        '<div class="mini-pay"><b>+' + res.paid + '</b> ' + unit + '<small>' + (res.capped ? t('minis.res.capped', { cap, coins: unit }) : score ? t('minis.res.earned', { n: tq.earned, cap, coins: unit }) : t('minis.res.scoreToEarn', { coins: unit })) + '</small></div>' +
        '<div class="row mid"><button class="btn" id="mr-hub">' + t('minis.hub.title') + '</button><button class="btn primary" id="mr-again">' + icon('refresh') + ' ' + t('minis.res.again') + '</button></div></div>', { cls: 'mini-sheet' });
      m.querySelector('#mr-hub').onclick = () => { m.close(); go('minis'); };
      m.querySelector('#mr-again').onclick = () => { m.close(); go('mini', { id: g.id, level }); };
    }, score ? 1300 : 600);
  }

  const MINI_PLAY = {};
  // Knight's tour: visited squares turn gold, squares off the board for this size go dark.
  MINI_PLAY.tour = function (H, level, S, seed) {
    const size = +level || 5, all = size * size;
    const start = MINI.rng(seed).pick(MINI.tourCorners(size));
    const T = { path: [start], hint: -1, busy: false };
    const cur = () => T.path[T.path.length - 1];
    const moves = () => MINI.tourMoves(cur(), T.path, size);
    H.eyebrow(t('minis.tour.eyebrow', { n: size })); H.title(t('minis.tour.title'));
    H.body('<p class="say">' + t('minis.tour.say') + '</p>');
    H.side('white');
    function draw() {
      const marks = [];
      for (let sq = 0; sq < 64; sq++) if ((sq & 7) >= size || (sq >> 3) >= size) marks.push({ sq, color: '#0b0603', alpha: 0.9 });
      T.path.slice(0, -1).forEach((sq) => marks.push({ sq, color: '#f2c462', alpha: 0.55 }));
      view.setBoard([[cur(), 2]], null);
      view.setHighlights({ marks, selected: cur(), targets: moves(), spots: T.hint >= 0 ? [{ sq: T.hint }] : [] });
      H.stats([[t('minis.st.squares'), T.path.length + ' / ' + all], [t('minis.st.score'), MINI.tourScore(T.path.length, size, S.used)]]);
    }
    function jump(sq, animate) {
      if (T.busy || !moves().includes(sq)) return false;
      const from = cur();
      T.path.push(sq); T.hint = -1;
      const after = () => {
        T.busy = false; draw();
        AU.play('move');
        if (T.path.length === all) { H.fb('ok', t('minis.tour.whole')); H.finish(MINI.tourScore(all, size, S.used), { title: t('minis.tour.done'), line: t('minis.tour.doneLine', { n: all }) }); }
        else if (!moves().length) { H.fb('bad', t('minis.tour.stuck', { n: T.path.length })); H.finish(MINI.tourScore(T.path.length, size, S.used), { won: T.path.length > all / 2, title: t('minis.tour.squares', { n: T.path.length }), line: t('minis.tour.stuckLine') }); }
        else H.fb('', '');
      };
      if (animate) { T.busy = true; H.move({ from, to: sq, capturedSq: -1, mover: 2 }, after); } else after();
      return true;
    }
    H.tools([['hint', 'hint', t('minis.hint'), () => { S.used.hints++; T.hint = MINI.tourHint(cur(), T.path, size); H.fb('hint', t('minis.tour.hint')); draw(); AU.play('coach'); }],
      ['undo', 'undo', t('minis.undo'), () => { if (T.path.length > 1 && !T.busy) { T.path.pop(); S.used.undos++; T.hint = -1; draw(); } }]]);
    draw();
    return {
      onSquare(sq) { if (!jump(sq, true) && sq !== cur()) { AU.play('illegal'); H.fb('bad', t('minis.tour.cannot')); } },
      canDrag: (sq) => sq === cur() && !T.busy,
      onDrop: (f, tq) => jump(tq, false),
    };
  };
  // Square spotter: a name, a tap, and the board turns round every round.
  MINI_PLAY.spotter = function (H, level, S, seed) {
    const rounds = MINI.spotterRounds(seed);
    const T = { i: -1, lives: MINI.SPOT_LIVES, score: 0, left: 0, limit: 1, live: false };
    H.eyebrow(t('minis.spot.eyebrow')); H.title(t('minis.spot.title'));
    view.setBoard([], null);
    const stats = () => H.stats([[t('minis.st.round'), Math.min(T.i + 1, MINI.SPOT_ROUNDS) + ' / ' + MINI.SPOT_ROUNDS], [t('minis.st.lives'), '♥'.repeat(T.lives) + '<span class="off">' + '♥'.repeat(MINI.SPOT_LIVES - T.lives) + '</span>'], [t('minis.st.score'), T.score]]);
    function next() {
      T.i++;
      if (T.i >= MINI.SPOT_ROUNDS || T.lives <= 0) {
        H.finish(T.score, { won: T.lives > 0, title: T.lives > 0 ? t('minis.spot.all', { n: MINI.SPOT_ROUNDS }) : t('minis.spot.points', { n: T.score }), line: T.lives > 0 ? t('minis.spot.know') : t('minis.spot.out') });
        return;
      }
      const side = T.i % 2 ? 'black' : 'white';
      H.side(side);
      view.setHighlights({});
      H.body('<p class="say">' + t('minis.spot.' + side) + '</p><p class="mini-call">' + MINI.name(rounds[T.i]) + '</p>');
      H.timer(1); H.fb('', '');
      T.limit = MINI.spotTime(level, T.i); T.left = T.limit; T.live = false;
      stats();
      // the clock starts once the board has turned
      H.later(() => { T.live = true; }, 700);
    }
    function miss(text, tapped) {
      T.live = false; T.lives--;
      AU.play('wrong'); H.fb('bad', text);
      view.setHighlights({ spots: [{ sq: rounds[T.i], color: '#2fd8ff' }].concat(tapped >= 0 ? [{ sq: tapped, color: '#ff4a40', pulse: false }] : []) });
      stats(); H.later(next, 1300);
    }
    H.body('<p class="say">' + t('minis.ready') + '</p>');
    H.later(next, 400);
    return {
      tick(dt) {
        if (!T.live) return;
        T.left -= dt; H.timer(T.left / T.limit);
        if (T.left <= 0) miss(t('minis.spot.time', { sq: MINI.name(rounds[T.i]) }), -1);
      },
      onSquare(sq) {
        if (!T.live) return;
        if (sq === rounds[T.i]) {
          T.live = false; T.score += MINI.spotPoints(T.left, T.limit);
          AU.play('correct'); H.fb('ok', t('minis.spot.yes', { sq: MINI.name(sq) }));
          view.setHighlights({ spots: [{ sq, color: '#3ee07a', pulse: false }] });
          stats(); H.later(next, 650);
        } else miss(t('minis.spot.miss', { sq: MINI.name(sq), want: MINI.name(rounds[T.i]) }), sq);
      },
    };
  };
  // Pawn race: you have White. The Breakthrough is a puzzle the bot defends perfectly, so the
  // moment a move lets the win slip Rooky says so and offers a take-back; the Pawn war bot
  // plays like a child a little ahead of you, so careful play wins.
  MINI_PLAY.pawns = function (H, level, S) {
    const lv = MINI.PAWN_START[level] ? level : 'break';
    const T = { st: MINI.PAWN_START[lv](), sel: -1, busy: false, mine: 0, last: null, slip: null };
    H.eyebrow(t(lv === 'break' ? 'minis.pawns.break' : 'minis.pawns.war')); H.title(t('minis.pawns.title'));
    H.body('<p class="say">' + t(lv === 'break' ? 'minis.pawns.sayBreak' : 'minis.pawns.sayWar') + '</p>');
    H.side('white');
    const pieces = () => T.st.w.map((s) => [s, 1]).concat(T.st.b.map((s) => [s, -1]));
    function draw() {
      view.setBoard(pieces(), null);
      const tg = T.sel >= 0 ? MINI.pawnMoves(T.st).filter((m) => m.from === T.sel) : [];
      view.setHighlights({ lastFrom: T.last ? T.last.from : -1, lastTo: T.last ? T.last.to : -1, selected: T.sel, targets: tg.filter((m) => m.cap === undefined).map((m) => m.to), captures: tg.filter((m) => m.cap !== undefined).map((m) => m.to) });
      H.stats([[t('minis.st.yourMoves'), T.mine], [t('minis.st.pawns'), t('minis.st.vs', { a: T.st.w.length, b: T.st.b.length })]]);
    }
    function over() {
      const r = MINI.pawnResult(T.st);
      if (r === null) return false;
      // A Breakthrough move that threw the win away and ended the game at once (Black took the
      // last pawn, or nobody can move): the round waits on the board for the take-back.
      if (r !== 1 && T.slipNow) { H.fb('hint', t('minis.pawns.slip')); AU.play('coach'); return true; }
      const score = Math.max(0, MINI.pawnScore(r, T.mine) - S.used.hints * 10);
      H.fb(r === 1 ? 'ok' : 'bad', t(r === 1 ? 'minis.pawns.made' : r === -1 ? 'minis.pawns.first' : 'minis.pawns.stuck'));
      H.finish(score, { won: r === 1, title: t(r === 1 ? 'minis.pawns.won' : r === 0 ? 'minis.pawns.draw' : 'minis.pawns.lost'), line: r === 1 ? t('minis.pawns.wonLine', { n: T.mine }) : t(lv === 'break' ? 'minis.pawns.tipBreak' : 'minis.pawns.tipWar') });
      return true;
    }
    function play(m, animate, then) {
      const mover = T.st.side;
      const after = () => { T.st = MINI.pawnPlay(T.st, m); T.last = m; T.busy = false; draw(); AU.play(m.cap !== undefined ? 'capture' : 'move'); if (!over() && then) then(); };
      T.sel = -1;
      if (animate) { T.busy = true; H.move({ from: m.from, to: m.to, capturedSq: m.cap === undefined ? -1 : m.cap, mover }, after); } else after();
    }
    function mine(from, to, animate) {
      const m = MINI.pawnMoves(T.st).find((x) => x.from === from && x.to === to);
      if (!m || T.busy || T.st.side !== 1 || MINI.pawnResult(T.st) !== null) return false;
      // the Breakthrough: did this move throw away a win that was there?
      const before = { st: T.st, mine: T.mine, last: T.last };
      const slipped = lv === 'break' && !T.slip && MINI.pawnWins(T.st) && MINI.pawnWins(MINI.pawnPlay(T.st, m)) === false;
      T.mine++; view.setArrows([]); H.fb('', '');
      T.slipNow = slipped;
      if (slipped) { T.slip = before; tools(); }
      play(m, animate, () => {
        T.busy = true;
        H.later(() => {
          T.busy = false;
          play(MINI.pawnBot(T.st, lv), true);
          if (T.slip && T.slip === before && !S.over) { H.fb('hint', t('minis.pawns.slip')); AU.play('coach'); }
        }, 450);
      });
      return true;
    }
    function takeBack() {
      if (T.busy || !T.slip) return;
      Object.assign(T, T.slip, { slip: null, slipNow: false, sel: -1 });
      S.used.undos++;
      view.setArrows([]); H.fb('', t('minis.pawns.again'));
      tools(); draw();
    }
    function tools() {
      const list = [['hint', 'hint', t('minis.hint'), () => { if (T.busy || T.st.side !== 1 || MINI.pawnResult(T.st) !== null) return; S.used.hints++; const b = MINI.pawnBest(T.st); view.setArrows([{ from: b.from, to: b.to, color: '#2fd8ff' }]); H.fb('hint', t('minis.pawns.hint', { from: MINI.name(b.from), to: MINI.name(b.to) })); AU.play('coach'); }]];
      if (T.slip) list.push(['undo', 'undo', t('minis.pawns.takeBack'), takeBack]);
      H.tools(list);
    }
    tools();
    draw();
    return {
      onSquare(sq) {
        if (T.busy || T.st.side !== 1 || MINI.pawnResult(T.st) !== null) return;
        if (T.sel >= 0 && mine(T.sel, sq, true)) return;
        T.sel = T.st.w.includes(sq) ? sq : -1;
        if (T.sel >= 0) AU.play('select');
        draw();
      },
      canDrag: (sq) => !T.busy && T.st.side === 1 && MINI.pawnResult(T.st) === null && T.st.w.includes(sq),
      onDrop: (f, tq) => mine(f, tq, false),
    };
  };
  // Queen's path: five boards; a guarded square refuses the queen and shows who guards it.
  MINI_PLAY.queen = function (H, level, S, seed) {
    const T = { k: -1, b: null, q: 0, moves: 0, bumps: 0, total: 0, busy: false, peek: false };
    H.eyebrow(t('minis.queen.eyebrow')); H.title(t('minis.queen.title'));
    H.side('white');
    function draw() {
      const goal = [56, 57, 58, 59, 60, 61, 62, 63].map((sq) => ({ sq, color: '#f2c462', alpha: 0.32 }));
      const att = MINI.guardAttacks(T.b.guards);
      const peek = T.peek ? [...att.keys()].map((sq) => ({ sq, color: '#ff4a40', alpha: 0.42 })) : [];
      view.setBoard([[T.q, 5]].concat(T.b.guards.map(([sq, p]) => [sq, -p])), null);
      view.setHighlights({ marks: goal.concat(peek), selected: T.q, targets: T.busy ? [] : MINI.queenMoves(T.q, T.b.guards) });
      H.stats([[t('minis.st.board'), (T.k + 1) + ' / ' + MINI.QUEEN_BOARDS], [t('minis.st.moves'), t('minis.st.movesBest', { n: T.moves, par: T.b.par })], [t('minis.st.score'), T.total]]);
    }
    function nextBoard() {
      T.k++;
      if (T.k >= MINI.QUEEN_BOARDS) { H.finish(T.total, { title: t('minis.queen.done'), line: t('minis.queen.doneLine', { n: T.total }) }); return; }
      T.b = MINI.queenBoard(seed + T.k * 7919, level); T.q = T.b.queen; T.moves = 0; T.bumps = 0; T.peek = false;
      H.body('<p class="say">' + t('minis.queen.say', { n: T.b.par }) + '</p>');
      H.fb('', ''); view.setArrows([]);
      draw();
    }
    function go2(to, animate) {
      if (T.busy || !MINI.queenMoves(T.q, T.b.guards).includes(to)) return false;
      const by = MINI.guardAttacks(T.b.guards).get(to);
      if (by) {
        T.bumps++; AU.play('wrong');
        const names = { 1: 'p', 2: 'n', 3: 'b', 4: 'r', 6: 'k' };
        const g0 = T.b.guards.find(([sq]) => sq === by[0]);
        H.fb('bad', t('minis.queen.guarded', { sq: MINI.name(to), piece: PIECE_NAME[names[g0[1]]].toLowerCase(), from: MINI.name(by[0]) }));
        view.setArrows(by.map((f) => ({ from: f, to, color: '#ff4a40' })));
        view.setHighlights({ spots: [{ sq: to, color: '#ff4a40', pulse: false }], selected: T.q, targets: MINI.queenMoves(T.q, T.b.guards) });
        H.later(() => { view.setArrows([]); draw(); }, 1800);
        return false;
      }
      const from = T.q;
      T.moves++; view.setArrows([]); H.fb('', '');
      const after = () => {
        T.q = to; T.busy = false; AU.play('move'); draw();
        if ((to >> 3) === 7) {
          const pts = MINI.queenBoardScore(T.moves, T.b.par, T.bumps + (T.hinted ? 1 : 0));
          T.total += pts; T.hinted = false;
          AU.play('correct'); H.fb('ok', t(T.moves <= T.b.par ? 'minis.queen.perfect' : 'minis.queen.across', { n: T.moves }) + ' +' + pts);
          T.busy = true; H.later(() => { T.busy = false; nextBoard(); }, 1100);
        }
      };
      if (animate) { T.busy = true; H.move({ from, to, capturedSq: -1, mover: 5 }, after); } else after();
      return true;
    }
    H.tools([['hint', 'eye', t('minis.queen.show'), () => { T.peek = true; T.hinted = true; S.used.hints++; draw(); H.later(() => { T.peek = false; draw(); }, 2500); }]]);
    nextBoard();
    return {
      onSquare(sq) { if (sq !== T.q) go2(sq, true); },
      canDrag: (sq) => sq === T.q && !T.busy,
      onDrop: (f, tq) => go2(tq, false),
    };
  };
  // Memory board: five seconds to look, then rebuild it from the tray.
  MINI_PLAY.memory = function (H, level, S, seed) {
    const sizes = MINI.MEMORY_SIZES[level] || MINI.MEMORY_SIZES.easy;
    const T = { k: -1, want: [], placed: new Map(), pick: 0, phase: 'look', left: 0, total: 0 };
    const KINDS = [6, 5, 4, 3, 2, 1];
    const ink = (p) => p > 0 ? { fill: '#f4ead6', stroke: '#7a5a3a' } : { fill: '#2a1d18', stroke: '#d8b56a', ink: '#d8b56a' };
    H.eyebrow(t('minis.mem.eyebrow')); H.title(t('minis.mem.title'));
    H.side('white');
    const stats = () => H.stats([[t('minis.st.position'), (T.k + 1) + ' / ' + sizes.length], [t('minis.st.pieces'), sizes[T.k]], [t('minis.st.score'), T.total]]);
    const placedList = () => [...T.placed.entries()];
    function tray() {
      H.body('<p class="say">' + t('minis.mem.place') + '</p><div class="mini-tray">' +
        [1, -1].map((c) => KINDS.map((k) => '<button class="' + (T.pick === k * c ? 'on' : '') + '" data-pc="' + k * c + '" aria-label="' + t(c > 0 ? 'play.capWhite' : 'play.capBlack', { piece: PIECE_NAME[TYPE[k]].toLowerCase() }) + '"><img src="' + ART.pieceUri(TYPE[k], ink(c)) + '" alt=""></button>').join('')).join('') + '</div>');
      document.querySelectorAll('[data-pc]').forEach((b) => { b.onclick = () => { T.pick = +b.dataset.pc; AU.play('select'); tray(); }; });
    }
    function next() {
      T.k++;
      if (T.k >= sizes.length) { H.finish(T.total, { title: T.total ? t('minis.mem.done') : '', line: t('minis.mem.doneLine', { n: T.total, of: sizes.length }) }); return; }
      T.want = MINI.memoryPosition(seed + T.k * 104729, sizes[T.k]); T.placed = new Map(); T.pick = 0;
      T.phase = 'look'; T.left = MINI.MEMORY_SECONDS;
      view.setBoard(T.want, null); view.setHighlights({});
      H.body('<p class="say">' + t('minis.mem.look') + '</p>'); H.fb('', ''); H.timer(1); H.main(null);
      stats();
    }
    function build() {
      T.phase = 'build'; H.timer(null);
      view.setBoard([], null);
      AU.play('tick');
      tray();
      H.main(t('minis.mem.check'), check);
    }
    function check() {
      T.phase = 'checked';
      const got = placedList(), c = MINI.memoryCheck(T.want, got), pts = MINI.memoryPoints(c);
      T.total += pts;
      const right = new Set(T.want.map((x) => x[0] + ':' + x[1]));
      view.setBoard(T.want, null);
      view.setHighlights({ marks: got.map(([sq, p]) => ({ sq, color: right.has(sq + ':' + p) ? '#3ee07a' : '#ff4a40', alpha: 0.5 })),
        spots: T.want.filter((x) => !got.some((y) => y[0] === x[0] && y[1] === x[1])).map(([sq]) => ({ sq, color: '#2fd8ff', pulse: false })) });
      AU.play(c.perfect ? 'correct' : 'tap');
      H.body('<p class="say">' + (c.perfect ? t('minis.mem.perfect') : t('minis.mem.right', { n: c.right, of: T.want.length })) + '</p>');
      H.fb(c.perfect ? 'ok' : 'hint', t('minis.spot.points', { n: pts }));
      stats();
      H.main(T.k + 1 >= sizes.length ? t('common.finish') : t('minis.mem.next'), next);
    }
    next();
    return {
      tick(dt) { if (T.phase !== 'look') return; T.left -= dt; H.timer(T.left / MINI.MEMORY_SECONDS); if (T.left <= 0) build(); },
      onSquare(sq) {
        if (T.phase !== 'build') return;
        if (T.placed.has(sq)) T.placed.delete(sq);
        else if (T.pick) T.placed.set(sq, T.pick);
        else { H.fb('hint', t('minis.mem.pickFirst')); return; }
        H.fb('', ''); AU.play('move');
        view.setBoard(placedList(), null);
      },
    };
  };
  // Mate rush: sixty seconds of checkmates in one, in a fresh order every time.
  MINI_PLAY.rush = function (H, level, S, seed) {
    const list = MINI.rng(seed).shuffle(MINI.matePool());
    const T = { i: -1, left: MINI.RUSH_SECONDS, mates: 0, pos: null, sel: -1, live: false };
    H.eyebrow(t('minis.rush.eyebrow')); H.title(t('minis.rush.title'));
    const stats = () => H.stats([[t('minis.st.mates'), T.mates], [t('minis.st.time'), t('minis.st.secs', { n: Math.ceil(Math.max(0, T.left)) })]]);
    function next() {
      T.i++;
      const fen = list[T.i % list.length];
      T.pos = E.positionFrom(fen, []); T.sel = -1; T.live = true;
      H.side(T.pos.side === WHITE ? 'white' : 'black');
      view.setBoard(piecesOf(T.pos), null); view.setHighlights({ check: -1 }); view.setArrows([]);
      H.body('<p class="say">' + t(T.pos.side === WHITE ? 'minis.rush.white' : 'minis.rush.black') + '</p>');
      stats();
    }
    function tryMove(from, to, promo) {
      const g = new E.Game(T.pos.fen()), m = g.find(from, to, promo || 0);
      if (m === null || !T.live) return false;
      T.live = false;
      const tq = new E.Game(T.pos.fen()); tq.play(m);
      const info = g.play(m);
      if (tq.outcome && tq.outcome.reason === 'checkmate') {
        T.mates++; AU.play('check');
        H.move(info, () => { view.setBoard(piecesOf(g.pos), null); view.setHighlights({ lastFrom: info.from, lastTo: info.to, check: kingSquare(g.pos, g.pos.side) }); AU.play('correct'); H.fb('ok', t('minis.rush.mate')); stats(); H.later(next, 550); });
      } else {
        AU.play('wrong');
        view.setBoard(piecesOf(T.pos), null);
        const u = MINI.matingMoves(T.pos.fen())[0];
        view.setArrows([{ from: sqIndex(u.slice(0, 2)), to: sqIndex(u.slice(2, 4)), color: '#2fd8ff' }]);
        H.fb('bad', t('minis.rush.not'));
        T.paused = true; H.later(() => { T.paused = false; H.fb('', ''); next(); }, 1400);
      }
      return true;
    }
    function move(from, to) {
      const g = new E.Game(T.pos.fen());
      if (!g.targets(from).includes(to)) return false;
      if (g.needsPromotion(from, to)) { choosePromotion(T.pos.side, (k) => { if (k) tryMove(from, to, k); else view.setBoard(piecesOf(T.pos), null); }); return true; }
      return tryMove(from, to);
    }
    H.tools([['skip', 'next', t('minis.skip'), () => { if (T.live) { T.live = false; H.fb('', ''); next(); } }]]);
    H.timer(1);
    next();
    return {
      tick(dt) {
        if (T.paused) return;
        T.left -= dt; H.timer(T.left / MINI.RUSH_SECONDS); stats();
        if (T.left <= 0) { T.live = false; H.finish(T.mates * 10, { won: T.mates > 0, title: t(T.mates === 1 ? 'minis.rush.one' : 'minis.rush.many', { n: T.mates }), line: T.mates ? t('minis.rush.line', { n: T.mates * 10 }) : t('minis.rush.none') }); }
      },
      onSquare(sq) {
        if (!T.live) return;
        const g = new E.Game(T.pos.fen());
        if (T.sel >= 0 && g.targets(T.sel).includes(sq)) { const f = T.sel; T.sel = -1; move(f, sq); return; }
        const p = E.pieceAt(T.pos, sq);
        if (p && Math.sign(p) === T.pos.side) { T.sel = sq; AU.play('select'); const tq = g.targets(sq); view.setHighlights({ selected: sq, targets: tq.filter((s) => !E.pieceAt(T.pos, s)), captures: tq.filter((s) => E.pieceAt(T.pos, s)) }); }
      },
      canDrag: (sq) => T.live && E.pieceAt(T.pos, sq) && Math.sign(E.pieceAt(T.pos, sq)) === T.pos.side,
      onDrop: (f, tq) => move(f, tq),
    };
  };

  // ---------------------------------------------------------------- shared API for the online client
  window.ChacklateApp = {
    E, state, toast, modal, esc, icon, save, go, backToGame, avatarHtml, PG, AU, celebrate, quickPlayOffline, setEntitlements, setSafety, parentGate, waitSheet, crownIco, ruleName,
    // Taps a square by name ("e4"), the same as clicking it on the board. Used by automated tests.
    tap(name) { ctlHooks.onSquare(sqIndex(name)); },
    startOnline(info) {
      // info: { id, color: 'white'|'black', tc, opponent, moves, clock, rating, friend }; friend: a table made with a code
      const v = info.rule && info.rule !== 'standard' ? variantById(info.rule) : null;
      startGame({ mode: 'online', color: info.color, level: 0, tc: info.tc, fen: info.fen || '', n960: info.n960 >= 0 ? info.n960 : undefined, look: v ? variantLook(v) : undefined, undoOnce: info.undo === 1, online: null, tossBy: info.friend ? (info.opponent && info.opponent.name) || t('online.yourFriend') : '', tossRole: info.friend ? info.toss || 'pick' : '' }, { moves: info.moves || [], human: info.color === 'white' ? WHITE : BLACK });
      const G = state.game;
      G.online = { id: info.id, tc: info.tc, opponent: info.opponent, rating: info.rating, clock: info.clock || { w: 0, b: 0, at: performance.now() },
        clockNow() { const c = this.clock; if (!c) return null; const out = { w: c.w, b: c.b }; if (!G.g.outcome && G.g.moves.length >= 2) { const k = G.g.pos.side === WHITE ? 'w' : 'b'; out[k] = Math.max(0, c[k] - (performance.now() - c.at)); } return out; } };
      renderTitle(); renderCards(); renderHud();
    },
    onlineMove(uci, clock) {
      const G = state.game; if (!G || G.kind !== 'online') return;
      if (clock) G.online.clock = Object.assign({}, clock, { at: performance.now() });
      const m = G.g.pos.parseMove(uci, G.g.legal);
      if (m === null || m === undefined) return;
      playMove(m, false);
    },
    onlineSync(moves, clock) {
      const G = state.game; if (!G || G.kind !== 'online') return;
      if (clock) G.online.clock = Object.assign({}, clock, { at: performance.now() });
      const mine = G.g.uciMoves();
      if (mine.join(' ') === moves.join(' ')) { renderHud(); return; }
      const g = new E.Game(G.g.startFen); for (const u of moves) g.playText(u);
      G.g = g; G.busy = false; G.selected = -1; G.pendingMove = null;
      view.setBoard(piecesOf(g.pos), capturedFor(g)); refreshHighlights(); renderMoves(); renderHud();
    },
    // A move taken back at an online table that allows one each: by this player, or by the opponent.
    onlineUndo(moves, clock, mine) {
      const G = state.game; if (!G || G.kind !== 'online') return;
      AU.play('tap');
      this.onlineSync(moves, clock);
      toast(mine ? t('online.undoDone') : t('online.undoTheirs', { name: esc(G.online && G.online.opponent ? G.online.opponent.name : t('play.opponent')) }));
    },
    onlineEnd(result, reason, rating) {
      const G = state.game; if (!G || G.kind !== 'online') return;
      if (rating && Number.isFinite(+rating.after) && Number.isFinite(+rating.before)) { G.online.rating = Math.round(+rating.after); G.online.ratingDelta = Math.round(+rating.after - +rating.before); }   // numbers only: it is shown as HTML
      G.online.ended = true; clearTimeout(G.online.endWait);
      if (!G.g.outcome) G.g.finish(result, reason);
      endGame();
    },
    onlineEmote(id, mine) { const G = state.game; if (G && G.kind === 'online') showEmote(id, mine); },
    // The friend picked a hand: this side watches the same paw open.
    onlineToss(hand) { const G = state.game; if (!G || G.kind !== 'online') return; G.tossHand = hand; if (G.toss && G.toss.reveal) G.toss.reveal(hand); },
    onlineStatus(s) { const G = state.game; if (!G || G.kind !== 'online') return; Object.assign(G.online, s); renderHud(); },
    drawOffered() {
      const G = state.game; if (!G || G.kind !== 'online' || state.screen !== 'game') return;
      AU.event('draw.offer');
      coachSay(t('play.offer'), [[t('play.accept'), 'accept-draw'], [t('play.decline'), 'dismiss']]);
      const b = document.querySelector('[data-coach="accept-draw"]');
      if (b) b.onclick = () => { ChacklateNet.send({ type: 'draw-accept' }); G.coachMsg = null; renderCoach(); };
    },
  };

  // ---------------------------------------------------------------- boot
  (function grain() {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'); const d = g.createImageData(128, 128);
      for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
      g.putImageData(d, 0, 0);
      $('grain').style.backgroundImage = 'url(' + c.toDataURL() + ')';
    } catch (e) { /* decorative only */ }
  })();
  $('splash').insertAdjacentHTML('afterbegin', '<img src="' + ART.crestUri() + '" alt="">');
  // the tab icon is the crest too, also when the page is opened as a file with no server behind it
  for (const l of document.querySelectorAll('link[rel="icon"]')) l.href = ART.crestUri();
  applySettings();
  window.addEventListener('pagehide', save);
  document.addEventListener('pointerdown', () => AU.unlock(), { once: true });
  if (window.__SHOT) { window.__go = go; window.__hooks = ctlHooks; window.__start = startGame; window.__settings = settingsModal;
    window.__modal = { scheme: schemeAsk, labs: labsModal, missions: missionsModal, profile: profileModal, newGame: newGameModal, friend: friendModal, world: worldModal, glossary: glossaryModal, coach: coachSettingsModal, premium: premiumModal, opponent: opponentModal, rules: ruleSheet, levelUp: levelUpModal, placement: placementOffer, xq: startXq, gate: parentGate, pin: askPin, promo: choosePromotion, eraDone: (id) => eraDoneModal(CAMPAIGN.eras.find((e) => e.id === id), { achievements: [], unlocked: [] }), celebrate, tale: (id, k) => taleModal(CAMPAIGN.eras.find((e) => e.id === id), k) }; }   // tooling answers board questions through the hooks
  const bonus = PG.dailyBonus(state.progress);
  startRoute();
  if (bonus.coins) setTimeout(() => celebrate(bonus, true), window.__SHOT ? 0 : 1400);
  // A tab left open overnight gets the new day's bonus when the player comes back to it.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    const b = PG.dailyBonus(state.progress);
    if (b.coins) { save(); renderNav(); setTimeout(() => celebrate(b, true), 600); }
  });
  // The hero frames the table under the wordmark, which settles once the fonts are in.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { fitNav(); applyInsets(); });
  // App shortcuts from the installed icon's menu, and links from emails.
  // (Quick Play, the daily puzzle and the Journey shortcuts open through startRoute.)
  if (location.hash.startsWith('#reset=') && window.ChacklateNet) ChacklateNet.resetModal(location.hash.slice(7));
  else if (location.hash === '#email-verified') toast(t('profile.emailOk'));
  else if (location.hash === '#email-invalid') toast(t('profile.emailBad'), 'bad');
  if (location.hash && !location.hash.startsWith('#/')) {
    // the one-off part after the # is dropped; the screen's own link stays
    try { history.replaceState(history.state, '', RT.href(window, ROUTE.how, ROUTE.path || '/home')); } catch (e) { /* sandboxed frame */ }
  }
  setTimeout(() => $('splash').classList.add('gone'), window.__SHOT ? 0 : 900);
  if (window.ChacklateNet) ChacklateNet.connect();
})();
