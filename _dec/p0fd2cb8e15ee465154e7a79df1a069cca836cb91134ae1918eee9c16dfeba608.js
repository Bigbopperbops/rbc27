/* RBC27 NFL trades (Coach mode): plain rules, no game globals.
 * dynasty/pro-trades.js (debug toggle 'proTrades', off) ties them to the
 * Franchise screens; tests/pro-trades-core.test.cjs.
 *
 * A deal is between your club (s.user) and one CPU club:
 *   {club, give: [your player ids], get: [their player ids],
 *    givePicks: [pick], getPicks: [pick]}
 * A pick is {year, round, club}: the draft held after season `year`, and
 * the club whose slot it is (it keeps that club's place in the order
 * wherever it goes). In season you can trade this year's and next year's
 * picks; on draft day, this draft's picks still to be made and next year's.
 * Who holds a traded pick is saved in the league (s.rbPickTrades, one row
 * {year, round, club, owner} per traded pick); franchise-core.js drafts
 * from it. Trades are logged in s.rbTrades (newest last, RULES.keep rows).
 *
 * Worth (value): rating counts more the higher it goes, young players a
 * little more, old ones less, and a cheap contract adds what it saves
 * against the market price (franchise-core cost()) for up to three years.
 * A pick is worth a rookie of the rating that slot usually gets, less for
 * not knowing who it will be, and less again a year out. In season a
 * pick's slot is guessed from the club's record after three games (worst
 * picks first; the middle of the round before that).
 * Several pieces count less than one: on each side the best piece counts
 * in full and the rest at RULES.depth.
 *
 * A CPU club says yes (verdict) when what it gets is worth at least what it
 * gives times RULES.margin plus RULES.edge (picks for picks: RULES.pickMargin
 * plus RULES.pickEdge). It values a player who would
 * start for it more (RULES.need), and a starter it gives away more too.
 * Both rosters must fit the roster limit and the cap (yours includes your
 * Front Office boost). A lineup slot the deal empties is filled right
 * after it: the best free agent at that position whose salary fits, else a
 * minimum-salary player (verdict().fills says which, for your side).
 *
 *   T = RBC27ProTradesCore.bind(C)   C = RBC27FranchiseCore
 *   T.value(s, p) / T.pickValue(s, pick)
 *   T.picks(s, club)                 picks the club holds that can be traded
 *   T.owner(s, pick)                 who holds a pick now
 *   T.check(s, deal)                 throws an Error with a reason if not allowed
 *   T.verdict(s, deal)               {accepts, gets, gives, short, mood, fills}
 *   T.apply(s, deal)                 checks, asks the CPU, then makes the trade
 *   T.offer(s, pid, club, rng)       a deal a CPU club would send you for player pid
 *   T.offers(s, block, rng)          this week's CPU offers (at most RULES.offersPerWeek)
 *   T.onClock(s)                     your pick on the clock on draft day, else null
 *   T.draftDeals(s)                  {down: [deal], up: [deal]} when you are on the clock
 */
