// Âm thanh trò chơi, tạo ngay trong trình duyệt nên không cần tải tệp.
import { settings, set } from './store.js';
let ctx;
const on = () => settings.sfx !== false;
export const soundOn = on;
export const toggleSound = () => set('sfx', !on());

function note(freq, at, len, { type = 'sine', to = freq, vol = 0.16 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination);
  o.start(t); o.stop(t + len + 0.02);
}
const SOUNDS = {
  right: () => { note(660, 0, 0.14); note(990, 0.1, 0.24); },
  wrong: () => note(210, 0, 0.26, { type: 'triangle', to: 120, vol: 0.2 }),
  flip: () => note(420, 0, 0.07, { type: 'triangle', to: 620, vol: 0.09 }),
  pop: () => { note(900, 0, 0.09, { type: 'square', to: 160, vol: 0.09 }); note(1200, 0.07, 0.16); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.12, i === 3 ? 0.5 : 0.18, { type: 'triangle' }))
};
export function sfx(name) {
  if (!on()) return;
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    SOUNDS[name]();
  } catch { /* máy không hỗ trợ thì chơi không có tiếng */ }
}
