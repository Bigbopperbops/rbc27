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

const pairs = [];

// ---- CW: recolor every opaque mask pixel by side (robust to noisy masks) ----
pairs.push([`    // The mask placeholders are pink (#EA51D6) and green (#32C94E). Accept
    // near-pink / near-green variants too, so a noisy cached mask is cleaned
    // instead of leaving specks. Neutral art, text and alpha are untouched.
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];
      if (alpha === 0) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const pinkish = r > 100 && b > 100 && g < r * 0.78 && g < b * 0.78;
      const greenish = g > 100 && g > r * 1.28 && g > b * 1.28;
      if (pinkish) {
        data[i] = away[0]; data[i + 1] = away[1]; data[i + 2] = away[2];
        recoloredAway++;
      } else if (greenish) {
        data[i] = home[0]; data[i + 1] = home[1]; data[i + 2] = home[2];
        recoloredHome++;
      }
      // Alpha is intentionally unmodified for every pixel, including corners.
    }`, `    // CW's mask has no neutral art: every opaque pixel belongs to a side.
    // Recolor all of them by x position so any noisy purple/green speckle
    // becomes the team color. Alpha is left untouched.
    const maskW = layout.colorsTemplate.width;
    const splitX = maskW / 2;
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];
      if (alpha === 0) continue;
      const x = (i / 4) % maskW;
      const side = x < splitX ? away : home;
      data[i] = side[0]; data[i + 1] = side[1]; data[i + 2] = side[2];
      if (x < splitX) recoloredAway++; else recoloredHome++;
    }`]);

// ---- CW overlay: strip chroma noise from grayscale art; keep orange art ----
pairs.push([`      const isOrange = r > 180 && g > 40 && b < 90 && g < 170;
      const target = isOrange ? normalImg.data : multImg.data;
      target[i] = r; target[i+1] = g; target[i+2] = b; target[i+3] = a;`, `      const isOrange = r > 180 && g > 40 && b < 90 && g < 170;
      const target = isOrange ? normalImg.data : multImg.data;
      if (isOrange) {
        target[i] = r; target[i+1] = g; target[i+2] = b; target[i+3] = a;
      } else {
        // The CW overlay is grayscale. Flatten any color compression noise
        // so multiply cannot add speckles to the team bars.
        const lum = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
        target[i] = lum; target[i+1] = lum; target[i+2] = lum; target[i+3] = a;
      }`]);

// ---- Bump CW asset versions so browsers refetch clean files ----
pairs.push([`        CW_ROOT + 'overlay.png?v=cw6', CW_ROOT + 'Overlay.png?v=cw6', CW_ROOT + 'cw_overlay.png?v=cw6', CW_ROOT + 'CW_overlay.png?v=cw6'
      ], 'cw overlay');
      const colors = await loadImageCandidates([
        CW_ROOT + 'colors.png?v=cw6', CW_ROOT + 'Colors.png?v=cw6', CW_ROOT + 'cw_colors.png?v=cw6', CW_ROOT + 'CW_colors.png?v=cw6', CW_ROOT + 'color.png?v=cw6'
      ], 'cw colors');
      const backing = await loadImageCandidates([
        CW_ROOT + 'backing.png', CW_ROOT + 'Backing.png', CW_ROOT + 'cw_backing.png', CW_ROOT + 'CW_backing.png', CW_ROOT + 'background.png'`, `        CW_ROOT + 'overlay.png?v=cw7', CW_ROOT + 'Overlay.png?v=cw7', CW_ROOT + 'cw_overlay.png?v=cw7', CW_ROOT + 'CW_overlay.png?v=cw7'
      ], 'cw overlay');
      const colors = await loadImageCandidates([
        CW_ROOT + 'colors.png?v=cw7', CW_ROOT + 'Colors.png?v=cw7', CW_ROOT + 'cw_colors.png?v=cw7', CW_ROOT + 'CW_colors.png?v=cw7', CW_ROOT + 'color.png?v=cw7'
      ], 'cw colors');
      const backing = await loadImageCandidates([
        CW_ROOT + 'backing.png?v=cw7', CW_ROOT + 'Backing.png?v=cw7', CW_ROOT + 'cw_backing.png?v=cw7', CW_ROOT + 'CW_backing.png?v=cw7', CW_ROOT + 'background.png?v=cw7'`]);

function patch(src) {
  for (const [oldText, newText] of pairs) {
    if (!src.includes(oldText)) throw new Error('patch block not found: ' + oldText.slice(0, 90).replace(/\n/g, ' '));
    src = src.replace(oldText, newText);
  }
  return src;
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
