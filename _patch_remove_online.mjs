import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const HOME_ID = 'p9f66610cae812eb58c6a2ffda78a0a3134ddf1d4b8b92fdb29a7f13b21829457';
const ONLINE_PACKS = [
  'p1c58e985db2f13ffe778edd2a0d1a176cd33547cada123f87de57b57219f7b61',
  'pb292cb259bb6e0b3841b167fcbdf165ea4d0051a661276fdef1615b63a8cd0db'
];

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
  return Buffer.concat([Buffer.from('RBCPK002'), iv, c.update(clear), c.final(), c.getAuthTag()]);
}

function repack(id, src) {
  const meta = config.packs[id];
  if (!meta) throw new Error('missing pack ' + id);
  const results = {};
  for (const [label, m, isLegacy] of [['primary', meta, false], ['legacy', meta.legacy, true]]) {
    const clear = isLegacy ? Buffer.from(src, 'utf8') : zlib.gzipSync(Buffer.from(src, 'utf8'), { level: 9 });
    const packed = encrypt(id, clear);
    const newFile = crypto.createHash('sha256').update(packed).digest('hex') + '.rbcpack';
    fs.writeFileSync('game-packs/' + newFile, packed);
    results[label] = { file: newFile, newBytes: packed.length };
  }
  let html = fs.readFileSync('index.html', 'utf8');
  const idPos = html.indexOf('"' + id + '": {');
  const blockEnd = html.indexOf('\n                    }', idPos);
  let block = html.slice(idPos, blockEnd);
  block = block.replace(/"file": "[^"]+"/g, (m, off) => {
    const count = (block.slice(0, off).match(/"file": "/g) || []).length;
    return '"file": "' + (count === 0 ? results.primary.file : results.legacy.file) + '"';
  });
  let n = 0;
  block = block.replace(/"bytes": \d+/g, () => '"bytes": ' + (++n === 1 ? results.primary.newBytes : results.legacy.newBytes));
  if (n !== 2) throw new Error('expected 2 bytes fields in ' + id + ', got ' + n);
  fs.writeFileSync('index.html', html.slice(0, idPos) + block + html.slice(blockEnd));
  fs.writeFileSync('_dec/' + id + '.js', src);
  console.log(id, results);
}

// ---- Home menu: remove the ONLINE tab, tile, page and handlers ----------
{
  const id = HOME_ID;
  const meta = config.packs[id];
  let dec = decrypt(id, meta.file);
  if (meta.compressed) dec = zlib.gunzipSync(dec);
  let src = dec.toString('utf8');
  const before = src;
  const R = (a, b) => {
    if (!src.includes(a)) throw new Error('home block not found: ' + a.slice(0, 80).replace(/\n/g, ' '));
    src = src.replace(a, b);
  };

  R('      tile("rbh-online", \'data-tab="online"\', 250, 140, 104, 84, \'<span class="rbh-art">1v1</span>\' + big("ONLINE") + sub("HEAD 2 HEAD")) +\n', '');

  R(`  const onlinePage =
    '<div class="rbh-page" data-page="online">' +
      tile("rbh-quick", 'data-online="random"', 14, 48, 222, 112, '<span class="rbh-huge">1v1</span>' + big("QUICK MATCH") + sub("FIND AN OPPONENT", "rbh-online-count")) +
      tile("rbh-host", 'data-online="host"', 244, 48, 222, 52, big("PRIVATE GAME") + sub("HOST A GAME FOR A FRIEND")) +
      tile("rbh-join", 'data-online="join"', 244, 108, 222, 52, big("JOIN BY CODE") + sub("ENTER A FRIEND'S CODE")) +
      tile("rbh-board", 'data-online="leaderboard"', 14, 170, 144, 54, big("RECORDS") + sub("LEADERBOARD")) +
      tile("rbh-ranked", 'data-soon="RANKED"', 168, 170, 144, 54, big("RANKED") + sub("COMING SOON"), "rbc-ui-off") +
      tile("rbh-leagues", 'data-soon="LEAGUES"', 322, 170, 144, 54, big("LEAGUES") + sub("ONLINE DYNASTY"), "rbc-ui-off") +
      bottom(true) +
      // Your online name and record (online/head2head.js owns both); tap to edit.
      '<button type="button" class="rbc-ui-btn rbh-h2h-name" id="rbh-h2h-name" data-online="name" style="' + at(322, 232, 144, 30) + '">' +
        '<span id="rbh-h2h-user">USERNAME</span><span class="rbh-sub" id="rbh-h2h-rec">TAP TO SET</span></button>' +
    "</div>";

`, '');

  R('        [["home", "HOME", 62], ["play", "PLAY", 58], ["online", "ONLINE", 70], ["extras", "EXTRAS", 70]]',
    '        [["home", "HOME", 62], ["play", "PLAY", 58], ["extras", "EXTRAS", 70]]');

  R('      homePage + playPage + onlinePage + extrasPage +',
    '      homePage + playPage + extrasPage +');

  R(`  // ONLINE tab: name, record and players online from online/head2head.js.
  let onlineAsk = 0;
  function refreshOnline() {
    const h2h = window.RBC27Online;
    if (!h2h || typeof h2h.summary !== "function") return;
    const ask = ++onlineAsk;
    const s = h2h.summary();
    const paint = (info) => {
      if (ask !== onlineAsk) return;
      $("rbh-h2h-user").textContent = info.username || "SET USERNAME";
      $("rbh-h2h-rec").textContent = !info.username ? "NEEDED TO PLAY" : info.record ? "RECORD " + info.record : "TAP TO EDIT";
      if (info.online !== undefined) $("rbh-online-count").textContent = info.online || "FIND AN OPPONENT";
    };
    paint({ username: s.username });
    s.done.then(paint).catch(() => {});
  }

`, '');

  R('    if (tab === "online" && state.visible) refreshOnline();\n', '');
  R('    if (state.tab === "online") refreshOnline();\n', '');

  R(`  function openHeadToHead(go) {
    if(collegeLocked()){lockCollege();return;}
    if (!window.RBC27Online || typeof window.RBC27Online.open !== "function") {
      toast("HEAD 2 HEAD IS NOT AVAILABLE ON THIS BUILD");
      return;
    }
    hide();
    state.away = "h2h";
    window.RBC27Online.open(go);
  }

`, '');

  R(`  window.addEventListener("rbc27-online-closed", () => {
    if (state.away === "h2h") { state.away = null; show(); }
  });
`, '');

  R('    const on = near("[data-online]");\n    if (on) { openHeadToHead(on.dataset.online); return; }\n', '');

  R('    "#rbc-home .rbh-h2h-name{flex-direction:column;line-height:" + gp(11) + "!important}",\n    "#rbc-home .rbh-h2h-name>span{max-width:100%;overflow:hidden;white-space:nowrap}",\n', '');

  R('    tab: "home",        // home | play | online | extras',
    '    tab: "home",        // home | play | extras');
  R('    away: null,         // "exhibition" | "h2h" | "options" while a mode opened from here runs',
    '    away: null,         // "exhibition" | "options" while a mode opened from here runs');

  if (src === before) throw new Error('home patch did not change anything');
  repack(id, src);
}

// ---- Online H2H scripts: remove the lobby and online gameplay bridge ----
for (const id of ONLINE_PACKS) {
  if (!config.packs[id]) throw new Error('missing online pack ' + id);
  repack(id, '/* Online Head to Head removed from this build. */\n');
}

console.log('done');
