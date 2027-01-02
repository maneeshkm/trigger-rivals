// Trigger Rivals - submarine crews: four jobs in one submarine, the rooms inside it, the periscope, and the Sub Battle mode
(function () {
  'use strict';
  const TR = window.TR, M = TR.M, R = TR.R, World = TR.World, FX = TR.FX, A = TR.audio, I = TR.input, Combat = TR.Combat, Veh = TR.Veh;
  const clamp = TR.clamp, $ = (id) => document.getElementById(id);
  const V = () => Veh._;

  // The four jobs, in the order the seats fill up. x/z = where its station stands inside the submarine (the front is -z).
  const JOBS = [
    { id: 'helm', name: 'HELM', does: 'drive', x: 0, z: -3.9 },
    { id: 'fire', name: 'MISSILE DESK', does: 'fire the missiles', x: -0.3, z: -1.5 },
    { id: 'mine', name: 'MINE PANEL', does: 'lay the mines', x: 0.2, z: 3.5 },
    { id: 'scope', name: 'PERISCOPE', does: 'look out', x: 0, z: 0.95 }
  ];
  const SEAT_NAME = ['Driver', 'Missiles', 'Mines', 'Passenger'];
  const ROOM = { hx: 0.85, z0: -4.2, z1: 4.4, floor: 0.2, eye: 1.62 }, MAST = 5, REACH = 1.25;
  // you: where you stand inside, and what you are doing there (use = the station you have your hands on, or '' while you walk about)
  const H = { x: 0, z: 0, use: '', fire: false, fire2: false, mine: false, aim: null, lock: null, lastYaw: 0, wasL: false, zoom: 0, near: -1, under: false, bob: 0 };

  const human = (c) => c === TR.G.player && !TR.debug.auto;
  const seatOf = (c) => (c.veh && c.veh.crew ? c.veh.crew.indexOf(c) : -1);
  const scoping = () => H.use === 'helm' || H.use === 'fire' || H.use === 'scope';
  const mine = (v) => { const p = TR.G.player; return !!v && !!v.crew && !!p && p.alive && p.veh === v && !TR.debug.auto; };

  // ---------- seats ----------
  function sit(c, v, s) {
    if (s === 0) V().enter(c, v, true);
    v.crew[s] = c; c.veh = v; c.seat = s; c.vx = c.vy = c.vz = 0; c.ads = false; c.emote = null; c.charge = 0;
    c.x = v.x; c.y = v.y + 0.25; c.z = v.z;
    if (human(c)) { const j = JOBS[s]; H.x = j.x; H.z = j.z + (s === 0 ? 0.55 : 0); H.use = s === 2 ? '' : j.id; H.lastYaw = v.yaw; c.yaw = v.yaw + (s === 2 ? -Math.PI / 2 : 0); c.pitch = 0; H.fire = H.fire2 = H.mine = false; H.aim = null; H.lock = null; }
  }
  // you take a job: whoever had it takes yours
  function swap(p, v, s) {
    const old = seatOf(p), other = v.crew[s];
    if (old === s) return;
    v.crew[s] = p; p.seat = s; if (old >= 0) { v.crew[old] = other || null; if (other) other.seat = old; }
    v.driver = v.crew[0] || null;
    const d = v.driver;
    if (d && d.bot && d !== p) { d.bot.veh = null; d.bot.revT = 0; d.bot.stuckV = 0; d.bot.vBurst = 0.6; }
    const q = v.in; q.thr = q.steer = q.strafe = q.up = 0; q.fire = q.fire2 = q.mine = false;
    A.play('ui');
  }
  const freeSeat = (v) => { for (let i = 0; i < 4; i++) if (!v.crew[i]) return i; return -1; };
  // the best submarine of your team to come back in: one with a crew that still has room, else an empty one
  function pick(c) {
    let best = null, bs = -1;
    for (const v of Veh.list) {
      if (!v.crew || !v.alive || v.team !== c.team || freeSeat(v) < 0) continue;
      const n = v.crew.filter(Boolean).length;
      if (n > bs) { bs = n; best = v; }
    }
    return best;
  }

  // ---------- what the bots in the second and third seat do when a person drives ----------
  function botGun(v, c, dt) {
    const G = TR.G, q = v.in, T = v.T, b = c.bot;
    b.gScan = (b.gScan || 0) - dt;
    if (b.gScan <= 0) {
      b.gScan = 0.4;
      let best = null, bd = 240;
      for (const e of G.chars) { if (!e.alive || !TR.foe(c, e)) continue; const d = Math.hypot(e.x - v.x, e.z - v.z); if (d < bd) { bd = d; best = e; } }
      b.gT = best; b.gD = bd;
    }
    const t = b.gT && b.gT.alive ? b.gT : null;
    if (!t) return;
    V().setAim(v, t.x, t.y + 1, t.z);
    b.gB = (b.gB === undefined ? 1 : b.gB) - dt; if (b.gB < -1.6) b.gB = 2.4;
    if (b.gB > 0 && b.gD > 14) { q.fire = true; if (T.gun2 && b.gD < 190) q.fire2 = true; }
  }

  const Sub = TR.Sub = {
    JOBS, H,
    on() { return TR.G.rule === 'subs'; },

    // ---- a new round of Sub Battle: two fleets at the two ends of the sea, everybody aboard ----
    roundStart() {
      const G = TR.G;
      H.use = ''; H.near = -1;
      if (G.rule !== 'subs') return;
      Veh.list.length = 0;
      const kinds = ['nsub', 'sub', 'nsub', 'sub'], zs = [-84, -28, 28, 84];
      for (let team = 0; team < 2; team++) for (let i = 0; i < 4; i++) {
        let x = (team ? 1 : -1) * (World.hx - 34), z = zs[i];
        for (let k = 0; k < 40 && World.bed(x, z) > -World.deep + 0.5; k++) { x -= (team ? 1 : -1) * 3; z += (i < 2 ? -1 : 1) * 1.5; }   // (never on top of an island)
        const v = Veh.add(kinds[i], x, z, team ? Math.PI / 2 : -Math.PI / 2);
        if (!v) continue;
        v.team = team; v.crew = [null, null, null, null]; v.dep = v.T.surf; v.aimYaw = v.yaw;
      }
      for (let team = 0; team < 2; team++) {
        const subs = Veh.list.filter((v) => v.team === team); let n = 0;
        for (const c of G.chars) { if (c.team !== team || !c.alive) continue; const v = subs[Math.floor(n / 4) % subs.length]; if (v && freeSeat(v) >= 0) sit(c, v, freeSeat(v)); n++; }
      }
    },
    // where somebody who was knocked out comes back (null: every seat is taken just now)
    spot(c) { const v = pick(c); return v ? { x: v.x, z: v.z, v } : null; },
    board(c, v) { const s = freeSeat(v); if (s >= 0) sit(c, v, s); if (human(c)) TR.G.toastSub = TR.G.time; },

    // ---- a crewed submarine is gone: the whole crew with it ----
    sunk(v, att, wid) {
      const G = TR.G, crew = v.crew.filter(Boolean);
      v.crew = [null, null, null, null]; v.driver = null;
      for (const c of crew) {
        c.veh = null; c.x = v.x; c.y = Math.max(-1, v.y); c.z = v.z; c.protectT = 0;
        if (c.alive) Combat.damage(c, 99999, att && att !== c && TR.foe(att, c) ? att : null, false, wid || 'v_wreck');
        if (c.alive) { c.hp = 0; c.alive = false; c.respawnT = 3; }   // (nobody swims away from this)
      }
      if (G.rule === 'subs') v.deadT = 9;   // a new one is on its way soon
    },

    // ---- every frame for somebody aboard. true = done here (no bot at the helm needed) ----
    ride(c, v, dt) {
      if (!human(c)) return v.driver !== c;   // a bot: only the one at the helm does anything
      const G = TR.G, q = v.in, k = I.keys, T = v.T, s = seatOf(c);
      const sens = 0.0023 * TR.save.data.sens * (G.cam.fov / TR.BASE_FOV);
      c.yaw += v.yaw - H.lastYaw; H.lastYaw = v.yaw;   // the submarine turns: so does what you see
      c.yaw -= I.mdx * sens; c.pitch = clamp(c.pitch - I.mdy * sens, -1.2, 1.1);
      const side = clamp((k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + (I.ax || 0), -1, 1);
      const fwd = clamp((k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + (I.az || 0), -1, 1);
      const use = I.just.KeyF; if (use) I.just.KeyF = false;
      const click = !!I.L && !H.wasL; H.wasL = !!I.L;
      H.fire = H.fire2 = false; H.near = -1;
      H.zoom = scoping() && (k.KeyE || (H.use !== 'fire' && I.R)) ? 1 : 0;
      if (s === 0) { q.thr = q.steer = q.strafe = q.up = 0; }
      if (H.use === 'helm' && s === 0) {
        q.thr = fwd; q.steer = -side; q.up = (k.Space ? 1 : 0) - (k.ShiftLeft || k.ShiftRight || (I.touch && k.KeyC) ? 1 : 0);
        if (use) { H.use = ''; A.play('ui'); }
        return true;
      }
      if (H.use === 'fire' && s === 1) {
        // the line from the periscope to whatever the middle of the screen is on
        const cam = G.cam, cp = Math.cos(c.pitch), fx = -Math.sin(c.yaw) * cp, fy = Math.sin(c.pitch), fz = -Math.cos(c.yaw) * cp;
        const ox = cam.x + fx * (v.radius * 3 + 6), oy = cam.y + fy * (v.radius * 3 + 6), oz = cam.z + fz * (v.radius * 3 + 6);
        let t = Math.min(300, World.ray(ox, oy, oz, fx, fy, fz, 300));
        if (V().rayVeh(ox, oy, oz, fx, fy, fz, t, v)) t = Veh.hitT;   // (a vehicle in the way: aim at it)
        H.aim = [ox + fx * t, oy + fy * t, oz + fz * t];
        H.lock = T.gun2 ? V().findLock(v, c, cam.x, cam.y, cam.z, fx, fy, fz) : null;
        H.fire = !!I.L; H.fire2 = !!k.KeyR || !!I.R;
        if (use) { H.use = ''; A.play('ui'); }
        return true;
      }
      if (H.use === 'scope') { if (use) { H.use = ''; A.play('ui'); } return true; }
      H.use = '';
      // on your feet inside: walk about, and find the nearest station
      const rel = c.yaw - v.yaw, fxl = -Math.sin(rel), fzl = -Math.cos(rel), rxl = Math.cos(rel), rzl = -Math.sin(rel), sp = 3.1;
      H.x = clamp(H.x + (fxl * fwd + rxl * side) * sp * dt, -ROOM.hx, ROOM.hx); H.z = clamp(H.z + (fzl * fwd + rzl * side) * sp * dt, ROOM.z0, ROOM.z1);
      const px = H.x, pz = H.z - 0.3, pd = Math.hypot(px, pz);   // (the periscope tube stands in the middle of the room)
      if (pd < 0.45) { H.x = (px / (pd || 1)) * 0.45; H.z = 0.3 + (pz / (pd || 1)) * 0.45; if (!pd) H.z = 0.75; }
      if (fwd || side) { H.bob += dt * 9; if (Math.sin(H.bob) > 0.98 && !H.stepT) { H.stepT = 1; A.play('step', 0.35); } if (Math.sin(H.bob) < 0) H.stepT = 0; }
      let bd = REACH;
      for (let i = 0; i < 4; i++) { const d = Math.hypot(JOBS[i].x - H.x, JOBS[i].z - H.z); if (d < bd) { bd = d; H.near = i; } }
      const n = H.near;
      if (n === 2) {
        // the mine panel: walk up to it and click
        if (click || use) {
          if (s !== 2) swap(c, v, 2);
          if (v.mines >= 1 && v.cd3 <= 0) { H.mine = true; A.play('ui'); } else A.play('empty', 0.6);
        }
      } else if (n >= 0 && use) {
        if (n !== 3 && s !== n) swap(c, v, n);
        H.use = JOBS[n].id; A.play('ui'); c.pitch = 0;
        if (n !== 3) c.yaw = v.yaw;
      }
      return true;
    },

    // ---- every frame for a crewed submarine, just before its guns are worked out ----
    tick(v, dt) {
      const G = TR.G, q = v.in, cr = v.crew, p = G.player;
      for (let i = 1; i < 4; i++) { const c = cr[i]; if (c) { c.x = v.x; c.y = v.y + 0.25; c.z = v.z; c.vx = v.vx; c.vy = 0; c.vz = v.vz; c.onGround = true; c.walkAmt = 0; } }
      if (!cr[0]) { for (let i = 1; i < 4; i++) if (cr[i] && !human(cr[i])) { const c = cr[i]; cr[i] = null; cr[0] = c; c.seat = 0; v.driver = c; break; } }   // (nobody at the helm: a bot moves up)
      const me = mine(v) ? seatOf(p) : -1;
      if (me < 0) return;
      if (me === 0) {
        // you drive: the bots in the other seats do their own jobs
        q.fire = q.fire2 = q.mine = false;
        if (cr[1] && cr[1].bot) botGun(v, cr[1], dt);
        const m = cr[2];
        if (m && m.bot && cr[1] && cr[1].bot && cr[1].bot.gT && cr[1].bot.gD < 70 && Math.random() < dt * 0.06) q.mine = true;
      } else if (me === 1) {
        q.fire = H.fire; q.fire2 = H.fire2;
        if (H.aim) V().setAim(v, H.aim[0], H.aim[1], H.aim[2]);
        v.lock = H.lock;
      }
      if (me === 2) q.mine = false;
      if (H.mine) { q.mine = true; H.mine = false; }
    },

    // ---- the camera: the periscope, or your own eyes inside ----
    camera(cam, p, v, dt) {
      if (!human(p)) return false;
      const G = TR.G;
      if (scoping()) {
        const md = v.model; if (!md.top) md.top = Math.max.apply(null, md.body.map((q) => q[1] + q[4] / 2));
        const head = v.y + md.top + 0.5, up = head + MAST > 0.9;   // (deep down the periscope cannot reach the air: you look through the water)
        cam.x = v.x; cam.z = v.z; cam.y = up ? Math.max(head, 1.8) : head;
        cam.fov += ((H.zoom ? 0.36 : 1.0) - cam.fov) * Math.min(1, 10 * dt);
      } else {
        const w = V().world(v, H.x, ROOM.floor + ROOM.eye + Math.abs(Math.sin(H.bob)) * 0.03, H.z);
        cam.x = w[0]; cam.y = w[1]; cam.z = w[2];
        cam.fov += (TR.BASE_FOV - cam.fov) * Math.min(1, 12 * dt);
      }
      cam.yaw = p.yaw; cam.pitch = p.pitch; G.adsK = 0; World.noSea = !scoping();
      return true;
    },

    // ---- under the water the world is blue and you cannot see far ----
    env(e, cam) {
      const p = TR.G.player;
      if (!(p && p.alive && mine(p.veh) && !scoping())) World.noSea = false;   // (inside, the sheet of the sea is left out: it would cut through the room)
      H.under = !!World.deep && cam.y < -0.06 && !!TR.G.inMatch && !World.noSea;
      if (!H.under) return e;
      const d = clamp(-cam.y / 12, 0, 1), o = this.envO || (this.envO = {});
      Object.assign(o, e);
      o.fog = [0.04, 0.27 - d * 0.08, 0.4 - d * 0.1]; o.skyTop = [0.05, 0.3, 0.44]; o.fogD = 0.014 + d * 0.008;
      o.amb = [e.amb[0] * 0.55, e.amb[1] * 0.85, e.amb[2] * 1.0]; o.sunCol = [e.sunCol[0] * 0.35, e.sunCol[1] * 0.6, e.sunCol[2] * 0.7]; o.sunDisc = 0; o.clouds = 0; o.weather = '';
      return o;
    },

    // ---- the rooms inside your own submarine (true: drawn, so its hull is left out) ----
    drawInside(v, base, parts) {
      if (!mine(v) || scoping()) return false;
      const G = TR.G, t = G.time, low = v.hp < v.T.hp * 0.3, blink = low && Math.sin(t * 9) > 0;
      const WALL = [0.36, 0.41, 0.4], DARK = [0.2, 0.23, 0.24], FLOOR = [0.16, 0.17, 0.18], STEEL = [0.55, 0.58, 0.6], BRASS = [0.72, 0.55, 0.22], RED = [0.85, 0.12, 0.1], GRN = [0.2, 0.95, 0.45], AMB = [1, 0.62, 0.15], YEL = [1, 0.86, 0.2], BLK = [0.06, 0.07, 0.08];
      const lamp = blink ? [1, 0.15, 0.1] : [1, 0.93, 0.72], e = 0.42, L = [];
      const b = (x, y, z, sx, sy, sz, c, g, sh, pi, ya) => L.push([x, y, z, sx, sy, sz, c, g === undefined ? e : g, sh || 0, pi || 0, ya || 0]);
      // the tube itself
      b(0, 0.15, 0, 2.7, 0.1, 10.3, FLOOR); b(0, 2.66, 0, 2.7, 0.1, 10.3, DARK); b(-1.36, 1.4, 0, 0.1, 2.5, 10.3, WALL); b(1.36, 1.4, 0, 0.1, 2.5, 10.3, WALL);
      b(0, 1.4, -5.12, 2.8, 2.5, 0.1, WALL); b(0, 1.4, 5.12, 2.8, 2.5, 0.1, WALL);
      b(-1.18, 2.42, 0, 0.36, 0.4, 10.2, WALL); b(1.18, 2.42, 0, 0.36, 0.4, 10.2, WALL); b(-1.22, 0.36, 0, 0.26, 0.34, 10.2, DARK); b(1.22, 0.36, 0, 0.26, 0.34, 10.2, DARK);   // (the corners, so the room reads as round)
      for (let z = -4; z <= 4.01; z += 2) { b(-1.29, 1.4, z, 0.08, 2.5, 0.14, STEEL); b(1.29, 1.4, z, 0.08, 2.5, 0.14, STEEL); b(0, 2.59, z, 2.6, 0.08, 0.14, STEEL); }
      b(-0.78, 2.5, 0, 0.13, 0.13, 10.1, BRASS, e, 2); b(-0.55, 2.52, 0, 0.08, 0.08, 10.1, RED, e, 2); b(0.82, 2.5, 0, 0.1, 0.1, 10.1, STEEL, e, 2);
      for (const z of [-3, 0, 3]) b(0.3, 2.58, z, 0.34, 0.05, 0.34, lamp, 1);
      b(0, 0.21, 0, 0.9, 0.02, 9.4, [0.24, 0.26, 0.27]);   // the walkway
      // the helm, at the front: a wheel, dials and a sonar screen
      b(0, 0.95, -4.75, 1.9, 0.14, 0.6, DARK); b(0, 0.55, -4.85, 1.7, 0.7, 0.4, DARK); b(0, 1.72, -5.05, 1.5, 0.78, 0.06, BLK);
      b(-0.38, 1.74, -5.0, 0.6, 0.6, 0.03, [0.05, 0.3, 0.16], 0.9, 2); b(-0.38 + Math.sin(t * 1.4) * 0.22, 1.74 + Math.cos(t * 1.4) * 0.22, -4.98, 0.06, 0.06, 0.02, GRN, 1, 3);
      b(0.32, 1.9, -5.0, 0.24, 0.24, 0.03, [0.9, 0.9, 0.85], 0.8, 2); b(0.62, 1.9, -5.0, 0.24, 0.24, 0.03, [0.9, 0.9, 0.85], 0.8, 2); b(0.47, 1.58, -5.0, 0.5, 0.16, 0.03, AMB, 0.9);
      b(0, 1.32, -4.4, 0.62, 0.62, 0.07, BRASS, e, 2); b(0, 1.32, -4.41, 0.46, 0.46, 0.08, DARK, e, 2); b(0, 1.32, -4.4, 0.56, 0.06, 0.06, BRASS); b(0, 1.32, -4.4, 0.06, 0.56, 0.06, BRASS); b(0, 1.15, -4.55, 0.08, 0.5, 0.08, STEEL, e, 0, 0.5);
      b(-0.7, 1.12, -4.6, 0.07, 0.32, 0.07, STEEL); b(-0.7, 1.3, -4.6, 0.12, 0.12, 0.12, RED, e, 3); b(0.7, 1.12, -4.6, 0.07, 0.32, 0.07, STEEL); b(0.7, 1.3, -4.6, 0.12, 0.12, 0.12, YEL, e, 3);
      // the missile desk, on the left wall
      b(-1.12, 0.78, -1.5, 0.42, 1.1, 1.5, DARK); b(-0.98, 1.36, -1.5, 0.5, 0.06, 1.5, STEEL); b(-1.27, 1.86, -1.5, 0.06, 0.8, 1.4, BLK);
      b(-1.22, 1.9, -1.86, 0.03, 0.5, 0.5, [0.32, 0.12, 0.04], 0.9); b(-1.22, 1.9, -1.2, 0.03, 0.5, 0.62, [0.05, 0.22, 0.3], 0.9);
      const rdy = v.cd <= 0;
      b(-0.95, 1.45, -1.8, 0.16, 0.1, 0.16, rdy ? RED : [0.3, 0.06, 0.05], rdy ? 1 : 0.2, 4); b(-0.95, 1.43, -1.45, 0.1, 0.08, 0.1, rdy ? GRN : DARK, rdy ? 1 : 0.2, 4);
      for (let i = 0; i < 4; i++) b(-0.95, 1.42, -1.25 + i * 0.14, 0.07, 0.05, 0.07, i % 2 ? AMB : YEL, 0.9);
      if (v.T.gun2) { const n = Math.floor(v.msl); for (let i = 0; i < v.T.mslMax; i++) b(-1.2, 1.5, -1.95 + i * 0.16, 0.03, 0.1, 0.1, i < n ? [1, 0.35, 0.2] : DARK, i < n ? 1 : 0.2); }
      b(-1.05, 0.6, -3.0, 0.26, 0.26, 1.6, [0.5, 0.52, 0.5], e, 2); b(-1.05, 0.6, -3.86, 0.2, 0.2, 0.3, RED, e, 3); b(-1.05, 0.95, -3.0, 0.26, 0.26, 1.6, [0.5, 0.52, 0.5], e, 2); b(-1.05, 0.95, -3.86, 0.2, 0.2, 0.3, RED, e, 3);   // (missiles in their rack)
      // the periscope, in the middle
      b(0, 1.55, 0.3, 0.2, 2.3, 0.2, STEEL, e, 4); b(0, 0.32, 0.3, 0.5, 0.16, 0.5, DARK, e, 4); b(0, 2.5, 0.3, 0.44, 0.24, 0.44, DARK, e, 4);
      b(0, 1.58, 0.3, 0.95, 0.07, 0.07, BRASS, e, 5); b(-0.5, 1.58, 0.3, 0.09, 0.09, 0.2, BLK); b(0.5, 1.58, 0.3, 0.09, 0.09, 0.2, BLK); b(0, 1.68, 0.52, 0.2, 0.16, 0.26, BLK); b(0, 1.68, 0.67, 0.14, 0.14, 0.04, [0.3, 0.7, 0.9], 0.9, 2);
      // a bench for whoever rides along
      b(1.05, 0.62, 1.4, 0.5, 0.1, 1.7, [0.45, 0.2, 0.14]); b(1.28, 1.05, 1.4, 0.08, 0.7, 1.7, [0.45, 0.2, 0.14]); b(1.05, 0.4, 0.7, 0.4, 0.4, 0.08, DARK); b(1.05, 0.4, 2.1, 0.4, 0.4, 0.08, DARK);
      // the mine panel, on the right wall near the back: lights for the mines that are left, and the big lever
      b(1.26, 1.45, 3.5, 0.1, 1.3, 1.5, BLK); b(1.2, 2.0, 3.5, 0.04, 0.08, 1.1, YEL, 0.9); b(1.2, 0.9, 3.5, 0.04, 0.08, 1.1, YEL, 0.9);
      const nm = Math.floor(v.mines), mm = v.T.mineMax || 3;
      for (let i = 0; i < mm; i++) b(1.19, 1.72, 3.5 + (i - (mm - 1) / 2) * 0.22, 0.05, 0.13, 0.13, i < nm ? YEL : DARK, i < nm ? 1 : 0.15, 5);
      const armed = nm >= 1 && v.cd3 <= 0;
      b(1.16, 1.3, 3.5, 0.1, 0.24, 0.24, armed ? RED : [0.3, 0.06, 0.05], armed ? 1 : 0.2, 5); b(1.2, 1.3, 3.5, 0.04, 0.36, 0.36, STEEL, e, 5);
      b(1.19, 1.3, 3.05, 0.04, 0.1, 0.1, GRN, 0.9); b(1.19, 1.3, 3.95, 0.04, 0.1, 0.1, armed ? GRN : RED, 0.9);
      for (const z of [4.5, 3.75]) for (const x of [-0.95, -0.45]) { b(x, 0.58, z, 0.62, 0.62, 0.62, [0.14, 0.15, 0.16], e, 3); b(x, 0.92, z, 0.08, 0.14, 0.08, STEEL); }   // (spare mines)
      b(-0.7, 0.26, 4.1, 1.3, 0.08, 1.6, DARK);
      b(0, 1.3, 5.06, 0.9, 1.8, 0.06, DARK); b(0, 1.3, 5.02, 0.5, 0.5, 0.06, STEEL, e, 2);   // the hatch at the back
      // your crew mates at their stations
      const SK = [0.86, 0.68, 0.55];
      for (let i = 0; i < 4; i++) {
        const c = v.crew[i]; if (!c || c === G.player) continue;
        const j = JOBS[i], x = j.x + (i === 1 ? -0.4 : i === 2 ? 0.55 : i === 3 ? 0.5 : 0), z = j.z + (i === 0 ? 0.25 : i === 1 ? -0.8 : i === 2 ? 0.8 : i === 3 ? 0.5 : 0), col = TR.colOf(c), sit3 = i === 3, y0 = sit3 ? 0.55 : 0.2;
        if (!sit3) { b(x - 0.12, y0 + 0.42, z, 0.17, 0.84, 0.2, [0.13, 0.15, 0.2]); b(x + 0.12, y0 + 0.42, z, 0.17, 0.84, 0.2, [0.13, 0.15, 0.2]); }
        const ty = sit3 ? y0 + 0.5 : y0 + 1.14;
        b(x, ty, z, 0.46, 0.6, 0.26, col); b(x, ty + 0.48, z, 0.3, 0.3, 0.3, SK); b(x, ty + 0.66, z, 0.32, 0.1, 0.32, [0.1, 0.12, 0.2]);
      }
      parts(base, L, 1);
      return true;
    },

    // ---- a phone: which buttons show at this station, and what they say (null: you are not in a crewed submarine) ----
    touch(p) {
      const v = p && p.alive && p.veh && p.veh.crew && !TR.debug.auto ? p.veh : null;
      if (!v) return null;
      const n = H.near, big = !!v.T.gun2;
      if (H.use === 'helm') return { st: 'helm', jump: 'UP', slide: 'DIVE', aim: 'ZOOM', drive: 'LEAVE' };
      if (H.use === 'fire') return { st: big ? 'fire2' : 'fire', fire: 'MISSILE', reload: 'GIANT', aim: 'ZOOM', drive: 'LEAVE' };
      if (H.use === 'scope') return { st: 'scope', aim: 'ZOOM', drive: 'LEAVE' };
      if (n === 2) return { st: 'mine', fire: 'MINE' };
      return { st: n >= 0 ? 'walk' : 'walk0', drive: n === 3 ? 'LOOK' : 'TAKE' };
    },

    help(v, move) {
      const p = TR.G.player; if (!mine(v)) return move;
      const s = seatOf(p), F = TR.G.K ? TR.G.K('use') : 'F', E = TR.G.K ? TR.G.K('aim') : 'E', Rk = TR.G.K ? TR.G.K('reload') : 'R';
      if (document.body.classList.contains('touch')) return H.use === 'helm' ? 'Stick drives \u00b7 UP and DIVE \u00b7 drag to look \u00b7 LEAVE steps away' : H.use === 'fire' ? 'Drag to aim \u00b7 MISSILE fires \u00b7 LEAVE steps away' : H.use === 'scope' ? 'Drag to look \u00b7 LEAVE steps away' : 'You: ' + SEAT_NAME[s < 0 ? 3 : s] + ' \u00b7 Stick walks \u00b7 TAKE at a station for that job';
      if (H.use === 'helm') return 'WASD drive \u00b7 Space up \u00b7 Shift dive \u00b7 ' + E + ' zoom \u00b7 ' + F + ' step away';
      if (H.use === 'fire') return 'Mouse aims \u00b7 Click missile' + (v.T.gun2 ? ' \u00b7 ' + Rk + ' giant missile' : '') + ' \u00b7 ' + E + ' zoom \u00b7 ' + F + ' step away';
      if (H.use === 'scope') return 'Mouse looks \u00b7 ' + E + ' zoom \u00b7 ' + F + ' step away';
      return 'You: ' + SEAT_NAME[s < 0 ? 3 : s] + ' \u00b7 WASD walk \u00b7 ' + F + ' at a station to take that job';
    },

    // ---- the ring of the periscope, the blue of the water, and the line that says what a station does ----
    hud() {
      const G = TR.G, p = G.player;
      let sc = this.elS, tip = this.elT, wet = this.elW;
      if (!sc) {
        const st = document.createElement('style');
        st.textContent = '#subScope,#subWet{position:fixed;inset:0;pointer-events:none;z-index:5}#subWet{background:radial-gradient(circle at 50% 40%,rgba(20,120,150,.12),rgba(0,40,70,.42))}' +
          '#subScope{background:radial-gradient(circle at 50% 50%,transparent 0,transparent 40vmin,rgba(0,0,0,.55) 40.4vmin,#000 42vmin)}' +
          '#subScope i{position:absolute;left:50%;top:50%;background:rgba(10,20,14,.75)}#subScope .h{width:76vmin;height:2px;margin:-1px 0 0 -38vmin}#subScope .v{width:2px;height:76vmin;margin:-38vmin 0 0 -1px}' +
          '#subScope .t{position:absolute;left:50%;top:50%;width:18vmin;height:18vmin;margin:-9vmin 0 0 -9vmin;border:2px solid rgba(10,20,14,.6);border-radius:50%;background:none}' +
          '#subScope b{position:absolute;left:50%;top:calc(50% + 31vmin);transform:translateX(-50%);color:#d8ffe6;font:800 2.1vmin/1.2 inherit;letter-spacing:.14em;text-shadow:0 1px 3px #000;white-space:nowrap}' +
          '#subScope u{position:absolute;left:50%;top:calc(50% - 35vmin);transform:translateX(-50%);color:#ffd23f;font:900 2.4vmin/1.2 inherit;letter-spacing:.2em;text-decoration:none;text-shadow:0 1px 3px #000}' +
          '#subTip{position:absolute;top:64%;left:50%;transform:translateX(-50%);zoom:var(--s);background:rgba(10,14,26,.82);border-radius:12px;padding:8px 16px;font-size:18px;font-weight:800;text-align:center;white-space:nowrap}#subTip b{color:#ffd23f}#subTip span{display:block;font-size:12px;opacity:.8;font-weight:700}';
        st.textContent += 'body[data-sub] #tSlots,body[data-sub] #tHook,body[data-sub] #tDash,body[data-sub] #tStrike,body[data-sub] #tDuel,body[data-sub] #tFlare,body[data-sub] #tView{display:none!important}' +
          'body[data-sub^=walk] #tFire,body[data-sub=helm] #tFire,body[data-sub=scope] #tFire,body[data-sub=mine] #tDrive,body[data-sub=walk0] #tDrive{display:none!important}' +
          'body[data-sub^=walk] #tAim,body[data-sub=mine] #tAim,body[data-sub^=walk] #tJump,body[data-sub=mine] #tJump,body[data-sub^=fire] #tJump,body[data-sub=scope] #tJump{display:none!important}' +
          'body[data-sub^=walk] #tSlide,body[data-sub=mine] #tSlide,body[data-sub^=fire] #tSlide,body[data-sub=scope] #tSlide{display:none!important}' +
          'body[data-sub] #tReload{display:none!important}body[data-sub=fire2] #tReload{display:flex!important}body.touch[data-sub] #subTip{top:26%}' +
          'body.touch[data-sub] #vehHud{left:calc(14px / var(--s));right:auto;transform:none;bottom:auto;top:calc(47% / var(--s));width:230px;text-align:left;padding:5px 10px}body.touch[data-sub] #vehHud #vehHelp,body.touch[data-sub] #vehHud #vehInfo{display:none}body.touch[data-sub] #vehHud .vr{display:none}body.touch[data-sub] #vehHud #vehAmmo{font-size:11px;white-space:nowrap}' +
          'body.touch #subScope u{top:calc(50% - 25vmin)}';
        document.head.appendChild(st);
        wet = this.elW = document.createElement('div'); wet.id = 'subWet'; wet.className = 'hidden'; document.body.appendChild(wet);
        sc = this.elS = document.createElement('div'); sc.id = 'subScope'; sc.className = 'hidden'; sc.innerHTML = '<i class="h"></i><i class="v"></i><i class="t"></i><u></u><b></b>'; document.body.appendChild(sc);
        tip = this.elT = document.createElement('div'); tip.id = 'subTip'; tip.className = 'hidden'; ($('hud') || document.body).appendChild(tip);
      }
      const v = p && p.alive && p.veh && p.veh.crew && !TR.debug.auto && G.inMatch && (G.phase === 'live' || G.phase === 'countdown') && !G.podium && !G.replay ? p.veh : null;
      const scope = !!v && scoping();
      const ts = document.body.classList.contains('touch') && !document.body.classList.contains('tedit') ? this.touch(p) : null, tsS = ts && v ? ts.st : '';
      if ((document.body.dataset.sub || '') !== tsS) { if (tsS) document.body.dataset.sub = tsS; else delete document.body.dataset.sub; }
      if (sc.classList.contains('hidden') === scope) sc.classList.toggle('hidden', !scope);
      const under = H.under && !!G.inMatch && (scope || !v);
      if (wet.classList.contains('hidden') === under) wet.classList.toggle('hidden', !under);
      let txt = '';
      if (scope) {
        const T = v.T, hd = ((Math.round(-p.yaw * 180 / Math.PI) % 360) + 360) % 360, dep = v.dep > T.surf - 0.3 ? 'SURFACE' : Math.round(-v.dep) + ' M DEEP';
        const a = (H.use === 'helm' ? 'HELM' : H.use === 'fire' ? 'MISSILES' : 'PERISCOPE') + (H.under ? ' \u00b7 UNDER WATER' : '');
        const l = ('00' + hd).slice(-3) + '\u00b0 \u00b7 ' + Math.round(Math.abs(v.spd) * 3.6) + ' KM/H \u00b7 ' + dep + (H.use === 'fire' && v.lock && v.lock.alive ? ' \u00b7 LOCKED ON' : '');
        if (a + l !== this.scT) { this.scT = a + l; sc.querySelector('u').textContent = a; sc.querySelector('b').textContent = l; }
      } else if (v && H.near >= 0) {
        const n = H.near, s = seatOf(p), j = JOBS[n], tch = document.body.classList.contains('touch'), F = tch ? (n === 3 ? 'Tap LOOK' : 'Tap TAKE') : G.K ? G.K('use') : 'F', who = v.crew[n];
        if (n === 2) txt = '<b>' + (tch ? 'Tap MINE' : 'Click') + '</b> LAY A SEA MINE<span>' + (v.mines >= 1 ? Math.floor(v.mines) + ' left' + (s !== 2 && who ? ' \u00b7 you take over from ' + who.name : '') : 'None left. More are on the way') + '</span>';
        else if (n === 3) txt = '<b>' + F + '</b> PERISCOPE<span>Look outside</span>';
        else txt = '<b>' + F + '</b> ' + j.name + '<span>' + (s === n ? 'Your job: ' + j.does : who ? 'Take over from ' + who.name + ' and ' + j.does : 'Nobody is here. Take it and ' + j.does) + '</span>';
      }
      if (txt !== this.tipT) { this.tipT = txt; tip.innerHTML = txt; tip.classList.toggle('hidden', !txt); }
    }
  };
})();
