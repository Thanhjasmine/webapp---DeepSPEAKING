// Tab Quản lý, chỉ hiện với chủ app.
import { esc, icon } from './ui.js';
import { report } from './report.js';
import { load, save, sample, over, setLock, find } from './students.js';

const VIEWS = [['all', 'Tất cả'], ['check', 'Cần kiểm tra'], ['locked', 'Đã khóa']];
const ago = n => n === 0 ? 'Dùng hôm nay' : n === 1 ? 'Dùng hôm qua' : `Dùng ${n} ngày trước`;

const TABS = [['students', 'Học viên'], ['report', 'Báo cáo affiliate']];
export function admin(root, topics) {
  root.innerHTML = `<div class="wrap admin"><h1>Quản lý</h1><div class="seg tabs" role="group" aria-label="Mục quản lý">${TABS.map(([k, name]) => `<button data-tab="${k}">${name}</button>`).join('')}</div><div class="tab-body"></div></div>`;
  const show = k => {
    root.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === k));
    const old = root.querySelector('.tab-body'), body = old.cloneNode(false);
    old.replaceWith(body);
    if (k === 'report') report(body); else students(body, topics);
  };
  root.querySelector('.tabs').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.tab); };
  show('students');
}

function students(root, topics) {
  let d = load(), view = 'all', q = '';
  const open = new Set();
  root.innerHTML = `
    <div class="demo"><p><b>Đây là học viên mẫu.</b> Các nút bấm thử được, nhưng chưa khóa hay đăng xuất ai thật. Xin đừng nhập thông tin học viên thật vào bản này.</p><button class="ghost small" data-act="reset">Đặt lại dữ liệu mẫu</button></div>
    <div class="bar"><div class="seg" role="group" aria-label="Lọc học viên"></div>
    <label class="limit">Tối đa <select>${[1, 2, 3, 4].map(n => `<option>${n}</option>`).join('')}</select> thiết bị mỗi tài khoản</label></div>
    <label class="sr" for="tim">Tìm học viên</label><input id="tim" type="search" placeholder="Tìm theo tên, email hoặc số điện thoại" autocomplete="off">
    <p class="sr" role="status"></p><ul class="students"></ul>`;
  const $ = s => root.querySelector(s), ul = $('.students'), say = t => { $('[role=status]').textContent = t; };

  const row = s => {
    const many = over(s, d.limit), n = s.devices.length, t = topics[s.topic - 1], shown = open.has(s.id);
    return `<li data-id="${s.id}" class="${s.locked ? 'is-locked' : ''}">
    <div class="who"><b>${esc(s.name)}</b><span>${esc(s.email)}</span><span>${esc(s.phone)}</span></div>
    <div class="at"><span><b>Chủ đề ${s.topic}: ${esc(t?.vi || '')}</b></span><span>${esc(s.lesson)}</span>
      <div class="bar-line" role="progressbar" aria-label="Tiến độ" aria-valuemin="0" aria-valuemax="30" aria-valuenow="${s.done}"><span style="width:${s.done / 30 * 100}%"></span></div><span>Xong ${s.done}/30 chủ đề</span></div>
    <div class="use"><button class="devs" data-act="open" aria-expanded="${shown}">${n} thiết bị${icon('down')}</button>
      ${s.locked ? `<span class="state">${icon('lock')}Đã khóa</span>` : many ? `<span class="state warn">Vượt mức ${d.limit} thiết bị</span>` : ''}</div>
    <button class="ghost small ${s.locked ? '' : 'danger'}" data-act="lock" aria-label="${s.locked ? 'Mở khóa' : 'Khóa'} tài khoản ${esc(s.name)}">${s.locked ? 'Mở khóa' : 'Khóa tài khoản'}</button>
    ${shown ? `<div class="detail"><p>Tham gia ngày ${esc(s.joined)}</p>${n ? `<ul>${s.devices.map((x, i) => `<li><span><b>${esc(x.name)}</b><small>${ago(x.days)}</small></span><button class="ghost small" data-act="out" data-i="${i}" aria-label="Đăng xuất ${esc(x.name)}">Đăng xuất</button></li>`).join('')}</ul>`
      : `<p>${s.locked ? 'Tài khoản đã khóa nên không thiết bị nào còn đăng nhập.' : 'Chưa có thiết bị nào đăng nhập.'}</p>`}</div>` : ''}</li>`;
  };
  function draw() {
    const count = { all: d.list.length, check: find(d, 'check', '').length, locked: find(d, 'locked', '').length };
    $('.seg').innerHTML = VIEWS.map(([k, name]) => `<button data-view="${k}" aria-pressed="${k === view}">${name} (${count[k]})</button>`).join('');
    $('select').value = d.limit;
    const list = find(d, view, q);
    ul.innerHTML = list.map(row).join('') || `<li class="none">${q ? 'Không tìm thấy học viên nào.' : view === 'check' ? 'Không có tài khoản nào vượt số thiết bị.' : 'Chưa có tài khoản nào bị khóa.'}</li>`;
  }
  root.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.view) { view = b.dataset.view; draw(); $(`[data-view=${view}]`).focus(); return; }
    const act = b.dataset.act;
    if (act === 'reset') { d = sample(); open.clear(); save(d); draw(); say('Đã đặt lại dữ liệu mẫu.'); return; }
    const id = +b.closest('[data-id]').dataset.id, s = d.list.find(x => x.id === id);
    if (act === 'open') { if (!open.delete(id)) open.add(id); }
    else if (act === 'lock') { setLock(s, !s.locked); say(`${s.locked ? 'Đã khóa' : 'Đã mở khóa'} ${s.name}.`); }
    else if (act === 'out') { const [x] = s.devices.splice(+b.dataset.i, 1); say(`Đã đăng xuất ${x.name}.`); }
    save(d); draw();
    (ul.querySelector(`[data-id="${id}"] [data-act=${act === 'out' ? 'open' : act}]`) || $(`[data-view=${view}]`)).focus();
  };
  $('select').onchange = e => { d.limit = +e.target.value; save(d); draw(); };
  $('#tim').oninput = e => { q = e.target.value; draw(); };
  draw();
}
