import { esc, icon, shuffle, marked, track } from './ui.js';
import { settings, set, finish, scoreOf, isDone, lessonDone, markLesson } from './store.js';
import { say, sayLine, stop, preload } from './voice.js';
import { abort } from './record.js';
import { compare } from './score.js';
import { speaker } from './speak.js';
import { PLAY } from './play.js';
import { art } from './pics.js';
import { submission } from './submit.js';
import { sfx, soundOn, toggleSound } from './sfx.js';

const ALL = [
  { id: 'bai-hoc', name: 'Cấu trúc', icon: 'words', about: 'Mẫu câu hỏi và trả lời' },
  { id: 'tu-vung', name: 'Từ vựng', icon: 'words', about: 'Lật thẻ, nghe phát âm' },
  { id: 'nghe', name: 'Nghe', icon: 'sound', about: 'Bấm từng câu để nghe' },
  { id: 'chinh-ta', name: 'Chép chính tả', icon: 'pen', about: 'Nghe, gõ lại, kiểm tra' },
  { id: 'noi', name: 'Luyện nói', icon: 'mic', about: 'Ghi âm và chấm điểm' },
  { id: 'dich', name: 'Dịch phản xạ', icon: 'swap', about: 'Thấy tiếng Việt, nói tiếng Anh' },
  { id: 'game', name: 'Game ôn bài', icon: 'game', about: 'Nghe, nhìn hình, lật thẻ, bắn bóng' }
];

export const stepsOf = L => L.lesson ? ALL : ALL.slice(1);
const mock = (L, k) => L.mock?.includes(k) ? ' <span class="tag mock">Dữ liệu giả lập</span>' : '';

let timer, media;
const read = l => sayLine(media, l, second(l));
export function leave() { clearInterval(timer); stop(); abort(); }

