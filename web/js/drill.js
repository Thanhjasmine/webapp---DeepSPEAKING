// Bảng chấm từng âm dưới mỗi câu nói, và phần luyện lại âm sai.
import { engine, toPcm, phoneScore } from './phones.js';
import { SOUNDS, VOWELS } from './sounds.js';
import { compare } from './score.js';
import { capture } from './record.js';
import { say, stop as quiet } from './voice.js';
import { esc, icon } from './ui.js';

const EXAMPLES = [...new Set(Object.values(SOUNDS).flatMap(s => s[2].split(' ')))];
const bare = w => w.replace(/^[^\w]+|[^\w.]+$/g, '').replace(/(?<![ap]\.m)\.$/i, '');
// Ký hiệu của một âm, có tính đến vị trí không nhấn: usually /ə/, coffee /i/, shower /ər/
function sign(ph, i, phones, word) {
  const vowels = phones.filter(p => VOWELS.has(p.ph)).length, last = i === phones.length - 1, first = !phones.slice(0, i).some(p => VOWELS.has(p.ph));
  if (ph === 'AH') return vowels > 1 && !(first && i && /^[^aeiou]*(u|o(th|n|v|m))/i.test(word)) || /^(a|an|the|of|some)$/i.test(word) ? 'ə' : 'ʌ';
  if (ph === 'ER' && last && vowels > 1) return 'ər';
  if (ph === 'IY' && last && vowels > 1) return 'i';
  return SOUNDS[ph][0];
}
const heardAs = p => p.got === '-' ? 'nghe như bị bỏ mất' : `nghe gần giống /${SOUNDS[p.got][0]}/`;
const CLASS = { ok: 'ok', weak: 'weak', bad: 'bad' };
const spell = w => w.phones.map((p, i) => `<span class="${CLASS[p.state]}">${sign(p.ph, i, w.phones, bare(w.word))}</span>`).join('');

// Âm cần luyện: gộp theo âm, âm sai trước, âm chưa rõ sau.
export function toFix(words) {
  const by = new Map();
  for (const w of words) for (const p of w.phones) if (p.state !== 'ok') {
    const x = by.get(p.ph) || { ph: p.ph, state: 'weak', at: [] };
    if (p.state === 'bad') x.state = 'bad';
    x.at.push({ word: bare(w.word), p }); by.set(p.ph, x);
  }
  return [...by.values()].sort((a, b) => (a.state === 'weak') - (b.state === 'weak')).slice(0, 4);
}
const summary = words => toFix(words).map(f => f.at.map(a => `âm /${SOUNDS[f.ph][0]}/ trong "${a.word}" ${heardAs(a.p)}${a.p.state === 'weak' ? ' (chưa chắc)' : ''}`).join('; ')).join('; ');

