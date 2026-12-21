/* RBC27 NFL trades (Coach mode, debug toggle 'proTrades', off; needs the
 * NFL league, dynasty/pro-league.js, with you as an NFL head coach).
 *
 * Owns: the trade screen. TRADE on a player's card in your Franchise roster
 * (before the week 9 deadline) opens it instead of TFM's same-position
 * list: pick a club, up to 3 players and 3 picks a side (this year's draft,
 * 'R1', and next year's, 'NEXT R1'), and the CPU's answer shows as you
 * build the deal.
 * PROPOSE makes the trade when they would say yes. The same screen puts the
 * player you opened it from on your trade block or takes him off
 * (s.rbTradeBlock, player ids; CPU offers use it).
 * Rules: dynasty/pro-trades-core.js. Saves go through the Franchise screens
 * (the done() that pro-league.js passes in), so everything stays inside
 * rb_nfl_state. Shared people (people.js) follow a traded player on their
 * next sync; this file asks for one right after a trade.
 *
 * CPU offers: after each NFL week up to the deadline a club may send one
 * offer (mostly for players on your block). It shows as a TRADE OFFER card
 * with ACCEPT / DECLINE on the Franchise hub, after any coach decision,
 * and only for that week (s.rbTradeOffer). An accepted trade goes in the
 * league news.
 *
 * Draft day: TRADE PICK beside PASS PICK on your draft board (while you
 * are on the clock) lists up to two trade-down and two trade-up deals that
 * CPU clubs would take; TAKE makes one and the draft goes on.
 *
 * Uses: 'proLeague.trade' (pro-league.js asks when TRADE is pressed;
 * answer true when this screen opened), 'proLeague.advanced' (each NFL
 * week: roll the offer), 'proLeague.decision' (the offer card),
 * 'proLeague.draftButton' (TRADE PICK on the draft board).
 * Online: off (dynasty feature).
 */
