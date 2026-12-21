/*
 * RBC27 exhibition sides: the one owner of "which team is the human, which
 * is the CPU" in an exhibition.
 *
 * The native exhibition setup lets each team be a person or the CPU
 * (master.playerteamindex: 0 = away is human, 1 = home is human, -1 = both).
 * The match controller then sets human_team = max(playerteamindex, 0), so in
 * a two-player game human_team is 0 for the whole match. The compiled game
 * copes (its checks add "or playerteamindex == -1"), but every RBC27 rule
 * that asks "is this the human's ball?" compares possession with human_team.
 * With human_team stuck at 0 the HOME team was the CPU for the whole game:
 * its players took the CPU tables (WR/TE 10% slower, difficulty team buff on
 * speed, stamina, skill and blocking, CPU kick returners) while the away
 * team got the human ones (OL boost, trucking, smart pursuit against it).
 * That is the "away team is always faster" exhibition bug report.
 *
 * Two-player games now work like Head to Head (online/head2head-gameplay.js
 * does the same thing for its matches): the team with the ball is the human
 * side, so both teams get the same rules when they have the ball and when
 * they defend. Online keeps its own copy because the host also syncs it to
 * the guest; this file stays out of online matches.
 *
 * Also here (moved from pause.js): RBDefense.opponent in exhibitions. The
 * compiled helper rejects every exhibition; in a one-human exhibition the
 * other team is the CPU, and in a two-player one nobody is.
 */
(function (root) {
  'use strict';
  if (!root || !root.RBC27 || !root.RBDefense || root.RBC27ExhibitionSides) return;
  var RBC27 = root.RBC27, OWNER = 'gameplay/exhibition-sides';

  function exhibition() { return !!(root.global && root.global.gmlexhibition); }
  function humanIndex() {
    var m = RBC27.master();
    return m ? Number(m.gmlplayerteamindex) : NaN;
  }
  function localTwoPlayer() { return RBC27.bothHuman() && !RBC27.online(); }

  // Keep human_team on the offense, before and after the controller's step,
  // so plays set up in the same step as a change of possession already see
  // the new side.
  function followPossession(c) {
    if (!c || !localTwoPlayer()) return;
    var side = Number(c.gmlpossession);
    if (side === 0 || side === 1) c.gmlhuman_team = side;
  }
  RBC27.hook('s_obj_controller_step', OWNER, function (previous) {
    return function (inst, other) {
      followPossession(inst);
      var result = previous.apply(this, arguments);
      followPossession(inst);
      return result;
    };
  });

  var oldOpponent = root.RBDefense.opponent;
  if (typeof oldOpponent === 'function') {
    root.RBDefense.opponent = function (cont) {
      if (!exhibition()) return oldOpponent.apply(this, arguments);
      var human = humanIndex();
      if (!this.enabled || !cont || (human !== 0 && human !== 1)) return false;
      var possession = Number(cont.gmlpossession);
      return (possession === 0 || possession === 1) && possession !== human;
    };
  }

  root.RBC27ExhibitionSides = {localTwoPlayer: localTwoPlayer, followPossession: followPossession};
})(typeof window !== 'undefined' ? window : this);
