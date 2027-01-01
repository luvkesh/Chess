"""Build the marketing site into one self-contained HTML file.

    python3 apps/website/build.py                 # apps/website/index.html, served by the game server at /
    python3 apps/website/build.py --preview DIR   # a copy for hosting anywhere else (index, privacy and terms)

Everything is inlined: the game's fonts, the pictures in img/, the flat art drawn by the game's
art.js and the facts from packages/content. The page makes no third-party requests and sets no
cookies, which matters for a site aimed at children and their parents.
"""
import argparse
import base64
import json
import pathlib
import re
import subprocess
import urllib.parse
from html.parser import HTMLParser

here = pathlib.Path(__file__).parent
root = here.parent.parent
content = root / 'packages' / 'content'
game = root / 'apps' / 'web-prototype'

# The instrument each room's music is played on (apps/web-prototype/src/audio.js MOODS).
MUSIC = {'nile': 'Harp', 'athens': 'Lyre', 'roma': 'Horns', 'mughal': 'Sitar', 'ming': 'Guzheng',
         'venice': 'Harpsichord', 'paris': 'Harp', 'winter': 'Celesta', 'deco': 'Electric piano'}
# Strength of each animal friend, matching the engine's levels.
RANGES = ['250–500', '500–800', '800–1100', '1100–1400', '1400–1700', '1700–2000', '2000–2300', 'Full strength']
# One short line on how each friend plays, from their blurb in campaign.json.
PLAYS = {
    'truffle': 'Brand new, and leaves pieces where you can take them.',
    'bramble': 'Builds calmly, one piece at a time, and avoids tricks.',
    'zippy': 'Races into attack, sometimes a little too fast.',
    'shelly': 'Defends well and loves a long, patient endgame.',
    'rocco': 'Sets sneaky traps. Look twice before you grab a piece!',
    'ivy': 'Sees far across the board and makes patient plans.',
    'onyx': 'Calculates deeply and loves a surprise sacrifice.',
    'ember': 'Thinks the longest and plays the very best moves.',
}
STAGES = {'tale': 'Story', 'lesson': 'Lesson', 'puzzles': 'Puzzles', 'endgame': 'Endgame', 'champion': 'Champion'}
# The world wonder each era's table looks out on.
LANDMARKS = {'egypt': 'The Pyramids of Giza', 'greece': 'The Parthenon', 'rome': 'The Colosseum', 'mughal': 'The Taj Mahal',
             'ming': 'The Hall of Supreme Harmony', 'venice': 'The Grand Canal and the Rialto', 'paris': 'The Eiffel Tower',
             'russia': 'The Savior on Spilled Blood', 'deco': 'Times Square'}
# Pedestal velvet and sheen for each era set, as in tools/shoot.js.
FELT = {'egypt': ('#1d2f7a', '#7f9cff'), 'greece': ('#2a5a7a', '#9cd2ff'), 'rome': ('#4a1840', '#ff9cd8'), 'mughal': ('#0e5a52', '#9fe0cc'),
        'ming': ('#8a1e16', '#ffb09c'), 'venice': ('#14506a', '#9cdcff'), 'paris': ('#4a1426', '#ffb0c4'), 'russia': ('#13563a', '#9fe0bc'), 'deco': ('#2a2a36', '#c8c8e0')}
# The game's own 3D renderer, so the page shows the real tables, sets and rooms live.
SCENE = [game / 'vendor' / 'three.bundle.js'] + [game / 'src' / n for n in ('kit3d.js', 'pieces3d.js', 'billboards.js', 'landmarks3d.js', 'suites3d.js', 'world3d.js', 'press.js', 'rooms3d.js', 'fall3d.js', 'scene.js')]
EXPORTS = re.compile(r"^if \(typeof module !== 'undefined'\) module\.exports = \w+;\s*$", re.M)
# The two items each tab of the details showcase plays, one after the other. None of them is
# the item on the tab's own medal, and no item shows twice.
FX_DEMOS = {
    'capture': ['capture.cocoa-nibs.v1', 'capture.frost.v1'],
    'victory': ['victory.lightning-storm.v1', 'victory.fireworks.v1'],
    'trail': ['trail.rainbow.v1', 'trail.mint.v1'],
    'clock': ['clock.ice.v1', 'clock.ruby.v1'],
    'avatar': ['avatar.ember.v1', 'avatar.bao.v1'],
    'frame': ['frame.ruby.v1', 'frame.ember.v1'],
}

LINKS = {
    'server': {'PLAY': '/play', 'PARENT': '/parent', 'PRIVACY': '/privacy', 'TERMS': '/terms', 'PITCHES': '/pitch/site/', 'FX': '/fx/', 'FILM': '/film/'},
    'preview': {'PLAY': 'https://chackmate.chacklate.com/', 'PARENT': 'privacy.html#rights',
                'PRIVACY': 'privacy.html', 'TERMS': 'terms.html', 'PITCHES': 'audio/', 'FX': 'fx/', 'FILM': 'film/'},
}


def load(name):
    return json.loads((content / name).read_text())


# What a board's squares and frame are made of (world3d.js BOARDS), in the plaque's words.
FIELD = {'wood': 'Wood squares', 'lacquer': 'Lacquer squares', 'marble': 'Marble squares', 'lapis': 'Lapis lazuli squares', 'stone': 'Stone squares',
         'clay': 'Terracotta squares', 'chisel': 'Chiselled stone squares', 'nacre': 'Mother-of-pearl squares', 'aventurine': 'Aventurine glass squares',
         'glass': 'Glass squares', 'glacier': 'Glacier ice squares', 'gearwork': 'Engraved wood squares'}
FRAME = {'wood': 'Wood frame', 'lacquer': 'Lacquer frame', 'marble': 'Marble frame', 'stone': 'Stone frame', 'malachite': 'Malachite frame', 'raw': 'Rough-hewn frame'}


def facts():
    """Each set's era and year (pieces3d.js SETS) and each board's materials (world3d.js BOARDS), for the plaque's chips."""
    out = {}
    src = (game / 'src' / 'pieces3d.js').read_text()
    for m in re.finditer(r"id: '([\w-]+)', name: (?:'[^']*'|\"[^\"]*\"), era: '((?:[^'\\]|\\.)*)', year: '([^']*)'", src):
        out['set:' + m.group(1)] = [m.group(2).replace("\\'", "'"), m.group(3)]
    src = (game / 'src' / 'world3d.js').read_text()
    for m in re.finditer(r"^\s+([\w-]+): \{ name: '[^']*', field: \{ type: '(\w+)'.*?frame: \{ type: '(\w+)'", src, re.M):
        out['board:' + m.group(1)] = [FIELD[m.group(2)], FRAME[m.group(3)]]
    return out


