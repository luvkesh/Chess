"""Microsoft TRELLIS (TRELLIS-image-large, MIT) on the CPU: the free picture-to-3D model since the
owner dropped Tripo (2026-12-18; they wrote "OK TRELLIS"). Cut-outs in, GLB models out, in the
folder layout tripo.py used, so Piece.tripo() and `tripo.py sheet` read them as they are:

  ~/.cache/chackmate/tv/bin/python -I tools/model/trellis_cpu.py IN OUT [--only w-k,b-q] [--seeds 1 2]

IN is one RGBA picture, or a folder of <side>-<type>.png (section 8 of the README says how to
make them). OUT is a .glb, or a folder that gets <piece>/input.png (what the model saw),
model-<seed>.glb for each seed and model.glb (a copy of the first seed's: copy a better try over
it). A piece takes 2.5 to 5 minutes on 4 cores and up to 13 GB of memory (a rook's 20,000
voxels; 9 to 10 GB for most pieces): one run at a time,
never beside TripoSG, blpack or a game shoot. `setup.sh trellis` fetches everything first.
A folder is made one model at a time, each in a process of its own: torch keeps what a finished
model used, and a third piece in one process ran out of memory (group 5, 2026-12-18).

Our containers have no GPU. TRELLIS's own code runs unchanged; only what needs CUDA is replaced:
  * attention: flash_attn's functions as a small shim over torch's scaled_dot_product_attention
    (variable-length calls grouped by sequence length);
  * sparse convolution: spconv's CPU build, its layers kept in train mode (its CPU kernels refuse
    the bias they fuse in eval mode; nothing else changes and no gradients are kept);
  * the image encoder, DINOv2-L/14 with registers, from timm's copy of the same weights (TRELLIS
    asks torch.hub, whose host is blocked here);
  * float32 weights with the transformer blocks run in bfloat16 (the CPU's AMX units; on a GPU
    TRELLIS runs them in float16);
  * GPU-only packages it imports but this path never calls (kaolin, nvdiffrast, open3d, ...) are
    stubs when not installed;
  * no gaussians and no texture bake: the mesh decoder's own vertex colours, pale and soft, are
    only a guide (Blender colours the pieces from the picture).
Two fixes to what comes out: hair-thin slits that FlexiCubes leaves between flutes and folds
(they render as black dots and lines) are closed on the 257^3 grid before the surface is made
(--close, grid steps), and specks are dropped and inside-out parts turned the right way out.
Steps and guidance are the official demo's: 12 + 12 steps, guidance 7.5 and 3.
"""
import argparse
import importlib.abc
import importlib.machinery
import json
import os
import shutil
import subprocess
import sys
import time
import types


TYPES = 'kqbnrp'


def _args():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('inp', help='a picture, or a folder of <side>-<type>.png')
    ap.add_argument('out', help='a .glb, or a folder')
    ap.add_argument('--only', help='pieces, e.g. w-k,b-q')
    ap.add_argument('--seeds', type=int, nargs='+', default=[1])
    ap.add_argument('--steps', type=int, nargs=2, default=(12, 12))
    ap.add_argument('--cfg', type=float, nargs=2, default=(7.5, 3.0))
    ap.add_argument('--close', type=int, default=3, help='close slits up to this many grid steps; 0: off')
    ap.add_argument('--again', action='store_true', help='make a try again where it exists')
    ap.add_argument('--keep-input', help='one picture: also save what the model saw, here')
    return ap.parse_args()


def _folder(a):
    """a folder of pictures: each model made by a child process (this one never loads torch, so
    it costs nothing beside them)"""
    only = set(a.only.split(',')) if a.only else None
    names = [f'{s}-{t}' for s in 'wb' for t in TYPES
             if os.path.exists(os.path.join(a.inp, f'{s}-{t}.png')) and (only is None or f'{s}-{t}' in only)]
    failed = []
    for n in names:
        d = os.path.join(a.out, n)
        os.makedirs(d, exist_ok=True)
        for k, seed in enumerate(a.seeds):
            glb = os.path.join(d, f'model-{seed}.glb')
            if os.path.exists(glb) and not a.again:
                print(f'{glb}: made before', flush=True)
                continue
            tmp = os.path.join(d, f'.model-{seed}.tmp.glb')   # never a half-written model.glb
            cmd = [sys.executable, '-I', os.path.abspath(__file__), os.path.join(a.inp, f'{n}.png'), tmp,
                   '--seeds', str(seed), '--steps', *map(str, a.steps), '--cfg', *map(str, a.cfg),
                   '--close', str(a.close)]
            if k == 0:
                cmd += ['--keep-input', os.path.join(d, 'input.png')]
            if subprocess.run(cmd).returncode != 0 or not os.path.exists(tmp):
                failed.append(f'{n} seed {seed}')
                if os.path.exists(tmp):
                    os.remove(tmp)
                continue
            shutil.move(tmp, glb)
        first = os.path.join(d, f'model-{a.seeds[0]}.glb')
        if os.path.exists(first) and not os.path.exists(os.path.join(d, 'model.glb')):
            shutil.copyfile(first, os.path.join(d, 'model.glb'))
    if failed:
        raise SystemExit('not made (out of memory? run alone): ' + ', '.join(failed))