export function lesson(root, topic, data, pn, ln, step) {
  leave();
  const { title: group, kind, lessons } = data.parts[pn - 1], L = lessons.find(l => l.id === `${pn}-${ln}`);
  const part = { ...L, kind, roles: { A: 'A', B: 'B' } }, STEPS = stepsOf(L), key = `${topic.n}-${L.id}`;
  media = L.media; preload(media);
  const at = STEPS.findIndex(s => s.id === step);
  const id = s => `${key}-${s}`, link = s => `#bai-${key}-${s}`;
  const done = score => { finish(id(step), score); root.querySelector(`.tabs a[aria-current]`)?.classList.add('did'); };
  const next = STEPS[at + 1];
  root.innerHTML = `
  <header class="lesson-head"><div class="wrap">
    <a class="back" href="#lo-trinh">${icon('left')}Lộ trình</a>
    <p>Chủ đề ${topic.n}, ${esc(group.toLowerCase())}, bài ${ln}: ${esc(L.vi)}</p><h1>${esc(part.title)}</h1>
    <nav class="tabs" aria-label="Các bước trong bài">${STEPS.map(s =>
      `<a href="${link(s.id)}" class="${isDone(id(s.id)) ? 'did' : ''}" ${s.id === step ? 'aria-current="page"' : ''}>${icon(s.icon)}${s.name}</a>`).join('')}</nav>
  </div></header>
  <div class="wrap lesson"><section id="act"></section>
    <div class="foot">${next ? `<a class="btn" href="${link(next.id)}">Tiếp: ${next.name}${icon('right')}</a>`
      : step === 'game' ? `<a class="btn" href="${link('ket-qua')}">Xem kết quả${icon('right')}</a>` : ''}</div></div>`;
  root.querySelector('.tabs [aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  const act = root.querySelector('#act');
  ({ 'bai-hoc': grammar, 'tu-vung': vocab, nghe: listen, 'chinh-ta': dictation, noi: speak, dich: reflex, game: games, 'ket-qua': result })[step](act, part, done, { key, L, data, STEPS, topic, id, link });
}

/* Cấu trúc câu */
function grammar(el, part, done) {
  const cap = t => { const x = t.split(' – ')[0].toLowerCase(); return x[0].toUpperCase() + x.slice(1); };
  el.innerHTML = part.lesson.map(b => b.type === 'pattern' ? `<div class="panel pat"><h2>${esc(cap(b.title).replace('yes / no question', 'Yes / No').replace('(a hay b)', '(A hay B)'))}</h2><p class="say" lang="en">${esc(b.text)}</p>
      <p><b lang="en">${esc(b.ex.split(' – ')[0])}</b><br><span class="mean">${esc(b.ex.split(' – ')[1] || '')}</span></p><button class="round" data-x="${esc(b.ex.split(' – ')[0])}" aria-label="Nghe ví dụ">${icon('sound')}</button></div>`
    : b.type === 'table' ? `<div class="panel"><h2>${esc(cap(b.title))}</h2><ul class="rows">${b.rows.slice(1).map(r => `<li><b lang="en">${esc(r[0])}</b><span>${r.slice(1).map(esc).join('<br>')}</span></li>`).join('')}</ul></div>`
    : `<div class="panel note-box"><h2>Lưu ý nhanh</h2><ul class="tips">${b.items.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`).join('');
  el.onclick = e => { const b = e.target.closest('[data-x]'); if (b) { const l = part.lines.find(l => l.en === b.dataset.x); l ? read(l) : say(b.dataset.x); } };
  done(100);
}

/* Từ vựng */
function vocab(el, part, done) {
  const seen = new Set();
  el.innerHTML = `<h2>${part.vocab.length} từ và cụm từ</h2><p class="hint">Bấm thẻ để xem nghĩa. Lật hết thẻ là xong bước này. Bạn chọn được giọng Mỹ hoặc giọng Anh.</p>${accents()}
  <div class="cards">${part.vocab.map((v, i) => `<div class="card" data-i="${i}"><button class="face" aria-expanded="false">
    <b lang="en">${esc(v.en)}</b><i>${esc(v.ipa)}</i><span class="more" hidden><strong>${esc(v.vi)}</strong>${v.ex ? `<span lang="en">${esc(v.ex)}</span><small>${esc(v.exVi)}</small>` : ''}</span></button>
    <button class="round" aria-label="Nghe ${esc(v.en)}">${icon('sound')}</button></div>`).join('')}</div>`;
  el.onclick = e => {
    if (barClick(e, el)) return;
    const c = e.target.closest('.card');
    if (!c) return;
    const v = part.vocab[c.dataset.i];
    if (e.target.closest('.round')) return void say(v.en);
    const f = e.target.closest('.face');
    if (!f) return;
    const open = f.getAttribute('aria-expanded') !== 'true';
    f.setAttribute('aria-expanded', open); f.querySelector('.more').hidden = !open; c.classList.toggle('open', open);
    if (open) { const l = part.lines.find(l => l.en === v.ex); l ? read(l) : say(v.en); seen.add(c.dataset.i); if (seen.size === part.vocab.length) done(100); }
  };
}

/* Thanh cài đặt nghe */
const RATES = [0.7, 0.85, 1];
const accents = () => `<div class="bar"><div class="seg" role="group" aria-label="Giọng đọc">${[['en-US', 'Giọng Mỹ'], ['en-GB', 'Giọng Anh']].map(([v, n]) =>
  `<button data-set="accent" data-v="${v}" aria-pressed="${settings.accent === v}">${n}</button>`).join('')}</div></div>`;
function bar(toggles = true) {
  return `<div class="bar"><div class="seg" role="group" aria-label="Tốc độ">${RATES.map(r => `<button data-set="rate" data-v="${r}" aria-pressed="${settings.rate === r}">${String(r).replace('.', ',')}x</button>`).join('')}</div>
  ${toggles ? `<label class="sw"><input type="checkbox" id="sw-vi" data-t="vi" ${settings.vi ? 'checked' : ''}><span></span>Nghĩa</label>
  <label class="sw"><input type="checkbox" id="sw-ipa" data-t="ipa" ${settings.ipa ? 'checked' : ''}><span></span>Phiên âm</label>` : ''}</div>`;
}
function barClick(e, el) {
  const b = e.target.closest('[data-set]');
  if (!b) return false;
  set(b.dataset.set, b.dataset.set === 'rate' ? +b.dataset.v : b.dataset.v);
  if (b.dataset.set === 'accent') preload(media);
  el.querySelectorAll(`[data-set=${b.dataset.set}]`).forEach(x => x.setAttribute('aria-pressed', x === b));
  return true;
}
const second = l => l.who === 'B';
// Câu không có bản thu thật thì đọc bằng audio tạo sẵn, nên người học chọn được giọng.
const voices = part => part.lines.every(l => l.t) ? '' : accents();

/* Nghe */
function listen(el, part, done) {
  const answers = {};
  let playing = 0;
  el.innerHTML = `${voices(part)}${bar()}<div class="row"><button class="btn" id="all">${icon('play')}Nghe cả bài</button>${media && part.video !== false ? `<button class="ghost" id="film">Xem video</button>` : ''}</div><div id="video"></div>
  <ol class="lines ${settings.vi ? 'vi' : ''} ${settings.ipa ? 'ipa' : ''}">${part.lines.map((l, i) => `<li><button data-i="${i}" class="${second(l) ? 'b' : ''}">${icon('play')}<span>
    ${l.who ? `<em>${esc(part.roles[l.who])}</em>` : ''}<b lang="en">${esc(l.en)}</b><i>${esc(l.ipa)}</i><small>${esc(l.vi)}</small></span></button></li>`).join('')}</ol>
  <h2>Bạn nghe được gì?${mock(part, 'questions')}</h2><div class="quiz">${part.questions.map((q, i) => `<fieldset data-q="${i}"><legend>${esc(q.q)}</legend>${q.options.map((o, j) =>
    `<button data-o="${j}">${esc(o)}</button>`).join('')}</fieldset>`).join('')}</div>`;
  const all = el.querySelector('#all'), rows = [...el.querySelectorAll('.lines button')];
  const label = on => all.innerHTML = on ? `${icon('stop')}Dừng` : `${icon('play')}Nghe cả bài`;
  const light = i => rows.forEach((r, k) => r.classList.toggle('on', k === i));
  el.onchange = e => { const t = e.target.dataset.t; if (t) { set(t, e.target.checked); el.querySelector('.lines').classList.toggle(t, e.target.checked); } };
  el.onclick = async e => {
    if (barClick(e, el)) return;
    const o = e.target.closest('[data-o]');
    if (o) {
      const f = o.closest('fieldset'), q = part.questions[f.dataset.q];
      if (f.dataset.q in answers) return;
      answers[f.dataset.q] = +o.dataset.o === q.a;
      o.classList.add(+o.dataset.o === q.a ? 'right' : 'wrong');
      f.querySelector(`[data-o="${q.a}"]`).classList.add('right');
      const n = Object.keys(answers).length;
      if (n === part.questions.length) done(Math.round(100 * Object.values(answers).filter(Boolean).length / n));
      return;
    }
    if (e.target.closest('#film')) {
      playing = 0; stop(); label(false); light(-1);
      const v = el.querySelector('#video'); v.innerHTML = v.innerHTML ? '' : `<video src="media/${media}.mp4" controls playsinline autoplay></video>`; return;
    }
    if (e.target.closest('#all')) {
      el.querySelector('#video').innerHTML = '';
      if (playing) { playing = 0; stop(); label(false); light(-1); return; }
      const me = playing = Date.now(); label(true);
      for (let i = 0; i < part.lines.length; i++) {
        light(i); rows[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        if (!await read(part.lines[i]) || playing !== me) break;
      }
      if (playing === me) { playing = 0; label(false); light(-1); }
      return;
    }
    const b = e.target.closest('.lines button');
    if (!b) return;
    playing = 0; label(false); light(+b.dataset.i);
    const l = part.lines[b.dataset.i];
    if (await read(l)) light(-1);
  };
}

/* Chép chính tả */
function dictation(el, part, done) {
  let i = 0; const scores = {};
  const draw = () => {
    const l = part.lines[i];
    el.innerHTML = `${voices(part)}${bar(false)}<div class="panel"><p class="count">Câu ${i + 1}/${part.lines.length}</p>
    <button class="hear">${icon('sound')}Nghe câu này</button>
    <form><label for="typed">Gõ lại câu bạn nghe được</label><textarea id="typed" rows="2" lang="en" autocapitalize="sentences" autocomplete="off" spellcheck="false"></textarea>
    <div class="row"><button class="btn">Kiểm tra</button><button type="button" class="ghost" id="show">Xem đáp án</button></div></form><div class="out" aria-live="polite"></div>
    <div class="row between"><button class="ghost" id="prev" ${i ? '' : 'disabled'}>${icon('left')}Câu trước</button><button class="ghost" id="next" ${i < part.lines.length - 1 ? '' : 'disabled'}>Câu sau${icon('right')}</button></div></div>`;
    const out = el.querySelector('.out'), box = el.querySelector('#typed');
    const note = s => { scores[i] ??= s; if (Object.keys(scores).length === part.lines.length) done(Math.round(Object.values(scores).reduce((a, b) => a + b) / part.lines.length)); };
    const answer = `<p>Đáp án: <b lang="en">${esc(l.en)}</b><br><small>${esc(l.vi)}</small></p>`;
    el.querySelector('form').onsubmit = e => {
      e.preventDefault();
      if (!box.value.trim()) { out.innerHTML = '<p class="note">Bạn gõ câu nghe được trước nhé.</p>'; box.focus(); return; }
      const r = compare(l.en, box.value); scores[i] = Math.max(scores[i] || 0, r.score); note(r.score);
      out.innerHTML = r.score === 100 ? `<p class="big">Đúng hết!</p><p><small>${esc(l.vi)}</small></p>`
        : `<p class="big">${r.score}<small>/100</small></p><p class="line">${marked(r)}</p>${r.extra.length ? `<p>Từ thừa hoặc sai: <s>${esc(r.extra.join(', '))}</s></p>` : ''}${answer}`;
    };
    el.querySelector('#show').onclick = () => { note(0); out.innerHTML = answer; };
  };
  draw();
  el.onclick = e => {
    if (barClick(e, el)) return;
    if (e.target.closest('.hear')) read(part.lines[i]);
    else if (e.target.closest('#prev')) { i--; draw(); }
    else if (e.target.closest('#next')) { i++; draw(); read(part.lines[i]); }
  };
}

/* Luyện nói */
function speak(outer, part, done, { key, topic, L, data }) {
  outer.innerHTML = '<div></div><section class="panel hand" id="nop-bai"></section>';
  const el = outer.firstElementChild, hand = submission(outer.lastElementChild, { key, topic, part, group: data.parts[L.id[0] - 1].title });
  const talk = part.kind === 'talk', names = talk ? ['Từng câu', 'Nói cả bài'] : part.lines.some(l => l.who) ? ['Từng câu', 'Đóng vai'] : [];
  let mode = 0, i = 0, role = 'B';
  const mine = {};
  const got = s => { mine[i] = Math.max(mine[i] || 0, s); if (Object.keys(mine).length === part.lines.length) done(Math.round(Object.values(mine).reduce((a, b) => a + b) / part.lines.length)); };
  const top = () => (names.length ? `<div class="seg wide" role="group" aria-label="Cách luyện">${names.map((n, k) => `<button data-mode="${k}" aria-pressed="${mode === k}">${n}</button>`).join('')}</div>` : '') + voices(part);
  const draw = () => {
    abort();
    hand.show(mode === 1 && talk);
    if (mode === 1) return talk ? free() : play();
    const l = part.lines[i];
    el.innerHTML = `${top()}<div class="panel"><p class="count">Câu ${i + 1}/${part.lines.length}</p>
    <p class="say" lang="en">${esc(l.en)}</p><p class="ipa-line">${esc(l.ipa)}</p><p class="mean">${esc(l.vi)}</p>
    <button class="hear">${icon('sound')}Nghe câu mẫu</button><div id="sp"></div>
    <div class="row between"><button class="ghost" id="prev" ${i ? '' : 'disabled'}>${icon('left')}Câu trước</button><button class="ghost" id="next" ${i < part.lines.length - 1 ? '' : 'disabled'}>Câu sau${icon('right')}</button></div></div>`;
    speaker(el.querySelector('#sp'), { target: l.en, ipa: l.ipa, onScore: got, keep: hand.slot(i) });
  };
  // Nói cả bài theo gợi ý
  const free = () => {
    el.innerHTML = `${top()}<div class="panel"><p class="say">${esc(part.vi)}</p><p class="mean">Nói theo gợi ý, dùng câu của riêng bạn. Không cần đúng từng chữ như bài mẫu.${mock(part, 'outline')}</p>
    <ul class="tips">${part.outline.map(o => `<li>${esc(o)}</li>`).join('')}</ul><p>Cụm từ nên dùng: <b lang="en">${part.vocab.map(v => esc(v.en)).join(', ')}</b></p><div id="sp"></div></div>`;
    speaker(el.querySelector('#sp'), { long: true, free: true, target: '', topic: part.title, onScore: s => done(s), keep: hand.slot('bai') });
  };
  // Đóng vai: app đọc vai kia, người học nói vai của mình
  let turn = -1;
  const play = () => {
    el.innerHTML = `${top()}<div class="panel"><p class="mean">Bạn đóng vai nào?</p><div class="seg" role="group">${Object.entries(part.roles).map(([k, n]) =>
      `<button data-role="${k}" aria-pressed="${role === k}">${esc(n)}</button>`).join('')}</div>
      <div class="chat"></div><div id="sp"></div><div class="row" id="go"></div></div>`;
    const chat = el.querySelector('.chat'), go = el.querySelector('#go'), sp = el.querySelector('#sp');
    const step = async n => {
      const run = turn = n;
      sp.innerHTML = ''; go.innerHTML = '';
      const l = part.lines[n];
      if (!l) { go.innerHTML = `<p class="big">Xong hội thoại!</p><button class="ghost" id="start">Luyện lại</button>`; return; }
      const me = l.who === role;
      chat.insertAdjacentHTML('beforeend', `<p class="${me ? 'me' : ''}"><em>${esc(part.roles[l.who])}</em>${me ? `<span class="q">${esc(l.vi)}</span><b hidden lang="en">${esc(l.en)}</b>` : `<b lang="en">${esc(l.en)}</b>`}</p>`);
      const last = chat.lastElementChild; last.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      if (!me) { await read(l); if (turn === run && el.isConnected && chat.isConnected) step(n + 1); return; }
      speaker(sp, { target: l.en, ipa: l.ipa, keep: hand.slot(n), onScore: () => { last.querySelector('b').hidden = false; } });
      go.innerHTML = `<button class="ghost" id="peek">Xem câu mẫu</button><button class="btn" id="on">Câu tiếp${icon('right')}</button>`;
      go.querySelector('#peek').onclick = () => { last.querySelector('b').hidden = false; read(l); };
      go.querySelector('#on').onclick = () => { abort(); last.querySelector('b').hidden = false; step(n + 1); };
    };
    go.innerHTML = `<button class="btn" id="start">${icon('play')}Bắt đầu</button>`;
    go.onclick = e => { if (e.target.closest('#start')) { chat.innerHTML = ''; step(0); } };
  };
  draw();
  el.onclick = e => {
    if (barClick(e, el)) return;
    const m = e.target.closest('[data-mode]'), r = e.target.closest('[data-role]');
    if (m) { mode = +m.dataset.mode; turn = -1; stop(); draw(); }
    else if (r) { role = r.dataset.role; turn = -1; stop(); draw(); }
    else if (e.target.closest('.hear')) { abort(); read(part.lines[i]); }
    else if (e.target.closest('#prev')) { i--; draw(); }
    else if (e.target.closest('#next')) { i++; draw(); }
  };
}

/* Dịch phản xạ */
function reflex(el, part, done) {
  const items = part.kind === 'talk' ? part.lines : shuffle(part.lines).slice(0, 10);
  let list = [], i = 0, secs = 8, scores = [];
  const start = () => { list = shuffle(items); i = 0; scores = []; ask(); };
  const intro = () => {
    el.innerHTML = `<div class="panel center"><p class="say">Thấy tiếng Việt, nói ngay tiếng Anh</p><p class="mean">${items.length} câu. Bạn cố nói xong trước khi hết giờ.</p>
    <div class="seg" role="group" aria-label="Thời gian mỗi câu">${[5, 8, 12].map(s => `<button data-s="${s}" aria-pressed="${s === secs}">${s} giây</button>`).join('')}</div>
    <div class="row mid"><button class="btn" id="start">${icon('play')}Bắt đầu</button></div></div>`;
  };
  const ask = () => {
    clearInterval(timer); abort(); stop();
    if (i >= list.length) {
      const s = Math.round(scores.reduce((a, b) => a + b, 0) / list.length); done(s);
      el.innerHTML = `<div class="panel center"><p class="big">${s}<small>/100</small></p><p class="mean">Bạn đã làm xong ${list.length} câu.</p><div class="row mid"><button class="ghost" id="start">Làm lại</button></div></div>`;
      return;
    }
    const l = list[i];
    el.innerHTML = `<div class="panel"><p class="count">Câu ${i + 1}/${list.length}</p><p class="say">${esc(l.vi)}</p><div class="clock" style="--s:${secs}s"><span></span></div>
    <div id="sp"></div><div class="answer" hidden><p class="say" lang="en">${esc(l.en)}</p><p class="ipa-line">${esc(l.ipa)}</p><button class="hear">${icon('sound')}Nghe đáp án</button>
    <div class="row" id="self"><button class="ghost" data-r="100">Mình nói đúng</button><button class="ghost" data-r="0">Mình chưa nói được</button></div></div>
    <div class="row between"><button class="ghost" id="reveal">Xem đáp án</button><button class="btn" id="on">Câu tiếp${icon('right')}</button></div></div>`;
    const reveal = () => { clearInterval(timer); el.querySelector('.clock')?.classList.add('off'); const a = el.querySelector('.answer'); if (a) a.hidden = false; };
    speaker(el.querySelector('#sp'), { target: l.en, ipa: l.ipa, onStart: () => { clearInterval(timer); el.querySelector('.clock').classList.add('off'); }, onScore: s => { scores[i] = s; reveal(); el.querySelector('#self').hidden = true; } });
    timer = setInterval(reveal, secs * 1000);
    el.querySelector('#reveal').onclick = reveal;
  };
  intro();
  el.onclick = e => {
    const s = e.target.closest('[data-s]'), r = e.target.closest('[data-r]');
    if (s) { secs = +s.dataset.s; intro(); }
    else if (r) { scores[i] = +r.dataset.r; i++; ask(); }
    else if (e.target.closest('#start')) start();
    else if (e.target.closest('.hear')) read(list[i]);
    else if (e.target.closest('#on')) { scores[i] ??= 0; i++; ask(); }
  };
}

/* Game */
const CLASSIC = {
  match: { name: 'Ghép từ với nghĩa', art: 'g-match', about: 'Nối từ tiếng Anh với nghĩa tiếng Việt', size: p => `${Math.min(6, p.vocab.length)} cặp từ` },
  listen: { name: 'Nghe rồi chọn câu', art: 'g-listen', about: 'Nghe một câu, chọn câu vừa nghe', size: p => `${Math.min(5, p.lines.length)} câu` },
  order: { name: 'Xếp từ thành câu', art: 'g-order', about: 'Đặt từng từ vào đúng vị trí', size: p => `${Math.min(4, p.lines.length)} câu` },
  fill: { name: 'Điền từ còn thiếu', art: 'g-fill', about: 'Chọn từ hợp với chỗ trống', size: p => `${p.fill.length} câu` }
};
const starsOf = s => s >= 90 ? 3 : s >= 60 ? 2 : s > 0 ? 1 : 0;
const stars = s => `<span class="stars" role="img" aria-label="${starsOf(s)} trên 3 sao">${[1, 2, 3].map(n => art('star', n <= starsOf(s) ? 'art' : 'art off')).join('')}</span>`;
function games(el, part, done, { id }) {
  const fresh = Object.keys(PLAY).filter(g => PLAY[g].fits(part)), all = [...fresh, ...part.games];
  const info = g => PLAY[g] || CLASSIC[g], gid = g => id(`game-${g}`), need = Math.min(3, all.length);
  let which = null;
  const box = () => el.querySelector('#play');
  const played = () => all.filter(g => isDone(gid(g)));
  // Chơi đủ ba trò là xong bước này. Điểm là trung bình các trò đã chơi.
  const over = s => { finish(gid(which), s); const p = played(); if (p.length >= need) done(Math.round(p.reduce((a, g) => a + scoreOf(gid(g)), 0) / p.length)); };
  const end = (right, total) => {
    const s = Math.round(100 * right / total), left = need - (over(s), played().length);
    sfx('win');
    box().innerHTML = `<div class="end center">${s >= 60 ? [...Array(24)].map((_, i) => `<i class="bit" style="--l:${(i * 41) % 100}%;--w:${(i % 8) / 10}s;--c:${['#ffd987', '#b5e8e4', '#f59c92', '#cfe5f7'][i % 4]}"></i>`).join('') : ''}
      ${stars(s)}<p class="big">${s}<small>/100</small></p><p class="mean">${s >= 90 ? 'Tuyệt vời!' : s >= 60 ? 'Giỏi lắm!' : 'Chơi lại để nhớ lâu hơn nhé.'}${left > 0 ? ` Chơi thêm ${left} trò nữa là xong bước này.` : ''}</p>
      <div class="row mid"><button class="ghost" id="again">Chơi lại</button><button class="btn" id="menu">Chọn trò khác</button></div></div>`;
    box().onclick = null;
  };
  const mute = () => `<button class="tool" id="mute" aria-pressed="${soundOn()}" aria-label="Âm thanh trò chơi">${icon(soundOn() ? 'sound' : 'mute')}<span>${soundOn() ? 'Âm thanh bật' : 'Âm thanh tắt'}</span></button>`;
  const menu = () => {
    stop(); which = null;
    const card = g => `<button data-g="${g}" class="game"><span class="stage">${art(info(g).art)}</span><span class="info"><b>${info(g).name}</b><span>${info(g).about}</span>
      <small>${info(g).size(part)}${isDone(gid(g)) ? `<em>${stars(scoreOf(gid(g)))}${scoreOf(gid(g))}</em>` : `<em>Chơi${icon('right')}</em>`}</small></span></button>`;
    const group = (name, list) => list.length ? `<h3>${name}</h3><div class="menu">${list.map(card).join('')}</div>` : '';
    const n = Math.min(need, played().length);
    el.innerHTML = `<div class="row between"><h2>Chọn trò chơi</h2>${mute()}</div>
      <div class="goal"><p>${n < need ? `Chơi ${need} trò bất kỳ để xong bước này` : 'Bạn đã xong bước này, chơi thêm để tăng điểm'}</p><b>${n}/${need}</b><div class="track"><span style="width:${n / need * 100}%"></span></div></div>
      ${group('Nghe và nhìn', fresh)}${group('Từ và câu', part.games)}`;
  };
  const draw = () => {
    stop();
    el.innerHTML = `<div class="game-top"><button class="tool" id="menu" aria-label="Chọn trò khác">${icon('left')}</button><h2>${info(which).name}</h2>${mute()}</div><div class="panel" id="play"></div>`;
    if (PLAY[which]) PLAY[which].run({ box: box(), part, read, end });
    else ({ match, listen: hear, order, fill })[which]();
    el.scrollIntoView({ block: 'start' });
  };
  function match() {
    const set6 = shuffle(part.vocab).slice(0, 6); let a = null, left, miss = 0;
    const total = set6.length; left = total;
    const cell = (attr, k, text, lang = '') => `<button data-${attr}="${k}" ${lang}><span>${esc(text)}</span>${icon('check')}</button>`;
    box().innerHTML = `<div class="at"></div><p class="mean">Bấm một từ, rồi bấm nghĩa của nó.</p><div class="pair"><div><h4>Tiếng Anh</h4>${set6.map((v, k) => cell('e', k, v.en, 'lang="en"')).join('')}</div><div><h4>Nghĩa</h4>${shuffle(set6.map((v, k) => [v, k])).map(([v, k]) => cell('m', k, v.vi)).join('')}</div></div>`;
    const count = () => { box().querySelector('.at').innerHTML = track(total - left, total, '', `Đã ghép ${total - left}/${total}`); };
    count();
    box().onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      if ('e' in b.dataset) { a?.classList.remove('pick'); a = b; b.classList.add('pick'); say(b.textContent); return; }
      if (!a) return;
      if (a.dataset.e === b.dataset.m) { for (const x of [a, b]) { x.disabled = true; x.className = 'matched'; } a = null; left--; count(); sfx('right'); if (!left) setTimeout(() => b.isConnected && end(total, total + miss), 700); }
      else { miss++; sfx('wrong'); b.classList.add('wrong'); setTimeout(() => b.classList.remove('wrong'), 450); }
    };
  }
  // Khung chung cho trò chơi nhiều câu
  function rounds(list, show) {
    let k = 0, right = 0;
    const next = () => {
      if (k >= list.length) return end(right, list.length);
      show(list[k], track(k, list.length, `<p class="score" aria-label="Đúng ${right} câu">${icon('check')}${right}</p>`), (ok, note = '') => {
        if (ok) right++;
        k++;
        box().insertAdjacentHTML('beforeend', `<div class="verdict ${ok ? 'good' : 'oops'}" role="status">${icon(ok ? 'check' : 'x')}<div><b>${ok ? 'Chính xác' : 'Chưa đúng'}</b>${note}</div><button class="btn" id="on">${k < list.length ? 'Câu tiếp' : 'Xem điểm'}${icon('right')}</button></div>`);
        box().querySelector('.verdict').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    };
    box().addEventListener('click', e => { if (e.target.closest('#on')) next(); });
    next();
  }
  function choices(html, options, answer, cb) {
    box().innerHTML = `${html}<div class="opts">${options.map((o, i) => `<button data-c="${esc(o)}" lang="en"><i>${'ABCD'[i]}</i>${esc(o)}</button>`).join('')}</div>`;
    const o = box().querySelector('.opts');
    o.onclick = e => {
      const b = e.target.closest('button');
      if (!b || o.dataset.done) return;
      o.dataset.done = 1; const ok = b.dataset.c === answer;
      sfx(ok ? 'right' : 'wrong');
      b.classList.add(ok ? 'right' : 'wrong');
      [...o.children].find(x => x.dataset.c === answer).classList.add('right');
      cb(ok);
    };
  }
  function hear() {
    rounds(shuffle(part.lines).slice(0, 5), (l, head, cb) => {
      choices(`${head}<button class="listen"><span>${icon('play')}</span><i aria-hidden="true">${[10, 18, 28, 16, 34, 24, 38, 20, 30, 14, 24, 12].map(h => `<u style="height:${h}px"></u>`).join('')}</i><b>Nghe câu</b></button>`,
        shuffle([l, ...shuffle(part.lines.filter(x => x !== l)).slice(0, 2)]).map(x => x.en), l.en, ok => cb(ok, `<p>${esc(l.vi)}</p>`));
      const b = box().querySelector('.listen'), play = async () => { b.classList.add('on'); await read(l); b.classList.remove('on'); };
      b.onclick = play; play();
    });
  }
  function fill() {
    rounds(part.fill, (f, head, cb) => {
      const l = part.lines[f.line];
      choices(`${head}<div class="ask"><p class="say" lang="en">${esc(l.en).replace(new RegExp(`\\b${f.gap}\\b`), '<u>&emsp;&emsp;&emsp;</u>')}</p><p class="mean">${esc(l.vi)}</p></div>`, shuffle(f.options), f.gap,
        ok => { const u = box().querySelector('.ask u'); u.textContent = f.gap; u.className = 'filled'; read(l); cb(ok, ok ? '' : `<p>Từ đúng: <span lang="en">${esc(f.gap)}</span></p>`); });
    });
  }
  function order() {
    rounds(shuffle(part.lines).slice(0, 4), (l, head, cb) => {
      // Bỏ dấu cuối câu, nhưng giữ nguyên "a.m." và "p.m."
      const words = l.en.replace(/[!?]$|(?<![ap]\.m)\.$/, '').split(' '), chips = shuffle(words.map((w, n) => [w, n])), put = [];
      const show = (state = '') => {
        box().querySelector('.built').innerHTML = put.map((c, n) => `<button data-back="${n}" class="${state}" lang="en" aria-label="Bỏ từ ${esc(chips[c][0])}">${esc(chips[c][0])}</button>`).join('') || '<span>Bấm các từ bên dưới theo đúng thứ tự</span>';
        box().querySelectorAll('[data-chip]').forEach(b => b.disabled = put.includes(+b.dataset.chip));
        box().querySelector('#reset').hidden = !put.length || !!state;
      };
      box().innerHTML = `${head}<div class="ask"><p class="say">${esc(l.vi)}</p></div><div class="built"></div><div class="chips">${chips.map(([w], n) => `<button data-chip="${n}" lang="en">${esc(w)}</button>`).join('')}</div><button class="tool" id="reset">${icon('redo')}<span>Xếp lại</span></button>`;
      box().querySelector('#reset').onclick = () => { put.length = 0; show(); };
      show();
      let over = false;
      const tap = e => {
        const c = e.target.closest('[data-chip]'), b = e.target.closest('[data-back]');
        if (over) return;
        if (c) put.push(+c.dataset.chip); else if (b) put.splice(+b.dataset.back, 1); else return;
        show();
        if (put.length === words.length) {
          over = true; const ok = put.map(c => chips[c][0]).join(' ') === words.join(' ');
          show(ok ? 'right' : 'wrong');
          sfx(ok ? 'right' : 'wrong');
          box().querySelector('.chips').hidden = true;
          read(l); cb(ok, ok ? '' : `<p lang="en">${esc(l.en)}</p>`);
        }
      };
      box().querySelector('.built').onclick = tap; box().querySelector('.chips').onclick = tap;
    });
  }
  el.onclick = e => {
    const g = e.target.closest('[data-g]');
    if (g) { which = g.dataset.g; sfx('flip'); draw(); }
    else if (e.target.closest('#menu')) menu();
    else if (e.target.closest('#again')) draw();
    else if (e.target.closest('#mute')) { toggleSound(); sfx('right'); el.querySelector('#mute').outerHTML = mute(); }
  };
  menu();
}

/* Kết quả */
function result(el, part, _done, { key, L, data, STEPS, topic, id, link }) {
  const flat = data.parts.flatMap(p => p.lessons), nx = flat[flat.indexOf(L) + 1];
  const after = nx ? `#bai-${topic.n}-${nx.id}-${stepsOf(nx)[0].id}` : '#lo-trinh';
  const did = STEPS.filter(s => isDone(id(s.id))), avg = did.length ? Math.round(did.reduce((a, s) => a + scoreOf(id(s.id)), 0) / did.length) : 0;
  const draw = () => {
    const ok = lessonDone(key);
    el.innerHTML = `<div class="panel"><p class="say">${did.length === STEPS.length ? `Bạn đã làm đủ ${STEPS.length} bước!` : `Bạn đã làm ${did.length}/${STEPS.length} bước`}</p>
    ${did.length ? `<p class="big">${avg}<small>/100 trung bình</small></p>` : '<p class="mean">Bắt đầu từ bước đầu tiên nhé.</p>'}
    <ul class="sum">${STEPS.map(s => `<li><a href="${link(s.id)}">${icon(s.icon)}<span>${s.name}</span><b>${isDone(id(s.id)) ? scoreOf(id(s.id)) : 'Chưa làm'}</b></a></li>`).join('')}</ul>
    <div class="row"><button class="${ok ? 'ghost' : 'btn'}" id="mark">${icon('check')}${ok ? 'Đã học xong, bấm để bỏ đánh dấu' : 'Đánh dấu đã học xong'}</button>
<a class="${ok ? 'btn' : 'ghost'}" href="${after}">${after === '#lo-trinh' ? 'Về lộ trình' : 'Sang bài tiếp'}${icon('right')}</a></div></div>`;
    el.querySelector('#mark').onclick = () => { markLesson(key, !ok); draw(); };
  };
  draw();
}
