// Khối "bấm nói, nhận điểm, nghe lại" dùng chung cho luyện nói, dịch phản xạ và bài nói.
import { capture, canScore, canRecord, onePerTime, hasBackup } from './record.js';
import { compare, tip } from './score.js';
import { soundPanel } from './drill.js';
import { ready, correct } from './coach.js';
import { esc, icon, marked } from './ui.js';
import { stop as quiet, say } from './voice.js';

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

export function speaker(box, { target, ipa = '', topic = '', long, free, onScore = () => {}, onStart = () => {}, keep }) {
  let job, url, take, said = '', soundNotes = '', coaching;
  // Phiên âm từng từ, chỉ dùng khi số từ của câu và của phiên âm khớp nhau.
  const sounds = ipa.replace(/^\/|\/$/g, '').trim().split(/\s+/), sound = f => f.want && sounds.length === target.trim().split(/\s+/).length ? sounds[f.at] : '';
  const fixList = c => `<p><b>Chỗ cần sửa</b></p><ul class="fix">${c.fixes.map(f => `<li><p lang="en">${f.got ? `<s>${esc(f.got)}</s> ` : ''}${f.want
    ? `<b>${esc(f.want)}</b> ${sound(f) ? `<span class="ipa-line">/${esc(sound(f))}/</span>` : ''}<button class="ghost small" data-say="${esc(f.want)}">${icon('sound')}Nghe từ này</button>` : ''}</p><p>${f.want ? f.got ? '' : 'Thiếu từ. ' : 'Thừa từ. '}${tip(f)}</p></li>`).join('')}</ul>`;
  const buttons = () => onePerTime && canScore && canRecord
    ? `<button class="rec" data-want="score">${icon('mic')}Nói và chấm điểm</button><button class="ghost" data-want="audio">${free ? 'Ghi âm để nghe lại' : 'Ghi âm và chấm từng âm'}</button>`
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
    if (b.dataset.say) { say(b.dataset.say, { rate: 0.8 }); return; }
    if ('keep' in b.dataset) { keep.save(take, b); return; }
    if ('coach' in b.dataset) {
      coaching = new AbortController(); b.disabled = true;
      if (await correct(box.querySelector('.coach'), { target, said, topic, sounds: soundNotes }, coaching.signal)) b.hidden = true;
      b.disabled = false;
      return;
    }
    const want = b.dataset.want;
    if (!want) return;
    quiet(); onStart(); coaching?.abort();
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
    said = r.text; soundNotes = '';
    let body = '', words, marks;
    if (r.text && free) {
      const n = r.text.trim().split(/\s+/).length;
      body = `<p class="big">Bạn nói được ${n} từ</p><p>Máy nghe được: “${esc(r.text)}”</p>`;
      onScore(100);
    } else if (r.text) {
      const c = compare(target, r.text);
      words = c.score; marks = c.words;
      body = `<p class="big">${c.score}<small>/100</small> <span>${praise(c.score)}</span></p><p class="line">${marked(c)}</p>`
        + (c.fixes.length ? `<p>Máy nghe được: “${esc(r.text)}”</p>${fixList(c)}` : '<p>Bạn nói đủ và đúng tất cả các từ.</p>')
        + '<p class="note">Điểm này tính theo từ. Phần chấm từng âm ở bên dưới.</p>';
      onScore(c.score);
    } else if (r.error) body = `<p class="note">${WHY[r.error] || WHY['no-speech']}${r.error === 'no-score' ? (hasBackup() ? ' Bấm nói lần nữa để app thử cách chấm khác.' : ' Muốn có điểm, bạn mở bằng Google Chrome.') : ''}</p>${r.error === 'no-speech' ? '' : self()}`;
    if (r.url) { body += `<label class="play">Giọng của bạn <audio controls src="${r.url}"></audio></label>`; if (!r.text && !r.error) onScore(100, true); }
    const mine = take = keep && r.blob ? keep.add({ blob: r.blob, words, marks, said: r.text }) : null;
    if (mine) body += `<button class="ghost" data-keep>${icon('save')}Lưu ${free ? 'bài' : 'câu'} này về máy</button>`;
    if (r.text) body += '<div class="coach"></div><button class="ghost" data-coach hidden>Chữa bài chi tiết</button>';
    if (r.blob && !free) body += '<div class="sounds"></div>';
    draw(body);
    const panel = box.querySelector('.sounds');
    if (panel) soundPanel(panel, { blob: r.blob, target, said: r.text, onResult: (s, info) => { if (url === r.url) soundNotes = s; if (mine) keep.score(mine, info); } });
    if (r.text) ready.then(ok => { const c = box.querySelector('[data-coach]'); if (c && ok) c.hidden = false; });
    const a = box.querySelector('audio');
    if (a) fixLength(a);
  };
}
