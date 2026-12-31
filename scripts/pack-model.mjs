// Gói mô hình âm thành một tệp JSON (nén gzip, mã base64), vì nơi đặt app không nhận tệp .bin.
// Dùng: node scripts/pack-model.mjs <thư mục mô hình en-us của pocketsphinx>
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const dir = process.argv[2], out = {};
for (const f of ['mdef', 'means', 'variances', 'sendump', 'transition_matrices']) out[f] = gzipSync(readFileSync(`${dir}/${f}`), { level: 9 }).toString('base64');
writeFileSync('web/vendor/soundswallower/model.json', JSON.stringify(out, null, 0).replace(/","/g, '",\n"') + '\n');