if __name__ == '__main__':
    ARGS = _args()
    if not os.path.isfile(ARGS.inp):
        _folder(ARGS)
        sys.exit(0)

os.environ.setdefault('ATTN_BACKEND', 'sdpa')
os.environ.setdefault('SPARSE_BACKEND', 'spconv')
os.environ.setdefault('SPARSE_ATTN_BACKEND', 'flash_attn')
os.environ.setdefault('SPCONV_ALGO', 'native')

import numpy as np  # noqa: E402
import torch  # noqa: E402
import torch.nn.functional as F  # noqa: E402

WEIGHTS = os.environ.get('TRELLIS_DIR', os.path.expanduser('~/.cache/chackmate/trellis'))
SRC = os.path.join(WEIGHTS, 'src')


# ------------------------------------------------------------------ flash_attn shim (CPU)
def _sdpa(q, k, v):
    # [B, L, H, C] in and out
    return F.scaled_dot_product_attention(q.transpose(1, 2), k.transpose(1, 2), v.transpose(1, 2)).transpose(1, 2)


def _varlen(q, k, v, cu_q, cu_k):
    """packed sequences ([N, H, C] with cumulative lengths): one batched call per length pair"""
    cq, ck = cu_q.tolist(), cu_k.tolist()
    H, Cv = q.shape[1], v.shape[-1]
    out = q.new_empty(q.shape[0], H, Cv)
    groups = {}
    for i in range(len(cq) - 1):
        groups.setdefault((cq[i + 1] - cq[i], ck[i + 1] - ck[i]), []).append(i)
    for (lq, lk), idx in groups.items():
        if lq == 0:
            continue
        iq = (torch.tensor([cq[i] for i in idx])[:, None] + torch.arange(lq)[None]).reshape(-1)
        ik = (torch.tensor([ck[i] for i in idx])[:, None] + torch.arange(lk)[None]).reshape(-1)
        b = len(idx)
        o = _sdpa(q[iq].view(b, lq, H, -1), k[ik].view(b, lk, H, -1), v[ik].view(b, lk, H, Cv))
        out[iq] = o.reshape(-1, H, Cv)
    return out


fa = types.ModuleType('flash_attn')
fa.__spec__ = importlib.machinery.ModuleSpec('flash_attn', None)   # transformers looks for one
fa.flash_attn_func = lambda q, k, v, *a, **kw: _sdpa(q, k, v)
fa.flash_attn_qkvpacked_func = lambda qkv, *a, **kw: _sdpa(qkv[:, :, 0], qkv[:, :, 1], qkv[:, :, 2])
fa.flash_attn_kvpacked_func = lambda q, kv, *a, **kw: _sdpa(q, kv[:, :, 0], kv[:, :, 1])
fa.flash_attn_varlen_qkvpacked_func = lambda qkv, cu, mx, *a, **kw: _varlen(qkv[:, 0], qkv[:, 1], qkv[:, 2], cu, cu)
fa.flash_attn_varlen_kvpacked_func = lambda q, kv, cq, ck, mq, mk, *a, **kw: _varlen(q, kv[:, 0], kv[:, 1], cq, ck)
fa.flash_attn_varlen_func = lambda q, k, v, cq, ck, mq, mk, *a, **kw: _varlen(q, k, v, cq, ck)
sys.modules['flash_attn'] = fa


class _Stub(types.ModuleType):
    """a package this path never uses, only imports (or names in a type hint)"""

    def __getattr__(self, name):
        if name.startswith('__'):
            raise AttributeError(name)
        return _Stub(f'{self.__name__}.{name}')

    def __call__(self, *a, **kw):
        return True


