/*
 * RBC27 pro league in a college dynasty: the NFL runs alongside your
 * college seasons in the same save, and every college season's departing
 * players (your draftees and every CPU school's graduates) become that
 * year's NFL draft class.
 *
 * The NFL itself is franchise-core.js with no human club (SPECTATOR): its
 * schedule, sims, contracts, retirements and draft. pro-league-core.js
 * turns college players into pro prospects. This file connects them to
 * the dynasty and draws the NFL page (League screen, NFL button).
 *
 * Owns: nothing (no compiled scripts).
 * Uses: RBC27.week (after) to play NFL weeks, 'collegeDraft.after' to run
 *   the NFL draft with the college class, 'coaches.nflHires' (asked by
 *   dynasty-coaches.js) to run the NFL coaching carousel with the college
 *   head coaches it offers, RBC27.saveFields for the league (key
 *   rb_nfl_state), RBC27.leagueButtons for the NFL button, 'news.drop' to
 *   keep NFL news for an NFL coach in the league (rbInbox) until the
 *   Franchise hub shows it (RBC27Messages.show, menus/messages.js).
 * Asks (seams, inert with nobody listening): 'proLeague.advanced' after every
 *   NFL week, 'proLeague.news' for the Franchise League screen's NEWS button,
 *   'proLeague.officeButton' for one Front Office button,
 *   'proLeague.callShare' for the win share NFL teams call a college coach at,
 *   'proLeague.opened' when the Franchise screens open,
 *   'proLeague.alumni' for more rows on YOUR PROS (shared people),
 *   'proLeague.hubSlot', 'proLeague.staff', 'proLeague.trade' (TRADE on a
 *   roster card opens pro-trades.js's screen), 'proLeague.draftButton'
 *   (a button on your draft board).
 * The league starts with the real NFL head coaches (pro-coaches-data.js).
 * Online: off (dynasty feature).
 * Debug toggle: proLeague (shipped off while being tested).
 */
