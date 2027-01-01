"""Build the living style guide: one page that draws every colour, type style and part of the game
with the game's own stylesheets, each specimen twice (the dark look, the light look).

    python3 packages/style/guide/build.py [out.html]

Writes packages/style/guide/dist/style-guide.html (not committed: build it when you need it).
The page inlines the same files the game does (fonts, tokens.css, i18n.css, components.css,
kit.css, utilities.css) plus guide.css, the frame round the specimens. Marks it fills in are
explained at the top of index.html.
"""
import base64
import html
import json
import re
import subprocess
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
style = here.parent
root = style.parent.parent
game = root / 'apps' / 'web-prototype'
out = Path(sys.argv[1]) if len(sys.argv) > 1 else here / 'dist' / 'style-guide.html'

CSS = [game / 'vendor' / 'fonts.css', style / 'tokens.css', style / 'i18n.css', style / 'components.css',
       style / 'kit.css', style / 'utilities.css', here / 'guide.css']


def data_uri(path):
    return 'data:image/webp;base64,' + base64.b64encode(path.read_bytes()).decode()


# The game's own line icons, read from app.js (the I map) so the guide always draws the same ones,
# each with its box cut to its drawing as the game cuts it (inkX in app.js, run here as it is).
GLYPHS = json.loads(subprocess.run(['node', '-e', """
const src = require('fs').readFileSync(process.argv[1], 'utf8');
const a = src.indexOf('  const I = {'), b = src.indexOf('\\n  };', a);
const I = new Function('return ' + src.slice(a + '  const I = '.length, b + 4))();
const c = src.indexOf('  const INK = new Map();'), d = src.indexOf('\\n  // arrow and back point', c);
if (c < 0 || d < 0) throw new Error('app.js has no inkX: the guide cannot cut the icons as the game does');
const inkX = new Function('I', src.slice(c, d) + '\\nreturn inkX;')(I);
const out = {}; for (const k of Object.keys(I)) out[k] = [I[k], inkX(k)];
console.log(JSON.stringify(out));
""", str(game / 'src' / 'app.js')], check=True, capture_output=True, text=True).stdout)
ICONS = {k: v[0] for k, v in GLYPHS.items()}
DIR = {'arrow', 'back', 'prev', 'next', 'first', 'last'}


def icon(name):
    if name not in ICONS:
        raise SystemExit('the guide asks for an icon the game does not have: ' + name)
    x0, x1 = GLYPHS[name][1]
    return ('<svg class="ico ' + ('ico-dir ' if name in DIR else '') + '" viewBox="' + ('%g' % round(x0, 2)) + ' 0 ' + ('%g' % round(x1 - x0, 2)) + ' 24" fill="none" stroke="currentColor" '
            'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>')


# ---------------------------------------------------------------- tokens.css, read as the guide draws it
tokens = (style / 'tokens.css').read_text()


def block(selector):
    """The declarations of one block, in order, grouped under the comment that heads each run."""
    at = tokens.index(selector + ' {')
    body = tokens[at + len(selector) + 2:tokens.index('\n}', at)]
    groups = []
    for m in re.finditer(r'/\*([\s\S]*?)\*/|(--[\w-]+)\s*:\s*([^;]+);', body):
        if m.group(1) is not None:
            # a comment on a line of its own starts a group; one after a declaration explains it
            if body[body.rfind('\n', 0, m.start()) + 1:m.start()].strip() == '':
                title = re.split(r'[:(.,]', ' '.join(m.group(1).split()), maxsplit=1)[0].strip()
                groups.append((title, []))
            continue
        if not groups:
            groups.append(('', []))
        groups[-1][1].append((m.group(2), ' '.join(m.group(3).split())))
    return [(t, items) for t, items in groups if items]


DARK = block(':root, [data-scheme="dark"]')
DARK.sort(key=lambda g: g[0].lower() == 'channels')   # the channels after the colours people pick
LIGHT = dict(kv for _, items in block('[data-scheme="light"]') for kv in items)
FIXED = dict(kv for _, items in block(':root') for kv in items)
FILTER = re.compile(r'^(blur|brightness|saturate|drop-shadow|contrast|grayscale)\(')
SHADOWY = re.compile(r'(shadow|glow|halo|ring)$')
swatch_css = []


def swatch_class(name, value):
    """A class that draws one token, and the rule behind it."""
    cls = 'gs-t' + name[1:]
    if name.endswith('-rgb'):
        rule = 'background: rgb(var(%s))' % name
    elif re.fullmatch(r'[\d.]+', value):
        return None   # a number: shown by its value
    elif FILTER.match(value):
        # a filter, over a little board in the look's own colours
        rule = 'background: repeating-conic-gradient(var(--gold) 0 25%%, var(--bg-lit) 0 50%%) 0 0 / 18px 18px; filter: var(%s)' % name
    elif SHADOWY.search(name) and 'gradient' not in value:
        rule = 'background: var(--m-card); box-shadow: var(%s)' % name
    else:
        rule = 'background: var(%s)' % name
    swatch_css.append('.%s i { %s; }' % (cls, rule))
    return cls


