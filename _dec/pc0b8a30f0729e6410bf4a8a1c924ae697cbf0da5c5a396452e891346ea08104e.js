/*
 * RBC27 career: the HIGH SCHOOL page and OFFICIAL VISIT page. Your senior
 * season before college, laid out like the career hub: the schedule along
 * the top, the recruiting board, your last game and your stock, and the
 * week's buttons (VISIT, COMMIT, SIM, PLAY). career-start.js opens it from
 * the New Career screen (week 0, before any game) and again after every game
 * you play. Schools watch, offer and host your visits until you commit or
 * Signing Day makes you pick.
 *
 *   RBC27CareerRecruit.open({m, h, schools, schedule, prior, st, commit: fn(uid, info)})
 *     h = career-start's high school record (name, grade, stars, stats)
 *     st = a season to pick up again (after a reload), else a new one
 *     info = {stars, grade, nil, name, record}
 *
 * Rules: career-senior.js. Look: menus/ui-kit.js stage.
 */
(function (root) {
  'use strict';
  if (!root || !root.RBC27Career || !root.RBC27CareerSenior || !root.RBC27UI || typeof document === 'undefined') return;
  var C = root.RBC27Career, S = root.RBC27CareerSenior, UI = root.RBC27UI, at = UI.at, gp = UI.gp;

  var css = document.createElement('style');
  css.textContent = [
    '#rbc-recruit{z-index:99990;text-transform:uppercase}',
    '#rbc-recruit .rbc-ui-gold{color:var(--sr-accent,#e8c86a)}',
    '#rbc-recruit .sr-c{white-space:nowrap;overflow:hidden}',
    '#rbc-recruit .sr-scroll{display:inline-block;width:max-content;max-width:none;white-space:nowrap;vertical-align:top}',
    '#rbc-recruit .sr-result{display:flex;align-items:center;gap:'+gp(3)+'}',
    '#rbc-recruit .sr-result-score{flex:none;white-space:nowrap}',
    '#rbc-recruit .sr-result-name{flex:1;min-width:0;overflow:hidden;white-space:nowrap}',
    '#rbc-recruit .sr-row{position:absolute;display:flex;align-items:center;cursor:pointer}',
    '#rbc-recruit .sr-row>span{flex:none;white-space:nowrap;overflow:hidden}',
    '#rbc-recruit .sr-s{font-size:' + gp(7) + '}',
    '#rbc-recruit .sr-case{text-transform:none}',
    '#rbc-recruit .sr-demo-copy{white-space:normal;text-align:center;line-height:1.5;text-transform:none;overflow-wrap:anywhere}',
    '#rbc-recruit .sr-demo-logo{object-fit:contain;image-rendering:auto}',
    '#rbc-recruit .sr-confirm{position:absolute;inset:0;background:rgba(0,0,0,.65);z-index:5}',
    // UI.at supplies offsets only; the shared stage positions direct children.
    // This dialog has its own nested positioning context on the same grid.
    '#rbc-recruit .sr-confirm>*{position:absolute}',
    '#rbc-recruit .sr-confirm>.rbc-ui-frame{background-color:var(--rbc-ui-fill,#0b3069)}',
    '#rbc-recruit .sr-confirm-school{display:flex;align-items:center;justify-content:center;white-space:normal;overflow-wrap:anywhere;text-align:center;line-height:' + gp(12) + '}'
  ].join('');
  var CAMPUS = {
    'PLAYING TIME': 'The QB coach shows you a depth chart with your name on top. In pencil, but still.',
    NIL: 'A booster in a golf shirt says "we take care of our guys" and winks for an uncomfortably long time.',
    PRESTIGE: 'They walk you through the trophy room. It takes eleven minutes. There is a hologram.',
    'STABLE COACH': 'The head coach knows your mom\'s name, your dog\'s name and your 40 time. Unsettling. Effective.',
    '': 'The tour guide gets lost. Twice. The dining hall serves "taco lasagna". You keep an open mind.'
  };
  var PITCH = 18;

  var screen = null, o = null, st = null, pick = -1, page = 0, view = 'board', report = null, seen = null, note = '', confirmRow=null, confirmReturn='board', transitioning=false;
  function esc(v) { return UI.esc(String(v == null ? '' : v)); }
  function k() { var knobs=C.knobs(); if(o && o.schedule && o.schedule.length)knobs.crSrWeeks=o.schedule.length; return knobs; }
  function starsOf(g) { return root.RBC27CareerStart ? root.RBC27CareerStart.stars(g, k()) : Math.max(1, Math.min(5, Math.round(g / 3))); }
  function letter(g) { return root.RBC27CareerStart ? root.RBC27CareerStart.letterGrade(g) : ''; }

  function build() {
    if (screen) return screen;
    document.head.appendChild(css);
    screen = document.createElement('div');
    screen.id = 'rbc-recruit';
    screen.className = 'rbc-ui-screen';
    screen.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      try { act(b.getAttribute('data-act'), b); } catch (err) { C.warn('recruit', err); }
    });
    document.body.appendChild(screen);
    return screen;
  }
  // Read college names, mascots and logo filenames from the game database.
  var collegeData={}, collegeLoad=null;
  function loadCollegeData(){
    if(collegeLoad)return collegeLoad;
    collegeLoad=Promise.all(['/html5game/v2/lookup.csv','/html5game/v2/d2/lookup.csv'].map(function(url){
      return root.fetch(url,{credentials:'same-origin'}).then(function(res){return res.ok?res.text():'';}).then(function(csv){
        var lines=csv.replace(/\r/g,'').split('\n'),head=lines.shift().split('\t');
        var id=head.indexOf('uid'),name=head.indexOf('name'),mascot=head.indexOf('teamtext'),logo=head.indexOf('logo');
        if(id<0||name<0)return;
        lines.forEach(function(line){
          var p=line.split('\t');if(!p[id]||!p[name])return;
          collegeData[Number(p[id])]={name:p[name],mascot:p[mascot]||'',logo:p[logo]||''};
        });
      }).catch(function(){});
    }));
    collegeLoad.then(function(){if(o&&(view==='demo-news'||view==='demo-end'))draw();});
    return collegeLoad;
  }
  function demoCollege(){
    var h=o.h, row=S.committed(st), data=collegeData[Number(h.commit)]||{};
    var team=root.gml_Script_s_get_team_by_id(o.m,o.m,Number(h.commit));
    var name=data.name||(C.exists(team)&&C.get(team,'name'))||(row&&row.name)||'College';
    var mascot=data.mascot||(C.exists(team)&&C.get(team,'teamtext'))||'';
    return {name:String(name)+(mascot?' '+String(mascot):''),logo:data.logo?'/html5game/logos/'+data.logo.split('/').map(encodeURIComponent).join('/'):'',school:String(name)};
  }
  function showDemo(uid,info){
    o.h.commit=uid;o.h.stage='demo-news';o.h.demoInfo=info;
    transitioning=false;view='demo-news';draw();screen.style.display='flex';
    loadCollegeData();
  }
  // Use the real native options, not a second career-only UI state.
  // Difficulty is per save; preserve its value in the pre-college record
  // because there is no native college save until Signing Day.
  function optionMap(){return C.master().gmlmap_options;}
  function readOption(key){return C.get(optionMap(),key);}
  function careerDifficulty(){
    var d=root.RBC27Difficulty,n=Number(o.h.difficulty);
    return [1,2,3,4].includes(n)?n:d.setting();
  }
  function changeSetting(name){
    var m=C.master(),map=optionMap(),d=root.RBC27Difficulty;
    if(name==='difficulty'){
      var next=careerDifficulty()%4+1;
      if(d.set(next))o.h.difficulty=next;
    }else if(name==='zoom'){
      var z=readOption('op_zoom');C.set(map,'op_zoom',!(z===true||z===1||z==='true'||z==='1'));
    }else if(name==='direction'){
      var dir=Number(readOption('op_drivedir'));C.set(map,'op_drivedir',dir===1?-1:dir===-1?0:1);
    }else if(name==='replay'){
      var mode=root.RBC27Replays.mode();C.set(map,'op_replays',(mode+1)%3);
    }
    if(name!=='difficulty')root.gml_Script_s_save_options(m,m);
  }
  function selected() { return st && st.rows[pick] || null; }
  function act(name, el) {
    if(transitioning)return;
    if(view==='settings'){
      if(name==='backSettings')view='board';
      else if(['zoom','direction','replay','difficulty'].includes(name))changeSetting(name);
      draw();return;
    }
    if(name==='openSettings'&&view==='board'){view='settings';draw();return;}
    if(name==='exitCareer'){
      if(view==='board'||view==='demo-end')root.RBC27CareerStart.exitHighSchool(view==='demo-end');
      return;
    }
    if(view==='demo-news'){
      if(name==='demoContinue'){o.h.stage='demo-end';view='demo-end';draw();}
      return;
    }
    if(view==='demo-end')return;
    if(view==='confirm'&&name!=='confirmCommit'&&name!=='cancelCommit')return;
    var row = selected();
    note = '';
    if (name === 'row') pick = Number(el.getAttribute('data-i'));
    else if(name==='page'){page=Math.max(0,Math.min(Math.ceil(st.rows.length/6)-1,page+Number(el.getAttribute('data-dir'))));pick=-1;}
    else if (name === 'visit') {
      if (!row) note = 'TAP A SCHOOL FIRST.';
      else if (st.visitsLeft <= 0) note = 'NO OFFICIAL VISITS LEFT.';
      else if (st.visitWeek === st.week) note = 'ONE VISIT A WEEK. YOU ALREADY WENT THIS WEEK.';
      else { seen = {row: row, r: S.visit(st, row.uid, k())}; view = 'visit'; }
    } else if (name === 'commit') {
      if (!row) note = 'TAP A SCHOOL FIRST.';
      else if (!row.offer) note = row.name + ' HASN\'T OFFERED YET.';
      else if(S.committed(st)===row)note='ALREADY COMMITTED TO '+row.name+'.';
      else {confirmRow=row;confirmReturn=view;view='confirm';}
    } else if(name==='confirmCommit'){
      if(confirmRow&&S.commit(st,confirmRow.uid)){
        note='COMMITTED TO '+confirmRow.name+'.';
        view='board';confirmRow=null;
      }
    } else if(name==='cancelCommit'){view=confirmReturn;confirmRow=null;}
    else if(name==='sign'){
      var chosen=S.committed(st);
      if(!S.canSign(st,k()))note='FINISH YOUR SEASON AND SELECT AN OFFER FIRST.';
      else return signWith(chosen);
    } else if (name === 'sim') {
      if (S.signingDay(st, k())) note = 'SIGNING DAY. PICK ONE OF YOUR OFFERS.';
      else { report = S.week(st, k(), starsOf); report.opp = opponent(st.week); page=Math.max(0,Math.floor((st.rows.length-1)/6));pick=-1; }
    } else if (name === 'play') {
      if (S.signingDay(st, k())) note = 'SIGNING DAY. PICK ONE OF YOUR OFFERS.';
      else if (root.RBC27CareerStart) {
        close();
        if (root.RBC27CareerStart.playWeek(st.week + 1)) return;
        screen.style.display = 'flex'; note = 'COULDN\'T START THE GAME. TRY SIM.';
      }
    } else if (name === 'back') view = 'board';
    draw();
  }
  function signWith(row) {
    if(transitioning||!S.canSign(st,k())||S.committed(st)!==row)return;
    transitioning=true;view='signing';draw();
    try {
      o.commit(row.uid,{stars:st.stars,grade:S.seasonGrade(st),nil:row.walkOn?0:S.nil(row,st,k()),name:row.name,record:record()});
    } catch(e){
      transitioning=false;o.h.stage='senior';o.h.pressed=false;view='board';note='COULD NOT SIGN. TRY AGAIN.';draw();C.warn('signing',e);
    }
  }
  function finishTransition(){
    // Native room_goto is deferred to the engine's next step. Keep the
    // opaque signing page visible until the college room actually replaces
    // the setup room; never expose the intermediate screen.
    function reveal(){
      if(!transitioning)return;
      if(C.room()===2){root.requestAnimationFrame(reveal);return;}
      transitioning=false;close();st=null;o=null;
    }
    root.requestAnimationFrame(reveal);
  }
  // The season's games (a season picked up from week 1's game counts it too).
  function games() { return (o.first ? [{win: o.first.us > o.first.them}] : []).concat(st.games); }
  function record() {
    var w = games().filter(function (g) { return g.win; }).length;
    return w + '-' + (games().length - w);
  }
  function opponent(week) { return String((o.schedule || [])[week - 1] || 'RIVAL HS').toUpperCase(); }
  // Use the exact TLA generator that populates exhibition's team maps.
  function opponentShort(week) {
    var fixture=o.h.schedule&&o.h.schedule[week-1], name=opponent(week);
    var hs=root.RBC27HighSchools;
    return hs&&hs.shortName?hs.shortName(fixture||{name:name}):name.replace(/[^A-Z0-9]/g,'').slice(0,4);
  }
  // Fit non-scrolling scores; for labels, hold both ends of an overflow-only
  // marquee. Measure after the stage is visible and the font is ready.
  function fitBoardText(){
    if(!screen||view!=='board'||screen.style.display==='none')return;
    screen.querySelectorAll('.sr-c,.sr-row>span:not(.rbc-ui-bar)').forEach(function(el){
      if(el.classList.contains('sr-result'))return;
      if(el.querySelector('.sr-scroll'))return;
      if(el.clientWidth<=0||el.scrollWidth<=el.clientWidth+1)return;
      var inner=document.createElement('span');inner.className='sr-scroll';
      while(el.firstChild)inner.appendChild(el.firstChild);
      el.appendChild(inner);
      var width=inner.getBoundingClientRect().width, room=el.clientWidth;
      if(width<=room)return;
      if(el.classList.contains('sr-score')||el.classList.contains('sr-short')){
        inner.style.transformOrigin='left center';
        inner.style.transform='scaleX('+Math.min(1,room/width)+')';
        el.style.textAlign='left';
      }else{
        scrollLabel(inner,width-room);
      }
    });
    screen.querySelectorAll('.sr-result-name').forEach(function(el){
      if(el.querySelector('.sr-scroll')||el.clientWidth<=0||el.scrollWidth<=el.clientWidth+1)return;
      var inner=document.createElement('span');inner.className='sr-scroll';
      while(el.firstChild)inner.appendChild(el.firstChild);
      el.appendChild(inner);
      scrollLabel(inner,Math.max(0,inner.getBoundingClientRect().width-el.clientWidth));
    });
  }
  function scrollLabel(inner,distance){
    if(distance<=1)return;
    var duration=Math.max(1200,distance*28),total=duration*2+1800;
    inner.animate([{transform:'translateX(0)',offset:0},{transform:'translateX(0)',offset:900/total},
      {transform:'translateX(-'+distance+'px)',offset:(900+duration)/total},
      {transform:'translateX(-'+distance+'px)',offset:(1800+duration)/total},
      {transform:'translateX(0)',offset:1}],{duration:total,iterations:Infinity});
  }
  function frame(x, y, w, h, title) {
    return '<div class="rbc-ui-frame" style="' + at(x, y, w, h) + '"><div class="rbc-ui-ft"><span>' + title + '</span></div></div>';
  }
  function colsFrame(x, y, w, h, labels) {
    return '<div class="rbc-ui-frame" style="' + at(x, y, w, h) + '"><div class="rbc-ui-ft rbc-ui-cols">' +
      labels.map(function (l) { return '<span style="left:' + gp(l[0] - x - 2) + '">' + l[1] + '</span>'; }).join('') + '</div></div>';
  }
  function text(x, y, w, html, cls, style) {
    return '<div class="sr-c ' + (cls || '') + '" style="' + at(x, y, w) + (style ? ';' + style : '') + '">' + html + '</div>';
  }
  function weekLines() {
    var g = report && report.game, lines = [];
    var n = st.rows.filter(function (r) { return r.offer; }).length;
    var offers = n ? '<span class="rbc-ui-good">' + n + (n === 1 ? ' OFFER' : ' OFFERS') + '</span>' : '<span class="rbc-ui-dim">NO OFFERS YET</span>';
    if (!g) g = st.games[st.games.length - 1];
    if (!g && o.first && st.week === 1) g = o.first;
    if (!g) {
      lines.push('<span class="rbc-ui-gold">SEASON OPENER</span>');
      lines.push((o.h.schedule&&o.h.schedule[0]&&o.h.schedule[0].homeGame?'VS ':'AT ') + esc(opponentShort(1)));
      lines.push(offers);
      return lines;
    }
    lines.push('<span class="sr-result-score">'+(g.win || g.us > g.them ? '<span class="rbc-ui-good">W</span> ' : '<span class="rbc-ui-bad">L</span> ') + g.us + '-' + g.them + '</span><span class="sr-result-name">' + esc(opponentShort(st.week)) +
      (!g.played && g !== o.first ? ' <span class="rbc-ui-dim">(SIM)</span>' : '')+'</span>');
    lines.push(esc(S.lineText(g)));
    if (!report) { lines.push(offers); return lines; }
    if (report.discovered && report.discovered.length) lines.push('<span class="rbc-ui-gold">+'+report.discovered.length+' NEW SCHOOLS</span>');
    if (report.walkOn) lines.push('<span class="rbc-ui-gold">NO OFFERS. WALK-ON SPOTS: ' + esc(report.fresh.join(', ')) + '</span>');
    else if (report.fresh.length) lines.push('<span class="rbc-ui-good">+' + report.fresh.length + (report.fresh.length === 1 ? ' OFFER: ' : ' OFFERS: ') + esc(report.fresh.join(', ')) + '</span>');
    if (report.stars !== report.starsWas) lines.push('<span class="' + (report.stars > report.starsWas ? 'rbc-ui-good' : 'rbc-ui-bad') + '">NOW A ' + report.stars + '-STAR</span>');
    if (report.scout) lines.push('<span class="rbc-ui-gold">' + esc(report.scout) + ' COACH AT GAME</span>');
    return lines;
  }
  function scheduleStrip(sign) {
    var n = Math.max(1, (o.schedule || []).length), w = 444 / n, h = frame(14, 32, 452, 42, 'SENIOR SEASON');
    var played = games();
    for (var i = 0; i < n; i++) {
      var x = 18 + i * w, g = played[i], next = !sign && i === st.week;
      var fixture=o.h.schedule&&o.h.schedule[i], label=fixture?(fixture.regionGame?'R':'NC'):'WK ';
      var venue=fixture?(fixture.homeGame?' H':' A'):'';
      var shortName=opponentShort(i+1);
      var res = g ? (g.win ? '<span class="rbc-ui-good">W</span> ' : '<span class="rbc-ui-bad">L</span> ') + g.us + '-' + g.them :
        next ? '<span class="rbc-ui-gold">NEXT</span>' : '';
      h += text(x, 40, w - 4, (next ? '<span class="rbc-ui-gold">' + label + (i + 1) + venue + '</span>' : '<span class="rbc-ui-dim">' + label + (i + 1) + venue + '</span>'), 'sr-s sr-short', 'text-align:center');
      h += text(x, 50, w - 4, esc(shortName), 'sr-s sr-short', 'text-align:center');
      h += text(x, 60, w - 4, res, 'sr-s sr-score', 'text-align:center');
    }
    return h;
  }
  function boardView() {
    var kk = k(), sign = S.signingDay(st, kk), h = '';
    h += UI.header(o.h.school ? esc(o.h.school.name.toUpperCase()) : 'LINCOLN HS', {right: sign ? 'SIGNING DAY' : 'WK ' + (st.week + 1)});
    h += '<div class="rbc-ui-panel rbc-ui-pill" style="left:' + gp(8) + '">' + record() + '</div>';
    h += scheduleStrip(sign);
    h += colsFrame(14, 80, 290, 142, [[22, 'SCHOOL'], [126, 'OFFER'], [206, 'INTEREST']]);
    var pages=Math.max(1,Math.ceil(st.rows.length/6));
    page=Math.max(0,Math.min(pages-1,page));
    if(!st.rows.length)h+=text(24,117,270,'NO SCHOOLS YET. PLAY TO GET NOTICED.','sr-s','text-align:center');
    st.rows.slice(page*6,page*6+6).forEach(function (r, i) {
      var y = 89 + i * PITCH, index=page*6+i, sel = index === pick;
      var tag = S.committed(st)===r ? '<span class="rbc-ui-gold sr-s">COMMITTED</span>' : r.walkOn ? '<span class="rbc-ui-gold">WALK-ON</span>' : r.offer ? '<span class="rbc-ui-good">OFFER</span>' : r.stars - st.stars > kk.crSrReach ? '<span class="rbc-ui-gold">DREAM</span>' : '<span class="rbc-ui-dim">WATCHING</span>';
      h += '<div class="sr-row" data-act="row" data-i="' + index + '" style="' + at(18, y, 282, PITCH - 2) + '">' +
        '<span class="' + (sel ? 'rbc-ui-gold' : '') + '" style="width:' + gp(108) + ';padding-right:' + gp(4) + '">' + (sel ? '&#9656; ' : '') + esc(r.name) + (r.fav ? ' <span class="rbc-ui-gold sr-s">&#9829;</span>' : '') + '</span>' +
        '<span style="width:' + gp(74) + '">' + tag + (r.visited ? ' <span class="rbc-ui-good sr-s">&#10003;</span>' : '') + '</span>' +
        '<span class="rbc-ui-bar" style="width:' + gp(92) + ';height:' + gp(9) + (r.offer ? ';--rbc-ui-barfill:var(--sr-accent,#b59e65)' : '') + '"><i style="width:' + r.interest + '%"></i></span></div>';
    });
    if(pages>1){
      h+=UI.button('&lt;',{cls:page===0?'rbc-ui-off':'',attrs:{'data-act':'page','data-dir':-1,style:at(20,199,34,19)}});
      h+=text(58,204,194,(page+1)+' / '+pages+' &middot; '+st.rows.length+' SCHOOLS','sr-s','text-align:center');
      h+=UI.button('&gt;',{cls:page===pages-1?'rbc-ui-off':'',attrs:{'data-act':'page','data-dir':1,style:at(264,199,34,19)}});
    }else if(st.rows.length)h+=text(20,204,278,st.rows.length+' SCHOOLS','sr-s','text-align:center');
    h += frame(314, 80, 152, 66, st.week ? 'LAST GAME' : 'THIS WEEK');
    weekLines().slice(0, 4).forEach(function (l, i) { h += text(322, 90 + i * 13, 138, l, 'sr-s'+(l.indexOf('sr-result-score')>=0?' sr-result':'')); });
    h += frame(314, 154, 152, 68, 'YOUR STOCK');
    var g = S.seasonGrade(st);
    h += text(322,163,138,UI.stars(st.stars)+' <span class="rbc-ui-dim">'+esc(st.position||'QB')+' '+Number(st.ability||st.stars).toFixed(1)+'</span>');
    h += text(322, 179, 138, 'VISITS LEFT ' + st.visitsLeft + ' / ' + kk.crSrVisits, 'sr-s');
    var chosen=S.committed(st);
    h += text(322,193,138,chosen?'<span class="rbc-ui-gold">COMMITTED</span>':sign?'SIGNING DAY: PICK':'SIGN AFTER WK '+kk.crSrWeeks,'sr-s');
    h += text(322,207,138,chosen?esc(chosen.name):'<span class="rbc-ui-dim">WANTS: '+esc(st.wants[0])+'</span>','sr-s sr-c');
    if (note) h += text(14, 222, 452, '<span class="rbc-ui-gold">' + esc(note) + '</span>', 'sr-s', 'text-align:center');
    var row = selected();
    h += UI.icon('options',{label:'Settings',attrs:{'data-act':'openSettings',style:at(5,230,32,31)}});
    h += UI.icon('back',{label:'Exit to Menu',attrs:{'data-act':'exitCareer',style:at(41,230,32,31)}});
    h += UI.button('VISIT', {cls: !row || st.visitsLeft <= 0 || st.visitWeek === st.week ? 'rbc-ui-off' : '', attrs: {'data-act': 'visit', style: at(79,232,70,30)}});
    h += UI.button('COMMIT', {cls: !row || !row.offer || row===chosen ? 'rbc-ui-off' : '', attrs: {'data-act': 'commit', style: at(155,232,89,30)}});
    if(sign)h+=UI.button('SIGN &amp; CONTINUE',{cls:!S.canSign(st,kk)?'rbc-ui-off':'',attrs:{'data-act':'sign',style:at(250,232,222,30)}});
    if (!sign) {
      h += UI.button('SIM', {attrs: {'data-act': 'sim', style: at(250,232,72,30)}});
      h += UI.button('PLAY WK ' + (st.week + 1) + ' &#9656;', {attrs: {'data-act': 'play', style: at(328,232,144,30)}});
    }
    return h;
  }
  function settingsView(){
    var z=readOption('op_zoom'),dir=Number(readOption('op_drivedir')),m=C.master(),n=careerDifficulty();
    var difficulty=['','EASY','MEDIUM','HARD','HEISMAN'][n];
    try{difficulty=String(root.gml_Script_s_get_difficulty_str(m,m,n)).toUpperCase();}catch(_){}
    var rows=[
      ['CAM ZOOM',(z===true||z===1||z==='true'||z==='1')?'ON':'OFF','zoom'],
      ['DRIVE DIRECTION',dir===-1?'LEFT':dir===0?'BOTH':'RIGHT','direction'],
      ['REPLAYS',['OFF','DYNAMIC','ALWAYS'][root.RBC27Replays.mode()],'replay'],
      ['DIFFICULTY',difficulty,'difficulty']
    ];
    var h=UI.header('CAREER SETTINGS')+frame(46,48,388,166,'GAMEPLAY');
    rows.forEach(function(row,i){
      var y=62+i*37;
      h+=text(62,y+9,180,esc(row[0]));
      h+=UI.button(esc(row[1]),{attrs:{'data-act':row[2],style:at(245,y,174,29)}});
    });
    h+=UI.icon('back',{label:'Back to Career',attrs:{'data-act':'backSettings',style:at(5,230,32,31)}});
    return h;
  }
  function visitView() {
    var row = seen.row, r = seen.r, kk = k(), h = '';
    h += UI.header('OFFICIAL VISIT', {right: 'WK ' + (st.week + 1)});
    h += text(14, 30, 452, esc(row.name) + ' &middot; ' + esc(r.pitch.PRESTIGE.line), '', 'text-align:center');
    h += frame(14, 48, 220, 114, 'THE PITCH');
    S.WANTS.forEach(function (w, i) {
      var p = r.pitch[w], y = 58 + i * 26;
      h += text(24, y, 120, esc(w)) + text(24, y + 11, 130, esc(p.line), 'rbc-ui-dim sr-s') + text(156, y + 3, 70, UI.stars(p.stars));
    });
    h += frame(244, 48, 222, 114, 'WHAT YOU WANT');
    st.wants.forEach(function (w, i) {
      var m = S.match(r.pitch[w].stars), y = 62 + i * 24;
      var cls = m === 'MATCH' || m === 'GOOD' ? 'rbc-ui-good' : m === 'RISK' ? 'rbc-ui-bad' : 'rbc-ui-dim';
      h += text(254, y, 150, (i + 1) + '. ' + esc(w)) + text(404, y, 54, '<span class="' + cls + '">' + m + '</span>', '', 'text-align:right');
    });
    h += frame(14, 170, 452, 52, 'ON CAMPUS');
    h += '<div class="sr-case sr-s" style="' + at(24, 179, 432) + ';line-height:' + gp(9) + '">' + esc(CAMPUS[r.best] || CAMPUS['']) + '</div>';
    var tail = r.fresh.indexOf(row.name) >= 0 ? ' &middot; <span class="rbc-ui-good">' + esc(row.name) + ' OFFERS YOU A SCHOLARSHIP</span>' :
      row.offer ? ' &middot; <span class="rbc-ui-good">OFFER ON THE TABLE</span>' : ' &middot; NO OFFER YET';
    var moved = r.now > r.was ? UI.arrow(true) + ' <span class="rbc-ui-good">UP</span>' : r.now < r.was ? UI.arrow(false) + ' <span class="rbc-ui-bad">DOWN</span>' : 'NO CHANGE';
    h += text(24, 205, 432, 'INTEREST ' + moved + tail, 'sr-s');
    h += UI.icon('back', {label: 'Back', attrs: {'data-act': 'back', style: at(5, 230, 32, 31)}});
    h += UI.button('COMMIT', {cls: row.offer ? '' : 'rbc-ui-off', attrs: {'data-act': 'commit', style: at(136, 232, 100, 30)}});
    h += UI.button('KEEP LOOKING', {attrs: {'data-act': 'back', style: at(244, 232, 120, 30)}});
    return h;
  }
  function applySchoolTheme() {
    if (!screen || !o || !o.h.school || !root.RBC27TeamMenus) return;
    var palette = root.RBC27TeamMenus.paletteForSchool(o.h.school);
    screen.style.setProperty('--rbc-ui-fill', palette.background);
    screen.style.setProperty('--sr-accent', palette.accent === '#b59e65' ? '#e8c86a' : palette.accent);
  }
  function confirmView(){
    var old=S.committed(st), name=esc(confirmRow.name);
    var h=(confirmReturn==='visit'?visitView():boardView())+'<div class="sr-confirm" role="dialog" aria-modal="true" aria-label="Confirm commitment">';
    h+=frame(60,65,360,140,old?'CHANGE COMMITMENT':'VERBAL COMMITMENT');
    h+='<div class="sr-confirm-school" style="'+at(78,80,324,44)+'">COMMIT TO '+name+'?</div>';
    h+=text(74,135,332,S.signingDay(st,k())?'SIGN WHEN READY.':'KEEP PLAYING YOUR SENIOR SEASON.','sr-s','text-align:center');
    h+=UI.button('CANCEL',{attrs:{'data-act':'cancelCommit',style:at(86,158,146,30)}});
    h+=UI.button('CONFIRM',{attrs:{'data-act':'confirmCommit',style:at(248,158,146,30)}});
    return h+'</div>';
  }
  function demoNewsView(){
    var h=o.h,college=demoCollege(),info=h.demoInfo||{},ev=root.RBC27CareerEvents;
    var story=h.fname+' '+h.lname+', a '+(info.stars||h.stars)+'-star '+(h.position||'QB')+
      ' from '+(h.school?h.school.name:'high school')+', has committed to '+college.school+'.';
    if(ev)story+=' '+ev.line('commitQuip'+Math.min(Number(info.stars||h.stars)||1,5),{});
    return UI.header('SIGNING DAY')+frame(34,52,412,167,'NEWS')+
      '<div class="sr-demo-copy" style="'+at(58,78,364,90)+';display:flex;align-items:center;justify-content:center;font-size:'+gp(11)+'">'+esc(story)+'</div>'+
      UI.button('CONTINUE',{attrs:{'data-act':'demoContinue',style:at(163,174,154,31)}});
  }
  function demoEndView(){
    var college=demoCollege();
    return UI.header('CAREER MODE DEMO')+
      '<div class="sr-demo-copy" style="'+at(24,38,432,65)+';font-size:'+gp(13)+'">Congratulations! You have committed to the '+esc(college.name)+'!</div>'+
      (college.logo?'<img class="sr-demo-logo" src="'+esc(college.logo)+'" alt="'+esc(college.name)+' logo" style="'+at(194,104,92,86)+'">':'')+
      '<div class="sr-demo-copy" style="'+at(20,196,440,28)+';font-size:'+gp(10)+'">That is the end of RBC27 Career mode demo</div>'+
      UI.button('EXIT TO MENU',{attrs:{'data-act':'exitCareer',style:at(155,232,170,30)}});
  }
  function signingView(){
    var row=S.committed(st);
    return UI.header('SIGNING DAY')+text(30,100,420,esc(row?row.name:'COLLEGE'),'','text-align:center')+
      text(30,132,420,'STARTING YOUR COLLEGE CAREER...','sr-s','text-align:center');
  }
  function draw() {
    applySchoolTheme();
    if (view === 'visit') pick = st.rows.indexOf(seen.row);
    screen.innerHTML = '<div class="rbc-ui-stage">' + (view==='settings'?settingsView():view==='demo-news'?demoNewsView():view==='demo-end'?demoEndView():view==='signing'?signingView():view==='confirm'?confirmView():view==='visit'?visitView():boardView()) + '</div>';
    root.requestAnimationFrame(fitBoardText);
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(fitBoardText);
    o.h.stars=st.stars;o.h.ability=st.ability;o.h.position=st.position||'QB';
    C.hsKeep(o.h, st); // keep the season through a reload
  }
  function open(opts) {
    o = opts;
    if(root.RBC27Difficulty){o.h.difficulty=careerDifficulty();root.RBC27Difficulty.set(o.h.difficulty);}
    pick = -1; page=0; view = 'board'; report = null; note = '';confirmRow=null;transitioning=false;
    var hs = opts.h.stats || null;
    // Opened after a first game (no career-recruit before it): that game is week 1.
    o.first = hs && opts.h.grade != null && !opts.st ? Object.assign({}, hs) : null;
    st = opts.st || S.start({grade: o.first ? opts.h.grade : null, bonus: hs && hs.us > hs.them ? 2 : hs && hs.us === hs.them ? 1 : 0,
      stars: opts.h.stars, prior: opts.prior, schools: opts.schools, discover:opts.discover,homeState:opts.homeState,position:opts.h.position||'QB'}, k());
    if (opts.st && opts.st.first) o.first = opts.st.first;
    st.first = o.first;
    if(!st.position){st.position=opts.h.position||'QB';st.ability=st.stars;}
    S.walkOns(st, k()); // a season picked up on Signing Day with no offers
    build();
    loadCollegeData();
    if(opts.demoStage)view=opts.demoStage;
    var c = Number(root.global && root.global.gmlc_background), hex = function (v) { return ('0' + (v & 255).toString(16)).slice(-2); };
    screen.style.removeProperty('--sr-accent');
    screen.style.setProperty('--rbc-ui-fill', Number.isFinite(c) && c >= 0 ? '#' + hex(c) + hex(c >> 8) + hex(c >> 16) : '#0b3069'); // BGR
    draw();
    screen.style.display = 'flex';
  }
  function close() { if (screen) screen.style.display = 'none'; }
  function leave(){close();o=null;st=null;transitioning=false;view='board';}
  function show() { if (!screen || !st) return; view = 'board'; draw(); screen.style.display = 'flex'; }
  // Back from a week you played (career-start.js graded it like the opener).
  function played(h) {
    if (!st) return;
    var s = h.stats || {}, bonus = s.us > s.them ? 2 : s.us === s.them ? 1 : 0;
    report = S.week(st,k(),starsOf,null,Object.assign({},s,{position:st.position||'QB',g:Number.isFinite(s.g)?s.g:(Number(h.grade)||0)-bonus,win:s.us>s.them}));
    report.opp = opponent(st.week);
    page=Math.max(0,Math.floor((st.rows.length-1)/6));pick=-1;
    note = '';
    show();
  }

  root.RBC27CareerRecruit = {open: open, close: close, leave:leave, showDemo:showDemo, played: played, reopen: show, finishTransition:finishTransition, state: function () { return st; },
    get visible() { return !!(screen && screen.style.display === 'flex'); }};
})(typeof window !== 'undefined' ? window : null);
