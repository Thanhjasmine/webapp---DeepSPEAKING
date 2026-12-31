// Khối "bấm nói, nhận điểm, nghe lại" dùng chung cho luyện nói, dịch phản xạ và bài nói.
import { capture, canScore, canRecord, onePerTime, hasBackup } from './record.js';
import { compare } from './score.js';
import { esc, icon, marked } from './ui.js';
import { stop as quiet } from './voice.js';

const WHY = {
  blocked: 'Chưa dùng được micro. Hãy cho phép micro rồi thử lại. Nếu đang mở trong ứng dụng Claude, bạn mở đường dẫn này bằng Chrome.',
  'no-mic': 'Máy chưa có micro.', network: 'Trình duyệt này chưa kết nối được dịch vụ chấm giọng nói. Bạn thử lại, hoặc mở bằng Google Chrome nhé.',
  'no-score': 'Đã ghi âm xong, bạn nghe lại bên dưới nhé. Câu này chưa có điểm vì trình duyệt không kết nối được dịch vụ chấm giọng nói.',
  'no-speech': 'Mình chưa nghe rõ. Bạn thử nói to và gần micro hơn nhé.'
};
// Chrome không ghi độ dài vào bản ghi mới, nên thanh phát hiện 0:00. Tua đến cuối một lần để lấy độ dài thật.
function fixLength(a) {
  a.addEventListener('loadedmetadata', () => {
    if (Number.isFinite(a.duration)) return;
    a.addEventListener('timeupdate', () => { a.currentTime = 0; }, { once: true });
    a.currentTime = 1e7;
  }, { once: true });
}
const praise = s => s >= 90 ? 'Rất tốt!' : s >= 70 ? 'Khá ổn, sửa thêm chút nhé.' : 'Nghe lại câu mẫu rồi thử lần nữa.';

export function speaker(box, { target, long, free, onScore = () => {}, onStart = () => {} }) {
  let job, url;
  const buttons = () => onePerTime && canScore && canRecord
    ? `<button class="rec" data-want="score">${icon('mic')}Nói và chấm điểm</button><button class="ghost" data-want="audio">Ghi âm để nghe lại</button>`
    : canScore || canRecord ? `<button class="rec" data-want="both">${icon('mic')}${long ? 'Bấm để nói cả bài' : 'Bấm để nói'}</button>` : '';
  const self = () => `<button class="ghost" data-self>Mình đã nói xong</button>`;
  const draw = (body = '') => {
    box.innerHTML = `<div class="speak"><div class="row">${buttons() || '<p class="note">Trình duyệt này chưa ghi âm được. Bạn nói to câu mẫu rồi bấm nút bên cạnh, hoặc mở bằng Chrome.</p>' + self()}</div><div class="out" aria-live="polite">${body}</div></div>`;
  };
  draw();
  box.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if ('self' in b.dataset) { onScore(100, true); b.textContent = 'Đã ghi nhận'; b.disabled = true; return; }
    if ('done' in b.dataset) { job?.stop(); return; }
    const want = b.dataset.want;
    if (!want) return;
    quiet(); onStart();
    job = capture({ want, long, onLive: () => {
      box.querySelector('.row').innerHTML = `<button class="rec live" data-done>${icon('stop')}Đang nghe, bấm khi nói xong</button>`;
    }, onScoreLost: () => {
      const live = box.querySelector('[data-done]');
      if (live) live.innerHTML = `${icon('stop')}Đang ghi âm, bấm khi nói xong`;
    } });
    b.disabled = true;
    const r = await job.result;
    if (r.error === 'cancelled' || !box.isConnected) { if (r.url) URL.revokeObjectURL(r.url); return; }
    if (url) URL.revokeObjectURL(url);
    url = r.url;
    let body = '';
    if (r.text && free) {
      const n = r.text.trim().split(/\s+/).length;
      body = `<p class="big">Bạn nói được ${n} từ</p><p>Máy nghe được: “${esc(r.text)}”</p>`;
      onScore(100);
    } else if (r.text) {
      const c = compare(target, r.text), miss = c.words.filter(w => !w.ok).length;
      body = `<p class="big">${c.score}<small>/100</small> <span>${praise(c.score)}</span></p><p class="line">${marked(c)}</p>`
        + (miss ? `<p>Máy nghe được: “${esc(r.text)}”</p>` : '');
      onScore(c.score);
    } else if (r.error) body = `<p class="note">${WHY[r.error] || WHY['no-speech']}${r.error === 'no-score' ? (hasBackup() ? ' Bấm nói lần nữa để app thử cách chấm khác.' : ' Muốn có điểm, bạn mở bằng Google Chrome.') : ''}</p>${r.error === 'no-speech' ? '' : self()}`;
    if (r.url) { body += `<label class="play">Giọng của bạn <audio controls src="${r.url}"></audio></label>`; if (!r.text && !r.error) onScore(100, true); }
    draw(body);
    const a = box.querySelector('audio');
    if (a) fixLength(a);
  };
}