def short(value, n=46):
    return value if len(value) <= n else value[:n - 1].rstrip() + '…'


def swatches(groups, values):
    parts = []
    for title, items in groups:
        cells = []
        for name, _ in items:
            value = values[name]
            cls = swatch_class(name, value)
            cells.append('<div class="gs-sw%s"><i></i><b>%s</b><small>%s</small></div>' % (
                ' ' + cls if cls else ' gs-sw-text', name, html.escape(short(value))))
        parts.append('<div class="gs-sw-group"><h3>%s</h3><div class="gs-sws">%s</div></div>' % (html.escape(title[:1].upper() + title[1:]), ''.join(cells)))
    return ''.join(parts)


dark_values = dict(kv for _, items in DARK for kv in items)
missing = [k for k in dark_values if k not in LIGHT]
if missing:
    raise SystemExit('tokens without a light value: ' + ', '.join(missing))
COLOURS = ('<div class="gs-pair"><div class="gs-pane" data-scheme="dark"><span class="gs-tag">{{icon:moon}} Dark</span>' + swatches(DARK, dark_values) +
           '</div><div class="gs-pane" data-scheme="light"><span class="gs-tag">{{icon:sun}} Light</span>' + swatches(DARK, LIGHT) + '</div></div>')

MATERIAL_NAMES = ['--gold-grad', '--gold-foil', '--gold-bar', '--gold-ring', '--gold-medal', '--plum-grad', '--live-grad', '--coin-grad', '--parchment', '--parchment-2']
MATERIALS = swatches([('the same in both looks', [(k, FIXED[k]) for k in MATERIAL_NAMES if k in FIXED])], FIXED)

SCALE = ('<div class="gs-shapes">' + ''.join('<div class="gs-shape %s"><i></i><small>%s</small></div>' % (c, l) for c, l in
         [('gs-r', '--r 22px: cards, sheets'), ('gs-rm', '--r-m 14px: panels'), ('gs-rs', '--r-s 10px: small parts'), ('gs-rp', '999px: chips, buttons')]) + '</div>' +
         '<div class="gs-space">' + ''.join('<i class="%s"></i><small>%s</small>' % (c, l) for c, l in
         [('gs-s9', '9px · --u-half'), ('gs-s18', '18px · --u'), ('gs-s27', '27px'), ('gs-s36', '36px · --u-2')]) + '</div>' +
         '<div class="gs-scale">' + ''.join('<p class="%s">Drag a piece, or tap it <small>%s</small></p>' % (c, l) for c, l in
         [('gs-fs-xs', '--fs-xs 12px'), ('gs-fs-s', '--fs-s 13px'), ('gs-fs-m', '--fs-m 15px'), ('gs-fs-l', '--fs-l 17px'), ('gs-fs-xl', '--fs-xl 20px')]) + '</div>')

# ---------------------------------------------------------------- the page
page = re.sub(r'<!--(?!/?both-->)[\s\S]*?-->\n?', '', (here / 'index.html').read_text())   # notes for whoever edits it


def both(m):
    inner = m.group(1)
    return ('<div class="gs-pair"><div class="gs-pane" data-scheme="dark"><span class="gs-tag">{{icon:moon}} Dark</span>' + inner.replace('{{pane}}', '-d') +
            '</div><div class="gs-pane" data-scheme="light"><span class="gs-tag">{{icon:sun}} Light</span>' + inner.replace('{{pane}}', '-l') + '</div></div>')


page = re.sub(r'<!--both-->([\s\S]*?)<!--/both-->', both, page)
page = page.replace('{{colours}}', COLOURS).replace('{{materials}}', MATERIALS).replace('{{scale}}', SCALE)
page = re.sub(r'\{\{icon:([\w-]+)\}\}', lambda m: icon(m.group(1)), page)
page = page.replace('{{crest}}', data_uri(game / 'src' / 'crest.webp'))
page = re.sub(r'\{\{pic:([\w-]+)\}\}', lambda m: data_uri(game / 'src' / 'art' / ('ui-' + m.group(1) + '.webp')), page)
page = re.sub(r'\{\{face:([\w-]+)\}\}', lambda m: data_uri(game / 'src' / 'art' / ('avatar-' + m.group(1) + '.webp')), page)
left = re.findall(r'\{\{[^}]*\}\}', page)
if left:
    raise SystemExit('marks left in the guide: ' + ', '.join(sorted(set(left))))
css = '\n'.join(f.read_text() for f in CSS) + '\n/* swatches, from tokens.css */\n' + '\n'.join(swatch_css)
page = page.replace('/*CSS*/', css, 1)
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(page)
print(out, len(page.encode()))