class _StubFinder(importlib.abc.MetaPathFinder, importlib.abc.Loader):
    """last on the import path: these become stubs only when they are not installed"""
    ROOTS = {'kaolin', 'open3d', 'rembg', 'nvdiffrast', 'pymeshfix', 'pyvista', 'igraph', 'lpips',
             'diff_gaussian_rasterization', 'diffoctreerast', 'xatlas'}

    def find_spec(self, name, path, target=None):
        if name.split('.')[0] in self.ROOTS:
            return importlib.machinery.ModuleSpec(name, self, is_package=True)
        return None

    def create_module(self, spec):
        return _Stub(spec.name)

    def exec_module(self, module):
        pass


sys.meta_path.append(_StubFinder())
sys.path.insert(0, SRC)
import trellis.models as tm  # noqa: E402
from trellis.pipelines import TrellisImageTo3DPipeline  # noqa: E402
from trellis.representations.mesh import cube2mesh  # noqa: E402

# the mesh decoder builds its FlexiCubes grid on 'cuda' unless told
_s2m_init = cube2mesh.SparseFeatures2Mesh.__init__
cube2mesh.SparseFeatures2Mesh.__init__ = lambda self, device='cpu', res=64, use_color=True: \
    _s2m_init(self, device='cpu', res=res, use_color=use_color)

CLOSE = [3]
_fc_call = cube2mesh.FlexiCubes.__call__


def _fc(self, voxelgrid_vertices, scalar_field, cube_idx, resolution, *a, **kw):
    """close slits narrower than CLOSE grid steps: a morphological closing of the inside on the
    (res+1)^3 grid; wider grooves, such as flutes, keep their shape"""
    if CLOSE[0] > 0:
        from scipy import ndimage
        n = resolution + 1
        sdf = scalar_field.reshape(n, n, n)
        inside = (sdf < 0).cpu().numpy()
        r = CLOSE[0]
        g = np.mgrid[-r:r + 1, -r:r + 1, -r:r + 1]
        ball = (g ** 2).sum(0) <= r * r + 0.5
        closed = ndimage.binary_erosion(ndimage.binary_dilation(inside, ball), ball, border_value=1)
        add = torch.from_numpy(closed & ~inside)
        sdf = sdf.clone()
        sdf[add] = -0.25 / resolution
        scalar_field = sdf.reshape(scalar_field.shape)
    return _fc_call(self, voxelgrid_vertices, scalar_field, cube_idx, resolution, *a, **kw)


cube2mesh.FlexiCubes.__call__ = _fc

SKIP = ('slat_dec_gs', 'slat_dec_rf')      # decoders we never use (not even downloaded): a placeholder


def _fp32(path, **kwargs):
    """a checkpoint as float32 (their configs ask for float16, which is slow on a CPU)"""
    from safetensors.torch import load_file
    if os.path.basename(path).startswith(SKIP):
        return torch.nn.Identity()
    assert os.path.exists(f'{path}.json') and os.path.exists(f'{path}.safetensors'), \
        f'{path} missing: run setup.sh trellis'
    with open(f'{path}.json') as f:
        cfg = json.load(f)
    args = dict(cfg['args'], use_fp16=False)
    model = getattr(tm, cfg['name'])(**args, **kwargs)
    model.load_state_dict({k: v.float() for k, v in load_file(f'{path}.safetensors').items()})
    return model


tm.from_pretrained = _fp32


class _Dino(torch.nn.Module):
    """timm's DINOv2-L/14 with 4 registers, answering like the torch.hub model TRELLIS asks for"""

    def __init__(self, path):
        super().__init__()
        import timm
        from safetensors.torch import load_file
        self.m = timm.create_model('vit_large_patch14_reg4_dinov2', pretrained=False, img_size=518, num_classes=0)
        missing, extra = self.m.load_state_dict(load_file(os.path.join(path, 'model.safetensors')), strict=False)
        assert not missing and not extra, (missing, extra)

    def forward(self, x, is_training=True):
        m = self.m
        x = m.norm_pre(m.patch_drop(m._pos_embed(m.patch_embed(x))))
        return {'x_prenorm': m.blocks(x)}


def _cond_model(self, name):
    from torchvision import transforms
    self.models['image_cond_model'] = _Dino(os.path.join(WEIGHTS, 'dinov2-reg')).eval()
    self.image_cond_model_transform = transforms.Compose([
        transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])])


TrellisImageTo3DPipeline._init_image_cond_model = _cond_model


