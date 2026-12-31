// Tạo thư mục docs/ để đăng lên GitHub Pages. Kho này công khai nên CHỈ bài học thử được chép vào.
// Cách chạy: node scripts/build-site.mjs <thư mục bài học>
// Thư mục bài học có content/topic-NN.json, media/, giong-tu-vung/ và không nằm trong GitHub.
import { cpSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { SOUNDS } from '../web/js/sounds.js';

// Danh sách bài học thử: chủ đề -> mã bài. Bài không có tên ở đây không bao giờ được đăng.
const TRIAL = { 1: ['1-1', '1-6', '2-1', '2-2'] };
// Phần chỉ dùng cho chủ app, không đăng.
const PRIVATE = ['web/js/admin.js', 'web/js/students.js', 'web/content', 'web/media'];

const from = process.argv[2];
if (!from) throw new Error('Thiếu thư mục bài học');
const json = f => JSON.parse(readFileSync(f, 'utf8'));
const put = (f, d) => writeFileSync(`docs/${f}`, JSON.stringify(d));

rmSync('docs', { recursive: true, force: true });
cpSync('web', 'docs', { recursive: true, filter: f => !PRIVATE.includes(f.replaceAll('\\', '/')) });
mkdirSync('docs/content'); mkdirSync('docs/media');
writeFileSync('docs/.nojekyll', '');

const html = readFileSync('web/index.html', 'utf8').replace(/<meta name="claude:search"[^>]*>\n/, '')
  .replace('css/admin.css', 'css/report.css').replace(/<a href="#quan-ly"[^>]*>.*?<\/a>/, '')
  .replace('<title>DeepSPEAKING app</title>', '<title>DeepSPEAKING</title>\n<meta name="description" content="Tiếng Anh giao tiếp 30 chủ đề cho người Việt. Học thử miễn phí.">');
writeFileSync('docs/index.html', html);
const app = readFileSync('web/js/app.js', 'utf8').replace(/^owner\.then.*\n/m, '')
  .replace(/^import \{ owner \}.*\n/m, '').replace(/(\} else if \(h === 'quan-ly'\) \{)[\s\S]*?\n    \} else if/, "$1\n      (await import('./report.js')).reportPage(root);\n    } else if");
// Trên web chỉ còn báo cáo affiliate, mở bằng mật khẩu do máy chủ kiểm tra. Danh sách học viên mẫu không đăng.
if (/owner|admin/.test(app + html) || !app.includes('reportPage(root)')) throw new Error('Chưa gỡ hết tab Quản lý');
writeFileSync('docs/js/app.js', app);
rmSync('docs/js/owner.js');
renameSync('docs/css/admin.css', 'docs/css/report.css');

put('content/topics.json', json('web/content/topics.json').map(({ ready, ...t }) => TRIAL[t.n] ? { ...t, ready: true } : t));
let text = Object.values(SOUNDS).map(s => s[2]).join(' ');
for (const [n, ids] of Object.entries(TRIAL)) {
  const nn = n.padStart(2, '0'), d = json(`${from}/content/topic-${nn}.json`), v = json(`${from}/giong-tu-vung/voice-${nn}.json`);
  for (const p of d.parts) p.lessons = p.lessons.filter(L => ids.includes(L.id));
  const lessons = d.parts.flatMap(p => p.lessons), names = new Set(lessons.map(L => L.media));
  if (lessons.length !== ids.length) throw new Error(`Chủ đề ${n}: thiếu bài học thử`);
  put(`content/topic-${nn}.json`, d);
  put(`content/voice-${nn}.json`, Object.fromEntries(Object.entries(v).map(([a, all]) => [a, Object.fromEntries(Object.entries(all).filter(([, x]) => names.has(x[0])))])));
  text += JSON.stringify(lessons);
  // Chép âm thanh và bỏ thông tin kèm theo trong tệp (tên, ghi chú).
  const mp3 = (a, b) => execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', a, '-map', '0:a', '-map_metadata', '-1', '-c', 'copy', '-id3v2_version', '0', '-write_id3v1', '0', `docs/media/${b}`]);
  for (const m of names) {
    cpSync(`${from}/media/${m}.mp4`, `docs/media/${m}.mp4`);
    mp3(`${from}/media/${m}.mp3`, `${m}.mp3`);
    for (const a of ['us', 'gb']) mp3(`${from}/giong-tu-vung/${m}-${a}.mp3`, `${m}-${a}.mp3`);
  }
}
// Chỉ giữ phiên âm của các từ có trong bài học thử, cộng các số để đọc giờ.
text += ' zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety';
const used = new Set(text.toLowerCase().replace(/[’]/g, "'").match(/[a-z']+/g));
put('content/phones.json', Object.fromEntries(Object.entries(json('web/content/phones.json')).filter(([w]) => used.has(w))));
