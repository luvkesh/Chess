"""Check the public story site from outside, against the staged copy it was uploaded from.

    python3 apps/website/deploy/check.py /tmp/cm-stage https://beta.chacklate.com
    python3 apps/website/deploy/check.py /tmp/cm-stage https://chacklate.com

Stage the uploaded commit first (stage.py). The build writes the same bytes on every computer, so a site
uploaded from one can be checked from another. Every file must come back with its type and its bytes
(about 310 MB, ten seconds on a fast line), and the three pages must read the same once what Cloudflare
puts into every page of the domain is taken out. A file the Worker lacks does not fail by itself: it falls
through to the main site, which may still hold an older one. Ends with 1 on any difference.
"""
import argparse
import concurrent.futures
import functools
import http.client
import pathlib
import re
import sys
import time
import urllib.error
import urllib.request

TYPES = {'.wasm': 'application/wasm', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/',
         '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.json': 'application/json', '.html': 'text/html'}
PAGES = {'index.html': '', 'privacy.html': 'privacy', 'terms.html': 'terms'}
# Cloudflare's tags for agents and their script, the visitor count, the check for bots
ADDED = [re.compile(p) for p in (
    rb'<meta name="agent:[a-z]+" content="[^"]*">\n?',
    rb'<script[^>]*/\.webmcp/bridge\.js[^>]*></script>\n?',
    rb'(?:<!-- Cloudflare Pages Analytics -->)?<script[^>]*static\.cloudflareinsights\.com[^>]*></script>(?:<!-- Cloudflare Pages Analytics -->)?\n?',
    rb'<script>(?:(?!</script>)[\s\S])*__CF\$cv\$params[\s\S]*?</script>')]


def ask(url):
    """A file of the site, asked for again when the network or the server stumbles: status, type, bytes."""
    for wait in (1, 2, 4, 0):
        try:
            request = urllib.request.Request(url, headers={'User-Agent': 'site-check'})
            with urllib.request.urlopen(request, timeout=60) as r:
                return r.status, r.headers.get('content-type', ''), r.read()
        except urllib.error.HTTPError as e:
            answer = e.code, '', b''
            if e.code not in (429, 500, 502, 503):
                break
        except (OSError, http.client.HTTPException) as e:
            answer = 0, repr(e), b''
        time.sleep(wait)
    return answer


def fault(public, host, file):
    """What is wrong with one served file, or None."""
    path = file.relative_to(public).as_posix()
    status, kind, body = ask(f'{host}/{path}')
    if status != 200:
        return f'{path}: {status or kind}'
    if not kind.startswith(TYPES[file.suffix]):
        return f'{path}: served as {kind}'
    return None if body == file.read_bytes() else f'{path}: other bytes ({len(body)}, staged {file.stat().st_size})'


def page_fault(public, host, name):
    """Where a page first reads differently from the staged one, or None."""
    status, kind, body = ask(f'{host}/chackmate/{PAGES[name]}')
    if status != 200 or not kind.startswith('text/html'):
        return f'{name}: {status or "no answer"} {kind}'
    for added in ADDED:
        body = added.sub(b'', body)
    staged = (public / 'chackmate' / name).read_bytes()
    if body == staged:
        return None
    at = next((i for i, (a, b) in enumerate(zip(staged, body)) if a != b), min(len(staged), len(body)))
    return f'{name}: differs from byte {at}, staged {staged[at:at + 90]!r}, served {body[at:at + 90]!r}'


def main():
    cli = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    cli.add_argument('stage', type=pathlib.Path, help='the folder stage.py wrote')
    cli.add_argument('host', help='https://beta.chacklate.com or https://chacklate.com')
    args = cli.parse_args()
    public, host = args.stage / 'public', args.host.rstrip('/')
    files = sorted(p for p in public.rglob('*') if p.is_file() and p.name not in PAGES)
    assert files, f'{public} is empty: run stage.py first'
    started = time.time()
    with concurrent.futures.ThreadPoolExecutor(12) as pool:
        faults = [f for f in pool.map(functools.partial(page_fault, public, host), PAGES) if f]
        if faults and faults[0].startswith('index.html: no answer'):
            sys.exit(f'{host}: {faults[0]}')
        faults += [f for f in pool.map(functools.partial(fault, public, host), files) if f]
    print('\n'.join(faults + [f'{host}: {len(files)} files and {len(PAGES)} pages in {time.time() - started:.0f} s, {len(faults)} not as staged']))
    sys.exit(1 if faults else 0)


if __name__ == '__main__':
    main()
