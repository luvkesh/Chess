#!/usr/bin/env bash
# One-time setup of the set-modelling tools in a fresh cloud container. About 20 minutes and
# 18 GB of disk, most of it model files.
#
#   bash apps/web-prototype/tools/model/setup.sh            everything
#   bash apps/web-prototype/tools/model/setup.sh model      Blender + cut-outs only (4 GB)
#   bash apps/web-prototype/tools/model/setup.sh pictures   the picture maker only (12 GB)
#   bash apps/web-prototype/tools/model/setup.sh triposr    the depth helper only (1.7 GB)
#   bash apps/web-prototype/tools/model/setup.sh triposg    the true-3D model's weights (7.5 GB; not part of "everything")
#   bash apps/web-prototype/tools/model/setup.sh trellis    TRELLIS on the CPU, the free method since 2026-12-18
#                                                           (9 GB; not part of "everything")
#
# What it fetches, all OK'd by the owner for this project (2026-11-13):
#   bpy (Blender as a Python wheel, GPL), Segment Anything ViT-H (Apache-2.0, ONNX export
#   Xenova/sam-vit-huge), TripoSR (MIT, ONNX export jc-builds/triposr-ios), SDXL-Lightning
#   (ByteDance, OpenRAIL++) with the SDXL base text encoders (OpenRAIL++) and madebyollin's
#   fp16 VAE (MIT). TripoSG's weights (VAST-AI/TripoSG, MIT; OK'd 2026-11-14, and what they make
#   may ship: owner, 2026-12-03). Only its weight files are fetched: VAST's own code carries
#   Tencent licences in two places and is never downloaded or run (tsg.py is our runner).
#   Microsoft TRELLIS (MIT; owner wrote "OK TRELLIS" 2026-12-18): its code at a pinned commit, its
#   TRELLIS-image-large weights without the gaussian and radiance-field decoders, FlexiCubes
#   (Apache-2.0) at a pinned commit where TRELLIS expects it, and DINOv2-L/14 with registers from
#   timm's copy (Apache-2.0); spconv's CPU build (Apache-2.0). trellis_cpu.py is our runner.
#   Nothing else: a new tool or model needs the owner's OK first.
#
# Where things go (override with the variable in brackets):
#   /opt/bv                       Blender venv            [CHACK_BV]
#   ~/.cache/sam-h                Segment Anything        [SAM_DIR]
#   ~/.cache/chackmate/triposr    TripoSR                 [TRIPOSR_DIR]
#   ~/.cache/chackmate/pv         picture venv (torch)    [CHACK_PV]
#   ~/.cache/chackmate/sdxl       SDXL-Lightning files    [SDXL_DIR]
#   ~/.cache/chackmate/triposg    TripoSG weights         [TRIPOSG_DIR]
#   ~/.cache/chackmate/tv         TRELLIS venv            [CHACK_TV]
#   ~/.cache/chackmate/trellis    TRELLIS code + weights  [TRELLIS_DIR]
set -euo pipefail
export HF_HUB_DISABLE_XET=1    # the Xet host is blocked from these containers; plain HTTPS works
HERE="$(cd "$(dirname "$0")" && pwd)"
BV="${CHACK_BV:-/opt/bv}"
PV="${CHACK_PV:-$HOME/.cache/chackmate/pv}"
SDXL="${SDXL_DIR:-$HOME/.cache/chackmate/sdxl}"
TSR="${TRIPOSR_DIR:-$HOME/.cache/chackmate/triposr}"
TSG="${TRIPOSG_DIR:-$HOME/.cache/chackmate/triposg}"
TV="${CHACK_TV:-$HOME/.cache/chackmate/tv}"
TRL="${TRELLIS_DIR:-$HOME/.cache/chackmate/trellis}"
WHAT="${*:-model pictures triposr}"

model() {
  [ -x "$BV/bin/python" ] || python3 -m venv "$BV"
  "$BV/bin/pip" install -q --no-cache-dir bpy==5.3.0 numpy opencv-python-headless scipy pillow scikit-image onnxruntime huggingface_hub
  "$BV/bin/python" -c "import bpy, cv2, scipy, skimage, onnxruntime; print('blender', bpy.app.version_string)"
  # Segment Anything fetches itself on first use; do it now so the first build does not stall
  (cd "$HERE" && "$BV/bin/python" -c "import sam; sam._models(); print('segment anything ready')")
}

triposr() {
  mkdir -p "$TSR"
  "$BV/bin/python" - "$TSR" <<'EOF'
import sys
from huggingface_hub import hf_hub_download
for f in ('triposr_decoder.onnx', 'triposr_decoder.onnx.data', 'triposr_encoder.onnx', 'triposr_encoder.onnx.data'):
    hf_hub_download('jc-builds/triposr-ios', f, local_dir=sys.argv[1])
print('triposr ready')
EOF
}

