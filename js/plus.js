// Trigger Rivals - plus: pets, team pings, the custom crosshair, weapon mastery, trophies, best scores, the map vote and the sky (time of day and weather)
(function () {
  'use strict';
  const TR = window.TR, M = TR.M, R = TR.R, World = TR.World, FX = TR.FX, A = TR.audio;
  const S = () => TR.save.data, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cash = (n) => '$' + Math.floor(n || 0).toLocaleString('en-US'), num = (n) => Math.floor(n || 0).toLocaleString('en-US');
  const clamp = TR.clamp;
  // counters that only this file keeps
  const px = () => { const s = S(); if (!s.px || typeof s.px !== 'object') s.px = {}; return s.px; };
  const bumpPx = (k, n) => { const p = px(); p[k] = (p[k] || 0) + (n === undefined ? 1 : n); };
  const pay = (n) => { const s = S(), G = TR.G; s.money = (s.money || 0) + n; if (G && G.inMatch) G.earned = (G.earned || 0) + n; };

  // ---------- the custom crosshair ----------
  const XH_SHAPES = [['cross', 'CROSS'], ['dot', 'DOT'], ['circle', 'CIRCLE'], ['tee', 'T'], ['x', 'X'], ['square', 'SQUARE']];
  const XH_COLS = ['#ffffff', '#3dff7a', '#ffe14a', '#4ce6ff', '#ff6bd6', '#ff5a4d', '#ff9a3d'];
  function xh() {
    const s = S();
    if (!s.xh || typeof s.xh !== 'object') s.xh = {};
    const x = s.xh;
    if (!XH_SHAPES.some((q) => q[0] === x.s)) x.s = 'cross';
    if (!(x.c >= 0 && x.c < XH_COLS.length)) x.c = 0;
    if (!(x.z >= 0.5 && x.z <= 2.2)) x.z = 1;
    return x;
  }
  function crossHtml() {
    const x = xh(), c = XH_COLS[x.c | 0], z = x.z, L = Math.round(8 * z), G = Math.round(6 * z), T = z > 1.5 ? 3 : 2, h = T / 2;
    const bar = (l, t, w, hh) => '<i style="left:' + l + 'px;top:' + t + 'px;width:' + w + 'px;height:' + hh + 'px;background:' + c + '"></i>';
    const dot = (d) => '<i style="left:' + (-d / 2) + 'px;top:' + (-d / 2) + 'px;width:' + d + 'px;height:' + d + 'px;border-radius:50%;background:' + c + '"></i>';
    const ring = (d, round) => '<i style="left:' + (-d / 2) + 'px;top:' + (-d / 2) + 'px;width:' + d + 'px;height:' + d + 'px;box-sizing:border-box;background:none;border:' + T + 'px solid ' + c + ';border-radius:' + (round ? '50%' : '2px') + ';box-shadow:0 0 0 1px rgba(0,0,0,.5),inset 0 0 0 1px rgba(0,0,0,.5)"></i>';
    const arms = (top) => (top ? bar(-h, -G - L, T, L) : '') + bar(-h, G, T, L) + bar(-G - L, -h, L, T) + bar(G, -h, L, T);
    if (x.s === 'dot') return dot(Math.round(6 * z));
    if (x.s === 'circle') return ring(Math.round(24 * z), true) + dot(3);
    if (x.s === 'square') return ring(Math.round(20 * z), false) + dot(3);
    if (x.s === 'tee') return arms(false) + dot(3);
    if (x.s === 'x') return '<u style="position:absolute;left:0;top:0;width:0;height:0;transform:rotate(45deg)">' + arms(true) + '</u>';
    return arms(true) + dot(3);
  }

  // ---------- pets: a little friend that follows you around (looks only) ----------
  const W = [0.96, 0.96, 0.98], K = [0.1, 0.1, 0.12], PINK = [1, 0.6, 0.7];
  // each part: [x, y, z, sx, sy, sz, colour, glow, what moves it]  (x right, y up, z back; the nose points to -z)
  const PETS = {
    pup: { name: 'Pup', icon: '\u{1F436}', price: 15000, tip: 'A brown puppy that wags its tail', parts: (() => { const B = [0.66, 0.45, 0.26], D = [0.45, 0.3, 0.17]; return [[0, 0.3, 0, 0.3, 0.26, 0.52, B], [0, 0.5, -0.32, 0.3, 0.28, 0.3, B], [0, 0.44, -0.5, 0.16, 0.14, 0.14, W], [0, 0.48, -0.58, 0.07, 0.06, 0.05, K], [-0.14, 0.62, -0.3, 0.08, 0.2, 0.12, D], [0.14, 0.62, -0.3, 0.08, 0.2, 0.12, D], [-0.08, 0.55, -0.48, 0.05, 0.05, 0.03, K], [0.08, 0.55, -0.48, 0.05, 0.05, 0.03, K], [0, 0.44, 0.3, 0.07, 0.07, 0.24, D, 0, 'wag'], [-0.1, 0.09, -0.18, 0.09, 0.18, 0.09, D, 0, 'legA'], [0.1, 0.09, -0.18, 0.09, 0.18, 0.09, D, 0, 'legB'], [-0.1, 0.09, 0.18, 0.09, 0.18, 0.09, D, 0, 'legB'], [0.1, 0.09, 0.18, 0.09, 0.18, 0.09, D, 0, 'legA']]; })() },
    kit: { name: 'Kitten', icon: '\u{1F431}', price: 15000, tip: 'A grey kitten with a long tail', parts: (() => { const B = [0.62, 0.64, 0.7], D = [0.4, 0.42, 0.48]; return [[0, 0.26, 0, 0.24, 0.22, 0.46, B], [0, 0.44, -0.28, 0.28, 0.24, 0.24, B], [-0.1, 0.6, -0.28, 0.08, 0.1, 0.06, D], [0.1, 0.6, -0.28, 0.08, 0.1, 0.06, D], [-0.07, 0.47, -0.41, 0.05, 0.06, 0.02, [0.4, 0.9, 0.5], 0.4], [0.07, 0.47, -0.41, 0.05, 0.06, 0.02, [0.4, 0.9, 0.5], 0.4], [0, 0.41, -0.41, 0.04, 0.03, 0.02, PINK], [0, 0.46, 0.3, 0.06, 0.34, 0.06, D, 0, 'wag'], [-0.08, 0.08, -0.15, 0.07, 0.16, 0.07, D, 0, 'legA'], [0.08, 0.08, -0.15, 0.07, 0.16, 0.07, D, 0, 'legB'], [-0.08, 0.08, 0.16, 0.07, 0.16, 0.07, D, 0, 'legB'], [0.08, 0.08, 0.16, 0.07, 0.16, 0.07, D, 0, 'legA']]; })() },
    bun: { name: 'Bunny', icon: '\u{1F430}', price: 20000, tip: 'It hops everywhere', hop: 1.8, parts: [[0, 0.24, 0.02, 0.3, 0.3, 0.38, W], [0, 0.46, -0.2, 0.26, 0.24, 0.24, W], [-0.07, 0.72, -0.18, 0.07, 0.3, 0.05, W], [0.07, 0.72, -0.18, 0.07, 0.3, 0.05, W], [-0.07, 0.72, -0.2, 0.04, 0.24, 0.02, PINK], [0.07, 0.72, -0.2, 0.04, 0.24, 0.02, PINK], [-0.07, 0.49, -0.33, 0.04, 0.05, 0.02, K], [0.07, 0.49, -0.33, 0.04, 0.05, 0.02, K], [0, 0.43, -0.33, 0.04, 0.03, 0.02, PINK], [0, 0.3, 0.24, 0.12, 0.12, 0.1, W], [-0.1, 0.05, -0.06, 0.1, 0.1, 0.24, [0.88, 0.88, 0.92]], [0.1, 0.05, -0.06, 0.1, 0.1, 0.24, [0.88, 0.88, 0.92]]] },
    duck: { name: 'Duckling', icon: '\u{1F425}', price: 20000, tip: 'Small, yellow and always in a hurry', parts: (() => { const Y = [1, 0.86, 0.2], O = [1, 0.55, 0.1]; return [[0, 0.24, 0, 0.28, 0.24, 0.36, Y], [0, 0.46, -0.14, 0.22, 0.22, 0.22, Y], [0, 0.43, -0.3, 0.12, 0.05, 0.12, O], [-0.07, 0.5, -0.25, 0.04, 0.05, 0.02, K], [0.07, 0.5, -0.25, 0.04, 0.05, 0.02, K], [-0.16, 0.26, 0.02, 0.04, 0.14, 0.22, [0.95, 0.78, 0.15], 0, 'flap'], [0.16, 0.26, 0.02, 0.04, 0.14, 0.22, [0.95, 0.78, 0.15], 0, 'flap'], [0, 0.34, 0.2, 0.1, 0.1, 0.08, Y], [-0.07, 0.06, -0.02, 0.07, 0.12, 0.1, O, 0, 'legA'], [0.07, 0.06, -0.02, 0.07, 0.12, 0.1, O, 0, 'legB']]; })() },
    pen: { name: 'Penguin', icon: '\u{1F427}', price: 25000, tip: 'It waddles, and it slides when it is in a hurry', parts: (() => { const B = [0.12, 0.13, 0.18], O = [1, 0.6, 0.12]; return [[0, 0.34, 0, 0.32, 0.5, 0.3, B], [0, 0.32, -0.14, 0.22, 0.4, 0.05, W], [0, 0.68, 0, 0.26, 0.22, 0.26, B], [0, 0.66, -0.13, 0.18, 0.14, 0.03, W], [0, 0.64, -0.17, 0.08, 0.05, 0.1, O], [-0.07, 0.72, -0.14, 0.04, 0.05, 0.02, K], [0.07, 0.72, -0.14, 0.04, 0.05, 0.02, K], [-0.19, 0.36, 0, 0.05, 0.34, 0.16, B, 0, 'flap'], [0.19, 0.36, 0, 0.05, 0.34, 0.16, B, 0, 'flap'], [-0.08, 0.03, -0.06, 0.12, 0.06, 0.2, O, 0, 'legA'], [0.08, 0.03, -0.06, 0.12, 0.06, 0.2, O, 0, 'legB']]; })() },
    fox: { name: 'Fox', icon: '\u{1F98A}', price: 30000, tip: 'Quick and clever, with a bushy tail', parts: (() => { const F = [0.93, 0.47, 0.14], D = [0.2, 0.14, 0.12]; return [[0, 0.3, 0, 0.26, 0.24, 0.52, F], [0, 0.26, 0, 0.2, 0.14, 0.44, W], [0, 0.48, -0.32, 0.28, 0.24, 0.26, F], [0, 0.43, -0.5, 0.14, 0.12, 0.16, W], [0, 0.46, -0.59, 0.06, 0.05, 0.04, K], [-0.1, 0.66, -0.3, 0.08, 0.16, 0.06, F], [0.1, 0.66, -0.3, 0.08, 0.16, 0.06, F], [-0.08, 0.53, -0.46, 0.04, 0.05, 0.02, K], [0.08, 0.53, -0.46, 0.04, 0.05, 0.02, K], [0, 0.38, 0.38, 0.16, 0.16, 0.34, F, 0, 'wag'], [0, 0.4, 0.58, 0.13, 0.13, 0.12, W, 0, 'wag'], [-0.09, 0.09, -0.17, 0.08, 0.18, 0.08, D, 0, 'legA'], [0.09, 0.09, -0.17, 0.08, 0.18, 0.08, D, 0, 'legB'], [-0.09, 0.09, 0.18, 0.08, 0.18, 0.08, D, 0, 'legB'], [0.09, 0.09, 0.18, 0.08, 0.18, 0.08, D, 0, 'legA']]; })() },
    slime: { name: 'Slime', icon: '\u{1F7E2}', price: 30000, tip: 'A wobbly green blob', hop: 1.2, squash: true, parts: [[0, 0.22, 0, 0.5, 0.42, 0.5, [0.3, 0.9, 0.45], 0.25], [0, 0.42, 0, 0.36, 0.14, 0.36, [0.45, 1, 0.6], 0.3], [-0.1, 0.28, -0.26, 0.08, 0.1, 0.02, K], [0.1, 0.28, -0.26, 0.08, 0.1, 0.02, K], [0, 0.17, -0.26, 0.14, 0.03, 0.02, K]] },
    bot: { name: 'Robo-Buddy', icon: '\u{1F916}', price: 40000, tip: 'A small robot that hovers beside you', fly: 1.25, parts: (() => { const Gm = [0.72, 0.76, 0.82], C = [0.3, 0.95, 1]; return [[0, 0, 0, 0.36, 0.3, 0.34, Gm], [0, 0.02, -0.18, 0.26, 0.12, 0.02, K], [-0.07, 0.02, -0.19, 0.06, 0.06, 0.02, C, 1], [0.07, 0.02, -0.19, 0.06, 0.06, 0.02, C, 1], [0, 0.24, 0, 0.04, 0.2, 0.04, K], [0, 0.36, 0, 0.09, 0.09, 0.09, [1, 0.3, 0.3], 1], [-0.24, 0, 0, 0.1, 0.1, 0.2, K], [0.24, 0, 0, 0.1, 0.1, 0.2, K], [0, -0.22, 0, 0.16, 0.12, 0.16, C, 0.9, 'flame']]; })() },
    drg: { name: 'Baby Dragon', icon: '\u{1F409}', price: 60000, tip: 'It flaps along behind you and breathes little sparks', fly: 1.4, sparks: true, parts: (() => { const Gd = [0.3, 0.72, 0.36], D = [0.2, 0.5, 0.26], Y = [1, 0.85, 0.3]; return [[0, 0, 0, 0.3, 0.28, 0.5, Gd], [0, -0.06, 0, 0.22, 0.14, 0.4, Y], [0, 0.18, -0.34, 0.26, 0.24, 0.28, Gd], [0, 0.12, -0.52, 0.16, 0.12, 0.14, D], [-0.08, 0.24, -0.46, 0.05, 0.06, 0.02, [1, 0.5, 0.1], 0.8], [0.08, 0.24, -0.46, 0.05, 0.06, 0.02, [1, 0.5, 0.1], 0.8], [-0.08, 0.36, -0.3, 0.05, 0.12, 0.05, Y], [0.08, 0.36, -0.3, 0.05, 0.12, 0.05, Y], [-0.34, 0.14, 0.02, 0.4, 0.04, 0.3, D, 0, 'wingL'], [0.34, 0.14, 0.02, 0.4, 0.04, 0.3, D, 0, 'wingR'], [0, 0, 0.36, 0.12, 0.12, 0.3, Gd, 0, 'wag'], [0, 0.02, 0.56, 0.08, 0.14, 0.12, Y, 0, 'wag']]; })() },
    gst: { name: 'Little Ghost', icon: '\u{1F47B}', price: 45000, tip: 'It floats, glows and never says boo', fly: 1.1, ghost: true, parts: [[0, 0, 0, 0.36, 0.4, 0.3, [0.92, 0.95, 1], 0.45], [0, 0.22, 0, 0.28, 0.14, 0.24, [0.92, 0.95, 1], 0.45], [-0.12, -0.26, 0, 0.1, 0.14, 0.22, [0.85, 0.9, 1], 0.4, 'legA'], [0, -0.28, 0, 0.1, 0.16, 0.22, [0.85, 0.9, 1], 0.4, 'legB'], [0.12, -0.26, 0, 0.1, 0.14, 0.22, [0.85, 0.9, 1], 0.4, 'legA'], [-0.08, 0.06, -0.16, 0.06, 0.09, 0.02, K], [0.08, 0.06, -0.16, 0.06, 0.09, 0.02, K], [0, -0.06, -0.16, 0.07, 0.05, 0.02, K]] }
  };
  const ownsPet = (id) => !!PETS[id] && !!(S().owned && S().owned['p_' + id]);
  const petsOwned = () => Object.keys(PETS).filter(ownsPet).length;
  const pbase = M.create(), pm1 = M.create(), pm2 = M.create();
  function petStep(c, dt) {
    const d = PETS[c.loadout.pet];
    let q = c.pet;
    // it waits behind your right shoulder
    const tx = c.x + Math.sin(c.yaw) * 1.05 + Math.cos(c.yaw) * 0.75, tz = c.z + Math.cos(c.yaw) * 1.05 - Math.sin(c.yaw) * 0.75;
    if (!q || q.id !== c.loadout.pet || Math.hypot(tx - q.x, tz - q.z) > 16) q = c.pet = { id: c.loadout.pet, x: tx, y: c.y, z: tz, yaw: c.yaw, ph: Math.random() * 6, mv: 0, joy: 0 };
    const dx = tx - q.x, dz = tz - q.z, dist = Math.hypot(dx, dz), sp = dist > 0.25 ? Math.min(11, 2 + dist * 3.2) : 0;
    if (sp > 0) { const st = Math.min(dist, sp * dt); q.x += dx / dist * st; q.z += dz / dist * st; q.yaw += TR.angDiff(Math.atan2(-dx, -dz), q.yaw) * Math.min(1, 10 * dt); }
    else q.yaw += TR.angDiff(c.yaw, q.yaw) * Math.min(1, 3 * dt);
    q.mv += ((sp > 0.5 ? 1 : 0) - q.mv) * Math.min(1, 8 * dt);
    q.y += ((c.onGround || d.fly ? c.y : Math.min(q.y, c.y)) - q.y) * Math.min(1, 6 * dt);
    q.ph += dt * (4 + q.mv * 8); q.joy = Math.max(0, q.joy - dt);
    if (d.sparks && Math.random() < dt * 0.5) FX.burst(q.x - Math.sin(q.yaw) * 0.6, q.y + d.fly + 0.15, q.z - Math.cos(q.yaw) * 0.6, [1, 0.6, 0.15], 3, 1.5, 0.05);
  }
  function petDraw(c) {
    const q = c.pet, d = q && PETS[q.id];
    if (!d) return;
    const hop = d.fly ? Math.sin(q.ph * 0.45) * 0.1 : Math.abs(Math.sin(q.ph * (d.hop ? 0.5 : 1))) * (d.hop ? 0.28 * d.hop : 0.05) * q.mv, joy = q.joy > 0 ? Math.abs(Math.sin(q.joy * 9)) * 0.5 : 0;
    const sq = d.squash ? 1 + Math.sin(q.ph * (0.6 + q.mv * 0.4)) * 0.12 : 1;
    M.trs(pbase, q.x, q.y + (d.fly || 0) + hop + joy, q.z, 0, q.yaw + (joy ? q.joy * 12 : 0), 1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    const sw = Math.sin(q.ph) * q.mv, e0 = c.protectT > 0 ? 0.3 : 0;
    for (const p of d.parts) {
      let x = p[0], y = p[1], z = p[2], rx = 0, ry = 0;
      const a = p[8];
      if (a === 'legA') z += sw * 0.09; else if (a === 'legB') z -= sw * 0.09;
      else if (a === 'wag') { ry = Math.sin(q.ph * 1.4) * 0.5; x += Math.sin(q.ph * 1.4) * 0.05; }
      else if (a === 'flap') rx = Math.sin(q.ph * 1.2) * 0.3 * (0.3 + q.mv);
      else if (a === 'wingL' || a === 'wingR') { y += Math.sin(q.ph * 0.9) * 0.1; rx = Math.sin(q.ph * 0.9) * 0.2; }
      else if (a === 'flame') y += Math.sin(q.ph * 3) * 0.03;
      M.trs(pm1, x, y, z, rx, ry, p[3], p[4], p[5]); M.mul(pm2, pbase, pm1);
      const col = p[6], e = (p[7] || 0) + e0;
      if (d.ghost && p[7]) R.glow(pm2, col[0], col[1], col[2], 0.55 + Math.sin(q.ph * 0.5) * 0.1); else R.box(pm2, col[0], col[1], col[2], e);
    }
  }

  // ---------- weapon mastery: every knockout with a weapon counts towards its next badge ----------
  const MAST = [[25, 'Bronze', '#c98a4b'], [75, 'Silver', '#b9c3d8'], [150, 'Gold', '#ffcf3a'], [300, 'Diamond', '#73aaff'], [500, 'Master', '#ff6bd6']];
  const kos = (id) => (S().wko && S().wko[id]) || 0;
  const mastLv = (id) => { const n = kos(id); let l = 0; for (let i = 0; i < MAST.length; i++) if (n >= MAST[i][0]) l = i + 1; return l; };
  const mastCount = (lv) => { let n = 0; const w = S().wko || {}; for (const id in w) if (TR.WEAPONS[id] && mastLv(id) >= lv) n++; return n; };

  // ---------- trophies ----------
  const CUPS = [[0, 'Newcomer', '#9aa4bf'], [5, 'Bronze Cup', '#c98a4b'], [12, 'Silver Cup', '#b9c3d8'], [22, 'Gold Cup', '#ffcf3a'], [35, 'Crystal Cup', '#59d8c4'], [50, 'Master Cup', '#73aaff'], [65, 'Legend Cup', '#ff6bd6']];
  const WX_ALL = ['rain', 'snow', 'fog', 'storm'];
  const wxs = () => WXS.filter((q) => q[0] !== 'snow' || TR.Party.xmas());   // snow can only be picked at Christmas
  const val = (k) => {
    const s = S(), t = s.st || {};
    if (k === 'level') return TR.Prog.level();
    if (k === 'zwave') return s.bestWave || 0;
    if (k === 'rp') return s.rpBest || 0;
    if (k === 'botWins') return s.botWins || 0;
    if (k === 'money') return s.money || 0;
    if (k === 'pets') return petsOwned();
    if (k === 'mast1') return mastCount(1);
    if (k === 'mast3') return mastCount(3);
    if (k === 'mast5') return mastCount(5);
    if (k === 'maps') return Object.keys(px().maps || {}).length;
    if (k === 'wxs') return WX_ALL.filter((w) => w !== 'snow' && (px().wxw || {})[w]).length;
    if (k === 'daily') return (s.daily && s.daily.streak) || 0;
    return t[k] >= 0 ? t[k] : px()[k] || 0;
  };
  const TROPHIES = [
    ['first', 'First Knockout', 'Get your first knockout', 'ko', 1, 1], ['ko100', 'Century', 'Get 100 knockouts', 'ko', 100, 1], ['ko500', 'Five Hundred', 'Get 500 knockouts', 'ko', 500, 2], ['ko2000', 'Two Thousand Club', 'Get 2,000 knockouts', 'ko', 2000, 3],
    ['head50', 'Head Hunter', 'Get 50 headshot knockouts', 'heads', 50, 2], ['head250', 'Eagle Eye', 'Get 250 headshot knockouts', 'heads', 250, 3],
    ['win1', 'Winner', 'Win a match', 'wins', 1, 1], ['win25', 'Serial Winner', 'Win 25 matches', 'wins', 25, 2], ['win100', 'Unbeatable', 'Win 100 matches', 'wins', 100, 3],
    ['st5', 'Hot Streak', 'Get 5 knockouts in a row', 'best', 5, 1], ['st10', 'Rampage', 'Get 10 knockouts in a row', 'best', 10, 2], ['st15', 'Untouchable', 'Get 15 knockouts in a row', 'best', 15, 3],
    ['dmg', 'Heavy Hitter', 'Deal 100,000 damage', 'dmg', 100000, 2], ['games', 'Regular', 'Play 100 matches', 'games', 100, 2],
    ['lv10', 'Rising Star', 'Reach level 10', 'level', 10, 1], ['lv30', 'Seasoned', 'Reach level 30', 'level', 30, 2], ['lv60', 'Old Hand', 'Reach level 60', 'level', 60, 3],
    ['zw5', 'Zombie Bait', 'Reach wave 5 in Zombies', 'zwave', 5, 1], ['zw15', 'Zombie Legend', 'Reach wave 15 in Zombies', 'zwave', 15, 3],
    ['brw', 'Royale Winner', 'Win a Battle Royale', 'brw', 1, 2], ['bossw', 'Robot Down', 'Win a Boss Fight', 'bossw', 1, 2], ['hidew', 'Never Found', 'Win a match of Hide and Seek', 'hidew', 1, 1], ['hillw', 'On Top', 'Win a match of King of the Hill', 'hillw', 1, 1],
    ['tdmw', 'Team Player', 'Win a Team Deathmatch', 'tdmw', 1, 1], ['zonew', 'Zone Control', 'Win a match of Capture the Zones', 'zonew', 1, 1], ['infw', 'Survivor', 'Win a match of Infection', 'infw', 1, 1],
    ['gunw', 'Gun Master', 'Win a Gun Game', 'gunw', 1, 2], ['ffaw', 'Top of the Pile', 'Win a Free-for-all', 'ffaw', 1, 2], ['moonw', 'Moon Walker', 'Win a match of Moon Snipers', 'moonw', 1, 1], ['copyw', 'Beat Yourself', 'Win a match against your Copy Bot', 'copyw', 1, 1],
    ['rk250', 'Golden', 'Reach Gold in Ranked 1v1', 'rp', 250, 2], ['rk1000', 'True Champion', 'Reach Champion in Ranked 1v1', 'rp', 1000, 3],
    ['melee', 'Up Close', 'Get 50 knockouts with a melee weapon', 'melee', 50, 2], ['air', 'Sky Hunter', 'Get 25 knockouts from a jet or helicopter', 'air', 25, 2], ['vehx', 'Wrecker', 'Destroy 25 vehicles', 'vehx', 25, 2], ['crates', 'Treasure Hunter', 'Open 25 supply crates', 'crates', 25, 1],
    ['m1', 'Armoury', 'Reach Bronze mastery with 5 weapons', 'mast1', 5, 1], ['m3', 'Weapon Expert', 'Reach Gold mastery with a weapon', 'mast3', 1, 2], ['m5', 'Weapon Master', 'Reach Master with a weapon (500 knockouts)', 'mast5', 1, 3],
    ['pet1', 'Best Friend', 'Get a pet', 'pets', 1, 1], ['pet5', 'Zoo Keeper', 'Own 5 pets', 'pets', 5, 2],
    ['ping', 'Good Call', 'Ping 20 times for your team', 'pings', 20, 1], ['moves', 'Acrobat', 'Dash, wall jump or climb a ledge 100 times', 'moves', 100, 1],
    ['flare', 'Flare Up', 'Shake off 5 missiles with flares', 'flares', 5, 2], ['boat', 'Captain', 'Get 5 knockouts from a boat', 'boatko', 5, 2],
    ['wx', 'Weather Watcher', 'Win in rain, in fog and in a storm', 'wxs', 3, 2], ['night', 'Night Owl', 'Win 5 matches at night', 'nightw', 5, 1], ['maps', 'Explorer', 'Play on 8 different maps', 'maps', 8, 1],
    ['rich', 'Millionaire', 'Have $1,000,000 at one time', 'money', 1000000, 3], ['daily', 'Dedicated', 'Claim the daily reward 7 days in a row', 'daily', 7, 2], ['pvp', 'Ready for PvP', 'Win 3 matches against bots', 'botWins', 3, 1],
    ['duel1', 'Challenger', 'Win a lobby duel', 'duelw', 1, 1], ['duel10', 'Duelist', 'Win 10 lobby duels', 'duelw', 10, 2], ['flaw', 'Flawless', 'Win a match without taking any damage', 'flawless', 1, 2],
    ['bounty5', 'Bounty Hunter', 'Claim 5 bounties', 'bounty', 5, 2], ['course1', 'Finisher', 'Finish the obstacle course', 'courseRuns', 1, 1], ['courseG', 'Parkour Gold', 'Win the gold medal on the obstacle course', 'courseGold', 1, 3],
    ['drillG', 'Sharpshooter', 'Win a gold medal in a range drill', 'drillGold', 1, 2], ['drill3', 'Drill Sergeant', 'Win gold in all three range drills', 'drillGold', 3, 3], ['share', 'Show Off', 'Make a share card after a win', 'shares', 1, 1],
    ['all1', 'All-Rounder', 'Finish an ALL IN ONE run', 'allRuns', 1, 1], ['allF', 'Marathon', 'Finish an ALL IN ONE run with every stage in it', 'allFull', 1, 2], ['allG', 'Master of Everything', 'Win a gold medal in ALL IN ONE', 'allGold', 1, 3]
  ].map((t) => ({ id: t[0], name: t[1], how: t[2], key: t[3], n: t[4], cups: t[5] }));
  const tro = () => { const s = S(); if (!s.tro || typeof s.tro !== 'object') s.tro = {}; return s.tro; };
  const cups = () => { const t = tro(); let n = 0; for (const d of TROPHIES) if (t[d.id]) n += d.cups; return n; };
  const cupRank = (n) => { let r = 0; for (let i = 0; i < CUPS.length; i++) if (n >= CUPS[i][0]) r = i; return r; };

  // ---------- best scores ----------
  // [key, what it says on the board, how the number is shown, true when a smaller number is better]
  const mmss = (v) => Math.floor(v / 60) + ':' + String(Math.floor(v % 60)).padStart(2, '0');
  const BESTS = [
    ['ko', 'Most knockouts in one match', num], ['round', 'Most knockouts in one round', num], ['heads', 'Most headshot knockouts in one match', num], ['streak', 'Longest streak in one match', num],
    ['dmg', 'Most damage in one match', num], ['long', 'Longest knockout shot', (v) => Math.round(v) + ' m'], ['earn', 'Most money from one match', cash], ['fast', 'Fastest win of a knockout match', mmss, true],
    ['zwave', 'Best zombie wave', num], ['boss', 'Fastest Boss Fight win', mmss, true], ['gun', 'Fastest Gun Game win', mmss, true], ['hill', 'Most points in King of the Hill', num],
    ['ffa', 'Most knockouts in a Free-for-all', num], ['br', 'Most knockouts in a Battle Royale', num], ['tdm', 'Most knockouts in a Team Deathmatch', num], ['moon', 'Most knockouts in Moon Snipers', num],
    ['rp', 'Highest ranked points', (v) => num(v) + ' RP'], ['copy', 'Sharpest Copy Bot you have beaten', (v) => Math.round(v) + '%']
  ];
  const bests = () => { const s = S(); if (!s.bests || typeof s.bests !== 'object') s.bests = {}; return s.bests; };
  function best(key, v, list) {
    const d = BESTS.find((q) => q[0] === key), b = bests(), old = b[key];
    if (!d || !(v > 0) || (old && (d[3] ? v >= old[0] : v <= old[0]))) return;
    b[key] = [Math.round(v * 10) / 10, Date.now()];
    if (list) list.push(d[1] + ': <b>' + d[2](v) + '</b>' + (old ? ' <small>(was ' + d[2](old[0]) + ')</small>' : ''));
  }

  // ---------- the sky: time of day and weather for matches against bots ----------
  const SKIES = [['', "Map's own", 'The sky the map was built with'], ['day', 'Day', 'Bright and clear'], ['sunset', 'Sunset', 'Low orange sun, long shadows'], ['night', 'Night', 'Dark, under the moon']];
  const WXS = [['', "Map's own", 'What the map comes with'], ['clear', 'Clear', 'Nothing in the air'], ['rain', 'Rain', 'Steady rain'], ['snow', 'Snow', 'Soft falling snow'], ['fog', 'Fog', 'You cannot see far'], ['storm', 'Storm', 'Heavy rain, thunder and lightning']];
  const SKY = {
    day: { skyTop: [0.28, 0.56, 0.95], fog: [0.8, 0.88, 0.96], sun: [0.45, 0.82, 0.35], sunCol: [0.78, 0.74, 0.66], amb: [0.5, 0.53, 0.6], sunDisc: 1 },
    sunset: { skyTop: [0.3, 0.34, 0.72], fog: [0.98, 0.7, 0.5], sun: [0.74, 0.36, 0.34], sunCol: [0.95, 0.62, 0.38], amb: [0.62, 0.58, 0.64], sunDisc: 1 },
    night: { skyTop: [0.02, 0.03, 0.1], fog: [0.09, 0.11, 0.22], sun: [-0.4, 0.78, 0.45], sunCol: [0.36, 0.42, 0.7], amb: [0.4, 0.43, 0.6], sunDisc: 1 }
  };
  const mul3 = (c, k) => [c[0] * k, c[1] * k, c[2] * k], grey3 = (c, t, k) => { const g = (c[0] + c[1] + c[2]) / 3 * k; return [c[0] + (g - c[0]) * t, c[1] + (g - c[1]) * t, c[2] + (g - c[2]) * t]; };
  const flash = { t: 0, next: 6, boom: 0, env: null, base: null };

  // ---------- pings ----------
  const PING_LIFE = 7, PING_COL = { foe: [1, 0.3, 0.25], go: [1, 0.85, 0.25] };
  const ppr = { x: 0, y: 0, ok: false }, ptags = [];
  let vote = null;

  const Plus = TR.Plus = {
    PETS, MAST, TROPHIES, BESTS, SKIES, WXS, wxs, XH_SHAPES, XH_COLS, ownsPet,

    count(k, n) { bumpPx(k, n); this.check(); },

    // ---- crosshair ----
    xh, crossHtml,
    applyCross() { const el = $('cross'); if (el) el.innerHTML = crossHtml(); const pv = $('xhPrev'); if (pv) pv.innerHTML = '<div>' + crossHtml() + '</div>'; },
    // the crosshair part of the settings screen
    renderCross(done) {
      const x = xh(), box = $('setXh');
      if (!box) return;
      box.innerHTML = '<div id="xhPrev"></div><div class="xhc"><div class="gseg">' + XH_SHAPES.map((q) => '<button data-s="' + q[0] + '" class="' + (x.s === q[0] ? 'on' : '') + '">' + q[1] + '</button>').join('') + '</div>'
        + '<div class="xhrow">' + XH_COLS.map((c, i) => '<button class="xhcol' + (x.c === i ? ' on' : '') + '" data-c="' + i + '" style="background:' + c + '" aria-label="Crosshair colour ' + (i + 1) + '"></button>').join('')
        + '<span>Size</span><input type="range" id="xhSize" min="0.5" max="2.2" step="0.1" value="' + x.z + '"></div></div>';
      box.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => { A.init(); A.play('ui'); x.s = b.dataset.s; TR.save.store(); this.renderCross(); }; });
      box.querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { A.init(); A.play('ui'); x.c = +b.dataset.c; TR.save.store(); this.renderCross(); }; });
      $('xhSize').oninput = (e) => { x.z = +e.target.value; this.applyCross(); };
      $('xhSize').onchange = () => TR.save.store();
      this.applyCross();
    },

    // ---- pets ----
    petTileHtml(id) { const d = PETS[id]; return '<span class="petic">' + d.icon + '</span><b>' + esc(d.name) + '</b><small>' + esc(d.tip) + '</small>'; },
    botPet() { return Math.random() < 0.22 ? TR.pick(Object.keys(PETS)) : ''; },
    hasPet(c) { return !!(c.loadout && PETS[c.loadout.pet]) && c.alive && !c.veh && !c.ride && !c.prop && !c.boss && !c.zombie && !c.dummy && !c.infected; },
    step(dt) {
      const G = TR.G;
      for (const c of G.chars) if (this.hasPet(c)) petStep(c, dt);
      // pings fade, and now and then a team mate calls out the rival it is shooting at
      const P = G.pings;
      if (P) for (let i = P.length - 1; i >= 0; i--) if (G.time - P[i].t > PING_LIFE) P.splice(i, 1);
      if (G.phase !== 'live' || G.ffa || !G.inMatch || TR.Net.live) return;
      this.botPingT = (this.botPingT || 4) - dt;
      if (this.botPingT > 0) return;
      this.botPingT = 5 + Math.random() * 6;
      const p = G.player, mates = G.chars.filter((c) => c !== p && c.alive && c.bot && c.team === p.team && !c.zombie && c.bot.target && c.bot.target.alive && TR.foe(c, c.bot.target) && !c.bot.target.prop);
      if (mates.length && Math.random() < 0.6) { const c = TR.pick(mates), e = c.bot.target; this.addPing(e.x, e.y + 1, e.z, 'foe', c, e); }
    },
    draw() {
      const G = TR.G;
      for (const c of G.chars) if (c.pet && this.hasPet(c)) petDraw(c);
      for (const q of G.pings || []) {
        const col = PING_COL[q.kind], k = 1 - (G.time - q.t) / PING_LIFE, y = q.y + 0.9 + Math.sin(G.time * 4) * 0.12;
        M.trs(pm1, q.x, y, q.z, 0.785, G.time * 2, 0.3, 0.3, 0.3); R.glow(pm1, col[0], col[1], col[2], 0.9 * Math.min(1, k * 3));
        M.trs(pm1, q.x, q.y + 4, q.z, 0, 0, 0.07, 8, 0.07); R.glow(pm1, col[0], col[1], col[2], 0.35 * Math.min(1, k * 3));
      }
    },

    // ---- pings ----
    // you: Z marks the rival you are looking at, or the spot you are looking at
    pingKey() {
      const G = TR.G, p = G.player, cam = G.cam;
      if (!p || !p.alive || !G.inMatch || G.phase === 'hub' || G.phase === 'range' || p.ride || (this.pingCd || 0) > G.time) return;
      const cp = Math.cos(cam.pitch), dx = -Math.sin(cam.yaw) * cp, dy = Math.sin(cam.pitch), dz = -Math.cos(cam.yaw) * cp;
      let best = null, bs = 0.992;
      for (const e of G.chars) {
        if (!e.alive || e === p || !TR.foe(p, e) || e.prop) continue;
        const ev = e.veh, ex = (ev ? ev.x : e.x) - cam.x, ey = (ev ? ev.y + 1 : e.y + 1.1) - cam.y, ez = (ev ? ev.z : e.z) - cam.z, d = Math.hypot(ex, ey, ez), dot = (ex * dx + ey * dy + ez * dz) / (d || 1);
        if (d > 300 || dot <= bs || !World.clear(cam.x, cam.y, cam.z, cam.x + ex, cam.y + ey, cam.z + ez)) continue;
        bs = dot; best = e;
      }
      this.pingCd = G.time + 0.8;
      if (best) { const v = best.veh; this.addPing(v ? v.x : best.x, (v ? v.y : best.y) + 1, v ? v.z : best.z, 'foe', p, best, true); return; }
      const t = World.ray(cam.x, cam.y, cam.z, dx, dy, dz, 400);
      if (t >= 399) return;
      this.addPing(cam.x + dx * t, Math.max(0, cam.y + dy * t), cam.z + dz * t, 'go', p, null, true);
    },
    addPing(x, y, z, kind, by, target, mine) {
      const G = TR.G, p = G.player, P = G.pings || (G.pings = []);
      if (!PING_COL[kind] || !by) return;
      if (!mine && (G.ffa || by.team !== p.team)) return;   // only your own team's pings reach you
      if (P.length >= 6) P.shift();
      P.push({ x, y, z, kind, t: G.time, by: by.name, team: by.team });
      A.play('beep', mine ? 0.8 : 0.5);
      if (mine) {
        bumpPx('pings'); this.check();
        if (TR.Net.live) TR.Net.ev(['mx', 'pg', Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(z * 10) / 10, kind === 'foe' ? 1 : 0, p.id]);
        // your team's bots listen: they turn on the rival you marked, or two of them walk to the spot
        if (G.ffa) return;
        const mates = G.chars.filter((c) => c !== p && c.alive && c.bot && !c.puppet && c.team === p.team && !c.zombie && !c.veh);
        if (kind === 'foe' && target) for (const c of mates) { c.bot.alert = target; c.bot.alertT = 4; }
        else if (kind === 'go') {
          mates.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z));
          mates.slice(0, 2).forEach((c) => { c.bot.pingX = x; c.bot.pingZ = z; c.bot.pingT = G.time + 9; c.bot.repathT = 0; });
          if (mates[0] && G.ui && G.ui.say) G.ui.say(mates[0], TR.pick(['On my way', 'Going there', 'Moving', 'Got it']));
        }
      }
    },
    // a ping from another computer
    netPing(m, from, ch) {
      const G = TR.G, f = (i, lo, hi) => (typeof m[i] === 'number' && isFinite(m[i]) ? clamp(m[i], lo, hi) : 0), c = ch(m[6]);
      if (!c || (from && from.cid !== c.id) || c === G.player) return false;
      this.addPing(f(2, -World.hx, World.hx), f(3, 0, 200), f(4, -World.hz, World.hz), m[5] ? 'foe' : 'go', c, null, false);
      return true;
    },
    // the labels on the screen
    tags() {
      const G = TR.G, P = (G.inMatch && G.pings) || [], box = $('tags'), p = G.player;
      P.forEach((q, i) => {
        let el = ptags[i];
        if (!el) { el = ptags[i] = document.createElement('div'); el.className = 'gtag ptag'; el.innerHTML = '<b></b><span></span>'; box.appendChild(el); }
        R.project(q.x, q.y + 1.6, q.z, ppr);
        if (!ppr.ok) { el.style.display = 'none'; return; }
        const col = PING_COL[q.kind], d = Math.hypot(q.x - p.x, q.z - p.z);
        el.style.display = ''; el.style.color = 'rgb(' + col.map((v) => (v * 255) | 0).join(',') + ')';
        el.firstChild.textContent = q.kind === 'foe' ? '\u25C6 RIVAL' : '\u25BC GO HERE'; el.lastChild.textContent = Math.round(d) + ' m \u00b7 ' + q.by;
        el.style.opacity = Math.min(1, (PING_LIFE - (G.time - q.t)) * 2).toFixed(2);
        el.style.transform = 'translate(' + ppr.x.toFixed(0) + 'px,' + ppr.y.toFixed(0) + 'px) translate(-50%,-100%) scale(' + clamp(16 / d, 0.65, 1).toFixed(2) + ')';
      });
      for (let i = P.length; i < ptags.length; i++) ptags[i].style.display = 'none';
    },
    mini(g, X, Z) {
      const G = TR.G;
      for (const q of G.pings || []) {
        const col = PING_COL[q.kind], r = 4 + ((G.time - q.t) * 6) % 5;
        g.strokeStyle = 'rgb(' + col.map((v) => (v * 255) | 0).join(',') + ')'; g.lineWidth = 2; g.beginPath(); g.arc(X(q.x), Z(q.z), r, 0, 6.3); g.stroke();
      }
    },

    // ---- weapon mastery ----
    kos, mastLv,
    // the game tells us: knockout number n with this weapon
    masteryAt(wid, n) {
      const i = MAST.findIndex((m) => m[0] === n), G = TR.G;
      if (i < 0) return;
      const prize = 3000 * (i + 1);
      pay(prize); TR.save.store(); A.play('level');
      if (G && G.ui) G.ui.notice('WEAPON MASTERY: ' + MAST[i][1].toUpperCase(), n + ' knockouts with the ' + TR.WEAPONS[wid].kind + '.  +' + cash(prize));
      this.check();
    },
    mastBadge(id) { const l = mastLv(id); return l ? '<i class="mstb" style="background:' + MAST[l - 1][2] + '">' + MAST[l - 1][1].toUpperCase() + '</i>' : ''; },
    // the mastery part of a weapon's page in the catalogue
    mastHtml(id) {
      const n = kos(id), l = mastLv(id), nx = MAST[l], from = l ? MAST[l - 1][0] : 0;
      let h = '<div class="arh">Mastery <small>' + num(n) + ' knockouts with this weapon</small></div><div class="mstrow">';
      MAST.forEach((m, i) => { h += '<i class="mst' + (i < l ? ' got' : '') + '" style="--m:' + m[2] + '" title="' + m[1] + ': ' + m[0] + ' knockouts">\u2605<small>' + m[1] + '</small></i>'; });
      return h + '</div><div class="mstbar"><i style="width:' + (nx ? Math.round(100 * (n - from) / (nx[0] - from)) : 100) + '%"></i></div><div class="msttxt">' + (nx ? (nx[0] - n) + ' more for ' + nx[1] + ' (+' + cash(3000 * (l + 1)) + ')' : 'Mastered. Nothing left to prove.') + '</div>';
    },

    // ---- trophies ----
    cups, cupRank,
    rankName() { return CUPS[cupRank(cups())][1]; },
    rankBadge() { const r = CUPS[cupRank(cups())]; return '<i class="rkb" style="background:' + r[2] + '">\u{1F3C6} ' + cups() + '</i>'; },
    // hand out any trophy that has just been earned
    check(quiet) {
      const t = tro(), G = TR.G; let got = 0;
      for (const d of TROPHIES) {
        if (t[d.id] || val(d.key) < d.n) continue;
        const before = cupRank(cups());
        t[d.id] = Date.now(); got++;
        const prize = 2000 * d.cups; pay(prize);
        if (!quiet) {
          TR.Prog.callout('\u{1F3C6} TROPHY: ' + d.name.toUpperCase(), d.how + '  +' + cash(prize), 'mis', 'level');
          const after = cupRank(cups()); if (after > before && G && G.ui) G.ui.notice('TROPHY RANK UP', 'You are now ' + CUPS[after][1] + ' with ' + cups() + ' cups');
        }
      }
      if (got) TR.save.store();
      return got;
    },
    card() { const n = cups(), r = cupRank(n), nx = CUPS[r + 1]; return '<div class="mis"><div class="mhead">TROPHIES</div><div class="mi"><span>' + this.rankBadge() + ' ' + CUPS[r][1] + '</span><b>' + (nx ? (nx[0] - n) + ' cups to ' + nx[1] : 'Top rank') + '</b></div></div>'; },
    trophiesHtml() {
      this.check(true);
      const t = tro(), n = cups(), r = cupRank(n), nx = CUPS[r + 1], total = TROPHIES.reduce((a, d) => a + d.cups, 0), have = TROPHIES.filter((d) => t[d.id]).length;
      let h = '<div class="bphead"><b style="color:' + CUPS[r][2] + '">\u{1F3C6} ' + CUPS[r][1].toUpperCase() + '</b><div class="xpbar"><i style="width:' + (nx ? Math.round(100 * (n - CUPS[r][0]) / (nx[0] - CUPS[r][0])) : 100) + '%"></i></div><span>' + n + ' / ' + total + ' cups &middot; ' + have + ' of ' + TROPHIES.length + ' trophies' + (nx ? ' &middot; ' + (nx[0] - n) + ' more cups for ' + nx[1] : '') + '</span></div>'
        + '<div class="pfhint">Every trophy is worth 1, 2 or 3 cups and pays $2,000 for each cup. Your cups set your trophy rank.</div><div class="tgrid">';
      for (const d of TROPHIES.slice().sort((a, b) => (t[a.id] ? 0 : 1) - (t[b.id] ? 0 : 1))) {
        const v = Math.min(d.n, val(d.key));
        h += '<div class="ttile tro' + (t[d.id] ? ' on' : ' locked') + '"><b>' + '\u{1F3C6}'.repeat(d.cups) + ' ' + esc(d.name) + '</b><span>' + esc(d.how) + '</span>' + (t[d.id] ? '<em>EARNED</em>' : '<em>' + num(v) + ' / ' + num(d.n) + '</em><i><u style="width:' + Math.round(100 * v / d.n) + '%"></u></i>') + '</div>';
      }
      return h + '</div>';
    },

    // ---- best scores ----
    bestsHtml() {
      const b = bests(), s = S();
      if (s.bestWave) best('zwave', s.bestWave); if (s.rpBest) best('rp', s.rpBest);
      const day = (ms) => { const d = new Date(ms); return d.getDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getFullYear(); };
      let h = '<div class="pfhint">Your own records on this device. Beat one in any match against bots or online and it is written down here.</div><table class="sb bst"><tr><th>RECORD</th><th>YOUR BEST</th><th>SET ON</th></tr>';
      for (const d of BESTS) h += '<tr class="' + (b[d[0]] ? 'me' : '') + '"><td>' + d[1] + '</td><td>' + (b[d[0]] ? d[2](b[d[0]][0]) : '&ndash;') + '</td><td>' + (b[d[0]] ? day(b[d[0]][1]) : 'not set yet') + '</td></tr>';
      // your five best weapons
      const top = Object.keys(s.wko || {}).filter((id) => TR.WEAPONS[id] && s.wko[id] > 0).sort((a, c) => s.wko[c] - s.wko[a]).slice(0, 5);
      h += '</table>';
      if (top.length) h += '<div class="pfhint" style="margin-top:10px">Your most used weapons</div><div class="bstw">' + top.map((id) => '<span>' + esc(TR.WEAPONS[id].kind) + ' <b>' + num(s.wko[id]) + '</b> ' + this.mastBadge(id) + '</span>').join('') + '</div>';
      return h;
    },
    // a knockout: the longest shot, the most in one round, and what the pet thinks of it
    kill(att, v, head, wid) {
      const G = TR.G, p = G.player;
      if (att && att.pet && att !== v) att.pet.joy = 1.2;
      if (att !== p || v === p || v.dummy || !G.inMatch || G.phase !== 'live') return;
      const W = TR.WEAPONS[wid];
      if (W && !W.melee && !W.throw && !v.zombie) best('long', Math.hypot(v.x - p.x, v.y - p.y, v.z - p.z));
      best('round', p.roundKos || 0);
      if (p.veh && p.veh.T.water) bumpPx('boatko');
      if (p.moves) { bumpPx('moves', p.moves); p.moves = 0; }
      this.check();
    },
    // the match is over: returns the "new best" lines for the result screen
    matchEnd(won) {
      const G = TR.G, p = G.player, rule = G.rule, list = [], P = px(), mode = G.mode || {};
      if (p.moves) { bumpPx('moves', p.moves); p.moves = 0; }
      best('ko', rule === 'waves' ? 0 : p.kills, list); best('heads', p.heads || 0, list); best('streak', p.bestStreak || 0, list); best('dmg', p.dmgDealt, list);
      best('earn', G.earned || 0, list);
      if (rule === 'ko' && won && !mode.copy) best('fast', G.time, list);
      if (rule === 'waves') best('zwave', S().bestWave || 0, list);
      if (rule === 'boss' && won) best('boss', G.time, list);
      if (rule === 'gun' && won) best('gun', G.time, list);
      if (rule === 'koth') best('hill', p.hill || 0, list);
      if (rule === 'ffa') best('ffa', p.kills, list);
      if (rule === 'br') best('br', p.kills, list);
      if (rule === 'tdm') best(mode.moon ? 'moon' : 'tdm', p.kills, list);
      if (mode.ranked) best('rp', S().rpBest || 0, list);
      if (mode.copy && won) best('copy', TR.Extra.copyPct(), list);
      // wins the trophies ask about
      (P.maps = P.maps || {})[World.def.id] = 1;
      if (won) {
        const k = mode.moon ? 'moonw' : mode.copy ? 'copyw' : { tdm: 'tdmw', zones: 'zonew', infect: 'infw', gun: 'gunw', ffa: 'ffaw' }[rule];
        if (k) bumpPx(k);
        if (G.sky && G.sky.sky === 'night') bumpPx('nightw');
        if (G.sky && WX_ALL.indexOf(G.sky.wx) >= 0) (P.wxw = P.wxw || {})[G.sky.wx] = 1;
      }
      this.check(); TR.save.store();
      return list.length ? '<div class="newbest"><b>NEW BEST</b>' + list.map((l) => '<span>' + l + '</span>').join('') + '</div>' : '';
    },

    // ---- the sky ----
    // the sky for a match on this map (matches against bots; indoor maps keep their own light)
    skyFor(def) {
      const s = S(), G = TR.G, pickOf = (list, v) => (v === 'random' ? TR.pick(list.slice(1))[0] : list.some((q) => q[0] === v) ? v : '');
      const sky = pickOf(SKIES, s.sky), wx = pickOf(wxs(), s.wx);
      G.sky = null; flash.t = 0; flash.next = 4 + Math.random() * 6; flash.boom = 0;
      if (def.ceil || def.ownSky || (!sky && !wx)) return null;
      const base = def.env, e = Object.assign({}, base, sky ? SKY[sky] : null);
      if (sky) e.weather = sky === 'night' && base.weather === 'dust' ? '' : base.weather;
      if (wx === 'clear') e.weather = '';
      else if (wx === 'snow') { e.weather = 'snow'; e.fog = grey3(e.fog, 0.5, 1.15); e.fogD = base.fogD * 1.5; }
      else if (wx === 'fog') { e.weather = ''; e.fog = grey3(e.fog, 0.75, 1); e.skyTop = grey3(e.skyTop, 0.6, 1.1); e.fogD = Math.min(0.05, base.fogD * (def.big ? 5 : 3.6)); e.sunCol = mul3(e.sunCol, 0.6); e.sunDisc = 0; }
      else if (wx === 'rain' || wx === 'storm') {
        const k = wx === 'storm' ? 0.5 : 0.72;
        e.weather = 'rain'; e.fog = mul3(grey3(e.fog, 0.6, 1), k); e.skyTop = mul3(grey3(e.skyTop, 0.7, 1), k * 0.9); e.sunCol = mul3(e.sunCol, wx === 'storm' ? 0.35 : 0.55); e.amb = mul3(e.amb, wx === 'storm' ? 0.8 : 0.92);
        e.fogD = base.fogD * (wx === 'storm' ? 2 : 1.5); e.sunDisc = 0;
      }
      G.sky = { sky, wx };
      flash.base = e; flash.env = Object.assign({}, e);
      return e;
    },
    // what the picture is drawn with this frame (a storm flashes now and then)
    env(e, dt) {
      const G = TR.G;
      if (e !== G.env || !G.sky || G.sky.wx !== 'storm' || !G.inMatch) return e;
      if (dt > 0) {
        flash.next -= dt; flash.t = Math.max(0, flash.t - dt);
        if (flash.next <= 0) { flash.next = 5 + Math.random() * 9; flash.t = 0.22; flash.boom = 0.35 + Math.random() * 0.9; }
        if (flash.boom > 0) { flash.boom -= dt; if (flash.boom <= 0) A.play('thump', 0.55); }
      }
      if (flash.t <= 0) return e;
      const k = flash.t / 0.22 * (0.6 + 0.4 * Math.sin(flash.t * 90)), o = flash.env;
      o.amb = [e.amb[0] + k * 0.9, e.amb[1] + k * 0.9, e.amb[2] + k]; o.fog = [e.fog[0] + k * 0.5, e.fog[1] + k * 0.5, e.fog[2] + k * 0.55]; o.skyTop = [e.skyTop[0] + k * 0.5, e.skyTop[1] + k * 0.5, e.skyTop[2] + k * 0.6];
      return o;
    },
    skyText() { const G = TR.G, k = G.sky; if (!k) return ''; const a = SKIES.find((q) => q[0] === k.sky), b = WXS.find((q) => q[0] === k.wx); return [k.sky && a ? a[1] : '', k.wx && b ? b[1] : ''].filter(Boolean).join(', '); },

    // ---- the vote for the next map (after a match against bots) ----
    // pool: the maps this mode can be played on. cur: the map that was just played. names: the bots that vote too.
    voteOpen(pool, cur, names, onChange) {
      this.voteClose();
      const box = $('resVote');
      if (!box) return;
      const others = pool.filter((m) => m.id !== cur.id), opts = [{ def: cur, name: 'REMATCH', sub: cur.name + ' again', votes: [] }];
      for (let i = others.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0, t = others[i]; others[i] = others[j]; others[j] = t; }
      for (const m of others.slice(0, 3)) opts.push({ def: m, name: m.name, sub: String(m.desc || '').split('.')[0], votes: [] });
      vote = { opts, mine: -1, timers: [], onChange, done: false };
      if (opts.length < 2) { box.innerHTML = ''; box.classList.add('hidden'); return; }
      box.classList.remove('hidden');
      const fav = (Math.random() * opts.length) | 0;   // the bots lean towards one of them, so there is usually a clear winner
      names.slice(0, 9).forEach((n, i) => {
        vote.timers.push(setTimeout(() => { if (!vote) return; const k = Math.random() < 0.45 ? fav : (Math.random() * opts.length) | 0; vote.opts[k].votes.push(n); A.play('ui', 0.4); this.voteDraw(); }, 900 + i * 550 + Math.random() * 400));
      });
      vote.timers.push(setTimeout(() => { if (vote) { vote.done = true; this.voteDraw(); } }, 900 + Math.min(9, names.length) * 550 + 900));
      this.voteDraw();
    },
    voteLead() {
      if (!vote) return null;
      let top = -1, list = [];
      vote.opts.forEach((o, i) => { const n = o.votes.length + (vote.mine === i ? 1 : 0); if (n > top) { top = n; list = [i]; } else if (n === top) list.push(i); });
      if (top <= 0) return vote.opts[0];
      if (vote.tie === undefined || list.indexOf(vote.tie) < 0) vote.tie = TR.pick(list);   // a tie is settled by a coin toss, once
      return vote.opts[list.length > 1 ? vote.tie : list[0]];
    },
    voteDraw() {
      const box = $('resVote');
      if (!vote || !box) return;
      const lead = this.voteLead();
      box.innerHTML = '<div class="vhead">VOTE FOR THE NEXT MAP <small>' + (vote.done ? 'the votes are in' : 'the bots are voting too') + '</small></div><div class="vrow">' + vote.opts.map((o, i) => {
        const n = o.votes.length + (vote.mine === i ? 1 : 0);
        return '<button class="vopt' + (vote.mine === i ? ' mine' : '') + (o === lead && n > 0 ? ' lead' : '') + '" data-i="' + i + '"><b>' + esc(o.name) + '</b><small>' + esc(o.sub) + '</small><em>' + n + (n === 1 ? ' vote' : ' votes') + '</em><i>' + (vote.mine === i ? 'You' + (o.votes.length ? ', ' : '') : '') + o.votes.map(esc).join(', ') + '</i></button>';
      }).join('') + '</div>';
      box.querySelectorAll('.vopt').forEach((b) => { b.onclick = () => { A.init(); A.play('ui'); vote.mine = +b.dataset.i; this.voteDraw(); }; });
      if (vote.onChange) vote.onChange(lead);
    },
    // the map that won (null when there was no vote)
    votePick() { const o = this.voteLead(); return o ? o.def : null; },
    voteClose() { if (vote) for (const t of vote.timers) clearTimeout(t); vote = null; const box = $('resVote'); if (box) { box.innerHTML = ''; box.classList.add('hidden'); } },

    // (the owner's admin panel)
    unlockPets() { const o = S().owned = S().owned || {}; for (const id in PETS) o['p_' + id] = true; }
  };
})();
