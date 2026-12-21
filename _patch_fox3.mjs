import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const ID = 'p04302ef5d95a888b621d74b3e7b4ca7bb11a07923de24ea434700fcf38e5310a';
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
const meta = config.packs[ID];

function decrypt(file) {
  const buf = fs.readFileSync('game-packs/' + file);
  const ct = buf.subarray(20);
  const d = crypto.createDecipheriv('aes-256-gcm', keyBuf, buf.subarray(8, 20));
  d.setAAD(Buffer.from(ID));
  d.setAuthTag(ct.subarray(ct.length - 16));
  return Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
}
function encrypt(clear) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', keyBuf, iv);
  c.setAAD(Buffer.from(ID));
  const out = Buffer.concat([c.update(clear), c.final(), c.getAuthTag()]);
  return Buffer.concat([Buffer.from('RBCPK002'), iv, out]);
}

const OLD = `    const tinted = tintFOXColors(state.current.away.color, state.current.home.color);
    if (tinted) ctx.drawImage(tinted, FOX_X, FOX_Y);
    ctx.drawImage(state.fox.backing, FOX_X, FOX_Y);
    // Keep the team-colored strip flat and even. The old overlay texture added
    // playbook lines and grain that looked like noise/compression artifacts.
    // Text, scores, footer, arrows and logos are separate layers below.`;
const NEW = `    const tinted = tintFOXColors(state.current.away.color, state.current.home.color);
    if (tinted) ctx.drawImage(tinted, FOX_X, FOX_Y);
    ctx.drawImage(state.fox.backing, FOX_X, FOX_Y);
    // Darken the solid team-colored strip with the original FOX pattern art.
    // The strip itself stays a clean team color, with no purple/green specks.
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(state.fox.overlayMultiply, FOX_X, FOX_Y);
    ctx.restore();`;

function patch(src) {
  if (!src.includes(OLD)) throw new Error('flat FOX block not found');
  return src.replace(OLD, NEW);
}

const results = {};
for (const [label, m, isLegacy] of [['primary', meta, false], ['legacy', meta.legacy, true]]) {
  let dec = decrypt(m.file);
  if (m.compressed) dec = zlib.gunzipSync(dec);
  const src = patch(dec.toString('utf8'));
  const clear = isLegacy ? Buffer.from(src, 'utf8') : zlib.gzipSync(Buffer.from(src, 'utf8'), { level: 9 });
  const packed = encrypt(clear);
  fs.writeFileSync('game-packs/' + m.file, packed);
  results[label] = { file: m.file, newBytes: packed.length };
}
console.log(results);

const idPos = html.indexOf('"' + ID + '": {');
const blockEnd = html.indexOf('\n                    }', idPos);
let block = html.slice(idPos, blockEnd);
let n = 0;
block = block.replace(/"bytes": \d+/g, () => '"bytes": ' + (++n === 1 ? results.primary.newBytes : results.legacy.newBytes));
if (n !== 2) throw new Error('expected 2 bytes fields, got ' + n);
fs.writeFileSync('index.html', html.slice(0, idPos) + block + html.slice(blockEnd));
console.log('index.html pack bytes updated');