def _bf16(model):
    """a flow model's transformer blocks in bfloat16, the rest (sparse convolutions too) in float32"""
    for blk in model.blocks:
        f = blk.forward

        def fwd(*a, _f=f, **kw):
            with torch.autocast('cpu', dtype=torch.bfloat16):
                out = _f(*a, **kw)
            return out.float() if torch.is_tensor(out) else out.type(torch.float32)
        blk.forward = fwd


def load():
    """the whole pipeline, about 15 s from a warm disk; loaded again for every model because
    make() lets go of each stage's networks as soon as that stage is done"""
    import spconv.pytorch as spc
    pipe = TrellisImageTo3DPipeline.from_pretrained(os.path.join(WEIGHTS, 'image-large'))
    pipe.to(torch.device('cpu'))
    for m in pipe.models.values():
        for layer in m.modules():
            if isinstance(layer, spc.conv.SparseConvolution):
                layer.train()
    _bf16(pipe.models['sparse_structure_flow_model'])
    _bf16(pipe.models['slat_flow_model'])
    return pipe


def free(pipe, *names):
    """the networks of a finished stage: all of them (6.5 GB in float32) do not fit beside the
    mesh decode of a big piece (a rook's 20,000 voxels) in 15 GB"""
    import gc
    for n in names:
        pipe.models.pop(n, None)
    gc.collect()


def clean(V, Fc, C):
    """drop specks (closed bits of a few faces) and turn inside-out parts (a king's cross can come
    out as its own inverted shell) the right way out"""
    import trimesh
    m = trimesh.Trimesh(V, Fc, process=False)
    labels = trimesh.graph.connected_component_labels(m.face_adjacency, node_count=len(Fc))
    keep = []
    for lab in np.unique(labels):
        f = Fc[labels == lab]
        vol = trimesh.Trimesh(V, f, process=False).volume
        if len(f) >= 200 and abs(vol) >= 1e-6:
            keep.append(f[:, ::-1] if vol < 0 else f)
    F2 = np.concatenate(keep)
    used = np.unique(F2)
    remap = np.full(len(V), -1, np.int64)
    remap[used] = np.arange(len(used))
    return V[used], remap[F2], None if C is None else C[used]


def write_glb(mesh, out):
    """TRELLIS's z-up mesh -> GLB, +Y up and +Z toward the picture's camera, as Tripo's models
    face (bl.py's TRIPO_FRONT; TRELLIS's own export faces -Z, the picture's back), vertex colours
    as COLOR_0"""
    import trimesh
    V = mesh.vertices.detach().cpu().numpy().astype(np.float64)
    Fc = mesh.faces.detach().cpu().numpy().astype(np.int64)
    C = None
    if mesh.vertex_attrs is not None:
        C = np.clip(mesh.vertex_attrs[:, :3].detach().cpu().numpy(), 0, 1)
    V, Fc, C = clean(V, Fc, C)
    V = V @ np.array([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], np.float64)        # (x, y, z) -> (-x, z, y)
    trimesh.Trimesh(V, Fc, vertex_colors=None if C is None else (C * 255).astype(np.uint8),
                    process=False).export(out)
    return len(Fc)


def make(png, out, seed, steps, cfg, keep_input=None):
    from PIL import Image
    t0 = time.time()
    pipe = load()
    with torch.inference_mode():
        image = pipe.preprocess_image(Image.open(png))
        if keep_input:
            image.save(keep_input)
        cond = pipe.get_cond([image])
        free(pipe, 'image_cond_model')
        torch.manual_seed(seed)
        coords = pipe.sample_sparse_structure(cond, 1, {'steps': steps[0], 'cfg_strength': cfg[0]})
        free(pipe, 'sparse_structure_flow_model', 'sparse_structure_decoder')
        torch.manual_seed(seed + 1)
        slat = pipe.sample_slat(cond, coords, {'steps': steps[1], 'cfg_strength': cfg[1]})
        free(pipe, 'slat_flow_model')
        mesh = pipe.decode_slat(slat, ['mesh'])['mesh'][0]
    del pipe
    n = write_glb(mesh, out)
    print(f'{out}: {coords.shape[0]} voxels, {n} faces, {time.time() - t0:.0f}s', flush=True)



def main(a):
    CLOSE[0] = a.close
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    make(a.inp, a.out, a.seeds[0], a.steps, a.cfg, keep_input=a.keep_input)


if __name__ == '__main__':
    main(ARGS)