def set_tints():
    """Each era set's signature colour, read from the 3D code so the cards match the game."""
    src = (game / 'src' / 'pieces3d.js').read_text()
    tints = dict(re.findall(r"^\s*'([\w-]+)': \{ tint: '(#[0-9a-f]{6})'", src, re.M))
    tints.update(re.findall(r"id: '([\w-]+)', name: [^\n]*?tint: '(#[0-9a-f]{6})'", src))
    return tints


def mix(a, b, t):
    pa = [int(a[i:i + 2], 16) for i in (1, 3, 5)]
    pb = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return '#' + ''.join('%02x' % round(x + (y - x) * t) for x, y in zip(pa, pb))


def site_data():
    campaign, catalog = load('campaign.json'), load('catalog.json')
    items = {i['data'].get('set') or i['data'].get('room'): i for i in catalog['items'] if i['category'] in ('pieces', 'room')}
    tints = set_tints()
    eras = []
    for e in campaign['eras']:
        s, r = items[e['set']], items[e['room']]
        tint = tints[e['set']]
        eras.append({
            'id': e['id'], 'name': e['name'], 'title': e['title'], 'when': e['when'], 'place': e['place'], 'access': e['access'],
            'coach': {'name': e['coach']['name'], 'full': e['coach']['full'], 'hello': e['coach']['hello']},
            'tale': e['stages'][0]['pages'][0],
            'stages': [{'kind': STAGES[st['kind']], 'title': st['title']} for st in e['stages']],
            'board': e['board'], 'landmark': LANDMARKS[e['id']],
            'set': {'id': e['set'], 'name': s['name'], 'desc': s['desc'], 'tint': mix(tint, '#000000', 0.35), 'glow': mix(tint, '#ffffff', 0.18),
                    'felt': FELT[e['id']][0], 'sheen': FELT[e['id']][1]},
            'room': {'id': e['room'], 'name': r['name'], 'desc': r['desc']},
            'music': MUSIC[e['room']],
        })
    opponents = [{'id': o['id'], 'name': o['name'], 'animal': o['animal'].capitalize(),
                  'range': RANGES[o['level']], 'blurb': o['blurb'], 'plays': PLAYS[o['id']], 'hello': o['hello'],
                  'colors': [mix(o['colors'][0], '#000000', 0.55), mix(o['colors'][1], '#000000', 0.45)]} for o in campaign['opponents']]
    cats = {}
    for i in catalog['items']:
        cats[i['category']] = cats.get(i['category'], 0) + 1
    counts = {
        'eras': len(eras), 'lessons': len(load('lessons.json')['lessons']), 'puzzles': len(load('puzzles.json')),
        'openings': len(load('openings.json')['openings']), 'endgames': len(load('endgames.json')['endgames']),
        'items': len(catalog['items']), 'sets': cats['pieces'], 'boards': cats['board'], 'rooms': cats['room'],
        'tiers': load('seasons.json')['seasons'][0]['tiers'],
    }
    counts['showroom'] = counts['sets'] + counts['boards'] + counts['rooms']   # what Collect's line names (not avatars or effects)
    # the details showcase: how many of each kind there are to collect ("None" is not one)
    for c in FX_DEMOS:
        counts['fx_' + c] = sum(1 for i in catalog['items'] if i['category'] == c and '.none.' not in i['id'])
    return eras, opponents, counts, campaign['coach'], showroom(campaign, catalog)


ACHIEVEMENTS = {'beat-wall': 'Beat Shelly the Tortoise', 'streak-7': 'Play seven days in a row'}


def showroom(campaign, catalog):
    """Every set, board and place for the Collect showroom: name, era line, material note, how you get it."""
    eras = {e['id']: e for e in campaign['eras']}
    season = {x['id']: x['name'] for x in load('seasons.json')['seasons']}
    tints = set_tints()
    known = facts()
    out = {'sets': [], 'boards': [], 'places': []}
    for it in catalog['items']:
        cat = {'pieces': 'sets', 'board': 'boards', 'room': 'places'}.get(it['category'])
        if not cat:
            continue
        u, line, how, icon, prem = it['unlock'], 'A Chackmate classic', '', 'gift', False
        if u['type'] == 'free':
            how = 'Yours from the start'
        elif u['type'] == 'level':
            how, icon = 'Reach level %d' % u['level'], 'star'
        elif u['type'] == 'journey':
            e = eras[u['era']]
            line, icon = '%s · %s' % (e['name'], e['when']), 'trophy'
            how, prem = 'Beat %s in %s' % (e['coach']['full'], e['place'].split(',')[0]), e['access'] == 'premium'
        elif u['type'] == 'premium':
            line, how, icon = 'The Premium collection', 'Premium', 'crown'
        elif u['type'] == 'season':
            line, icon = '%s season' % season[u['season']], 'leaf'
            how = '%s season, free track' % season[u['season']] if u['track'] == 'free' else '%s season pass' % season[u['season']]
        elif u['type'] == 'achievement':
            how, icon = ACHIEVEMENTS[u['achievement']], 'trophy' if u['achievement'].startswith('beat') else 'flame'
        d = it['data']
        tint = tints.get(d.get('set') or '', '#6a4a2c') if cat == 'sets' else {'boards': '#5a3c22', 'places': '#2c3a52'}[cat]
        felt = FELT.get(u.get('era'), ('#3a2414', '#c8a47a')) if cat == 'sets' else None
        # the plaque's facts as chips, each with its icon; a fact the line above already gives is left out
        facts_ = known.get('set:' + d['set'] if cat == 'sets' else 'board:' + d['board'] if cat == 'boards' else '', [])
        chips = [[k, f] for k, f in zip(('place', 'date') if cat == 'sets' else ('squares', 'frame'), facts_) if f not in line]
        out[cat].append({'tint': mix(tint, '#000000', 0.35), 'glow': mix(tint, '#ffffff', 0.18), 'felt': felt, 'key': 'item-%s-%s' % (cat, it['id'].split('.')[1]), 'name': it['name'], 'desc': it['desc'], 'line': line, 'how': how, 'icon': icon, 'prem': prem,
                         'chips': chips, 'set': d.get('set'), 'board': d.get('board'), 'room': d.get('room'), 'era': u.get('era')})
    return out


