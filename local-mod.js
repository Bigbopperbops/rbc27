/* Local mirror mods.
 * 1. Exhibition options: SCOREBUG network picker (wrench > Options).
 * 2. Exhibition quarters: adds 7.5 and 15 minute options (with faster clock).
 */
(function (root) {
  'use strict';
  if (!root || root.__rbcLocalMods) return;
  root.__rbcLocalMods = true;

  // ---------------------------------------------------------------- scorebug
  var SB_KEY = 'rbc27-exh-scorebug';
  var SB_STYLES = [
    ['', 'AUTO'], ['espn', 'ESPN'], ['rb', 'RBU'], ['abc', 'ABC'], ['cbs', 'CBS'],
    ['fox', 'FOX'], ['nbc', 'NBC'], ['cw', 'CW'], ['tnt', 'TNT'], ['usa', 'USA'],
    ['flosports', 'FLO'], ['swactv', 'SWAC']
  ];
  // NFL exhibition uses its own network set (native pro scorebugs).
  var NFL_KEY = 'rbc27-exh-nfl-scorebug';
  var NFL_STYLES = [
    ['', 'AUTO'], ['nflespn', 'ESPN'], ['cbs', 'CBS'], ['nflfox', 'FOX'],
    ['nflnbc', 'NBC'], ['nfltnf', 'TNF'], ['nflnetflix', 'NETFLIX']
  ];
  function sbFind(list, value) {
    for (var i = 0; i < list.length; i++) if (list[i][0] === value) return i;
    return -1;
  }
  function sbLabel(value) {
    var idx = sbFind(SB_STYLES, value);
    return idx >= 0 ? SB_STYLES[idx][1] : 'AUTO';
  }
  function nflLabel(value) {
    var idx = sbFind(NFL_STYLES, value);
    return idx >= 0 ? NFL_STYLES[idx][1] : 'AUTO';
  }
  function readKey(key) { try { return root.localStorage.getItem(key) || ''; } catch (_) { return ''; } }
  function writeKey(key, v) { try { if (v) root.localStorage.setItem(key, v); else root.localStorage.removeItem(key); } catch (_) {} }
  function getSB() { return readKey(SB_KEY); }
  function setSB(v) { writeKey(SB_KEY, v); }
  function getNflSB() { return readKey(NFL_KEY); }
  function setNflSB(v) { writeKey(NFL_KEY, v); }
  function cycleList(list, key) {
    var cur = readKey(key), idx = sbFind(list, cur);
    writeKey(key, list[(idx + 1) % list.length][0]);
  }
  function cycleSB() { cycleList(SB_STYLES, SB_KEY); }
  function cycleNflSB() { cycleList(NFL_STYLES, NFL_KEY); }
  function isProSetup() {
    try {
      var hs = root.RBC27HighSchools;
      if (hs && typeof hs.proSelection === 'function' && hs.proSelection()) return true;
    } catch (_) {}
    try {
      var g = root.global;
      if (g && g.gmlexh_fix && typeof root.ds_map_find_value === 'function') {
        var a = Number(root.ds_map_find_value(g.gmlexh_fix, 'away_team'));
        var h = Number(root.ds_map_find_value(g.gmlexh_fix, 'home_team'));
        if ((a >= 900000 && a < 900032) || (h >= 900000 && h < 900032)) return true;
      }
    } catch (_) {}
    return false;
  }
  function isProMatch() {
    try {
      var c = root.RBC27 && root.RBC27.controller ? root.RBC27.controller() : null;
      var teams = c && c.gmlteam;
      var fm = root.RBC27FranchiseMatch;
      if (!fm || typeof fm.teamInfo !== 'function' || !Array.isArray(teams) || teams.length < 2) return false;
      var uids = [teams[0], teams[1]].map(function (t) {
        try {
          var u = root.ds_map_find_value(t, 'uid');
          if (u === undefined || u === null) u = t && (t.uid !== undefined ? t.uid : (t instanceof Map ? t.get('uid') : undefined));
          return Number(u);
        } catch (_) { return NaN; }
      });
      return !!(fm.teamInfo(uids[0]) && fm.teamInfo(uids[1]));
    } catch (_) { return false; }
  }
  function isProExh() {
    try { return inExhibition() && (isProSetup() || isProMatch()); } catch (_) { return false; }
  }
  // The scorebug code accepts CBS for NFL only through debugScorebug().
  // Report the picked NFL style there so CBS (and all NFL styles) work.
  var dbgWrapped = false;
  function wrapDebugScorebug() {
    if (dbgWrapped) return;
    var fm = root.RBC27FranchiseMatch;
    if (!fm || typeof fm.debugScorebug !== 'function') return;
    var orig = fm.debugScorebug;
    fm.debugScorebug = function () {
      try {
        if (isProExh() && !(root.RBC27 && root.RBC27.online && root.RBC27.online())) {
          var v = getNflSB();
          if (v) return v;
        }
      } catch (_) {}
      return orig.apply(this, arguments);
    };
    dbgWrapped = true;
  }
  var sbMine = false;
  function scorebugApply() {
    var sb = root.RBCScorebug;
    if (!sb) return;
    wrapDebugScorebug();
    var pro = isProExh();
    var want = pro ? getNflSB() : getSB();
    var exh = false;
    try { exh = !!(root.global && root.global.gmlexhibition); } catch (_) {}
    try {
      if (want && exh) {
        if (sb.forced !== want) sb.force(want);
        sbMine = true;
      } else if (sbMine) {
        if (sb.forced) sb.clearForce();
        sbMine = false;
      }
    } catch (_) {}
  }

  // ------------------------------------------------------------- helpers
  function master() {
    try {
      var list = root.GetWithArray(root.YYASSET_REF(0x62));
      if (!list) return null;
      if (Array.isArray(list)) return list[0] || null;
      for (var k in list) if (Object.prototype.hasOwnProperty.call(list, k) && list[k]) return list[k];
    } catch (_) {}
    return null;
  }
  function instById(id) {
    try { return root.yyInst ? root.yyInst(null, null, id) || null : null; } catch (_) { return null; }
  }
  function inExhibition() {
    try { return !!(root.global && root.global.gmlexhibition); } catch (_) { return false; }
  }

  // -------------------------------------------------- exhibition quarters
  // Values stored in exh_op_matchlength:
  //   -1 = 1 min, 0 = 2 min, 1 = 3 min, 3 = 5 min,
  //    6 = 7.5 min (native 8 min start, fixed to 7:30), 13 = 15 min.
  var Q_VALUES = [-1, 0, 1, 3, 6, 13];
  var Q_LABELS = { '3': '5 Mins', '6': '7.5 Mins', '13': '15 Mins' };
  function qLabel(v) { return Q_LABELS[String(Number(v))] || null; }

  var patchedScripts = Object.create(null);
  function installScript(name, fn) {
    patchedScripts[name] = fn;
    root[name] = fn;
    patchScriptTable();
  }
  function patchScriptTable() {
    try {
      var g = root.JSON_game;
      if (!g || !g.ScriptNames || !g.Scripts) return;
      for (var name in patchedScripts) {
        var i = g.ScriptNames.indexOf(name);
        if (i >= 0) g.Scripts[i] = patchedScripts[name];
      }
    } catch (_) {}
  }
  function wrapExhibitionOptions() {
    var prevClick = root.gml_Script_btn_click_OptionsMatchLength_Exh;
    if (typeof prevClick === 'function') {
      installScript('gml_Script_btn_click_OptionsMatchLength_Exh', function (button) {
        var m = master();
        if (!m || !m.gmlmap_options || (root.RBC27 && root.RBC27.online && root.RBC27.online())) return;
        var map = m.gmlmap_options;
        var cur = Number(root.ds_map_find_value(map, 'exh_op_matchlength'));
        var idx = Q_VALUES.indexOf(cur);
        var next = Q_VALUES[(idx + 1) % Q_VALUES.length];
        root.ds_map_set(map, 'exh_op_matchlength', next);
        var upd = patchedScripts['gml_Script_s_update_options_exh'] || root.gml_Script_s_update_options_exh;
        if (typeof upd === 'function') upd(m, button);
      });
    }
    var prevUpdate = root.gml_Script_s_update_options_exh;
    if (typeof prevUpdate === 'function') {
      installScript('gml_Script_s_update_options_exh', function () {
        var result = prevUpdate.apply(this, arguments);
        try {
          var m = master(), map = m && m.gmlmap_options;
          var btn = instById(100809);
          if (btn && map) {
            var text = qLabel(root.ds_map_find_value(map, 'exh_op_matchlength'));
            if (text) btn.gmltext = text;
          }
        } catch (_) {}
        return result;
      });
    }
  }
  wrapExhibitionOptions();
  // The engine script table may not exist until GameMaker_Init runs.
  setInterval(patchScriptTable, 250);

  // ------------------------------------------------------ clock acceleration
  // For 7.5 min and 15 min quarters the scoreboard shows the full quarter
  // length (7:30 / 15:00) but the game clock ticks faster: a quarter takes the
  // same real time as a 5-minute quarter at normal speed.
  var CLK = {
    '6': { startMin: 7, startSec: 30, factor: 1.5 },
    '13': { factor: 3 }
  };
  function clockFrame() {
    try {
      var c = root.RBC27 && root.RBC27.controller ? root.RBC27.controller() : null;
      if (c) {
        var m = master();
        var op = m ? Number(m.gmlop_matchlength) : NaN;
        var mode = CLK[String(op)];
        if (!inExhibition() || !mode) {
          if (c.__rbcClk) delete c.__rbcClk;
        } else {
          var st = c.__rbcClk || (c.__rbcClk = { q: null, pending: true, timer: null });
          var q = Number(c.gmlquarter);
          if (st.q !== q) { st.q = q; st.pending = true; }
          // 7.5 min option: native starts at 8:00 (2 + op=6); change to 7:30.
          if (st.pending && mode.startMin != null &&
              Number(c.gmlminutes) === 8 && Number(c.gmlseconds) === 0) {
            c.gmlminutes = mode.startMin;
            c.gmlseconds = mode.startSec;
            st.pending = false;
          }
          // Speed up the native 700 ms clock tick to 700 / factor.
          var gt = Number(c.gmlgametimer);
          if (isFinite(gt)) {
            if (st.timer === null) st.timer = gt;
            else if (gt !== st.timer) {
              var due = 700 / mode.factor;
              c.gmlgametimer = gt - (700 - due);
              st.timer = c.gmlgametimer;
            } else st.timer = gt;
          }
        }
      }
    } catch (_) {}
    try { root.requestAnimationFrame(clockFrame); } catch (_) {}
  }
  try { root.requestAnimationFrame(clockFrame); } catch (_) {}

  // --------------------------------------------------- exhibition options UI
  // Add a SCOREBUG row to rm_options_exh, in the free left column.
  var ui = { btnId: null, labelId: null, btn: null, label: null, lastRoom: null };
  function exhOptionsUI() {
    try {
      if (typeof root.g_pBuiltIn === 'undefined' || typeof root.room_get_name !== 'function') return;
      var rid = root.g_pBuiltIn.get_current_room();
      var name = root.room_get_name(rid);
      if (name !== 'rm_options_exh') {
        if (ui.lastRoom === 'rm_options_exh') { ui.btn = null; ui.label = null; ui.btnId = null; ui.labelId = null; }
        ui.lastRoom = name;
        return;
      }
      if (ui.btn && ui.btnId && !instById(ui.btnId)) { ui.btn = null; ui.label = null; ui.btnId = null; ui.labelId = null; }
      if (!ui.btn) {
        if (!root.instance_create_layer || !root.YYASSET_REF) return;
        var bid = root.instance_create_layer(0, 0, 'Instances', root.YYASSET_REF(40));
        var lid = root.instance_create_layer(0, 0, 'Instances', root.YYASSET_REF(73));
        var b = instById(bid), l = instById(lid);
        ui.btnId = bid; ui.labelId = lid; ui.btn = b; ui.label = l;
        if (b) {
          b.x = 76; b.y = 46;
          b.visible = true; b.gmlactive = true;
          b.gmltext = isProSetup() ? nflLabel(getNflSB()) : sbLabel(getSB());
          b.gmlonClickAction = function () {
            var pro = isProSetup();
            if (pro) cycleNflSB(); else cycleSB();
            if (ui.btn) ui.btn.gmltext = pro ? nflLabel(getNflSB()) : sbLabel(getSB());
          };
        }
        if (l) {
          l.x = 68; l.y = 62;
          l.visible = true;
          l.gmldraw_box = false; l.gmlhalign = 2;
          l.image_xscale = 1; l.image_yscale = 1;
          l.gmltext = 'SCOREBUG';
        }
      }
      if (ui.btn) {
        var proSetup = isProSetup();
        var want = proSetup ? nflLabel(getNflSB()) : sbLabel(getSB());
        if (ui.btn.gmltext !== want) ui.btn.gmltext = want;
        ui.btn.visible = true; ui.btn.gmlactive = true;
      }
      ui.lastRoom = name;
    } catch (_) {}
  }
  setInterval(exhOptionsUI, 120);
  setInterval(scorebugApply, 300);

  root.__rbcLocalModsApi = {
    getScorebug: getSB, setScorebug: setSB, cycleScorebug: cycleSB,
    getNflScorebug: getNflSB, setNflScorebug: setNflSB, cycleNflScorebug: cycleNflSB,
    isProSetup: isProSetup, isProMatch: isProMatch,
    quarterValues: Q_VALUES, qLabel: qLabel,
    exhUI: function () { return { btnId: ui.btnId, labelId: ui.labelId, text: ui.btn ? ui.btn.gmltext : null }; }
  };
})(typeof window !== 'undefined' ? window : this);
