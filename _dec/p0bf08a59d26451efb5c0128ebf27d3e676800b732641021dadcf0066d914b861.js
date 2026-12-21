/* RBC27 NFL coach decisions (Coach mode, debug toggle 'coachMode', off;
 * needs the NFL league, dynasty/pro-league.js).
 *
 * As an NFL head coach, after a week you coached there is a chance of one
 * decision before your next game: holdouts, a contract-year receiver, a
 * QB controversy, the owner wanting your coordinator gone, a media
 * guarantee, the trade deadline... (deck and rules:
 * dynasty/pro-dilemmas-core.js). It opens in the native Franchise menu with the player's roster card, and
 * the answer goes in AROUND THE LEAGUE under YOUR TEAM.
 *
 * College decisions are untouched: they run in the native college match
 * flow. NFL coordinators get player cards for their own unit.
 *
 * When: rolled on 'proLeague.advanced'. Shown at once when you moved the
 * week on the Franchise screens (source 'franchise'); otherwise it waits
 * for 'proLeague.opened' (the Franchise screens opening), so the college
 * calendar walking under cover never shows a card.
 * Saved inside the NFL league state (rbDilemma). Online: off.
 */
(function (root) {
  'use strict';
  if (!root || !root.RBC27 || root.RBC27ProDilemmas) return;
  var R = root.RBC27, ID = 'coachMode', OWNER = 'proDilemmas';
  var D = root.RBC27ProDilemmasCore;
  if (!D) return;

  function on() { try { return !!(R.on(ID) && R.on('proLeague') && root.RBC27ProLeague) && !R.online(); } catch (_) { return false; } }
  function L() { return root.RBC27ProLeague; }
  function lib() {
    var C = root.RBC27FranchiseCore;
    return {starters: C.starters, cost: C.cost, payroll: C.payroll, ceiling: function (s) { return C.ceiling(s); }};
  }
  function clubFor(s) {
    var club = L().coaching();
    return club >= 0 && s && s.user === club ? club : -1;
  }
  function book(s) {
    var d = s.rbDilemma;
    if (!d || d.year !== s.year) d = s.rbDilemma = {year: s.year, ids: {}, fam: {}, bets: [], checked: 0, log: []};
    return d;
  }
  function credits() { var m = R.master(); return m ? Number(m.gmlcoach_credit) || 0 : 0; }
  function news(s, text, tag) {
    var weeks = s.rbNews && s.rbNews.weeks, wk = weeks && weeks[weeks.length - 1];
    if (wk && Array.isArray(wk.items)) wk.items.unshift({k: tag || 'DECISION', t: text, s: ''});
  }
  function save() { try { var m = R.master(); if (m) root.gml_Script_s_savegame(m, m); } catch (_) {} }

  // After a week: bets that are now decided, then maybe a card.
  function week(s) {
    var club = clubFor(s);
    if (club < 0 || s.phase !== 'season') return;
    var d = book(s);
    D.settle(s, club, d.bets).forEach(function (r) {
      d.bets.splice(d.bets.indexOf(r.bet), 1);
      if (s.office) s.office.fans = Math.max(0, Math.min(100, s.office.fans + r.fans));
      var c = s.rbCoaches && s.rbCoaches[club];
      if (c && c.you) c.rep = (Number(c.rep) || 0) + r.rep;
      news(s, r.won ? 'You guaranteed the win and delivered. The city is all in.' : 'You guaranteed a win and lost. The guarantee is all anyone is talking about.', r.won ? 'YOUR GUY' : 'OWNER');
    });
    var played = s.week - 1;
    if (played <= d.checked) return;
    d.checked = played;
    if (d.pending && decision(s)) return;
    d.pending = null;
    var x = D.context(s, club, lib(), L().role()), o = D.pick(x, d);
    if (!o) return;
    d.ids[o.card.id] = played; d.fam[o.card.fam] = played;
    d.count = d.count || {}; d.count[o.card.id] = (d.count[o.card.id] || 0) + 1;
    d.pending = {id: o.card.id, club: club, week: played, v: o.sub.v, pid: o.sub.p ? o.sub.p.id : null};
  }
  R.modifiers('proLeague.advanced').add(OWNER, function (v, c) {
    if (on() && c && c.state) { try { week(c.state); } catch (e) { console.warn('[NFL decisions] Week failed', e); } }
    return v;
  });
  function decision(s) {
    if (!on() || !s || s.phase !== 'season') return null;
    var d = s.rbDilemma, club = clubFor(s), pending = d && d.pending;
    if (!pending || club < 0 || (pending.club != null && pending.club !== club)) return null;
    var card = D.DECK.find(function (c) { return c.id === pending.id; });
    var x = D.context(s, club, lib(), L().role());
    var sub = card && D.restore(card, x, pending);
    if (!sub || x.week !== pending.week) return null;
    var text = card.text(x, sub), costs = card.cost || [0, 0];
    return {
      title: text.title,
      message: text.msg,
      player: sub.p,
      credits: credits(),
      choices: D.labels(card, sub),
      effects: card.rows(x, sub).map(function (rows) { return rows.map(D.rowText); }),
      costs: costs,
      answer: function (i) {
        if (d.pending !== pending || L().state() !== s || costs[i] > credits() || (i !== 0 && i !== 1)) return false;
        var out = card.act(x, sub, i), m = R.master();
        if (out && out.cc && m) m.gmlcoach_credit = Math.max(0, (Number(m.gmlcoach_credit) || 0) + out.cc);
        d.pending = null;
        d.log = (d.log || []).concat([[x.week, card.id, i]]).slice(-20);
        news(s, text.title + ': ' + D.labels(card, sub)[i] + (sub.p ? ' (' + sub.p.name + ')' : '') + '.');
        save();
        return true;
      }
    };
  }

  R.modifiers('proLeague.decision').add(OWNER, function (value, ctx) {
    return decision(ctx.state) || value;
  });

  function show() { return !!(root.RBC27Franchise && root.RBC27Franchise.showDecision()); }
  root.RBC27ProDilemmas = {
    show: show,
    force: function (id) {
      if (!on()) return false;
      var s = L().state(), club = clubFor(s);
      if (club < 0 || s.phase !== 'season') return false;
      var x = D.context(s, club, lib(), L().role());
      var card = D.DECK.find(function (c) { return c.id === id; });
      var sub = card && D.eligible(card, x);
      if (!sub) return false;
      var d = book(s);
      d.pending = {id: id, club: club, week: x.week, v: 0, pid: sub.list ? sub.list[0].id : null};
      return show();
    }
  };
})(typeof window !== 'undefined' ? window : null);
