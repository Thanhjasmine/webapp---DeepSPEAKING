import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sample, find, setLock, over } from '../web/js/students.js';
const names = l => l.map(s => s.id);
test('tìm theo tên không dấu, email, số điện thoại', () => {
  const d = sample();
  assert.deepEqual(names(find(d, 'all', 'dung')), [4]);
  assert.deepEqual(names(find(d, 'all', 'HA@')), [5]);
  assert.deepEqual(names(find(d, 'all', '0900000002')), [2]);
});
test('đổi mức thiết bị thì danh sách cần kiểm tra đổi theo', () => {
  const d = sample();
  assert.deepEqual(names(find(d, 'check', '')), [2, 6]);
  d.limit = 3;
  assert.deepEqual(names(find(d, 'check', '')), [2]);
});
test('khóa thì đăng xuất mọi thiết bị', () => {
  const d = sample(), s = d.list[1];
  setLock(s, true);
  assert.equal(s.devices.length, 0); assert.equal(over(s, 2), false);
  assert.deepEqual(names(find(d, 'locked', '')), [2, 4]);
  setLock(s, false); assert.equal(s.locked, false);
});
