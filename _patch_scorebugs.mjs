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

// ---- Generic clean two-team mask recolor -------------------------------
pairs.push([`  function tintSingleTemplate(templateCanvas, teamHex, expect) {`, `  // Recolor a two-team mask by x position. Every opaque pixel gets a clean
  // team color and alpha stays unchanged, so noisy or color-shifted masks
  // cannot leave old placeholder specks in the bar.
  function recolorSideMask(template, w, h, awayHex, homeHex, split) {
    if (!template) return null;
    const image = template.getContext('2d', { willReadFrequently: true })
      .getImageData(0, 0, w, h);
    const away = rgb(awayHex) || [178, 9, 55];
    const home = rgb(homeHex) || [4, 36, 76];
    const data = image.data;
    const sx = split == null ? w / 2 : split;
    const counts = [0, 0];
    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) continue;
      const side = ((i / 4) % w) < sx ? 0 : 1;
      const c = side ? home : away;
      data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2];
      counts[side]++;
    }
    const out = makeCanvas(w, h);
    out.getContext('2d').putImageData(image, 0, 0);
    return { canvas: out, counts };
  }

  function tintSingleTemplate(templateCanvas, teamHex, expect) {`]);

// ---- ESPN single-team possession templates -----------------------------
pairs.push([`    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) continue;
      const matches = !expect || (data[i] === expect[0] && data[i+1] === expect[1] && data[i+2] === expect[2]);
      if (matches) {
        data[i] = team[0]; data[i+1] = team[1]; data[i+2] = team[2];
      }
    }`, `    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) continue;
      // These templates are single-team masks: recolor every opaque pixel.
      data[i] = team[0]; data[i+1] = team[1]; data[i+2] = team[2];
    }`]);

// ---- ABC -----------------------------------------------------------------
pairs.push([`  function tintABCColors(awayHex, homeHex) {
    const layout = state.abc;
    if (!layout.colorsTemplate) return null;
    const key = awayHex + '/' + homeHex;
    if (layout.tintKey === key && layout.tinted) return layout.tinted;
    const image = layout.colorsTemplate.getContext('2d', { willReadFrequently: true })
      .getImageData(0, 0, W, ABC_H);
    const away = rgb(awayHex) || [178, 9, 55];
    const home = rgb(homeHex) || [4, 36, 76];
    const data = image.data;
    let awayCount = 0, homeCount = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) continue;
      if (data[i] === 208 && data[i + 1] === 0 && data[i + 2] === 255) {
        data[i] = away[0]; data[i+1] = away[1]; data[i+2] = away[2];
        awayCount++;
      } else if (data[i] === 51 && data[i + 1] === 202 && data[i + 2] === 78) {
        data[i] = home[0]; data[i+1] = home[1]; data[i+2] = home[2];
        homeCount++;
      }
    }
    const tinted = makeCanvas(W, ABC_H);
    tinted.getContext('2d').putImageData(image, 0, 0);
    layout.tinted = tinted;
    layout.tintKey = key;
    if (!awayCount || !homeCount) warn('ABC colors.png is missing the expected pink/green placeholders.');
    log('ABC recolored pixels:', awayCount, homeCount);
    return tinted;
  }`, `  function tintABCColors(awayHex, homeHex) {
    const layout = state.abc;
    if (!layout.colorsTemplate) return null;
    const key = awayHex + '/' + homeHex;
    if (layout.tintKey === key && layout.tinted) return layout.tinted;
    const recolored = recolorSideMask(layout.colorsTemplate, W, ABC_H, awayHex, homeHex, W / 2);
    if (!recolored) return null;
    layout.tinted = recolored.canvas;
    layout.tintKey = key;
    log('ABC recolored pixels:', recolored.counts[0], recolored.counts[1]);
    return layout.tinted;
  }`]);

