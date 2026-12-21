/*
 * RBC27 credits page.
 *
 * Options page 1 gets a native CREDITS button under DRIVE DIRECTION. It
 * opens an HTML page listing the RBC27
 * team, then (page 2) the original New Star Games credits, with Ko-fi and Discord
 * buttons at the bottom.
 *
 * Why the button is made here and not placed in the room: the options room
 * is compiled, so a new button has to be created at runtime. It is created
 * the same way as the LOW POWER MODE button (html5game/mod/gameplay/phases.js), with the
 * stock button object, so it picks up the game's own drawing and click
 * handling.
 *
 * Why the page is HTML: GameMaker text has no wrapping we can reuse. The
 * page follows the game's own layout (ui-kit.js stage): titled frames,
 * plain rows, pages flipped with the edge triangles, buttons only for what
 * you can press.
 *
 * Hub ticker: this file also empties the dynasty hub's scrolling ticker
 * (s_get_ticker_text), whose credits and Ko-fi lines moved to this page.
 *
 * Names: the RBC27 list mirrors the scrolling credits on the options screen
 * (rb_settings_scrolling_credits in RetroBowl.js), edited per Keegan. The
 * New Star Games section is read from the game's own ui_Credits string so it
 * stays identical to the stock credits.
 */
(function () {
  "use strict";
  if (window.RBC27Credits) return;

  const KOFI_URL = "https://ko-fi.com/thefloridamancustoms";
  const DISCORD_URL = "https://discord.gg/wmXmG7zDSy";

  // [role, names]. Edit here to change the page.
  const TEAM = [
    ["CREATOR & PROJECT LEAD", ["OWEN C (TFM)"]],
    ["DEVELOPER", ["KEE WHI"]],
    ["FIELD DESIGNS", ["TFM", "OSCAR", "BINZERS", "THOMAS EDWARD BRADY JR.", "VUBBZ", "KLUKE", "VONNODUNNO", "WEISHARKK", "MMKEY0", "CODE6544", "COPYRIGHTACUNA", "DOMINICGUYZ"]],
    ["SCOREBUGS", ["TFM", "JJ"]],
    ["ROSTER TEAM", ["ZGOTTHEYNSWITCH", "RILEY_88", "PB SANDWICH", "GT GUY", "LJ8787", "BTOONTOPFR", "BEAR DOWN",
      "DA SQUIRRELS", "OFFICERSAAVEDRA12", "506794H", "THE_PHENOM", "JUST A REGULAR GUY", "THAT ONE CHUD"]],
  ];
  // Tapping this name 7 times toggles the debug overlay. The toggle itself
  // lives in html5game/mod/tools/debug-overlay.js; this page only marks the
  // name with data-rbc-debug-tap.
  const DEBUG_TAP_NAME = "KEE WHI";
  // Used only if the game's ui_Credits string can't be read.
  const NSG_FALLBACK = "Design & Code by Simon Read *** Art by @pixelnfl *** Music by Heatley Bros *** " +
    "College edition by Five Aces Publishing (Mark Baldwin, Jaime Barrachina Verdia, Andy Clitheroe, John Dennis, " +
    "Mark Dimond, Jason Gee, Paul Kilburn, Mario Savoia, Chris Welsh), John Holden *** " +
    "Also a huge thank you to Will Thompson and all the league organizers and players!";

  // Options room layout, in room pixels (480 wide).
  const TITLE_ID = 100290;   // "OPTIONS" title; lives as long as the room does
  const DRIVE_ID = 100293;   // DRIVE DIRECTION button, page 1
  const SCANLINES_ID = 100278; // mobile-only button that sits under DRIVE DIRECTION
  const BUTTON_OBJ = 0x14;   // stock text button (same as LOW POWER MODE)
  const SLOTS = [[241, 128], [241, 168]];

  // ---------------------------------------------------------------- styles
  // Native layout on the ui-kit stage: two framed pages (RBC 27, then the
  // original game) flipped with the edge triangles, like the League pages.
  const UI = window.RBC27UI;
  const at = UI.at, gp = UI.gp;
  const css = document.createElement("style");
  css.textContent = [
    "#rbc-credits{--rbc-ui-fill:#0b3069;z-index:99991}",
    "#rbc-credits .rbc-rows{display:grid;grid-template-columns:" + gp(118) + " 1fr;column-gap:" + gp(8) + ";row-gap:" + gp(4) + ";line-height:" + gp(11) + ";align-content:start;overflow-y:auto;overflow-x:hidden}",
    "#rbc-credits .rbc-role{color:#e8c86a}",
    "#rbc-credits .rbc-wide{grid-column:1/-1;color:#969aa2}",
    "#rbc-credits [data-rbc-debug-tap]{display:inline-block;padding:12px 18px;margin:-12px -18px;touch-action:manipulation;cursor:default}",
  ].join("");

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const nameHtml = (n) => n === DEBUG_TAP_NAME ? '<span data-rbc-debug-tap>' + esc(n) + "</span>" : esc(n);

  const root = document.createElement("div");
  root.id = "rbc-credits";
  root.className = "rbc-ui-screen";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", "Credits");

  let page = 0, pages = [];
  // Page 1: the RBC27 team. Page 2: the game's own credits, each "*** " part
  // split at " by " into role and names where it has one.
  function buildPages(nsgText) {
    const team = TEAM.map(([role, names]) =>
      '<div class="rbc-role">' + esc(role === "CREATOR & PROJECT LEAD" ? "CREATOR" : role) + "</div><div>" + names.map(nameHtml).join(", ") + "</div>").join("");
    const nsg = String(nsgText || NSG_FALLBACK).split(/\s*\*{3}\s*/).filter(Boolean).map((line) => {
      const t = line.trim().toUpperCase(), i = t.indexOf(" BY ");
      if (i > 0 && i < 30) return '<div class="rbc-role">' + esc(t.slice(0, i)) + "</div><div>" + esc(t.slice(i + 4)) + "</div>";
      return '<div class="rbc-wide">' + esc(t) + "</div>";
    }).join("");
    pages = [
      { title: "RBC 27", body: team },
      { title: "ORIGINAL GAME", body: '<div class="rbc-role">ORIGINAL</div><div>RETRO BOWL COLLEGE BY NEW STAR GAMES</div>' + nsg },
    ];
  }
  function render() {
    const p = pages[page];
    root.innerHTML =
      '<div class="rbc-ui-stage">' + UI.header("CREDITS") +
        '<div class="rbc-ui-frame" style="' + at(14, 44, 452, 178) + '"><div class="rbc-ui-ft"><span>' + p.title + " (" + (page + 1) + "/" + pages.length + ")</span></div></div>" +
        '<div class="rbc-rows" style="' + at(26, 56, 428, 160) + '">' + p.body + "</div>" +
        '<button type="button" class="rbc-ui-tri rbc-ui-l" data-act="prev" aria-label="Previous page" style="' + at(0, 122) + '"' + (page > 0 ? "" : " disabled") + "></button>" +
        '<button type="button" class="rbc-ui-tri rbc-ui-r" data-act="next" aria-label="Next page" style="' + at(466, 122) + '"' + (page < pages.length - 1 ? "" : " disabled") + "></button>" +
        UI.icon("back", { label: "Back", attrs: { "data-act": "back", style: at(5, 230, 32, 31) } }) +
        UI.button("KO-FI", { attrs: { "data-act": "kofi", style: at(254, 232, 100, 30) } }) +
        UI.button("DISCORD", { attrs: { "data-act": "discord", style: at(362, 232, 100, 30) } }) +
      "</div>";
  }

  let visible = false;
  function open(nsgText) {
    if (!css.isConnected) document.head.appendChild(css);
    if (!root.isConnected) document.body.appendChild(root);
    buildPages(nsgText);
    page = 0;
    render();
    visible = true;
    root.style.display = "flex";
    const back = root.querySelector('[data-act="back"]');
    if (back) back.focus({ preventScroll: true });
  }
  function close() {
    visible = false;
    root.style.display = "none";
  }

  function openLink(url) {
    // url_open_ext is the runner's own opener (handles the Android wrapper);
    // fall back to a plain new tab.
    try { if (typeof window.url_open_ext === "function") return window.url_open_ext(url, "_blank"); } catch (_) {}
    window.open(url, "_blank", "noopener");
  }

  root.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-act]");
    if (!b) return;
    if (b.dataset.act === "prev" || b.dataset.act === "next") { page += b.dataset.act === "next" ? 1 : -1; render(); return; }
    if (b.dataset.act === "kofi") openLink(KOFI_URL);
    else if (b.dataset.act === "discord") openLink(DISCORD_URL);
    else close();
  });

  // While the page is up, keys belong to it, not the game underneath.
  for (const type of ["keydown", "keyup", "keypress"]) {
    window.addEventListener(type, (e) => {
      if (!visible) return;
      e.stopImmediatePropagation();
      if (type === "keydown" && (e.key === "Escape" || e.key === "Backspace")) { e.preventDefault(); close(); }
    }, true);
  }

  // ----------------------------------------------------- native button
  function inst(id) {
    try { return window.yyInst(null, null, id) || null; } catch (_) { return null; }
  }
  function layerShown(o) {
    try { return !!o && o.visible !== false && window.layer_get_visible(o.layer); } catch (_) { return false; }
  }
  function onClick(_inst, _other) {
    let text = null;
    try { text = window.gml_Script_s_str(_inst, _other, "ui_Credits"); } catch (_) {}
    open(typeof text === "string" && text.indexOf("***") >= 0 ? text : null);
  }
  function update() {
    if (!window.rb_options_ready) return;
    const title = inst(TITLE_ID);
    if (!title) return;
    const show = window.rb_options_page === 0;
    let button = title.rbCreditsButton;
    if (show && !button) {
      // Take the first slot under DRIVE DIRECTION that no platform button uses.
      const scan = inst(SCANLINES_ID);
      const [x, y] = layerShown(scan) ? SLOTS[1] : SLOTS[0];
      const id = window.instance_create_layer(x, y, "Instances", window.YYASSET_REF(BUTTON_OBJ));
      button = title.rbCreditsButton = window.yyInst(title, null, id);
      if (!button) return;
      button.gmltext = "CREDITS";
      button.gmlonClickAction = onClick;
      // Match the DRIVE DIRECTION button's width.
      const drive = inst(DRIVE_ID);
      if (drive && drive.sprite_width > 0 && button.sprite_width > 0)
        button.image_xscale = button.image_xscale * drive.sprite_width / button.sprite_width;
    }
    if (!button) return;
    button.visible = show;
    button.gmlactive = show;
    if (!show) button.gmlclicked = false;
  }

  // The runner caches obj_options' Step handler, so swap it in JSON_game too
  // (same approach as html5game/mod/gameplay/phases.js).
  const oldStep = window.gml_Object_obj_options_Step_0;
  if (typeof oldStep === "function") {
    window.gml_Object_obj_options_Step_0 = function () {
      const result = oldStep.apply(this, arguments);
      try { update(); } catch (err) { console.warn("[RBC27 Credits]", err); }
      return result;
    };
    if (window.JSON_game && Array.isArray(window.JSON_game.GMObjects))
      window.JSON_game.GMObjects.forEach((o) => {
        if (o && o.pName === "obj_options") o.StepNormalEvent = window.gml_Object_obj_options_Step_0;
      });
  }

  // The dynasty hub's native ticker cycled the credits line, the Ko-fi line
  // and tips. The credits and Ko-fi now live on this page, and the long lines
  // wrapped onto the hub's bottom buttons, so the ticker shows nothing.
  // s_get_ticker_text is only called by the hub (obj_home create/step).
  if (window.RBC27 && typeof window.RBC27.hook === "function")
    window.RBC27.hook("s_get_ticker_text", "menus/credits", () => () => "");

  // link("kofi" | "discord"): the home screen's EXTRAS tab opens the same links.
  const link = (name) => openLink(name === "discord" ? DISCORD_URL : KOFI_URL);
  window.RBC27Credits = { open: () => open(null), close, link, get visible() { return visible; } };
})();
