"""Put the chosen hero pictures in the repo, where the set module and every later step find them:
  python3 tools/model/picture/pick.py <set> w-k=PATH w-q=PATH ... b-p=PATH
Writes tools/model/pics/<set>/<side>-<type>.jpg (quality 93, the picture's own size: 768 x 1024
unless it was drawn larger) and, where PATH has its outline beside it (name.mask.png, as i2i.py
leaves for a redrawn cut-out), <side>-<type>-mask.png, which hero.refs then cuts the piece by.
A hero picture is the whole piece with its base, alone, upright, seen from the front (a knight
may stand side on), on a flat mid-grey backdrop with clear grey all round. Any Python with
Pillow."""
import os
import sys

from PIL import Image

here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sid = sys.argv[1]
out = os.path.join(here, 'pics', sid)
os.makedirs(out, exist_ok=True)
for a in sys.argv[2:]:
    key, path = a.split('=', 1)
    side, t = key.split('-')
    assert side in 'wb' and t in 'kqbnrp', key
    im = Image.open(path).convert('RGB')
    if abs(im.size[0] / im.size[1] - 0.75) > 0.04 or im.size[0] < 768:
        im = im.resize((768, 1024), Image.LANCZOS)
    im.save(os.path.join(out, '%s-%s.jpg' % (side, t)), quality=93)
    mask, dst = os.path.splitext(path)[0] + '.mask.png', os.path.join(out, '%s-%s-mask.png' % (side, t))
    if os.path.exists(mask):
        m = Image.open(mask).convert('L')
        if m.size != im.size:
            m = m.resize(im.size, Image.LANCZOS)
        m.point(lambda v: 255 if v > 127 else 0).save(dst, optimize=True)
    elif os.path.exists(dst):
        print('  note:', os.path.basename(dst), 'is kept from before: remove it if it is not this picture\'s outline')
    print(key, '<-', path)
missing = [s + '-' + t for s in 'wb' for t in 'kqbnrp' if not os.path.exists(os.path.join(out, '%s-%s.jpg' % (s, t)))]
print('still missing:', ' '.join(missing) if missing else 'none')