STAR = '<svg class="star" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.8l2.7 5.9 6.4.7-4.8 4.3 1.3 6.3L12 16.8 6.4 20l1.3-6.3L2.9 9.4l6.4-.7z"/></svg>'


def rank_road():
    """The Progress chapter's rank road: each chess rank of the game's level road (progress.js RANKS)
    with the level it starts at and its emblem (img/ic-rank-<rank>, tools/shoot.js ranks)."""
    src = (game / 'src' / 'progress.js').read_text()
    table = json.loads(re.search(r'const RANKS = (\[\[.*?\]\]);', src, re.S).group(1).replace("'", '"'))
    out = []
    for level, rank, step in table:
        if step > 1:
            continue
        top = rank == 'grandmaster'   # no steps; it gains a gold star every few levels past the end of the road
        out.append('<li%s><span class="medal"><img src="@@IMG:ic-rank-%s@@" alt="" width="120" height="120" loading="lazy"></span><b>%s</b><small>%sLevel %d</small></li>'
                   % (' class="top"' if top else '', rank, rank.capitalize(), STAR if top else '', level))
    return ''.join(out)


def film_of(name, ids, still):
    """What the page's film player (src/film.js) needs to know of a film's stills and of the cameras they were taken
    with: film/<name>.json, written by tools/film/maps.py. Every still has to be there, for wide and for tall screens."""
    shapes = json.loads((here / 'film' / (name + '.json')).read_text())
    assert shapes['ids'] == ids, 'film/%s.json was made for other places: see film in README.md' % name
    for shape in ('wide', 'tall'):
        for f in ['%s-%s-%s.webp' % (still, i, shape) for i in ids] + ['%s-%s.webp' % (name, shape)]:
            assert (here / 'film' / f).exists(), 'missing film/%s: see film in README.md' % f
    return {k: shapes[k] for k in ('wide', 'tall')}


def ages():
    """The first screen's nine ages (src/ages.js) in the order of their years: for each its name and sight, and
    a bead on the line. The one the page opens with (data-first) is there before any script runs."""
    def year(e):
        n = int(re.search(r'\d+', e['when']).group(0))
        return -n if 'BC' in e['when'] else n
    eras = sorted(load('campaign.json')['eras'], key=year)
    first = re.search(r'id="ages"[^>]* data-first="(\w+)"', (here / 'src' / 'index.html').read_text()).group(1)
    names = ''.join('<span class="age"%s>%s · <b>%s</b></span>' % ('' if e['id'] == first else ' hidden', e['name'], LANDMARKS[e['id']]) for e in eras)
    beads = ''.join('<li><button type="button" data-age="%s" aria-label="%s · %s" data-tip="%s|%s"%s><span>%s</span></button></li>' % (e['id'], e['name'], e['when'], e['name'], e['when'], ' aria-current="true"' if e['id'] == first else '', e['when']) for e in eras)
    shapes = film_of('ages', [e['id'] for e in eras], 'age')
    script = re.sub(r'/\*SHAPES\*/.*?/\*END\*/', lambda m: json.dumps(shapes, separators=(',', ':')), (here / 'src' / 'ages.js').read_text())
    return names, beads, script


def home_place():
    """The room, board and set every player starts with (catalog.json defaults, one suite): the Grand
    Cocoa Salon, where the page's puzzles are solved. Shaped like an era, so the table can stand there."""
    catalog = load('catalog.json')
    pick = {k: next(i for i in catalog['items'] if i['id'] == catalog['defaults'][k]) for k in ('room', 'board', 'pieces')}
    room = pick['room']
    return {'id': room['data']['room'], 'name': room['name'], 'board': pick['board']['data']['board'],
            'set': {'id': pick['pieces']['data']['set'], 'name': pick['pieces']['name']},
            'room': {'id': room['data']['room'], 'name': room['name'], 'desc': room['desc']}}



def posters():
    """The pictures that stand in for the live table until it is drawn, and for good where WebGL is missing: of the
    coach's place and of the puzzles' (the other eras' heroes in img/ are the game's, see its tools/art-webp.py)."""
    return [re.search(r"var HERO = '(\w+)'", (here / 'src' / 'index.html').read_text()).group(1) + '-hero', home_place()['id'] + '-hero']


def data_uri(path):
    kind = {'.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml'}[path.suffix]
    return 'data:%s;base64,%s' % (kind, base64.b64encode(path.read_bytes()).decode())


# Clips fetched beside the page when they are needed, not carried inside it: the piece pitches, the
# details tabs, the late sections, and every clip in another language (a visitor hears one language,
# and five of them made the page half as heavy again).
BESIDE = ('earn', 'pricing', 'about')
PART = 2   # MB of sound the preview fetches at a time (main)
PAGE = 2 ** 24 - 2 ** 12   # bytes: the Claude preview's host takes a page of 16 MiB, the head it adds included


def beside(key):
    return key.startswith(('item-', 'fx-')) or key in BESIDE


def web_packs():
    """The game's web list (apps/web-prototype/build.py; the owner gave the web about 20 sets in true
    3D on 2026-12-10, and every other set shows its coded pieces there): the mesh packs the web
    game's page carries, the packs it leaves off (CHACKLATE_OFF), and the packs of its finished
    rooms (CHACKLATE_ROOMS). Read from that built page, so the site shows each set and room as the
    web game does; build the game first."""
    page = (game / 'dist' / 'chackmate.html').read_text()

    def const(name):
        m = re.search(r'\bconst %s = ([^;]*);' % name, page)
        assert m, '%s is not in the game page: run python3 apps/web-prototype/build.py first' % name
        return json.loads(m.group(1))
    return set(const('CHACKLATE_PACKS')), const('CHACKLATE_OFF'), const('CHACKLATE_ROOMS')


def set_packs():
    """The mesh pack each set asks for (`mesh` in the game's pieces3d.js), by the set's id; None for a
    set the game's code draws (Ming China's)."""
    src, out = (game / 'src' / 'pieces3d.js').read_text(), {}
    for sid, entry in re.findall(r"^    '?([\w-]+)'?: \{(.*?)(?=^    \S)", src, re.S | re.M):
        pack = re.search(r"\bmesh: '(\w+)'", entry)
        out[sid] = pack.group(1) if pack else out.get(sid)
    return out


