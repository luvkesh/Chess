"""Stage the story site for the Worker that serves chacklate.com/chackmate/.

    python3 apps/website/build.py --preview /tmp/cm-story
    python3 apps/website/deploy/stage.py /tmp/cm-story /tmp/cm-stage
    npx wrangler@4 deploy -c /tmp/cm-stage/wrangler.beta.jsonc    # beta.chacklate.com/chackmate/
    python3 apps/website/deploy/check.py /tmp/cm-stage https://beta.chacklate.com
    npx wrangler@4 deploy -c /tmp/cm-stage/wrangler.prod.jsonc    # chacklate.com/chackmate/
    python3 apps/website/deploy/check.py /tmp/cm-stage https://chacklate.com

The site used to be copied into the Chacklate main site (Pages project `chacklate`) by that site's own
assemble.py, which is in no repo. A direct upload there replaces every file of the main site, so the
story site now has its own Worker on a zone route, which runs in front of the main site's Pages domain.
This script makes the same two changes assemble.py made to each page: the main site's hostmap script
right after <meta charset> (on a beta address it sends chacklate.com links to their beta twins) and the
Chackmate favicons in place of the page's inline icon.
"""
import json
import pathlib
import re
import shutil
import sys

here = pathlib.Path(__file__).parent
FAV = ('<link data-chk="fav" rel="icon" href="/chackmate/favicon.ico" sizes="16x16 32x32 48x48">\n'
       '<link data-chk="fav" rel="icon" type="image/png" sizes="32x32" href="/chackmate/fav/icon-32.png">\n'
       '<link data-chk="fav" rel="icon" type="image/png" sizes="192x192" href="/chackmate/fav/icon-192.png">\n'
       '<link data-chk="fav" rel="apple-touch-icon" sizes="180x180" href="/chackmate/fav/apple-touch-icon.png">\n')
ICON = re.compile(r'<link rel="(?:icon|apple-touch-icon|shortcut icon)"[^>]*>\n?')
ROUTES = {'beta': ['beta.chacklate.com/chackmate*'],
          'prod': ['chacklate.com/chackmate*', 'www.chacklate.com/chackmate*']}
MAX = 25 * 1024 * 1024   # Workers static assets: largest file


def main(site, out):
    site, out = pathlib.Path(site), pathlib.Path(out)
    if out.exists():
        shutil.rmtree(out)
    public = out / 'public'
    dst = public / 'chackmate'
    shutil.copytree(site, dst)
    shutil.copytree(here / 'fav', dst, dirs_exist_ok=True)
    hostmap = (here / 'hostmap.html').read_text('utf8').strip()
    for name in ('index.html', 'privacy.html', 'terms.html'):
        page = dst / name
        text = page.read_text('utf8')
        cut = text.index('</head>') if '</head>' in text else text.index('<style>')
        head, rest = text[:cut], text[cut:]
        head = ICON.sub('', head)
        assert head.count('<meta charset="utf-8">\n') == 1, name
        head = head.replace('<meta charset="utf-8">\n', '<meta charset="utf-8">\n' + hostmap + '\n' + FAV, 1)
        page.write_text(head + rest, 'utf8')
    files = [p for p in public.rglob('*') if p.is_file()]
    big = [str(p.relative_to(public)) for p in files if p.stat().st_size > MAX]
    if big:
        sys.exit('over 25 MiB, cannot be served: ' + ', '.join(big))
    shutil.copy(here / 'worker.js', out / 'worker.js')
    for env, routes in ROUTES.items():
        config = {
            'name': 'chackmate-story' + ('-beta' if env == 'beta' else ''),
            'main': 'worker.js',
            'compatibility_date': '2026-12-01',
            'workers_dev': False,
            'routes': [{'pattern': r, 'zone_name': 'chacklate.com'} for r in routes],
            'assets': {'directory': 'public', 'html_handling': 'auto-trailing-slash', 'not_found_handling': 'none'},
        }
        (out / f'wrangler.{env}.jsonc').write_text(json.dumps(config, indent=2) + '\n')
    print(f'{out}: {len(files)} files, {sum(p.stat().st_size for p in files) / 1e6:.0f} MB')


if __name__ == '__main__':
    main(*sys.argv[1:3])
