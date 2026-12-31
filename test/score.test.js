import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { compare, tip } from '../web/js/score.js';

test('câu đúng được 100, không phân biệt dấu câu và chữ hoa', () => {
  assert.equal(compare('Yes, I always have breakfast.', 'yes i always have breakfast').score, 100);
});
test('viết tắt và chữ số được coi như nhau', () => {
  assert.equal(compare("That's early! It takes twenty minutes.", 'that is early it takes 20 minutes').score, 100);
  assert.equal(compare('at six thirty', 'at 6:30').score, 100);
});
test('chỉ ra từ thiếu và từ thừa', () => {
  const r = compare('I brush my teeth', 'I brush teeth now');
  assert.deepEqual(r.words.filter(w => !w.ok).map(w => w.text), ['my']);
  assert.deepEqual(r.extra, ['now']);
  assert.equal(r.score, 75);
});
test('thiếu -s là sai', () => assert.equal(compare('It takes time', 'it take time').words[1].ok, false));
test('không nói gì được 0', () => assert.equal(compare('I get up', '').score, 0));

const topics = JSON.parse(readFileSync('web/content/topics.json'));
test('đủ 30 chủ đề, chủ đề có bài phải hợp lệ', () => {
  assert.equal(topics.length, 30);
  for (const t of topics.filter(t => t.ready)) {
    if (!existsSync(`web/content/topic-${String(t.n).padStart(2, '0')}.json`)) continue; // nội dung bài không để trên GitHub
    const d = JSON.parse(readFileSync(`web/content/topic-${String(t.n).padStart(2, '0')}.json`));
    assert.ok(d.parts.length === 2 || !t.trial && d.parts.length === 1); // bản nghe thử có thể mới có một phần
    for (const p of d.parts.flatMap(p => p.lessons)) {
      for (const q of p.questions) assert.ok(q.options[q.a]);
      for (const l of p.lines) assert.ok(l.en && l.vi && l.ipa);
      for (const f of p.fill || []) { assert.ok(p.lines[f.line].en.includes(f.gap)); assert.ok(f.options.includes(f.gap)); }
    }
  }
});
test('không có bài khóa nào nằm trong mã nguồn công khai', () => {
  const tracked = execSync('git ls-files web/content web/media').toString();
  assert.doesNotMatch(tracked, /topic-\d|voice-\d|\.mp[34]/);
});
test('a.m., p.m. viết kiểu nào cũng đúng', () => {
  for (const s of ['I usually get up at 5 am', 'I usually get up at five a m', 'i usually get up at 5:00 a.m.']) assert.equal(compare('I usually get up at 5 a.m.', s).score, 100, s);
  assert.equal(compare('I usually have breakfast at 7:30 a.m.', 'I usually have breakfast at 7:30 AM').score, 100);
});

test('mọi điểm bị trừ đều có lỗi được chỉ ra', () => {
  const f = s => compare('I usually get up at 5 a.m.', s);
  assert.equal(f('um I usually get up at 5 a.m.').score, 88);
  assert.deepEqual(f('um I usually get up at 5 a.m.').fixes, [{ want: '', got: 'um' }]);
  assert.deepEqual(f('I usual get up at 5am').fixes, [{ at: 1, want: 'usually', got: 'usual' }]);
  assert.deepEqual(f('I usually get up at five').fixes, [{ at: 6, want: 'a.m.', got: '' }]);
  assert.deepEqual(compare('Then, I brush my teeth.', 'then I brush my tea').fixes, [{ at: 4, want: 'teeth', got: 'tea' }]);
  for (const s of ['', 'get', 'I usually get up', 'up get usually I', 'yes I usually got up at 9 pm today']) { const r = f(s); assert.equal(r.score < 100, r.fixes.length > 0, s); }
  assert.deepEqual(f('I usually get up at 5 a.m.').fixes, []);
});
test('gợi ý sửa đúng loại lỗi', () => {
  assert.match(tip({ want: 'takes', got: 'take' }), /âm “s”/);
  assert.match(tip({ want: 'three', got: 'tree' }), /“th”/);
  assert.match(tip({ want: '', got: 'um' }), /đệm/);
});

// Chấm từng âm. Bộ so âm được thay bằng bản giả: chỉ kiểm phần chọn biến thể và đọc kết quả.
import { makeEngine, phoneScore } from '../web/js/phones.js';
import { SOUNDS } from '../web/js/sounds.js';
const dict = JSON.parse(readFileSync('web/content/phones.json'));
// said: các cách đọc thật của từng từ; bản giả chọn đúng cách đó nếu có trong lựa chọn
const fake = said => { const ids = {}; let g; return { add_words: ([k, p]) => { ids[k] = p; }, set_grammar: s => { g = s.split('<s> = ')[1]; }, start() {}, stop() {}, process_audio() {},
  get_text: () => (g.match(/\([^)]*\)|x\d+/g) || []).map((slot, i) => { const o = slot.match(/x\d+/g); return o.find(k => ids[k] === said[i]) || o[0]; }).join(' ') }; };
test('chỉ ra đúng âm sai và âm bị bỏ', () => {
  const r = makeEngine(fake(['S IH NG K', 'HH AW']), dict).assess(null, 'Think house.');
  assert.deepEqual(r[0].phones[0], { ph: 'TH', state: 'bad', got: 'S' });
  assert.deepEqual(r[1].phones[2], { ph: 'S', state: 'bad', got: '-' });
  assert.equal(phoneScore(r), 71);
});
test('hai âm sai trong một từ, giờ giấc và từ bị bỏ qua', () => {
  const e = makeEngine(fake(['T IY T']), dict);
  assert.equal(e.assess(null, 'at 5:30 a.m.')[1].phones.length, 'F AY V TH ER T IY'.split(' ').length);
  assert.deepEqual(e.assess(null, 'the teeth', new Set([0])).map(w => w.at), [1]);
  assert.equal(e.assess(null, 'xyzzy'), null);
});
test('mọi từ luyện âm và mọi từ trong bài đều có phiên âm', () => {
  const e = makeEngine(fake([]), dict);
  for (const [ph, s] of Object.entries(SOUNDS)) for (const w of s[2].split(' ')) assert.ok(dict[w]?.some(p => p.split(' ').includes(ph)), `${ph} ${w}`);
  if (existsSync('web/content/topic-01.json')) for (const l of JSON.parse(readFileSync('web/content/topic-01.json')).parts.flatMap(p => p.lessons).flatMap(l => l.lines)) for (const w of l.en.replace(/[-–—]/g, ' ').split(/\s+/)) if (/\w/.test(w)) assert.ok(e.known(w), w);
});
test("he's và she's chấp nhận cả is lẫn has khi câu mẫu viết tắt", () => {
  assert.equal(compare("She's lived here since 2020.", 'She has lived here since 2020').score, 100);
  assert.equal(compare("She's lived here since 2020.", "she's lived here since 2020").score, 100);
  assert.equal(compare("They've been married for 20 years.", 'they have been married for twenty years').score, 100);
  assert.equal(compare('He is tall', 'he is tall').score, 100);
});