pictures() {
  [ -x "$PV/bin/python" ] || python3 -m venv "$PV"
  # torch from PyPI (download.pytorch.org is blocked); its nvidia wheels come along and are
  # needed for the import even though everything runs on the CPU. transformers 5 wants a newer
  # torch, so both are pinned.
  "$PV/bin/pip" install -q --no-cache-dir torch==2.5.1 diffusers==0.31.0 transformers==4.46.3 accelerate safetensors "huggingface-hub>=0.36,<1" pillow numpy
  mkdir -p "$SDXL"
  "$PV/bin/python" - "$SDXL" <<'EOF'
import sys
from huggingface_hub import hf_hub_download, snapshot_download
d = sys.argv[1]
hf_hub_download('ByteDance/SDXL-Lightning', 'sdxl_lightning_4step_unet.safetensors', local_dir=d + '/light')
snapshot_download('madebyollin/sdxl-vae-fp16-fix', local_dir=d + '/vae', allow_patterns=['config.json', 'diffusion_pytorch_model.safetensors'])
snapshot_download('stabilityai/stable-diffusion-xl-base-1.0', local_dir=d + '/base', allow_patterns=[
    'model_index.json', 'scheduler/*', 'tokenizer/*', 'tokenizer_2/*', 'text_encoder/config.json', 'text_encoder_2/config.json',
    'text_encoder/model.fp16.safetensors', 'text_encoder_2/model.fp16.safetensors', 'unet/config.json', 'vae/config.json'])
print('sdxl-lightning ready')
EOF
  "$PV/bin/python" -c "import torch, diffusers, transformers; print('torch', torch.__version__, 'threads', torch.get_num_threads())"
}

triposg() {
  # the weights only (transformer 5.8 GB, image encoder 1.2 GB, decoder 1 GB); tsg.py runs in the picture venv
  mkdir -p "$TSG"
  "$PV/bin/python" - "$TSG" <<'EOF'
import sys
from huggingface_hub import snapshot_download
snapshot_download('VAST-AI/TripoSG', local_dir=sys.argv[1], allow_patterns=[
    'model_index.json', 'transformer/*', 'vae/*', 'image_encoder_dinov2/*', 'feature_extractor_dinov2/*', 'scheduler/*'])
print('triposg weights ready')
EOF
}

fetch() {   # a repository at one commit, without its history: fetch URL COMMIT DIR
  [ -d "$3/.git" ] || git init -q "$3"
  git -C "$3" fetch -q --depth 1 "$1" "$2"
  git -C "$3" -c advice.detachedHead=false checkout -q FETCH_HEAD
}

trellis() {
  # its own venv: TRELLIS wants a newer torch than the pictures venv's pinned 2.5.1
  [ -x "$TV/bin/python" ] || python3 -m venv "$TV"
  "$TV/bin/pip" install -q --no-cache-dir torch==2.16.0 torchvision==0.29.2 spconv==2.3.8 timm==1.0.32 \
    transformers==4.46.3 safetensors easydict plyfile imageio opencv-python-headless scipy trimesh pillow numpy \
    "huggingface-hub>=0.36,<1" "utils3d @ git+https://github.com/EasternJournalist/utils3d.git@9a4eb15e4021b67b12c460c7057d642626897ec8"
  fetch https://github.com/microsoft/TRELLIS.git 193e0502b5cb3eb5997ec457d5340e95d09b158e "$TRL/src"
  fetch https://github.com/MaxtirError/FlexiCubes.git 815e075a2a400d06c48d94c347674344ed6ae5c5 \
    "$TRL/src/trellis/representations/mesh/flexicubes"
  "$TV/bin/python" - "$TRL" <<'EOF'
import sys
from huggingface_hub import snapshot_download
d = sys.argv[1]
snapshot_download('microsoft/TRELLIS-image-large', local_dir=d + '/image-large', allow_patterns=[
    'pipeline.json', 'ckpts/ss_flow_*', 'ckpts/ss_dec_*', 'ckpts/slat_flow_*', 'ckpts/slat_dec_mesh_*'])
snapshot_download('timm/vit_large_patch14_reg4_dinov2.lvd142m', local_dir=d + '/dinov2-reg',
                  allow_patterns=['config.json', 'model.safetensors'])
print('trellis weights ready')
EOF
  "$TV/bin/python" -c "import torch, spconv.pytorch, timm; print('trellis venv ready, torch', torch.__version__)"
}

for w in $WHAT; do
  case "$w" in
    model) model ;;
    triposr) [ -x "$BV/bin/python" ] || model; triposr ;;
    pictures) pictures ;;
    triposg) [ -x "$PV/bin/python" ] || pictures; triposg ;;
    trellis) trellis ;;
    *) echo "unknown part: $w (model, pictures, triposr, triposg, trellis)"; exit 1 ;;
  esac
done
df -h / | tail -1
