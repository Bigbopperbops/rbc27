/*
 * Compact snapshot wire format for online Head to Head (the "ns2" packet).
 *
 * The host sends the guest a snapshot of the field up to ~20 times a second
 * (online/head2head-gameplay.js sendState). The original packet was verbose
 * JSON: 23 fields per player with full float precision, plus the whole
 * scoreboard/menu/HUD block every time, about 3-4.5 KB. That is 3-4 network
 * packets per snapshot on an unreliable channel, so losing any one fragment
 * loses the whole snapshot, and on a slow phone link they queue up behind
 * each other (the away player's lag).
 *
 * ns2 keeps the guest's view identical but sends:
 *   - positions as integers in tenths of a pixel (no 15-digit floats);
 *   - the per-player fields that don't move during a play (side, number,
 *     body type, position, colour, native id...) as a roster block, only when
 *     it changes (for a few frames in a row) and every ROSTER_RESEND_MS so
 *     a lost packet heals;
 *   - the scoreboard/menu/HUD block ("meta") the same way; the game clock
 *     ticks too often for that, so it rides in every frame;
 *   - nothing at all while the field is frozen (presnap, dead ball) except a
 *     keepalive every IDLE_RESEND_MS.
 * decode() rebuilds the exact native-state object the guest already reads,
 * so the guest's renderer, interpolation and rules code are unchanged.
 *
 * Plain code (no GameMaker), tested in tests/h2h-wire.test.cjs.
 *
 * Owns: nothing (head2head-gameplay.js calls encode/decode).
 * Online: both. The HOST's toggle decides, and only once the guest's
 *   native-client-ready says it reads ns2 (an older guest keeps the old
 *   packets).
 * Debug toggle: compactNet (shipped on; the toggle is an off-switch).
 */