def table_packs():
    """The mesh packs of the sets that stand on the page's live table: the one every player starts with
    and the nine eras'. Every other pack is drawn by the showroom's stage alone."""
    of = set_packs()
    return {of[sid] for sid in {home_place()['set']['id']} | {e['set'] for e in load('campaign.json')['eras']}} - {None}


def preview_packs(out, packs=None, quality=90):
    """The mesh packs the live table and the showroom's stage fetch beside the preview page, each in
    tools/model/pack.py's version 2 as meshes/<pack>.wasm (the name the page asks for first, since
    artifacts serve no .bin), with each texture 2048 px wide or more at half size. The sculpted sets'
    maps (4096 x 2048 colour, 2048 x 1024 normal, roughness and glow) are most of each pack; the game
    and the site the game server serves keep the full maps. Left out is only what nothing on the page
    draws: a set in a pack that no set asks for any more, and in a pack only the showroom needs the
    table's lighter meshes ('play': the stage draws every piece at 'show'). A finished room's pack goes
    along as it is. fit_preview writes some of them again (packs) at a lower texture quality."""
    import io
    import sys
    from concurrent.futures import ThreadPoolExecutor
    from PIL import Image   # the preview alone needs Pillow and numpy
    sys.path.insert(0, str(game / 'tools' / 'model'))
    sys.dont_write_bytecode = True   # no __pycache__ left in the game's tools
    import pack as mesh

    def half(data, kind):
        im = Image.open(io.BytesIO(data))
        if im.width < 2048:
            return data, kind
        im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, 'WEBP', quality=quality, method=6)
        return buf.getvalue(), 'image/webp'

    def write(f):
        held = mesh.read_pack(str(f))
        sets = {sid: d for sid, d in held.items() if asked.get(sid) == f.stem}
        assert sets, '%s holds no set that asks for it' % f.name
        for d in sets.values():
            if f.stem not in table:
                geo = mesh._raw(d['bin'])
                d['bin'] = mesh._buffer({k: g for k, g in geo.items() if not (k.endswith('.play') and k[:-4] + 'show' in geo)})
            for side in ('w', 'b'):
                if d.get(side):
                    d[side] = {k: half(b, kind) for k, (b, kind) in d[side].items()}
        mesh.write_bin(str(out / 'meshes' / (f.stem + '.wasm')), sets)

    (out / 'meshes').mkdir(exist_ok=True)
    web, _, rooms = web_packs()
    asked, table = set_packs(), table_packs()
    if packs is None:
        for name in rooms.values():
            (out / 'meshes' / (name + '.wasm')).write_bytes((game / 'meshes' / (name + '.bin')).read_bytes())
    files = sorted((game / 'meshes').glob('*.txt')) + sorted((game / 'meshes').glob('*.bin'))
    # Pillow and zlib let go of the interpreter while they work, so the packs are written side by side
    with ThreadPoolExecutor() as pool:
        list(pool.map(write, {f.stem: f for f in files if f.stem in (web if packs is None else packs)}.values()))


def guide(coach, collection):
    """The coach's recorded guide (a clip per section and a pitch per collectible), checked against guide.json and the coach's name."""
    lines = json.loads((here / 'guide.json').read_text())['lines']
    recorded = json.loads((here / 'audio' / 'index.json').read_text())['lines']
    for items in collection.values():
        for it in items:
            assert it['key'] in lines, 'guide.json has no pitch for ' + it['key']
    out = {}
    for key, line in lines.items():
        text = line.replace('{coach}', coach)
        assert recorded.get(key, {}).get('text') == text, 'audio/%s.mp3 says something else; run tools/record-guide.py' % key
        # The section lines are inlined so the tour starts at once; the 60 piece pitches are fetched when
        # needed (the game server serves the clips at /pitch/site/, the preview beside the page).
        src = ('@@PITCHES@@' + key + '.mp3' if beside(key) else
               'data:audio/mpeg;base64,' + base64.b64encode((here / 'audio' / (key + '.mp3')).read_bytes()).decode())
        out[key] = {'text': text, 'cues': recorded[key]['cues'], 'src': src}
    # Rooky in other languages: audio/<lang>/index.json and its clips, recorded from the translated
    # lines. A line with no clip in the visitor's language is read by the device's voice instead.
    for d in sorted(x for x in (here / 'audio').iterdir() if x.is_dir() and (x / 'index.json').exists()):
        said = json.loads((d / 'index.json').read_text())['lines']
        for key, rec in said.items():
            if key in out and (d / (key + '.mp3')).exists():
                out[key].setdefault('langs', {})[d.name] = {'cues': rec['cues'], 'src': '@@PITCHES@@%s/%s.mp3' % (d.name, key)}
    return out


def voices():
    """What each friend and world champion says when picked (tools/record-voices.py): per key, the clip in
    each recorded language, fetched beside the page when the visitor picks it. Checked against today's words."""
    out = {}
    want = {l['key']: l['text'] for l in json.loads(subprocess.run(['node', str(here / 'tools' / 'voice-lines.js'), 'en'], check=True, capture_output=True).stdout)['lines']}
    for d in sorted((here / 'audio' / 'voices').iterdir()) if (here / 'audio' / 'voices').exists() else []:
        said = json.loads((d / 'index.json').read_text())
        for key, rec in said.items():
            if d.name == 'en':
                assert rec['text'] == want.get(key), 'audio/voices/en/%s.mp3 says something else; run tools/record-voices.py' % key
            if (d / (key + '.mp3')).exists():
                out.setdefault(key, {})[d.name] = '@@PITCHES@@voices/%s/%s.mp3' % (d.name, key)
    assert not out or set(out) == set(want), 'record every character: tools/record-voices.py en'
    return out


# The site's languages. English text is the key; i18n/<code>.json maps it to the translation.
# The ten most spoken languages, as in the game (apps/web-prototype/src/i18n.js). Longer content
# shared with the game (set and room descriptions, era names) comes from the game's tables in
# packages/content/i18n/text/<code>.json; i18n/<code>.json holds the site's own text and wins.
ALL_LANGS = [('en', 'English'), ('zh', '中文'), ('hi', 'हिन्दी'), ('es', 'Español'), ('fr', 'Français'), ('ar', 'العربية'),
             ('bn', 'বাংলা'), ('pt', 'Português'), ('ru', 'Русский'), ('ur', 'اردو')]
