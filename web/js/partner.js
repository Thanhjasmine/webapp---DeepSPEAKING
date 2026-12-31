// Chia sẻ nhận hoa hồng: nhớ link giới thiệu, trang lấy link riêng, gọi máy chủ.
import { esc, icon } from './ui.js';

// Chỉ bản chạy trên Cloudflare có máy chủ. Nơi khác (bản trong Claude, GitHub Pages) là bản xem thử.
const status = fetch('api/status').then(r => r.json()).catch(() => ({}));
export const live = status.then(d => d?.live === true);
// Chưa nối hộp thư thì trang không hứa sẽ gửi email.
const mailOn = status.then(d => d?.mail === true);
export async function call(path, options) {
  const r = await fetch(`api/${path}`, options).catch(() => null), d = await r?.json().catch(() => null);
  if (!r?.ok || !d) throw Object.assign(new Error(d?.error || 'Chưa kết nối được máy chủ. Bạn thử lại nhé.'), { status: r?.status });
  return d;
}
export const post = (path, body, headers) => call(path, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });

// Link mở gần nhất được tính, trong 30 ngày.
const KEY = 'deepspeaking-ref', DAYS = 30;
let kept = null;
try { kept = JSON.parse(localStorage.getItem(KEY)); } catch { /* bỏ qua */ }
const code = new URLSearchParams(location.search).get('ref');
if (/^[a-z0-9]{6}$/i.test(code || '')) {
  kept = { code: code.toUpperCase(), at: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(kept)); } catch { /* vẫn nhớ đến khi đóng trang */ }
  if (!location.hash) history.replaceState(null, '', '#gia');
}
export const ref = () => kept && Date.now() - kept.at < DAYS * 864e5 ? kept.code : '';

export function partnerPage(root) {
  root.innerHTML = `<div class="wrap price partner"><section><h1>Chia sẻ DeepSPEAKING, nhận 10% học phí</h1>
  <p class="cost"><b>49.900đ</b></p><p>cho mỗi người đăng ký qua link của bạn và đã thanh toán.</p>
  <ul>${['Nhập email và số điện thoại, bạn có ngay link riêng', 'Người mở link của bạn rồi đăng ký trong 30 ngày đều được tính', 'Có người đăng ký hoặc có hoa hồng, bạn nhận email báo'].map((x, i) => `<li${i === 2 ? ' id="by-mail" hidden' : ''}>${icon('check')}${x}</li>`).join('')}</ul></section>
  <section class="panel" id="join"><h2>Lấy link của bạn</h2><form><label for="p-email">Email</label><input id="p-email" type="email" autocomplete="email" required>
  <label for="p-sdt">Số điện thoại</label><input id="p-sdt" type="tel" inputmode="tel" autocomplete="tel" pattern="[0-9 +.\\-]{9,16}" required>
  <button class="btn">Tạo link của tôi</button><p class="note">Đã có link? Nhập lại đúng email và số điện thoại để xem.</p></form></section></div>`;
  const $ = s => root.querySelector(s), note = $('.note');
  mailOn.then(on => { const li = $('#by-mail'); if (li) li.hidden = !on; });
  $('form').onsubmit = async e => {
    e.preventDefault();
    const btn = $('form .btn'); btn.disabled = true;
    try {
      const on = await live, mail = await mailOn, d = on ? await post('partners', { email: $('#p-email').value, phone: $('#p-sdt').value }) : { code: 'MAU234' };
      const link = on ? `${location.origin}/?ref=${d.code}` : `https://deepspeaking.example/?ref=${d.code}`;
      $('#join').innerHTML = `<h2 tabindex="-1">Link của bạn</h2>${on ? '' : '<p class="demo-note">Đây là link mẫu. Bản xem thử chưa lưu thông tin và chưa gửi email.</p>'}
      <label class="sr" for="p-link">Link chia sẻ</label><input id="p-link" readonly value="${esc(link)}">
      <div class="row"><button class="btn" id="copy">Sao chép link</button>${navigator.share ? `<button class="ghost" id="send">${icon('share')}Chia sẻ</button>` : ''}</div>
      <p class="note" role="status">${mail ? 'Link này cũng sẽ được gửi vào email của bạn.' : on ? 'Bạn lưu link này lại nhé. Muốn xem lại, nhập đúng email và số điện thoại vừa rồi.' : ''}</p>`;
      $('h2').focus();
      const say = t => { $('#join [role=status]').textContent = t; };
      $('#p-link').onfocus = e => e.target.select();
      $('#copy').onclick = async () => {
        try { await navigator.clipboard.writeText(link); say('Đã sao chép. Bạn dán vào Zalo, Facebook hay tin nhắn đều được.'); }
        catch { $('#p-link').focus(); say('Trình duyệt chưa cho sao chép. Link đã được chọn, bạn sao chép bằng tay nhé.'); }
      };
      if ($('#send')) $('#send').onclick = () => navigator.share({ title: 'DeepSPEAKING', text: 'Tiếng Anh giao tiếp 30 chủ đề', url: link }).catch(() => {});
    } catch (x) { note.textContent = x.message; note.setAttribute('role', 'alert'); btn.disabled = false; }
  };
}
