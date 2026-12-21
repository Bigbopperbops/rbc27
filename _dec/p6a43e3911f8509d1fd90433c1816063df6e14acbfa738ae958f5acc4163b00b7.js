/*
 * RBC27 career game day: what changes on the field in a career.
 *
 *  - Offense only. You are the quarterback, not the defensive coordinator:
 *    playable defense (RBDefense) is off in career games and the high school
 *    game, so the engine sims the opponent's drives the way the original QB
 *    mode does. Switched when the match room opens and restored when it
 *    closes (a watcher, so no match-start script needs a second owner).
 *  - Focus and injuries reach your arm: every throw you make has an extra
 *    misthrow chance when focus is under 60 or you're playing hurt
 *    (career-life.js misthrowChance), as a 'pass.released' modifier of
 *    gameplay/passing.js.
 *  - Playing hurt or exhausted risks a real injury: at full time, a roll
 *    (career-life.js injuryChance) can put you out for 1-3 weeks. Native
 *    injuries use negative condition (weeks out), which the engine's benched
 *    path already respects.
 *
 *  - The coach's preferred route (native QB mode draws it red, BGR 255) is
 *    gold, so it reads as "good" ('route.colour', gameday/stadium-pulse.js).
 *
 * Owns no compiled script. Modifiers: 'pass.released' ('career'), 'route.colour' ('career').
 * Listens: RBC27.matchEnd ('career/career-matchday').
 */
