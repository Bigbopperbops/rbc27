/* RBC27 Coach Development on the NFL side (Coach mode, debug toggle
 * 'coachMode', off; needs the NFL league, dynasty/pro-league.js).
 *
 * Your archetype and ranks (dynasty/coach-development.js) go with you to
 * the NFL. There each path does its NFL job (rules and the page's words:
 * dynasty/pro-development-core.js): draft picks that arrive better than
 * their grade, offseason growth, morale/fans and starters who put off
 * retiring, Front Office credits/staff/cap/facilities, and owner patience.
 * Tactician's on-field edges already apply in the NFL games you play.
 * NFL results pay Coaching Credits as college games do, so you can keep
 * buying ranks. NFL results also unlock the paths that are not starters
 * (a division title, a Super Bowl, ...).
 *
 * The archetype page opens from the NFL JOB SECURITY page (COACH
 * DEVELOPMENT, bottom right).
 *
 * Uses: 'proLeague.advanced' (every NFL week and phase change),
 * 'coachDevelopment.text', 'coachDevelopment.unlocked', 'jobSecurity.view',
 * 'proLeague.callShare'. Writes c.edge on your NFL coach record (read by
 * pro-league-core seat() and pro-owner.js). Saved inside the NFL league
 * state (rbDev) and the dynasty's Coaching Credits. Online: off.
 */
