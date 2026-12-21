import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const SETTINGS_ID = 'pdc8d152e984f876c2244089c26c62ee91ab90c091928a7b68ec3bf76bda0e9ae';
const SCOREBUG_ID = 'p04302ef5d95a888b621d74b3e7b4ca7bb11a07923de24ea434700fcf38e5310a';

function readConfig(html) {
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

function updatePack(id, pairs) {
  const meta = config.packs[id];
  if (!meta) throw new Error('missing pack ' + id);
  const results = {};
  for (const [label, m, isLegacy] of [['primary', meta, false], ['legacy', meta.legacy, true]]) {
    let dec = decrypt(id, m.file);
    if (m.compressed) dec = zlib.gunzipSync(dec);
    let src = dec.toString('utf8');
    for (const [oldText, newText] of pairs) {
      if (!src.includes(oldText)) throw new Error(id + ' block not found: ' + oldText.slice(0, 80).replace(/\n/g, ' '));
      src = src.replace(oldText, newText);
    }
    const clear = isLegacy ? Buffer.from(src, 'utf8') : zlib.gzipSync(Buffer.from(src, 'utf8'), { level: 9 });
    const packed = encrypt(id, clear);
    fs.writeFileSync('game-packs/' + m.file, packed);
    results[label] = { file: m.file, oldBytes: m.bytes, newBytes: packed.length };
  }
  console.log(id, results);

  let html = fs.readFileSync('index.html', 'utf8');
  const idPos = html.indexOf('"' + id + '": {');
  const blockEnd = html.indexOf('\n                    }', idPos);
  let block = html.slice(idPos, blockEnd);
  let n = 0;
  block = block.replace(/"bytes": \d+/g, () => '"bytes": ' + (++n === 1 ? results.primary.newBytes : results.legacy.newBytes));
  if (n !== 2) throw new Error('expected 2 bytes fields in ' + id + ', got ' + n);
  fs.writeFileSync('index.html', html.slice(0, idPos) + block + html.slice(blockEnd));
}

const settingsPairs = [[
`  var LEVELS = {
    scorebugSize: {key: "rb_set_scorebug_size", labels: ["SMALL", "MEDIUM", "LARGE"], def: 1}
  };`,
`  var LEVELS = {
    scorebugSize: {key: "rb_set_scorebug_size", labels: ["SMALL", "MEDIUM", "LARGE"], def: 1},
    scorebugNetwork: {key: "rb_set_scorebug_network", labels: ["AUTO", "ABC", "ESPN", "CW", "FOX", "CBS", "NBC", "CFP"], def: 0}
  };`
], [
`    {slot: "ScoreSize", name: "SCOREBUG\\nSIZE", value: function () { return levelLabel("scorebugSize"); }, click: cycleLevel("scorebugSize"),
      x: RIGHT_X, y: DAY_Y[1], when: broadcastScorebug},`,
`    {slot: "ScoreSize", name: "SCOREBUG\\nSIZE", value: function () { return levelLabel("scorebugSize"); }, click: cycleLevel("scorebugSize"),
      x: RIGHT_X, y: DAY_Y[1], when: broadcastScorebug},
    // GAME DAY page: choose the broadcast network, or AUTO for the live pick.
    {slot: "Network", name: "NETWORK", value: function () { return levelLabel("scorebugNetwork"); }, click: cycleLevel("scorebugNetwork"),
      x: LEFT_X, y: DAY_Y[4], when: broadcastScorebug},`
]];

const scorebugPairs = [[
`  function selectedScorebug(controller, manager = instance(0x00000062)) {`,
`  const SCOREBUG_NETWORKS = ['', 'abc', 'espn', 'cw', 'fox', 'cbs', 'nbc', 'cfp'];
  function chosenScorebugNetwork() {
    if (window.RBC27.online()) return '';
    try {
      const index = Number(window.RBC27Settings?.level?.('scorebugNetwork'));
      return SCOREBUG_NETWORKS[index] || '';
    } catch (_) { return ''; }
  }
  function selectedScorebug(controller, manager = instance(0x00000062)) {`
], [
`    const pro=proScorebug(controller);
    if (pro) return pro;
    if (highSchoolMatch(controller)) return 'cbs';`,
`    const pro=proScorebug(controller);
    if (pro) return pro;
    // The player's NETWORK setting overrides automatic picks offline.
    const chosen = chosenScorebugNetwork();
    if (!forced && chosen) return chosen;
    if (highSchoolMatch(controller)) return 'cbs';`
], [
`        forcedScorebug: state.forcedScorebug,
        autoScorebug: selectedScorebug(instance(0x00000069)),`,
`        forcedScorebug: state.forcedScorebug,
        chosenNetwork: chosenScorebugNetwork(),
        autoScorebug: selectedScorebug(instance(0x00000069)),`
]];

updatePack(SETTINGS_ID, settingsPairs);
updatePack(SCOREBUG_ID, scorebugPairs);