// ---- ESPN main -----------------------------------------------------------
pairs.push([`  function tintESPNColors(awayHex, homeHex) {
    const layout = state.espn;
    if (!layout.colorsTemplate) return null;
    const key = awayHex + '/' + homeHex;
    if (layout.tintKey === key && layout.tinted) return layout.tinted;
    const image = layout.colorsTemplate.getContext('2d', { willReadFrequently: true })
.getImageData(0, 0, ESPN_W, ESPN_H);
    const away = rgb(awayHex) || [178, 9, 55];
    const home = rgb(homeHex) || [4, 36, 76];
    const data = image.data;
    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) continue;
      if (data[i] === 234 && data[i + 1] === 81 && data[i + 2] === 214) {
        data[i] = away[0]; data[i+1] = away[1]; data[i+2] = away[2];
      } else if (data[i] === 50 && data[i + 1] === 201 && data[i + 2] === 78) {
        data[i] = home[0]; data[i+1] = home[1]; data[i+2] = home[2];
      }
    }
    const tinted = makeCanvas(ESPN_W, ESPN_H);
    tinted.getContext('2d').putImageData(image, 0, 0);
    layout.tinted = tinted;
    layout.tintKey = key;
    return tinted;
  }`, `  function tintESPNColors(awayHex, homeHex) {
    const layout = state.espn;
    if (!layout.colorsTemplate) return null;
    const key = awayHex + '/' + homeHex;
    if (layout.tintKey === key && layout.tinted) return layout.tinted;
    const recolored = recolorSideMask(layout.colorsTemplate, ESPN_W, ESPN_H, awayHex, homeHex, ESPN_W / 2);
    if (!recolored) return null;
    layout.tinted = recolored.canvas;
    layout.tintKey = key;
    return layout.tinted;
  }`]);

// ---- CBS -----------------------------------------------------------------
pairs.push([`  function tintCBSColors(awayHex, homeHex, possession) {
    const cbs = state.cbs;
    const key = \`\${awayHex}/\${homeHex}/\${possession}\`;
    if (cbs.tinted && cbs.tintKey === key) return cbs.tinted;
    const image = cbs.colorsTemplate.getContext('2d', {willReadFrequently: true})
      .getImageData(0, 0, CBS_W, CBS_H);
    const away = rgb(awayHex) || [178,9,55];
    const home = rgb(homeHex) || [4,36,76];
    const possessed = possession === 1 ? home : away;
    const data = image.data;
    let awayCount = 0, homeCount = 0, possCount = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (!data[i+3]) continue;
      const r = data[i], g = data[i+1], b = data[i+2];
      let newColor = null;
      if (r === 234 && g === 81 && b === 214) { newColor = away; awayCount++; }
      else if (r === 50 && g === 201 && b === 78) { newColor = home; homeCount++; }
      else if (r === 255 && g === 8 && b === 0) { newColor = possessed; possCount++; }
      if (newColor) {
        data[i] = newColor[0]; data[i+1] = newColor[1]; data[i+2] = newColor[2];
      }
    }
    const canvas = makeCanvas(CBS_W, CBS_H);
    canvas.getContext('2d').putImageData(image, 0, 0);
    cbs.tintKey = key;
    cbs.tinted = canvas;
    cbs.recoloredCounts = [awayCount, homeCount, possCount];
    return canvas;
  }`, `  function tintCBSColors(awayHex, homeHex, possession) {
    const cbs = state.cbs;
    const key = \`\${awayHex}/\${homeHex}/\${possession}\`;
    if (cbs.tinted && cbs.tintKey === key) return cbs.tinted;
    const image = cbs.colorsTemplate.getContext('2d', {willReadFrequently: true})
      .getImageData(0, 0, CBS_W, CBS_H);
    const away = rgb(awayHex) || [178,9,55];
    const home = rgb(homeHex) || [4,36,76];
    const possessed = possession === 1 ? home : away;
    const data = image.data;
    const counts = [0, 0, 0];
    // The mask has three zones: away side, center possession strip, home side.
    // Recolor every opaque pixel by zone so old placeholder colors or noisy
    // mask pixels cannot show through. Alpha is kept unchanged.
    for (let i = 0; i < data.length; i += 4) {
      if (!data[i+3]) continue;
      const x = (i / 4) % CBS_W;
      const slot = x < 136 ? 0 : x >= 259 ? 1 : 2;
      const c = slot === 0 ? away : slot === 1 ? home : possessed;
      data[i] = c[0]; data[i+1] = c[1]; data[i+2] = c[2];
      counts[slot]++;
    }
    const canvas = makeCanvas(CBS_W, CBS_H);
    canvas.getContext('2d').putImageData(image, 0, 0);
    cbs.tintKey = key;
    cbs.tinted = canvas;
    cbs.recoloredCounts = counts;
    return canvas;
  }`]);

