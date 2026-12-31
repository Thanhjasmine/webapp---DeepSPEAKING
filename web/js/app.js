import { esc, icon } from './ui.js';
import { stepsOf, lesson, leave } from './lesson.js';
import { isDone, lessonDone, scoreOf } from './store.js';
import { sayLine } from './voice.js';
import { owner } from './owner.js';
import { live, post, partnerPage, ref } from './partner.js';

const PRICE = '499.000đ', OLD = '999.000đ';
const root = document.getElementById('app');
const get = f => fetch(`content/${f}`).then(r => { if (!r.ok) throw new Error(f); return r.json(); });
const topics = await get('topics.json').catch(() => null);
const cache = {};
const load = n => cache[n] ??= get(`topic-${String(n).padStart(2, '0')}.json`);
const lessonsOf = d => d.parts.flatMap(p => p.lessons);
const start = (t, L) => `#bai-${t}-${L.id}-${stepsOf(L)[0].id}`;
const nextOf = d => lessonsOf(d).find(L => !lessonDone(`${d.n}-${L.id}`)) || lessonsOf(d)[0];

async function home() {
  const d = await load(1), L = d.parts[0].lessons[0], l = L.lines.slice(0, 4), STEPS = stepsOf(L);
  root.innerHTML = `<section class="hero"><div class="wrap">
    <div><h1>Học để nói được, không chỉ học để biết</h1>
    <p>30 chủ đề giao tiếp, mỗi ngày 15 đến 30 phút: nghe, chép chính tả, nói, dịch phản xạ và chơi game ôn lại.</p>
    <div class="row"><a class="btn" href="${start(1, nextOf(d))}">Học thử miễn phí${icon('right')}</a><a class="ghost" href="#lo-trinh">Xem 30 chủ đề</a></div></div>
    <div class="talk" aria-label="Hội thoại mẫu, bấm để nghe">${l.map((x, i) => `<button data-i="${i}" class="${x.who === 'B' ? 'me' : ''}">${icon('sound')}<span><b lang="en">${esc(x.en)}</b><small>${esc(x.vi)}</small></span></button>`).join('')}</div>
  </div></section>
  <section class="wrap how"><h2>Một bài học đi qua bảy bước</h2><ol>${STEPS.map(s => `<li>${icon(s.icon)}<b>${s.name}</b><span>${s.about}</span></li>`).join('')}</ol></section>
  <section class="cta"><div class="wrap"><h2>Trọn bộ 30 chủ đề: ${PRICE}</h2><p>Học thử chủ đề 1 trước, thấy hợp rồi đăng ký.</p><a class="btn" href="#gia">Xem cách đăng ký</a></div></section>`;
  root.querySelector('.talk').onclick = e => { const b = e.target.closest('button'); if (b) sayLine(L.media, l[b.dataset.i], l[b.dataset.i].who === 'B'); };
}

async function path() {
  const d = await load(1), ready = Object.fromEntries(await Promise.all(topics.filter(x => x.ready).map(async x => [x.n, await load(x.n)]))), list = lessonsOf(d), n = list.filter(L => lessonDone(`1-${L.id}`)).length, all = list.length, nx = nextOf(d), groups = [];
  const both = x => x.n === 1 && n === all;
  for (let i = 0; i < 30; i += 5) groups.push(topics.slice(i, i + 5));
  root.innerHTML = `<header class="path-head"><div class="wrap"><h1>Lộ trình 30 chủ đề</h1><div class="prog">
    <div class="row between"><b>Chủ đề 1: đã học ${n}/${all} bài mẫu</b><a class="btn" href="${start(1, nx)}">${n ? 'Học tiếp' : 'Bắt đầu học'}${icon('right')}</a></div>
    <div class="meter" role="progressbar" aria-label="Tiến độ" aria-valuemin="0" aria-valuemax="${all}" aria-valuenow="${n}"><span style="width:${n / all * 100}%"></span></div>
    <div class="nums">${topics.map(x => `<button data-go="${x.n}" class="${both(x) ? 'did' : x.n === 1 ? 'now' : ''}" aria-label="Chủ đề ${x.n}: ${esc(x.vi)}${x.trial || x.ready ? '' : ', đang khóa'}">${both(x) ? icon('check') : x.n}</button>`).join('')}</div>
  </div></div></header>
  <div class="wrap path">${groups.map((g, i) => `<section><h2>Chủ đề ${i * 5 + 1} đến ${i * 5 + 5}</h2>${g.map(x => card(x, ready[x.n], both(x))).join('')}</section>`).join('')}</div>`;
  root.querySelector('.nums').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = document.getElementById(`t${b.dataset.go}`); d.open = true; d.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
}