READY = ['en', 'zh', 'hi', 'es', 'fr', 'ar', 'bn', 'pt', 'ru', 'ur']   # as in the game: a language joins once it is fully translated
LANGS = [l for l in ALL_LANGS if l[0] in READY]
META = {
    'zh': {'dir': 'ltr', 'script': 'Han', 'speech': 'zh-CN'},
    'hi': {'dir': 'ltr', 'script': 'Devanagari', 'speech': 'hi-IN'},
    'es': {'dir': 'ltr', 'script': 'Latin', 'speech': 'es-ES'},
    'fr': {'dir': 'ltr', 'script': 'Latin', 'speech': 'fr-FR'},
    'ar': {'dir': 'rtl', 'script': 'Arabic', 'speech': 'ar-SA', 'fonts': 'arab'},
    'bn': {'dir': 'ltr', 'script': 'Bengali', 'speech': 'bn-IN', 'fonts': 'beng'},
    'pt': {'dir': 'ltr', 'script': 'Latin', 'speech': 'pt-BR'},
    'ru': {'dir': 'ltr', 'script': 'Cyrillic', 'speech': 'ru-RU', 'fonts': 'cyrl'},
    'ur': {'dir': 'rtl', 'script': 'Arabic', 'speech': 'ur-PK', 'fonts': 'arab'},
}
SHOW_MISSING = None
SEP = re.compile(r' · |, |: ')


class Texts(HTMLParser):
    """Every piece of text the visitor can read in the built page: text nodes and the labels a screen reader or tooltip shows."""
    ATTRS = ('aria-label', 'alt', 'title', 'data-tip', 'placeholder')

    def __init__(self):
        super().__init__()
        self.out, self.skip = set(), []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ('script', 'style') or 'data-no-i18n' in a:
            self.skip.append(tag)
        elif not self.skip:
            for k in self.ATTRS:
                for part in (a.get(k) or '').split('|'):
                    self.add(part)

    def handle_endtag(self, tag):
        if self.skip and self.skip[-1] == tag:
            self.skip.pop()

    def handle_data(self, data):
        if not self.skip:
            self.add(data)

    def add(self, text):
        text = ' '.join(text.split())
        if re.search('[A-Za-z]', text):
            self.out.add(text)


def i18n(page, eras, opponents, collection, guide_lines, keep, play):
    """Each translation, with a report of the English the build found and the file does not cover."""
    t = Texts()
    t.feed(page)
    wanted = set(t.out)
    for e in eras:
        wanted |= {e['name'], e['landmark'], e['place'], e['when'], e['coach']['full'], e['coach']['hello']}
    for o in opponents:
        wanted |= {o['animal'], o['plays'], o['range'], o['hello']}
    for items in collection.values():
        for it in items:
            wanted |= {it['desc'], it['line'], it['how']} | {c[1] for c in it['chips']}
    for line in guide_lines.values():
        wanted |= {c['text'] for c in line['cues']}
    # the training modules' puzzles: their names, and an opening's reason from the opening book
    wanted |= {x[k] for l in play['modules'].values() for x in l for k in ('name', 'note') if k in x}
    # Rooky's lesson on the live table: the move names and his line on each move (LESSON in the page script)
    lesson = re.search(r'var LESSON = \[(.*?)\n  \];', page, re.S)
    assert lesson, 'the page script has no LESSON'
    for m in re.finditer(r"\['((?:[^'\\]|\\.)*)', \d+, \d+, -?\d+, '((?:[^'\\]|\\.)*)'\]", lesson.group(1)):
        wanted |= {m.group(1).replace("\\'", "'"), m.group(2).replace("\\'", "'")}
    # what the page script writes later as a whole string (captions, labels, tooltips): the page's tr() translates it as it appears
    script = ''.join(re.findall(r'<script[^>]*>(.*?)</script>', page, re.S))
    said = re.compile(r"(?:\.textContent|\.title|setAttribute\('(?:aria-label|title|data-tip)',)\s*=?\s*(?:[^;'\n]*\?\s*)?'((?:[^'\\]|\\.)*)'(?:\s*:\s*'((?:[^'\\]|\\.)*)')?\s*[;)]")
    wanted |= {g.replace("\\'", "'") for m in said.finditer(script) for g in m.groups() if g and re.search('[A-Za-z]', g)}
    # the puzzle card's words (THEME and MOD) and what Rooky says over the boards: say(['…', '…'])
    quoted = re.compile(r"'((?:[^'\\]|\\.)*)'")
    wanted |= {g.replace("\\'", "'") for m in re.finditer(r"\b(?:name|ask|why): '((?:[^'\\]|\\.)*)'", script) for g in m.groups()}
    wanted |= {g.replace("\\'", "'") for m in re.finditer(r"\bsay\(\[(.*?)\]", script) for g in quoted.findall(m.group(1)) if ' ' in g}
    out = {}
    for code, name in LANGS[1:]:
        shared = content / 'i18n' / 'text' / (code + '.json')
        table = json.loads(shared.read_text()) if shared.exists() else {}
        table.pop('_meta', None)
        own = here / 'i18n' / (code + '.json')
        site = json.loads(own.read_text()) if own.exists() else {}
        meta = dict(META[code], **site.pop('_meta', {}))
        table.update(site)
        # a template like "There are {0} to collect." covers the lines it fills, as the page's own tr() does
        tpl = [(re.compile('^' + re.sub(r'\\\{\d\\\}', '(.+?)', re.escape(k)) + '$'), k) for k in table if '{0}' in k]
        found = lambda x: x in table or x in keep or not re.search('[A-Za-z]', x) or all(found(p) for p in SEP.split(x) if p != x) and bool(SEP.search(x)) \
            or any(all(found(g) for g in m.groups()) for m in (r.match(x) for r, _ in tpl) if m)
        missing = sorted(x for x in wanted if not found(x.strip('“”').rstrip(' ·')))
        if missing:
            print('i18n/%s.json is missing %d strings; the site shows them in English%s' % (code, len(missing), ':' if len(missing) < 60 else ' (python3 build.py --missing %s lists them)' % code))
            if len(missing) < 60 or code == SHOW_MISSING:
                for x in missing:
                    print('  ' + json.dumps(x, ensure_ascii=False))
        out[code] = {'name': name, 'meta': meta, 'table': table}
    return out


