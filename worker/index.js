import { DurableObject } from 'cloudflare:workers';
import { ledger, letter, Refuse } from './ledger.js';

const json = (d, status = 200) => Response.json(d, { status, headers: { 'cache-control': 'no-store' } });

// Một cuốn sổ duy nhất cho cả app, các lệnh chạy lần lượt nên không ghi chồng nhau.
export class Book extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.book = ledger((q, ...v) => ctx.storage.sql.exec(q, ...v).toArray());
  }
  // Lỗi do người dùng nhập trả về dạng { status, message } để không mất mã lỗi khi qua RPC.
  call(name, ...a) {
    try { return { data: this.ctx.storage.transactionSync(() => this.book[name](...a)) ?? { ok: true } }; }
    catch (e) { if (e instanceof Refuse) return { status: e.status, message: e.message }; throw e; }
  }
  // Thư nào gửi không được thì nằm lại, chủ app bấm gửi lại trong báo cáo. Mỗi lúc chỉ một lượt gửi.
  mail(site) {
    if (!this.env.MAIL_URL) return { error: 'Chưa nối hộp thư gửi email.' };
    return this.sending ??= this.#mail(site).finally(() => { this.sending = null; });
  }
  async #mail(site) {
    let bad = 0;
    // Hỏi lại danh sách sau mỗi thư vì có thể vừa thêm thư mới. Thư lỗi xếp xuống cuối để không chặn thư khác.
    for (let m; bad < 3 && (m = this.book.waiting()[0]);) {
      try {
        const r = await fetch(this.env.MAIL_URL, { method: 'POST', body: JSON.stringify(letter(m, site)), signal: AbortSignal.timeout(20000) });
        if (!r.ok || !(await r.json()).ok) throw new Error(`HTTP ${r.status}`);
        this.book.sent(m.id);
      } catch (e) { console.error('email', m.id, e.message); this.book.failed(m.id); bad++; }
    }
    return bad ? { error: 'Có email chưa gửi được. Bạn thử lại sau nhé.' } : { ok: true };
  }
}

async function same(a, b) {
  const h = s => crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return crypto.subtle.timingSafeEqual(await h(a), await h(b));
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), path = url.pathname, post = req.method === 'POST';
    const book = env.BOOK.get(env.BOOK.idFromName('main'));
    const ask = async (name, ...a) => { const r = await book.call(name, ...a); return r.message ? json({ error: r.message }, r.status) : json(r.data); };
    const mail = () => ctx.waitUntil(book.mail(url.origin));
    try {
      if (path === '/api/status') return json({ live: true, mail: !!env.MAIL_URL });
      const { success } = await env.LIMIT.limit({ key: `${path.startsWith('/api/admin/') ? 'admin' : 'public'}:${req.headers.get('cf-connecting-ip')}` });
      const admin = path.startsWith('/api/admin/');
      if (admin) {
        if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 12) return json({ error: 'Chưa đặt mật khẩu quản lý (ADMIN_KEY, ít nhất 12 ký tự) trong Cloudflare.' }, 503);
        const ok = await same((req.headers.get('authorization') || '').replace(/^Bearer /, ''), env.ADMIN_KEY);
        // Chỉ giới hạn lượt thử sai, chủ app bấm nhiều nút liền nhau không bị chặn.
        if (!ok) return success ? json({ error: 'Mật khẩu chưa đúng.' }, 401) : json({ error: 'Thử quá nhiều lần. Bạn đợi một phút nhé.' }, 429);
        if (path === '/api/admin/report' && req.method === 'GET') return ask('report');
      } else if (!success) return json({ error: 'Bạn gửi hơi nhanh. Đợi một phút rồi thử lại nhé.' }, 429);
      if (!post) return json({ error: 'Không có trang này.' }, 404);
      // Bắt buộc JSON: trang web khác không gửi hộ được từ trình duyệt của người dùng.
      if (!req.headers.get('content-type')?.startsWith('application/json') || +req.headers.get('content-length') > 5000) return json({ error: 'Yêu cầu không đúng.' }, 400);
      const d = await req.json().catch(() => null);
      if (!d || typeof d !== 'object') return json({ error: 'Yêu cầu không đúng.' }, 400);
      const m = path.match(/^\/api\/admin\/(orders|partners)\/(\d{1,9})$/);
      let r;
      if (path === '/api/partners') r = await ask('join', { email: d.email, phone: d.phone });
      else if (path === '/api/orders') r = await ask('order', { name: d.name, email: d.email, phone: d.phone, ref: d.ref });
      else if (m?.[1] === 'orders') r = await ask('setOrder', +m[2], String(d.status));
      else if (m) r = await ask('payout', +m[2], (Array.isArray(d.orders) ? d.orders : []).filter(Number.isInteger).slice(0, 500));
      else if (path === '/api/admin/mails') { const x = await book.mail(url.origin); return json(x, x.error ? 502 : 200); }
      else return json({ error: 'Không có trang này.' }, 404);
      if (r.ok) mail();
      return r;
    } catch (e) { console.error(e); return json({ error: 'Máy chủ đang bận. Bạn thử lại sau ít phút nhé.' }, 500); }
  }
};
