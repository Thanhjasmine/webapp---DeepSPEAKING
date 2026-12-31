// Ghi âm và nhận dạng lời nói. Bản ghi chỉ nằm trong bộ nhớ của trang, không gửi về máy chủ của app.
import { settings, set } from './store.js';
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canScore = !!SR;
export const canRecord = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
// Điện thoại thường không cho hai tính năng dùng micro cùng lúc.
export const onePerTime = /Android|iPhone|iPad/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));

// Cách nghe dự phòng, dùng khi trình duyệt không kết nối được dịch vụ nhận giọng nói của nó.
let dict;
window.claude?.use?.('dictation').then(d => { dict = d; }, () => {});
export const hasBackup = () => !!dict;
const LIMIT = 60_000, LONG_LIMIT = 300_000;

let current;
export const abort = () => { current?.cancel(); current = null; };

// want: 'score' | 'audio' | 'both'. Kết quả: {text, url, error}
// Bản ghi âm không phụ thuộc vào phần chấm điểm: chấm lỗi thì vẫn ghi tiếp đến khi người học bấm dừng.
export function capture({ want, long = false, max, onLive, onScoreLost }) {
  abort();
  let rec, stream, sr, stopped = false, cancelled = false, finals = '', error = '', url = '', blob, heardAny = false, limit;
  const chunks = [], waits = [];
  const useDict = want !== 'audio' && !!dict && (settings.ear === 'backup' || !canScore), needScore = want !== 'audio' && canScore && !useDict, needAudio = want !== 'score' && canRecord;
  const stop = () => {
    stopped = true;
    if (recording()) rec.stop();
    try { sr?.stop(); } catch { /* đã dừng */ }
    if (useDict) dict?.stop().catch(() => {});
  };
  const recording = () => rec?.state === 'recording';
  // Mất phần chấm điểm: còn ghi âm thì báo cho giao diện và ghi tiếp.
  const lost = why => { error = why; if (recording() && !stopped) onScoreLost?.(); };
  const listenBackup = () => {
    // Phải gọi ngay trong cú bấm của người học, trước mọi await.
    waits.push(new Promise(done => {
      const offs = [], end = () => { offs.forEach(f => f()); done(); };
      offs.push(dict.onFinal(e => { heardAny = true; finals += e.text; }));
      dict.start({ language: 'en' }).then(() => {
        offs.push(dict.onState(e => {
          if (e.state !== 'idle') return;
          if (e.reason === 'viewer_stopped') stop();
          else if (e.reason !== 'stopped') lost('network');
          end();
        }));
        if (!dict?.active()) end();
      }, e => {
        if (e.code !== 'stopped') { if (e.code !== 'dismissed') set('ear', ''); if (['not_granted', 'unavailable'].includes(e.code)) dict = null; lost(e.code === 'not_granted' ? 'blocked' : 'network'); }
        end();
      });
    }));
  };
  const result = (async () => {
    if (useDict) listenBackup();
    if (needAudio) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (stopped) { stream.getTracks().forEach(t => t.stop()); return { text: '', url: '', error: 'cancelled' }; }
        rec = new MediaRecorder(stream);
        rec.ondataavailable = e => e.data.size && chunks.push(e.data);
        waits.push(new Promise(done => rec.onstop = () => {
          stream.getTracks().forEach(t => t.stop());
          if (!cancelled && chunks.length) { blob = new Blob(chunks, { type: rec.mimeType }); url = URL.createObjectURL(blob); }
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
          else if (e.error === 'network') { error = 'network'; if (dict) set('ear', 'backup'); }
          else if (e.error !== 'aborted') error ||= 'no-speech';
        };
        sr.onend = () => {
          // Nghe xong câu thì dừng ghi âm. Dịch vụ lỗi thì không được cắt bản ghi.
          if (['blocked', 'no-mic', 'network'].includes(error)) lost(error);
          else if (recording()) rec.stop();
          done();
        };
      }));
      try { sr.start(); } catch { waits.pop(); lost('blocked'); }
    }
    if (!waits.length) return { text: '', url: '', error: error || 'blocked' };
    onLive?.();
    limit = setTimeout(stop, max || (long ? LONG_LIMIT : LIMIT));
    await Promise.all(waits);
    clearTimeout(limit);
    if (url && !heardAny && ['blocked', 'no-mic', 'network'].includes(error)) error = 'no-score';
    return { text: finals.trim(), url, blob, error: cancelled ? 'cancelled' : heardAny || (url && want === 'audio') ? '' : error || (needScore || useDict ? 'no-speech' : '') };
  })();
  const me = { stop, result, cancel: () => { cancelled = true; stop(); try { sr?.abort(); } catch { /* đã dừng */ } } };
  return current = me;
}
