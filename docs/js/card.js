// Hình của bài nộp: tấm bìa (bài nào, nói được câu nào, điểm) và một tấm cho mỗi câu đã nói.
import { W, H } from './video.js';
import { art, drawing, pictured, distinct } from './pics.js';

const NAVY = '#0a2a52', INK = '#10233f', SOFT = '#52637b', CREAM = '#fbf6ec', LINE = '#e4d9c3', GOOD = '#0a7672', WEAK = '#9a5b00', BAD = '#b3303c';
const TINT = ['#fff1d9', '#e4f5f3'], M = 64;
const font = (size, weight = 400) => `${weight} ${size}px Roboto, system-ui, sans-serif`;

// Kết luận cho một câu, lấy theo điểm thấp hơn giữa điểm từ và điểm âm.
export function verdict(c) {
  if (c.off) return ['Khác câu mẫu', BAD];
  const s = [c.words, c.sound].filter(x => x != null);
  if (!s.length) return ['Chưa chấm', SOFT];
  const low = Math.min(...s);
  if (low >= 85 && c.marks?.some(m => !m.ok)) return ['Gần đúng', WEAK];
  return low >= 85 ? ['Đúng', GOOD] : low >= 60 ? ['Gần đúng', WEAK] : ['Cần luyện lại', BAD];
}
const mean = a => a.length ? Math.round(a.reduce((x, y) => x + y) / a.length) : null;
const average = clips => ['words', 'sound'].map(k => mean(clips.map(c => c[k]).filter(x => x != null)));
const points = (w, s) => [w != null && `Từ ${w}`, s != null && `Âm ${s}`].filter(Boolean).join('  ·  ');

export const fonts = () => Promise.all([400, 500, 700, 900].map(w => document.fonts.load(font(40, w), 'Bài nộp ế ơ ữ'))).catch(() => {});
const picture = name => new Promise(done => {
  const i = new Image(), svg = art(name).replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"');
  i.onload = () => done(i); i.onerror = () => done(null);
  i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
});

const text = (g, s, x, y, f, color, max = W - x - M) => {
  g.font = f; g.fillStyle = color;
  if (g.measureText(s).width > max) { while (s && g.measureText(s + '…').width > max) s = s.slice(0, -1); s = s.trimEnd() + '…'; }
  g.fillText(s, x, y);
  return g.measureText(s).width;
};
// Xuống dòng theo từ. words: [{ text, color, wavy }]. Trả về các dòng và cỡ chữ vừa khung.
function flow(g, words, width, height, size, weight, least = 24) {
  for (;; size -= 4) {
    g.font = font(size, weight);
    const gap = g.measureText(' ').width, rows = [[]];
    let x = 0;
    for (const w of words) {
      const n = g.measureText(w.text).width;
      if (x && x + n > width) { rows.push([]); x = 0; }
      rows.at(-1).push({ ...w, x, n }); x += n + gap;
    }
    if (rows.length * size * 1.3 <= height || size <= least) return { rows: rows.slice(0, Math.max(1, Math.floor(height / (size * 1.3)))), size };
  }
}
function paragraph(g, words, x, y, width, height, size, weight) {
  const { rows, size: s } = flow(g, words, width, height, size, weight);
  g.font = font(s, weight);
  rows.forEach((r, k) => r.forEach(w => {
    const by = y + s + k * s * 1.3;
    g.fillStyle = w.color; g.fillText(w.text, x + w.x, by);
    if (w.wavy) g.fillRect(x + w.x, by + s * 0.14, w.n, 5);
  }));
  return y + rows.length * s * 1.3;
}
const plain = (s, color) => s.split(/\s+/).map(t => ({ text: t, color }));
const round = (g, x, y, w, h, r, color) => { g.fillStyle = color; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };

