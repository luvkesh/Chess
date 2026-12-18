#!/usr/bin/env python3
"""Tripo 3D (API v3) for chess pieces: send a front picture, get a textured model.

One queue for every set. Nothing in this file holds the key, and nothing it
writes contains it. The key comes from, in order:
  1. ~/.config/tripo/auth.hdr, a curl header file with one line
     "Authorization: Bearer tsk_..." (mode 600, never in the repo);
  2. $TRIPO_API_KEY;
  3. nothing, when the cloud environment carries a network secret for
     openapi.tripo3d.ai (the proxy then adds the header itself).
Never commit, log, print or message the key.

  python3 tools/model/tripo.py balance
  python3 tools/model/tripo.py run IN_DIR OUT_DIR [--only w-k,b-q] [--preset best]
          [--seed N] [--max-cost USD] [--jobs N] [--again] [--dry]
  python3 tools/model/tripo.py status OUT_DIR
  python3 tools/model/tripo.py fetch OUT_DIR        (collect tasks a stopped run left)
  python3 tools/model/tripo.py sheet IN_DIR OUT_DIR SHEET.jpg [--game SHOTS] [--col 'L=PATH']
          [--model LABEL]       (still used: the owner's comparison sheet for any method)

IN_DIR holds <side>-<type>.png: RGBA, transparent background, the whole piece
upright in a front view (see README section 8 for how to make them).
OUT_DIR/<side>-<type>/ gets input.png (the square picture as sent),
task-<n>.json, model-<n>.glb and render-<n>.<ext> for every try n, and
model.glb, a copy of the newest good one. OUT_DIR/ledger.tsv logs every task.
Each try costs real money (USD, prepaid balance): the presets below give the
price per try, and --max-cost caps what one run may spend (default $15).
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time

API = 'https://openapi.tripo3d.ai/v3'
HDR = os.path.expanduser('~/.config/tripo/auth.hdr')

# Newest H model, PBR textures, finest geometry. Prices are Tripo's API list
# prices per try (December 2026): H3.5 8K texture $0.60 + detailed geometry $0.15.
PRESETS = {
    'best': dict(model='v3.5-20261108', texture=True, pbr=True,
                 texture_quality='extreme', geometry_quality='detailed'),
    'hd': dict(model='v3.5-20261108', texture=True, pbr=True,
               texture_quality='detailed', geometry_quality='detailed'),
    'shape': dict(model='v3.5-20261108', texture=False, pbr=False,
                  geometry_quality='detailed'),
}
COST = {'best': 0.75, 'hd': 0.65, 'shape': 0.45}
DONE = {'success'}
ENDED = {'success', 'failed', 'cancelled', 'banned', 'expired', 'unknown'}
SIDES, TYPES = 'wb', 'kqbnrp'


class TripoError(Exception):
    def __init__(self, code, message):
        super().__init__(f'{code}: {message}')
        self.code = code


def _auth():
    """curl arguments that add the key without putting it on the command line."""
    if os.path.exists(HDR):
        return ['-H', '@' + HDR]
    key = os.environ.get('TRIPO_API_KEY')
    if key:
        d = tempfile.mkdtemp(prefix='tripo-')
        os.chmod(d, 0o700)
        path = os.path.join(d, 'auth.hdr')
        fd = os.open(path, os.O_WRONLY | os.O_CREAT, 0o600)
        os.write(fd, f'Authorization: Bearer {key}\n'.encode())
        os.close(fd)
        globals()['HDR'] = path
        return ['-H', '@' + path]
    return []


def _curl(args, timeout=120):
    r = subprocess.run(['curl', '-sS', '-m', str(timeout)] + args,
                       capture_output=True, text=True)
    if r.returncode:
        raise TripoError('curl', (r.stderr or '').strip()[-400:])
    return r.stdout


def call(method, path, body=None, form=None, timeout=120):
    args = ['-X', method] + _auth()
    if body is not None:
        args += ['-H', 'Content-Type: application/json', '--data-binary', '@-']
    for k, v in (form or {}).items():
        args += ['-F', f'{k}={v}']
    args.append(API + path)
    if body is not None:
        r = subprocess.run(['curl', '-sS', '-m', str(timeout)] + args,
                           input=json.dumps(body), capture_output=True, text=True)
        if r.returncode:
            raise TripoError('curl', (r.stderr or '').strip()[-400:])
        out = r.stdout
    else:
        out = _curl(args, timeout)
    try:
        j = json.loads(out)
    except ValueError:
        raise TripoError('http', out.strip()[:300])
    if j.get('code') != 0:
        raise TripoError(j.get('code'), j.get('message') or j.get('suggestion') or out[:300])
    return j.get('data') or {}


def balance():
    d = call('GET', '/account/balance', timeout=30)
    return float(d.get('balance') or 0), float(d.get('frozen') or 0)


def square(src, dst, fill=0.88):
    """The piece centred on a transparent square, its height `fill` of the side.
    Keeps every source pixel (no resampling); Tripo upscales small inputs itself."""
    from PIL import Image
    im = Image.open(src).convert('RGBA')
    box = im.split()[-1].getbbox()
    if not box:
        raise SystemExit(f'{src}: empty alpha')
    im = im.crop(box)
    w, h = im.size
    side = max(int(round(h / fill)), int(round(w / 0.94)))
    can = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    can.paste(im, ((side - w) // 2, (side - h) // 2))
    can.save(dst)
    return side


def submit(png, preset, seed, upscale):
    tok = call('POST', '/files', form={'file': f'@{png};type=image/png'}, timeout=180)
    token = tok.get('file_token') or tok.get('image_token')
    if not token:
        raise TripoError('upload', json.dumps(tok)[:300])
    body = dict(PRESETS[preset])
    body['file'] = {'type': 'png', 'file_token': token}
    if seed is not None:
        body['model_seed'] = seed
        if body.get('texture'):
            body['texture_seed'] = seed
    if upscale:
        body['upscale'] = True
    d = call('POST', '/generation/image-to-model', body=body)
    return d['task_id'], body


def task(tid):
    return call('GET', f'/tasks/{tid}', timeout=60)


def download(url, dst):
    tmp = dst + '.part'
    _curl(['-L', '--fail', '-o', tmp, url], timeout=900)
    os.replace(tmp, dst)


def _ledger(out, row):
    path = os.path.join(out, 'ledger.tsv')
    new = not os.path.exists(path)
    with open(path, 'a') as f:
        if new:
            f.write('time\tpiece\tpreset\tseed\ttask\tstatus\tcost\n')
        f.write('\t'.join(str(x) for x in row) + '\n')


def _pieces(in_dir, only):
    names = [f'{s}-{t}' for s in SIDES for t in TYPES]
    if only:
        names = [n for n in names if n in only.split(',')]
    return [n for n in names if os.path.exists(os.path.join(in_dir, n + '.png'))]


def _tries(d):
    return sorted(int(f[5:-5]) for f in os.listdir(d) if f.startswith('task-') and f.endswith('.json'))


def _record(d, k):
    return json.load(open(os.path.join(d, f'task-{k}.json')))


def _poll(out, live, hours=1.0, rounds=None):
    """Waits for the live tasks ({piece: try}) to end and saves each: its record (task-<n>.json,
    the request and Tripo's answer), model-<n>.glb, render-<n>.<ext>, model.glb (a copy of it)
    and a ledger line. A task still running after `hours` is left as it is: `fetch` picks it up
    later, without paying for it again. rounds: poll that many times and return."""
    until = time.time() + hours * 3600
    while live:
        if rounds is not None:
            if rounds <= 0:
                return
            rounds -= 1
        elif time.time() > until:
            print(f'still running after {hours:g} h: {" ".join(live)}; `tripo.py fetch {out}` later')
            return
        time.sleep(6)
        for n, k in list(live.items()):
            d = os.path.join(out, n)
            rec = _record(d, k)
            try:
                t = task(rec['task_id'])
            except TripoError as e:
                print(f'{n}: poll failed {e}')
                continue
            st = t.get('status')
            if st not in ENDED:
                continue
            del live[n]
            rec['result'] = t
            json.dump(rec, open(os.path.join(d, f'task-{k}.json'), 'w'), indent=1)
            _ledger(out, [time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()), n, rec.get('preset', ''),
                          rec.get('seed', ''), rec['task_id'], st, COST.get(rec.get('preset'), '')])
            if st not in DONE:
                print(f'{n} try {k}: {st} {t.get("error_code", "")} {t.get("error_message", "")}')
                continue
            _download(d, k, t)


def _download(d, k, t):
    n = os.path.basename(d)
    o = t.get('output') or {}
    url = o.get('model_url') or o.get('pbr_model') or o.get('model')
    img = o.get('rendered_image_url') or o.get('rendered_image')
    try:
        download(url, os.path.join(d, f'model-{k}.glb'))
        if img:
            ext = img.split('?')[0].rsplit('.', 1)[-1][:5] or 'png'
            download(img, os.path.join(d, f'render-{k}.{ext}'))
    except TripoError as e:
        print(f'{n} try {k}: download failed ({e}); `fetch` again within ~24 h, while the links last')
        return
    # model.glb: a copy of the newest good try (the project files' folder has no symlinks)
    shutil.copyfile(os.path.join(d, f'model-{k}.glb'), os.path.join(d, 'model.glb.part'))
    os.replace(os.path.join(d, 'model.glb.part'), os.path.join(d, 'model.glb'))
    mb = os.path.getsize(os.path.join(d, f'model-{k}.glb')) / 1e6
    print(f'{n} try {k}: done, {mb:.0f} MB')


def run(a):
    os.makedirs(a.out, exist_ok=True)
    todo = []
    for n in _pieces(a.inp, a.only):
        d = os.path.join(a.out, n)
        os.makedirs(d, exist_ok=True)
        if os.path.exists(os.path.join(d, 'model.glb')) and not a.again:
            continue
        tries = _tries(d)
        if tries and 'result' not in _record(d, tries[-1]) and not a.again:
            print(f'{n}: try {tries[-1]} was sent and never collected; `fetch` it (or --again)')
            continue
        todo.append(n)
    cost = COST[a.preset]
    print(f'{len(todo)} piece(s), preset {a.preset} at ${cost:.2f} a try: {" ".join(todo)}')
    if a.dry or not todo:
        return
    bal, frozen = balance()
    print(f'balance ${bal:.2f} (frozen ${frozen:.2f})')
    if bal < cost:
        raise SystemExit('Tripo balance too low; ask the owner to top up (developers.tripo3d.ai/en/pricing).')
    spent, live = 0.0, {}
    queue = list(todo)
    while queue:
        if spent + cost > a.max_cost + 1e-9:
            print(f'--max-cost ${a.max_cost:.2f} reached; {len(queue)} left: {" ".join(queue)}')
            break
        if len(live) >= a.jobs:
            _poll(a.out, live, rounds=1)           # one round of polling, then try to send again
            continue
        n = queue.pop(0)
        d = os.path.join(a.out, n)
        k = (_tries(d) or [0])[-1] + 1
        png = os.path.join(d, 'input.png')
        side = square(os.path.join(a.inp, n + '.png'), png)
        try:
            tid, body = submit(png, a.preset, a.seed, upscale=side < 1536)
        except TripoError as e:
            if e.code in (2000, 1007):
                queue.insert(0, n)
                time.sleep(20)
                continue
            if e.code == 2010:
                print('Tripo balance ran out; ask the owner to top up.')
                break
            raise
        spent += cost
        json.dump({'task_id': tid, 'request': body, 'piece': n, 'try': k, 'preset': a.preset,
                   'seed': a.seed if a.seed is not None else ''},
                  open(os.path.join(d, f'task-{k}.json'), 'w'), indent=1)
        live[n] = k
        print(f'{n} try {k}: task {tid}')
    _poll(a.out, live)
    print(f'run spent about ${spent:.2f}')


def fetch(a):
    """collects tasks a run sent and never collected (stopped, timed out, a failed download)"""
    live = {}
    for n in sorted(os.listdir(a.out)):
        d = os.path.join(a.out, n)
        if not os.path.isdir(d) or not _tries(d):
            continue
        k = _tries(d)[-1]
        rec = _record(d, k)
        t = rec.get('result')
        if t is None:
            live[n] = k
        elif t.get('status') in DONE and not os.path.exists(os.path.join(d, f'model-{k}.glb')):
            _download(d, k, task(rec['task_id']))      # fresh links: the old ones last ~24 h
    print(f'{len(live)} task(s) to collect: {" ".join(live)}')
    _poll(a.out, live, hours=a.hours)


def status(a):
    for n in sorted(os.listdir(a.out)):
        d = os.path.join(a.out, n)
        if not os.path.isdir(d):
            continue
        tries = _tries(d)
        st = (_record(d, tries[-1]).get('result') or {}).get('status', 'sent, not collected') if tries else '-'
        ok = os.path.exists(os.path.join(d, 'model.glb'))
        print(f'{n}: {len(tries)} tr{"y" if len(tries) == 1 else "ies"}, last {st}{", model.glb" if ok else ""}')


def sheet(a):
    """One picture to judge a set by: a row per piece, its picture, the model's own render
    (OUT_DIR/<piece>/render-*: Tripo's, or a TRELLIS model's front, labelled --model) and any
    other columns (--game DIR: the game's turntable from shots.js VIEWS=turn, front, side and
    back; --col 'LABEL=PATH' with {piece} in PATH, e.g. a Blender turntable)."""
    from PIL import Image, ImageDraw
    H = a.height
    cols = [('picture', os.path.join(a.inp, '{piece}.png')), (a.model, None)]
    for c in a.col or []:
        lab, path = c.split('=', 1)
        cols.append((lab, path))
    if a.game:
        cols += [(f'game {lab}', os.path.join(a.game, '{piece}-t%d.png' % d))
                 for lab, d in (('front', 0), ('side', 90), ('back', 180))]

    def cell(path):
        if not path or not os.path.exists(path):
            return None
        im = Image.open(path).convert('RGBA')
        bg = Image.new('RGBA', im.size, (40, 38, 36, 255))
        bg.alpha_composite(im)
        box = im.split()[-1].getbbox() if im.split()[-1].getextrema()[0] < 255 else None
        im = bg.crop(box) if box else bg
        w = max(1, round(im.width * (H - 16) / im.height))
        if w > H * 2:                                  # a strip (several views): keep its height
            w = H * 2
        return im.convert('RGB').resize((w, H - 16), Image.LANCZOS)

    names = [f'{s}-{t}' for s in a.sides for t in TYPES
             if os.path.exists(os.path.join(a.inp, f'{s}-{t}.png'))]
    grid = []
    for n in names:
        d = os.path.join(a.out, n)
        row = []
        for lab, pat in cols:
            if pat is None:
                ren = sorted(f for f in os.listdir(d) if f.startswith('render-')) if os.path.isdir(d) else []
                row.append(cell(os.path.join(d, ren[-1])) if ren else None)
            else:
                row.append(cell(pat.format(piece=n, side=n[0], type=n[2])))
        grid.append(row)
    widths = [max([r[i].width for r in grid if r[i] is not None] + [H // 2]) + 12 for i in range(len(cols))]
    W, top = sum(widths) + 60, 30
    img = Image.new('RGB', (W, top + H * len(grid)), (40, 38, 36))
    dr = ImageDraw.Draw(img)
    x = 60
    for (lab, _), w in zip(cols, widths):
        dr.text((x + 4, 8), lab, fill=(220, 210, 190))
        x += w
    for j, (n, row) in enumerate(zip(names, grid)):
        y = top + j * H
        dr.text((8, y + H // 2 - 6), n, fill=(220, 210, 190))
        x = 60
        for c, w in zip(row, widths):
            if c is not None:
                img.paste(c, (x + (w - c.width) // 2, y + 8))
            else:
                dr.text((x + 8, y + H // 2), '-', fill=(120, 110, 100))
            x += w
    img.save(a.sheet, quality=90)
    print(a.sheet, img.size)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest='cmd', required=True)
    sub.add_parser('balance')
    r = sub.add_parser('run')
    r.add_argument('inp')
    r.add_argument('out')
    r.add_argument('--only')
    r.add_argument('--preset', default='best', choices=sorted(PRESETS))
    r.add_argument('--seed', type=int)
    r.add_argument('--max-cost', type=float, default=15.0)
    r.add_argument('--jobs', type=int, default=6)
    r.add_argument('--again', action='store_true', help='make a new try even where model.glb exists')
    r.add_argument('--dry', action='store_true')
    s = sub.add_parser('status')
    s.add_argument('out')
    f = sub.add_parser('fetch')
    f.add_argument('out')
    f.add_argument('--hours', type=float, default=1.0)
    h = sub.add_parser('sheet')
    h.add_argument('inp')
    h.add_argument('out')
    h.add_argument('sheet')
    h.add_argument('--game', help="shots.js VIEWS=turn output folder")
    h.add_argument('--col', action='append', help="'LABEL=PATH' with {piece} in PATH")
    h.add_argument('--sides', default='wb')
    h.add_argument('--height', type=int, default=300)
    h.add_argument('--model', default='TRELLIS', help="the model column's label")
    a = p.parse_args()
    if a.cmd == 'balance':
        b, f = balance()
        print(f'balance ${b:.2f}, frozen ${f:.2f}')
    else:
        {'run': run, 'fetch': fetch, 'status': status, 'sheet': sheet}[a.cmd](a)


if __name__ == '__main__':
    sys.exit(main())