function card(x, d, done) {
  const state = done ? '<span class="tag did">Đã học</span>' : x.ready ? `<span class="tag now">${x.trial ? 'Học thử' : 'Bản nghe thử'}</span>` : x.trial ? '<span class="tag">Học thử, sắp có</span>' : '';
  const inside = x.ready ? d.parts.map((p, i) => `<div class="part p${i + 1}"><h3>Phần ${i + 1}: ${esc(p.title)}</h3>${p.lessons.map(L => {
    const key = `${x.n}-${L.id}`, ss = stepsOf(L), did = ss.filter(s => isDone(`${key}-${s.id}`)), ok = lessonDone(key);
    return `<details class="les"><summary><span class="no ${ok ? 'did' : ''}">${ok ? icon('check') : `Bài ${L.id.split('-')[1]}`}</span><span class="name"><b lang="en">${esc(L.title)}</b><small>${esc(L.vi)}</small></span><span class="count">${did.length}/${ss.length}</span><span class="more">${icon('down')}</span></summary>
    <div class="steps">${ss.map(s => { const id = `${key}-${s.id}`; return `<a href="#bai-${id}" class="${isDone(id) ? 'did' : ''}">${icon(isDone(id) ? 'check' : s.icon)}<span><b>${s.name}</b><small>${s.about}</small></span>${isDone(id) ? `<em>${scoreOf(id)}</em>` : icon('right')}</a>`; }).join('')}</div></details>`;
  }).join('')}</div>`).join('') : x.trial ? '<p>Chủ đề này sẽ mở miễn phí. Nội dung đang được soạn.</p>'
    : '<p>Đăng ký để mở toàn bộ 30 chủ đề.</p><a class="btn" href="#gia">Xem cách đăng ký</a>';
  return `<details id="t${x.n}" class="${x.ready ? 'open-topic' : ''}" ${x.ready ? 'open' : ''}><summary><span class="no">${x.trial || x.ready ? '' : icon('lock')}${x.n}</span><span class="name"><b>${esc(x.vi)}</b><small lang="en">${esc(x.en)}</small></span>${state}<span class="more">${icon('down')}</span></summary><div class="in">${inside}</div></details>`;
}

