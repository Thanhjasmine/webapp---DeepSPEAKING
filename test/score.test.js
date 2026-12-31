import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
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
    assert.equal(d.parts.length, 2);
    for (const p of d.parts.flatMap(p => p.lessons)) {
      for (const q of p.questions) assert.ok(q.options[q.a]);
      for (const l of p.lines) assert.ok(l.en && l.vi && l.ipa);
      for (const f of p.fill || []) { assert.ok(p.lines[f.line].en.includes(f.gap)); assert.ok(f.options.includes(f.gap)); }
    }
  }
});
test('không có bài khóa nào nằm trong mã nguồn công khai', () => {
  for (const t of topics.filter(t => !t.trial)) assert.ok(!existsSync(`web/content/topic-${String(t.n).padStart(2, '0')}.json`));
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
