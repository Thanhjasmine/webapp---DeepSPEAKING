// Ghi âm và nhận dạng lời nói. Bản ghi chỉ nằm trong bộ nhớ của trang, không gửi về máy chủ của app.
import { settings } from './store.js';
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canScore = !!SR;
export const canRecord = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
// Điện thoại thường không cho hai tính năng dùng micro cùng lúc.
export const onePerTime = /Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));

let current;
export const abort = () => { current?.cancel(); current = null; };

// want: 'score' | 'audio' | 'both'. Kết quả: {text, url, error}
export function capture({ want, long = false, onLive }) {
  abort();
  let rec, stream, sr, stopped = false, cancelled = false, finals = '', error = '', url = '', heardAny = false;
  const chunks = [], waits = [];
  const needScore = want !== 'audio' && canScore, needAudio = want !== 'score' && canRecord;
  const stop = () => {
    stopped = true;
    if (rec?.state === 'recording') rec.stop();
    try { sr?.stop(); } catch { /* đã dừng */ }
  };
  const result = (async () => {
    if (needAudio) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (stopped) { stream.getTracks().forEach(t => t.stop()); return { text: '', url: '', error: 'cancelled' }; }
        rec = new MediaRecorder(stream);
        rec.ondataavailable = e => e.data.size && chunks.push(e.data);
        waits.push(new Promise(done => rec.onstop = () => {
          stream.getTracks().forEach(t => t.stop());
          if (!cancelled && chunks.length) url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType }));
          done();
        }));
        rec.start();
      } catch (e) { error = e.name === 'NotFoundError' ? 'no-mic' : 'blocked'; }
    }
    if (needScore && !stopped) {
      sr = new SR();
      sr.lang = settings.accent;
      sr.continuous = long;
      sr.interimResults = false;
      waits.push(new Promise(done => {
        sr.onresult = e => {
          heardAny = true;
          finals = Array.from(e.results).filter(r => r.isFinal).map(r => r[0].transcript).join(' ');
        };
        sr.onerror = e => {
          if (e.error === 'not-allowed' || e.error === 'service-not-allowed') error = 'blocked';
          else if (e.error === 'audio-capture') error = 'no-mic';
          else if (e.error === 'network') error = 'network';
          else if (e.error !== 'aborted') error ||= 'no-speech';
        };
        sr.onend = () => { if (rec?.state === 'recording') rec.stop(); done(); };
      }));
      try { sr.start(); } catch { error = 'blocked'; if (rec?.state === 'recording') rec.stop(); waits.pop(); }
    }
    if (!waits.length) return { text: '', url: '', error: error || 'blocked' };
    onLive?.();
    await Promise.all(waits);
    return { text: finals, url, error: cancelled ? 'cancelled' : heardAny || (url && want === 'audio') ? '' : error || (needScore ? 'no-speech' : '') };
  })();
  const me = { stop, result, cancel: () => { cancelled = true; stop(); try { sr?.abort(); } catch { /* đã dừng */ } } };
  return current = me;
}
