// Trigger Rivals - fun: footsteps, peeking round corners, the bounty, match history, seasons, lobby duels, the obstacle course,
// range drills, special rules, loadout presets, gamepads, tips, the share card, and the colour-blind and big-text settings
(function () {
  'use strict';
  const TR = window.TR, R = TR.R, World = TR.World, FX = TR.FX, A = TR.audio, I = TR.input;
  const S = () => TR.save.data, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cash = (n) => '$' + Math.floor(n || 0).toLocaleString('en-US');
  const clamp = TR.clamp;
  const show = (id, on) => { const el = $(id); if (el) el.classList.toggle('hidden', !on); };
  const px = () => { const s = S(); if (!s.px || typeof s.px !== 'object') s.px = {}; return s.px; };
  const pay = (n) => { const s = S(), G = TR.G; s.money = (s.money || 0) + n; if (G && G.inMatch) G.earned = (G.earned || 0) + n; };
  const secs = (t) => t.toFixed(2) + ' s';
  const MEDALS = ['', 'BRONZE', 'SILVER', 'GOLD'], MEDAL_COL = ['#9aa3b5', '#d08a4e', '#d5dbe6', '#ffd23f'];

  // ---------- special rules (match setup and online rooms) ----------
  const RULES = [['snipe', 'Snipers only', 'Everyone gets two sniper rifles'], ['onehit', 'One-hit knockouts', 'Any hit knocks out'], ['tiny', 'Tiny players', 'Everybody is small'], ['lowg', 'Low gravity', 'Jump high, float down']];
  const cleanRules = (r) => { const o = {}; if (r && typeof r === 'object') for (const q of RULES) if (r[q[0]]) o[q[0]] = 1; return o; };
  const TINY = 0.6;

  // ---------- seasons: the battle pass starts again every month, with its own theme and two wraps ----------
  const SEASONS = [['Frost', [0.62, 0.86, 1.0]], ['Candy', [1.0, 0.45, 0.68]], ['Storm', [0.42, 0.48, 0.78]], ['Bloom', [1.0, 0.68, 0.84]], ['Jungle', [0.28, 0.74, 0.3]], ['Sunburst', [1.0, 0.78, 0.18]],
    ['Ocean', [0.12, 0.58, 0.92]], ['Desert', [0.92, 0.7, 0.4]], ['Harvest', [0.92, 0.48, 0.12]], ['Spooky', [0.6, 0.28, 0.92]], ['Neon', [0.18, 1.0, 0.8]], ['Snowfall', [0.94, 0.97, 1.0]]];
  const now = () => (TR.debug.date ? new Date(TR.debug.date) : new Date());

  // ---------- range drills ----------
  const DRILLS = {
    six: { name: 'QUICK SIX', how: 'Knock out 6 targets as fast as you can', need: 6, medals: [35, 20, 12] },
    heads: { name: 'SHARP EYES', how: 'Land 8 headshots as fast as you can', need: 8, medals: [30, 18, 10] },
    rush: { name: 'DAMAGE RUSH', how: 'Do as much damage as you can in 20 seconds', time: 20, medals: [900, 1800, 3000], more: true }
  };
  const DRILL_PAY = [0, 500, 1500, 4000], COURSE_PAY = [0, 1000, 2500, 6000];
  const medalOf = (d, v) => { let m = 0; for (let i = 0; i < 3; i++) if (d.more ? v >= d.medals[i] : v <= d.medals[i]) m = i + 1; return m; };

  // ---------- tips ----------
  const TIPS = ['New Year skins are in the shop until 14 January. Christmas skins come back in December.', 'The pyramid on Jungle Temple has a passage through the middle. The idol room is a good place to hide.', 'On the big maps you can walk into every building. Stairs lead up to the roof.', 'Sprint at a window to smash the glass, then jump through the gap.', 'Press V to dash. In the air it works once per jump.', 'Jump at a wall and press Space again to wall jump.', 'Hold forward at a ledge to climb it.',
    'Press Z to mark a rival or a spot for your team.', 'Headshots do much more damage.', 'Rivals show on the radar for a moment when they shoot.',
    'Slide with C. A slide is silent.', 'Hold Q and press A or D to peek round a corner.', 'Running is loud. Rivals can hear your steps, and you can hear theirs.',
    'The player with the most knockouts carries a bounty. Knock them out for extra money.', 'Save three loadouts in WEAPONS and switch with one click.',
    'Flying? Press G for a flare when a missile is coming.', 'Pets are in WEAPONS, under EXTRAS.', 'The shooting range has three timed drills with medals.',
    'Try the obstacle course from the lobby and beat your best time.', 'Walk up to a player in the lobby and press F to challenge them to a duel.',
    'Come back every day: day 7 of the daily reward gives a free skin.', 'The battle pass starts again every month with a new theme.', 'A controller works too: sticks to move and aim, right trigger to shoot.',
    'Fists, daggers and the bow give you a double jump.', 'Every weapon has five mastery badges.', 'Your last 20 matches are in PROFILE, under HISTORY.',
    'Change your crosshair in SETTINGS.', 'Hard to tell the teams apart? Turn on COLOUR-BLIND in SETTINGS.'];

  let btag = null, bpr = { ok: false, x: 0, y: 0 };
  const padPrev = {}, padState = { on: false, move: false, shown: false };

  const Fun = TR.Fun = {
    RULES, DRILLS, TIPS, foeCss: '#ff7a70',
    cleanRules,
    // the rules picked in MATCH SETUP wait here until the match starts
    takeRules() { const G = TR.G, r = cleanRules(G.rulesNext); G.rulesNext = null; return r; },
    rulesText(r) { const l = RULES.filter((q) => r && r[q[0]]).map((q) => q[1]); return l.length ? l.join(' + ') : ''; },
    // tick boxes for the special rules
    ruleBtns(box, obj, canEdit, onChange) {
      if (!box) return;
      box.innerHTML = '';
      for (const q of RULES) {
        const b = document.createElement('button');
        b.className = 'opt' + (obj[q[0]] ? ' on' : '') + (canEdit ? '' : ' ro'); b.disabled = !canEdit;
        b.innerHTML = esc(q[1]) + '<small>' + esc(q[2]) + '</small>';
        if (canEdit) b.onclick = () => { A.init(); A.play('ui'); if (obj[q[0]]) delete obj[q[0]]; else obj[q[0]] = 1; onChange(); Fun.ruleBtns(box, obj, canEdit, onChange); };
        box.appendChild(b);
      }
    },
    // once the characters of a match exist
    applyRules() {
      const G = TR.G, r = G.rules || {};
      if (r.lowg) World.grav = 7;
      if (r.tiny) for (const c of G.chars) { if (c.boss || c.zombie) continue; c.sz = TINY; c.bw = 0.36 * TINY; c.bh = 1.42 * TINY; c.hw = 0.25 * TINY; c.hh = 1.9 * TINY; c.height = 1.8 * TINY; }
      G.bounty = null; G.bountyT = 0; G.gotHurt = false; G.koT = 0;
    },

    // ---------- every frame ----------
    step(dt) {
      const G = TR.G, p = G.player;
      if (!p) return;
      this.steps(dt, G, p); this.lean(dt, G, p);
      if (G.phase === 'live') { if (p.alive && p.hp < p.maxHp - 0.5) G.gotHurt = true; this.bountyStep(dt, G, p); }
      else if (G.phase === 'hub') this.duelStep(G, p);
      else if (G.phase === 'range') { if (World.def.course) this.courseStep(dt, G, p); else this.drillStep(dt, G); }
      if (G.phase !== 'hub' && this.duelWho) { this.duelWho = null; show('funHint', false); document.body.classList.remove('duelOn'); }
    },
    // other players' footsteps: running is loud, walking is soft, standing still and sliding are silent
    steps(dt, G, p) {
      if (G.phase === 'hub') return;
      for (const c of G.chars) {
        if (c === p || !c.alive || c.veh || c.ride || c.dummy || c.prop || !c.onGround || c.slideT > 0) continue;
        const sp = Math.hypot(c.vx || 0, c.vz || 0);
        if (sp < 3) continue;
        c.stepD = (c.stepD || 0) + sp * dt;
        if (c.stepD < 1.9) continue;
        c.stepD = 0;
        const far = sp > 7 ? 20 : 11, d = Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z);
        if (d < far) A.play('step', (1 - d / far) * (sp > 7 ? 0.95 : 0.5) * (TR.foe(p, c) ? 1 : 0.45));
      }
    },
    // peek: hold Q and press A or D. Your eyes (and your shots) move out to the side, your feet stay behind the corner.
    lean(dt, G, p) {
      let want = 0;
      const can = p.alive && !p.veh && !p.ride && !p.prop && !G.paused && (G.phase === 'live' || G.phase === 'range' || G.phase === 'countdown');
      p.leanOn = can && !!I.keys.KeyQ && !(G.strike > 0);
      if (p.leanOn) want = (I.keys.KeyD ? 1 : 0) - (I.keys.KeyA ? 1 : 0);
      p.lean = (p.lean || 0) + (want - (p.lean || 0)) * Math.min(1, 11 * dt);
      if (Math.abs(p.lean) < 0.004) { p.lean = 0; p.lx = p.lz = 0; return; }
      const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw), ey = p.y + 1.5 * (p.sz || 1), sg = Math.sign(p.lean);
      let t = Math.abs(p.lean) * 0.62;
      for (let i = 0; i < 5 && t > 0.02 && !World.clear(p.x, ey, p.z, p.x + rx * sg * (t + 0.22), ey, p.z + rz * sg * (t + 0.22)); i++) t *= 0.55;   // not through a wall
      p.lx = rx * sg * t; p.lz = rz * sg * t;
    },

    // ---------- the bounty: whoever leads the knockouts is worth extra ----------
    bountyStep(dt, G, p) {
      G.bountyT = (G.bountyT || 0) - dt;
      if (G.bountyT > 0) return;
      G.bountyT = 0.4;
      if (G.rule === 'waves' || G.rule === 'boss' || G.rule === 'hide' || G.rule === 'infect' || G.chars.length < 4) { G.bounty = null; return; }
      let best = null, second = 0;
      for (const c of G.chars) {
        if (c.zombie || c.boss || c.dummy) continue;
        const k = c.kills || 0;
        if (!best || k > best.kills) { second = best ? best.kills || 0 : 0; best = c; } else if (k > second) second = k;
      }
      const was = G.bounty;
      G.bounty = best && best.kills >= 3 && best.kills > second && best.alive ? best : null;
      if (G.bounty && G.bounty !== was) {
        if (G.bounty === p) { G.ui.notice('YOU HAVE THE BOUNTY', 'Most knockouts. Everyone can see you now.'); A.play('level', 0.6); }
        else if (TR.foe(p, G.bounty)) G.ui.notice('BOUNTY ON ' + String(G.bounty.name).toUpperCase(), 'Knock them out for ' + cash(Fun.BOUNTY) + ' extra');
      }
    },
    BOUNTY: 2500,
    // a knockout (from the game): the knockout marker, the bounty prize and the range drills
    kill(att, v, head) {
      const G = TR.G, p = G.player;
      if (att === p && v !== p) G.koT = G.time + 0.38;
      if (G.phase === 'range') { this.drillKill(); return; }
      if (G.bounty && v === G.bounty) {
        if (att === p && v !== p && TR.foe(p, v)) { pay(this.BOUNTY); px().bounty = (px().bounty || 0) + 1; G.ui.notice('BOUNTY CLAIMED', '+' + cash(this.BOUNTY)); A.play('buy'); FX.burst(v.x, v.y + 1.2, v.z, [1, 0.82, 0.2], 26, 6, 0.14); }
        G.bounty = null; G.bountyT = 0;
      }
    },
    // the marker over the bounty's head
    tags() {
      const G = TR.G, c = G.inMatch && G.phase === 'live' ? G.bounty : null, p = G.player;
      if (!btag) { btag = document.createElement('div'); btag.className = 'gtag btag'; btag.innerHTML = '<b>\u2605 BOUNTY</b><span></span>'; $('tags').appendChild(btag); }
      if (!c || !c.alive || c === p || c.veh || c.prop) { btag.style.display = 'none'; show('bountyMe', !!c && c === p && p.alive); return; }
      show('bountyMe', false);
      R.project(c.x, c.y + 2.5 * (c.sz || 1), c.z, bpr);
      if (!bpr.ok) { btag.style.display = 'none'; return; }
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      btag.style.display = ''; btag.lastChild.textContent = (TR.foe(p, c) ? cash(this.BOUNTY) : 'your team') + ' \u00b7 ' + Math.round(d) + ' m';
      btag.style.opacity = TR.foe(p, c) ? 1 : 0.6;
      btag.style.transform = 'translate(' + bpr.x.toFixed(0) + 'px,' + bpr.y.toFixed(0) + 'px) translate(-50%,-100%) scale(' + clamp(18 / d, 0.7, 1).toFixed(2) + ')';
    },
    // a gold diamond that turns above them
    draw() {
      const G = TR.G, c = G.inMatch && G.phase === 'live' ? G.bounty : null;
      if (!c || !c.alive || c === G.player || c.veh || c.prop) return;
      const m = Fun.m || (Fun.m = new Float32Array(16)), y = c.y + 2.25 * (c.sz || 1) + Math.sin(G.time * 3) * 0.06;
      TR.M.trs(m, c.x, y, c.z, 0.785, G.time * 2.4, 0.2, 0.2, 0.2);
      R.box(m, 1.0, 0.8, 0.18, 0.9);
    },

    // ---------- lobby duels ----------
    duelStep(G, p) {
      let who = null, bd = 2.3;
      if (!G.paused && !TR.Net.live) for (const c of G.chars) { if (!c.npc || !c.alive) continue; const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; who = c; } }
      if (who !== this.duelWho) {
        this.duelWho = who; show('funHint', !!who); document.body.classList.toggle('duelOn', !!who);
        if (who) $('funHint').innerHTML = (I.touch ? 'Tap <b>DUEL</b>' : 'Press <b>' + esc(G.K('use')) + '</b>') + ' to challenge <b>' + esc(who.name) + '</b> to a 1v1 duel';
      }
      if (who && I.just.KeyF) { I.just.KeyF = false; this.duelWho = null; show('funHint', false); document.body.classList.remove('duelOn'); G.ui.duel(who); }
    },

    // ---------- the obstacle course ----------
    courseData() { const s = S(); if (!s.course || typeof s.course !== 'object') s.course = {}; const c = s.course; if (!Array.isArray(c.top)) c.top = []; c.medal = c.medal | 0; c.runs = c.runs | 0; return c; },
    courseReset(G, p) {
      const def = World.def, s = def.spawns[0][0];
      p.x = s.x; p.y = 0; p.z = s.z; p.vx = p.vy = p.vz = 0; p.yaw = -Math.PI / 2; p.pitch = 0;
      G.course = { run: false, fin: false, t: 0, cp: -1, falls: 0 };
    },
    courseStep(dt, G, p) {
      const def = World.def, c = G.course || (G.course = { run: false, fin: false, t: 0, cp: -1, falls: 0 });
      if (!p.alive) return;
      if (!c.run && !c.fin && p.x > def.startX) { c.run = true; c.t = 0; c.cp = -1; c.falls = 0; A.play('go', 0.7); }
      if (c.fin && p.x < def.startX - 0.6) c.fin = false;   // walked back to the start: ready for another go
      if (!c.run) return;
      c.t += dt;
      def.cps.forEach((q, i) => {
        if (i > c.cp && p.onGround && Math.abs(p.x - q.x) < q.r && Math.abs(p.z - q.z) < q.r && p.y > q.y - 0.25) { c.cp = i; A.play('ui'); FX.burst(q.x, q.y + 0.2, q.z, [0.3, 1, 0.5], 10, 3, 0.1); }
      });
      if (p.onGround && p.y < 0.3 && p.x > def.startX + 0.4 && p.x < def.endX) {
        // touched the floor: back to the last checkpoint (or the start line)
        const q = c.cp >= 0 ? def.cps[c.cp] : { x: def.startX - 1.2, y: 0, z: 0 };
        p.x = q.x; p.y = q.y + 0.05; p.z = q.z; p.vx = p.vy = p.vz = 0; c.falls++; A.play('empty'); G.flashT = 0.25;
        return;
      }
      if (p.x >= def.endX && p.onGround) {
        c.run = false; c.fin = true;
        const d = this.courseData(), t = Math.round(c.t * 100) / 100, m = medalOf({ medals: def.medals }, t), best = !(d.best > 0) || t < d.best;
        d.runs++; d.top.push(t); d.top.sort((a, b) => a - b); d.top.length = Math.min(5, d.top.length); if (best) d.best = t;
        let won = 0; for (let i = d.medal + 1; i <= m; i++) won += COURSE_PAY[i];
        if (m > d.medal) d.medal = m;
        px().courseRuns = d.runs; px().courseGold = d.medal >= 3 ? 1 : 0;
        if (won) pay(won);
        TR.save.store(); A.play(m ? 'win' : 'buy'); FX.burst(p.x, p.y + 1, p.z, [1, 0.85, 0.25], 40, 7, 0.14);
        G.ui.toast(secs(t) + (m ? '  \u00b7  ' + MEDALS[m] + ' MEDAL' : ''), (best ? 'New best time! ' : 'Best ' + secs(d.best) + '. ') + (won ? '+' + cash(won) + '. ' : '') + (c.falls ? c.falls + (c.falls === 1 ? ' fall. ' : ' falls. ') : 'No falls. ') + 'Step on RUN AGAIN for another go.', 6);
        TR.Plus.check();
      }
    },
    // ---------- range drills ----------
    drillData(id) { const s = S(); if (!s.drills || typeof s.drills !== 'object') s.drills = {}; if (!s.drills[id] || typeof s.drills[id] !== 'object') s.drills[id] = { medal: 0 }; return s.drills[id]; },
    drill(id) {
      const G = TR.G, d = DRILLS[id];
      if (!d || (G.drill && G.drill.state)) return;
      G.drill = { id, state: 'count', t: 3, n: 0, v: 0 };
      A.play('ui'); G.ui.toast(d.name, d.how + '. Starts in 3...', 2.8);
    },
    drillStep(dt, G) {
      const q = G.drill; if (!q || !q.state) return;
      const d = DRILLS[q.id];
      if (q.state === 'count') { q.t -= dt; if (q.t <= 0) { q.state = 'run'; q.t = 0; q.n = 0; q.v = 0; A.play('go'); } return; }
      q.t += dt;
      if (d.time ? q.t >= d.time : q.n >= d.need) this.drillEnd(G, q, d);
      else if (q.t > 90) { q.state = null; G.ui.toast(d.name, 'Out of time. Step on the pad to try again.', 3); }
    },
    drillKill() { const q = TR.G.drill; if (q && q.state === 'run' && q.id === 'six') q.n++; },
    drillHit(amt, head) { const q = TR.G.drill; if (!q || q.state !== 'run') return; if (q.id === 'heads' && head) q.n++; if (q.id === 'rush') q.v += amt; },
    drillEnd(G, q, d) {
      q.state = null;
      const val = d.time ? Math.round(q.v) : Math.round(q.t * 100) / 100, m = medalOf(d, val), data = this.drillData(q.id);
      const best = data.best === undefined || (d.more ? val > data.best : val < data.best);
      if (best) data.best = val;
      let won = 0; for (let i = data.medal + 1; i <= m; i++) won += DRILL_PAY[i];
      if (m > data.medal) data.medal = m;
      px().drillGold = Object.keys(DRILLS).filter((k) => (S().drills[k] || {}).medal >= 3).length;
      if (won) pay(won);
      TR.save.store(); A.play(m ? 'win' : 'buy');
      G.ui.toast(d.name + ': ' + (d.time ? val.toLocaleString('en-US') + ' damage' : secs(val)) + (m ? '  \u00b7  ' + MEDALS[m] : ''), (best ? 'New best! ' : '') + (won ? '+' + cash(won) + '. ' : '') + (m < 3 ? 'Next medal: ' + (d.time ? d.medals[m].toLocaleString('en-US') + ' damage' : 'under ' + d.medals[m] + ' s') + '.' : 'That is the top medal.'), 5);
      TR.Plus.check();
    },
    // the line at the top of the range and the course
    rangeText() {
      const G = TR.G;
      if (World.def.course) {
        const c = G.course || {}, d = this.courseData(), md = World.def.medals;
        return { title: 'OBSTACLE COURSE' + (d.medal ? '  \u00b7  ' + MEDALS[d.medal] : ''), text: (c.run ? 'Time ' + c.t.toFixed(1) + ' s' : c.fin ? 'Finished in ' + secs(c.t) : 'Cross the gold line to start the clock') + '  |  ' + (d.best > 0 ? 'Best ' + secs(d.best) : 'No time yet') + '  |  Gold ' + md[2] + ' s \u00b7 Silver ' + md[1] + ' s \u00b7 Bronze ' + md[0] + ' s' + (d.top.length > 1 ? '  |  Your top runs: ' + d.top.map((t) => t.toFixed(1)).join(', ') : '') };
      }
      const q = G.drill;
      if (!q || !q.state) return null;
      const d = DRILLS[q.id];
      if (q.state === 'count') return { title: d.name, text: 'Get ready... ' + Math.ceil(q.t) };
      return { title: d.name, text: d.time ? Math.round(q.v).toLocaleString('en-US') + ' damage  |  ' + Math.max(0, d.time - q.t).toFixed(1) + ' s left' : q.n + ' / ' + d.need + '  |  ' + q.t.toFixed(1) + ' s' };
    },
    drillLabel(id) { const d = DRILLS[id], m = this.drillData(id).medal; return d.name + (m ? ' \u2605'.repeat(m) : ''); },

    // ---------- match history ----------
    matchStart() { const G = TR.G; this.tipNow = TIPS[Math.floor(Math.random() * TIPS.length)]; G.duel = G.duelNext || null; G.duelNext = null; },
    matchEnd(won, modeName, o) {   // (o: an ALL IN ONE run gives its own totals)
      const G = TR.G, p = G.player, s = S(), res = G.result;
      if (!Array.isArray(s.hist)) s.hist = [];
      const score = res ? String(res.score || '').replace(/<[^>]*>/g, '').replace(/&ndash;/g, '-').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) : G.wins[0] + ' - ' + G.wins[1];
      const row = { t: Date.now(), m: String(modeName || '').slice(0, 24), map: String((o && o.map) || World.def.name || '').slice(0, 24), w: won ? 1 : 0, k: (o ? o.k : p.kills) | 0, d: (o ? o.d : p.deaths) | 0, sc: score, on: TR.Net.live ? 1 : 0, r: o ? '' : this.rulesText(G.rules) };
      s.hist.unshift(row); s.hist.length = Math.min(20, s.hist.length);
      if (won && !o && !G.gotHurt && (p.kills | 0) > 0) px().flawless = (px().flawless || 0) + 1;
      if (won && G.duel) px().duelw = (px().duelw || 0) + 1;
      this.last = row; show('btnShare', !!won);
      G.duel = null;
    },
    histHtml() {
      const h = Array.isArray(S().hist) ? S().hist : [];
      if (!h.length) return '<div class="hist"><p class="hnone">No matches yet. Your last 20 matches will show here.</p></div>';
      const ago = (t) => { const m = Math.max(0, (Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? Math.floor(m) + ' min ago' : m < 1440 ? Math.floor(m / 60) + ' h ago' : Math.floor(m / 1440) + ' d ago'; };
      const wins = h.filter((r) => r.w).length;
      return '<div class="hist"><p class="hsum">Last ' + h.length + (h.length === 1 ? ' match: ' : ' matches: ') + '<b>' + wins + ' won</b>, ' + (h.length - wins) + ' lost</p>' +
        h.map((r) => '<div class="hrow ' + (r.w ? 'w' : 'l') + '"><b>' + (r.w ? 'WON' : 'LOST') + '</b><span class="hm">' + esc(r.m) + (r.on ? ' <i>online</i>' : '') + (r.r ? ' <i>' + esc(r.r) + '</i>' : '') + '<small>' + esc(r.map) + '</small></span><span class="hs">' + esc(r.sc) + '</span><span class="hk">' + (r.k | 0) + ' KO \u00b7 ' + (r.d | 0) + ' out</span><span class="ht">' + ago(r.t) + '</span></div>').join('') + '</div>';
    },

    // ---------- seasons ----------
    seasonId() { const d = now(); return d.getFullYear() * 12 + d.getMonth(); },
    season() {
      const d = now(), m = d.getMonth(), end = new Date(d.getFullYear(), m + 1, 1);
      return { id: this.seasonId(), m, name: SEASONS[m][0], col: SEASONS[m][1], left: Math.max(1, Math.ceil((end - d) / 86400000)) };
    },
    // two wraps per season, won on the battle pass (the game adds them to its list of wraps)
    seasonWraps(list) {
      SEASONS.forEach((q, m) => {
        const c = q[1];
        list['ss' + m] = { name: q[0], col: c, season: 1 };
        list['sp' + m] = { name: q[0] + ' Prime', col: [Math.min(1, c[0] * 0.55 + 0.5), Math.min(1, c[1] * 0.55 + 0.5), Math.min(1, c[2] * 0.55 + 0.5)], season: 1 };
      });
    },
    seasonWrap(kind) { const s = this.season(); return { id: (kind === 'sp' ? 'sp' : 'ss') + s.m, name: s.name + (kind === 'sp' ? ' Prime' : '') + ' wrap' }; },
    seasonHtml() {
      const s = this.season(), c = 'rgb(' + s.col.map((v) => (v * 255) | 0).join(',') + ')';
      return '<div class="bpseason" style="border-color:' + c + '"><b style="color:' + c + '">' + esc(s.name.toUpperCase()) + ' SEASON</b><span>Ends in ' + s.left + (s.left === 1 ? ' day' : ' days') + '. Then the pass starts again with a new theme. What you won stays yours.</span></div>';
    },
    // tell the player once when a new season has begun
    seasonNews() {
      const s = S(), G = TR.G;
      if (!s.bp || !s.bp.fresh || !G || !G.ui) return;
      delete s.bp.fresh; TR.save.store();
      G.ui.notice('NEW SEASON: ' + this.season().name.toUpperCase(), 'The battle pass starts again, with two new wraps to win');
    },

    // ---------- loadout presets ----------
    PRE_KEYS: ['primary', 'secondary', 'melee', 'util', 'perk', 'emote', 'skin', 'fit', 'ko', 'charm', 'pet'],
    presets() { const s = S(); if (!Array.isArray(s.presets)) s.presets = [null, null, null]; while (s.presets.length < 3) s.presets.push(null); return s.presets; },
    presetsHtml() {
      const P = this.presets(), W = TR.WEAPONS;
      return P.slice(0, 3).map((q, i) => {
        const nm = q ? [q.primary, q.secondary].map((id) => (W[id] ? W[id].name : '?')).join(' + ') : 'Empty';
        const same = q && this.PRE_KEYS.every((k) => (q[k] || '') === (S()[k] || ''));
        return '<div class="pre' + (same ? ' on' : '') + '"><button class="puse" data-pre="' + i + '"' + (q ? '' : ' disabled') + '><b>LOADOUT ' + (i + 1) + '</b><small>' + esc(nm) + '</small></button><button class="psave" data-save="' + i + '">SAVE</button></div>';
      }).join('');
    },
    presetSave(i) { const o = {}; for (const k of this.PRE_KEYS) o[k] = S()[k] || ''; this.presets()[i] = o; px().presets = this.presets().filter(Boolean).length; TR.save.store(); A.play('buy'); },
    presetUse(i) { const q = this.presets()[i]; if (!q) return false; for (const k of this.PRE_KEYS) if (typeof q[k] === 'string') S()[k] = q[k]; TR.save.store(); A.play('ui'); return true; },

    // ---------- look: colour-blind colours and bigger text ----------
    applyLook() {
      const cb = !!S().cb, c = TR.TEAM_COL[1], v = cb ? [1.0, 0.72, 0.1] : [1.0, 0.33, 0.28];
      c[0] = v[0]; c[1] = v[1]; c[2] = v[2];
      document.documentElement.style.setProperty('--red', cb ? '#ffb31a' : '#ff5a4d');
      document.body.classList.toggle('cb', cb); document.body.classList.toggle('bigtxt', !!S().big);
      this.foeCss = cb ? '#ffb31a' : '#ff7a70';
    },
    textScale() { return S().big ? 1.22 : 1; },

    // ---------- tips ----------
    tip() { return TIPS[Math.floor(Math.random() * TIPS.length)]; },
    hud() {
      const G = TR.G, on = G.inMatch && G.phase === 'countdown' && !G.paused;
      if (on !== this.tipOn) { this.tipOn = on; show('tipLine', on); if (on) $('tipLine').innerHTML = '<b>TIP</b> ' + esc(this.tipNow || this.tip()); }
      const hm = $('hitm'); if (hm && G.koT > G.time) { hm.className = 'ko'; hm.style.opacity = 1; }
      if (G.phase === 'hub') this.seasonNews();
    },

    // ---------- gamepad ----------
    pad(dt) {
      let g = null;
      const list = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const q of list) if (q && q.connected && q.buttons && q.buttons.length >= 10 && q.axes && q.axes.length >= 4) { g = q; break; }
      if (!g) { if (padState.on) { padState.on = false; this.padRelease(); } return; }
      const G = TR.G, dz = (v) => (Math.abs(v) < 0.2 ? 0 : (v - Math.sign(v) * 0.2) / 0.8), B = (i) => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.45));
      const lx = dz(g.axes[0]), ly = dz(g.axes[1]), rx = dz(g.axes[2]), ry = dz(g.axes[3]);
      if (!padState.on) { padState.on = true; if (!padState.shown && G && G.ui && G.inMatch) { padState.shown = true; G.ui.notice('CONTROLLER CONNECTED', 'Sticks move and aim. Right trigger shoots, left trigger aims.'); } }
      if (!G || !G.inMatch || I.touch) return;
      const moving = !!(lx || ly);
      if (moving || padState.move) { I.ax = lx; I.az = -ly; I.sprint = moving && (B(10) || Math.hypot(lx, ly) > 0.96); padState.move = moving; }
      if (!G.paused && (rx || ry)) { const k = I.R ? 0.55 : 1; I.mdx += rx * Math.abs(rx) * 1500 * dt * k; I.mdy += ry * Math.abs(ry) * 1050 * dt * k; }
      const key = (i, code) => { const on = B(i); if (on === !!padPrev[i]) return; padPrev[i] = on; I.keys[code] = on; if (on) I.just[code] = true; };
      key(0, 'Space'); key(1, 'KeyC'); key(2, 'KeyR'); key(4, 'KeyV'); key(11, 'KeyE'); key(12, 'KeyZ'); key(13, 'KeyB'); key(15, 'KeyF'); key(8, 'Tab'); key(5, 'KeyG');
      const edge = (i) => { const on = B(i), was = !!padPrev[i]; padPrev[i] = on; return on && !was; };
      const lt = B(6), rt = B(7);
      if (lt !== !!padPrev.lt) { padPrev.lt = lt; I.R = lt; if (lt) I.justR = true; }
      if (rt !== !!padPrev.rt) { padPrev.rt = rt; I.L = rt; if (rt) I.justL = true; }
      if (edge(3)) I.wheel = 1;                                  // Y: next weapon
      if (edge(14)) I.just.KeyM = true;                          // left on the d-pad: weapons
      if (edge(9)) G.ui.pauseToggle();                           // START: pause
    },
    padRelease() { for (const c of ['Space', 'KeyC', 'KeyR', 'KeyV', 'KeyE', 'KeyZ', 'KeyB', 'KeyF', 'Tab', 'KeyG']) I.keys[c] = false; I.L = I.R = false; if (padState.move) { I.ax = I.az = 0; I.sprint = false; padState.move = false; } for (const k in padPrev) delete padPrev[k]; },

    // ---------- the share card: a picture of your win ----------
    share() {
      const G = TR.G, r = this.last; if (!r) return;
      const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 630;
      const g = cv.getContext('2d'), name = String(S().name || 'Player').slice(0, 12), link = String(G.publicUrl || '').replace(/^https?:\/\//, '').replace(/\/$/, '');
      const bg = g.createLinearGradient(0, 0, 1200, 630); bg.addColorStop(0, '#0d1220'); bg.addColorStop(0.55, '#16264d'); bg.addColorStop(1, '#3d1f5c');
      g.fillStyle = bg; g.fillRect(0, 0, 1200, 630);
      // slanted stripes and a few blocks, like the game's own look
      g.save(); g.globalAlpha = 0.09; g.fillStyle = '#fff'; for (let i = -2; i < 14; i++) { g.beginPath(); g.moveTo(i * 120, 630); g.lineTo(i * 120 + 60, 630); g.lineTo(i * 120 + 320, 0); g.lineTo(i * 120 + 260, 0); g.closePath(); g.fill(); } g.restore();
      const blk = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x, y + h - 10, w, 10); };
      blk(905, 330, 210, 210, '#3d8bff'); blk(960, 250, 100, 90, '#f2c9a0'); blk(880, 360, 40, 120, '#2f6fd0'); blk(1100, 360, 40, 120, '#2f6fd0'); blk(1035, 395, 150, 26, '#2a2f3d'); blk(985, 272, 50, 16, '#0d1220');
      g.fillStyle = '#ffd23f'; g.fillRect(0, 0, 1200, 14); g.fillRect(0, 616, 1200, 14);
      g.textBaseline = 'alphabetic'; g.fillStyle = '#ffffff'; g.font = 'italic 900 40px system-ui, -apple-system, Segoe UI, Arial, sans-serif'; g.fillText('TRIGGER RIVALS', 70, 96);
      g.fillStyle = '#ffd23f'; g.font = 'italic 900 150px system-ui, -apple-system, Segoe UI, Arial, sans-serif'; g.fillText('VICTORY', 62, 250);
      g.fillStyle = '#ffffff'; g.font = '800 64px system-ui, -apple-system, Segoe UI, Arial, sans-serif'; g.fillText(name, 70, 345);
      g.fillStyle = '#c9d6f2'; g.font = '700 38px system-ui, -apple-system, Segoe UI, Arial, sans-serif'; g.fillText((r.m + '  \u00b7  ' + r.map).slice(0, 38), 70, 408);
      g.fillStyle = '#ffffff'; g.font = '800 46px system-ui, -apple-system, Segoe UI, Arial, sans-serif'; g.fillText((r.sc + '   \u00b7   ' + r.k + ' knockouts').slice(0, 34), 70, 482);
      g.fillStyle = '#ffd23f'; g.font = '700 32px system-ui, -apple-system, Segoe UI, Arial, sans-serif'; g.fillText('Play free:  ' + link, 70, 566);
      let url = ''; try { url = cv.toDataURL('image/png'); } catch (e) { url = ''; }
      this.shareUrl = url; this.shareCv = cv;
      $('shareImg').src = url; $('shareMsg').textContent = I.touch ? 'Press and hold the picture to save it, or tap SAVE PICTURE.' : ''; show('share', true);
      px().shares = (px().shares || 0) + 1; TR.save.store(); TR.Plus.check();
    },
    shareSave() {
      const done = (t) => { $('shareMsg').textContent = t; };
      const file = () => { try { const a = document.createElement('a'); a.href = this.shareUrl; a.download = 'trigger-rivals-win.png'; document.body.appendChild(a); a.click(); a.remove(); done('Saved to your downloads. If nothing happened, right-click the picture and choose Save.'); } catch (e) { done('Right-click (or press and hold) the picture and choose Save.'); } };
      // on a phone the share sheet is the handy way; everywhere else the picture is saved as a file
      if (I.touch && this.shareCv && this.shareCv.toBlob && navigator.canShare) {
        this.shareCv.toBlob((b) => {
          const f = b && new File([b], 'trigger-rivals-win.png', { type: 'image/png' });
          if (f && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: 'Trigger Rivals' }).then(() => done('Shared!'), () => done('')); else file();
        });
      } else file();
    },
    shareLink() {
      const link = TR.G.publicUrl, ok = () => { $('shareMsg').textContent = 'Link copied: ' + link; };
      const old = () => { const t = document.createElement('textarea'); t.value = link; t.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0'; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); ok(); } catch (e) { $('shareMsg').textContent = link; } t.remove(); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(ok, old); else old();
    }
  };
})();
