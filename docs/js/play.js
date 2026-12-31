// Bốn trò chơi có hình ảnh và âm thanh. Mỗi trò nhận { box, part, read, end }:
// box là khung chơi, read(line) phát câu trong bản thu, end(đúng, tổng) báo kết quả.
import { esc, icon, shuffle, track } from './ui.js';
import { say } from './voice.js';
import { art, picture, pictured, distinct } from './pics.js';
import { sfx } from './sfx.js';
import { timeIn, timeKey, partOfDay, clockFace } from './clock.js';

const lines = part => {
  const seen = new Set();
  return part.lines.filter(l => { const t = timeIn(l.en); return t && !seen.has(timeKey(t)) && seen.add(timeKey(t)); });
};
const enough = part => distinct(pictured(part.vocab), 4).length === 4;
const eight = p => `${Math.min(8, pictured(p.vocab).length)} câu`;
export const PLAY = {
  pic: { name: 'Nghe, chọn hình', art: 'g-pic', about: 'Nghe một từ, tìm đúng cảnh', size: eight, fits: enough, run: pic },
  pop: { name: 'Bắn bóng bay', art: 'g-pop', about: 'Bấm đúng bóng trước khi bay mất', size: eight, fits: enough, run: pop },
  memory: { name: 'Lật thẻ tìm cặp', art: 'g-memory', about: 'Nhớ vị trí, ghép hình với từ', size: p => `${distinct(pictured(p.vocab), 6).length} cặp thẻ`, fits: enough, run: memory },
  clock: { name: 'Nghe giờ', art: 'g-clock', about: 'Nghe câu, chọn đúng đồng hồ', size: p => `${Math.min(8, lines(p).length)} câu`, fits: part => lines(part).length >= 4, run: clock }
};

const head = (k, n, right) => track(k, n, `<p class="score" aria-label="Đúng ${right} câu">${icon('check')}${right}</p>`);
const wrongOnes = (v, all, n) => distinct([v, ...shuffle(all.filter(x => x !== v))], n + 1).slice(1);
const nextBtn = `<div class="row"><button class="btn" data-next>Tiếp${icon('right')}</button></div>`;

// Đọc to. Máy không có giọng đọc thì hiện chữ để vẫn chơi được.
function speakOr(speak, show) {
  let n = 0;
  return async () => { const me = ++n; if (!await speak() && me === n) show(); };
}

// Khung chung: nghe rồi bấm một trong các hình.
function listenPick({ box, end }, list, { ask, options, speak, isRight, after, spoken }) {
  let k = 0, right = 0;
  const show = () => {
    if (k >= list.length) return end(right, list.length);
    const item = list[k], opts = shuffle(options(item));
    let answered = false;
    box.innerHTML = `${head(k, list.length, right)}<p class="mean">${ask}</p><div class="row"><button class="hear">${icon('sound')}Nghe lại</button><b class="spoken" lang="en"></b></div>
      <div class="pics">${opts.map((o, i) => `<button data-o="${i}" aria-label="${esc(o.label)}">${o.html}</button>`).join('')}</div><div class="told" aria-live="polite"></div>`;
    const reveal = () => { box.querySelector('.spoken').textContent = spoken(item); };
    const mine = box.querySelector('.pics');
    const hear = speakOr(() => speak(item), () => { if (mine.isConnected && !answered) reveal(); });
    box.onclick = e => {
      if (e.target.closest('.hear')) return void hear();
      if (e.target.closest('[data-next]')) { k++; return show(); }
      const b = e.target.closest('[data-o]');
      if (!b || answered) return;
      answered = true;
      const ok = isRight(opts[b.dataset.o], item);
      if (ok) right++;
      sfx(ok ? 'right' : 'wrong');
      b.classList.add(ok ? 'right' : 'wrong');
      mine.children[opts.findIndex(o => isRight(o, item))].classList.add('right');
      reveal();
      box.querySelector('.score').innerHTML = icon('check') + right;
      box.querySelector('.told').innerHTML = `<p>${after(item)}</p>${nextBtn}`;
      box.querySelector('[data-next]').focus({ preventScroll: true });
      box.querySelector('.told').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };
    hear();
  };
  show();
}

function pic(g) {
  const all = pictured(g.part.vocab);
  listenPick(g, shuffle(all).slice(0, 8), {
    ask: 'Nghe từ rồi bấm đúng hình.',
    options: v => [v, ...wrongOnes(v, all, 3)].map((x, i) => ({ v: x, html: picture(x.en), label: `Hình: ${x.vi}` })),
    speak: v => say(v.en), spoken: v => v.en, isRight: (o, v) => o.v === v,
    after: v => `<span class="ipa-line">${esc(v.ipa)}</span> ${esc(v.vi)}`
  });
}

