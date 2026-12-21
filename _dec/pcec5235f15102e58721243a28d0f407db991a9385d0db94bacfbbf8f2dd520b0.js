/*
 * Title screen: the first thing players see, before the game starts.
 *
 * Replaces the old welcome popup. It holds the game until the player taps
 * TAP TO START, which is also the first user gesture (audio unlocks on it).
 * Below it sit KO-FI, DISCORD and GET THE APP.
 *
 * Contract with index.html: the inline script there creates
 * window.RBC27SupportReady (GameMaker_Init waits for it) and passes its
 * resolver here through RBC27Title.mount(done). The root keeps the id
 * #rbc27-support and TAP TO START is its first <button>, so the tools that
 * skip the welcome screen (tools/serve.cjs, tools/fingerprint.cjs) still work.
 *
 * GET THE APP:
 *  - hidden inside the apps (window.RBC27App, or the app user agents) and in
 *    an iPhone Home Screen web app, which is already the recommended setup;
 *  - only shown once /beta/app-version.json says "public": true (set it
 *    in apps/version.json after the first release is published), so the
 *    site never links to downloads that don't exist yet;
 *  - opens a page for the detected device, with the other platforms beside
 *    it. iPhone points to Add to Home Screen first; the unsigned .ipa sits
 *    behind ADVANCED: SIDELOAD.
 * Release file names come from apps/desktop/package.json (artifactName) and
 * .github/workflows/apps.yml.
 *
 * Built on ui-kit.js (stage, frames, buttons), loaded in <head>.
 */
