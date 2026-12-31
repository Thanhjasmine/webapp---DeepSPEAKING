// Giữ bản ghi âm trên máy người học (IndexedDB) để ghép bài nộp. Không gửi đi đâu.
// Mỗi câu giữ một bản thu mới nhất. Trình duyệt chặn lưu trữ thì giữ tạm đến khi đóng trang.
const memory = new Map();
export let lasting = true;
const db = new Promise(done => {
  try {
    const r = indexedDB.open('deepspeaking-clips', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('clips', { keyPath: 'id' });
    r.onsuccess = () => done(r.result);
    r.onerror = r.onblocked = () => { lasting = false; done(null); };
  } catch { lasting = false; done(null); }
});
const run = async (mode, work) => {
  const d = await db;
  if (!d) return null;
  return new Promise((ok, no) => {
    const t = d.transaction('clips', mode), r = work(t.objectStore('clips'));
    t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error);
  });
};
// clip: { id, lesson, slot, at, text, bytes, type, words, sound, marks, off, count }
export async function put(clip) {
  memory.set(clip.id, clip);
  try { await run('readwrite', s => s.put(clip)); } catch { lasting = false; }
}
export async function list(lesson) {
  const all = new Map();
  try { for (const c of await run('readonly', s => s.getAll(IDBKeyRange.bound(`${lesson}/`, `${lesson}/\uffff`))) || []) all.set(c.id, c); } catch { lasting = false; }
  for (const c of memory.values()) if (c.lesson === lesson && !(all.get(c.id)?.at > c.at)) all.set(c.id, c);
  return [...all.values()];
}
export async function clear(ids) {
  ids.forEach(id => memory.delete(id));
  await run('readwrite', s => { let r; for (const id of ids) r = s.delete(id); return r || s.count(); });
}