def build(target):
    eras, opponents, counts, coach, collection = site_data()
    art = json.loads(subprocess.run(['node', str(here / 'tools' / 'render-art.js')], check=True, capture_output=True, text=True).stdout)
    # art.js hands out URI-encoded SVG; base64 is about half the size, except for SVGs that wrap a
    # base64 picture (the 3D portraits), which stay text with only the characters a URI needs escaped
    prefix = 'data:image/svg+xml;charset=utf-8,'

    def svg_uri(v):
        if not v.startswith(prefix):
            return v
        svg = urllib.parse.unquote(v[len(prefix):])
        b64 = 'data:image/svg+xml;base64,' + base64.b64encode(svg.encode()).decode()
        text = prefix + re.sub(r'[%#"<>\n\r]', lambda m: '%%%02X' % ord(m.group(0)), svg)
        return text if len(text) < len(b64) else b64
    art = {k: svg_uri(v) for k, v in art.items()}
    # only the pictures the page asks for: by name, or by a prefix it builds names from ('coach-' + id)
    tpl = (here / 'src' / 'index.html').read_text() + (here / 'src' / 'site.css').read_text()
    art = {k: v for k, v in art.items() if k in tpl or ("'%s-'" % k.rsplit('-', 1)[0]) in tpl}
    img = {p.stem: data_uri(p) for p in sorted((here / 'img').iterdir()) if p.suffix in ('.webp', '.jpg', '.png', '.svg')}
    img['crest'] = data_uri(game / 'src' / 'crest.webp')  # one crest for game and website (packages/style/README.md)
    home = home_place()
    for e in eras:
        assert 'isle-' + e['id'] in img, 'missing img/isle-%s: see film in README.md' % e['id']
    for poster in posters():
        assert poster in img, 'missing img/%s; run tools/shoot.js %s and tools/to-webp.py' % (poster, poster[:-5])
    play = json.loads((here / 'play.json').read_text())
    play.pop('note', None)
    for m in play['modules']:
        assert m == 'tactics' or 'pz-' + m in img, 'missing img/pz-%s; run tools/shoot-puzzles.js %s' % (m, m)

    page = (here / 'src' / 'index.html').read_text()
    fonts = (game / 'vendor' / 'fonts.css').read_text()
    assert '</style' not in fonts.lower()
    for items in collection.values():
        for it in items:
            assert it['key'] in img, 'missing img/%s; run tools/shoot.js items and tools/to-webp.py' % it['key']
    shown = {k: v for k, v in img.items() if k in posters() or k.startswith(('item-', 'pz-', 'isle-'))}
    if target == 'preview':
        # the preview's host caps a page at 16 MB, so the collection's pictures sit beside it (--preview copies img/item-*)
        shown.update({p.stem: 'img/' + p.name for p in (here / 'img').glob('item-*.*') if p.stem in shown})
        # and so do the icons and the studio's brand pictures (logos, the footer's chocolate band),
        # which the page only ever names in a src
        img = dict(img, **{p.stem: 'img/' + p.name for g in ('ic-*.webp', 'brand-*.webp') for p in (here / 'img').glob(g)})
        # and the table's two posters, the worlds' small pictures and the training modules' puzzle pictures
        beside = {p.stem: 'img/' + p.name for g in [p + '.webp' for p in posters()] + ['isle-*.webp', 'pz-*.webp'] for p in (here / 'img').glob(g)}
        img = dict(img, **beside)
        shown.update({k: v for k, v in beside.items() if k in shown})
    lines = guide(coach['name'], collection)
    catalog = load('catalog.json')
    items = catalog['items']
    fx = {c: [{'id': i['id'], 'name': i['name'], 'data': i['data']} for d in ids for i in items if i['id'] == d] for c, ids in FX_DEMOS.items()}
    # clips recorded from the game's own table (tools/record-fx.js): fx/<id>.mp4, its poster
    # fx/<id>.jpg
    for items in fx.values():
        for i in items:
            if (here / 'fx' / (i['id'] + '.mp4')).exists():
                assert (here / 'fx' / (i['id'] + '.jpg')).exists(), 'missing fx/%s.jpg' % i['id']
                i['clip'] = i['id']
    assert all(len(v) == 2 for v in fx.values()), fx
    # Names stay as they are in every language: the characters, the game, the studio and the
    # names of the sets, boards and rooms (like product names; the approved Hindi keeps them too).
    keep = {coach['name'], coach['full'], 'Chackmate', 'Chacklate LLP'} | {o['name'] for o in opponents} | {e['coach']['name'] for e in eras} | \
        {it['name'] for items in collection.values() for it in items}
    keep |= {i['name'] for v in fx.values() for i in v}
    # The styles: fonts, the shared style guide's tokens and components (packages/style), then the site's own sheet.
    css = fonts + (here / 'vendor' / 'devanagari.css').read_text() + '\n' + (root / 'packages' / 'style' / 'tokens.css').read_text() + '\n' + (root / 'packages' / 'style' / 'components.css').read_text() + '\n' + (here / 'src' / 'site.css').read_text()
    assert '</style' not in css.lower()
    page = page.replace('/*CSS*/', css)
    filled = fill(page, img, art, counts, coach, target)
    langs = i18n(filled, eras, opponents, collection, lines, keep, play)
    # the coach's sentences in each language (one column per language), and the positions to play
    coach_table = json.loads((content / 'i18n' / 'coach.json').read_text())
    coach_strings = {c: {k: v[c] for k, v in coach_table.items() if isinstance(v, dict) and c in v} for c, _ in LANGS[1:]}
    data = 'window.SITE = %s;' % json.dumps({'worldFilm': film_of('worlds', [e['id'] for e in eras], 'world'), 'play': play, 'coachStrings': coach_strings, 'eras': eras, 'home': home, 'opponents': opponents, 'art': art, 'img': shown, 'guide': lines, 'voices': voices(), 'coach': coach['name'], 'collection': collection, 'fx': fx,
                                             'langs': [{'code': c, 'name': n} for c, n in LANGS], 'i18n': langs, 'keep': sorted(keep), 'landmarks': sorted(LANDMARKS.values()),
                                             'fonts': {k: (game / 'vendor' / ('fonts-%s.css' % k)).read_text() for k in sorted({META[c]['fonts'] for c, _ in LANGS if 'fonts' in META.get(c, {})})}},
                                            separators=(',', ':'), ensure_ascii=False)
    data += "document.addEventListener('DOMContentLoaded',function(){[].forEach.call(document.querySelectorAll('img[data-art]'),function(i){i.src=window.SITE.art[i.getAttribute('data-art')];});});"
    assert '</script' not in data.lower()
    scene = '\n'.join(EXPORTS.sub('', p.read_text()) for p in SCENE)
    # the brands' artwork for the Times Square billboards, as the game builds it
    ads_dir = game / 'src' / 'ads'
    ads = {'crest': 'data:image/webp;base64,' + base64.b64encode((game / 'src' / 'crest.webp').read_bytes()).decode(),
           'nibbland': 'data:image/webp;base64,' + base64.b64encode((ads_dir / 'nibbland-logo.webp').read_bytes()).decode(),
           'jongclub': 'data:image/svg+xml;base64,' + base64.b64encode((ads_dir / 'jongclub-wordmark.svg').read_bytes()).decode(),
           'aertrip': 'data:image/svg+xml;base64,' + base64.b64encode((ads_dir / 'aertrip-logo.svg').read_bytes()).decode()}
    scene = 'const CHACKLATE_ADS = %s;\n' % json.dumps(ads, separators=(',', ':')) + scene
    # the sets the web game shows in their coded pieces, so the live table does not ask for their packs,
    # and the rooms it has a finished version of (rooms3d.js)
    _, off, rooms = web_packs()
    scene = 'const CHACKLATE_OFF = %s;\nconst CHACKLATE_ROOMS = %s;\n' % tuple(json.dumps(x, separators=(',', ':')) for x in (off, rooms)) + scene
    assert '</script' not in scene.lower()
    # Tooltips are the game's own, so the site's bubbles look and behave the same.
    tips = EXPORTS.sub('', (game / 'src' / 'tips.js').read_text())
    assert '</script' not in tips.lower()
    # the game's own engine and coach, so the page's puzzles and Rooky's feedback are the real thing
    core = root / 'packages' / 'chess-core' / 'src'
    scene += '\n' + '\n'.join(EXPORTS.sub('', (core / n).read_text()) for n in ('engine.js', 'coach.js'))
    assert '</script' not in scene.lower()
    return fill(page.replace('/*DATA*/', data).replace('/*SCENE*/', scene).replace('/*TIPS*/', tips), img, art, counts, coach, target)


