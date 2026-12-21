/*
 * RBC27 career start: create your QB -> high school season -> commit ->
 * freshman year.
 *
 * The New Career screen asks for your name, face, setup, high school and
 * difficulty, and STARTING high school from the shared high-school picker.
 * Continue opens the HIGH SCHOOL page (career-recruit.js): your
 * senior season, a week at a time, with the recruiting board, official visits
 * and Signing Day (rules: career-senior.js). PLAY starts that week's game
 * straight at kickoff with the real high-school exhibition teams, uniforms,
 * generated rosters and fields, no team or uniform screens, and
 * you are the QB (the engine's QB mode, on for the match room only; defense
 * is simmed like every career game). Your stat line is graded with the native
 * QB game rating (the Performance screen's GAME RATING) plus 2 for a win, 1
 * for a tie; the season grade (later games count more) makes you a 1-5 star
 * prospect (thresholds crStar5..crStar2) and sets your starting skills.
 * Committing returns to the New Career screen with that school as the
 * starting team and presses Continue for you, so the native setup
 * (s_set_up_qb_pmap and the college roster) builds the career.
 * The season happens before the career save exists, so it is kept in
 * localStorage (RBC27Career.hsKeep) and picked up again on the New Career
 * screen after a reload. Stage lives in global.rbCareerHS:
 * senior (the page) <-> game -> graded -> senior ... -> commit.
 * Without career-recruit.js: one game, then the plain offers screen.
 *
 * Owns (RBC27.hook): btn_click_Details_Continue (others hold a dynasty start
 * through the 'setup.holdContinue' modifier, and act once a new dynasty's
 * school is set through 'setup.started' ({master})), s_set_up_qb_pmap,
 * s_college_details_starting_btn_action, s_get_college_details_starting_label_text
 * ('setup.startingLabel' and 'setup.startingPick' ({inst}: truthy = taken)
 * let another new-game flow own the STARTING column).
 * Adds to 'message.text' (menus/messages.js): the career welcome message.
 * Also wraps the hand-written exhibition helpers in RetroBowl.js (not
 * gml scripts, so not in the hook registry): rb_college_exh_begin (any
 * exhibition from a career save plays without qb_mode: QB mode reads your QB
 * from the career roster, which the exhibition swaps for a scratch one; the
 * exit restores the snapshot, qb_mode included), rb_college_exh_rosters
 * (your name and face on the high school QB) and rb_college_exh_postmatch
 * (read the stat line before the exhibition wipes the match rosters).
 */
