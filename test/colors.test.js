import test from 'node:test';
import assert from 'node:assert/strict';
import { COLORS, lessonColor, topicColor } from '../web/js/colors.js';

const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

test('chữ trên mọi màu đều đủ tương phản', () => {
  for (const [c, b, t] of COLORS) {
    assert.ok(ratio(c, '#ffffff') >= 5, `chữ trắng trên ${c}`);
    assert.ok(ratio(b, '#071a33') >= 7, `chữ xanh đen trên ${b}`);
    assert.ok(ratio(t, '#52637b') >= 4.5, `chữ phụ trên ${t}`);
    assert.ok(ratio(t, c) >= 4.5, `chữ màu trên ${t}`);
  }
});
test('30 chủ đề và các bài trong một chủ đề không trùng màu', () => {
  assert.equal(new Set(COLORS.map(c => c[0])).size, 30);
  const all = [1, 2].flatMap(p => Array.from({ length: 12 }, (_, i) => lessonColor(1, p, i + 1)));
  assert.equal(new Set(all).size, 24);
  for (let n = 1; n <= 30; n++) assert.equal(lessonColor(n, 1, 1), topicColor(n));
});
