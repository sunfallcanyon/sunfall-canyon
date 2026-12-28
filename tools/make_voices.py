"""Has the lines in voices/lines.json spoken, each with the feeling written down for it (how), into one MP3 each in
voices/<person>/, and notes the shapes their mouth makes.

  python tools/make_voices.py [person or person/line ...]

Needs ffmpeg and:  pip install voxcpm phonemizer espeakng-loader pyloudnorm
The voices are made by VoxCPM2 (Apache 2.0) from the samples of each person's voice in voices/<person>/voice: plain, and in five
moods. A second model, wav2vec2-lv-60-espeak-cv-ft by Facebook (Apache 2.0), hears when each sound is said. Both are fetched from
Hugging Face the first time (5 GB and 1 GB). It wants a graphics card: without one a line takes minutes.
Only lines that are new or changed are spoken again. Then run tools/pack_voices.js to put them into the game.

The shapes go into voices/<person>/lips.json, a string for each line: a letter for the shape (see SHAPE) and one figure in
base 36 for how long it is held, in fiftieths of a second, over and over from the start of the MP3 to its end.
"""
import hashlib, json, os, re, subprocess, sys
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'voices')
RATE = 24000
KBIT = {'nell': 40, 'rosa': 40, 'ida': 40}   # the page can be 16 MB, so the deeper voices make do with 32
BRITISH = ('whitlock', 'ida')
# the sounds of speech, by the shape of the mouth that makes them
SHAPE = {c: s for s, cs in {
    'a': 'aɑæʌɐA', 'e': 'eɛəɜɘ', 'i': 'iɪjɨᵻ', 'o': 'oɔɒ', 'u': 'uʊwʉ', 'r': 'ɹrɚɝ', 'm': 'mbp', 'f': 'fv', 't': 'θð', 'l': 'lɫ',
    's': 'sz', 'c': 'ʃʒʧʤ', 'd': 'tdnɾ', 'k': 'kɡgŋx', 'h': 'hʔ'}.items() for c in cs}
DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz'
# words that are written one way and have to be spelled another way to be said right (hon, short for honey, came out as honor)
SAID = {'hon': 'hun', 'Hon': 'Hun'}
# which sample of the voice a line leans on: the first word of how it is said that is in here
MOOD = {
    'joy': r'overjoy|shout|cheer|excit|whoop|thrill|ecsta|elat|triumph|burst|delight|jubil|amaz|astonish|marvel|enthus|happy|joy|yell|calling out|celebrat|bright',
    'cross': r'furious|angr|outrag|indignan|shrill|snap|threat|scandal|bark|alarm|panic|horrif|shock|scream|warning|stern|menac|offend|scold|cranky|affront|exasperat',
    'hush': r'whisper|hush|secret|conspir|myster|eerie|spook|low voice|ominous|confid',
    'soft': r'tear|sad|sob|choked|broken|tender|sincere|moved|touched|asham|guilt|wistful|nostalg|gentle|soft|quiet|long[ie]|lonel|regret|mourn|worr|humble|grate|fond|dream|peace|hurt|trembl|melanch|sorry|sleepy|sigh|honest|solemn|serious|homesick',
    'play': r'laugh|chuckl|giggl|teas|playful|mischie|jok|sly|smirk|sarcas|boast|cheeky|smug|gloat|amus|flirt|deadpan|dry|mock|grin|wry|brag|proud|pleased|cocky|smil|coax|swagger|warm'}
# how loud it is (LUFS): a whisper stays softer than a shout
LOUD = [(r'whisper|hushed', -18.5), (r'shout|whoop|cheer|scream|yell|shriek|squeal|roaring', -13.8),
        (r'soft|quiet|tender|gentle|sad|tearful|choked|low voice|sleepy|peaceful|broken', -17), (r'', -15.4)]
first = lambda how: how.split(', then ')[0]
spoken = lambda text: re.sub(r'\b(' + '|'.join(SAID) + r')\b', lambda m: SAID[m[0]], text)


