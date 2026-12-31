"""Tạo audio giọng Mỹ và giọng Anh cho một chủ đề (Kokoro, mã nguồn mở, Apache 2.0).
Cách chạy: python scripts/gen_audio.py topic-01.json THU_MUC_MODEL THU_MUC_RA
Cần: pip install kokoro-onnx soundfile, ffmpeg, và hai tệp kokoro-v1.0.onnx, voices-v1.0.bin.
Kết quả: media/<bài>-us.mp3, <bài>-gb.mp3, media/tNN-words-*.mp3 và content/voice-NN.json (câu nào nằm ở giây nào)."""
import json, os, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np, soundfile as sf

SR = 24000
VOICES = {'us': ('af_heart', 'am_michael', 'en-us'), 'gb': ('bf_emma', 'bm_george', 'en-gb')}
engine = None

def key(t):  # phải giống hàm key() trong web/js/voice.js
    return re.sub(r'[^a-z0-9]+', ' ', re.sub(r"[’']", '', t.lower())).strip()

def spoken(t):
    t = t.replace('’', "'")
    t = re.sub(r'\b(\d+):(\d\d)\b', lambda m: m[1] + ('' if m[2] == '00' else ' oh ' + m[2][1] if m[2][0] == '0' else ' ' + m[2]), t)
    t = re.sub(r'\ba\.m\.?(?=\W|$)', 'AM', t); t = re.sub(r'\bp\.m\.?(?=\W|$)', 'PM', t)
    t = re.sub(r'\s*/\s*', ', ', re.sub(r'\([^)]*\)', '', t)).strip()
    return t if t[-1] in '.?!' else t + '.'

def clip(job):
    global engine
    text, acc, male, speed = job
    if engine is None:
        import onnxruntime as ort
        from kokoro_onnx import Kokoro
        so = ort.SessionOptions(); so.intra_op_num_threads = 2
        engine = Kokoro.from_session(ort.InferenceSession(sys.argv[2] + '/kokoro-v1.0.onnx', so), sys.argv[2] + '/voices-v1.0.bin')
    v = VOICES[acc]
    w = engine.create(spoken(text), voice=v[1 if male else 0], lang=v[2], speed=speed)[0]
    loud = np.where(np.abs(w) > np.abs(w).max() * .012)[0]
    w = w[max(0, loud[0] - int(.03 * SR)):loud[-1] + int(.12 * SR)].copy()
    a, b = int(.01 * SR), int(.06 * SR)
    w[:a] *= np.linspace(0, 1, a); w[-b:] *= np.linspace(1, 0, b)
    w *= .1 / np.sqrt(np.mean(w ** 2))
    return (w * min(1, .9 / np.abs(w).max())).astype(np.float32)

def plan(topic):
    """{tên tệp: {khóa: (câu, giọng nam?, tốc độ)}}. Câu đã có trong bản thu thật (có mốc giây "t") thì không tạo lại."""
    out, words = {}, {}
    for p in topic['parts']:
        for L in p['lessons']:
            c = out[L['media']] = {}
            real = {key(l['en']) for l in L['lines'] if l.get('t')}
            for x in L.get('lesson', []):
                if x['type'] == 'pattern': t = x['ex'].split(' – ')[0]; key(t) in real or c.setdefault(key(t), (t, False, .92))
            for v in L['vocab']:
                c.setdefault(key(v['en']), (v['en'], False, .85))
                if v.get('ex') and key(v['ex']) not in real: c.setdefault(key(v['ex']), (v['ex'], False, .92))
            for l in L['lines']:
                male = l.get('who') == 'B'
                if not l.get('t'): c[key(l['en']) + ('|b' if male else '')] = (l['en'], male, .92)
                for w in l['en'].split():
                    if re.search('[A-Za-z]', w): words.setdefault(key(w), (w.strip('.,!?'), False, .85))
    out[f"t{topic['n']:02d}-words"] = words
    return out

if __name__ == '__main__':
    topic, dest = json.load(open(sys.argv[1])), sys.argv[3]
    os.makedirs(dest + '/media', exist_ok=True); os.makedirs(dest + '/content', exist_ok=True)
    P = plan(topic)
    jobs = [(f, a, k, v) for f, c in P.items() for a in VOICES for k, v in c.items()]
    with ProcessPoolExecutor(2) as pool:
        clips = list(pool.map(clip, [(v[0], a, v[1], v[2]) for _, a, _, v in jobs], chunksize=4))
    index, parts = {a: {} for a in VOICES}, {}
    for (f, a, k, v), w in zip(jobs, clips):
        buf = parts.setdefault((f, a), [np.zeros(int(.2 * SR), np.float32)])
        at = sum(map(len, buf)) / SR
        index[a].setdefault(k, [f, round(at, 2), round(at + len(w) / SR, 2)])
        buf += [w, np.zeros(int(.3 * SR), np.float32)]
    for (f, a), buf in parts.items():
        wav = f'{dest}/{f}-{a}.wav'; sf.write(wav, np.concatenate(buf), SR)
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', wav, '-ac', '1', '-b:a', '64k', f'{dest}/media/{f}-{a}.mp3'], check=True)
    json.dump(index, open(f"{dest}/content/voice-{topic['n']:02d}.json", 'w'), ensure_ascii=False, separators=(',', ':'))
    print(len(jobs), 'clips')
