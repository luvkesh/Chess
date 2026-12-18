"""Records what each character says when a visitor picks it on the website, with Kokoro-82M, offline.

    HF_HOME=... python3.12 apps/website/tools/record-voices.py [en es fr pt hi zh]

The lines come from tools/voice-lines.js (each friend's and world champion's hello, translated as the page
shows it); who speaks in which voice, pitch and speed is in voices.json (friends) and the game's
packages/content/guide.json speakers (champions). Clips go to audio/voices/<lang>/<key>.mp3 with an
index.json of the words and voice of each, so build.py can tell when a line changed. Up-to-date clips
are skipped; clips of lines that are gone are deleted. Needs the `kokoro` package, its weights and ffmpeg
(setup in tools/voice/record.py).
"""
import json
import os
import pathlib
import subprocess
import sys
import tempfile

os.environ.setdefault('HF_HUB_OFFLINE', '1')
import soundfile as sf

here = pathlib.Path(__file__).parent.parent
root = here.parent.parent
sys.path.insert(0, str(root / 'tools' / 'voice'))
from pauses import speak, RATE
from say import pipeline, KOKORO

V = json.loads((here / 'voices.json').read_text())
guide = json.loads((root / 'packages' / 'content' / 'guide.json').read_text())
langs_cfg = json.loads((root / 'tools' / 'voice' / 'langs.json').read_text())
pipes = {}


def voice_of(lang, kind, who):
    """(engine, speed, pitch in semitones) for this character in this language."""
    if kind == 'friends':
        f = V['friends'][who]
        engine = f['en'] if lang == 'en' else langs_cfg[lang]['speakers'][f['as']]['engine']
        return engine, f['speed'], f['pitch']
    if lang == 'en':
        s = guide['speakers'][who]
        return s['engine'], s.get('speed', guide['speed']), 0
    s = langs_cfg[lang]['speakers'][who]
    return s['engine'], s.get('speed', langs_cfg[lang]['speed']), 0


def encode(audio, mp3, pitch):
    """MP3 at 40 kb/s, loudness evened out; pitch raises (or lowers) voice and formants together, which
    makes a grown voice sound like a child's (or a big creature's), at the same speed."""
    mp3.parent.mkdir(parents=True, exist_ok=True)
    k = 2 ** (pitch / 12)
    shift = 'asetrate=%d,aresample=%d,atempo=%.5f,' % (round(RATE * k), RATE, 1 / k) if pitch else ''
    with tempfile.NamedTemporaryFile(suffix='.wav') as wav:
        sf.write(wav.name, audio, RATE)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav.name, '-af', shift + 'silenceremove=start_periods=1:start_threshold=-50dB,loudnorm=I=-18:TP=-2:LRA=7',
                        '-ar', '24000', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '40k', '-map_metadata', '-1', str(mp3)], check=True)


for lang in sys.argv[1:] or V['langs']:
    jobs = json.loads(subprocess.run(['node', str(here / 'tools' / 'voice-lines.js'), lang], check=True, capture_output=True).stdout)['lines']
    out = here / 'audio' / 'voices' / lang
    index_path = out / 'index.json'
    old = json.loads(index_path.read_text()) if index_path.exists() else {}
    index = {}
    for j in jobs:
        engine, speed, pitch = voice_of(lang, j['kind'], j['who'])
        want = {'who': j['who'], 'voice': engine, 'speed': speed, 'pitch': pitch, 'text': j['text']}
        mp3 = out / (j['key'] + '.mp3')
        if old.get(j['key']) == want and mp3.exists():
            index[j['key']] = want
            continue
        code = 'a' if lang == 'en' else KOKORO[lang]
        if code not in pipes:
            pipes[code] = pipeline(code)
        audio = speak(pipes[code], j['text'], engine, speed, guide['pause']['comma'], guide['pause']['stop'])
        encode(audio, mp3, pitch)
        index[j['key']] = want
        print(lang, j['key'], round(len(audio) / RATE, 1), 's', flush=True)
        out.mkdir(parents=True, exist_ok=True)
        index_path.write_text(json.dumps(dict(old, **index), indent=1, ensure_ascii=False) + '\n')
    for f in out.glob('*.mp3'):
        if f.stem not in index:
            f.unlink()
    index_path.write_text(json.dumps(index, indent=1, ensure_ascii=False) + '\n')
    print(lang, len(index), 'clips', flush=True)
