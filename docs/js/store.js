// Tiến độ và cài đặt, lưu trên máy người học. Trình duyệt chặn lưu trữ thì app vẫn chạy.
const KEY = 'deepspeaking-v2';
let data = { done: {}, set: { rate: 1, accent: 'en-US', vi: true, ipa: false } };
try {
  const old = JSON.parse(localStorage.getItem(KEY));
  if (old) data = { done: old.done || {}, set: { ...data.set, ...old.set } };
} catch { /* không có dữ liệu cũ */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* bỏ qua */ } };

export const settings = data.set;
export const set = (k, v) => { data.set[k] = v; save(); };
// id: '1-1-6-noi'. Giữ điểm cao nhất.
export const finish = (id, score = 100) => { data.done[id] = Math.max(data.done[id] || 0, score); save(); };
export const scoreOf = id => data.done[id];
export const isDone = id => id in data.done;
// key bài học: chủ đề-phần-bài, ví dụ '1-2-1'.
export const lessonDone = key => !!data.done[key];
export const markLesson = (key, on) => { if (on) data.done[key] = 100; else delete data.done[key]; save(); };
