// So sánh câu người học nói hoặc gõ với câu mẫu, theo từng từ.
const SHORT = { "that's":'that is', "it's":'it is', "what's":'what is', "i'm":'i am', "let's":'let us', "don't":'do not', "doesn't":'does not', "can't":'can not', cannot:'can not', "i've":'i have', "we've":'we have', "they've":'they have', "you're":'you are', "we're":'we are', "they're":'they are', "isn't":'is not', "aren't":'are not', "didn't":'did not', "won't":'will not', "i'll":'i will' };
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

export function number(n) {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
  return String(n);
}

// Trả về các từ đã chuẩn hóa: bỏ dấu câu, mở dạng viết tắt, đổi số thành chữ.
export function parts(word) {
  const w = word.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9':]/g, '').replace(/^'+|'+$/g, '');
  if (!w) return [];
  if (SHORT[w]) return SHORT[w].split(' ');
  const time = w.match(/^(\d{1,2}):(\d{2})$/);
  if (time) return (number(+time[1]) + (+time[2] ? ' ' + number(+time[2]) : '')).split(' ');
  const ap = w.match(/^(\d{1,2}(?::\d{2})?)([ap]m)$/); // 5am, 7:30pm
  if (ap) return [...parts(ap[1]), ap[2]];
  if (/^\d+$/.test(w)) return number(+w).split(' ');
  return [w.replace(/[':]/g, '')].filter(Boolean);
}

const split = text => text.replace(/[-–—]/g, ' ').split(/\s+/).filter(w => parts(w).length);

export function compare(target, said) {
  // He's, she's có thể là is hoặc has: nói tắt hay nói đủ đều đúng.
  said = said.replace(/\b(s?he) (?:is|has)\b/gi, (all, who) => new RegExp(`\\b${who}['’]s\\b`, 'i').test(target) ? who + "'s" : all);
  const words = split(target), flat = [];
  words.forEach((w, i) => parts(w).forEach(p => flat.push({ p, i })));
  const heard = split(said.replace(/\b([ap])\.? m\b/gi, '$1m')).flatMap(parts);
  const m = flat.length, n = heard.length;
  // Dãy con chung dài nhất
  const L = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--)
    L[i][j] = flat[i].p === heard[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const hit = new Array(m).fill(false), extra = [], gaps = [{ want: [], got: [] }];
  const miss = () => { const w = flat[i++].i, g = gaps.at(-1).want; if (!g.includes(w)) g.push(w); }, more = () => { extra.push(heard[j]); gaps.at(-1).got.push(heard[j++]); };
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (flat[i].p === heard[j]) { hit[i] = true; i++; j++; gaps.push({ want: [], got: [] }); }
    else if (L[i + 1][j] >= L[i][j + 1]) miss();
    else more();
  }
  while (i < m) miss();
  while (j < n) more();
  const result = words.map((text, k) => ({ text, ok: flat.every((f, x) => f.i !== k || hit[x]) }));
  const matched = hit.filter(Boolean).length;
  const score = m ? Math.round(100 * matched / Math.max(m, matched + extra.length)) : 0;
  // Lỗi theo thứ tự trong câu. want: từ cần nói (at: vị trí), got: từ máy nghe được. Thiếu một vế là bỏ sót hoặc nói thừa.
  const fixes = gaps.flatMap(({ want, got }) => {
    const out = want.map((w, k) => ({ at: w, want: words[w].replace(/^[^\w]+|[^\w.]+$|(?<![ap]\.m)\.$/gi, ''), got: got[k] || '' }));
    return got.length > want.length ? [...out, { want: '', got: got.slice(want.length).join(' ') }] : out;
  });
  return { words: result, extra, score, fixes };
}

const LIGHT = 'a an the to at in on of for and or do does is are am my your'.split(' ');
// Gợi ý ngắn cho một lỗi, dựa trên lỗi người Việt hay gặp. Chỉ là phỏng đoán từ chữ máy nghe được.
export function tip({ want, got }) {
  const w = want.toLowerCase(), g = got.toLowerCase();
  if (!w) return /^(um+|uh+|er+|ah+|hmm+)( |$)/.test(g) ? 'Tiếng đệm khi ngập ngừng. Bạn tạm dừng im lặng thay vì nói ra.' : 'Câu mẫu không có phần này.';
  if (!g) return LIGHT.includes(w) ? 'Từ ngắn, đọc lướt nhẹ nhưng không bỏ hẳn.' : 'Máy chưa nghe thấy từ này. Bạn nói chậm và rõ hơn.';
  if (w === g + 's' || w === g + 'es') return 'Nhớ bật âm “s” ở cuối từ.';
  if (g === w + 's' || g === w + 'es') return 'Từ này không có “s” ở cuối.';
  if (w.length > g.length && w.startsWith(g)) return 'Có thể bạn chưa bật rõ âm cuối.';
  if (w.includes('th') && !g.includes('th')) return 'Âm “th”: đặt đầu lưỡi chạm nhẹ giữa hai hàm răng rồi đẩy hơi.';
  return 'Nghe lại từ này rồi nói theo vài lần.';
}