(function (root) {
  'use strict';
  if (!root || !root.RBC27 || root.RBC27ProTrades) return;
  var R = root.RBC27, ID = 'proTrades', TC = root.RBC27ProTradesCore;
  if (!TC) return;

  R.knobs('New features (test)', [
    {key: ID, label: 'NFL Coach Mode: trades (players and picks, CPU offers, draft day)', toggle: true, on: false}
  ]);
  R.feature({id: ID, area: 'dynasty', name: 'NFL Coach Mode: trades', default: false, online: 'off'});

  var ROWS = 9, CLUBS = 32;
  function on() { try { return !!(R.on(ID) && R.on('proLeague') && root.RBC27ProLeague) && !R.online(); } catch (_) { return false; } }
  function L() { return root.RBC27ProLeague; }
  var bound = null;
  function T() { return bound || (root.RBC27FranchiseCore ? (bound = TC.bind(root.RBC27FranchiseCore)) : null); }
  function code(club) { return (L() && L().code(club)) || ('#' + club); }
  function team(club) { return (L() && L().team(club)) || code(club); }
  function last(p) { return p.last || String(p.name || '').split(' ').slice(-1)[0]; }
  function block(s) { return Array.isArray(s.rbTradeBlock) ? s.rbTradeBlock : []; }

  // ---- the screen ---------------------------------------------------------
  var page = null, css = null, v = null;
  function install() {
    if (page) return;
    css = document.createElement('style');
    var gp = root.RBC27UI.gp;
    css.textContent = [
      '#rbc-trade{z-index:99991}',
      '#rbc-trade .tr-r{white-space:nowrap;overflow:hidden;cursor:pointer}',
      '#rbc-trade .tr-r.tr-on{color:#e8c86a}',
      '#rbc-trade .tr-n{white-space:nowrap;overflow:hidden}',
      '#rbc-trade .tr-s{font-size:' + gp(7) + ';line-height:' + gp(9) + ';white-space:normal}'
    ].join('');
    document.head.appendChild(css);
    page = document.createElement('div');
    page.id = 'rbc-trade';
    page.className = 'rbc-ui-screen';
    document.body.appendChild(page);
    page.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-act]');
      if (b && !b.disabled) act(b.getAttribute('data-act'));
    });
  }
  function close() { if (page) page.style.display = 'none'; v = null; }

  // v = {s, p (the player you opened it from), done, club, deal, tab: {give, get}, at: {give, get}, msg}
  function open(s, p, done) {
    var t = T();
    if (!t || !root.RBC27UI || typeof document === 'undefined') return false;
    install();
    var club = (s.user + 1) % CLUBS;
    v = {s: s, p: p, done: done, club: club, deal: fresh(club, p), tab: {give: 'players', get: 'players'}, at: {give: 0, get: 0}, msg: ''};
    page.style.setProperty('--rbc-ui-fill', '#0b3069');
    draw();
    page.style.display = 'flex';
    return true;
  }
  function fresh(club, p) { return {club: club, give: p ? [p.id] : [], get: [], givePicks: [], getPicks: []}; }

  // The league's years are a count (1, 2, ...), so picks read as this
  // draft's ('R1') or next year's ('NEXT R1').
  function draftName(s, pk) { return (pk.year > s.year ? 'NEXT R' : 'R') + pk.round; }
  function pickText(pk) {
    return draftName(v.s, pk) + (pk.club === v.s.user ? '' : ' ' + code(pk.club));
  }
  function same(a, b) { return a.year === b.year && a.round === b.round && a.club === b.club; }
  function has(list, pk) { return list.some(function (x) { return same(x, pk); }); }
  // The rows of one side: players (best first) or picks.
  function rows(side) {
    var s = v.s, club = side === 'give' ? s.user : v.club, sel = side === 'give' ? v.deal.give : v.deal.get;
    var selP = side === 'give' ? v.deal.givePicks : v.deal.getPicks, onBlock = block(s);
    if (v.tab[side] === 'picks') {
      return T().picks(s, club).map(function (pk) {
        return {key: 'pk:' + pk.year + ':' + pk.round + ':' + pk.club, on: has(selP, pk), left: pickText(pk),
          right: Math.round(T().pickValue(s, pk)) + ''};
      });
    }
    return s.teams[club].filter(function (q) { return !q.retired; }).slice()
      .sort(function (a, b) { return b.ovr - a.ovr || a.id - b.id; }).map(function (q) {
        var tag = side === 'give' && onBlock.indexOf(q.id) >= 0 ? ' *' : '';
        return {key: 'pl:' + q.id, on: sel.indexOf(q.id) >= 0, left: q.pos + ' ' + last(q).toUpperCase() + tag,
          right: q.ovr + ' $' + q.salary + 'M'};
      });
  }
  function draw() {
    var UI = root.RBC27UI, at = UI.at, esc = UI.esc, s = v.s, t = T();
    var h = '<div class="rbc-ui-stage">' + UI.header('TRADE', {badges: false, right: 'DEADLINE WK ' + t.RULES.deadline});
    // Your cap room, then the club you are trading with.
    var C = root.RBC27FranchiseCore;
    h += '<div class="tr-n" style="' + at(10, 34, 220) + '">CAP ROOM $' + esc(C.ceiling(s, s.user) - C.payroll(s.teams[s.user])) + 'M</div>';
    h += '<button type="button" class="rbc-ui-tri rbc-ui-l" data-act="club:-1" style="' + at(244, 28) + '"></button>';
    h += '<div class="tr-n" style="' + at(260, 34, 196) + ';text-align:center">' + esc(team(v.club).toUpperCase()) + '</div>';
    h += '<button type="button" class="rbc-ui-tri rbc-ui-r" data-act="club:1" style="' + at(458, 28) + '"></button>';
    [['give', 8, 'YOU GIVE'], ['get', 244, 'YOU GET']].forEach(function (c) {
      var side = c[0], x = c[1], list = rows(side), from = v.at[side] * ROWS;
      if (from >= list.length) from = v.at[side] = 0;
      h += '<div class="rbc-ui-frame" style="' + at(x, 54, 228, 148) + '"><div class="rbc-ui-ft"><span>' + c[2] + '</span></div></div>';
      list.slice(from, from + ROWS).forEach(function (r, i) {
        var y = 60 + i * 15.5;
        h += '<div class="tr-r' + (r.on ? ' tr-on' : '') + '" data-act="' + side + ':' + r.key + '" style="' + at(x + 6, y, 216) + '">' +
          (r.on ? '+ ' : '') + esc(r.left) + '<span style="float:right">' + esc(r.right) + '</span></div>';
      });
      if (!list.length) h += '<div class="tr-n rbc-ui-dim" style="' + at(x + 6, 60, 216) + '">NONE</div>';
      // Tabs and paging under the frame.
      ['players', 'picks'].forEach(function (tab, i) {
        h += UI.button(tab.toUpperCase(), {cls: v.tab[side] === tab ? 'rbc-ui-sel' : '',
          attrs: {'data-act': 'tab:' + side + ':' + tab, style: at(x + i * 76, 206, 72, 18)}});
      });
      h += '<button type="button" class="rbc-ui-tri rbc-ui-l" data-act="page:' + side + ':-1" style="' + at(x + 168, 203) + '"' + (from ? '' : ' disabled') + '></button>';
      h += '<button type="button" class="rbc-ui-tri rbc-ui-r" data-act="page:' + side + ':1" style="' + at(x + 196, 203) + '"' + (from + ROWS < list.length ? '' : ' disabled') + '></button>';
    });
    // Bottom: back, trade block, their answer, propose.
    h += UI.icon('back', {label: 'Back', attrs: {'data-act': 'back', style: at(5, 232, 32, 31)}});
    if (v.p) {
      var onIt = block(s).indexOf(v.p.id) >= 0;
      h += UI.button(onIt ? 'OFF BLOCK' : 'ON BLOCK', {attrs: {'data-act': 'block', style: at(42, 232, 86, 31)}});
    }
    var a = answer();
    h += '<div class="tr-s ' + a.cls + '" style="' + at(134, 230, 178, 36) + '">' + esc(v.msg || a.text) + '</div>';
    h += UI.button('PROPOSE', {cls: a.ok ? '' : 'rbc-ui-off', attrs: {'data-act': 'propose', style: at(316, 232, 150, 31)}});
    page.innerHTML = h + '</div>';
    var b = page.querySelector('[data-act="propose"]');
    if (b && !a.ok) b.disabled = true;
  }
  // Their answer to the deal as it stands.
  function answer() {
    var d = v.deal;
    if (!d.give.length && !d.givePicks.length || !d.get.length && !d.getPicks.length)
      return {ok: false, cls: 'rbc-ui-dim', text: 'PICK WHAT YOU GIVE AND WHAT YOU WANT.'};
    var r;
    try { r = T().verdict(v.s, d); } catch (e) { return {ok: false, cls: 'rbc-ui-bad', text: String(e.message || e).toUpperCase() + '.'}; }
    var fill = r.fills.map(function (f) { return f.p ? last(f.p).toUpperCase() + ' (' + f.pos + ', FREE AGENT)' : 'A ' + f.pos + ' AT THE MINIMUM'; });
    var also = fill.length ? ' YOU SIGN ' + fill.join(', ') + '.' : '';
    if (r.accepts) return {ok: true, cls: 'rbc-ui-good', text: code(v.club) + ' SAY YES.' + also};
    if (r.mood === 'CLOSE') return {ok: false, cls: 'rbc-ui-gold', text: 'CLOSE. ADD A LITTLE MORE.' + also};
    return {ok: false, cls: 'rbc-ui-bad', text: code(v.club) + ' SAY NO. NOT ENOUGH COMING BACK.' + also};
  }
  function toggle(list, x, max, what) {
    var i = list.indexOf(x);
    if (i >= 0) { list.splice(i, 1); return; }
    if (list.length >= max) { v.msg = 'UP TO ' + max + ' ' + what + ' A SIDE.'; return; }
    list.push(x);
  }
  function act(a) {
    if (!v) return;
    if (v.draft) {
      if (a === 'back') return close();
      var q = a.split(':');
      if (q[0] === 'deal') return takeDeal(q[1], Number(q[2]));
      return;
    }
    var p = a.split(':'), d = v.deal;
    v.msg = '';
    if (a === 'back') return close();
    if (p[0] === 'club') {
      v.club = (v.club + Number(p[1]) + CLUBS) % CLUBS;
      if (v.club === v.s.user) v.club = (v.club + Number(p[1]) + CLUBS) % CLUBS;
      v.deal = {club: v.club, give: d.give, get: [], givePicks: d.givePicks, getPicks: []};
      v.at.get = 0;
    } else if (p[0] === 'tab') { v.tab[p[1]] = p[2]; v.at[p[1]] = 0; }
    else if (p[0] === 'page') v.at[p[1]] = Math.max(0, v.at[p[1]] + Number(p[2]));
    else if (p[1] === 'pl') toggle(p[0] === 'give' ? d.give : d.get, Number(p[2]), T().RULES.maxPlayers, 'PLAYERS');
    else if (p[1] === 'pk') {
      var pk = {year: Number(p[2]), round: Number(p[3]), club: Number(p[4])}, list = p[0] === 'give' ? d.givePicks : d.getPicks;
      var i = -1;
      list.forEach(function (x, k) { if (same(x, pk)) i = k; });
      if (i >= 0) list.splice(i, 1);
      else if (list.length >= T().RULES.maxPicks) v.msg = 'UP TO ' + T().RULES.maxPicks + ' PICKS A SIDE.';
      else list.push(pk);
    } else if (a === 'block') return setBlock();
    else if (a === 'propose') return propose();
    draw();
  }
  // The trade block is saved with the league (done() commits it); the
  // screen stays open.
  function setBlock() {
    var id = v.p.id, add = block(v.s).indexOf(id) < 0, name = last(v.p).toUpperCase();
    var ok = v.done(function (n) {
      var b = (Array.isArray(n.rbTradeBlock) ? n.rbTradeBlock : []).filter(function (x) {
        return x !== id && n.teams[n.user].some(function (q) { return q.id === x; });
      });
      if (add) b.push(id);
      n.rbTradeBlock = b;
    }, (add ? 'Put ' : 'Took ') + v.p.name + (add ? ' on' : ' off') + ' the trade block', true);
    Promise.resolve(ok).then(function (saved) {
      if (!v) return;
      v.s = current();
      v.msg = saved === false ? 'COULD NOT SAVE.' : name + (add ? ' IS ON THE BLOCK.' : ' IS OFF THE BLOCK.');
      draw();
    });
  }
  function propose() {
    var d = JSON.parse(JSON.stringify(v.deal)), club = v.club, done = v.done, msg;
    try { T().verdict(v.s, d); } catch (e) { v.msg = String(e.message || e).toUpperCase() + '.'; return draw(); }
    msg = 'Traded with the ' + team(club);
    close();
    try {
      Promise.resolve(done(function (n) { T().apply(n, d); }, msg)).then(function (saved) {
        if (saved !== false && root.RBC27People && root.RBC27People.sync) { try { root.RBC27People.sync(); } catch (_) {} }
      });
    } catch (e) { console.warn('[NFL trades] Trade failed', e); }
  }
  // The league as saved after done() (Franchise keeps its own copy; the
  // league's copy is the one pro-league.js holds).
  function current() { var s = L() && L().state(); return s || v.s; }

  // ---- CPU offers ---------------------------------------------------------
  // Once a week before the deadline a club may send an offer (rules:
  // T.offers, mostly for players on your block). It waits as a card on the
  // Franchise hub, after any coach decision, for that week only.
  function credits() { var m = R.master(); return m ? Number(m.gmlcoach_credit) || 0 : 0; }
  function news(s, text) {
    var weeks = s.rbNews && s.rbNews.weeks, wk = weeks && weeks[weeks.length - 1];
    if (wk && Array.isArray(wk.items)) wk.items.unshift({k: 'TRADE', t: text, s: ''});
  }
  function saveGame() { try { var m = R.master(); if (m) root.gml_Script_s_savegame(m, m); } catch (_) {} }
  function head(s) { return L() && L().coaching() === s.user && !(L().role && L().role()); }
  function rollOffer(s, rng) {
    if (!head(s) || s.phase !== 'season') return null;
    var played = s.week - 1, o = s.rbTradeOffer;
    if (o && o.checked === played && o.year === s.year) return o.deal ? o : null;
    var deal = s.week <= T().RULES.deadline ? T().offers(s, block(s), rng)[0] || null : null;
    s.rbTradeOffer = {year: s.year, week: s.week, checked: played, deal: deal};
    return deal ? s.rbTradeOffer : null;
  }
  function pieces(s, d) {
    var theirs = s.teams[d.club] || [];
    return d.get.map(function (id) {
      var p = theirs.filter(function (q) { return q.id === id; })[0];
      return p ? {short: p.pos + ' ' + p.ovr + ' IN', long: p.pos + ' ' + p.name + ' (' + p.ovr + ' OVR)'} : null;
    }).filter(Boolean).concat(d.getPicks.map(function (pk) {
      var next = pk.year > s.year;
      return {short: (next ? 'NXT R' : 'R') + pk.round + ' IN', long: (next ? "next year's round " : 'their round ') + pk.round + ' pick' + (pk.club === d.club ? '' : ' (from the ' + team(pk.club) + ')')};
    }));
  }
  function offerCard(s) {
    var o = s.rbTradeOffer, d = o && o.deal;
    if (!on() || !d || o.year !== s.year || o.week !== s.week || s.phase !== 'season' || !head(s)) return null;
    var p = s.teams[s.user].filter(function (q) { return q.id === d.give[0]; })[0];
    try { if (!p || !T().verdict(s, d).accepts) return null; } catch (_) { return null; }
    var got = pieces(s, d), names = got.map(function (x) { return x.long; });
    var list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
    return {
      title: 'TRADE OFFER',
      message: 'The ' + team(d.club) + ' offer ' + list + ' for ' + p.pos + ' ' + p.name + ' (' + p.ovr + ' OVR).',
      player: p,
      credits: credits(),
      choices: ['ACCEPT', 'DECLINE'],
      effects: [got.map(function (x) { return x.short; }).slice(0, 3), ['KEEP ' + last(p).toUpperCase().slice(0, 8)]],
      costs: [0, 0],
      answer: function (i) {
        if (s.rbTradeOffer !== o || (L().state() && L().state() !== s) || (i !== 0 && i !== 1)) return false;
        s.rbTradeOffer = {year: o.year, week: o.week, checked: o.checked, deal: null};
        if (i === 0) {
          try { T().apply(s, d); news(s, 'You traded ' + p.name + ' to the ' + team(d.club) + ' for ' + list + '.'); }
          catch (e) { news(s, 'The ' + team(d.club) + ' pulled their offer for ' + p.name + '.'); }
        }
        saveGame();
        if (i === 0 && root.RBC27People && root.RBC27People.sync) { try { root.RBC27People.sync(); } catch (_) {} }
        return true;
      }
    };
  }
  R.modifiers('proLeague.advanced').add(ID, function (v, c) {
    if (on() && c && c.state) { try { rollOffer(c.state); } catch (e) { console.warn('[NFL trades] Offer failed', e); } }
    return v;
  });
  // After any coach decision (pro-dilemmas.js answers first).
  R.modifiers('proLeague.decision').add(ID, function (value, ctx) {
    if (value || !ctx || !ctx.state) return value;
    try { return offerCard(ctx.state) || value; } catch (e) { console.warn('[NFL trades] Offer card failed', e); return value; }
  });

  // ---- draft day ----------------------------------------------------------
  // TRADE PICK on the draft board when you are on the clock: up to two
  // clubs that would trade down with you and two that would move your next
  // pick up (rules: T.draftDeals). TAKE makes the trade; the CPU clubs pick
  // until you are on the clock again.
  function slotText(s, pk) {
    var i = T().overall(s, pk);
    return i >= 0 ? 'R' + pk.round + ' #' + (i + 1) : draftName(s, pk);
  }
  function dealText(s, d) {
    var give = d.givePicks.map(function (pk) { return slotText(s, pk); }).join(' + ');
    var get = d.getPicks.map(function (pk) { return slotText(s, pk); }).join(' + ');
    return code(d.club) + ': ' + give + ' FOR ' + get;
  }
  function openDraft(s, done) {
    if (!T() || !root.RBC27UI || typeof document === 'undefined') return false;
    install();
    v = {draft: true, s: s, done: done, deals: T().draftDeals(s), msg: ''};
    page.style.setProperty('--rbc-ui-fill', '#0b3069');
    drawDraft();
    page.style.display = 'flex';
    return true;
  }
  function drawDraft() {
    var UI = root.RBC27UI, at = UI.at, esc = UI.esc, s = v.s, now = T().onClock(s);
    var h = '<div class="rbc-ui-stage">' + UI.header('DRAFT DAY TRADES', {badges: false, right: now ? 'ON THE CLOCK ' + esc(slotText(s, now)) : ''});
    [['down', 40, 'TRADE DOWN: LATER PICK PLUS AN EXTRA'], ['up', 132, 'TRADE UP: YOUR NEXT PICK SOONER']].forEach(function (c) {
      var list = v.deals[c[0]] || [];
      h += '<div class="rbc-ui-frame" style="' + at(8, c[1], 464, 84) + '"><div class="rbc-ui-ft"><span>' + c[2] + '</span></div></div>';
      if (!list.length) h += '<div class="tr-n rbc-ui-dim" style="' + at(18, c[1] + 12, 440) + '">NO CLUB WANTS THIS ONE RIGHT NOW.</div>';
      list.forEach(function (d, i) {
        var y = c[1] + 10 + i * 34;
        h += '<div class="tr-n" style="' + at(18, y + 8, 330) + '">' + esc(dealText(s, d)) + '</div>';
        h += UI.button('TAKE', {attrs: {'data-act': 'deal:' + c[0] + ':' + i, style: at(356, y, 104, 28)}});
      });
    });
    h += UI.icon('back', {label: 'Back', attrs: {'data-act': 'back', style: at(5, 232, 32, 31)}});
    if (v.msg) h += '<div class="tr-s rbc-ui-bad" style="' + at(44, 232, 420, 30) + '">' + esc(v.msg) + '</div>';
    page.innerHTML = h + '</div>';
  }
  function takeDeal(kind, i) {
    var d = v.deals[kind] && v.deals[kind][i], done = v.done, s = v.s;
    if (!d) return;
    var text = (kind === 'down' ? 'Traded down with the ' : 'Traded up with the ') + team(d.club);
    try { T().verdict(s, d); } catch (e) { v.msg = String(e.message || e).toUpperCase() + '.'; return drawDraft(); }
    close();
    try { done(function (n) { T().apply(n, d); }, text); } catch (e) { console.warn('[NFL trades] Draft trade failed', e); }
  }
  R.modifiers('proLeague.draftButton').add(ID, function (b, ctx) {
    if (b || !on() || !ctx || !ctx.state || typeof ctx.done !== 'function' || !head(ctx.state) || !T().onClock(ctx.state)) return b;
    var s = ctx.state, done = ctx.done;
    return {label: 'TRADE PICK', go: function () { openDraft(s, done); }};
  });

  // TRADE on your roster: this screen, when you are the head coach.
  R.modifiers('proLeague.trade').add(ID, function (handled, ctx) {
    if (handled || !on() || !ctx || !ctx.state || !ctx.player || typeof ctx.done !== 'function') return handled;
    if (L().role && L().role()) return handled;
    try { return open(ctx.state, ctx.player, ctx.done); } catch (e) { console.warn('[NFL trades] Open failed', e); return handled; }
  });

  root.RBC27ProTrades = {open: function () { return !!(v); }, close: close, on: on,
    // Testing: roll this week's offer now (rng optional) and show it.
    offer: function (rng) {
      var s = L() && L().state();
      if (!on() || !s) return false;
      delete s.rbTradeOffer;
      var o = rollOffer(s, rng || function () { return 0; });
      return !!(o && root.RBC27Franchise && root.RBC27Franchise.showDecision && root.RBC27Franchise.showDecision());
    }};
})(typeof window !== 'undefined' ? window : null);
