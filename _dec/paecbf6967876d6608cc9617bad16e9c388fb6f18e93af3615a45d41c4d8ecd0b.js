/*
 * RBC27 career: the AWARDS tab of the CAREER page. Your season line, your
 * place in the Heisman race and your trophy case, plus ALL AWARDS, which
 * opens the same awards page dynasty uses (dynasty/awards-screen.js) with
 * your QB in gold. Who wins what is decided by dynasty/awards.js only.
 */
(function (root) {
  'use strict';
  if (!root || !root.RBC27Career || !root.RBC27CareerScreen) return;
  var C = root.RBC27Career, S = root.RBC27CareerScreen;

  function me(m) {
    var p = C.qb(m);
    return p ? {uid: Number(m.gmlmyteam_id), name: String(C.get(p, 'fname')) + ' ' + String(C.get(p, 'lname'))} : null;
  }
  function race(m, who) {
    var A = root.RBC27Awards;
    if (!A || !who || Number(m.gmlweek) < (A.RULES.from || 4)) return null;
    try { return A.race(m, who.uid, who.name); } catch (_) { return null; }
  }
  // Every award with your name on it, from the saved winners.
  function trophies(m, who) {
    var A = root.RBC27Awards, out = [], h = {};
    try { h = A ? A.history(m) || {} : {}; } catch (_) {}
    Object.keys(h).map(Number).sort().forEach(function (y) {
      var w = h[y], hit = function (p) { return p && p.n === who.name; };
      if (hit(w.heisman)) out.push('Y' + y + ' HEISMAN');
      if ((w.allAmerica || []).some(hit)) out.push('Y' + y + ' ALL-AMERICA');
      if ((w.freshman || []).some(hit)) out.push('Y' + y + ' FRESHMAN AA');
    });
    return out;
  }
  function raceLine(r) {
    if (!r) return '';
    return r.place === 1 ? 'YOU LEAD THE HEISMAN RACE' : 'YOU: #' + r.place + ' IN THE RACE, ' + (r.leader - r.pts) + ' PTS BACK';
  }

  function draw(m, ui) {
    var s = C.state(m), who = me(m), esc = ui.esc;
    if (!s || !who) return ui.text(24, 80, 'NOTHING HERE YET.');
    // The game's own season totals (simulated weeks count too), as awards.js reads them.
    var p = C.qb(m), st = function (k) { return Number(C.get(p, 'season_' + k)) || 0; }, h = '';
    var team = m.gmlmyteam, rec = C.exists(team) ? (Number(C.get(team, 'wins')) || 0) + '-' + (Number(C.get(team, 'losses')) || 0) : '-';
    h += ui.frame(14, 72, 220, 96, 'THIS SEASON');
    var att = st('attempts');
    var rows = [['TEAM', rec], ['PASS YDS', Math.round(st('yards')).toLocaleString('en-US') + (att ? ' (' + Math.round(100 * st('complete') / att) + '%)' : '')],
      ['TD / INT', st('touchdowns') + ' / ' + st('int')], ['RUSH', Math.round(st('rush_yards')) + ' YDS, ' + st('rush_touchdowns') + ' TD']];
    var pos=s.position||'QB';
    if(pos==='WR'||pos==='TE')rows=[['TEAM',rec],['RECEPTIONS',st('attempts')],['REC YDS',Math.round(st('yards')).toLocaleString('en-US')],['TD / FUM',st('touchdowns')+' / '+st('fumbles')]];
    else if(root.RBC27CareerSenior.isDefense(pos))rows=[['TEAM',rec],['TACKLES',st('tackles')],['SACKS / INT',st('sacks')+' / '+st('int')],['RETURN',st('return_yards')+' YDS, '+st('return_tds')+' TD']];
    rows.forEach(function (r, i) {
      h += ui.text(24, 84 + i * 18, r[0], 100, 'rbc-ui-dim') + ui.right(104, 84 + i * 18, 120, esc(r[1]));
    });
    var r = race(m, who), A = root.RBC27Awards, done = null;
    try { done = A && A.history(m)[Number(m.gmlyear)]; } catch (_) {}
    h += ui.frame(244, 72, 222, 96, 'HEISMAN RACE');
    if (done && done.heisman) {
      var won = done.heisman.n === who.name;
      h += ui.text(254, 88, won ? '<span class="rbc-ui-good">YOU WON THE HEISMAN</span>' : 'WINNER', 202);
      h += ui.text(254, 106, esc(done.heisman.n), 202) + ui.text(254, 122, esc(done.heisman.school), 202, 'rbc-ui-dim');
    } else if (!r) {
      h += ui.text(254, 96, Number(m.gmlweek) < 4 ? 'THE WATCH STARTS AFTER WEEK 3.' : 'NOT ON THE BOARD YET. THROW FOR MORE.', 202, 'rbc-ui-dim');
    } else {
      h += ui.text(254, 86, 'PLACE', 80, 'rbc-ui-dim') + ui.right(356, 86, 100, '<span class="rbc-ui-gold">#' + r.place + '</span>');
      h += ui.text(254, 104, 'YOUR POINTS', 100, 'rbc-ui-dim') + ui.right(356, 104, 100, String(r.pts));
      h += ui.text(254, 122, 'LEADER', 100, 'rbc-ui-dim') + ui.right(356, 122, 100, String(r.leader));
      h += ui.text(254, 144, r.place === 1 ? '<span class="rbc-ui-good">YOU LEAD. KEEP WINNING.</span>' : 'BIG WINS MOVE THE VOTERS.', 202, 'rbc-ui-dim');
    }
    var t = trophies(m, who);
    h += ui.frame(14, 178, 452, 44, 'TROPHY CASE');
    h += ui.text(24, 192, t.length ? esc(t.join(' · ')) : 'EMPTY. FOR NOW.', 432, t.length ? 'rbc-ui-gold' : 'rbc-ui-dim');
    h += ui.button(180, 232, 120, 30, 'ALL AWARDS', 'awards');
    return h;
  }
  function act(name, el, m) {
    if (name !== 'awards' || !root.RBC27AwardsScreen) return;
    var who = me(m), line = raceLine(race(m, who));
    root.RBC27AwardsScreen.open({mine: who, note: line ? '<span class="rbc-ui-good">' + line + '</span>' : ''});
  }

  S.tab('awards', {label: 'AWARDS', title: 'AWARDS', order: 3, draw: draw, act: act});
})(typeof window !== 'undefined' ? window : null);
