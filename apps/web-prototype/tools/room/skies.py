"""The sky of a room that opens onto one, from its settings rooms/ROOM/sky.txt (their names: sky.cpp):
    python3 skies.py ROOM OUT WORK        SKY_SMALL=1: a quick one; ROOM_ONLY=1: only sky.f32 again
    OUT/dome.npy    the sky as the game hangs it up, its rows spaced as LOW and BEND say; north (-z) in the middle
    OUT/sky.npy     the same all round and from top to bottom, for Blender (vista.py)
    WORK/sky.f32    a small one for the room's own light (bake.cpp)
ROOM may also name another file of settings, without its .txt: venice/day is rooms/venice/day.txt, for the paintings.
Eight settings are this program's own: `night`, `belt`, `grade` with its `even` and `away` (below); `turn` moves the
finished sky round by so many degrees (east is +), `room` (one number, or red, green and blue) is how much brighter than
out of doors the light is that the room gets (an eye used to the room would see it so),
`fill` a colour's share of the sky's own mean added to that. Everything here is light times pi, as a white wall
would show it."""
import math, os, struct, subprocess, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
LOW, BEND = -4.0, 1.35                               # the dome's lowest row in degrees; more rows near the horizon


def settings(room):
    out, f = {}, os.path.join(HERE, 'rooms', room)
    for line in open(os.path.join(f, 'sky.txt') if os.path.isdir(f) else f + '.txt'):
        w = line.split()
        if w:
            out[w[0]] = [float(x) for x in w[1:]]
    return out


