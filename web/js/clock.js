// Lấy giờ từ câu tiếng Anh ("... at 7:30 a.m.") và vẽ mặt đồng hồ.
export function timeIn(en) {
  const m = en.match(/\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\b/i);
  return m && { h: +m[1] % 12, m: +(m[2] || 0), pm: m[3].toLowerCase() === 'p' };
}
export const timeKey = t => `${t.h}:${t.m}${t.pm ? 'p' : 'a'}`;
// Buổi trong ngày theo cách nói của người Việt.
export function partOfDay({ h, pm }) {
  if (!pm) return h < 1 ? 'đêm' : 'sáng';
  return h === 0 ? 'trưa' : h < 6 ? 'chiều' : 'tối';
}
export function clockFace(t) {
  const hand = (deg, len, w) => `<line x1="50" y1="50" x2="50" y2="${50 - len}" stroke-width="${w}" transform="rotate(${deg} 50 50)"/>`;
  const nums = [...Array(12)].map((_, i) => {
    const a = (i + 1) * Math.PI / 6;
    return `<text x="${(50 + 35 * Math.sin(a)).toFixed(1)}" y="${(50 - 35 * Math.cos(a)).toFixed(1)}">${i + 1}</text>`;
  }).join('');
  return `<svg class="clockface" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/>${nums}
    <g>${hand(t.h * 30 + t.m / 2, 20, 3.6)}${hand(t.m * 6, 29, 2.2)}</g><circle class="pin" cx="50" cy="50" r="3.5"/></svg>`;
}
