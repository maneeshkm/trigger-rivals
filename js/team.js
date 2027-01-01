// Trigger Rivals - team modes where you come back after a knockout:
// Team Deathmatch, Capture the Zones and Infection
(function () {
  'use strict';
  const TR = window.TR, M = TR.M, R = TR.R, World = TR.World, FX = TR.FX, A = TR.audio;
  const m1 = new Float32Array(16);
  const TDM_GOAL = 30, ZONE_GOAL = 150, ZONE_R = 4.4, CAP_TIME = 3.5;
  const TIMES = { tdm: 360, zones: 420, infect: 150, subs: 480 }, SUB_GOAL = 40;   // how long a match may last, in seconds
  const GREEN = [0.42, 0.95, 0.32], FREE = [0.9, 0.92, 0.97], HOT = [1, 0.85, 0.2];
  const NAME = ['BLUE', 'RED'], LETTER = ['A', 'B', 'C'];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const near = (c, z) => Math.hypot(c.x - z.x, c.z - z.z);
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  // the open bit of floor closest to a point
  function openNear(tx, tz) {
    for (let r = 0; r <= 14; r += 1.5) {
      for (let i = 0, n = r ? 12 : 1; i < n; i++) {
        const x = tx + Math.cos(i / n * 6.283) * r, z = tz + Math.sin(i / n * 6.283) * r;
        if (Math.abs(x) > World.hx - 3 || Math.abs(z) > World.hz - 3) continue;
        if (TR.More.groundY(x, z) < 0.3 && !World.overlap(x, 0.05, z, 2.2, 1.8) && !TR.Nav.blockedAt(x, z)) return { x, z };
      }
    }
    return { x: tx, z: tz };
  }

  const Team = TR.Team = {
    TDM_GOAL, ZONE_GOAL, SUB_GOAL, TIMES, zones: [], score: [0, 0], tick: 0,
    is(rule) { return rule === 'tdm' || rule === 'zones' || rule === 'infect' || rule === 'subs'; },

    // ---- a new match ----
    setup() {
      const G = TR.G;
      this.zones = []; this.score = [0, 0]; this.tick = 0;
      if (G.rule === 'zones') {
        const k = World.hz * 0.58;
        [[0, -k], [0, 0], [0, k]].forEach((q, i) => { const s = openNear(q[0], q[1]); this.zones.push({ i, x: s.x, z: s.z, r: ZONE_R, own: -1, cap: 0, n: [0, 0] }); });
      }
      if (G.rule === 'infect') {
        // everybody starts as a survivor, except one tagger (now and then that is you)
        for (const c of G.chars) { c.team = 0; c.infected = false; c.turn = false; c.first = false; c.last = false; }
        const bots = G.chars.filter((c) => c !== G.player), it = Math.random() < 0.25 || !bots.length ? G.player : TR.pick(bots);
        it.first = true; this.infect(it);
      }
    },
    // a survivor becomes one of the infected: green, fast, fists only, and one touch tags
    infect(c) {
      c.team = 1; c.infected = true; c.turn = false; c.col = GREEN; c.spd = 1.12; c.hpFixed = this.toughness();
      c.loadout = Object.assign({}, c.loadout, { guns: ['fists'] }); c.equip(); c.cur = 0; c.swapT = 0.3;
    },
    roundStart() {
      const G = TR.G;
      if (G.rule !== 'infect') return;
      // spread everybody out over the map: the tagger does not start beside anyone
      const spots = shuffle(G.spots.slice()), it = G.chars.find((c) => c.infected);
      let far = spots[0], fd = -1;
      G.chars.forEach((c, i) => { if (c !== it) { c.spawn(spots[i % spots.length]); c.yaw = Math.atan2(c.x, c.z); } });
      for (const s of spots) { let d = 1e9; for (const c of G.chars) if (c !== it) d = Math.min(d, Math.hypot(c.x - s.x, c.z - s.z)); if (d > fd) { fd = d; far = s; } }
      if (it) { it.spawn(far); it.yaw = Math.atan2(it.x, it.z); }
    },
    // just before somebody comes back after a knockout
    beforeSpawn(c) { if (TR.G.rule !== 'infect') return; if (c.turn) this.infect(c); else if (c.infected) c.hpFixed = this.toughness(); },
    // the infected are tough while they are few: against seven survivors one tagger needs it
    toughness() { return Math.round(90 + 310 / Math.max(1, TR.G.chars.filter((c) => c.infected).length)); },

    kill(att, v) {
      const G = TR.G, p = G.player;
      if (G.phase !== 'live') return;
      if ((G.rule === 'tdm' || G.rule === 'subs') && att && att !== v && att.team !== v.team) this.score[att.team]++;
      if (G.rule === 'infect' && !v.infected && !v.turn) {
        v.turn = true;
        const left = G.chars.filter((c) => !c.infected && !c.turn).length;
        if (!left) v.last = true;
        if (v === p) G.ui.notice('YOU WERE TAGGED', left ? 'You are infected now: tag the survivors' : 'You were the last survivor');
        else if (left === 1 && !p.infected && !p.turn) G.ui.notice('LAST SURVIVOR', 'Everyone else is infected. Hold out until the time is up');
        else if (att === p) G.ui.notice('TAGGED ' + v.name.toUpperCase(), left + (left === 1 ? ' survivor' : ' survivors') + ' left');
      }
    },

    // ---- every frame of a live match: returns the result when the match is over ----
    step(dt) {
      const G = TR.G, p = G.player, sc = this.score;
      if (G.rule === 'tdm' || G.rule === 'subs') {
        const TDM_GOAL = G.rule === 'subs' ? SUB_GOAL : Team.TDM_GOAL;
        const w = sc[0] >= TDM_GOAL ? 0 : sc[1] >= TDM_GOAL ? 1 : G.roundT <= 0 ? (sc[0] !== sc[1] ? (sc[0] > sc[1] ? 0 : 1) : G.teamDmg[0] >= G.teamDmg[1] ? 0 : 1) : -1;
        return w < 0 ? null : this.result(w, 'knockouts', G.roundT <= 0 ? 'time up' : 'first to ' + TDM_GOAL);
      }
      if (G.rule === 'zones') {
        for (const z of this.zones) {
          const n = z.n = [0, 0];
          for (const c of G.chars) if (c.alive && !c.veh && c.y < 3.2 && near(c, z) < z.r) n[c.team]++;
          const t = n[0] && !n[1] ? 0 : n[1] && !n[0] ? 1 : -1;   // the one team standing in it (-1: nobody, or both)
          if (t >= 0 && z.own !== t) {
            // cap runs from -1 (all blue) to 1 (all red); two or more people capture faster
            const dir = t ? 1 : -1, was = z.cap;
            z.cap = TR.clamp(z.cap + dir * dt / CAP_TIME * Math.min(1.6, 0.7 + n[t] * 0.3), -1, 1);
            if (z.own >= 0 && was * z.cap <= 0) z.own = -1;   // (the other team's flag is down)
            if (Math.abs(z.cap) >= 1) {
              z.own = t; A.play(t === p.team ? 'level' : 'lose', 0.5);
              G.ui.notice((t === p.team ? 'YOUR TEAM TOOK ZONE ' : 'RIVALS TOOK ZONE ') + LETTER[z.i], this.held(p.team) + ' of 3 zones are yours');
              FX.beam(z.x, z.z, TR.TEAM_COL[t], 0.8);
            }
          } else if (t < 0 && !n[0] && !n[1] && z.own >= 0) z.cap = z.own ? 1 : -1;   // nobody there: a held zone settles back
          else if (t < 0 && !n[0] && !n[1]) z.cap *= Math.max(0, 1 - dt * 0.4);
        }
        this.tick += dt;
        while (this.tick >= 2) { this.tick -= 2; for (const z of this.zones) if (z.own >= 0) sc[z.own]++; }
        const w = sc[0] >= ZONE_GOAL || sc[1] >= ZONE_GOAL ? (sc[0] >= sc[1] ? 0 : 1) : G.roundT <= 0 ? (sc[0] !== sc[1] ? (sc[0] > sc[1] ? 0 : 1) : this.held(0) >= this.held(1) ? 0 : 1) : -1;
        return w < 0 ? null : this.result(w, 'points', G.roundT <= 0 ? 'time up' : 'first to ' + ZONE_GOAL);
      }
      if (G.rule === 'infect') {
        const left = G.chars.filter((c) => !c.infected && !c.turn), n = left.length, safe = !p.infected && !p.turn;
        if (!n) {
          const last = G.chars.find((c) => c.last), who = last ? '<b>' + esc(last.name) + '</b> was the last survivor' : 'Nobody got away';
          if (p.first) return { won: true, team: 1, title: 'VICTORY', score: 'You started it, and now everyone is infected. ' + who, head: 'EVERYONE IS INFECTED', sub: 'Nobody got away.', pay: 6000 };
          if (p.last) return { won: true, team: 1, title: 'LAST SURVIVOR', score: 'You held out longer than anyone else', head: 'YOU WERE THE LAST ONE', sub: 'Everyone is infected now.', pay: 4000 };
          return { won: false, team: 1, title: 'INFECTED', score: 'The infected tagged everyone. ' + who, head: 'EVERYONE IS INFECTED', sub: 'Nobody got away.', pay: 1500 };
        }
        if (G.roundT <= 0) {
          const txt = '<b>' + n + '</b> ' + (n === 1 ? 'survivor' : 'survivors') + ' got away';
          if (safe) return { won: true, team: 0, title: 'SURVIVED', score: 'You were never tagged. ' + txt, head: 'YOU SURVIVED', sub: 'The time is up.', pay: 6000 };
          return { won: false, team: 0, title: p.first ? 'TIME UP' : 'TAGGED', score: txt, head: 'THE SURVIVORS WIN', sub: 'The time is up.', pay: 1500 };
        }
      }
      return null;
    },
    held(t) { let n = 0; for (const z of this.zones) if (z.own === t) n++; return n; },
    result(w, unit, why) {
      const G = TR.G, mine = w === G.player.team, sc = this.score;
      return { won: mine, team: w, title: mine ? 'VICTORY' : 'DEFEAT', score: '<b>' + NAME[w] + '</b> wins ' + sc[w] + ' to ' + sc[1 - w] + ' ' + unit + ' <small>(' + why + ')</small>',
        head: mine ? 'YOUR TEAM WINS' : 'THE RIVALS WIN', sub: sc[w] + ' to ' + sc[1 - w] + '.', pay: mine ? 5000 : 1500 };
    },

    // ---- what the top of the screen says (null: not one of these modes) ----
    hud(clock) {
      const G = TR.G, p = G.player, sc = this.score, me = p.team, lead = sc[me] - sc[1 - me];
      if (G.rule === 'tdm' || G.rule === 'subs') {
        return { l: 'BLUE ' + sc[0], r: 'RED ' + sc[1], lbl: (G.rule === 'subs' ? 'SUB BATTLE' : G.mode && G.mode.moon ? 'MOON SNIPERS' : 'TEAM DEATHMATCH') + '  -  FIRST TO ' + (G.rule === 'subs' ? SUB_GOAL : TDM_GOAL), t: clock,
          mine: 'You: ' + p.kills + (p.kills === 1 ? ' knockout' : ' knockouts'), mc: '',
          theirs: lead > 0 ? 'Your team leads by ' + lead : lead < 0 ? 'Your team is ' + -lead + ' behind' : 'The teams are level', tc: lead > 0 ? 'good' : lead < 0 ? 'warn' : '' };
      }
      if (G.rule === 'zones') {
        const here = p.alive ? this.zones.find((z) => near(p, z) < z.r) : null;
        const word = (z) => LETTER[z.i] + ' ' + (z.own < 0 ? 'free' : z.own === me ? 'yours' : 'rival');
        let st = 'Stand in a ring to capture it', cl = '';
        if (here) {
          const foes = here.n[1 - me];
          if (foes) { st = 'Zone ' + LETTER[here.i] + ' is contested'; cl = 'warn'; }
          else if (here.own === me) { st = 'You hold zone ' + LETTER[here.i]; cl = 'good'; }
          else { st = 'Capturing zone ' + LETTER[here.i] + ': ' + Math.round((me ? here.cap + 1 : 1 - here.cap) * 50) + '%'; cl = 'good'; }
        }
        return { l: 'BLUE ' + sc[0], r: 'RED ' + sc[1], lbl: 'CAPTURE THE ZONES  -  FIRST TO ' + ZONE_GOAL, t: clock, mine: this.zones.map(word).join('   '), mc: '', theirs: st, tc: cl };
      }
      if (G.rule === 'infect') {
        const left = G.chars.filter((c) => !c.infected && !c.turn).length, inf = G.chars.length - left, safe = !p.infected && !p.turn;
        return { l: 'SURVIVORS ' + left, r: 'INFECTED ' + inf, lbl: 'INFECTION', t: clock,
          mine: safe ? 'Do not let the green ones touch you' : 'You are infected: one touch tags a survivor', mc: safe ? '' : 'warn',
          theirs: safe ? 'Stay alive until the time is up' : left + (left === 1 ? ' survivor' : ' survivors') + ' left to tag', tc: safe ? 'good' : '' };
      }
      return null;
    },

    // ---- where a bot wants to walk ----
    lure(c) {
      const G = TR.G;
      if (G.rule === 'infect' && !c.infected && G.spots) {
        // a survivor with no tagger close by keeps well away from them (a new place every few seconds)
        if (!c.fleeTo || c.fleeT < G.time || Math.hypot(c.fleeTo.x - c.x, c.fleeTo.z - c.z) < 2) {
          let best = null, bs = -1;
          for (let i = 0; i < 6; i++) { const s = TR.pick(G.spots); let d = 1e9; for (const e of G.chars) if (e.infected && e.alive) d = Math.min(d, Math.hypot(e.x - s.x, e.z - s.z)); if (d > bs) { bs = d; best = s; } }
          c.fleeTo = best; c.fleeT = G.time + 5;
        }
        return c.fleeTo;
      }
      if (G.rule !== 'zones' || !this.zones.length) return null;
      let best = null, bs = 1e9;
      for (const z of this.zones) {
        // a zone that is not ours yet is worth a long walk; each bot leans towards one of the three
        const s = near(c, z) + (z.own === c.team ? 40 : 0) + ((c.id + z.i) % 3) * 9 - z.n[1 - c.team] * 6;
        if (s < bs) { bs = s; best = z; }
      }
      const a = c.id * 2.4, r = 1 + (c.id % 3) * 1.1;
      return { x: best.x + Math.cos(a) * r, z: best.z + Math.sin(a) * r };
    },

    // ---- drawing ----
    zoneCol(z) { return z.n[0] && z.n[1] ? HOT : z.own >= 0 ? TR.TEAM_COL[z.own] : FREE; },
    draw() {
      const G = TR.G, t = G.time;
      if (G.rule !== 'zones' || !G.inMatch) return;
      for (const z of this.zones) {
        const col = this.zoneCol(z), hot = z.n[0] && z.n[1], pulse = hot ? 0.6 + 0.4 * Math.sin(t * 12) : 1;
        for (let i = 0; i < 18; i++) {
          const a = i / 18 * 6.283 + t * 0.3;
          M.trs(m1, z.x + Math.cos(a) * z.r, 0.1, z.z + Math.sin(a) * z.r, 0, -a, 0.2, 0.16, 1.1); R.box(m1, col[0] * pulse, col[1] * pulse, col[2] * pulse, 1);
        }
        M.trs(m1, z.x, 0.04, z.z, 0, t * 0.3, z.r * 1.3, 0.04, z.r * 1.3); R.glow(m1, col[0], col[1], col[2], 0.09);
        // the flag pole in the middle: the flag climbs as the zone is captured, in the colour of the team taking it
        const k = Math.abs(z.cap), fc = z.cap > 0 ? TR.TEAM_COL[1] : z.cap < 0 ? TR.TEAM_COL[0] : FREE;
        M.trs(m1, z.x, 2.3, z.z, 0, 0, 0.1, 4.6, 0.1); R.box(m1, 0.8, 0.82, 0.86, 0.2);
        if (k > 0.03) { M.trs(m1, z.x + 0.55, 0.9 + k * 3.3, z.z, 0, Math.sin(t * 3 + z.i) * 0.15, 1, 0.62, 0.06); R.box(m1, fc[0], fc[1], fc[2], 0.6); }
        M.trs(m1, z.x, 20, z.z, 0, 0, 0.25, 40, 0.25); R.glow(m1, col[0], col[1], col[2], 0.16 + 0.05 * Math.sin(t * 4 + z.i));
      }
    },
    // the letters floating over the zones
    labels() {
      const G = TR.G, me = G.player ? G.player.team : 0;
      if (G.rule !== 'zones' || !G.inMatch || G.phase === 'hub') return [];
      return this.zones.map((z) => ({ x: z.x, y: 5.4, z: z.z, txt: LETTER[z.i], sub: z.n[0] && z.n[1] ? 'contested' : z.own < 0 ? 'free' : z.own === me ? 'yours' : 'rival', col: this.zoneCol(z) }));
    },
    mini(g, X, Z) {
      if (TR.G.rule !== 'zones') return;
      for (const z of this.zones) {
        const c = this.zoneCol(z), css = 'rgb(' + c.map((v) => (v * 255) | 0).join(',') + ')';
        g.strokeStyle = css; g.lineWidth = 2; g.beginPath(); g.arc(X(z.x), Z(z.z), 7, 0, 6.3); g.stroke();
        g.fillStyle = css; g.font = 'bold 9px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(LETTER[z.i], X(z.x), Z(z.z) + 0.5);
      }
    }
  };
})();
