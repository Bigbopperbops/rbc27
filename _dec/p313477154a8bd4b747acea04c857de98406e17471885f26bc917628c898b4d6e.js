/* RBC27 dynasty news: the AROUND THE NATION page (HTML, the game's layout via ui-kit.js).
 *
 *   RBC27NewsScreen.open({weeks, year, week})   weeks = digests from news.js
 *
 * Another league can use the same page (Coach mode's NFL, pro-news.js) by
 * passing its own words: {title, quiet, mine (the YOUR PROGRAM frame),
 * race / winner (the HEISMAN WATCH / WINNER frame), onAwards (the AWARDS
 * tab)}. Left out = the college page as always.
 *
 * Tabs: THIS WEEK (the newest digest, or one picked from PAST WEEKS),
 * HOT SEAT (that digest's coaches), AWARDS (opens the shared awards page,
 * awards-screen.js) and PAST WEEKS.
 * Draws only; news.js decides what is in it.
 */
(function (root) {
  'use strict';
  if (!root || root.RBC27NewsScreen || typeof document === 'undefined') return;

  // The game's layout (menus/ui-kit.js stage): the headline in a titled
  // frame, the week as plain rows in one frame, small frames down the right
  // side, and the tabs in the bottom row beside the back arrow (selected =
  // grey, like League). Only the tabs, the arrow and past weeks are pressable.
  var UI = root.RBC27UI, at = UI.at, gp = UI.gp;
  var css = document.createElement('style');
  css.textContent = [
    '#rbc-news{z-index:99991;text-transform:uppercase}',
    '#rbc-news .nw-c{text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#rbc-news .nw-big{text-align:center;font-size:' + gp(10) + ';line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
    '#rbc-news .nw-s{font-size:' + gp(7) + ';line-height:' + gp(10) + '}',
    '#rbc-news .nw-clamp{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}',
    '#rbc-news .nw-list{overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;scrollbar-width:none}',
    '#rbc-news .nw-list::-webkit-scrollbar{display:none}',
    '#rbc-news .rbc-ui-row>.tx{flex:1;min-width:0;text-overflow:ellipsis}',
    // THIS WEEK rows: the headline wraps to a second line instead of being cut.
    '#rbc-news .rbc-ui-row.nw-two{height:' + gp(21.5) + '}',
    '#rbc-news .nw-two>.tx{white-space:normal;line-height:' + gp(9) + ';display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}',
    '#rbc-news .nw-sub2{text-align:center;line-height:' + gp(9) + ';display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
    '#rbc-news .rbc-ui-row.rbc-ui-tap:active{color:#e8c86a}',
    '#rbc-news .nw-meter{height:' + gp(7) + '}'
  ].join('');

  var TAG = {UPSET: '', 'TOP 25': 'good', POLL: 'good', RISING: 'good', UNBEATEN: 'good', CHAMPIONS: 'good', POSTSEASON: 'good', 'CONF TITLE': 'good',
    SLIDE: 'bad', WINLESS: 'bad', FIRED: 'bad', RETIRED: '', NFL: '', HIRED: 'good', CAROUSEL: '', HEISMAN: 'good', COACH: 'good',
    COMMIT: 'good', FLIP: '', TRANSFER: '', 'SIGNING DAY': 'good',
    STREAK: 'good', OWNER: 'bad', 'SUPER BOWL': 'good', MVP: 'good', OPOY: 'good', DPOY: 'good', ROOKIE: 'good', 'YOUR GUY': 'good', 'MVP RACE': ''};
  var TOP = {STATE:'STATE CHAMPIONS',UPSET: 'UPSET OF THE WEEK', POLL: 'NEW NUMBER ONE', CHAMPIONS: 'NATIONAL CHAMPIONS', CAROUSEL: 'COACHING CAROUSEL',
    'TOP 25': 'TOP 25 SHOWDOWN', RISING: 'ON THE RISE', UNBEATEN: 'STILL PERFECT', SLIDE: 'FREE FALL', WINLESS: 'STILL WINLESS',
    'CONF TITLE': 'CONFERENCE TITLE', POSTSEASON: 'POSTSEASON', HIRED: 'NEW HIRE', FIRED: 'FIRED', HEISMAN: 'HEISMAN TROPHY', COACH: 'COACH OF THE YEAR',
    COMMIT: 'BIG COMMIT', FLIP: 'FLIPPED', TRANSFER: 'TRANSFER PORTAL', 'SIGNING DAY': 'SIGNING DAY',
    STREAK: 'ON A ROLL', 'SUPER BOWL': 'SUPER BOWL CHAMPIONS', MVP: 'MOST VALUABLE PLAYER'};
  var COL = {good: 'rbc-ui-good', bad: 'rbc-ui-bad', '': 'rbc-ui-gold'};

  var screen = null, state = null, view = 'week', picked = -1;
  function esc(v) { return UI.esc(String(v == null ? '' : v)); }
  // Text width in ems of the game font (PixelOperator8, uppercase here):
  // most letters 1, I and punctuation .75, M W # 1.125, a space .5.
  function textEm(s) {
    var n = 0;
    String(s == null ? '' : s).toUpperCase().split('').forEach(function (ch) {
      n += ch === ' ' ? .5 : /[!',\-.\/:;I|]/.test(ch) ? .75 : /[MW#@$~]/.test(ch) ? 1.125 : ch === '_' ? .625 : 1;
    });
    return n;
  }
  // The font size (game px) that fits s on one line w game px wide: the
  // usual size, or smaller down to 6 (the recruiting screens' rule). Past
  // that the box's own ellipsis cuts it.
  function fitPx(s, w, size) {
    size = size || 8;
    var need = textEm(s) * size;
    return need > w ? Math.max(6, Math.floor(size * w / need * 4) / 4) : size;
  }
  function fitStyle(s, w, size) { var px = fitPx(s, w, size); return px === (size || 8) ? '' : 'font-size:' + gp(px); }
  // Lines s takes when wrapped at word gaps in w game px at this size.
  function lineCount(s, w, px) {
    var n = 1, line = 0, gap = .5 * px;
    String(s).split(' ').forEach(function (word) {
      var ww = textEm(word) * px;
      if (line && line + gap + ww > w) { n++; line = ww; } else line += (line ? gap : 0) + ww;
    });
    return n;
  }
  function build() {
    if (screen) return screen;
    document.head.appendChild(css);
    screen = document.createElement('div');
    screen.id = 'rbc-news';
    screen.className = 'rbc-ui-screen';
    screen.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'back') return close();
      if (act === 'awards') return openAwards();
      if (act === 'week' || act === 'hot' || act === 'past') { view = act; if (act === 'week') picked = -1; }
      if (act === 'pick') { picked = Number(b.getAttribute('data-i')); view = 'week'; }
      draw();
    });
    document.body.appendChild(screen);
    return screen;
  }
  function current() {
    var w = state && state.weeks || [];
    return picked >= 0 && w[picked] ? w[picked] : w[w.length - 1] || null;
  }
  function frame(x, y, w, h, title) {
    return '<div class="rbc-ui-frame" style="' + at(x, y, w, h) + '">' + (title ? '<div class="rbc-ui-ft"><span>' + title + '</span></div>' : '') + '</div>';
  }
  function text(x, y, w, html, cls, style) {
    return '<div class="' + (cls || '') + '" style="' + at(x, y, w) + (style ? ';' + style : '') + '">' + html + '</div>';
  }
  // A scrolling column of plain rows inside a frame.
  // More rows than fit: the game's scroll mark (▾) in the frame's corner.
  function list(x, y, w, h, rows, pitch) {
    pitch = pitch || 15.5;
    h = Math.floor(h / pitch) * pitch; // whole rows only, never a half-cut one
    var more = rows.length * pitch > h + 1;
    return '<div class="nw-list" style="' + at(x, y, w, h) + '">' + rows.join('') + '</div>' +
      (more ? '<div class="nw-s" style="' + at(x + w - 4, y + h - 1) + '">&#9662;</div>' : '');
  }
  // One story row in a list w game px wide: the tag (70 wide; a long tag
  // like SIGNING DAY shrinks to fit), the headline, the score on the right.
  // two = the headline may wrap to a second line (THIS WEEK); otherwise it
  // shrinks to fit one line (PAST WEEKS). A size smaller than 8 is used only
  // when the usual size can't fit.
  var TAG_W = 70;
  function row(tag, cls, txt, score, attrs, w, two) {
    var room = (w || 286) - TAG_W - (score ? 6 + textEm(score) * 8 : 0), ts;
    if (two) ts = lineCount(txt, room, 8) > 2 ? 'font-size:' + gp(7) : '';
    else ts = fitStyle(txt, room);
    var tg = fitStyle(tag, TAG_W - 4);
    return '<div class="rbc-ui-row' + (two ? ' nw-two' : '') + (attrs ? ' rbc-ui-tap' : '') + '"' + (attrs || '') + '><span class="' + cls + '" style="width:' + gp(TAG_W) + (tg ? ';' + tg : '') + '">' + esc(tag) + '</span>' +
      '<span class="tx"' + (ts ? ' style="' + ts + '"' : '') + '>' + esc(txt) + '</span>' + (score ? '<span style="padding-left:' + gp(6) + '">' + esc(score) + '</span>' : '') + '</div>';
  }
  function empty(msg) { return frame(14, 44, 452, 178, '') + text(24, 124, 432, esc(msg), 'nw-c rbc-ui-dim'); }
  function weekView(d) {
    if (!d) return empty('No news yet. Check back after this week\'s games.');
    var h = '';
    if (d.top) {
      h += frame(14, 44, 300, 70, esc(TOP[d.top.k] || 'TOP STORY'));
      h += text(22, 54, 284, esc(d.top.t) + (d.top.s ? ', ' + esc(d.top.s) : ''), 'nw-big');
      if (d.top.sub) h += textEm(d.top.sub) * 7 > 284 ? text(22, 89, 284, esc(d.top.sub), 'nw-sub2 rbc-ui-dim nw-s') : text(22, 96, 284, esc(d.top.sub), 'nw-c rbc-ui-dim nw-s');
    }
    var y = d.top ? 124 : 44, items = (d.items || []).map(function (i) { return row(i.k, COL[TAG[i.k] || ''], i.t, i.s, '', 286, true); });
    h += frame(14, y, 300, 222 - y, 'THIS WEEK');
    h += items.length ? list(22, y + 8, 286, 222 - y - 12, items, 21.5) : text(22, y + 12, 284, state.quiet || (root.RBC27.master()?.rbHS?'A QUIET WEEK AROUND THE STATE.':'A QUIET WEEK AROUND THE NATION.'), 'rbc-ui-dim');
    // Right side: next week's big game, your program, Heisman or hot seat.
    var sy = 44;
    if (d.gotw) {
      h += frame(324, sy, 142, 54, 'GAME OF THE WEEK') + text(328, sy + 12, 134, esc(d.gotw.a), 'nw-c', fitStyle(d.gotw.a, 134)) +
        text(328, sy + 25, 134, 'AT ' + esc(d.gotw.h), 'nw-c', fitStyle('AT ' + d.gotw.h, 134)) + text(328, sy + 39, 134, 'NEXT WEEK', 'nw-c rbc-ui-dim nw-s');
      sy += 64;
    }
    if (d.myLine || d.my) { h += frame(324, sy, 142, 54, state.mine || 'YOUR PROGRAM') + myProgram(d, sy); sy += 64; }
    var aw = d.awards;
    if (sy < 200 && aw && (aw.winner || (aw.heisman && aw.heisman.length))) {
      var names = aw.winner ? [aw.winner.n] : aw.heisman.slice(0, 2).map(function (p, i) { return (i + 1) + ' ' + p.n; });
      h += frame(324, sy, 142, 222 - sy, aw.winner ? state.winner || 'HEISMAN WINNER' : state.race || 'HEISMAN WATCH') +
        names.map(function (n, i) { return text(332, sy + 10 + i * 14, 126, esc(n), 'nw-c', 'text-align:left;' + fitStyle(n, 126)); }).join('');
      sy = 230;
    }
    if (sy < 200 && d.hot && d.hot.length) {
      h += frame(324, sy, 142, 222 - sy, 'HOT SEAT') +
        d.hot.slice(0, Math.max(1, Math.floor((222 - sy - 14) / 14))).map(function (x, i) { return text(332, sy + 10 + i * 14, 126, esc(x.n), 'nw-c', 'text-align:left;' + fitStyle(x.n, 126)); }).join('');
    }
    return h;
  }
  // YOUR PROGRAM: a green W / red L and the score, then record and poll
  // place. Digests saved before myLine existed show their sentence.
  function myProgram(d, y) {
    var l = d.myLine;
    if (!l) return text(332, y + 10, 126, esc(d.my), 'nw-s nw-clamp');
    var top = l.res ? '<span class="' + (l.res === 'W' ? 'rbc-ui-good' : l.res === 'L' ? 'rbc-ui-bad' : 'rbc-ui-gold') + '">' + l.res + '</span> ' +
      esc(l.score) + ' ' + esc(l.opp) : '<span class="rbc-ui-dim">BYE WEEK</span>';
    var bits = [];
    if (l.rec) bits.push('NOW ' + esc(l.rec));
    if (l.rank) bits.push('#' + l.rank + (l.move ? ' ' + UI.arrow(l.move > 0) + '<span class="' + (l.move > 0 ? 'rbc-ui-good' : 'rbc-ui-bad') + '">' + Math.abs(l.move) + '</span>' : ''));
    var plain = l.res ? l.res + ' ' + l.score + ' ' + l.opp : 'BYE WEEK';
    return text(332, y + 12, 126, top, 'nw-c', 'text-align:left;' + fitStyle(plain, 126)) +
      (bits.length ? text(332, y + 30, 126, '<span class="rbc-ui-dim">' + bits.join(', ') + '</span>', 'nw-c', 'text-align:left') : '');
  }
  function hotView(d) {
    var hot = d && d.hot || [];
    if (!hot.length) return empty(d && d.week >= 5 && d.week < 99 ? 'Every coach is safe for now.' : 'No hot seats yet.');
    var rows = hot.map(function (x) {
      return '<div class="rbc-ui-row" style="height:' + gp(24) + '"><span style="width:' + gp(250) + '">' + esc(x.n) +
        '<br><span class="rbc-ui-dim nw-s">' + esc(x.rec + ' · YEAR ' + x.tenure + ' · ' + x.why) + '</span></span>' +
        '<span class="rbc-ui-bar nw-meter" style="width:' + gp(110) + ';--rbc-ui-barfill:#ff6a4a"><i style="width:' + Math.round(Math.max(.05, Math.min(1, x.heat)) * 100) + '%"></i></span>' +
        '<span class="' + (x.level === 'WARM' ? 'rbc-ui-gold' : 'rbc-ui-bad') + '" style="flex:1;text-align:right">' + esc(x.level) + '</span></div>';
    });
    return frame(14, 44, 452, 178, 'HOT SEAT') + list(22, 52, 436, 166, rows, 24);
  }
  // AWARDS opens the shared awards page (awards-screen.js) over the news.
  function openAwards() {
    if (state && typeof state.onAwards === 'function') return state.onAwards();
    var m = root.RBC27 && root.RBC27.master ? root.RBC27.master() : null;
    if (root.RBC27AwardsScreen) root.RBC27AwardsScreen.open({mine: m ? {uid: Number(m.gmlmyteam_id)} : null});
  }
  function pastView() {
    var w = state && state.weeks || [];
    if (!w.length) return empty('Nothing yet this season.');
    var rows = [];
    for (var i = w.length - 1; i >= 0; i--) {
      var d = w[i], t = d.top || (d.items && d.items[0]);
      rows.push(row(d.label, 'rbc-ui-gold', t ? t.t : 'A quiet week', t ? t.s : '', ' data-act="pick" data-i="' + i + '"', 436));
    }
    return frame(14, 44, 452, 178, 'PAST WEEKS &middot; TAP ONE TO READ IT') + list(22, 52, 436, 166, rows);
  }
  function draw() {
    var d = current();
    var chip = d ? d.label : 'YEAR ' + (state ? state.year : '');
    var h = '<div class="rbc-ui-stage">' + UI.header(state.title || (root.RBC27.master()?.rbHS?'AROUND THE STATE':'AROUND THE NATION'), {badges: false, right: esc(chip)});
    h += view === 'hot' ? hotView(d) : view === 'past' ? pastView() : weekView(d);
    h += UI.icon('back', {label: 'Back', attrs: {'data-act': 'back', style: at(5, 230, 32, 31)}});
    var x = 64;
    [['week', 'THIS WEEK', 92], ['hot', 'HOT SEAT', 88], ['awards', 'AWARDS', 82], ['past', 'PAST WEEKS', 100]].forEach(function (t) {
      if(t[0]==='awards'&&root.RBC27.master()?.rbHS)return;
      h += UI.button(t[1], {cls: view === t[0] ? 'rbc-ui-sel' : '', attrs: {'data-act': t[0], style: at(x, 232, t[2], 30)}});
      x += t[2] + 8;
    });
    screen.innerHTML = h + '</div>';
  }
  function screenColour() {
    var c = Number(root.global && root.global.gmlc_background);
    if (!Number.isFinite(c) || c < 0) return null;
    var hex = function (v) { return ('0' + (v & 255).toString(16)).slice(-2); };
    return '#' + hex(c) + hex(c >> 8) + hex(c >> 16); // GameMaker colours are BGR
  }
  function open(s) {
    state = s || {weeks: []};
    view = 'week'; picked = -1;
    build();
    var bg = screenColour();
    screen.style.setProperty('--rbc-ui-fill', bg || '#0b3069');
    draw();
    screen.style.display = 'flex';
  }
  function close() { if (screen) screen.style.display = 'none'; }

  root.RBC27NewsScreen = {open: open, close: close,
    get visible() { return !!(screen && screen.style.display === 'flex'); }};
})(typeof window !== 'undefined' ? window : null);