// said: chữ trình duyệt nhận được, có thể trống. onResult nhận tóm tắt cho phần chữa bài và điểm cho bài nộp.
// Người học sang câu khác khi đang chấm thì vẫn chấm nốt, để bài nộp có đủ điểm.
export async function soundPanel(el, { blob, target, said, onResult = () => {} }) {
  el.innerHTML = '<p class="note">Đang chấm từng âm… Lần đầu cần tải bộ chấm khoảng 6 MB.</p>';
  let eng, words, pcm;
  try {
    [eng, pcm] = await Promise.all([engine(), toPcm(blob)]);
    await new Promise(r => setTimeout(r, 30)); // cho màn hình kịp vẽ trước khi tính
    if (!pcm) { el.innerHTML = '<p class="note">Bản ghi quá nhỏ nên chưa chấm được từng âm. Bạn nói gần micro hơn nhé.</p>'; return; }
    const c = compare(target, said || eng.hear(pcm, [...target.split(/\s+/), ...EXAMPLES]).join(' '));
    if (c.score < 45) { onResult('', { off: true }); el.innerHTML = '<p class="note">Câu bạn nói khác câu mẫu nhiều nên chưa chấm được từng âm. Bạn nghe câu mẫu rồi nói lại nhé.</p>'; return; }
    words = eng.assess(pcm, target, new Set(said ? c.fixes.filter(f => f.want && !f.got).map(f => f.at) : []));
  } catch (e) { console.error(e); el.innerHTML = '<p class="note">Chưa tải được bộ chấm từng âm. Bạn kiểm tra mạng rồi nói lại nhé.</p>'; return; }
  if (!words) { el.innerHTML = '<p class="note">Chưa tách được từng âm trong bản ghi này. Bạn nói liền mạch cả câu, rõ hơn một chút nhé.</p>'; return; }
  const list = toFix(words);
  onResult(summary(words), { sound: phoneScore(words), marks: words.map(w => ({ text: w.word, ok: !w.phones.some(p => p.state === 'bad') })) });
  el.innerHTML = `<p class="big">${phoneScore(words)}<small>/100</small> <span>Độ chuẩn từng âm</span></p>
    <div class="spell" lang="en">${words.map(w => `<span><b>${esc(bare(w.word))}</b><i>${spell(w)}</i></span>`).join('')}</div>
    <p class="note key"><span class="ok">Xanh</span>: đúng. <span class="weak">Cam</span>: chưa rõ. <span class="bad">Đỏ</span>: có thể sai.</p>`
    + (list.length ? `<p><b>Âm cần luyện lại</b></p><ul class="fix">${list.map((f, k) => `<li><p><b class="sym">/${SOUNDS[f.ph][0]}/</b>
      <span>${f.at.map(a => `<span lang="en">${esc(a.word)}</span>: ${heardAs(a.p)}`).join('; ')}</span></p><p>${SOUNDS[f.ph][1]}</p>
      <button class="ghost small" data-drill="${k}" aria-expanded="false">${icon('mic')}Luyện âm này</button><div class="drill" hidden></div></li>`).join('')}</ul>`
      : '<p>Các âm trong câu này đều rõ. Tốt lắm!</p>')
    + '<p class="note">Máy chấm để tham khảo, thỉnh thoảng có thể bắt nhầm. Chưa chấm ngữ điệu và trọng âm.</p>';

  let job;
  el.onclick = async e => {
    const b = e.target.closest('button');
    if (!b) return;
    e.stopPropagation();
    if (b.dataset.word) { job?.cancel(); say(b.dataset.word, { rate: 0.75 }); return; }
    if ('drill' in b.dataset) {
      const f = list[b.dataset.drill], box = b.nextElementSibling, open = box.hidden;
      box.hidden = !open; b.setAttribute('aria-expanded', open);
      if (open && !box.innerHTML) {
        const own = f.at.map(a => a.word).filter(w => /^[a-z']{2,}$/i.test(w)).map(w => w.toLowerCase());
        const drill = [...new Set([...own, ...SOUNDS[f.ph][2].split(' ')])].slice(0, 4);
        box.innerHTML = `<p class="note">Nghe từ, bấm “Nói” rồi đọc riêng từ đó. Máy tự dừng sau 3 giây.</p><ul>${drill.map(w => `<li><span lang="en"><b>${esc(w)}</b></span>
          <button class="ghost small" data-word="${esc(w)}">${icon('sound')}Nghe</button><button class="rec small" data-try="${esc(w)}" data-ph="${f.ph}">${icon('mic')}Nói</button><p class="say-result" aria-live="polite"></p></li>`).join('')}</ul><p class="tally"></p>`;
      }
      return;
    }
    if (b.classList.contains('live')) { job?.stop(); return; }
    if (!b.dataset.try) return;
    quiet();
    const { try: word, ph } = b.dataset, row = b.closest('li'), out = row.querySelector('.say-result'), idle = `${icon('mic')}Nói lại`;
    const mine = job = capture({ want: 'audio', max: 3000, onLive: () => { b.disabled = false; b.classList.add('live'); b.innerHTML = `${icon('stop')}Đang nghe`; out.textContent = ''; } });
    b.disabled = true;
    const r = await mine.result;
    b.disabled = false; b.classList.remove('live'); b.innerHTML = idle;
    if (r.url) URL.revokeObjectURL(r.url);
    if (r.error === 'cancelled' || !row.isConnected) return;
    if (!r.blob) { out.textContent = 'Chưa dùng được micro.'; return; }
    const show = (cls, text) => { out.className = 'say-result ' + cls; out.textContent = text; };
    try {
      const sound = await toPcm(r.blob);
      const res = sound && eng.isWord(sound, word, EXAMPLES) ? eng.assess(sound, word) : null;
      if (!res) { show('note', 'Mình chưa nghe rõ từ này. Bạn nói to và gần micro hơn nhé.'); return; }
      const hits = res[0].phones.filter(p => p.ph === ph), worst = hits.find(p => p.state === 'bad') || hits.find(p => p.state === 'weak');
      if (!hits.length || !worst) { row.dataset.pass = 1; show('ok', `Đúng âm /${SOUNDS[ph][0]}/ rồi!`); }
      else show(worst.state, worst.state === 'weak' ? `Gần được rồi, ${heardAs(worst)}. Thử rõ hơn chút nữa.` : `Chưa đúng, ${heardAs(worst)}. Nghe lại rồi thử tiếp.`);
      const box = b.closest('.drill'), all = box.querySelectorAll('ul>li').length, ok = box.querySelectorAll('li[data-pass]').length;
      box.querySelector('.tally').innerHTML = ok ? `<b>Đã đúng ${ok}/${all} từ.</b>${ok === all ? ' Bạn nói lại cả câu để xem điểm mới nhé.' : ''}` : '';
    } catch (err) { console.error(err); show('note', 'Chưa chấm được. Bạn thử lại nhé.'); }
  };
}
