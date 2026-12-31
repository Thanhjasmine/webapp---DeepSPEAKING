// Tạo web/js/colors.js: 30 màu cùng độ sáng, chia đều vòng màu (trừ dải vàng ô liu). Chạy: node scripts/build_colors.mjs
// Mỗi nhóm 5 chủ đề đi theo cùng một nhịp (ngọc, xanh, hồng, cam, lá), nhóm sau lệch khoảng 10 độ nên không màu nào trùng.
import { writeFileSync } from 'node:fs';

const rgb = (L, C, h) => {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
};
// Giảm độ rực cho tới khi màn hình hiển thị được màu.
const hex = (L, C, h) => {
  let c = rgb(L, C, h);
  while (c.some(v => v < -.0005 || v > 1.0005)) c = rgb(L, C -= .002, h);
  return '#' + c.map(v => { v = Math.min(1, Math.max(0, v)); return Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)).toString(16).padStart(2, '0'); }).join('');
};
const list = Array.from({ length: 30 }, (_, i) => {
  let h = (190 + (6 * (i % 5) + Math.floor(i / 5)) * 31 / 3) % 360;
  if (h > 72 && h < 190) h += 50; // bỏ dải vàng ô liu, đậm lên trông xỉn
  return [hex(.48, .15, h), hex(.82, .11, h), hex(.955, .026, h)];
});
writeFileSync(new URL('../web/js/colors.js', import.meta.url), `// Tệp do scripts/build_colors.mjs tạo ra, không sửa tay.
// Mỗi màu: [đậm, dùng với chữ trắng; sáng, dùng với chữ xanh đen; nhạt, làm nền].
export const COLORS = [
${list.map(c => '  ' + JSON.stringify(c).replaceAll('"', "'").replaceAll(',', ', ')).join(',\n')}
];
const vars = i => { const [c, b, t] = COLORS[i % 30]; return \`--c:\${c};--cb:\${b};--ct:\${t}\`; };
export const topicColor = n => vars(n - 1);
// Bài 1 phần 1 cùng màu chủ đề. Mỗi bài sau nhảy 11 nấc trên vòng 30 màu nên các bài gần nhau luôn khác hẳn;
// phần 2 bắt đầu từ nấc thứ 12, không trùng phần 1 (tới 12 bài một phần).
export const lessonColor = (n, part, no) => {
  const i = (n - 1) % 30, u = (6 * (i % 5) + Math.floor(i / 5) + 11 * ((part - 1) * 12 + no - 1)) % 30;
  return vars(u % 6 * 5 + Math.floor(u / 6));
};
`);
