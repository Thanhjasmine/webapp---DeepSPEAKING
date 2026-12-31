// Gói thư viện ghép video (mediabunny) thành tệp tĩnh cho trình duyệt. Chạy lại khi đổi phiên bản:
// node scripts/build-video-lib.mjs
import { build } from 'esbuild';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
const out = 'web/vendor/mediabunny', from = 'node_modules/@mediabunny/aac-encoder';
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const need = 'Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioBufferSource, getFirstEncodableVideoCodec, canEncodeAudio';
await build({
  stdin: undefined, bundle: true, minify: true, splitting: true, format: 'esm', outdir: out, chunkNames: 'core', legalComments: 'none',
  entryPoints: { index: 'virtual:index', aac: 'virtual:aac' }, external: ['worker_threads'],
  plugins: [{ name: 'entry', setup(b) {
    b.onResolve({ filter: /^virtual:/ }, a => ({ path: a.path, namespace: 'v' }));
    b.onLoad({ filter: /.*/, namespace: 'v' }, a => ({ resolveDir: '.', contents: a.path.endsWith('aac') ? "export { registerAacEncoder } from '@mediabunny/aac-encoder';" : `export { ${need} } from 'mediabunny';` }));
  } }]
});
cpSync('node_modules/mediabunny/LICENSE', `${out}/LICENSE.txt`);
cpSync(`${from}/licenses`, `${out}/licenses`, { recursive: true });
