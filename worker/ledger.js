// Sổ affiliate: đối tác, đơn đăng ký, hoa hồng, email chờ gửi. Chỉ cần một hàm run(sql, ...giá trị) trả về mảng dòng.
export const PRICE = 499000, RATE = 0.1;
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // bỏ các chữ dễ nhìn nhầm

export class Refuse extends Error { constructor(status, message) { super(message); this.status = status; } }

const email = v => {
  const s = String(v ?? '').trim().toLowerCase();
  if (s.length > 120 || !/^[^\s@<>"',;:]+@[^\s@<>"',;:]+\.[a-z]{2,}$/.test(s)) throw new Refuse(400, 'Email chưa đúng.');
  return s;
};
const phone = v => {
  const s = String(v ?? '').replace(/[\s.()-]/g, '').replace(/^(\+|00)?84(?=\d{9}$)/, '0');
  if (!/^(0\d{9}|\+\d{8,15})$/.test(s)) throw new Refuse(400, 'Số điện thoại chưa đúng.');
  return s;
};

export function ledger(run, { now = () => new Date().toISOString(), random = n => crypto.getRandomValues(new Uint8Array(n)) } = {}) {
  run(`CREATE TABLE IF NOT EXISTS partners (id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, phone TEXT NOT NULL UNIQUE, code TEXT NOT NULL UNIQUE, created TEXT NOT NULL)`);
  run(`CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, partner INTEGER, amount INTEGER NOT NULL, commission INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'pending', created TEXT NOT NULL, payout TEXT)`);
  run(`CREATE UNIQUE INDEX IF NOT EXISTS one_phone ON orders(phone) WHERE status != 'canceled'`);
  run(`CREATE UNIQUE INDEX IF NOT EXISTS one_email ON orders(email) WHERE status != 'canceled'`);
  run(`CREATE TABLE IF NOT EXISTS mails (id INTEGER PRIMARY KEY, partner INTEGER NOT NULL, ord INTEGER NOT NULL DEFAULT 0, kind TEXT NOT NULL, sent TEXT, tries INTEGER NOT NULL DEFAULT 0, UNIQUE(partner, ord, kind))`);
  const one = (...a) => run(...a)[0];
  const queue = (partner, ord, kind) => run('INSERT OR IGNORE INTO mails (partner, ord, kind) VALUES (?, ?, ?)', partner, ord, kind);
  const newCode = () => { for (;;) { const c = [...random(6)].map(b => LETTERS[b % LETTERS.length]).join(''); if (!one('SELECT id FROM partners WHERE code = ?', c)) return c; } };

  return {
    // Nhập lại đúng email và số điện thoại cũ thì nhận lại link cũ.
    join(d) {
      const e = email(d.email), p = phone(d.phone), old = run('SELECT * FROM partners WHERE email = ? OR phone = ?', e, p);
      if (old.length) {
        if (old.length === 1 && old[0].email === e && old[0].phone === p) return { code: old[0].code };
        throw new Refuse(409, 'Email hoặc số điện thoại này đã có link. Bạn nhập đúng cả email và số điện thoại đã dùng lần trước để lấy lại link nhé.');
      }
      const code = newCode();
      run('INSERT INTO partners (email, phone, code, created) VALUES (?, ?, ?, ?)', e, p, code, now());
      queue(one('SELECT id FROM partners WHERE code = ?', code).id, 0, 'welcome');
      return { code };
    },
    // Mỗi người chỉ có một đơn. Tự giới thiệu chính mình thì không tính hoa hồng.
    order(d) {
      const name = String(d.name ?? '').trim().slice(0, 80), e = email(d.email), p = phone(d.phone);
      if (!name) throw new Refuse(400, 'Bạn chưa nhập họ tên.');
      if (one(`SELECT id FROM orders WHERE status != 'canceled' AND (email = ? OR phone = ?)`, e, p)) return { ok: true };
      let from = one('SELECT * FROM partners WHERE code = ?', String(d.ref ?? '').toUpperCase());
      if (from && (from.email === e || from.phone === p)) from = null;
      run('INSERT INTO orders (name, email, phone, partner, amount, commission, created) VALUES (?, ?, ?, ?, ?, ?, ?)', name, e, p, from?.id ?? null, PRICE, from ? Math.round(PRICE * RATE) : 0, now());
      if (from) queue(from.id, one('SELECT max(id) AS id FROM orders').id, 'signup');
      return { ok: true };
    },
    report() {
      return {
        partners: run('SELECT * FROM partners ORDER BY id DESC'), orders: run('SELECT * FROM orders ORDER BY id DESC'),
        waiting: one('SELECT count(*) AS n FROM mails WHERE sent IS NULL').n
      };
    },
    setOrder(id, status) {
      if (!['pending', 'paid', 'canceled'].includes(status)) throw new Refuse(400, 'Trạng thái không đúng.');
      const o = one('SELECT * FROM orders WHERE id = ?', id);
      if (!o) throw new Refuse(404, 'Không tìm thấy đơn.');
      if (o.payout) throw new Refuse(409, 'Hoa hồng của đơn này đã trả nên không đổi được nữa.');
      if (o.status === 'canceled' && status !== 'canceled' && one(`SELECT id FROM orders WHERE status != 'canceled' AND id != ? AND (email = ? OR phone = ?)`, id, o.email, o.phone))
        throw new Refuse(409, 'Người này đã có một đơn khác.');
      run('UPDATE orders SET status = ? WHERE id = ?', status, id);
      if (status === 'paid' && o.partner) queue(o.partner, id, 'paid');
      if (status !== 'paid') run(`DELETE FROM mails WHERE ord = ? AND kind = 'paid' AND sent IS NULL`, id);
    },
    // Chỉ đánh dấu đúng các đơn chủ app đang nhìn thấy, để đơn vừa tới không bị tính là đã trả.
    payout(partner, ids) {
      for (const id of ids) run(`UPDATE orders SET payout = ? WHERE id = ? AND partner = ? AND status = 'paid' AND payout IS NULL`, now(), id, partner);
    },
    waiting: () => run(`SELECT m.id, m.kind, p.email, p.code, o.commission FROM mails m JOIN partners p ON p.id = m.partner LEFT JOIN orders o ON o.id = m.ord WHERE m.sent IS NULL ORDER BY m.tries, m.id LIMIT 20`),
    failed: id => run('UPDATE mails SET tries = tries + 1 WHERE id = ?', id),
    sent: id => run('UPDATE mails SET sent = ? WHERE id = ?', now(), id)
  };
}

const vnd = n => `${String(n).replace(/\B(?=(\d{3})+$)/g, '.')}đ`;
// Không ghi tên hay số điện thoại người đăng ký vào email gửi đối tác.
export function letter({ kind, code, commission, email }, site) {
  const link = `${site}/?ref=${code}`, end = `\n\nLink của bạn: ${link}\n\nCảm ơn bạn,\nDeepSPEAKING`;
  const [subject, text] = {
    welcome: ['Link chia sẻ DeepSPEAKING của bạn', `Chào bạn,\n\nLink riêng của bạn đã sẵn sàng. Khi có người đăng ký khóa học qua link này và thanh toán, bạn nhận 10% học phí, tức ${vnd(PRICE * RATE)} mỗi người.`],
    signup: ['Có người vừa đăng ký qua link của bạn', `Chào bạn,\n\nVừa có một người đăng ký khóa học DeepSPEAKING qua link của bạn. Khi người đó thanh toán, bạn nhận ${vnd(commission)} hoa hồng.`],
    paid: [`Bạn có ${vnd(commission)} hoa hồng`, `Chào bạn,\n\nMột người đăng ký qua link của bạn đã thanh toán. Bạn nhận ${vnd(commission)} hoa hồng, bằng 10% học phí. DeepSPEAKING sẽ liên hệ với bạn để chuyển tiền.`]
  }[kind];
  return { to: email, subject, text: text + end };
}
