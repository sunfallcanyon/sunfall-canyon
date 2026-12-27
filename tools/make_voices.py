"""Speaks the lines in voices/lines.json into one MP3 each, in voices/<person>/, and notes the shapes their mouth makes.

  python tools/make_voices.py <folder with kokoro-v1.0.onnx and voices-v1.0.bin> [person ...]

Needs ffmpeg and:  pip install kokoro-onnx soundfile onnx
The voices are made by Kokoro (Apache 2.0). Its two files are on the releases page of github.com/thewh1teagle/kokoro-onnx.
Only lines that are new or changed are spoken again. Then run tools/pack_voices.js to put them into the game.

The shapes go into voices/<person>/lips.json, a string for each line: a letter for the shape (see SHAPE) and one figure in
base 36 for how long it is held, in fiftieths of a second, over and over from the start of the MP3 to its end.
"""
import hashlib, json, os, re, subprocess, sys
import numpy as np
import onnxruntime as ort
from kokoro_onnx import Kokoro

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'voices')
RATE = 24000
# the sounds of speech, by the shape of the mouth that makes them
SHAPE = {c: s for s, cs in {
    'a': 'aɑæʌɐA', 'e': 'eɛəɜɘ', 'i': 'iɪjɨ', 'o': 'oɔɒ', 'u': 'uʊwʉ', 'r': 'ɹrɚɝ', 'm': 'mbp', 'f': 'fv', 't': 'θð', 'l': 'lɫ',
    's': 'sz', 'c': 'ʃʒʧʤ', 'd': 'tdnɾ', 'k': 'kɡgŋx', 'h': 'hʔ'}.items() for c in cs}
DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz'


def load(folder):
    # the model works out how long every sound lasts, and how high, on its way to the voice: a copy of it says how long as well,
    # takes a speed for each sound, and a lift for the pitch (1: as it is)
    timed = os.path.join(folder, 'kokoro-v1.0-told.onnx')
    if not os.path.exists(timed):
        import onnx
        m = onnx.load(os.path.join(folder, 'kokoro-v1.0.onnx')); nodes = {n.input[0]: n for n in m.graph.node if n.input and n.op_type in ('Clip', 'Cast')}
        frames = nodes[nodes[next(n for n in m.graph.node if n.op_type == 'Round').output[0]].output[0]].output[0]
        m.graph.node.append(onnx.helper.make_node('Identity', [frames], ['duration']))
        m.graph.output.append(onnx.helper.make_tensor_value_info('duration', onnx.TensorProto.INT64, None))
        next(i for i in m.graph.input if i.name == 'speed').type.tensor_type.shape.dim[0].dim_param = 'sounds'
        i, n = next((i, n) for i, n in enumerate(m.graph.node) if n.name.endswith('F0_proj/Conv')); high = n.output[0]; n.output[0] = high + '_told'
        m.graph.node.insert(i + 1, onnx.helper.make_node('Mul', [n.output[0], 'lift'], [high]))
        m.graph.input.append(onnx.helper.make_tensor_value_info('lift', onnx.TensorProto.FLOAT, ['steps']))
        m.graph.initializer.append(onnx.helper.make_tensor('lift', onnx.TensorProto.FLOAT, [1], [1.0])); onnx.save(m, timed)
    so = ort.SessionOptions(); so.intra_op_num_threads = int(os.environ.get('THREADS', '0'))
    k = Kokoro.from_session(ort.InferenceSession(timed, so, providers=['CPUExecutionProvider']), os.path.join(folder, 'voices-v1.0.bin'))
    assert k.has_timings
    return k


def sounds(k, voice, told, speed):
    """Sounds written out one by one: how, is in _about in lines.json."""
    ph, long, high, up = '', [], [], 1
    for c, n in re.findall(r'(\D)(\d+(?:\.\d+)?)?', told):
        if c in '{}': up = float(n or 1.3) if c == '{' else 1
        else: ph += c; long.append(float(n or 1)); high.append(up)
    ids = k.tokenizer.tokenize(ph); assert len(ids) == len(ph), 'a sound it does not know: ' + ph
    ask = {k._tokens_input: np.array([[0, *ids, 0]], np.int64), 'style': np.asarray(k._style_for(k.get_voice_style(voice), len(ids)), np.float32).reshape(1, 256),
           'speed': np.array([speed, *(speed / n for n in long), speed], np.float32)}
    frames = k.sess.run(None, ask)[1].ravel(); ease = np.hanning(15)[1:-1]; ease /= ease.sum()   # the pitch goes up and comes down again over a few hundredths of a second
    ask['lift'] = np.convolve(np.pad(np.repeat([1, *high, 1], frames * 2), 6, mode='edge'), ease, 'valid').astype(np.float32)
    x, frames = (v.ravel() for v in k.sess.run(None, ask)); at = np.concatenate([[0], np.cumsum(frames)]) / frames.sum() * len(x) / RATE
    on = np.flatnonzero(np.abs(x) > 0.012); cut = max(0, on[0] - 240); x = x[cut:on[-1] + 1200].copy(); n = min(240, len(x) // 2); x[:n] *= np.linspace(0, 1, n); x[-n:] *= np.linspace(1, 0, n)
    return x, [(p, at[i + 1] - cut / RATE, min(at[i + 2] - cut / RATE, len(x) / RATE)) for i, p in enumerate(ph)]


def told(k, voice, parts, speed):
    xs, said, at = [], [], 0.0
    for p in parts:
        if isinstance(p, str): x, s = sounds(k, voice, p, speed); said += [(c, a + at, b + at) for c, a, b in s]
        else: x = np.zeros(round(p * RATE)); said.append((' ', at, at + p))
        xs.append(x); at += len(x) / RATE
    return np.concatenate(xs).astype(np.float32), said


def speak(k, voice, text, speed):
    x, sr, said = k.create_timed(text, voice=voice, speed=speed, lang='en-gb' if voice[0] == 'b' else 'en-us', sentence_pause=0, clause_pause=0)
    assert sr == RATE
    # the quiet before the first word and after the last goes, down to a breath of it
    on = np.flatnonzero(np.abs(x) > 0.012); cut = max(0, on[0] - 480)
    x = x[cut:on[-1] + 2400]
    fade = np.linspace(0, 1, 240)
    x[:240] *= fade; x[-240:] *= fade[::-1]
    return x.astype(np.float32), [(t.phoneme, t.start - cut / RATE, t.end - cut / RATE) for t in said]


def save(x, pitch, out):
    # a deeper or lighter voice is the same words played slower or faster, then brought back to the same length
    chain = ([f'asetrate={int(RATE * pitch)}', f'aresample={RATE}', f'atempo={1 / pitch:.4f}'] if pitch != 1 else [])
    chain += ['highpass=f=75', 'acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120:makeup=2dB', 'loudnorm=I=-15:TP=-1.5:LRA=7', f'aresample={RATE}']
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', 'pipe:0', '-af', ','.join(chain),
                    '-c:a', 'libmp3lame', '-b:a', '40k', '-write_xing', '0', '-id3v2_version', '0', '-map_metadata', '-1', out], input=x.tobytes(), check=True)


