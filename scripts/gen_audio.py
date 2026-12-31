"""Tạo audio giọng Mỹ và giọng Anh cho một chủ đề (Kokoro, mã nguồn mở, Apache 2.0).
Cách chạy: python scripts/gen_audio.py topic-01.json THU_MUC_MODEL THU_MUC_RA THU_MUC_WHISPER
Cần: pip install kokoro-onnx soundfile sherpa-onnx, ffmpeg, whisper small.en của sherpa-onnx, và hai tệp kokoro-v1.0.onnx, voices-v1.0.bin.
Kết quả: media/<bài>-us.mp3, <bài>-gb.mp3 và content/voice-NN.json (câu nào nằm ở giây nào)."""
import json, os, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np, soundfile as sf

SR = 24000
VOICES = {'us': ('af_heart', 'am_michael', 'en-us'), 'gb': ('bf_emma', 'bm_george', 'en-gb')}
engine = ears = None

def key(t):  # phải giống hàm key() trong web/js/voice.js
    return re.sub(r'[^a-z0-9]+', ' ', re.sub(r"[’']", '', t.lower())).strip()

def spoken(t):
    t = t.replace('’', "'")
    t = re.sub(r'\b(\d+):(\d\d)\b', lambda m: m[1] + ('' if m[2] == '00' else ' oh ' + m[2][1] if m[2][0] == '0' else ' ' + m[2]), t)
    t = re.sub(r'\b(19|20)([1-9]\d)\b', r'\1 \2', t)  # năm: 2020 đọc là twenty twenty
    t = re.sub(r'\ba\.m\.?(?=\W|$)', 'AM', t); t = re.sub(r'\bp\.m\.?(?=\W|$)', 'PM', t)
    t = re.sub(r'\s*/\s*', ', ', re.sub(r'\([^)]*\)', '', t)).strip()
    return t if t[-1] in '.?!' else t + '.'

def same(a, b):
    """So chữ, coi 5 và five là một, bỏ khoảng trắng."""
    names = 'zero one two three four five six seven eight nine ten'.split()
    def flat(t):
        t = t.replace('twenty', '20').replace('20 20', '2020')
        return ''.join(str(names.index(w)) if w in names else w for w in t.split())
    return flat(a) == flat(b)

def tidy(w):
    a, b = int(.005 * SR), int(.05 * SR)
    w = w.copy(); w[:a] *= np.linspace(0, 1, a); w[-b:] *= np.linspace(1, 0, b)
    w *= .1 / np.sqrt(np.mean(w ** 2))
    return (w * min(1, .9 / np.abs(w).max())).astype(np.float32)

def pieces(w, quiet=.012, gap=.09):
    """Tách theo khoảng lặng dài hơn gap giây."""
    n = int(.01 * SR)
    r = np.array([np.sqrt(np.mean(w[i:i + n] ** 2)) for i in range(0, len(w) - n, n)])
    on, out = np.where(r > r.max() * quiet)[0], []
    for i in on:
        if out and (i - out[-1][1]) * .01 < gap: out[-1][1] = i
        else: out.append([i, i])
    return [w[max(0, x * n - 2 * n):(y + 5) * n] for x, y in out]

def heard(w):
    global ears
    if ears is None:
        import sherpa_onnx
        d = sys.argv[4] + '/small.en-'
        ears = sherpa_onnx.OfflineRecognizer.from_whisper(encoder=d + 'encoder.int8.onnx', decoder=d + 'decoder.int8.onnx', tokens=d + 'tokens.txt', num_threads=1)
    x = np.concatenate([np.zeros(int(.3 * SR)), w, np.zeros(int(.3 * SR))])
    x = np.interp(np.arange(0, len(x), SR / 16000), np.arange(len(x)), x).astype(np.float32)
    s = ears.create_stream(); s.accept_waveform(16000, x); ears.decode_stream(s)
    return key(s.result.text)

