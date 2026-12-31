// Trigger Rivals - extras: the ranked 1v1 ladder, clan tags, the weekly challenge and weapon attachments
(function () {
  'use strict';
  const TR = window.TR, A = TR.audio;
  const S = () => TR.save.data;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cash = (n) => '$' + Math.floor(n || 0).toLocaleString('en-US');
  const live = () => { const G = TR.G; return !!G && G.inMatch && G.phase === 'live'; };

  // ---------- the ranked ladder ----------
  const TIERS = [['Bronze', 0, '#c98a4b'], ['Silver', 100, '#b9c3d8'], ['Gold', 250, '#ffcf3a'], ['Platinum', 450, '#59d8c4'], ['Diamond', 700, '#73aaff'], ['Champion', 1000, '#ff6bd6']];
  const tierOf = (rp) => { let t = 0; for (let i = 0; i < TIERS.length; i++) if (rp >= TIERS[i][1]) t = i; return t; };
  const rpOf = () => Math.max(0, Math.floor(S().rp || 0));

  // ---------- the weekly challenge ----------
  const DAY = 86400000;
  const weekNo = () => Math.floor((Date.now() / DAY + 3) / 7);              // weeks start on Monday (UTC)
  const daysLeft = () => Math.max(1, Math.ceil(7 - ((Date.now() / DAY + 3) % 7)));
  const GOALS = [
    { id: 'ko', n: 120, text: 'Get 120 knockouts' },
    { id: 'win', n: 15, text: 'Win 15 matches' },
    { id: 'head', n: 40, text: 'Get 40 headshot knockouts' },
    { id: 'dmg', n: 40000, text: 'Deal 40,000 damage' }
  ];
  function week() {
    const s = S(), w = weekNo();
    if (!s.wk || s.wk.w !== w) s.wk = { w, p: 0, done: false };
    return s.wk;
  }
  const goal = () => GOALS[weekNo() % GOALS.length];
  // the prize: a Legendary skin you do not have yet (or money once you have them all)
  function prize() {
    const s = S(), ids = Object.keys(TR.SKINS).filter((id) => TR.SKINS[id].r === 'l' && !(s.owned && s.owned['s_' + id]));
    return ids.length ? ids[weekNo() % ids.length] : null;
  }

  // ---------- weapon attachments: you unlock them by getting knockouts with that weapon ----------
  const ATT = [
    { id: 'mag', name: 'Extended mag', need: 10, tip: '30% more shots before you reload' },
    { id: 'scope', name: 'Scope', need: 25, tip: 'More zoom and a tighter aim when you aim' },
    { id: 'sil', name: 'Silencer', need: 50, tip: 'Quiet shots and a steadier spread' }
  ];
  const defs = {};
  function fits(id, a) {
    const d = TR.WEAPONS[id];
    if (!d || d.melee || d.throw || d.slot === 'grenade' || d.slot === 'melee' || d.slot === 'util') return false;
    if (a === 'mag') return d.mag >= 2;
    if (a === 'sil') return !d.proj && !d.flame && !d.tracer && !d.blast;
    return true;
  }

  // ---------- the map maker: a grid of 16 x 10 squares of 3 metres. The first and the last column are the two bases. ----------
  const MW = 16, MH = 10, CELL = 3, MHX = MW * CELL / 2, MHZ = MH * CELL / 2;
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const THEMES = [{ name: 'Sunny yard', from: 'crateyard' }, { name: 'Neon night', from: 'neonruins' }, { name: 'Snow', from: 'frostoutpost', only: 'xmas' }];
  // what a square can hold: 0 nothing, 1 wall, 2 crate, 3 platform, 4-7 a ramp going up to the east, south, west, north
  const TOOLS = [{ v: 1, name: 'WALL', tip: 'Tall: nobody gets over it' }, { v: 2, name: 'CRATE', tip: 'Low cover you can jump on' }, { v: 3, name: 'PLATFORM', tip: 'High ground: reach it with a ramp' }, { v: 4, name: 'RAMP', tip: 'Stairs up. Click it again to turn it' }, { v: 0, name: 'ERASE', tip: 'Clear a square' }];
  const MK_MODES = [['1v1', '1v1'], ['2v2', '2v2'], ['3v3', '3v3'], ['4v4', '4v4'], ['5v5', '5v5'], ['tdm', 'Team Deathmatch']];
  const ARROW = ['\u25B6', '\u25BC', '\u25C0', '\u25B2'];
  const blank = () => new Array(MW * MH).fill(0);
  function starter() {
    const g = blank(), put = (c, r, v) => { g[r * MW + c] = v; g[(MH - 1 - r) * MW + (MW - 1 - c)] = v >= 4 ? 4 + ((v - 4 + 2) % 4) : v; };
    put(7, 2, 1); put(7, 3, 1); put(7, 4, 3); put(6, 4, 4); put(4, 1, 2); put(4, 6, 2); put(3, 4, 1); put(5, 8, 2); put(2, 8, 1);
    return g;
  }
  function encode(m) {
    let s = 'M' + (m.t | 0);
    const e = [];
    for (let r = 0; r < MH; r++) for (let c = 1; c < MW - 1; c++) e.push(m.g[r * MW + c] & 7);
    for (let i = 0; i < e.length; i += 2) s += B64[e[i] * 8 + (e[i + 1] || 0)];
    return s;
  }
  function decode(code) {
    code = String(code || '').trim();
    const n = (MW - 2) * MH / 2;
    if (code.length !== n + 2 || code[0] !== 'M' || !THEMES[+code[1]] || !/^[0-9]$/.test(code[1])) return null;
    const g = blank();
    let k = 0;
    for (let i = 0; i < n; i++) {
      const v = B64.indexOf(code[i + 2]);
      if (v < 0) return null;
      for (const x of [v >> 3, v & 7]) { const r = (k / (MW - 2)) | 0, c = 1 + (k % (MW - 2)); g[r * MW + c] = x; k++; }
    }
    return { t: +code[1], g };
  }
  // is there open ground all the way from the blue side to the red side?
  function connected(g) {
    const seen = new Uint8Array(MW * MH), q = [];
    for (let r = 0; r < MH; r++) { seen[r * MW] = 1; q.push(r * MW); }
    while (q.length) {
      const i = q.pop(), r = (i / MW) | 0, c = i % MW;
      if (c === MW - 1) return true;
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const rr = r + dr, cc = c + dc, j = rr * MW + cc;
        if (rr < 0 || rr >= MH || cc < 0 || cc >= MW || seen[j] || g[j]) continue;
        seen[j] = 1; q.push(j);
      }
    }
    return false;
  }
  let mk = null;   // the map on the drawing table

  const Extra = TR.Extra = {
    TIERS, ATT,

    // ---- the copy bot: it has your weapons and your look, does what you do, and gets sharper every time you beat it ----
    copyLv() { const v = S().copyLv; return typeof v === 'number' && v >= 0 && v <= 1 ? v : 0.4; },
    copyDiff() {
      const k = this.copyLv(), D = TR.DIFFS, a = k < 0.5 ? D.l1 : D.l2, b = k < 0.5 ? D.l2 : D.l3, u = k < 0.5 ? k * 2 : (k - 0.5) * 2, o = { name: 'Copy', tip: '' };
      for (const f of ['react', 'aim', 'turn', 'dmg', 'speed', 'pause', 'see', 'nade', 'dodge']) o[f] = a[f] + (b[f] - a[f]) * u;
      return o;
    },
    copyPct() { return Math.round(40 + this.copyLv() * 60); },
    copyName() { return 'Copy ' + (TR.Net.nick(S().name) || 'You'); },
    // a round is over: your copy learns from it
    copyRound(won) {
      S().copyLv = Math.max(0, Math.min(1, this.copyLv() + (won ? 0.07 : -0.05))); TR.save.store();
      const d = this.copyDiff();
      for (const c of TR.G.chars) if (c.copy && c.bot) { c.bot.diff = d; c.dmgMul = d.dmg; }
      return 'Your copy ' + (won ? 'learned from that' : 'takes it easier now') + ': skill ' + this.copyPct() + '%';
    },
    matchStart() { this.q = []; this.mem = {}; },
    // what you do, your copy does a moment later: jump, swap between your two guns, dance
    step(dt) {
      const G = TR.G, p = G.player;
      if (!G.mode || !G.mode.copy || !p) return;
      const q = this.q || (this.q = []), m = this.mem || (this.mem = {});
      if (p.alive) {
        const up = p.vy > 6 && !p.onGround, em = p.emote ? p.emote.id : '';
        if (up && !m.up) q.push([G.time + 0.3, 'jump']);
        if (p.cur !== m.cur && p.cur < 2) q.push([G.time + 0.45, 'swap', p.cur]);
        if (em && em !== m.em) q.push([G.time + 0.5, 'emote', em]);
        m.up = up; m.cur = p.cur; m.em = em;
      }
      for (const c of G.chars) {
        if (!c.copy) continue;
        if (c.emote && (!c.alive || (c.emote.t || 0) > 2.6 || (c.bot && c.bot.target))) c.emote = null;
        if (!c.alive) continue;
        while (q.length && q[0][0] <= G.time) {
          const e = q.shift();
          if (e[1] === 'jump') { if (c.onGround) c.vy = 7.4; }
          else if (e[1] === 'swap') { if (c.swapT <= 0 || c.swapT === undefined) TR.Combat.swap(c, e[2]); }
          else if (e[1] === 'emote' && TR.EMOTES[e[2]] && !(c.bot && c.bot.target)) c.emote = { id: e[2], t: 0 };
        }
      }
      if (q.length > 40) q.length = 0;
    },

    // ---- the map maker ----
    MW, MH,
    myMap() { return decode(S().mymap) || { t: 0, g: starter() }; },
    mapCode() { return encode(this.myMap()); },
    mapDef() {
      const m = this.myMap(), th = THEMES[m.t] || THEMES[0], src = (TR.MAPS_ALL || TR.MAPS).find((x) => x.id === th.from) || TR.MAPS[0], g = m.g, zs = [-12, -8, -4, 0, 4, 8, 12];
      const mix = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
      return {
        id: 'custom', name: 'My Map', desc: 'A map built in the map maker.', hx: MHX, hz: MHZ, seed: 11, custom: true,
        bases: [{ x: -MHX + 3, z: 0 }, { x: MHX - 3, z: 0 }],
        spawns: [zs.map((z) => ({ x: -MHX + 1.5, z })), zs.map((z) => ({ x: MHX - 1.5, z: -z }))],
        pads: [], pal: src.pal, env: src.env,
        build(b) {
          const wall = mix(src.pal.wall, 0.9), trim = mix(src.pal.wall, 0.55), wood = [0.72, 0.55, 0.35], steel = [0.5, 0.54, 0.6], line = [0.96, 0.84, 0.25];
          for (let r = 0; r < MH; r++) for (let c = 0; c < MW; c++) {
            const v = g[r * MW + c], x = -MHX + CELL * (c + 0.5), z = -MHZ + CELL * (r + 0.5);
            if (v === 1) { b.box(x, z, CELL, CELL, 3.4, wall); b.box(x, z, CELL + 0.06, CELL + 0.06, 0.25, trim, { y: 3.2, solid: false, flat: true }); }
            else if (v === 2) { b.box(x, z, 2, 2, 1.1, wood); b.box(x, z, 2.08, 2.08, 0.14, mix(wood, 0.6), { y: 0.48, solid: false, flat: true }); }
            else if (v === 3) { b.box(x, z, CELL, CELL, 2.2, steel); b.box(x, z, CELL + 0.04, CELL + 0.04, 0.1, line, { y: 2.13, solid: false, flat: true }); }
            else if (v >= 4) {
              // a ramp is four steps, up towards the side the arrow points at
              const d = v - 4, ux = d === 0 ? 1 : d === 2 ? -1 : 0, uz = d === 1 ? 1 : d === 3 ? -1 : 0;
              for (let i = 0; i < 4; i++) {
                const o = -1.125 + 0.75 * i;
                b.box(x + ux * o, z + uz * o, ux ? 0.75 : CELL, uz ? 0.75 : CELL, 0.55 * (i + 1), steel, { flat: true });
              }
              b.box(x + ux * 1.125, z + uz * 1.125, ux ? 0.79 : CELL + 0.04, uz ? 0.79 : CELL + 0.04, 0.08, line, { y: 2.14, solid: false, flat: true });
            }
          }
        }
      };
    },
    // open the drawing table. cb.play(modeId) starts a match on the map.
    mkOpen(cb) {
      const $ = (id) => document.getElementById(id), msg = (t, bad) => { $('mkMsg').textContent = t; $('mkMsg').style.color = bad ? '#ff8a7a' : ''; };
      mk = this.myMap();
      let tool = 1, mode = MK_MODES.some((x) => x[0] === S().mode) ? S().mode : '2v2', down = false, last = -1;
      const keep = () => { S().mymap = encode(mk); TR.save.store(); };
      const cellHtml = (i) => { const v = mk.g[i], c = i % MW; return '<i data-i="' + i + '" class="' + (c === 0 ? 'base b' : c === MW - 1 ? 'base r' : 'c' + Math.min(v, 4)) + '">' + (v >= 4 ? ARROW[v - 4] : '') + '</i>'; };
      const draw = () => {
        let h = '';
        for (let i = 0; i < MW * MH; i++) h += cellHtml(i);
        $('mkGrid').innerHTML = h;
        $('mkTools').innerHTML = TOOLS.map((t) => '<button class="' + (t.v === tool ? 'on' : '') + '" data-v="' + t.v + '"><b>' + t.name + '</b><small>' + t.tip + '</small></button>').join('');
        $('mkTheme').innerHTML = THEMES.map((t, i) => (t.only && i !== mk.t && !TR.Party.open(t.only) ? '' : '<button class="' + (i === mk.t ? 'on' : '') + '" data-v="' + i + '">' + t.name + '</button>')).join('');
        $('mkMode').innerHTML = MK_MODES.map((x) => '<button class="' + (x[0] === mode ? 'on' : '') + '" data-v="' + x[0] + '">' + x[1] + '</button>').join('');
      };
      const paint = (i, first) => {
        const c = i % MW;
        if (!(i >= 0) || c === 0 || c === MW - 1) { if (first) msg('The blue and the red base stay empty, so everyone has room to start.', true); return; }
        if (!first && i === last) return;
        const v = mk.g[i];
        mk.g[i] = tool === 4 ? (v >= 4 && first ? 4 + ((v - 3) % 4) : v >= 4 ? v : 4) : tool;
        last = i;
        const el = $('mkGrid').children[i], t = document.createElement('div');
        t.innerHTML = cellHtml(i); el.replaceWith(t.firstChild);
        keep(); msg('');
      };
      const at = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY); return el && el.parentNode === $('mkGrid') ? +el.dataset.i : -1; };
      const G = $('mkGrid');
      G.onpointerdown = (e) => { e.preventDefault(); down = true; last = -1; paint(at(e), true); };
      G.onpointermove = (e) => { if (down) paint(at(e), false); };
      window.addEventListener('pointerup', () => { down = false; });
      const pick = (id, fn) => { $(id).onclick = (e) => { const b = e.target.closest('button'); if (!b) return; A.init(); A.play('ui'); fn(b.dataset.v); draw(); }; };
      pick('mkTools', (v) => { tool = +v; });
      pick('mkTheme', (v) => { mk.t = +v; keep(); });
      pick('mkMode', (v) => { mode = v; });
      $('mkClear').onclick = () => { A.init(); A.play('ui'); mk.g = blank(); keep(); draw(); msg('Cleared. Start drawing.'); };
      $('mkCopy').onclick = () => {
        const code = encode(mk), done = () => msg('Code copied. Send it to a friend: they open the map maker, paste it in the box and press LOAD CODE.');
        A.init(); A.play('buy'); $('mkCode').value = code; $('mkCode').select();
        try { navigator.clipboard.writeText(code).then(done, () => msg('This is your code. Copy it from the box and send it to a friend.')); } catch (e) { msg('This is your code. Copy it from the box and send it to a friend.'); }
      };
      $('mkLoad').onclick = () => {
        const m = decode($('mkCode').value);
        A.init();
        if (!m) { A.play('empty'); msg('That is not a map code. A map code starts with M and has ' + ((MW - 2) * MH / 2 + 2) + ' letters and numbers.', true); return; }
        A.play('buy'); mk = m; keep(); draw(); msg('Map loaded. Press PLAY THIS MAP, or change it first.');
      };
      $('mkPlay').onclick = () => {
        A.init();
        if (!connected(mk.g)) { A.play('empty'); msg('Leave an open path on the ground from the blue side to the red side.', true); return; }
        keep(); cb.play(mode);
      };
      $('mkCode').value = ''; draw();
      msg('Pick a tool, then click or drag on the squares. Blue starts on the left, red on the right.');
    },
    // ---- clans ----
    clan() { return TR.Clan ? TR.Clan.tag() : ''; },   // (the tag of the clan you made or were added to: see clan.js)
    tagged(name) { const c = this.clan(); return c ? '[' + c + '] ' + name : name; },
    // some bots belong to a clan too (always the same one)
    botTag(name) { let h = 0; for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const T = ['ACE', 'NOVA', 'ZAP', 'OWL', 'FOX']; return h % 3 === 0 ? '[' + T[h % T.length] + '] ' + name : name; },

    // ---- ranked ----
    rp: rpOf, tier: () => tierOf(rpOf()),
    rankName(rp) { return TIERS[tierOf(rp === undefined ? rpOf() : rp)][0]; },
    rankBadge(rp) { const t = TIERS[tierOf(rp === undefined ? rpOf() : rp)]; return '<i class="rkb" style="background:' + t[2] + '">' + t[0].toUpperCase() + '</i>'; },
    rankDiff() { const t = tierOf(rpOf()); return t < 1 ? 'l1' : t < 3 ? 'l2' : 'l3'; },   // the rivals get better as you climb
    rivalRp() { return Math.max(0, rpOf() + Math.round((Math.random() - 0.4) * 120)); },
    // a ranked match is over: move up or down the ladder. Returns the line for the result screen.
    rankedEnd(won) {
      const G = TR.G, s = S(), was = rpOf(), t0 = tierOf(was), me = G.player.team, lead = Math.abs(G.wins[me] - G.wins[1 - me]);
      const d = won ? 20 + lead * 2 : -Math.min(was, 12 + lead);
      s.rp = was + d; s.rpBest = Math.max(s.rpBest || 0, s.rp); TR.save.store();
      const t1 = tierOf(s.rp), nx = TIERS[t1 + 1];
      return '<div class="rkline">RANKED &nbsp;' + this.rankBadge(s.rp) + ' <b>' + s.rp + ' RP</b> <em class="' + (d >= 0 ? 'up' : 'dn') + '">' + (d >= 0 ? '+' : '') + d + '</em>'
        + (t1 > t0 ? ' &nbsp;<b style="color:var(--gold)">PROMOTED TO ' + TIERS[t1][0].toUpperCase() + '!</b>' : t1 < t0 ? ' &nbsp;back down to ' + TIERS[t1][0] : nx ? ' &nbsp;<small>' + (nx[1] - s.rp) + ' RP to ' + nx[0] + '</small>' : ' &nbsp;<small>top of the ladder</small>') + '</div>';
    },
    rankCard() { const rp = rpOf(), nx = TIERS[tierOf(rp) + 1]; return '<div class="mis"><div class="mhead">RANKED 1V1</div><div class="mi"><span>' + this.rankBadge(rp) + ' ' + rp + ' RP</span><b>' + (nx ? (nx[1] - rp) + ' to ' + nx[0] : 'Top rank') + '</b></div></div>'; },

    // ---- the weekly challenge ----
    weekHtml() {
      const w = week(), g = goal(), pz = prize(), d = daysLeft();
      return '<div class="mis"><div class="mhead">WEEKLY CHALLENGE &middot; ' + d + (d === 1 ? ' day left' : ' days left') + '</div><div class="mi' + (w.done ? ' done' : '') + '"><span>' + (w.done ? '&#10003; ' : '') + g.text + '</span><b>'
        + (w.done ? 'DONE' : Math.floor(w.p).toLocaleString('en-US') + ' / ' + g.n.toLocaleString('en-US')) + '</b><em>' + (w.done ? 'prize won' : pz ? 'Legendary skin' : '+' + cash(25000)) + '</em>'
        + '<div class="mbar"><i style="width:' + Math.round(100 * Math.min(1, w.p / g.n)) + '%"></i></div></div></div>';
    },
    bump(id, amt) {
      const w = week(), g = goal(), G = TR.G;
      if (w.done || g.id !== id) return;
      w.p = Math.min(g.n, w.p + amt);
      if (w.p < g.n) return;
      w.done = true;
      const s = S(), pz = prize(); let got;
      if (pz) { const k = TR.SKINS[pz]; s.owned = s.owned || {}; s.owned['s_' + pz] = true; (s.wskins = s.wskins || {})[k.wep] = pz; got = 'Legendary skin: ' + k.name; }
      else { s.money = (s.money || 0) + 25000; if (G) G.earned = (G.earned || 0) + 25000; got = cash(25000); }
      TR.save.store(); A.play('win');
      if (G && G.ui) G.ui.toast('WEEKLY CHALLENGE DONE', g.text + '.  You won: ' + got, 5);
    },

    weekFinish() { const w = week(), g = goal(); if (w.done) return false; this.bump(g.id, g.n); return true; },   // (the owner's admin panel)

    // ---- what the game tells us ----
    kill(att, v, head, wid) {
      const G = TR.G;
      if (!live() || att !== G.player || att === v || v.dummy) return;
      this.bump('ko', 1); if (head) this.bump('head', 1);
      if (!wid || !TR.WEAPONS[wid] || v.zombie) return;
      const s = S(), k = s.wko = s.wko || {}, n = k[wid] = (k[wid] || 0) + 1;   // (every weapon counts its knockouts: attachments and mastery both read this)
      TR.Plus.masteryAt(wid, n);
      for (const a of ATT) if (n === a.need && fits(wid, a.id)) { A.play('level'); if (G.ui) G.ui.notice('ATTACHMENT UNLOCKED', a.name + ' for the ' + TR.WEAPONS[wid].kind + ': ' + a.tip.toLowerCase() + '. It is on from your next match'); }
    },
    damage(amt) { if (live() && amt > 0) this.bump('dmg', amt); },
    matchEnd(won) { if (won) this.bump('win', 1); },

    // ---- attachments ----
    fits,
    kos(id) { return (S().wko && S().wko[id]) || 0; },
    has(id, a) { const d = ATT.find((x) => x.id === a); return !!d && fits(id, a) && this.kos(id) >= d.need; },
    isOn(id, a) { return this.has(id, a) && !(S().attOff && S().attOff[id + ':' + a]); },
    toggle(id, a) { const s = S(), o = s.attOff = s.attOff || {}, k = id + ':' + a; if (o[k]) delete o[k]; else o[k] = true; TR.save.store(); },
    // what goes into your loadout: for each gun, the letters of the attachments that are on (m, s, q)
    attFor(guns) { const o = {}; for (const id of guns) { let f = ''; if (this.isOn(id, 'mag')) f += 'm'; if (this.isOn(id, 'scope')) f += 's'; if (this.isOn(id, 'sil')) f += 'q'; if (f) o[id] = f; } return o; },
    // the weapon's numbers with its attachments on
    def(id, flags) {
      const base = TR.WEAPONS[id];
      flags = typeof flags === 'string' ? flags.replace(/[^msq]/g, '') : '';
      if (!flags || !base) return base;
      const key = id + ':' + flags;
      if (defs[key]) return defs[key];
      const d = Object.create(base);
      if (flags.indexOf('m') >= 0 && fits(id, 'mag')) d.mag = Math.ceil(base.mag * 1.3);
      if (flags.indexOf('s') >= 0 && fits(id, 'scope')) { d.zoom = +(base.zoom * (base.scope ? 1.2 : 1.35)).toFixed(2); d.adsMul = base.adsMul * 0.7; }
      if (flags.indexOf('q') >= 0 && fits(id, 'sil')) { d.sil = true; d.spread = base.spread * 0.85; }
      return (defs[key] = d);
    }
  };
})();
