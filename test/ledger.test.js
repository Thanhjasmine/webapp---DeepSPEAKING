import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { ledger, letter } from '../worker/ledger.js';
const make = () => { const db = new DatabaseSync(':memory:'); return ledger((q, ...v) => db.prepare(q).all(...v)); };
const A = { email: 'doi.tac@example.com', phone: '0900 000 001' };
const hoc = (n, ref) => ({ name: `Học viên ${n}`, email: `hv${n}@example.com`, phone: `091000000${n}`, ref });

test('nhập lại đúng thông tin thì nhận lại link cũ, sai một trong hai thì không lộ link', () => {
  const b = make(), { code } = b.join(A);
  assert.match(code, /^[A-Z2-9]{6}$/);
  assert.equal(b.join({ email: ' Doi.Tac@Example.com', phone: '+84 900.000.001' }).code, code);
  assert.throws(() => b.join({ ...A, phone: '0900000002' }), { status: 409 });
  assert.throws(() => b.join({ ...A, email: 'x' }), { status: 400 });
  assert.throws(() => b.join({ ...A, phone: '123' }), { status: 400 });
  assert.equal(b.waiting().length, 1);
});
test('đăng ký qua link được 10%, trùng người hoặc tự giới thiệu thì không', () => {
  const b = make(), { code } = b.join(A);
  b.order(hoc(1, code.toLowerCase())); b.order(hoc(1, code)); b.order({ ...hoc(2, code), phone: A.phone }); b.order(hoc(3, 'KHONGCO'));
  const o = b.report().orders.reverse();
  assert.deepEqual(o.map(x => x.commission), [49900, 0, 0]);
  assert.deepEqual(b.waiting().map(m => m.kind), ['welcome', 'signup']);
});
test('thu tiền rồi mới báo hoa hồng, đã trả thì khóa đơn', () => {
  const b = make(), { code } = b.join(A);
  b.order(hoc(1, code)); b.order(hoc(2, code));
  b.setOrder(1, 'paid'); b.setOrder(1, 'pending');
  assert.ok(!b.waiting().some(m => m.kind === 'paid'));
  b.setOrder(1, 'paid'); b.setOrder(1, 'paid');
  assert.equal(b.waiting().filter(m => m.kind === 'paid').length, 1);
  b.payout(1, [1, 2]);
  const [two, first] = b.report().orders;
  assert.ok(first.payout); assert.equal(two.payout, null);
  assert.throws(() => b.setOrder(1, 'canceled'), { status: 409 });
});
test('đơn hủy: đăng ký lại được, không khôi phục thành hai đơn', () => {
  const b = make();
  b.order(hoc(1)); b.setOrder(1, 'canceled'); b.order(hoc(1));
  assert.equal(b.report().orders.length, 2);
  assert.throws(() => b.setOrder(1, 'pending'), { status: 409 });
});
test('email có link và số tiền, không có thông tin người đăng ký', () => {
  const b = make(), { code } = b.join(A);
  b.order(hoc(1, code)); b.setOrder(1, 'paid');
  const l = b.waiting().map(m => letter(m, 'https://a.test'));
  assert.ok(l.every(x => x.to === A.email && x.text.includes(`https://a.test/?ref=${code}`) && !/Học viên|0910/.test(x.text)));
  assert.match(l[2].subject, /49\.900đ/);
});
