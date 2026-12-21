/*
 * RBC27 career: the TRANSFER PORTAL page, the portal from the player's side.
 * Opened by the offseason (career-offseason.js portal step) once you enter.
 *
 *   RBC27CareerPortal.open({m, schools: [{uid, name, stars, qb}], worth, mine,
 *                           commit: fn(row), withdraw: fn()})
 *
 * A board of schools with your QB spot, their NIL per week and their
 * interest. Tap a school, then VISIT (one a week) or COMMIT; the arrow
 * moves to next week; WITHDRAW (or running out of weeks) sends you back.
 * Rules: career-transfer.js. Look: menus/ui-kit.js stage.
 */
(function (root) {
  'use strict';
  if (!root || !root.RBC27Career || !root.RBC27CareerTransfer || !root.RBC27UI || typeof document === 'undefined') return;
  var C = root.RBC27Career, T = root.RBC27CareerTransfer, UI = root.RBC27UI, at = UI.at, gp = UI.gp;

  var css = document.createElement('style');
  css.textContent = [
    '#rbc-portal{z-index:99990;text-transform:uppercase}',
    '#rbc-portal .pt-c{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#rbc-portal .pt-row{position:absolute;display:flex;align-items:center;cursor:pointer}',
    '#rbc-portal .pt-row>span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#rbc-portal .pt-s{font-size:' + gp(7) + '}'
  ].join('');
  var SPOT = {STARTER: 'rbc-ui-good', BATTLE: 'rbc-ui-gold', BACKUP: 'rbc-ui-bad'};
  var PITCH = 21, COLX = [22, 150, 250, 340];

  var screen = null, o = null, p = null, pick = -1, note = '', confirmWithdraw = false;
  function esc(v) { return UI.esc(String(v == null ? '' : v)); }
  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }

  function build() {
    if (screen) return screen;
    document.head.appendChild(css);
    screen = document.createElement('div');
    screen.id = 'rbc-portal';
    screen.className = 'rbc-ui-screen';
    screen.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      try { act(b.getAttribute('data-act'), b); } catch (err) { C.warn('portal', err); }
    });
    document.body.appendChild(screen);
    return screen;
  }
  function selected() { return p && p.rows[pick] || null; }
  function act(name, el) {
    var k = C.knobs(), row = selected();
    if (name !== 'withdraw') confirmWithdraw = false;
    if (name === 'row') { pick = Number(el.getAttribute('data-i')); note = ''; }
    else if (name === 'visit') {
      if (!row) note = 'TAP A SCHOOL FIRST.';
      else if (!T.visit(p, row.uid, k)) note = 'ONE VISIT A WEEK. YOU ALREADY WENT THIS WEEK.';
      else note = 'VISITED ' + row.name + ': NIL ' + money(row.nil) + ' A WEEK.';
    } else if (name === 'commit') {
      if (!row) note = 'TAP A SCHOOL FIRST.';
      else if (!T.canCommit(row, k)) note = row.name + ' WANTS TO SEE MORE FIRST.';
      else { close(); o.commit(row); return; }
    } else if (name === 'next') {
      var name0 = row && row.uid;
      var open = T.advance(p, k);
      if (!open) { close(); o.withdraw(); return; }
      pick = -1;
      p.rows.forEach(function (r, i) { if (r.uid === name0) pick = i; });
      note = p.dropped.length ? p.dropped.join(', ') + (p.dropped.length === 1 ? ' HAS' : ' HAVE') + ' MOVED ON.' : 'A NEW WEEK. NOBODY HAS MOVED ON YET.';
    } else if (name === 'withdraw') {
      if (!confirmWithdraw) { confirmWithdraw = true; note = 'TAP WITHDRAW AGAIN TO GO BACK TO YOUR SCHOOL.'; }
      else { close(); o.withdraw(); return; }
    }
    draw();
  }
  function cell(x, w, html, cls) { return '<span class="' + (cls || '') + '" style="width:' + gp(w) + '">' + html + '</span>'; }
  function draw() {
    var k = C.knobs(), s = C.state(o.m) || {}, h = '<div class="rbc-ui-stage">';
    h += UI.header('TRANSFER PORTAL', {coin: Math.round(s.clout || 0), right: 'WK ' + p.week + '/' + k.crPortalWeeks});
    var sub = note ? esc(note) : 'YOU ARE IN THE PORTAL &middot; ' + p.rows.length + (p.rows.length === 1 ? ' SCHOOL' : ' SCHOOLS') + ' INTERESTED';
    h += '<div class="pt-c ' + (note ? 'rbc-ui-gold' : '') + '" style="' + at(14, 30, 452) + ';text-align:center">' + sub + '</div>';
    var fh = 176;
    h += '<div class="rbc-ui-frame" style="' + at(14, 48, 452, fh) + '"><div class="rbc-ui-ft rbc-ui-cols">' +
      ['SCHOOL', 'QB SPOT', 'NIL / WK', 'INTEREST'].map(function (c, i) { return '<span style="left:' + gp(COLX[i] - 16) + '">' + c + '</span>'; }).join('') + '</div></div>';
    p.rows.slice(0, 7).forEach(function (r, i) {
      var y = 58 + i * PITCH, sel = i === pick;
      h += '<div class="pt-row" data-act="row" data-i="' + i + '" style="' + at(18, y, 444, PITCH - 2) + '">' +
        cell(0, 128, (sel ? '&#9656; ' : '') + esc(r.name), sel ? 'rbc-ui-gold' : '') +
        cell(0, 100, esc(r.spot), SPOT[r.spot]) +
        cell(0, 90, money(r.nil) + (r.visited === p.week ? ' <span class="rbc-ui-good pt-s">&#10003;</span>' : '')) +
        '<span class="rbc-ui-bar" style="width:' + gp(112) + ';height:' + gp(9) + ';' + (r.interest >= k.crPortalCommitAt ? '--rbc-ui-barfill:#b59e65' : '') + '"><i style="width:' + r.interest + '%"></i></span></div>';
    });
    h += UI.button(confirmWithdraw ? 'SURE?' : 'WITHDRAW', {cls: confirmWithdraw ? 'rbc-ui-sel' : '', attrs: {'data-act': 'withdraw', style: at(5, 232, 92, 30)}});
    var row = selected(), used = p.visit === p.week;
    h += UI.button('VISIT', {cls: !row || used ? 'rbc-ui-off' : '', attrs: {'data-act': 'visit', style: at(140, 232, 96, 30)}});
    h += UI.button('COMMIT', {cls: !row || !T.canCommit(row, k) ? 'rbc-ui-off' : '', attrs: {'data-act': 'commit', style: at(244, 232, 96, 30)}});
    h += UI.icon('next', {label: p.week >= k.crPortalWeeks ? 'Close the window' : 'Next week', attrs: {'data-act': 'next', style: at(443, 230, 32, 31)}});
    screen.innerHTML = h + '</div>';
  }
  function screenColour() {
    var c = Number(root.global && root.global.gmlc_background);
    if (!Number.isFinite(c) || c < 0) return null;
    var hex = function (v) { return ('0' + (v & 255).toString(16)).slice(-2); };
    return '#' + hex(c) + hex(c >> 8) + hex(c >> 16); // GameMaker colours are BGR
  }
  function open(opts) {
    o = opts; pick = -1; note = ''; confirmWithdraw = false;
    p = T.start({worth: opts.worth, mine: opts.mine, schools: opts.schools}, C.knobs());
    build();
    screen.style.setProperty('--rbc-ui-fill', screenColour() || '#0b3069');
    draw();
    screen.style.display = 'flex';
  }
  function close() { if (screen) screen.style.display = 'none'; }

  root.RBC27CareerPortal = {open: open, close: close, state: function () { return p; },
    get visible() { return !!(screen && screen.style.display === 'flex'); }};
})(typeof window !== 'undefined' ? window : null);
