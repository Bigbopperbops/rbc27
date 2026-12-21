/* RBC27 dynasty: the college world runs on its own while you coach in the
 * NFL (dynasty/pro-league.js).
 *
 * An NFL head coach never sees the college hub: Franchise is home. When the
 * NFL needs the college calendar to move (the next NFL week follows the next
 * college week, or the NFL draft waits on the college draft), this plays
 * the college weeks and walks the college offseason screens of the school
 * you are parked on, under a cover, the way the native buttons would:
 *   - a regular-season or postseason week at the hub: the schools' games
 *     are simmed and the week rolls (the calls rbc27SimSeason makes);
 *   - the season is over at the hub: the hub's Continue (postseason);
 *   - any other native screen or message box: its Continue / Skip / Next /
 *     Done / Yes button (the hub's Pro Draft at season end), like a tap;
 *   - an HTML pop-up (news): its CONTINUE.
 * It stops when its goal is met, when the coach jobs screen opens (that one
 * is yours to answer), or after STUCK ticks with nothing to press.
 *
 * Owns: nothing (it presses native buttons and calls native week scripts).
 * Online: off (dynasty only).
 */
(function (root) {
  'use strict';
  if (!root || !root.RBC27 || root.RBC27CollegeAutopilot) return;
  var RBC27 = root.RBC27;
  var TICK = 120, STUCK = 60;
  // Native button texts in the order they are pressed.
  var ORDER = [/^continue$/i, /^pro\s+draft$/i, /^skip$/i, /^next$/i, /^done$/i, /^yes$/i, /^ok$/i, /^close$/i];
  // Image-only buttons (no text) that move on: the season review's back
  // arrow leads to the next offseason screen.
  var SCRIPTS = ['btn_click_SeasonReviewBack'];

  var run = null, cover = null;
  function get(map, k) { return root.ds_map_find_value(map, k); }
  function num(v, d) { v = Number(v); return Number.isFinite(v) ? v : d; }
  function room() { try { return root.room_get_name(root.g_pBuiltIn.get_current_room()); } catch (_) { return ''; } }
  function lastWeek(m) {
    var last = 0, list = m.gmlschedule;
    for (var i = 0; list != null && i < root.ds_list_size(list); i++) {
      var f = root.ds_list_find_value(list, i);
      if (f != null && root.ds_exists(f, 1)) last = Math.max(last, num(get(f, 'week'), 0));
    }
    return last;
  }
  function buttons() {
    // Every instance with a click action or a room to go to (the game has
    // more than one button object).
    var list = [], all = root.GetWithArray(-3) || [];
    for (var k in all) {
      var b = Object.prototype.hasOwnProperty.call(all, k) && all[k];
      if (b && b.visible !== false && b.visible !== 0 && num(b.x, -1) >= 0 && num(b.x, 999) < 480 && num(b.y, -1) >= 0 && num(b.y, 999) < 270 &&
        (target(b) || (b.gmlonClickAction && b.gmlonClickAction !== -4 && b.gmlonClickAction !== -1))) list.push(b);
    }
    return list;
  }
  function label(b) { return String(b.gmltext == null ? '' : b.gmltext).trim(); }
  function target(b) { var g = Number(b.gmlgoto_room); return Number.isFinite(g) && g >= 0.5 ? g : 0; }
  // Like a tap: a button's room first, else its click script.
  function press(b) {
    if (target(b)) return root.room_goto(target(b));
    if (typeof b.gmlonClickAction === 'function') return b.gmlonClickAction();
    root.script_execute(b, b, b.gmlonClickAction);
  }
  function pressBest(r) {
    var list = buttons();
    var order = r === 'rm_postseason' ? [ORDER[1]].concat(ORDER) : ORDER;
    for (var i = 0; i < order.length; i++) {
      // A message box sits above the room (lower depth): its button first.
      var hits = list.filter(function (x) { return order[i].test(label(x)); })
        .sort(function (a, b) { return num(a.depth, 0) - num(b.depth, 0); });
      if (hits[0]) { press(hits[0]); return label(hits[0]); }
    }
    var names = root.JSON_game && root.JSON_game.ScriptNames || [];
    var b = list.filter(function (x) {
      var a = x.gmlonClickAction;
      return typeof a === 'number' && SCRIPTS.indexOf(String(names[a - 100000]).replace(/^gml_Script_/, '')) >= 0;
    })[0];
    if (b) { press(b); return 'arrow'; }
    return '';
  }
  function pressHtml() {
    var doc = root.document, b = null;
    [].slice.call(doc.querySelectorAll('.rbc-ui-screen')).some(function (s) {
      if (s.id === 'rbc-autopilot' || s.style.display === 'none' || getComputedStyle(s).display === 'none') return false;
      b = [].slice.call(s.querySelectorAll('.rbc-ui-btn')).filter(function (x) { return /CONTINUE|^\s*OK\s*$|CLOSE/i.test(x.textContent); })[0];
      return !!b;
    });
    if (b) { b.click(); return true; }
    return false;
  }
  function jobsOpen() {
    var j = root.document.getElementById('rbc-jobs');
    return !!(j && j.style.display !== 'none' && j.innerHTML);
  }
  // One college week for the schools (you have no game): sim, roll.
  function simWeek(m, repark) {
    var week = num(m.gmlweek, 1), year = num(m.gmlyear, 1);
    var fix = root.gml_Script_s_get_human_fixture_by_week(m, m, week);
    if (fix != null && fix !== -4 && get(fix, 'human_win') === 'unplayed') {
      // A rebuilt schedule can assign a game to the parked school.
      if (!repark || !repark(m)) throw Error('No unscheduled college school is available');
      fix = root.gml_Script_s_get_human_fixture_by_week(m, m, week);
      if (fix != null && fix !== -4 && get(fix, 'human_win') === 'unplayed') throw Error('The parked college school still has a game');
    }
    root.gml_Script_s_do_schedule(m, m, false);
    root.gml_Script_s_update_human_fixtures(m, m);
    root.gml_Script_s_do_next_week(m, m);
    return num(m.gmlweek, 1) !== week || num(m.gmlyear, 1) !== year;
  }
  // The regular-season scripts can run without walking any college
  // screens. Leave opening and finishing the college offseason to start().
  function advanceRegularFromFranchise(repark) {
    var m = RBC27.master();
    if (run || room() !== 'rm_franchise_hub' || !m ||
        !root.ds_exists(m.gmlschedule, 2) || root.ds_list_size(m.gmlschedule) === 0) return false;
    var week = num(m.gmlweek, -1), year = num(m.gmlyear, -1);
    if (year < 1 || week < 0 || week >= num(m.gmllast_week_regular, -1)) return false;
    simWeek(m, repark);
    if (num(m.gmlyear, -1) !== year || num(m.gmlweek, -1) !== week + 1)
      throw Error('College regular-season rollover did not advance exactly one week');
    return true;
  }
  function step() {
    var m = RBC27.master(), r = room();
    if (!r || /^rm_franchise/.test(r)) return ''; // still leaving the NFL screens
    if (pressHtml()) return 'html';
    if (r === 'rm_home' && m && num(m.gmlweek, 1) <= lastWeek(m)) {
      return simWeek(m, run.repark) ? 'week' : '';
    }
    return pressBest(r);
  }
  function showCover(text) {
    var UI = root.RBC27UI;
    if (!UI || !root.document) return;
    if (!cover) {
      cover = root.document.createElement('div'); cover.className = 'rbc-ui-screen'; cover.id = 'rbc-autopilot';
      cover.style.zIndex = 99990; // below the coach jobs screen (99991)
      root.document.body.appendChild(cover);
    }
    var bg = Number(root.global && root.global.gmlc_background);
    cover.style.setProperty('--rbc-ui-fill', Number.isFinite(bg) && bg >= 0 ? 'rgb(' + (bg & 255) + ',' + ((bg >> 8) & 255) + ',' + ((bg >> 16) & 255) + ')' : '#0b3069');
    cover.innerHTML = '<div class="rbc-ui-stage">' + UI.header('COLLEGE FOOTBALL', {badges: false}) +
      '<div style="' + UI.at(0, 120, 480) + ';text-align:center">' + UI.esc(text) + '</div></div>';
    cover.style.display = 'flex';
  }
  function hideCover() { if (cover) cover.style.display = 'none'; }
  function tick() {
    if (!run) return;
    var r = run, m = RBC27.master();
    try {
      if (r.until()) return stop('done');
      if (jobsOpen()) return stop('jobs');
      showCover(m ? 'YEAR ' + num(m.gmlyear, 1) + (num(m.gmlweek, 0) <= lastWeek(m) ? ' · WEEK ' + num(m.gmlweek, 1) : ' · OFFSEASON') : '');
      var did = step();
      if (did) { r.idle = 0; r.log.push(room() + ':' + did); if (r.log.length > 40) r.log.shift(); }
      else if (++r.idle > STUCK) return stop('stuck');
    } catch (e) {
      console.error('[College autopilot] stopped', e);
      return stop('error');
    }
    setTimeout(tick, TICK);
  }
  function stop(why) {
    var r = run;
    run = null;
    hideCover();
    if (why !== 'done') console.info('[College autopilot] ' + why + ' (' + room() + '): ' + r.log.slice(-6).join(', '));
    if (r.done) r.done(why);
  }
  // until() = goal met; done(why) with why 'done' | 'jobs' | 'stuck' | 'error'.
  function start(until, done, repark) {
    if (run) return false;
    run = {until: until, done: done, repark: repark, idle: 0, log: []};
    setTimeout(tick, 0);
    return true;
  }

  root.RBC27CollegeAutopilot = {start: start, advanceRegularFromFranchise: advanceRegularFromFranchise, running: function () { return !!run; },
    peek: function () { return buttons().map(function (b) { return label(b) + '@' + num(b.depth, 0) + '@' + b.visible + '@' + Math.round(num(b.x, -1)) + ',' + Math.round(num(b.y, -1)); }); }};
})(typeof window !== 'undefined' ? window : null);
