// Khung "Nộp bài vào nhóm" ở bước Luyện nói: ghép các câu đã thu thành một video có hình bài nói, câu, điểm và giọng.
import { put, list, clear, lasting } from './clips.js';
import { decode, render } from './video.js';
import { painter } from './card.js';
import { canScore, onePerTime, abort } from './record.js';
import { settings, set } from './store.js';
import { stop as quiet } from './voice.js';
import { esc, icon } from './ui.js';

// Trong Claude, trang chỉ lưu tệp được qua Claude. Ở nơi khác thì tải thẳng và mở được bảng chia sẻ của máy.
let claudeSave;
const inClaude = !!window.claude?.use;
if (inClaude) window.claude.use('downloads').then(d => { claudeSave = d; }, () => {});
async function saveFile(name, blob) {
  if (inClaude) {
    if (!claudeSave) throw { code: 'unavailable' };
    await claudeSave.save({ filename: name, data: blob });
    return;
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
const canShare = file => !inClaude && !!navigator.canShare?.({ files: [file] });
const WHY = {
  declined: 'Bạn chưa đồng ý lưu. Bấm lại nút lưu khi cần nhé.', rate_limited: 'Đang có một hộp hỏi lưu khác. Bạn trả lời hộp đó rồi bấm lại nhé.',
  host_unavailable: 'Ứng dụng Claude trên máy này chưa lưu được tệp. Bạn mở đường dẫn này bằng Chrome nhé.'
};
const why = e => WHY[e?.code] || (inClaude ? 'Chưa lưu được tệp ở đây. Bạn mở đường dẫn này bằng Chrome trên máy tính rồi thử lại nhé.' : 'Chưa lưu được tệp. Bạn thử lại nhé.');
const ascii = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '');

export function submission(el, { key, topic, part, group }) {
  const [partNo, no] = part.id.split('-'), color = partNo === '1' ? '#0a7672' : '#b8461a';
  const meta = () => ({ topic, partNo, no, part: group, title: part.title, vi: part.vi, vocab: part.vocab, outline: part.outline || [], total: part.lines.length, color, name: (settings.name || '').trim() });
  let whole = false, clips = [], file, busy = false, turn = 0;
  // Đổi nội dung bài học thì bỏ qua bản thu của câu cũ.
  const mine = () => clips.filter(c => whole ? c.slot === 'bai' : c.slot !== 'bai' && part.lines[c.slot]?.en === c.text).sort((a, b) => a.slot - b.slot);
  const name = tail => ['DeepSPEAKING', 'chu-de', topic.n, 'phan', partNo, 'bai', no, tail, ascii(meta().name)].filter(Boolean).join('-');
  const $ = s => el.querySelector(s);

  el.innerHTML = `<h2>Nộp bài vào nhóm</h2><p class="mean" id="hand-info"></p>
  <div id="hand-body" hidden><div class="hand-grid"><img id="hand-cover" alt="Hình bài nộp: tên bài, các câu đã nói và điểm"><div class="hand-side">
    <label for="hand-name">Tên của bạn, hiện trên bài nộp</label><input id="hand-name" maxlength="40" autocomplete="name" value="${esc(settings.name || '')}">
    <button class="btn" data-hand="video">${icon('save')}Lưu video nộp bài</button><button class="ghost" data-hand="image">${icon('save')}Chỉ lưu hình</button>
    <p class="note" id="hand-say" aria-live="polite"></p><div id="hand-made"></div></div></div>
    <p class="note" id="hand-keep"></p><button class="ghost small" data-hand="clear">Xóa bản thu của bài này</button></div>`;

  const tell = (box, s) => { box.textContent = s; };
  const forget = () => { if (file) URL.revokeObjectURL(file.url); file = null; $('#hand-made').innerHTML = ''; };
  async function draw() {
    const run = ++turn, got = mine();
    $('#hand-body').hidden = !got.length;
    $('#hand-info').textContent = got.length ? (whole ? 'Bài nói của bạn đã sẵn sàng.' : `Bạn đã thu ${got.length}/${part.lines.length} câu. Bài nộp gồm các câu này, mỗi câu lấy bản thu mới nhất.`)
      : `${whole ? 'Thu âm cả bài' : 'Thu âm ít nhất một câu'} rồi lưu bài nộp ở đây: một video có hình bài nói, điểm và giọng của bạn.${canScore && onePerTime ? ` Trên điện thoại, bạn bấm nút “${whole ? 'Ghi âm để nghe lại' : 'Ghi âm và chấm từng âm'}” để có bản thu.` : ''}`;
    $('#hand-keep').textContent = lasting ? 'Bản thu chỉ nằm trên máy này, mở lại bài vẫn còn. App không gửi giọng của bạn đi đâu.' : 'Trình duyệt này không giữ được bản thu sau khi đóng trang, bạn lưu bài nộp trước khi thoát nhé.';
    if (!got.length) return;
    const cover = (await painter(meta())).cover(got);
    if (run === turn) $('#hand-cover').src = cover.toDataURL('image/png');
  }
  const refresh = () => { if (!busy) forget(); return draw(); };

  // Ghép video từ một hay nhiều bản thu, rồi hỏi lưu.
  async function build(got, tail, box) {
    abort(); quiet();
    const p = await painter(meta()), scenes = [], lost = [];
    if (got.length > 1 || got[0].slot === 'bai') scenes.push({ canvas: p.cover(got), secs: 2.4 });
    for (const c of got) {
      try { scenes.push({ ...p.line({ ...c, vi: part.lines[c.slot]?.vi || '' }), audio: await decode(c.bytes) }); } catch (e) { console.error(e); lost.push(c.slot); }
    }
    if (!scenes.some(s => s.audio)) throw new Error('no audio');
    const made = await render(scenes, x => tell(box, `Đang ghép video… ${Math.round(x * 100)}%`));
    return { blob: made.blob, name: `${name(tail)}.${made.ext}`, video: made.ext === 'mp4', lost };
  }
  const HOW = 'Mở nhóm Facebook hoặc Zalo, chọn đăng ảnh hoặc video, rồi chọn tệp vừa lưu.';
  async function image() {
    const c = (await painter(meta())).cover(mine());
    await saveFile(`${name()}.png`, await new Promise(r => c.toBlob(r, 'image/png')));
  }
  const show = () => {
    file.url = URL.createObjectURL(file.blob);
    const share = canShare(new File([file.blob], file.name, { type: file.blob.type }));
    $('#hand-made').innerHTML = `${file.video ? `<video controls playsinline src="${file.url}"></video>` : `<audio controls src="${file.url}"></audio>`}
      <div class="row"><button class="ghost small" data-hand="again">${icon('save')}Lưu lại lần nữa</button>${share ? `<button class="ghost small" data-hand="share">${icon('share')}Gửi qua Zalo, Facebook</button>` : ''}</div>`;
  };
  const keepFile = async (f, box) => {
    tell(box, 'Đã ghép xong. Đang lưu…');
    try {
      await saveFile(f.name, f.blob);
      tell(box, (f.video ? 'Đã lưu video. ' : 'Trình duyệt này chưa ghép được video nên app lưu phần âm thanh. Bạn bấm “Chỉ lưu hình” để có thêm hình. ') + HOW
        + (f.lost.length ? ` Có ${f.lost.length} câu không đọc được bản thu nên chưa có trong bài, bạn thu lại nhé.` : ''));
    } catch (e) { tell(box, why(e)); }
  };

  el.onclick = async e => {
    const b = e.target.closest('[data-hand]'), say = $('#hand-say');
    if (!b || busy) return;
    const act = b.dataset.hand;
    if (act !== 'clear') delete $('[data-hand=clear]').dataset.sure;
    if (act === 'clear') {
      if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Bấm lần nữa để xóa hẳn'; return; }
      const ids = mine().map(c => c.id);
      delete b.dataset.sure; b.textContent = 'Xóa bản thu của bài này';
      try { await clear(ids); clips = clips.filter(c => !ids.includes(c.id)); tell(say, ''); refresh(); } catch { tell(say, 'Chưa xóa được. Bạn thử lại nhé.'); }
      return;
    }
    if (act === 'share') { navigator.share({ files: [new File([file.blob], file.name, { type: file.blob.type })] }).catch(() => {}); return; }
    busy = true; b.disabled = true;
    try {
      if (act === 'image') { try { await image(); tell(say, 'Đã lưu hình. ' + HOW); } catch (x) { tell(say, why(x)); } }
      else {
        if (act === 'video') { tell(say, 'Đang ghép video…'); forget(); file = await build(mine(), whole ? 'ca-bai' : '', say); show(); }
        await keepFile(file, say);
      }
    } catch (x) { console.error(x); tell(say, 'Chưa ghép được bài nộp. Bạn thử lại, hoặc mở bằng Chrome nhé.'); }
    busy = false; b.disabled = false;
  };
  let wait;
  $('#hand-name').oninput = e => { set('name', e.target.value); clearTimeout(wait); wait = setTimeout(refresh, 400); };

  list(key).then(old => { clips = [...old.filter(o => !clips.some(c => c.id === o.id)), ...clips]; draw(); });
  return {
    show(on) { if (whole !== on) { whole = on; forget(); tell($('#hand-say'), ''); } draw(); },
    // Chỗ giữ bản thu của một câu, đưa cho khối ghi âm.
    slot: slot => ({
      add({ blob, words, marks, said }) {
        const c = { id: `${key}/${slot}`, lesson: key, slot, at: Date.now(), text: slot === 'bai' ? said : part.lines[slot].en, type: blob.type, words, marks };
        c.ready = blob.arrayBuffer().then(async bytes => { c.bytes = bytes; const { ready, ...row } = c; clips = [...clips.filter(x => x.id !== c.id), c]; await put(row); await refresh(); });
        return c;
      },
      // Điểm từng âm đến sau. Nếu câu đã được thu lại thì bỏ qua.
      async score(c, info) {
        await c.ready;
        if (!clips.includes(c)) return;
        Object.assign(c, info, { marks: c.marks || info.marks });
        const { ready, ...row } = c;
        await put(row); await refresh();
      },
      async save(c, button) {
        if (busy) return;
        const box = button.nextElementSibling?.matches('.kept') ? button.nextElementSibling : button.insertAdjacentElement('afterend', Object.assign(document.createElement('p'), { className: 'note kept' }));
        busy = true; button.disabled = true;
        try { tell(box, 'Đang ghép video…'); await c.ready; await keepFile(await build([c], slot === 'bai' ? 'ca-bai' : `cau-${slot + 1}`, box), box); }
        catch (x) { console.error(x); tell(box, 'Chưa ghép được. Bạn thử lại, hoặc mở bằng Chrome nhé.'); }
        busy = false; button.disabled = false;
      }
    })
  };
}
