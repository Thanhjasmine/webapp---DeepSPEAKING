// Chấm từng âm ngay trên máy người học, không gửi giọng nói đi đâu.
// Cách làm: so bản ghi với cách đọc đúng và với các lỗi người Việt hay mắc ở từng âm, xem bên nào khớp hơn.
import { VOWELS as V } from './sounds.js';
import { number } from './score.js';

// Âm đúng: các âm hay bị nói nhầm thành. '-' là bỏ mất âm.
// Không xét các khác biệt do giọng Anh, Mỹ (như up, talk, work), vì người bản xứ cũng nói khác nhau.
const MISTAKES = { TH: ['T', 'S', 'F'], DH: ['D', 'Z'], S: ['SH', '-'], Z: ['S', '-'], SH: ['S'], ZH: ['Z', 'SH'], CH: ['T', 'SH'], JH: ['Z', 'CH'], T: ['-'], D: ['-', 'T'], K: ['-'], G: ['K', '-'], P: ['B', '-'], B: ['P'], F: ['P', '-'], V: ['B', 'Y', '-'], W: ['V'], R: ['Z', 'L'], L: ['N', '-'], N: ['L', '-'], NG: ['N'], M: ['-'], IY: ['IH'], IH: ['IY'], EH: ['EY'], AE: ['EH', 'AA'], AA: ['AO', 'AH'], AO: ['OW'], OW: ['AO'], UW: ['UH'], UH: ['UW'], EY: ['EH'], AY: ['AA'], AW: ['AA'], OY: ['AO'] };
// Từ chức năng thường đọc lướt, nguyên âm thay đổi nhiều nên không chấm nguyên âm.
const LIGHT = new Set("a an the to at in on of for and or do does is are am my your i'm i'd that's it can me with some so am pm".split(' '));
// Mức chắc chắn cần có trước khi báo lỗi. SURE: báo sai. MAYBE: chỉ nhắc là chưa rõ.
const SURE = 1e-6, MAYBE = 1e-1;

export function makeEngine(decoder, dict) {
  const ids = new Map(), names = {};
  const idOf = p => { let k = ids.get(p); if (!k) { k = 'x' + ids.size; ids.set(p, k); names[k] = p; decoder.add_words([k, p]); } return k; };
  const run = (pcm, slots) => {
    decoder.set_grammar(`#JSGF V1.0;\ngrammar g;\npublic <s> = ${slots.join(' ')};`);
    decoder.start(); decoder.process_audio(pcm, false, true); decoder.stop();
    return (decoder.get_text() || '').split(' ').filter(x => names[x]).map(x => names[x]);
  };
  // Các cách đọc của một từ trong câu, kể cả số và giờ. Từ lạ trả về mảng rỗng.
  const prons = raw => {
    const w = raw.toLowerCase().replace(/[’‘]/g, "'").replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '');
    if (/^[ap]\.?m$/.test(w)) return [w[0] === 'a' ? 'EY EH M' : 'P IY EH M'];
    const t = w.match(/^(\d{1,2})(?::(\d{2}))?$/);
    const list = t ? [number(+t[1]), +t[2] ? number(+t[2]) : ''].join(' ').trim().split(' ') : [w];
    return list.reduce((all, x) => (Object.hasOwn(dict, x) ? dict[x] : []).flatMap(p => all.map(a => (a + ' ' + p).trim())), ['']).filter(Boolean);
  };
  const split = text => text.replace(/[-–—]/g, ' ').split(/\s+/).filter(w => /[a-z0-9]/i.test(w));

  // Các biến thể sai một âm của một từ. next: âm đầu của từ sau.
  const variants = (ps, word, next, locked) => ps.flatMap((ph, i) => {
    if (locked?.has(i)) return [];
    const end = i === ps.length - 1, coda = !V.has(ph) && (end || !V.has(ps[i + 1]));
    if (LIGHT.has(word) && V.has(ph)) return [];
    return (MISTAKES[ph] || []).filter(q => {
      if (q === '-') return coda && ps.length > 1 && !(end && next && !V.has(next) && 'TD'.includes(ph)); // âm t, d nối sang phụ âm sau được bỏ tự nhiên
      return ph === 'P' ? !i : !(['D', 'G'].includes(ph) && !end);
    }).map(q => ({ i, q }));
  });
  // said[i]: âm thực sự nghe được ở vị trí i của cách đọc đúng
  const write = said => said.filter(x => x !== '-').join(' ');
  function hunt(pcm, words, right, weight) {
    let said = right.map(ps => [...ps]);
    for (let round = 0; round < 3; round++) {
      const maps = said.map((s, w) => {
        const fixed = new Set(s.flatMap((x, i) => x === right[w][i] ? [] : [i])), m = new Map([[write(s), s]]);
        for (const { i, q } of variants(right[w], words[w], right[w + 1]?.[0], fixed)) { const c = [...s]; c[i] = q; const k = write(c); if (k && !m.has(k)) m.set(k, c); }
        return m;
      });
      const got = run(pcm, maps.map(m => { const [first, ...rest] = [...m.keys()]; return rest.length ? `(/1/ ${idOf(first)}|${rest.map(p => `/${weight.toFixed(8)}/ ${idOf(p)}`).join('|')})` : idOf(first); }));
      if (got.length !== said.length) return round ? said : null;
      const next = got.map((p, w) => maps[w].get(p));
      if (next.every((s, w) => write(s) === write(said[w]))) break;
      said = next;
    }
    return said;
  }
  const clean = w => w.toLowerCase().replace(/[’‘]/g, "'").replace(/^[^a-z]+|[^a-z]+$/g, '').replace(/\./g, '');

  // Nhận từ trong một danh sách từ, dùng khi trình duyệt không nhận được lời nói.
  function hear(pcm, vocab) {
    const back = new Map();
    for (const w of new Set(vocab.map(clean))) for (const p of prons(w)) if (!back.has(p)) back.set(p, w);
    return back.size ? run(pcm, [`(${[...back.keys()].map(idOf).join('|')})+`]).map(p => back.get(p)) : [];
  }
  // Người học có nói đúng từ này không, hay nói từ khác hẳn
  function isWord(pcm, word, others) {
    const mine = prons(word).map(p => p.split(' ')), own = new Set(mine.flatMap(ps => [ps.join(' '), ...variants(ps, clean(word)).map(({ i, q }) => write(ps.map((x, k) => k === i ? q : x)))]).filter(Boolean));
    const rest = others.flatMap(prons).filter(p => !own.has(p));
    return own.has(run(pcm, [`(${[...own, ...rest].map(idOf).join('|')})`])[0]);
  }
  // Kết quả: [{ word, at, phones: [{ ph, state: 'ok'|'weak'|'bad', got }] }], hoặc null nếu không khớp được.
  // skip: vị trí những từ người học đã bỏ qua.
  function assess(pcm, text, skip = new Set()) {
    const all = split(text).map((word, at) => ({ word, at, ps: prons(word) }));
    if (all.some(w => !w.ps.length)) return null;
    const list = all.filter(w => !skip.has(w.at));
    if (!list.length) return null;
    const first = run(pcm, list.map(w => `(${w.ps.map(idOf).join('|')})`));
    if (first.length !== list.length) return null;
    const right = first.map(p => p.split(' ')), words = list.map(w => clean(w.word));
    const bad = hunt(pcm, words, right, SURE);
    if (!bad) return null;
    const weak = hunt(pcm, words, right, MAYBE) || right;
    return list.map(({ word, at }, w) => ({ word, at, phones: right[w].map((ph, i) => bad[w][i] !== ph ? { ph, state: 'bad', got: bad[w][i] } : weak[w][i] !== ph ? { ph, state: 'weak', got: weak[w][i] } : { ph, state: 'ok' }) }));
  }
  return { assess, hear, isWord, known: w => prons(w).length > 0 };
}

