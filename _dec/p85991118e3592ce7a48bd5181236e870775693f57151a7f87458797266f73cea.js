/*
 * RBC27 career: the QB depth chart. The one owner of "who starts at
 * quarterback" in a career: your score against every other QB on the roster,
 * how games and weekly work move it, and when you lose the job.
 *
 * Plain rules (no GameMaker calls): career-week.js feeds it at kickoff and
 * after games, career-qbroom.js draws it, tests/career-battle.test.cjs checks
 * it. Numbers are career knobs (career-core.js SHIPPED, cr* keys).
 *
 * Scores are on one scale: 10 points per skill-bar point (bars 1-10, the
 * average of skill / speed / strength / stamina).
 *   rival  = 10 x his bars
 *   you    = 10 x your bars + form + playbook / 10 + (coach meter - 50) / 5
 * form (-20..20) follows your recent games; playbook (0-100) grows with film
 * work. A rival who leads you by more than crBattleMargin at kickoff takes
 * the start: you are benched (the native benched game runs simmed).
 */
(function (root) {
  'use strict';

  function num(v, d) { v = Number(v); return Number.isFinite(v) ? v : d; }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round1(v) { return Math.round(v * 10) / 10; }

  var ACTIONS = {
    film: {label: 'EXTRA FILM'},
    practice: {label: 'PRACTICE'}
  };

  function normalize(s, k) {
    s.form = clamp(num(s.form, 0), -20, 20);
    s.playbook = clamp(num(s.playbook, k.crPlaybookStart), 0, 100);
    s.depth = s.depth && typeof s.depth === 'object' ? s.depth : null;
    s.action = s.action && typeof s.action === 'object' ? s.action : null;
    return s;
  }

  function myScore(s, bars, coach) {
    return round1(10 * num(bars, 1) + num(s.form, 0) + num(s.playbook, 0) / 10 + (num(coach, 50) - 50) / 5);
  }
  function rivalScore(bars) { return round1(10 * num(bars, 1)); }

  // rivals: [{id, name, bars}] -> the room, best rival first, and whether you start.
  function room(s, k, me, rivals) {
    var mine = myScore(s, me.bars, me.coach);
    var list = (rivals || []).map(function (r) { return {id: r.id, name: r.name, bars: r.bars, score: rivalScore(r.bars), year: r.year}; });
    list.sort(function (a, b) { return b.score - a.score; });
    var best = list[0] || null;
    var gap = best ? round1(best.score - mine) : -99;
    return {me: mine, rivals: list, best: best, gap: gap, benched: !!best && gap > k.crBattleMargin,
      warning: !!best && gap > k.crBattleMargin - 4 && gap <= k.crBattleMargin};
  }

  // After a game you played: form leans toward this game (native rating 0-10).
  function afterGame(s, k, rating) {
    s.form = clamp(round1(num(s.form, 0) * k.crFormKeep + (num(rating, 5) - 5) * k.crFormPerRating), -20, 20);
    return s.form;
  }
  // A week went by: playbook study from team meetings, form fades a little.
  function week(s, k) {
    s.playbook = clamp(num(s.playbook, 0) + k.crPlaybookWeekly, 0, 100);
    s.form = clamp(round1(num(s.form, 0) * 0.9), -20, 20);
  }

  // One extra thing a week. Returns the native energy change, or null if
  // this week's action is already used. key = year:week.
  function act(s, k, id, key) {
    if (!ACTIONS[id]) return null;
    if (s.action && s.action.key === key) return null;
    s.action = {key: key, id: id};
    if (id === 'film') { s.playbook = clamp(num(s.playbook, 0) + k.crFilmPlaybook, 0, 100); return {energy: -k.crFilmEnergy}; }
    s.form = clamp(num(s.form, 0) + k.crPracticeForm, -20, 20);
    return {energy: -k.crPracticeEnergy};
  }
  function actionUsed(s, key) { return !!(s.action && s.action.key === key); }

  var api = {normalize: normalize, myScore: myScore, rivalScore: rivalScore, room: room,
    afterGame: afterGame, week: week, act: act, actionUsed: actionUsed, ACTIONS: ACTIONS};
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.RBC27CareerBattle = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : null));
