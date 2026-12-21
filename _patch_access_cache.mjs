import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const PACKS = {
  home: 'p9f66610cae812eb58c6a2ffda78a0a3134ddf1d4b8b92fdb29a7f13b21829457',
  settings: 'pdc8d152e984f876c2244089c26c62ee91ab90c091928a7b68ec3bf76bda0e9ae',
  scorebug: 'p04302ef5d95a888b621d74b3e7b4ca7bb11a07923de24ea434700fcf38e5310a'
};

function readConfig(html) {
  const s = html.indexOf('startPackedGame({');
  const open = html.indexOf('{', s);
  let depth = 0, inStr = false, esc = false, end = -1;
  for (let i = open; i < html.length; i++) {
    const c = html[i];
    if (inStr) {
      if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false;
    } else if (c === '"') inStr = true;
    else if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) { end = i; break; } }
  }
  return { config: JSON.parse(html.slice(open, end + 1)), open, end };
}

const html0 = fs.readFileSync('index.html', 'utf8');
const { config } = readConfig(html0);
const keyBuf = Buffer.from(config.key, 'base64');

function decrypt(id, file) {
  const buf = fs.readFileSync('game-packs/' + file);
  const ct = buf.subarray(20);
  const d = crypto.createDecipheriv('aes-256-gcm', keyBuf, buf.subarray(8, 20));
  d.setAAD(Buffer.from(id));
  d.setAuthTag(ct.subarray(ct.length - 16));
  return Buffer.concat([d.update(ct.subarray(0, ct.length - 16)), d.final()]);
}
function encrypt(id, clear) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', keyBuf, iv);
  c.setAAD(Buffer.from(id));
  const out = Buffer.concat([c.update(clear), c.final(), c.getAuthTag()]);
  return Buffer.concat([Buffer.from('RBCPK002'), iv, out]);
}
function clearText(meta, isLegacy) {
  let dec = decrypt(meta.id, meta.file);
  if (meta.compressed) dec = zlib.gunzipSync(dec);
  return dec.toString('utf8');
}
function repack(id, src) {
  const meta = config.packs[id];
  if (!meta) throw new Error('missing pack ' + id);
  const results = {};
  for (const [label, m, isLegacy] of [['primary', meta, false], ['legacy', meta.legacy, true]]) {
    const clear = isLegacy ? Buffer.from(src, 'utf8') : zlib.gzipSync(Buffer.from(src, 'utf8'), { level: 9 });
    const packed = encrypt(id, clear);
    const hash = crypto.createHash('sha256').update(packed).digest('hex');
    const newFile = hash + '.rbcpack';
    fs.writeFileSync('game-packs/' + newFile, packed);
    results[label] = { file: newFile, oldFile: m.file, newBytes: packed.length };
  }
  console.log(id, results);

  let html = fs.readFileSync('index.html', 'utf8');
  const idPos = html.indexOf('"' + id + '": {');
  const blockEnd = html.indexOf('\n                    }', idPos);
  let block = html.slice(idPos, blockEnd);
  block = block.replace(/"file": "[^"]+"/g, (m, off) => {
    const before = block.slice(0, off);
    const count = (before.match(/"file": "/g) || []).length;
    return '"file": "' + (count === 0 ? results.primary.file : results.legacy.file) + '"';
  });
  let n = 0;
  block = block.replace(/"bytes": \d+/g, () => '"bytes": ' + (++n === 1 ? results.primary.newBytes : results.legacy.newBytes));
  if (n !== 2) throw new Error('expected 2 bytes fields in ' + id + ', got ' + n);
  fs.writeFileSync('index.html', html.slice(0, idPos) + block + html.slice(blockEnd));
  config.packs[id] = { ...meta, ...results.primary, bytes: results.primary.newBytes, legacy: { ...meta.legacy, ...results.legacy, bytes: results.legacy.newBytes } };
  const updated = readConfig(fs.readFileSync('index.html', 'utf8')).config;
  config.packs[id] = updated.packs[id];
}

// Home: allow Options before a dynasty starts, and return to the intro room.
{
  const id = PACKS.home;
  const meta = config.packs[id];
  let src = clearText({ ...meta, id }, false);
  const before = src;
  src = src.replace(
    '    away: null,         // "exhibition" | "h2h" | "options" while a mode opened from here runs',
    '    away: null,         // "exhibition" | "h2h" | "options" while a mode opened from here runs\n    optionsFresh: false, // Options opened before the new-dynasty intro finished'
  );
  src = src.replace(
    `      if (caption === "MAIN MENU") return show();`,
    `      if (caption === "MAIN MENU") {
        const fresh = state.optionsFresh;
        state.optionsFresh = false;
        state.away = null;
        if (fresh) gotoRoom(RM_DETAILS);
        return show();
      }`
  );
  src = src.replace(
    `    // A brand-new dynasty is still in its intro (rm_details); Options would
    // drop it on the hub before a school is picked.
    if (state.bootRoom === RM_DETAILS && !state.hubSeen) { toast("START YOUR DYNASTY FIRST"); return; }
    hide();
    state.away = "options";
    if (!gotoRoom(RM_OPTIONS)) { state.away = null; show(); }`,
    `    // Options must be usable before a dynasty starts (for example, to pick
    // the scorebug for an exhibition). Remember to restore the intro room.
    state.optionsFresh = state.bootRoom === RM_DETAILS && !state.hubSeen;
    hide();
    state.away = "options";
    if (!gotoRoom(RM_OPTIONS)) { state.optionsFresh = false; state.away = null; show(); }`
  );
  src = src.replace(
    `    if (state.away === "options" && room !== RM_OPTIONS && room >= 0) {
      state.away = null;
      if (!state.visible) show();
    }
    if (room === RM_HOME) state.hubSeen = true;`,
    `    if (state.away === "options" && room !== RM_OPTIONS && room >= 0) {
      state.away = null;
      const fresh = state.optionsFresh;
      state.optionsFresh = false;
      if (fresh) gotoRoom(RM_DETAILS);
      if (!state.visible) show();
      return;
    }
    if (room === RM_HOME) state.hubSeen = true;`
  );
  if (src === before) throw new Error('home patch did not apply');
  repack(id, src);
  fs.writeFileSync('_dec/' + id + '.js', src);
}

// Re-encrypt settings and scorebug with cache-busting file names too.
for (const key of ['settings', 'scorebug']) {
  const id = PACKS[key];
  const meta = config.packs[id];
  const src = clearText({ ...meta, id }, false);
  repack(id, src);
}
