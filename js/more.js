// Trigger Rivals - more things: lifetime stats, titles, parachutes, killstreak rewards, supply crates,
// the grappling hook, King of the Hill and the battle pass
(function () {
  'use strict';
  const TR = window.TR, M = TR.M, R = TR.R, World = TR.World, FX = TR.FX, A = TR.audio, I = TR.input;
  const S = () => TR.save.data, $ = (id) => document.getElementById(id), clamp = TR.clamp;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = (n) => Math.floor(n || 0).toLocaleString('en-US');
  const m1 = new Float32Array(16);
  const n2 = (x) => Math.round(x * 100) / 100;

  // ---------- lifetime stats ----------
  const ST0 = ['ko', 'out', 'heads', 'wins', 'games', 'dmg', 'best', 'air', 'bomb', 'vehx', 'melee', 'crates', 'strikes', 'flak', 'hillw', 'brw', 'bossw', 'hidew'];
  function st() {
    const s = S();
    if (!s.st || typeof s.st !== 'object') s.st = {};
    for (const k of ST0) if (!(s.st[k] >= 0)) s.st[k] = 0;
    if (!s.st.wk || typeof s.st.wk !== 'object') s.st.wk = {};
    return s.st;
  }
  const val = (k) => (k === 'zwave' ? S().bestWave || 0 : k === 'level' ? TR.Prog.level() : k === 'pass' ? bp().got : st()[k] || 0);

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
    pro: { name: 'Pro', icon: '\u2B50', how: 'Reach level 20', need: ['level', 20] },
    guard: { name: 'Sky Guard', icon: '\u{1F6E1}\uFE0F', how: 'Shoot down 5 aircraft with an anti-air gun', need: ['flak', 5] },
    king: { name: 'Hill King', icon: '\u{1F3F0}', how: 'Win 3 matches of King of the Hill', need: ['hillw', 3] },
    trail: { name: 'Trailblazer', icon: '\u{1F9ED}', how: 'Reach battle pass level 5', need: ['pass', 5] },
    elite: { name: 'Elite', icon: '\u{1F48E}', how: 'Reach battle pass level 20', need: ['pass', 20] },
    master: { name: 'Pass Master', icon: '\u{1F451}', how: 'Finish the battle pass (level 30)', need: ['pass', 30] },
    last: { name: 'Last One Standing', icon: '\u{1FA82}', how: 'Win a Battle Royale', need: ['brw', 1] },
    wreck: { name: 'Robot Wrecker', icon: '\u{1F916}', how: 'Win 3 Boss Fights', need: ['bossw', 3] },
    ghost: { name: 'Master of Disguise', icon: '\u{1F47B}', how: 'Win 3 matches of Hide and Seek', need: ['hidew', 3] }
  };

  // ---------- the battle pass: 30 levels, each one gives its reward the moment you reach it ----------
  const PASS_STEP = 400, PASS_MAX = 30;
  const PASS_CASH = [0, 1000, 1500, 2000, 2500, 2000, 3000, 3000, 3500, 4000, 0, 4000, 4500, 5000, 5000, 0, 5500, 6000, 6000, 6500, 0, 7000, 7000, 7500, 8000, 0, 8000, 9000, 9000, 10000, 25000];
  const PASS_ITEM = {
    5: { title: 'trail' }, 12: { wrap: 'ss' }, 24: { wrap: 'sp' }, 10: { own: 'v_neon', name: 'Neon vehicle paint' }, 15: { skin: 1 },
    20: { own: 'v_lava', name: 'Lava vehicle paint', title: 'elite' }, 25: { skin: 1 }, 30: { own: 'v_galaxy', name: 'Galaxy vehicle paint', title: 'master' }
  };
  function bp() {
    const s = S();
    if (!s.bp || typeof s.bp !== 'object') s.bp = {};
    if (!(s.bp.xp >= 0)) s.bp.xp = 0;
    if (!(s.bp.got >= 0)) s.bp.got = 0;
    s.bp.got = Math.min(PASS_MAX, Math.floor(s.bp.got));
    // seasons: a new month starts the pass again (what you won stays yours)
    const sn = TR.Fun.seasonId();
    if (s.bp.season === undefined) s.bp.season = sn;
    else if (s.bp.season !== sn) { s.bp.season = sn; s.bp.xp = 0; s.bp.got = 0; s.bp.fresh = 1; }
    return s.bp;
  }
  const passLevel = () => Math.min(PASS_MAX, Math.floor(bp().xp / PASS_STEP));
  // what a level gives, as a list of short lines
  function passLines(lv) {
    const out = [], it = PASS_ITEM[lv];
    if (it && it.own) out.push(it.name);
    if (it && it.skin) out.push('Mystery skin');
    if (it && it.wrap) out.push(TR.Fun.seasonWrap(it.wrap).name);
    if (it && it.title) out.push('Title: ' + TITLES[it.title].name);
    if (PASS_CASH[lv]) out.push('$' + num(PASS_CASH[lv]));
    return out;
  }
  function passGrant(lv) {
    const s = S(), it = PASS_ITEM[lv], G = TR.G, got = [];
    if (it && it.own) { s.owned = s.owned || {}; s.owned[it.own] = true; got.push(it.name); }
    if (it && it.wrap) { const w = TR.Fun.seasonWrap(it.wrap); s.owned = s.owned || {}; s.owned['f_' + w.id] = true; got.push(w.name); }
    if (it && it.skin) { const t = G && G.ui && G.ui.skinGift ? G.ui.skinGift() : ''; if (t) got.push(t); else { s.money = (s.money || 0) + 6000; got.push('$6,000'); } }
    if (it && it.title) got.push('Title: ' + TITLES[it.title].name);
    if (PASS_CASH[lv]) { s.money = (s.money || 0) + PASS_CASH[lv]; if (G) G.earned = (G.earned || 0) + PASS_CASH[lv]; got.push('+$' + num(PASS_CASH[lv])); }
    TR.Prog.callout('BATTLE PASS LEVEL ' + lv, got.join('  \u00b7  '), 'lvl', 'level');
  }

  // ---------- the grappling hook and King of the Hill ----------
  const HOOK_RANGE = 44, HOOK_SPEED = 27, HOOK_CD = 5, ROPE = [0.16, 0.16, 0.18];
  const HILL_GOAL = 60, HILL_R = 5.5;
  const hasTitle = (id) => { const t = TITLES[id]; return !!t && (!t.need || val(t.need[0]) >= t.need[1]); };
  const BOT_TITLES = Object.keys(TITLES).filter((k) => k);
  const FABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', FRIEND_MAX = 20;   // friend codes: six letters and digits (none that look alike)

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
    crates: [], strikes: [], nid: 0, crateT: 30, hill: null, HILL_GOAL,

    bump(k, n) { const t = st(); t[k] = (t[k] || 0) + (n === undefined ? 1 : n); },
    titleOf(c) { const t = c && c.loadout && TITLES[c.loadout.title]; return t && t.name ? t : null; },
    titleTxt(c) { const t = this.titleOf(c); return t ? t.icon + ' ' + t.name : ''; },
    titleHtml(c) { const t = this.titleTxt(c); return t ? ' <small class="ttl">' + esc(t) + '</small>' : ''; },
    botTitle() { return Math.random() < 0.3 ? TR.pick(BOT_TITLES) : ''; },
    myTitle() { const id = S().title || ''; if (!hasTitle(id)) { S().title = ''; return ''; } return id; },

    // a new match, the lobby or the range: nothing is left over from the last one
    reset() {
      const G = TR.G;
      this.crates.length = 0; this.strikes.length = 0; this.crateT = 30; G.strike = 0; this.hill = null;
      if (TR.Modes) TR.Modes.clear();
      for (const c of G.chars || []) { c.chute = 0; c.radarT = 0; c.crateOld = null; c.hook = null; c.hookFx = null; c.hookCd = 0; c.vault = 0; }
    },
    roundStart() {
      const G = TR.G;
      this.strikes.length = 0;
      for (const c of G.chars) { c.chute = 0; c.hook = null; c.hookFx = null; c.hookCd = 0; if (c.crateOld) { c.loadout = c.crateOld; c.crateOld = null; c.equip(); } }
    },

    // ---- stats ----
    kill(att, v, head, wid) {
      const G = TR.G, p = G.player;
      if (v.crateOld) { v.loadout = v.crateOld; v.crateOld = null; }
      v.chute = 0; v.hook = null;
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
    matchEnd(won) { const t = st(); t.games++; if (won) { t.wins++; const k = { koth: 'hillw', br: 'brw', boss: 'bossw', hide: 'hidew' }[TR.G.rule]; if (k) t[k] = (t[k] || 0) + 1; } TR.save.store(); },

    // ---- killstreak rewards: 3 = radar scan, 5 = air strike, 7 = supply drop. Returns the line shown to the player. ----
    streak(att, v) {
      const G = TR.G, n = att.streak, me = att === G.player;
      if (v.zombie || att.zombie || att.boss || G.rule === 'waves' || (n !== 3 && n !== 5 && n !== 7)) return '';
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
      const md = TR.Modes.lure(c);   // battle royale: into the zone. Hide and seek: to a hiding place, or wandering about
      if (md) return md;
      const tm = TR.Team.lure(c);   // Capture the Zones: to a zone
      if (tm) return tm;
      const h = this.hill;
      if (h && TR.G.rule === 'koth') { const a = c.id * 2.4, r = 1.2 + (c.id % 3) * 1.1; return { x: h.x + Math.cos(a) * r, z: h.z + Math.sin(a) * r }; }   // everybody wants the hill
      let best = null, bd = 70;
      for (const k of this.crates) { const d = Math.hypot(k.x - c.x, k.z - c.z); if (d < bd && k.gy < 1.5) { bd = d; best = k; } }
      return best;
    },

    // ---- the battle pass ----
    passXp(n) {
      const b = bp();
      if (!(n > 0)) return;
      b.xp += n;
      while (b.got < passLevel()) { b.got++; passGrant(b.got); }
    },

    // ---- grappling hook: X shoots a line at what you look at and pulls you to it ----
    hookStart(c) {
      const G = TR.G;
      if (c.hook || c.veh || !c.alive) return;
      if ((c.hookCd || 0) > G.time) { A.play('empty'); return; }
      const cp = Math.cos(c.pitch), dx = -Math.sin(c.yaw) * cp, dy = Math.sin(c.pitch), dz = -Math.cos(c.yaw) * cp, ox = c.x, oy = c.y + 1.55, oz = c.z;
      let t = World.ray(ox, oy, oz, dx, dy, dz, HOOK_RANGE);
      if (dy < -0.02) t = Math.min(t, oy / -dy);   // (the ground counts too)
      if (t >= HOOK_RANGE - 0.05 || t < 2.5) {
        A.play('empty'); c.hookCd = G.time + 0.4;
        if (t >= HOOK_RANGE - 0.05) G.ui.notice('NOTHING TO HOOK', 'Aim at a wall or a roof up to ' + HOOK_RANGE + ' m away');
        return;
      }
      const hl = Math.hypot(dx, dz) || 1;
      c.hook = { x: ox + dx * t, y: oy + dy * t, z: oz + dz * t, t: 0, len: t, stuck: 0, ux: dx / hl, uz: dz / hl };
      c.vault = 0;
      c.chute = 0; A.play('slide', 0.9);
      FX.burst(c.hook.x, c.hook.y, c.hook.z, [0.9, 0.9, 0.95], 5, 3, 0.08);
      if (TR.Net.live) TR.Net.ev(['mx', 'hk', c.id, n2(c.hook.x), n2(c.hook.y), n2(c.hook.z)]);
    },
    // every step, just before a player moves
    hook(c, dt) {
      const G = TR.G, me = c === G.player && !TR.debug.auto;
      if (me && I.just.KeyX && (G.phase === 'live' || G.phase === 'range' || G.phase === 'hub')) { I.just.KeyX = false; this.hookStart(c); }
      const h = c.hook;
      if (!h) {
        // just let go next to a roof: keep going forward for a moment so you land on it
        if (c.vault > 0) { c.vault -= dt; if (c.onGround && c.vault < 0.4) c.vault = 0; else { c.vx = c.vux * 5.5; c.vz = c.vuz * 5.5; } }
        return;
      }
      h.t += dt;
      const dx = h.x - c.x, dy = h.y - (c.y + 1.3), dz = h.z - c.z, d = Math.hypot(dx, dy, dz);
      if (h.px !== undefined) h.stuck = Math.hypot(c.x - h.px, c.y - h.py, c.z - h.pz) < HOOK_SPEED * dt * 0.2 ? h.stuck + dt : 0;
      h.px = c.x; h.py = c.y; h.pz = c.z;
      if (d < 1.7 || h.t > 0.5 + h.len / HOOK_SPEED * 1.5 || (me && I.just.Space) || (h.t > 0.3 && h.stuck > 0.22)) {
        // let go, with a hop so you clear the edge of the roof
        c.hook = null; c.hookCd = G.time + HOOK_CD;
        let vy = 8.5;
        if (d < 1.7) {
          // is the top of this wall just above the hook? Then jump exactly high enough to get onto it
          const qx = h.x + h.ux * 0.8, qz = h.z + h.uz * 0.8, t = World.ray(qx, h.y + 3.2, qz, 0, -1, 0, 3.4), top = h.y + 3.2 - t;
          if (t > 0.05 && t < 3.35 && top > c.y && !World.overlap(qx, top + 0.05, qz, 0.35, 1.7)) { vy = Math.min(13, Math.sqrt(42 * (top + 0.5 - c.y))); c.vault = 0.55; c.vux = h.ux; c.vuz = h.uz; }
        }
        c.vy = vy; c.vx *= 0.4; c.vz *= 0.4;
        return;
      }
      const k = Math.min(1, h.t / 0.15) * HOOK_SPEED / d;
      c.vx = dx * k; c.vy = dy * k; c.vz = dz * k; c.onGround = false; c.chute = 0;
    },

    // ---- King of the Hill: stand alone in the ring in the middle to score a point every second ----
    hillSetup() {
      const G = TR.G;
      let bx = 0, bz = 0, done = false;
      for (let r = 0; r <= 16 && !done; r += 1.5) {
        for (let i = 0, n = r ? 12 : 1; i < n; i++) {
          const x = Math.cos(i / n * 6.283) * r, z = Math.sin(i / n * 6.283) * r;
          if (groundY(x, z) < 0.3 && !World.overlap(x, 0.05, z, 2.2, 1.8)) { bx = x; bz = z; done = true; break; }
        }
      }
      this.hill = { x: bx, z: bz, r: HILL_R, own: null, n: 0 };
      for (const c of G.chars) { c.hill = 0; c.hillT = 0; }
    },
    hillStep(dt) {
      const G = TR.G, h = this.hill, p = G.player;
      if (!h || G.phase !== 'live') return;
      let own = null, n = 0;
      for (const c of G.chars) if (c.alive && !c.veh && c.y < 3.2 && Math.hypot(c.x - h.x, c.z - h.z) < h.r) { n++; own = c; }
      if (n !== 1) own = null;
      if (own !== h.own) {
        if (own === p) { G.ui.notice('YOU HOLD THE HILL', 'Stay in the ring: one point every second'); A.play('level', 0.6); }
        else if (h.own === p && p.alive) G.ui.notice(n > 1 ? 'CONTESTED' : 'YOU LEFT THE HILL', n > 1 ? 'Nobody scores while a rival is in the ring' : 'Get back in the ring to score');
        h.own = own;
      }
      h.n = n;
      if (own) { own.hillT = (own.hillT || 0) + dt; while (own.hillT >= 1) { own.hillT -= 1; own.hill = (own.hill || 0) + 1; if (own === p) A.play('beep', 0.3); } }
    },

    // ---- parachute: it opens by itself when you fall a long way; slide lets go of it ----
    chute(c, dt) {
      const G = TR.G;
      if (c.onGround || !c.alive || c.veh) { c.chute = 0; return; }
      if (c.chute < 0) return;
      if (!c.chute) {
        if (c.dive) { if (c.vy < -34) c.vy = -34; if (c.y - groundY(c.x, c.z) > 30) return; c.dive = false; }   // battle royale: you dive first, the parachute opens near the ground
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
      TR.Modes.record(dt);
      this.strikeStep(dt); this.crateStep(dt);
    },

    draw() {
      const G = TR.G, t = G.time;
      TR.Modes.draw();
      for (const c of G.chars) {
        if (!c.alive || !(c.chute > 0) || c.veh) continue;
        const col = TR.colOf(c), open = Math.min(1, c.chute * 4);
        canopy(c.x, c.y + 1.45, c.z, c.yaw, 0.55 + 0.45 * open, col, [0.95, 0.95, 0.95]);
      }
      for (const c of G.chars) {
        const h = c.hook || (c.hookFx && c.hookFx.until > t ? c.hookFx : null);
        if (!h || !c.alive) continue;
        const sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
        seg(c.x - sy * 0.35 + cy * 0.28, c.y + 1.18, c.z - cy * 0.35 - sy * 0.28, h.x, h.y, h.z, 0.045, ROPE);
        M.trs(m1, h.x, h.y, h.z, t * 3, t * 2, 0.2, 0.2, 0.2); R.box(m1, 0.85, 0.87, 0.9, 0.3);
      }
      const hl = this.hill;
      if (hl && G.rule === 'koth' && G.inMatch) {
        const own = hl.own, col = own ? TR.colOf(own) : hl.n > 1 ? [1, 0.25, 0.2] : GOLD, pulse = hl.n > 1 ? 0.6 + 0.4 * Math.sin(t * 12) : 1;
        for (let i = 0; i < 20; i++) {
          const a = i / 20 * 6.283 + t * 0.35;
          M.trs(m1, hl.x + Math.cos(a) * hl.r, 0.1, hl.z + Math.sin(a) * hl.r, 0, -a, 0.22, 0.16, 1.25); R.box(m1, col[0] * pulse, col[1] * pulse, col[2] * pulse, 1);
        }
        M.trs(m1, hl.x, 0.04, hl.z, 0, t * 0.35, hl.r * 1.3, 0.04, hl.r * 1.3); R.glow(m1, col[0], col[1], col[2], 0.1);
        M.trs(m1, hl.x, 20, hl.z, 0, 0, 0.3, 40, 0.3); R.glow(m1, col[0], col[1], col[2], 0.22 + 0.06 * Math.sin(t * 4));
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
      if (G.phase !== 'hub' && p.alive && !p.hook && p.hookCd > G.time + 0.45) out.push('HOOK ' + Math.ceil(p.hookCd - G.time) + 's');
      if (live && p.crateOld && p.wep) out.push('CRATE WEAPON: ' + p.weapons[0].def.name.toUpperCase());
      const s = out.join('   \u00b7   ');
      if (el._v !== s) { el._v = s; el.textContent = s; }
      document.body.classList.toggle('strikeOn', !!(live && G.strike > 0));
    },
    // crates and air strikes on the small map
    mini(g, X, Z) {
      const t = TR.G.time, hl = this.hill;
      TR.Modes.mini(g, X, Z); TR.Team.mini(g, X, Z);
      if (hl && TR.G.rule === 'koth') { g.strokeStyle = hl.own ? (hl.own === TR.G.player ? '#4be37a' : '#ff5a4d') : '#ffd23f'; g.lineWidth = 2; g.beginPath(); g.arc(X(hl.x), Z(hl.z), 7, 0, 6.3); g.stroke(); }
      for (const k of this.crates) { g.fillStyle = '#ffd23f'; g.fillRect(X(k.x) - 3.5, Z(k.z) - 3.5, 7, 7); g.strokeStyle = '#1a1300'; g.lineWidth = 1; g.strokeRect(X(k.x) - 3.5, Z(k.z) - 3.5, 7, 7); }
      for (const s of this.strikes) { if (s.t < -0.9) continue; g.strokeStyle = Math.sin(t * 14) > 0 ? '#ff4d3d' : '#ffd23f'; g.lineWidth = 2; g.beginPath(); g.arc(X(s.x), Z(s.z), 6, 0, 6.3); g.stroke(); }
    },

    // ---- online: what the other computers tell us ----
    net(m, from, ch) {
      const G = TR.G, k = m[1], f = (i, lo, hi) => (typeof m[i] === 'number' && isFinite(m[i]) ? clamp(m[i], lo, hi) : 0);
      if (k === 'pg') return TR.Plus.netPing(m, from, ch);   // a team ping
      if (k === 'gl') { const p = World.panes[m[2]]; return !!p && World.smash(p, null, true); }   // somebody broke a window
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
      if (k === 'hk') {
        const c = ch(m[2]);
        if (!c || !c.puppet || (from && from.cid !== c.id)) return false;
        c.hookFx = { x: f(3, -World.hx, World.hx), y: f(4, 0, 140), z: f(5, -World.hz, World.hz), until: G.time + 1.1 };
        return true;
      }
      if (k === 'as') {
        const c = ch(m[2]);
        if (!c || !c.puppet || (from && from.cid !== c.id)) return false;
        this.callStrike(c, f(3, -World.hx, World.hx), f(4, -World.hz, World.hz), true); return true;
      }
      return false;
    },

    // ---------- friends: see who is playing, and join their room ----------
    fstat: {}, fpoll: 0,
    fid() {
      const s = S();
      if (!/^[A-Z2-9]{6}$/.test(s.fid || '')) { let c = ''; for (let i = 0; i < 6; i++) c += FABC[(Math.random() * FABC.length) | 0]; s.fid = c; TR.save.store(); }
      return s.fid;
    },
    flist() { const s = S(); if (!Array.isArray(s.friends)) s.friends = []; return s.friends; },
    // your game answers friends who ask whether you are playing (only once you have opened the friends list)
    friendsOn() {
      const N = TR.Net, G = TR.G;
      if (!window.WebSocket || !N.friends) return;
      N.friends.start(this.fid(), () => ({ n: S().name || '', r: N.on && N.code ? N.code : '', s: N.on && N.code ? 'room' : G.inMatch && G.phase !== 'hub' && G.phase !== 'range' ? 'match' : 'lobby' }));
    },
    friendsAsk() {
      const N = TR.Net;
      if (!N.friends) return;
      for (const f of this.flist()) {
        N.friends.ask(f.c, (r) => {
          if (r.wait && this.fstat[f.c]) return;
          this.fstat[f.c] = r;
          if (r.on && r.name && r.name !== f.n) { f.n = r.name; TR.save.store(); }
          if (this.tab === 'friends' && $('frList')) this.friendsList();
        });
      }
    },
    friendsList() {
      const el = $('frList'), list = this.flist();
      if (!el) return;
      if (!list.length) { el.innerHTML = '<div class="frnone">No friends yet. Ask a friend for their code and add it above.</div>'; return; }
      el.innerHTML = list.map((f) => {
        const r = this.fstat[f.c], on = !!(r && r.on);
        const what = !r || r.wait ? 'Checking\u2026' : !on ? 'Not playing right now' : r.room ? 'In an online room' : r.what === 'match' ? 'In a match against bots' : 'In the lobby';
        return '<div class="frrow' + (on ? ' on' : '') + '"><i></i><b>' + esc(f.n || 'Friend') + '</b><small>' + esc(f.c) + '</small><span>' + what + '</span>' +
          (on && r.room ? '<button class="frb go" data-j="' + esc(r.room) + '">JOIN</button>' : '') + '<button class="frb" data-x="' + esc(f.c) + '">REMOVE</button></div>';
      }).join('');
      el.querySelectorAll('[data-j]').forEach((b) => { b.onclick = () => { A.play('ui'); if (this.done) this.done(); TR.G.ui.joinRoom(b.dataset.j); }; });
      el.querySelectorAll('[data-x]').forEach((b) => { b.onclick = () => { A.play('ui'); const s = S(); s.friends = this.flist().filter((f) => f.c !== b.dataset.x); delete this.fstat[b.dataset.x]; TR.save.store(); this.friendsList(); }; });
    },
    friendsRender() {
      const body = $('pfBody'), code = this.fid();
      S().fshare = 1; TR.save.store(); this.friendsOn();
      body.innerHTML = '<div class="frme"><span>YOUR FRIEND CODE</span><b id="frCode">' + code + '</b><button class="frb go" id="frCopy">COPY</button></div>' +
        '<div class="pfhint">Give your code to a friend and add theirs here. You then see when the other is playing, and you can join their online room with one click.</div>' +
        '<div class="fradd"><input id="frIn" type="text" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="FRIEND CODE" aria-label="Friend code"><button class="frb go" id="frAdd">ADD FRIEND</button><span id="frMsg"></span></div><div id="frList"></div>';
      const inp = $('frIn'), msg = (t, bad) => { const m = $('frMsg'); m.textContent = t; m.className = bad ? 'bad' : ''; };
      inp.oninput = () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); };
      const add = () => {
        const c = inp.value.toUpperCase(), list = this.flist();
        if (!/^[A-Z2-9]{6}$/.test(c)) { A.play('empty'); msg('A friend code has 6 letters and numbers.', true); return; }
        if (c === code) { A.play('empty'); msg('That is your own code.', true); return; }
        if (list.some((f) => f.c === c)) { A.play('empty'); msg('That friend is already on your list.', true); return; }
        if (list.length >= FRIEND_MAX) { A.play('empty'); msg('Your list is full (' + FRIEND_MAX + ' friends).', true); return; }
        list.push({ c, n: '' }); TR.save.store(); inp.value = ''; A.play('buy'); msg('Added. They need to add your code too, to see you.');
        this.friendsList(); this.friendsAsk();
      };
      $('frAdd').onclick = add;
      inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') add(); };
      inp.onkeyup = (e) => e.stopPropagation();
      $('frCopy').onclick = () => {
        A.play('ui');
        const ok = () => msg('Code copied. Send it to your friend.'), no = () => msg('Your code is ' + code + '. Write it down or type it to your friend.');
        try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(ok, no); else no(); } catch (x) { no(); }
      };
      this.friendsList();
      setTimeout(() => this.friendsAsk(), 600);
      clearInterval(this.fpoll);
      this.fpoll = setInterval(() => {
        if (this.tab !== 'friends' || $('profile').classList.contains('hidden') || !$('frList')) { clearInterval(this.fpoll); this.fpoll = 0; return; }
        this.friendsAsk();
      }, 8000);
    },

    // ---------- the profile screen: your stats and your titles ----------
    tab: 'stats',
    render() {
      const t = st(), body = $('pfBody'), nm = $('pfName');
      if (document.activeElement !== nm) nm.value = TR.Net.nick(S().name);
      document.querySelectorAll('#pfTabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === this.tab));
      if (this.tab === 'friends') { this.friendsRender(); return; }
      if (this.tab === 'clan') { TR.Clan.render(body); return; }
      if (this.tab === 'tro') { body.innerHTML = TR.Plus.trophiesHtml(); return; }
      if (this.tab === 'best') { body.innerHTML = TR.Plus.bestsHtml(); return; }
      if (this.tab === 'hist') { body.innerHTML = TR.Fun.histHtml(); return; }
      if (this.tab === 'pass') {
        const b = bp(), lv = b.got, into = lv >= PASS_MAX ? PASS_STEP : b.xp - lv * PASS_STEP;
        let h = TR.Fun.seasonHtml() + '<div class="bphead"><b>LEVEL ' + lv + ' / ' + PASS_MAX + '</b><div class="xpbar"><i style="width:' + Math.round(100 * Math.min(1, into / PASS_STEP)) + '%"></i></div><span>' +
          (lv >= PASS_MAX ? 'PASS COMPLETE' : num(into) + ' / ' + PASS_STEP + ' XP to level ' + (lv + 1)) + '</span></div>' +
          '<div class="pfhint">Free for everyone. Knockouts, rounds, wins and missions all give pass XP, and every level hands you its reward straight away.</div><div class="bpgrid">';
        for (let i = 1; i <= PASS_MAX; i++) {
          const big = !!PASS_ITEM[i];
          h += '<div class="bpt' + (i <= lv ? ' got' : i === lv + 1 ? ' next' : '') + (big ? ' big' : '') + '"><b>' + i + '</b><span>' + passLines(i).map(esc).join('<br>') + '</span>' + (i <= lv ? '<em>\u2713</em>' : '') + '</div>';
        }
        body.innerHTML = h + '</div>';
        return;
      }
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
        cell('Battle Royale wins', num(t.brw)) + cell('Boss Fights won', num(t.bossw)) + cell('Hide and Seek wins', num(t.hidew)) + cell('King of the Hill wins', num(t.hillw)) +
        '</div>';
    },
    init(done) {
      document.querySelectorAll('#pfTabs button').forEach((b) => { b.onclick = () => { A.play('ui'); this.tab = b.dataset.t; this.render(); }; });
      $('pfDone').onclick = () => { A.play('ui'); done(); };
      this.done = done;
      // your name: typed here once, used in matches, on the scoreboard, in online rooms and in your friends' lists
      let was = TR.Net.nick(S().name);
      const N = TR.Net, nm = $('pfName'), keep = (show) => {
        const n = N.nick(nm.value);
        S().name = n; TR.save.store();
        if (show) { nm.value = n; if (n !== was) A.play('buy'); was = n; }
        const G = TR.G; if (G.player && !N.live && (G.phase === 'hub' || !G.inMatch)) G.player.name = TR.Extra.tagged(n || 'You');
      };
      // your clan tag: two to four letters or numbers, shown in front of your name like [TRV]
      const cl = $('pfClan');
      if (cl) {
        cl.value = TR.Extra.clan();
        cl.oninput = () => { cl.value = cl.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); S().clan = cl.value; TR.save.store(); keep(false); };
        cl.onchange = () => { cl.value = TR.Extra.clan(); S().clan = cl.value; TR.save.store(); A.play('buy'); keep(false); };
      }
      nm.oninput = () => keep(false); nm.onchange = () => keep(true);
      nm.onkeydown = (e) => { if (e.key === 'Enter') nm.blur(); };
      if (S().fshare) setTimeout(() => this.friendsOn(), 1500);   // you have used the friends list: friends can see when you play
    }
  };
})();