// ---- NBC -----------------------------------------------------------------
pairs.push([`  function tintNBCColors(awayHex, homeHex) {
    const nbc = state.nbc;
    const key = awayHex + '/' + homeHex;
    if (!nbc.colorsTemplate) return null;
    if (nbc.tintKey === key && nbc.tinted) return nbc.tinted;
    const frame = nbc.colorsTemplate.getContext('2d', {willReadFrequently:true}).getImageData(0,0,NBC_W,NBC_H);
    const away = rgb(awayHex) || [160, 0, 40];
    const home = rgb(homeHex) || [0, 45, 100];
    const d = frame.data;
    const counts = [0,0];
    for (let i=0;i<d.length;i+=4) {
      if (!d[i+3]) continue;
      if (d[i]===234 && d[i+1]===81 && d[i+2]===214) {
        d[i]=away[0];d[i+1]=away[1];d[i+2]=away[2];counts[0]++;
      } else if (d[i]===50 && d[i+1]===201 && d[i+2]===78) {
        d[i]=home[0];d[i+1]=home[1];d[i+2]=home[2];counts[1]++;
      }
    }
    const result = makeCanvas(NBC_W,NBC_H);
    result.getContext('2d').putImageData(frame,0,0);
    nbc.tintKey=key;
    nbc.tinted=result;
    nbc.recoloredCounts=counts;
    if (!counts[0] || !counts[1]) warn('NBC colors.png missing expected pink/green placeholders');
    return result;
  }`, `  function tintNBCColors(awayHex, homeHex) {
    const nbc = state.nbc;
    const key = awayHex + '/' + homeHex;
    if (!nbc.colorsTemplate) return null;
    if (nbc.tintKey === key && nbc.tinted) return nbc.tinted;
    const recolored = recolorSideMask(nbc.colorsTemplate, NBC_W, NBC_H, awayHex, homeHex, NBC_W / 2);
    if (!recolored) return null;
    nbc.tintKey = key;
    nbc.tinted = recolored.canvas;
    nbc.recoloredCounts = recolored.counts;
    return nbc.tinted;
  }`]);

// ---- CW: tolerate noisy masks while preserving non-mask art ------------
pairs.push([`    let recoloredAway = 0;
    let recoloredHome = 0;
    // The revised colors.png uses solid #EA51D6 and #32C94E.
    // Match exact template colors, NEVER flood-fill rectangular boundaries:
    // the new clipped corners have zero alpha and must stay transparent.
    // This also prevents recoloring art, text, shading, or accidental pixels.
    for (let i = 0; i < data.length; i += 4) {
      const alpha = data[i + 3];
      if (alpha === 0) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (r === 234 && g === 81 && b === 214) {
        data[i] = away[0]; data[i + 1] = away[1]; data[i + 2] = away[2];
        recoloredAway++;
      } else if (r === 50 && g === 201 && b === 78) {
        data[i] = home[0]; data[i + 1] = home[1]; data[i + 2] = home[2];
        recoloredHome++;
      }
      // Alpha is intentionally unmodified for every pixel, including corners.
    }`, `    let recoloredAway = 0;
    let recoloredHome = 0;
    // The mask placeholders are pink (#EA51D6) and green (#32C94E). Accept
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
    }`]);

// ---- Asset cache busting for all network graphics ----------------------
pairs.push([`        loadImageCandidates([ABC_ROOT + 'backing.png', ABC_ROOT + 'Backing.png'], 'ABC backing'),
        loadImageCandidates([ABC_ROOT + 'colors.png', ABC_ROOT + 'Colors.png'], 'ABC colors'),
        loadImageCandidates([ABC_ROOT + 'overlay.png', ABC_ROOT + 'Overlay.png'], 'ABC overlay'),
        loadImageCandidates([ABC_ROOT + 'awayarrow.png', ABC_ROOT + 'AwayArrow.png'], 'ABC awayarrow'),
        loadImageCandidates([ABC_ROOT + 'homearrow.png', ABC_ROOT + 'HomeArrow.png'], 'ABC homearrow')`, `        loadImageCandidates([ABC_ROOT + 'backing.png?v=clean2', ABC_ROOT + 'Backing.png?v=clean2'], 'ABC backing'),
        loadImageCandidates([ABC_ROOT + 'colors.png?v=clean2', ABC_ROOT + 'Colors.png?v=clean2'], 'ABC colors'),
        loadImageCandidates([ABC_ROOT + 'overlay.png?v=clean2', ABC_ROOT + 'Overlay.png?v=clean2'], 'ABC overlay'),
        loadImageCandidates([ABC_ROOT + 'awayarrow.png?v=clean2', ABC_ROOT + 'AwayArrow.png?v=clean2'], 'ABC awayarrow'),
        loadImageCandidates([ABC_ROOT + 'homearrow.png?v=clean2', ABC_ROOT + 'HomeArrow.png?v=clean2'], 'ABC homearrow')`]);