// meta: { topic, part, partNo, no, title, vi, vocab, name, color, total }
export async function painter(meta) {
  await fonts();
  const pics = (await Promise.all(distinct(pictured(meta.vocab), 2).map(v => picture(drawing(v.en))))).filter(Boolean);
  const sheet = () => {
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d', { alpha: false });
    g.fillStyle = CREAM; g.fillRect(0, 0, W, H);
    g.fillStyle = NAVY; g.fillRect(0, 0, W, 104);
    const n = text(g, 'Deep', M, 68, font(44, 900), '#fff'); text(g, 'SPEAKING', M + n, 68, font(44, 900), '#3dd6d0');
    g.textAlign = 'right'; text(g, 'Bài nộp luyện nói', W - M, 66, font(32, 500), '#fff', 480); g.textAlign = 'left';
    const side = pics.length ? pics.length * 176 + 24 : 0, room = W - 2 * M - side;
    text(g, `Chủ đề ${meta.topic.n}: ${meta.topic.vi}`, M, 166, font(30, 500), SOFT, room);
    text(g, `Phần ${meta.partNo}: ${meta.part}, bài ${meta.no}`, M, 208, font(30, 700), meta.color, room);
    text(g, meta.title, M, 272, font(54, 900), INK, room);
    text(g, meta.vi, M, 318, font(30), SOFT, room);
    pics.forEach((p, i) => { const x = W - M - (pics.length - i) * 176 + 8; round(g, x, 142, 168, 168, 28, TINT[i]); g.drawImage(p, x + 8, 150, 152, 152); });
    return { c, g };
  };
  const foot = (g, clips) => {
    const day = new Date(Math.max(...clips.map(c => c.at))).toLocaleDateString('vi-VN');
    text(g, 'Điểm do máy chấm, để tham khảo', M, H - 36, font(24), SOFT);
    g.textAlign = 'right'; text(g, `Ghi âm ngày ${day}`, W - M, H - 36, font(24), SOFT, 400); g.textAlign = 'left';
  };
  return {
    cover(clips) {
      const { c, g } = sheet(), [w, s] = average(clips), whole = clips[0].slot === 'bai';
      round(g, M, 346, W - 2 * M, 112, 24, NAVY);
      text(g, meta.name || 'Học viên DeepSPEAKING', M + 28, 394, font(36, 700), '#fff', W - 2 * M - 56);
      const sum = whole ? 'Nói cả bài theo gợi ý' : `Đã nói ${clips.length}/${meta.total} câu`, marks = points(w, s);
      text(g, sum + (marks ? `. Điểm trung bình: ${marks}` : ''), M + 28, 436, font(28, 500), '#c9d9ee', W - 2 * M - 56);
      const top = 482, bottom = H - 84;
      if (whole) {
        let y = top + 10;
        for (const o of meta.outline) y = paragraph(g, plain('•  ' + o, INK), M, y, W - 2 * M, 100, 34, 500) + 10;
        if (clips[0].text) { y += 20; text(g, 'Máy nghe được', M, y + 28, font(28, 700), GOOD); paragraph(g, plain(clips[0].text, SOFT), M, y + 44, W - 2 * M, bottom - y - 50, 34, 400); }
      } else {
        const h = Math.min(72, (bottom - top) / clips.length), f = Math.min(30, Math.floor(h * 0.6));
        clips.forEach((k, i) => {
          const y = top + i * h, base = y + h / 2 + f * 0.36, [say, color] = verdict(k), marks = points(k.words, k.sound);
          if (i) { g.fillStyle = LINE; g.fillRect(M, y, W - 2 * M, 2); }
          text(g, String(k.slot + 1), M, base, font(f, 700), meta.color, 50);
          text(g, k.text, M + 52, base, font(f, 500), INK, 540);
          text(g, marks, M + 612, base, font(f * 0.86), SOFT, 180);
          g.textAlign = 'right'; text(g, say, W - M, base, font(f, 700), color, 190); g.textAlign = 'left';
        });
      }
      foot(g, clips);
      return c;
    },
    line(k) {
      const { c, g } = sheet(), [say, color] = verdict(k), whole = k.slot === 'bai', x = M + 44, w = W - 2 * M - 88;
      round(g, M, 346, W - 2 * M, 868, 36, '#fff');
      text(g, whole ? 'Nói cả bài' : `Câu ${k.slot + 1}/${meta.total}`, x, 416, font(32, 500), SOFT);
      if (whole) {
        let y = 440;
        for (const o of meta.outline) y = paragraph(g, plain('•  ' + o, INK), x, y, w, 110, 38, 500) + 14;
      } else {
        const y = paragraph(g, k.marks?.length ? k.marks.map(m => ({ text: m.text, color: m.ok ? GOOD : BAD, wavy: !m.ok })) : plain(k.text, INK), x, 446, w, 400, 76, 700);
        paragraph(g, plain(k.vi, SOFT), x, y + 20, w, 150, 40, 400);
        g.font = font(38, 700);
        const n = g.measureText(say).width;
        round(g, x, 1040, n + 56, 72, 36, color); text(g, say, x + 28, 1089, font(38, 700), '#fff');
        text(g, points(k.words, k.sound), x + n + 84, 1089, font(38, 500), INK, w - n - 84);
      }
      const bar = { x, y: 1152, w, h: 14, color: meta.color };
      g.fillStyle = LINE; g.fillRect(bar.x, bar.y, bar.w, bar.h);
      text(g, meta.name || 'Học viên DeepSPEAKING', M, 1268, font(34, 700), INK);
      foot(g, [k]);
      return { canvas: c, bar };
    }
  };
}
