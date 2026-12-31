// Tệp do scripts/build_colors.mjs tạo ra, không sửa tay.
// Mỗi màu: [đậm, dùng với chữ trắng; sáng, dùng với chữ xanh đen; nhạt, làm nền].
export const COLORS = [
  ['#046c68', '#60dbd4', '#ddf6f4'],
  ['#005eab', '#99c8ff', '#e6f2ff'],
  ['#7b3d97', '#deaff6', '#f7ebfd'],
  ['#a02e40', '#feaaae', '#ffebeb'],
  ['#496a00', '#afd284', '#ebf4e1'],
  ['#006b70', '#5ddae0', '#ddf6f7'],
  ['#2c58b1', '#a5c5fe', '#e9f1fe'],
  ['#85398c', '#e8acec', '#f9ebfa'],
  ['#a1302c', '#ffaba2', '#ffebe8'],
  ['#297000', '#a0d58f', '#e8f5e4'],
  ['#056a78', '#60d7ec', '#ddf5fa'],
  ['#4352b1', '#b1c1fe', '#ebf0fe'],
  ['#8e357f', '#f1a9e1', '#fceaf7'],
  ['#a03411', '#fead95', '#feebe6'],
  ['#01712d', '#91d89c', '#e5f5e7'],
  ['#006880', '#68d4f6', '#def5fd'],
  ['#554dae', '#bbbdff', '#eeefff'],
  ['#943171', '#f8a7d4', '#feeaf4'],
  ['#974001', '#feae87', '#ffece3'],
  ['#017046', '#82daaa', '#e2f6ea'],
  ['#04668a', '#73d1ff', '#e0f4ff'],
  ['#6447a9', '#c6b8fe', '#f0eefe'],
  ['#9a2f61', '#fda6c7', '#feeaf1'],
  ['#8d4900', '#fab27c', '#feece0'],
  ['#006f54', '#74dbb8', '#e0f6ed'],
  ['#036397', '#89ccfe', '#e4f2fe'],
  ['#7042a1', '#d3b3ff', '#f4ecff'],
  ['#9e2d51', '#fea8ba', '#feeaee'],
  ['#845000', '#f4b674', '#fcedde'],
  ['#056d5f', '#68dcc6', '#def6f1']
];
const vars = i => { const [c, b, t] = COLORS[i % 30]; return `--c:${c};--cb:${b};--ct:${t}`; };
export const topicColor = n => vars(n - 1);
// Bài 1 phần 1 cùng màu chủ đề. Mỗi bài sau nhảy 11 nấc trên vòng 30 màu nên các bài gần nhau luôn khác hẳn;
// phần 2 bắt đầu từ nấc thứ 12, không trùng phần 1 (tới 12 bài một phần).
export const lessonColor = (n, part, no) => {
  const i = (n - 1) % 30, u = (6 * (i % 5) + Math.floor(i / 5) + 11 * ((part - 1) * 12 + no - 1)) % 30;
  return vars(u % 6 * 5 + Math.floor(u / 6));
};
