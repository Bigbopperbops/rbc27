import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const ID = 'p9f66610cae812eb58c6a2ffda78a0a3134ddf1d4b8b92fdb29a7f13b21829457';
function readConfig(html) {
  const s = html.indexOf('startPackedGame({');
  const open = html.indexOf('{', s);
  let depth = 0, inStr = false, esc = false, end = -1;
  for (let i = open; i < html.length; i++) {
    const c = html[i];
    if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; }
    else if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) { end = i; break; } }
  }
  return JSON.parse(html.slice(open, end + 1));
}
const html0 = fs.readFileSync('index.html', 'utf8');
const config = readConfig(html0);
const keyBuf = Buffer.from(config.key, 'base64');
const meta = config.packs[ID];
if (!meta) throw new Error('missing pack');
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
  return Buffer.concat([Buffer.from('RBCPK002'), iv, c.update(clear), c.final(), c.getAuthTag()]);
}
let src = decrypt(meta.file);
if (meta.compressed) src = zlib.gunzipSync(src);
src = src.toString('utf8');
const before = src;
src = src.replace(
  '    optionsFresh: false, // Options opened before the new-dynasty intro finished',
  '    optionsFresh: false, // Options opened before the new-dynasty intro finished\n    restoreDetails: false, // waiting for the new-dynasty intro room to come back'
);
src = src.replace(
  `      if (caption === "MAIN MENU") {
        const fresh = state.optionsFresh;
        state.optionsFresh = false;
        state.away = null;
        if (fresh) gotoRoom(RM_DETAILS);
        return show();
      }`,
  `      if (caption === "MAIN MENU") {
        const fresh = state.optionsFresh;
        state.optionsFresh = false;
        state.away = null;
        if (fresh) { state.restoreDetails = true; gotoRoom(RM_DETAILS); }
        return show();
      }`
);
src = src.replace(
  `    state.optionsFresh = state.bootRoom === RM_DETAILS && !state.hubSeen;
    hide();`,
  `    state.optionsFresh = state.bootRoom === RM_DETAILS && !state.hubSeen;
    state.restoreDetails = false;
    hide();`
);
src = src.replace(
  `    if (state.away === "options" && room !== RM_OPTIONS && room >= 0) {
      state.away = null;
      const fresh = state.optionsFresh;
      state.optionsFresh = false;
      if (fresh) gotoRoom(RM_DETAILS);
      if (!state.visible) show();
      return;
    }
    if (room === RM_HOME) state.hubSeen = true;`,
  `    if (state.away === "options" && room !== RM_OPTIONS && room >= 0) {
      state.away = null;
      const fresh = state.optionsFresh;
      state.optionsFresh = false;
      if (fresh) { state.restoreDetails = true; gotoRoom(RM_DETAILS); }
      if (!state.visible) show();
      return;
    }
    if (state.restoreDetails) {
      if (room === RM_DETAILS) state.restoreDetails = false;
      else if (room !== RM_OPTIONS) gotoRoom(RM_DETAILS);
      return;
    }
    if (room === RM_HOME) state.hubSeen = true;`
);
if (src === before) throw new Error('home restore patch did not apply');
const results = {};
for (const [label, m, isLegacy] of [['primary', meta, false], ['legacy', meta.legacy, true]]) {
  const clear = isLegacy ? Buffer.from(src, 'utf8') : zlib.gzipSync(Buffer.from(src, 'utf8'), { level: 9 });
  const packed = encrypt(clear);
  const newFile = crypto.createHash('sha256').update(packed).digest('hex') + '.rbcpack';
  fs.writeFileSync('game-packs/' + newFile, packed);
  results[label] = { file: newFile, newBytes: packed.length };
}
console.log(ID, results);
let html = fs.readFileSync('index.html', 'utf8');
const idPos = html.indexOf('"' + ID + '": {');
const blockEnd = html.indexOf('\n                    }', idPos);
let block = html.slice(idPos, blockEnd);
block = block.replace(/"file": "[^"]+"/g, (m, off) => {
  const count = (block.slice(0, off).match(/"file": "/g) || []).length;
  return '"file": "' + (count === 0 ? results.primary.file : results.legacy.file) + '"';
});
let n = 0;
block = block.replace(/"bytes": \d+/g, () => '"bytes": ' + (++n === 1 ? results.primary.newBytes : results.legacy.newBytes));
if (n !== 2) throw new Error('expected 2 bytes fields');
fs.writeFileSync('index.html', html.slice(0, idPos) + block + html.slice(blockEnd));
fs.writeFileSync('_dec/' + ID + '.js', src);