def mood(how):
    hits = [(m.start(), k) for k, r in MOOD.items() for m in [re.search(r, first(how))] if m]
    return min(hits)[1] if hits else 'plain'


def trim(x, hz, longest=0.62):
    """The quiet at both ends goes, and long waits are shortened."""
    n = hz // 100; e = np.sqrt(np.convolve(x ** 2, np.ones(3 * n) / (3 * n), 'same')[::n] + 1e-12); q = e < np.percentile(e, 97) * 0.03
    on = np.flatnonzero(~q); i, end, keep = max(0, on[0] - 3), min(len(e), on[-1] + 12), []
    while i < end:
        j = i
        while j < end and q[j] == q[i]: j += 1
        if q[i] and (j - i) / 100 > longest: h = int(longest * 50); keep += [(i, i + h), (j - h, j)]
        else: keep.append((i, j))
        i = j
    out, f, last = np.zeros(0, np.float32), n // 2, None
    for a, b in keep:
        c = x[a * n:b * n].astype(np.float32)
        if len(out) and a != last: w = np.linspace(0, 1, f, dtype=np.float32); out[-f:] = out[-f:] * (1 - w) + c[:f] * w; c = c[f:]
        out = np.concatenate([out, c]); last = b
    a, b = hz // 100, hz // 25; out[:a] *= np.linspace(0, 1, a, dtype=np.float32); out[-b:] *= np.linspace(1, 0, b, dtype=np.float32)
    return out


def ffmpeg(x, hz, chain, *args):
    return subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(hz), '-ac', '1', '-i', 'pipe:0', '-af', chain, *args], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout


def save(x, hz, how, out, kbit=32):
    """One steady gain for the whole line: what is soft in it stays soft."""
    import pyloudnorm
    x = np.frombuffer(ffmpeg(trim(x, hz), hz, f'highpass=f=70,aresample={RATE},acompressor=threshold=-22dB:ratio=1.8:attack=12:release=180', '-ar', str(RATE), '-f', 'f32le', 'pipe:1'), np.float32)
    now = pyloudnorm.Meter(RATE).integrated_loudness(np.pad(x, (0, max(0, int(0.45 * RATE) - len(x)))).astype(float)); want = next(v for r, v in LOUD if re.search(r, first(how)))
    ffmpeg(x * (10 ** ((want - now) / 20) if np.isfinite(now) else 1), RATE, 'alimiter=limit=0.89:attack=2:release=40:level=0', '-ar', str(RATE),
           '-c:a', 'libmp3lame', '-b:a', f'{kbit}k', '-compression_level', '0', '-write_xing', '0', '-id3v2_version', '0', '-map_metadata', '-1', out)


def heard(file):
    return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', file, '-f', 'f32le', '-ac', '1', '-ar', '16000', 'pipe:1'], capture_output=True, check=True).stdout, np.float32)