(function (root) {
  'use strict';
  if (!root || !root.RBC27 || root.RBC27ProDevelopment) return;
  var R = root.RBC27, ID = 'coachMode', OWNER = 'proDevelopment';
  var D = root.RBC27ProDevelopmentCore;
  if (!D) return;
  var PATH_IDS = ['recruiter', 'developer', 'culture', 'tactician', 'program', 'champion'];

  function on() { try { return !!(R.on(ID) && R.on('proLeague') && root.RBC27ProLeague) && !R.online(); } catch (_) { return false; } }
  function L() { return root.RBC27ProLeague; }
  function C() { return root.RBC27FranchiseCore; }
  function nfl() { try { return !!(root.RBC27CoachMode && root.RBC27CoachMode.side() === 'nfl'); } catch (_) { return false; } }
  function ranks() {
    var CD = root.RBC27CoachDevelopment, m = R.master(), out = {};
    if (!CD || !CD.rank || !m) return out;
    PATH_IDS.forEach(function (id) { out[id] = Number(CD.rank(m, id)) || 0; });
    return out;
  }
  function starters(roster) { return C() && C().starters ? C().starters(roster) : []; }
  function dev(s) {
    var d = s.rbDev || (s.rbDev = {});
    d.progress = d.progress || {};
    return d;
  }
  // The last NFL week whose results are in (22 once the Super Bowl is).
  function lastDone(s) {
    if (s.phase === 'season') return Math.max(0, s.week - 1);
    var h = (s.history || []).slice(-1)[0];
    return h && h.year === s.year ? 22 : 0;
  }

  // Your draft class arrives: picks gain what your scouts saw.
  function draftClass(s, club, d, rk) {
    if (s.phase !== 'season' || d.boosted === s.year) return;
    d.boosted = s.year;
    d.rookies = (s.picks || []).filter(function (p) { return p[1] === club; }).map(function (p) { return p[2]; });
    var roster = s.teams[club] || [];
    D.draftBoosts(s, club, rk).forEach(function (b) {
      var p = roster.filter(function (x) { return x.id === b.id; })[0];
      if (p) { p.ovr = Math.min(99, p.ovr + b.n); p.rbScout = b.n; }
    });
  }
  // Results since the last look: credits, Front Office numbers, unlocks.
  function weeks(s, club, d, rk, mine) {
    var to = lastDone(s), from = d.year === s.year ? (d.week || 0) + 1 : 1;
    if (d.year !== s.year) { d.year = s.year; d.week = 0; }
    var credits = 0, o = mine ? s.office : null;
    for (var w = from; w <= to; w++) {
      credits += D.pay(s, club, w);
      D.progress(s, club, w, d.progress, starters, d.rookies || []);
      if (o) {
        var g = (s.weeks[w - 1] || []).filter(function (x) { return x.home === club || x.away === club; })[0];
        var add = D.weekOffice(g, club, rk);
        o.morale = Math.max(0, Math.min(100, o.morale + add.morale));
        o.fans = Math.max(0, Math.min(100, o.fans + add.fans));
        o.credits += add.credits;
      }
      d.week = w;
    }
    var m = R.master();
    if (credits && m) m.gmlcoach_credit = (Number(m.gmlcoach_credit) || 0) + credits;
  }
  // Right after the Super Bowl (phase 'renew'): growth, who stays, staff.
  function offseason(s, club, d, rk, mine) {
    if (s.phase !== 'renew' || d.grown === s.year) return;
    d.grown = s.year;
    var out = D.offseason(s, club, rk, starters, d.rookies || []), roster = s.teams[club] || [];
    var find = function (id) { return roster.filter(function (p) { return p.id === id; })[0]; };
    out.grow.forEach(function (g) { var p = find(g.id); if (p) p.ovr += g.n; });
    out.stay.forEach(function (id) { var p = find(id); if (p) { p.retired = false; p.rbStayed = s.year; } });
    var o = mine ? s.office : null;
    if (o) {
      out.staff.forEach(function (i) { if (o.staff[i] && o.staff[i].level < 10) o.staff[i].level++; });
      if (out.facility >= 0 && o.facilities[out.facility] < 10) o.facilities[out.facility]++;
    }
    d.last = {year: s.year, grow: out.grow.length, stay: out.stay.length, staff: o ? out.staff.length : 0, facility: o ? out.facility : -1};
  }
  function capRoom(s, d, rk, mine) {
    if (!mine || !s.office) return;
    var want = D.capRoom(rk), had = Number(d.cap) || 0;
    if (want !== had) { s.office.boost = Math.max(0, (Number(s.office.boost) || 0) + want - had); d.cap = want; }
  }
  function edge(s, club, rk) {
    var c = s.rbCoaches && s.rbCoaches[club];
    if (!c || !c.you) return;
    var e = D.edge(rk);
    if (e.rep || e.wins || e.firstSafe) c.edge = e; else delete c.edge;
  }
  function look(s) {
    var club = L().coaching();
    if (club < 0 || !s || !Array.isArray(s.teams)) return;
    var d = dev(s), rk = ranks(), mine = s.user === club;
    draftClass(s, club, d, rk);
    weeks(s, club, d, rk, mine);
    offseason(s, club, d, rk, mine);
    capRoom(s, d, rk, mine);
    edge(s, club, rk);
  }
  R.modifiers('proLeague.advanced').add(OWNER, function (v, c) {
    if (on() && c && c.state) { try { look(c.state); } catch (e) { console.warn('[NFL development] Week failed', e); } }
    return v;
  });

  // ---- the archetype page ---------------------------------------------------
  R.modifiers('coachDevelopment.text').add(OWNER, function (t, c) {
    if (t || !on() || !nfl() || !c || !D.PATHS[c.path]) return t;
    var p = D.PATHS[c.path];
    return {name: p.name, unlock: p.unlock, ranks: p.ranks};
  });
  R.modifiers('coachDevelopment.unlocked').add(OWNER, function (v, c) {
    if (v || !on() || !c) return v;
    var s = L().state();
    return !!(s && s.rbDev && D.unlocked(s.rbDev.progress)[c.id]);
  });
  // NFL JOB SECURITY: COACH DEVELOPMENT, bottom right.
  R.modifiers('jobSecurity.view').add(OWNER, function (v) {
    var CD = root.RBC27CoachDevelopment;
    if (!v || !on() || !nfl() || L().coaching() < 0 || !CD || !CD.open) return v;
    v.more = {label: 'COACH DEVELOPMENT', go: function () { CD.open(); }};
    return v;
  });
  // College coach with Pedigree ranks: NFL teams call sooner.
  R.modifiers('proLeague.callShare').add(OWNER, function (share) {
    if (!on()) return share;
    return share - D.edge(ranks()).share;
  });

  root.RBC27ProDevelopment = {look: function () { var s = L() && L().state(); if (on() && s) look(s); }};
})(typeof window !== 'undefined' ? window : null);