(function (root) {
  'use strict';
  if (!root || !root.RBC27 || !root.RBC27Career || root.RBC27CareerStart) return;
  var RBC27 = root.RBC27, C = root.RBC27Career, OWNER = 'career/career-start';
  var ROOM_MATCH = 17, ROOM_DETAILS = 2;
  // Legacy unfinished careers retain their original fictional schedule.
  var HS_NAMES = ['Lincoln HS', 'Central HS'];
  var selection = null;
  var POSITIONS=['QB','WR','TE','LB','DB','S'];
  var setup={file:null,position:0,stars:3};
  function currentSetup(){
    var file=root.global&&root.global.gmlg_savename1;
    if(setup.file!==file)setup={file:file,position:0,stars:3};
    return setup;
  }
  function initialGrade(stars){
    var k=C.knobs();
    return [0,k.crStar2/2,(k.crStar2+k.crStar3)/2,k.crHsPrior,(k.crStar4+k.crStar5)/2,k.crStar5+1][stars]||k.crHsPrior;
  }
  function setupLabels(inst,other,col){
    var cfg=currentSetup(), pos=POSITIONS[cfg.position];
    col.gmltitle='SETUP';col.gmltext=pos;
    var top=root.yyInst(inst,other,col.gmlbtn_label), bottom=root.yyInst(inst,other,col.gmlbtn_inst);
    // Replace the passive native label with the same real button object as
    // the rating control. It then receives the engine's usual mouse, touch,
    // keyboard and controller button handling.
    if(top && bottom && !col.rbSetupPositionButton){
      var id=root.instance_create_layer(top.x,top.y,top.layer,root.YYASSET_REF(0x14));
      var btn=root.yyInst(inst,other,id);
      if(btn){
        btn.image_xscale=bottom.image_xscale;btn.image_yscale=bottom.image_yscale;
        btn.gmlcol=bottom.gmlcol;btn.gmlactive=true;btn.visible=true;
        btn.gmlcolour=bottom.gmlcolour;btn.gmlbg_colour=bottom.gmlbg_colour;
        top.visible=false;top.gmlaction_tap=-4;
        col.rbSetupPositionButton=btn;
      }
    }
    var positionButton=col.rbSetupPositionButton;
    if(positionButton){
      positionButton.gmltext=col.gmltext;
      positionButton.gmlonClickAction=function(self,other){
        cfg.position=(cfg.position+1)%POSITIONS.length;setupLabels(self,other,col);
      };
    }
    if(bottom){
      bottom.gmltext=cfg.stars+' STAR';
      bottom.gmlonClickAction=function(self,other){cfg.stars=cfg.stars%5+1;setupLabels(self,other,col);};
    }
  }
  RBC27.hook('s_college_details_bottom_panel_init',OWNER,function(native){
    return function(inst,other){
      var result=native.apply(this,arguments);
      RBC27.modifiers('setup.panel').apply(null,inst);
      if(newCareer() && !hsStage('commit') && inst.gml_col){
        var col=root.yyInst(inst,other,inst.gml_col[0]);
        if(col)setupLabels(inst,other,col);
      }
      return result;
    };
  });
  function chosen() { return selection && selection.file === root.global.gmlg_savename1 ? selection : null; }
  function startingName() { var h=hs(), pick=chosen(); return h&&h.school ? h.school.name : pick ? pick.school.name : 'Select School'; }
  // The senior season's opponents, week 1 first (career-recruit.js PLAY WK n).
  // Short names: the HIGH SCHOOL page's schedule strip fits about 8 letters.
  var HS_RIVALS = ['Central HS', 'Weston HS', 'Lakeview HS', 'St. Paul', 'Valley HS', 'Eastside HS', 'Jackson HS', 'Oak Ridge HS'];

  function hs() { return !C.onlineBusy() && root.global && root.global.rbCareerHS || null; }
  function hsStage(name) { var h = hs(); return !!(h && h.stage === name); }
  // Friday night football: only the senior-season exhibition scratch match,
  // including legacy careers. Never change the player's exhibition preference.
  RBC27.modifiers('lighting.nightRequired').add(OWNER, function (required) {
    return required || !!(root.global && root.global.rbCollegeExhibition &&
      (hsStage('game') || hsStage('graded')));
  });
  function list(asset) { try { return root.GetWithArray(root.YYASSET_REF(asset)) || []; } catch (_) { return []; } }

  // ---- Stars and offers (plain rules) ------------------------------------
  function stars(grade, k) {
    return grade >= k.crStar5 ? 5 : grade >= k.crStar4 ? 4 : grade >= k.crStar3 ? 3 : grade >= k.crStar2 ? 2 : 1;
  }
  function letterGrade(g) {
    return g >= 15 ? 'A+' : g >= 13 ? 'A' : g >= 11.5 ? 'A-' : g >= 10 ? 'B+' : g >= 8 ? 'B' : g >= 6.5 ? 'B-' :
      g >= 5 ? 'C+' : g >= 3.5 ? 'C' : g >= 2 ? 'C-' : 'D';
  }
  // Chance a school offers, by how far its size (0-5 stars, career-offers.js
  // programStars) sits above the prospect's stars.
  function offerChance(gap) { return gap > 0.75 ? 0 : gap > 0 ? 0.25 : gap > -1.5 ? 0.6 : 0.15; }
  function schools(m) {
    var stars = root.RBC27CareerOffers.programStars(m);
    return Object.keys(stars).map(function (uid) { return {uid: Number(uid), s: stars[uid]}; });
  }
  function makeOffers(m, top) {
    var all = schools(m), rows = all.filter(function (r) { return Math.random() < offerChance(r.s - top); });
    rows.sort(function (a, b) { return b.s - a.s; });
    var offers = rows.slice(0, 3 + 2 * top).map(function (r) { return r.uid; });
    if (!offers.length && all.length) {
      // Nobody bit: the weakest program in the country takes a walk-on.
      all.sort(function (a, b) { return a.s - b.s; });
      offers = [all[0].uid];
    }
    return offers;
  }

  // ---- High school game ----------------------------------------------------
  // h = the senior year's record when playing a later week (keeps name and
  // the open recruiting board); a fresh one for the opener.
  // High school uses native exhibition drive direction instead of the
  // dynasty key. Temporarily mirror the career's normal option for the
  // scratch game, and restore the separate exhibition preference afterward.
  var savedExhDirection=null;
  function applyCareerDirection(m){
    var map=m.gmlmap_options;
    if(!savedExhDirection)savedExhDirection={map:map,value:C.get(map,'exh_op_drivedir')};
    var dir=Number(C.get(map,'op_drivedir'));
    C.set(map,'exh_op_drivedir',[-1,0,1].includes(dir)?dir:1);
  }
  function restoreCareerDirection(){
    if(!savedExhDirection)return;
    C.set(savedExhDirection.map,'exh_op_drivedir',savedExhDirection.value);
    savedExhDirection=null;
  }
  function startHighSchool(m, h) {
    if (C.onlineBusy()) return false;
    h = h || {stage: 'game', fname: String(m.gmlfname || ''), lname: String(m.gmllname || ''), week: 1};
    h.stage = 'game'; h.over = false;
    root.global.rbCareerHS = h;
    if(root.RBC27Difficulty&&h.difficulty!=null)root.RBC27Difficulty.set(h.difficulty);
    root.rb_college_exh_begin(m, m);
    if (!root.global.rbCollegeExhibition || !root.global.gmlexh_fix) {
      if (h.school || h.week > 1) h.stage = 'senior'; else root.global.rbCareerHS = null;
      return false;
    }
    if (h.school) {
      var opponent = h.schedule && h.schedule[(h.week || 1) - 1];
      var home=!!(opponent&&opponent.homeGame);
      // Exhibition indexes: 0 = away, 1 = home. Select the actual human
      // team, not just the stadium or uniform.
      m.gmlplayerteamindex=home?1:0;
      if (!opponent || !root.RBC27HighSchools || !root.RBC27HighSchools.startCareerMatch(home?[opponent,h.school]:[h.school,opponent])) {
        root.rb_college_exh_exit(m, m); h.stage = 'senior'; return false;
      }
      h.kicked = false;
      return true;
    }
    // Legacy pre-update careers only: two low-rated schools stand in for high schools.
    var pool = [];
    for (var i = 0; i < root.ds_list_size(m.gmlteamlist); i++) {
      var t = root.ds_list_find_value(m.gmlteamlist, i), uid = Number(C.get(t, 'uid'));
      if (uid >= 32) pool.push({t: t, uid: uid, r: (Number(C.get(t, 'offense')) || 0) + (Number(C.get(t, 'defense')) || 0)});
    }
    pool.sort(function (a, b) { return a.r - b.r; });
    var low = pool.slice(0, Math.max(2, Math.floor(pool.length / 4)));
    var a = low.splice(Math.floor(Math.random() * low.length), 1)[0], b = low[Math.floor(Math.random() * low.length)];
    C.set(a.t, 'name', HS_NAMES[0]); C.set(b.t, 'name', HS_RIVALS[(Math.max(1, h.week || 1) - 1) % HS_RIVALS.length]);
    C.set(root.global.gmlexh_fix, 'away_team', a.uid);
    C.set(root.global.gmlexh_fix, 'home_team', b.uid);
    // Straight to kickoff: the uniform room opens (its Create picks each
    // side's kit; skipping it left both teams in plain black and white) and
    // kickoff() presses its PLAY at once.
    h.kicked = false;
    return true;
  }
  var ROOM_UNIFORMS = 47;
  function kickoff() {
    var h = hs(), m = C.master();
    if (!h || !m || h.stage !== 'game' || h.kicked || C.room() !== ROOM_UNIFORMS) return;
    h.kicked = true;
    try {
      if(h.school){var fixture=h.schedule&&h.schedule[(h.week||1)-1];m.gmlplayerteamindex=fixture&&fixture.homeGame?1:0;}
      applyCareerDirection(m);
      root.gml_Script_s_set_up_uniforms_exhibition(m, m);
      root.gml_Script_btn_click_Exhibition_Play(m, m);
    } catch (e) { restoreCareerDirection(); C.warn('hs kickoff', e); }
  }
  // In the match you are the QB, like every career game: the engine's QB mode
  // is on for the high school match room only (the exhibition clears it, and
  // its post-match screens are not QB-mode screens), off again at full time.
  function hsQbMode() {
    var h = hs(), m = C.master();
    if (!h || !m) return;
    var want = (h.stage === "game" && C.room() === ROOM_MATCH && !h.over) ? 1 : 0;
    if (h.stage === 'game' && Number(m.gmlqb_mode) !== want) m.gmlqb_mode = want;
  }
  RBC27.matchEnd.listen(OWNER, {before: function () {
    var h = hs(), m = C.master();
    if (h && h.stage === 'game' && m) { h.over = true; m.gmlqb_mode = 0; }
  }});

  var nativeBegin = root.rb_college_exh_begin;
  if (typeof nativeBegin === 'function') root.rb_college_exh_begin = function (inst, other) {
    var career = C.inCareerSave();
    var r = nativeBegin.apply(this, arguments);
    try {
      var m = C.master();
      if (career && m && root.global.rbCollegeExhibition) m.gmlqb_mode = 0;
    } catch (e) { C.warn('exhibition', e); }
    return r;
  };
  var nativeRosters = root.rb_college_exh_rosters;
  if (typeof nativeRosters === 'function') root.rb_college_exh_rosters = function () {
    var r = nativeRosters.apply(this, arguments);
    try {
      var h = hs(), m = C.master();
      var l = m&&Number(m.gmlplayerteamindex)===1?root.global.gmlexh_roster_p1:root.global.gmlexh_roster_p0;
      if (h && h.stage === 'game' && m && l >= 0) {
        var wanted=root.RBC27CareerSenior.positionId(h.position||'QB'),p=null,fallback=null;
        for(var i=0;i<root.ds_list_size(l);i++){
          var candidate=root.ds_list_find_value(l,i),role=Number(C.get(candidate,'position'));
          if(role===wanted){p=candidate;break;}
          if(wanted===9&&role===8&&fallback===null)fallback=candidate;
        }
        if(p===null&&fallback!==null){p=fallback;C.set(p,'position',9);C.set(p,'rb_depth_pos','S');}
        if(p===null){C.warn('hs roster position missing',h.position);return r;}
        C.set(p, 'fname', h.fname); C.set(p, 'lname', h.lname);
        C.set(p,'rb_career_hs',1);['targets','pbu','yac','td_allowed'].forEach(function(k){C.set(p,'stat_career_'+k,0);});
        var ability=Number(h.ability)||Number(h.stars)||3;
        ['skill','speed','strength','stamina'].forEach(function(k){C.set(p,k,k==='speed'?5+Math.max(1,Math.min(5,Math.round(ability))):Math.max(1,Math.min(10,Math.round(ability*2))));});
        C.set(p, 'skin', m.gmlmy_skin); C.set(p, 'face_x', m.gmlmyface_x); C.set(p, 'face_y', m.gmlmyface_y);
      }
    } catch (e) { C.warn('hs roster', e); }
    return r;
  };
  var nativePost = root.rb_college_exh_postmatch;
  if (typeof nativePost === 'function') root.rb_college_exh_postmatch = function () {
    try { if (hsStage('game')) grade(); } catch (e) { C.warn('hs grade', e); }
    return nativePost.apply(this, arguments);
  };

  function grade() {
    var h = hs(), m = C.master(), c = list(0x69)[0];
    if (!c || !c.gmlteam_roster) return;
    var side=Number(c.gmlhuman_team)===1?1:0;
    var qb = null, roster = c.gmlteam_roster[side];
    for (var i = 0; roster >= 0 && i < root.ds_list_size(roster); i++) {
      var p = root.ds_list_find_value(roster, i);
      if (C.get(p,'rb_career_hs')===1 || (Number(C.get(p,'position'))===root.RBC27CareerSenior.positionId(h.position||'QB')&&C.get(p,'fname')===h.fname&&C.get(p,'lname')===h.lname)) { qb = p; break; }
    }
    var st = function (k) { return qb ? Math.round(Number(C.get(qb, k)) || 0) : 0; };
    var us = Number(c.gmlteam_score[side]) || 0, them = Number(c.gmlteam_score[1-side]) || 0;
    var rules=root.RBC27CareerSenior;
    h.stats=Object.assign(rules.statLine(h.position||'QB',st),{us:us,them:them});
    h.stats.g=rules.performance(h.stats);
    h.grade=h.stats.g+(us>them?2:us===them?1:0);
    // The recruiting board owns gradual development; do not overwrite its
    // stored rating with a single game's grade.
    if(!board())h.stars=stars(h.grade,C.knobs());
    h.stage = 'graded';
  }

  function intro(h) {
    var s = h.stats || {}, n = (h.offers || []).length;
    var line=(s.us>s.them?'Won ':s.us<s.them?'Lost ':'Tied ')+s.us+'-'+s.them+'. '+root.RBC27CareerSenior.lineText(s)+'.';
    var ev = root.RBC27CareerEvents, quip = ev ? ev.line('hsGrade' + h.stars, {name: h.fname + ' ' + h.lname}) : '';
    return 'Senior night: ' + line + '\n\nRecruiters graded you a ' + letterGrade(h.grade) + ' (' + h.stars + '-star prospect). ' +
      n + (n === 1 ? ' school has' : ' schools have') + ' offered you a scholarship.' + (quip ? '\n\n' + quip : '');
  }
  function showOffers() {
    var m = C.master(), h = hs();
    if (!m || !h) return;
    restoreCareerDirection();
    if (root.global.rbCollegeExhibition) root.rb_college_exh_exit(m, m);
    m = C.master();
    if (board()) {
      // A week you played: back to the page with its result.
      h.stage = 'senior';
      root.RBC27CareerRecruit.played(h);
      return;
    }
    if (root.RBC27CareerRecruit && seniorYear(m, h)) return;
    h.offers = makeOffers(m, h.stars);
    h.stage = 'offers';
    root.RBC27CareerOffers.open({
      title: 'Scholarship Offers', confirm: 'Commit to $teamname?', offers: h.offers, intro: intro(h),
      commit: function (uid) {
        h.commit = uid;
        if(!C.fullAllowed()){ stopDemoCommit(h); return; }
        h.stage = 'commit';
        root.room_goto(root.YYASSET_REF(0x03000000 + ROOM_DETAILS));
      }
    });
  }
  function board() { return !!(root.RBC27CareerRecruit && root.RBC27CareerRecruit.state()); }
  function schedule(h) {
    if (h && Array.isArray(h.schedule)) return h.schedule.map(function(t){return t.name;});
    // Do not extend a fictional senior season already saved under the old rules.
    return HS_RIVALS.slice(0,7);
  }
  // Continue on the New Career screen: the HIGH SCHOOL page, before any game.
  function openHighSchool(m) {
    if (C.onlineBusy()) return false;
    var pick = chosen();
    if (!pick || !root.RBC27CareerRecruit) return false;
    var h = {stage: 'senior', fname: String(m.gmlfname || ''), lname: String(m.gmllname || ''), week: 0, stars: currentSetup().stars, initialStars: currentSetup().stars, position: POSITIONS[currentSetup().position],
      school: pick.school, schedule: pick.schedule};
    root.global.rbCareerHS = h;
    if (seniorYear(m, h)) return true;
    root.global.rbCareerHS = null;
    return false;
  }
  // Back on the New Career screen after a reload: pick the season up again.
  var resumedFile = null;
  function resume() {
    // A hidden home screen can mean matchmaking, exhibition or Options,
    // not that the player selected Continue Career.
    var home = root.RBC27Home && root.RBC27Home.state;
    if (C.onlineBusy() || (home && (home.visible || home.away))) return;
    var m = C.master(), saved = C.hsSaved();
    if (!saved || !saved.h || !saved.st || !m || C.room() !== ROOM_DETAILS || !C.active()) return;
    if (resumedFile === saved.file || (root.RBC27Home && root.RBC27Home.state.visible)) return;
    resumedFile = saved.file;
    var h = saved.h;
    if(h.stage!=='demo-news'&&h.stage!=='demo-end')h.stage = 'senior';
    root.global.rbCareerHS = h;
    if (h.fname) m.gmlfname = h.fname;
    if (h.lname) m.gmllname = h.lname;
    if (!seniorYear(m, h, saved.st)) root.global.rbCareerHS = null;
  }
  // Senior year (career-recruit.js): the rest of the high school season,
  // visits and Signing Day. The board starts empty and discovers schools
  // from the full college pool after each completed week.
  function seniorYear(m, h, st) {
    if (C.onlineBusy()) return false;
    var all=schools(m),year=Number(m.gmlyear)||1;
    var off=root.RBC27CareerOffseason;
    var board=all.map(function(r){
      var t=root.gml_Script_s_get_team_by_id(m,m,r.uid),since=Number(C.get(t,'rb_coach_since'));
      var level=root.RBC27Conferences.level(Number(C.get(t,'conference')),r.uid);
      return {uid:r.uid,name:String(C.get(t,'name')||'?').toUpperCase(),stars:r.s,level:level,
        state:String(C.get(t,'state')||'').trim().toUpperCase(),qb:off&&off.bestQb?off.bestQb(m,r.uid):2.5,
        tenure:since>0?Math.max(1,year-since+1):3};
    });
    if(!board.length)return false;
    // Old saves retain their current offers/visits; future weeks discover
    // more programs from the same complete college pool.
    if(st&&!Array.isArray(st.pool)){st.pool=board;st.homeState=h.school&&h.school.stateCode||'';}
    // Old seasons did not save venues. Keep completed away games and fill
    // in the remaining schedule once; the recruiting board persists it.
    if(Array.isArray(h.schedule)&&root.RBC27HighSchools&&h.schedule.some(function(t){return typeof t.homeGame!=='boolean';})){
      h.schedule=root.RBC27HighSchools.assignVenues(h.schedule,st?Number(st.week)||0:0);
    }
    var demoStage=h.stage==='demo-news'||h.stage==='demo-end'?h.stage:null;
    if(!demoStage)h.stage = 'senior';
    root.RBC27CareerRecruit.open({m: m, h: h, schools: board, st: st, demoStage:demoStage, prior: initialGrade(h.initialStars||h.stars||3), discover: true, homeState: h.school&&h.school.stateCode||'', schedule: schedule(h), commit: function (uid, info) {
      h.commit = uid; h.stars = info.stars; h.grade = info.grade; h.nil = info.nil; h.record = info.record;
      if(!C.fullAllowed()){
        // Demo ends before any college roster or college save is created.
        root.RBC27CareerRecruit.showDemo(uid,info);
        return;
      }
      h.stage = 'commit';
      h.pressed = false;
      // The recruiting overlay stays opaque until the college hub is ready.
      // If the details room is already underneath it, initialize in place.
      if(C.room()!==ROOM_DETAILS)root.room_goto(root.YYASSET_REF(0x03000000 + ROOM_DETAILS));
    }});
    return true;
  }
  function exitHighSchool(completed){
    var h=hs(), R=root.RBC27CareerRecruit;
    if(completed)C.hsKeep(null);
    else if(h&&R&&R.state())C.hsKeep(h,R.state());
    if(R)R.leave();
    root.global.rbCareerHS=null;
    resumedFile=null;
    if(completed)selection=null;
    if(root.RBC27Home){root.RBC27Home.tab('home');root.RBC27Home.open();}
  }
  // Online owns the native exhibition scratch space. Release any leftover
  // high-school UI and match before joining a lobby. The last persisted
  // recruiting board remains untouched, so an interrupted week can be replayed.
  function suspendForOnline() {
    if (RBC27.online()) return false;
    var g = root.global, h = g && g.rbCareerHS, R = root.RBC27CareerRecruit;
    var scratch = h && (h.stage === 'game' || h.stage === 'graded') && g.rbCollegeExhibition;
    if (g) g.rbCareerHS = null;
    resumedFile = null;
    if (R) R.leave();
    try {
      restoreCareerDirection();
      if (scratch) {
        var m = C.master();
        if (!m || typeof root.rb_college_exh_exit !== 'function') return false;
        root.rb_college_exh_exit(m, m);
      }
    } catch (e) { C.warn('suspend for online', e); return false; }
    return true;
  }
  function stopDemoCommit(h) {
    // Legacy offers or a stale pending commit must never initialize college.
    var R=root.RBC27CareerRecruit;
    if(h&&R&&R.state()&&typeof R.showDemo==='function'){
      R.showDemo(h.commit,{stars:h.stars,grade:h.grade,nil:h.nil,record:h.record});
    }else{
      exitHighSchool(true);
      if(root.RBC27Home)root.RBC27Home.toast('CAREER DEMO COMPLETE');
    }
  }
  function finishCommit() {
    var h = hs(), m = C.master();
    if(!h||!m)return false;
    if(!C.fullAllowed()){stopDemoCommit(h);return false;}
    var first = root.yyInst(m, m, 100025), last = root.yyInst(m, m, 100026), fave = root.yyInst(m, m, 100037);
    var sel = root.global.gmlg_m && root.yyInst(m, m, root.global.gmlg_m).gmlteam_selections;
    if (!first || !last || !sel) return false;
    first.gmltext = h.fname; last.gmltext = h.lname;
    if (fave) fave.gmlstate = false;
    sel.gmlstarting_team_id = h.commit;
    sel.gmlfavorite_team_id = h.commit; // no Favorite selector in Career
    root.gml_Script_btn_click_Details_Continue(m, m);
    return true;
  }
  // Year-1 rosters carry one QB, and native setup turns him into you, so
  // the QB room would be empty. A school at or above your level has an
  // incumbent you have to beat: an upperclassman about as good as the
  // program (career-battle.js decides the job each week). A school you're
  // too good for (a full star+ below you) hands you the job on day one.
  function incumbent(m, me, stars) {
    var list = m.gmlroster, year = Number(m.gmlyear) || 1;
    for (var i = 0; i < root.ds_list_size(list); i++) {
      var q = root.ds_list_find_value(list, i);
      if (q !== me && C.exists(q) && Number(C.get(q, 'position')) === 1) return;
    }
    var size = 2.5;
    try { size = Number(root.RBC27CareerOffers.programStars(m)[Number(m.gmlmyteam_id)]) || 2.5; } catch (_) {}
    if (size < (Number(stars) || 3) - C.knob('crStarterGap')) return;
    var p = root.gml_Script_s_create_player(m, m, 1, 20, 1, 8);
    if (!C.exists(p)) return;
    C.set(p, 'teamid', m.gmlmyteam_id);
    try { root.gml_Script_s_college_correct_new_player(m, m, p); } catch (_) {}
    var base = C.knob('crIncumbentBase') + Math.round(size * 0.8);
    ['skill', 'speed', 'strength', 'stamina'].forEach(function (k) {
      C.set(p, k, k==='speed'?5+Math.max(1,Math.min(5,Math.round(Number(h.ability)||h.stars))):Math.max(1, Math.min(9, base + Math.floor(Math.random() * 3) - 1)));
      if(k==='speed')C.set(p,'max_speed',10);
    });
    C.set(p, 'position', 1); C.set(p, 'age', 20); C.set(p, 'teamid', m.gmlmyteam_id);
    C.set(p, 'signed_year', year - 2); C.set(p, 'condition', 100);
    root.ds_list_add(list, p);
  }
  // Your grade sets where your skills start (native QB mode starts at 1s).
  function applyProspect(m) {
    var h = hs(), p = C.qb(m);
    if (!h || !p) return;
    var base = Math.round(Math.max(1,Math.min(5,Number(h.ability)||h.stars))*2);
    ['skill', 'speed', 'strength', 'stamina'].forEach(function (k) {
      C.set(p, k, Math.max(1, Math.min(9, base + Math.floor(Math.random() * 3) - 1)));
    });
    if((h.position||'QB')==='QB')incumbent(m,p,h.stars);
    var life = C.state(m);
    if (life) {
      life.stars = h.stars; life.ability=Number(h.ability)||h.stars;life.position=h.position||'QB';life.hsGrade = h.grade; life.school = Number(m.gmlmyteam_id);
      if (h.school) { life.highSchool = h.school.name; life.highSchoolId = h.school.uid; }
      life.clout = Math.min(100, life.clout + 6 * (h.stars - 1));
      // The collective's NIL pitch from senior year (career-recruit.js).
      if (h.nil > 0) life.deals.push({brand: String(C.get(m.gmlmyteam, 'name')).toUpperCase() + ' COLLECTIVE', pay: h.nil, weeks: 12, energy: 0});
      C.save(life, m);
    }
    var ev = root.RBC27CareerEvents;
    var news = h.fname + ' ' + h.lname + ', a ' + h.stars + '-star '+(h.position||'QB')+' from ' + (h.school ? h.school.name : HS_NAMES[0]) + ', has committed to ' + String(C.get(m.gmlmyteam, 'name')) + '.';
    root.gml_Script_s_add_news(m, m, news + (ev ? ' ' + ev.line('commitQuip' + Math.min(h.stars, 5), {}) : ''));
  }

  // Your QB: a freshman with four years of eligibility, not a drafted rookie.
  // The native contract counts down one per season (s_update_contracts) and
  // ends the QB career at 0, so it doubles as eligibility.
  function setupPositionPlayer(m,h){
    var pos=h.position, nativePos=root.RBC27CareerSenior.positionId(pos), roster=m.gmlroster,p=null;
    for(var i=0;i<root.ds_list_size(roster);i++){
      var candidate=root.ds_list_find_value(roster,i);
      if(Number(C.get(candidate,'position'))!==nativePos)continue;
      if(p===null)p=candidate;
      if(C.get(candidate,'rb_career')!=null){p=candidate;break;}
    }
    if(p===null){
      p=root.gml_Script_s_create_player(m,m,nativePos,18,1,10);
      if(!C.exists(p))return null;
      C.set(p,'position',nativePos);C.set(p,'rb_depth_pos',pos==='LB'?'OLB':pos);
      C.set(p,'teamid',m.gmlmyteam_id);
      root.ds_list_add(roster,p);
    }
    C.set(p,'fname',h.fname);C.set(p,'lname',h.lname);
    C.set(p,'age',18);C.set(p,'contract',C.knob('crEligibility'));C.set(p,'condition',100);C.set(p,'backup',false);
    C.set(p,'skin',m.gmlmy_skin);C.set(p,'face_x',m.gmlmyface_x);C.set(p,'face_y',m.gmlmyface_y);
    C.set(p,'xp',0);C.set(p,'xp_level',1);C.set(p,'attitude',50);
    ['skill','speed','strength','stamina'].forEach(function(k){
      C.set(p,k,k==='speed'?5+Math.max(1,Math.min(5,Math.round(Number(h.ability)||h.stars||3))):Math.max(1,Math.min(10,Math.round((Number(h.ability)||h.stars||3)*2))));
      C.set(p,'max_'+k,10);
    });
    C.set(p,'rb_career',JSON.stringify({position:pos,ability:Number(h.ability)||h.stars,stars:h.stars}));
    return p;
  }
  RBC27.hook('s_set_up_qb_pmap', OWNER, function (native) {
    return function () {
      var h=hs(),m=C.master();
      if(m&&m.gmlqb_mode&&h&&h.stage==='commit'&&h.position&&h.position!=='QB')return setupPositionPlayer(m,h);
      var r = native.apply(this, arguments);
      try {
        var m = C.master(), p = m && m.gmlco_mode ? C.qb(m) : null;
        if (p) { C.set(p, 'age', 18); C.set(p, 'contract', C.knob('crEligibility')); }
      } catch (e) { C.warn('qb pmap', e); }
      return r;
    };
  });

  // btn_click_Details_Continue runs s_set_up_qb_pmap, then builds the college
  // roster afresh further down, which drops your QB. Run it again on the
  // roster that stays.
  RBC27.hook('btn_click_Details_Continue', OWNER, function (native) {
    return function (inst, other) {
      if (C.onlineBusy()) return;
      var m = C.master();
      if(m&&C.collegeBlocked()){C.enforceCollegeGate();return;}
      if(m&&C.active()&&hs()){
        // Native Continue is never an alternate way past the high-school board.
        if(!hsStage('commit'))return;
        if(!C.fullAllowed()){stopDemoCommit(hs());return;}
      }
      if (m && C.active() && !hs()) {
        // New careers must select a real high school before continuing.
        if (!chosen()) { chooseHighSchool(inst); return; }
        try {
          m.gmlfname = String(root.yyInst(inst, other, 100025).gmltext || '') || root.gml_Script_s_get_random_first_name(m, m, true);
          m.gmllname = String(root.yyInst(inst, other, 100026).gmltext || '') || root.gml_Script_s_get_random_last_name(m, m);
          if (openHighSchool(m)) return;
        } catch (e) { C.warn('hs start', e); root.global.rbCareerHS = null; }
        return; // never fall through to a native college start before commitment
      }
      // A dynasty (not a career) can be held here by another rule, e.g. Coach
      // Development's starter pick; that rule calls resume() to go on.
      if (m && !C.active()) {
        var self = this, args = arguments;
        if (RBC27.modifiers('setup.holdContinue').apply(false,
            {master: m, resume: function () { var r0 = native.apply(self, args); started(); return r0; }}) === true) return;
      }
      // After a reload the season is picked up on a freshly booted New Career
      // screen whose roster has no QB yet; native QB mode would then post its
      // signing news for a missing player and stop. Run native without QB
      // mode in that case (the commit news below replaces its line).
      var signing = m && C.active() && hsStage('commit') && C.fullAllowed();
      // The native QB-only initializer assumes the selected player is a
      // quarterback. For other roles, build the ordinary college roster
      // first; attach the career player to that final roster below.
      var nonQb = signing && (hs().position || 'QB') !== 'QB';
      var noQb = signing && (nonQb || !C.qb(m));
      // Native non-QB news is a string in newslist; QB news is a map in list_news_dyn.
      var newsList=signing?(noQb?m.gmlnewslist:m.gmllist_news_dyn):-1;
      var news=signing&&root.ds_exists(newsList,2)?root.ds_list_size(newsList):0;
      if(signing&&root.RBC27Difficulty&&hs().difficulty!=null)root.RBC27Difficulty.set(hs().difficulty);
      if (noQb) m.gmlqb_mode = 0;
      var r;
      try { r = native.apply(this, arguments); }
      finally {
        if (noQb) {
          m.gmlqb_mode = 1;
          // Native initial news is replaced below by the actual signing story.
        }
      }
      if (m && !C.active()) started();
      try {
        m = C.master();
        if (C.active()) {
          var player = root.gml_Script_s_set_up_qb_pmap(m, m);
          if (signing && hsStage('commit')) {
            if (nonQb && (!C.exists(player) || C.qb(m) !== player ||
                Number(C.get(player,'position')) !== root.RBC27CareerSenior.positionId(hs().position))) {
              throw new Error('College career player was not attached to the final roster');
            }
            // The native startup emits its own generic coaching/draft news.
            // Remove only that first new entry; preserve any other news.
            if(root.ds_exists(newsList,2)&&root.ds_list_size(newsList)>news){
              var item=root.ds_list_find_value(newsList,news);
              root.ds_list_delete(newsList,news);
              if(!noQb && root.ds_exists(item,1))root.ds_map_destroy(item);
            }
            applyProspect(m);
            root.gml_Script_s_savegame(m, m);
            root.global.rbCareerHS = null; C.hsKeep(null);
            if(root.RBC27CareerRecruit)root.RBC27CareerRecruit.finishTransition();
          }
        }
      } catch (e) { C.warn('details', e); }
      return r;
    };
  });

  // A new dynasty (not a career) has its school: tell the dynasty rules.
  function started() {
    try { RBC27.modifiers('setup.started').apply(null, {master: C.master()}); } catch (e) { C.warn('setup.started', e); }
  }

  setInterval(function () { try { hsQbMode(); kickoff(); } catch (_) {} }, 100);
  setInterval(function () {
    try {
      if (C.onlineBusy()) return;
      var h = hs();
      if (!h) { resume(); return; }
      if (h.stage === 'game' && !root.global.rbCollegeExhibition) {
        // Quit the game: back to the page, the week unplayed.
        restoreCareerDirection();
        if (board()) { h.stage = 'senior'; root.RBC27CareerRecruit.reopen(); }
        else root.global.rbCareerHS = null;
      }
      else if (h.stage === 'graded' && C.room() !== ROOM_MATCH) showOffers();
      else if (h.stage === 'commit' && C.room() === ROOM_DETAILS && !h.pressed) { if (finishCommit()) h.pressed = true; }
    } catch (e) { C.warn('hs step', e); }
  }, 500);

  // PLAY WEEK n on the senior-year board.
  function playWeek(week) {
    var m = C.master(), h = hs();
    if (!m || !h) return false;
    h.week = week;
    return startHighSchool(m, h);
  }
  // ---- New Career screen ---------------------------------------------------
  // STARTING opens the shared picker; the college UID is only set on commitment.
  function newCareer() { return C.active() && C.room() === ROOM_DETAILS; }
  // Only the pre-college menu uses this school. Never expose a stale
  // selection to another save, a normal exhibition or the college career.
  function menuSchool() {
    if (!C.active() || (root.RBC27Home && root.RBC27Home.state && root.RBC27Home.state.visible)) return null;
    var h = hs();
    if (h && h.stage !== 'commit' && h.school && (newCareer() || (root.RBC27CareerRecruit && root.RBC27CareerRecruit.visible))) return h.school;
    if (!h && newCareer()) { var pick = chosen(); return pick ? pick.school : null; }
    return null;
  }
  function chooseHighSchool(button) {
    var hsApi=root.RBC27HighSchools;
    if (!hsApi || !newCareer() || hs()) return;
    var file=root.global.gmlg_savename1, old=startingName().toUpperCase();
    hsApi.openSchool({valid:function(){return newCareer()&&!hs()&&root.global.gmlg_savename1===file;},
      onPick:function(school,games){
        selection={file:file,school:school,schedule:games};
        if (root.RBC27TeamMenus) root.RBC27TeamMenus.apply();
        // Native details buttons can cache their text on room creation. Update
        // the matching instance as well as the dynamic label hook below.
        var m=C.master(), label=school.name.toUpperCase();
        if(button && typeof button.gmltext==='string' && button.gmltext.toUpperCase()===old)button.gmltext=label;
        try {
          var rooms=root.JSON_game&&root.JSON_game.GMRooms;
          var room=rooms&&rooms[ROOM_DETAILS];
          (room&&room.pInstances||[]).forEach(function(x){
            var inst;
            try {inst=root.yyInst(m,m,x.id);} catch (_) {return;}
            if(inst && typeof inst.gmltext==='string' && inst.gmltext.toUpperCase()===old)inst.gmltext=label;
          });
        } catch (_) {}
      }});
  }
  RBC27.hook('s_get_college_details_starting_label_text', OWNER, function (native) {
    return function () {
      try { if (newCareer() && !hsStage('commit')) return startingName().toUpperCase(); } catch (_) {}
      return RBC27.modifiers('setup.startingLabel').apply(native.apply(this, arguments), {});
    };
  });
  RBC27.hook('s_college_details_starting_btn_action', OWNER, function (native) {
    return function () {
      try { if (newCareer()) { if (!hsStage('commit')) chooseHighSchool(arguments[0]); return; } } catch (_) {}
      // Another start's own STARTING pick (truthy = taken), e.g. Coach mode's NFL club.
      if (RBC27.modifiers('setup.startingPick').apply(false, {inst: arguments[0]})) return;
      return native.apply(this, arguments);
    };
  });
  RBC27.modifiers('message.text').add(OWNER, function (text) {
    try {
      if (newCareer() && text === root.gml_Script_s_str(C.master(), C.master(), 'msg_Welcome_CO')) {
        return 'Welcome to Retro Bowl College!\n\nChoose your starting high school and your initial prospect rating. You start with no interested colleges.\n\n' +
          'Play your games, take your official visits and commit before Signing Day. Play well and the big schools come calling. Play badly and you\'ll be walking on.';
      }
    } catch (_) {}
  });

  root.RBC27CareerStart = {owner: OWNER, suspendForOnline:suspendForOnline, exitHighSchool:exitHighSchool, menuSchool: menuSchool, highSchool: function () { return C.onlineBusy() ? null : (hs() || C.hsSaved()); }, playWeek: playWeek, stars: stars, letterGrade: letterGrade, offerChance: offerChance, stage: function () { var h = hs(); return h && h.stage; }};
})(typeof window !== 'undefined' ? window : globalThis);
