"""Hands the light worked out for a room on to the same room divided into other parts:   regroup.py OLDWORK NEWWORK
Both are work folders of layout.js, the old one with its light (bake.cpp). Only the names of parts and sides may differ
between them: every corner of the new one must be found in the old one, and every chart keep its place."""
import os, shutil, sys
import numpy as np

ROW = 24                                                       # floats a corner in verts.f32: where it is, the way it faces, six spots round it


def rows(work):
    v = np.fromfile(os.path.join(work, 'verts.f32'), np.float32).reshape(-1, ROW)
    return v.view([('', np.void, ROW * 4)]).ravel()


def main(old, new):
    a, b = rows(old), rows(new)
    light = np.fromfile(os.path.join(old, 'verts_out.f32'), np.float32).reshape(len(a), -1)
    first, at = np.unique(a, return_index=True)
    k = np.searchsorted(first, b)
    k[k == len(first)] = 0
    lost = int((first[k] != b).sum())
    if lost:
        sys.exit(f'{lost} of {len(b)} corners are new: work out the light again')
    light[at[k]].tofile(os.path.join(new, 'verts_out.f32'))
    for n in ('lm.f32', 'lmdir.f32', 'env.f32', 'envtable.f32'):
        shutil.copyfile(os.path.join(old, n), os.path.join(new, n))
    print(f'{len(b)} corners keep their light')


if __name__ == '__main__':
    main(*sys.argv[1:])