function clock(g) {
  const all = lines(g.part), name = t => `${t.h || 12} giờ${t.m ? ' ' + t.m : ''} ${partOfDay(t)}`;
  listenPick(g, shuffle(all).slice(0, 8), {
    ask: 'Nghe câu rồi bấm đúng đồng hồ.',
    options: l => [l, ...shuffle(all.filter(x => x !== l)).slice(0, 3)].map(x => {
      const t = timeIn(x.en);
      return { l: x, label: name(t), html: `<span class="time ${t.pm && t.h >= 6 ? 'night' : ''}">${clockFace(t)}<small>Buổi ${partOfDay(t)}</small></span>` };
    }),
    speak: l => g.read(l), spoken: l => l.en, isRight: (o, l) => o.l === l,
    after: l => esc(l.vi)
  });
}

function memory({ box, part, end }) {
  const set = distinct(shuffle(pictured(part.vocab)), 6);
  const cards = shuffle(set.flatMap((v, i) => [{ i, v, pic: true }, { i, v }]));
  let open = [], left = set.length, miss = 0, busy = false;
  box.innerHTML = `<div class="row between"><p class="mean">Lật hai thẻ: một hình và một từ cùng nghĩa.</p><p class="score" aria-live="polite">Còn ${left} cặp</p></div>
    <div class="memo">${cards.map((c, k) => `<button data-k="${k}" aria-label="Thẻ ${k + 1}, đang úp"><span class="flip"><span class="back">${art('star')}</span><span class="front">${c.pic ? picture(c.v.en) : `<b lang="en">${esc(c.v.en)}</b>`}</span></span></button>`).join('')}</div>`;
  const grid = box.querySelector('.memo');
  const turn = (b, up) => {
    const c = cards[b.dataset.k];
    b.classList.toggle('up', up);
    b.setAttribute('aria-label', `Thẻ ${+b.dataset.k + 1}, ${up ? (c.pic ? `hình ${c.v.vi}` : c.v.en) : 'đang úp'}`);
  };
  box.onclick = e => {
    const b = e.target.closest('[data-k]');
    if (!b || busy || b.classList.contains('up')) return;
    turn(b, true); open.push(b);
    const c = cards[b.dataset.k];
    if (!c.pic) say(c.v.en);
    if (open.length < 2) return sfx('flip');
    const pair = open; open = [];
    if (cards[pair[0].dataset.k].i === c.i) {
      pair.forEach(x => x.classList.add('right'));
      sfx('right');
      if (c.pic) say(c.v.en);
      box.querySelector('.score').textContent = `Còn ${--left} cặp`;
      // Cho phép vài lần lật dò đường trước khi trừ điểm.
      if (!left) setTimeout(() => grid.isConnected && end(set.length, set.length + Math.max(0, miss - set.length)), 1100);
      return;
    }
    miss++; busy = true; sfx('wrong');
    setTimeout(() => { pair.forEach(x => turn(x, false)); busy = false; }, 1000);
  };
}

function pop({ box, part, end }) {
  const all = pictured(part.vocab), list = shuffle(all).slice(0, 8), TOTAL = list.length;
  let k = 0, right = 0;
  const show = () => {
    if (k >= TOTAL) return end(right, TOTAL);
    const v = list[k], opts = shuffle([v, ...wrongOnes(v, all, 3)]);
    let over = false, clean = true;
    box.innerHTML = `${head(k, TOTAL, right)}<div class="row between"><p class="say" lang="en">${esc(v.en)}</p><button class="hear">${icon('sound')}Nghe</button></div>
      <p class="mean told" aria-live="polite">Bấm quả bóng có hình đúng trước khi nó bay mất.</p>
      <div class="sky">${opts.map((o, i) => `<button class="bal" data-o="${i}" style="--x:${i};--d:${[0, 0.9, 0.4, 1.3][i]}s" aria-label="Bóng có hình ${esc(o.vi)}"><span class="ball">${picture(o.en)}</span></button>`).join('')}</div>`;
    const sky = box.querySelector('.sky');
    const finish = (ok, text) => {
      over = true; sky.classList.add('over');
      if (ok) right++;
      box.querySelector('.score').innerHTML = icon('check') + right;
      box.querySelector('.told').innerHTML = `<b>${text}</b> ${esc(v.vi)}`;
      setTimeout(() => { if (sky.isConnected) { k++; show(); } }, ok ? 1500 : 2400);
    };
    box.onclick = e => {
      if (e.target.closest('.hear')) return void say(v.en);
      const b = e.target.closest('.bal');
      if (!b || over || b.classList.contains('no')) return;
      if (opts[b.dataset.o] === v) { sfx('pop'); b.classList.add('burst'); finish(clean, clean ? 'Trúng rồi!' : 'Đúng quả này!'); }
      else { clean = false; sfx('wrong'); b.classList.add('no'); }
    };
    sky.onanimationend = e => {
      if (over || e.animationName !== 'rise' || opts[e.target.dataset.o] !== v) return;
      sfx('wrong'); finish(false, 'Bóng bay mất rồi.');
    };
    say(v.en);
  };
  show();
}
