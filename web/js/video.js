// Ghép hình và giọng người học thành một tệp MP4 ngay trên máy, không gửi lên máy chủ.
// Kích thước chia hết cho 16 vì nhiều điện thoại Android chỉ mã hóa đúng với cỡ này.
export const W = 1088, H = 1360;
const FPS = 5, RATE = 48000;
let lib;
const load = () => lib ??= import('../vendor/mediabunny/index.js').catch(e => { lib = null; throw e; });

export async function decode(bytes) {
  const Ctx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const a = await new Ctx(1, 1, RATE).decodeAudioData(bytes.slice(0)), out = new Float32Array(a.length);
  for (let c = 0; c < a.numberOfChannels; c++) { const d = a.getChannelData(c); for (let i = 0; i < out.length; i++) out[i] += d[i] / a.numberOfChannels; }
  return tidy(out);
}
// Cắt khoảng lặng hai đầu và kéo âm lượng các câu về gần bằng nhau.
export function tidy(x, rate = RATE) {
  const n = rate / 50, level = [];
  let peak = 0;
  for (let i = 0; i < x.length; i += n) { let s = 0, m = Math.min(i + n, x.length); for (let j = i; j < m; j++) { s += x[j] * x[j]; peak = Math.max(peak, Math.abs(x[j])); } level.push(Math.sqrt(s / (m - i))); }
  const loud = Math.max(0, ...level) * 0.06, first = level.findIndex(v => v > loud), last = level.findLastIndex(v => v > loud);
  if (first < 0) return x;
  const out = x.slice(Math.max(0, first - 12) * n, (last + 16) * n), gain = Math.min(8, 0.85 / peak);
  for (let i = 0; i < out.length; i++) out[i] *= gain;
  return out;
}

// scenes: [{ canvas, audio: Float32Array | null, secs, bar }]. Trả về { blob, ext }.
export async function render(scenes, onProgress = () => {}) {
  const m = await load();
  if (!('AudioEncoder' in window) || !await m.canEncodeAudio('aac', { numberOfChannels: 1, sampleRate: RATE, bitrate: 96000 })) (await import('../vendor/mediabunny/aac.js')).registerAacEncoder();
  const codec = await m.getFirstEncodableVideoCodec(['avc', 'vp9'], { width: W, height: H, bitrate: 9e5 });
  const out = new m.Output({ format: new m.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new m.BufferTarget() });
  const sheet = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = sheet.getContext('2d', { alpha: false });
  const video = codec && new m.CanvasSource(sheet, { codec, bitrate: 9e5, keyFrameInterval: 2 }), audio = new m.AudioBufferSource({ codec: 'aac', bitrate: 96000 });
  if (video) out.addVideoTrack(video, { frameRate: FPS });
  out.addAudioTrack(audio);
  await out.start();
  const frames = scenes.map(s => Math.ceil((s.audio ? s.audio.length / RATE + 0.3 : s.secs) * FPS)), total = frames.reduce((a, b) => a + b, 0);
  let f = 0;
  for (const [k, s] of scenes.entries()) {
    const sound = new AudioBuffer({ length: frames[k] * RATE / FPS, numberOfChannels: 1, sampleRate: RATE });
    if (s.audio) sound.copyToChannel(s.audio, 0);
    await audio.add(sound);
    for (let i = 0; i < frames[k]; i++, f++) {
      if (video) {
        g.drawImage(s.canvas, 0, 0);
        if (s.bar) { g.fillStyle = s.bar.color; g.fillRect(s.bar.x, s.bar.y, s.bar.w * (i + 1) / frames[k], s.bar.h); }
        await video.add(f / FPS, 1 / FPS);
      }
      if (f % 10 === 0) { onProgress(f / total); await new Promise(r => setTimeout(r)); }
    }
  }
  await out.finalize();
  return { blob: new Blob([out.target.buffer], { type: video ? 'video/mp4' : 'audio/mp4' }), ext: video ? 'mp4' : 'm4a' };
}