def fill(page, img, art, counts, coach, target):
    page = page.replace('<!--RANKS-->', rank_road())
    names, beads, script = ages()
    page = page.replace('<!--AGE-NAMES-->', names).replace('<!--AGE-BEADS-->', beads).replace('/*FILM*/', (here / 'src' / 'film.js').read_text()).replace('/*AGES*/', script)
    page = page.replace('/*ROOKY*/', (here / 'src' / 'rooky.js').read_text())
    page = re.sub(r'@@IMG:([\w-]+)@@', lambda m: img[m.group(1)], page)
    # a picture the page shows more than once (Rooky's portrait) is written out once; the other
    # <img> tags take it from SITE.art when the page runs (see the script after window.SITE)
    once = set()

    def art_src(m):
        k = m.group(1)
        if k in once and len(art[k]) > 4000:
            return 'data:image/gif;base64,R0lGODlhAQABAAAAACw=" data-art="' + k
        once.add(k)
        return art[k]
    page = re.sub(r'(?<=src=")@@ART:([\w-]+)@@', art_src, page)
    page = re.sub(r'@@ART:([\w-]+)@@', lambda m: art[m.group(1)], page)
    page = re.sub(r'@@N:(\w+)@@', lambda m: str(counts[m.group(1)]), page)
    page = page.replace('@@COACHFULL@@', coach['full']).replace('@@COACH@@', coach['name'])
    ads_dir = game / 'src' / 'ads'
    page = page.replace('@@NIBBLAND@@', 'data:image/webp;base64,' + base64.b64encode((ads_dir / 'nibbland-logo.webp').read_bytes()).decode())
    page = page.replace('@@JONGCLUB@@', 'data:image/svg+xml;base64,' + base64.b64encode((ads_dir / 'jongclub-wordmark.svg').read_bytes()).decode())
    for k, v in LINKS[target].items():
        page = page.replace('@@%s@@' % k, v)
    left = re.findall(r'@@\w+(?::[\w-]+)?@@', page)
    assert not left, left
    return page


def story_rooms():
    """The rooms the page's own story stands in (src/index.html HERO, PUZZLES, JOURNEY): the hero's era,
    the room every player starts in, and the first era of the Journey."""
    campaign = load('campaign.json')
    hero = re.search(r"var HERO = '(\w+)'", (here / 'src' / 'index.html').read_text()).group(1)
    room = {e['id']: e['room'] for e in campaign['eras']}
    return {room[hero], home_place()['room']['id'], campaign['eras'][0]['room']}


def drop_pitches(out, lang):
    """Leave a language's pitches out of the copy. The device's own voice reads them there, as it does
    in the languages that have no recordings."""
    page = (out / 'index.html').read_text()
    at = page.index('window.SITE = ') + len('window.SITE = ')
    site, end = json.JSONDecoder().raw_decode(page, at)
    for key, line in site['guide'].items():
        if key.startswith(('item-', 'fx-')):
            line.get('langs', {}).pop(lang, None)
    (out / 'index.html').write_text(page[:at] + json.dumps(site, separators=(',', ':'), ensure_ascii=False) + page[end:])
    for part in (out / 'audio' / lang).glob('part-*.wasm'):
        part.unlink()


