// Tạo web/content/phones.json: phiên âm của mọi từ có trong bài học và trong phần luyện âm.
// Chạy lại sau khi thêm chủ đề: node scripts/build-phones.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { SOUNDS } from '../web/js/sounds.js';
const cmu = Object.create(null);
for (const line of readFileSync('node_modules/soundswallower/model/en-us/dict.txt', 'utf8').split('\n')) {
  const [k, ...ps] = line.trim().split(/\s+/);
  if (ps.length) (cmu[k.replace(/\(\d+\)$/, '')] ??= []).push(ps.join(' '));
}
const texts = Object.values(SOUNDS).map(s => s[2]);
for (const f of readdirSync('web/content').filter(f => /^topic-\d+\.json$/.test(f)))
  for (const l of JSON.parse(readFileSync('web/content/' + f)).parts.flatMap(p => p.lessons)) texts.push(...l.lines.map(x => x.en), ...l.vocab.map(x => x.en));
const words = new Set(texts.join(' ').toLowerCase().replace(/[’‘]/g, "'").split(/[^a-z']+/).map(w => w.replace(/^'+|'+$/g, '')).filter(Boolean));
for (const w of 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety'.split(' ')) words.add(w);
const out = Object.create(null), miss = [];
for (const w of [...words].sort()) cmu[w] ? out[w] = cmu[w] : miss.push(w);
writeFileSync('web/content/phones.json', '{\n' + Object.entries(out).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}\n');
console.log(Object.keys(out).length, 'từ. Thiếu:', miss.join(' ') || 'không có');