(function () {
  "use strict";
  var KOFI = "https://ko-fi.com/thefloridamancustoms";
  var DISCORD = "https://discord.gg/wmXmG7zDSy";
  var UA = navigator.userAgent || "";

  var DEVICES = {
    android: { name: "ANDROID", file: function (v) { return "RBC27-Android-" + v + ".apk"; }, button: "DOWNLOAD APK",
      note: "ALLOW UNKNOWN APPS<br>WHEN ANDROID ASKS" },
    iphone: { name: "IPHONE", file: function (v) { return "RBC27-iOS-" + v + "-unsigned.ipa"; } },
    windows: { name: "WINDOWS", file: function (v) { return "RBC27-Windows-" + v + "-setup.exe"; }, button: "DOWNLOAD FOR WINDOWS",
      note: "IF WINDOWS WARNS YOU:<br>MORE INFO, THEN RUN ANYWAY" },
    mac: { name: "MAC", file: function (v) { return "RBC27-macOS-" + v + ".dmg"; }, button: "DOWNLOAD FOR MAC",
      note: "IF MAC BLOCKS IT: SETTINGS,<br>PRIVACY, THEN OPEN ANYWAY" },
    linux: { name: "LINUX", file: function (v) { return "RBC27-Linux-" + v + ".AppImage"; }, button: "DOWNLOAD APPIMAGE",
      note: "MAKE IT EXECUTABLE,<br>THEN RUN IT" }
  };
  var ORDER = ["android", "iphone", "windows", "mac", "linux"];

  function detect() {
    if (/Android/i.test(UA)) return "android";
    if (/iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1)) return "iphone";
    if (/Windows/i.test(UA)) return "windows";
    if (/Macintosh|Mac OS X/i.test(UA)) return "mac";
    if (/Linux|X11|CrOS/i.test(UA)) return "linux";
    return null;
  }
  function insideApp() {
    if (window.RBC27App || /RBC27App|Electron/i.test(UA)) return true;
    var standalone = navigator.standalone === true;
    try { standalone = standalone || matchMedia("(display-mode: standalone)").matches; } catch (_) {}
    return standalone && detect() === "iphone";
  }

  var CSS = [
    "#rbc27-support{z-index:2147483647;display:flex}",
    "#rbc27-support .rt-tfm{text-align:center;color:#e8c86a}",
    "#rbc27-support .rt-title{display:flex;align-items:center;justify-content:center;gap:calc(var(--rbc-gp)*10);font-size:calc(var(--rbc-gp)*24);letter-spacing:calc(var(--rbc-gp)*3)}",
    "#rbc27-support .rt-name{display:flex;flex-direction:column;align-items:center;line-height:1}",
    "#rbc27-support .rt-name span+span{font-size:calc(var(--rbc-gp)*15);letter-spacing:calc(var(--rbc-gp)*2);margin-top:calc(var(--rbc-gp)*3)}",
    "#rbc27-support .rt-name b{color:#ffd23f;font-weight:normal}",
    "#rbc27-support .rt-start{appearance:none;-webkit-appearance:none;border:0;margin:0;padding:0;cursor:pointer;font:inherit;color:#fff;" +
      "font-size:calc(var(--rbc-gp)*26);letter-spacing:calc(var(--rbc-gp)*2);text-shadow:calc(var(--rbc-gp)*-2) calc(var(--rbc-gp)*2) 0 #000;" +
      "background:repeating-linear-gradient(90deg,#3d8f3a 0 calc(var(--rbc-gp)*29),#fff 0 calc(var(--rbc-gp)*30));touch-action:manipulation}",
    "#rbc27-support .rt-start:focus-visible{outline:calc(var(--rbc-gp)*2) solid #e8c86a;outline-offset:calc(var(--rbc-gp)*2)}",
    "#rbc27-support .rt-start span{animation:rt-blink 1.2s steps(1) infinite}",
    "@keyframes rt-blink{50%{opacity:.35}}",
    "@media (prefers-reduced-motion:reduce){#rbc27-support .rt-start span{animation:none}}",
    "#rbc27-support .rt-sm{color:#969aa2;text-align:center;line-height:calc(var(--rbc-gp)*11)}",
    "#rbc27-support .rt-txt{text-align:center;line-height:calc(var(--rbc-gp)*12)}",
    "#rbc27-support .rt-left{text-align:left}",
    "#rbc27-support .rt-gold{color:#e8c86a}",
    "#rbc27-support .rbc-ui-btn.kofi{--rbc-ui-fill:#c94f4c}",
    "#rbc27-support .rbc-ui-btn.discord{--rbc-ui-fill:#4752c4}",
    "#rbc27-support .rbc-ui-btn.app{--rbc-ui-fill:#b59e65}",
    "#rbc27-support .rbc-ui-btn.big{font-size:calc(var(--rbc-gp)*11)}",
    "#rbc27-support a.rbc-ui-btn{text-decoration:none;color:#fff}",
    "#rbc27-support [hidden]{display:none!important}"
  ].join("");

  var UI, at, root, stage, app = null, view = "title", picked = null, sideload = false, done = null;

  function link(label, href, cls, style) {
    return '<a class="rbc-ui-btn' + (cls ? " " + cls : "") + '" href="' + UI.esc(href) + '" target="_blank" rel="noopener noreferrer" style="' + style + '">' + label + "</a>";
  }

  function titleView() {
    return '<button type="button" class="rt-start" data-act="start" style="' + at(0, 100, 480, 64) + '"><span>TAP TO START</span></button>' +
      '<div class="rt-tfm" style="' + at(0, 20, 480, 10) + '">TFM\'S</div>' +
      '<div class="rt-title" style="' + at(0, 36, 480, 40) + '"><span class="rt-name"><span>RETRO BOWL</span><span>COLLEGE <b>27</b></span></span></div>';
  }

  function fileUrl(key) {
    var base = String(app.download).replace(/\/latest\/?$/, "");
    return base + "/download/app-v" + app.version + "/" + DEVICES[key].file(app.version);
  }

  function deviceBody(key) {
    if (key === "iphone" && !sideload) {
      return '<div class="rt-txt rt-gold" style="' + at(24, 58, 204, 12) + '">BEST: ADD TO HOME SCREEN</div>' +
        '<div class="rt-txt rt-left" style="' + at(34, 76, 194, 50) + '">1. OPEN THIS PAGE IN SAFARI<br>2. TAP THE SHARE BUTTON<br>3. TAP ADD TO HOME SCREEN<br>4. PLAY FROM THE NEW ICON</div>' +
        '<div class="rt-sm" style="' + at(24, 136, 204, 12) + '">FULL SCREEN, ALWAYS UP TO DATE</div>' +
        UI.button("ADVANCED: SIDELOAD", { attrs: { "data-act": "sideload", style: at(38, 172, 176, 26) } });
    }
    if (key === "iphone") {
      return '<div class="rt-txt" style="' + at(24, 58, 204, 72) + '">UNSIGNED APP FOR<br>ALTSTORE OR SIDELOADLY<br><span class="rt-gold">NEEDS A COMPUTER, AND<br>RE-SIGNING EVERY 7 DAYS</span></div>' +
        link("DOWNLOAD IPA", fileUrl(key), "app big", at(38, 136, 176, 30)) +
        '<div class="rt-sm" style="' + at(24, 176, 204, 24) + '"><span data-act="steps" style="cursor:pointer">BACK TO HOME SCREEN STEPS</span></div>';
    }
    var d = DEVICES[key];
    return '<div class="rt-txt" style="' + at(24, 58, 204, 72) + '">PLAYS OFFLINE<br>LOADS FASTER, FULL SCREEN<br>UPDATES ITSELF<br><span class="rt-gold">EXPORT SAVES TO MOVE THEM</span></div>' +
      link(d.button, fileUrl(key), "app big", at(38, 136, 176, 30)) +
      '<div class="rt-sm" style="' + at(24, 176, 204, 24) + '">' + d.note + "</div>";
  }

  function appView() {
    var here = detect();
    var key = picked || here || "android";
    var label = (key === here ? "THIS DEVICE: " : "") + DEVICES[key].name;
    var others = ORDER.filter(function (k) { return k !== key; });
    var grid = others.map(function (k, i) {
      return UI.button(DEVICES[k].name, { attrs: { "data-device": k, style: at(264 + (i % 2) * 98, 62 + Math.floor(i / 2) * 36, 90, 26) } });
    }).join("");
    return UI.header("GET THE APP", { badges: false }) +
      '<div class="rbc-ui-frame" style="' + at(14, 44, 224, 170) + '"><div class="rbc-ui-ft"><span>' + label + "</span></div></div>" +
      deviceBody(key) +
      '<div class="rbc-ui-frame" style="' + at(250, 44, 216, 170) + '"><div class="rbc-ui-ft"><span>OTHER DEVICES</span></div></div>' + grid +
      '<div class="rt-sm" style="' + at(260, 140, 196, 60) + '">SAME GAME AS THE SITE<br>FIRST LAUNCH GETS EVERY<br>STADIUM (ABOUT 600 MB)</div>' +
      UI.icon("back", { label: "Back", attrs: { "data-act": "back" }, style: at(8, 232, 32, 31) }) +
      UI.button("PLAY IN BROWSER", { attrs: { "data-act": "start", style: at(300, 234, 166, 26) } });
  }

  function render() {
    stage.innerHTML = view === "app" ? appView() : titleView();
    if (view === "title") showVersion();
  }

  var versionText = "";
  function showVersion() {
    var el = document.getElementById("rt-version");
    if (el) el.textContent = versionText;
  }

  // Keys work without focusing anything first: Enter / Space start the game
  // (unless a link or button inside has focus), Escape leaves GET THE APP.
  function onKey(e) {
    if (!done) return;
    var inside = e.target && e.target.closest && e.target.closest("#rbc27-support a, #rbc27-support button:not(.rt-start)");
    if (view === "title" && (e.key === "Enter" || e.key === " ") && !inside) { e.preventDefault(); e.stopPropagation(); start(); }
    else if (view === "app" && e.key === "Escape") { e.preventDefault(); e.stopPropagation(); view = "title"; render(); }
  }

  function start() {
    if (!done) return;
    var finish = done;
    done = null;
    window.removeEventListener("keydown", onKey, true);
    root.remove();
    finish();
  }

  function onClick(e) {
    var t = e.target.closest ? e.target.closest("[data-act],[data-device]") : null;
    if (!t) return;
    var act = t.getAttribute("data-act");
    if (t.hasAttribute("data-device")) { picked = t.getAttribute("data-device"); sideload = false; render(); }
    else if (act === "start") start();
    else if (act === "app") { view = "app"; picked = null; sideload = false; render(); }
    else if (act === "back") { view = "title"; render(); }
    else if (act === "sideload") { sideload = true; render(); }
    else if (act === "steps") { sideload = false; render(); }
  }

  function mount(resolve) {
    // A career slot reload is a continuation of the user's prior Start
    // gesture, not a fresh visit. The home screen owns the loading overlay.
    try { if(window.sessionStorage.getItem("rbc27-loading-career")==="1"){resolve();return;} } catch (_) {}
    UI = window.RBC27UI;
    at = UI.at;
    done = resolve;
    var style = document.createElement("style");
    style.textContent = CSS;
    document.head.appendChild(style);
    root = document.createElement("div");
    root.id = "rbc27-support";
    root.className = "rbc-ui-screen";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "TFM's Retro Bowl College 27");
    stage = document.createElement("div");
    stage.className = "rbc-ui-stage";
    root.appendChild(stage);
    root.addEventListener("click", onClick);
    // Keep taps and keys away from the game underneath.
    ["pointerdown", "pointerup", "touchstart", "touchend", "mousedown", "mouseup", "click", "keydown", "keyup"].forEach(function (type) {
      root.addEventListener(type, function (e) { e.stopPropagation(); });
    });
    window.addEventListener("keydown", onKey, true);
    render();
    document.body.appendChild(root);

    try {
      fetch("/beta/build-info.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (info) {
        if (!info) return;
        versionText = [info.edition, info.commit && String(info.commit).slice(0, 7)].filter(Boolean).join(" • ").toUpperCase();
        showVersion();
      }).catch(function () {});
    } catch (_) {}
    if (!insideApp()) {
      try {
        fetch("/beta/app-version.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (v) {
          if (!v || v.public !== true || !/^\d+\.\d+\.\d+$/.test(String(v.version)) || !/^https:\/\//.test(String(v.download || ""))) return;
          app = { version: String(v.version), download: String(v.download) };
          if (view === "title" && done) render();
        }).catch(function () {});
      } catch (_) {}
    }
  }

  window.RBC27Title = { mount: mount, start: start, detect: detect, insideApp: insideApp };
})();
