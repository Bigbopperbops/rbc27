import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const html = fs.readFileSync('index.html', 'utf8');
const s = html.indexOf('startPackedGame({');
const open = html.indexOf('{', s);
let depth = 0, inStr = false, esc = false, end = -1;
for (let i = open; i < html.length; i++) {
  const c = html[i];
  if (inStr) {
    if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false;
  } else {
    if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) { end = i; break; } }
  }
}
const config = JSON.parse(html.slice(open, end + 1));
const keyBuf = Buffer.from(config.key, 'base64');
function decrypt(id, file) {
  const buf = fs.readFileSync('game-packs/' + file);
  const ct = buf.subarray(20);
  const d = crypto.createDecipheriv('aes-256-gcm', keyBuf, buf.subarray(8, 20));
  d.setAAD(Buffer.from(id));
  d.setAuthTag(ct.subarray(ct.length - 16));
  return Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
}
fs.mkdirSync('_dec', { recursive: true });
for (const id of config.scripts) {
  const m = config.packs[id];
  let b = decrypt(id, m.file);
  if (m.compressed) b = zlib.gunzipSync(b);
  fs.writeFileSync('_dec/' + id + '.js', b);
}
console.log('dumped', config.scripts.length);
