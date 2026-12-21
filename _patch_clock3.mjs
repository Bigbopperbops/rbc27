import fs from 'node:fs';
import crypto from 'node:crypto';
import zlib from 'node:zlib';

const ID = 'p3edf7d46103734d89da3bcc252d8e93d824d88d3d76d9bfac50a149e5d360258';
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

const MOD = `

/* ---- Exhibition 15-minute clock and quarter lengths (local mod) ----------
 * Exhibition QUARTERS button choices: 1 MIN, 2 MINS, 3 MINS, 5 MINS, 7:30,
 * 15 MINS. Every quarter shows 15:00 on the clock. The choice only picks how
 * many real minutes the quarter takes: the clock removes 15, 7.5, 5, 3, 2 or
 * 1 game seconds for every second the native clock removes.
 * Option values in the save map (exh_op_matchlength): -1, 0, 1 (native) and
 * 2, 3, 4 (added here). Overtime, online Head to Head, dynasty games and
 * practice keep the native clock.
 */
(function (root) {
  'use strict';
  if (!root || !root.RBC27 || root.RBC27ExhClock) return;
  var RBC27 = root.RBC27, OWNER = 'gameplay/exhibition-clock';
  var QUARTER_SECONDS = 15 * 60;
  // Option value -> real minutes for one quarter.
  var DURATION = {'-1': 1, '0': 2, '1': 3, '2': 5, '3': 7.5, '4': 15};
  var ORDER = [-1, 0, 1, 2, 3, 4];
  var LABELS = {'-1': '1 MIN', '0': '2 MINS', '1': '3 MINS', '2': '5 MINS', '3': '7:30', '4': '15 MINS'};

  function controllers() {
    try {
      var l = root.GetWithArray(root.YYASSET_REF(0x69));
      if (Array.isArray(l)) return l.filter(Boolean);
      var out = [];
      for (var k in l) if (Object.prototype.hasOwnProperty.call(l, k) && l[k]) out.push(l[k]);
      return out;
    } catch (_) { return []; }
  }
  function exhibition() {
    return !!(root.global && root.global.gmlexhibition) && !RBC27.online();
  }
  function optionValue() {
    var m = RBC27.master();
    if (m && m.gmlmap_options) {
      try {
        var v = Number(root.ds_map_find_value(m.gmlmap_options, 'exh_op_matchlength'));
        if (DURATION[String(v)] !== undefined) return v;
      } catch (_) {}
    }
    var l = m ? Number(m.gmlop_matchlength) : 0;
    return l === -1 || l === 1 ? l : 0;
  }
  function minutes() { return DURATION[String(optionValue())] || 2; }
  function nativeLength() {
    var m = RBC27.master();
    return (2 + (m ? Number(m.gmlop_matchlength) || 0 : 0)) * 60;
  }
  function multiplier() { return QUARTER_SECONDS / (minutes() * 60); }
  function seconds(c) { return (Number(c.gmlminutes) || 0) * 60 + (Number(c.gmlseconds) || 0); }
  function setSeconds(c, s) {
    s = Math.max(0, Math.round(s));
    c.gmlminutes = Math.floor(s / 60);
    c.gmlseconds = s % 60;
  }
  function playing(c) {
    if (!c || c.gmlminutes === undefined) return false;
    var q = Number(c.gmlquarter) || 1;
    return q >= 1 && q <= 4 && !c.gmlcollege_overtime;
  }

  var state = new WeakMap();
  function info(c) {
    var s = state.get(c);
    if (!s) { s = {q: 0, sec: -1, carry: 0, armed: false}; state.set(c, s); }
    return s;
  }
  // A fresh quarter becomes 15:00. After a quarter change the native game
  // resets the clock a moment later (to 1, 2 or 3 minutes), so wait for the
  // new quarter's clock to appear, then change it to 15:00.
  function startQuarter(c, s, q) {
    setSeconds(c, QUARTER_SECONDS);
    c.gmltime_subtract = 0;
    s.q = q; s.armed = false; s.sec = QUARTER_SECONDS; s.carry = 0;
  }
  function prepare(c) {
    if (!playing(c)) return null;
    var s = info(c), q = Number(c.gmlquarter) || 1, sec = seconds(c), full = nativeLength();
    if (s.q === 0) {
      if (sec === full) startQuarter(c, s, q);
      else if (sec > 0) { s.q = q; s.sec = sec; }
    } else if (s.q !== q) {
      s.q = q; s.armed = true;
      if (sec > 0) startQuarter(c, s, q);
    } else if (s.armed && sec > 0) {
      startQuarter(c, s, q);
    } else if (s.sec === 0 && sec > 0) {
      startQuarter(c, s, q);
    }
    return s;
  }
  // Called after the native clock ran: scale the seconds it removed.
  function finish(c, s, lost) {
    if (!s) return;
    if (lost > 0) {
      var total = lost * multiplier() + s.carry;
      var whole = Math.floor(total + 1e-6);
      s.carry = total - whole;
      var extra = whole - lost;
      if (extra > 0) setSeconds(c, seconds(c) - extra);
    }
    s.sec = seconds(c);
  }

  // The native clock resets between two ticks of the clock scripts (for
  // example at the kickoff of the 2nd quarter), so also look between frames.
  var timer = setInterval(function () {
    try {
      if (!exhibition()) return;
      var list = controllers();
      for (var i = 0; i < list.length; i++) prepare(list[i]);
    } catch (_) {}
  }, 100);
  if (timer && timer.unref) timer.unref();

  RBC27.hook('s_update_game_clock', OWNER, function (native) {
    return function (inst, other) {
      if (!exhibition()) return native.apply(this, arguments);
      var list = controllers(), before = [];
      for (var i = 0; i < list.length; i++) {
        var c = list[i], s = prepare(c);
        before.push({c: c, s: s, sec: seconds(c)});
      }
      var result = native.apply(this, arguments);
      for (var j = 0; j < before.length; j++) {
        var b = before[j];
        if (b.s) finish(b.c, b.s, b.sec - seconds(b.c));
      }
      return result;
    };
  });

  RBC27.hook('s_clear_clock', OWNER, function (native) {
    return function (inst, other) {
      if (!exhibition()) return native.apply(this, arguments);
      var list = controllers(), before = [];
      for (var i = 0; i < list.length; i++) before.push({c: list[i], sec: seconds(list[i])});
      var result = native.apply(this, arguments);
      for (var j = 0; j < before.length; j++) {
        var b = before[j], s = state.get(b.c);
        if (s && playing(b.c)) finish(b.c, s, b.sec - seconds(b.c));
      }
      return result;
    };
  });

  RBC27.hook('s_seconds_remaining', OWNER, function (native) {
    return function (inst, other) {
      var r = native.apply(this, arguments);
      if (exhibition() && typeof r === 'number') {
        var c = RBC27.controller(), q = c ? Number(c.gmlquarter) : 0;
        if ((q === 1 || q === 3) && playing(c)) r += QUARTER_SECONDS - nativeLength();
      }
      return r;
    };
  });

  // ---- Exhibition QUARTERS button: 1 MIN, 2 MINS, 3 MINS, 5 MINS, 7:30, 15 MINS
  function showLabel(inst, other) {
    try {
      var btn = root.yyInst ? root.yyInst(inst, other, 100809) : null;
      if (btn) btn.gmltext = LABELS[String(optionValue())] || '2 MINS';
    } catch (_) {}
  }
  RBC27.hook('s_update_options_exh', OWNER, function (native) {
    return function (inst, other) {
      var r = native.apply(this, arguments);
      showLabel(inst, other);
      return r;
    };
  });
  RBC27.hook('btn_click_OptionsMatchLength_Exh', OWNER, function (native) {
    return function (inst, other) {
      var m = RBC27.master();
      if (!m || !m.gmlmap_options) return native.apply(this, arguments);
      var cur = optionValue(), next = ORDER[(ORDER.indexOf(cur) + 1) % ORDER.length];
      var r = native.apply(this, arguments);   // native step, then replace it
      root.ds_map_set(m.gmlmap_options, 'exh_op_matchlength', next);
      if (typeof root.gml_Script_s_update_options_exh === 'function') root.gml_Script_s_update_options_exh(inst, other);
      else showLabel(inst, other);
      return r;
    };
  });

  root.RBC27ExhClock = {
    owner: OWNER,
    quarter: QUARTER_SECONDS,
    minutes: function () { return minutes(); },
    multiplier: function () { return exhibition() ? multiplier() : 1; },
    seconds: function (c) { return c ? seconds(c) : null; }
  };
})(typeof window !== 'undefined' ? window : null);
`;

const MARK = '\n\n/* ---- Exhibition 15-minute clock';
const altMark = '\n\n/* ---- Exhibition 15-minute clock and quarter lengths';
const results = {};
for (const [label, m, isLegacy] of [['primary', meta, false], ['legacy', meta.legacy, true]]) {
  let dec = decrypt(m.file);
  if (m.compressed) dec = zlib.gunzipSync(dec);
  let src = dec.toString('utf8');
  let at = src.indexOf(altMark);
  if (at < 0) at = src.indexOf(MARK);
  if (at < 0) throw new Error('old mod block not found');
  src = src.slice(0, at) + MOD;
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
