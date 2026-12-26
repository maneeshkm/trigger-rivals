// Trigger Rivals - more things: lifetime stats, titles, parachutes, killstreak rewards and supply crates
(function () {
  'use strict';
  const TR = window.TR, M = TR.M, R = TR.R, World = TR.World, FX = TR.FX, A = TR.audio, I = TR.input;
  const S = () => TR.save.data, $ = (id) => document.getElementById(id), clamp = TR.clamp;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = (n) => Math.floor(n || 0).toLocaleString('en-US');
  const m1 = new Float32Array(16);
  const n2 = (x) => Math.round(x * 100) / 100;

  // ---------- lifetime stats ----------
  const ST0 = ['ko', 'out', 'heads', 'wins', 'games', 'dmg', 'best', 'air', 'bomb', 'vehx', 'melee', 'crates', 'strikes'];
  function st() {
    const s = S();
    if (!s.st || typeof s.st !== 'object') s.st = {};
    for (const k of ST0) if (!(s.st[k] >= 0)) s.st[k] = 0;
    if (!s.st.wk || typeof s.st.wk !== 'object') s.st.wk = {};
    return s.st;
  }
  const val = (k) => (k === 'zwave' ? S().bestWave || 0 : k === 'level' ? TR.Prog.level() : st()[k] || 0);

  // ---------- titles: a badge and a few words next to your name, earned by playing ----------
  const TITLES = {
    '': { name: '', icon: '' },
    rookie: { name: 'Rookie', icon: '\u{1F331}', how: 'Play your first match', need: ['games', 1] },
    hunter: { name: 'Hunter', icon: '\u{1F3AF}', how: 'Get 50 knockouts', need: ['ko', 50] },
    sharp: { name: 'Sharpshooter', icon: '\u{1F441}', how: 'Get 25 headshot knockouts', need: ['heads', 25] },
    ace: { name: 'Ace Pilot', icon: '\u2708\uFE0F', how: 'Get 10 knockouts from a jet or helicopter', need: ['air', 10] },
    bomber: { name: 'Bomber', icon: '\u{1F4A3}', how: 'Get 10 knockouts with bombs or air strikes', need: ['bomb', 10] },
    buster: { name: 'Tank Buster', icon: '\u{1F4A5}', how: 'Destroy 10 vehicles', need: ['vehx', 10] },
    blade: { name: 'Blade Master', icon: '\u{1F5E1}\uFE0F', how: 'Get 25 knockouts with a melee weapon', need: ['melee', 25] },
    fire: { name: 'Unstoppable', icon: '\u{1F525}', how: 'Get 5 knockouts in a row', need: ['best', 5] },
    storm: { name: 'Legendary', icon: '\u26A1', how: 'Get 10 knockouts in a row', need: ['best', 10] },
    looter: { name: 'Crate Hunter', icon: '\u{1F4E6}', how: 'Open 10 supply crates', need: ['crates', 10] },
    champ: { name: 'Champion', icon: '\u{1F3C6}', how: 'Win 10 matches', need: ['wins', 10] },
    vet: { name: 'Veteran', icon: '\u{1F396}\uFE0F', how: 'Play 50 matches', need: ['games', 50] },
    slayer: { name: 'Zombie Slayer', icon: '\u{1F9DF}', how: 'Reach wave 10 in Zombies', need: ['zwave', 10] },
    pro: { name: 'Pro', icon: '\u2B50', how: 'Reach level 20', need: ['level', 20] }
  };
  const hasTitle = (id) => { const t = TITLES[id]; return !!t && (!t.need || val(t.need[0]) >= t.need[1]); };
  const BOT_TITLES = Object.keys(TITLES).filter((k) => k);

  // ---------- supply crates ----------
  const CRATE_GUNS = ['minigun', 'rpg', 'railgun', 'launcher'];
  const WOOD = [0.62, 0.44, 0.24], WOOD2 = [0.45, 0.31, 0.16], GOLD = [1, 0.82, 0.25];
  const groundY = (x, z) => Math.max(0, 80 - World.ray(x, 80, z, 0, -1, 0, 80));

  function seg(ax, ay, az, bx, by, bz, w, c) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz) || 0.001;
    M.trs(m1, (ax + bx) / 2, (ay + by) / 2, (az + bz) / 2, -Math.asin(dy / len), Math.atan2(dx, dz), w, w, len); R.box(m1, c[0], c[1], c[2], 0);
  }
  // a parachute: a canopy of five panels and four lines down to (x, y, z)
  function canopy(x, y, z, yaw, s, a, b) {
    const top = y + 2.5 * s, c = Math.cos(yaw), sn = Math.sin(yaw);
    M.trs(m1, x, top + 0.18 * s, z, 0, yaw, 1.3 * s, 0.2 * s, 1.3 * s); R.box(m1, a[0], a[1], a[2], 0);
    for (let i = 0; i < 4; i++) {
      const ox = [1, -1, 0, 0][i], oz = [0, 0, 1, -1][i], wx = (ox * c + oz * sn) * 1.05 * s, wz = (-ox * sn + oz * c) * 1.05 * s, col = i < 2 ? b : a;
      M.trs(m1, x + wx, top, z + wz, 0, yaw, (ox ? 0.8 : 1.3) * s, 0.18 * s, (oz ? 0.8 : 1.3) * s); R.box(m1, col[0], col[1], col[2], 0);
      const lx = (ox * c + oz * sn) * 1.35 * s, lz = (-ox * sn + oz * c) * 1.35 * s;
      seg(x + lx * 0.25, y, z + lz * 0.25, x + lx, top - 0.08 * s, z + lz, 0.035, [0.9, 0.9, 0.9]);
    }
  }

  const More = TR.More = {
    TITLES, st, hasTitle, val, groundY,
    crates: [], strikes: [], nid: 0, crateT: 30,

    bump(k, n) { const t = st(); t[k] = (t[k] || 0) + (n === undefined ? 1 : n); },
    titleOf(c) { const t = c && c.loadout && TITLES[c.loadout.title]; return t && t.name ? t : null; },
    titleTxt(c) { const t = this.titleOf(c); return t ? t.icon + ' ' + t.name : ''; },
    titleHtml(c) { const t = this.titleTxt(c); return t ? ' <small class="ttl">' + esc(t) + '</small>' : ''; },
    botTitle() { return Math.random() < 0.3 ? TR.pick(BOT_TITLES) : ''; },
    myTitle() { const id = S().title || ''; if (!hasTitle(id)) { S().title = ''; return ''; } return id; },

    // a new match, the lobby or the range: nothing is left over from the last one
    reset() {
      const G = TR.G;
      this.crates.length = 0; this.strikes.length = 0; this.crateT = 30; G.strike = 0;
      for (const c of G.chars || []) { c.chute = 0; c.radarT = 0; c.crateOld = null; }
    },
    roundStart() {
      const G = TR.G;
      this.strikes.length = 0;
      for (const c of G.chars) { c.chute = 0; if (c.crateOld) { c.loadout = c.crateOld; c.crateOld = null; c.equip(); } }
    },

    // ---- stats ----
    kill(att, v, head, wid) {
      const G = TR.G, p = G.player;
      if (v.crateOld) { v.loadout = v.crateOld; v.crateOld = null; }
      v.chute = 0;
      if (!G.inMatch || G.phase !== 'live' || v.dummy) return;
      const t = st();
      if (v === p) t.out++;
      if (att !== p || v === p || v.zombie) return;
      t.ko++; if (head) t.heads++;
      if (typeof wid === 'string' && (TR.WEAPONS[wid] || TR.VEH_WEP[wid])) t.wk[wid] = (t.wk[wid] || 0) + 1;
      if ((p.veh && p.veh.T.air) || wid === 'v_missile' || wid === 'v_bomb') t.air++;
      if (wid === 'v_bomb' || wid === 'airstrike') t.bomb++;
      if (TR.WEAPONS[wid] && TR.WEAPONS[wid].melee) t.melee++;
      t.best = Math.max(t.best, att.streak || 0);
    },
    damage(amt) { const G = TR.G; if (G.inMatch && G.phase === 'live' && amt > 0) st().dmg += amt; },
    matchEnd(won) { const t = st(); t.games++; if (won) t.wins++; TR.save.store(); },

    // ---- killstreak rewards: 3 = radar scan, 5 = air strike, 7 = supply drop. Returns the line shown to the player. ----
    streak(att, v) {
      const G = TR.G, n = att.streak, me = att === G.player;
      if (v.zombie || att.zombie || G.rule === 'waves' || (n !== 3 && n !== 5 && n !== 7)) return '';
      if (n === 3) { att.radarT = G.time + 12; return 'RADAR SCAN: every rival shows on your map for 12 seconds'; }
      if (n === 5) {
        if (me) { G.strike = (G.strike || 0) + 1; return 'AIR STRIKE ready: aim at the ground and ' + (I.touch ? 'tap STRIKE' : 'press Q'); }
        if (!att.puppet && att.bot) { const t = att.bot.target && att.bot.target.alive ? att.bot.target : G.chars.find((e) => e.alive && TR.foe(att, e)); if (t) this.callStrike(att, t.x, t.z); }
        return '';
      }
      if (G.rule === 'gun') { att.hp = att.maxHp; att.dmg2T = G.time + 15; return 'FULL HEALTH and double damage for 15 seconds'; }
      if (!att.puppet) {
        let x = att.x, z = att.z;
        for (let i = 0; i < 12; i++) {
          const a = Math.random() * 6.283, r = 5 + Math.random() * 5, px = clamp(att.x + Math.cos(a) * r, -World.hx + 2, World.hx - 2), pz = clamp(att.z + Math.sin(a) * r, -World.hz + 2, World.hz - 2);
          if (!World.overlap(px, groundY(px, pz) + 0.05, pz, 0.7, 1.4)) { x = px; z = pz; break; }
        }
        this.dropCrate(x, z, TR.pick(CRATE_GUNS));
      }
      return 'SUPPLY DROP: a crate with a strong weapon is coming down next to you';
    },

    // ---- air strike ----
    callStrike(c, x, z, told) {
      const G = TR.G, p = G.player, a = Math.atan2(x - c.x, z - c.z) + Math.PI / 2;
      x = clamp(x, -World.hx + 1, World.hx - 1); z = clamp(z, -World.hz + 1, World.hz - 1);
      this.strikes.push({ x, z, y: groundY(x, z), t: 2.4, owner: c, ax: Math.sin(a), az: Math.cos(a), n: 0 });
      FX.beam(x, z, [1, 0.25, 0.2], 2.4);
      const d = Math.hypot(x - p.x, z - p.z);
      A.play('beep', clamp(1.3 - d / 60, 0, 1));
      if (c !== p && p.alive && d < 22 && TR.foe(c, p)) G.ui.notice('AIR STRIKE INCOMING', 'Get out of the red circle');
      if (TR.Net.live && !told) TR.Net.ev(['mx', 'as', c.id, n2(x), n2(z)]);
    },
    strikeStep(dt) {
      const G = TR.G, p = G.player;
      if (G.strike > 0 && p.alive && I.just.KeyQ) {
        const cam = G.cam, cp = Math.cos(cam.pitch), fx = -Math.sin(cam.yaw) * cp, fy = Math.sin(cam.pitch), fz = -Math.cos(cam.yaw) * cp;
        let t = World.ray(cam.x, cam.y, cam.z, fx, fy, fz, 240);
        if (t >= 240) t = 60;
        G.strike--; st().strikes++;
        this.callStrike(p, cam.x + fx * t, cam.z + fz * t);
        TR.Prog.callout('AIR STRIKE CALLED', 'Bombs land in 2 seconds', '', 'beep');
      }
      for (let i = this.strikes.length - 1; i >= 0; i--) {
        const s = this.strikes[i];
        s.t -= dt;
        // five bombs in a row, one after the other (the caller's computer drops them)
        while (s.n < 5 && s.t <= -s.n * 0.16) {
          const k = s.n - 2; s.n++;
          if (s.owner.puppet) continue;
          const b = { wid: 'airstrike', owner: s.owner, dmg: 140, radius: 7.5, life: 8, kind: 'bomb', x: s.x + s.ax * k * 5, y: Math.min(120, s.y + 48), z: s.z + s.az * k * 5, vx: 0, vy: -36, vz: 0 };
          if (!TR.Net.live || TR.Net.nade(b)) TR.Nades.list.push(b);
        }
        if (s.t < -2.5) this.strikes.splice(i, 1);
      }
    },

    // ---- supply crates ----
    dropCrate(x, z, wid, id, told) {
      const G = TR.G;
      if (!TR.WEAPONS[wid] || CRATE_GUNS.indexOf(wid) < 0) wid = CRATE_GUNS[0];
      const k = { id: id || (G.player.id + 1) * 1000 + (++this.nid), x, z, gy: groundY(x, z), y: 0, wid, t: 0, landed: false };
      k.y = k.gy + 55;
      if (this.crates.length > 5) this.crates.shift();
      this.crates.push(k);
      FX.beam(x, z, GOLD, 3);
      if (TR.Net.live && !told) TR.Net.ev(['mx', 'cr', k.id, n2(x), n2(z), wid]);
      return k;
    },
    give(c, wid) {
      const g = c.loadout.guns || [c.loadout.primary, c.loadout.secondary];
      if (!c.crateOld) c.crateOld = c.loadout;
      c.loadout = Object.assign({}, c.loadout, { guns: [wid].concat(g.slice(1)) });
      c.equip(); c.cur = 0; c.swapT = 0.35;
    },
    take(k, c, told) {
      const G = TR.G, i = this.crates.indexOf(k);
      if (i < 0) return;
      this.crates.splice(i, 1);
      if (c.alive && G.rule !== 'gun') this.give(c, k.wid);
      if (!c.puppet) c.hp = c.maxHp;
      FX.burst(k.x, k.y + 0.6, k.z, GOLD, 16, 6, 0.16); FX.burst(k.x, k.y + 0.6, k.z, WOOD, 10, 4, 0.2);
      const name = TR.WEAPONS[k.wid].name;
      if (c === G.player) { st().crates++; S().money = (S().money || 0) + 1000; G.earned = (G.earned || 0) + 1000; A.play('buy'); TR.Prog.callout('SUPPLY CRATE', name + ', full health and $1,000', '', 'buy'); }
      else { G.ui.feed(G.ui.nameHtml(c) + ' opened a supply crate <i class="fm">' + esc(name) + '</i>', false); A.play('buy', clamp(1 - Math.hypot(k.x - G.player.x, k.z - G.player.z) / 40, 0, 1) * 0.6); }
      if (TR.Net.live && !told) TR.Net.ev(['mx', 'ct', k.id, c.id]);
    },
    crateStep(dt) {
      const G = TR.G, host = !TR.Net.live || TR.Net.isHost;
      // on the very big maps a crate comes down every so often, somewhere near the players
      if (host && World.big && (G.rule === 'ffa' || G.rule === 'br') && G.spots && G.spots.length) {
        this.crateT -= dt;
        if (this.crateT <= 0) {
          this.crateT = G.rule === 'br' ? 40 : 55;
          if (this.crates.length < 3) {
            const live = G.chars.filter((c) => c.alive), who = live.length ? TR.pick(live) : null;
            let pool = who ? G.spots.filter((s) => { const d = Math.hypot(s.x - who.x, s.z - who.z); return d > 25 && d < 130; }) : [];
            if (G.zone) pool = pool.filter((s) => Math.hypot(s.x - G.zone.x, s.z - G.zone.z) < G.zone.r - 6);
            const s = pool.length ? TR.pick(pool) : null;
            if (s) { this.dropCrate(s.x, s.z, TR.pick(CRATE_GUNS)); this.announce(); }
          }
        }
      }
      for (const k of this.crates.slice()) {
        k.t += dt;
        if (!k.landed) {
          k.y -= 8.5 * dt;
          if (k.y <= k.gy) { k.y = k.gy; k.landed = true; FX.burst(k.x, k.y + 0.2, k.z, [0.85, 0.82, 0.75], 10, 3.5, 0.16); A.play('land', clamp(1 - Math.hypot(k.x - G.player.x, k.z - G.player.z) / 50, 0, 1)); }
          continue;
        }
        if (k.t > 150 && host) { this.take0(k); continue; }   // nobody came for it
        for (const c of G.chars) {
          if (!c.alive || c.puppet || c.veh || c.zombie || c.dummy || c.npc) continue;
          if (Math.hypot(c.x - k.x, c.z - k.z) < 1.9 && Math.abs(c.y - k.y) < 2.4) { this.take(k, c); break; }
        }
      }
    },
    take0(k) { const i = this.crates.indexOf(k); if (i >= 0) this.crates.splice(i, 1); },
    announce() {
      const G = TR.G;
      G.ui.notice('SUPPLY CRATE', 'A crate with a strong weapon is coming down. Follow the gold beam.');
      A.play('level', 0.5);
    },
    // where a bot would like to walk: to a crate that has landed close by
    lure(c) {
      let best = null, bd = 70;
      for (const k of this.crates) { const d = Math.hypot(k.x - c.x, k.z - c.z); if (d < bd && k.gy < 1.5) { bd = d; best = k; } }
      return best;
    },

    // ---- parachute: it opens by itself when you fall a long way; slide lets go of it ----
    chute(c, dt) {
      const G = TR.G;
      if (c.onGround || !c.alive || c.veh) { c.chute = 0; return; }
      if (c.chute < 0) return;
      if (!c.chute) {
        if (c.vy < -10 && World.ray(c.x, c.y + 0.1, c.z, 0, -1, 0, 7) >= 7) { c.chute = 0.001; if (c === G.player) { A.play('spawn', 0.5); G.ui.notice('PARACHUTE', I.touch ? 'Steer with the stick. SLIDE lets go.' : 'Steer with the move keys. ' + G.K('slide') + ' lets go.'); } }
        return;
      }
      c.chute += dt;
      const lim = -4.6 - Math.max(0, 0.4 - c.chute) * 14;   // it catches the air over the first moment
      if (c.vy < lim) c.vy = lim;
      if (c === G.player && I.just.KeyC && c.chute > 0.4) c.chute = -1;
    },
    // somebody played on another computer: we only see them come down slowly
    chutePuppet(c, dt) {
      if (dt <= 0) return;
      const vy = (c.y - (c.py === undefined ? c.y : c.py)) / dt; c.py = c.y;
      const slow = c.alive && !c.veh && vy < -2.5 && vy > -7 && c.y - groundY(c.x, c.z) > 1.2;
      c.chuteK = clamp((c.chuteK || 0) + (slow ? dt : -dt * 2), 0, 0.4);
      c.chute = c.chuteK > 0.2 ? 1 : 0;
    },

    step(dt) {
      const G = TR.G;
      for (const c of G.chars) if (c.puppet) this.chutePuppet(c, dt);
      this.strikeStep(dt); this.crateStep(dt);
    },

    draw() {
      const G = TR.G, t = G.time;
      for (const c of G.chars) {
        if (!c.alive || !(c.chute > 0) || c.veh) continue;
        const col = TR.colOf(c), open = Math.min(1, c.chute * 4);
        canopy(c.x, c.y + 1.45, c.z, c.yaw, 0.55 + 0.45 * open, col, [0.95, 0.95, 0.95]);
      }
      for (const k of this.crates) {
        const sway = k.landed ? 0 : Math.sin(t * 1.7 + k.id) * 0.12;
        M.trs(m1, k.x, k.y + 0.55, k.z, sway, k.id, 1.25, 1.1, 1.25); R.box(m1, WOOD[0], WOOD[1], WOOD[2], 0);
        M.trs(m1, k.x, k.y + 0.55, k.z, sway, k.id, 1.32, 0.2, 1.32); R.box(m1, WOOD2[0], WOOD2[1], WOOD2[2], 0);
        M.trs(m1, k.x, k.y + 0.55, k.z, sway, k.id, 0.22, 1.16, 1.32); R.box(m1, GOLD[0], GOLD[1], GOLD[2], 0.5);
        M.trs(m1, k.x, k.y + 0.55, k.z, sway, k.id, 1.32, 1.16, 0.22); R.box(m1, GOLD[0], GOLD[1], GOLD[2], 0.5);
        if (!k.landed) canopy(k.x, k.y + 1.1, k.z, k.id, 1.5, [1, 0.55, 0.15], [0.95, 0.95, 0.95]);
        M.trs(m1, k.x, k.y + 16, k.z, 0, 0, 0.22, 32, 0.22); R.glow(m1, GOLD[0], GOLD[1], GOLD[2], 0.22 + 0.06 * Math.sin(t * 5));
        if (k.landed) { const s = 1.9 + Math.sin(t * 4) * 0.12; M.trs(m1, k.x, k.y + 0.6, k.z, 0.5, t * 1.4, s, s, s); R.glow(m1, GOLD[0], GOLD[1], GOLD[2], 0.16); }
      }
      // an air strike on its way: a red ring on the ground and the line the bombs will fall along
      for (const s of this.strikes) {
        if (s.t < -0.9) continue;
        const r = 8.5, y = s.y + 0.08, pulse = 0.75 + 0.25 * Math.sin(t * 14);
        for (let i = 0; i < 12; i++) {
          const a = i / 12 * 6.283 + t * 0.8;
          M.trs(m1, s.x + Math.cos(a) * r, y, s.z + Math.sin(a) * r, 0, -a, 0.3, 0.1, 2.6); R.box(m1, 1, 0.15 * pulse, 0.1, 1);
        }
        for (let k = -2; k <= 2; k++) { M.trs(m1, s.x + s.ax * k * 5, y, s.z + s.az * k * 5, 0, t * 2, 0.9, 0.1, 0.9); R.box(m1, 1, 0.5 * pulse, 0.1, 1); }
        M.trs(m1, s.x, y + 20, s.z, 0, 0, 0.3, 40, 0.3); R.glow(m1, 1, 0.2, 0.15, 0.3 * pulse);
      }
    },

    // the gold line under the power-up line: what you are carrying right now
    hud() {
      const G = TR.G, p = G.player, el = $('moreBar'), out = [];
      if (!el) return;
      const live = G.inMatch && G.phase === 'live' && p.alive;
      if (live && p.radarT > G.time) out.push('RADAR ' + Math.ceil(p.radarT - G.time) + 's');
      if (live && G.strike > 0) out.push('AIR STRIKE READY' + (G.strike > 1 ? ' x' + G.strike : '') + (I.touch ? '' : '  [Q]'));
      if (live && p.crateOld && p.wep) out.push('CRATE WEAPON: ' + p.weapons[0].def.name.toUpperCase());
      const s = out.join('   \u00b7   ');
      if (el._v !== s) { el._v = s; el.textContent = s; }
      document.body.classList.toggle('strikeOn', !!(live && G.strike > 0));
    },
    // crates and air strikes on the small map
    mini(g, X, Z) {
      const t = TR.G.time;
      for (const k of this.crates) { g.fillStyle = '#ffd23f'; g.fillRect(X(k.x) - 3.5, Z(k.z) - 3.5, 7, 7); g.strokeStyle = '#1a1300'; g.lineWidth = 1; g.strokeRect(X(k.x) - 3.5, Z(k.z) - 3.5, 7, 7); }
      for (const s of this.strikes) { if (s.t < -0.9) continue; g.strokeStyle = Math.sin(t * 14) > 0 ? '#ff4d3d' : '#ffd23f'; g.lineWidth = 2; g.beginPath(); g.arc(X(s.x), Z(s.z), 6, 0, 6.3); g.stroke(); }
    },

    // ---- online: what the other computers tell us ----
    net(m, from, ch) {
      const G = TR.G, k = m[1], f = (i, lo, hi) => (typeof m[i] === 'number' && isFinite(m[i]) ? clamp(m[i], lo, hi) : 0);
      if (k === 'cr') {
        if (this.crates.some((q) => q.id === m[2]) || typeof m[2] !== 'number') return false;
        this.dropCrate(f(3, -World.hx, World.hx), f(4, -World.hz, World.hz), String(m[5]), m[2], true);
        if (!from) this.announce();
        return true;
      }
      if (k === 'ct') {
        const q = this.crates.find((x) => x.id === m[2]), c = ch(m[3]);
        if (!q || !c || !c.puppet || (from && from.cid !== c.id)) return false;
        this.take(q, c, true); return true;
      }
      if (k === 'as') {
        const c = ch(m[2]);
        if (!c || !c.puppet || (from && from.cid !== c.id)) return false;
        this.callStrike(c, f(3, -World.hx, World.hx), f(4, -World.hz, World.hz), true); return true;
      }
      return false;
    },

    // ---------- the profile screen: your stats and your titles ----------
    tab: 'stats',
    render() {
      const t = st(), body = $('pfBody');
      document.querySelectorAll('#pfTabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === this.tab));
      if (this.tab === 'titles') {
        const cur = this.myTitle();
        let h = '<div class="pfhint">A title is shown next to your name in matches and on the scoreboard. Click one you have earned to wear it.</div><div class="tgrid">';
        h += '<button class="ttile' + (cur === '' ? ' on' : '') + '" data-id=""><b>No title</b><span>Just your name</span></button>';
        for (const id in TITLES) {
          if (!id) continue;
          const d = TITLES[id], have = hasTitle(id), v = Math.min(d.need[1], val(d.need[0]));
          h += '<button class="ttile' + (cur === id ? ' on' : '') + (have ? '' : ' locked') + '" data-id="' + id + '"><b>' + d.icon + ' ' + esc(d.name) + '</b><span>' + esc(d.how) + '</span>' +
            (have ? '<em>EARNED</em>' : '<em>' + num(v) + ' / ' + num(d.need[1]) + '</em><i><u style="width:' + Math.round(100 * v / d.need[1]) + '%"></u></i>') + '</button>';
        }
        body.innerHTML = h + '</div>';
        body.querySelectorAll('.ttile').forEach((b) => {
          b.onclick = () => {
            const id = b.dataset.id;
            if (!hasTitle(id)) { A.play('empty'); return; }
            S().title = id; TR.save.store(); A.play('ui');
            const p = TR.G.player; if (p && p.loadout) p.loadout.title = id;
            this.render();
          };
        });
        return;
      }
      let fav = '', fn = 0;
      for (const w in t.wk) if (t.wk[w] > fn) { fn = t.wk[w]; fav = w; }
      const favName = fav ? (TR.WEAPONS[fav] ? TR.WEAPONS[fav].name : TR.VEH_WEP[fav]) : 'None yet';
      const kd = t.out ? (t.ko / t.out).toFixed(2) : t.ko ? String(t.ko) : '0', rate = t.games ? Math.round(100 * t.wins / t.games) + '%' : '0%';
      const cell = (name, v, sub) => '<div class="stc"><b>' + v + '</b><span>' + name + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>';
      const ttl = TITLES[this.myTitle()];
      body.innerHTML = '<div class="pfme">' + TR.Prog.xpHtml(0, false) + (ttl && ttl.name ? '<div class="pfttl">' + ttl.icon + ' ' + esc(ttl.name) + '</div>' : '') + '</div><div class="stgrid">' +
        cell('Knockouts', num(t.ko)) + cell('Knocked out', num(t.out)) + cell('Knockouts for every time out', kd) + cell('Headshot knockouts', num(t.heads)) +
        cell('Matches played', num(t.games)) + cell('Matches won', num(t.wins), rate + ' of your matches') + cell('Best streak', num(t.best), 'knockouts in a row') + cell('Damage dealt', num(t.dmg)) +
        cell('Favourite weapon', esc(favName), fn ? num(fn) + ' knockouts' : '') + cell('Knockouts from the air', num(t.air)) + cell('Vehicles destroyed', num(t.vehx)) + cell('Supply crates opened', num(t.crates)) +
        cell('Air strikes called', num(t.strikes)) + cell('Bomb knockouts', num(t.bomb)) + cell('Melee knockouts', num(t.melee)) + cell('Best zombie wave', num(S().bestWave)) +
        '</div>';
    },
    init(done) {
      document.querySelectorAll('#pfTabs button').forEach((b) => { b.onclick = () => { A.play('ui'); this.tab = b.dataset.t; this.render(); }; });
      $('pfDone').onclick = () => { A.play('ui'); done(); };
    }
  };
})();
