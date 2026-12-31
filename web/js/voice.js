// Câu trong bài phát từ bản thu thật. Từ vựng và câu không có bản thu thì dùng giọng của trình duyệt.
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

// Trả về true nếu đọc xong, false nếu bị dừng hoặc máy không có giọng đọc.
export async function say(text, { second = false, rate = settings.rate } = {}) {
  stop();
  const mine = token;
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

const load = name => files[name] ??= fetch(`media/${name}.mp3`).then(r => { if (!r.ok) throw new Error(name); return r.blob(); })
  .then(b => URL.createObjectURL(b.type.startsWith('audio') ? b : new Blob([b], { type: 'audio/mpeg' }))).catch(e => { delete files[name]; throw e; });
export const preload = name => { if (name) load(name).catch(() => {}); };

// Phát đúng đoạn của một câu trong bản thu. Lỗi thì đọc bằng giọng trình duyệt.
export async function sayLine(name, line, second) {
  if (!name || !line.t) return say(line.en, { second });
  stop();
  const mine = token;
  try {
    const url = await load(name);
    if (mine !== token) return false;
    if (player.src !== url) {
      player.src = url;
      await new Promise((ok, no) => { player.onloadedmetadata = ok; player.onerror = no; player.load(); });
    }
    if (mine !== token) return false;
    player.playbackRate = settings.rate;
    player.currentTime = line.t[0];
    await player.play();
    return await new Promise(done => {
      const end = ok => { clearInterval(tick); cut = null; player.pause(); done(ok); };
      const tick = setInterval(() => { if (player.currentTime >= line.t[1] || player.ended) end(true); }, 25);
      cut = () => end(false);
    });
  } catch { return mine === token ? say(line.en, { second }) : false; }
}