def loud(x, hz=200):
    n = RATE // hz; x = x[:len(x) // n * n].reshape(-1, n)
    e = np.log10(np.sqrt((x ** 2).mean(1)) + 3e-3); return e - e.mean()


def lag(x, mp3):
    """How much later things come in the MP3 than they were spoken (an MP3 starts with a little silence), in seconds; and its length."""
    y = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', mp3, '-f', 'f32le', '-ac', '1', '-ar', str(RATE), 'pipe:1'], capture_output=True, check=True).stdout, np.float32)
    a, b = loud(x), loud(y); best = (-9, 0)
    for d in range(-10, 41):
        u, v = (a, b[d:]) if d >= 0 else (a[-d:], b); n = min(len(u), len(v)); c = np.corrcoef(u[:n], v[:n])[0, 1]
        best = max(best, (c, d))
    return best[1] / 200, len(y) / RATE, best[0]


def lips(said, late, sec):
    # what each stretch of time looks like. A stress mark goes with the sound after it, a long mark or a short gap with the one before
    runs = []; held = None
    for ph, a, b in said:
        a, b = a + late, b + late
        s = SHAPE.get(ph)
        if s is None:
            if ph in 'ˈˌ': held = a if held is None else held; continue
            s = runs[-1][0] if runs and (ph in 'ːˑ' or b - a < 0.09) else '_'
        if held is not None: a, held = held, None
        if runs and runs[-1][0] == s: runs[-1][2] = b
        else: runs.append([s, a, b])
    out = ''; at = 0
    for s, a, b in [['_', 0, runs[0][1]], *runs, ['_', runs[-1][2], sec]]:
        end = max(at, round(min(b, sec) * 50))
        while end > at: n = min(35, end - at); out += s + DIGITS[n]; at += n
    return out


def main():
    k, only = load(sys.argv[1]), sys.argv[2:]
    people = json.load(open(os.path.join(ROOT, 'lines.json'), encoding='utf8'))['people']; off = []
    for who, p in people.items():
        if only and who not in only: continue
        d = os.path.join(ROOT, who); os.makedirs(d, exist_ok=True)
        stamp = os.path.join(d, 'made.json'); made = json.load(open(stamp)) if os.path.exists(stamp) else {}
        shapes = os.path.join(d, 'lips.json'); lip = json.load(open(shapes)) if os.path.exists(shapes) else {}
        for key, text in p['lines'].items():
            speed = p.get('speed', 1.0) * (1.06 if key.startswith('shout') else 1)
            just = p.get('said', {}).get(key)
            h = hashlib.sha1(json.dumps([text, p['voice'], p['pitch'], speed] + ([just] if just else [])).encode()).hexdigest()[:12]
            out = os.path.join(d, key + '.mp3'); there = made.get(key) == h and os.path.exists(out)
            if there and key in lip: continue
            x, said = told(k, p['voice'], just, speed) if just else speak(k, p['voice'], text, speed)
            if not there: save(x, p['pitch'], out)
            late, sec, sure = lag(x, out); lip[key] = lips(said, late, sec); off.append((round(late, 3), round(sure, 2), who, key))
            made[key] = h
            json.dump(made, open(stamp, 'w'), indent=0); json.dump(lip, open(shapes, 'w'), indent=0)
        for f in os.listdir(d):
            if f.endswith('.mp3') and f[:-4] not in p['lines']: os.remove(os.path.join(d, f)); lip.pop(f[:-4], None); made.pop(f[:-4], None)
        json.dump(made, open(stamp, 'w'), indent=0); json.dump(lip, open(shapes, 'w'), indent=0)
        print(who, len(p['lines']), 'lines', flush=True)
    if off: print('late by', min(off)[0], 'to', max(off)[0], 's · worst match', min(off, key=lambda o: o[1]))


if __name__ == '__main__':
    main()