(function (root) {
  'use strict';
  if (!root || !root.RBC27 || root.RBC27ProLeague) return;
  var RBC27 = root.RBC27, OWNER = 'dynasty/pro-league', ID = 'proLeague';
  var P = root.RBC27ProLeagueCore, C = root.RBC27FranchiseCore;
  if (!P || !C) return;

  var SHIPPED = {rookieDrop: P.DEFAULTS.rookieDrop, potentialDrop: P.DEFAULTS.potentialDrop};
  RBC27.knobs('New features (test)', [
    {key: ID, label: 'NFL league in dynasty: college players get drafted into a simulated NFL', toggle: true, on: false},
    {key: 'proSharedCalendar', label: 'NFL Coach Mode: advance college from the NFL hub', toggle: true, on: false},
    {key: 'proDraftScouting', label: 'NFL Coach Mode: draft scouting reports', toggle: true, on: false},
    {key: 'proRookieDrop', label: 'NFL league: rookie bars = college bars minus this', min: 0, max: 4, step: 1, base: SHIPPED.rookieDrop, plain: true},
    {key: 'proPotentialDrop', label: 'NFL league: pro max bars = college max minus this', min: 0, max: 3, step: 1, base: SHIPPED.potentialDrop, plain: true}
  ]);
  RBC27.feature({id: ID, area: 'dynasty', name: 'NFL league in dynasty', default: false, online: 'off',
    tuning: {proRookieDrop: SHIPPED.rookieDrop, proPotentialDrop: SHIPPED.potentialDrop}});
  // The two Coach mode toggles above are features too: RBC27.on() answers
  // false for an id that was never registered, whatever the debug menu says.
  RBC27.feature({id: 'proSharedCalendar', area: 'dynasty', name: 'NFL Coach Mode: college weeks from the NFL hub', default: false, online: 'off'});
  RBC27.feature({id: 'proDraftScouting', area: 'dynasty', name: 'NFL Coach Mode: draft scouting reports', default: false, online: 'off'});

  var KEY = 'rb_nfl_state', KEEP_DRAFTS = 6;
  var state = null, creating = null, lastWeekCache = null, saveGeneration = 0;
  var pendingStart = null; // {state, club}: a new dynasty that starts in the NFL
  function get(map, k) { return root.ds_map_find_value(map, k); }
  function num(v, d) { v = Number(v); return Number.isFinite(v) ? v : d; }
  // A coach dynasty in college: not high school, not a player career.
  function dynasty(m) { return !!(m && m.gmlco_mode && !m.rbHS && !Number(m.gmlqb_mode)); }
  function on() { return RBC27.on(ID) && !RBC27.online(); }
  function opts() {
    return {rookieDrop: num(RBC27.value(ID, 'proRookieDrop'), SHIPPED.rookieDrop),
      potentialDrop: num(RBC27.value(ID, 'proPotentialDrop'), SHIPPED.potentialDrop)};
  }

  // ---- save ---------------------------------------------------------------
  function resetForSlot() {
    saveGeneration++;
    state = creating = lastWeekCache = pendingStart = boardCache = boardSelected = null;
    boardReportsOnly = false;
    boardNotice = '';
    if (screen) screen.style.display = 'none';
  }
  function queueEnsure() {
    var generation = saveGeneration;
    setTimeout(function () {
      if (generation === saveGeneration) ensure(RBC27.master());
    }, 0);
  }
  RBC27.saveFields.add(ID, {
    save: function (io) { io.string(KEY, state ? encodeURIComponent(JSON.stringify(state)) : ''); },
    load: function (io) {
      resetForSlot();
      var text = io.string(KEY, '');
      if (!text) { queueEnsure(); return; }
      try { state = C.validate(JSON.parse(decodeURIComponent(text))); }
      catch (e) { console.warn('[NFL league] Saved league unreadable; a new one starts', e); state = null; }
    },
    fresh: resetForSlot
  });

  // ---- the league ---------------------------------------------------------
  function lastWeek(m) {
    var year = num(m.gmlyear, 1), list = m.gmlschedule;
    var count = list != null && root.ds_exists(list, 2) ? root.ds_list_size(list) : 0;
    if (lastWeekCache && lastWeekCache.year === year &&
        lastWeekCache.list === list && lastWeekCache.count === count) return lastWeekCache.last;
    var last = 0;
    for (var i = 0; i < count; i++) {
      var f = root.ds_list_find_value(list, i);
      if (f != null && root.ds_exists(f, 1)) last = Math.max(last, num(get(f, 'week'), 0));
    }
    lastWeekCache = {year: year, list: list, count: count, last: last || 21};
    return lastWeekCache.last;
  }
  function played(s) { return s.phase === 'season' ? s.week - 1 : P.DEFAULTS.nflWeeks; }
  // Start a league the first time a dynasty runs with this on. The opening
  // NFL rosters load from a file, so this finishes a moment later; the
  // next week or save catches up.
  function ensure(m) {
    if (state || creating || !on() || !dynasty(m)) return;
    var generation = saveGeneration;
    creating = C.ensureRosters().then(function () {
      var cur = RBC27.master();
      if (generation !== saveGeneration || state || !on() || !dynasty(cur)) return;
      state = pendingStart ? pendingStart.state : C.create(C.SPECTATOR, 'NFL', Math.floor(Math.random() * 4294967296));
      state.rbCollegeYear = num(cur.gmlyear, 1) - 1; // no draft yet for this college year
      seedCoaches();
      if (pendingStart) startInNfl(cur, pendingStart.club, pendingStart.role);
      catchUp(cur, num(cur.gmlweek, 0) - 1);
    }).catch(function (e) {
      if (generation === saveGeneration) console.warn('[NFL league] Rosters unavailable', e);
    }).then(function () {
      if (generation === saveGeneration) creating = null;
    });
  }
  // A seeded random source for one league, so a reload replays the same
  // coaching moves.
  function rng(tag) {
    var a = (state.seed ^ Math.imul(tag + 1, 2654435761)) >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function seedCoaches() {
    if (state && !Array.isArray(state.rbCoaches)) {
      var real = root.RBC27ProCoachesData;
      P.seedCoaches(state, rng(1), real && real.coaches);
    }
  }
  // A college season began with the NFL still in its offseason (no
  // college draft ran, e.g. a save from before this was on): draft a
  // generated class so the NFL season can start.
  function startSeason(m) {
    if (!state || state.phase === 'season') return;
    var waiting = state.rbClass, behind = state.rbCollegeYear < num(m.gmlyear, 1) - 1;
    // Your contracts and draft weren't finished before the next college
    // season: your GM finishes them.
    if (waiting && (behind || !youOn() && num(m.gmlweek, 0) >= 1 && num(m.gmlyear, 1) > waiting.year)) return gmDraft();
    if (!behind || waiting) return;
    P.fillHeld(state, rng(state.year * 7 + 9));
    asCpu(function () { C.draft(state, []); });
    state.rbCollegeYear = num(m.gmlyear, 1) - 1;
  }
  function gmOffseason(s,prospects){
    if(!s.rbOffMarket&&RBC27.on('franchiseMarketOffers'))C.openOffseasonMarket(s);
    C.draft(s,prospects);
  }
  // Your GM finishes your contracts and draft: every pick at once.
  function gmDraft() {
    var waiting = state.rbClass;
    if (!waiting) return;
    if (state.phase === 'renew') asCpu(function () { gmOffseason(state, waiting.list); });
    while (state.phase === 'draft') {
      var opt = state.board.find(function (p) { return C.draftOption(state, p); }), o = opt && C.draftOption(state, opt);
      C.select(state, opt ? opt.id : null, o && o.release ? o.release.id : null);
    }
    finishDraft();
  }
  // The Front Office staff cards: the head coach card is the club's head
  // coach (you, or your boss when you are a coordinator); as OC or DC your
  // name goes on that staff card.
  function names(m) {
    var you = (String(m && m.gmlfname_coach || '') + ' ' + String(m && m.gmllname_coach || '')).trim();
    var hc = state.rbCoaches && state.rbCoaches[state.user], role = state.rbYou.role;
    var boss = role ? hc && hc.n : you || hc && hc.n;
    if (boss) state.coach = String(boss);
    if (role && you && state.office && state.office.staff) {
      var card = state.office.staff[role === 'OC' ? 0 : 1];
      if (card) card.name = you.split(' ').pop();
    }
  }
  // Your GM runs contracts and the draft on a Franchise working copy
  // (you are a coordinator): contracts the CPU way, then the best pick
  // each time your club is up.
  function gmRun(next) {
    var w = state.rbClass, user = next.user;
    if (next.phase === 'renew') {
      next.user = C.SPECTATOR;
      try { gmOffseason(next, w && w.list || []); } finally { next.user = user; }
    }
    while (next.phase === 'draft') {
      var opt = next.board.find(function (p) { return C.draftOption(next, p); }), o = opt && C.draftOption(next, opt);
      C.select(next, opt ? opt.id : null, o && o.release ? o.release.id : null);
    }
  }
  // Your draft is over (franchise screens or your GM): log it.
  function finishDraft() {
    var w = state.rbClass;
    if (!w || state.phase !== 'season') return;
    delete state.rbClass;
    recordDraft(w.year, w.nflYear, w.list.length);
  }
  // The Franchise screens on your club (RBC27Franchise.openEmbedded).
  function openFranchise(target, notice) {
    var F = root.RBC27Franchise;
    if (!youOn() || !F || !F.openEmbedded) return false;
    if (screen) screen.style.display = 'none';
    var m = RBC27.master();
    try { startSeason(m); } catch (_) {}
    advancing = false;
    names(m);
    // 'proLeague.opened': the Franchise screens are up (Coach mode shows a
    // coach decision that waited for you).
    setTimeout(function () { try { RBC27.modifiers('proLeague.opened').apply(null, {state: state}); } catch (e) { console.warn('[NFL league] Opened listeners failed', e); } }, 400);
    showInbox();
    F.openEmbedded(state, {
      save: function (next) {
        var moved = !state || next.year !== state.year || next.week !== state.week || next.phase !== state.phase;
        state = next; finishDraft();
        if (moved) advanced('franchise');
        // Your dynasty save holds the league: write it now.
        try { var cur = RBC27.master(); if (cur) root.gml_Script_s_savegame(cur, cur); } catch (e) { console.warn('[NFL league] Save failed', e); }
        return Promise.resolve();
      },
      close: function () {
        if (advancing) return advanceCollege();
        toMenu();
      },
      ready: function () { return ready(RBC27.master()); },
      advance: function () { advancing = true; },
      syncWeek: syncWeekFromFranchise,
      decision: function (s) { return RBC27.modifiers('proLeague.decision').apply(null, {state: s}); },
      draftScout: function (s, p) { return canScout() ? P.scouting(s, p) : null; },
      draft: function (next) {
        var w = state.rbClass;
        C.draft(next, w && w.list || []);
      },
      // The hub's first button: whoever answers 'proLeague.hubSlot'
      // (Coach mode) gives {label, go}; nobody = TFM's normal hub.
      slot: function (s) { return RBC27.modifiers('proLeague.hubSlot').apply(null, {state: s}); },
      // A NEWS button on the League screen: whoever answers
      // 'proLeague.news' (Coach mode's AROUND THE LEAGUE) gives the
      // function it calls; nobody = no button.
      news: RBC27.modifiers('proLeague.news').apply(null, {}),
      // One button on the Front Office: whoever answers
      // 'proLeague.officeButton' (Coach mode's JOB SECURITY) gives
      // {label, go}; nobody = no button.
      office: function (s) { return RBC27.modifiers('proLeague.officeButton').apply(null, {state: s}); },
      // TRADE on a roster card: whoever answers 'proLeague.trade'
      // (pro-trades.js) opens its own screen and returns true; nobody =
      // TFM's same-position trade list.
      trade: function (s, p, done) { return !!RBC27.modifiers('proLeague.trade').apply(false, {state: s, player: p, done: done}); },
      // One button on the draft board beside PASS PICK: whoever answers
      // 'proLeague.draftButton' (pro-trades.js) gives {label, go}.
      draftButton: function (s, done) { return RBC27.modifiers('proLeague.draftButton').apply(null, {state: s, done: done}); },
      // An NFL OC or DC coaches his side of the ball: the club's GM signs,
      // cuts and drafts (the CPU rules: re-sign good players, best pick
      // available), and the front office is read-only.
      canManage: function () { return !(youOn() && state.rbYou.role); },
      gm: function (next) { gmRun(next); }
    }, target, notice);
    return true;
  }
  // Franchise is your home in the NFL: the college calendar moves only when
  // the NFL needs it (dynasty/college-autopilot.js plays it).
  // Keep the calendars together when college is able to advance. A
  // blocked college save must still let the user play the NFL schedule.
  var advancing = false;
  // A failed college sync lets this one NFL week go ahead without college;
  // the next NFL week tries again. (Older saves held the year here: it no
  // longer matches, so they simply try again.)
  function pauseKey() { return state.year + '/' + state.week; }
  function syncPaused() { return state.rbCollegeSyncPaused === pauseKey(); }
  function ready(m) {
    if (state.phase === 'season') return syncPaused() ||
      P.weeksDue(num(m.gmlweek, 0), lastWeek(m), played(state)) > 0;
    if (state.phase === 'renew') return !!state.rbClass;
    return true;
  }
  // Let the NFL hub satisfy its clock directly. The existing room
  // handoff remains available when a week needs the native offseason flow.
  function syncWeekFromFranchise() {
    var pilot = root.RBC27CollegeAutopilot;
    if (!on() || !RBC27.on('coachMode') || !RBC27.on('proSharedCalendar') ||
        !youOn() || state.phase !== 'season' || state.rbYou.park < 0 ||
        typeof pilot?.advanceRegularFromFranchise !== 'function') return null;
    var m = RBC27.master();
    if (!dynasty(m)) return null;
    try {
      // Bound the work on one input. A longer gap can use the existing
      // calendar flow starting at the next unfinished college week.
      for (var i = 0; i < 2 && !ready(m); i++) {
        if (!pilot.advanceRegularFromFranchise(park)) return null;
        root.gml_Script_s_savegame(m, m);
      }
      return ready(m) ? {notice: ''} : null;
    } catch (e) {
      // A failed native call may have already simulated fixtures. Don't
      // immediately retry the same week from the college room.
      console.warn('[NFL league] Direct college week failed', e);
      state.rbCollegeSyncPaused = pauseKey();
      return {notice: 'College sync delayed.'};
    }
  }
  function advanceCollege() {
    var A = root.RBC27CollegeAutopilot, m = RBC27.master(), year = num(m.gmlyear, 1);
    var generation = saveGeneration;
    function resume(why) {
      if (why === 'jobs' || generation !== saveGeneration || !youOn()) return;
      if (state.phase === 'season') {
        if (why === 'done' && syncPaused()) delete state.rbCollegeSyncPaused;
        if (why !== 'done' || !ready(RBC27.master())) state.rbCollegeSyncPaused = pauseKey();
        var paused = syncPaused();
        return openFranchise(C.game(state) ? 'pregame' : 'hub', paused ? 'College sync delayed.' : '');
      }
      openFranchise('hub', why === 'done' ? '' : 'College draft class is delayed. Press Continue to retry.');
    }
    advancing = false;
    if (!A) return resume('error');
    toHub();
    A.start(function () {
      if (generation !== saveGeneration) return true;
      var cur = RBC27.master();
      // A firing keeps walking to the job offers. At other times stop
      // as soon as the next NFL matchup or draft class is ready.
      if (num(cur.gmlyear, 1) > year) return isHome();
      return youOn() && ready(cur) && isHome();
    }, resume, function (cur) {
      return generation === saveGeneration && youOn() && park(cur);
    });
  }
  function isHome() { try { return root.room_get_name(root.g_pBuiltIn.get_current_room()) === 'rm_home'; } catch (_) { return false; } }
  function toMenu() {
    var H = root.RBC27Home;
    try { var m = RBC27.master(); if (m) root.gml_Script_s_savegame(m, m); } catch (_) {}
    if (H && H.open) { H.open(); if (H.tab) H.tab('home'); } else toHub();
  }
  function toHub() {
    try { root.room_goto(root.YYASSET_REF(0x03000000 + root.JSON_game.GMRooms.map(function (r) { return r && r.pName; }).indexOf('rm_home'))); } catch (_) {}
  }
  // One NFL week. 'proLeague.advanced' hears every week played, here or on
  // the Franchise screens (Coach mode's news and awards, pro-news.js, read
  // the week's results and stats before the next one replaces them).
  // Nobody listening = nothing.
  function step() { C.advance(state); advanced(); }
  // source 'franchise' = you moved it on the Franchise screens (you are
  // looking at them); none = the college calendar moved it.
  function advanced(source) {
    try { RBC27.modifiers('proLeague.advanced').apply(null, {state: state, source: source || ''}); }
    catch (e) { console.warn('[NFL league] Week listeners failed', e); }
  }
  // College advances the spectator NFL league. An NFL coach's games are
  // owned by Franchise, even when autopilot advances several college weeks.
  function catchUp(m, collegeWeek) {
    if (!state) return;
    startSeason(m);
    if (state.phase !== 'season') return;
    var due = youOn() ? 0 : P.weeksDue(collegeWeek, lastWeek(m), played(state));
    for (var i = 0; i < due && state.phase === 'season'; i++) step();
    warn(m);
  }
  // One owner's warning a season, past mid-season, when the bar would
  // fire you today.
  function warn(m) {
    if (!youOn() || state.rbYou.role || state.phase !== 'season' || state.week < WARN_WEEK || state.rbWarned === state.year) return;
    var seat = P.seat(state, state.user);
    if (!seat || seat.status !== 'HOT') return;
    state.rbWarned = state.year;
    try { root.gml_Script_s_add_news(m, m, 'NFL: Ownership has lost patience with the ' + TEAM[state.user] + '. Turn this season around, or they will make a change.'); } catch (_) {}
  }

  RBC27.week.listen(ID, {
    after: function (ctx) {
      var m = ctx.master;
      if (!on() || !dynasty(m)) return;
      if (!state) return ensure(m);
      try { catchUp(m, ctx.week); }
      catch (e) { console.error('[NFL league] Week failed', e); }
    }
  });

  // ---- the draft: college class -> NFL ------------------------------------
  function statLine(src) {
    var out = {}, keys = ['yards', 'touchdowns', 'rush_yards', 'rush_touchdowns', 'tackles', 'sacks', 'int'];
    keys.forEach(function (k) { var v = num(src(k), 0); if (v) out[k] = v; });
    return out;
  }
  // Which division a school plays in, for the pro jump (pro-league-core's levelDrop).
  function levelOf(m, t) {
    var tier = 1;
    try {
      var c = root.gml_Script_s_get_struct_in_array_by_uid(m, m, m.gmlconferences, get(t, 'conference'));
      if (c != null && c !== -4) tier = num(root.yyInst(m, m, c).gmltier, 1);
    } catch (_) {}
    if (tier >= 3) return 'd2';
    if (tier === 2) return 'fcs';
    var level = 2;
    try { level = num(root.rb_nil_conference(m, t).level, 2); } catch (_) {}
    return level >= 4 ? 'p4' : 'g5';
  }
  function cpuGraduates(m, list) {
    var my = num(m.gmlmyteam_id, -1), L = m.gmlteamlist;
    var last = root.RBC27CollegeEligibility ? root.RBC27CollegeEligibility.lastAge : 22;
    for (var i = 0; i < root.ds_list_size(L); i++) {
      var t = root.ds_list_find_value(L, i), uid = num(get(t, 'uid'), -1);
      if (uid < 32 || uid === my) continue; // 0-31 are the native pro clubs
      var ros = root.rb_dynasty_from_team(t);
      if (!Array.isArray(ros)) continue;
      var school = String(get(t, 'name') || ''), level = levelOf(m, t);
      ros.forEach(function (p) {
        if (!p || num(p.age, 0) < last) return;
        var cs = p.careerStats || {};
        list.push(P.prospect({name: p.name, pos: p.pos, age: p.age, skin: p.skin,
          skill: p.rbSkill != null ? p.rbSkill : root.rb_league_field(p, 'skill', 0),
          strength: p.rbStrength != null ? p.rbStrength : root.rb_league_field(p, 'strength', 0),
          speed: p.rbSpeed != null ? p.rbSpeed : root.rb_league_field(p, 'speed', 0),
          stamina: p.rbStamina != null ? p.rbStamina : root.rb_league_field(p, 'stamina', 0),
          maxSkill: p.rbMaxSkill, maxStrength: p.rbMaxStrength, maxSpeed: p.rbMaxSpeed, maxStamina: p.rbMaxStamina,
          stars: p.stars, school: school, uid: uid, ref: p.id, level: level,
          stats: statLine(function (k) { return cs[k]; })}, opts()));
      });
    }
  }
  var NATIVE_POS = {1: 'QB', 2: 'RB', 3: 'TE', 4: 'WR', 5: 'OL', 6: 'DL', 7: 'OLB', 8: 'DB', 9: 'S', 10: 'K', 11: 'P'};
  function yourDraftees(m, list) {
    var draft = m.gmlcollege_draft, ros = m.gmlroster;
    if (draft == null || !root.ds_exists(draft, 2) || ros == null || !root.ds_exists(ros, 2)) return;
    var my = root.gml_Script_s_get_team_by_id(m, m, num(m.gmlmyteam_id, -1));
    var school = my != null && my !== -4 ? String(get(my, 'name') || '') : '';
    var level = my != null && my !== -4 ? levelOf(m, my) : 'g5';
    for (var i = 0; i < root.ds_list_size(draft); i++) {
      var e = root.ds_list_find_value(draft, i);
      var p = root.ds_list_find_value(ros, num(get(e, 'index'), -1));
      if (p == null || !root.ds_exists(p, 1)) continue;
      var pos = String(get(p, 'rb_depth_pos') || NATIVE_POS[num(get(p, 'position'), 0)] || '');
      if (pos === 'LB') pos = 'OLB';
      if (pos === 'CB') pos = 'DB';
      list.push(P.prospect({name: String(get(p, 'fname') || '') + ' ' + String(get(p, 'lname') || ''), pos: pos,
        age: get(p, 'age'), skin: get(p, 'skin'),
        skill: get(p, 'skill'), strength: get(p, 'strength'), speed: get(p, 'speed'), stamina: get(p, 'stamina'),
        maxSkill: get(p, 'max_skill'), maxStrength: get(p, 'max_strength'), maxSpeed: get(p, 'max_speed'), maxStamina: get(p, 'max_stamina'),
        stars: get(p, 'rb_nil_stars'), school: school, uid: num(m.gmlmyteam_id, -1), ref: get(p, 'rb_dynasty_id'), level: level,
        mine: true, round: num(get(e, 'pick_round'), 0),
        qualified: get(e, 'rb_coach_draft_qualified') === 1,
        stats: statLine(function (k) { return get(p, 'career_' + k); })}, opts()));
    }
  }
  // all = every departing player, before the board cut (debug preview).
  function collegeClass(m, all) {
    var list = [];
    try { yourDraftees(m, list); } catch (e) { console.warn('[NFL league] Your draftees skipped', e); }
    try { cpuGraduates(m, list); } catch (e) { console.warn('[NFL league] CPU graduates skipped', e); }
    return all ? list.filter(Boolean) : P.classOf(list);
  }
  function runDraft(m) {
    var year = num(m.gmlyear, 1);
    if (!state || state.rbCollegeYear >= year) return null;
    while (state.phase === 'season') step();
    seedCoaches();
    P.fillHeld(state, rng(state.year * 7 + 9)); // last offseason's, if still open
    closeNfl(m, year); // firings before the draft resets the season
    var cls = collegeClass(m), nflYear = state.year;
    state.rbCollegeYear = year;
    if (youOn()) {
      // You coach a club: contracts and your picks are yours, on the
      // Franchise screens (MY TEAM). The class waits in the league; the
      // next college season drafts it for you if you never get to it.
      state.rbClass = {year: year, nflYear: nflYear, list: cls};
      try {
        root.gml_Script_s_add_news(m, m, 'NFL: The ' + TEAM[state.user] + ' are on the clock. ' + (state.rbYou.role ?
          'Your GM will handle contracts and the draft.' : 'Contracts and the draft are ready on your Franchise hub.'));
      } catch (_) {}
      return null;
    }
    asCpu(function () { C.draft(state, cls); }); // every pick is made now
    return recordDraft(year, nflYear, cls.length);
  }
  // After a draft (the CPU's or yours): tag the college players taken and
  // log the picks.
  function recordDraft(year, nflYear, size) {
    var byId = {};
    state.teams.forEach(function (team, club) { team.forEach(function (p) { byId[p.id] = {p: p, club: club}; }); });
    var picks = (state.picks || []).map(function (k) {
      var hit = byId[k[2]];
      if (!hit || !hit.p.college) return null;
      var n = k[0] + 1, round = Math.floor(k[0] / 32) + 1;
      hit.p.college.drafted = 'R' + round + ' #' + n;
      hit.p.college.year = year;
      return {n: n, round: round, club: hit.club, name: hit.p.name, pos: hit.p.pos, ovr: hit.p.ovr,
        school: hit.p.college.school, uid: hit.p.college.uid, level: hit.p.college.level, mine: hit.p.college.mine};
    }).filter(Boolean);
    state.rbDrafts = (state.rbDrafts || []).concat([{year: year, nflYear: nflYear, size: size, picks: picks}]).slice(-KEEP_DRAFTS);
    console.info('[NFL league] Draft ' + year + ': ' + size + ' college prospects, ' + picks.length + ' drafted');
    return state.rbDrafts[state.rbDrafts.length - 1];
  }
  RBC27.modifiers('collegeDraft.after').add(ID, function (result, ctx) {
    var m = ctx && ctx.master;
    if (!on() || !dynasty(m) || !state) return result;
    try { runDraft(m); } catch (e) { console.error('[NFL league] Draft failed', e); }
    return result;
  });

  // ---- the coaching carousel ---------------------------------------------
  // dynasty-coaches.js asks once the college season is over (the coach jobs
  // screen, or the carousel when the new season starts) with the college
  // head coaches who could move up. The NFL season finishes, its coaches
  // are judged, and the openings are filled; the schools whose coaches it
  // took come back so the college carousel opens them. Same answer for
  // the rest of that college offseason.
  function offseason(m, year, candidates, lend) {
    if (state.rbCoachYear === year) {
      // Asked again (the carousel at the new season): the openings held
      // for you that you didn't take go to other coaches now.
      if (P.fillHeld(state, rng(state.year * 7 + 9)).length) console.info('[NFL league] Held openings filled');
      return (state.rbCoachTook || []).slice();
    }
    seedCoaches();
    if (state.rbCollegeYear < year) {
      while (state.phase === 'season') step();
      closeNfl(m, year);
    }
    var entry = (state.rbCoachLog || []).slice(-1)[0], hold = [];
    // Openings that call you: a college coach by wanted(); an NFL
    // coordinator by his unit ('proLeague.staff' 'offers').
    var calls = !state.rbYou ? wanted(m) : state.rbYou.role ? num(staff('offers', {master: m}), 0) : 0;
    if (entry && entry.year === year) hold = entry.open.filter(function (c) { return c !== state.user; }).slice(0, calls);
    var hires = entry && entry.year === year ? P.hire(state, rng(state.year * 7 + 5), candidates, undefined, hold) : [];
    if (entry && entry.year === year) staff('hired', {master: m, entry: entry, hires: hires, lend: lend});
    console.info('[NFL league] Coaching carousel ' + year + ': ' + (entry ? entry.open.length : 0) + ' openings, ' +
      (candidates || []).length + ' college coaches considered, ' + hires.filter(function (h) { return h.src === 'college'; }).length + ' hired');
    state.rbCoachYear = year;
    state.rbCoachTook = hires.filter(function (h) { return h.src === 'college'; }).map(function (h) { return h.uid; });
    news(m, entry && entry.year === year ? entry : null);
    return state.rbCoachTook.slice();
  }
  // The NFL coordinators (dynasty/pro-staff.js, Coach mode) answer here:
  // 'start' (you join a staff), 'you' (your coordinator record), 'closed'
  // (the season is over: judge coordinators), 'offers' (head coach jobs
  // that call you), 'hired' (head coaches hired: staff moves), 'left' (you
  // leave the staff). Nobody listening = no NFL coordinators.
  function staff(type, ctx) {
    return RBC27.modifiers('proLeague.staff').apply(null, Object.assign({type: type, state: state}, ctx));
  }
  var WARN_WEEK = 10;
  var TEAM = ['Bills', 'Dolphins', 'Patriots', 'Jets', 'Broncos', 'Chiefs', 'Chargers', 'Raiders', 'Ravens', 'Bengals', 'Browns', 'Steelers',
    'Texans', 'Colts', 'Jaguars', 'Titans', 'Cowboys', 'Giants', 'Eagles', 'Commanders', 'Cardinals', 'Rams', '49ers', 'Seahawks',
    'Bears', 'Lions', 'Packers', 'Vikings', 'Falcons', 'Panthers', 'Saints', 'Buccaneers'];
  // One news item a year (each item is its own popup): the number of new
  // NFL head coaches, and any college coach who moved up.
  function news(m, entry) {
    if (!entry || !entry.hires.length) return;
    var up = entry.hires.filter(function (h) { return h.src === 'college'; }).map(function (h) {
      return 'The ' + TEAM[h.club] + ' hire ' + h.n + ' from ' + h.from + '.';
    });
    var text = 'NFL coaching carousel: ' + entry.hires.length + ' new head coach' + (entry.hires.length > 1 ? 'es' : '') + '.' +
      (up.length ? ' ' + up.join(' ') : '');
    try { root.gml_Script_s_add_news(m, m, text); } catch (_) {}
  }
  RBC27.modifiers('coaches.nflHires').add(ID, function (prev, ctx) {
    var m = ctx && ctx.master;
    if (!on() || !dynasty(m) || !state) return prev;
    try { return offseason(m, num(ctx.year, num(m.gmlyear, 1)), ctx.candidates || [], ctx.lend); }
    catch (e) { console.error('[NFL league] Coaching carousel failed', e); return prev; }
  });

  // ---- you and the NFL -----------------------------------------------------
  // A winning head coach at a big program hears from NFL clubs: the coach
  // jobs screen lists up to YOU.offers of this offseason's NFL openings
  // (two after a national title). Taking one makes you that club's head
  // coach; your college school opens and the college world goes on without
  // you (you are parked on a school with no schedule).
  var YOU = {prestige: 65, share: .7, offers: 1, titleOffers: 2};
  function myTeam(m) {
    var t = root.gml_Script_s_get_team_by_id(m, m, num(m.gmlmyteam_id, -1));
    return t != null && t !== -4 && root.ds_exists(t, 1) ? t : null;
  }
  function coordinator(m) { try { return !!(root.RBC27CoordinatorStart && root.RBC27CoordinatorStart.role(m)); } catch (_) { return false; } }
  // How many NFL openings call you this offseason (0 = none).
  function wanted(m) {
    var t = myTeam(m);
    if (!t || coordinator(m) || num(get(t, 'uid'), -1) < 32) return 0;
    var w = num(get(t, 'wins'), 0), l = num(get(t, 'losses'), 0), d = num(get(t, 'ties'), 0);
    var share = w + l + d ? (w + d / 2) / (w + l + d) : 0;
    var title = false;
    try { title = String(get(t, 'subdivision_champ')) === 'win'; } catch (_) {}
    // 'proLeague.callShare': the win share NFL teams call at (Coach mode's
    // Pedigree ranks lower it, dynasty/pro-development.js).
    var bar = num(RBC27.modifiers('proLeague.callShare').apply(YOU.share, {master: m}), YOU.share);
    if (num(get(t, 'rb_nil_prestige'), 50) < YOU.prestige || (share < bar && !title)) return 0;
    return title ? YOU.titleOffers : YOU.offers;
  }
  function youOn() { return !!(state && state.rbYou && state.user === state.rbYou.club); }
  RBC27.modifiers('coachJobs.rows').add(ID, function (rows, ctx) {
    var m = ctx && ctx.master;
    if (!on() || !dynasty(m) || !state || !Array.isArray(rows)) return rows;
    // An NFL head coach gets a look from every college job in reach (a
    // long shot at worst); your coach rating decides the better fits.
    if (state.rbYou) rows.forEach(function (r) { if (r.label === 'locked' && r.reachable) r.label = 'long'; });
    if (!state.rbYou) rows = rows.concat(coordinatorRows(m, ctx));
    if (state.rbYou && !state.rbYou.role) return rows;
    var entry = (state.rbCoachLog || []).slice(-1)[0];
    if (!entry || entry.year !== num(m.gmlyear, 1) || !entry.held || !entry.held.length) return rows;
    var table = C.table(state.phase === 'season' ? state : {weeks: []}), last = state.rbCoaches;
    return rows.concat(entry.held.map(function (club) {
      var t = root.gml_Script_s_get_team_by_id(m, m, club);
      if (t == null || t === -4) return null;
      var row = ctx.row(t, 'fired'), gone = last[club], r = C.teamRatings(state, club);
      var share = (gone.hist || []).slice(-1)[0];
      var cl = root.RBC27Franchise && root.RBC27Franchise.club(club);
      row.name = cl ? cl.city + ' ' + cl.mascot : TEAM[club]; row.role = 'NFL'; row.level = 'HC'; row.rung = 4; row.lv = 4; row.reachable = true;
      row.roleNote = 'YOU LEAVE COLLEGE. COLLEGE GOES ON WITHOUT YOU.';
      row.nflClub = club; row.off = r[0] / 2; row.def = r[1] / 2;
      row.wins = share ? share[1] : 0; row.losses = share ? share[2] : 0;
      row.label = (state.rbYou ? num(staff('offers', {master: m}), 0) : wanted(m)) > 1 ? 'strong' : 'running';
      row.roleLine = 'NFL HEAD COACH · ' + (gone.why === 'retired' ? 'COACH RETIRED' : 'COACH FIRED');
      return row;
    }).filter(Boolean));
  });
  // NFL coordinator jobs that call you as a college coach ('proLeague.staff'
  // 'calls', dynasty/pro-staff.js): one row per club, OC or DC.
  function coordinatorRows(m, ctx) {
    var t = myTeam(m), CS = root.RBC27CoordinatorStart, L = root.RBC27CoachLadder;
    if (!t || num(get(t, 'uid'), -1) < 32) return [];
    var w = num(get(t, 'wins'), 0), l = num(get(t, 'losses'), 0), d = num(get(t, 'ties'), 0), title = false;
    try { title = String(get(t, 'subdivision_champ')) === 'win'; } catch (_) {}
    var role = coordinator(m) && CS ? CS.role(m) : '', u = role && CS.unit ? CS.unit(m) : null;
    var me = {role: role, prestige: num(get(t, 'rb_nil_prestige'), 50), share: w + l + d ? (w + d / 2) / (w + l + d) : 0,
      title: title, level: L ? L.level(t) : 0, unitRank: u ? u.rank : 99};
    var entry = (state.rbCoachLog || []).slice(-1)[0], skip = {};
    if (entry && entry.year === num(m.gmlyear, 1)) (entry.held || []).forEach(function (c) { skip[c] = 1; });
    skip[state.user] = 1;
    var list = staff('calls', {master: m, me: me, skip: skip, year: num(m.gmlyear, 1)}) || [];
    var table = state.rbCoaches || [], done = state.phase !== 'season' ? C.table(state) : null;
    return list.map(function (o) {
      var tm = root.gml_Script_s_get_team_by_id(m, m, o.club);
      if (tm == null || tm === -4) return null;
      var row = ctx.row(tm, 'nfl'), r = C.teamRatings(state, o.club), cl = root.RBC27Franchise && root.RBC27Franchise.club(o.club);
      var hc = table[o.club], hist = hc && (hc.hist || []).slice(-1)[0];
      row.name = cl ? cl.city + ' ' + cl.mascot : TEAM[o.club]; row.role = 'NFL'; row.level = o.role; row.rung = 3; row.lv = 3; row.reachable = true;
      row.nflClub = o.club; row.nflRole = o.role; row.off = r[0] / 2; row.def = r[1] / 2;
      // Last NFL season's record (the season just played, or the club's
      // head coach record once a new season has begun).
      var rec = done ? done[o.club] : hist ? {w: hist[1], l: hist[2]} : {w: 0, l: 0};
      row.wins = rec.w; row.losses = rec.l;
      row.label = list.length > 1 ? 'strong' : 'running';
      row.roleLine = 'NFL ' + (o.role === 'OC' ? 'OFFENSIVE' : 'DEFENSIVE') + ' COORDINATOR' + (hc && hc.n ? ' UNDER ' + String(hc.n).toUpperCase() : '');
      var last = String(o.n || '').replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/i, '').split(' ').pop();
      row.roleNote = 'YOU LEAVE COLLEGE. ' + (last ? last.toUpperCase() + ' IS OUT.' : 'THE JOB IS OPEN.');
      return row;
    }).filter(Boolean);
  }
  // An unscheduled school to park you on while you coach in the NFL (the
  // college season then runs without a user team; pro clubs 0-31 can't be
  // used: the native store list needs a college map).
  // An inactive school (Saint Francis in the shipped data) first: the
  // schedule builder leaves it out, though it can be borrowed for a filler
  // game, so only games still to come count against it.
  function parkingSchool(m) {
    var busy = {}, F = m.gmlschedule, L = m.gmlteamlist, week = num(m.gmlweek, 0), best = null;
    for (var i = 0; F != null && i < root.ds_list_size(F); i++) {
      var f = root.ds_list_find_value(F, i);
      if (f == null || !root.ds_exists(f, 1) || num(get(f, 'week'), 0) < week) continue;
      busy[num(get(f, 'home_team'), -1)] = 1; busy[num(get(f, 'away_team'), -1)] = 1;
    }
    for (i = 0; i < root.ds_list_size(L); i++) {
      var t = root.ds_list_find_value(L, i), uid = num(get(t, 'uid'), -1);
      if (uid < 32 || busy[uid] || uid === num(m.gmlmyteam_id, -1)) continue;
      if (num(get(t, 'active'), 1) === 0) return t;
      if (!best) best = t;
    }
    return best;
  }
  function park(m) {
    var t = parkingSchool(m);
    if (!t) return false;
    m.gmlmyteam_id = num(get(t, 'uid'), -1);
    m.gmlmyteam = t;
    // What the native job move sets with your team: conference, division
    // and your fixture list (the hub's timeline).
    m.gmlmyconference = num(get(t, 'conference'), 0);
    m.gmlmydivision = num(get(t, 'division'), 0);
    try {
      if (m.gmlfixturelist != null && root.ds_exists(m.gmlfixturelist, 2)) root.ds_list_destroy(m.gmlfixturelist);
      m.gmlfixturelist = root.gml_Script_s_create_my_fixture_list(m, m);
    } catch (e) { console.warn('[NFL league] Fixture list', e); }
    state.rbYou.park = m.gmlmyteam_id;
    state.rbParks = (state.rbParks || []).filter(function (u) { return u !== m.gmlmyteam_id; }).concat([m.gmlmyteam_id]);
    return true;
  }
  RBC27.modifiers('coachJobs.take').add(ID, function (done, ctx) {
    var m = ctx && ctx.master, row = ctx && ctx.row;
    if (done || !row || row.role !== 'NFL' || !state || !dynasty(m)) return done;
    if (row.nflRole) return takeCoordinator(m, row, ctx) || done;
    var me = myTeam(m), club = row.nflClub, was = state.rbYou;
    var you = {n: (String(m.gmlfname_coach || '') + ' ' + String(m.gmllname_coach || '')).trim() || 'You',
      age: num(m.gmlcoach_age, 45), school: me ? String(get(me, 'name') || '') : '', uid: num(m.gmlmyteam_id, -1)};
    // An NFL coordinator moving up: from his club, not the parked school.
    if (was && was.role) { you.school = 'the ' + TEAM[was.club]; you.uid = -1; }
    if (!P.takeJob(state, rng(state.year * 7 + 11), club, you)) return done;
    if (was && was.role) {
      staff('left', {master: m});
      state.rbYouPast = (state.rbYouPast || []).concat([{club: was.club, from: was.since, to: state.year, why: 'left', role: was.role}]).slice(-8);
      state.rbYou = {club: club, since: state.year + 1, school: '', uid: -1, year: num(ctx.year, 1), park: was.park, role: ''};
      state.user = club;
      try { root.gml_Script_s_add_news(m, m, 'NFL: The ' + TEAM[club] + ' hire ' + you.n + ', ' + was.role + ' of the ' + TEAM[was.club] + ', as head coach.'); } catch (_) {}
      root.gml_Script_btn_click_ChooseReject_loading(m, m);
      return true;
    }
    state.rbYou = {club: club, since: state.year + 1, school: you.school, uid: you.uid, year: num(ctx.year, 1)};
    state.user = club;
    if (!park(m)) console.warn('[NFL league] No school to park on');
    console.info('[NFL league] You take the ' + TEAM[club] + ' job');
    try { root.gml_Script_s_add_news(m, m, 'NFL: The ' + TEAM[club] + ' hire ' + you.n + ' from ' + you.school + '.'); } catch (_) {}
    // The offseason goes on as if you stayed: the school you are parked on
    // has no players or schedule of yours.
    root.gml_Script_btn_click_ChooseReject_loading(m, m);
    return true;
  });
  // A college coach takes an NFL coordinator job: the club's coordinator
  // there goes, you join the staff, and the college world goes on without
  // you (parked, as for a head coach).
  function takeCoordinator(m, row, ctx) {
    var me = myTeam(m), club = row.nflClub, role = row.nflRole;
    var you = {n: (String(m.gmlfname_coach || '') + ' ' + String(m.gmllname_coach || '')).trim() || 'You',
      age: num(m.gmlcoach_age, 45), from: me ? String(get(me, 'name') || '') : ''};
    if (state.rbYou || !staff('join', {master: m, club: club, role: role, you: you})) return false;
    var CS = root.RBC27CoordinatorStart;
    if (CS && CS.clear) CS.clear();
    state.user = club;
    state.rbYou = {club: club, since: state.year + 1, school: you.from, uid: num(m.gmlmyteam_id, -1), year: num(ctx.year, 1), role: role};
    if (!park(m)) console.warn('[NFL league] No school to park on');
    console.info('[NFL league] You join the ' + TEAM[club] + ' as ' + role);
    try {
      root.gml_Script_s_add_news(m, m, 'NFL: The ' + TEAM[club] + ' hire ' + you.n + ' from ' + you.from + ' as ' +
        (role === 'OC' ? 'offensive' : 'defensive') + ' coordinator.');
    } catch (_) {}
    root.gml_Script_btn_click_ChooseReject_loading(m, m);
    return true;
  }
  // ---- your NFL news ---------------------------------------------------------
  // NFL news for a coach whose home is the Franchise hub (rbInbox in the
  // league save): the season review, the draft, the coaching carousel, your
  // hire. The Franchise hub shows each item once, oldest first (the season's
  // awards and your review first), in the game's news page (menus/messages.js).
  var INBOX_KEEP = 12, inboxOpen = false;
  function hold(text) {
    var list = Array.isArray(state.rbInbox) ? state.rbInbox : [];
    text = String(text);
    if (list[list.length - 1] !== text) list.push(text);
    state.rbInbox = list.slice(-INBOX_KEEP);
  }
  // Titled items first (the season's awards, then your review), then the
  // rest oldest first.
  var TITLED = /^(NFL AWARDS|NFL SEASON REVIEW)\s*/;
  function nextNews() {
    var list = state && Array.isArray(state.rbInbox) ? state.rbInbox : [];
    for (var k = 0; k < 2; k++) {
      var want = k ? 'NFL SEASON REVIEW' : 'NFL AWARDS';
      for (var i = 0; i < list.length; i++) if (list[i].indexOf(want) === 0) return i;
    }
    return list.length ? 0 : -1;
  }
  // A Franchise screen is up (not its blank park room between screens).
  function franchiseUp() {
    try { var r = root.room_get_name(root.g_pBuiltIn.get_current_room()); return /^rm_franchise_/.test(r) && r !== 'rm_franchise_park'; }
    catch (_) { return false; }
  }
  function showInbox() {
    var generation = saveGeneration, tries = 0;
    setTimeout(function next() {
      var M = root.RBC27Messages, i = nextNews();
      if (inboxOpen || i < 0 || generation !== saveGeneration || !youOn() || !M || !M.show) return;
      // The Franchise room may still be loading: look again shortly.
      if (!franchiseUp()) { if (++tries < 20) setTimeout(next, 300); return; }
      var text = state.rbInbox[i], head = TITLED.exec(text);
      var shown = M.show({title: head ? head[1] : 'NEWS', text: head ? text.slice(head[0].length) : text, button: 'CONTINUE', done: function () {
        inboxOpen = false;
        if (generation !== saveGeneration) return;
        var at = state.rbInbox.indexOf(text);
        if (at >= 0) state.rbInbox.splice(at, 1);
        if (!state.rbInbox.length) delete state.rbInbox;
        try { var m = RBC27.master(); if (m) root.gml_Script_s_savegame(m, m); } catch (e) { console.warn('[NFL league] Save failed', e); }
        next();
      }});
      inboxOpen = !!shown;
    }, 300);
  }
  // While you coach in the NFL the college side stays out of sight: its
  // news (graduations, draft hours, the parked school's season) is
  // dropped. NFL items (they start 'NFL') go to your NFL news instead: the
  // college hub they would wait on is never your screen (the college
  // autopilot would tap them away), so the Franchise hub shows them.
  // Fired and still parked (until you take a college job): only items
  // about the parked school go (its coach leaving, its graduates).
  RBC27.modifiers('news.drop').add(ID, function (drop, ctx) {
    if (drop || !on() || !state || !ctx) return drop;
    var text = String(ctx.text || ''), m = ctx.master;
    if (youOn() && state.rbYou.park >= 0) {
      if (/^NFL/.test(text)) hold(text);
      return true;
    }
    if (!m || !firedNow(m) || !(state.rbOut.park >= 0)) return drop;
    var t = root.gml_Script_s_get_team_by_id(m, m, state.rbOut.park), name = t != null && t !== -4 ? String(get(t, 'name') || '') : '';
    if (name && text.indexOf(name) >= 0) return true;
    return num(m.gmlmyteam_id, -1) === state.rbOut.park && /leaving players|graduat/i.test(text);
  });
  // Your college coach rating while you coach in the NFL: the parked
  // school plays no games (native would take 2 off every season); your NFL
  // season counts instead, on the ladder's scale (a head coach by win share
  // so far, a coordinator by his unit's rank).
  RBC27.modifiers('coachLadder.seasonRating').add(ID, function (rating, ctx) {
    if (!on() || !state || !ctx || !youOn() || !(state.rbYou.park >= 0)) return rating;
    var before = num(ctx.before, rating), bump = 0, role = state.rbYou.role;
    if (role) {
      var S = root.RBC27ProStaffCore, k = S ? S.ranks(state)[role === 'OC' ? 'off' : 'def'][state.user] : 16;
      bump = k <= 5 ? 2 : k <= 12 ? 1 : 0;
    } else {
      var r = C.table(state)[state.user], g = r.w + r.l + r.t, pct = g ? (r.w + r.t / 2) / g : 0;
      if (g >= 6) bump = pct >= .75 ? 2 : pct >= .58 ? 1 : 0;
    }
    return Math.max(1, Math.min(20, Math.round(before + bump)));
  });
  // ---- your NFL seat --------------------------------------------------------
  // The NFL judges you at its season's end (pro-league-core seat(): a
  // plain bar, higher than college's). Fired: the coach jobs screen shows
  // college jobs with no STAY (one always offers); you are judged as a
  // Power-level coach. Kept: the same screen lets you go back to college
  // (STAY keeps the NFL job).
  function closeNfl(m, year) {
    keepSeason(year);
    var entry = P.closeSeason(state, rng(state.year * 7 + 3), year);
    if (youOn() && entry.you && entry.you.club === state.user && state.rbReviewYear !== year) judged(m, entry.you, year);
    staff('closed', {master: m, entry: entry, year: year});
    fixHistory(m);
    return entry;
  }
  // ---- your dynasty history while you coach in the NFL --------------------
  // The native history keeps one row a season for your team: while you are
  // parked that would read "Saint Francis 0-0" (the Yearbook, the Trophy
  // Room). Your NFL season goes there instead: the club, its record, NFL
  // and your role. rbSeasons[college year] = {club, role, w, l, t, po}.
  function keepSeason(year) {
    if (!youOn() || !state.rbYou.park || state.rbYou.park < 0) return;
    var r = C.table(state)[state.user], po = (state.weeks || []).slice(18).some(function (g) { return g.some(function (x) { return x.home === state.user || x.away === state.user; }); });
    state.rbSeasons = state.rbSeasons || {};
    state.rbSeasons[year] = {club: state.user, role: state.rbYou.role || '', w: r.w, l: r.l, t: r.t, po: po ? 1 : 0};
  }
  function fixHistory(m) {
    var H = m && m.gmlhistory;
    if (!H || !state || !root.ds_exists(H, 2)) return;
    var parks = (state.rbParks || []).concat([state.rbYou && state.rbYou.park, state.rbOut && state.rbOut.park]).filter(function (u) { return u >= 32; });
    if (!parks.length) return;
    var year = num(m.gmlyear, 1), F = root.RBC27Franchise;
    for (var i = 0; i < root.ds_list_size(H); i++) {
      var h = root.ds_list_find_value(H, i), y = num(get(h, 'year'), 0);
      if (h == null || !root.ds_exists(h, 1) || (parks.indexOf(num(get(h, 'uid'), -1)) < 0 && num(get(h, 'rb_nfl'), 0) !== 1)) continue;
      var sn = (state.rbSeasons || {})[y];
      // This season (still going): your club and its record so far.
      if (!sn && y === year && youOn()) { var r = C.table(state)[state.user]; sn = {club: state.user, role: state.rbYou.role || '', w: r.w, l: r.l, t: r.t, po: 0}; }
      if (!sn) continue;
      var cl = F && F.club(sn.club);
      root.ds_map_set(h, 'name', cl ? cl.city + ' ' + cl.mascot : TEAM[sn.club]);
      root.ds_map_set(h, 'tla', cl ? cl.code : CLUB[sn.club]);
      root.ds_map_set(h, 'wins', sn.w); root.ds_map_set(h, 'losses', sn.l); root.ds_map_set(h, 'ties', sn.t || 0);
      root.ds_map_set(h, 'finish', 'NFL ' + (sn.role || 'HC') + (sn.po ? ' PLAYOFFS' : ''));
      root.ds_map_set(h, 'subdivision', 'NFL'); root.ds_map_set(h, 'subdivision_rank', -1);
      root.ds_map_set(h, 'rb_nfl', 1);
      // The titles in this row are the parked school's, won while you
      // coached in the NFL: none of them are yours (past champions, the
      // trophy room and Coach Development all read these).
      root.ds_map_set(h, 'conf_champ_win', -1); root.ds_map_set(h, 'won_bowl', -1);
      root.ds_map_set(h, 'subdivision_champ', '');
      // The club's uid (native pro teams are 0-31): no college logo or
      // school lookups land on the parked school.
      root.ds_map_set(h, 'uid', sn.club);
    }
  }
  function judged(m, you, year) {
    var line = you.w + '-' + you.l + (you.po ? ' and a playoff trip' : '') +
      (you.goals ? ' (owner goals met: ' + you.goals.met + ' of ' + you.goals.of + ')' : '');
    if (you.fired) {
      state.rbYouPast = (state.rbYouPast || []).concat([{club: you.club, from: state.rbYou.since, to: state.year, why: 'fired'}]).slice(-8);
      state.rbOut = {year: year, club: you.club, park: state.rbYou.park};
      state.rbYou = null;
      state.user = C.SPECTATOR;
      state.rbReview = 'NFL: The ' + TEAM[you.club] + ' fired you after a ' + line + ' season. College programs are calling.';
    } else {
      state.rbReview = 'NFL SEASON REVIEW\n\n' + line + '. ' +
        (you.status === 'HOT' ? 'Ownership is out of patience.' : you.status === 'WARM' ? 'Ownership expects more next year.' : 'Ownership is happy with the direction.') +
        '\n\nJob security: ' + you.status + '.';
    }
    state.rbReviewYear = year;
    // Job security posts it with its season review; without it, post here.
    var J = root.RBC27JobSecurity;
    if (!(J && J.active && J.active(m))) try { root.gml_Script_s_add_news(m, m, state.rbReview); } catch (_) {}
  }
  // Out of the NFL (a coordinator fired or let go, pro-staff.js): the same
  // path as a fired head coach.
  function release(m, year, club, text) {
    state.rbYouPast = (state.rbYouPast || []).concat([{club: club, from: state.rbYou.since, to: state.year, why: 'fired', role: state.rbYou.role || ''}]).slice(-8);
    state.rbOut = {year: year, club: club, park: state.rbYou.park};
    state.rbYou = null;
    state.user = C.SPECTATOR;
    review(m, year, text);
  }
  function review(m, year, text) {
    state.rbReview = text;
    state.rbReviewYear = year;
    var J = root.RBC27JobSecurity;
    if (!(J && J.active && J.active(m))) try { root.gml_Script_s_add_news(m, m, text); } catch (_) {}
  }
  function firedNow(m) { return !!(state && state.rbOut && state.rbOut.year === num(m.gmlyear, 1)); }
  function nflCoach(m) { return on() && dynasty(m) && (youOn() || firedNow(m)); }
  RBC27.modifiers('coachJobs.fired').add(ID, function (fired, ctx) {
    return fired || !!(ctx && nflCoach(ctx.master) && firedNow(ctx.master));
  });
  RBC27.modifiers('coachLadder.userLevel').add(ID, function (level, ctx) {
    return ctx && nflCoach(ctx.master) ? 3 : level;
  });
  // The school you are parked on has no AD: the NFL judges you.
  RBC27.modifiers('jobSecurity.quiet').add(ID, function (quiet, ctx) {
    return quiet || !!(ctx && nflCoach(ctx.master));
  });
  RBC27.modifiers('jobSecurity.review').add(ID, function (res, ctx) {
    var m = ctx && ctx.master;
    if (!res || !nflCoach(m)) return res;
    var text = state.rbReviewYear === num(m.gmlyear, 1) ? state.rbReview : '';
    return Object.assign({}, res, {sec: num(ctx.before, 50), delta: 0, fired: false, met: [], text: text || 'NFL SEASON REVIEW\n\nOwnership judges you on the NFL season.'});
  });
  // The coach jobs screen's CURRENT panel: your NFL club and season.
  RBC27.modifiers('coachJobs.screen').add(ID, function (d, ctx) {
    var m = ctx && ctx.master;
    if (!d || !nflCoach(m)) return d;
    var club = youOn() ? state.user : state.rbOut.club;
    var entry = (state.rbCoachLog || []).slice(-1)[0], you = entry && entry.you && entry.you.club === club ? entry.you : null;
    var cl = root.RBC27Franchise && root.RBC27Franchise.club(club), r = C.teamRatings(state, club);
    var heat = {SECURE: 60, WARM: 30, HOT: 10};
    return Object.assign({}, d, {myUid: club, myName: cl ? cl.city + ' ' + cl.mascot : TEAM[club], myLevel: 'NFL',
      myW: you ? you.w : 0, myL: you ? you.l : 0, myPrestige: null, myOff: r[0] / 2, myDef: r[1] / 2,
      review: you ? {w: you.w, l: you.l} : null,
      sec: you && !d.fired ? heat[you.status] : null, secStatus: you && !d.fired ? you.status : ''});
  });
  // You take a college job while coaching in the NFL: your club opens,
  // and your GM finishes your draft.
  RBC27.modifiers('coachJobs.accepted').add(ID, function (prev, ctx) {
    var m = ctx && ctx.master;
    if (!on() || !dynasty(m) || !youOn() || (ctx.role || '') === 'NFL') return prev;
    var last = state.phase === 'season' ? state.year - 1 : state.year;
    gmDraft();
    var club = state.rbYou.role ? (staff('left', {master: m}) || state.rbYou).club : P.leaveJob(state, rng(state.year * 7 + 13));
    state.rbYouPast = (state.rbYouPast || []).concat([{club: club, from: state.rbYou.since, to: last, why: 'left'}]).slice(-8);
    state.rbYou = null;
    state.user = C.SPECTATOR;
    var name = '';
    try { name = String(get(ctx.destination, 'name') || ''); } catch (_) {}
    try { root.gml_Script_s_add_news(m, m, 'NFL: You leave the ' + TEAM[club] + (name ? ' for ' + name : '') + '.'); } catch (_) {}
    console.info('[NFL league] You leave the ' + TEAM[club]);
    return prev;
  });
  // ---- starting a dynasty in the NFL ------------------------------------------
  // The start pick (dynasty/coordinator-start.js) gets an NFL HEAD COACH
  // row; picking it shows the 32 clubs. The college school you picked is
  // left to the CPU: you are parked from day one.
  RBC27.modifiers('coordinatorStart.rows').add(ID, function (rows, ctx) {
    var m = ctx && ctx.master;
    if (!on() || (m && (m.rbHS || Number(m.gmlqb_mode)))) return rows;
    return rows.concat([['NFL', 'NFL HEAD COACH', 'Take over an NFL team. College feeds your draft.']]);
  });
  var startPage = null, startCtx = null;
  RBC27.modifiers('coordinatorStart.pick').add(ID, function (taken, ctx) {
    if (taken || !ctx || ctx.id !== 'NFL' || !on()) return taken;
    var preset = Number(ctx.club), generation = saveGeneration;
    C.ensureRosters().then(function () {
      if (generation !== saveGeneration) return;
      var league = C.create(C.SPECTATOR, 'NFL', Math.floor(Math.random() * 4294967296));
      var go = function (club) {
        if (generation !== saveGeneration) return;
        pendingStart = {state: league, club: club, role: ctx.role === 'OC' || ctx.role === 'DC' ? ctx.role : ''};
        ctx.done();
        if (generation === saveGeneration) queueEnsure();
      };
      // A club picked earlier (Coach mode's setup screen) starts at once.
      if (Number.isInteger(preset) && preset >= 0 && preset < 32) return go(preset);
      showClubs(league, function (v) {
        if (generation !== saveGeneration) return;
        if (v == null) ctx.back(); else go(v);
      });
    }).catch(function (e) {
      if (generation !== saveGeneration) return;
      console.warn('[NFL league] Rosters unavailable', e);
      ctx.back();
    });
    return true;
  });
  // The 32-club picker; onPick(club) or onPick(null) for BACK.
  function pickClub(onPick) {
    C.ensureRosters().then(function () {
      showClubs(C.create(C.SPECTATOR, 'NFL', Math.floor(Math.random() * 4294967296)), onPick);
    }).catch(function (e) { console.warn('[NFL league] Rosters unavailable', e); onPick(null); });
  }
  function showClubs(league, onPick) {
    startCtx = onPick;
    if (!startPage) {
      startPage = root.document.createElement('div'); startPage.className = 'rbc-ui-screen'; startPage.id = 'rbc-nfl-start';
      startPage.style.zIndex = 99995;
      root.document.body.appendChild(startPage);
      startPage.addEventListener('click', function (e) {
        var b = e.target.closest('[data-ns]');
        if (!b || !startCtx) return;
        var done = startCtx, v = b.getAttribute('data-ns');
        startPage.style.display = 'none';
        startCtx = null;
        done(v === 'back' ? null : Number(v));
      });
    }
    var at = UI.at, gp = UI.gp, F = root.RBC27Franchise, h = '<div class="rbc-ui-stage">' + UI.header('PICK YOUR NFL TEAM', {badges: false});
    for (var club = 0; club < 32; club++) {
      var cl = F && F.club(club), r = C.teamRatings(league, club), x = 16 + (club % 8) * 56, y = 46 + Math.floor(club / 8) * 46;
      h += '<button type="button" class="rbc-ui-btn rbc-ui-tile" data-ns="' + club + '" style="' + at(x, y, 52, 42) +
        (cl ? ';--rbc-ui-fill:#' + cl.primary : '') + '" aria-label="' + esc(TEAM[club]) + '"><span class="tn" style="font-size:' + gp(8) + '">' + esc(cl ? cl.code : CLUB[club]) + '</span>' +
        '<span style="font-size:' + gp(5) + '">' + UI.stars(Math.round(r[0] / 2), 'o') + '</span>' +
        '<span style="font-size:' + gp(5) + '">' + UI.stars(Math.round(r[1] / 2), 'd') + '</span></button>';
    }
    h += UI.button('BACK', {attrs: {'data-ns': 'back', style: at(8, 232, 80, 30)}});
    startPage.innerHTML = h + '</div>';
    var bg = Number(root.global && root.global.gmlc_background);
    startPage.style.setProperty('--rbc-ui-fill', Number.isFinite(bg) && bg >= 0 ? 'rgb(' + (bg & 255) + ',' + ((bg >> 8) & 255) + ',' + ((bg >> 16) & 255) + ')' : '#0b3069');
    startPage.style.display = 'flex';
  }
  function startInNfl(m, club, role) {
    pendingStart = null;
    var you = {n: (String(m.gmlfname_coach || '') + ' ' + String(m.gmllname_coach || '')).trim() || 'You', age: num(m.gmlcoach_age, 45)};
    // As OC or DC the club keeps its head coach; the staff rules place you
    // ('proLeague.staff', dynasty/pro-staff.js). No one there: head coach.
    if (!(role && staff('start', {club: club, role: role, you: you}))) { role = ''; P.startAt(state, rng(state.year * 7 + 17), club, you); }
    state.user = club;
    state.rbYou = {club: club, since: state.year, school: '', uid: -1, year: num(m.gmlyear, 1), start: true, park: -1, role: role};
    console.info('[NFL league] Your dynasty starts with the ' + TEAM[club] + (role ? ' as ' + role : ''));
    settle(m);
  }
  // The new dynasty's setup picks a college school after the start pick;
  // you are parked once the hub first opens (and your name is known).
  function settle(m) {
    if (!youOn() || !state.rbYou.start || state.rbYou.park >= 0 || !dynasty(m) || !m.gmlmyteam) return;
    if (!root.room_get_name || root.room_get_name(root.g_pBuiltIn.get_current_room()) !== 'rm_home') return;
    var role = state.rbYou.role, name = (String(m.gmlfname_coach || '') + ' ' + String(m.gmllname_coach || '')).trim();
    var c = role ? staff('you', {}) : state.rbCoaches[state.user];
    if (c && name) c.n = name;
    if (c) c.age = num(m.gmlcoach_age, c.age);
    if (!park(m)) return console.warn('[NFL league] No school to park on');
    var who = c ? c.n : 'you';
    try { root.gml_Script_s_add_news(m, m, 'NFL: The ' + TEAM[state.user] + ' hire ' + who + (role ? ' as ' + (role === 'OC' ? 'offensive' : 'defensive') + ' coordinator' : '') + '. Your team is in League > NFL.'); } catch (_) {}
    try { root.gml_Script_s_savegame(m, m); } catch (e) { console.warn('[NFL league] Initial NFL save failed', e); }
  }
  if (RBC27.hubButtons) {
    // While you coach in the NFL the college hub is never your home: the
    // Franchise screens open in its place (not while the college
    // autopilot is walking the college screens).
    RBC27.hubButtons.enter(ID, function (m) {
      if (!on() || !state) return;
      settle(m);
      try { fixHistory(m); } catch (e) { console.warn('[NFL league] History', e); }
      var A = root.RBC27CollegeAutopilot;
      if (youOn() && state.rbYou.park >= 0 && !advancing && !(A && A.running()))
        setTimeout(function () { if (youOn() && isHome() && !(A && A.running())) openFranchise(); }, 0);
    });
  }
  // Run a CPU-only NFL rule (a draft with every pick made at once) with no
  // human club.
  function asCpu(fn) {
    var user = state.user;
    state.user = C.SPECTATOR;
    try { return fn(); } finally { state.user = user; }
  }
  // ---- the NFL page -------------------------------------------------------
  var CLUB = ['BUF', 'MIA', 'NE', 'NYJ', 'DEN', 'KC', 'LAC', 'LV', 'BAL', 'CIN', 'CLE', 'PIT', 'HOU', 'IND', 'JAX', 'TEN',
    'DAL', 'NYG', 'PHI', 'WAS', 'ARI', 'LAR', 'SF', 'SEA', 'CHI', 'DET', 'GB', 'MIN', 'ATL', 'CAR', 'NO', 'TB'];
  var DIV = ['EAST', 'WEST', 'NORTH', 'SOUTH'];
  var UI = root.RBC27UI, screen = null, view = 'afc';
  function esc(v) { return UI.esc(String(v == null ? '' : v)); }
  function frame(x, y, w, h, title) {
    return '<div class="rbc-ui-frame" style="' + UI.at(x, y, w, h) + '">' + (title ? '<div class="rbc-ui-ft"><span>' + title + '</span></div>' : '') + '</div>';
  }
  function rows(x, y, w, h, html) {
    return '<div class="pl-list" style="' + UI.at(x, y, w, h) + '">' + html.join('') + '</div>';
  }
  function row(cells, key, selected) {
    var start = key ? '<button type="button" class="rbc-ui-row pl-prospect' + (selected ? ' rbc-ui-gold' : '') +
      '" data-act="prospect" data-key="' + esc(key) + '" aria-pressed="' + !!selected + '">' : '<div class="rbc-ui-row">';
    return start + cells.map(function (c) {
      return '<span class="' + (c.cls || '') + '" style="width:' + UI.gp(c.w) + ';text-align:' + (c.a || 'left') + '">' + esc(c.t) + '</span>';
    }).join('') + (key ? '</button>' : '</div>');
  }
  function short(name) { var p = String(name).split(' '); return p.length > 1 ? p[0].charAt(0) + '. ' + p.slice(1).join(' ') : name; }
  function confView(conf) {
    var table = C.table(state), places = C.placesFor(table), h = '';
    [0, 1].forEach(function (col) {
      var r = [];
      [0, 1].forEach(function (k) {
        var d = conf * 4 + col * 2 + k;
        r.push(row([{t: (conf ? 'NFC ' : 'AFC ') + DIV[d % 4], w: 196, cls: 'rbc-ui-gold'}]));
        places[d].forEach(function (id) {
          var t = table[id];
          r.push(row([{t: CLUB[id], w: 120}, {t: t.w + '-' + t.l + (t.t ? '-' + t.t : ''), w: 76, a: 'right'}]));
        });
      });
      var champ = col === 0 && (state.history || []).slice(-1)[0];
      h += frame(14 + col * 230, 44, 222, 178, champ ? 'LAST CHAMPION ' + CLUB[champ.champ] : '') + rows(24 + col * 230, 52, 204, 166, r);
    });
    return h;
  }
  function draftView() {
    var d = (state.rbDrafts || []).slice(-1)[0];
    if (!d) return frame(14, 44, 452, 178, 'NFL DRAFT') + '<div class="pl-c rbc-ui-dim" style="' + UI.at(24, 124, 432) + '">THE FIRST DRAFT FOLLOWS THIS COLLEGE SEASON.</div>';
    var r = d.picks.map(function (p) {
      var cls = p.mine ? 'rbc-ui-gold' : '';
      return row([{t: 'R' + p.round + ' #' + p.n, w: 74, cls: cls}, {t: CLUB[p.club], w: 40, cls: cls}, {t: short(p.name), w: 140, cls: cls},
        {t: p.pos, w: 36, cls: cls}, {t: p.school, w: 120, a: 'right', cls: cls}]);
    });
    return frame(14, 44, 452, 178, 'COLLEGE YEAR ' + d.year + ' CLASS &middot; ' + d.picks.length + ' DRAFTED') + rows(22, 52, 436, 166, r);
  }
  // The coming draft class ranked best first by OVR (a big board, not a
  // mock draft: clubs still pick by need).
  // Season: this college year's departing players as they stand now
  // (cached per college week; reading every roster takes a moment).
  // Offseason: the class waiting for your draft.
  var boardCache = null, boardSelected = null, boardReportsOnly = false, boardNotice = '';
  function canScout() {
    return on() && RBC27.on('coachMode') && RBC27.on('proDraftScouting') && youOn() && !state.rbYou.role;
  }
  function upcoming(m) {
    if (canScout() && state.phase === 'draft') return {year: state.rbClass?.year ?? state.year, list: state.board.filter(p => p.college)};
    if (state.rbClass) return {year: state.rbClass.year, list: state.rbClass.list};
    var key = num(m.gmlyear, 1) + ':' + num(m.gmlweek, 0);
    if (!boardCache || boardCache.key !== key) boardCache = {key: key, year: num(m.gmlyear, 1), list: collegeClass(m)};
    return boardCache;
  }
  function boardView(m) {
    var b = upcoming(m);
    if (canScout() && b.list.length) return scoutingBoard(b);
    var r = b.list.map(function (p, i) {
      var cls = p.college.mine ? 'rbc-ui-gold' : '';
      return row([{t: '#' + (i + 1), w: 70, cls: cls}, {t: short(p.name), w: 140, cls: cls},
        {t: p.pos, w: 40, a: 'center', cls: cls}, {t: p.ovr, w: 36, a: 'center', cls: cls}, {t: p.college.school, w: 142, a: 'right', cls: cls || 'rbc-ui-dim'}]);
    });
    if (!r.length) return frame(14, 44, 452, 178, 'DRAFT BOARD') + '<div class="pl-c rbc-ui-dim" style="' + UI.at(24, 124, 432) + '">NO PROSPECTS YET.</div>';
    return frame(14, 44, 452, 178, 'COLLEGE YEAR ' + b.year + ' CLASS &middot; ' + r.length + ' PROSPECTS') + rows(22, 52, 436, 166, r);
  }
  function scoutingBoard(b) {
    var pool = b.list.map(function (p, i) {
      return {p: p, rank: i + 1, key: P.scoutKey(p), scan: P.scouting(state, p)};
    }).filter(function (entry) {
      return entry.key && (!boardReportsOnly || entry.scan.report);
    });
    var selected = pool.find(function (entry) { return entry.key === boardSelected; }) || pool[0];
    boardSelected = selected ? selected.key : null;
    var list = pool.map(function (entry) {
      var p = entry.p, gold = entry.scan.report ? 'rbc-ui-gold' : '';
      return row([{t: entry.rank, w: 35}, {t: short(p.name), w: 132, cls: gold},
        {t: p.pos, w: 30}, {t: p.ovr, w: 29, a: 'right'}], entry.key, entry.key === boardSelected);
    });
    var h = frame(14,44,246,178,'PROSPECTS') +
      '<div class="pl-list pl-board-list" style="' + UI.at(22,53,230,160) + '">' + list.join('') + '</div>';
    var left = P.reportsLeft(state);
    h += frame(270,44,196,178,'REPORTS LEFT ' + left + ' / ' + P.DEFAULTS.scoutReports);
    if (!selected) return h + line('NO REPORTS ON THIS BOARD', 119);
    var p = selected.p, report = selected.scan.report;
    h += line(p.name,58,'rbc-ui-gold') + line(p.college.school + ' · ' + p.pos,74);
    if (p.college.uid === state.rbYou.uid) h += line('YOUR FORMER SCHOOL',90,'rbc-ui-gold');
    h += line('CURRENT ' + p.ovr + ' OVR',107);
    if (report) {
      h += line('CEILING ' + report.ceiling + ' OVR',125,'rbc-ui-gold') +
        line('ATTRIBUTE POTENTIAL',146,'rbc-ui-dim') +
        line('SKILL ' + report.skill + ' · STRENGTH ' + report.strength,163) +
        line('SPEED ' + report.speed + ' · STAMINA ' + report.stamina,180);
    } else {
      h += line('NFL CEILING UNKNOWN',126,'rbc-ui-dim') +
        UI.button('SCOUT PROSPECT', {cls: left ? '' : 'rbc-ui-off',
          attrs: {'data-act': left ? 'scout' : '', style: UI.at(287,166,162,30)}});
    }
    if (boardNotice) h += line(boardNotice,202,'rbc-ui-gold');
    return h;
    function line(text, y, cls) {
      return '<div class="pl-board-line ' + (cls || '') + '" style="' + UI.at(281,y,174) + '" title="' +
        esc(text) + '">' + esc(text) + '</div>';
    }
  }
  function scoutSelected() {
    var m = RBC27.master(), list = upcoming(m).list;
    var p = list.find(function (candidate) { return P.scoutKey(candidate) === boardSelected; });
    var before = state.rbScoutReports;
    if (!P.scout(state, p)) return;
    try { root.gml_Script_s_savegame(m, m); }
    catch (e) {
      if (before) state.rbScoutReports = before;
      else delete state.rbScoutReports;
      boardNotice = 'REPORT COULD NOT BE SAVED';
      console.warn('[NFL league] Scouting save failed', e);
    }
  }
  function coachesView() {
    seedCoaches();
    var log = (state.rbCoachLog || []).filter(function (e) { return e.done; }).slice(-1)[0];
    var fresh = {};
    if (log) log.hires.forEach(function (h) { fresh[h.club] = h; });
    var staffRows = root.RBC27ProStaff && root.RBC27ProStaff.staff();
    var order = state.rbCoaches.map(function (c, club) { return club; }).sort(function (a, b) {
      return (fresh[b] ? 1 : 0) - (fresh[a] ? 1 : 0) || CLUB[a].localeCompare(CLUB[b]);
    });
    var r = order.map(function (club) {
      var c = state.rbCoaches[club], h = fresh[club], cls = h ? 'rbc-ui-gold' : '';
      var yrs = Math.max(0, state.year - c.since) + (state.phase === 'season' ? 1 : 0);
      // New hires are gold; the note says where a coach came from.
      var note = h ? (h.src === 'college' || h.src === 'coordinator' && h.from ? 'FROM ' + h.from : h.src === 'retread' ? 'NFL RETREAD' : 'FIRST HC JOB') :
        c.from ? 'FROM ' + c.from : '';
      var line = row([{t: CLUB[club], w: 40, cls: cls}, {t: c.n, w: 136, cls: cls}, {t: c.w + '-' + c.l, w: 56, a: 'center'},
        {t: 'YR ' + Math.max(1, yrs), w: 40, a: 'center'}, {t: note, w: 164, a: 'right', cls: h ? 'rbc-ui-gold' : 'rbc-ui-dim'}]);
      // NFL coordinators (Coach mode, dynasty/pro-staff.js): a line under each club.
      var st = staffRows && staffRows[club];
      if (st) line += row([{t: '', w: 40}].concat(['OC', 'DC'].map(function (r) {
        var x = st[r];
        return {t: r + ' ' + (x ? short(x.n) : 'OPEN'), w: 196, cls: x && x.you ? 'rbc-ui-gold' : 'rbc-ui-dim'};
      })));
      return line;
    });
    var title = log ? log.hires.length + ' NEW HEAD COACHES THIS YEAR' : 'NFL HEAD COACHES';
    return frame(14, 44, 452, 178, title) + rows(22, 52, 436, 166, r);
  }
  function prosView(m) {
    var uid = num(m.gmlmyteam_id, -1);
    // 'proLeague.alumni': more former players for the list (the shared people
    // register adds those the league no longer holds: retired, coaching).
    // Extra rows are {p: {name, pos, retired, college: {drafted, year}}, club, note}.
    var list = RBC27.modifiers('proLeague.alumni').apply(P.alumni(state, uid), {state: state, uid: uid}) || [];
    if (!list.length) return frame(14, 44, 452, 178, 'YOUR PROS') + '<div class="pl-c rbc-ui-dim" style="' + UI.at(24, 124, 432) + '">NONE OF YOUR PLAYERS ARE IN THE NFL YET.</div>';
    var r = list.map(function (a) {
      var p = a.p, gone = a.note || (p.retired ? 'RETIRED' : a.club < 0 ? 'FREE AGENT' : CLUB[a.club]);
      return row([{t: short(p.name), w: 150}, {t: p.pos, w: 44, a: 'center'}, {t: gone, w: 86, a: 'center', cls: !a.note && (a.club < 0 || p.retired) ? 'rbc-ui-dim' : ''},
        {t: p.retired ? '--' : p.ovr, w: 40, a: 'center'}, {t: (p.college.drafted || '') + (p.college.year ? ' Y' + p.college.year : ''), w: 116, a: 'right'}]);
    });
    return frame(14, 44, 452, 178, list.length + ' FORMER PLAYERS IN THE NFL') + rows(22, 52, 436, 166, r);
  }
  function draw() {
    var m = RBC27.master();
    var chip = state.phase === 'season' ? (state.week > 18 ? 'PLAYOFFS' : 'WK ' + state.week) : 'OFFSEASON';
    var h = '<div class="rbc-ui-stage">' + UI.header(view === 'board' ? 'DRAFT BOARD' : 'NFL', {badges: false, right: chip});
    h += view === 'board' ? boardView(m) : view === 'nfc' ? confView(1) : view === 'draft' ? draftView() : view === 'coaches' ? coachesView() : view === 'pros' ? prosView(m) : confView(0);
    h += UI.icon('back', {label: 'Back', attrs: {'data-act': 'back', style: UI.at(5, 230, 32, 31)}});
    var x = 48;
    // The board opens on its own from the Franchise hub: Back returns there.
    if (view === 'board' && canScout()) h += UI.button(boardReportsOnly ? 'SHOW ALL' : 'SCOUTED ONLY',
      {attrs: {'data-act': 'board-filter', style: UI.at(48,232,125,30)}});
    if (view !== 'board') [['afc', 'AFC', 58], ['nfc', 'NFC', 58], ['draft', 'DRAFT', 70], ['coaches', 'COACHES', 88],
      youOn() ? ['team', 'MY TEAM', 104] : ['pros', 'YOUR PROS', 104]].forEach(function (t) {
      h += UI.button(t[1], {cls: view === t[0] ? 'rbc-ui-sel' : '', attrs: {'data-act': t[0], style: UI.at(x, 232, t[2], 30)}});
      x += t[2] + 8;
    });
    var previous = screen.querySelector('.pl-board-list'), scroll = previous ? previous.scrollTop : 0;
    screen.innerHTML = h + '</div>';
    var current = screen.querySelector('.pl-board-list');
    if (current) current.scrollTop = scroll;
  }
  function build() {
    if (screen) return;
    var css = document.createElement('style');
    css.textContent = '#rbc-nfl{z-index:99991;text-transform:uppercase}' +
      '#rbc-nfl .pl-list{overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;scrollbar-width:none}' +
      '#rbc-nfl .pl-list::-webkit-scrollbar{display:none}#rbc-nfl .pl-c{text-align:center}' +
      '#rbc-nfl .rbc-ui-row>span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:none}' +
      '#rbc-nfl .pl-prospect{min-height:' + UI.gp(20) + ';width:100%;background:transparent;border:0;padding:0;font:inherit;color:inherit;cursor:pointer}' +
      '#rbc-nfl .pl-prospect.rbc-ui-gold{color:#ffda64}' +
      '#rbc-nfl .pl-prospect[aria-pressed="true"]{background:rgba(255,255,255,.16)}' +
      '#rbc-nfl .pl-board-line{text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}';
    document.head.appendChild(css);
    screen = document.createElement('div');
    screen.id = 'rbc-nfl';
    screen.className = 'rbc-ui-screen';
    screen.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'back') { screen.style.display = 'none'; return; }
      if (act === 'team' && openFranchise()) return;
      if (view === 'board' && canScout()) {
        boardNotice = '';
        if (act === 'prospect') boardSelected = b.getAttribute('data-key');
        else if (act === 'scout') scoutSelected();
        else if (act === 'board-filter') {
          boardReportsOnly = !boardReportsOnly;
          var list = screen.querySelector('.pl-board-list');
          if (list) list.scrollTop = 0;
        } else return;
        return draw();
      }
      if (!act) return;
      view = act; draw();
    });
    document.body.appendChild(screen);
  }
  function open(which) {
    if (!state || typeof document === 'undefined') return false;
    try { startSeason(RBC27.master()); } catch (_) {}
    build();
    if (!which && youOn() && openFranchise()) return true;
    view = which || 'afc';
    var c = Number(root.global && root.global.gmlc_background);
    var hex = function (v) { return ('0' + (v & 255).toString(16)).slice(-2); };
    screen.style.setProperty('--rbc-ui-fill', Number.isFinite(c) && c >= 0 ? '#' + hex(c) + hex(c >> 8) + hex(c >> 16) : '#0b3069');
    draw();
    screen.style.display = 'flex';
    return true;
  }

  RBC27.leagueButtons.add(ID, {
    text: 'NFL', x: 344, y: 1, xscale: 1.6, yscale: .8,
    when: function () { return on() && dynasty(RBC27.master()) && !!state; },
    click: function () { open(); }
  });

  root.RBC27ProLeague = {open: open, board: function () { return open('board'); },
    coaching: function () { return youOn() ? state.user : -1; },
    role: function () { return youOn() ? state.rbYou.role || '' : ''; },
    release: function (m, year, club, text) { if (youOn()) release(m, year, club, text); },
    review: function (m, year, text) { review(m, year, text); },
    team: function (club) { return TEAM[club] || ''; }, code: function (club) { return CLUB[club] || ''; }, state: function () { return state; },
    preview: function () { var m = RBC27.master(); return dynasty(m) ? collegeClass(m, true) : []; },
    draft: function () { var m = RBC27.master(); return dynasty(m) ? runDraft(m) : null; },
    ensure: function () { ensure(RBC27.master()); return creating; },
    franchise: openFranchise, you: function () { return state && state.rbYou || null; }, pickClub: pickClub,
    offseason: function (candidates) { var m = RBC27.master(); return dynasty(m) && state ? offseason(m, num(m.gmlyear, 1), candidates || []) : null; }};
})(typeof window !== 'undefined' ? window : null);
