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

const OLD_LOAD = `      const files = await Promise.all([
        loadImageCandidates([FOX_ROOT + 'backing.png', FOX_ROOT + 'Backing.png'], 'FOX backing'),
        loadImageCandidates([FOX_ROOT + 'colors.png', FOX_ROOT + 'Colors.png'], 'FOX colors'),
        loadImageCandidates([FOX_ROOT + 'overlay.png', FOX_ROOT + 'Overlay.png'], 'FOX overlay'),
        loadImageCandidates([FOX_ROOT + 'awayarrow.png', FOX_ROOT + 'AwayArrow.png', FOX_ROOT + 'awaytimeout.png'], 'FOX away arrow'),
        loadImageCandidates([FOX_ROOT + 'homearrow.png', FOX_ROOT + 'HomeArrow.png', FOX_ROOT + 'hometimeout.png'], 'FOX home arrow')
      ]);`;
const NEW_LOAD = `      // Versioned URLs force a fresh copy after the FOX color-mask fix; stale
      // cached masks used to leave purple/green specks in the colored bar.
      const v = '?v=fox2';
      const files = await Promise.all([
        loadImageCandidates([FOX_ROOT + 'backing.png' + v, FOX_ROOT + 'Backing.png' + v], 'FOX backing'),
        loadImageCandidates([FOX_ROOT + 'colors.png' + v, FOX_ROOT + 'Colors.png' + v], 'FOX colors'),
        loadImageCandidates([FOX_ROOT + 'overlay.png' + v, FOX_ROOT + 'Overlay.png' + v], 'FOX overlay'),
        loadImageCandidates([FOX_ROOT + 'awayarrow.png' + v, FOX_ROOT + 'AwayArrow.png' + v, FOX_ROOT + 'awaytimeout.png' + v], 'FOX away arrow'),
        loadImageCandidates([FOX_ROOT + 'homearrow.png' + v, FOX_ROOT + 'HomeArrow.png' + v, FOX_ROOT + 'hometimeout.png' + v], 'FOX home arrow')
      ]);`;

const NEW_TINT = `  function tintFOXColors(awayHex, homeHex) {
    const layout = state.fox;
    if (!layout.colorsTemplate) return null;
    const key = awayHex + '/' + homeHex;
    if (layout.tintKey === key && layout.tinted) return layout.tinted;
    const w = layout.colorsTemplate.width || FOX_W;
    const h = layout.colorsTemplate.height || FOX_H;
    const image = layout.colorsTemplate.getContext('2d', { willReadFrequently: true })
      .getImageData(0, 0, w, h);
    const away = rgb(awayHex) || [178, 9, 55];
    const home = rgb(homeHex) || [4, 36, 76];
    const data = image.data;
    // The mask only defines where the bar is opaque; its two sides meet at
    // x=266 of 528. Recolor EVERY opaque pixel by side instead of matching
    // template colors, so noisy masks or color-profile shifts cannot leave
    // purple/green specks in the team-colored bar. Alpha is kept unchanged.
    const split = Math.round(w * 266 / 528);
    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) continue;
      const x = (i / 4) % w;
      const c = x < split ? away : home;
      data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2];
    }
    const out = makeCanvas(w, h);
    out.getContext('2d').putImageData(image, 0, 0);
    layout.tinted = out;
    layout.tintKey = key;
    return out;
  }
`;

function patch(src) {
  if (!src.includes(OLD_LOAD)) throw new Error('old FOX loader block not found');
  src = src.replace(OLD_LOAD, NEW_LOAD);
  const start = src.indexOf('  function tintFOXColors(awayHex, homeHex) {');
  const end = src.indexOf("  // CBS's overlay shades both colored sides", start);
  if (start < 0 || end < 0) throw new Error('old tintFOXColors block not found');
  return src.slice(0, start) + NEW_TINT + '\n' + src.slice(end);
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
