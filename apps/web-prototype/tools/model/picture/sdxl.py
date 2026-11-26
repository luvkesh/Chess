"""SDXL-Lightning, 4 steps (ByteDance, OpenRAIL++), on the CPU: the loader gen.py and i2i.py
share. About 30 to 60 s a picture at 768 x 1024 on 4 cores. setup.sh fetches the files.

CLIP reads 77 tokens: keep every prompt under about 55 words or its tail is silently dropped."""
import os

import numpy as np
import torch
from PIL import Image, ImageFilter
from diffusers import AutoencoderKL, EulerDiscreteScheduler, StableDiffusionXLImg2ImgPipeline, StableDiffusionXLPipeline, UNet2DConditionModel
from safetensors.torch import load_file

D = os.environ.get('SDXL_DIR', os.path.expanduser('~/.cache/chackmate/sdxl')) + '/'
W, H = int(os.environ.get('W', 768)), int(os.environ.get('H', 1024))


def pipe(kind='txt'):
    torch.set_num_threads(os.cpu_count())
    dt = torch.bfloat16
    unet = UNet2DConditionModel.from_config(UNet2DConditionModel.load_config(D + 'base', subfolder='unet')).to(dt)
    unet.load_state_dict(load_file(D + 'light/sdxl_lightning_4step_unet.safetensors'))
    vae = AutoencoderKL.from_pretrained(D + 'vae', torch_dtype=dt)
    cls = StableDiffusionXLImg2ImgPipeline if kind == 'img' else StableDiffusionXLPipeline
    p = cls.from_pretrained(D + 'base', unet=unet, vae=vae, torch_dtype=dt, variant='fp16')
    # Lightning is trained for "trailing" timesteps and no guidance
    p.scheduler = EulerDiscreteScheduler.from_config(p.scheduler.config, timestep_spacing='trailing')
    p.set_progress_bar_config(disable=True)
    return p


# ------------------------------------------------------------------ redrawing a picture
def frame(path):
    """(picture, mask) for the model: an RGBA cut-out is set on flat mid-grey, standing near the
    bottom of the W x H frame; a whole frame (RGB, W x H, with <name>.mask.png beside it, as
    sculpt.py's views of a solid are) is used as it is. The cut-out's alpha must be true: solid
    over the whole figure (a hole in it is redrawn as a hole) and open where the backdrop shows
    between legs or under an arm."""
    im = Image.open(path)
    side = os.path.splitext(path)[0] + '.mask.png'
    if im.mode == 'RGB' and im.size == (W, H) and os.path.exists(side):
        return im, Image.open(side).convert('L')
    im = np.asarray(im.convert('RGBA'))
    a = np.where(im[..., 3] > 127, 255, 0).astype(np.uint8)
    h, w = a.shape
    s = min(0.86 * H / h, 0.86 * W / w)
    size = (max(1, int(w * s)), max(1, int(h * s)))
    rgb = Image.fromarray(im[..., :3]).resize(size, Image.LANCZOS)
    al = Image.fromarray(a).resize(size, Image.LANCZOS)
    c, m = Image.new('RGB', (W, H), (128, 128, 128)), Image.new('L', (W, H), 0)
    at = ((W - size[0]) // 2, int(H * 0.94) - size[1])
    c.paste(rgb, at, al)
    m.paste(al, at)
    return c, m


def redraw(p, prompt, img, mask, strength, seed):
    """img redrawn by the picture model with its outline held: after every step the backdrop
    (all that lies outside the mask) is put back as it was, at that step's noise, so the
    figure can only be drawn where it stood. strength counts in whole steps of four: up to
    0.49 one step (sharpens only), 0.5 to 0.74 two (clean and crisp, the same design), 0.75
    and over three (the model's own design inside the outline)."""
    x = p.image_processor.preprocess(img).to(dtype=p.vae.dtype)
    with torch.inference_mode():
        lat0 = p.vae.encode(x).latent_dist.mode() * p.vae.config.scaling_factor
    wide = mask.filter(ImageFilter.MaxFilter(9))
    m = torch.from_numpy(np.asarray(wide.resize((W // 8, H // 8), Image.BOX), np.float32) / 255)[None, None].to(lat0.dtype)
    noise = torch.randn(lat0.shape, generator=torch.Generator().manual_seed(seed + 1)).to(lat0.dtype)

    def hold(pipe, i, t, k):
        lat = k['latents']
        # after a step the scheduler stands at the next one: add_noise gives the backdrop at its noise
        bg = pipe.scheduler.add_noise(lat0, noise, t.reshape(1))
        k['latents'] = (lat * m + bg.to(lat.dtype) * (1 - m)).to(lat.dtype)
        return k

    with torch.inference_mode():
        return p(prompt, image=img, strength=strength, num_inference_steps=4, guidance_scale=0,
                 generator=torch.Generator().manual_seed(seed), callback_on_step_end=hold,
                 callback_on_step_end_tensor_inputs=['latents']).images[0]


def tones(out, src, mask, amount=1.0, sigma=10):
    """out with src's own colours at the large scale, inside the mask: the model redraws the
    fine detail, and the picture keeps the light, the dark and the hues it came with"""
    o = np.asarray(out, np.float32)
    bo = np.asarray(out.filter(ImageFilter.GaussianBlur(sigma)), np.float32)
    bs = np.asarray(src.filter(ImageFilter.GaussianBlur(sigma)), np.float32)
    a = np.asarray(mask.filter(ImageFilter.GaussianBlur(2)), np.float32)[..., None] / 255
    return Image.fromarray(np.clip(o + (bs - bo) * a * amount, 0, 255).astype(np.uint8))
