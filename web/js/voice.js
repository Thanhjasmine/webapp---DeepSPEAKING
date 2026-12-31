// Câu có bản thu thật luôn phát bản thu đó. Từ và câu không có bản thu phát audio giọng Mỹ hoặc giọng Anh
// tạo sẵn (scripts/gen_audio.py). Không có cả hai thì mới dùng giọng của trình duyệt.
import { settings } from './store.js';
const synth = window.speechSynthesis;
let token = 0, claudeVoice, cut;
const files = {}, player = new Audio();
if (synth) synth.getVoices();

function pick(accent, second) {
  const all = synth.getVoices().filter(v => v.lang.replace('_', '-').startsWith(accent));
  const good = all.filter(v => /natural|google|premium|enhanced|samantha|daniel|aria|sonia/i.test(v.name));
  const list = good.length ? [...good, ...all.filter(v => !good.includes(v))] : all;
  return second ? list[1] || list[0] : list[0];
}

export function stop() {
  token++;
  if (synth) synth.cancel();
  cut?.();
  claudeVoice?.stop?.();
}

const load = name => files[name] ??= fetch(`media/${name}.mp3`).then(r => { if (!r.ok) throw new Error(name); return r.blob(); })
  .then(b => URL.createObjectURL(b.type.startsWith('audio') ? b : new Blob([b], { type: 'audio/mpeg' }))).catch(e => { delete files[name]; throw e; });
// Tải trước bản thu của bài và audio tạo sẵn theo giọng đang chọn.
export const preload = name => {
  if (!name) return;
  topic = /^t(\d+)-/.exec(name)?.[1] || topic;
  for (const n of [name, `${name}-${short()}`, `t${topic}-words-${short()}`]) load(n).catch(() => {});
  list();
};

// Audio tạo sẵn: voice-NN.json cho biết mỗi câu nằm ở tệp nào, từ giây nào đến giây nào.
const lists = {};
let topic = '01';
const list = () => lists[topic] ??= fetch(`content/voice-${topic}.json`).then(r => r.ok ? r.json() : null).catch(() => { delete lists[topic]; return null; });
const key = t => t.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const short = () => settings.accent === 'en-GB' ? 'gb' : 'us';
async function made(text, second) {
  const all = (await list())?.[short()], k = key(text), at = all && ((second && all[k + '|b']) || all[k] || all[k + '|b']);
  return at && [`${at[0]}-${short()}`, at[1], at[2]];
}

// Phát một đoạn của tệp âm thanh. true nếu phát hết, false nếu bị dừng, báo lỗi nếu không tải được.
async function playCut(name, from, to, rate, mine) {
  const url = await load(name);
  if (mine !== token) return false;
  if (player.src !== url) {
    player.src = url;
    await new Promise((ok, no) => { player.onloadedmetadata = ok; player.onerror = no; player.load(); });
  }
  if (mine !== token) return false;
  player.playbackRate = rate;
  player.currentTime = from;
  await player.play();
  return new Promise(done => {
    const end = ok => { clearInterval(tick); cut = null; player.pause(); done(ok); };
    const tick = setInterval(() => { if (player.currentTime >= to || player.ended) end(true); }, 25);
    cut = () => end(false);
  });
}

// Trả về true nếu đọc xong, false nếu bị dừng hoặc máy không có giọng đọc.
export async function say(text, { second = false, rate = settings.rate } = {}) {
  stop();
  const mine = token;
  const hit = await made(text, second);
  if (mine !== token) return false;
  if (hit) try { return await playCut(hit[0], hit[1], hit[2], rate, mine); } catch { if (mine !== token) return false; }
  if (synth && !synth.getVoices().length) await new Promise(r => setTimeout(r, 300));
  if (mine !== token) return false;
  if (synth && synth.getVoices().length) {
    return new Promise(done => {
      const u = new SpeechSynthesisUtterance(text);
      const v = pick(settings.accent, second);
      if (v) u.voice = v;
      u.lang = settings.accent;
      u.rate = rate;
      u.pitch = second ? 0.85 : 1.05;
      // Vài trình duyệt không báo khi đọc xong, nên có thời gian chờ tối đa.
      const limit = setTimeout(() => done(mine === token), 3000 + text.length * 120 / rate);
      const end = ok => { clearTimeout(limit); done(ok && mine === token); };
      u.onend = () => end(true);
      u.onerror = () => end(false);
      synth.speak(u);
    });
  }
  claudeVoice ??= await window.claude?.use?.('tts');
  if (!claudeVoice || mine !== token) return false;
  try { await claudeVoice.speak(text, { rate: Math.max(0.7, rate), language: 'en', voice: second ? 'rounded' : 'airy' }); return mine === token; }
  catch { return false; }
}

// Phát đúng đoạn của một câu trong bản thu. Lỗi thì đọc bằng audio tạo sẵn hoặc giọng trình duyệt.
export async function sayLine(name, line, second) {
  if (!name || !line.t) return say(line.en, { second });
  stop();
  const mine = token;
  try { return await playCut(name, line.t[0], line.t[1], settings.rate, mine); }
  catch { return mine === token ? say(line.en, { second }) : false; }
}
