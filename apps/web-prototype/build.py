"""Inline the shared packages, three.js, the fonts, the web client and the content JSON into one HTML file."""
import base64
import hashlib
import json
import pathlib
import re

here = pathlib.Path(__file__).parent
root = here.parent.parent
core = root / 'packages' / 'chess-core' / 'src'
content = root / 'packages' / 'content'
src = here / 'src'
vendor = here / 'vendor'

SCRIPTS = [
    core / 'engine.js',
    core / 'coach.js',
    core / 'mentor.js',
    core / 'mates.js',
    core / 'xiangqi.js',
    src / 'i18n.js',
    vendor / 'three.bundle.js',
    src / 'kit3d.js',
    src / 'pieces3d.js',
    src / 'avatars3d.js',
    src / 'billboards.js',
    src / 'landmarks3d.js',
    src / 'suites3d.js',
    src / 'world3d.js',
    src / 'press.js',
    src / 'rooms3d.js',
    src / 'break3d.js',
    src / 'fx3d.js',
    src / 'wins3d.js',
    src / 'trails3d.js',
    src / 'elements3d.js',
    src / 'fall3d.js',
    src / 'scene.js',
    src / 'board2d.js',
    src / 'xiangqi3d.js',
    src / 'art.js',
    src / 'live.js',
    src / 'progress.js',
    src / 'audio.js',
    src / 'net.js',
    src / 'wsroom.js',
    src / 'relay.js',
    src / 'places.js',
    src / 'club.js',
    src / 'tips.js',
    src / 'minigames.js',
    src / 'rules.js',
    src / 'router.js',
    src / 'course.js',
    src / 'app.js',
]
EXPORTS = re.compile(r"^if \(typeof module !== 'undefined'\) module\.exports = \w+;\s*$", re.M)


def data(name, file):
    value = json.loads((content / file).read_text())
    return 'const %s = %s;' % (name, json.dumps(value, separators=(',', ':'), ensure_ascii=False))


parts = [
    data('CHACKLATE_CATALOG', 'catalog.json'),
    data('CHACKLATE_LESSONS', 'lessons.json'),
    data('CHACKLATE_PUZZLES', 'puzzles.json'),
    data('CHACKLATE_OPENINGS', 'openings.json'),
    data('CHACKLATE_ENDGAMES', 'endgames.json'),
    data('CHACKLATE_SEASONS', 'seasons.json'),
    data('CHACKLATE_MISSIONS', 'missions.json'),
    data('CHACKLATE_STORE', 'store.json'),
    data('CHACKLATE_VOICE', 'voice.json'),
    data('CHACKLATE_CAMPAIGN', 'campaign.json'),
    data('CHACKLATE_GUIDE', 'guide.json'),
    data('CHACKLATE_VARIANTS', 'variants.json'),
    data('CHACKLATE_PLACEMENT', 'placement.json'),
    data('CHACKLATE_TRAINERS', 'trainers.json'),
    data('CHACKLATE_PHASES', 'phases.json'),
]
# What Rooky says about each Collection item. A chess set from an era plays the website's recording of
# its pitch (pitch/site/<key>.mp3, served from apps/website/audio), so each pitch is recorded once.
site = here.parent / 'website'
coach = json.loads((content / 'campaign.json').read_text())['coach']['name']
site_lines = json.loads((site / 'guide.json').read_text())['lines']
site_said = json.loads((site / 'audio' / 'index.json').read_text())['lines']
pitch = {}
for key, line in json.loads((content / 'pitches.json').read_text())['lines'].items():
    if isinstance(line, dict):
        text = site_lines[line['site']].replace('{coach}', coach)
        assert site_said[line['site']]['text'] == text, 'the website clip %s says something else' % line['site']
        pitch[key] = {'text': text, 'src': 'pitch/site/%s.mp3' % line['site']}
    else:
        pitch[key] = {'text': line, 'src': 'pitch/%s.mp3' % key}