def tool(out):
    exe, src = os.path.join(out, 'sky'), os.path.join(HERE, 'sky.cpp')
    if not os.path.exists(exe) or os.path.getmtime(exe) < os.path.getmtime(src):
        subprocess.run(['g++', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-o', exe, src], check=True)
    return exe


def light(s, full, work):
    q = full.reshape(128, 4, 256, 4, 3).mean((1, 3)) * np.array(s.get('room', [1]), np.float32)
    q = q + np.array(s.get('fill', [0, 0, 0])) * q[:64].mean((0, 1))
    open(os.path.join(work, 'sky.f32'), 'wb').write(struct.pack('<ff', 256, 128) + np.minimum(q, 14).astype('<f4').tobytes())
    print('sky: mean over the horizon', full[:256].mean((0, 1)).round(2), 'for the room', q[:64].mean((0, 1)).round(2))


def night(s, a):
    """`night r g b keep power`: the moon is a sun too faint to show colours, so its sky is this blue, but for a share of
    its own; a power over 1 darkens what is dark already"""
    if 'night' not in s:
        return a
    *col, keep, power = s['night']
    return (a @ np.array([.25, .55, .20], np.float32))[..., None] ** power * np.array(col, np.float32) * (1 - keep) + a * keep


def belt(s, a, el):
    """`belt r g b  r g b  up`: what an evening sky has across from the low sun: the earth's shadow at the horizon (the first
    colour), a rose band above it (the second) that is gone `up` degrees high. el: how high each row of `a` looks"""
    if 'belt' not in s:
        return a
    b, up = np.array(s['belt'][:6], np.float32).reshape(2, 3), s['belt'][6]
    t = np.clip(np.asarray(el, np.float32) / up, 0, 1)[:, None, None]
    ease = lambda x: x * x * (3 - 2 * x)
    away = -np.cos((np.arange(a.shape[1]) + .5) / a.shape[1] * math.tau - math.pi - math.radians(s['azimuth'][0]))[None, :, None]
    k = (1 - ease(np.clip((t - .30) / .70, 0, 1))) * ease(np.clip((away + .30) / .75, 0, 1)) * .85
    lum = a @ np.array([.25, .55, .20], np.float32)
    lum = np.clip(lum / np.maximum((lum * k[..., 0]).sum(1) / np.maximum(k[..., 0].sum(1), 1e-6), 1e-6)[:, None], .4, 2.6)[..., None]      # clouds stay lighter and darker than the air round them
    return (a * (1 - k) + (b[0] + (b[1] - b[0]) * ease(np.clip(t / .55, 0, 1))) * lum * k).astype(np.float32)


def grade(s, a, el):
    """`grade keep  el r g b  el r g b ...`: the air's colour at these heights, as a painter would choose it for the hour after
    sunset. Of the sky's own light only its unevenness stays, `keep` of it: clouds, and the side where the glow is.
    `away el r g b ...`: other colours for the side away from the sun"""
    if 'grade' not in s:
        return a
    keep, *q = s['grade']
    q, el = np.array(q, np.float32).reshape(-1, 4), np.asarray(el, np.float32)
    mean = a.mean(1)
    n = max(1, round(len(a) / 60))
    mean = np.stack([np.convolve(np.pad(mean[:, c], n, 'edge'), np.ones(2 * n + 1) / (2 * n + 1), 'valid') for c in range(3)], 1)
    air = np.stack([np.interp(el, q[:, 0], q[:, c + 1]) for c in range(3)], 1)[:, None]
    if 'away' in s:
        w, az = np.array(s['away'], np.float32).reshape(-1, 4), np.radians((np.arange(a.shape[1]) + .5) / a.shape[1] * 360 - 180 - s.get('azimuth', [0])[0])
        k = (.5 - .5 * np.cos(az))[None, :, None]
        air = air * (1 - k) + np.stack([np.interp(el, w[:, 0], w[:, c + 1]) for c in range(3)], 1)[:, None] * k
    rough = np.clip(a / np.maximum(mean, 1e-5)[:, None], .1, 4)
    if 'even' in s:                                     # of its colours only so much: `even 1` leaves light and dark alone
        Y = np.array([.25, .55, .20], np.float32)
        rough = rough + (np.clip((a @ Y) / np.maximum(mean @ Y, 1e-5)[:, None], .1, 4)[..., None] - rough) * s['even'][0]
    out = air * (1 + (rough - 1) * keep)
    return np.where((el < -5)[:, None, None], a, out).astype(np.float32)


def main(room, out, work):
    s = settings(room)
    os.makedirs(out, exist_ok=True)
    if os.environ.get('ROOM_ONLY'):
        return light(s, np.load(os.path.join(out, 'sky.npy')), work)
    small = os.environ.get('SKY_SMALL')
    wide = 1024 if small else int(s.get('wide', [4096])[0])
    s['wide'] = [wide]
    if small:
        s['samples'] = [1]
    f = os.path.join(out, 'sky.txt')
    open(f, 'w').write('\n'.join(' '.join([k] + ['%g' % x for x in v]) for k, v in s.items()) + '\n')
    print(subprocess.run([tool(out), f, out], check=True, capture_output=True, text=True).stdout.strip())
    turn = s.get('turn', [0])[0]
    dome = np.fromfile(os.path.join(out, 'dome.raw'), '<f4').reshape(wide // 4, wide, 3) * np.pi
    up = LOW + (90 - LOW) * ((np.arange(len(dome))[::-1] + .5) / len(dome)) ** BEND
    dome = grade(s, belt(s, night(s, dome), up), up)
    full = np.fromfile(os.path.join(out, 'round.raw'), '<f4').reshape(512, 1024, 3) * np.pi
    up = 90 - (np.arange(512) + .5) / 512 * 180
    full = grade(s, belt(s, night(s, full), up), up)
    np.save(os.path.join(out, 'dome.npy'), np.roll(dome, round(turn / 360 * wide), 1))
    full = np.roll(full, round(turn / 360 * 1024), 1)
    np.save(os.path.join(out, 'sky.npy'), full)
    for n in ('dome.raw', 'round.raw'):
        os.remove(os.path.join(out, n))
    light(s, full, work)


if __name__ == '__main__':
    main(*sys.argv[1:4])