export const phoneScore = words => {
  const all = words.flatMap(w => w.phones);
  return Math.round(100 * all.reduce((s, p) => s + ({ ok: 1, weak: 0.6, bad: 0 })[p.state], 0) / all.length);
};
const FEATURES = { samprate: 16000, lowerf: 130, upperf: 6800, nfilt: 25, transform: 'dct', lifter: 22, feat: '1s_c_d_dd', svspec: '0-12/13-25/26-38', cmn: 'current', varnorm: false, remove_noise: true };
export const CONFIG = { ...FEATURES, loglevel: 'FATAL', beam: 1e-80, wbeam: 1e-60, pbeam: 1e-80 };

let loading;
// Tải bộ chấm âm một lần, khoảng 6 MB, khi người học bấm nói lần đầu.
export const engine = () => loading ??= (async () => {
  const base = new URL('../vendor/soundswallower/', import.meta.url).href;
  const json = url => fetch(url).then(r => { if (!r.ok) throw new Error(url); return r.json(); });
  const [{ default: create }, dict, model] = await Promise.all([import('../vendor/soundswallower/index.js'), json('content/phones.json'), json(base + 'model.json')]);
  const unzip = b64 => new Response(new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip')));
  // Bộ thư viện đọc tệp theo tên. Trả về phần đã giải nén, tên lạ thì báo không có.
  const readFile = async name => model[name] ? unzip(model[name]) : name === 'features' ? new Response(JSON.stringify(FEATURES)) : new Response('', { status: 404 });
  const lib = await create({ defaultModel: null, locateFile: f => base + f, readFile });
  const d = new lib.Decoder({ ...CONFIG, mdef: 'mdef', mean: 'means', var: 'variances', sendump: 'sendump', tmat: 'transition_matrices', featparams: 'features' });
  await d.initialize();
  return makeEngine(d, dict);
})().catch(e => { loading = null; throw e; });

// Bản ghi của trình duyệt thành âm thanh 16 kHz một kênh
export async function toPcm(blob) {
  const audio = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(await blob.arrayBuffer());
  const out = new Float32Array(audio.length), n = audio.numberOfChannels;
  for (let c = 0; c < n; c++) { const d = audio.getChannelData(c); for (let i = 0; i < out.length; i++) out[i] += d[i] / n; }
  let top = 0; for (const x of out) top = Math.max(top, Math.abs(x));
  if (top < 0.005 || audio.duration < 0.25) return null; // gần như im lặng
  const gain = 0.6 / top;
  for (let i = 0; i < out.length; i++) out[i] = out[i] * gain + (Math.random() - 0.5) * 2e-4;
  return out;
}