pairs.push([`        loadImageCandidates([ESPN_ROOT + 'backing.png', ESPN_ROOT + 'Backing.png'], 'ESPN backing'),
        loadImageCandidates([ESPN_ROOT + 'colors.png', ESPN_ROOT + 'color.png', ESPN_ROOT + 'Colors.png', ESPN_ROOT + 'Color.png'], 'ESPN colors'),
        loadImageCandidates([ESPN_ROOT + 'overlay.png', ESPN_ROOT + 'Overlay.png'], 'ESPN overlay'),
        loadImageCandidates([ESPN_ROOT + 'awayarrow.png', ESPN_ROOT + 'AwayArrow.png'], 'ESPN awayarrow'),
        loadImageCandidates([ESPN_ROOT + 'homearrow.png', ESPN_ROOT + 'HomeArrow.png'], 'ESPN homearrow'),
        loadImageCandidates([ESPN_ROOT + 'awaycolor.png', ESPN_ROOT + 'AwayColor.png'], 'ESPN awaycolor'),
        loadImageCandidates([ESPN_ROOT + 'homecolor.png', ESPN_ROOT + 'HomeColor.png'], 'ESPN homecolor'),
        loadImageCandidates([ESPN_ROOT + 'awayoverlay.png', ESPN_ROOT + 'AwayOverlay.png'], 'ESPN awayoverlay'),
        loadImageCandidates([ESPN_ROOT + 'homeoverlay.png', ESPN_ROOT + 'HomeOverlay.png'], 'ESPN homeoverlay'),
        loadImageCandidates([ESPN_ROOT + 'espn.png', ESPN_ROOT + 'ESPN.png'], 'ESPN logo')`, `        loadImageCandidates([ESPN_ROOT + 'backing.png?v=clean2', ESPN_ROOT + 'Backing.png?v=clean2'], 'ESPN backing'),
        loadImageCandidates([ESPN_ROOT + 'colors.png?v=clean2', ESPN_ROOT + 'color.png?v=clean2', ESPN_ROOT + 'Colors.png?v=clean2', ESPN_ROOT + 'Color.png?v=clean2'], 'ESPN colors'),
        loadImageCandidates([ESPN_ROOT + 'overlay.png?v=clean2', ESPN_ROOT + 'Overlay.png?v=clean2'], 'ESPN overlay'),
        loadImageCandidates([ESPN_ROOT + 'awayarrow.png?v=clean2', ESPN_ROOT + 'AwayArrow.png?v=clean2'], 'ESPN awayarrow'),
        loadImageCandidates([ESPN_ROOT + 'homearrow.png?v=clean2', ESPN_ROOT + 'HomeArrow.png?v=clean2'], 'ESPN homearrow'),
        loadImageCandidates([ESPN_ROOT + 'awaycolor.png?v=clean2', ESPN_ROOT + 'AwayColor.png?v=clean2'], 'ESPN awaycolor'),
        loadImageCandidates([ESPN_ROOT + 'homecolor.png?v=clean2', ESPN_ROOT + 'HomeColor.png?v=clean2'], 'ESPN homecolor'),
        loadImageCandidates([ESPN_ROOT + 'awayoverlay.png?v=clean2', ESPN_ROOT + 'AwayOverlay.png?v=clean2'], 'ESPN awayoverlay'),
        loadImageCandidates([ESPN_ROOT + 'homeoverlay.png?v=clean2', ESPN_ROOT + 'HomeOverlay.png?v=clean2'], 'ESPN homeoverlay'),
        loadImageCandidates([ESPN_ROOT + 'espn.png?v=clean2', ESPN_ROOT + 'ESPN.png?v=clean2'], 'ESPN logo')`]);

