// The style guide stays the one source (packages/style/README.md):
// - the game page template carries no styles of its own; styles live in .css files
// - the game's scripts set style="" only for values computed at run time
// - colour, font and spacing tokens are defined once, in tokens.css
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
for (const page of ['apps/web-prototype/src/shell.html', 'apps/website/src/index.html']) {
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
for (const f of ['apps/web-prototype/src/game.css', 'apps/web-prototype/src/menu.css', 'apps/website/src/site.css']) {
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

if (failed) { console.error(failed + ' style guide problem(s)'); process.exit(1); }
console.log('style guide: page has no styles, ' + tokens.size + ' tokens defined once, ' + files.length + ' asset files with no copies');