(function (root) {
  'use strict';
  var ROSTER_RESEND_MS = 1000, META_RESEND_MS = 1000, IDLE_RESEND_MS = 250, BURST = 3;
  // Fields of a player row (see sendState) that stay put during a play.
  var STATIC = [0, 1, 11, 14, 16, 17, 18, 19, 20];
  // Fields carried in every frame, with their scale (value * scale, rounded).
  // Depth (15) is sent as its difference from the native -y*10 default.
  // Speeds (4, 5) are not sent: the guest replays positions with speed 0.
  var DYNAMIC = [[2, 10], [3, 10], [6, 10], [7, 1], [8, 10],
    [9, 10], [10, 1], [12, 1], [13, 1], [21, 10]];
  var FRAME_KEYS = {type: 1, seq: 1, time: 1, players: 1, ball: 1, view: 1, routes: 1, kick: 1, remaining: 1, puntUi: 1, aim: 1, minutes: 1, seconds: 1};

  function num(v, d) { v = Number(v); return Number.isFinite(v) ? v : (d === undefined ? 0 : d); }
  function q(v, s) { return Math.round(num(v) * s); }
  function uq(v, s) { return num(v) / s; }
  function depthDelta(depth, y) { var d = Math.round(num(depth, -num(y) * 10) + num(y) * 10); return d; }

  function packPlayer(p) {
    var out = [];
    for (var i = 0; i < DYNAMIC.length; i++) out.push(q(p[DYNAMIC[i][0]], DYNAMIC[i][1]));
    out.push(depthDelta(p[15], p[3]));
    out.push(p[22] === false ? 0 : 1);
    return out;
  }
  function unpackPlayer(stat, dyn) {
    var p = new Array(23);
    p[4] = 0; p[5] = 0;
    for (var i = 0; i < STATIC.length; i++) p[STATIC[i]] = stat[i];
    for (var j = 0; j < DYNAMIC.length; j++) p[DYNAMIC[j][0]] = uq(dyn[j], DYNAMIC[j][1]);
    p[15] = -p[3] * 10 + num(dyn[DYNAMIC.length]);
    p[22] = dyn[DYNAMIC.length + 1] !== 0;
    return p;
  }
  // Ball row: [x,y,height,state,velocity,direc,rotation,holderSide,holderNum,
  //   hidden,sprite,image,depth,xscale,yscale,angle]
  function packBall(b) {
    if (!b) return null;
    return [q(b[0], 10), q(b[1], 10), q(b[2], 10), num(b[3]), q(b[4], 100), q(b[5], 10),
      q(b[6], 10), num(b[7], -1), num(b[8], -1), b[9] ? 1 : 0, num(b[10], -1), q(b[11], 100),
      depthDelta(b[12], b[1]), q(b[13], 100), q(b[14], 100), q(b[15], 10)];
  }
  function unpackBall(b) {
    if (!b) return null;
    var y = uq(b[1], 10);
    return [uq(b[0], 10), y, uq(b[2], 10), b[3], uq(b[4], 100), uq(b[5], 10), uq(b[6], 10),
      b[7], b[8], b[9] === 1, b[10], uq(b[11], 100), -y * 10 + num(b[12]), uq(b[13], 100),
      uq(b[14], 100), uq(b[15], 10)];
  }
  function roundDeep(v) {
    if (typeof v === 'number') return Number.isFinite(v) ? Math.round(v * 10) / 10 : v;
    if (Array.isArray(v)) return v.map(roundDeep);
    if (v && typeof v === 'object') {
      var o = {};
      for (var k in v) if (Object.prototype.hasOwnProperty.call(v, k)) o[k] = roundDeep(v[k]);
      return o;
    }
    return v;
  }

  // One encoder per match on the host.
  function encoder() {
    var metaSeq = 0, metaJson = '', metaAt = -Infinity, metaBurst = 0;
    var rosterSeq = 0, rosterJson = '', rosterAt = -Infinity, rosterBurst = 0;
    var lastMotion = '', lastSentAt = -Infinity;
    return {
      // Returns the packet to send, or null when nothing worth sending changed.
      // force: a transition the guest must see now (always sends meta too).
      encode: function (state, now, force) {
        now = num(now, num(state.time));
        var meta = {}, k;
        for (k in state) if (Object.prototype.hasOwnProperty.call(state, k) && !FRAME_KEYS[k]) meta[k] = state[k];
        var mj = JSON.stringify(meta);
        if (mj !== metaJson) { metaJson = mj; metaSeq++; metaBurst = BURST; }
        var players = state.players || [];
        var stat = players.map(function (p) { return STATIC.map(function (i) { return p[i]; }); });
        var rj = JSON.stringify(stat);
        if (rj !== rosterJson) { rosterJson = rj; rosterSeq++; rosterBurst = BURST; }
        var pk = {type: 'ns2', seq: state.seq, time: Math.round(num(state.time)), mq: metaSeq, rq: rosterSeq};
        var v = state.view || {};
        pk.v = [q(v.x, 10), q(v.y, 10), Math.round(num(v.w)), Math.round(num(v.h))];
        pk.p = players.map(packPlayer);
        pk.b = packBall(state.ball);
        pk.c = [num(state.minutes), num(state.seconds)];
        if (state.remaining) pk.r = Math.round(num(state.remaining) / 100);
        if (state.kick) pk.k = roundDeep(state.kick);
        if (state.puntUi) pk.u = roundDeep(state.puntUi);
        if (state.aim) pk.a = roundDeep(state.aim);
        if (Array.isArray(state.routes) && state.routes.length) pk.rt = roundDeep(state.routes);
        var motion = JSON.stringify([pk.v, pk.p, pk.b, pk.c, pk.r, pk.k, pk.u, pk.a, pk.rt, metaSeq, rosterSeq]);
        var sendMeta = force || metaBurst > 0 || now - metaAt >= META_RESEND_MS;
        var sendRoster = force || rosterBurst > 0 || now - rosterAt >= ROSTER_RESEND_MS;
        if (!force && motion === lastMotion && now - lastSentAt < IDLE_RESEND_MS) return null;
        lastMotion = motion; lastSentAt = now;
        if (sendMeta) { pk.m = meta; metaAt = now; if (metaBurst > 0) metaBurst--; }
        if (sendRoster) { pk.ro = stat; rosterAt = now; if (rosterBurst > 0) rosterBurst--; }
        return pk;
      }
    };
  }

  // One decoder per match on the guest. Returns a native-state object, or
  // null until the meta and roster that frame depends on have arrived.
  function decoder() {
    var metas = {}, rosters = {};
    function keep(store, seq, value) {
      store[seq] = value;
      for (var s in store) if (Number(s) < seq - 8) delete store[s];
    }
    return {
      decode: function (pk) {
        if (!pk || pk.type !== 'ns2') return null;
        if (pk.m) keep(metas, pk.mq, pk.m);
        if (pk.ro) keep(rosters, pk.rq, pk.ro);
        var meta = metas[pk.mq], stat = rosters[pk.rq];
        if (!meta || !stat || stat.length !== (pk.p || []).length) return null;
        var state = {}, k;
        for (k in meta) if (Object.prototype.hasOwnProperty.call(meta, k)) state[k] = meta[k];
        state.type = 'native-state';
        state.seq = pk.seq; state.time = pk.time;
        var v = pk.v || [0, 0, 0, 0];
        state.view = {x: uq(v[0], 10), y: uq(v[1], 10), w: v[2], h: v[3]};
        state.players = (pk.p || []).map(function (d, i) { return unpackPlayer(stat[i], d); });
        state.ball = unpackBall(pk.b);
        var clock = pk.c || [0, 0];
        state.minutes = clock[0]; state.seconds = clock[1];
        state.remaining = num(pk.r) * 100;
        state.kick = pk.k || null;
        state.puntUi = pk.u || null;
        state.aim = pk.a || null;
        state.routes = pk.rt || [];
        return state;
      }
    };
  }

  if (root && root.RBC27) {
    root.RBC27.knobs('Online (test)', [
      {key: 'compactNet', label: 'Online: compact host snapshots (host decides)', toggle: true, on: true, fixed: true}
    ]);
    root.RBC27.feature({id: 'compactNet', area: 'online', name: 'Compact online snapshots',
      default: true, online: 'both'});
  }

  var api = {encoder: encoder, decoder: decoder, VERSION: 2,
    ROSTER_RESEND_MS: ROSTER_RESEND_MS, META_RESEND_MS: META_RESEND_MS, IDLE_RESEND_MS: IDLE_RESEND_MS};
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.RBC27H2HWire = api;
})(typeof window !== 'undefined' ? window : null);