class Ear:
    """Hears when each sound of a line is said: the sounds the words should have, laid along what the model hears."""
    PULL, LATE = 0.8, 0.03   # where one sound gives way to the next, between their two peaks; and how much later than its peak a sound is
    PAIRS = {'əʊ': ['oʊ'], 'ɒ': ['ɑː'], 'eə': ['ɛ', 'ɚ'], 'ɪə': ['iə'], 'ʊə': ['ʊɹ'], 'ɑ̃': ['ɑː'], 'g': ['ɡ']}   # what it calls them

    def __init__(s, folder=None):
        import espeakng_loader, torch
        from phonemizer.backend import EspeakBackend
        from phonemizer.backend.espeak.wrapper import EspeakWrapper
        from phonemizer.separator import Separator
        from transformers import Wav2Vec2ForCTC
        from transformers.utils import cached_file
        folder = folder or os.environ.get('EAR', 'facebook/wav2vec2-lv-60-espeak-cv-ft')
        EspeakWrapper.set_library(espeakng_loader.get_library_path()); EspeakWrapper.set_data_path(espeakng_loader.get_data_path())
        torch.set_grad_enabled(False); s.model = Wav2Vec2ForCTC.from_pretrained(folder, dtype=torch.float32).eval(); s.ids = json.load(open(cached_file(folder, 'vocab.json'), encoding='utf8'))
        s.names = {v: k for k, v in s.ids.items()}; s.sep = Separator(phone=' ', word=' | '); s.say = {l: EspeakBackend(l, with_stress=False, preserve_punctuation=False) for l in ('en-us', 'en-gb')}

    def sounds(s, text, lang):
        out = []
        for p in s.say[lang].phonemize([text], separator=s.sep, strip=True)[0].split():
            if p != '|': out += [p] if p in s.ids else s.PAIRS.get(p) or [c for c in re.findall(r'.ː?', p) if c in s.ids] or [c for c in p if c in s.ids]
        return out

    def listen(s, x):
        import torch
        return s.model(torch.tensor((x - x.mean()) / (x.std() + 1e-7), dtype=torch.float32)[None]).logits

    def slips(s, x, text, lang):
        """How many of the sounds the words should have are not what is heard, 0 to 1."""
        i = s.listen(x)[0].argmax(-1).tolist(); got = [s.names[a] for a, b in zip(i, [None] + i) if a != b and a != s.ids['<pad>']]
        alike = str.maketrans({'ː': '', 'ɐ': 'ə', 'ʌ': 'ə', 'ɾ': 't', 'ᵻ': 'ɪ', 'ɚ': 'əɹ', 'ɑ': 'a', 'ɔ': 'a'}); a, b = (''.join(p).translate(alike) for p in (s.sounds(text, lang), got)); d = list(range(len(b) + 1))
        for i, u in enumerate(a):
            was, d[0] = d[:], i + 1
            for j, v in enumerate(b): d[j + 1] = min(was[j + 1] + 1, d[j] + 1, was[j] + (u != v))
        return d[-1] / len(a)

    def when(s, x, text, lang):
        """[(sound, from, to)], silences as ' ', for a recording at 16 kHz."""
        import torch, torchaudio.functional as F
        ph, sec, pad = s.sounds(text, lang), len(x) / 16000, s.ids['<pad>']; lp = s.listen(x).log_softmax(-1); hop = sec / lp.shape[1]
        at, score = F.forced_align(lp, torch.tensor([[s.ids[p] for p in ph]]), blank=pad); mid = [(t.start + t.end) / 2 * hop + s.LATE for t in F.merge_tokens(at[0], score[0].exp(), blank=pad)]
        e = np.sqrt(np.convolve(x ** 2, np.ones(400) / 400, 'same')[::160] + 1e-10); q = e < np.percentile(e, 95) * 0.045; gaps, i = [], 0
        while i < len(q):
            j = i
            while j < len(q) and q[j]: j += 1
            if j - i >= 7: gaps.append((i / 100, j / 100))
            i = max(j, i + 1)
        a = next((b for a, b in gaps if a <= 0.011), 0); b = next((a for a, b in gaps if b >= sec - 0.02), sec)
        edge = [min(max(a, mid[0] - 0.09), mid[0])] + [u + (v - u) * s.PULL for u, v in zip(mid, mid[1:])] + [max(min(b, mid[-1] + 0.25), mid[-1] + 0.04)]; out = []
        for p, a, b in zip(ph, edge, edge[1:]):
            at, bits = a, []
            for u, v in ((max(a, u), min(b, v)) for u, v in gaps if u < b and v > a):
                if v - u < 0.06: continue
                if u - at > 0.015: bits.append([p, at, u])
                bits.append([' ', u, v]); at = v
            if b - at > 0.005 or not bits: bits.append([p, at, b])
            most = max([q for q in bits if q[0] != ' '] or bits, key=lambda q: q[2] - q[1])   # split by a silence, it belongs to the longer side
            for q in bits:
                q[0] = p if q is most else ' '
                if out and q[0] == ' ' == out[-1][0]: out[-1][2] = q[2]
                else: out.append(q)
        return out


