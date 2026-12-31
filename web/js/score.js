// So sánh câu người học nói hoặc gõ với câu mẫu, theo từng từ.
const SHORT = { "that's":'that is', "it's":'it is', "what's":'what is', "i'm":'i am', "let's":'let us', "don't":'do not', "doesn't":'does not', "can't":'can not', cannot:'can not', "i've":'i have', "you're":'you are', "we're":'we are', "they're":'they are', "isn't":'is not', "aren't":'are not', "didn't":'did not', "won't":'will not', "i'll":'i will' };
const ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

function number(n) {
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
  if (/^\d+$/.test(w)) return number(+w).split(' ');
  return [w.replace(/[':]/g, '')].filter(Boolean);
}

const split = text => text.replace(/[-–—]/g, ' ').split(/\s+/).filter(w => parts(w).length);

export function compare(target, said) {
  const words = split(target), flat = [];
  words.forEach((w, i) => parts(w).forEach(p => flat.push({ p, i })));
  const heard = split(said.replace(/\b([ap])\.? m\b/gi, '$1m')).flatMap(parts);
  const m = flat.length, n = heard.length;
  // Dãy con chung dài nhất
  const L = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) for (let j = n - 1; j >= 0; j--)
    L[i][j] = flat[i].p === heard[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const hit = new Array(m).fill(false), extra = [];
  let i = 0, j = 0;
  while (i < m && j < n) {
    if (flat[i].p === heard[j]) { hit[i] = true; i++; j++; }
    else if (L[i + 1][j] >= L[i][j + 1]) i++;
    else extra.push(heard[j++]);
  }
  while (j < n) extra.push(heard[j++]);
  const result = words.map((text, k) => ({ text, ok: flat.every((f, x) => f.i !== k || hit[x]) }));
  const matched = hit.filter(Boolean).length;
  const score = m ? Math.round(100 * matched / Math.max(m, matched + extra.length)) : 0;
  return { words: result, extra, score };
}
