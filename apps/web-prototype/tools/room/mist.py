"""Pours clouds into the pictures of a far view: python3 mist.py ROOM FAR OUT LAYER...
FAR holds what a room's far.py rendered, with the distances beside it (vista.py render(..., far=True)); rooms/ROOM/mist.txt
says how the clouds lie (mist.cpp). OUT gets the layers with the clouds in them, for view.py. A layer whose name is followed
by + keeps its outline: clouds veil its things but do not hang beside them; *0.7 behind a name dims its clouds."""
import glob, os, subprocess, sys
import numpy as np

HERE, f32 = os.path.dirname(os.path.abspath(__file__)), np.float32


def main(room, far, out, *layers):
    os.makedirs(out, exist_ok=True)
    exe, src = os.path.join(out, 'mist'), os.path.join(HERE, 'mist.cpp')
    if not os.path.exists(exe) or os.path.getmtime(exe) < os.path.getmtime(src):
        subprocess.run(['g++', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-o', exe, src], check=True)
    for l in layers:
        l, _, dim = l.partition('*')
        own, l, dim = l.endswith('+'), l.rstrip('+'), float(dim or 1)
        for f in glob.glob(f'{out}/{l}-?.npz'):
            os.remove(f)
        for f in sorted(glob.glob(f'{far}/{l}-?.npz')):
            z = np.load(f)
            a, box = z['a'].astype(f32), z['f']
            d = np.load(f[:-4] + 'd.npz')['a'][..., 0].astype(f32) * (a[..., 3] > .5)
            H, W = d.shape
            r = subprocess.run([exe, os.path.join(HERE, 'rooms', room, 'mist.txt'), str(W), str(H), *(str(v) for v in box)], input=d.tobytes(), stdout=subprocess.PIPE, check=True)
            m = np.frombuffer(r.stdout, f32).reshape(H, W, 4)
            k, T = a[..., 3:], m[..., 3:]
            c = a[..., :3] * T + m[..., :3] * dim * (k if own else 1)
            np.savez(f'{out}/{os.path.basename(f)}', a=np.concatenate([c, k if own else 1 - (1 - k) * T], -1).astype(np.float16), f=box)
            print(l, W, H, 'clouds hide %.0f %%' % (100 * (1 - T.mean())))


main(*sys.argv[1:])
