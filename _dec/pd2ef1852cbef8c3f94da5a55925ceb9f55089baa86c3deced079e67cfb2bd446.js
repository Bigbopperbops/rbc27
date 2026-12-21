/*
 * RBC27 tackling: the one owner of contact strength, contact reach and who
 * gets credit for a tackle.
 *
 * Owns (RBC27.hook, see html5game/mod/core.js):
 *   RBDefense.tackleStrengthBonus  how hard a player hits in a contact check
 *                                  (RetroBowl.js multiplies strength by it).
 *     Layers, in order: native -> blockers who are not the carrier hit at
 *     15% (23% for a human offense on Extreme) -> OL x1.20 on runs / x0.80
 *     on passes, LBs x1.25 on the offense -> rated wrap-ups (runFits, below)
 *     -> 'tackle.strength' modifiers.
 *   Rated run tackles (runFits, on; debug off-switch): on RB/QB runs a
 *     tackler's wrap-up is x(1 + 0.05 per point of power edge, capped at
 *     30%), power = (strength + skill) / 2 from gameplay-ratings.js; and a
 *     stronger carrier can shrug off a dive (6% per point of edge, once the edge is over
 *     half a point, max 35%), the same way a stiff arm breaks one. Nobody
 *     gets faster.
 *   RBDefense.tackleContactBonus   extra contact radius (0 = not applied)
 *     -> 'tackle.reach' modifiers.
 *   s_check_tackling               native tackle check, with the OL block
 *     strength set for the play first, and tackle stats only kept for
 *     contact with the actual ball carrier, plus credit for dive tackles
 *     (native never counted them).
 * To change how tackling works, change this file. To make something else
 * affect it, add a modifier instead of wrapping these:
 *   RBC27.modifiers('tackle.strength').add('myThing', function (value, ctx) {
 *     // ctx.attacker, ctx.target, ctx.ball, ctx.cont; return the new value
 *   });
 * Current modifiers: punt.js 'puntCoverage' (punting team's
 * blockers), debug-overlay.js 'tackleSpeed' / 'tackleReach' (your defender;
 * these move here with the defender buffs in the difficulty step).
 *
 * Moved here unchanged (Dec 2026 cleanup) from gameplay-ratings.js (blocker
 * cut), gameplay-balance-2026.js (OL/LB, tackle credit). The punt modifier
 * used to run first, right after native; it is a plain multiplier, so its
 * position among the multipliers does not change the result.
 * The OL block strength itself is blocking.js (RBC27Blocking).
 *
 * Online: shared gameplay with no debug knobs of its own; runs on the host.
 */
