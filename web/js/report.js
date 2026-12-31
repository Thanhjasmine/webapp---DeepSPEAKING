// Báo cáo affiliate cho chủ app: đối tác, đơn đăng ký, hoa hồng. Có máy chủ thì đọc dữ liệu thật bằng mật khẩu, không thì dùng dữ liệu mẫu.
import { esc, icon } from './ui.js';
import { live, call, post } from './partner.js';

const KEY = 'deepspeaking-affiliate-mau', PASS = 'deepspeaking-khoa-quan-ly';
const sample = () => ({
  waiting: 0,
  partners: [[3, 'cong.tac.ba@example.com', '0900000013', 'MAU789', '2026-12-29'], [2, 'cong.tac.hai@example.com', '0900000012', 'MAU567', '2026-12-20'], [1, 'cong.tac.mot@example.com', '0900000011', 'MAU234', '2026-12-05']]
    .map(([id, email, phone, code, created]) => ({ id, email, phone, code, created })),
  orders: [[5, 'Người mẫu Lan', 1, 'pending', '2026-12-30'], [4, 'Người mẫu Minh', null, 'pending', '2026-12-28'], [3, 'Người mẫu Nga', 2, 'paid', '2026-12-24'], [2, 'Người mẫu Phúc', 1, 'paid', '2026-12-18'], [1, 'Người mẫu Quân', 1, 'paid', '2026-12-10', '2026-12-15']]
    .map(([id, name, partner, status, created, payout = null]) => ({ id, name, email: `mau${id}@example.com`, phone: `091000000${id}`, partner, amount: 499000, commission: partner ? 49900 : 0, status, created, payout }))
});
const vnd = n => `${n.toLocaleString('vi-VN')}đ`;
const day = s => new Date(s).toLocaleDateString('vi-VN');
const sum = l => l.reduce((n, o) => n + o.commission, 0);
export const owed = l => l.filter(o => o.status === 'paid' && !o.payout);
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
const STATUS = { pending: 'Chờ thanh toán', paid: 'Đã thanh toán', canceled: 'Đã hủy' };

// Trang riêng trên web: chỉ có báo cáo.
export function reportPage(root) {
  root.innerHTML = '<div class="wrap admin"><h1>Báo cáo affiliate</h1><div class="tab-body"></div></div>';
  return report(root.querySelector('.tab-body'));
}