def fit_preview(out, mib):
    """Keep the copy within a host's cap (--max-mib; the Claude preview's host takes 256 MiB a version,
    the story site's Worker has no such cap). Over it, first the packs only the showroom's stage draws
    are written again with lighter textures, a step at a time and no further than needed: a set there
    is a few hundred pixels tall. Then Rooky's pitches go, one language at a time and never the English
    ones (drop_pitches). Should that not be enough, finished rooms are left out, the largest first, and
    the page is told so: those rooms show as the game draws them without their pack. The rooms that only
    the showroom has go before those of the nine worlds, and the ones the story stands in always stay."""
    size = lambda: sum(f.stat().st_size for f in out.rglob('*') if f.is_file())
    if not mib:
        print('preview: %.1f MiB' % (size() / 2 ** 20))
        return
    cap = mib * 2 ** 20
    for quality in (86, 82, 78, 74, 70):
        if size() <= cap:
            break
        print('preview: %.1f MiB, over the host\'s cap: the showroom\'s own sets at texture quality %d' % (size() / 2 ** 20, quality))
        preview_packs(out, web_packs()[0] - table_packs(), quality)
    for lang in ('zh', 'pt', 'fr', 'es', 'hi'):
        if size() <= cap:
            break
        print('preview: %.1f MiB, over the host\'s cap: left out the pitches in %s' % (size() / 2 ** 20, lang))
        drop_pitches(out, lang)
    page = (out / 'index.html').read_text()
    m = re.search(r'const CHACKLATE_ROOMS = (\{[^;]*\});', page)
    rooms, keep, worlds = json.loads(m.group(1)), story_rooms(), {e['room'] for e in load('campaign.json')['eras']}
    for rid in sorted((r for r in rooms if r not in keep), key=lambda r: (r in worlds, -(out / 'meshes' / (rooms[r] + '.wasm')).stat().st_size)):
        if size() <= cap:
            break
        (out / 'meshes' / (rooms.pop(rid) + '.wasm')).unlink()
        print('preview: left out the finished room', rid, '(over the host\'s cap)')
    page = page.replace(m.group(0), 'const CHACKLATE_ROOMS = %s;' % json.dumps(rooms, separators=(',', ':')))
    (out / 'index.html').write_text(page)
    total, heavy = size(), (out / 'index.html').stat().st_size
    assert total <= cap, 'the preview is %.1f MiB, over the %g MiB asked for' % (total / 2 ** 20, mib)
    assert heavy <= PAGE, 'the page is %.2f MiB, over the 16 MiB the preview\'s host takes' % (heavy / 2 ** 20)
    print('preview: %.1f of %g MiB' % (total / 2 ** 20, mib))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--preview', metavar='DIR', help='write a stand-alone copy with privacy and terms beside it')
    ap.add_argument('--max-mib', type=float, metavar='N', help='keep the stand-alone copy within N MiB (256 for the Claude preview): lighter textures for the showroom\'s own sets, then fewer languages\' pitches, then fewer finished rooms')
    ap.add_argument('--missing', metavar='LANG', help='list every string LANG misses')
    args = ap.parse_args()
    global SHOW_MISSING
    SHOW_MISSING = args.missing
    if args.preview:
        out = pathlib.Path(args.preview)
        out.mkdir(parents=True, exist_ok=True)
        (out / 'index.html').write_text(build('preview'))
        (out / 'audio').mkdir(exist_ok=True)
        (out / 'img').mkdir(exist_ok=True)
        for pic in [p for g in [p + '.webp' for p in posters()] + ['item-*.webp', 'ic-*.webp', 'brand-*.webp', 'isle-*.webp', 'pz-*.webp', 'og-*.jpg'] for p in (here / 'img').glob(g)]:
            (out / 'img' / pic.name).write_bytes(pic.read_bytes())
        # the modelled sets' mesh packs, which the live table fetches beside the page
        preview_packs(out)
        # Rooky's clips, joined per language (the preview's host caps how many files a page may serve):
        # the section lines in one file, so that a tour in another language is fetched once, as it
        # starts, and the pitches in parts of about PART MB. The page plays "audio/hi/lines.wasm#0-9000"
        # as those bytes of the file. The files hold the clips' own bytes, a quarter smaller than base64
        # text, under the one binary name the host serves as it is (like the mesh packs).
        page = (out / 'index.html').read_text()

        def join(name, where, clips):
            nonlocal page
            data = b''
            for clip in clips:
                raw = clip.read_bytes()
                ref = '"audio/%s%s"' % (where, clip.name)
                assert page.count(ref) == 1, clip
                page = page.replace(ref, '"audio/%s.wasm#%d-%d"' % (name, len(data), len(data) + len(raw)))
                data += raw
            (out / 'audio' / (name + '.wasm')).parent.mkdir(exist_ok=True)
            (out / 'audio' / (name + '.wasm')).write_bytes(data)
        for lang, d in [('en', here / 'audio')] + [(x.name, x) for x in sorted((here / 'audio').iterdir()) if (x / 'index.json').exists()]:
            where = '' if lang == 'en' else lang + '/'
            pitches = sorted(d.glob('item-*.mp3')) + sorted(d.glob('fx-*.mp3'))
            join(lang + '/lines', where, [f for f in sorted(d.glob('*.mp3')) if f not in pitches and (where or f.stem in BESIDE)])
            part, n = [], 0
            for clip in pitches:
                part.append(clip)
                if sum(f.stat().st_size for f in part) > PART * 1024 * 1024 or clip == pitches[-1]:
                    join('%s/part-%d' % (lang, n), where, part)
                    part, n = [], n + 1
        # the characters' voices: one file per language, the same way
        for d in sorted((here / 'audio' / 'voices').iterdir()) if (here / 'audio' / 'voices').exists() else []:
            join('voices/' + d.name, 'voices/%s/' % d.name, [d / (k + '.mp3') for k in sorted(json.loads((d / 'index.json').read_text()))])
        (out / 'index.html').write_text(page)
        (out / 'fx').mkdir(exist_ok=True)
        for clip in (here / 'fx').glob('*.*'):
            if clip.suffix in ('.mp4', '.jpg'):
                (out / 'fx' / clip.name).write_bytes(clip.read_bytes())
        # the film stills and clips, which every build fetches beside the page
        (out / 'film').mkdir(exist_ok=True)
        for f in (here / 'film').glob('*.*'):
            if f.suffix in ('.webp', '.mp4'):
                (out / 'film' / f.name).write_bytes(f.read_bytes())
        for name in ('privacy', 'terms'):
            text = (here / (name + '.html')).read_text()
            text = text.replace('href="/"', 'href="index.html"').replace('href="/parent"', 'href="privacy.html#rights"')
            text = text.replace('href="/privacy"', 'href="privacy.html"').replace('href="/terms"', 'href="terms.html"')
            (out / (name + '.html')).write_text(text)
        fit_preview(out, args.max_mib)
        print(out, 'written')
    else:
        page = build('server')
        (here / 'index.html').write_text(page)
        print(here / 'index.html', len(page))


if __name__ == '__main__':
    main()
