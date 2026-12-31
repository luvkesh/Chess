"""The views of the city that hang in the hall, taken of the very city of far.py on a clear forenoon; surfaces.py paints them.
Run with Blender's Python: vedute.py OUT SKY SAMPLES ART [names...]      SKY: skies.py venice/day; leaves OUT/<name>.npz, light as it falls"""
import math, os, sys
import numpy as np
import bpy
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [HERE, os.path.join(HERE, '..', '..')]
import vista as W
import far

SUN = (-.62, .56, .55)
# where the painter stood, what he looked at (metres, the water at 0), how wide he saw (degrees), dots
VIEWS = {'bridge': ((-8.5, 4.2, -47), (1.0, 9.6, -112), 60, (1024, 640)), 'bank': ((17.5, 8.5, 3), (-22, 8.6, -44), 62, (1024, 640)), 'lagoon': ((2.5, 11.5, -97), (-1.0, 7.4, 0), 66, (820, 512))}


def main(out, sky, samples, art, *names):
    W.begin('venice', far.EYE, SUN, haze=(5200, (.60, .72, .86), (.95, .92, .84)))
    far.build(art)
    sea = bpy.data.objects['water']
    sea.is_holdout = False
    sea.data.materials.clear()
    sea.data.materials.append(W.material('sea', (.020, .085, .080), .05, bump=.9, scale=.16))
    far.tower(-26, 262, 7.0, 58, 'spire')                         # San Giorgio across the water
    far.dome(2, 268, 10.0, 24)
    W.light(np.load(os.path.join(sky, 'sky.npy')), 3.0, (1.0, .93, .80), .02, 6.0)
    os.makedirs(out, exist_ok=True)
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('painter')
    c = bpy.data.objects.new('painter', cam)
    sc.collection.objects.link(c)
    sc.camera, cam.clip_end = c, 20000
    r, cy = sc.render, sc.cycles
    r.engine, r.resolution_percentage, r.use_persistent_data, r.film_transparent = 'CYCLES', 100, True, False
    r.image_settings.file_format, r.image_settings.color_mode = 'OPEN_EXR', 'RGB'
    sc.view_settings.view_transform = 'Raw'
    cy.device, cy.samples, cy.use_denoising, cy.max_bounces, cy.use_adaptive_sampling, cy.adaptive_threshold, cy.sample_clamp_indirect = 'CPU', int(samples), True, 3, True, .03, 6
    at = lambda p: Vector((p[0] * far.U, -p[2] * far.U, far.BASE + p[1] * far.U))
    for n in names or VIEWS:
        eye, to, wide, (w, h) = VIEWS[n]
        c.location = at(eye)
        c.rotation_euler = (at(to) - at(eye)).to_track_quat('-Z', 'Y').to_euler()
        cam.angle = math.radians(wide)
        r.resolution_x, r.resolution_y, r.filepath = w, h, os.path.join(out, n + '.exr')
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(r.filepath)
        A = np.empty(w * h * 4, np.float32)
        im.pixels.foreach_get(A)
        np.savez(os.path.join(out, n + '.npz'), a=A.reshape(h, w, 4)[::-1, :, :3].astype(np.float16))
        os.remove(r.filepath)
        print(n, w, h, A.mean(), flush=True)


if __name__ == '__main__':
    main(*sys.argv[1:])
