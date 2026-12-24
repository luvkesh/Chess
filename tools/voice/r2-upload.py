"""Uploads the voice packs that are served from R2 (index.json parts on voices.chacklate.com).

    pip install boto3
    R2_ACCOUNT=... AWS_ACCESS_KEY_ID=... AWS_SECRET_ACCESS_KEY=... python3 tools/voice/r2-upload.py

Cloudflare Pages refuses files over 25 MiB, so tools/voice/encode.js points any bigger pack at
https://voices.chacklate.com/voice/<id>-<hash>.mp3 (bucket chackmate-voices, public through that
custom domain). This puts each such pack there, once: a key already in the bucket is skipped,
because the hash in its name changes whenever the pack is re-recorded. Keys come from the R2 API
token of the owner's Cloudflare account; never write them into the repository.
"""
import json
import os
import sys
from pathlib import Path

import boto3
from botocore.exceptions import ClientError

BUCKET = 'chackmate-voices'
BASE = 'https://voices.chacklate.com/'
voice = Path(__file__).resolve().parents[2] / 'apps' / 'web-prototype' / 'public' / 'voice'
index = json.loads((voice / 'index.json').read_text())
s3 = boto3.client('s3', endpoint_url=f"https://{os.environ['R2_ACCOUNT']}.r2.cloudflarestorage.com", region_name='auto')

for vid, v in index['voices'].items():
    for part in v.get('parts', []):
        if not part['url'].startswith(BASE):
            continue
        key = part['url'][len(BASE):]
        src = voice / (vid + '.mp3')
        try:
            s3.head_object(Bucket=BUCKET, Key=key)
            print('already there', key)
            continue
        except ClientError:
            pass
        if not src.exists():
            sys.exit(f'{src} is missing')
        s3.upload_file(str(src), BUCKET, key, ExtraArgs={
            'ContentType': 'audio/mpeg', 'CacheControl': 'public, max-age=31536000, immutable'})
        print('uploaded', key, src.stat().st_size)
