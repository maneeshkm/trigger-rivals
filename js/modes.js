// Trigger Rivals - three more ways to play, and the play of the match
//   Battle Royale: everybody drops from a plane onto a very big map, the safe zone shrinks, the last one standing wins.
//   Boss Fight:    you and three team-mates against one giant robot with a stomp, rockets and a laser.
//   Hide and Seek: the hiders look like crates, barrels and cones; the seekers have to find them before the time is up.
//   Play of the match: the best knockout of the match is shown again before the winners' podium.
(function () {
  'use strict';
  const TR = window.TR, M = TR.M, R = TR.R, World = TR.World, FX = TR.FX, A = TR.audio, I = TR.input;
  const S = () => TR.save.data, $ = (id) => document.getElementById(id), clamp = TR.clamp;
  const mb = M.create(), mp = M.create(), mm = M.create();
  const show = (id, on) => { const el = $(id); if (el) el.classList.toggle('hidden', !on); };
  const near = (c, x, z) => Math.hypot(c.x - x, c.z - z);
  const vol = (x, z, far) => { const p = TR.G.player; return clamp(1 - Math.hypot(x - p.x, z - p.z) / (far || 60), 0, 1); };
  // a thin box from a to b (g = how much it glows)
  function seg(ax, ay, az, bx, by, bz, w, c, g) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz) || 0.001;
    M.trs(mp, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, -Math.asin(dy / len), Math.atan2(dx, dz), w, w, len); R.box(mp, c[0], c[1], c[2], g || 0);
  }

  // ---------- battle royale ----------
  const PLANE_Y = 92, PLANE_V = 40;
  // the zone, step by step: [radius it shrinks to, seconds it waits first, seconds the shrinking takes, damage each second outside]
  const ZONE = [[150, 30, 35, 3], [85, 22, 30, 5], [42, 18, 26, 8], [18, 14, 22, 12], [0, 10, 24, 18]];
  const ZCOL = [0.75, 0.3, 1];

  // ---------- the boss ----------
  const BOSS_HP = { l1: 8000, l2: 11000, l3: 14000 }, BOSS_DMG = { l1: 0.6, l2: 0.8, l3: 1 };
  const STEEL = [0.3, 0.33, 0.4], DARK = [0.13, 0.14, 0.18], HAZ = [1, 0.8, 0.15], POD = [0.72, 0.16, 0.14];
  const EYE = [[1, 0.85, 0.25], [1, 0.5, 0.12], [1, 0.14, 0.1]];   // the visor goes from yellow to red as it gets angry
  const STOMP_R = 7.5;

  // ---------- hide and seek ----------
  // what a hider can look like: every hide and seek map has its own list
  const KIND_NAME = { crate: 'CRATE', barrel: 'BARREL', cone: 'CONE', plant: 'PLANT', chair: 'CHAIR', bush: 'BUSH' };
  const kinds = () => (World.def && World.def.kinds) || ['crate', 'barrel', 'cone'];
  const kindList = () => { const k = kinds().map((x) => KIND_NAME[x].toLowerCase() + (x === 'bush' ? 'es' : 's')); return k.slice(0, -1).join(', ') + ' and ' + k[k.length - 1]; };
  const HIDE_TIME = 20, SEEK_TIME = 100, seekTime = () => (World.def && World.def.seekTime) || SEEK_TIME;   // (a big maze gives the seekers longer)

  const Modes = TR.Modes = {
    boss: null, rec: [], clip: null, pend: null, recT: 0, hintT: 0,

    // ---- a new match ----
    setup() {
      const G = TR.G;
      this.boss = null; G.plane = null; G.zone = null; G.hideT = 0; G.replay = null; G.potmDone = false;
      this.rec.length = 0; this.clip = null; this.pend = null;
      document.body.classList.remove('zoneOut'); show('bossBar', false); show('blind', false); show('potm', false);
      if (G.rule === 'boss') {
        const d = S().diff, c = new TR.Char(G.nextId++, 'MEGA-BOT', 1, false, { guns: ['fists'], perk: '' });
        c.boss = true; c.scale = 2.6; c.col = [0.95, 0.3, 0.22]; c.hpFixed = BOSS_HP[d] || BOSS_HP.l3; c.dmgMul = BOSS_DMG[d] || 1;
        c.bw = 0.95; c.bh = 3.7; c.hw = 0.62; c.hh = 4.95;   // (its body and head are this much bigger for every shot)
        TR.Bots.init(c, { react: 0.4, aim: 0.1, turn: 2.4, dmg: 1, speed: 3, pause: 1.2, see: 200, nade: 0, dodge: 0 }, 'attack', 0);
        G.chars.push(c); this.boss = c;
      }
      if (G.rule === 'hide') {
        for (const c of G.chars) {
          if (c.team !== G.hideTeam) continue;
          c.prop = TR.pick(kinds()); c.hpFixed = 100; c.bw = 0.45; c.bh = 0.95; c.hw = 0.01; c.hh = 0.96;
        }
      }
    },
    // the winners' podium is about to start: everybody is a person again
    podium() { for (const c of TR.G.chars) { c.prop = null; c.ride = false; } show('bossBar', false); show('blind', false); document.body.classList.remove('zoneOut'); },
    // back in the lobby
    clear() {
      const G = TR.G;
      this.boss = null; G.plane = null; G.zone = null; G.hideT = 0; G.replay = null; this.rec.length = 0; this.clip = null; this.pend = null;
      document.body.classList.remove('zoneOut'); show('bossBar', false); show('blind', false); show('potm', false);
    },

    roundStart() {
      const G = TR.G;
      if (G.rule === 'br') this.brStart();
      if (G.rule === 'boss' && this.boss) { const b = this.boss; b.stage = 0; b.stompCd = 5; b.stomp = 0; b.rockCd = 4; b.rockN = 0; b.lasCd = 8; b.las = null; b.bot.diff.speed = 3; }
      if (G.rule === 'hide') {
        G.hideT = HIDE_TIME; G.roundT = HIDE_TIME + seekTime(); this.hintT = HIDE_TIME + 18;
        for (const c of G.chars) { c.spot = null; c.spotT = 0; c.roam = null; c.seenT = 0; }
        const p = G.player;
        if (p.prop) G.ui.toast('HIDE!', 'You are a ' + KIND_NAME[p.prop] + '. The seekers start in ' + HIDE_TIME + ' seconds. ' + (I.touch ? 'Tap FIRE' : 'Click') + ' to change shape, and stand still when one comes close.', 6);
        else G.ui.toast('YOU ARE A SEEKER', 'The hiders look like ' + kindList() + '. Shoot the ones that are not real before the time is up.', 6);
      }
    },

    // =====================================================================================
    // battle royale
    // =====================================================================================
    brStart() {
      const G = TR.G, hx = World.hx, hz = World.hz, dir = Math.random() < 0.5 ? 1 : -1, r0 = Math.hypot(hx, hz) + 12;
      G.plane = { x: -dir * (hx + 34), y: PLANE_Y, z: (Math.random() - 0.5) * hz * 0.9, dir };
      G.zone = { x: 0, z: 0, r: r0, fx: 0, fz: 0, fr: r0, tx: 0, tz: 0, tr: r0, stage: -1, wait: 0, dur: 1, k: 1, tick: 0, dps: 0 };
      this.zoneNext();
      for (const c of G.chars) {
        c.ride = true; c.dive = false; c.drop = null; c.outT = 0; c.outBy = '';
        c.jumpS = (Math.random() * 1.6 - 0.8) * hx;   // where along the flight a bot lets go
        c.yaw = dir > 0 ? -Math.PI / 2 : Math.PI / 2; c.pitch = -0.3;
      }
      this.ride(G.player, 0);
    },
    // the next, smaller circle: somewhere inside the one we have now
    zoneNext() {
      const G = TR.G, z = G.zone, hx = World.hx, hz = World.hz;
      z.stage++;
      const st = ZONE[Math.min(z.stage, ZONE.length - 1)], room = Math.max(0, z.r - st[0]);
      z.fx = z.x; z.fz = z.z; z.fr = z.r; z.tr = st[0]; z.wait = st[1]; z.dur = st[2]; z.dps = st[3]; z.k = 0;
      let pool = (G.spots || []).filter((s) => Math.abs(s.x) < hx - Math.min(st[0], hx * 0.5) && Math.abs(s.z) < hz - Math.min(st[0], hz * 0.5));
      if (z.stage > 0) pool = pool.filter((s) => Math.hypot(s.x - z.x, s.z - z.z) < room);
      const s = pool.length ? TR.pick(pool) : null;
      z.tx = s ? s.x : z.x; z.tz = s ? s.z : z.z;
    },
    // in the plane: you are carried along until you jump (true = this character is still on board)
    ride(c, dt) {
      const G = TR.G, pl = G.plane;
      if (!c.ride) {
        // a bot that has jumped steers for its own landing spot, so they do not all come down in one place
        if (c.drop) { if (c.onGround || !c.alive) c.drop = null; else if (c !== G.player || TR.debug.auto) { const dx = c.drop.x - c.x, dz = c.drop.z - c.z, d = Math.hypot(dx, dz) || 1, sp = Math.min(13, d * 2); c.vx = dx / d * sp; c.vz = dz / d * sp; } }
        return false;
      }
      if (!pl) { c.ride = false; return false; }
      c.x = pl.x - pl.dir * ((c.id % 6) * 1.3 - 3.2); c.y = pl.y; c.z = pl.z + ((c.id % 3) - 1) * 0.7;
      c.vx = c.vy = c.vz = 0; c.onGround = false; c.protectT = 0.5; c.chute = 0;
      if (G.phase !== 'live') return true;
      const s = pl.x * pl.dir, me = c === G.player && !TR.debug.auto;
      if (me ? (I.just.Space && s > -World.hx) || s >= World.hx * 0.86 : s >= c.jumpS) {
        c.ride = false; c.dive = true; c.vx = pl.dir * 10; c.vy = -6; c.y = pl.y - 3; c.protectT = 0;
        c.drop = { x: clamp(c.x + (Math.random() - 0.5) * 70, -World.hx + 12, World.hx - 12), z: clamp(c.z + (Math.random() - 0.5) * 190, -World.hz + 12, World.hz - 12) };
        if (c === G.player) { A.play('spawn', 0.6); G.ui.notice('DIVE!', 'Steer with the ' + (I.touch ? 'stick' : 'move keys') + '. Your parachute opens by itself near the ground.'); }
      }
      return c.ride;
    },
    // while you sit in the plane you look at it from behind
    rideCam(cam, p, dt) {
      const G = TR.G, pl = G.plane || p, cp = Math.cos(p.pitch), fx = -Math.sin(p.yaw) * cp, fy = Math.sin(p.pitch), fz = -Math.cos(p.yaw) * cp, d = 30;
      cam.x = pl.x - fx * d; cam.y = pl.y + 5 - fy * d; cam.z = pl.z - fz * d; cam.yaw = p.yaw; cam.pitch = p.pitch;
      cam.fov += (TR.BASE_FOV - cam.fov) * Math.min(1, 14 * dt); G.adsK = 0;
    },
    zoneHurt(c, amt) {
      const G = TR.G;
      if (c.veh) { TR.Veh.hurt(c.veh, amt * 6, null, 'zone'); return; }
      c.hp -= amt; c.lastHitT = G.time;
      if (c === G.player) A.play('hurt', 0.35);
      if (c.hp <= 0) { c.outBy = 'the zone'; TR.Combat.down(c, c, false, 'zone'); c.kills--; G.teamKills[c.team]--; }
    },
    brStep(dt) {
      const G = TR.G, pl = G.plane, z = G.zone, p = G.player;
      if (pl) { pl.x += pl.dir * PLANE_V * dt; if (pl.x * pl.dir > World.hx + 80) G.plane = null; }
      if (!z) return;
      if (z.wait > 0) {
        z.wait -= dt;
        if (z.wait <= 0) { G.ui.notice('THE ZONE IS SHRINKING', this.outside(p) ? 'You are outside the white circle. Run!' : 'Stay inside the white circle on your map.'); A.play('beep', 0.7); }
      } else if (z.k < 1) {
        z.k = Math.min(1, z.k + dt / z.dur);
        z.x = z.fx + (z.tx - z.fx) * z.k; z.z = z.fz + (z.tz - z.fz) * z.k; z.r = z.fr + (z.tr - z.fr) * z.k;
        if (z.k >= 1 && z.stage < ZONE.length - 1) this.zoneNext();
      }
      z.tick -= dt;
      if (z.tick <= 0) {
        z.tick = 0.5;
        for (const c of G.chars.slice()) if (c.alive && !c.ride && !c.puppet && near(c, z.x, z.z) > z.r) this.zoneHurt(c, z.dps * 0.5);
      }
    },
    // is this character outside the circle the zone is shrinking to?
    outside(c) { const z = TR.G.zone; return !!z && near(c, z.tx, z.tz) > z.tr; },
    drawBr() {
      const G = TR.G, pl = G.plane, z = G.zone, t = G.time, cam = G.cam;
      if (pl) {
        const d = pl.dir, x = pl.x, y = pl.y - 1.4, zz = pl.z, box = (ox, oy, oz, sx, sy, sz, c, g) => { M.trs(mp, x + ox * d, y + oy, zz + oz, 0, 0, sx, sy, sz); R.box(mp, c[0], c[1], c[2], g || 0); };
        const body = [0.62, 0.66, 0.7], dk = [0.3, 0.33, 0.38], st = [1, 0.75, 0.15];
        box(0, 0, 0, 24, 3.2, 3.6, body); box(13, -0.2, 0, 3, 2.4, 2.8, body); box(15, -0.5, 0, 1.6, 1.4, 1.8, dk); box(12.6, 0.9, 0, 1.6, 0.9, 2.6, [0.2, 0.3, 0.42], 0.2);
        box(1, 1.3, 0, 5.4, 0.45, 34, body); box(1, 1.0, 9, 3.4, 1.3, 1.5, dk); box(1, 1.0, -9, 3.4, 1.3, 1.5, dk); box(1, 1.0, 5, 3.4, 1.3, 1.5, dk); box(1, 1.0, -5, 3.4, 1.3, 1.5, dk);
        box(-11, 3.3, 0, 4, 4.6, 0.5, body); box(-11.4, 1.3, 0, 3, 0.35, 11, body); box(-2, 0, 0, 2.2, 3.25, 3.65, st); box(-11, 4.6, 0, 4.05, 1.1, 0.55, st);
        for (const s of [9, -9, 5, -5]) { M.trs(mp, x + 3 * d, y + 1, zz + s, t * 30, 0, 0.12, 3.2, 0.3); R.box(mp, 0.1, 0.1, 0.12, 0); }
      }
      if (!z || z.r < 0.5) return;
      // the zone wall: a ring of tall glowing panels (only the part near you is drawn)
      const n = clamp(Math.round(z.r * 0.9), 24, 150), w = z.r * 6.2832 / n, pulse = 0.2 + 0.05 * Math.sin(t * 3);
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.2832, x = z.x + Math.cos(a) * z.r, zz = z.z + Math.sin(a) * z.r;
        if (Math.hypot(x - cam.x, zz - cam.z) > 260) continue;
        M.trs(mp, x, 30, zz, 0, -a, 0.3, 60, w * 1.02); R.glow(mp, ZCOL[0], ZCOL[1], ZCOL[2], pulse);
        M.trs(mp, x, 0.15, zz, 0, -a, 0.5, 0.3, w * 1.02); R.box(mp, ZCOL[0], ZCOL[1], ZCOL[2], 1);
      }
    },

    // =====================================================================================
    // the boss
    // =====================================================================================
    bossStep(dt) {
      const G = TR.G, b = this.boss;
      if (!b || !b.alive) return;
      const foes = G.chars.filter((c) => c.alive && c.team === 0), k = b.hp / b.maxHp, stage = k < 0.33 ? 2 : k < 0.66 ? 1 : 0, fast = stage === 2 ? 0.7 : 1;
      if (stage > b.stage) {
        // it gets angrier at two thirds and at one third of its health, and everybody who was knocked out comes back
        b.stage = stage; b.bot.diff.speed = 3 + stage * 0.7;
        let back = 0;
        for (const c of G.chars) if (c.team === 0 && !c.alive) { c.spawn(TR.pick(World.spawns[0])); FX.beam(c.x, c.z, TR.TEAM_COL[0], 0.6); back++; }
        show('dead', false); show('specBar', false);
        TR.Prog.callout(stage === 2 ? 'MEGA-BOT IS FURIOUS' : 'MEGA-BOT IS ANGRY', (stage === 2 ? 'More rockets, and everything is faster.' : 'Now it fires a laser too.') + (back ? '  Your team is back.' : ''), '', 'streak');
        FX.burst(b.x, b.y + 3.4, b.z, EYE[stage], 26, 8, 0.22); G.shake = Math.max(G.shake, 0.6);
      }
      // nobody can stand inside the robot: it shoves you out of its way
      for (const c of foes) {
        const d = near(c, b.x, b.z);
        if (d >= 1.7 || c.veh || c.y - b.y > 4.6) continue;
        const ux = d > 0.05 ? (c.x - b.x) / d : -Math.sin(b.yaw), uz = d > 0.05 ? (c.z - b.z) / d : -Math.cos(b.yaw), nx = b.x + ux * 1.72, nz = b.z + uz * 1.72;
        if (!World.overlap(nx, c.y + 0.05, nz, 0.36, 1.8)) { c.x = nx; c.z = nz; }
      }
      // --- stomp: a red ring warns you, then everybody on the ground inside it is thrown back ---
      b.stompCd -= dt;
      if (b.stomp > 0) {
        b.stomp -= dt;
        if (b.stomp <= 0) {
          for (const c of foes) {
            const d = near(c, b.x, b.z) || 0.1;
            if (d > STOMP_R || c.y - b.y > 1.1 || c.veh) continue;   // (jump over the shockwave and it misses you)
            TR.Combat.damage(c, 45, b, false, 'stomp');
            TR.Combat.knock(c, (c.x - b.x) / d * 9, 6, (c.z - b.z) / d * 9);
          }
          FX.burst(b.x, b.y + 0.3, b.z, [1, 0.6, 0.2], 34, 11, 0.2); FX.burst(b.x, b.y + 0.3, b.z, [0.6, 0.55, 0.5], 20, 6, 0.26);
          A.play('boom', vol(b.x, b.z, 70)); if (near(G.player, b.x, b.z) < 26) G.shake = Math.max(G.shake, 0.9);
        }
      } else if (b.stompCd <= 0 && foes.some((c) => near(c, b.x, b.z) < 6.5)) { b.stomp = 0.9; b.stompCd = 4.6 * fast; A.play('beep', vol(b.x, b.z, 50)); }
      // --- rockets from the shoulders: slow enough to run away from ---
      b.rockCd -= dt;
      if (b.rockCd <= 0 && foes.length && !b.las) { b.rockCd = 6.5 * fast; b.rockN = stage === 2 ? 5 : 3; b.rockT = 0; }
      if (b.rockN > 0 && foes.length) {
        b.rockT -= dt;
        if (b.rockT <= 0) {
          b.rockT = 0.24; b.rockN--;
          const t = TR.pick(foes), side = b.rockN % 2 ? 1 : -1, sx = b.x + Math.cos(b.yaw) * 1.5 * side, sy = b.y + 4.3, sz = b.z - Math.sin(b.yaw) * 1.5 * side;
          const tx = t.x + t.vx * 0.4 + (Math.random() - 0.5) * 2, ty = t.y + 0.6, tz = t.z + t.vz * 0.4 + (Math.random() - 0.5) * 2, dl = Math.hypot(tx - sx, ty - sy, tz - sz) || 1, sp = 22;
          TR.Nades.list.push({ wid: 'v_rocket', owner: b, dmg: 38, radius: 3.8, life: 5, kind: 'rocket', col: [1, 0.45, 0.15], burn: 0, x: sx, y: sy, z: sz, vx: (tx - sx) / dl * sp, vy: (ty - sy) / dl * sp, vz: (tz - sz) / dl * sp });
          A.play('rocket', vol(b.x, b.z, 70) * 0.7);
        }
      }
      // --- laser (from the second stage on): a thin red line follows somebody for a second, then the beam burns along the ground ---
      if (stage >= 1) {
        b.lasCd -= dt;
        if (!b.las && b.lasCd <= 0 && foes.length) { const t = TR.pick(foes); b.las = { t: 0, who: t, x: t.x, z: t.z, hum: 0 }; b.lasCd = 10 * fast; A.play('beep', vol(b.x, b.z, 60)); }
      }
      const L = b.las;
      if (L) {
        L.t += dt;
        const who = L.who && L.who.alive ? L.who : foes[0];
        if (who) {
          // the point the beam is aimed at chases its target, but not as fast as the target can run
          const dx = who.x - L.x, dz = who.z - L.z, d = Math.hypot(dx, dz) || 1, sp = (L.t < 1.1 ? 9 : 4.6) * dt, m = Math.min(1, sp / d);
          L.x += dx * m; L.z += dz * m;
        }
        const ox = b.x, oy = b.y + 4.55, oz = b.z, ax = L.x - ox, ay = 0.7 - oy, az = L.z - oz, al = Math.hypot(ax, ay, az) || 1, ux = ax / al, uy = ay / al, uz = az / al;
        const len = Math.min(World.ray(ox, oy, oz, ux, uy, uz, 90), uy < -0.02 ? (oy - 0.05) / -uy : 90);
        L.ex = ox + ux * len; L.ey = oy + uy * len; L.ez = oz + uz * len;
        if (L.t >= 1.1) {
          for (const c of foes) {
            // how far is this character from the beam?
            const px = c.x - ox, py = c.y + 1 - oy, pz = c.z - oz, q = clamp(px * ux + py * uy + pz * uz, 0, len);
            if (Math.hypot(px - ux * q, py - uy * q, pz - uz * q) < 0.9) TR.Combat.damage(c, 70 * dt, b, false, 'b_laser');
          }
          if (Math.random() < dt * 30) FX.burst(L.ex, L.ey + 0.1, L.ez, [1, 0.4, 0.2], 2, 4, 0.14);
          L.hum -= dt; if (L.hum <= 0) { L.hum = 0.22; A.play('hit', vol(b.x, b.z, 60) * 0.5); }
        }
        if (L.t > 2.9 || !foes.length) b.las = null;
      }
    },
    drawBoss(c) {
      const G = TR.G, t = G.time, s = c.scale || 1, st = c.stage || 0, e = EYE[st], hit = t - (c.lastHitT || -9) < 0.07 ? 0.65 : 0;
      const sw = Math.sin(c.walkPhase * 0.6) * 0.55 * c.walkAmt, up = c.stomp > 0 ? Math.sin((0.9 - c.stomp) / 0.9 * Math.PI) * 0.9 : 0, pulse = 0.7 + 0.3 * Math.sin(t * (4 + st * 4));
      M.trs(mb, c.x, c.y + up, c.z, 0, c.yaw, s, s, s);
      const part = (x, y, z, w, h, l, col, g, rx) => { M.trs(mp, x, y, z, rx || 0, 0, w, h, l); M.mul(mm, mb, mp); R.box(mm, col[0], col[1], col[2], Math.max(g || 0, hit)); };
      part(-0.2, 0.44, 0, 0.22, 0.84, 0.26, STEEL, 0, sw); part(0.2, 0.44, 0, 0.22, 0.84, 0.26, STEEL, 0, -sw);
      part(-0.2, 0.07, -0.06 - sw * 0.3, 0.3, 0.14, 0.44, DARK); part(0.2, 0.07, -0.06 + sw * 0.3, 0.3, 0.14, 0.44, DARK);
      part(-0.2, 0.5, -0.14, 0.24, 0.16, 0.04, HAZ); part(0.2, 0.5, -0.14, 0.24, 0.16, 0.04, HAZ);
      part(0, 0.92, 0, 0.62, 0.2, 0.38, DARK);
      part(0, 1.3, 0, 0.82, 0.6, 0.5, STEEL); part(0, 1.04, -0.255, 0.82, 0.06, 0.02, HAZ); part(0, 1.56, -0.255, 0.82, 0.05, 0.02, HAZ);
      part(0, 1.3, -0.26, 0.26, 0.26, 0.05, e, pulse);   // the core in its chest
      part(0, 1.3, 0.27, 0.5, 0.44, 0.08, DARK); part(-0.16, 1.66, 0.25, 0.08, 0.3, 0.08, DARK); part(0.16, 1.66, 0.25, 0.08, 0.3, 0.08, DARK);
      part(-0.58, 1.6, 0, 0.34, 0.3, 0.46, POD); part(0.58, 1.6, 0, 0.34, 0.3, 0.46, POD);
      part(-0.58, 1.62, -0.24, 0.24, 0.18, 0.04, DARK, c.rockN > 0 ? 0.6 : 0); part(0.58, 1.62, -0.24, 0.24, 0.18, 0.04, DARK, c.rockN > 0 ? 0.6 : 0);
      part(-0.6, 1.12, 0, 0.2, 0.62, 0.22, STEEL, 0, -sw); part(0.6, 1.12, 0, 0.2, 0.62, 0.22, STEEL, 0, sw);
      part(-0.6, 0.74, sw * 0.25, 0.3, 0.26, 0.32, DARK); part(0.6, 0.74, -sw * 0.25, 0.3, 0.26, 0.32, DARK);
      part(0, 1.75, 0, 0.36, 0.28, 0.36, DARK); part(0, 1.76, -0.185, 0.3, 0.08, 0.03, e, 1); part(0.12, 1.98, 0, 0.03, 0.22, 0.03, STEEL); part(0.12, 2.1, 0, 0.05, 0.05, 0.05, e, pulse);
      if (st === 2 && Math.random() < 0.25) FX.puff(c.x + (Math.random() - 0.5) * 1.2, c.y + 4.9, c.z + (Math.random() - 0.5) * 1.2, 0, 1.8, 0, 0.8, 0.22, [0.25, 0.25, 0.27], 0, 1.2);
      // the warning ring before a stomp
      if (c.stomp > 0) {
        const k = 1 - c.stomp / 0.9, r = STOMP_R * (0.35 + 0.65 * k);
        for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283 + t; M.trs(mp, c.x + Math.cos(a) * r, c.y + 0.1, c.z + Math.sin(a) * r, 0, -a, 0.3, 0.12, r * 0.36); R.box(mp, 1, 0.2 + 0.3 * k, 0.1, 1); }
      }
      // the laser: a thin line while it aims, a thick beam while it burns
      const L = c.las;
      if (L && L.ex !== undefined) {
        const ox = c.x, oy = c.y + 4.55, oz = c.z, on = L.t >= 1.1;
        seg(ox, oy, oz, L.ex, L.ey, L.ez, on ? 0.2 : 0.05, [1, 0.25, 0.15], 1);
        if (on) { const dx = L.ex - ox, dy = L.ey - oy, dz = L.ez - oz, len = Math.hypot(dx, dy, dz) || 1; M.trs(mp, (ox + L.ex) / 2, (oy + L.ey) / 2, (oz + L.ez) / 2, -Math.asin(dy / len), Math.atan2(dx, dz), 0.7, 0.7, len); R.glow(mp, 1, 0.3, 0.15, 0.3); }
        else { M.trs(mp, L.x, 0.08, L.z, 0, t * 3, 1.3, 0.08, 1.3); R.box(mp, 1, 0.2, 0.1, 1); }
      }
    },

    // =====================================================================================
    // hide and seek
    // =====================================================================================
    // a seeker waits (and sees nothing) while the hiders hide
    frozen(c) { const G = TR.G; return G.rule === 'hide' && G.hideT > 0 && G.phase === 'live' && !c.prop; },
    // can this seeker tell that the crate over there is a hider? Only close up, or when it moves.
    spotted(c, e, dist) {
      const G = TR.G;
      if (G.hideT > 0) return false;
      if (e.seenT > G.time || dist < 4.2 || (dist < 26 && Math.hypot(e.vx, e.vz) > 1.2) || G.time - (e.lastHitT || -9) < 1.5) { e.seenT = G.time + 1.5; return true; }
      return false;
    },
    // a good place to hide: next to a real crate or barrel, far away from the seekers
    hideSpot(c) {
      const G = TR.G, seekers = G.chars.filter((e) => e.alive && !e.prop && e.team !== c.team), out = [];
      for (const p of TR.Phys.props) {
        if (p.dead || kinds().indexOf(p.kind) < 0) continue;
        for (let i = 0; i < 4; i++) {
          const a = Math.random() * 6.283, x = p.x + Math.cos(a) * 1.15, z = p.z + Math.sin(a) * 1.15;
          if (TR.Nav.blockedAt(x, z) || World.overlap(x, 0.05, z, 0.45, 1.2)) continue;
          let d = 1e9; for (const s of seekers) d = Math.min(d, near(s, x, z));
          if (G.chars.some((e) => e !== c && e.prop && e.spot && Math.hypot(e.spot.x - x, e.spot.z - z) < 2.5)) continue;
          out.push({ x, z, d, kind: p.kind }); break;
        }
      }
      out.sort((a, b) => b.d - a.d);
      const pick = out.length ? out[Math.floor(Math.random() * Math.max(1, Math.ceil(out.length * 0.4)))] : null;
      if (pick) { c.prop = pick.kind; return pick; }
      return G.spots && G.spots.length ? TR.pick(G.spots) : { x: c.x, z: c.z };
    },
    hideStep(dt) {
      const G = TR.G, p = G.player;
      if (G.hideT > 0) {
        G.hideT -= dt;
        if (G.hideT <= 0) { G.ui.toast(p.prop ? 'THE SEEKERS ARE COMING' : 'GO!', p.prop ? 'Stay still. You win if you are not found for ' + seekTime() + ' seconds.' : 'Find every hider in ' + seekTime() + ' seconds.', 3); A.play('go'); }
      }
      // you: click to turn into the next thing
      if (p.alive && p.prop && I.justL && !TR.debug.auto) { const ks = kinds(); p.prop = ks[(ks.indexOf(p.prop) + 1) % ks.length]; A.play('ui'); G.ui.notice('YOU ARE A ' + KIND_NAME[p.prop], 'Stand next to real ones and keep still.'); }
      // every so often the hiders sparkle for a moment, so the seekers get a clue
      this.hintT -= dt;
      if (this.hintT <= 0 && G.hideT <= 0) {
        this.hintT = 18;
        let best = 1e9;
        const live = [];
        for (const c of G.chars) if (c.alive && c.prop) { FX.burst(c.x, c.y + 1.1, c.z, [1, 0.9, 0.3], 9, 2.6, 0.12); best = Math.min(best, near(c, p.x, p.z)); live.push(c); }
        // the seeker bots get the clue too: each one heads for somewhere near a hider
        for (const c of G.chars) if (c.alive && !c.prop && c !== p && live.length) { const h = TR.pick(live); c.roam = { x: h.x + (Math.random() - 0.5) * 9, z: h.z + (Math.random() - 0.5) * 9 }; c.roamT = G.time + 14; }
        if (!p.prop && best < 1e9) { A.play('beep', clamp(1.1 - best / 45, 0.15, 1)); G.ui.notice('A CLUE', 'The hiders sparkled for a moment. The louder the beep, the closer one is.'); }
        else if (p.prop && p.alive) G.ui.notice('YOU SPARKLED', 'The seekers get a clue every ' + 18 + ' seconds.');
      }
    },
    drawProp(c) {
      const G = TR.G, hit = G.time - (c.lastHitT || -9) < 0.09 ? 0.6 : 0;
      TR.Phys.drawKind(c.prop, c.x, c.y, c.z, c.yaw, hit);
    },
    // a hider sees their own crate from behind
    propCam(cam, p, dt) {
      const G = TR.G, bx = Math.sin(p.yaw), bz = Math.cos(p.yaw), dist = Math.max(0.9, Math.min(3.6, World.ray(p.x, p.y + 1.5, p.z, bx, 0, bz, 4.2) - 0.35));
      cam.x = p.x + bx * dist; cam.y = p.y + 1.7 - p.pitch * 1.6; cam.z = p.z + bz * dist; cam.yaw = p.yaw; cam.pitch = p.pitch * 0.7 - 0.22;
      cam.y = Math.max(p.y + 0.5, cam.y);
      if (World.def.ceil) cam.y = Math.min(cam.y, World.def.ceil - 0.25);   // (stay under the roof)
      cam.fov += (TR.BASE_FOV - cam.fov) * Math.min(1, 14 * dt); G.adsK = 0;
    },

    // ---- where a bot wants to walk in these modes (null = it decides for itself) ----
    lure(c) {
      const G = TR.G, z = G.zone;
      if (G.rule === 'br' && z) {
        if (near(c, z.tx, z.tz) < z.tr * 0.8) return null;
        if (!c.zoneGo || near(c.zoneGo, z.tx, z.tz) > z.tr * 0.6) { const a = Math.random() * 6.283, r = Math.random() * z.tr * 0.5; c.zoneGo = { x: z.tx + Math.cos(a) * r, z: z.tz + Math.sin(a) * r }; }
        return c.zoneGo;
      }
      if (G.rule === 'hide') {
        if (c.prop) {
          if (!c.spot || (c.lastHitT || 0) > c.spotT) { c.spot = this.hideSpot(c); c.spotT = G.time; }
          return c.spot;
        }
        if (!c.roam || c.roamT < G.time || near(c, c.roam.x, c.roam.z) < 2.5) { c.roam = G.spots && G.spots.length ? TR.pick(G.spots) : { x: 0, z: 0 }; c.roamT = G.time + 8 + Math.random() * 4; }
        return c.roam;
      }
      return null;
    },

    // ---- every frame of a live round. Returns how the match ended (boss fight and hide and seek), or null ----
    step(dt) {
      const G = TR.G, p = G.player;
      if (G.rule === 'br') { this.brStep(dt); return null; }
      if (G.rule === 'boss') {
        this.bossStep(dt);
        const b = this.boss;
        if (b && !b.alive) return { won: true, team: 0, title: 'ROBOT DESTROYED', score: 'Your team took down <b>MEGA-BOT</b>', head: 'YOU WIN', sub: 'The robot is scrap.', pay: 8000 };
        if (!G.chars.some((c) => c.team === 0 && c.alive)) return { won: false, team: 1, title: 'DEFEAT', score: '<b>MEGA-BOT</b> knocked out your whole team with ' + Math.ceil(b.hp / b.maxHp * 100) + '% of its health left', head: 'MEGA-BOT WINS', sub: 'Everybody is down.', pay: 1000 };
        if (G.roundT <= 0) return { won: false, team: 1, title: 'TIME UP', score: '<b>MEGA-BOT</b> still had ' + Math.ceil(b.hp / b.maxHp * 100) + '% of its health', head: 'TIME UP', sub: 'The robot is still standing.', pay: 1000 };
      }
      if (G.rule === 'hide') {
        this.hideStep(dt);
        const left = G.chars.filter((c) => c.prop && c.alive).length, mine = p.team === G.hideTeam;
        if (!left) return { won: !mine, team: 1 - G.hideTeam, title: mine ? 'FOUND' : 'VICTORY', score: 'The seekers found <b>every hider</b>', head: mine ? 'THE SEEKERS WIN' : 'YOU WIN', sub: 'Every hider was found.', pay: mine ? 1000 : 4000 };
        if (G.roundT <= 0) return { won: mine, team: G.hideTeam, title: mine ? 'VICTORY' : 'TIME UP', score: '<b>' + left + '</b> ' + (left === 1 ? 'hider was' : 'hiders were') + ' never found', head: mine ? 'YOU WIN' : 'THE HIDERS WIN', sub: left + (left === 1 ? ' hider was' : ' hiders were') + ' never found.', pay: mine ? 4000 : 1000 };
      }
      return null;
    },

    draw() {
      const G = TR.G;
      if (G.rule === 'br') this.drawBr();
    },

    // ---- what the top of the screen says in these modes (null = not one of them) ----
    hud(clock) {
      const G = TR.G, p = G.player;
      if (G.rule === 'br') {
        const z = G.zone, alive = G.chars.filter((c) => c.alive).length, out = !!z && p.alive && !p.ride && near(p, z.x, z.z) > z.r;
        document.body.classList.toggle('zoneOut', out && G.phase === 'live');
        const zt = !z ? '' : z.wait > 0 ? 'Zone shrinks in ' + Math.ceil(z.wait) : z.k < 1 ? 'The zone is shrinking' : 'Final zone';
        return { l: 'ALIVE ' + alive, r: 'KO ' + p.kills, lbl: 'BATTLE ROYALE  -  LAST ONE STANDING', t: clock, mine: zt, mc: z && z.wait <= 0 ? 'warn' : '',
          theirs: p.ride ? (I.touch ? 'JUMP to drop out of the plane' : 'SPACE to jump out of the plane') : out ? 'OUTSIDE THE ZONE: run to the circle!' : z && this.outside(p) ? 'Move into the white circle' : 'You are in the safe zone', tc: out ? 'warn' : !p.ride && z && !this.outside(p) ? 'good' : '' };
      }
      if (G.rule === 'boss') {
        const b = this.boss, team = G.chars.filter((c) => c.team === 0), up = team.filter((c) => c.alive).length, bar = $('bossBar');
        if (bar && b) { show('bossBar', G.phase === 'live' || G.phase === 'countdown'); const k = clamp(b.hp / b.maxHp, 0, 1); bar.lastChild.firstChild.style.width = (k * 100).toFixed(1) + '%'; bar.className = 'st' + (b.stage || 0); }
        return { l: 'TEAM ' + up + '/' + team.length, r: b ? Math.ceil(b.hp / b.maxHp * 100) + '%' : '', lbl: 'BOSS FIGHT', t: clock, mine: 'Jump over the stomp, run from the laser', mc: '',
          theirs: !b ? '' : b.las ? (b.las.t < 1.1 ? 'LASER: it is aiming!' : 'LASER!') : b.stomp > 0 ? 'STOMP: jump!' : b.rockN > 0 ? 'ROCKETS!' : ['Aim for the head', 'It is angry', 'It is furious'][b.stage || 0], tc: b && (b.las || b.stomp > 0 || b.rockN > 0) ? 'warn' : '' };
      }
      if (G.rule === 'hide') {
        const left = G.chars.filter((c) => c.prop && c.alive).length, all = G.chars.filter((c) => c.team === G.hideTeam).length, hiding = G.hideT > 0, blind = hiding && !p.prop && G.phase === 'live';
        show('blind', blind);
        if (blind) $('blindT').textContent = String(Math.ceil(G.hideT));
        return { l: 'HIDERS ' + left + '/' + all, r: p.prop ? 'HIDE' : 'SEEK', lbl: 'HIDE AND SEEK', t: clock,
          mine: p.prop ? (p.alive ? 'You are a ' + KIND_NAME[p.prop].toLowerCase() + (I.touch ? '' : '  -  click to change') : 'You were found') : 'Find the hiders: ' + left + ' left', mc: '',
          theirs: hiding ? 'The seekers start in ' + Math.ceil(G.hideT) : p.prop ? 'Stay still when a seeker is close' : 'Shoot ' + kindList(), tc: hiding ? 'good' : '' };
      }
      return null;
    },
    mini(g, X, Z) {
      const G = TR.G, z = G.zone, pl = G.plane;
      if (G.rule !== 'br') return;
      if (z) {
        const s = X(1) - X(0);
        g.lineWidth = 1.5; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(X(z.tx), Z(z.tz), Math.max(1.5, z.tr * s), 0, 6.3); g.stroke();
        g.lineWidth = 2; g.strokeStyle = '#c86bff'; g.beginPath(); g.arc(X(z.x), Z(z.z), Math.max(1.5, z.r * s), 0, 6.3); g.stroke();
      }
      if (pl) { g.fillStyle = '#ffffff'; g.fillRect(X(pl.x) - 5, Z(pl.z) - 1.5, 10, 3); g.fillRect(X(pl.x) - 1.5, Z(pl.z) - 5, 3, 10); }
    },

    // =====================================================================================
    // play of the match
    // =====================================================================================
    // a few times a second: where everybody is (the last six seconds are kept)
    record(dt) {
      const G = TR.G;
      this.recT -= dt;
      if (this.recT > 0) return;
      this.recT = 1 / 15;
      const s = [];
      for (const c of G.chars) s.push(c.id, c.alive && !c.veh && !c.ride ? 1 : 0, c.x, c.y, c.z, c.yaw, c.pitch, c.walkPhase, c.walkAmt, c.fireT > 0 ? 1 : 0);
      this.rec.push({ t: G.time, s });
      while (this.rec.length && G.time - this.rec[0].t > 6) this.rec.shift();
      const p = this.pend;
      if (p && G.time - p.t > 1.1) this.keep();
    },
    // a knockout happened: is it the best one so far?
    kill(att, v, head, wid, how) {
      const G = TR.G;
      v.outT = G.time; if (wid !== 'zone') v.outBy = '';
      if (!att || att === v || v.dummy || att.veh || att.zombie || att.ride || G.phase !== 'live') return;
      const d = Math.hypot(att.x - v.x, att.z - v.z);
      let sc = 1 + Math.min(3, d / 25) + (head ? 2 : 0) + (how === 'backstab' || how === 'reflect' ? 2.5 : 0) + Math.min(4, (att.streak || 0) * 0.6) + (att === G.player ? 1.5 : 0) + (att.onGround ? 0 : 1.5) + (v.boss ? 8 : 0) + Math.random() * 0.5;
      if (att.koT && G.time - att.koT < 3) sc += 2.5;   // two in a row
      att.koT = G.time;
      if (this.pend) this.keep();
      if (this.clip && this.clip.score >= sc) return;
      this.pend = { att: att.id, vic: v.id, name: att.name, vname: v.name, wid, head, score: sc, t: G.time, vx: v.x, vy: v.y, vz: v.z, mine: att === G.player };
    },
    // the moment after the knockout has been recorded too: this one is now the clip to beat
    keep() {
      const p = this.pend;
      this.pend = null;
      if (!p) return;
      p.frames = this.rec.filter((f) => f.t >= p.t - 3.4);
      if (p.frames.length >= 8 && (!this.clip || p.score > this.clip.score)) this.clip = p;
    },
    replayStart() { if (this.pend) this.keep(); return this.play(this.clip, false); },
    // the killcam: the last moments before you were knocked out, seen over the shoulder of the one who did it
    killcamStart(k) { k.frames = this.rec.filter((f) => f.t >= k.t - 2.8); return k.frames.length >= 8 && this.play(k, true); },
    play(k, kc) {
      const G = TR.G;
      if (!k) return false;
      const by = {};
      for (const c of G.chars) by[c.id] = c;
      if (!by[k.att]) return false;
      const saved = G.chars.map((c) => ({ c, x: c.x, y: c.y, z: c.z, yaw: c.yaw, pitch: c.pitch, alive: c.alive, wp: c.walkPhase, wa: c.walkAmt, fireT: c.fireT, emote: c.emote }));
      for (const c of G.chars) c.emote = null;
      G.replay = { t: 0, clip: k, by, saved, i: 0, t0: k.frames[0].t, end: k.frames[k.frames.length - 1].t, boom: false, cam: false, kc: !!kc };
      const w = TR.WEAPONS[k.wid], how = TR.VEH_WEP[k.wid] || (w ? w.name : '');
      $('potm').firstChild.textContent = kc ? 'KILLCAM' : 'PLAY OF THE MATCH';
      $('potmWho').textContent = (kc ? k.name + ' knocked you out' : k.name) + (how ? '  \u00b7  ' + how : '') + (k.head ? '  \u00b7  HEADSHOT' : '');
      $('potmSkip').textContent = I.touch ? 'tap to skip' : 'Enter to skip';
      show('potm', true); $('hud').classList.add('podium'); show('dead', false); show('specBar', false);
      if (!kc) A.play('level', 0.6);
      return true;
    },
    replayEnd() {
      const G = TR.G, r = G.replay;
      if (!r) return;
      for (const s of r.saved) { const c = s.c; c.x = s.x; c.y = s.y; c.z = s.z; c.yaw = s.yaw; c.pitch = s.pitch; c.alive = s.alive; c.walkPhase = s.wp; c.walkAmt = s.wa; c.fireT = s.fireT; c.emote = s.emote; }
      G.replay = null; show('potm', false); $('hud').classList.remove('podium');
    },
    replayStep(dt) {
      const G = TR.G, r = G.replay, k = r.clip, fr = k.frames;
      if (I.just.Enter || I.just.Space || I.justL) { this.replayEnd(); return; }
      const now = r.t0 + r.t, slow = now > k.t - 0.35 && now < k.t + 0.12;
      r.t += dt * (slow ? 0.3 : 1);
      const time = r.t0 + r.t;
      if (time >= r.end + (r.kc ? 0.55 : 0.9)) { this.replayEnd(); return; }
      while (r.i < fr.length - 2 && fr[r.i + 1].t <= time) r.i++;
      const a = fr[r.i], b = fr[Math.min(fr.length - 1, r.i + 1)], q = clamp(b.t > a.t ? (time - a.t) / (b.t - a.t) : 0, 0, 1), seen = {};
      for (let j = 0; j < a.s.length; j += 10) {
        const c = r.by[a.s[j]];
        if (!c) continue;
        seen[c.id] = 1;
        // the same character in the next frame (it is nearly always in the same place in the list)
        let n = j; if (b.s[n] !== a.s[j]) { n = -1; for (let m = 0; m < b.s.length; m += 10) if (b.s[m] === a.s[j]) { n = m; break; } }
        const jump = n < 0 || Math.hypot(b.s[n + 2] - a.s[j + 2], b.s[n + 4] - a.s[j + 4]) > 12, u = jump ? 0 : q, sb = n < 0 ? a.s : b.s, o = n < 0 ? j : n;
        c.alive = !!a.s[j + 1];
        c.x = a.s[j + 2] + (sb[o + 2] - a.s[j + 2]) * u; c.y = a.s[j + 3] + (sb[o + 3] - a.s[j + 3]) * u; c.z = a.s[j + 4] + (sb[o + 4] - a.s[j + 4]) * u;
        c.yaw = a.s[j + 5] + TR.angDiff(sb[o + 5], a.s[j + 5]) * u; c.pitch = a.s[j + 6] + (sb[o + 6] - a.s[j + 6]) * u;
        c.walkPhase = a.s[j + 7] + (sb[o + 7] - a.s[j + 7]) * u; c.walkAmt = a.s[j + 8];
        c.fireT = a.s[j + 9] ? 0.05 : -1;
        if (c.id === k.att && a.s[j + 9] && r.shotI !== r.i) {
          // the shots of the one who made the play
          r.shotI = r.i;
          const cp = Math.cos(c.pitch), fx = -Math.sin(c.yaw) * cp, fy = Math.sin(c.pitch), fz = -Math.cos(c.yaw) * cp, ey = c.y + 1.62 * (c.scale || 1), len = Math.min(World.ray(c.x, ey, c.z, fx, fy, fz, 80), 80);
          FX.tracer(c.x + fx * 0.8, ey - 0.1, c.z + fz * 0.8, c.x + fx * len, ey + fy * len, c.z + fz * len, [1, 0.9, 0.5]);
        }
      }
      for (const c of G.chars) if (!seen[c.id]) c.alive = false;
      if (r.kc && r.boom && r.by[k.vic]) r.by[k.vic].alive = false;
      if (!r.boom && time >= k.t) { r.boom = true; FX.burst(k.vx, k.vy + 1, k.vz, [1, 0.85, 0.3], 22, 6, 0.16); A.play('kill'); }
    },
    // the camera of the replay: over the shoulder of whoever made the play, looking at the one they knocked out
    replayCam(cam, dt) {
      const G = TR.G, r = G.replay, k = r.clip, a = r.by[k.att];
      const dx = k.vx - a.x, dz = k.vz - a.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, es = a.scale || 1;
      const ox = -ux * 3.4 * es - uz * 1.5, oy = 0.75 * es, oz = -uz * 3.4 * es + ux * 1.5, ol = Math.hypot(ox, oy, oz);
      const free = Math.min(ol, World.ray(a.x, a.y + 1.5 * es, a.z, ox / ol, oy / ol, oz / ol, ol + 0.4) - 0.3), f = Math.max(0.25, free / ol);
      const cx = a.x + ox * f, cy = a.y + 1.5 * es + oy * f, cz = a.z + oz * f;
      const lx = a.x + dx * 0.65, ly = a.y + (k.vy - a.y) * 0.65 + 1.2, lz = a.z + dz * 0.65;
      const yaw = Math.atan2(-(lx - cx), -(lz - cz)), pitch = Math.atan2(ly - cy, Math.hypot(lx - cx, lz - cz)), q = r.cam ? Math.min(1, 6 * dt) : 1;
      r.cam = true;
      cam.x += (cx - cam.x) * q; cam.y += (cy - cam.y) * q; cam.z += (cz - cam.z) * q; cam.yaw += TR.angDiff(yaw, cam.yaw) * q; cam.pitch += (pitch - cam.pitch) * q;
      cam.fov += (TR.BASE_FOV * 0.9 - cam.fov) * Math.min(1, 8 * dt); G.adsK = 0;
    }
  };
  TR.VEH_WEP.zone = 'THE ZONE'; TR.VEH_WEP.stomp = 'STOMP'; TR.VEH_WEP.b_laser = 'LASER';
})();
