import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const DYNAMIC_ID = 'p5b891c2292889605f15842ea5dd27ab2b5706330ca3bed87879a3582094b8ebe';
const ENGINE_ID = 'p797e7dd6b3258113143cb5c05b855c3a5586fbffad568d4c4b0789d99ab3fc98';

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
  const out = Buffer.concat([c.update(clear), c.final(), c.getAuthTag()]);
  return Buffer.concat([Buffer.from('RBCPK002'), iv, out]);
}

const jobs = [
  {
    id: DYNAMIC_ID,
    pairs: [[
`      var rgb = d[i] * 65536 + d[i+1] * 256 + d[i+2];
      if (rgb !== 0xff00ff && rgb !== 0x800080) continue;
      var shade = rgb === 0x800080 ? 0.67 : 1;`,
`      // Shirt templates are pink (#FF00FF) with a #800080 shadow. Accept
      // nearby magenta shades too, so a colour-managed canvas cannot leave
      // raw pink outfits in the stands.
      var r = d[i], g = d[i+1], b = d[i+2];
      if (!(r > 90 && b > 90 && g < Math.min(r, b) * 0.65 && Math.abs(r - b) < 70)) continue;
      var shade = (r + b) * 0.5 < 170 ? 0.67 : 1;`
    ]]
  },
  {
    id: ENGINE_ID,
    pairs: [[
`    if (rgb!==0x8080FF && rgb!==0xDF7126 &&
        rgb!==0xFF00FF && rgb!==0x800080) continue;`,
`    var pr=pixels[p], pg=pixels[p+1], pb=pixels[p+2];
    // Accept nearby template shades too, so a colour-managed canvas cannot
    // leave raw pink/blue outfits in the crowd. Pink shirts use FF00FF with
    // an 800080 shadow; blue shirts use 8080FF with a DF7126 shadow.
    var isPink=pr>90 && pb>90 && pg<Math.min(pr,pb)*0.65 && Math.abs(pr-pb)<70;
    var isBlue=pb>150 && pb-Math.max(pr,pg)>55 && Math.abs(pr-pg)<60;
    var isOrange=pr>180 && Math.abs(pg-pr*0.507)<22 && Math.abs(pb-pr*0.17)<18;
    if (!isPink && !isBlue && !isOrange) continue;
    var isBlueShirt=isBlue || isOrange;
    var isDark=isOrange || (isPink && (pr+pb)*0.5<170);`
    ], [
`    } else c=(rgb===0x8080FF || rgb===0xDF7126)?theme.primary:theme.secondary;`,
`    } else c=isBlueShirt?theme.primary:theme.secondary;`
    ], [
`    if (rgb===0x800080 || rgb===0xDF7126) c=rb_crowd_shade(c,0.67);`,
`    if (isDark) c=rb_crowd_shade(c,0.67);`
    ]]
  }
];

let html = html0;
for (const job of jobs) {
  const meta = config.packs[job.id];
  if (!meta) throw new Error('missing pack ' + job.id);
  let src = decrypt(job.id, meta.file);
  if (meta.compressed) src = zlib.gunzipSync(src);
  src = src.toString('utf8');
  for (const [oldText, newText] of job.pairs) {
    if (!src.includes(oldText)) throw new Error(job.id + ' block not found: ' + oldText.slice(0, 80).replace(/\n/g, ' '));
    src = src.replace(oldText, newText);
  }
  const results = {};
  for (const [label, m, isLegacy] of [['primary', meta, false], ['legacy', meta.legacy, true]]) {
    const clear = isLegacy ? Buffer.from(src, 'utf8') : zlib.gzipSync(Buffer.from(src, 'utf8'), { level: 9 });
    const packed = encrypt(job.id, clear);
    const newFile = crypto.createHash('sha256').update(packed).digest('hex') + '.rbcpack';
    fs.writeFileSync('game-packs/' + newFile, packed);
    results[label] = { file: newFile, oldFile: m.file, newBytes: packed.length };
  }
  console.log(job.id, JSON.stringify(results));

  const idPos = html.indexOf('"' + job.id + '": {');
  const blockEnd = html.indexOf('\n                    }', idPos);
  let block = html.slice(idPos, blockEnd);
  block = block.replace(/"file": "[^"]+"/g, (m, off) => {
    const count = (block.slice(0, off).match(/"file": "/g) || []).length;
    return '"file": "' + (count === 0 ? results.primary.file : results.legacy.file) + '"';
  });
  let n = 0;
  block = block.replace(/"bytes": \d+/g, () => '"bytes": ' + (++n === 1 ? results.primary.newBytes : results.legacy.newBytes));
  if (n !== 2) throw new Error('expected 2 bytes fields, got ' + n);
  html = html.slice(0, idPos) + block + html.slice(blockEnd);
  fs.writeFileSync('_dec/' + job.id + '.js', src);
}
fs.writeFileSync('index.html', html);
console.log('index.html pack file/bytes updated');