def lips(said, sec):
    runs = []
    for p, a, b in said:   # a sound made of two is one and then the other
        c = ['c'] if p in ('tʃ', 'dʒ') else [SHAPE[q] for q in p if q in SHAPE] or ['_']; at = a
        for q, k in zip(c, [0.6, 0.4] if len(c) == 2 else [1 / len(c)] * len(c)):
            to = at + (b - a) * k
            if runs and runs[-1][0] == q: runs[-1][2] = to
            else: runs.append([q, at, to])
            at = to
    out, at = '', 0
    for s, a, b in [['_', 0, runs[0][1]], *runs, ['_', runs[-1][2], sec]]:
        end = max(at, round(min(b, sec) * 50))
        while end > at: n = min(35, end - at); out += s + DIGITS[n]; at += n
    return out


tongue = lambda who: 'en-gb' if who in BRITISH else 'en-us'
mark = lambda p, key: hashlib.sha1(json.dumps([p['lines'][key], p['voice'], p['how'][key]]).encode()).hexdigest()[:12]


def keep(who, p, key, x, hz, ear):
    """A good take: its MP3, the shapes of the mouth, and a note of what it was made from."""
    d = os.path.join(ROOT, who); out = os.path.join(d, key + '.mp3'); save(x, hz, p['how'][key], out, KBIT.get(who, 32)); y = heard(out)
    for name, v in (('lips', lips(ear.when(y, spoken(p['lines'][key]), tongue(who)), len(y) / 16000)), ('made', mark(p, key))):
        f = os.path.join(d, name + '.json'); all = json.load(open(f)) if os.path.exists(f) else {}; all[key] = v
        json.dump({k: all[k] for k in p['lines'] if k in all}, open(f, 'w'), indent=0)


def main():
    people, only, todo = json.load(open(os.path.join(ROOT, 'lines.json'), encoding='utf8'))['people'], sys.argv[1:], []
    for who, p in people.items():
        d = os.path.join(ROOT, who); f = os.path.join(d, 'made.json'); made = json.load(open(f)) if os.path.exists(f) else {}
        todo += [(who, key) for key in p['lines'] if (not only or who in only or f'{who}/{key}' in only) and not (made.get(key) == mark(p, key) and os.path.exists(os.path.join(d, key + '.mp3')))]
        for f in os.listdir(d):   # lines that are gone
            if f.endswith('.mp3') and f[:-4] not in p['lines']: os.remove(os.path.join(d, f))
    print(len(todo), 'lines to speak', flush=True)
    if not todo: return
    import torch
    from voxcpm import VoxCPM
    model, ear = VoxCPM.from_pretrained(os.environ.get('VOXCPM', 'openbmb/VoxCPM2'), load_denoiser=False), Ear(); hz = model.tts_model.sample_rate
    for who, key in todo:
        p, takes = people[who], []; say, how = spoken(p['lines'][key]), p['how'][key]
        for seed, sample in ((1, 'plain'), (1, mood(how)), (2, 'plain')):   # three takes, and the one with the clearest words is kept
            torch.manual_seed(seed); x = model.generate(text=f"({p['voice']}, {how}){say}", reference_wav_path=os.path.join(ROOT, who, 'voice', sample + '.mp3'))
            y = np.frombuffer(ffmpeg(x, hz, 'anull', '-ar', '16000', '-f', 'f32le', 'pipe:1'), np.float32); takes.append((ear.slips(y, say, tongue(who)), len(takes), x))
        keep(who, p, key, min(takes)[2], hz, ear); print(who, key, flush=True)


if __name__ == '__main__':
    main()