export async function report(root) {
  root.innerHTML = '<p class="note">Đang mở báo cáo…</p>';
  const on = await live;
  let pass = ''; try { pass = sessionStorage.getItem(PASS) || ''; } catch { /* nhập lại mỗi lần */ }
  const auth = () => ({ authorization: `Bearer ${pass}` });
  const store = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* bỏ qua */ } };
  let d, view = 'partners', q = '', shown = new Set();
  const read = async () => {
    if (on) { d = await call('admin/report', { headers: auth() }); return; }
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch { /* dùng mẫu */ }
    if (!Array.isArray(d?.orders)) d = sample();
  };
  const demo = (path, b) => {
    const [, what, id] = path.split('/');
    if (what === 'orders') d.orders.find(o => o.id === +id).status = b.status;
    else if (what === 'partners') for (const o of d.orders) if (b.orders.includes(o.id)) o.payout = new Date().toISOString();
    store(d);
  };

  function login(message = '') {
    root.innerHTML = `<form class="panel login"><label for="mk">Mật khẩu quản lý</label><input id="mk" type="password" autocomplete="current-password" required><button class="btn">Mở báo cáo</button><p class="note" role="alert">${esc(message)}</p></form>`;
    root.onclick = null;
    root.querySelector('form').onsubmit = e => { e.preventDefault(); pass = root.querySelector('#mk').value; open(); };
  }
  async function open() {
    try { await read(); } catch (x) { return login(x.message); }
    if (on) try { sessionStorage.setItem(PASS, pass); } catch { /* bỏ qua */ }
    frame(); draw();
  }

  const $ = s => root.querySelector(s), say = t => { $('.said').textContent = t; };
  const tag = o => `<span class="pay ${o.status}">${o.payout ? 'Đã trả hoa hồng' : STATUS[o.status]}</span>`;
  const orderRow = (o, by) => `<li data-order="${o.id}"><div class="who"><b>${esc(o.name)}</b><span>${esc(o.email)}</span><span>${esc(o.phone)}</span></div>
    <div class="at"><span>Đăng ký ngày ${day(o.created)}</span><span>${by ? `Qua link của ${esc(by.email)}` : 'Tự đăng ký, không qua link'}</span>${o.commission ? `<span>Hoa hồng ${vnd(o.commission)}</span>` : ''}</div>
    <div class="use">${tag(o)}</div><div class="acts">${o.payout ? '' : o.status === 'pending' ? '<button class="ghost small" data-set="paid" data-sure="1">Đã thu tiền</button><button class="ghost small danger" data-set="canceled" data-sure="1">Hủy đơn</button>' : '<button class="ghost small" data-set="pending" data-sure="1">Đưa về chờ</button>'}</div></li>`;
  const partnerRow = p => {
    const l = d.orders.filter(o => o.partner === p.id && o.status !== 'canceled'), due = owed(l), is = shown.has(p.id);
    return `<li data-partner="${p.id}"><div class="who"><b>${esc(p.email)}</b><span>${esc(p.phone)}</span><span>Mã ${esc(p.code)}, từ ngày ${day(p.created)}</span></div>
    <div class="at"><span><b>${l.length} người đăng ký</b></span><span>${l.filter(o => o.status === 'paid').length} người đã thanh toán</span><span>Đã trả ${vnd(sum(l.filter(o => o.payout)))}</span></div>
    <div class="use"><span>Cần trả</span><b class="due">${vnd(sum(due))}</b></div>
    <div class="acts">${due.length ? '<button class="ghost small" data-payout data-sure="1">Đã chuyển tiền</button>' : ''}${l.length ? `<button class="devs" data-more aria-expanded="${is}">Xem người đăng ký${icon('down')}</button>` : ''}</div>
    ${is ? `<div class="detail"><ul>${l.map(o => `<li><span><b>${esc(o.name)}</b><small>Ngày ${day(o.created)}, hoa hồng ${vnd(o.commission)}</small></span>${tag(o)}</li>`).join('')}</ul></div>` : ''}</li>`;
  };
  function frame() {
    root.innerHTML = `${on ? '' : '<div class="demo"><p><b>Đây là dữ liệu mẫu.</b> Các nút bấm thử được, nhưng chưa có đối tác thật và chưa gửi email cho ai.</p><button class="ghost small" data-reset>Đặt lại dữ liệu mẫu</button></div>'}
    <dl class="sums"></dl><div class="mail-wait"></div><div class="bar"><div class="seg" role="group" aria-label="Xem theo"></div></div>
    <label class="sr" for="tim-dt">Tìm trong báo cáo</label><input id="tim-dt" type="search" placeholder="Tìm theo tên, email, số điện thoại hoặc mã" autocomplete="off"><p class="said note" role="status"></p><ul class="students report"></ul>`;
    $('#tim-dt').oninput = e => { q = e.target.value; draw(); };
    root.onclick = click;
  }
  function draw() {
    const mine = d.orders.filter(o => o.partner && o.status !== 'canceled'), paid = mine.filter(o => o.status === 'paid');
    $('.sums').innerHTML = [['Đối tác', d.partners.length], ['Đăng ký qua link', mine.length], ['Đã thanh toán', paid.length], ['Hoa hồng cần trả', vnd(sum(owed(paid)))], ['Hoa hồng đã trả', vnd(sum(paid.filter(o => o.payout)))]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
    $('.mail-wait').innerHTML = d.waiting ? `<div class="demo"><p>Còn <b>${d.waiting} email</b> chưa gửi được cho đối tác.</p><button class="ghost small" data-mail>Gửi lại</button></div>` : '';
    root.querySelector('.bar .seg').innerHTML = [['partners', `Đối tác (${d.partners.length})`], ['orders', `Đơn đăng ký (${d.orders.length})`]].map(([k, t]) => `<button data-view="${k}" aria-pressed="${k === view}">${t}</button>`).join('');
    const w = plain(q).trim(), hit = o => !w || plain(`${o.name || ''} ${o.email} ${o.phone} ${o.code || ''}`).includes(w), by = Object.fromEntries(d.partners.map(p => [p.id, p]));
    const list = d[view].filter(hit);
    $('.report').innerHTML = list.map(o => view === 'orders' ? orderRow(o, by[o.partner]) : partnerRow(o)).join('') || `<li class="none">${w ? 'Không tìm thấy kết quả nào.' : view === 'orders' ? 'Chưa có đơn đăng ký nào.' : 'Chưa có đối tác nào.'}</li>`;
  }
  async function click(e) {
    const b = e.target.closest('button'); if (!b) return;
    const at = b.closest('[data-partner],[data-order]')?.dataset;
    if (b.dataset.view) { view = b.dataset.view; draw(); $(`[data-view=${view}]`).focus(); return; }
    if ('reset' in b.dataset) { d = sample(); store(d); shown.clear(); draw(); say('Đã đặt lại dữ liệu mẫu.'); return; }
    if ('more' in b.dataset) { const id = +at.partner; if (!shown.delete(id)) shown.add(id); draw(); $(`[data-partner="${id}"] [data-more]`).focus(); return; }
    // Việc liên quan tới tiền và email: bấm hai lần mới làm.
    if (b.dataset.sure) { const old = b.textContent; delete b.dataset.sure; b.textContent = 'Bấm lần nữa để xác nhận'; setTimeout(() => { if (b.isConnected && !b.disabled) { b.textContent = old; b.dataset.sure = 1; } }, 5000); return; }
    let path, body = {}, done;
    if ('mail' in b.dataset) { path = 'admin/mails'; done = 'Đã gửi hết email.'; }
    else if (b.dataset.set) { path = `admin/orders/${at.order}`; body = { status: b.dataset.set }; done = `Đã chuyển đơn sang "${STATUS[b.dataset.set]}".`; }
    else { path = `admin/partners/${at.partner}`; body = { orders: owed(d.orders.filter(o => o.partner === +at.partner)).map(o => o.id) }; done = 'Đã ghi nhận hoa hồng đã trả.'; }
    b.disabled = true;
    try { if (on) await post(path, body, auth()); else demo(path, body); } catch (x) { done = x.message; }
    try { await read(); } catch (x) { return login(x.message); }
    draw(); say(done);
  }
  if (on && !pass) login(); else await open();
}
