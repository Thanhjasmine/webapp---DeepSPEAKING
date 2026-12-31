export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const P = {
  play: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="m7 7 10 10M17 7 7 17"/>', mute: '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z" fill="currentColor"/><path d="m16 10 5 5M21 10l-5 5"/>', redo: '<path d="M5 12a7 7 0 1 0 2.3-5.2L5 9M5 4.5V9h4.5"/>',
  down: '<path d="m6 9 6 6 6-6"/>', right: '<path d="m9 6 6 6-6 6"/>', left: '<path d="m15 6-6 6 6 6"/>',
  sound: '<path d="M4 9.5v5h3.5L12 18V6L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  save: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>', share: '<path d="M12 15V4M7.5 8 12 3.5 16.5 8M5 12v8h14v-8"/>',
  words: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 10h8M8 14h5"/>',
  pen: '<path d="m5 19 1-4L16 5l3 3L9 18z"/>', swap: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
  game: '<rect x="3" y="7" width="18" height="11" rx="5"/><path d="M8 10.5v4M6 12.5h4M15.5 12.5h.01M18 11h.01"/>'
};
export const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const marked = r => r.words.map(w => `<span class="${w.ok ? 'ok' : 'bad'}">${esc(w.text)}</span>`).join(' ');
// Thanh tiến độ của một trò chơi nhiều câu
export const track = (k, n, side = '', label = `Câu ${k + 1}/${n}`) => `<div class="step"><div class="row between"><p class="count">${label}</p>${side}</div><div class="track"><span style="width:${k / n * 100}%"></span></div></div>`;