parts.append('const CHACKLATE_PITCH = %s;' % json.dumps(pitch, separators=(',', ':'), ensure_ascii=False))
# UI strings: one file per area, every language side by side (src/i18n.js reads them).
# "check" lists the languages still waiting for a native speaker's read; the game doesn't need it.
strings = {f.stem: {k: {l: v for l, v in e.items() if l != 'check'} for k, e in json.loads(f.read_text()).items()}
           for f in sorted((content / 'i18n').glob('*.json'))}
parts.append('const CHACKLATE_STRINGS = %s;' % json.dumps(strings, separators=(',', ':'), ensure_ascii=False))
# Fonts for non-Latin scripts, added to the page only when such a language is chosen. Only the
# scripts of the languages on offer (READY in src/i18n.js) are packed, so unused fonts cost nothing.
ready = re.search(r"const READY = \[([^\]]*)\]", (here / 'src' / 'i18n.js').read_text()).group(1)
scripts = {'hi': 'deva', 'ar': 'arab', 'ur': 'arab', 'bn': 'beng', 'ru': 'cyrl'}
packed = sorted({scripts[l] for l in re.findall(r"'(\w+)'", ready) if l in scripts})
parts.append('const CHACKLATE_SCRIPT_FONTS = %s;' % json.dumps({k: (vendor / ('fonts-%s.css' % k)).read_text() for k in packed}))
# Longer content (lessons, stories, openings, rules, set stories) in each language, keyed by the
# English; src/i18n.js text() and watch() read it. Made from tools/i18n-text.js's list.
text = {f.stem: json.loads(f.read_text()) for f in sorted((content / 'i18n' / 'text').glob('*.json'))}
for t in text.values():
    t.pop('_meta', None)
parts.append('const CHACKLATE_TEXT = %s;' % json.dumps(text, separators=(',', ':'), ensure_ascii=False))
# The carved names on the Xiangqi pieces and the river: a Noto Serif SC cut of just those 18
# characters (SIL Open Font License 1.1, (c) Google LLC), loaded by xiangqi3d.js.
parts.append("const CHACKLATE_XQ_FONT = 'data:font/ttf;base64,%s';" % base64.b64encode((vendor / 'xiangqi-han.ttf').read_bytes()).decode())
# Card pictures of sets, boards and rooms are cached in the browser under this id, so any
# change to the 3D code or the catalog draws them again.
# (meshes/tst*.txt are scratch packs for trying a set, tools/model/README.md: never committed,
# so they stay out of the id and the committed build matches a clean checkout)
# A pack is meshes/<pack>.bin (tools/model/pack.py's version 2) or, from before, <pack>.txt; the
# page is told which each is (CHACKLATE_PACKS), so it asks for the right file first time. A .bin
# pack goes beside the page as <pack>.wasm: artifacts serve only known file types, and .wasm is
# the one that is served as raw bytes (it is not WebAssembly; the page reads it as an ArrayBuffer).
# Trial packs (tst*) are copied beside the page for tools/model/shots.js but stay out of the list and the id.
# Which sets are on the web in 3D. The owner gave the web game room for about 20 sets in true 3D
# (2026-12-10: the free sets, the nine Journey sets and the eight unlocked by level 10, and Forest);
# every set keeps its mesh: line for the app, and a set whose pack is not on the page shows its
# coded pieces on the web (the page is told, CHACKLATE_OFF, so it does not ask for the pack).
WEB = {'regency', 'staunton', 'pharaoh', 'olympian', 'imperial', 'maharaja', 'dynasty', 'murano', 'ruby-pearl',
       'tsarina', 'manhattan', 'sarsen', 'marble', 'norse', 'robots', 'harappa', 'inca', 'sunshadow', 'cocoa-gilt',
       'forest'}
# Packs already live on the web for sets outside the 20. They stay until one of the 20 needs the
# room: the sets lead takes one off (and tells its thread) when a new pack of the 20 would not fit.
KEEP = {'navy', 'elemental1', 'lumen1', 'clockwork1', 'astral1', 'neon1', 'figures2', 'india2', 'sounion'}


