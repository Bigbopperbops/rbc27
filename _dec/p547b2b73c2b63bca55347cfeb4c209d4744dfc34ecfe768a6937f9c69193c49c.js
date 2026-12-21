/*
 * RBC27 career: the QB ROOM tab of the CAREER page. Your card next to every
 * other quarterback on the roster, the starter battle (career-battle.js owns
 * the rule), coach trust, and one extra piece of work a week (EXTRA FILM or
 * PRACTICE). Draws only; the numbers come from RBC27CareerWeek.qbRoom().
 */
(function (root) {
  'use strict';
  if (!root || !root.RBC27Career || !root.RBC27CareerScreen || !root.RBC27CareerBattle || !root.RBC27CareerWeek) return;
  var C = root.RBC27Career, B = root.RBC27CareerBattle, W = root.RBC27CareerWeek, E = root.RBC27CareerEvents;

  function coachLine(m, s, r) {
    var trust = Number(m.gmlrelationship_boss) || 0;
    var key = r.benched ? 'coachBenched' : r.warning ? 'coachWarn' : trust >= 60 ? 'coachHappy' : 'coachOk';
    var list = (E && E.LINES[key]) || [''];
    return list[(Number(m.gmlweek) + Number(m.gmlyear)) % list.length];
  }

  function draw(m, ui) {
    var s = C.state(m), r = W.qbRoom(m), k = C.knobs(), p = C.qb(m);
    if (!s || !r || !p) return ui.text(24, 80, 'NO QB ROOM YET.');
    var h = '', esc = ui.esc;
    // Cards: you, then the rivals, best first (the starter is QB1).
    var people = [{me: true, name: String(C.get(p, 'lname')), bars: r.myBars, score: r.me}].concat(r.rivals.slice(0, 2));
    // Depth order: you are QB1 unless you lost the battle, then the best rival is.
    var order = r.benched ? [people[1], people[0]].concat(people.slice(2)) : people;
    people.forEach(function (q, i) {
      var slot = order.indexOf(q) + 1;
      h += ui.card(14 + i * 72, 64, 'QB', q.name, Math.round(q.bars) / 2, (slot === 1 ? '<span class="rbc-ui-gold">QB1</span>' : 'QB' + slot), q.me ? 'me' : '');
    });
    if (!r.rivals.length) h += ui.text(90, 96, '<span class="rbc-ui-dim">NO OTHER QB<br>ON THE ROSTER</span>', 120, 'cr-wrap');
    // Starter battle.
    h += ui.frame(236, 62, 230, 86, 'STARTER BATTLE');
    if (r.best) {
      var pct = Math.max(0, Math.min(100, 50 + (r.me - r.best.score) * 2.5));
      h += ui.text(246, 73, 'YOU <span class="rbc-ui-gold">' + Math.round(r.me) + '</span>', 100);
      h += ui.right(346, 73, 110, esc(r.best.name.toUpperCase()) + ' <span class="' + (r.gap > 0 ? 'rbc-ui-bad' : '') + '">' + Math.round(r.best.score) + '</span>');
      h += ui.bar(246, 85, 210, 12, pct, r.benched ? ui.BAD : r.warning ? ui.GOLD : ui.GOOD);
      h += ui.mark(246 + 210 * Math.max(0, 50 - k.crBattleMargin * 2.5) / 100, 83, 16, '#fff');
      var status = r.benched ? '<span class="rbc-ui-bad">' + esc(r.best.name.toUpperCase()) + ' STARTS</span>'
        : r.warning ? '<span class="rbc-ui-gold">HE IS CLOSING IN</span>' : '<span class="rbc-ui-good">YOU START</span>';
      h += ui.text(246, 104, status, 210);
      h += ui.text(246, 118, '<span class="rbc-ui-dim">FORM ' + (s.form >= 0 ? '+' : '') + Math.round(s.form) + ' &middot; BARS ' + r.myBars.toFixed(1) + ' VS ' + r.best.bars.toFixed(1) + '</span>', 210);
      h += ui.text(246, 132, '<span class="rbc-ui-dim cr-s">BEHIND THE WHITE LINE AT KICKOFF = BENCHED</span>', 210);
    } else {
      h += ui.text(246, 76, '<span class="rbc-ui-good">THE JOB IS YOURS</span>', 210);
      h += ui.text(246, 92, '<span class="rbc-ui-dim">UNTIL THE COACH SIGNS A QB.</span>', 210);
    }
    // Coach trust and playbook.
    var trust = Number(m.gmlrelationship_boss) || 0;
    var nc = s.coach && s.coach.since === Number(m.gmlyear) ? ' \u2014 NEW \u2014 ' + s.coach.scheme + ' (FIT ' + s.coach.fit + ')' : '';
    h += ui.frame(14, 156, 452, 68, 'COACH ' + esc(String(m.gmllname_coach || '').toUpperCase() + nc));
    h += ui.text(24, 167, 'TRUST <span class="rbc-ui-gold">' + Math.round(trust) + '</span>', 80);
    h += ui.bar(96, 166, 120, 11, trust, ui.GOLD);
    h += ui.text(236, 167, 'PLAYBOOK', 80);
    h += ui.bar(320, 166, 136, 11, s.playbook);
    h += ui.text(24, 184, esc(coachLine(m, s, r)), 432);
    var used = B.actionUsed(s, W.weekKey(m));
    h += ui.text(24, 200, '<span class="rbc-ui-dim">' + (used ? 'THIS WEEK: DONE (' + esc(B.ACTIONS[s.action.id].label) + ')' :
      'ONE A WEEK: FILM OR PRACTICE') + '</span>', 432);
    h += ui.button(110, 232, 110, 30, 'EXTRA FILM', 'film', used ? 'rbc-ui-off' : '');
    h += ui.button(228, 232, 110, 30, 'PRACTICE', 'practice', used ? 'rbc-ui-off' : '');
    return h;
  }

  function act(name, el, m) {
    if (name !== 'film' && name !== 'practice') return;
    var s = C.state(m);
    if (!s) return;
    var out = B.act(s, C.knobs(), name, W.weekKey(m));
    if (!out) return;
    C.save(s, m);
    W.applyNative(m, out);
  }

  root.RBC27CareerScreen.tab('qbroom', {label: 'QB ROOM', title: 'QB ROOM', order: 1, draw: draw, act: act});
})(typeof window !== 'undefined' ? window : null);