(function (root) {
  'use strict';
  if (!root || !root.RBC27 || !root.RBC27Career || !root.RBC27CareerLife || root.RBC27CareerMatchday) return;
  var RBC27 = root.RBC27, C = root.RBC27Career, L = root.RBC27CareerLife;
  var OWNER = 'career/career-matchday', ROOM_MATCH = 17;

  function hsGame() { var h = root.global && root.global.rbCareerHS; return !!(h && h.stage === 'game'); }
  function careerMatch() { return C.room() === ROOM_MATCH && !C.onlineBusy() && (hsGame() || C.active()); }
  // High school uses exhibition under the hood; a career may pause but may
  // not abandon a game through the exhibition Quit Game action.
  RBC27.modifiers('pause.quitAllowed').add(OWNER,function(allowed){
    return careerMatch()?false:allowed;
  });

  var GOLD = 0x4ac0e6; // #e6c04a as GameMaker BGR
  RBC27.modifiers('route.colour').add('career', function (col, ctx) {
    if (Number(col) !== 255 || !ctx || !ctx.inst || !ctx.inst.gmlrewarded_route) return;
    var m = C.master();
    if (m && m.gmlqb_mode && careerMatch()) return GOLD;
  });

  // Single-player identity is keyed to the roster map, not the current
  // ball carrier or a formation slot. Never inspect career state online.
  function position(){
    if(!careerMatch())return null;
    var h=root.global&&root.global.rbCareerHS;
    if(h&&h.stage==='game')return h.position||'QB';
    var life=C.state();
    return life&&life.position||'QB';
  }
  function isDefense(pos){return pos&&root.RBC27CareerSenior.isDefense(pos);}
  function mine(p,c){
    if(!p||!c||p.gmldead)return false;
    var pos=position();if(!pos)return false;
    var side=p.gmloffense?Number(c.gmlpossession):1-Number(c.gmlpossession);
    if(side!==Number(c.gmlhuman_team))return false;
    var map=p.gmlpmap,h=root.global&&root.global.rbCareerHS;
    if(!C.exists(map))return false;
    var expected=root.RBC27CareerSenior.positionId(pos);
    if(h&&h.stage==='game')return Number(C.get(map,'rb_career_hs'))===1 ||
      (Number(C.get(map,'position'))===expected&&C.get(map,'fname')===h.fname&&C.get(map,'lname')===h.lname);
    var me=C.qb();
    var first=C.exists(me)&&C.get(me,'fname'),last=C.exists(me)&&C.get(me,'lname');
    return Number(C.get(map,'position'))===expected&&(map===me||C.get(map,'rb_career')!=null||
      (typeof first==='string'&&first.length>0&&typeof last==='string'&&last.length>0&&
       C.get(map,'fname')===first&&C.get(map,'lname')===last));
  }
  // Manual movement only; collisions, catches, tackling and animations
  // still belong to the normal engine.
  RBC27.modifiers('control.manualMovement').add(OWNER,function(manual,ctx){
    var pos=position(),p=ctx.player,c=ctx.cont,D=root.RBDefense;
    if(!pos||!c||Number(c.gmlstate)!==2||Number(c.gmlkicking)!==0||!mine(p,c))return manual;
    if(pos==='WR'||pos==='TE')return true;
    return !!(isDefense(pos)&&D&&D.liveSnap&&D.selected===p);
  });
  // Career defenders use direct stick input for the whole snap. The
  // defense-touch owner disables pursuit steering and camera-relative
  // pointer scaling; the AI owner uses control.manualMovement per player.
  RBC27.modifiers('defense.directControl').add(OWNER,function(direct){
    return isDefense(position())?true:direct;
  });
  RBC27.modifiers('gameplay.simSpecialTeams').add(OWNER,function(sim){
    return position()?true:sim;
  });
  // An off-field possession must use native commentary from the start,
  // including replay-to-next-snap paths that bypass the commentary check.
  RBC27.modifiers('gameplay.simPossession').add(OWNER,function(sim,ctx){
    var pos=position(),cont=ctx.cont;
    if(!pos||!cont)return sim;
    var human=Number(cont.gmlhuman_team),side=Number(cont.gmlpossession),down=Number(cont.gmldown);
    if((human!==0&&human!==1)||(side!==0&&side!==1)||
       !((down>=1&&down<=4)||down===6)||Number(cont.gmlkicking)!==0)return sim;
    return isDefense(pos)?side===human:side!==human;
  });
  RBC27.modifiers('gameplay.simHandoff').add(OWNER,function(){
    if(!careerMatch())return;
    cpu=null;cpuBall=null;cpuStarted=false;padHeld=false;
  });
  RBC27.modifiers('control.localPlayer').add(OWNER,function(allowed,ctx){
    return position()?mine(ctx.player,ctx.cont):allowed;
  });
  RBC27.modifiers('control.receiver').add(OWNER,function(allowed,ctx){
    var pos=position();
    return pos==='WR'||pos==='TE'?mine(ctx.player,ctx.cont):allowed;
  });
  RBC27.modifiers('route.visible').add(OWNER,function(visible,ctx){
    var pos=position();
    if(pos==='WR'||pos==='TE')return mine(ctx.inst,RBC27.controller());
    if(isDefense(pos))return false;
    return visible;
  });
  RBC27.modifiers('defense.selectionPlayers').add(OWNER,function(players,ctx){
    if(!isDefense(position()))return players;
    return players.filter(function(p){return mine(p,ctx.cont);}).slice(0,1);
  });
  RBC27.modifiers('gameplay.phase').add(OWNER,function(enabled,ctx){
    var pos=position();if(!pos)return enabled;
    if(ctx.key==='defense')return !!isDefense(pos);
    if(ctx.key==='offense')return !isDefense(pos);
    if(ctx.key==='punt_return')return false;
    return enabled;
  });

  // CPU quarterback decisions use the existing defense AI in a private
  // offense context. Do not change the real controller's team ownership.
  var cpu=null,cpuBall=null,cpuStarted=false,padHeld=false;
  function receiverOffense(c){
    var pos=position();
    return (pos==='WR'||pos==='TE')&&c&&Number(c.gmlstate)===2&&
      Number(c.gmlpossession)===Number(c.gmlhuman_team)&&Number(c.gmlkicking)===0&&
      ((Number(c.gmldown)>=1&&Number(c.gmldown)<=4)||Number(c.gmldown)===6)&&!c.rbLivePunt;
  }
  function receiverPreference(read,cont){
    if(!receiverOffense(cont)||!read||read.dangerous||!mine(read.player,cont))return 0;
    var h=root.global&&root.global.rbCareerHS;
    var life=h&&h.stage==='game'?h:C.state();
    var stars=Number(life&&(life.ability||life.stars))||3;
    // A meaningful advantage even as a freshman; a five-star gets a
    // larger edge, not a guaranteed throw. Never change pass eligibility.
    return 10+6*(Math.max(1,Math.min(5,stars))-1);
  }
  RBC27.modifiers('ball.input').add(OWNER,function(handled,ctx){
    var c=RBC27.controller(),b=ctx.ball,D=root.RBDefense;
    if(!receiverOffense(c)||!b||!D){cpu=null;cpuBall=null;cpuStarted=false;padHeld=false;return handled;}
    if(b!==cpuBall){
      cpuBall=b;cpuStarted=false;cpu=Object.create(D);
      cpu.playing=function(cont){return receiverOffense(cont);};
      cpu.controller=c;cpu.liveSnap=true;
      // This private CPU QB belongs only to WR/TE careers. Bias the read
      // ranking after the ordinary open/contested and lane safety filters.
      cpu.passReadScore=function(read,cont){
        var score=D.passReadScore.call(this,read,cont);
        return score+receiverPreference(read,cont);
      };
    }
    var state=Number(b.gmlstate);
    if(b.gmlis_dead)return handled;
    if(!cpuStarted&&[0,1,18].includes(state)){
      // A fresh press is the only way to snap. Never auto-start because a
      // roster instance is missing or because a previous touch is held.
      var pressed=!!root.mouse_check_button_pressed(1),x=root.device_mouse_x_to_gui(0),y=root.device_mouse_y_to_gui(0);
      if(root.global.gmlgamepad){
        var pad=root.GetWithArray(root.global.gmlgp)[0],held=!!(pad&&Number(pad.gmlaxisl_force)>.2);
        pressed=held&&!padHeld;padHeld=held;x=240;y=135;
      }
      if(pressed&&y>=0&&y<230&&x>=0&&x<=480&&!root.gml_Script_s_is_paused_or_just_unpaused(b,ctx.other)){
        cpu.startOffense(b,c);cpuStarted=true;c.gmltap_msg='';
      }else c.gmltap_msg='TOUCH TO SNAP';
      return true;
    }
    if(cpuStarted&&state===19&&root.g_pBuiltIn.get_current_time()-cpu.runStart>1300){
      var backs=root.GetWithArray(root.YYASSET_REF(0x6c))||[];
      for(var i=0;i<backs.length;i++)if(backs[i]&&Number(backs[i].gmlposition)===2){
        root.gml_Script_s_receive_ball(backs[i],c);break;
      }
    }
    if(cpuStarted&&state===2){
      root.gml_Script_s_update_ball_offset(b,ctx.other);
      var oldSerial=cpu.passSerial;
      cpu.updatePassAI(b,c,root.g_pBuiltIn.get_current_time());
      if(cpu.passSerial!==oldSerial&&cpu.passTarget&&mine(cpu.passTarget,c)){
        var map=cpu.passTarget.gmlpmap;
        C.set(map,'stat_career_targets',(Number(C.get(map,'stat_career_targets'))||0)+1);
      }
      return true;
    }
    return handled;
  });
  RBC27.modifiers('control.cpuReceiverOffense').add(OWNER,function(result,ctx){
    if(!cpuStarted||!cpu||!receiverOffense(ctx.cont)||mine(ctx.player,ctx.cont))return result;
    var p=ctx.player,b=ctx.ball;
    if(!p||!p.gmloffense||!b)return result;
    if(cpu.playType==='pass'&&Number(p.gmlposition)===1)cpu.steerRolloutQB(p,ctx.cont,b);
    if(Number(b.gmlstate)===3)cpu.steerReceiver(p);
    if(Number(b.gmlstate)===5&&b.gmlholder==p.id)cpu.steerCarrier(p,ctx.cont,b);
    return result;
  });
  function canAudible(){var pos=position();return !pos||pos==='QB';}
  RBC27.modifiers('control.audible').add(OWNER,function(allowed){
    return allowed&&canAudible();
  });
  RBC27.modifiers('control.defenseCalls').add(OWNER,function(allowed){
    return allowed&&!isDefense(position());
  });
  // Block both button creation and activation (including controller input).
  RBC27.hook('s_check_skip_time_button',OWNER,function(native){
    return function(){if(careerMatch())return;return native.apply(this,arguments);};
  });
  RBC27.hook('btn_skip_time',OWNER,function(native){
    return function(){if(careerMatch())return;return native.apply(this,arguments);};
  });
  // The Change Play button is a compiled object with cached event pointers.
  // Suppress drawing and destroy it on step, only for non-QB careers.
  var events={StepNormalEvent:'Step_0',DrawGUI:'Draw_64',DrawGUIEnd:'Draw_75'};
  Object.keys(events).forEach(function(event){
    var key='gml_Object_obj_btn_audible_'+events[event],native=root[key];
    if(typeof native!=='function')return;
    var wrapped=function(inst){
      if(!canAudible()){
        if(event==='StepNormalEvent')root.instance_destroy(inst);
        return;
      }
      return native.apply(this,arguments);
    };
    root[key]=wrapped;
    var objects=root.JSON_game&&root.JSON_game.GMObjects;
    if(Array.isArray(objects))objects.forEach(function(obj){
      if(obj&&obj.pName==='obj_btn_audible')obj[event]=wrapped;
    });
  });
  // Native QB interception/sack simulation must target the real passer,
  // not the player's profile map when the career belongs to a receiver or
  // defender. Native sim pass/TD still credits the receiving roster maps.
  ['s_sim_stat_interception','s_sim_stat_sack','s_sim_stat_pass','s_sim_stat_touchdown'].forEach(function(script){
    RBC27.hook(script,OWNER,function(native){
      return function(){
        var pos=position(),m=C.master();
        if(!pos&&C.active()){var s=C.state(m);pos=s&&s.position;}
        if(!pos||pos==='QB'||!m||RBC27.online())return native.apply(this,arguments);
        var self=this,args=arguments,mode=m.gmlqb_mode;
        try{
          if(script==='s_sim_stat_pass'||script==='s_sim_stat_touchdown')m.gmlqb_mode=0;
          return C.withNativeQB(function(){return native.apply(self,args);});
        }finally{m.gmlqb_mode=mode;}
      };
    });
  });
  var saved = null;
  function syncDefense() {
    var d = root.RBDefense;
    if (!d) return;
    var on = careerMatch();
    if (on && saved === null) { saved = d.enabled; d.enabled = true; }
    else if (!on && saved !== null) { d.enabled = saved; saved = null; }
  }
  setInterval(function () { try { syncDefense(); } catch (_) {} }, 100);

  RBC27.modifiers('pass.released').add('career', function (result, ctx) {
    try {
      if (!C.active() || C.room() !== ROOM_MATCH || position()!=='QB') return;
      var c = RBC27.controller(), b = ctx.ball;
      if (!c || Number(c.gmlpossession) !== Number(c.gmlhuman_team)) return;
      var s = C.state();
      if (!s || !b || Number(b.gmlstate) !== 3 || !Number.isFinite(Number(b.gmldirec))) return;
      if (Math.random() < L.misthrowChance(s, C.knobs()))
        b.gmldirec = Number(b.gmldirec) + (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random() * 1.6);
    } catch (_) {}
  });

  RBC27.matchEnd.listen(OWNER, {
    after: function () {
      try {
        var m = C.master();
        if (!m || !C.active()) return;
        var s = C.state(m), p = C.qb(m);
        if (!s || !p) return;
        var benched = false;
        try { benched = !!root.gml_Script_s_qb_mode_benched_status(m, m); } catch (_) {}
        var cond = Number(C.get(p, 'condition'));
        if (benched || !(cond >= 0)) return;
        if (Math.random() < L.injuryChance(s, C.knobs(), cond)) {
          var weeks = 1 + Math.floor(Math.random() * (s.hurt > 0 ? 3 : 2));
          C.set(p, 'condition', -weeks);
          C.set(p, 'injury_week', Number(m.gmlweek));
          s.hurt = 0;
          C.save(s, m);
          var W = root.RBC27CareerWeek, E = root.RBC27CareerEvents;
          if (W && E) W.news(m, E.line('injured', W.vars(m, s)) + ' (' + weeks + (weeks === 1 ? ' week)' : ' weeks)'));
        }
      } catch (e) { C.warn('injury', e); }
    }
  });

  // Resolve the career roster map for the existing native player nameplate.
  // The player need not be spawned on the field (e.g. a simulated drive).
  function statMap(c,pos){
    var h=root.global&&root.global.rbCareerHS;
    var list=c&&c.gmlteam_roster&&c.gmlteam_roster[Number(c.gmlhuman_team)];
    if(list!=null&&root.ds_exists(list,2)){
      var expected=root.RBC27CareerSenior.positionId(pos);
      for(var i=0;i<root.ds_list_size(list);i++){
        var p=root.ds_list_find_value(list,i);
        if(!C.exists(p)||Number(C.get(p,'position'))!==expected)continue;
        if(h&&h.stage==='game'){
          if(Number(C.get(p,'rb_career_hs'))===1||(C.get(p,'fname')===h.fname&&C.get(p,'lname')===h.lname))return p;
        }else if(C.get(p,'rb_career')!=null)return p;
      }
    }
    if(h&&h.stage==='game')return null;
    var p=C.qb();
    return C.exists(p)&&Number(C.get(p,'position'))===root.RBC27CareerSenior.positionId(pos)?p:null;
  }
  function drawCareerStats(c,other){
    var pos=position();
    if(!pos)return false;
    var map=statMap(c,pos);
    if(C.exists(map)&&typeof root.rb_hud_draw_player==='function'){
      // The original renderer derives the team outline from gmloffense.
      // A roster-backed view keeps it on your team even during CPU drives.
      root.rb_hud_draw_player(c,other,{gmlpmap:map,
        gmloffense:Number(c.gmlpossession)===Number(c.gmlhuman_team)},false);
    }
    return true;
  }
  // Advanced counters are game-local and belong only to the career map.
  function addStat(map,key,amount){
    C.set(map,'stat_career_'+key,(Number(C.get(map,'stat_career_'+key))||0)+amount);
  }
  RBC27.modifiers('catch.breakup').add(OWNER,function(_,ctx){
    if(isDefense(position())&&mine(ctx.player,ctx.cont))addStat(ctx.player.gmlpmap,'pbu',1);
  });
  RBC27.modifiers('play.resolved').add(OWNER,function(_,ctx){
    var pos=position(),c=ctx.cont,b=ctx.ball,h=ctx.holder;
    if(!pos||!c||!b||!h||!h.gmloffense||![4,6].includes(ctx.state)||
      Number(c.gmlkicking)!==0||Number(c.gmldown)>4||b.rbCareerResolved===c.gmlplay_start)return;
    b.rbCareerResolved=c.gmlplay_start;
    if((pos==='WR'||pos==='TE')&&mine(h,c)&&!c.gmlrunning_play){
      var end=Number(b.gmlxdead),start=Number(b.gmlxreceived),dir=Number(c.gmldrivedir);
      if(Number.isFinite(end)&&Number.isFinite(start)&&(dir===1||dir===-1))
        addStat(h.gmlpmap,'yac',Math.max(0,Math.round((Math.max(300,Math.min(2300,end))-start)*dir/20)));
    }
    if(isDefense(pos)&&ctx.state===6&&Number(c.gmlpossession)!==Number(c.gmlhuman_team)){
      var d=root.RBDefense&&root.RBDefense.selected,plan=c.rbDefenseAssignments;
      if(d&&mine(d,c)&&plan&&plan.bySlot&&plan.bySlot[Number(d.gmlinum)]===h)
        addStat(d.gmlpmap,'td_allowed',1);
    }
  });
  RBC27.hook('s_reset_match_stats',OWNER,function(native){
    return function(){
      var result=native.apply(this,arguments),m=C.master();
      if(C.active()&&m){
        var p=C.player(m);
        if(C.exists(p))['targets','pbu','yac','td_allowed'].forEach(function(k){C.set(p,'stat_career_'+k,0);});
      }
      return result;
    };
  });
  // Use the original nameplate renderer, appending the PBU stat only when
  // the displayed roster map is the career defender.
  var D=root.RBDefense,format=D&&D.formatHudStats;
  if(typeof format==='function')D.formatHudStats=function(map){
    var label=format.apply(this,arguments),pos=position(),c=RBC27.controller();
    if(isDefense(pos)&&map===statMap(c,pos)){
      if(pos==='LB'&&!/SACK/.test(label))label+=' '+(Number(C.get(map,'stat_sacks'))||0)+' SACKS';
      label+=' '+(Number(C.get(map,'stat_career_pbu'))||0)+' PBU';
    }
    return label;
  };
  // The coach makes choices; no popup is created. Native action paths
  // still perform the punt, field goal or conversion.
  RBC27.modifiers('message.choiceHandled').add(OWNER,function(handled,ctx){
    if(handled||!careerMatch())return handled;
    var c=RBC27.controller();if(!c)return;
    var l=ctx.left,r=ctx.right;
    // Engine callback IDs are top-level const declarations, not window props.
    var callbacks={
      kgml_Script_btn_response_kick_no:typeof kgml_Script_btn_response_kick_no==='undefined'?100999:kgml_Script_btn_response_kick_no,
      kgml_Script_btn_response_punt_yes:typeof kgml_Script_btn_response_punt_yes==='undefined'?101001:kgml_Script_btn_response_punt_yes,
      kgml_Script_btn_response_fg_yes:typeof kgml_Script_btn_response_fg_yes==='undefined'?101003:kgml_Script_btn_response_fg_yes,
      kgml_Script_btn_response_1pt:typeof kgml_Script_btn_response_1pt==='undefined'?101005:kgml_Script_btn_response_1pt,
      kgml_Script_btn_response_2pt:typeof kgml_Script_btn_response_2pt==='undefined'?101007:kgml_Script_btn_response_2pt
    };
    function matches(v,key){return v===callbacks[key];}
    if(matches(l,'kgml_Script_btn_response_kick_no')&&
       (matches(r,'kgml_Script_btn_response_punt_yes')||matches(r,'kgml_Script_btn_response_fg_yes'))){
      var stage=c.gmlcomm_stage;
      root.gml_Script_s_go_for_it_or_not(c,ctx.other);
      var choice=Number(c.gmlcomm_stage);c.gmlcomm_stage=stage;
      if(choice===5)root.gml_Script_s_action_result(c,ctx.other,5);
      else if(choice===6)root.gml_Script_s_set_up_fieldgoal(c,ctx.other,1);
      return true;
    }
    if(matches(l,'kgml_Script_btn_response_1pt')&&matches(r,'kgml_Script_btn_response_2pt')){
      c.gmlcomm_stage=10;c.gmlstate=1;c.gmlcomm_proceed=true;
      if(D){D.waitingForSelection=false;D.liveSnap=false;}
      return true;
    }
    if(matches(l,'kgml_Script_btn_response_fg_yes')&&matches(r,'kgml_Script_btn_response_2pt')){
      // In college overtime take the offensive possession, rather than
      // asking the player whether to kick immediately.
      return true;
    }
  });
  var nativeIndicator=root.rb_draw_scoreboard_player_indicator;
  if(typeof nativeIndicator==='function')root.rb_draw_scoreboard_player_indicator=function(c,other){
    if(drawCareerStats(c,other))return;
    return nativeIndicator.apply(this,arguments);
  };
  // Original RB scorebug has a separate legacy ball-holder label. Preserve
  // its score/time/downs but suppress only that name while rendering the
  // same original RBC27 nameplate used by all other scorebug styles.
  RBC27.hook('s_draw_scoreboard',OWNER,function(native){
    return function(c,other){
      var career=careerMatch();
      if(!career && !RBC27.modifiers('scoreboard.playerIndicator').apply(false,{cont:c}))
        return native.apply(this,arguments);
      var changed=[],balls=root.global&&root.global.gmlmaster_ball;
      if(balls!=null){
        var all=root.GetWithArray(balls)||[];
        Object.keys(all).forEach(function(k){
          var b=all[k],ref=b&&b.gmlholder;
          if(ref==null||Number(ref)<=0)return;
          var holders=root.GetWithArray(ref)||[];
          Object.keys(holders).forEach(function(id){
            var p=holders[id];
            if(p&&p.gmlpos_name){changed.push([p,p.gmlpos_name]);p.gmlpos_name='';}
          });
        });
      }
      var result;
      try{result=native.apply(this,arguments);}
      finally{changed.forEach(function(pair){pair[0].gmlpos_name=pair[1];});}
      if(career)drawCareerStats(c,other);
      else root.rb_draw_scoreboard_player_indicator(c,other);
      return result;
    };
  });
  root.RBC27CareerMatchday = {owner: OWNER, careerMatch: careerMatch, position:position,mine:mine,receiverPreference:receiverPreference,statMap:statMap,defenseSimmed: function () { return saved !== null && !isDefense(position()); }};
})(typeof window !== 'undefined' ? window : globalThis);
