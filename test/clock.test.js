import { test } from 'node:test';
import assert from 'node:assert/strict';
import { timeIn, timeKey, partOfDay } from '../web/js/clock.js';

test('đọc giờ trong câu', () => {
  assert.deepEqual(timeIn('I usually get up at 5 a.m.'), { h: 5, m: 0, pm: false });
  assert.deepEqual(timeIn('I usually have breakfast at 7:30 a.m.'), { h: 7, m: 30, pm: false });
  assert.equal(timeKey(timeIn('I go to bed at 12 p.m.')), '0:0p');
  assert.equal(timeIn('What time do you usually get up?'), null);
  assert.equal(timeIn('I have 3 amazing friends.'), null);
});
test('buổi trong ngày', () => {
  assert.equal(partOfDay(timeIn('at 5 p.m.')), 'chiều');
  assert.equal(partOfDay(timeIn('at 7 p.m.')), 'tối');
  assert.equal(partOfDay(timeIn('at 10 p.m.')), 'tối');
  assert.equal(partOfDay(timeIn('at 8 a.m.')), 'sáng');
});