def set_packs(js):
    """{set id: pack} from the game's sets: each mesh: line belongs to the set opened above it"""
    out, cur = {}, None
    for line in js.splitlines():
        m = re.match(r"^\s{2,8}'?([a-z][\w-]*)'?:\s*\{", line)
        if m:
            cur = m.group(1)
        for p in re.findall(r"\bmesh:\s*'([A-Za-z0-9_-]+)'", line):
            out[cur] = p
    return out


uses = set_packs((src / 'pieces3d.js').read_text())
web = {p for sid, p in uses.items() if sid in WEB} | (KEEP & set(uses.values()))
every, packs = {}, {}
# A finished room (src/rooms3d.js, tools/room/) is a pack too: meshes/room-<room id>.bin.
rooms = {f.stem[5:]: f for f in sorted((here / 'meshes').glob('room-*.bin'))}
# The effects' films (src/fx3d.js, tools/fx/): meshes/fx-<name>.webp, fire and smoke played back like film.
films = {f.stem: f for f in sorted((here / 'meshes').glob('fx-*.webp'))}
every.update(films)
# The effects' pictures on their cards (app.js fxPack, tools/fx/cards.js): meshes/fxcards-<capture|victory|trail>.bin.
cards = {f.stem: f for f in sorted((here / 'meshes').glob('fxcards-*.bin'))}
every.update(cards)
for f in sorted((here / 'meshes').glob('*.txt')) + sorted((here / 'meshes').glob('*.bin')):
    if f in rooms.values():
        every[f.stem] = f
    elif f.stem in cards:
        pass
    elif f.name.startswith('tst'):
        every[f.stem] = f
    elif f.stem in web:
        every[f.stem] = packs[f.stem] = f
    else:
        print('pack %s: %s, kept off the web page' % (f.name, 'for %s, not on the web' % ', '.join(sorted(k for k, v in uses.items() if v == f.stem))
                                                       if f.stem in uses.values() else 'no set points at it'))
off = sorted(set(uses.values()) - set(packs))
look = hashlib.sha1(b''.join((src / f).read_bytes() for f in ('kit3d.js', 'pieces3d.js', 'billboards.js', 'landmarks3d.js', 'world3d.js', 'press.js', 'rooms3d.js', 'scene.js')) + (content / 'catalog.json').read_bytes()
                    + b''.join(packs[k].read_bytes() for k in sorted(packs)) + b''.join(f.read_bytes() for f in list(rooms.values()) + sorted((here / 'meshes').glob('room-*.webp')))).hexdigest()[:12]
parts.append("const CHACKLATE_LOOK_ID = '%s';" % look)
parts.append('const CHACKLATE_PACKS = %s;' % json.dumps({k: f.suffix[1:] for k, f in sorted(packs.items())}, separators=(',', ':')))
parts.append('const CHACKLATE_OFF = %s;' % json.dumps(off, separators=(',', ':')))
parts.append('const CHACKLATE_ROOMS = %s;' % json.dumps({k: f.stem for k, f in rooms.items()}, separators=(',', ':')))
# The crest (the rendered gold knight, shared with the website), inlined so the game stays one file.
parts.append("const CHACKLATE_CREST = 'data:image/webp;base64,%s';" % base64.b64encode((src / 'crest.webp').read_bytes()).decode())
# Menu pictures rendered from the game's 3D pieces and era paintings (tools/shoot-art.js, then
# tools/art-webp.py): the gold pieces for the medals, each era's view, keyed by its landmark, and the
# 3D avatars (animal busts and emblems), keyed by their art name, and the 3D avatar frames.
uri = lambda f: 'data:image/webp;base64,' + base64.b64encode(f.read_bytes()).decode()
landmarks = {e['id']: e['landmark'] for e in json.loads((content / 'campaign.json').read_text())['eras']}
art = {'piece': {}, 'view': {}, 'avatar': {}, 'frame': {}, 'ui': {}, 'era': {}}
for f in sorted((src / 'art').glob('*.webp')):
    kind, name = f.stem.split('-', 1)
    art[kind][landmarks.get(name, name) if kind == 'view' else name] = uri(f)