pairs.push([`        loadImageCandidates([CBS_ROOT + 'backing.png', CBS_ROOT + 'Backing.png'], 'CBS backing'),
        loadImageCandidates([CBS_ROOT + 'colors.png', CBS_ROOT + 'Colors.png'], 'CBS colors'),
        loadImageCandidates([CBS_ROOT + 'overlay.png', CBS_ROOT + 'Overlay.png'], 'CBS overlay'),
        loadImageCandidates([CBS_ROOT + 'cbs.png', CBS_ROOT + 'CBS.png'], 'CBS logo')`, `        loadImageCandidates([CBS_ROOT + 'backing.png?v=clean2', CBS_ROOT + 'Backing.png?v=clean2'], 'CBS backing'),
        loadImageCandidates([CBS_ROOT + 'colors.png?v=clean2', CBS_ROOT + 'Colors.png?v=clean2'], 'CBS colors'),
        loadImageCandidates([CBS_ROOT + 'overlay.png?v=clean2', CBS_ROOT + 'Overlay.png?v=clean2'], 'CBS overlay'),
        loadImageCandidates([CBS_ROOT + 'cbs.png?v=clean2', CBS_ROOT + 'CBS.png?v=clean2'], 'CBS logo')`]);

pairs.push([`        loadImageCandidates([NBC_ROOT + 'backing.png', NBC_ROOT + 'Backing.png'], 'NBC backing'),
        loadImageCandidates([NBC_ROOT + 'colors.png', NBC_ROOT + 'Colors.png'], 'NBC colors'),
        loadImageCandidates([NBC_ROOT + 'overlay.png', NBC_ROOT + 'Overlay.png'], 'NBC overlay'),
        loadImageCandidates([NBC_ROOT + 'awayarrow.png', NBC_ROOT + 'AwayArrow.png'], 'NBC away arrow'),
        loadImageCandidates([NBC_ROOT + 'homearrow.png', NBC_ROOT + 'HomeArrow.png'], 'NBC home arrow'),
        loadImageCandidates([NBC_ROOT + 'ticker.png', NBC_ROOT + 'Ticker.png'], 'NBC ticker'),
        loadImageCandidates([NBC_ROOT + 'tickeroverlay.png', NBC_ROOT + 'TickerOverlay.png'], 'NBC ticker overlay')`, `        loadImageCandidates([NBC_ROOT + 'backing.png?v=clean2', NBC_ROOT + 'Backing.png?v=clean2'], 'NBC backing'),
        loadImageCandidates([NBC_ROOT + 'colors.png?v=clean2', NBC_ROOT + 'Colors.png?v=clean2'], 'NBC colors'),
        loadImageCandidates([NBC_ROOT + 'overlay.png?v=clean2', NBC_ROOT + 'Overlay.png?v=clean2'], 'NBC overlay'),
        loadImageCandidates([NBC_ROOT + 'awayarrow.png?v=clean2', NBC_ROOT + 'AwayArrow.png?v=clean2'], 'NBC away arrow'),
        loadImageCandidates([NBC_ROOT + 'homearrow.png?v=clean2', NBC_ROOT + 'HomeArrow.png?v=clean2'], 'NBC home arrow'),
        loadImageCandidates([NBC_ROOT + 'ticker.png?v=clean2', NBC_ROOT + 'Ticker.png?v=clean2'], 'NBC ticker'),
        loadImageCandidates([NBC_ROOT + 'tickeroverlay.png?v=clean2', NBC_ROOT + 'TickerOverlay.png?v=clean2'], 'NBC ticker overlay')`]);

pairs.push([`        CW_ROOT + 'overlay.png?v=cw5', CW_ROOT + 'Overlay.png?v=cw5', CW_ROOT + 'cw_overlay.png?v=cw5', CW_ROOT + 'CW_overlay.png?v=cw5'
      ], 'cw overlay');
      const colors = await loadImageCandidates([
        CW_ROOT + 'colors.png?v=cw5', CW_ROOT + 'Colors.png?v=cw5', CW_ROOT + 'cw_colors.png?v=cw5', CW_ROOT + 'CW_colors.png?v=cw5', CW_ROOT + 'color.png?v=cw5'`, `        CW_ROOT + 'overlay.png?v=cw6', CW_ROOT + 'Overlay.png?v=cw6', CW_ROOT + 'cw_overlay.png?v=cw6', CW_ROOT + 'CW_overlay.png?v=cw6'
      ], 'cw overlay');
      const colors = await loadImageCandidates([
        CW_ROOT + 'colors.png?v=cw6', CW_ROOT + 'Colors.png?v=cw6', CW_ROOT + 'cw_colors.png?v=cw6', CW_ROOT + 'CW_colors.png?v=cw6', CW_ROOT + 'color.png?v=cw6'`]);

function patch(src) {
  for (const [oldText, newText] of pairs) {
    if (!src.includes(oldText)) throw new Error('patch block not found: ' + oldText.slice(0, 80).replace(/\n/g, ' '));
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
