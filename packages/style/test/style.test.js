// The style guide stays the one source (packages/style/README.md):
// - the game page template carries no styles of its own; styles live in .css files
// - the game's scripts set style="" only for values computed at run time
// - colour, font and spacing tokens are defined once, in tokens.css
// - the game's stylesheets take every colour from a token, and every colour token has a value
//   in both looks, light and dark; every token they read is set somewhere
// - no picture, sound or mesh is committed twice under a different name
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..', '..', '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
let failed = 0;
const fail = (msg) => { failed++; console.error('FAIL ' + msg); };

// 1. No styles in the page templates.
for (const page of ['apps/web-prototype/src/shell.html', 'apps/website/src/index.html', 'packages/style/guide/index.html']) {
  const html = read(page);
  const blocks = html.match(/<style[^>]*>[\s\S]*?<\/style>/g) || [];
  for (const b of blocks) if (b.replace(/<\/?style[^>]*>/g, '').replace(/\/\*[A-Z]+\*\//g, '').trim()) fail(page + ' has styles in the page: move them to a .css file');
  for (const m of html.matchAll(/\sstyle="([^"]*)"/g)) if (!m[1].includes("' +")) fail(page + ' has a fixed style="' + m[1] + '" attribute');
}

// 2. Scripts set style="" only with a computed value (the attribute holds a ' + ... + ' join).
const scripts = fs.readdirSync(path.join(root, 'apps/web-prototype/src')).filter((f) => f.endsWith('.js'));
const ALLOWED = [/^width:0%$/, /^filter:/]; // progress bars that fill in later; art.js picture filters
for (const f of scripts) {
  for (const m of read('apps/web-prototype/src/' + f).matchAll(/style="([^"]*)"/g)) {
    const v = m[1];
    if (v.includes("' +") || v.includes('${') || v === '|' || ALLOWED.some((r) => r.test(v))) continue;
    fail(f + ' sets style="' + v + '": use a class from packages/style/utilities.css or the component\'s rule');
  }
}

// 3. Tokens are defined once. The design tokens in tokens.css may not be redefined elsewhere.
const tokens = new Set([...read('packages/style/tokens.css').matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
// The page background is deliberately different on the website (the user's choice, README).
const PENDING = { 'apps/website/src/site.css': new Set(['--bg']) };
for (const f of ['packages/style/kit.css', 'packages/style/guide/guide.css', 'apps/web-prototype/src/game.css', 'apps/web-prototype/src/menu.css', 'apps/website/src/site.css']) {
  for (const m of read(f).matchAll(/(?:^|[{;\s])(--[\w-]+)\s*:/g)) if (tokens.has(m[1]) && !(PENDING[f] && PENDING[f].has(m[1]))) fail(f + ' redefines the token ' + m[1] + ' (it lives in packages/style/tokens.css)');
}

// 4. No file is committed twice (byte for byte) under the asset folders.
const files = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\n')
  .filter((f) => /\.(webp|png|jpe?g|svg|mp3|txt|woff2?|ttf)$/i.test(f) && /^apps\/(web-prototype|website)\//.test(f) && !/\/tools\/|\/test\//.test(f));
const seen = new Map();
for (const f of files) {
  const p = path.join(root, f);
  if (!fs.existsSync(p)) continue;
  const h = crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex');
  if (seen.has(h)) fail(f + ' is the same file as ' + seen.get(h) + ': keep one and point both users at it');
  else seen.set(h, f);
}

// 5. A shared component's class names a button. The website once used .cta for the row around its
// buttons, and the row took on the gold button's fill and rim (13 Dec 2026): a page element that
// carries a one-class component (such as .cta) is an <a> or a <button>.
const lone = new Set([...read('packages/style/components.css').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?:^|[,}]\s*)\.([\w-]+)(?=\s*[,{:])/gm)].map((m) => m[1]));
for (const page of ['apps/web-prototype/src/shell.html', 'apps/website/src/index.html']) {
  for (const m of read(page).matchAll(/<([a-z][\w-]*)\b[^>]*\sclass="([^"]*)"/g)) {
    const own = m[2].split(/\s+/).filter((c) => lone.has(c));
    if (own.length && m[1] !== 'a' && m[1] !== 'button') fail(page + ': a <' + m[1] + '> carries the shared button class .' + own[0] + ' (packages/style/components.css): give it a class of its own');
  }
}

// 6. The game's colours come from the tokens, so both looks reach every part: no colour is written
// out in these stylesheets (a picture inside url() may draw with its own colours).
const COLOURED = ['packages/style/components.css', 'packages/style/kit.css', 'packages/style/utilities.css', 'packages/style/i18n.css', 'packages/style/guide/guide.css', 'apps/web-prototype/src/game.css', 'apps/web-prototype/src/menu.css'];
const NAMED = /\b(white|black|red|green|blue|yellow|orange|purple|pink|brown|gr[ae]y|silver|gold|ivory|beige|wheat|tan|maroon|navy|teal|crimson)\b/;
for (const f of COLOURED) {
  // comments and pictures blanked out character for character, so line numbers stay true
  const blank = (c) => c.replace(/[^\n]/g, ' ');
  const css = read(f).replace(/\/\*[\s\S]*?\*\//g, blank).replace(/url\((?:"[^"]*"|'[^']*'|[^)]*)\)/g, blank).replace(/var\(--[\w-]+/g, blank);
  for (const d of css.matchAll(/(^|[;{}])\s*([\w-]+)\s*:([^;{}]*)(?=[;}])/g)) {   // a declaration ends at ; or }, a selector at {
    if (d[2].startsWith('--')) continue;
    const lit = d[3].match(/#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(\s*[\d.]/i) || (!/mask/.test(d[2]) && d[3].match(NAMED));
    if (lit) fail(f + ':' + (css.slice(0, d.index).split('\n').length + (d[0].match(/^[;{}]?\s*/)[0].split('\n').length - 1)) + ' writes the colour ' + lit[0] + ' in ' + d[2] + ': use a token from packages/style/tokens.css (add one, with a dark and a light value)');
  }
}

// 7. Two looks: every token the dark look sets, the light look sets too, and the other way round.
const tokcss = read('packages/style/tokens.css').replace(/\/\*[\s\S]*?\*\//g, '');
const block = (sel) => { const at = tokcss.indexOf(sel + ' {'); if (at < 0) { fail('tokens.css has no ' + sel + ' block'); return new Set(); } const body = tokcss.slice(at, tokcss.indexOf('\n}', at)); return new Set([...body.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1])); };
const dark = block(':root, [data-scheme="dark"]'), light = block('[data-scheme="light"]');
for (const k of dark) if (!light.has(k)) fail('tokens.css: ' + k + ' has a dark value but no light one');
for (const k of light) if (!dark.has(k)) fail('tokens.css: ' + k + ' has a light value but no dark one');

// 8. Every var(--x) the game's stylesheets read is set somewhere: in a stylesheet, or by a script
// (style.setProperty, or a computed style="--x: ..."). A token that is not there draws nothing.
const sheets = COLOURED.concat('packages/style/tokens.css', 'apps/website/src/site.css');
const set = new Set(sheets.flatMap((f) => [...read(f).matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1])));
const code = scripts.map((f) => read('apps/web-prototype/src/' + f)).join('\n') + read('apps/web-prototype/src/shell.html');
for (const m of code.matchAll(/['"`;\s{](--[\w-]+)\s*:|setProperty\(\s*['"](--[\w-]+)/g)) set.add(m[1] || m[2]);
let reads = 0;
for (const f of COLOURED) {
  for (const m of read(f).replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/var\(\s*(--[\w-]+)\s*(,)?/g)) {
    reads++;
    if (!m[2] && !set.has(m[1])) fail(f + ' reads ' + m[1] + ', which nothing sets');
  }
}

// 9. No rule finds a picture by its place among its brothers. A moving portrait (live.js) puts a
// canvas beside its picture and hides the picture, so img + img, img:nth-child(2) and the like hit
// the wrong element: Play vs AI's three faces lost their overlap and spilled over the title on
// every device that moves them (25 Dec 2026). Place each picture by a class of its own. Portraits
// in .duo stay still (live.js leaves them), so a rule inside .duo may count.
let structural = 0;
for (const f of COLOURED) {
  const css = read(f).replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '));
  for (const m of css.matchAll(/(^|[{}])([^{}@]+)\{/g)) {
    for (const sel of m[2].split(',')) {
      if (/\.duo\b/.test(sel)) continue;
      if (/\bimg\b(?:[.#:[][^\s>+~]*)?\s*[+~]|[+~]\s*(?:[\w.#[\]="-]*\s+)?img\b|\bimg\b[^\s>+~,]*:(?:first-child|last-child|only-child|nth-child|nth-last-child|first-of-type|last-of-type|nth-of-type|nth-last-of-type)/.test(sel)) {
        structural++;
        fail(f + ':' + css.slice(0, m.index + m[1].length).split('\n').length + ' finds a picture by its place among its brothers (' + sel.trim() + '): a moving portrait adds a canvas beside it; give each picture a class');
      }
    }
  }
}

// 10. A menu section heading's class (.lbl, a gold Cinzel line with a rule after it and room above)
// goes on headings only. The game's action bar once used .lbl for its buttons' words, which took
// the heading's margins and trailing rule and sat below their icons (fixed 25 Dec 2026: a button's
// words are .btn-lbl).
for (const f of scripts) {
  for (const m of read('apps/web-prototype/src/' + f).matchAll(/<(\w+)[^>]*\sclass="(?:[^"]*\s)?lbl(?:\s[^"]*)?"/g)) {
    if (!/^h[1-6]$/.test(m[1])) fail(f + ': a <' + m[1] + '> carries the section heading class .lbl: a button\'s words are .btn-lbl');
  }
}

if (failed) { console.error(failed + ' style guide problem(s)'); process.exit(1); }
console.log('style guide: page has no styles, ' + tokens.size + ' tokens defined once, ' + dark.size + ' in both looks, no colour written out in ' + COLOURED.length + ' stylesheets, ' + reads + ' token reads all set, ' + files.length + ' asset files with no copies');
