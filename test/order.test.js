import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
// Biểu thức nằm trong hàm order() của lesson.js, tệp đó cần trình duyệt nên lấy ra kiểm tra riêng.
const src = readFileSync(new URL('../web/js/lesson.js', import.meta.url), 'utf8').match(/l\.en\.replace\((\/.+?\/), ''\)\.split/)[1];
const end = new RegExp(src.slice(1, -1));
test('bỏ dấu cuối câu nhưng giữ a.m. và p.m.', () => {
  assert.equal('I usually get up at 5 a.m.'.replace(end, ''), 'I usually get up at 5 a.m.');
  assert.equal('I like tea.'.replace(end, ''), 'I like tea');
  assert.equal('What time do you get up?'.replace(end, ''), 'What time do you get up');
});