(function (root) {
  'use strict';

  var RULES = {
    deadline: 9, maxPlayers: 3, maxPicks: 3, margin: 1.08, edge: 3, pickMargin: 1.03, pickEdge: 1, need: 1.15, depth: 0.6,
    pickDiscount: 0.75, futureDiscount: 0.85, contractYears: 3, contractWeight: 0.6,
    keep: 30, offersPerWeek: 1, offerChance: 20, blockChance: 60, offerTries: 6, wanted: 75, downReach: 40,
    // Rating a draft slot usually gets (overall pick 0-223), from the board
    // franchise-core.js builds; between rows the rating is interpolated.
    board: [[0, 90], [16, 84], [32, 82], [64, 78], [96, 75], [128, 73], [160, 71], [192, 69], [223, 65]]
  };
  var CLUBS = 32;

  function bind(C) {
    if (!C) throw Error('Franchise rules missing');
    var rounds = C.rounds;

    function check(ok, why) { if (!ok) throw Error(why); }
    function num(v, d) { v = Number(v); return Number.isFinite(v) ? v : d; }
    function find(roster, id) { for (var i = 0; i < roster.length; i++) if (roster[i].id === id) return roster[i]; return null; }

    function worth(ovr) { return Math.pow(Math.max(0, ovr - 55) / 10, 2.2) * 10; }
    function ageFactor(age) { return age <= 25 ? 1.1 : age <= 28 ? 1 : age <= 30 ? 0.85 : age <= 32 ? 0.65 : 0.45; }
    function value(s, p) {
      if (!p || p.retired) return 0;
      var years = Math.min(RULES.contractYears, Math.max(0, num(p.years, 0)));
      var save = (C.cost(p.ovr) - num(p.salary, 0)) * years * RULES.contractWeight;
      return Math.max(0, worth(p.ovr) * ageFactor(num(p.age, 27)) + save);
    }

    // ---- picks ------------------------------------------------------------
    // The drafts a pick can come from right now.
    function years(s) {
      if (s.phase === 'season') return [s.year, s.year + 1];
      if (s.phase === 'draft') return [s.year, s.year + 1];
      return [];
    }
    function rows(s) { return Array.isArray(s.rbPickTrades) ? s.rbPickTrades : []; }
    function same(a, b) { return a.year === b.year && a.round === b.round && a.club === b.club; }
    function owner(s, pick) {
      var t = rows(s).filter(function (r) { return same(r, pick); })[0];
      return t ? t.owner : pick.club;
    }
    // Overall pick index of this draft (draft day only), else -1.
    function overall(s, pick) {
      if (s.phase !== 'draft' || pick.year !== s.year || !Array.isArray(s.order)) return -1;
      var at = s.order.indexOf(pick.club);
      return at < 0 ? -1 : (pick.round - 1) * CLUBS + at;
    }
    // Where in the round a pick should land: the real slot on draft day,
    // the club's place in the standings this season (worst = 0), the
    // middle a year out.
    function slot(s, pick) {
      var i = overall(s, pick);
      if (i >= 0) return i % CLUBS;
      if (pick.year !== s.year) return 15.5;
      var t = C.table(s), me = t[pick.club];
      // Too early to tell: the middle of the round.
      if (!me || me.w + me.l + me.t < 3) return 15.5;
      var score = function (r) { return (r.w - r.l) * 100 + r.diff; };
      return t.filter(function (r) { return score(r) < score(me); }).length +
        (t.filter(function (r) { return score(r) === score(me); }).length - 1) / 2;
    }
    function boardOvr(i) {
      var b = RULES.board;
      if (i <= b[0][0]) return b[0][1];
      for (var k = 1; k < b.length; k++) if (i <= b[k][0]) {
        var a = b[k - 1], c = b[k];
        return a[1] + (c[1] - a[1]) * (i - a[0]) / (c[0] - a[0]);
      }
      return b[b.length - 1][1];
    }
    function pickValue(s, pick) {
      var i = (pick.round - 1) * CLUBS + slot(s, pick);
      var v = value(s, {ovr: Math.round(boardOvr(i)), age: 22, salary: 1, years: 4}) * RULES.pickDiscount;
      return pick.year > s.year ? v * RULES.futureDiscount : v;
    }
    function picks(s, club) {
      var out = [];
      years(s).forEach(function (year) {
        for (var round = 1; round <= rounds; round++) for (var c = 0; c < CLUBS; c++) {
          var p = {year: year, round: round, club: c};
          if (owner(s, p) !== club) continue;
          var i = overall(s, p);
          if (s.phase === 'draft' && year === s.year && (i < 0 || i < s.pick)) continue;
          out.push(p);
        }
      });
      return out;
    }

    // ---- a deal -----------------------------------------------------------
    function ids(list) { return Array.isArray(list) ? list : []; }
    function plist(list) {
      return ids(list).map(function (p) { return {year: num(p && p.year, -1), round: num(p && p.round, -1), club: num(p && p.club, -1)}; });
    }
    function norm(deal) {
      return {club: num(deal && deal.club, -1), give: ids(deal && deal.give).slice(), get: ids(deal && deal.get).slice(),
        givePicks: plist(deal && deal.givePicks), getPicks: plist(deal && deal.getPicks)};
    }
    function unique(list, key) {
      var seen = {};
      return list.every(function (x) { var k = key(x); if (seen[k]) return false; seen[k] = 1; return true; });
    }
    function pickKey(p) { return p.year + ':' + p.round + ':' + p.club; }
    // The two rosters after the deal (copies; nothing changes).
    function after(s, d) {
      var mine = s.teams[s.user], theirs = s.teams[d.club];
      var out = d.give.map(function (id) { return find(mine, id); }), inn = d.get.map(function (id) { return find(theirs, id); });
      return {out: out, inn: inn,
        mine: mine.filter(function (p) { return out.indexOf(p) < 0; }).concat(inn),
        theirs: theirs.filter(function (p) { return inn.indexOf(p) < 0; }).concat(out)};
    }
    // Lineup slots a roster would have no player for, and who fills them:
    // the best free agent at the position whose salary fits, else a
    // minimum-salary player (franchise-core fill()). [{pos, p}] (p null =
    // a new minimum player).
    function fillers(s, roster, club) {
      var room = C.ceiling(s, club) - C.payroll(roster), taken = [];
      return C.needs(roster).map(function (pos, i, all) {
        var left = all.length - i - 1;
        var p = (s.market || []).filter(function (q) {
          return q.pos === pos && !q.retired && q.years > 0 && taken.indexOf(q) < 0 && q.salary <= room - left;
        }).sort(function (x, y) { return y.ovr - x.ovr || x.salary - y.salary; })[0] || null;
        if (p) { taken.push(p); room -= p.salary; } else room -= 1;
        return {pos: pos, p: p};
      });
    }
    function fillNeeds(s, club) {
      var roster = s.teams[club];
      fillers(s, roster, club).forEach(function (f) {
        if (!f.p) return;
        s.market.splice(s.market.indexOf(f.p), 1);
        roster.push(f.p);
      });
      if (C.needs(roster).length) C.fill(s, roster);
    }
    function checkDeal(s, deal) {
      var d = norm(deal);
      check(s && Array.isArray(s.teams) && s.user >= 0 && s.user < CLUBS, 'No club to trade for');
      check(d.club >= 0 && d.club < CLUBS && d.club !== s.user, 'Pick a club to trade with');
      var draft = s.phase === 'draft';
      check(s.phase === 'season' && s.week <= RULES.deadline || draft, 'Trade deadline passed');
      if (draft) check(!d.give.length && !d.get.length, 'Only picks move on draft day');
      check(d.give.length + d.givePicks.length > 0 && d.get.length + d.getPicks.length > 0, 'Both sides need something');
      check(d.give.length <= RULES.maxPlayers && d.get.length <= RULES.maxPlayers, 'Up to ' + RULES.maxPlayers + ' players a side');
      check(d.givePicks.length <= RULES.maxPicks && d.getPicks.length <= RULES.maxPicks, 'Up to ' + RULES.maxPicks + ' picks a side');
      check(unique(d.give, String) && unique(d.get, String) && unique(d.givePicks.concat(d.getPicks), pickKey), 'Each piece once');
      var a = after(s, d);
      check(a.out.every(function (p) { return p && !p.retired; }), 'Player unavailable');
      check(a.inn.every(function (p) { return p && !p.retired; }), 'Player unavailable');
      var ok = picks(s, s.user).map(pickKey), theirs = picks(s, d.club).map(pickKey);
      check(d.givePicks.every(function (p) { return ok.indexOf(pickKey(p)) >= 0; }), 'You do not hold that pick');
      check(d.getPicks.every(function (p) { return theirs.indexOf(pickKey(p)) >= 0; }), 'They do not hold that pick');
      // A slot the deal empties is filled after it (fillers), and that
      // player needs a roster spot and cap room too.
      check(a.mine.length + C.needs(a.mine).length <= C.limit, 'Your roster would be over ' + C.limit);
      check(a.theirs.length + C.needs(a.theirs).length <= C.limit, 'Their roster would be over ' + C.limit);
      check(C.payroll(a.mine) + C.needs(a.mine).length <= C.ceiling(s, s.user), 'Over the salary cap');
      check(C.payroll(a.theirs) + C.needs(a.theirs).length <= C.ceiling(s, d.club), 'Other club over cap');
      return {d: d, a: a};
    }

    // Each side's pieces: the best counts in full, the rest at RULES.depth.
    function total(list) {
      return list.slice().sort(function (x, y) { return y - x; }).reduce(function (v, x, i) { return v + x * (i ? RULES.depth : 1); }, 0);
    }
    function starts(roster, p) { return C.starters(roster).indexOf(p) >= 0; }
    function verdict(s, deal) {
      var c = checkDeal(s, deal), d = c.d, a = c.a, theirs = s.teams[d.club];
      var gets = a.out.map(function (p) { return value(s, p) * (starts(a.theirs, p) ? RULES.need : 1); })
        .concat(d.givePicks.map(function (p) { return pickValue(s, p); }));
      var gives = a.inn.map(function (p) { return value(s, p) * (starts(theirs, p) ? RULES.need : 1); })
        .concat(d.getPicks.map(function (p) { return pickValue(s, p); }));
      // Picks for picks are like for like: a smaller margin.
      var picksOnly = !a.out.length && !a.inn.length;
      var g = total(gets), cost = total(gives), short;
      var need = cost * (picksOnly ? RULES.pickMargin : RULES.margin) + (picksOnly ? RULES.pickEdge : RULES.edge);
      short = Math.max(0, need - g);
      return {accepts: g >= need, gets: Math.round(g), gives: Math.round(cost), short: Math.round(short),
        mood: g >= need ? 'YES' : short <= need * 0.15 ? 'CLOSE' : 'NO',
        fills: s.phase === 'season' ? fillers(s, a.mine, s.user) : []};
    }
    function hold(s, pick, club) {
      var list = s.rbPickTrades = rows(s).filter(function (r) { return !same(r, pick); });
      if (club !== pick.club) list.push({year: pick.year, round: pick.round, club: pick.club, owner: club});
    }
    function apply(s, deal) {
      var v = verdict(s, deal);
      check(v.accepts, 'Trade declined');
      var d = norm(deal), a = after(s, d), mine = s.teams[s.user], theirs = s.teams[d.club];
      a.out.forEach(function (p) { mine.splice(mine.indexOf(p), 1); theirs.push(p); });
      a.inn.forEach(function (p) { theirs.splice(theirs.indexOf(p), 1); mine.push(p); });
      // Empty lineup slots are filled now (draft day moves only picks).
      if (s.phase === 'season') { fillNeeds(s, s.user); fillNeeds(s, d.club); }
      d.givePicks.forEach(function (p) { hold(s, p, d.club); });
      d.getPicks.forEach(function (p) { hold(s, p, s.user); });
      var log = s.rbTrades = Array.isArray(s.rbTrades) ? s.rbTrades : [];
      log.push({year: s.year, week: s.week, phase: s.phase, club: d.club,
        give: a.out.map(function (p) { return {id: p.id, name: p.name, pos: p.pos}; }),
        get: a.inn.map(function (p) { return {id: p.id, name: p.name, pos: p.pos}; }),
        givePicks: d.givePicks, getPicks: d.getPicks});
      if (log.length > RULES.keep) log.splice(0, log.length - RULES.keep);
      // Your pick on the clock went away: the CPU clubs pick until you are up.
      if (s.phase === 'draft' && C.continueDraft) C.continueDraft(s);
      return v;
    }

    // ---- CPU offers -------------------------------------------------------
    // What a CPU club would send for one of your players: the smallest
    // package of its picks (and, if that is not enough, a player at the same
    // position) that it still says yes to and that is worth most to you.
    function offer(s, pid, club) {
      if (s.phase !== 'season' || s.week > RULES.deadline || club === s.user) return null;
      var p = find(s.teams[s.user], pid);
      if (!p || p.retired) return null;
      var mine = picks(s, club).sort(function (x, y) { return pickValue(s, y) - pickValue(s, x); });
      var swaps = [[]].concat(s.teams[club].filter(function (q) { return q.pos === p.pos && !q.retired && q.ovr < p.ovr; })
        .sort(function (x, y) { return y.ovr - x.ovr; }).slice(0, 2).map(function (q) { return [q.id]; }));
      var best = null;
      swaps.forEach(function (get) {
        // Add their picks, most valuable first, while the club still says yes.
        var deal = {club: club, give: [pid], get: get, givePicks: [], getPicks: []};
        if (!ok(deal)) return;
        mine.forEach(function (pk) {
          if (deal.getPicks.length >= 2) return;
          var next = {club: club, give: [pid], get: get, givePicks: [], getPicks: deal.getPicks.concat([pk])};
          if (ok(next)) deal = next;
        });
        if (!deal.get.length && !deal.getPicks.length) return;
        var w = worthToYou(deal);
        if (!best || w > best.w) best = {deal: deal, w: w};
      });
      return best ? best.deal : null;
      function ok(deal) { try { return verdict(s, deal).accepts; } catch (_) { return false; } }
      function worthToYou(deal) {
        return total(deal.get.map(function (id) { return value(s, find(s.teams[club], id)); })
          .concat(deal.getPicks.map(function (pk) { return pickValue(s, pk); })));
      }
    }
    // This week's offers: one at most. A week brings one RULES.offerChance
    // percent of the time, RULES.blockChance when you have players on your
    // trade block (ids), and then it is for a block player, or else one of
    // your RULES.wanted+ players. The club is one that would start him.
    function offers(s, block, rng) {
      rng = rng || Math.random;
      if (s.phase !== 'season' || s.week > RULES.deadline || s.user < 0) return [];
      var mine = s.teams[s.user].filter(function (p) { return !p.retired; });
      block = ids(block).filter(function (id) { return !!find(mine, id); });
      if (rng() * 100 >= (block.length ? RULES.blockChance : RULES.offerChance)) return [];
      var pool = block.length ? block.map(function (id) { return find(mine, id); })
        : mine.filter(function (p) { return p.ovr >= RULES.wanted; });
      var out = [];
      for (var t = 0; t < RULES.offerTries && pool.length && out.length < RULES.offersPerWeek; t++) {
        var p = pool.splice(Math.floor(rng() * pool.length), 1)[0], clubs = [];
        for (var c = 0; c < CLUBS; c++) {
          if (c === s.user) continue;
          var st = C.starters(s.teams[c]).filter(function (q) { return q.pos === p.pos; });
          if (st.some(function (q) { return q.ovr < p.ovr; })) clubs.push(c);
        }
        while (clubs.length && out.length < RULES.offersPerWeek) {
          var deal = offer(s, p.id, clubs.splice(Math.floor(rng() * clubs.length), 1)[0]);
          if (deal) out.push(deal);
        }
      }
      return out;
    }

    // ---- draft day --------------------------------------------------------
    function onClock(s) {
      if (s.phase !== 'draft' || !Array.isArray(s.order) || !Number.isInteger(s.pick)) return null;
      var club = s.order[s.pick % CLUBS], p = {year: s.year, round: 1 + Math.floor(s.pick / CLUBS), club: club};
      return owner(s, p) === s.user ? p : null;
    }
    function accepts(s, deal) { try { return verdict(s, deal).accepts; } catch (_) { return false; } }
    // Trade down: a club picking later (within RULES.downReach picks) takes
    // your pick and gives its own plus its most valuable other pick that it
    // still says yes to. Trade up: nobody picks before the clock, so up
    // moves your next pick this draft earlier: it (plus your cheapest pick
    // that gets a yes, if needed) for a club's pick between now and then.
    function draftDeals(s) {
      var now = onClock(s), out = {down: [], up: []};
      if (!now) return out;
      var at = s.pick, held = picks(s, s.user).filter(function (p) { return !same(p, now); });
      var seen = {};
      for (var i = at + 1; i < Math.min(at + RULES.downReach, rounds * CLUBS) && out.down.length < 2; i++) {
        var club = s.order[i % CLUBS], theirs = {year: s.year, round: 1 + Math.floor(i / CLUBS), club: club}, holder = owner(s, theirs);
        if (holder === s.user || seen[holder]) continue;
        seen[holder] = 1;
        var extra = picks(s, holder).filter(function (p) { return !same(p, theirs); })
          .sort(function (x, y) { return pickValue(s, y) - pickValue(s, x); });
        for (var k = 0; k < extra.length; k++) {
          var deal = {club: holder, give: [], get: [], givePicks: [now], getPicks: [theirs, extra[k]]};
          if (accepts(s, deal)) { out.down.push(deal); break; }
        }
      }
      // Up: your next pick this draft plus one more of yours for a pick
      // between now and then.
      var next = held.filter(function (p) { return p.year === s.year; })
        .sort(function (x, y) { return overall(s, x) - overall(s, y); })[0];
      if (next) {
        var stop = overall(s, next), more = held.filter(function (p) { return !same(p, next); })
          .sort(function (x, y) { return pickValue(s, x) - pickValue(s, y); });
        seen = {};
        for (var j = at + 1; j < stop && out.up.length < 2; j++) {
          var c2 = s.order[j % CLUBS], want = {year: s.year, round: 1 + Math.floor(j / CLUBS), club: c2}, h2 = owner(s, want);
          if (h2 === s.user || seen[h2]) continue;
          seen[h2] = 1;
          // Give the cheapest extra pick that gets a yes.
          for (var m = -1; m < more.length; m++) {
            var d2 = m < 0 ? {club: h2, give: [], get: [], givePicks: [next], getPicks: [want]}
              : {club: h2, give: [], get: [], givePicks: [next, more[m]], getPicks: [want]};
            if (accepts(s, d2)) { out.up.push(d2); break; }
          }
        }
      }
      return out;
    }

    return {RULES: RULES, value: value, pickValue: pickValue, picks: picks, owner: owner, overall: overall,
      check: function (s, deal) { checkDeal(s, deal); return true; }, verdict: verdict, apply: apply,
      offer: offer, offers: offers, onClock: onClock, draftDeals: draftDeals};
  }

  var api = {RULES: RULES, bind: bind};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else if (root) root.RBC27ProTradesCore = api;
})(typeof window === 'undefined' ? null : window);
