"""auto.py: one set's knight from its drawn designs, step by step, with the paths this thread uses.

  auto.py prep SET SIDE [--pic P] [--back P] [--plinth ROW] [--backplinth ROW] [--mirror]
      cuts the side and back designs (bust.py), lays out the sculptor's views (views.py: side facing right
      at yaw 270, its mirror at 90, the back at 180) and queues Pixal + heal on the runner (one heavy job at
      a time beside the painter). --mirror first flips a design that faces left.
  auto.py spec SET [--b own|ref|shape] [key=value ...]
      writes sets/SET.json: height from heights.json, yaw 90, the white side from its sculpt, the black side
      from its own sculpt (own), or the white shape recoloured from the set's black reference (ref).
  auto.py build SET  -> queues knight.py for meshes/tstkn-SET.bin (trial pack).

Folders: ROOT (default /home/user/kn) holds fx/ designs, vw/ cuts and views, sc/ sculpts, jobs.txt."""
import sys, os, json, subprocess
import numpy as np
import cv2

ROOT = os.environ.get('KN_ROOT', '/home/user/kn')
HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.abspath(os.path.join(HERE, '..', '..'))
FV = os.path.expanduser('~/.cache/chackmate/fv/bin/python')
BV = '/opt/bv/bin/python'
CAST = '/home/user/jc/cast'
REFS = '/home/user/work/refs.json'
HEIGHTS = '/home/user/work/heights.json'


def opts(a):
    o, pos = {}, []
    i = 0
    while i < len(a):
        if a[i].startswith('--'):
            k = a[i][2:]
            if i + 1 < len(a) and not a[i + 1].startswith('--'):
                o[k] = a[i + 1]; i += 2
            else:
                o[k] = True; i += 1
        else:
            pos.append(a[i]); i += 1
    return o, pos


def queue(cmd):
    with open(os.path.join(ROOT, 'jobs.txt'), 'a') as f:
        f.write(cmd + '\n')


def cutbust(pic, out, plinth=None):
    args = [FV, os.path.join(HERE, 'bust.py'), pic, out, '14'] + ([str(plinth)] if plinth else [])
    subprocess.run(args, check=True)
    return json.load(open(out[:-4] + '.json'))


def prep(s, side, o):
    pic = o.get('pic', f'{ROOT}/fx/{s}-{side}-1.png')
    back = o.get('back', f'{ROOT}/fx/{s}-{side}-back.png')
    if o.get('mirror'):
        m = pic[:-4] + 'r.png'
        cv2.imwrite(m, cv2.imread(pic)[:, ::-1]); pic = m
    tag = f'{s}-{side}'
    name = os.path.basename(pic)[:-4]
    c = cutbust(pic, f'{ROOT}/vw/{name}-bust.png', o.get('plinth'))
    W = cv2.imread(pic).shape[1]
    views = [{"file": f'{ROOT}/vw/{name}-bust.png', "yaw": 270, "mid": c['mid']},
             {"file": f'{ROOT}/vw/{name}-bust.png', "yaw": 90, "flip": True, "mid": W - c['mid']}]
    if os.path.exists(back) and not o.get('noback'):
        bn = os.path.basename(back)[:-4]
        cutbust(back, f'{ROOT}/vw/{bn}-bust.png', o.get('backplinth'))
        views.append({"file": f'{ROOT}/vw/{bn}-bust.png', "yaw": 180})
    spec = {"out": f'{ROOT}/vw/{tag}', "size": 1024, "tone": 0.0, "views": views, "job": {"size": 512, "seed": 1}}
    json.dump(spec, open(f'{ROOT}/vw/{tag}.json', 'w'), indent=1)
    subprocess.run([FV, os.path.join(CAST, 'views.py'), f'{ROOT}/vw/{tag}.json'], check=True, cwd=CAST)
    json.dump({"pic": pic, "cut": f'{ROOT}/vw/{name}-bust.json'}, open(f'{ROOT}/vw/{tag}.src.json', 'w'))
    queue(f'cd {CAST} && {FV} pixal.py {ROOT}/vw/{tag}.job.json {ROOT}/sc/{tag}.npz > {ROOT}/sc/{tag}.log 2>&1'
          f' && {BV} heal.py {ROOT}/sc/{tag}.npz {ROOT}/sc/{tag}-heal.npz 0.003')
    print('queued', tag)


def side_spec(s, side):
    src = json.load(open(f'{ROOT}/vw/{s}-{side}.src.json'))
    return {"pic": src['pic'], "cut": src['cut'], "sculpt": f'{ROOT}/sc/{s}-{side}-heal.npz',
            "job": f'{ROOT}/vw/{s}-{side}.job.json', "rough": 0.2, "flatten": 0.8}


def val(x):
    try:
        return json.loads(x)
    except ValueError:
        return x


def spec(s, o, kv):
    h = json.load(open(HEIGHTS))[s]['n'][0]
    w = side_spec(s, 'w')
    mode = o.get('b', 'ref')
    if mode == 'own':
        b = side_spec(s, 'b')
    else:
        refs = json.load(open(REFS))
        ref = refs[s].replace('w-n', 'b-n') if s in refs else f'/home/user/work/now/{s}-b-a.png'  # coded sets: today's black knight in the game
        b = {"shape": "w", "recolour": {"ref": ref}, "rough": 0.18, "flatten": 0.8}
    sp = {"set": s, "height": round(h, 3), "yaw": 90, "sides": {"w": w, "b": b}}
    for k, v in kv:  # w.rough=0.1  b.recolour.invert=true
        path = k.split('.'); d = sp['sides'] if path[0] in ('w', 'b') else sp
        for p in path[:-1]:
            d = d.setdefault(p, {})
        d[path[-1]] = val(v)
    f = os.path.join(HERE, 'sets', s + '.json')
    json.dump(sp, open(f, 'w'), indent=1)
    print(f)


def build(s):
    queue(f'cd {WEB} && {BV} tools/knights/knight.py tools/knights/sets/{s}.json --out meshes/tstkn-{s}.bin --look {ROOT}/look/{s}'
          f' > {ROOT}/look/{s}.log 2>&1')
    os.makedirs(f'{ROOT}/look/{s}', exist_ok=True)
    print('queued build', s)


if __name__ == '__main__':
    o, pos = opts(sys.argv[1:])
    if pos[0] == 'prep':
        prep(pos[1], pos[2], o)
    elif pos[0] == 'spec':
        spec(pos[1], o, [p.split('=', 1) for p in pos[2:]])
    elif pos[0] == 'build':
        build(pos[1])
