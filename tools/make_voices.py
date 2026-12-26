"""Speaks the lines in voices/lines.json into one MP3 each, in voices/<person>/.

  python tools/make_voices.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin> [person ...]

Needs ffmpeg and:  pip install kokoro-onnx soundfile
The voices are made by Kokoro (Apache 2.0). Its two files are on the releases page of github.com/thewh1teagle/kokoro-onnx.
Only lines that are new or changed are spoken again. Then run tools/pack_voices.js to put them into the game.
"""
import hashlib, json, os, subprocess, sys
import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'voices')
RATE = 24000


def speak(k, voice, text, pitch, speed):
    x, sr = k.create(text, voice=voice, speed=speed, lang='en-gb' if voice[0] == 'b' else 'en-us')
    assert sr == RATE
    # the quiet before the first word and after the last goes, down to a breath of it
    on = np.flatnonzero(np.abs(x) > 0.012)
    x = x[max(0, on[0] - 480):on[-1] + 2400]
    fade = np.linspace(0, 1, 240)
    x[:240] *= fade; x[-240:] *= fade[::-1]
    return x.astype(np.float32)


def save(x, pitch, out):
    # a deeper or lighter voice is the same words played slower or faster, then brought back to the same length
    chain = ([f'asetrate={int(RATE * pitch)}', f'aresample={RATE}', f'atempo={1 / pitch:.4f}'] if pitch != 1 else [])
    chain += ['highpass=f=75', 'acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120:makeup=2dB', 'loudnorm=I=-15:TP=-1.5:LRA=7', f'aresample={RATE}']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', 'pipe:0', '-af', ','.join(chain),
                    '-c:a', 'libmp3lame', '-b:a', '40k', '-write_xing', '0', '-id3v2_version', '0', '-map_metadata', '-1', out], input=x.tobytes(), check=True)


def main():
    model, only = sys.argv[1], sys.argv[2:]
    so = ort.SessionOptions(); so.intra_op_num_threads = int(os.environ.get('THREADS', '0'))
    k = Kokoro.from_session(ort.InferenceSession(os.path.join(model, 'kokoro-v1.0.onnx'), so, providers=['CPUExecutionProvider']), os.path.join(model, 'voices-v1.0.bin'))
    people = json.load(open(os.path.join(ROOT, 'lines.json'), encoding='utf8'))['people']
    for who, p in people.items():
        if only and who not in only: continue
        d = os.path.join(ROOT, who); os.makedirs(d, exist_ok=True)
        stamp = os.path.join(d, 'made.json'); made = json.load(open(stamp)) if os.path.exists(stamp) else {}
        for key, text in p['lines'].items():
            speed = p.get('speed', 1.0) * (1.06 if key.startswith('shout') else 1)
            h = hashlib.sha1(json.dumps([text, p['voice'], p['pitch'], speed]).encode()).hexdigest()[:12]
            out = os.path.join(d, key + '.mp3')
            if made.get(key) == h and os.path.exists(out): continue
            save(speak(k, p['voice'], text, p['pitch'], speed), p['pitch'], out)
            made[key] = h
            json.dump(made, open(stamp, 'w'), indent=0)
        for f in os.listdir(d):
            if f.endswith('.mp3') and f[:-4] not in p['lines']: os.remove(os.path.join(d, f))
        print(who, len(p['lines']), 'lines', flush=True)


if __name__ == '__main__':
    main()