def clip(job):
    """Cụm ngắn đọc riêng hay bị dính âm thừa, nên đọc sau một câu dẫn rồi cắt ra, và chỉ nhận bản mà máy nghe đúng chữ."""
    global engine
    text, acc, male = job
    if engine is None:
        import onnxruntime as ort
        from kokoro_onnx import Kokoro
        so = ort.SessionOptions(); so.intra_op_num_threads = 1
        engine = Kokoro.from_session(ort.InferenceSession(sys.argv[2] + '/kokoro-v1.0.onnx', so), sys.argv[2] + '/voices-v1.0.bin')
    names, t = VOICES[acc], spoken(text)
    t = t[0].upper() + t[1:]
    long, first = len(t.split()) > 6, None
    ways = [(t, 0)] if long else [('Here is the next one... ' + t, -1), (f'Here is the next one... {t[:-1]}... Thank you.', -2), ('Listen and repeat. ' + t, -1), (t, 0)]
    want = key(text)
    for speed in (.85, .8, .9, .95, .75):
        for say, at in ways:
            w = engine.create(say, voice=names[1 if male else 0], lang=names[2], speed=speed)[0]
            for p in [[w]] if long else [pieces(w), pieces(w, gap=.15)]:
                if len(p) < abs(at): continue
                c = tidy(p[at]); first = c if first is None else first
                if same(heard(c), want): return c, True
    if not long:  # đọc riêng rồi cắt dần âm thừa ở cuối
        w = pieces(engine.create(t, voice=names[1 if male else 0], lang=names[2], speed=.8)[0], quiet=.04, gap=9)[0]
        for cut in (.06, .12, .18):
            c = tidy(w[:-int(cut * SR)])
            if same(heard(c), want): return c, True
    return first, False

def plan(topic):
    """{tên tệp: {khóa: (câu, giọng nam?)}}. Câu đã có trong bản thu thật (có mốc giây "t") thì không tạo lại."""
    out = {}
    for p in topic['parts']:
        for L in p['lessons']:
            c = out[L['media']] = {}
            real = {key(l['en']) for l in L['lines'] if l.get('t')}
            texts = [x['ex'].split(' – ')[0] for x in L.get('lesson', []) if x['type'] == 'pattern'] + [v['en'] for v in L['vocab']]
            for t in texts:
                if key(t) not in real: c.setdefault(key(t), (t, False))
            for l in L['lines']:
                if not l.get('t'): c[key(l['en']) + ('|b' if l.get('who') == 'B' else '')] = (l['en'], l.get('who') == 'B')
    return out

if __name__ == '__main__':
    topic, dest = json.load(open(sys.argv[1])), sys.argv[3]
    os.makedirs(dest + '/media', exist_ok=True); os.makedirs(dest + '/content', exist_ok=True)
    P = plan(topic)
    jobs = [(f, a, k, v) for f, c in P.items() for a in VOICES for k, v in c.items()]
    with ProcessPoolExecutor(4) as pool:
        clips = list(pool.map(clip, [(v[0], a, v[1]) for _, a, _, v in jobs]))
    index, parts = {a: {} for a in VOICES}, {}
    for (f, a, k, v), (w, _) in zip(jobs, clips):
        buf = parts.setdefault((f, a), [np.zeros(int(.2 * SR), np.float32)])
        at = sum(map(len, buf)) / SR
        index[a].setdefault(k, [f, round(at, 2), round(at + len(w) / SR, 2)])
        buf += [w, np.zeros(int(.3 * SR), np.float32)]
    for (f, a), buf in parts.items():
        wav = f'{dest}/{f}-{a}.wav'; sf.write(wav, np.concatenate(buf), SR)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-ac', '1', '-b:a', '64k', f'{dest}/media/{f}-{a}.mp3'], check=True)
    json.dump(index, open(f"{dest}/content/voice-{topic['n']:02d}.json", 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(jobs), 'clips, chưa đạt:', [(a, k) for (_, a, k, _), (_, ok) in zip(jobs, clips) if not ok])
