// Hình minh họa cho từ vựng. Mỗi từ: [nhóm, tên hình trong art.js].
// Hai từ cùng nhóm trông giống nhau nên không bao giờ xuất hiện chung một câu hỏi.
// Thêm từ mới: vẽ hình trong art.js rồi ghi vào WORDS.
import { ART } from './art.js';

const WORDS = {
  'get up': ['wake', 'wake'], 'get up early': ['wake', 'dawn'], 'every morning': ['wake', 'sunrise'], 'an early bird': ['bird', 'bird'],
  'sleep in': ['sleep', 'late'], 'go to bed': ['sleep', 'bed'], 'set the alarm': ['alarm', 'alarm'],
  'cook breakfast': ['cook', 'cook'], 'have breakfast': ['breakfast', 'breakfast'], 'have dinner': ['dinner', 'dinner'],
  'eat seafood': ['seafood', 'seafood'], 'drink coffee': ['coffee', 'coffee'], 'at the coffee shop': ['coffee', 'cafe'], 'at the restaurant': ['dinner', 'restaurant'],
  'eat at home': ['home', 'homemeal'], 'at home': ['home', 'home'], 'arrive home': ['home', 'arrive'],
  'go to work': ['work', 'work'], 'go to school': ['school', 'school'],
  'go shopping': ['shop', 'shopping'], 'in the shopping mall': ['shop', 'mall'],
  'travel': ['plane', 'travel'], 'to the beach': ['beach', 'beach'], 'to the mountains': ['mountain', 'mountain'], 'go for a walk': ['walk', 'walk'],
  'exercise': ['gym', 'exercise'], 'play tennis': ['tennis', 'tennis'], 'listening to music': ['music', 'music'],
  'read books': ['read', 'read'], 'reading books': ['read', 'read'], 'watch movies': ['film', 'movie'], 'watching movies': ['film', 'movie'],
  'brush my teeth': ['teeth', 'teeth'], 'wash my face': ['face', 'face'], 'take a shower': ['shower', 'shower'], 'get dressed': ['clothes', 'dress'],
  'clean the house': ['clean', 'clean'], 'do the laundry': ['laundry', 'laundry'],
  'hang out with friends': ['people', 'friends'], 'spend time with my family': ['people', 'family']
};
const TINT = ['#fff1d9', '#e4f5f3', '#ffeae2'];
const GROUPS = [...new Set(Object.values(WORDS).map(w => w[0]))];

const find = en => WORDS[en.toLowerCase().trim()];
export const art = (name, cls = 'art') => `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">${ART[name] || ''}</svg>`;
export const picture = en => {
  const [group, name] = find(en);
  return `<span class="pic" style="--tint:${TINT[GROUPS.indexOf(group) % TINT.length]}">${art(name)}</span>`;
};
export const drawing = en => find(en)[1];
export const pictured = vocab => vocab.filter(v => find(v.en));

// Chọn tối đa n từ mà hình không giống nhau, luôn có từ đầu danh sách.
export function distinct(list, n) {
  const seen = new Set(), out = [];
  for (const v of list) {
    const g = find(v.en)[0];
    if (!seen.has(g) && out.length < n) { seen.add(g); out.push(v); }
  }
  return out;
}
