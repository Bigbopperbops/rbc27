/*
 * RBC27 career text: college words for the engine's pro QB mode.
 *
 * With qb_mode on, the engine swaps its override strings file to
 * LanguageUS_QB.txt (pro QB words), which the college build never shipped,
 * and drops the college strings. In a career this file loads the college file
 * there instead, then ours on top (html5game/LanguageUS_QB.txt: college QB
 * news, dilemmas, labels such as NIL for salary). Dilemmas and news are
 * picked by scanning those files for a tag, so ours is scanned as well. The
 * title the engine sets in code ("Retro Bowl MVP") goes back to college.
 *
 * Owns (RBC27.hook): s_select_override_lang_file, s_co_load_strings,
 * s_add_tag_matches_to_list, s_update_game_title.
 */
(function (root) {
  'use strict';
  if (!root || !root.RBC27 || !root.RBC27Career || root.RBC27CareerText) return;
  var RBC27 = root.RBC27, C = root.RBC27Career, OWNER = 'career/career-text';
  var QB_TEXT = 'QB', TITLE = 'Retro Bowl College';

  function careerText() { var m = C.master(); return !!(m && m.gmlqb_mode && m.gmlco_mode); }
  function langFile(inst, other, mode) {
    var lang = 'US';
    try { lang = root.gml_Script_s_select_lang(inst, other); } catch (_) {}
    return 'Language' + lang + '_' + mode + '.txt';
  }
  RBC27.hook('s_select_override_lang_file', OWNER, function (native) {
    return function (inst, other) {
      return careerText() ? langFile(inst, other, 'CO') : native.apply(this, arguments);
    };
  });
  RBC27.hook('s_co_load_strings', OWNER, function (native) {
    return function (inst, other, map) {
      var r = native.apply(this, arguments);
      if (careerText()) {
        try { root.gml_Script_s_load_language_file(inst, other, map, langFile(inst, other, QB_TEXT)); } catch (e) { C.warn('text', e); }
      }
      return r;
    };
  });
  RBC27.hook('s_add_tag_matches_to_list', OWNER, function (native) {
    return function (inst, other, list, tag, file) {
      var r = native.apply(this, arguments);
      try {
        if (careerText() && file === langFile(inst, other, 'CO')) {
          var args = Array.prototype.slice.call(arguments);
          args[4] = langFile(inst, other, QB_TEXT);
          native.apply(this, args);
        }
      } catch (e) { C.warn('tags', e); }
      return r;
    };
  });
  RBC27.hook('s_update_game_title', OWNER, function (native) {
    return function (inst, other) {
      var r = native.apply(this, arguments);
      try {
        var g = root.global;
        if (careerText() && g && g.gmlg_m != null)
          root.struct_set_from_hash(root.yyInst(inst, other, g.gmlg_m).gmllangdata, root.variable_get_hash('game_Title'), TITLE);
      } catch (e) { C.warn('title', e); }
      return r;
    };
  });

  root.RBC27CareerText = {owner: OWNER};
})(typeof window !== 'undefined' ? window : globalThis);