(function (root) {
  'use strict';
  if (!root || !root.RBC27 || root.RBC27Tackling || !root.RBDefense) return;
  var RBC27 = root.RBC27, OWNER = 'gameplay/tackling', defense = root.RBDefense;
  var strengthModifiers = RBC27.modifiers('tackle.strength');
  var reachModifiers = RBC27.modifiers('tackle.reach');

  function controller() { return RBC27.controller(); }
  function ball() {
    // gmlmaster_ball is usually an instance HANDLE, not the ball instance.
    var handle = root.global && root.global.gmlmaster_ball;
    if (handle && typeof handle === 'object' &&
        handle.gmlstate !== undefined) return handle;
    try {
      var found = root.GetWithArray(handle);
      if (found && found[0] && found[0].gmlstate !== undefined)
        return found[0];
    } catch (_) {}
    try { return defense.ball ? defense.ball() : null; } catch (_) { return null; }
  }
  function runPlay(c, b) {
    return !!(c && (c.gmlrunning_play || b && Number(b.gmlstate) === 19));
  }
  function isHumanExtremeOffense(p, cont) {
    cont = cont && Number.isFinite(Number(cont.gmlpossession)) ? cont : controller();
    return !!(p && p.gmloffense && cont &&
      Number(cont.gmlpossession) === Number(cont.gmlhuman_team) &&
      !!root.RBC27Difficulty && root.RBC27Difficulty.heismanRules(cont));
  }
  function updateLineBlocker(p, c, b) {
    var blocking = root.RBC27Blocking;
    return blocking ? blocking.updateLineBlocker(p, c, b) : 1;
  }

  // ---- Rated tackles on runs (runFits, the run-game toggle owned by
  // defense-rework.js; shipped off while being tested). Both teams, RB and
  // QB carries on a run play:
  //   - wrap-ups: a tackler hits harder or softer by the gap between his
  //     strength + skill and the carrier's (x(1 + TACKLE.match per point),
  //     capped at TACKLE.cap): a power back takes longer to wrestle down;
  //   - dives: a diving tackle always knocked the carrier straight down.
  //     Now a carrier rated better than the diver may shrug it off and keep
  //     running: TACKLE.perPoint per rating point of gap above
  //     TACKLE.free, at most TACKLE.max. Equal or worse: always down.
  // The rating is RBGameplayRatings.power (same curve as the match).
  var TACKLE = {match: 0.05, cap: 0.3, perPoint: 0.06, free: 0.5, max: 0.35};
  function power(p) {
    var r = root.RBGameplayRatings;
    var v = r && typeof r.power === 'function' ? Number(r.power(p)) : NaN;
    return Number.isFinite(v) ? v : 5;
  }
  function ratedRun(carrier, c, b) {
    if (!carrier || !RBC27.on('runFits') || !runPlay(c, b)) return false;
    var pos = Number(carrier.gmlposition);
    return pos === 1 || pos === 2;
  }
  // Plain math (tests/run-fits.test.cjs).
  function shrugChance(carrierPower, tacklerPower) {
    var gap = Number(carrierPower) - Number(tacklerPower) - TACKLE.free;
    return gap > 0 ? Math.min(TACKLE.max, TACKLE.perPoint * gap) : 0;
  }
  function ratedShrug(diver, carrier, cont, before, b) {
    if (!before || Number(carrier.gmlanim) !== 4 || !ratedRun(carrier, cont, b)) return false;
    if (Math.random() >= shrugChance(power(carrier), power(diver))) return false;
    root.gml_Script_s_set_anim(carrier, diver, 9);
    carrier.hspeed = before.x;
    carrier.vspeed = before.y;
    root.gml_Script_s_set_anim(diver, carrier, 4);
    RBC27.modifiers('tackle.stiffArm').apply(false, {player:carrier, cont:cont, dive:true, rated:true});
    return true;
  }

  RBC27.hook('RBDefense.tackleStrengthBonus', OWNER, function (native) {
    return function (attacker, target, b, c) {
      var bonus = native.apply(this, arguments);
      // Native block knockdowns happen after accumulated tackle/contact
      // pressure exceeds the defender's limit. Cut offensive blockers'
      // contribution by 85%, while preserving normal engagement, pursuit,
      // and defender tackles. (was gameplay-ratings.js)
      if (attacker && attacker.gmloffense && target && !target.gmloffense &&
          (!b || b.gmlholder != attacker.id))
        bonus = bonus * (isHumanExtremeOffense(attacker, c) ? 0.23 : 0.15);
      // OL on runs / passes, LBs on the offense. (was gameplay-balance-2026.js)
      var value = Number(bonus) || 1;
      if (attacker && attacker.gmloffense &&
          Number(attacker.gmlposition) === 5 && target && !target.gmloffense)
        value *= runPlay(c || controller(), b || ball()) ? 1.20 : 0.80;
      if (attacker && !attacker.gmloffense &&
          Number(attacker.gmlposition) === 7 && target && target.gmloffense)
        value *= 1.25;
      // Rated wrap-ups on runs (runFits): tackler vs carrier.
      var live = b || ball();
      if (attacker && !attacker.gmloffense && target && target.gmloffense &&
          live && live.gmlholder == target.id && ratedRun(target, c || controller(), live)) {
        var gap = power(attacker) - power(target);
        value *= 1 + Math.max(-TACKLE.cap, Math.min(TACKLE.cap, TACKLE.match * gap));
      }
      return strengthModifiers.apply(value, {attacker: attacker, target: target, ball: b, cont: c});
    };
  });

  RBC27.hook('RBDefense.tackleContactBonus', OWNER, function (native) {
    return function (p, target, b, c) {
      return reachModifiers.apply(native.apply(this, arguments), {player: p, args: arguments});
    };
  });

  // Dive tackles. A diving player (anim 5) who meets the carrier knocks him
  // straight down (native s_check_tackling, the dive branch) and returns
  // without crediting anyone: the native tackle credit only runs in the
  // wrestle-down branch. Native defenders hardly ever dove; RBC27's defense
  // (yours and the CPU's) dives on most plays, so most real tackles were
  // never counted ("my players got 3 tackles but we got way more"). Credit
  // the diver once, like the wrestle-down branch does, when the carrier he
  // reached is the one now falling (anim 4). Same sides rule as below: a
  // defender on the offense, or an offensive player bringing down a
  // defender who picked or recovered the ball. Kickers and QBs get none
  // (native rule).
  function diveTarget(p,live,holderId) {
    if(!p||Number(p.gmlanim)!==5||holderId==null||holderId===-4||holderId===0||
       holderId===p.id)return null;
    var carrier=null;
    try { carrier=root.GetWithArray(holderId)[0]||null; } catch (_) {}
    if(!carrier||!!carrier.gmloffense===!!p.gmloffense||Number(carrier.gmlanim)===4)return null;
    return carrier;
  }
  function creditDiveTackle(p,carrier,map,watch) {
    if(!watch||p.gmldone_tackle||Number(carrier.gmlanim)!==4)return;
    var pos=Number(root.ds_map_find_value(map,'position'));
    if(pos===1||pos===10)return;
    root.ds_map_set(map,'stat_tackles',(Number(root.ds_map_find_value(map,'stat_tackles'))||0)+1);
    p.gmldone_tackle=true;
  }

  // A generational back can spend the same reserve on a dive that would
  // otherwise bypass the native stand-up stiff-arm check.
  function stiffArmDive(diver, carrier, cont, before) {
    if (!before || Number(carrier.gmlanim) !== 4 || !RBC27.modifiers('tackle.canStiffArmDive')
      .apply(false, {player:carrier, cont:cont})) return false;
    root.gml_Script_s_set_anim(carrier, diver, 9);
    carrier.hspeed = before.x;
    carrier.vspeed = before.y;
    root.gml_Script_s_set_anim(diver, carrier, 4);
    RBC27.modifiers('tackle.stiffArm').apply(false, {player:carrier, cont:cont, dive:true});
    return true;
  }

  // From gameplay-balance-2026.js.
  RBC27.hook('s_check_tackling', OWNER, function (previous) {
    return function (p,other) {
      if (p && Number(p.gmlposition)===5 && p.gmloffense)
        updateLineBlocker(p,controller(),ball());
      // Blocking contact can be credited as a tackle on EITHER side.
      // Preserve native knockdowns, but only keep tackle stats for contact
      // with the actual ball carrier (including sacks and return tackles).
      var live=ball(), map=p&&p.gmlpmap;
      var watch=!!(p&&map!=null&&map!==-4&&
        typeof root.ds_map_find_value==='function'&&typeof root.ds_map_set==='function');
      var old=watch?Number(root.ds_map_find_value(map,'stat_tackles'))||0:0;
      var done=watch?p.gmldone_tackle:null;
      var holder=live&&live.gmlholder, target=p&&p.gmltackling;
      function id(value) {
        return value&&typeof value==='object'&&value.id!=null?value.id:value;
      }
      var holderId=id(holder);
      var carrierBefore=diveTarget(p,live,holderId);
      var gems = root.RBC27RecruitGems, showGem = gems && gems.hasLiveGems(), opponent;
      if (showGem && target && target !== -4) {
        try { opponent = root.GetWithArray(target)[0]; } catch (_) {}
      }
      var opponentAnim = opponent && opponent.gmlanim;
      var diveMotion = showGem && carrierBefore && carrierBefore.rbGemStiffCharges > 0 ?
        {x:carrierBefore.hspeed, y:carrierBefore.vspeed} : null;
      var runMotion = carrierBefore ? {x:carrierBefore.hspeed, y:carrierBefore.vspeed} : null;
      var arms = showGem ? Number(p && p.gmlstiff_arm) || 0 : 0;
      var result=previous.apply(this,arguments);
      if(watch&&Number(root.ds_map_find_value(map,'stat_tackles'))>old) {
        var actualCarrier=holderId!=null&&holderId!==-4&&holderId!==0&&
          holderId!==id(p)&&
          (id(target)==holderId || id(p.gmltackling)==holderId);
        if(actualCarrier&&p.gmloffense) {
          // Keep the existing offensive-player interception-return guard.
          var carrier=typeof holder==='object'?holder:null;
          if(!carrier) {
            try { var holders=root.GetWithArray(holder); carrier=holders&&holders[0]; }
            catch (_) {}
          }
          actualCarrier=!!(carrier&&!carrier.gmloffense);
        }
        if(!actualCarrier) {
          root.ds_map_set(map,'stat_tackles',old);
          p.gmldone_tackle=done;
        }
      }
      var cont = controller();
      if (carrierBefore && !stiffArmDive(p, carrierBefore, cont, diveMotion) &&
          !ratedShrug(p, carrierBefore, cont, runMotion, live))
        creditDiveTackle(p,carrierBefore,map,watch);
      if (p && arms > Number(p.gmlstiff_arm) && id(p) == holderId)
        RBC27.modifiers('tackle.stiffArm').apply(false, {player:p, cont:cont});
      var tackled = watch && Number(root.ds_map_find_value(map,'stat_tackles')) > old;
      var blocked = opponent && Number(opponent.gmlanim) === 4 && Number(opponentAnim) !== 4 && id(opponent) != holderId;
      if (showGem && (tackled || blocked))
        RBC27.modifiers('tackle.result').apply(false, {player:p, cont:cont, tackled:tackled, blocked:blocked});
      return result;
    };
  });

  root.RBC27Tackling = {owner: OWNER, shrugChance: shrugChance, rated: TACKLE};
})(typeof window !== 'undefined' ? window : globalThis);