parts.append('const CHACKLATE_ART = %s;' % json.dumps(art, separators=(',', ':')))
# The passport stamps: the website's nine place badges (apps/website/tools/place-icons.js), one per era.
import subprocess
stamps = json.loads(subprocess.run(['node', '-e', "const P=require(process.argv[1]);const o={};for(const id of P.ids)o[id]=P.icon(id);console.log(JSON.stringify(o))", str(site / 'tools' / 'place-icons.js')], check=True, capture_output=True, text=True).stdout)
parts.append('const CHACKLATE_STAMPS = %s;' % json.dumps({k: 'data:image/svg+xml;base64,' + base64.b64encode(v.encode()).decode() for k, v in stamps.items()}, separators=(',', ':')))
# The brands' own artwork for the Times Square billboards (src/billboards.js): the
# Nibbland logo and the Jong Club wordmark (the crest is CHACKLATE_CREST above).
ads = {'nibbland': uri(src / 'ads' / 'nibbland-logo.webp'),
       'jongclub': 'data:image/svg+xml;base64,' + base64.b64encode((src / 'ads' / 'jongclub-wordmark.svg').read_bytes()).decode(),
       'aertrip': 'data:image/svg+xml;base64,' + base64.b64encode((src / 'ads' / 'aertrip-logo.svg').read_bytes()).decode()}
parts.append('const CHACKLATE_ADS = %s;' % json.dumps(ads, separators=(',', ':')))
# The piece sound packs: real recordings, one short MP3 per pack (tools/sfx.py makes them).
sfx_index = json.loads((here / 'sfx' / 'index.json').read_text())
sfx = {k: {'mp3': base64.b64encode((here / 'sfx' / (k + '.mp3')).read_bytes()).decode(), 'clips': v} for k, v in sfx_index.items()}
parts.append('const CHACKLATE_SFX = %s;' % json.dumps(sfx, separators=(',', ':')))
for path in SCRIPTS:
    parts.append('// ---- %s ----\n%s' % (path.name, EXPORTS.sub('', path.read_text())))
# The build id on the version line in Settings: a hash of everything inlined above.
parts.insert(0, "const CHACKLATE_BUILD = '%s';" % hashlib.sha1('\n'.join(parts).encode()).hexdigest()[:7])
code = '\n'.join(parts)
assert '</script' not in code.lower()

# The styles, in cascade order: the fonts, the shared style guide's tokens, language rules and
# components (packages/style, also used by the website), the game's UI kit (packages/style/kit.css,
# the game's own parts in both looks), the game's screens, the menu system, and last the shared
# utility classes. Styles live in these files, never in the page or in style="" attributes.
style = root / 'packages' / 'style'
css = '\n'.join(f.read_text() for f in (vendor / 'fonts.css', style / 'tokens.css', style / 'i18n.css', style / 'components.css', style / 'kit.css', src / 'game.css', src / 'menu.css', style / 'utilities.css'))
assert '</style' not in css.lower()
html = (src / 'shell.html').read_text().replace('/*CSS*/', css).replace('/*SCRIPTS*/', code)
out = here / 'dist' / 'chackmate.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html)
print(out, len(html))
# The packs of sets modelled in Blender (tools/model/) are fetched beside the page: dist/meshes/
# (a .bin pack as .wasm, see above).
import shutil
served = lambda f: f.stem + ('.wasm' if f.suffix == '.bin' else f.suffix)
for stale in sorted((out.parent / 'meshes').glob('*')) if (out.parent / 'meshes').exists() else []:
    if stale.stem not in every or stale.name != served(every[stale.stem]):
        stale.unlink()      # a pack that moved from .txt to .bin, or left the web: only what the page asks for stays
(out.parent / 'meshes').mkdir(exist_ok=True)
for f in sorted((here / 'meshes').glob('room-*.webp')):          # a finished room's card
    if f.stem in every:
        shutil.copyfile(f, out.parent / 'meshes' / f.name)
for f in (every[k] for k in sorted(every)):
    shutil.copyfile(f, out.parent / 'meshes' / served(f))
    print(out.parent / 'meshes' / served(f), f.stat().st_size)
