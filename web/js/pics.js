// Hình minh họa cho từ vựng. Mỗi từ: [nhóm, hình chính, hình phụ].
// Hai từ cùng nhóm trông giống nhau nên không bao giờ xuất hiện chung một câu hỏi.
// Thêm từ mới: ghi vào WORDS, thêm tên hình vào scripts/build_art.py rồi chạy lại tệp đó.
import { ART } from './art.js';

const WORDS = {
  'get up': ['wake', 'yawning-face', 'sun'],
  'get up early': ['wake', 'yawning-face', 'sunrise'],
  'an early bird': ['bird', 'bird', 'sun'],
  'sleep in': ['sleep', 'person-in-bed', 'sun'],
  'go to bed': ['sleep', 'person-in-bed', 'crescent-moon'],
  'set the alarm': ['alarm', 'alarm-clock', 'crescent-moon'],
  'cook breakfast': ['cook', 'cooking', 'sun'],
  'have breakfast': ['breakfast', 'pancakes', 'sun'],
  'have dinner': ['dinner', 'shallow-pan-of-food', 'crescent-moon'],
  'eat at home': ['home', 'house-with-garden', 'fork-and-knife-with-plate'],
  'eat seafood': ['seafood', 'shrimp', 'fish'],
  'drink coffee': ['coffee', 'hot-beverage', 'smiling-face-with-smiling-eyes'],
  'go to work': ['work', 'briefcase', 'office-building'],
  'go to school': ['school', 'backpack', 'school'],
  'arrive home': ['home', 'house-with-garden', 'person-walking'],
  'at home': ['home', 'house-with-garden', 'couch-and-lamp'],
  'at the restaurant': ['dinner', 'fork-and-knife-with-plate', 'wine-glass'],
  'at the coffee shop': ['coffee', 'convenience-store', 'hot-beverage'],
  'in the shopping mall': ['shop', 'department-store', 'shopping-cart'],
  'go shopping': ['shop', 'shopping-bags', 'shopping-cart'],
  'exercise': ['gym', 'person-lifting-weights', 'flexed-biceps'],
  'read books': ['read', 'open-book', 'glasses'],
  'reading books': ['read', 'open-book', 'glasses'],
  'watch movies': ['film', 'clapper-board', 'popcorn'],
  'watching movies': ['film', 'clapper-board', 'popcorn'],
  'listening to music': ['music', 'headphone', 'musical-notes'],
  'play tennis': ['tennis', 'tennis'],
  'travel': ['plane', 'airplane', 'luggage'],
  'to the beach': ['beach', 'beach-with-umbrella', 'sun'],
  'to the mountains': ['mountain', 'snow-capped-mountain', 'deciduous-tree'],
  'every morning': ['wake', 'sunrise'],
  'brush my teeth': ['teeth', 'toothbrush', 'tooth'],
  'wash my face': ['soap', 'soap', 'beaming-face-with-smiling-eyes'],
  'take a shower': ['shower', 'shower', 'sweat-droplets'],
  'get dressed': ['clothes', 't-shirt', 'jeans'],
  'clean the house': ['clean', 'broom', 'sparkles'],
  'do the laundry': ['laundry', 'basket', 'socks'],
  'hang out with friends': ['friends', 'people-hugging', 'bubble-tea'],
  'go for a walk': ['walk', 'person-walking', 'deciduous-tree'],
  'spend time with my family': ['home', 'house-with-garden', 'red-heart']
};
const TINT = ['#ffe3a3', '#c9f3f1', '#d6e8fb', '#ffd9d6', '#e4eecb', '#eadcf6'];
const GROUPS = [...new Set(Object.values(WORDS).map(w => w[0]))];

const find = en => WORDS[en.toLowerCase().trim()];
export const art = (name, cls = 'art') => `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true">${ART[name] || ''}</svg>`;
export const picture = en => {
  const [group, main, side] = find(en);
  return `<span class="pic" style="--tint:${TINT[GROUPS.indexOf(group) % TINT.length]}">${art(main)}${side ? art(side, 'art side') : ''}</span>`;
};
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