function price() {
  root.innerHTML = `<div class="wrap price"><section><h1>Mở trọn bộ 30 chủ đề</h1>
  <p class="cost"><b>${PRICE}</b> <s>${OLD}</s></p>
  <ul>${['Mỗi chủ đề có phần hội thoại và phần bài nói', 'Ghi âm, chấm điểm và chỉ ra từ cần sửa', 'Học trên máy tính, iPad và điện thoại', 'Truy cập trọn đời'].map(x => `<li>${icon('check')}${x}</li>`).join('')}</ul></section>
  <section class="panel" id="order"><h2>Đăng ký</h2><form><label for="ten">Họ tên</label><input id="ten" autocomplete="name" required>
  <label for="email">Email</label><input id="email" type="email" autocomplete="email" required>
  <label for="sdt">Số điện thoại</label><input id="sdt" type="tel" inputmode="tel" autocomplete="tel" pattern="[0-9 +.]{9,15}" required>
  <button class="btn">Lấy mã đơn và cách chuyển khoản</button><p class="note">Đây là bản chạy thử: thông tin không được gửi đi đâu và chưa tạo đơn thật.</p></form></section>
  <a class="share-card" href="#cong-tac"><span><b>Giới thiệu bạn bè, nhận 10% học phí</b><small>Nhập email và số điện thoại để có link riêng.</small></span>${icon('right')}</a></div>`;
  const note = root.querySelector('.note'), btn = root.querySelector('form .btn');
  live.then(on => { if (on) { btn.textContent = 'Gửi đăng ký'; note.textContent = 'Thông tin của bạn chỉ dùng để liên hệ và mở khóa học.'; } });
  root.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    if (await live) {
      btn.disabled = true;
      try {
        const v = id => root.querySelector(id).value;
        await post('orders', { name: v('#ten'), email: v('#email'), phone: v('#sdt'), ref: ref() });
        root.querySelector('#order').innerHTML = '<h2>Đã nhận đăng ký</h2><p role="status">DeepSPEAKING sẽ liên hệ qua email hoặc số điện thoại bạn vừa nhập để hướng dẫn thanh toán và mở khóa học.</p>';
      } catch (x) { note.textContent = x.message; note.setAttribute('role', 'alert'); btn.disabled = false; }
      return;
    }
    const code = 'DS' + root.querySelector('#sdt').value.replace(/\D/g, '');
    root.querySelector('#order').innerHTML = `<h2>Chuyển khoản</h2><div class="qr">Mã QR sẽ hiện ở đây khi nối tài khoản ngân hàng</div>
    <dl><dt>Số tiền</dt><dd>${PRICE}</dd><dt>Nội dung</dt><dd>${esc(code)}</dd><dt>Trạng thái</dt><dd>Chờ chuyển khoản</dd></dl>
    <p class="note">Bản chạy thử, xin đừng chuyển tiền. Khi app chạy thật, nhận được tiền là 30 chủ đề tự mở.</p><button class="ghost" id="redo">Sửa thông tin</button>`;
    root.querySelector('#redo').onclick = price;
  };
}

async function route() {
  leave();
  root.className = '';
  const h = location.hash.slice(1), m = h.match(/^bai-(\d+)-([12])-(\d+)-([a-z-]+)$/);
  document.querySelectorAll('.top nav a').forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + (h || 'trang-chu')));
  if (!topics) { root.innerHTML = '<div class="wrap"><p class="note">Chưa tải được bài học. Bạn tải lại trang nhé.</p></div>'; return; }
  try {
    if (m) {
      const t = topics[m[1] - 1];
      if (!t?.ready) { location.hash = t && !t.trial ? 'gia' : 'lo-trinh'; return; }
      const d = await load(t.n), L = lessonsOf(d).find(L => L.id === `${m[2]}-${m[3]}`);
      if (location.hash.slice(1) !== h) return;
      if (!L || !(m[4] === 'ket-qua' || stepsOf(L).some(s => s.id === m[4]))) { location.hash = 'lo-trinh'; return; }
      root.className = `p${m[2]}`;
      lesson(root, t, d, +m[2], +m[3], m[4]);
    } else if (h === 'quan-ly') {
      root.innerHTML = '<div class="wrap"><p class="note">Đang mở trang quản lý…</p></div>';
      const ok = await owner, page = ok && await import('./admin.js');
      if (location.hash.slice(1) !== h) return;
      if (!ok) { location.hash = 'trang-chu'; return; }
      page.admin(root, topics);
    } else if (h === 'gia') price();
    else if (h === 'cong-tac') partnerPage(root);
    else if (h === 'lo-trinh') await path();
    else await home();
  } catch { root.innerHTML = '<div class="wrap"><p class="note">Chưa tải được bài học. Bạn tải lại trang nhé.</p></div>'; }
  window.scrollTo(0, 0);
}
addEventListener('hashchange', route);
owner.then(ok => { document.getElementById('tab-admin').hidden = !ok; });
route();
