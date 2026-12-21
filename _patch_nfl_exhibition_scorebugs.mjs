import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const ID = 'p04302ef5d95a888b621d74b3e7b4ca7bb11a07923de24ea434700fcf38e5310a';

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
  return JSON.parse(html.slice(open, end + 1));
}

const html0 = fs.readFileSync('index.html', 'utf8');
const config = readConfig(html0);
const keyBuf = Buffer.from(config.key, 'base64');
const meta = config.packs[ID];
if (!meta) throw new Error('missing pack ' + ID);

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

const pairs = [
  [`  function proScorebug(controller) {
    if (!proMatch(controller)) return '';
    return window.RBC27FranchiseMatch?.scorebug?.() || 'nflespn';
  }`,
`  const NFL_BROADCASTS = ['nflespn', 'cbs', 'nflfox'];
  function proSimpleScorebugSelected() {
    const manager = instance(0x00000062);
    if (!manager || manager.gmlmap_options == null || manager.gmlmap_options === -1) return false;
    const option = mapGet(manager.gmlmap_options, 'op_scorebug');
    return option !== undefined && option !== null && numeric(option, 1) === 0;
  }
  function proExhibitionKey(controller) {
    const teams = controller?.gmlteam;
    if (!Array.isArray(teams) || teams.length < 2) return '';
    return str(mapGet(teams[0], 'uid')) + '@' + str(mapGet(teams[1], 'uid')) + ':' + str(controller?.id ?? '');
  }
  function proScorebug(controller) {
    if (!proMatch(controller)) return '';
    const dynasty = window.RBC27FranchiseMatch?.scorebug?.();
    if (dynasty) return dynasty;
    // Offline NFL exhibition uses the same choices as NFL Dynasty: the stock
    // SIMPLE bar when selected, otherwise one NFL broadcast picked per matchup.
    if (proSimpleScorebugSelected()) return 'rb';
    const key = proExhibitionKey(controller);
    if (!state.proExhibition || state.proExhibition.key !== key) {
      state.proExhibition = { key, style: NFL_BROADCASTS[Math.floor(Math.random() * NFL_BROADCASTS.length)] };
    }
    return state.proExhibition.style;
  }`],
  [`    forcedScorebug: '',
    fixtureRecords: null,`,
`    forcedScorebug: '',
    proExhibition: null,
    fixtureRecords: null,`],
  [`      state.element.style.display = 'none';
      state.current = null;
      state.matchup = '';
      state.fixtureRecords = null;
      resetScoreAnimations();
      return;
    }
    state.current = gameSnapshot(controller, manager);
    if (!state.current) {
      state.element.style.display = 'none';
      resetScoreAnimations();
      return;
    }`,
`      state.element.style.display = 'none';
      state.current = null;
      state.matchup = '';
      state.proExhibition = null;
      state.fixtureRecords = null;
      resetScoreAnimations();
      return;
    }
    state.current = gameSnapshot(controller, manager);
    if (!state.current) {
      state.element.style.display = 'none';
      state.proExhibition = null;
      resetScoreAnimations();
      return;
    }`],
  [`  const SCOREBUG_BUILD = 'rbc27-cfp-20261219';`,
`  const SCOREBUG_BUILD = 'rbc27-nfl-exh-20261220';`]
];

let src = decrypt(meta.file);
if (meta.compressed) src = zlib.gunzipSync(src);
src = src.toString('utf8');
for (const [oldText, newText] of pairs) {
  if (!src.includes(oldText)) throw new Error('block not found: ' + oldText.slice(0, 80).replace(/\n/g, ' '));
  src = src.replace(oldText, newText);
}

const results = {};
for (const [label, m, isLegacy] of [['primary', meta, false], ['legacy', meta.legacy, true]]) {
  const clear = isLegacy ? Buffer.from(src, 'utf8') : zlib.gzipSync(Buffer.from(src, 'utf8'), { level: 9 });
  const packed = encrypt(clear);
  const newFile = crypto.createHash('sha256').update(packed).digest('hex') + '.rbcpack';
  fs.writeFileSync('game-packs/' + newFile, packed);
  results[label] = { file: newFile, oldFile: m.file, newBytes: packed.length };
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
if (n !== 2) throw new Error('expected 2 bytes fields, got ' + n);
fs.writeFileSync('index.html', html.slice(0, idPos) + block + html.slice(blockEnd));
fs.writeFileSync('_dec/' + ID + '.js', src);
console.log('index.html pack file/bytes updated');
