// Trigger Rivals - match rules, knockout rounds, lobby, HUD and the main loop
(function () {
  'use strict';
  const TR = window.TR, M = TR.M, R = TR.R, World = TR.World, FX = TR.FX, A = TR.audio, I = TR.input, Combat = TR.Combat, Bots = TR.Bots, Net = TR.Net;
  const $ = (id) => document.getElementById(id);
  const S = () => TR.save.data;

  const MODES = [
    { id: '1v1', n: [1, 1], tip: 'Duel' }, { id: '2v2', n: [2, 2], tip: 'Duos' }, { id: '3v3', n: [3, 3], tip: 'Squads' },
    { id: '4v4', n: [4, 4], tip: 'Big squads' }, { id: '5v5', n: [5, 5], tip: 'Full teams' }, { id: '1v7', n: [1, 7], tip: 'You vs seven' }
  ];
  // Special modes with their own rules. n = [your side, the other side].
  const SPECIAL = [
    { id: 'ffa', name: 'FFA', n: [1, 11], tip: 'Huge maps with vehicles', rule: 'ffa' },
    { id: 'gun', name: 'Gun Game', n: [1, 7], tip: 'New gun every knockout', rule: 'gun' },
    { id: 'waves', name: 'Zombies', n: [3, 0], tip: 'Survive the waves', rule: 'waves' },
    { id: 'koth', name: 'King of the Hill', n: [1, 7], tip: 'Hold the middle to score', rule: 'koth' },
    { id: 'tdm', name: 'Team Deathmatch', n: [5, 5], tip: 'First team to 30 knockouts', rule: 'tdm' },
    { id: 'zones', name: 'Capture the Zones', n: [4, 4], tip: 'Hold A, B and C to score', rule: 'zones' },
    { id: 'infect', name: 'Infection', n: [1, 7], tip: 'Do not get tagged', rule: 'infect' },
    { id: 'ranked', name: 'Ranked 1v1', n: [1, 1], tip: 'Climb from Bronze to Champion', ranked: true },
    { id: 'copy', name: 'Copy Bot', n: [1, 1], tip: 'A bot that copies you', copy: true },
    { id: 'br', name: 'Battle Royale', n: [1, 11], tip: 'Last one standing wins', rule: 'br' },
    { id: 'boss', name: 'Boss Fight', n: [4, 0], tip: 'Beat the giant robot', rule: 'boss' },
    { id: 'hide', name: 'Hide and Seek', n: [4, 2], tip: 'Hide as a crate', rule: 'hide' },
    { id: 'moon', name: 'Moon Snipers', n: [4, 4], tip: 'Low gravity, snipers only', rule: 'tdm', moon: true },
    { id: 'subs', name: 'Sub Battle', n: [15, 15], tip: '15 v 15 submarine crews', rule: 'subs' },
    { id: 'all', name: 'All In One', n: [4, 4], tip: 'Every game mode in one run', all: true }
  ];
  const ONLINE_MODES = MODES.concat(SPECIAL[0]), ROOM_MAX = 10;   // what a room of friends can play (Free-for-all has the vehicles)
  const ALL_MODES = MODES.concat(SPECIAL), modeName = (m) => (m.rule === 'ffa' ? 'Free-for-all' : m.name || m.id);
  const FFA_GOAL = 15, FFA_TIME = 300, BIG_TIME = 480;   // (a match on a very big map gets more time)
  // Gun Game: every knockout moves you to the next weapon. A knockout with the last one wins.
  const LADDER = ['rifle', 'smg', 'shotgun', 'burst', 'dmr', 'lmg', 'sniper', 'revolver', 'pistol', 'launcher', 'crossbow', 'katana', 'fists'];
  const BOT_NAMES = ['Pixel', 'Noodle', 'Zap', 'Biscuit', 'Turbo', 'Mango', 'Rocket', 'Waffle', 'Ziggy', 'Comet', 'Pickle', 'Bolt', 'Sprout', 'Echo', 'Nacho', 'Blip', 'Fizz', 'Tango'];
  const WIN_ROUNDS = 5, ROUND_TIME = 100, PVP_WINS = 3; // a match goes to the first team to win 5 rounds
  const LANES = [0, 0.6, -0.6, 0.3, -0.3, 0.8, -0.8];

  const G = TR.G = {
    inMatch: false, paused: false, phase: '', phaseT: 0, round: 1, wins: [0, 0], roundT: 0, time: 0, matchOver: false,
    chars: [], player: null, teamKills: [0, 0], teamDmg: [0, 0], mode: MODES[2], roster: null,
    cam: { x: 0, y: 16, z: 30, yaw: 0, pitch: -0.5, fov: TR.BASE_FOV },
    hurtT: 0, hurtYaw: 0, hitT: 0, hitHead: false, flashT: 0, toastT: 0, adsK: 0, helpT: 0, orbit: 0, lastCount: 0,
    shake: 0,
    // how the view and the weapon in your hands move with your body
    feel: { yaw: 0, pitch: 0, sx: 0, sy: 0, tilt: 0, air: 0, land: 0, dip: 0, bob: 0, ground: true, vy: 0, step: 0, run: 0 }
  };

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const nameHtml = (c) => '<span class="' + (c.team === 0 ? 'cb' : 'cr') + '">' + crown(c) + esc(c.name) + '</span>';
  function setText(el, v) { if (el._v !== v) { el._v = v; el.textContent = v; } }
  function show(id, on) { $(id).classList.toggle('hidden', !on); }

  // ---------- knockout rounds ----------
  // Knockouts last until the round ends: nobody comes back mid-round. A round goes to the team that knocks out every rival.
  function aliveCount(team) { let n = 0; for (const c of G.chars) if (c.team === team && c.alive) n++; return n; }
  function teamSize(team) { let n = 0; for (const c of G.chars) if (c.team === team) n++; return n; }
  function checkKnockouts() {
    const a0 = aliveCount(0), a1 = aliveCount(1);
    if (a0 > 0 && a1 > 0) return;
    if (a1 === 0 && a0 === 0) endRound(G.teamDmg[0] >= G.teamDmg[1] ? 0 : 1, 'both');
    else endRound(a1 === 0 ? 0 : 1, 'out');
  }
  // Why the round ended, told from your side.
  function reasonText(winner, code) {
    if (code === 'both') return 'Both teams are out: most damage dealt';
    if (code === 'dmg') return 'Time up: most damage dealt';
    if (code === 'alive') return 'Time up: more of the team still standing';
    if (winner === G.player.team) return teamSize(1 - winner) === 1 ? 'Your rival is knocked out' : 'Every rival is knocked out';
    return teamSize(G.player.team) === 1 ? 'You were knocked out' : 'Your whole team is knocked out';
  }


  // ---------- special modes: Free-for-all, Gun Game and Zombie waves ----------
  function spotOk(x, z) { return (!World.water || World.floor(x, z) === 0) && !TR.Nav.blockedAt(x, z) && !World.overlap(x, 0.05, z, 0.6, 1.3) && TR.Nav.path(x, z, World.spawns[0][0].x, World.spawns[0][0].z).length > 0; }
  // open places all over the map where somebody can come back in
  function findSpots() {
    if (World.big) {
      // a very big map: open places all over it, well apart from each other
      const far = [];
      for (let i = 0; i < 900 && far.length < 70; i++) {
        const x = (Math.random() * 2 - 1) * (World.hx - 8), z = (Math.random() * 2 - 1) * (World.hz - 8);
        if ((World.water && World.floor(x, z) < 0) || TR.Nav.blockedAt(x, z) || World.overlap(x, 0.05, z, 1.2, 1.6) || far.some((q) => Math.hypot(q.x - x, q.z - z) < 22)) continue;
        far.push({ x, z });
      }
      G.spots = far; return;
    }
    const out = World.spawns[0].concat(World.spawns[1]);
    for (let i = 0; i < 90 && out.length < 34; i++) {
      const x = (Math.random() * 2 - 1) * (World.hx - 3), z = (Math.random() * 2 - 1) * (World.hz - 3);
      if (spotOk(x, z)) out.push({ x, z });
    }
    G.spots = out;
  }
  // the spot furthest from everybody this character has to worry about (minDist: any spot at least that far will do)
  function farSpot(c, minDist) {
    let best = G.spots[0], bs = -1; const ok = [];
    for (const s of G.spots) {
      let d = 1e9;
      for (const e of G.chars) if (e !== c && e.alive && TR.foe(c, e)) d = Math.min(d, Math.hypot(e.x - s.x, e.z - s.z));
      if (d > bs) { bs = d; best = s; }
      if (minDist && d >= minDist && d < 1e8) ok.push(s);
    }
    if (World.big) {
      // on a very big map nobody comes back miles from the action: 30 to 110 m from the nearest rival
      const near = G.spots.filter((s) => { let d = 1e9; for (const e of G.chars) if (e !== c && e.alive) d = Math.min(d, Math.hypot(e.x - s.x, e.z - s.z)); return d > 30 && d < 110; });
      if (near.length) return TR.pick(near);
    }
    return ok.length ? TR.pick(ok) : best;
  }
  const byScore = (a, b) => (G.rule === 'br' ? (b.alive ? 1 : 0) - (a.alive ? 1 : 0) || (b.outT || 0) - (a.outT || 0) : G.rule === 'gun' ? (b.rung || 0) - (a.rung || 0) : G.rule === 'koth' ? (b.hill || 0) - (a.hill || 0) : 0) || b.kills - a.kills || a.deaths - b.deaths;
  const ranked = () => G.chars.filter((c) => !c.zombie).sort(byScore);
  const place = (n) => n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
  // Moon Snipers: everybody carries the same two rifles
  const MOON_G = 7;
  function moonGuns(c) { c.loadout = Object.assign({}, c.loadout, { guns: ['sniper', 'scout', (c.loadout.guns && MELEES.includes(c.loadout.guns[2]) && c.loadout.guns[2]) || 'fists'], att: {} }); c.equip(); c.cur = 0; }
  function giveGun(c) {
    const id = LADDER[Math.min(c.rung, LADDER.length - 1)];
    c.loadout = { guns: [id], perk: c.loadout.perk }; c.equip(); c.cur = 0; c.swapT = 0.3;
    if (c === G.player && c.rung > 0) { A.play('buy'); notice('GUN ' + (c.rung + 1) + ' / ' + LADDER.length, TR.WEAPONS[id].name + (c.rung === LADDER.length - 1 ? ': one more knockout wins!' : '')); }
  }
  // Free-for-all and Gun Game end here: somebody reached the goal, or the time ran out.
  function finish(w, why) {
    if (G.phase !== 'live') return;
    if (Net.live && Net.isHost) Net.ev(['fin', w.id, why || '']);
    G.phase = 'roundEnd'; G.phaseT = 4; G.matchOver = true;
    const me = w === G.player, pos = ranked().indexOf(G.player) + 1, pay = me ? 5000 : pos <= 3 ? 2000 : 1000;
    S().money = (S().money || 0) + pay; G.earned += pay; TR.save.store();
    G.result = { won: me, mvp: -1, title: me ? 'VICTORY' : place(pos) + ' PLACE', score: '<b>' + esc(w.name) + '</b> ' + (me && w.name === 'You' ? 'win ' : 'wins ') + modeName(G.mode) + (why ? ' <small>(' + why + ')</small>' : '') };
    toast(me ? 'YOU WIN' : w.name + ' WINS', (me ? '' : 'You came ' + place(pos) + '.  ') + '+' + cash(pay), 4);
    A.play(me ? 'win' : 'lose');
  }

  // ---------- the winners' podium ----------
  // When a match is over the three best players stand on a podium high above the map and show off for a few seconds.
  const POD_Y = 90, POD_H = [1.5, 1.0, 0.65], POD_X = [0, 1.9, -1.9], POD_COL = [[1, 0.8, 0.2], [0.78, 0.8, 0.86], [0.82, 0.5, 0.25]], POD_TIME = 7, POD_EMO = ['cheer', 'wave', 'dance'];
  function startPodium() {
    const wt = G.wins[0] > G.wins[1] ? 0 : 1, p = G.player;
    if (G.rule === 'boss' && wt === 1) return false;   // (the robot does not take a bow)
    TR.Modes.podium();
    const list = (G.ffa ? ranked() : G.rule === 'waves' ? G.chars.filter((c) => c.team === 0 && !c.zombie).sort(byScore) : G.chars.filter((c) => c.team === wt).sort((a, b) => b.kills - a.kills || b.dmgDealt - a.dmgDealt)).slice(0, 3);
    if (!list.length) return false;
    list.forEach((c, i) => {
      if (c.veh) TR.Veh.leave(c, c.veh);
      c.alive = true; c.x = POD_X[i]; c.y = POD_Y + POD_H[i]; c.z = 0; c.vx = c.vy = c.vz = 0; c.yaw = 0; c.pitch = 0; c.onGround = true; c.slideK = 0; c.ads = false; c.walkAmt = 0; c.protectT = 0; c.dmg2T = 0; c.shieldT = 0;
      c.emote = { id: c === p && i === 0 && TR.EMOTES[S().emote] ? S().emote : POD_EMO[i], t: 0 };
    });
    G.podium = { t: 0, list };
    const medal = ['\u{1F947}', '\u{1F948}', '\u{1F949}'];
    $('podNames').innerHTML = list.map((c, i) => '<span class="' + (c === p ? 'me' : '') + '">' + medal[i] + ' ' + esc(c.name) + '</span>').join('');
    $('podSkip').textContent = I.touch ? 'tap to skip' : 'Enter to skip';
    $('hud').classList.add('podium'); show('podBar', true); show('dead', false); show('specBar', false);
    $('toast').style.opacity = 0; G.toastT = 0;
    A.play('level');
    return true;
  }
  function podiumStep(dt) {
    const P = G.podium; P.t += dt;
    for (const c of P.list) { if (!c.emote) continue; c.emote.t += dt; if (c.emote.t >= TR.EMOTES[c.emote.id].dur) c.emote.t = 0; }
    if (P.t > 1 && (I.just.Enter || I.just.NumpadEnter || I.just.Space || I.justL)) G.phaseT = 0;
  }
  function endPodium() {
    if (G.podium) for (const c of G.podium.list) c.emote = null;
    G.podium = null; G.podiumDone = false; G.potmDone = false; $('hud').classList.remove('podium'); show('podBar', false);
  }
  function drawPodium() {
    const P = G.podium, t = P.t;
    M.trs(m1, 0, POD_Y - 0.2, 0.4, 0, 0, 11, 0.4, 6); R.box(m1, 0.13, 0.17, 0.32, 0);
    M.trs(m1, 0, POD_Y + 3.3, 3.3, 0, 0, 11, 7.4, 0.3); R.box(m1, 0.1, 0.13, 0.26, 0);
    M.trs(m1, 0, POD_Y + 5.2, 3.1, 0, 0, 11, 0.35, 0.1); R.box(m1, 1, 0.8, 0.2, 0.6);
    for (let i = 0; i < 3; i++) {
      const h = POD_H[i], c = POD_COL[i];
      M.trs(m1, POD_X[i], POD_Y + h / 2, 0, 0, 0, 1.75, h, 1.75); R.box(m1, c[0], c[1], c[2], 0.3);
      M.trs(m1, POD_X[i], POD_Y + h - 0.32, -0.89, 0, 0, 0.5, 0.36, 0.04); R.box(m1, 0.08, 0.1, 0.18, 0);
    }
    // two spotlights and a shower of confetti
    for (let s = -1; s <= 1; s += 2) { M.trs(m1, s * 4.4, POD_Y + 3, 1.5, 0, 0, 0.5, 6.4, 0.5); R.glow(m1, 1, 0.9, 0.5, 0.1 + 0.05 * Math.sin(t * 3 + s)); }
    const cols = [[1, 0.3, 0.3], [0.3, 0.7, 1], [1, 0.85, 0.2], [0.4, 1, 0.5], [1, 0.5, 0.9]];
    for (let i = 0; i < 90; i++) {
      const c = cols[i % 5], sx = ((i * 73) % 100) / 100, sz = ((i * 37) % 100) / 100, ph = ((i * 59) % 100) / 100;
      const y = POD_Y + 6.2 - ((t * (0.9 + ph * 0.8) + ph * 6.4) % 6.4);
      M.trs(m1, (sx - 0.5) * 10 + Math.sin(t * 1.3 + i) * 0.3, y, (sz - 0.5) * 4.6 - 0.4, t * 3 + i, t * 2 + i * 2, 0.11, 0.11, 0.03); R.box(m1, c[0], c[1], c[2], 0.7);
    }
  }

  // ---------- power-ups ----------
  // Glowing boxes on the map. Walk over one to take it; it comes back after a while. (Matches against bots only.)
  const POWS = {
    heal: { name: 'HEALTH', tip: 'Back to full health', col: [0.3, 1, 0.45] },
    speed: { name: 'SPEED', tip: 'You run fast for 10 seconds', col: [0.3, 0.75, 1], time: 10 },
    dmg: { name: 'DOUBLE DAMAGE', tip: 'Your hits count twice for 12 seconds', col: [1, 0.3, 0.25], time: 12 },
    shield: { name: 'SHIELD', tip: 'Hits hurt much less for 12 seconds', col: [1, 0.85, 0.2], time: 12 }
  }, POW_BACK = 22;
  function placePows() {
    const spots = [], kinds = shuffle(Object.keys(POWS)), hx = World.hx, hz = World.hz, big = World.big;
    const far = (x, z, d) => !spots.some((q) => Math.hypot(q.x - x, q.z - z) < d);
    const home = (x, z) => World.spawns.some((s) => s.some((q) => Math.hypot(q.x - x, q.z - z) < 7));
    const add = (x, z, kind) => spots.push({ x, z, kind, t: 0 });
    if (big) {
      for (let i = 0; i < 900 && spots.length < 18; i++) {
        const x = (Math.random() * 2 - 1) * (hx - 10), z = (Math.random() * 2 - 1) * (hz - 10);
        if (TR.Nav.blockedAt(x, z) || World.overlap(x, 0.05, z, 1.2, 1.6) || !far(x, z, 34)) continue;
        add(x, z, kinds[spots.length % kinds.length]);
      }
    } else {
      // the same for both teams: one in the middle if there is room, the rest in pairs opposite each other
      if (spotOk(0, 0)) add(0, 0, 'dmg');
      const rest = (spots.length ? [] : ['dmg']).concat(kinds.filter((k) => k !== 'dmg'));
      for (let i = 0, n = 0; i < 90 && spots.length < 5; i++) {
        const x = (Math.random() * 2 - 1) * (hx - 3), z = (Math.random() * 2 - 1) * (hz - 3);
        if (Math.hypot(x, z) < 6 || home(x, z) || home(-x, -z) || !far(x, z, 7) || !far(-x, -z, 7) || !spotOk(x, z) || !spotOk(-x, -z)) continue;
        const kind = rest[n++ % rest.length];
        add(x, z, kind); add(-x, -z, kind);
      }
    }
    G.pows = spots;
  }
  function takePow(c, q) {
    const k = POWS[q.kind], me = c === G.player;
    if (q.kind === 'heal') { if (c.hp >= c.maxHp) return; c.hp = c.maxHp; }
    else if (q.kind === 'speed') c.hornT = Math.max(c.hornT || 0, k.time);
    else if (q.kind === 'dmg') c.dmg2T = G.time + k.time;
    else c.shieldT = G.time + k.time;
    q.t = POW_BACK; FX.beam(q.x, q.z, k.col, 0.5);
    if (me) { A.play('buy'); notice(k.name, k.tip); }
    else if (Math.hypot(c.x - G.player.x, c.z - G.player.z) < 30) A.play('ui', 0.5);
  }
  function powStep(dt) {
    for (const q of G.pows || []) {
      if (q.t > 0) { q.t -= dt; continue; }
      for (const c of G.chars) {
        if (!c.alive || c.veh || c.zombie || c.dummy || Math.abs(c.x - q.x) > 1.2 || Math.abs(c.z - q.z) > 1.2 || c.y > 2.2) continue;
        takePow(c, q); if (q.t > 0) break;
      }
    }
  }
  function drawPows() {
    const t = G.time;
    for (const q of G.pows) {
      const c = POWS[q.kind].col;
      M.trs(m1, q.x, 0.04, q.z, 0, 0, 1.7, 0.07, 1.7); R.box(m1, c[0] * 0.3, c[1] * 0.3, c[2] * 0.3, 0);
      if (q.t > 0) continue;
      const y = 1.05 + Math.sin(t * 2.4 + q.x) * 0.14, a = t * 1.6 + q.z;
      if (q.kind === 'heal') {
        M.trs(m1, q.x, y, q.z, a, 0, 0.74, 0.24, 0.24); R.box(m1, c[0], c[1], c[2], 0.9);
        M.trs(m1, q.x, y, q.z, a, 0, 0.24, 0.74, 0.24); R.box(m1, c[0], c[1], c[2], 0.9);
      } else if (q.kind === 'shield') {
        M.trs(m1, q.x, y, q.z, a, 0, 0.66, 0.74, 0.14); R.box(m1, c[0], c[1], c[2], 0.9);
        M.trs(m1, q.x, y + 0.05, q.z, a, 0, 0.36, 0.4, 0.2); R.box(m1, 1, 1, 0.9, 0.9);
      } else if (q.kind === 'speed') {
        for (let i = -1; i <= 1; i++) { M.trs(m1, q.x, y + i * 0.26, q.z, a, 0, 0.66 - Math.abs(i) * 0.2, 0.16, 0.2); R.box(m1, c[0], c[1], c[2], 0.9); }
      } else { M.trs(m1, q.x, y, q.z, a, a * 0.7, 0.5, 0.5, 0.5); R.box(m1, c[0], c[1], c[2], 0.9); }
      M.trs(m1, q.x, y, q.z, -a, 0.6, 0.95, 0.95, 0.95); R.glow(m1, c[0], c[1], c[2], 0.2);
      M.trs(m1, q.x, 3.6, q.z, 0, 0, 0.12, 6.4, 0.12); R.glow(m1, c[0], c[1], c[2], 0.22);   // a beam, so you can spot it from far away
    }
    // anybody carrying double damage or a shield glows in its colour
    for (const c of G.chars) {
      if (!c.alive || c.veh || (c === G.player && !c.emote)) continue;
      const d = c.dmg2T > t, s = c.shieldT > t;
      if (!d && !s) continue;
      M.trs(m1, c.x, c.y + 0.95, c.z, c.yaw, 0, 1, 2, 1); R.glow(m1, 1, d ? 0.3 : 0.85, d ? 0.25 : 0.2, 0.15 + 0.05 * Math.sin(t * 8));
    }
  }
  function powHud(p) {
    const t = G.time, a = [];
    if (p.alive && G.pows && G.pows.length) {
      if (p.dmg2T > t) a.push('2\u00D7 DAMAGE ' + Math.ceil(p.dmg2T - t) + 's');
      if (p.shieldT > t) a.push('SHIELD ' + Math.ceil(p.shieldT - t) + 's');
      if (p.hornT > 0 && !(p.wep && p.wep.id === 'horn')) a.push('SPEED ' + Math.ceil(p.hornT) + 's');
    }
    setText($('powBar'), a.join('  \u00B7  '));
  }

  // ---------- daily reward and lucky spin ----------
  // Come back every day: the reward grows for seven days in a row, and there is one free spin of the wheel a day.
  const DAY_PAY = [1000, 1500, 2000, 2500, 3000, 4000, 10000];   // day 7 also gives a free skin
  const SPIN = [{ m: 500, w: 22 }, { m: 2000, w: 14 }, { m: 1000, w: 20 }, { m: 5000, w: 6 }, { m: 750, w: 18 }, { skin: 1, w: 5 }, { m: 1500, w: 12 }, { m: 10000, w: 3 }];
  const today = () => TR.debug.day || Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  const daily = () => S().daily || (S().daily = { last: 0, streak: 0, spin: 0 });
  const dayNext = () => { const d = daily(); return d.last === today() - 1 ? d.streak + 1 : 1; };   // the streak number today's reward would have
  const dayReady = () => daily().last !== today() || daily().spin !== today();
  let spinRot = 0, spinBusy = false;
  function dayMsg(text, good) { const el = $('dayMsg'); el.textContent = text || ''; el.className = good ? 'good' : ''; }
  function renderDaily() {
    const d = daily(), t = today(), claimed = d.last === t, n = claimed ? d.streak : dayNext(), at = (n - 1) % 7;
    $('dayRow').innerHTML = DAY_PAY.map((m, i) => '<div class="day' + (i < at || (i === at && claimed) ? ' done' : i === at ? ' now' : '') + (i === 6 ? ' big' : '') + '"><small>DAY ' + (i + 1) + '</small><b>' + cash(m) + (i === 6 ? '<u>+ SKIN</u>' : '') + '</b><i>' + (i < at || (i === at && claimed) ? '\u2714' : i === at ? 'TODAY' : '') + '</i></div>').join('');
    $('dayClaim').disabled = claimed; $('dayClaim').textContent = claimed ? 'COME BACK TOMORROW' : 'CLAIM ' + cash(DAY_PAY[at]);
    $('dayStreak').textContent = claimed ? 'Day ' + n + ' in a row. Come back tomorrow to keep it going.' : n > 1 ? 'Day ' + n + ' in a row!' : 'Come back every day: the reward grows for seven days, and day 7 gives a free skin.';
    if (d.max > 1) $('dayStreak').textContent += '  Your longest streak: ' + d.max + ' days.';
    $('spinBtn').disabled = spinBusy || d.spin === t; $('spinBtn').textContent = d.spin === t && !spinBusy ? 'SPIN AGAIN TOMORROW' : 'SPIN';
    $('dayMoney').textContent = 'You have ' + cash(S().money || 0);
    $('hubDaily').classList.toggle('ready', dayReady());
  }
  function buildWheel() {
    const w = $('wheel'); if (w.firstChild) return;
    const cols = ['#3d8bff', '#ff5a4d', '#2fbf71', '#ffd23f', '#9b5de5', '#ff8fd8', '#22b8cf', '#ffa23f'];
    w.style.background = 'conic-gradient(' + SPIN.map((s, i) => cols[i] + ' ' + i * 45 + 'deg ' + (i + 1) * 45 + 'deg').join(',') + ')';
    SPIN.forEach((s, i) => { const el = document.createElement('span'); el.textContent = s.skin ? 'SKIN' : cash(s.m); el.style.transform = 'rotate(' + (i * 45 + 22.5) + 'deg) translateY(-92px)'; w.appendChild(el); });
  }
  function claimDay() {
    const d = daily(), t = today(); if (d.last === t) return;
    const n = dayNext(), pay = DAY_PAY[(n - 1) % 7];
    d.streak = n; d.last = t; d.max = Math.max(d.max || 0, n); S().money = (S().money || 0) + pay;
    const gift = (n - 1) % 7 === 6 ? skinGift() : '';   // the big prize on day 7
    TR.save.store();
    A.init(); A.play(gift ? 'level' : 'buy'); dayMsg('+' + cash(pay) + (gift ? ' and a free skin: ' + gift : '') + '  for day ' + n + ' in a row!', true); renderDaily();
  }
  // a random skin you do not own yet; rarer ones come up less often (null when you own them all)
  function rollSkin() {
    const left = Object.keys(TR.SKINS).filter((id) => !ownsSkin(id) && TR.Party.canGet(TR.SKINS[id])); if (!left.length) return null;
    const tiers = Object.keys(RARITY).filter((r) => left.some((id) => TR.SKINS[id].r === r));
    let roll = Math.random() * tiers.reduce((n, r) => n + RARITY[r].odds, 0), tier = tiers[tiers.length - 1];
    for (const r of tiers) { roll -= RARITY[r].odds; if (roll < 0) { tier = r; break; } }
    return { id: TR.pick(left.filter((x) => TR.SKINS[x].r === tier)), tier };
  }
  function spin() {
    const d = daily(), t = today(); if (spinBusy || d.spin === t) return;
    A.init();
    let roll = Math.random() * SPIN.reduce((n, s) => n + s.w, 0), i = SPIN.length - 1;
    for (let k = 0; k < SPIN.length; k++) { roll -= SPIN[k].w; if (roll < 0) { i = k; break; } }
    if (TR.debug.spin >= 0) i = TR.debug.spin;
    // the prize is yours straight away, so closing the game while the wheel turns loses nothing
    const s = SPIN[i]; let text;
    d.spin = t;
    if (s.skin) {
      const r = rollSkin();
      if (r) { const k = TR.SKINS[r.id]; S().owned = S().owned || {}; S().owned['s_' + r.id] = true; (S().wskins = S().wskins || {})[k.wep] = r.id; text = RARITY[r.tier].name.toUpperCase() + ' SKIN! ' + k.name + ' for the ' + TR.WEAPONS[k.wep].kind + '.'; }
      else { S().money = (S().money || 0) + 6000; text = 'You own every skin, so here is ' + cash(6000) + ' instead!'; }
    } else { S().money = (S().money || 0) + s.m; text = 'You won ' + cash(s.m) + '!'; }
    TR.save.store();
    spinBusy = true; dayMsg('Spinning...'); renderDaily();
    spinRot = Math.ceil(spinRot / 360) * 360 + 360 * 5 + (360 - (i * 45 + 22.5)) + (Math.random() * 28 - 14);
    $('wheel').style.transform = 'rotate(' + spinRot + 'deg)';
    for (let k = 0; k < 22; k++) setTimeout(() => A.play('ui', 0.5), 4000 * (1 - Math.pow(1 - k / 22, 2.2)));
    setTimeout(() => {
      spinBusy = false; A.play(s.skin || s.m >= 5000 ? 'level' : 'buy'); dayMsg(text, true); renderDaily();
      const p = G.player; if (p && G.inMatch && s.skin) p.loadout.skins = mySkins();
    }, TR.debug.spin >= 0 ? 60 : 4200);
  }
  function openDaily() {
    A.init(); A.play('ui');
    I.keys = {}; I.L = I.R = false;
    if (G.inMatch) { G.paused = true; show('pause', false); show('loadout', false); unlock(); }
    buildWheel(); dayMsg(''); renderDaily(); show('daily', true);
  }
  function closeDaily() { show('daily', false); if (G.inMatch) setPaused(false); }
  // the profile screen: your stats and titles
  function openProfile() {
    A.init(); A.play('ui');
    I.keys = {}; I.L = I.R = false;
    if (G.inMatch) { G.paused = true; show('pause', false); show('loadout', false); unlock(); }
    TR.More.render(); show('profile', true);
  }
  function closeProfile() { show('profile', false); TR.save.store(); if (G.inMatch) setPaused(false); }
  // --- zombie waves ---
  const ZOMBIES = {
    walker: { name: 'Zombie', gun: 'fists', hp: [70, 8], sp: [4.4, 0.12, 6.6], dmg: 0.45, col: [0.33, 0.68, 0.28] },
    runner: { name: 'Runner', gun: 'fists', hp: [45, 5], sp: [7.2, 0.1, 8.6], dmg: 0.35, col: [0.78, 0.82, 0.22] },
    spitter: { name: 'Spitter', gun: 'pistol', hp: [60, 6], sp: [4.0, 0, 4.0], dmg: 0.32, col: [0.62, 0.32, 0.85] },
    brute: { name: 'Brute', gun: 'hammer', hp: [450, 70], sp: [4.0, 0.05, 5.2], dmg: 0.5, col: [0.5, 0.12, 0.12] }
  };
  const team0Alive = () => G.chars.filter((c) => c.team === 0 && c.alive).length;
  const zombiesAlive = () => G.chars.filter((c) => c.zombie && c.alive).length;
  function startWave(n) {
    G.wave = n; G.waveBreak = 0; G.spawnT = 1.2;
    const q = [], total = Math.min(40, 5 + 3 * n);
    for (let i = 0; i < total; i++) { const r = Math.random(); q.push(n >= 4 && r < 0.15 ? 'spitter' : n >= 3 && r < 0.38 ? 'runner' : 'walker'); }
    if (n % 5 === 0) for (let i = 0; i < n / 5; i++) q.push('brute');
    G.waveQ = q;
    toast('WAVE ' + n, n % 5 === 0 ? 'A Brute is coming!' : q.length + ' zombies', 2.4); A.play('go');
  }
  function spawnZombie(kind) {
    const z = ZOMBIES[kind], n = G.wave, c = new TR.Char(G.nextId++, z.name, 1, false, { guns: [z.gun], perk: '' });
    c.zombie = kind; c.col = z.col; c.hpFixed = Math.round(z.hp[0] + z.hp[1] * n); c.dmgMul = z.dmg * (1 + n * 0.04);
    Bots.init(c, { react: 0.2, aim: 0.14, turn: 6, dmg: 1, speed: Math.min(z.sp[2], z.sp[0] + z.sp[1] * n), pause: 1.4, see: 60 }, 'attack', 0);
    G.chars.push(c);
    c.spawn(farSpot(c, 15)); c.protectT = 0.4;
    FX.beam(c.x, c.z, z.col, 0.5);
  }
  function waveStep(dt) {
    // knocked-out zombies are cleared away after a moment
    if (G.chars.some((c) => c.zombie && !c.alive && c.respawnT < TR.RESPAWN_TIME - 2.5)) G.chars = G.chars.filter((c) => !(c.zombie && !c.alive && c.respawnT < TR.RESPAWN_TIME - 2.5));
    if (!team0Alive()) {
      // everybody is down: the run is over
      G.phase = 'roundEnd'; G.phaseT = 4; G.matchOver = true;
      const cleared = G.wave - 1, best = Math.max(S().bestWave || 0, cleared), record = cleared > (S().bestWave || 0);
      S().bestWave = best; TR.save.store();
      G.result = { won: cleared >= 5, mvp: 0, title: 'WAVE ' + G.wave, score: 'You cleared <b>' + cleared + '</b> ' + (cleared === 1 ? 'wave' : 'waves') + '. ' + (record ? 'New record!' : 'Your best: ' + best) };
      toast('OVERRUN', 'The zombies got everyone on wave ' + G.wave, 4); A.play('lose');
      return;
    }
    if (G.all && G.roundT <= 0) {
      // ALL IN ONE: holding out until the time is up wins the stage
      G.phase = 'roundEnd'; G.phaseT = 4; G.matchOver = true;
      G.result = { won: true, mvp: 0, title: 'SURVIVED', score: 'Your team held out against the zombies' };
      toast('SURVIVED', 'You held out until the time ran out', 4); A.play('win');
      return;
    }
    if (!G.wave) { startWave(1); return; }
    if (G.waveBreak > 0) { G.waveBreak -= dt; if (G.waveBreak <= 0) startWave(G.wave + 1); return; }
    G.spawnT -= dt;
    if (G.waveQ.length && G.spawnT <= 0 && zombiesAlive() < 12) { spawnZombie(G.waveQ.shift()); G.spawnT = 0.45; }
    if (!G.waveQ.length && !zombiesAlive()) {
      // wave cleared: money, a breather, and everyone who was knocked out comes back
      const pay = 1000 + (G.wave % 5 === 0 ? 2000 : 0);
      S().money = (S().money || 0) + pay; G.earned += pay; TR.Prog.wave();
      for (const c of G.chars) if (c.team === 0) { if (!c.alive) { c.spawn(TR.pick(World.spawns[0])); FX.beam(c.x, c.z, TR.TEAM_COL[0], 0.6); } else c.hp = c.maxHp; }
      show('dead', false); show('specBar', false);
      G.waveBreak = 7;
      toast('WAVE ' + G.wave + ' CLEARED', '+' + cash(pay) + '.  Everyone is back. Next wave in 7 seconds', 3.5); A.play('win');
    }
  }
  function modeStep(dt) {
    if (G.rule === 'waves') { waveStep(dt); return; }
    if (G.rule === 'koth') {
      TR.More.hillStep(dt);
      const best = ranked()[0];
      if ((best.hill || 0) >= TR.More.HILL_GOAL) finish(best, 'first to ' + TR.More.HILL_GOAL + ' points'); else if (G.roundT <= 0) finish(best, 'time up');
      return;
    }
    if (TR.Team.is(G.rule)) { const r = TR.Team.step(dt); if (r) endSpecial(r); return; }
    if (G.rule === 'br' || G.rule === 'boss' || G.rule === 'hide') {
      const r = TR.Modes.step(dt);
      if (r) endSpecial(r);
      else if (G.rule === 'br') { const up = G.chars.filter((c) => c.alive); if (up.length <= 1) finish(up[0] || ranked()[0], 'last one standing'); else if (G.roundT <= 0) finish(ranked()[0], 'time up'); }
      return;
    }
    const top = ranked()[0];
    if (G.rule === 'ffa' && top.kills >= FFA_GOAL) finish(top, 'first to ' + FFA_GOAL + ' knockouts');
    else if (G.roundT <= 0) finish(top, 'time up');
  }
  // Boss Fight and Hide and Seek end here: r says who won and what the result screen shows.
  function endSpecial(r) {
    if (G.phase !== 'live') return;
    G.phase = 'roundEnd'; G.phaseT = 4; G.matchOver = true; G.wins = r.team ? [0, 1] : [1, 0];
    S().money = (S().money || 0) + r.pay; G.earned += r.pay; TR.save.store();
    G.result = { won: r.won, mvp: r.team, title: r.title, score: r.score };
    toast(r.head, r.sub + '  +' + cash(r.pay), 4); A.play(r.won ? 'win' : 'lose');
  }
  function modeHud() {
    const me = G.player, list = ranked(), top = list[0], pos = list.indexOf(me) + 1, t = Math.max(0, Math.ceil(G.roundT)), clock = ((t / 60) | 0) + ':' + String(t % 60).padStart(2, '0');
    const mine = $('koMine'), theirs = $('koEnemy');
    const mh = TR.Modes.hud(clock) || TR.Team.hud(clock);   // battle royale, boss fight, hide and seek, and the team modes
    if (mh) { setText($('topL'), mh.l); setText($('topR'), mh.r); setText($('roundLbl'), mh.lbl); setText($('timer'), mh.t); setText(mine, mh.mine); setText(theirs, mh.theirs); mine.className = mh.mc; theirs.className = mh.tc; return; }
    if (G.rule === 'waves') {
      const left = zombiesAlive() + (G.waveQ ? G.waveQ.length : 0), mates = G.chars.filter((c) => c.team === 0);
      setText($('topL'), 'WAVE'); setText($('topR'), 'BEST ' + (S().bestWave || 0));
      setText($('roundLbl'), 'ZOMBIE WAVES'); setText($('timer'), String(G.wave || 1));
      setText(mine, 'Team alive: ' + team0Alive() + ' / ' + mates.length); setText(theirs, G.waveBreak > 0 ? 'Next wave in ' + Math.ceil(G.waveBreak) : 'Zombies left: ' + left);
      mine.className = ''; theirs.className = '';
      return;
    }
    if (G.rule === 'koth') {
      const h = TR.More.hill, own = h && h.own;
      setText($('topL'), 'YOU ' + (me.hill || 0)); setText($('topR'), 'TOP ' + (top.hill || 0));
      setText($('roundLbl'), 'KING OF THE HILL  -  FIRST TO ' + TR.More.HILL_GOAL); setText($('timer'), clock);
      setText(mine, 'You: ' + place(pos) + '  -  ' + (me.hill || 0) + ' points');
      setText(theirs, own === me ? 'You hold the hill' : own ? own.name + ' holds the hill' : h && h.n > 1 ? 'Contested: nobody scores' : 'The hill is free');
      mine.className = own === me ? 'good' : ''; theirs.className = own && own !== me ? 'warn' : own === me ? 'good' : '';
      return;
    }
    const gun = G.rule === 'gun', val = (c) => (gun ? (c.rung || 0) + 1 : c.kills);
    setText($('topL'), 'YOU ' + val(me)); setText($('topR'), 'TOP ' + val(top));
    setText($('roundLbl'), gun ? 'GUN GAME  -  ' + LADDER.length + ' GUNS' : 'FREE-FOR-ALL  -  FIRST TO ' + FFA_GOAL); setText($('timer'), clock);
    setText(mine, 'You: ' + place(pos) + (gun ? '  -  gun ' + val(me) + ' / ' + LADDER.length : '  -  ' + me.kills + ' knockouts'));
    setText(theirs, top === me ? 'You are in the lead' : 'Leader: ' + top.name + (gun ? '  -  gun ' + val(top) : '  -  ' + top.kills));
    mine.className = top === me ? 'good' : ''; theirs.className = top === me ? '' : 'warn';
  }

  // ---------- messages ----------
  function toast(main, sub, dur) {
    $('toastMain').textContent = main; $('toastSub').textContent = sub || '';
    $('toastMain').style.fontSize = '';
    $('toast').style.opacity = 1; G.toastT = dur || 2.2;
  }
  function notice(main, sub) {
    if (G.toastT > 1.2 && $('toastMain').style.fontSize === '') return; // never cover a big announcement
    toast(main, sub, 2);
    $('toastMain').style.fontSize = '28px';
  }
  function feed(html, mine) {
    const el = document.createElement('div');
    el.innerHTML = html; if (mine) el.className = 'mine';
    const box = $('feed');
    box.appendChild(el);
    while (box.children.length > 5) box.removeChild(box.firstChild);
    setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 5500);
  }

  // a free skin (the battle pass gives two): returns what you got, or '' when you already own them all
  function skinGift() {
    const r = rollSkin(); if (!r) return '';
    const k = TR.SKINS[r.id]; S().owned = S().owned || {}; S().owned['s_' + r.id] = true; (S().wskins = S().wskins || {})[k.wep] = r.id;
    return RARITY[r.tier].name + ' skin: ' + k.name;
  }
  G.ui = { toast, notice, feed, nameHtml, skinGift, joinRoom: (code) => joinRoom(code), say: (c, text) => say(c, text), duel: (c) => startDuel(c), allStage: () => allStage(), pauseToggle: () => { if (G.inMatch && G.phase !== 'hub') setPaused(!G.paused); } };
  G.rules = {};   // for the progress code (levels, missions, call-outs)

  // ---------- chat ----------
  // A chat box like the ones in online games: press Y (or tap CHAT), type, press Enter.
  // Only you and the bots are in the game for now, so it is the bots who answer. Nothing you type leaves your device.
  const SAY = {
    start: ['gl hf', 'lets go!', 'ready?', 'good luck all', 'this map is cool', 'here we go'],
    gotYou: ['got you!', 'gotcha', 'too slow', 'boom', 'sorry not sorry'],
    niceShot: ['nice shot', 'how??', 'ouch', 'wow', 'ok that was good', 'nooo', 'you are good'],
    over: ['gg', 'gg wp', 'good game', 'that was fun', 'rematch?'],
    hello: ['hi!', 'hey', 'hello :)', 'yo', 'hi there'], gg: ['gg', 'gg wp', 'good game'], thanks: ['np', 'anytime', ':)'],
    help: ['on my way', 'coming', 'hold on', 'i got you'], nice: ['ty', 'thanks!', 'you too', ':D'], sorry: ['its ok', 'no worries', 'all good'],
    q: ['idk', 'maybe', 'yes', 'no lol', 'good question', 'not sure'], any: ['lol', 'ok', 'haha', 'nice', 'true', ':)', 'lets go', 'cool', 'same']
  };
  const chat = { open: false, queue: [], quiet: 0 };
  const pick = (a) => a[(Math.random() * a.length) | 0];
  function say(who, text) {
    const el = document.createElement('div'), b = document.createElement('b');
    b.textContent = who.name + ': '; b.className = who === G.player ? 'me' : who.team === 0 ? 'cb' : 'cr';
    el.appendChild(b); el.appendChild(document.createTextNode(text));
    const box = $('chatLog');
    box.appendChild(el);
    while (box.children.length > 7) box.removeChild(box.firstChild);
    setTimeout(() => el.classList.add('old'), 9000);
    who.sayTxt = text; who.sayT = G.time + 4;   // also shown over their head for a moment
    if (who !== G.player) A.play('chat', 0.5);
  }
  // A bot says one of its lines a moment later. Bots never talk over each other.
  function botSay(c, kind, delay, force) {
    if (c && c.zombie) return;   // zombies do not chat
    if (!c || c === G.player || c.dummy || c.human || (Net.live && !Net.isHost) || (!force && G.time < chat.quiet)) return;
    chat.quiet = G.time + 4;
    chat.queue.push({ t: G.time + delay, c, text: pick(SAY[kind]) });
  }
  function chatStep() {
    for (let i = chat.queue.length - 1; i >= 0; i--) {
      const q = chat.queue[i];
      if (G.time >= q.t) { chat.queue.splice(i, 1); if (G.chars.includes(q.c)) { say(q.c, q.text); if (Net.live) Net.say(q.c, q.text); } }
    }
  }
  function anyBot(team) {
    let l = G.chars.filter((c) => c !== G.player && !c.dummy && !c.human && (team === undefined || c.team === team));
    const up = l.filter((c) => c.alive);
    if (up.length) l = up;
    return l.length ? pick(l) : null;
  }
  function openChat() {
    if (!G.inMatch || G.paused || chat.open || !$('loadout').classList.contains('hidden')) return;
    chat.open = true; I.keys = {}; I.L = I.R = false; I.ax = I.az = 0;
    $('chat').classList.add('open'); show('chatRow', true);
    const inp = $('chatIn'); inp.value = ''; inp.focus();
  }
  function closeChat(send) {
    if (!chat.open) return;
    chat.open = false;
    const inp = $('chatIn'), text = Net.clean(inp.value, 80);
    $('chat').classList.remove('open'); show('chatRow', false); inp.value = ''; inp.blur();
    if (!send || !text) return;
    say(G.player, text);
    if (Net.live) Net.say(G.player, text);   // online: everyone in the match reads it
    // somebody answers
    const t = text.toLowerCase();
    const kind = /\b(hi|hello|hey|yo|sup|hii+)\b/.test(t) ? 'hello' : /\bgg\b/.test(t) ? 'gg' : /\b(ty|thx|thanks|thank you)\b/.test(t) ? 'thanks' :
      /\b(help|cover|come|push)\b/.test(t) ? 'help' : /\b(nice|good|wp|gj|well played|cool)\b/.test(t) ? 'nice' : /\b(sorry|sry|my bad)\b/.test(t) ? 'sorry' : /\?\s*$/.test(t) ? 'q' : 'any';
    const a = anyBot(kind === 'help' ? G.player.team : undefined) || anyBot();
    if (a && Math.random() < 0.9) botSay(a, kind, 0.7 + Math.random() * 1.1, true);
    const b = anyBot();
    if (b && b !== a && Math.random() < 0.3) botSay(b, kind === 'q' ? 'q' : kind === 'hello' ? 'hello' : 'any', 2 + Math.random() * 1.5, true);
  }
  function initChat() {
    const inp = $('chatIn');
    inp.addEventListener('keydown', (e) => {
      if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.key === 'Enter') { e.preventDefault(); closeChat(true); }
      else if (e.code === 'Escape') { e.preventDefault(); closeChat(false); }
      e.stopPropagation();
    });
    inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp && document.activeElement !== $('chatSend')) closeChat(false); }, 120));
    $('chatSend').addEventListener('mousedown', (e) => e.preventDefault());   // keep the typing box in focus while SEND is pressed
    $('chatSend').addEventListener('click', () => closeChat(true));
  }

  // Knockout feed (top right): who, the weapon they used, and who they got.
  const feedIcons = {};
  function feedIcon(wid) {
    if (TR.VEH_WEP[wid]) return '<i class="fm">' + TR.VEH_WEP[wid] + '</i>';
    if (!wid || !TR.GUNS[wid]) return '&#9656;';
    return '<img class="fi" alt="" title="' + TR.WEAPONS[wid].name + '" src="' + (feedIcons[wid] || (feedIcons[wid] = TR.gunIcon(wid, 132, 44, true))) + '">';
  }
  G.onKill = function (att, v, head, wid, how) {
    TR.Fun.kill(att, v, head);
    TR.Prog.kill(att, v, head, wid, how); TR.More.kill(att, v, head, wid); TR.Modes.kill(att, v, head, wid, how); TR.Team.kill(att, v); TR.Extra.kill(att, v, head, wid); TR.Plus.kill(att, v, head, wid);
    // the killcam (matches against bots): show how you were knocked out
    if (v === G.player && att && att !== v && !Net.live && S().killcam !== false && !att.veh && !att.ride && G.rule !== 'hide' && G.inMatch && G.phase === 'live' && !TR.debug.auto) G.kcPend = { att: att.id, vic: v.id, name: att.name, wid, head, t: G.time, vx: v.x, vy: v.y, vz: v.z };
    const kfx = att && att !== v && att.loadout && KOFX[att.loadout.ko]; if (kfx) kfx.play(v.x, v.y, v.z);
    if (att === G.player && v !== att && !v.dummy && G.phase === 'live') { const pay = v.zombie ? ZOMBIE_MONEY : KO_MONEY; S().money = (S().money || 0) + pay; G.earned += pay; }
    if (G.respawns) v.respawnT = G.rule === 'infect' && !v.infected ? 5 : 3;   // (somebody who was just tagged sits out a little longer)
    if (G.rule === 'br' && v === G.player && G.phase === 'live') { const n = G.chars.filter((c) => c.alive).length + 1; if (n > 1) toast('YOU CAME ' + place(n).toUpperCase(), 'Out of ' + G.chars.length + '. You can watch the rest' + (I.touch ? '.' : ', or press L to go back to the lobby.'), 5); }
    if (G.rule === 'gun' && att !== v && G.phase === 'live') { att.rung = (att.rung || 0) + 1; if (att.rung >= LADDER.length) { att.rung = LADDER.length - 1; finish(att, 'a knockout with every gun'); } else giveGun(att); }
    const mark = how === 'backstab' ? '<i class="fm">BACKSTAB</i>' : how === 'reflect' ? '<i class="fm">REFLECT</i>' : head ? '<i class="fm">HEADSHOT</i>' : '';
    const mine = att === G.player || v === G.player;
    feed(nameHtml(att) + feedIcon(wid) + mark + nameHtml(v), mine);
    if (att === G.player) {
      A.play('kill');
      // the line under your crosshair when you get one
      const el = $('elim');
      el.innerHTML = '<b>You</b> eliminated ' + nameHtml(v) + ' <span>' + feedIcon(wid) + (TR.WEAPONS[wid] ? TR.WEAPONS[wid].name : '') + '</span>';
      el.classList.remove('hidden'); el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
      clearTimeout(G.elimTimer); G.elimTimer = setTimeout(() => el.classList.add('hidden'), 2600);
    }
    if (att === G.player && !v.dummy && Math.random() < 0.35) botSay(v, 'niceShot', 0.8 + Math.random());
    else if (v === G.player && Math.random() < 0.45) botSay(att, 'gotYou', 0.6 + Math.random());
    if (G.phase === 'range' && G.rangeStat) G.rangeStat.kills++;
    if (v === G.player) { $('deadTxt').textContent = 'by ' + (v.outBy || att.name); }
    // the announcer: one rival left, or you are the last of your team
    if (G.rule === 'ko' && G.phase === 'live' && !G.annLast && !G.player.ghost) {
      const me = G.player.team, foes = aliveCount(1 - me), mates = aliveCount(me);
      if (foes === 1 && teamSize(1 - me) > 1 && mates > 0) { G.annLast = true; TR.Pol.Ann.say('Last rival standing'); }
      else if (mates === 1 && G.player.alive && teamSize(me) > 1 && foes > 0) { G.annLast = true; TR.Pol.Ann.say('You are the last one'); }
    }
  };
  G.onPlayerHurt = function (att) {
    const p = G.player;
    G.shake = Math.max(G.shake, 0.35); G.hurtT = 0.6; G.hurtYaw = TR.angDiff(Math.atan2(-(att.x - p.x), -(att.z - p.z)), p.yaw);
    A.play('hurt');
  };
  // Floating damage numbers over whatever you hit. Hits that land together (shotgun pellets) add up into one number.
  G.dnums = [];
  G.onDamage = function (v, amt, head) {
    if (G.phase === 'range') TR.Fun.drillHit(amt, head);
    const p = G.player, stab = !!G.backstab, purple = stab || (p.wep && p.wep.def.fx && Math.hypot(v.x - p.x, v.z - p.z) < 4);
    let d = G.dnums[G.dnums.length - 1];
    if (d && d.v === v && G.time - d.t < 0.02 && !stab) { d.amt += amt; if (head) d.cls = 'head'; }
    else {
      if (G.dnums.length > 24) G.dnums.shift();
      d = { v, x: v.x, y: v.y + 1.95, z: v.z, amt, t: G.time, txt: stab ? 'BACKSTAB' : '', cls: purple ? 'purple' : head ? 'head' : '', ox: (Math.random() - 0.5) * 60 };
      G.dnums.push(d);
    }
    TR.Prog.damage(amt); TR.More.damage(amt); TR.Extra.damage(amt);
    if (G.phase === 'range' && G.rangeStat) { const s = G.rangeStat; s.total += amt; s.lastRef = d; s.hits.push({ t: G.time, amt }); }
  };
  G.tryEmote = function (c) {
    myLoadout();
    c.emote = { id: S().emote, t: 0 }; if (S().emote !== 'fahh') A.play('emote');
  };
  // ---------- the emote wheel: tap B for your usual emote, hold B and move the mouse to pick another ----------
  const EW_R = 110;
  let ewIds = [];
  function ewMark(ew) {
    const box = $('ewheel'), id = ewIds[ew.sel], em = TR.EMOTES[id];
    box.querySelectorAll('.ewi').forEach((b, i) => b.classList.toggle('on', i === ew.sel));
    setText($('ewName'), em ? em.name.toUpperCase() : 'EMOTES');
    setText($('ewTip'), em ? (ownsEmote(id) ? em.tip : 'Locked: ' + cash(PRICES['e_' + id]) + ' in WEAPONS') : I.touch ? 'Tap one' : 'Move the mouse, let go of ' + K('emote'));
  }
  function ewOpen(ew) {
    ew.open = true; ew.x = ew.y = 0; ew.sel = -1;
    ewIds = Object.keys(TR.EMOTES);
    const box = $('ewheel');
    box.innerHTML = '<div class="ewc"><b id="ewName"></b><span id="ewTip"></span></div>';
    ewIds.forEach((id, i) => {
      const em = TR.EMOTES[id], a = i / ewIds.length * Math.PI * 2 - Math.PI / 2, b = document.createElement('button');
      b.className = 'ewi' + (ownsEmote(id) ? '' : ' locked');
      b.style.left = (50 + Math.cos(a) * 37).toFixed(1) + '%'; b.style.top = (50 + Math.sin(a) * 37).toFixed(1) + '%';
      b.innerHTML = '<i>' + em.icon + '</i><span>' + em.name + '</span>';
      b.onclick = () => ewPick(i);
      box.appendChild(b);
    });
    show('ewheel', true); A.play('ui'); ewMark(ew);
  }
  function ewClose() { G.ew = null; show('ewheel', false); }
  function ewPick(i) {
    const id = ewIds[i], p = G.player;
    ewClose();
    if (!id) return;
    if (!ownsEmote(id)) { A.play('empty'); notice(TR.EMOTES[id].name.toUpperCase() + ' IS LOCKED', 'Buy it in WEAPONS, under EXTRAS, for ' + cash(PRICES['e_' + id])); return; }
    S().emote = id; TR.save.store();   // (it is your tap emote from now on, too)
    if (p && p.alive && !p.emote && p.onGround) G.tryEmote(p);
  }
  G.emoteKey = function (c, dt) {
    const ok = (G.phase === 'live' || G.phase === 'hub' || G.phase === 'range') && c.alive && !G.paused && !c.veh && !c.prop;
    let ew = G.ew;
    if (I.just.KeyB && !ew && ok) ew = G.ew = { t: 0, open: false, x: 0, y: 0, sel: -1, stay: 0 };
    if (!ew) return;
    if (!ok) { ewClose(); return; }
    if (ew.stay > 0) { ew.stay -= dt; if (ew.stay <= 0 || I.just.KeyB) ewClose(); return; }   // (touch: the wheel waits for a tap)
    if (I.keys.KeyB) {
      ew.t += dt;
      if (!ew.open && ew.t > 0.22) ewOpen(ew);
      if (ew.open) {
        ew.x = TR.clamp(ew.x + I.mdx, -EW_R, EW_R); ew.y = TR.clamp(ew.y + I.mdy, -EW_R, EW_R);
        const n = ewIds.length, sel = Math.hypot(ew.x, ew.y) < 26 ? -1 : ((Math.round((Math.atan2(ew.y, ew.x) + Math.PI / 2) / (Math.PI * 2) * n) % n) + n) % n;
        if (sel !== ew.sel) { ew.sel = sel; ewMark(ew); if (sel >= 0) A.play('beep', 0.25); }
      }
      return;
    }
    // let go of the key
    if (!ew.open) { G.ew = null; if (!c.emote && c.onGround) G.tryEmote(c); }
    else if (ew.sel >= 0) ewPick(ew.sel);
    else if (I.touch) ew.stay = 6;
    else ewClose();
  };

  G.onPlayerHit = function (head) { G.hitT = 0.2; G.hitHead = head; A.play(head ? 'head' : 'hit', 0.8); };

  // ---------- match flow ----------
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  // Your name in matches against bots: the one you typed in PROFILE (or on the online screen), or "You".
  const playerName = () => TR.Extra.tagged(Net.nick(S().name) || 'You');
  const botNames = () => { const me = (Net.nick(S().name) || 'You').toLowerCase(); return shuffle(BOT_NAMES.filter((n) => n.toLowerCase() !== me)).map((n) => TR.Extra.botTag(n)); };
  function makeRoster(m) {
    const mode = (m && m.n ? m : null) || ALL_MODES.find((x) => x.id === S().mode) || MODES[2];
    const names = botNames();
    for (let i = 1; names.length < mode.n[0] + mode.n[1]; i++) names.push('Sailor ' + i);   // (a big mode needs more names than there are bots)
    G.mode = mode;
    G.roster = { blue: names.splice(0, mode.n[0] - 1), red: mode.copy ? [TR.Extra.copyName()] : names.splice(0, mode.n[1]) };
  }
  // The player's loadout: a primary gun, the pistol, a melee weapon and a grenade. Some weapons are bought with money.
  const PRIMARIES = ['rifle', 'heavyrifle', 'smg', 'carbine', 'burst', 'lmg', 'minigun', 'shotgun', 'dbarrel', 'autoshot', 'sniper', 'dmr', 'heavysniper', 'crossbow', 'laser', 'launcher', 'rpg', 'minirockets', 'tommy', 'scout', 'flamer', 'railgun', 'bouncer', 'plasma', 'bow'];
  const SECONDARIES = ['pistol', 'revolver', 'uzi', 'handcannon', 'dualies', 'sawedoff', 'zapper', 'flare', 'daggers'], MELEES = ['fists', 'bat', 'katana', 'balisong', 'hammer', 'spear', 'axe', 'chainsaw'];
  // Utilities: the fourth slot (key 4). You carry one kind at a time.
  const UTILS = ['grenade', 'warhorn', 'impact', 'sticky', 'satchel', 'dynamite', 'cluster', 'molotov', 'mine', 'flash', 'smoke', 'freeze', 'vortex'];
  const PRICES = { smg: 8000, shotgun: 8000, burst: 9000, sniper: 10000, lmg: 10000, launcher: 11000, rpg: 12000, revolver: 6000, uzi: 7000, bat: 5000, katana: 10000, balisong: 10500,
    heavyrifle: 9000, carbine: 9000, minigun: 14000, dbarrel: 9000, autoshot: 11000, dmr: 10000, heavysniper: 12000, crossbow: 9000, laser: 12000, minirockets: 12000, handcannon: 8000, dualies: 8000, hammer: 8000, spear: 8000,
    tommy: 9000, scout: 10000, flamer: 12000, railgun: 13000, bouncer: 11000, plasma: 12000, sawedoff: 7000, zapper: 8000, flare: 7000, axe: 8000, chainsaw: 11000, bow: 10000, daggers: 9000,
    impact: 6000, sticky: 7000, satchel: 9000, dynamite: 8000, cluster: 10000, molotov: 7000, mine: 8000, flash: 6000, smoke: 5000, freeze: 8000, vortex: 11000, warhorn: 9000, e_cheer: 2000, e_spin: 4000, e_dance: 6000, e_salute: 2000, e_flex: 3000, e_jacks: 4000, e_robot: 5000, e_fahh: 3000,
    s_jungle: 10000, s_firework: 12000, s_stars: 9000, s_neon: 10000, s_dragon: 12000, s_blaster: 8000, s_bee: 9000, s_sheriff: 10000, s_ember: 12000, s_candy: 7000, s_mallet: 9000, s_gloves: 6000, s_frost: 11000, s_magma: 10000 }, WIN_MONEY = 2000, KO_MONEY = 1000, ZOMBIE_MONEY = 100, ACE_MONEY = 10000, SOLO_HP = 300000;
  // Every weapon is bought with the money you win. The starter kit (assault rifle, pistol, fists, grenade) is free.
  // How rare a skin is. A new skin's price comes from its rarity, and the Mystery Case picks by the same odds.
  const RARITY = { c: { name: 'Common', price: 5000, col: '#c3cbdc', odds: 50 }, r: { name: 'Rare', price: 8000, col: '#58a6ff', odds: 30 }, e: { name: 'Epic', price: 11000, col: '#c77dff', odds: 15 }, l: { name: 'Legendary', price: 15000, col: '#ffc531', odds: 5 } }, CASE_PRICE = 6000;
  for (const id in TR.SKINS) { const k = TR.SKINS[id], key = 's_' + id; if (!k.r) k.r = PRICES[key] >= 12000 ? 'l' : PRICES[key] >= 10000 ? 'e' : PRICES[key] >= 8000 ? 'r' : 'c'; if (!PRICES[key]) PRICES[key] = RARITY[k.r].price; }
  // Knockout effects: what pops out of a rival when you knock them out. play(x, y, z) gets the spot at their feet.
  const KO_COLS = [[1, 0.3, 0.3], [1, 0.85, 0.25], [0.35, 0.9, 0.45], [0.35, 0.65, 1], [0.85, 0.5, 1]];
  const ring = (n, fn) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + Math.random() * 0.3; fn(Math.cos(a), Math.sin(a), i); } };
  const KOFX = {
    confetti: { name: 'Confetti', icon: '\u{1F389}', price: 4000, tip: 'a pop of colourful confetti', play(x, y, z) { for (const c of KO_COLS) FX.burst(x, y + 1.2, z, c, 7, 6, 0.1); } },
    coins: { name: 'Coin Splash', icon: '\u{1FA99}', price: 4000, tip: 'a splash of gold coins', play(x, y, z) { FX.burst(x, y + 1, z, [1, 0.8, 0.2], 26, 6.5, 0.09); } },
    bubbles: { name: 'Bubbles', icon: '\u{1FAE7}', price: 5000, tip: 'bubbles float up', play(x, y, z) { ring(12, (cx, cz) => FX.puff(x + cx * 0.4, y + 0.4 + Math.random(), z + cz * 0.4, cx * 0.5, 1.2 + Math.random() * 1.4, cz * 0.5, 1.6, 0.12 + Math.random() * 0.12, [0.7, 0.9, 1], 0.5, 0.4)); } },
    snow: { name: 'Snow Puff', icon: '\u2744\uFE0F', price: 5000, only: 'xmas', tip: 'a cold puff of snow', play(x, y, z) { FX.burst(x, y + 1, z, [0.75, 0.9, 1], 14, 4, 0.08); ring(9, (cx, cz) => FX.puff(x, y + 0.9, z, cx * 2, 0.6 + Math.random(), cz * 2, 1.1, 0.3, [0.96, 0.98, 1], 0.25, 0.9)); } },
    hearts: { name: 'Heart Pop', icon: '\u{1F496}', price: 6000, tip: 'pink hearts float up', play(x, y, z) { ring(10, (cx, cz) => FX.puff(x + cx * 0.3, y + 1, z + cz * 0.3, cx * 1.2, 1.6 + Math.random() * 1.6, cz * 1.2, 1.3, 0.17, [1, 0.4, 0.65], 0.9, -0.3)); } },
    stars: { name: 'Star Shower', icon: '\u2B50', price: 6000, tip: 'glowing stars shoot up', play(x, y, z) { ring(16, (cx, cz) => FX.puff(x, y + 1, z, cx * 2.6, 2 + Math.random() * 4, cz * 2.6, 1, 0.14, [1, 0.9, 0.3], 1, -0.5)); } },
    slime: { name: 'Slime Splat', icon: '\u{1F7E2}', price: 7000, tip: 'a splat of green slime', play(x, y, z) { FX.burst(x, y + 1, z, [0.4, 0.95, 0.3], 22, 5, 0.13); FX.mark(x, y + 0.02, z, 1.5, 0.02, 1.5, [0.35, 0.85, 0.25], 8); } },
    fire: { name: 'Fire Burst', icon: '\u{1F525}', price: 8000, tip: 'a burst of flames', play(x, y, z) { ring(14, (cx, cz, i) => FX.puff(x + cx * 0.3, y + 0.3, z + cz * 0.3, cx * 1.4, 2.2 + Math.random() * 2, cz * 1.4, 0.8, 0.3, i % 2 ? [1, 0.5, 0.12] : [1, 0.85, 0.3], 0.9, 0.5)); } },
    ghost: { name: 'Boo!', icon: '\u{1F47B}', price: 8000, tip: 'a friendly ghost floats away', play(x, y, z) { FX.puff(x, y + 1.1, z, 0, 1.5, 0, 2.2, 0.75, [0.95, 0.97, 1], 0.6, 0.15); FX.puff(x, y + 0.55, z, 0, 1.5, 0, 2.2, 0.5, [0.95, 0.97, 1], 0.6, 0.1); ring(6, (cx, cz) => FX.puff(x + cx * 0.3, y + 0.3, z + cz * 0.3, cx * 0.4, 1.3, cz * 0.4, 1.8, 0.2, [0.9, 0.93, 1], 0.5, 0)); } },
    lightning: { name: 'Lightning', icon: '\u26A1', price: 10000, tip: 'a bolt of lightning strikes', play(x, y, z) { FX.beam(x, z, [1, 0.95, 0.5], 0.45); FX.burst(x, y + 0.4, z, [1, 0.95, 0.4], 20, 7, 0.08); ring(8, (cx, cz) => FX.puff(x, y + 0.3, z, cx * 3.5, 0.4, cz * 3.5, 0.5, 0.22, [0.7, 0.9, 1], 1, -0.6)); } },
    rainbow: { name: 'Rainbow Ring', icon: '\u{1F308}', price: 10000, tip: 'a rainbow ring spreads out', play(x, y, z) { ring(30, (cx, cz, i) => FX.puff(x, y + 1, z, cx * 4, 0.5, cz * 4, 1, 0.2, KO_COLS[i % 5], 1, -0.4)); } },
    goldrain: { name: 'Gold Fountain', icon: '\u{1F387}', price: 9000, only: 'ny', tip: 'a fountain of gold sparks', play(x, y, z) { ring(18, (cx, cz) => FX.puff(x + cx * 0.2, y + 0.3, z + cz * 0.2, cx * 1.2, 4 + Math.random() * 3, cz * 1.2, 1.1, 0.12, [1, 0.85, 0.3], 1, -0.5)); FX.burst(x, y + 1, z, [1, 0.95, 0.6], 16, 6, 0.08); } },
    fireworks: { name: 'Fireworks', icon: '\u{1F386}', price: 12000, tip: 'fireworks go off overhead', play(x, y, z) { for (let k = 0; k < 3; k++) { const c = KO_COLS[(Math.random() * 5) | 0], ox = (Math.random() - 0.5) * 3, oz = (Math.random() - 0.5) * 3, h = 3.2 + k * 0.9; ring(14, (cx, cz) => FX.puff(x + ox, y + h, z + oz, cx * 3, (Math.random() - 0.3) * 3, cz * 3, 1 + k * 0.15, 0.17, c, 1, -0.5)); FX.puff(x + ox * 0.5, y + 1, z + oz * 0.5, ox * 0.5, h * 1.6, oz * 0.5, 0.5, 0.1, [1, 0.9, 0.6], 1, 0); } } }
  };
  for (const id in KOFX) PRICES['k_' + id] = KOFX[id].price;
  const ownsKo = (id) => !!(S().owned && S().owned['k_' + id]);
  for (const id in TR.CHARMS) if (TR.CHARMS[id].price) PRICES['c_' + id] = TR.CHARMS[id].price;
  // ---- the owner of the game. A private key signs one device in; the game only holds a double hash of it, so the key
  // cannot be read out of the code. Other players get the single hash as proof, which they can check but not make. ----
  function sha256(str) {
    const K = [], H = [], prime = (n) => { for (let i = 2; i * i <= n; i++) if (n % i === 0) return false; return true; }, frac = (x) => ((x - Math.floor(x)) * 4294967296) | 0;
    for (let n = 2, i = 0; i < 64; n++) if (prime(n)) { if (i < 8) H[i] = frac(Math.sqrt(n)); K[i++] = frac(Math.cbrt(n)); }
    const by = Array.from(new TextEncoder().encode(str)), bits = by.length * 8, w = new Int32Array(64), rr = (x, n) => (x >>> n) | (x << (32 - n));
    by.push(0x80); while (by.length % 64 !== 56) by.push(0);
    for (let i = 7; i >= 0; i--) by.push(i >= 4 ? 0 : (bits >>> (i * 8)) & 255);
    for (let o = 0; o < by.length; o += 64) {
      for (let i = 0; i < 16; i++) w[i] = (by[o + i * 4] << 24) | (by[o + i * 4 + 1] << 16) | (by[o + i * 4 + 2] << 8) | by[o + i * 4 + 3];
      for (let i = 16; i < 64; i++) { const a = w[i - 15], b = w[i - 2]; w[i] = (w[i - 16] + (rr(a, 7) ^ rr(a, 18) ^ (a >>> 3)) + w[i - 7] + (rr(b, 17) ^ rr(b, 19) ^ (b >>> 10))) | 0; }
      let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }
  const OWNER_H2 = 'bbbaafe59a477d03a3233f79146468c3e70db9e2484d67990b7c69af74f1e3e7', proofSeen = {};
  let ownerProof = '';   // set while this device is signed in as the owner
  function ownerSignIn(key) { const k = String(key || '').trim(); if (k.length < 8 || k.length > 64) return false; const h1 = sha256(k); if (sha256(h1) !== OWNER_H2) return false; ownerProof = h1; return true; }
  const isOwner = () => !!ownerProof;
  // is this the owner's proof? (asked for loadouts that come from other computers)
  function ownerOk(p) { if (typeof p !== 'string' || p.length !== 64) return false; if (!(p in proofSeen)) proofSeen[p] = sha256(p) === OWNER_H2; return proofSeen[p]; }
  const ownsCharm = (id) => (TR.CHARMS[id].owner ? isOwner() : !!(S().owned && S().owned['c_' + id]));
  // the owner's name carries a crown, an admin's a shield, and the game owner's clan a star
  const crown = (c) => { const lo = c.loadout; return lo ? (lo.own ? '\u{1F451} ' : lo.adm ? '\u{1F6E1}\uFE0F ' : '') + (lo.cl && TR.Clan.star(lo) ? '\u2605 ' : '') : ''; };
  // admin powers: the owner has them, and so does a friend the owner gave an admin pass to (see clan.js)
  const isAdmin = () => isOwner() || TR.Clan.isAdmin();
  const PUBLIC_URL = 'https://maneeshkm.github.io/trigger-rivals/';   // where invite links point when the game runs inside another page
  G.publicUrl = PUBLIC_URL;
  const ALL_FREE = false;
  const owns = (id) => ALL_FREE || !PRICES[id] || !!(S().owned && S().owned[id]);
  // Emotes always cost money, also while the weapons are free for testing. Wave has no price: everyone starts with it.
  const ownsEmote = (id) => !PRICES['e_' + id] || !!(S().owned && S().owned['e_' + id]);
  const cash = (n) => '$' + Math.floor(n).toLocaleString('en-US');
  const ownsSkin = (id) => !!(S().owned && S().owned['s_' + id]);
  const ownsVp = (id) => !!TR.VPAINTS[id] && ((!TR.VPAINTS[id].price && !TR.VPAINTS[id].pass) || !!(S().owned && S().owned['v_' + id]));
  // the skins that are switched on, by weapon: { sniper: 'jungle' }
  function mySkins() {
    const o = {}, w = S().wskins || {};
    for (const wid in w) { const k = TR.SKINS[w[wid]]; if (k && k.wep === wid && ownsSkin(w[wid])) o[wid] = w[wid]; }
    return o;
  }
  const cleanSkins = (x) => { const o = {}; if (x && typeof x === 'object') for (const wid in x) { const k = TR.SKINS[x[wid]]; if (k && k.wep === wid) o[wid] = x[wid]; } return o; };
  function myLoadout() {
    if (!S().owned || typeof S().owned !== 'object') S().owned = {};
    if (!(S().money >= 0)) S().money = 0;
    if (S().melee === 'daggers') S().secondary = 'daggers';   // daggers moved from the melee slot to the secondary slot
    if (!PRIMARIES.includes(S().primary) || !owns(S().primary)) S().primary = PRIMARIES[0];
    if (!SECONDARIES.includes(S().secondary) || !owns(S().secondary)) S().secondary = SECONDARIES[0];
    if (!MELEES.includes(S().melee) || !owns(S().melee)) S().melee = MELEES[0];
    if (!UTILS.includes(S().util) || !owns(S().util)) S().util = UTILS[0];
    if (!TR.EMOTES[S().emote] || !ownsEmote(S().emote)) S().emote = 'wave';
    if (!FINISHES[S().skin] || !ownsLook('skin', S().skin)) S().skin = '';
    if (!OUTFITS[S().fit] || OUTFITS[S().fit].hidden || !ownsLook('fit', S().fit) || (OUTFITS[S().fit].owner && !isOwner())) S().fit = '';
    if (!KOFX[S().ko] || !ownsKo(S().ko)) S().ko = '';
    if (!TR.CHARMS[S().charm] || !ownsCharm(S().charm)) S().charm = '';
    if (!TR.Plus.ownsPet(S().pet)) S().pet = '';
    return { guns: [S().primary, S().secondary, S().melee, S().util], perk: S().perk, skin: S().skin, fit: S().fit, skins: mySkins(), ko: S().ko, charm: S().charm, own: ownerProof, vp: ownsVp(S().vp) ? S().vp : '', title: TR.More.myTitle(), att: TR.Extra.attFor([S().primary, S().secondary]), pet: S().pet,
      cl: TR.Clan.token(), rv: TR.Clan.outList(), adm: isOwner() ? '' : TR.Clan.passToken() };
  }
  // one skin for every weapon that has one, picked at random, so bots show the skins too
  function botSkins() { const o = {}; for (const id in TR.SKINS) { if (!TR.Party.canGet(TR.SKINS[id])) continue; const w = TR.SKINS[id].wep; if (!o[w] || Math.random() < 0.5) o[w] = id; } return o; }
  function botLoadout(level) {
    const pool = (level || S().diff) === 'l1' ? ['rifle', 'smg', 'shotgun', 'tommy'] : ['rifle', 'rifle', 'smg', 'shotgun', 'sniper', 'tommy', 'heavyrifle'];
    const lv = level || S().diff, util = lv === 'l3' ? TR.pick(['grenade', 'grenade', 'impact', 'molotov', 'flash']) : 'grenade';   // the better bots throw these
    // some bots dress up and carry a coloured weapon, so a match has some variety
    const can = TR.Party.canGet, fits = Object.keys(OUTFITS).filter((k) => k && !OUTFITS[k].hidden && !OUTFITS[k].owner && can(OUTFITS[k])), fins = Object.keys(FINISHES).filter((k) => k && !FINISHES[k].season && can(FINISHES[k])), charms = Object.keys(TR.CHARMS).filter((k) => !TR.CHARMS[k].owner && can(TR.CHARMS[k])), kos = Object.keys(KOFX).filter((k) => can(KOFX[k]));
    return { guns: [TR.pick(pool), 'pistol', 'fists', util], perk: TR.pick(['armor', 'runner', 'hands', 'medic']), fit: Math.random() < 0.4 ? TR.pick(fits) : '', skin: Math.random() < 0.3 ? TR.pick(fins) : '', skins: Math.random() < 0.4 ? botSkins() : {}, ko: Math.random() < 0.3 ? TR.pick(kos) : '', charm: Math.random() < 0.3 ? TR.pick(charms) : '', vp: Math.random() < 0.3 ? TR.pick(Object.keys(TR.VPAINTS)) : '', title: TR.More.botTitle(), pet: TR.Plus.botPet() };
  }

  // A loadout that came from another computer: only real weapons, each in its own slot.
  function cleanLoadout(lo) {
    const g = lo && Array.isArray(lo.guns) ? lo.guns : [], perk = lo && TR.PERKS[lo.perk] ? lo.perk : 'armor';
    const guns = [PRIMARIES.includes(g[0]) ? g[0] : PRIMARIES[0], SECONDARIES.includes(g[1]) ? g[1] : SECONDARIES[0]];
    if (g.length > 2) guns.push(MELEES.includes(g[2]) ? g[2] : MELEES[0], UTILS.includes(g[3]) ? g[3] : UTILS[0]);
    const boss = ownerOk(lo && lo.own), ch = lo && TR.CHARMS[lo.charm];   // only the real owner may show the owner's things
    TR.Clan.see(lo);   // (a newer "removed" list of a clan travels with loadouts)
    return { guns, perk, skin: lo && FINISHES[lo.skin] ? lo.skin : '', fit: lo && OUTFITS[lo.fit] && !OUTFITS[lo.fit].hidden && (!OUTFITS[lo.fit].owner || boss) ? lo.fit : '', skins: cleanSkins(lo && lo.skins), ko: lo && KOFX[lo.ko] ? lo.ko : '',
      charm: ch && (!ch.owner || boss) ? lo.charm : '', own: boss ? lo.own : '', vp: lo && TR.VPAINTS[lo.vp] ? lo.vp : '', title: lo && TR.More.TITLES[lo.title] ? lo.title : '', pet: lo && TR.Plus.PETS[lo.pet] ? lo.pet : '',
      cl: TR.Clan.card(lo), rv: TR.Clan.outOf(lo), adm: lo && !boss && TR.Clan.passOk(lo.adm) ? lo.adm : '' };   // only a checked clan card or admin pass is kept
  }
  const pvpOpen = () => ALL_FREE || S().botWins >= PVP_WINS;   // online play opens after 3 wins against bots (open for everyone in test mode)

  // PLAY on the main menu: a random mode on a random map, straight into the match.
  function quickMatch() { A.init(); A.play('ui'); startMatch({ mode: TR.pick(MODES.concat(SPECIAL[0], SPECIAL[1], SPECIAL.filter((m) => m.id === 'tdm' || m.id === 'zones' || m.id === 'moon'))), def: TR.pick(TR.MAPS) }); }
  // Free-for-all is played on the very big maps (the ones with vehicles); S().bigmap picks one, or a surprise
  const bigDef = () => TR.BIGMAPS.find((m) => m.id === S().bigmap) || TR.pick(TR.BIGMAPS);
  function startMatch(o) {
    A.init(); TR.Plus.voteClose();
    o = o && o.mode && o.def ? o : null; // (a click event lands here too when this is a button handler)
    if (!o && !G.roster) makeRoster();
    if (!o && G.mode.all) { startAll(); return; }   // ALL IN ONE is a run of stages: every stage comes back here with its own mode
    if (!(o && o.all)) G.all = null;
    if (!G.all || !G.all.i) count('matches');
    const voted = o && o.all ? null : G.voteDef; G.voteDef = null;   // (the map that won the vote after the last match)
    if (Net.state !== 'off') Net.leave();
    G.quick = !!o;
    if (o) makeRoster(o.mode);
    const mode = G.mode, diff = (mode.copy && TR.Extra.copyDiff()) || (mode.ranked && TR.DIFFS[TR.Extra.rankDiff()]) || TR.DIFFS[S().diff] || TR.DIFFS.l3;   // (ranked: the rivals get better as you climb)
    if (mode.rule === 'hide') {
      // hide and seek: you take turns, one match you hide and the next one you seek
      const seek = !!S().seekNext, names = botNames();
      S().seekNext = !seek; G.hideTeam = seek ? 1 : 0;
      G.roster = { blue: names.splice(0, seek ? 1 : 3), red: names.splice(0, seek ? 4 : 2) };
    }
    const def = mode.rule === 'subs' ? TR.BIGMAPS.find((m) => m.id === 'abyss') : voted ? voted : mode.moon ? TR.MAPS.find((m) => m.id === 'moonbase') : mode.rule === 'ffa' || mode.rule === 'br' ? (o ? TR.pick(TR.BIGMAPS) : bigDef()) : mode.rule === 'hide' ? TR.HIDEMAPS.find((m) => m.id === S().hidemap) || TR.pick(TR.HIDEMAPS) : o ? o.def : (S().map === 'custom' && TR.Extra.mapDef()) || TR.MAPS.find((m) => m.id === S().map) || TR.pick(TR.MAPS);   // ('custom': the map from the map maker)
    World.load(def); FX.clear();
    World.grav = mode.moon ? MOON_G : 0; G.env = TR.Plus.skyFor(def); G.envDef = def; G.pings = []; G.rules = TR.Fun.takeRules(); G.fixed = !!mode.moon || !!G.rules.snipe; TR.Fun.matchStart();
    G.chars = []; G.earned = 0;
    G.rule = mode.rule || 'ko'; G.ffa = G.rule === 'ffa' || G.rule === 'gun' || G.rule === 'koth' || G.rule === 'br'; G.result = null; G.wave = 0; G.waveQ = []; G.waveBreak = 0;
    G.respawns = (G.ffa && G.rule !== 'br') || TR.Team.is(G.rule);   // modes where you come back after a knockout
    if (G.rule !== 'ko') findSpots();
    endPodium(); placePows(); TR.More.reset();
    let id = 0;
    const p = new TR.Char(id++, playerName(), 0, true, myLoadout());
    if (mode.id === '1v7') { p.hpFixed = SOLO_HP; p.dmgMul = 1.25; }
    Bots.init(p, TR.DIFFS.l3, 'attack', 0); // only used by the ?auto test mode
    G.player = p; G.chars.push(p);
    [G.roster.blue, G.roster.red].forEach((names, team) => {
      names.forEach((name, i) => {
        const twin = !!mode.copy && team === 1, c = new TR.Char(id++, name, team, false, twin ? myLoadout() : botLoadout());   // (your copy carries what you carry)
        c.dmgMul = diff.dmg; if (mode.ranked) c.rp = TR.Extra.rivalRp(); if (twin) c.copy = true;
        Bots.init(c, diff, 'attack', LANES[i % LANES.length] * World.hz * 0.8);
        G.chars.push(c);
      });
    });
    G.nextId = id;
    if (G.rule === 'gun') for (const c of G.chars) { c.rung = 0; giveGun(c); }
    if (mode.moon || G.rules.snipe) for (const c of G.chars) moonGuns(c);
    TR.Fun.applyRules();
    if (TR.Fun.rulesText(G.rules)) setTimeout(() => { if (G.inMatch) notice('SPECIAL RULES', TR.Fun.rulesText(G.rules)); }, 1200);
    if (G.rule === 'koth') TR.More.hillSetup();
    TR.Modes.setup(); TR.Team.setup(); TR.Extra.matchStart(); TR.All.tune();
    G.inMatch = true; G.paused = false; G.round = 1; G.wins = [0, 0]; G.matchOver = false; G.time = 0; G.helpT = 9;
    TR.Prog.matchStart();
    $('feed').innerHTML = '';
    ['menu', 'lobby', 'results', 'pause', 'modal', 'online', 'room', 'tutCard'].forEach((s) => show(s, false));
    show('hud', true); $('hud').classList.remove('hub', 'range'); G.dnums = [];
    lock();
    startRound();
    if (!TR.debug.auto && G.rule !== 'gun' && !G.fixed && !G.player.infected && !(G.all && G.all.i > 0)) openLoadout(true); // choose your guns in the game before the first round starts
  }

  // The walk-in lobby: run around a small room and step on a pad to be teleported into a match.
  // Walk-in rooms: the lobby and the shooting range. No rounds or timers, just you, the pads and (in the range) targets.
  function enterRoom(def, phase, quiet) {
    G.tut = null; show('tut', false); show('tutCard', false);
    if (!quiet) { A.init(); A.play('ui'); }
    if (Net.state !== 'off') Net.leave();   // walking back into the lobby or the range leaves an online room
    World.load(def); FX.clear(); TR.Nades.clear(); TR.Plus.voteClose();
    if (!G.allKeep) G.all = null;   // (walking into a room ends an ALL IN ONE run, unless the room is one of its stages)
    World.grav = 0; G.env = null; G.sky = null; G.pings = []; G.fixed = false; G.rules = {}; G.drill = null; G.course = null; G.bounty = null; G.duel = null;
    G.rule = 'ko'; G.ffa = false; G.respawns = false; G.result = null; G.pows = []; endPodium(); TR.More.reset();
    const p = new TR.Char(0, playerName(), 0, true, myLoadout());
    G.player = p; G.chars = [p]; G.dnums = []; G.teamKills = [0, 0]; G.teamDmg = [0, 0];
    p.spawn(World.spawns[0][0]); p.protectT = 0;
    G.inMatch = true; G.paused = false; G.phase = phase; G.time = 0; G.helpT = 9; G.gateCd = 0;
    G.flashT = 0; G.hurtT = 0; G.hitT = 0; G.shake = 0;
    $('feed').innerHTML = '';
    ['menu', 'lobby', 'results', 'pause', 'modal', 'dead', 'count', 'loadout', 'elim', 'specBar', 'online', 'room'].forEach((s) => show(s, false));
    show('hud', true); show('help', true); $('hud').classList.remove('watch'); $('hud').classList.add('hub'); $('hud').classList.toggle('range', phase === 'range');
    if (phase === 'hub') unlock(); else lock();
    FX.beam(p.x, p.z, TR.TEAM_COL[0], 0.8);
    G.onLoadoutPad = false;
  }
  // The lobby is where the game starts. PLAY (or Enter) drops you into a random match; the pads pick a mode.
  const NPC_SPOTS = [[-4, -2.2], [-1, 2.4], [-7, 1.5], [1.5, -0.5], [-9.5, -3], [6.5, -8], [11.5, 4.5]];
  function enterHub(quiet) {
    quiet = quiet === true; // (a click event lands here too when this is a button handler)
    TR.Party.maps();   // the maps that go with today's date
    enterRoom(TR.HUB, 'hub', quiet);
    // a few bots hang around the lobby so it does not feel empty
    const names = botNames(), guns = ['rifle', 'smg', 'shotgun', 'sniper', 'burst', 'lmg', 'dmr'];
    NPC_SPOTS.forEach((s, i) => {
      const c = new TR.Char(i + 1, names[i], i % 3 === 2 ? 1 : 0, false, { guns: [guns[i % guns.length], 'pistol'], perk: '', pet: i % 3 === 0 ? Object.keys(TR.Plus.PETS)[(i * 5 + names[i].length) % Object.keys(TR.Plus.PETS).length] : '' });
      c.npc = { tx: s[0], tz: s[1], wait: 1 + Math.random() * 4, stuck: 0 };
      c.spawn({ x: s[0], z: s[1] }); c.protectT = 0; c.yaw = Math.random() * 6.283;
      G.chars.push(c);
    });
    TR.Prog.card(); $('hubDaily').classList.toggle('ready', dayReady());
    show('tutCard', !S().tut);   // first time here: offer the tutorial
    show('hubAdmin', isAdmin());
    if (G.ownerNew) { G.ownerNew = false; toast('\u{1F451} WELCOME, OWNER', 'You are signed in on this device. The Founder outfit and crown charm are on.', 8); }
    else if (S().tut && dayReady()) toast('\u{1F381} DAILY REWARD READY', I.touch ? 'Tap DAILY to claim it and take your free lucky spin.' : 'Press DAILY (or G) to claim it and take your free lucky spin.', 7);
    else toast(isOwner() ? '\u{1F451} LOBBY' : 'LOBBY', I.touch ? 'Tap PLAY for a random match, or walk onto a pad to pick a mode.' : 'Press PLAY (or Enter) for a random match, or walk onto a pad to pick a mode.', 6);
  }
  // Lobby bots: stroll to a random spot, stand around for a bit, sometimes emote.
  function npcStep(c, dt) {
    const n = c.npc, W = World.def;
    if (c.emote) { c.emote.t += dt; if (c.emote.t >= TR.EMOTES[c.emote.id].dur) c.emote = null; c.vx = c.vz = 0; return; }
    if (n.wait > 0) {
      n.wait -= dt; c.vx = c.vz = 0;
      if (n.wait <= 0) {
        if (Math.random() < 0.3) { c.emote = { id: TR.pick(Object.keys(TR.EMOTES)), t: 0 }; n.wait = 0.5 + Math.random() * 2; return; }
        for (let i = 0; i < 12; i++) {
          const x = (Math.random() * 2 - 1) * (W.hx - 1.5), z = (Math.random() * 2 - 1) * (W.hz - 1.5);
          if (!TR.Nav.blockedAt(x, z) && !W.gates.some((g) => Math.hypot(g.x - x, g.z - z) < 1.6)) { n.tx = x; n.tz = z; break; }
        }
        n.stuck = 0; n.lx = c.x; n.lz = c.z;
      }
      return;
    }
    const dx = n.tx - c.x, dz = n.tz - c.z, d = Math.hypot(dx, dz);
    n.stuck += dt;
    if (n.stuck > 1) { if (Math.hypot(c.x - n.lx, c.z - n.lz) < 0.5) d0(); n.stuck = 0; n.lx = c.x; n.lz = c.z; }
    if (d < 0.4) { d0(); return; }
    c.vx = dx / d * 2.3; c.vz = dz / d * 2.3;
    c.yaw += TR.angDiff(Math.atan2(-dx, -dz), c.yaw) * Math.min(1, 8 * dt); c.pitch = 0;
    function d0() { n.wait = 1.5 + Math.random() * 5; c.vx = c.vz = 0; }
  }
  // the obstacle course: a timed run (it uses the range's rules: no rivals, your own weapons)
  function enterCourse() {
    enterRoom(TR.COURSE, 'range');
    G.rangeStat = null; G.course = { run: false, fin: false, t: 0, cp: -1, falls: 0 }; G.player.yaw = -Math.PI / 2;
    toast('OBSTACLE COURSE', 'Run, jump, dash and climb to the gold finish. Touch the red floor and you go back to the last green checkpoint.', 6);
  }
  // a lobby duel: you challenged one of the players standing around to a 1v1
  function startDuel(c) {
    S().mode = '1v1'; S().bigmap = 'random'; S().hidemap = 'random'; TR.save.store(); makeRoster();
    G.roster.red = [c.name]; G.duelNext = { name: c.name };
    A.play('tp'); startMatch(); G.flashT = 0.4;
    notice('DUEL: YOU vs ' + String(c.name).toUpperCase(), 'First to win 5 rounds');
  }
  function enterRange(tut) {
    tut = tut === true;
    enterRoom(TR.RANGE, 'range');
    G.rangeStat = { total: 0, kills: 0, hits: [], lastRef: null };
    TR.RANGE.dummies.forEach((d, i) => {
      const c = new TR.Char(i + 1, d.name, 1, false, { guns: ['pistol'], perk: '' });
      c.dummy = d; if (d.hp) c.hpFixed = d.hp;
      c.spawn(d); c.protectT = 0;
      G.chars.push(c);
    });
    if (!tut) toast('SHOOTING RANGE', I.touch ? 'Try every weapon on the targets. WEAPONS changes them. PAUSE, then QUIT, takes you back.' : 'Try every weapon on the targets. Press M to change weapons, B to emote.', 6);
  }
  // Range targets never fight back. Some walk from side to side.
  function dummyStep(c) {
    const d = c.dummy;
    if (!d.span) return;
    const nz = d.z + Math.sin(G.time * d.speed) * d.span, dz = nz - c.z;
    c.z = nz; c.walkAmt = 1; c.walkPhase += Math.abs(dz) * 2.1; c.yaw = dz > 0 ? Math.PI : 0;
  }
  function updateHub(dt) {
    if (G.tut) tutStep(dt);
    const p = G.player, gates = World.def.gates;
    for (const c of G.chars) updateChar(c, dt);
    G.gateCd -= dt;
    const onPad = gates.find((g) => g.loadout && Math.hypot(p.x - g.x, p.z - g.z) <= 0.85);
    if (onPad && !G.onLoadoutPad) { G.onLoadoutPad = true; openLoadout(); return; }
    if (!onPad) G.onLoadoutPad = false;
    for (const g of gates) {
      if (g.loadout || Math.hypot(p.x - g.x, p.z - g.z) > 0.85) continue;
      if (g.mode) {
        S().mode = g.mode; S().bigmap = 'random'; S().hidemap = 'random'; TR.save.store(); makeRoster();
        A.play('tp'); startMatch(); G.flashT = 0.4;
        return;
      }
      if (g.course) { enterCourse(); A.play('tp'); G.flashT = 0.4; return; }
      if (g.restart) { TR.Fun.courseReset(G, p); A.play('tp'); G.flashT = 0.3; return; }
      if (g.drill) { if (G.gateCd <= 0) { G.gateCd = 2.5; TR.Fun.drill(g.drill); } continue; }
      if (g.range || g.exit) { if (g.range) enterRange(); else enterHub(); A.play('tp'); G.flashT = 0.4; return; }
      if (G.gateCd <= 0) {
        const w = S().botWins;
        G.gateCd = 3; A.play('ui');
        if (!pvpOpen()) toast('PVP LOCKED', 'Win ' + (PVP_WINS - w) + ' more ' + (PVP_WINS - w === 1 ? 'match' : 'matches') + ' against bots to unlock it', 3);
        else { toOnline(); return; }
      }
    }
  }

  function startRound() {
    FX.clear(); TR.Nades.clear(); TR.Phys.scatter(); World.glassReset();
    TR.Veh.reset(); TR.More.roundStart();
    for (const q of G.pows || []) q.t = 0;   // every power-up is back for the new round
    G.teamKills = [0, 0]; G.teamDmg = [0, 0]; G.roundT = TR.Team.TIMES[G.rule] || (G.ffa ? (World.big ? BIG_TIME : FFA_TIME) : G.rule === 'boss' ? 300 : ROUND_TIME); G.phase = 'countdown'; G.lastCount = 4;
    G.phaseT = Net.live && G.round === 1 ? 12.4 : G.all ? 6.4 : 3.4;   // online, the first round waits a little longer so everyone can pick weapons
    for (let t = 0; t < 2; t++) {
      const pts = World.spawns[t].slice().sort((a, b) => Math.abs(a.z) - Math.abs(b.z));
      G.chars.filter((c) => c.team === t).forEach((c, i) => c.spawn(pts[i % pts.length]));
    }
    TR.Sub.roundStart();   // Sub Battle: everybody boards a submarine
    if (G.ffa) for (const c of G.chars) { c.alive = false; } 
    if (G.ffa) for (const c of G.chars) {
      // spread out, facing the middle (on a very big map you start beside the vehicles in town)
      const st = c === G.player && World.def.start;
      let home = st;
      if (st && Net.live) {
        // online everybody starts in town, in a ring, not on one spot
        const hx = st.x + Math.cos(c.id * 2.4) * 4, hz = st.z + Math.sin(c.id * 2.4) * 4;
        if (!World.overlap(hx, 0.05, hz, 0.5, 1.9)) home = { x: hx, z: hz };
      }
      c.spawn(home || farSpot(c)); c.yaw = home ? 0 : Math.atan2(c.x, c.z);
    }
    G.player.pitch = 0;
    TR.Prog.roundStart();
    show('dead', false); show('elim', false);
    G.specI = 0; show('specBar', false);
    const goal = G.mode.id === '1v7' && G.player.team === 0 ? 'Knock out all 7 rivals to win the round. Nobody comes back until the next round' : 'Knock out the whole rival team. Nobody comes back until the next round';
    if (G.rule !== 'ko') toast(modeName(G.mode).toUpperCase(), 'On ' + World.def.name + '.  ' + (G.rule === 'ffa' ? (World.big ? 'A very big map. Press ' + K('use') + ' beside a vehicle to drive or fly it. ' : 'Everyone is your rival. ') + 'You come back after a knockout. First to ' + FFA_GOAL + ' knockouts wins' : G.rule === 'gun' ? 'Every knockout gives you the next gun. Get a knockout with all ' + LADDER.length + ' to win' : G.rule === 'koth' ? 'Stand alone in the gold ring in the middle to score a point every second. First to ' + TR.More.HILL_GOAL + ' wins' : G.rule === 'br' ? 'Jump out of the plane when you like. Stay inside the circle: the zone shrinks. Nobody comes back. The last one standing wins' : G.rule === 'boss' ? 'You and your team against MEGA-BOT. Jump over its stomp, run from its rockets and its laser, and aim for the head' : G.rule === 'hide' ? 'Hiders look like the loose things lying around this map' : G.rule === 'tdm' ? (G.mode.moon ? 'Low gravity: you jump high and float down. Everyone carries sniper rifles. You come back after a knockout. The first team to ' + TR.Team.TDM_GOAL + ' knockouts wins' : 'Two teams. You come back after a knockout. The first team to ' + TR.Team.TDM_GOAL + ' knockouts wins') : G.rule === 'zones' ? 'Stand in the rings A, B and C to capture them. Every zone your team holds scores a point every two seconds. First to ' + TR.Team.ZONE_GOAL + ' wins' : G.rule === 'infect' ? (G.player.infected ? 'YOU are the tagger. You are fast, and one touch infects a survivor. Tag them all before the time is up' : 'One player is infected and glows green. One touch and you join them. Stay alive until the time is up') : 'Zombies come in waves. Stay alive with your team as long as you can'), 5);
    else toast('ROUND ' + G.round, (G.round === 1 ? (G.mode.name || G.mode.id) + ' on ' + World.def.name + '.  ' + (G.mode.ranked ? 'You are ' + TR.Extra.rankName() + ' with ' + TR.Extra.rp() + ' RP. Win to climb.  ' : G.mode.copy ? 'It has your weapons and does what you do. Skill ' + TR.Extra.copyPct() + '%.  ' : '') : '') + (Net.live ? 'You are on the ' + (G.player.team ? 'RED' : 'BLUE') + ' team.  ' : '') + goal, Net.live && G.round === 1 ? 6 : 3.5);
    TR.Modes.roundStart(); TR.Team.roundStart(); TR.All.roundStart();
    G.annLast = G.ann10 = false;
    if (G.all) TR.Pol.Ann.say('Stage ' + (G.all.i + 1) + '. ' + modeName(G.mode)); else if (G.rule === 'ko') TR.Pol.Ann.round(G.round); else if (G.round === 1) TR.Pol.Ann.say(modeName(G.mode));
    if (Net.live) Net.roundStart();
    if (G.round === 1) { chat.queue.length = 0; chat.quiet = 0; $('chatLog').textContent = ''; }
    if (G.round === 1 || Math.random() < 0.3) botSay(anyBot(), 'start', 0.8 + Math.random() * 1.5);
  }

  // who you can watch: your living team mates, or everybody when you joined an online room to watch
  const specList = () => { const p = G.player; return G.chars.filter((c) => c !== p && (p.ghost || G.rule === 'br' || c.team === p.team) && c.alive && !c.ride); };
  function specStep(d) {
    const n = Math.max(1, specList().length);
    G.specI = (((G.specI || 0) % n) + d + n) % n; A.play('ui');
  }
  function specView() { G.specTop = !G.specTop; A.play('ui'); }
  // code = why it ended (see reasonText). wins = the score as the host of an online room tells it; left out when this game decides.
  function endRound(winner, code, wins) {
    if (G.phase !== 'live') return;
    G.phase = 'roundEnd'; G.phaseT = 4.2;
    if (wins) G.wins = wins; else G.wins[winner]++;
    const ghost = !!G.player.ghost, won = ghost || winner === G.player.team;
    let reason = ghost ? 'Round ' + G.round + ' is over' : reasonText(winner, code);
    if (G.mode.copy && !Net.live) reason += '.  ' + TR.Extra.copyRound(won);
    if (won && !ghost) {
      // knocking out the whole team yourself tops the round up to the full ace prize
      const p = G.player, foes = G.chars.filter((c) => TR.foe(p, c)).length, ace = foes >= 2 && (p.roundKos || 0) >= foes ? Math.max(0, ACE_MONEY - foes * KO_MONEY - WIN_MONEY) : 0;
      S().money = (S().money || 0) + WIN_MONEY + ace; G.earned += WIN_MONEY + ace; TR.save.store(); reason += '  +' + cash(WIN_MONEY) + (ace ? '  ACE +' + cash(ace) : '');
    }
    G.matchOver = G.wins[winner] >= (G.all ? 1 : WIN_ROUNDS);   // (a stage of ALL IN ONE is a single round)
    if (Net.live && Net.isHost) Net.ev(['rend', winner, code, G.wins.slice()]);
    if (G.matchOver) botSay(anyBot(), 'over', 0.5, true);
    toast(ghost ? (winner ? 'RED' : 'BLUE') + ' WINS THE ROUND' : won ? 'ROUND WON' : 'ROUND LOST', reason, 4);
    A.play(won ? 'win' : 'lose');
    if (!G.matchOver) TR.Pol.Ann.say(ghost ? 'Round over' : won ? 'Round won' : 'Round lost');
    if (!ghost) TR.Prog.roundEnd(won);
  }
  function go() {
    G.phase = 'live'; A.play('go'); toast('GO!', '', 0.9); TR.Pol.Ann.say('Fight!');
    if (!Net.live) return;
    if (Net.isHost) Net.ev(['live']);
    if (!$('loadout').classList.contains('hidden') || wv) closeLoadout();   // the round has started: back into the game
  }
  function timeUp() {
    // share of the team still standing, so 1v7 is fair too
    const f0 = aliveCount(0) / teamSize(0), f1 = aliveCount(1) / teamSize(1);
    const w = f0 > f1 ? 0 : f1 > f0 ? 1 : G.teamDmg[0] >= G.teamDmg[1] ? 0 : 1;
    endRound(w, f0 === f1 ? 'dmg' : 'alive');
  }

  function scoreTable() {
    const koth = G.rule === 'koth';
    let h = '<table class="sb"><tr><th>PLAYER</th>' + (koth ? '<th>HILL POINTS</th>' : '') + '<th>KNOCKOUTS</th><th>KNOCKED OUT</th><th>DAMAGE</th></tr>';
    for (let t = 0; t < (G.ffa ? 1 : 2); t++) {
      (G.ffa ? ranked() : G.chars.filter((c) => c.team === t && !c.zombie).sort((a, b) => b.kills - a.kills)).forEach((c) => {
        h += '<tr class="' + (c.team ? 'r' : 'b') + (c === G.player ? ' me' : '') + '"><td>' + esc(c.name) + (c === G.player ? TR.Prog.badge(TR.Prog.level()) + (G.mode && G.mode.ranked || TR.Extra.rp() ? TR.Extra.rankBadge() : '') : (c.lv ? TR.Prog.badge(c.lv) : '') + (c.rp !== undefined ? TR.Extra.rankBadge(c.rp) : '')) + (c.isPlayer || c.human ? '' : ' <small style="opacity:.5">BOT</small>') + TR.More.titleHtml(c) + '</td>' + (koth ? '<td>' + (c.hill || 0) + '</td>' : '') + '<td>' + c.kills + '</td><td>' + c.deaths + '</td><td>' + Math.round(c.dmgDealt) + '</td></tr>';
      });
    }
    return h + '</table>';
  }

  // ---------- ALL IN ONE: a run of short stages, one of every game mode (the rules of the run are in all.js) ----------
  function startAll() { A.play('tp'); G.voteDef = null; TR.All.begin(); allStage(); }
  function allStage() {
    const a = G.all, st = a.list[a.i];
    if (st.room) {
      G.allKeep = true;
      try { if (st.id === 'course') enterCourse(); else enterRange(); } finally { G.allKeep = false; }
      TR.All.roomStart(); G.flashT = 0.4;
      return;
    }
    G.rulesNext = st.twist || null;
    startMatch({ mode: ALL_MODES.find((m) => m.id === st.id), def: TR.pick(TR.MAPS.filter((m) => m.id !== 'moonbase')), all: true });
    G.flashT = 0.4;
  }
  function allStageEnd() {
    const me = G.player.team, res = G.result, won = res ? res.won : G.wins[me] > G.wins[1 - me], pos = G.ffa ? ranked().indexOf(G.player) + 1 : 0;
    // every stage counts like a match for XP, missions, best scores and trophies
    TR.More.matchEnd(won); TR.Extra.matchEnd(won); TR.Plus.matchEnd(won); TR.Prog.matchEnd(won, res ? res.mvp : G.wins[0] > G.wins[1] ? 0 : 1);
    TR.All.record(won ? 1 : pos === 2 || pos === 3 ? 0.5 : 0);
    TR.Pol.Ann.say(won ? 'Stage won' : 'Stage lost');
    if (TR.All.more()) { G.all.i++; allStage(); return; }
    allEnd();
  }
  function allEnd() {
    const a = G.all, before = S().botWins, r = TR.All.finish();
    G.earned = a.earned + r.pay; G.result = { won: r.won, title: r.title, score: r.text };
    TR.Fun.matchEnd(r.won, 'All In One', { map: r.n + ' stages', k: a.kills, d: a.deaths });
    G.all = null; G.quick = false; G.inMatch = false; G.paused = false; G.phase = '';
    unlock(); show('specBar', false); show('pause', false); show('loadout', false); closeChat(false);
    if (r.won) S().botWins = before + 1;   // a run that wins a medal counts as one win against bots
    TR.save.store(); TR.Plus.check(); TR.Plus.voteClose();
    $('btnAgain').textContent = 'PLAY AGAIN'; $('btnLobby').textContent = 'LOBBY';
    $('resTitle').textContent = r.title; $('resTitle').style.color = r.won ? 'var(--gold)' : 'var(--red)';
    $('resScore').innerHTML = r.score; $('resTable').innerHTML = r.table; $('resExtra').innerHTML = r.extra;
    const w = S().botWins;
    $('resUnlock').textContent = w >= PVP_WINS ? (before < PVP_WINS ? 'PVP UNLOCKED! You beat the bots ' + PVP_WINS + ' times.' : 'PvP is unlocked.') : 'PvP unlock: ' + w + ' / ' + PVP_WINS + ' wins against bots';
    $('resMoney').textContent = 'You earned ' + cash(G.earned) + ' in this run. You now have ' + cash(S().money || 0) + '.';
    show('hud', false); show('results', true);
    A.play(r.won ? 'win' : 'lose'); TR.Pol.Ann.say(r.medal ? ['', 'Bronze medal', 'Silver medal', 'Gold medal'][r.medal] || 'Victory' : 'Run over');
  }

  function endMatch() {
    if (G.all && !Net.live && !G.player.ghost) { allStageEnd(); return; }
    const ghost = !!G.player.ghost, me = ghost ? 0 : G.player.team, res = G.result, won = ghost || (res ? res.won : G.wins[me] > G.wins[1 - me]), before = S().botWins, online = Net.live;   // (ghost: you only watched)
    if (online) { Net.matchEnd(); voiceUi(); }
    if (!ghost) { TR.More.matchEnd(won); TR.Extra.matchEnd(won); }
    if (!ghost) TR.Fun.matchEnd(won, modeName(G.mode)); else show('btnShare', false);   // (match history, and the share card after a win)
    const nb = ghost ? '' : TR.Plus.matchEnd(won);   // (new best scores, and the trophies this match earned)
    const rk = G.mode && G.mode.ranked && !online ? TR.Extra.rankedEnd(won) : '';
    G.inMatch = false; G.paused = false; G.phase = '';
    unlock(); show('specBar', false); show('pause', false); show('loadout', false); closeChat(false);
    if (won && !online) { S().botWins = before + 1; TR.save.store(); }   // only wins against bots count towards unlocking PvP
    $('btnAgain').textContent = online ? 'BACK TO ROOM' : 'PLAY AGAIN'; $('btnLobby').textContent = online ? 'LEAVE ROOM' : 'LOBBY';
    $('resTitle').textContent = ghost ? (res ? 'MATCH OVER' : G.wins[0] > G.wins[1] ? 'BLUE WINS' : 'RED WINS') : res ? res.title : won ? 'VICTORY' : 'DEFEAT';
    $('resTitle').style.color = won || G.rule === 'waves' ? 'var(--gold)' : 'var(--red)';
    $('resScore').innerHTML = res ? res.score : '<span class="cb">BLUE ' + G.wins[0] + '</span> &ndash; <span class="cr">' + G.wins[1] + ' RED</span>';
    $('resTable').innerHTML = scoreTable();
    $('resExtra').innerHTML = ghost ? '' : nb + rk + TR.Prog.matchEnd(won, res ? res.mvp : G.wins[0] > G.wins[1] ? 0 : 1);
    const w = S().botWins;
    $('resUnlock').textContent = ghost ? 'BACK TO ROOM lets you watch the next match, or join a team to play.' : online ? 'Online match. BACK TO ROOM lets you play again with the same friends.' : w >= PVP_WINS ? (before < PVP_WINS ? 'PVP UNLOCKED! You beat the bots ' + PVP_WINS + ' times.' : 'PvP is unlocked.') : 'PvP unlock: ' + w + ' / ' + PVP_WINS + ' wins against bots';
    $('resMoney').textContent = ghost ? 'You watched this match.' : 'You earned ' + cash(G.earned) + ' this match. You now have ' + cash(S().money || 0) + '.';
    show('hud', false); show('results', true);
    A.play(won ? 'win' : 'lose'); TR.Pol.Ann.say(ghost ? 'Match over' : won ? 'Victory' : 'Defeat');
    // after a match against bots everybody votes for the next map (the bots too)
    if (!online && !ghost) {
      const pool = G.rule === 'ffa' || G.rule === 'br' ? TR.BIGMAPS : G.rule === 'hide' ? TR.HIDEMAPS : G.mode.moon ? [] : TR.MAPS.filter((m) => m.id !== 'moonbase' || World.def.id === 'moonbase');
      TR.Plus.voteOpen(pool, World.def, G.chars.filter((c) => c !== G.player && !c.zombie && !c.boss).map((c) => c.name), (lead) => { $('btnAgain').textContent = lead && lead.def !== World.def ? 'PLAY ON ' + lead.def.name.toUpperCase() : 'PLAY AGAIN'; });
    } else TR.Plus.voteClose();
  }

  // Custom match: the setup screen where you pick mode, map and bot level yourself.
  function toSetup() {
    TR.Plus.voteClose(); G.all = null; G.inMatch = false; G.paused = false; G.phase = '';
    unlock();
    if (Net.state !== 'off') Net.leave();
    ['hud', 'pause', 'results', 'menu', 'loadout', 'online', 'room'].forEach((s) => show(s, false));
    openLobby();
  }
  function toMenu() {
    TR.Plus.voteClose(); G.all = null; G.inMatch = false; G.paused = false; G.phase = '';
    unlock();
    if (Net.state !== 'off') Net.leave();
    ['hud', 'pause', 'results', 'lobby', 'loadout', 'online', 'room'].forEach((s) => show(s, false));
    World.load(TR.pick(TR.MAPS)); FX.clear(); show('menu', true);
  }
  // QUIT: from a match or the range you go back to the lobby; from the lobby you go to the title screen.
  function quit() { if (G.phase === 'hub') toMenu(); else enterHub(); }

  // ---------- play counter ----------
  // On the public link only, the game tells a free counting service "the game was opened" and "a match started".
  // Each message just adds 1 to a number; nothing about the player is sent. It never runs on Poki, in the
  // artifact or on this computer. stats.html draws the numbers as a chart.
  const COUNT_NS = 'trgame-h0u2sdp34p';
  function count(what, totalOnly) {
    const ns = TR.debug.countns || (/\.github\.io$/.test(location.hostname) ? COUNT_NS : '');
    if (!ns || TR.debug.auto || !window.fetch) return;
    const day = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);   // the date in Singapore
    for (const k of totalOnly ? [what + '-total'] : [what + '-total', what + '-' + day]) {
      try { fetch('https://abacus.jasoncameron.dev/hit/' + ns + '/' + k, { keepalive: true }).catch(() => {}); } catch (e) { /* counting must never break the game */ }
    }
  }
  function countOpen() {
    let seen = false, known = false;
    try { seen = !!sessionStorage.getItem('tr-open'); sessionStorage.setItem('tr-open', '1'); } catch (e) { /* storage blocked */ }
    try { known = !!localStorage.getItem('tr-known'); localStorage.setItem('tr-known', '1'); } catch (e) { known = true; }
    if (!seen) count('opens');             // once each time the game is opened
    if (!known) count('devices', true);    // once ever for each phone or computer
  }

  // ---------- pointer lock and pause ----------
  function lock() {
    if (TR.debug.nolock || I.touch) { I.locked = true; return; }
    try { const p = $('gl').requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* browser refused: stay paused */ }
  }
  function unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  // Aiming without mouse lock: the mouse still turns the view, and holding it near a screen edge keeps turning.
  let freeHintT = 9;
  function freeAim(dt) {
    I.free = G.inMatch && !G.paused && !I.locked;
    document.body.classList.toggle('aim', I.free);
    document.body.classList.toggle('hubcur', G.inMatch && (G.phase === 'hub' || !$('specBar').classList.contains('hidden')));
    if (!I.free || !I.inside || G.hubHover) return;
    const E = 0.15, edge = (v) => (v < E ? (v - E) / E : v > 1 - E ? (v - (1 - E)) / E : 0);
    I.mdx += edge(I.mx) * 950 * dt; I.mdy += edge(I.my) * 420 * dt;
  }
  function setPaused(p) {
    if (!G.inMatch) return;
    if (p && G.ew) ewClose();
    G.paused = p; show('pause', p); show('loadout', false); show('settings', false); show('admin', false); show('btnAdmin', isAdmin()); if (p) closeChat(false);
    $('pauseTitle').textContent = Net.live ? 'MENU' : 'PAUSED';
    show('pauseNet', Net.live); if (Net.live) $('pauseNet').textContent = 'Online: the match keeps going while this menu is open.' + (Net.isHost ? ' You made this room, so QUIT closes it for everyone.' : '');
    if (p) TR.Pol.pausePlayers();
    if (p) { $('sens').value = S().sens; $('btnMute').textContent = 'SOUND: ' + (S().muted ? 'OFF' : 'ON'); const lk = loLocked() || ((G.rule === 'gun' || G.fixed) && G.phase !== 'hub' && G.phase !== 'range'); $('btnLoadout').disabled = lk; $('btnLoadout').textContent = lk ? 'LOADOUT (LOCKED)' : 'LOADOUT'; }
  }
  document.addEventListener('pointerlockchange', () => {
    if (TR.debug.nolock || I.touch) return;
    I.locked = document.pointerLockElement === $('gl');
    if (!I.locked && G.inMatch && !G.paused && G.phase !== 'hub') setPaused(true);
    else if (I.locked && G.paused) setPaused(false);
  });

  // ---------- per-frame game update ----------
  function updateChar(c, dt) {
    if (c.puppet) { Net.puppet(c, dt); return; }   // played on another computer: we only show where they say they are
    if (!c.alive) {
      // only the range targets come back; in a match you stay out until the round ends
      if (c.dummy) c.respawnT = Math.min(c.respawnT, 1.5);
      c.respawnT -= dt;
      if (c.dummy && c.respawnT <= 0) { c.spawn(c.dummy); c.protectT = 0; FX.beam(c.x, c.z, TR.TEAM_COL[1], 0.4); }
      else if (G.respawns && G.phase === 'live' && c.respawnT <= 0) {
        // Free-for-all, Gun Game and the team modes: you come back somewhere far from your rivals
        const ss = G.rule === 'subs' ? TR.Sub.spot(c) : null;
        if (G.rule === 'subs' && !ss) return;   // (every seat in the fleet is taken: wait for a submarine)
        TR.Team.beforeSpawn(c);
        c.spawn(ss || farSpot(c, 14)); if (ss) TR.Sub.board(c, ss.v); c.yaw = Math.atan2(c.x, c.z); FX.beam(c.x, c.z, TR.colOf(c), 0.5);
        if (Net.live) Net.ev(['sp', c.id, Math.round(c.x * 100) / 100, Math.round(c.z * 100) / 100]);
        if (c === G.player) { show('dead', false); G.flashT = 0.3; A.play('tp'); }
      }
      return;
    }
    c.protectT -= dt; c.tpCd -= dt; c.fireT -= dt; c.swapT -= dt; c.slowT -= dt; c.blindT -= dt;
    c.kick = Math.max(0, c.kick - dt * 7);
    for (const x of c.weapons) { x.cd -= dt; if (x !== c.wep && x.def.throw && x.reloadT > 0) { x.reloadT -= dt; if (x.reloadT <= 0) x.ammo = x.def.mag; } }
    const w = c.wep;
    if (w.reloadT > 0) {
      const rl = TR.GUNS[w.id].rl;
      if (c === G.player && rl) { const ev = TR.RELOAD_SND[rl.t], t = 1 - w.reloadT / w.reloadMax; while ((w.rs || 0) < ev.length && t >= ev[w.rs || 0][0]) { A.play(ev[w.rs || 0][1]); w.rs = (w.rs || 0) + 1; } }
      w.reloadT -= dt; if (w.reloadT <= 0) w.ammo = w.def.mag;
    }
    if (c.hp < c.maxHp && G.time - c.lastHitT > (c.loadout.perk === 'medic' ? 3 : 6)) c.hp = Math.min(c.maxHp, c.hp + 14 * dt);
    if (c.dummy) { dummyStep(c); return; }
    if (c.veh) { TR.Veh.ride(c, dt); return; }   // at the wheel: the vehicle moves you
    if (TR.Modes.frozen(c)) { c.vx = 0; c.vz = 0; World.move(c, dt); return; }   // hide and seek: the seekers wait while the hiders hide
    if (c.npc) npcStep(c, dt);
    else if (c.isPlayer && (!TR.debug.auto || G.phase === 'hub' || G.phase === 'range')) TR.Player.update(c, dt);
    else if (G.adm('freeze') && !c.isPlayer && G.phase === 'live' && (G.ffa || c.team !== G.player.team)) { c.vx = c.vz = 0; c.walkAmt = 0; World.move(c, dt); }   // (admin: rival bots stand still)
    else { Bots.update(c, dt); if (World.grav && c.onGround && G.phase === 'live' && Math.random() < dt * 0.55) c.vy = 7.4; }   // (on the moon the bots hop about)
    if (TR.Modes.ride(c, dt)) return;   // battle royale: still in the plane
    TR.More.hook(c, dt); World.move(c, dt); TR.More.chute(c, dt);
    const sp = Math.hypot(c.vx, c.vz);
    c.walkPhase += sp * dt * 2.1;
    c.walkAmt += (Math.min(1, sp / 5) - c.walkAmt) * Math.min(1, 10 * dt);
    // teleporters
    if (c.tpCd <= 0 && c.y < 0.6) {
      for (const p of World.pads) {
        const dx = c.x - p.x, dz = c.z - p.z;
        if (dx * dx + dz * dz > 0.49) continue;
        const d = World.pads[p.to];
        c.x = d.x; c.z = d.z; c.y = 0.02; c.tpCd = 2.5;
        FX.beam(p.x, p.z, p.col, 0.5); FX.beam(d.x, d.z, p.col, 0.6);
        if (c.bot) c.bot.repathT = 0;
        if (c === G.player) { G.flashT = 0.35; A.play('tp'); }
        else A.play('tp', TR.clamp(1 - Math.hypot(d.x - G.player.x, d.z - G.player.z) / 30, 0, 1) * 0.6);
        break;
      }
    }
  }

  function update(dt) {
    if (!(G.replay && G.replay.kc && G.phase === 'live')) G.time += dt;   // (the match stands still while the killcam plays)
    const p = G.player;
    adminTick(dt); G.dt = dt;
    if (I.just.KeyZ) TR.Plus.pingKey();
    if (G.kcPend && !G.replay) { const k = G.kcPend; G.kcPend = null; if (G.inMatch && (G.phase === 'live' || G.phase === 'roundEnd')) TR.Modes.killcamStart(k); }
    if (G.phase === 'countdown') {
      G.phaseT -= dt;
      const n = Math.ceil(G.phaseT);
      if (n !== G.lastCount && n >= 1 && n <= 3) { G.lastCount = n; A.play('beep'); }
      for (const c of G.chars) { if (c.puppet) { Net.puppet(c, dt); continue; } if (c.isPlayer && !TR.debug.auto) TR.Player.update(c, dt); if (!TR.Modes.ride(c, dt)) World.move(c, dt); }
      if (G.phaseT <= 0 && (!Net.live || Net.isHost)) go();   // online, the host says when
    } else if (G.phase === 'live' && G.replay) {
      TR.Modes.replayStep(dt);
    } else if (G.phase === 'live') {
      G.roundT -= dt;
      if (!G.ann10 && G.roundT <= 10 && G.roundT > 9 && G.rule !== 'br' && (G.rule !== 'waves' || G.all)) { G.ann10 = true; TR.Pol.Ann.say('Ten seconds'); }
      for (const c of G.chars) updateChar(c, dt);
      TR.Veh.update(dt); powStep(dt); TR.More.step(dt); TR.Extra.step(dt);
      if (!Net.live || Net.isHost) {   // online, the host decides when a round is over
        if (G.rule !== 'ko') modeStep(dt);
        else { checkKnockouts(); if (G.phase === 'live' && G.roundT <= 0) timeUp(); }
      }
      if (!p.alive) {
        // out for the rest of the round: after a moment you watch a teammate (click to switch)
        const watching = p.respawnT < TR.RESPAWN_TIME - 1.4 && G.spec;
        if (watching) {
          // spectate bar: left click / A / left arrow = previous teammate, right click / D / right arrow = next
          if (I.justL || I.just.KeyA || I.just.ArrowLeft) specStep(-1);
          if (I.justR || I.just.KeyD || I.just.ArrowRight) specStep(1);
          if (I.just.KeyV) specView();
          if (I.just.KeyL) { enterHub(); return; }
          setText($('specName').firstChild, G.spec.name);
          setText($('specName').lastChild, 'Watching  -  ' + Math.round(G.spec.hp) + ' HP  -  ' + (p.ghost ? (G.ffa ? '' : (G.spec.team ? 'RED' : 'BLUE') + ' team  -  ') + 'A and D switch player' : 'you are out until the ' + (G.rule === 'waves' ? 'wave is cleared' : G.rule === 'br' ? 'match ends' : 'round ends')));
        }
        show('dead', !watching && !p.ghost); show('specBar', !!watching);
        setText($('deadTxt'), 'by ' + (p.outBy || (p.lastAttacker ? p.lastAttacker.name : '?')) + (G.rule === 'br' ? '  -  out for this match' : G.respawns ? '  -  back in ' + Math.max(1, Math.ceil(p.respawnT)) : G.rule === 'waves' ? '  -  out until the wave is cleared' : '  -  out until the round ends'));
      }
    } else if (G.phase === 'hub' || G.phase === 'range') {
      updateHub(dt);
    } else if (G.phase === 'roundEnd') {
      G.phaseT -= dt;
      if (G.replay) { TR.Modes.replayStep(dt); G.phaseT = 1.55; }   // the play of the match runs first
      else if (G.podium) podiumStep(dt);
      else if (G.matchOver && !G.all && !G.potmDone && G.phaseT <= 1.5) { G.potmDone = true; if (TR.Modes.replayStart()) G.phaseT = 1.55; }
      else if (G.matchOver && !G.all && !G.podiumDone && G.phaseT <= 1.5) { G.podiumDone = true; if (startPodium()) G.phaseT = POD_TIME; }   // the winners take a bow first
      if (G.phaseT <= 0) { if (G.matchOver) { endPodium(); endMatch(); return; } if (!Net.live || Net.isHost) { G.round++; startRound(); } }
    }
    TR.Plus.step(dt); TR.Fun.step(dt); TR.All.step(dt); TR.Party.step(dt);
    FX.update(dt); TR.Nades.update(dt); TR.Phys.update(dt); if (World.panes.length) World.glassTick(dt); chatStep();
    // camera
    const cam = G.cam, d = p.wep ? p.wep.def : null;
    cam.roll = 0;
    if (World.big) { R.shadowC = R.shadowC || [0, 0]; R.shadowC[0] = Math.round(cam.x / 16) * 16; R.shadowC[1] = Math.round(cam.z / 16) * 16; }
    if (G.replay) TR.Modes.replayCam(cam, dt);
    else if (G.podium) {
      // a slow sweep in front of the podium
      const a = Math.sin(G.podium.t * 0.45) * 0.42, r = 6.6 - Math.min(1.2, G.podium.t * 0.3);
      cam.x = Math.sin(a) * r; cam.z = -Math.cos(a) * r; cam.y = POD_Y + 2.15; cam.yaw = Math.atan2(cam.x, cam.z); cam.pitch = -0.1; cam.fov = TR.BASE_FOV; G.adsK = 0;
    } else if (p.alive && p.ride) TR.Modes.rideCam(cam, p, dt);
    else if (p.alive && p.prop) TR.Modes.propCam(cam, p, dt);
    else if (p.alive && p.veh) TR.Veh.camera(cam, p, dt);
    else if (p.alive && p.emote) {
      // while you emote the camera steps out in front of you
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), dist = Math.max(0.9, Math.min(3.6, World.ray(p.x, p.y + 1.6, p.z, fx, 0, fz, 4) - 0.35));
      cam.x = p.x + fx * dist; cam.y = p.y + 1.75; cam.z = p.z + fz * dist; cam.yaw = p.yaw + Math.PI; cam.pitch = -0.12;
      cam.fov += (TR.BASE_FOV - cam.fov) * Math.min(1, 14 * dt); G.adsK = 0;
    } else if (p.alive) {
      cam.x = p.x + (p.lx || 0); cam.y = p.y + (1.62 - (p.slideK || 0) * 0.62) * (p.sz || 1) - Math.abs(p.lean || 0) * 0.07; cam.z = p.z + (p.lz || 0); cam.yaw = p.yaw; cam.pitch = p.pitch; cam.roll = (p.lean || 0) * 0.13;
      // ---- body feel: the weapon lags behind when you turn, your head bobs as you walk and dips when you land ----
      const F = G.feel, q = Math.min(1, 9 * dt), sp = Math.hypot(p.vx, p.vz), sliding = (p.slideK || 0) > 0.3;
      if (dt > 0) {
        const dyaw = TR.angDiff(p.yaw, F.yaw), dpit = p.pitch - F.pitch;
        F.sx += (TR.clamp(dyaw / dt * 0.011, -0.05, 0.05) - F.sx) * q; F.sy += (TR.clamp(dpit / dt * 0.011, -0.04, 0.04) - F.sy) * q;
        F.tilt += (TR.clamp((p.vx * Math.cos(p.yaw) - p.vz * Math.sin(p.yaw)) / 8, -1, 1) - F.tilt) * q;
        F.air += ((p.onGround ? 0 : TR.clamp(-p.vy / 16, -0.6, 0.8)) - F.air) * q;
        if (p.onGround && !F.ground && F.vy < -5) { F.land = Math.min(1, -F.vy / 15); A.play('land', 0.4 + F.land * 0.6); }
        F.land *= Math.exp(-7 * dt); F.dip += (F.land - F.dip) * Math.min(1, 20 * dt);
        F.bob += ((p.onGround && !sliding ? p.walkAmt : 0) - F.bob) * q;
        F.run += ((p.onGround && !sliding && sp > 7.6 && !p.ads && p.fireT < -0.2 && !(p.wep && p.wep.reloadT > 0) && !p.charge ? 1 : 0) - F.run) * Math.min(1, 7 * dt);   // sprinting: the gun comes down across your body
        // footsteps: one soft tick each time a foot comes down
        const st = Math.floor(p.walkPhase / Math.PI);
        if (st !== F.step) { F.step = st; if (p.onGround && !sliding && !p.leanOn && sp > 2.5) A.play('step', sp > 7.5 ? 1 : 0.45); }
      }
      F.yaw = p.yaw; F.pitch = p.pitch; F.ground = p.onGround; F.vy = p.vy;
      cam.y += Math.abs(Math.cos(p.walkPhase)) * 0.034 * F.bob * (1 - G.adsK * 0.7) - F.dip * 0.24;
      if (G.shake > 0) {
        // a blast close by rattles the view for a moment
        const s = G.shake * G.shake * 0.05;
        cam.yaw += (Math.random() - 0.5) * s; cam.pitch += (Math.random() - 0.5) * s; cam.y += (Math.random() - 0.5) * s * 2;
        G.shake = Math.max(0, G.shake - dt * 2.6);
      }
      const want = TR.BASE_FOV / (p.ads && d ? d.zoom : 1) * (!p.ads && sp > 7.6 ? 1.06 : 1);   // the view opens up a little when you sprint or slide
      cam.fov += (want - cam.fov) * Math.min(1, 14 * dt);
      G.adsK += ((p.ads ? 1 : 0) - G.adsK) * Math.min(1, 14 * dt);
    } else {
      const mates = G.respawns && !p.ghost ? [] : specList();   // (no watching when you are back in 3 seconds)
      const t = G.spec = mates.length ? mates[(G.specI || 0) % mates.length] : null;
      if (t && p.respawnT < TR.RESPAWN_TIME - 1.4) {
        // follow a living teammate from behind
        const bx = Math.sin(t.yaw), bz = Math.cos(t.yaw), k = Math.min(1, 7 * dt);
        if (G.specTop && !World.def.ceil) {
          // V switches to a view from high above (not under a roof)
          cam.x += (t.x + bx * 5 - cam.x) * k; cam.y += (t.y + 15 - cam.y) * k; cam.z += (t.z + bz * 5 - cam.z) * k;
          cam.yaw += TR.angDiff(t.yaw, cam.yaw) * k; cam.pitch += (-1.2 - cam.pitch) * k;
        } else {
          const dist = Math.max(0.8, Math.min(3.6, World.ray(t.x, t.y + 2.2, t.z, bx, 0, bz, 4.2) - 0.35));
          cam.x += (t.x + bx * dist - cam.x) * k; cam.y += (t.y + 2.35 - cam.y) * k; cam.z += (t.z + bz * dist - cam.z) * k;
          cam.yaw += TR.angDiff(t.yaw, cam.yaw) * k; cam.pitch += (-0.2 + t.pitch * 0.5 - cam.pitch) * k;
        }
      } else {
        cam.y += (p.y + 4.5 - cam.y) * Math.min(1, 2 * dt);
        cam.pitch += (-0.75 - cam.pitch) * Math.min(1, 2 * dt);
      }
      cam.fov += (TR.BASE_FOV - cam.fov) * Math.min(1, 8 * dt); G.adsK = 0;
    }
  }

  function menuCam(dt) {
    G.orbit += dt * 0.07; G.time += dt;
    const r = World.hx * 1.05, cx = Math.cos(G.orbit) * r, cz = Math.sin(G.orbit) * r * 0.8, cam = G.cam;
    cam.x = cx; cam.y = 17; cam.z = cz; cam.yaw = Math.atan2(cx, cz); cam.pitch = -Math.atan2(17, Math.hypot(cx, cz)) + 0.08; cam.fov = TR.BASE_FOV;
    FX.update(dt);
  }

  // ---------- drawing ----------
  const base = M.create(), m1 = M.create(), m2 = M.create(), m3 = M.create(), m4 = M.create();
  let RD = 1;   // the shape of the next parts: 1 a box, 3 a ball, 4 a cylinder standing up, 2 a cylinder along its length
  function part(lx, ly, lz, rx, ox, oy, oz, sx, sy, sz, r, g, b, e) {
    M.trs(m1, lx, ly, lz, rx, 0, 1, 1, 1);
    M.trs(m2, ox, oy, oz, 0, 0, sx, sy, sz);
    M.mul(m3, base, m1); M.mul(m4, m3, m2);
    R.box(m4, r, g, b, e, RD);
  }
  const SKIN = [0.96, 0.8, 0.64], GLOVE = [0.13, 0.13, 0.15];
  // A round limb that runs from one point to another (in the body's own space): a thigh, a shin, an upper arm or a forearm.
  function limb(ax, ay, az, bx, by, bz, w, r, g, b, e, w2) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz) || 0.01;
    M.trs(m1, ax, ay, az, Math.acos(TR.clamp(-dy / L, -1, 1)), Math.atan2(-dx, -dz), 1, 1, 1);
    M.trs(m2, 0, -L / 2, 0, 0, 0, w, L, w2 || w);
    M.mul(m3, base, m1); M.mul(m4, m3, m2); R.box(m4, r, g, b, e, 4);
  }
  function blob(x, y, z, sx, sy, sz, r, g, b, e, rd) { M.trs(m1, x, y, z, 0, 0, sx, sy, sz); M.mul(m4, base, m1); R.box(m4, r, g, b, e, rd || 3); }
  // One arm, drawn from its three joints: sleeve, shoulder pad, elbow pad, cuff and a hand (hc = a glove or bare skin).
  function armDraw(sx, sy, sz, mx, my, mz, tx, ty, tz, tc, hc, e) {
    const r = tc[0] * 0.8, g = tc[1] * 0.8, b = tc[2] * 0.8;
    limb(sx, sy, sz, mx, my, mz, 0.165, r, g, b, e);
    limb(mx, my, mz, tx, ty, tz, 0.14, r * 0.94, g * 0.94, b * 0.94, e);
    blob(sx, sy + 0.01, sz, 0.22, 0.2, 0.23, tc[0] * 0.55, tc[1] * 0.55, tc[2] * 0.55, e);          // shoulder pad
    blob(mx, my, mz, 0.17, 0.17, 0.17, 0.2, 0.2, 0.24, e);                                          // elbow pad
    const k = 0.82; blob(mx + (tx - mx) * k, my + (ty - my) * k, mz + (tz - mz) * k, 0.16, 0.16, 0.16, 0.1, 0.1, 0.12, e);   // cuff
    blob(tx, ty, tz, 0.14, 0.15, 0.16, hc[0], hc[1], hc[2], e);                                     // hand
  }
  // An arm that reaches for a point: from the shoulder to wherever the hand holds the gun. (ex, ey) = which way the elbow sticks out.
  function arm(sx, sy, sz, tx, ty, tz, ex, ey, tc, e, hc) {
    const A = 0.36, far = A * 2 - 0.02;
    let dx = tx - sx, dy = ty - sy, dz = tz - sz, L = Math.hypot(dx, dy, dz);
    if (L > far) { const f = far / L; tx = sx + dx * f; ty = sy + dy * f; tz = sz + dz * f; L = far; }
    const h = Math.sqrt(Math.max(0, A * A - L * L / 4));
    armDraw(sx, sy, sz, (sx + tx) / 2 + ex * h, (sy + ty) / 2 + ey * h, (sz + tz) / 2, tx, ty, tz, tc, hc || GLOVE, e);
  }
  // A leg with a knee (build 64): a is how far the thigh swings forward. The shin folds back as the leg trails or the player jumps.
  function leg(hx, a, air, lg, e) {
    const bend = 0.07 + Math.max(0, -a) * 0.9 + Math.max(0, a) * 0.45 + air * 0.5, b = a - bend;
    const ky = 0.84 - 0.41 * Math.cos(a), kz = -0.41 * Math.sin(a), fy = ky - 0.4 * Math.cos(b), fz = kz - 0.4 * Math.sin(b);
    limb(hx, 0.88, 0, hx, ky, kz, 0.245, lg[0], lg[1], lg[2], e, 0.27);                               // thigh
    limb(hx, ky, kz, hx, fy + 0.1, fz + 0.1 * Math.sin(b), 0.19, lg[0] * 0.92, lg[1] * 0.92, lg[2] * 0.92, e, 0.21);   // shin
    blob(hx, ky, kz - 0.03, 0.2, 0.19, 0.2, 0.2, 0.2, 0.24, e);                                      // knee pad
    limb(hx, fy + 0.24, fz + 0.24 * Math.sin(b), hx, fy + 0.04, fz, 0.21, 0.12, 0.12, 0.15, e, 0.23);   // the top of the boot
    blob(hx, fy + 0.055, fz - 0.05, 0.23, 0.11, 0.35, 0.12, 0.12, 0.15, e, 1);                      // the boot
    blob(hx, fy + 0.008, fz - 0.05, 0.24, 0.025, 0.36, 0.05, 0.05, 0.06, e, 1);                     // its sole
    blob(hx, fy + 0.075, fz - 0.2, 0.22, 0.13, 0.12, 0.12, 0.12, 0.15, e);                          // a round toe
  }

  // ---------- looks: wraps, skins and outfits, bought with money ----------
  // A wrap recolours every weapon you hold. A skin gives one weapon a new shape (TR.SKINS). An outfit changes your hat, arms and legs; the chest keeps your team colour.
  const FINISHES = {
    '': { name: 'Standard', col: [0.45, 0.47, 0.52] },
    snow: { name: 'Snow', col: [0.96, 0.97, 1.0], price: 3000, only: 'xmas' }, ruby: { name: 'Ruby', col: [0.92, 0.14, 0.2], price: 4000 },
    ice: { name: 'Ice', col: [0.5, 0.85, 1.0], price: 4000, only: 'xmas' }, toxic: { name: 'Toxic', col: [0.45, 0.95, 0.28], price: 4000 },
    void: { name: 'Void', col: [0.62, 0.3, 0.98], price: 5000 }, gold: { name: 'Gold', col: [1.0, 0.8, 0.22], price: 8000 },
    rainbow: { name: 'Rainbow', col: [1, 0.4, 0.8], price: 12000, rainbow: true },
    ocean: { name: 'Ocean', col: [0.12, 0.38, 0.95], price: 3000 }, bubble: { name: 'Bubblegum', col: [1, 0.5, 0.78], price: 3000 },
    sunny: { name: 'Sunny', col: [1, 0.92, 0.25], price: 3000 }, emerald: { name: 'Emerald', col: [0.1, 0.72, 0.45], price: 4000 },
    lava: { name: 'Lava', col: [1, 0.42, 0.1], price: 4000 }, chrome: { name: 'Chrome', col: [0.82, 0.86, 0.94], price: 5000 },
    // patterns: the colour depends on where the block sits on the weapon (and for some, on the time)
    camo: { name: 'Camo', col: [0.35, 0.45, 0.25], price: 6000, pat: (a) => CAMO[Math.floor(spot(a[0], Math.round(a[1] * 9), Math.floor(a[2] / 0.06)) * 4)], css: 'conic-gradient(from 40deg,#5f7340,#3c4a2a,#8a7a52,#2c3320,#5f7340)' },
    candy: { name: 'Candy Stripe', col: [0.95, 0.2, 0.25], price: 6000, only: 'xmas', pat: (a) => (cell(a) % 4 < 2 ? WHITEC : CANDY), css: 'repeating-linear-gradient(115deg,#f0353f 0 7px,#fff 7px 14px)' },
    tiger: { name: 'Tiger', col: [1, 0.55, 0.1], price: 7000, pat: (a) => (cell(a) % 3 ? TIGER : DARK), css: 'repeating-linear-gradient(115deg,#ff8c1a 0 8px,#17171c 8px 13px)' },
    zebra: { name: 'Zebra', col: [0.9, 0.9, 0.9], price: 7000, pat: (a) => (cell(a) % 4 < 2 ? WHITEC : DARK), css: 'repeating-linear-gradient(115deg,#f4f4f6 0 7px,#17171c 7px 13px)' },
    sunset: { name: 'Sunset', col: [1, 0.5, 0.4], price: 8000, pat: (a) => mix3(SUNSET, Math.max(0, Math.min(1, 0.5 - a[2] * 0.75))), css: 'linear-gradient(90deg,#6a35d6,#ff4f8b,#ff9a2e,#ffe14d)' },
    galaxy: { name: 'Galaxy', col: [0.4, 0.2, 0.8], price: 9000, pat: (a, t) => { const h = spot(a[0], a[1], a[2]); return h > 0.86 ? mix3(STARS, 0.5 + 0.5 * Math.sin(t * 3 + h * 40)) : h > 0.4 ? GAL1 : GAL2; }, css: 'radial-gradient(circle at 30% 40%,#fff 0 2px,transparent 3px),radial-gradient(circle at 70% 60%,#9fe8ff 0 2px,transparent 3px),linear-gradient(90deg,#2a1466,#6a2bc8,#1b2a80)' },
    flame: { name: 'Flame', col: [1, 0.4, 0.1], price: 10000, pat: (a, t) => mix3(FIRE, 0.5 + 0.5 * Math.sin(t * 5 + a[2] * 9 + a[1] * 14)), css: 'linear-gradient(90deg,#d81e1e,#ff7a18,#ffd83a,#ff7a18,#d81e1e)' },
    // New Year wraps: in the shop from 27 December to 14 January
    nygold: { name: 'Midnight Gold', col: [0.1, 0.12, 0.34], price: 7000, only: 'ny', pat: (a) => (cell(a) % 5 < 1 ? GOLDC : NYNAVY), css: 'repeating-linear-gradient(115deg,#141a52 0 12px,#ffcc38 12px 15px)' },
    confetti: { name: 'Confetti', col: [0.95, 0.95, 0.97], price: 7000, only: 'ny', pat: (a) => { const h = spot(a[0], a[1], a[2]); return h > 0.58 ? NYCOLS[Math.floor(h * 977) % 5] : WHITEC; }, css: 'radial-gradient(circle at 20% 30%,#ff5a4d 0 3px,transparent 4px),radial-gradient(circle at 60% 20%,#ffd23f 0 3px,transparent 4px),radial-gradient(circle at 80% 65%,#3d8bff 0 3px,transparent 4px),radial-gradient(circle at 40% 70%,#4be37a 0 3px,transparent 4px),radial-gradient(circle at 12% 78%,#c77dff 0 3px,transparent 4px),#f4f4f8' },
    sparkler: { name: 'Sparkler', col: [1, 0.8, 0.3], price: 9000, only: 'ny', pat: (a, t) => { const h = spot(a[0], a[1], a[2]); return h > 0.6 ? mix3(SPARK, 0.5 + 0.5 * Math.sin(t * 8 + h * 50)) : NYGOLDD; }, css: 'radial-gradient(circle at 30% 40%,#fff 0 2px,transparent 3px),radial-gradient(circle at 70% 60%,#fff 0 2px,transparent 3px),linear-gradient(90deg,#b8860b,#ffd23f,#b8860b)' },
    fireworks: { name: 'Fireworks', col: [0.2, 0.12, 0.45], price: 10000, only: 'ny', pat: (a, t) => { const h = spot(a[0], a[1], a[2]); return h > 0.62 ? mix3(NYBURST, (t * 0.45 + h * 7) % 1) : NYNAVY; }, css: 'radial-gradient(circle at 25% 35%,#ff5a8d 0 3px,transparent 5px),radial-gradient(circle at 70% 30%,#ffd23f 0 3px,transparent 5px),radial-gradient(circle at 55% 72%,#4be3ff 0 3px,transparent 5px),#141a52' }
  };
  const NYNAVY = [0.07, 0.09, 0.3], NYGOLDD = [0.85, 0.62, 0.14], NYCOLS = [[1, 0.32, 0.3], [1, 0.84, 0.25], [0.3, 0.9, 0.45], [0.3, 0.6, 1], [0.8, 0.45, 1]], SPARK = [[0.85, 0.62, 0.14], [1, 0.9, 0.5], [1, 1, 1]], NYBURST = [[1, 0.3, 0.5], [1, 0.84, 0.25], [0.3, 0.9, 1], [0.8, 0.45, 1], [1, 0.3, 0.5]];
  TR.Fun.seasonWraps(FINISHES);   // (two more for every season of the battle pass; you win them, you cannot buy them)
  const CAMO = [[0.36, 0.45, 0.24], [0.2, 0.27, 0.15], [0.55, 0.48, 0.32], [0.15, 0.18, 0.11]], CANDY = [0.94, 0.16, 0.2], TIGER = [1, 0.55, 0.1], GAL1 = [0.42, 0.18, 0.8], GAL2 = [0.14, 0.14, 0.5];
  const SUNSET = [[0.42, 0.2, 0.85], [1, 0.3, 0.55], [1, 0.6, 0.18], [1, 0.9, 0.3]], STARS = [[0.42, 0.18, 0.8], [0.6, 0.9, 1], [1, 1, 1]], FIRE = [[0.85, 0.1, 0.1], [1, 0.48, 0.1], [1, 0.88, 0.25]];
  // a number from 0 to 1 that is always the same for one block, and stripes that run across the weapon
  const spot = (x, y, z) => { const v = Math.sin(x * 91.7 + y * 57.3 + z * 33.1) * 43758.5; return v - Math.floor(v); };
  const CUT = 0.03;   // a pattern is drawn in slices this long, so stripes run across a weapon however big its blocks are
  const cell = (a) => Math.floor(a[2] / CUT + 1000) + Math.round(a[1] * 12);
  const piece = [0, 0, 0, 0, 0, 0, null, 0];
  // calls fn for a block of a weapon; with a pattern wrap on, for each slice of the block instead
  function pieces(fin, a, fn) {
    const f = fin && FINISHES[fin];
    if (!f || !f.pat || a[5] <= CUT * 1.2 || a[5] > 1.5) { fn(a); return; }
    const z0 = a[2] - a[5] / 2, z1 = z0 + a[5];
    piece[0] = a[0]; piece[1] = a[1]; piece[3] = a[3]; piece[4] = a[4]; piece[6] = a[6]; piece[7] = a[7];
    for (let z = z0; z < z1 - 1e-5;) {
      let n = (Math.floor(z / CUT + 1e-4) + 1) * CUT; if (n > z1 - 0.004) n = z1;
      piece[2] = (z + n) / 2; piece[5] = n - z; fn(piece); z = n;
    }
  }
  const mixc = [0, 0, 0];
  function mix3(list, t) { const n = list.length - 1, i = Math.min(n - 1, Math.floor(t * n)), f = t * n - i, p = list[i], q = list[i + 1]; mixc[0] = p[0] + (q[0] - p[0]) * f; mixc[1] = p[1] + (q[1] - p[1]) * f; mixc[2] = p[2] + (q[2] - p[2]) * f; return mixc; }
  const DARK = [0.1, 0.1, 0.13], WHITEC = [0.95, 0.95, 0.97], GOLDC = [1.0, 0.8, 0.22];
  const OUTFITS = {
    '': { name: 'Soldier', sw: [0.3, 0.45, 0.8] },
    ninja: { name: 'Ninja', hat: 'ninja', arms: [0.13, 0.13, 0.17], legs: [0.1, 0.1, 0.13], sw: [0.13, 0.13, 0.17], price: 5000 },
    gent: { name: 'Top Hat', hat: 'tophat', arms: [0.16, 0.16, 0.2], legs: [0.12, 0.12, 0.15], sw: [0.2, 0.2, 0.26], price: 6000 },
    santa: { name: 'Santa', hat: 'santa', arms: [0.82, 0.12, 0.14], legs: [0.7, 0.1, 0.12], sw: [0.82, 0.12, 0.14], price: 6000, only: 'xmas' },
    viking: { name: 'Viking', hat: 'horns', arms: [0.5, 0.36, 0.24], legs: [0.36, 0.26, 0.18], sw: [0.5, 0.36, 0.24], price: 7000 },
    robot: { name: 'Robot', hat: 'antenna', arms: [0.6, 0.63, 0.68], legs: [0.42, 0.44, 0.5], skin: [0.7, 0.73, 0.78], sw: [0.6, 0.63, 0.68], price: 8000 },
    king: { name: 'King', hat: 'crown', arms: [0.5, 0.2, 0.7], legs: [0.36, 0.14, 0.5], sw: [0.5, 0.2, 0.7], price: 12000 },
    // only the owner of the game can wear this one: black armour, a glowing gold crown and visor, a halo and gold sparkles
    founder: { name: 'The Founder', hat: 'founder', arms: [0.1, 0.1, 0.13], legs: [0.07, 0.07, 0.09], sw: [1, 0.8, 0.22], owner: true },
    zombie: { name: 'Zombie', hat: 'none', skin: [0.52, 0.72, 0.42], hidden: true }
  };
  const lookPrice = (kind, id) => ((kind === 'skin' ? FINISHES[id] : OUTFITS[id]) || {}).price || 0;
  const ownsLook = (kind, id) => (!lookPrice(kind, id) && !(kind === 'skin' && FINISHES[id] && FINISHES[id].season)) || !!(S().owned && S().owned[(kind === 'skin' ? 'f_' : 'o_') + id]);
  const fcol = [0, 0, 0];
  // the colour of one block of a weapon once the skin is on it: the skin's colour, as light or dark as the block was
  function finish3(id, c, a) {
    const f = id && FINISHES[id];
    if (!f) return c;
    let col = f.col;
    if (f.pat && a) {   // a pattern shows its own colours, only a little darker on the dark blocks
      col = f.pat(a, G.time); const P = 0.72 + (c[0] + c[1] + c[2]) / 3 * 0.5;
      fcol[0] = Math.min(1, col[0] * P); fcol[1] = Math.min(1, col[1] * P); fcol[2] = Math.min(1, col[2] * P);
      return fcol;
    }
    if (f.rainbow) { const h = G.time * 1.6 + c[0] * 3 + c[1] * 5; col = [0.5 + 0.5 * Math.sin(h), 0.5 + 0.5 * Math.sin(h + 2.09), 0.5 + 0.5 * Math.sin(h + 4.19)]; }
    const L = 0.3 + (c[0] + c[1] + c[2]) / 3 * 1.25;
    fcol[0] = Math.min(1, col[0] * L); fcol[1] = Math.min(1, col[1] * L); fcol[2] = Math.min(1, col[2] * L);
    return fcol;
  }
  // what sits on the head instead of the helmet (hp = head pitch)
  function hat(kind, x, z, hp, tc, e) {
    const P = (ox, oy, oz, sx, sy, sz, c, em, rd) => { RD = rd || 1; part(x, 1.46, z, hp, ox, oy, oz, sx, sy, sz, c[0], c[1], c[2], em === undefined ? e : em); RD = 1; };
    if (kind === 'ninja') {
      P(0, 0.22, 0.02, 0.41, 0.45, 0.43, DARK, e, 3); P(0, 0.1, -0.1, 0.34, 0.2, 0.24, DARK, e, 3);                    // hood and mask
      P(0, 0.245, -0.188, 0.27, 0.06, 0.03, SKIN); P(-0.07, 0.245, -0.2, 0.03, 0.03, 0.02, DARK, 0); P(0.07, 0.245, -0.2, 0.03, 0.03, 0.02, DARK, 0);   // the gap for the eyes
      P(0, 0.33, 0.02, 0.425, 0.06, 0.445, tc, 0.4, 4); P(0.1, 0.3, 0.26, 0.06, 0.05, 0.14, tc, 0.4);                  // headband with a tail
    } else if (kind === 'tophat') {
      P(0, 0.37, 0, 0.58, 0.035, 0.58, DARK, e, 4); P(0, 0.53, 0, 0.36, 0.3, 0.36, DARK, e, 4); P(0, 0.42, 0, 0.372, 0.06, 0.372, tc, 0.4, 4);
    } else if (kind === 'santa') {
      P(0, 0.35, 0, 0.44, 0.09, 0.46, WHITEC, e, 4); P(0, 0.45, 0.02, 0.38, 0.22, 0.4, [0.82, 0.12, 0.14], e, 3); P(0, 0.56, 0.1, 0.22, 0.16, 0.24, [0.82, 0.12, 0.14], e, 3);
      P(0, 0.58, 0.24, 0.13, 0.13, 0.13, WHITEC, e, 3); P(0, 0.05, -0.15, 0.3, 0.2, 0.14, WHITEC, e, 3);                    // pom-pom and beard
    } else if (kind === 'horns') {
      P(0, 0.33, 0.01, 0.43, 0.28, 0.45, [0.55, 0.57, 0.62], e, 3); P(0, 0.29, 0.01, 0.44, 0.04, 0.46, [0.4, 0.42, 0.46], e, 4); P(0, 0.22, -0.2, 0.06, 0.16, 0.04, [0.55, 0.57, 0.62]);
      P(-0.27, 0.46, 0, 0.12, 0.1, 0.1, WHITEC); P(0.27, 0.46, 0, 0.12, 0.1, 0.1, WHITEC); P(-0.33, 0.56, 0, 0.08, 0.16, 0.08, WHITEC); P(0.33, 0.56, 0, 0.08, 0.16, 0.08, WHITEC);
    } else if (kind === 'antenna') {
      P(0, 0.25, -0.2, 0.36, 0.1, 0.05, tc, 0.9); P(0, 0.4, 0, 0.36, 0.06, 0.38, [0.42, 0.44, 0.5], e, 4);
      P(0.1, 0.53, 0, 0.04, 0.16, 0.04, DARK); P(0.1, 0.63, 0, 0.09, 0.09, 0.09, tc, 0.9);
    } else if (kind === 'crown') {
      P(0, 0.34, 0, 0.36, 0.14, 0.38, [0.3, 0.2, 0.12], e, 3); P(0, 0.37, 0, 0.4, 0.09, 0.42, GOLDC, 0.35, 4);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; P(Math.sin(a) * 0.17, 0.46, Math.cos(a) * 0.18, 0.07, 0.11, 0.07, GOLDC, 0.35); }
      P(0, 0.38, -0.21, 0.07, 0.06, 0.02, [0.9, 0.15, 0.2], 0.5);
    } else if (kind === 'founder') {
      P(0, 0.31, 0.015, 0.45, 0.32, 0.48, DARK, e, 3);                                                                  // black helmet
      P(0, 0.23, -0.21, 0.32, 0.08, 0.04, GOLDC, 1);                                                                   // glowing gold visor
      P(0, 0.45, 0.015, 0.4, 0.09, 0.42, GOLDC, 0.6, 4);                                                                      // crown band
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, tall = i % 2 === 0; P(Math.sin(a) * 0.17, tall ? 0.58 : 0.54, 0.015 + Math.cos(a) * 0.18, 0.08, tall ? 0.2 : 0.12, 0.08, GOLDC, 0.6); }   // eight points
      P(0, 0.45, -0.2, 0.08, 0.07, 0.02, [0.3, 0.9, 1], 1); P(-0.205, 0.45, 0.015, 0.02, 0.07, 0.08, [0.3, 0.9, 1], 1); P(0.205, 0.45, 0.015, 0.02, 0.07, 0.08, [0.3, 0.9, 1], 1); P(0, 0.45, 0.23, 0.08, 0.07, 0.02, [1, 0.3, 0.4], 1);   // gems
      const hy = 0.95 + Math.sin(G.time * 2) * 0.03, HALO = [1, 0.95, 0.6];                                             // a halo floats above
      P(0, hy, -0.2, 0.46, 0.035, 0.05, HALO, 1); P(0, hy, 0.2, 0.46, 0.035, 0.05, HALO, 1); P(-0.205, hy, 0, 0.05, 0.035, 0.35, HALO, 1); P(0.205, hy, 0, 0.05, 0.035, 0.35, HALO, 1);
    } else if (kind === 'none') {
      P(0, 0.33, 0.03, 0.35, 0.2, 0.36, [0.2, 0.26, 0.16], e, 3); P(-0.08, 0.24, -0.185, 0.06, 0.05, 0.02, [0.95, 0.9, 0.3], 0.7); P(0.08, 0.24, -0.185, 0.06, 0.05, 0.02, [0.95, 0.9, 0.3], 0.7);   // a zombie: bare head, yellow eyes
    }
  }
  // Players who carry one of these stand like a marksman: side-on, feet apart, the rifle up in the shoulder
  // with the scope at the eye, one hand on the grip and the other under the barrel.
  const MARKSMAN = { sniper: 1, heavysniper: 1, scout: 1, dmr: 1, railgun: 1 };
  function drawChar(c) {
    const tc = TR.colOf(c), e = c.protectT > 0 ? 0.5 : 0;
    const fit = OUTFITS[c.zombie ? 'zombie' : c.loadout.fit] || OUTFITS[''], sk = fit.skin || SKIN, bare = G.phase === 'hub';   // bare: nobody carries a weapon in the lobby
    const lg = fit.legs || [tc[0] * 0.42, tc[1] * 0.42, tc[2] * 0.42], ar = fit.arms || [tc[0] * 0.8, tc[1] * 0.8, tc[2] * 0.8], atc = fit.arms ? [ar[0] / 0.8, ar[1] / 0.8, ar[2] / 0.8] : tc;
    // emote pose: turn, hop, leg swing and where each arm points (PI = straight up)
    const em = c.emote, t = em ? em.t : 0;
    let turn = 0, hop = 0, sw = Math.sin(c.walkPhase) * 0.75 * c.walkAmt, armL = Math.PI / 2 + c.pitch, armR = armL;
    if (em) {
      armL = 0.15; armR = 0.15;
      if (em.id === 'fahh') {
        // the shout: everyone near hears it, louder the closer they stand, and the word pops up over the head
        if (!em.said && !G.paused) { em.said = 1; const p = G.player, d = p && c !== p ? Math.hypot(c.x - p.x, c.z - p.z) : 0; A.play('fahh', Math.max(0, 1 - d / 34)); c.sayTxt = 'FAHH!'; c.sayT = G.time + 1.6; }
        const k = Math.min(1, t * 9), sh = Math.sin(t * 34) * 0.05 * (t < 1.3 ? 1 : 0);
        armL = armR = 0.15 + k * (Math.PI * 0.6 - 0.15) + sh; turn = sh * 0.6; hop = Math.abs(sh) * 0.5;
      } else
      if (em.id === 'wave') armR = Math.PI + Math.sin(t * 11) * 0.45;
      else if (em.id === 'cheer') { armL = armR = Math.PI + Math.sin(t * 16) * 0.15; hop = Math.abs(Math.sin(t * 7)) * 0.4; }
      else if (em.id === 'spin') { turn = t * 11; armL = armR = Math.PI * 0.55; hop = 0.08; }
      else if (em.id === 'salute') { armR = Math.PI * 0.8; armL = 0.05; }
      else if (em.id === 'flex') { armL = armR = Math.PI * 0.74 + Math.sin(t * 7) * 0.14; hop = Math.abs(Math.sin(t * 3.5)) * 0.05; }
      else if (em.id === 'jacks') { const k = (Math.sin(t * 9) + 1) / 2; armL = armR = 0.2 + k * (Math.PI - 0.35); hop = Math.abs(Math.sin(t * 4.5)) * 0.3; sw = 0; }
      else if (em.id === 'robot') { const s = Math.sin(t * 5) > 0 ? 0.65 : -0.65; turn = Math.round(Math.sin(t * 2.2) * 2) * 0.4; armL = Math.PI / 2 + s; armR = Math.PI / 2 - s; }
      else if (em.id === 'dance') { turn = Math.sin(t * 5) * 0.7; sw = Math.sin(t * 11) * 0.7; armL = Math.PI * 0.6 + Math.sin(t * 11) * 1.2; armR = Math.PI * 0.6 - Math.sin(t * 11) * 1.2; hop = Math.abs(Math.sin(t * 11)) * 0.12; }
    }
    if (bare && !em) { armL = 0.12 - sw * 0.7; armR = 0.12 + sw * 0.7; }
    const mk = !em && !bare && MARKSMAN[c.wep.id], still = 1 - c.walkAmt * 0.7;
    const bt = mk ? -0.5 : 0, drop = mk ? 0.04 * still : 0;      // how far the body turns away from the aim, and the slight crouch
    let legL = sw, legR = -sw;
    if (mk) { legL = sw * 0.6 + 0.3 * still; legR = -sw * 0.6 - 0.26 * still; }   // front foot forward, back foot back
    // ---- nothing snaps: jumping, landing, running and reloading each fade in and out ----
    const an = c.an || (c.an = { air: 0, rel: 0, lean: 0, land: 0, was: 0 }), aq = G.paused ? 0 : Math.min(1, 10 * (G.dt || 0));
    const inAir = c.onGround === false ? 1 : 0;
    if (!inAir && an.was && an.air > 0.5) an.land = 1;
    an.was = inAir; an.air += (inAir - an.air) * aq; an.land *= 1 - Math.min(1, aq * 0.8);
    an.rel += ((!em && !bare && !mk && c.wep.reloadT > 0 && !c.wep.def.melee && !c.wep.def.throw ? 1 : 0) - an.rel) * aq;
    an.lean += ((em ? 0 : c.fireT > -0.3 ? 0.25 : 1) * c.walkAmt * (1 - an.air) - an.lean) * aq;
    if (!em) { legL = TR.lerp(legL, 0.55, an.air); legR = TR.lerp(legR, -0.4, an.air); }   // knees come up in a jump
    const gp = c.pitch - 0.5 * an.rel;   // the gun dips while it is reloaded, and the free hand works on it
    if (an.rel > 0.01) { armR = Math.PI / 2 + gp; armL = TR.lerp(armL, 0.95 + Math.sin(G.time * 9 + c.id) * 0.3, an.rel); }
    const by = c.y + hop - drop + (em ? 0 : Math.abs(Math.sin(c.walkPhase)) * 0.05 * c.walkAmt * (1 - an.air) - an.land * 0.07);   // a bounce in each step, a dip on landing
    // ---- the body: legs, hips and chest ----
    const sz = c.sz || 1;
    M.trs(base, c.x, by, c.z, mk ? 0 : -0.11 * an.lean, c.yaw + turn + bt, sz, sz, sz);   // a runner leans into it
    const hp = em ? 0 : c.pitch * 0.5;
    leg(-0.15, legL, an.air, lg, e); leg(0.15, legR, an.air, lg, e);
    const v1 = [tc[0] * 0.55, tc[1] * 0.55, tc[2] * 0.55], v2 = [tc[0] * 0.4, tc[1] * 0.4, tc[2] * 0.4];
    RD = 4;
    part(0, 1.12, 0, 0, 0, -0.2, 0, 0.5, 0.22, 0.3, lg[0], lg[1], lg[2], e);                                    // hips
    part(0, 1.12, 0, 0, 0, -0.03, 0, 0.47, 0.26, 0.27, tc[0] * 0.88, tc[1] * 0.88, tc[2] * 0.88, e);            // waist
    part(0, 1.12, 0, 0, 0, 0.2, 0, 0.58, 0.32, 0.32, tc[0], tc[1], tc[2], e);                                   // chest
    part(0, 1.12, 0, 0, 0, -0.27, 0, 0.53, 0.08, 0.33, 0.12, 0.12, 0.15, e);                                    // belt
    RD = 3; part(0, 1.12, 0, 0, 0, 0.345, 0, 0.6, 0.17, 0.3, tc[0], tc[1], tc[2], e);                           // the slope of the shoulders
    RD = 1;
    part(0, 1.12, 0, 0, 0, -0.27, -0.17, 0.1, 0.085, 0.03, 0.85, 0.72, 0.25, 0.3);                              // buckle
    part(0, 1.12, 0, 0, 0, 0.14, -0.165, 0.42, 0.36, 0.05, v1[0], v1[1], v1[2], e);                             // vest: front plate
    part(0, 1.12, 0, 0, 0, 0.14, 0.165, 0.42, 0.36, 0.05, v1[0], v1[1], v1[2], e);                              // back plate
    part(-0.17, 1.12, 0, 0, 0, 0.32, 0, 0.09, 0.05, 0.36, v2[0], v2[1], v2[2], e); part(0.17, 1.12, 0, 0, 0, 0.32, 0, 0.09, 0.05, 0.36, v2[0], v2[1], v2[2], e);   // shoulder straps
    part(0, 1.12, 0, 0, 0, 0.0, 0, 0.6, 0.06, 0.34, v2[0], v2[1], v2[2], e);                                    // the strap round the ribs
    for (let i = -1; i <= 1; i++) part(0, 1.12, 0, 0, i * 0.125, 0.03, -0.2, 0.1, 0.15, 0.05, v2[0], v2[1], v2[2], e);   // three magazine pouches
    part(0, 1.12, 0, 0, 0, 0.24, -0.195, 0.2, 0.06, 0.02, Math.min(1, tc[0] + 0.5), Math.min(1, tc[1] + 0.5), Math.min(1, tc[2] + 0.5), 0.6); // team light
    part(0.19, 1.12, 0, 0, 0, 0.26, -0.18, 0.07, 0.11, 0.05, 0.1, 0.1, 0.12, e); part(0.19, 1.12, 0, 0, 0, 0.35, -0.18, 0.015, 0.09, 0.015, 0.1, 0.1, 0.12, e);   // radio with its aerial
    part(-0.27, 1.12, 0, 0, 0, -0.29, -0.02, 0.07, 0.13, 0.14, 0.16, 0.16, 0.19, e); part(0.28, 1.12, 0, 0, 0, -0.34, 0.0, 0.06, 0.2, 0.13, 0.14, 0.14, 0.17, e);   // belt pouch and holster
    part(0, 1.12, 0, 0, 0, 0.06, 0.26, 0.4, 0.44, 0.15, tc[0] * 0.45, tc[1] * 0.45, tc[2] * 0.45, e);           // backpack
    part(0, 1.12, 0, 0, 0, 0.31, 0.25, 0.3, 0.08, 0.12, 0.2, 0.2, 0.24, e); part(0, 1.12, 0, 0, 0, -0.05, 0.345, 0.26, 0.16, 0.04, tc[0] * 0.32, tc[1] * 0.32, tc[2] * 0.32, e);   // its roll and pocket
    if (fit.owner) {   // the owner: a gold collar and belt, and a black cape with a gold hem and crown mark that lifts as they run
      part(0, 1.12, 0, 0, 0, 0.32, 0, 0.64, 0.05, 0.36, GOLDC[0], GOLDC[1], GOLDC[2], 0.5); part(0, 1.12, 0, 0, 0, -0.3, 0, 0.65, 0.04, 0.37, GOLDC[0], GOLDC[1], GOLDC[2], 0.5);
      const cr = -(0.14 + c.walkAmt * 0.45 + Math.sin(G.time * 3 + c.x) * 0.03);   // negative: the hem swings out behind
      part(0, 1.44, 0.33, cr, 0, -0.46, 0, 0.66, 0.92, 0.04, 0.09, 0.07, 0.13, e); part(0, 1.44, 0.33, cr, 0, -0.9, 0.004, 0.66, 0.06, 0.05, GOLDC[0], GOLDC[1], GOLDC[2], 0.5);
      part(0, 1.44, 0.33, cr, 0, -0.42, 0.024, 0.26, 0.07, 0.01, GOLDC[0], GOLDC[1], GOLDC[2], 0.7);
      for (let i = -1; i <= 1; i++) part(0, 1.44, 0.33, cr, i * 0.1, -0.34 + (i ? 0 : 0.03), 0.024, 0.06, i ? 0.1 : 0.16, 0.01, GOLDC[0], GOLDC[1], GOLDC[2], 0.7);
    }
    // ---- everything that follows the aim: head, arms and the gun ----
    if (mk) M.trs(base, c.x, by, c.z, 0, c.yaw + turn, sz, sz, sz);
    const hx0 = mk ? 0.05 : 0, hz0 = mk ? -0.05 : 0, hd = hp - (mk ? 0.07 : 0);   // a marksman leans the head onto the stock
    RD = 4; part(hx0, 1.46, hz0, hd * 0.4, 0, 0.02, 0.01, 0.17, 0.12, 0.17, sk[0] * 0.92, sk[1] * 0.92, sk[2] * 0.92, e);   // neck
    RD = 3; part(hx0, 1.46, hz0, hd, 0, 0.21, 0, 0.37, 0.41, 0.39, sk[0], sk[1], sk[2], e);                                  // head
    RD = 1; part(hx0, 1.46, hz0, hd, 0, 0.16, -0.2, 0.05, 0.07, 0.05, sk[0] * 0.94, sk[1] * 0.9, sk[2] * 0.88, e);          // nose
    part(hx0, 1.46, hz0, hd, 0, 0.085, -0.185, 0.11, 0.018, 0.02, sk[0] * 0.62, sk[1] * 0.5, sk[2] * 0.48, e);             // mouth
    if (fit.hat) {
      hat(fit.hat, hx0, hz0, hd, tc, e);
      if (fit.hat === 'tophat' || fit.hat === 'santa' || fit.hat === 'horns' || fit.hat === 'crown') for (let s = -1; s <= 1; s += 2) {   // eyes and brows
        part(hx0, 1.46, hz0, hd, s * 0.075, 0.245, -0.18, 0.055, 0.04, 0.03, 0.96, 0.96, 0.96, 0); part(hx0, 1.46, hz0, hd, s * 0.075, 0.245, -0.19, 0.028, 0.032, 0.02, 0.12, 0.1, 0.1, 0);
        part(hx0, 1.46, hz0, hd, s * 0.075, 0.285, -0.18, 0.075, 0.016, 0.03, sk[0] * 0.45, sk[1] * 0.38, sk[2] * 0.32, e);
      }
    } else {
      const hc2 = [tc[0] * 0.55 + 0.05, tc[1] * 0.55 + 0.05, tc[2] * 0.55 + 0.05];
      RD = 3; part(hx0, 1.46, hz0, hd, 0, 0.31, 0.015, 0.45, 0.31, 0.48, hc2[0], hc2[1], hc2[2], e);                          // helmet shell
      RD = 4; part(hx0, 1.46, hz0, hd, 0, 0.27, 0.015, 0.462, 0.05, 0.492, hc2[0] * 0.7, hc2[1] * 0.7, hc2[2] * 0.7, e);      // rim
      RD = 1; part(hx0, 1.46, hz0, hd, 0, 0.23, -0.2, 0.33, 0.095, 0.07, 0.1, 0.1, 0.12, e);                                  // goggles: frame
      part(hx0, 1.46, hz0, hd, 0, 0.23, -0.226, 0.29, 0.065, 0.03, tc[0], tc[1], tc[2], 0.7);                               // and a lens in the team colour
      RD = 4; part(hx0, 1.46, hz0, hd, 0, 0.235, 0.015, 0.458, 0.04, 0.488, 0.1, 0.1, 0.12, e); RD = 1;                     // goggle strap
      part(hx0, 1.46, hz0, hd, -0.2, 0.12, -0.02, 0.02, 0.22, 0.04, 0.1, 0.1, 0.12, e); part(hx0, 1.46, hz0, hd, 0.2, 0.12, -0.02, 0.02, 0.22, 0.04, 0.1, 0.1, 0.12, e);   // chin strap
      part(hx0, 1.46, hz0, hd, 0.12, 0.4, 0.2, 0.1, 0.07, 0.06, 0.16, 0.16, 0.19, e);                                        // a small box on the back of the helmet
    }
    RD = 1;
    const gun = TR.gunOf(c, c.wep.id), gs = 1.1, fin = gun === TR.GUNS[c.wep.id] ? c.loadout.skin : '', cb3 = c.wep.def && c.wep.def.throw ? null : TR.charmOn(gun, c.loadout.charm);
    if (fit.owner && G.time - (c.sparkT || 0) > 0.16) { c.sparkT = G.time; FX.puff(c.x + (Math.random() - 0.5) * 0.8, c.y + 0.2 + Math.random() * 1.7, c.z + (Math.random() - 0.5) * 0.8, 0, 0.5, 0, 0.9, 0.07, GOLDC, 1, -0.5); }   // gold sparkles around the owner
    if (mk) {
      if (gun.butt === undefined) gun.butt = Math.max.apply(null, gun.boxes.map((a) => a[2] + a[5] / 2));
      // the gun turns about the shoulder; its butt sits in the shoulder and the scope comes up to the eye
      const gx = 0.13, py = 1.5, oy = 1.64 - (gun.top - 0.04) * gs - py, gz = 0.07 - gun.butt * gs, ca = Math.cos(c.pitch), sa = Math.sin(c.pitch);
      for (const b of gun.boxes) pieces(fin, b, (a) => { const q = finish3(fin, a[6], a); part(gx, py, 0, c.pitch, a[0] * gs, oy + a[1] * gs, gz + a[2] * gs, a[3] * gs, a[4] * gs, a[5] * gs, q[0], q[1], q[2], a[7] || 0); });
      if (cb3) for (const a of cb3) part(gx, py, 0, c.pitch, a[0] * gs, oy + a[1] * gs, gz + a[2] * gs, a[3] * gs, a[4] * gs, a[5] * gs, a[6][0], a[6][1], a[6][2], a[7] || 0);
      // where each hand holds it: the grip, and under the barrel
      const ry = oy - 0.11 * gs, rz = gz + 0.07 * gs, ly = oy - 0.07 * gs, lz = gz - 0.3 * gs;
      const sx = 0.36 * Math.cos(bt), sz = -0.36 * Math.sin(bt);   // the shoulders turn with the body
      arm(sx, 1.34, sz, gx + 0.03, py + ry * ca - rz * sa, ry * sa + rz * ca, 0.5, -0.87, atc, e);
      arm(-sx, 1.34, -sz, gx - 0.03, py + ly * ca - lz * sa, ly * sa + lz * ca, -0.3, -0.95, atc, e);
      if (c.fireT > 0) {
        M.trs(m1, gx, py, 0, c.pitch, 0, 1, 1, 1); M.trs(m2, 0, oy + 0.02, gz + (gun.muzzle - 0.1) * gs, 0, 0, 0.3, 0.3, 0.3);
        M.mul(m3, base, m1); M.mul(m4, m3, m2); R.glow(m4, 1, 0.85, 0.4, 0.9); flashStar(oy + 0.02, gz + (gun.muzzle - 0.1) * gs);
      }
      return;
    }
    // Arms (build 64): round, with an elbow. Holding a gun, each hand goes to where it grips; otherwise the arm follows its angle.
    const hc = bare || em ? sk : GLOVE, armed3 = !em && !bare, ca = Math.cos(gp), sa = Math.sin(gp);
    const at = (s, a) => { const k = a + 0.32 * Math.cos(a), ey2 = 1.34 - 0.3 * Math.cos(a), ez = -0.3 * Math.sin(a); armDraw(s * 0.36, 1.34, 0, s * 0.37, ey2, ez, s * 0.36, ey2 - 0.3 * Math.cos(k), ez - 0.3 * Math.sin(k), atc, hc, e); };
    if (armed3) {
      const oneHand = c.wep.def.melee || c.wep.def.throw, ry = -0.1 * gs, rz = -0.47;
      arm(0.36, 1.34, 0, 0.23, 1.3 + ry * ca - rz * sa, ry * sa + rz * ca, 0.5, -0.87, atc, e, hc);
      if (oneHand || an.rel > 0.3) at(-1, oneHand ? 0.45 + c.pitch * 0.3 - sw * 0.4 : armL);
      else { const ly = -0.05 * gs, lz = -0.74; arm(-0.36, 1.34, 0, 0.15, 1.3 + ly * ca - lz * sa, ly * sa + lz * ca, -0.3, -0.95, atc, e, hc); }
    } else { at(-1, armL); at(1, armR); }
    const gz = -0.5 - gun.hand * gs;
    if (!em && !bare) for (const b of gun.boxes) pieces(fin, b, (a) => { const q = finish3(fin, a[6], a); part(0.2, 1.3, 0, gp, a[0] * gs, a[1] * gs, gz + a[2] * gs, a[3] * gs, a[4] * gs, a[5] * gs, q[0], q[1], q[2], a[7] || 0); });
    if (!em && !bare && cb3) for (const a of cb3) part(0.2, 1.3, 0, gp, a[0] * gs, a[1] * gs, gz + a[2] * gs, a[3] * gs, a[4] * gs, a[5] * gs, a[6][0], a[6][1], a[6][2], a[7] || 0);
    if (c.fireT > 0 && !bare) {
      M.trs(m1, 0.2, 1.3, 0, gp, 0, 1, 1, 1); M.trs(m2, 0, 0.02, gz + (gun.muzzle - 0.1) * gs, 0, 0, 0.28, 0.28, 0.28);
      M.mul(m3, base, m1); M.mul(m4, m3, m2); R.glow(m4, 1, 0.85, 0.4, 0.9); flashStar(0.02, gz + (gun.muzzle - 0.1) * gs);
    }
  }

  // The flash at the muzzle: a tongue of fire forwards and a cross of light, a little different every frame. (m3 = the gun's own space)
  function flashStar(y, z) {
    const r = 0.8 + Math.random() * 0.4;
    M.trs(m2, 0, y, z - 0.2, 0, 0, 0.09, 0.09, 0.62 * r); M.mul(m4, m3, m2); R.glow(m4, 1, 0.92, 0.6, 0.8);
    M.trs(m2, 0, y, z, 0, 0, 0.56 * r, 0.06, 0.06); M.mul(m4, m3, m2); R.glow(m4, 1, 0.8, 0.35, 0.55);
    M.trs(m2, 0, y, z, 0, 0, 0.06, 0.5 * r, 0.06); M.mul(m4, m3, m2); R.glow(m4, 1, 0.8, 0.35, 0.55);
  }

  function drawPads() {
    const gates = World.def.gates || [];
    for (const p of World.pads.concat(gates)) {
      const c = p.col, t = G.time * 2 + (p.pair || 0) * 2 + p.x;
      M.trs(m1, p.x, 1.4, p.z, 0, t, 1.1, 2.8, 1.1); R.glow(m1, c[0], c[1], c[2], 0.16 + 0.05 * Math.sin(t * 2));
      for (let i = 0; i < 3; i++) {
        const a = t + i * 2.094, y = 0.4 + ((G.time * 0.9 + i * 0.33) % 1) * 2.2;
        M.trs(m1, p.x + Math.cos(a) * 0.62, y, p.z + Math.sin(a) * 0.62, a, a, 0.14, 0.14, 0.14); R.glow(m1, c[0], c[1], c[2], 0.85);
      }
    }
  }

  // The gun in your hands. Aiming raises it so the top of the gun sits just under the crosshair.
  const smooth = (a, b, t) => { const k = TR.clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const SHELL = [0.8, 0.14, 0.12], BRASS = [0.9, 0.72, 0.25];
  const GUARD = TR.GUARD = [0.2, 1.3, -0.02, 0.06]; // katana guard stance: tilt, turn, shift right, shift up
  function drawViewmodel() {
    const p = G.player, w = p.wep;
    if (!p.alive || !w || G.phase === 'hub' || (w.def.scope && G.adsK > 0.8)) return;
    const remote = w.def.util === 'satchel' && !!p.satchel; // a satchel is out: you hold its remote
    const gun = remote ? TR.GUNS.detonator : TR.gunOf(p, w.id), k = G.adsK, bobX = Math.sin(p.walkPhase) * 0.012 * p.walkAmt, bobY = Math.abs(Math.cos(p.walkPhase)) * 0.012 * p.walkAmt;
    const ps0 = gun.pose || [0, 0, 0, 0]; // how a melee weapon is held: tilt up, turn in, shift
    // a reflecting katana is held sideways across your view as a guard, hilt low on the right and the tip up to the left
    G.guardK = (G.guardK || 0) + ((w.def.reflect && p.reflectT > 0 ? 1 : 0) - (G.guardK || 0)) * 0.25;
    const gk = w.def.reflect ? G.guardK : 0, ps = gk > 0.01 ? [TR.lerp(ps0[0], GUARD[0], gk), TR.lerp(ps0[1], GUARD[1], gk), GUARD[2] * gk, GUARD[3] * gk, ps0[4]] : ps0;
    let x = TR.lerp(0.24, 0, k) + bobX * (1 - k) + ps[2], y = TR.lerp(-0.22, -gun.top * 0.72 - 0.014, k) - bobY * (1 - k) + ps[3], z = TR.lerp(-0.5, -0.42, k) + p.kick * (w.def.melee ? -0.2 : 0.015) + p.charge * 0.14;   // a gun only nudges straight back a little when fired: it does not rise
    let rx = (w.def.melee ? -p.kick * 0.25 : p.charge * 0.5) + ps[0], ry = 0.03 * (1 - k) + ps[1] + (w.def.melee ? p.kick * 0.45 : 0);
    {
      // the weapon has weight: it trails behind a turn, leans when you strafe, floats in a jump, drops on landing and breathes when still
      const F = G.feel, h = 1 - k * 0.75;
      x += (F.sx * 0.55 + F.tilt * 0.01) * h; y += (-F.sy * 0.5 + F.air * 0.022 - F.dip * 0.05 + Math.sin(G.time * 1.7) * 0.0025) * h;
      ry += (F.sx * 1.3 - F.tilt * 0.035) * h; rx += (-F.sy * 1.1 - F.air * 0.06 + F.dip * 0.12) * h;
      if (!w.def.melee) { x -= F.run * 0.03; y -= F.run * 0.04 + Math.abs(Math.sin(p.walkPhase)) * 0.008 * F.run; ry += F.run * 0.42; rx -= F.run * 0.1; }
    }
    const armed = !w.def.throw || remote || (w.ammo > 0 && w.reloadT <= 0);
    // ---- reloading: the moving part gets an offset, a second hand does the work ----
    const rl = gun.rl, t = w.reloadT > 0 && rl ? 1 - w.reloadT / w.reloadMax : -1;
    let ox = 0, oy = 0, oz = 0, hidePart = false, hand2 = null, shell = null;
    if (t >= 0) {
      const hold = smooth(0, 0.12, t) * (1 - smooth(0.9, 1, t));          // gun is lifted and turned so you can see the work
      const part = rl.x || gun.boxes[rl.i[0]];
      rx += hold * 0.16; ry += hold * 0.62; x -= hold * 0.07; y += hold * 0.13; z -= hold * 0.1;
      if (rl.t === 'mag') {
        oy = t < 0.4 ? -smooth(0.14, 0.34, t) * 0.6 : -(1 - smooth(0.46, 0.74, t)) * 0.6;   // old magazine falls, new one comes up
        if (t >= 0.42 && t < 0.82) hand2 = [part[0], part[1] + oy - part[4] / 2 - 0.035, part[2]];
        y += smooth(0.74, 0.77, t) * (1 - smooth(0.77, 0.83, t)) * 0.022;                  // slapped home
        z += smooth(0.84, 0.88, t) * (1 - smooth(0.88, 0.95, t)) * 0.06;                   // bolt racked
      } else if (rl.t === 'shell') {
        const u = TR.clamp((t - 0.1) / 0.68, 0, 0.999) * 4, f = u % 1;                     // four shells, one at a time
        if (t > 0.1 && t < 0.78) {
          const sk = smooth(0, 0.7, f);
          shell = f < 0.78 ? [0, -0.075 - (1 - sk) * 0.34, -0.02 + (1 - sk) * 0.1] : null;
          hand2 = [0, -0.13 - (1 - sk) * 0.34, -0.02 + (1 - sk) * 0.1];
          y += smooth(0.7, 0.78, f) * (1 - smooth(0.78, 0.95, f)) * 0.012;
        }
        oz = smooth(0.82, 0.87, t) * (1 - smooth(0.87, 0.94, t)) * 0.11;                    // pump back and forward
      } else if (rl.t === 'cyl') {
        ox = -smooth(0.12, 0.24, t) * (1 - smooth(0.8, 0.9, t)) * 0.09;                    // swings out to the side
        rx += smooth(0.26, 0.34, t) * (1 - smooth(0.4, 0.48, t)) * 0.5;                    // tipped up to shake the empties out
        if (t >= 0.48 && t < 0.78) { const f = ((t - 0.48) / 0.1) % 1; hand2 = [part[0] + ox - 0.02, part[1] - 0.09 - Math.abs(Math.sin(f * Math.PI)) * 0.05, part[2] + 0.02]; shell = [hand2[0], hand2[1] + 0.05, hand2[2]]; }
      } else if (rl.t === 'front') {
        hidePart = t < 0.3;
        oz = -(1 - smooth(0.3, 0.72, t)) * 0.5;                                            // new rocket slides in from the front
        if (t >= 0.3 && t < 0.8) hand2 = [part[0], part[1] - part[4] / 2 - 0.04, part[2] + oz];
        z += smooth(0.72, 0.76, t) * (1 - smooth(0.76, 0.84, t)) * 0.04;
      }
    } else if (w.reloadT > 0) { const dip = Math.sin((1 - w.reloadT / w.reloadMax) * Math.PI); y -= dip * 0.2; rx -= dip * 0.7; }
    if (p.swapT > 0) { const sk = smooth(0, 0.3, p.swapT); y -= sk * 0.25; rx -= sk * 0.45; }   // the new weapon swings up into place
    const sc = 0.72 * (ps[4] || 1);
    M.trs(base, x, y, z - 0.1, rx, ry, sc, sc, sc);
    const tc = TR.TEAM_COL[0];
    // Long parts with a square end (barrels, tubes, scopes, drums, sleeves) are drawn as real round cylinders.
    const vbox = (a, r, g, b, e) => {
      const lo = Math.min(a[3], a[4]), hi = Math.max(a[3], a[4]), tube = a[5] >= hi * 1.7 && hi <= lo * 1.4 && hi <= 0.14 && !(e > 0.5), k = tube ? 1.1 : 1;
      M.trs(m1, a[0], a[1], a[2], 0, 0, a[3] * k, a[4] * k, a[5]); M.mul(m2, base, m1); R.vm(m2, r, g, b, e, tube);
    };
    // a round part of the hands and arms that can point any way (rx tips it up or down, ry turns it)
    const rvm = (x, y, z, rx, ry, sx, sy, sz, r, g, b, e) => { M.trs(m1, x, y, z, rx, ry, sx, sy, sz); M.mul(m2, base, m1); R.vm(m2, r, g, b, e, true); };
    const fin = remote || gun !== TR.GUNS[w.id] ? '' : p.loadout.skin;
    const still = (a) => { const q = finish3(fin, a[6], a); vbox(a, q[0], q[1], q[2], a[7] || 0); };
    const moved = (b) => pieces(fin, b, (a) => { const q = finish3(fin, a[6], a); vbox([a[0] + ox, a[1] + oy, a[2] + oz, a[3], a[4], a[5]], q[0], q[1], q[2], a[7] || 0); });
    if (armed) gun.boxes.forEach((a, i) => {
      if (t >= 0 && rl.i.includes(i)) { if (!hidePart) moved(a); } else pieces(fin, a, still);
    });
    // the charm swings a little as you walk
    const cb = armed && !remote && !w.def.throw ? TR.charmOn(gun, p.loadout.charm) : null;
    if (cb) { const sw = Math.sin(G.time * 2.6) * 0.1 + Math.sin(p.walkPhase) * 0.3 * p.walkAmt; for (const a of cb) vbox([a[0], a[1], a[2] + sw * a[8], a[3], a[4], a[5]], a[6][0], a[6][1], a[6][2], a[7] || 0); }
    if (armed && gun.fx) skinFx(gun, G.time, (x, y, z, sx, sy, sz, r, g, b, e) => vbox([x, y, z, sx, sy, sz], r, g, b, e));   // fire, sparks and the rest on special skins
    if (t >= 0 && rl.x && oy < -0.01) moved(rl.x);
    if (shell) { vbox([shell[0], shell[1], shell[2], 0.032, 0.032, 0.07], SHELL[0], SHELL[1], SHELL[2], 0); vbox([shell[0], shell[1], shell[2] + 0.04, 0.034, 0.034, 0.016], BRASS[0], BRASS[1], BRASS[2], 0); }
    if (hand2) {
      vbox([hand2[0], hand2[1], hand2[2], 0.078, 0.072, 0.1], 0.13, 0.13, 0.15, 0);
      vbox([hand2[0], hand2[1] + 0.03, hand2[2] - 0.03, 0.082, 0.03, 0.04], 0.2, 0.2, 0.23, 0);
      rvm(hand2[0] - 0.02, hand2[1] - 0.08, hand2[2] + 0.04, 1.25, 0.1, 0.095, 0.095, 0.07, 0.1, 0.1, 0.12, 0);
      rvm(hand2[0] - 0.045, hand2[1] - 0.3, hand2[2] + 0.1, 1.25, 0.1, 0.11, 0.11, 0.42, tc[0] * 0.8, tc[1] * 0.8, tc[2] * 0.8, 0);
    }
    if (!gun.noHand) {
      // your right hand: a dark glove with four fingers wrapped round the grip and a thumb, a cuff, and a sleeve in your team colour
      const hz = gun.hand + 0.02, GL = [0.13, 0.13, 0.15], GL2 = [0.2, 0.2, 0.23];
      vbox([0.012, -0.11, hz + 0.012, 0.074, 0.1, 0.07], GL[0], GL[1], GL[2], 0);                                  // palm
      for (let i = 0; i < 4; i++) vbox([-0.03, -0.075 - i * 0.024, hz - 0.03, 0.05, 0.021, 0.05], i % 2 ? GL[0] : GL2[0], i % 2 ? GL[1] : GL2[1], i % 2 ? GL[2] : GL2[2], 0);   // fingers
      vbox([0.046, -0.07, hz - 0.018, 0.024, 0.03, 0.07], GL2[0], GL2[1], GL2[2], 0);                               // thumb
      vbox([0.012, -0.072, hz + 0.05, 0.06, 0.02, 0.03], 0.3, 0.3, 0.34, 0);                                       // knuckle guard
      rvm(0.04, -0.15, hz + 0.09, 0.3, 0.16, 0.1, 0.1, 0.07, 0.1, 0.1, 0.12, 0);                                // cuff
      rvm(0.085, -0.24, hz + 0.32, 0.3, 0.16, 0.115, 0.115, 0.5, tc[0] * 0.8, tc[1] * 0.8, tc[2] * 0.8, 0);     // sleeve
      // your left hand holds a long gun under the barrel (it lets go while you reload)
      if (armed && !hand2 && !(t >= 0) && !(w.reloadT > 0) && !w.def.melee && !w.def.throw && gun.muzzle !== undefined && gun.hand - gun.muzzle > 0.42) {
        if (gun.foreY === undefined) {
          const fz = gun.hand - 0.27; let lo = 0.05;
          for (const a of gun.boxes) if (Math.abs(a[0]) < 0.05 && Math.abs(a[2] - fz) < a[5] / 2 + 0.03 && a[1] > -0.09 && a[4] < 0.14) lo = Math.min(lo, a[1] - a[4] / 2);
          gun.foreY = lo > 0.04 ? -0.03 : lo;
        }
        const fz = gun.hand - 0.27, fy = gun.foreY - 0.028;
        vbox([0, fy, fz, 0.085, 0.05, 0.1], GL[0], GL[1], GL[2], 0);
        for (let i = 0; i < 4; i++) vbox([0.04, fy + 0.03, fz - 0.036 + i * 0.024, 0.022, 0.06, 0.021], i % 2 ? GL[0] : GL2[0], i % 2 ? GL[1] : GL2[1], i % 2 ? GL[2] : GL2[2], 0);
        vbox([-0.042, fy + 0.03, fz - 0.01, 0.022, 0.055, 0.03], GL2[0], GL2[1], GL2[2], 0);
        rvm(-0.05, fy - 0.045, fz + 0.075, 0.47, -0.59, 0.095, 0.095, 0.08, 0.1, 0.1, 0.12, 0);
        rvm(-0.17, fy - 0.16, fz + 0.27, 0.47, -0.59, 0.11, 0.11, 0.46, tc[0] * 0.8, tc[1] * 0.8, tc[2] * 0.8, 0);
      }
    }
    if (gk > 0.3) {
      // a soft glint runs along the guarding blade; a white star flashes where a shot is turned back
      const since = G.time - (p.reflectHitT || -9), gl = 0.35 + 0.15 * Math.sin(G.time * 10);
      vbox([0, 0.012, -0.42, 0.014, 0.012, 0.72], 0.7 + gl * 0.3, 0.95, 1, gl);
      if (since < 0.22) {
        const f = 1 - since / 0.22, len = 0.16 + 0.3 * f, zc = -0.36 - ((p.reflectHitT * 7.3) % 1) * 0.3;
        vbox([0, -0.01, zc, 0.02, len, 0.02], 1, 1, 1, 1); vbox([0, -0.01, zc, 0.02, 0.02, len], 1, 1, 1, 1);
        vbox([0, -0.01, zc, 0.03, len * 0.3, len * 0.3], 0.8, 0.95, 1, 1);
      }
    }
    if (w.def.fx && p.kick > 0.08) for (let i = 1; i <= 4; i++) vbox([-0.07 * i * p.kick, 0.02 * i, -0.2 - 0.03 * i, 0.012, 0.05, 0.3], 0.78, 0.45, 1, 1); // purple trail behind the blade
    if (p.fireT > 0) {
      const s = 0.09 + Math.random() * 0.06; vbox([0, 0.02, gun.muzzle - 0.04, s, s, s], 1, 0.9, 0.5, 1);
      vbox([0, 0.02, gun.muzzle - 0.15, 0.04, 0.04, 0.26], 1, 0.95, 0.7, 1); vbox([0, 0.02, gun.muzzle - 0.05, s * 2.4, 0.026, 0.026], 1, 0.8, 0.35, 1); vbox([0, 0.02, gun.muzzle - 0.05, 0.026, s * 2.4, 0.026], 1, 0.8, 0.35, 1);
    }
  }

  // ---------- the weapon viewer: the picked weapon, big, in the middle of the screen, turning slowly ----------
  // ---------- live effects on special skins: fire, sparks, bubbles, snow and stars that move on the weapon ----------
  // Nothing is stored: every little piece is worked out from the clock, so it costs almost nothing and looks the same in the viewer and in the hand.
  const fxH = (i) => { const v = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
  function skinFx(gun, t, emit) {
    let A = gun.fxA;
    if (!A) {
      const bx = gun.boxes.filter((a) => !(a[5] >= 0.45 && a[3] >= 0.1 && a[4] >= 0.1) && !(a[7] > 0.5) && a[3] * a[4] * a[5] > 0.00002);   // not the sleeves, not the tiny glowing bits
      let back = bx[0], vol = 0;
      for (const a of bx) { vol += a[3] * a[5] + 0.0004; if (a[2] + a[5] / 2 > back[2] + back[5] / 2) back = a; }
      A = gun.fxA = [];
      for (let i = 0; i < (gun.fxBig ? 24 : 18); i++) {
        let b = bx[0], u = fxH(i + 7) * vol;
        for (const a of bx) { u -= a[3] * a[5] + 0.0004; b = a; if (u <= 0) break; }                   // bigger tops get more pieces
        A.push(gun.fxBack ? [back[0] + (fxH(i + 31) - 0.5) * back[3] * 0.7, back[1] + (fxH(i + 53) - 0.5) * back[4] * 0.7, back[2] + back[5] / 2, 0, b]
          : [b[0] + (fxH(i + 31) - 0.5) * b[3] * 0.9, b[1] + b[4] / 2, b[2] + (fxH(i + 53) - 0.5) * b[5] * 0.92, (fxH(i + 77) < 0.5 ? -1 : 1) * (b[3] / 2 + 0.006), b]);
      }
    }
    const k = gun.fx;
    for (let i = 0; i < A.length; i++) {
      const a = A[i], h = fxH(i), h2 = fxH(i + 200);
      if (k === 'fire') {
        const big = gun.fxBig ? 1.12 : 1, f = (t * (1.1 + h * 0.9) + h2) % 1, s = (1 - f) * (0.022 + h * 0.018) * big, w = Math.sin(t * 9 + i * 2.1) * 0.008 * f;
        const g = (gun.fxBig ? 0.68 : 0.85) - f * (gun.fxBig ? 0.66 : 0.8), bl = Math.max(0, (gun.fxBig ? 0.08 : 0.25) - f * 0.9);
        if (gun.fxBack) emit(a[0] + w, a[1] + f * 0.03, a[2] + f * 0.2, s, s, s * 1.5, 1, g, bl, 1);
        else emit(a[0] + w, a[1] + f * 0.1 * big + s * 0.3, a[2] + f * 0.03, s, s * 1.5, s, 1, g, bl, 1);
        if (gun.fxBig && i % 5 === 0) { const e = (t * (0.5 + h * 0.4) + h) % 1; emit(a[0] + Math.sin(t * 4 + i) * 0.03 * e, a[1] + 0.05 + e * 0.28, a[2] + e * 0.06, 0.007, 0.007, 0.007, 1, 0.75 - e * 0.4, 0.15, 1 - e); }   // embers that float up
      } else if (k === 'spark') {
        if (i > 9) continue;
        const tick = Math.floor(t * 11 + h * 7), on = fxH(tick * 3.7 + i * 13);
        if (on > 0.3) continue;
        const b = a[4], jx = fxH(tick + i * 5), jz = fxH(tick * 1.7 + i * 9), len = 0.03 + jx * 0.05, c = gun.fxCol || [0.6, 0.95, 1];
        emit(b[0] + a[3], b[1] + (jx - 0.5) * b[4], b[2] + (jz - 0.5) * b[5], 0.006, jx < 0.5 ? len : 0.008, jx < 0.5 ? 0.008 : len, c[0], c[1], c[2], 1);
        emit(b[0] + (jz - 0.5) * b[3], b[1] + b[4] / 2 + 0.008, b[2] + (jx - 0.5) * b[5], jz < 0.5 ? len * 0.7 : 0.007, 0.007, jz < 0.5 ? 0.007 : len * 0.7, 1, 1, 0.8, 1);
      } else if (k === 'bubble') {
        if (i > 11) continue;
        const f = (t * (0.35 + h * 0.3) + h2) % 1, s = 0.012 + f * 0.02 * (0.6 + h), pop = f > 0.9 ? (1 - f) * 10 : 1, c = gun.fxCol || [0.55, 1, 0.3];
        emit(a[0] + Math.sin(t * 3 + i) * 0.012, a[1] + f * 0.13 + s / 2, a[2], s * pop, s * pop, s * pop, c[0], c[1], c[2], 0.75);
      } else if (k === 'snow') {
        if (i > 12) continue;
        const f = (t * (0.3 + h * 0.25) + h2) % 1, b = a[4], s = 0.012 + h * 0.008;
        emit(a[0] + a[3] * 1.5 * (h2 - 0.3) + Math.sin(t * 2 + i) * 0.015, b[1] - b[4] / 2 - f * 0.16, a[2], s, s, s, 0.9, 0.97, 1, 0.8 * (1 - f));
      } else {                                                                                       // star: twinkles that sit just off the weapon
        if (i > 11) continue;
        const tw = Math.max(0, Math.sin(t * (2 + h * 2.5) + i * 1.9)), s = 0.05 * tw * (0.5 + h), c = gun.fxCol ? gun.fxCol : h2 < 0.5 ? [1, 1, 1] : [1, 0.85, 0.35];
        if (s < 0.004) continue;
        const x = a[4][0] + a[3] * (1.4 + h2), y = a[1] - a[4][4] * h + 0.02, z = a[2];
        emit(x, y, z, 0.006, s, s * 0.22, c[0], c[1], c[2], 1); emit(x, y, z, 0.006, s * 0.22, s, c[0], c[1], c[2], 1);
      }
    }
  }
  function drawInspect() {
    const v = wv, pk = v.peek && TR.SKINS[v.peek], sk = (S().wskins || {})[v.id], k = pk && pk.wep === v.id ? pk : sk && ownsSkin(sk) && TR.SKINS[sk], gun = TR.GUNS[k && k.wep === v.id ? k.model : v.id];   // a skin you point at is shown before you buy it
    const now = performance.now() / 1000, dt = Math.min(0.1, now - (v.t || now)); v.t = now;
    if (!v.drag) v.ang += dt * 0.55;
    if (!gun || !gun.boxes || !gun.boxes.length) return;
    let bb = gun.bb;
    if (!bb) {
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9, z0 = 9, z1 = -9;
      for (const a of gun.boxes) { x0 = Math.min(x0, a[0] - a[3] / 2); x1 = Math.max(x1, a[0] + a[3] / 2); y0 = Math.min(y0, a[1] - a[4] / 2); y1 = Math.max(y1, a[1] + a[4] / 2); z0 = Math.min(z0, a[2] - a[5] / 2); z1 = Math.max(z1, a[2] + a[5] / 2); }
      bb = gun.bb = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.max(z1 - z0, (y1 - y0) * 1.9, (x1 - x0) * 1.9, 0.5)];
    }
    const sc = 0.78 / bb[3], fin = gun === TR.GUNS[v.id] ? S().skin : '';
    M.trs(base, 0, 0.05, -1.05, v.tilt, Math.PI / 2 + v.ang, sc, sc, sc);
    const put = (x, y, z, sx, sy, sz, r, g, b, e) => {
      const lo = Math.min(sx, sy), hi = Math.max(sx, sy), tube = sz >= hi * 1.7 && hi <= lo * 1.4 && hi <= 0.14 && !(e > 0.5), q = tube ? 1.1 : 1;
      M.trs(m1, x - bb[0], y - bb[1], z - bb[2], 0, 0, sx * q, sy * q, sz); M.mul(m2, base, m1); R.vm(m2, r, g, b, e, tube);
    };
    const one = (a) => { const c = finish3(fin, a[6], a); put(a[0], a[1], a[2], a[3], a[4], a[5], c[0], c[1], c[2], a[7] || 0); };
    for (const a of gun.boxes) pieces(fin, a, one);
    const cb = TR.WEAPONS[v.id].throw ? null : TR.charmOn(gun, S().charm);
    if (cb) { const sw = Math.sin(now * 2.6) * 0.1; for (const a of cb) put(a[0], a[1], a[2] + sw * a[8], a[3], a[4], a[5], a[6][0], a[6][1], a[6][2], a[7] || 0); }
    if (gun.fx) skinFx(gun, now, put);
  }

  // ---------- weather: small things drifting through the air, different on every map ----------
  const WEATHER = {
    snow: { n: 170, cols: [[1, 1, 1]], size: 0.07, fall: 1.7, drift: 0.8, glow: 0 },
    confetti: { n: 130, cols: [[1, 0.32, 0.3], [1, 0.84, 0.25], [0.35, 0.95, 0.5], [0.35, 0.7, 1], [0.9, 0.5, 1]], size: 0.07, fall: 0.9, drift: 0.9, glow: 0 },
    dust: { n: 60, cols: [[1, 0.95, 0.8]], size: 0.04, fall: 0.07, drift: 0.4, glow: 0.45 },
    sparks: { n: 90, cols: [[0.3, 1, 0.95], [1, 0.35, 0.9], [0.7, 0.45, 1]], size: 0.06, fall: -0.35, drift: 0.35, glow: 0.9 },
    sparkle: { n: 50, cols: [[0.75, 0.88, 1], [1, 1, 1]], size: 0.05, fall: -0.12, drift: 0.3, glow: 0.6 },
    motes: { n: 46, cols: [[1, 0.97, 0.85]], size: 0.028, fall: 0.05, drift: 0.55, glow: 0.3 },   // dust in the air where there is no other weather
    rain: { n: 230, cols: [[0.6, 0.72, 0.95], [0.72, 0.8, 1]], size: 0.02, fall: 17, drift: 0.04, glow: 0, tall: 17 }
  };
  // the sky of the match that is on (time of day and weather can be picked for matches against bots)
  const envNow = () => (G.env && G.envDef === World.def ? G.env : World.def.env);
  const flakes = [];
  function drawWeather() {
    const w = WEATHER[envNow().weather] || (R.lights > 0 && !World.big ? WEATHER.motes : null);
    if (!w) return;
    const cam = G.cam, t = G.time, B = 15, H = 11, wrap = (v, m) => ((v % m) + m) % m;
    while (flakes.length < w.n) flakes.push([Math.random() * 2 * B, Math.random() * H, Math.random() * 2 * B, Math.random() * 6.283]);
    for (let i = 0; i < w.n; i++) {
      // each flake has its own place in the world; the cloud of them wraps round so it always surrounds the camera
      const q = flakes[i], c = w.cols[i % w.cols.length];
      const x = cam.x + wrap(q[0] + Math.sin(t * 0.5 + q[3]) * w.drift - cam.x, 2 * B) - B, z = cam.z + wrap(q[2] + Math.cos(t * 0.4 + q[3]) * w.drift - cam.z, 2 * B) - B;
      const y = wrap(q[1] - t * w.fall * (0.7 + (i % 5) * 0.12), H) + 0.05, s = w.size * (0.7 + (i % 4) * 0.2);
      if (Math.abs(x) > World.hx + 3 || Math.abs(z) > World.hz + 3) continue;
      if (w.tall) M.trs(m1, x, y, z, 0, 0, s, s * w.tall, s); else M.trs(m1, x, y, z, t + q[3], t * 0.7 + q[3], s, s, s);
      if (w.glow) R.glow(m1, c[0], c[1], c[2], w.glow * (0.6 + 0.4 * Math.sin(t * 2 + q[3] * 5))); else R.box(m1, c[0], c[1], c[2], 0.35);
    }
  }

  function draw() {
    R.begin();
    if (wv) {   // the weapon viewer: only the empty room behind the weapon, nothing walking through the picture
      TR.Pol.shadows(); if (World.panes.length || World.deep) World.drawGlass(G.cam);
      drawInspect(); R.render(G.cam, TR.Plus.env(envNow(), 0)); return;
    }
    drawPads(); drawWeather();
    if (G.pows && G.pows.length) drawPows();
    if (G.podium) drawPodium();
    for (const c of G.chars) {
      if (!c.alive || c.veh || c.ride) continue;
      if (c.prop) TR.Modes.drawProp(c);            // a hider looks like a crate, a barrel or a cone
      else if (c.boss) TR.Modes.drawBoss(c);
      else if (!(c === G.player && G.inMatch && !c.emote && !G.replay)) drawChar(c);
    }
    TR.Veh.draw(); if (G.inMatch) { TR.More.draw(); TR.Team.draw(); }
    TR.Plus.draw(); TR.Fun.draw(); TR.Party.draw();
    TR.Phys.draw(); FX.draw(); TR.Pol.shadows(); if (World.panes.length || World.deep) World.drawGlass(G.cam);
    if (G.inMatch) { TR.Nades.draw(G.player); if (!G.player.emote && !G.player.veh && !G.podium && !G.replay && !G.player.prop && !G.player.ride) drawViewmodel(); }
    R.render(G.cam, TR.Sub.env(TR.Plus.env(envNow(), G.paused ? 0 : G.dt || 0), G.cam));
  }

  // ---------- HUD ----------
  const pr = { x: 0, y: 0, ok: false }, tagPool = [], gateTags = [], zoneTags = [];
  function pips(el, n, total) {
    const key = n + '/' + total;
    if (el._v === key) return;
    el._v = key;
    let h = '';
    for (let i = 0; i < total; i++) h += '<span' + (i < n ? ' class="on"' : '') + '></span>';
    el.innerHTML = h;
  }
  function rangeHud() {
    const s = G.rangeStat, ft = TR.Fun.rangeText();
    setText($('rangeTitle'), ft ? ft.title : 'SHOOTING RANGE');
    if (ft) { setText($('rangeTxt'), ft.text); return; }
    if (!s) return;
    while (s.hits.length && G.time - s.hits[0].t > 3) s.hits.shift();
    let sum = 0;
    for (const h of s.hits) sum += h.amt;
    setText($('rangeTxt'), 'Last hit ' + Math.round(s.lastRef ? s.lastRef.amt : 0) + '  |  Damage per second ' + Math.round(sum / 3) + '  |  Total ' + Math.round(s.total).toLocaleString('en-US') + '  |  Knockouts ' + s.kills);
  }
  function hud(dt) {
    const p = G.player, w = p.wep;
    TR.Veh.hud(); powHud(p); TR.More.hud(); TR.Fun.hud(); TR.All.hud(); TR.Party.hud();
    const hub = G.phase === 'hub' || G.phase === 'range';
    if (hub) { hudBody(dt, p, w); if (G.phase === 'range') rangeHud(); TR.Pol.hud(); return; }
    $('top').classList.toggle('alt', G.rule !== 'ko');
    if (G.rule !== 'ko') { modeHud(); hudBody(dt, p, w); minimap(); return; }
    setText($('topL'), 'BLUE'); setText($('topR'), 'RED');
    pips($('pipsB'), G.wins[0], G.all ? 1 : WIN_ROUNDS); pips($('pipsR'), G.wins[1], G.all ? 1 : WIN_ROUNDS);
    setText($('roundLbl'), G.all ? 'ALL IN ONE  -  ONE ROUND' : 'ROUND ' + G.round + '  -  FIRST TO ' + WIN_ROUNDS);
    const t = Math.max(0, Math.ceil(G.roundT));
    setText($('timer'), ((t / 60) | 0) + ':' + String(t % 60).padStart(2, '0'));
    const a0 = aliveCount(0), a1 = aliveCount(1), n0 = teamSize(0), n1 = teamSize(1), mine = $('koMine'), theirs = $('koEnemy');
    setText(mine, 'Blue alive: ' + a0 + ' / ' + n0); setText(theirs, 'Red alive: ' + a1 + ' / ' + n1);
    mine.className = a0 * n1 > a1 * n0 ? 'good' : ''; theirs.className = a1 * n0 > a0 * n1 ? 'warn' : '';
    hudBody(dt, p, w);
    minimap();
  }
  // The part of the HUD shared by matches and the lobby: health, ammo, hit feedback, messages and labels.
  function hudBody(dt, p, w) {
    setText($('hpNum'), Math.ceil(p.hp).toLocaleString('en-US'));
    const hpK = TR.clamp(p.hp / p.maxHp, 0, 1), fill = $('hpFill');
    fill.style.width = (hpK * 100).toFixed(0) + '%'; fill.style.background = hpK > 0.5 ? '#4be37a' : hpK > 0.25 ? '#ffd23f' : '#ff5a4d';
    if (w) {
      setText($('ammoNum'), w.def.melee ? '' : String(w.ammo)); const stabIn = w.def.backstab ? (G.player.stabAt || 0) - G.time : 0;
      const refIn = (G.player.reflectAt || 0) - G.time;
      const E = I.touch ? '' : 'E ';
      setText($('ammoMag'), w.def.backstab ? (stabIn > 0 ? E + 'BACKSTAB ' + stabIn.toFixed(1) + 's' : E + 'BACKSTAB READY')
        : w.def.reflect ? (G.player.reflectT > 0 ? 'REFLECTING ' + G.player.reflectT.toFixed(1) + 's' : refIn > 0 ? E + 'REFLECT in ' + refIn.toFixed(1) + 's' : E + 'REFLECT READY')
        : w.def.melee ? 'MELEE' : ' / ' + w.def.mag);
      setText($('wepName'), w.def.util === 'satchel' && p.satchel ? (I.touch ? 'TAP FIRE TO SET IT OFF' : 'CLICK TO SET IT OFF') : w.reloadT > 0 ? (w.def.throw ? 'RECHARGING...' : 'RELOADING...') : w.def.name.toUpperCase());
      setText($('cash'), cash(S().money || 0));
      const sl = $('slots');
      if (sl.children.length !== p.weapons.length) sl.innerHTML = p.weapons.map(() => '<span></span>').join('');
      p.weapons.forEach((x, i) => { const el = sl.children[i]; el.className = p.cur === i ? 'on' : ''; setText(el, (i + 1) + ' ' + x.def.kind); });
      if (I.touch) touchHud(p, w);
      show('reloadBar', w.reloadT > 0 && p.alive);
      if (w.reloadT > 0) $('reloadBar').firstChild.style.width = ((1 - w.reloadT / w.reloadMax) * 100).toFixed(0) + '%';
      const scoped = p.alive && w.def.scope && G.adsK > 0.8;
      show('scope', scoped); show('cross', p.alive && !scoped);
    }
    G.hurtT = Math.max(0, G.hurtT - dt); G.hitT = Math.max(0, G.hitT - dt); G.flashT = Math.max(0, G.flashT - dt);
    $('hurt').style.opacity = Math.min(1, G.hurtT * 2 + (hpK < 0.3 && p.alive ? 0.35 : 0));
    $('dmgdir').style.opacity = Math.min(1, G.hurtT * 2.5); $('dmgdir').style.transform = 'rotate(' + (-G.hurtYaw).toFixed(3) + 'rad)';
    const hm = $('hitm'); hm.style.opacity = Math.min(1, G.hitT * 8); hm.className = G.koT > G.time ? 'ko' : G.hitHead ? 'head' : ''; if (G.koT > G.time) hm.style.opacity = 1;
    $('flash').style.opacity = G.flashT * 2;
    if (G.toastT > 0) { G.toastT -= dt; if (G.toastT <= 0) $('toast').style.opacity = 0; }
    const cd = G.phase === 'countdown' && G.phaseT <= 3 && G.phaseT > 0;
    show('count', cd); if (cd) setText($('count'), String(Math.ceil(G.phaseT)));
    if (G.helpT > 0) { G.helpT -= dt; if (G.helpT <= 0) show('help', false); }
    const tab = !!I.keys.Tab;
    if (tab !== G.boardOn) { G.boardOn = tab; show('board', tab); }
    if (tab && (G.boardT = (G.boardT || 0) - dt) <= 0) { G.boardT = 0.4; $('board').innerHTML = scoreTable(); }
    if (I.free && freeHintT > 0) freeHintT -= dt;
    show('clickhint', I.free && freeHintT > 0);
    tags();
  }

  const dnumPool = [];
  function tags() {
    const cam = G.cam, box = $('tags');
    let n = 0;
    for (const c of G.chars) {
      if (c === G.player || !c.alive || c.ride || (c.prop && TR.foe(G.player, c))) continue;
      if (World.noSea || (c.veh && c.veh.crew && (c.veh === G.player.veh || c.veh.crew[0] !== c))) continue;   // (one name for a whole submarine crew, and none for your own crew mates)
      const dist = Math.hypot(c.x - cam.x, c.z - cam.z);
      const radar = (G.player.radarT > G.time && dist < 220) || (G.adm('wall') && G.inMatch && G.phase !== 'hub');   // (a radar scan shows rivals through walls)
      if (TR.foe(G.player, c) && !radar && (dist > 55 || !World.clear(cam.x, cam.y, cam.z, c.x, c.y + 1.5, c.z))) continue;
      R.project(c.x, c.y + (c.boss ? 5.5 : c.prop ? 1.3 : 2.15), c.z, pr);
      if (!pr.ok) continue;
      let el = tagPool[n];
      if (!el) { el = tagPool[n] = document.createElement('div'); el.innerHTML = '<span></span><em></em><div class="bar"><i></i></div>'; box.appendChild(el); }
      n++;
      el.style.display = ''; el.className = 'ntag ' + (c.team === 0 ? 'b' : 'r');
      const ttl = TR.More.titleTxt(c);
      setText(el.firstChild, crown(c) + c.name + (ttl ? '  ' + ttl : '')); setText(el.children[1], c.sayT > G.time ? c.sayTxt : '');
      el.lastChild.firstChild.style.width = (TR.clamp(c.hp / c.maxHp, 0, 1) * 100).toFixed(0) + '%';
      el.style.transform = 'translate(' + pr.x.toFixed(0) + 'px,' + pr.y.toFixed(0) + 'px) translate(-50%,-100%)';
      el.style.opacity = dist > 35 ? 0.6 : 1;
    }
    for (let i = n; i < tagPool.length; i++) tagPool[i].style.display = 'none';
    const dn = G.dnums;
    for (let i = dn.length - 1; i >= 0; i--) if (G.time - dn[i].t > 0.9) dn.splice(i, 1);
    dn.forEach((d, i) => {
      let el = dnumPool[i];
      if (!el) { el = dnumPool[i] = document.createElement('div'); box.appendChild(el); }
      const k = (G.time - d.t) / 0.9;
      R.project(d.x, d.y + k * 0.9, d.z, pr);
      if (!pr.ok) { el.style.display = 'none'; return; }
      el.style.display = ''; el.className = 'dnum' + (d.cls ? ' ' + d.cls : '');
      setText(el, d.txt || String(Math.round(d.amt)));
      el.style.opacity = k < 0.6 ? 1 : ((1 - k) / 0.4).toFixed(2);
      el.style.transform = 'translate(' + (pr.x + d.ox).toFixed(0) + 'px,' + pr.y.toFixed(0) + 'px) translate(-50%,-100%) scale(' + (1 + Math.max(0, 0.2 - k) * 2.5).toFixed(2) + ')';
    });
    for (let i = dn.length; i < dnumPool.length; i++) dnumPool[i].style.display = 'none';
    const gates = ((G.phase === 'hub' || G.phase === 'range') && World.def.gates) || [];
    gates.forEach((g, i) => {
      let el = gateTags[i];
      if (!el) { el = gateTags[i] = document.createElement('div'); el.className = 'gtag'; el.innerHTML = '<b></b><span></span>'; box.appendChild(el); }
      R.project(g.x, g.pvp ? 4.6 : 2.9, g.z, pr);
      if (!pr.ok) { el.style.display = 'none'; return; }
      const locked = g.pvp && !pvpOpen();
      el.style.display = ''; el.style.color = 'rgb(' + g.col.map((v) => (v * 255) | 0).join(',') + ')';
      setText(el.firstChild, g.loadout ? 'LOADOUT' : g.range ? 'RANGE' : g.exit ? 'LOBBY' : g.pvp ? (locked ? 'PVP (locked)' : 'PLAY ONLINE') : g.drill ? TR.Fun.drillLabel(g.drill) : g.label || g.mode);
      setText(el.lastChild, g.pvp ? (locked ? S().botWins + ' / ' + PVP_WINS + ' bot wins' : 'Rooms with friends') : g.tip);
      // far labels are smaller and lose their second line, so a room full of gates stays readable
      const gd = Math.hypot(g.x - G.player.x, g.z - G.player.z), gk = TR.clamp(7.5 / gd, 0.5, 1);
      el.lastChild.style.display = gd > 9 ? 'none' : '';
      el.style.zIndex = String(100 - Math.round(gd));
      el.style.transform = 'translate(' + pr.x.toFixed(0) + 'px,' + pr.y.toFixed(0) + 'px) translate(-50%,-100%) scale(' + gk.toFixed(2) + ')';
    });
    for (let i = gates.length; i < gateTags.length; i++) gateTags[i].style.display = 'none';
    // Capture the Zones: a letter floats over each zone
    const zl = TR.Team.labels();
    zl.forEach((z, i) => {
      let el = zoneTags[i];
      if (!el) { el = zoneTags[i] = document.createElement('div'); el.className = 'gtag ztag'; el.innerHTML = '<b></b><span></span>'; box.appendChild(el); }
      R.project(z.x, z.y, z.z, pr);
      if (!pr.ok) { el.style.display = 'none'; return; }
      const zd = Math.hypot(z.x - G.player.x, z.z - G.player.z);
      el.style.display = ''; el.style.color = 'rgb(' + z.col.map((v) => (v * 255) | 0).join(',') + ')';
      setText(el.firstChild, z.txt); setText(el.lastChild, z.sub + '  ' + Math.round(zd) + ' m');
      el.style.transform = 'translate(' + pr.x.toFixed(0) + 'px,' + pr.y.toFixed(0) + 'px) translate(-50%,-100%) scale(' + TR.clamp(14 / zd, 0.6, 1).toFixed(2) + ')';
    });
    for (let i = zl.length; i < zoneTags.length; i++) zoneTags[i].style.display = 'none';
    TR.Plus.tags(); TR.Fun.tags();
  }

  function minimap() {
    const cv = $('mini'), hx = World.hx, hz = World.hz, W = 190, H = Math.round(W * hz / hx);
    if (cv.height !== H) cv.height = H;
    const g = cv.getContext('2d'), s = W / (hx * 2), X = (x) => (x + hx) * s, Z = (z) => (z + hz) * s;
    g.clearRect(0, 0, W, H); g.drawImage(World.mini, 0, 0, W, H);
    for (const p of World.pads) { g.fillStyle = 'rgb(' + p.col.map((v) => (v * 255) | 0).join(',') + ')'; g.fillRect(X(p.x) - 3, Z(p.z) - 3, 6, 6); }
    // vehicles: a white square is free, a coloured one has somebody in it (aircraft are diamonds)
    for (const v of TR.Veh.list) {
      if (!v.alive) continue;
      g.fillStyle = !v.driver ? 'rgba(255,255,255,.85)' : v.driver === G.player ? '#ffd23f' : TR.Fun.foeCss;
      if (v.T.air) { g.save(); g.translate(X(v.x), Z(v.z)); g.rotate(0.785); g.fillRect(-2.5, -2.5, 5, 5); g.restore(); } else g.fillRect(X(v.x) - 2, Z(v.z) - 2, 4, 4);
    }
    for (const c of G.chars) {
      if (!c.alive || c === G.player || c.veh || c.ride) continue;
      if (TR.foe(G.player, c) && c.fireT < -1.5 && !c.zombie && !c.boss && !(G.player.radarT > G.time && !c.prop)) continue; // enemies only show up briefly after shooting (zombies always show)
      g.fillStyle = c.zombie ? '#7ddc6a' : c.team === 0 ? '#8fbcff' : TR.Fun.foeCss;
      g.beginPath(); g.arc(X(c.x), Z(c.z), 3, 0, 6.3); g.fill();
    }
    TR.More.mini(g, X, Z); TR.Plus.mini(g, X, Z);
    const p = G.player;
    if (p.alive) {
      g.save(); g.translate(X(p.x), Z(p.z)); g.rotate(-p.yaw);
      g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(0, 2); g.lineTo(-5, 5); g.closePath(); g.fill(); g.restore();
    }
  }

  // ---------- lobby ----------
  const ICONS = {};
  const EARN = 'You get ' + cash(KO_MONEY) + ' for every knockout, ' + cash(WIN_MONEY) + ' for every round you win, and ' + cash(ACE_MONEY) + ' for a round where you knock out the whole team yourself.';
  const gunTile = (id) => '<img alt="" src="' + (ICONS[id] || (ICONS[id] = TR.gunIcon(id, 96, 48))) + '"><b>' + esc(TR.WEAPONS[id].kind) + '</b><small>' + esc(TR.WEAPONS[id].name) + '</small>';
  // One weapon tile. A weapon you do not own shows its price, and clicking it buys it if you have the money.
  function weaponTile(box, id, slotKey, tag) {
    const fixed = !slotKey, mine = owns(id), b = document.createElement(fixed ? 'div' : 'button');
    b.className = 'tile' + (fixed || S()[slotKey] === id ? ' on' : '') + (mine ? '' : ' locked');
    // in the lobby the weapons menu is a catalogue: big pictures, and a click opens that weapon's own page
    if (!fixed && $('loadout').classList.contains('arsenal')) {
      const w = TR.WEAPONS[id], on = S()[slotKey] === id, key = 'L' + id;
      b.style.setProperty('--tc', TIERS[tierOf(id)].col);
      b.innerHTML = '<img alt="" src="' + (ICONS[key] || (ICONS[key] = TR.gunIcon(id, 144, 72))) + '"><b>' + esc(w.kind) + '</b><small>' + esc(w.name) + '</small>' + (on ? '<i class="eq">EQUIPPED</i>' : '') + (mine ? '' : '<i class="price">' + cash(PRICES[id]) + '</i>');
      b.onclick = () => { A.init(); A.play('ui'); arSel = { id, slot: slotKey }; renderLoadout(true); loMsg(on ? 'The ' + w.kind + ' is in your loadout now.' : mine ? 'EQUIP puts the ' + w.kind + ' in your ' + SLOTS[slotKey].name.toLowerCase() + ' slot.' : 'BUY takes ' + cash(PRICES[id]) + ' from the money you have won, and equips it.'); };
      box.appendChild(b);
      return;
    }
    b.innerHTML = gunTile(id) + (tag ? '<i class="slot">' + tag + '</i>' : '') + (mine ? '' : '<i class="price">' + cash(PRICES[id]) + '</i>');
    if (!fixed) b.onclick = () => pickWeapon(id, slotKey);
    box.appendChild(b);
  }
  // Use a weapon in its slot, buying it first if it is not yours yet.
  function pickWeapon(id, slotKey) {
    A.init();
    if (!owns(id)) {
      const need = PRICES[id] - (S().money || 0);
      if (need > 0) { A.play('empty'); loMsg('You need ' + cash(need) + ' more to buy the ' + TR.WEAPONS[id].kind + '. ' + EARN, true); return; }
      S().money -= PRICES[id]; S().owned[id] = true; A.play('buy');
    } else A.play('ui');
    S()[slotKey] = id; TR.save.store();
    loMsg(TR.WEAPONS[id].kind + ': ' + TR.WEAPONS[id].tip + '.');
    renderLoadout(true);
    const p = G.player; if (p && G.inMatch) { p.loadout = myLoadout(); p.equip(); p.cur = { primary: 0, secondary: 1, melee: 2, util: 3 }[slotKey]; if (Net.live) Net.setLoadout(p.loadout); }
  }
  // ---------- the lobby's weapons menu: a catalogue with a page for every weapon ----------
  let arSel = null;   // the weapon whose page is open: { id, slot }
  // ---------- the lobby's weapon viewer: the weapon in 3D in the middle, every weapon down the side, its looks along the bottom ----------
  let wv = null;      // open viewer: { id, slot, tab, ang, tilt, drag }
  const WV_TABS = [['skin', 'SKIN'], ['wrap', 'WRAP'], ['charm', 'CHARM'], ['fin', 'FINISHER'], ['att', 'ATTACH']];
  function wvOpen() {
    const s = S(), slot = wv ? wv.slot : 'primary';
    wv = { id: s[slot], slot, tab: '', ang: -0.5, tilt: 0.42, drag: null, t: 0 };
    document.body.classList.add('wvOn'); show('wv', true); $('wvMsg').textContent = ''; wvRender();
  }
  if (TR.debug) TR.debug.wv = () => wv;
  function wvClose() { if (!wv) return; wv = null; document.body.classList.remove('wvOn'); show('wv', false); }
  function wvRender() {
    if (!wv) return;
    const id = wv.id, slot = wv.slot, w = TR.WEAPONS[id], mine = owns(id), on = S()[slot] === id, t = TIERS[tierOf(id)], sl = SLOTS[slot];
    // the side list
    const list = $('wvList'), top = list.scrollTop; list.innerHTML = '';
    for (const [key, ids] of [['primary', PRIMARIES], ['secondary', SECONDARIES], ['melee', MELEES], ['util', UTILS]]) {
      const h = document.createElement('h4'); h.textContent = SLOTS[key].name; h.style.color = SLOTS[key].col; list.appendChild(h);
      for (const g of ids) {
        const d = TR.WEAPONS[g], b = document.createElement('button'), ik = 'V' + g, eq = S()[key] === g, got = owns(g);
        b.className = 'wvRow' + (g === id ? ' sel' : '') + (got ? '' : ' locked');
        b.innerHTML = '<img alt="" src="' + (ICONS[ik] || (ICONS[ik] = TR.gunIcon(g, 96, 48))) + '"><span><b>' + esc(d.kind) + '</b><small>' + (eq ? '<i class="eq">EQUIPPED</i>' : got ? esc(d.name) : cash(PRICES[g])) + '</small></span>';
        b.onclick = () => { A.init(); A.play('ui'); wv.id = g; wv.slot = key; wv.peek = null; if (wv.tab === 'att' || wv.tab === 'skin') wv.tab = ''; $('wvMsg').textContent = ''; wvRender(); };
        list.appendChild(b);
      }
    }
    list.scrollTop = top;
    // the name, the facts and the button to use it
    $('wvName').innerHTML = esc(w.kind) + '<small>' + esc(w.name) + '</small>';
    $('wvMoney').textContent = cash(S().money || 0);
    $('wvInfo').innerHTML = '<div class="artag"><b style="color:' + t.col + '">' + t.name + '</b> ' + sl.name + (mine ? '' : ' \u00B7 not bought yet') + '</div><p class="arquote">\u201C' + esc(w.tip) + '.\u201D</p>'
      + wepStats(id).map((r) => '<div class="arstat"><span>' + r[0] + '</span><b>' + esc(String(r[1])) + '</b></div>').join('') + TR.Plus.mastHtml(id)
      + '<button class="btn' + (on ? ' alt' : '') + '" id="wvEquip">' + (on ? 'EQUIPPED \u2713' : mine ? 'EQUIP' : 'BUY ' + cash(PRICES[id])) + '</button>';
    $('wvEquip').onclick = () => { if (on) { A.init(); A.play('ui'); loMsg('The ' + w.kind + ' is already in your ' + sl.name.toLowerCase() + ' slot.'); return; } pickWeapon(id, slot); };
    // the buttons along the bottom, and the tray of choices the open one shows
    const hasAtt = TR.Extra.ATT.some((a) => TR.Extra.fits(id, a.id)), bar = $('wvBar');
    bar.innerHTML = '<button class="wvB leave" id="wvLeave"><i>\u2716</i>LEAVE</button>' + WV_TABS.filter((x) => x[0] !== 'att' || hasAtt).map((x) => '<button class="wvB' + (wv.tab === x[0] ? ' on' : '') + '" data-t="' + x[0] + '"><i class="ic ' + x[0] + '"></i>' + x[1] + '</button>').join('') + '<button class="wvB" id="wvMore"><i>\u2630</i>MORE</button>';
    $('wvLeave').onclick = () => { A.init(); A.play('ui'); closeLoadout(); };
    $('wvMore').onclick = () => { A.init(); A.play('ui'); wvClose(); $('loadout').classList.remove('arsenal'); arSel = null; $('loTitle').textContent = 'OUTFITS, EMOTES, PETS & MORE'; $('btnLoDone').textContent = 'DONE'; show('loadout', true); renderLoadout(); loTab(true); };
    bar.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => { A.init(); A.play('ui'); wv.tab = wv.tab === b.dataset.t ? '' : b.dataset.t; wvRender(); }; });
    const tray = $('wvTray'); tray.innerHTML = ''; show('wvTray', !!wv.tab);
    const head = (text) => { const h = document.createElement('div'); h.className = 'wvTh'; h.textContent = text; tray.appendChild(h); }, row = document.createElement('div'); row.className = 'wvTr';
    if (wv.tab === 'skin') {
      const skins = Object.keys(TR.SKINS).filter((k) => TR.SKINS[k].wep === id && (ownsSkin(k) || TR.Party.canGet(TR.SKINS[k])));
      head(skins.length ? 'Skins for the ' + w.kind + ': point at one to try it on, click to buy or wear it, click again to take it off' : 'No skins for the ' + w.kind + ' yet');
      for (const k of skins) { skinTile(row, k); const el = row.lastChild; el.addEventListener('pointerenter', () => { if (wv) wv.peek = k; }); el.addEventListener('pointerleave', () => { if (wv && wv.peek === k) wv.peek = null; }); }
    } else if (wv.tab === 'wrap') {
      head('Wraps: a colour for every weapon you hold');
      for (const k in FINISHES) if ((!FINISHES[k].season && TR.Party.canGet(FINISHES[k])) || ownsLook('skin', k)) lookTile(row, 'skin', k);
    } else if (wv.tab === 'charm') {
      head('Charms: a trinket that hangs from the weapon. Click again to take it off');
      for (const k in TR.CHARMS) if ((!TR.CHARMS[k].owner || isOwner()) && (ownsCharm(k) || TR.Party.canGet(TR.CHARMS[k]))) charmTile(row, k);
    } else if (wv.tab === 'fin') {
      head('Finishers: what pops out of a rival you knock out. Click again to take it off');
      for (const k in KOFX) if (ownsKo(k) || TR.Party.canGet(KOFX[k])) koTile(row, k);
    } else if (wv.tab === 'att') {
      head('Attachments: ' + TR.Extra.kos(id) + ' knockouts with the ' + w.kind);
      for (const a of TR.Extra.ATT.filter((x) => TR.Extra.fits(id, x.id))) {
        const got = TR.Extra.has(id, a.id), o = TR.Extra.isOn(id, a.id), b = document.createElement('button');
        b.className = 'aratt' + (o ? ' on' : got ? '' : ' locked'); b.innerHTML = '<b>' + a.name + '</b><small>' + a.tip + '</small><i>' + (got ? (o ? 'ON' : 'OFF') : TR.Extra.kos(id) + ' / ' + a.need + ' knockouts') + '</i>';
        b.onclick = () => {
          A.init();
          if (!got) { A.play('empty'); loMsg('Get ' + a.need + ' knockouts with the ' + w.kind + ' to unlock the ' + a.name.toLowerCase() + '. You have ' + TR.Extra.kos(id) + '.', true); return; }
          TR.Extra.toggle(id, a.id); A.play('ui'); loMsg(a.name + ' is ' + (TR.Extra.isOn(id, a.id) ? 'on' : 'off') + ' for the ' + w.kind + '.');
          const q = G.player; if (q && G.inMatch) { q.loadout = myLoadout(); q.equip(); } wvRender();
        };
        row.appendChild(b);
      }
    }
    if (wv.tab) tray.appendChild(row);
  }
  function wvInit() {
    const st = $('wvStage');
    st.addEventListener('pointerdown', (e) => { if (!wv) return; wv.drag = [e.clientX, e.clientY]; try { st.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } });
    st.addEventListener('pointermove', (e) => { if (!wv || !wv.drag) return; wv.ang += (e.clientX - wv.drag[0]) * 0.011; wv.tilt = TR.clamp(wv.tilt + (e.clientY - wv.drag[1]) * 0.007, -1.1, 1.1); wv.drag = [e.clientX, e.clientY]; });
    const up = () => { if (wv) wv.drag = null; }; st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  }
  const TIERS = [{ name: 'Starter', col: '#c9d2e6' }, { name: 'Standard', col: '#ffd23f' }, { name: 'Elite', col: '#c9a0ff' }], tierOf = (id) => (!PRICES[id] ? 0 : PRICES[id] >= 11000 ? 2 : 1);
  const SLOTS = { primary: { name: 'Primary', col: '#ffd23f' }, secondary: { name: 'Secondary', col: '#6db3ff' }, melee: { name: 'Melee', col: '#ff7b6e' }, util: { name: 'Utility', col: '#6fdc55' } };
  // The numbers on a weapon's page, read straight from what the game uses.
  function wepStats(id) {
    const w = TR.Extra.def(id, TR.Extra.attFor([id])[id]), rows = [['Cost', PRICES[id] ? cash(PRICES[id]) : 'Free']], num = (v) => String(Math.round(v * 100) / 100);
    if (w.slot === 'grenade') {
      if (w.dmg) rows.push(['Damage', w.dmg]);
      if (w.blast) rows.push(['Blast size', num(w.blast) + ' m']);
      if (w.fuse) rows.push(['Fuse', num(w.fuse) + ' s']);
      rows.push(['Throw', 'Hold, then let go']);
    } else if (w.melee) {
      rows.push(['Damage', w.dmg], ['Swings', num(w.rate) + ' a second'], ['Reach', num(w.range) + ' m']);
      if (w.doubleJump) rows.push(['Special', 'Double jump']);
      if (w.reflect) rows.push(['Special', 'E reflects shots']);
      if (w.backstab) rows.push(['Special', 'E backstab']);
    } else {
      rows.push(['Damage', w.pellets > 1 ? w.dmg + ' x ' + w.pellets : w.dmg]);
      if (w.head > 1) rows.push(['Headshot', num(w.dmg * w.head) + (w.pellets > 1 ? ' x ' + w.pellets : '')]);
      rows.push(['Fire rate', num(w.rate) + ' a second' + (w.burst ? ', in bursts of ' + w.burst : '')], ['Magazine', w.mag], ['Reload', num(w.reload) + ' s'], ['Range', num(w.range) + ' m']);
      if (w.blast) rows.push(['Blast size', num(w.blast) + ' m']);
      if (w.zoom > 1.05) rows.push(['Aim zoom', num(w.zoom) + 'x']);
      if (w.doubleJump) rows.push(['Special', 'Double jump']);
    }
    if (w.move && w.move !== 1) rows.push(['Move speed', (w.move > 1 ? '+' : '') + Math.round((w.move - 1) * 100) + '%']);
    return rows;
  }
  function arDetail() {
    const id = arSel.id, slot = arSel.slot, w = TR.WEAPONS[id], mine = owns(id), on = S()[slot] === id, t = TIERS[tierOf(id)], sl = SLOTS[slot], box = $('arDetail');
    const sk = (S().wskins || {})[id], model = sk && TR.SKINS[sk] && ownsSkin(sk) ? TR.SKINS[sk].model : id, key = 'D' + model;
    const skins = Object.keys(TR.SKINS).filter((s) => TR.SKINS[s].wep === id);
    box.style.setProperty('--c', sl.col);
    box.innerHTML = '<div class="ardL"><button class="arBack" id="arBack">\u25C0 ALL WEAPONS</button>'
      + '<h3>' + esc(w.kind) + '<small>' + esc(w.name) + '</small></h3>'
      + '<div class="artag"><b style="color:' + t.col + '">' + t.name + '</b> ' + sl.name + (mine ? '' : ' \u00B7 not bought yet') + '</div>'
      + '<p class="arquote">\u201C' + esc(w.tip) + '.\u201D</p>'
      + '<button class="btn' + (on ? ' alt' : '') + '" id="arEquip">' + (on ? 'EQUIPPED \u2713' : mine ? 'EQUIP' : 'BUY ' + cash(PRICES[id])) + '</button>'
      + (TR.Extra.ATT.some((a) => TR.Extra.fits(id, a.id)) ? '<div class="arh">Attachments <small>' + TR.Extra.kos(id) + ' knockouts with this weapon</small></div><div id="arAtt">' + TR.Extra.ATT.filter((a) => TR.Extra.fits(id, a.id)).map((a) => {
        const got = TR.Extra.has(id, a.id), o = TR.Extra.isOn(id, a.id);
        return '<button class="aratt' + (o ? ' on' : got ? '' : ' locked') + '" data-a="' + a.id + '"><b>' + a.name + '</b><small>' + a.tip + '</small><i>' + (got ? (o ? 'ON' : 'OFF') : TR.Extra.kos(id) + ' / ' + a.need + ' knockouts') + '</i></button>';
      }).join('') + '</div>' : '')
      + TR.Plus.mastHtml(id)
      + '<div class="arh">Skins for this weapon</div>' + (skins.length ? '<div class="grid g4" id="arSkins"></div>' : '<div class="arnone">No skins for this weapon yet.</div>')
      + '</div><div class="ardR"><div class="arhead">' + esc(w.kind) + '</div><div class="arpic"><img alt="" src="' + (ICONS[key] || (ICONS[key] = TR.gunIcon(model, 320, 160))) + '"></div><div class="arsub">WEAPON STATS</div>'
      + wepStats(id).map((r) => '<div class="arstat"><span>' + r[0] + '</span><b>' + esc(String(r[1])) + '</b></div>').join('') + '</div>';
    $('arBack').onclick = () => { A.init(); A.play('ui'); arSel = null; renderLoadout(); };
    $('arEquip').onclick = () => { if (on) { A.init(); A.play('ui'); loMsg('The ' + w.kind + ' is already in your ' + sl.name.toLowerCase() + ' slot.'); return; } pickWeapon(id, slot); };
    if (skins.length) { const sb = $('arSkins'); for (const s of skins) skinTile(sb, s); }
    box.querySelectorAll('.aratt').forEach((b) => { b.onclick = () => {
      const a = TR.Extra.ATT.find((x) => x.id === b.dataset.a); A.init();
      if (!TR.Extra.has(id, a.id)) { A.play('empty'); loMsg('Get ' + a.need + ' knockouts with the ' + w.kind + ' to unlock the ' + a.name.toLowerCase() + '. You have ' + TR.Extra.kos(id) + '.', true); return; }
      TR.Extra.toggle(id, a.id); A.play('ui'); renderLoadout(true); loMsg(a.name + ' is ' + (TR.Extra.isOn(id, a.id) ? 'on' : 'off') + ' for the ' + w.kind + '.');
      const q = G.player; if (q && G.inMatch) { q.loadout = myLoadout(); q.equip(); }
    }; });
  }
  // One emote tile: buy it with money, then B plays the one you picked.
  function emoteTile(box, id) {
    const em = TR.EMOTES[id], key = 'e_' + id, mine = ownsEmote(id), b = document.createElement('button');
    b.className = 'tile' + (S().emote === id ? ' on' : '') + (mine ? '' : ' locked');
    b.innerHTML = '<span class="emo">' + em.icon + '</span><b>' + esc(em.name) + '</b><small>' + esc(em.tip) + '</small>' + (mine ? '' : '<i class="price">' + cash(PRICES[key]) + '</i>');
    b.onclick = () => {
      A.init();
      if (!mine) {
        const need = PRICES[key] - (S().money || 0);
        if (need > 0) { A.play('empty'); loMsg('You need ' + cash(need) + ' more to buy the ' + em.name + ' emote. ' + EARN, true); return; }
        S().money -= PRICES[key]; S().owned = S().owned || {}; S().owned[key] = true; A.play('buy');
      } else A.play('ui');
      S().emote = id; TR.save.store();
      loMsg(em.name + ' emote picked. ' + (I.touch ? 'Tap EMOTE in the game to play it. Hold EMOTE for the emote wheel.' : 'Press B in the game to play it. Hold B for the emote wheel.'));
      renderLoadout(true);
    };
    box.appendChild(b);
  }
  // A skin in the shop: a new shape for one weapon. Click to buy it, click again to take it off.
  function skinTile(box, id) {
    const k = TR.SKINS[id], mine = ownsSkin(id), on = mine && (S().wskins || {})[k.wep] === id, b = document.createElement('button'), price = PRICES['s_' + id];
    b.className = 'tile' + (on ? ' on' : '') + (mine ? '' : ' locked');
    b.innerHTML = '<img alt="" src="' + (ICONS[k.model] || (ICONS[k.model] = TR.gunIcon(k.model, 96, 48))) + '"><b>' + esc(k.name) + '</b><small>' + (k.only ? TR.Party.BADGE[k.only] : 'for the ' + esc(TR.WEAPONS[k.wep].kind)) + '</small><em class="rar" style="background:' + RARITY[k.r].col + '">' + RARITY[k.r].name + '</em>' + (mine ? '' : '<i class="price">' + cash(price) + '</i>');
    b.onclick = () => {
      A.init();
      if (!mine) {
        const need = price - (S().money || 0);
        if (need > 0) { A.play('empty'); loMsg('You need ' + cash(need) + ' more for the ' + k.name + ' skin. ' + EARN, true); return; }
        S().money -= price; S().owned = S().owned || {}; S().owned['s_' + id] = true; A.play('buy');
      } else A.play('ui');
      const w = S().wskins = S().wskins || {};
      if (on) delete w[k.wep]; else w[k.wep] = id;
      TR.save.store();
      loMsg(on ? k.name + ' is off. Your ' + TR.WEAPONS[k.wep].kind + ' looks normal again.' : k.name + ' is on: ' + k.tip + '.' + (owns(k.wep) ? '' : ' You still need to buy the ' + TR.WEAPONS[k.wep].kind + ' itself.'));
      const p = G.player; if (p && G.inMatch) { p.loadout.skins = mySkins(); if (Net.live) Net.setLoadout(myLoadout()); }
      renderLoadout(true);
    };
    box.appendChild(b);
  }
  // The Mystery Case: pay once, get a random skin you do not own yet. Rarer skins come up less often.
  function caseTile(box) {
    const left = Object.keys(TR.SKINS).filter((id) => !ownsSkin(id) && TR.Party.canGet(TR.SKINS[id])), b = document.createElement('button');
    b.className = 'tile case' + (left.length ? '' : ' locked');
    b.innerHTML = '<span class="emo">\u{1F381}</span><b>Mystery Case</b><small>' + (left.length ? 'a random new skin' : 'you own every skin') + '</small>' + (left.length ? '<i class="price">' + cash(CASE_PRICE) + '</i>' : '');
    b.onclick = () => {
      A.init();
      if (!left.length) { A.play('ui'); loMsg('You already own every skin. What a collection!'); return; }
      const need = CASE_PRICE - (S().money || 0);
      if (need > 0) { A.play('empty'); loMsg('You need ' + cash(need) + ' more to open a Mystery Case. ' + EARN, true); return; }
      const got = rollSkin(), tier = got.tier, id = got.id, k = TR.SKINS[id];
      S().money -= CASE_PRICE; S().owned = S().owned || {}; S().owned['s_' + id] = true; (S().wskins = S().wskins || {})[k.wep] = id; TR.save.store();
      A.play(tier === 'l' || tier === 'e' ? 'level' : 'buy');
      loMsg('The case opens... ' + RARITY[tier].name.toUpperCase() + '! You got ' + k.name + ' for the ' + TR.WEAPONS[k.wep].kind + ', and it is on.' + (owns(k.wep) ? '' : ' You still need to buy the ' + TR.WEAPONS[k.wep].kind + ' itself.'));
      const p = G.player; if (p && G.inMatch) { p.loadout.skins = mySkins(); if (Net.live) Net.setLoadout(myLoadout()); }
      renderLoadout(true);
    };
    box.appendChild(b);
  }
  // A charm in the shop: it hangs from the weapon you hold. Click to buy it, click again to take it off.
  function charmTile(box, id) {
    const d = TR.CHARMS[id], mine = ownsCharm(id), on = mine && S().charm === id, price = d.price || 0, b = document.createElement('button'), ic = 'charm_' + id;
    b.className = 'tile' + (on ? ' on' : '') + (mine ? '' : ' locked');
    b.innerHTML = '<img alt="" src="' + (ICONS[ic] || (ICONS[ic] = TR.gunIcon(ic, 96, 48))) + '"><b>' + esc(d.name) + '</b>' + (d.owner ? '<em class="rar" style="background:#ffc531">Owner only</em>' : '') + (d.only ? '<small>' + TR.Party.BADGE[d.only] + '</small>' : '') + (mine ? '' : '<i class="price">' + cash(price) + '</i>');
    b.onclick = () => {
      A.init();
      if (!mine) {
        const need = price - (S().money || 0);
        if (need > 0) { A.play('empty'); loMsg('You need ' + cash(need) + ' more for the ' + d.name + ' charm. ' + EARN, true); return; }
        S().money -= price; S().owned = S().owned || {}; S().owned['c_' + id] = true; A.play('buy');
      } else A.play('ui');
      S().charm = on ? '' : id; TR.save.store();
      loMsg(on ? d.name + ' is off.' : d.name + ' now hangs from every weapon you hold.');
      const p = G.player; if (p && G.inMatch) { p.loadout.charm = S().charm; if (Net.live) Net.setLoadout(myLoadout()); }
      renderLoadout(true);
    };
    box.appendChild(b);
  }
  // A pet in the shop. Click to buy it, click again to send it home.
  function petTile(box, id) {
    const d = TR.Plus.PETS[id], mine = TR.Plus.ownsPet(id), on = mine && S().pet === id, b = document.createElement('button');
    b.className = 'tile pet' + (on ? ' on' : '') + (mine ? '' : ' locked');
    b.innerHTML = TR.Plus.petTileHtml(id) + (mine ? '' : '<i class="price">' + cash(d.price) + '</i>');
    b.onclick = () => {
      A.init();
      if (!mine) {
        const need = d.price - (S().money || 0);
        if (need > 0) { A.play('empty'); loMsg('You need ' + cash(need) + ' more for the ' + d.name + '. ' + EARN, true); return; }
        S().money -= d.price; S().owned = S().owned || {}; S().owned['p_' + id] = true; A.play('buy');
      } else A.play('ui');
      S().pet = on ? '' : id; TR.save.store(); TR.Plus.check();
      loMsg(on ? d.name + ' went home.' : d.name + ' now follows you everywhere. ' + d.tip + '.');
      const p = G.player; if (p && G.inMatch) { p.loadout.pet = S().pet; if (Net.live) Net.setLoadout(myLoadout()); }
      renderLoadout(true);
    };
    box.appendChild(b);
  }
  // A knockout effect in the shop. Click to buy it, click again to take it off.
  function koTile(box, id) {
    const d = KOFX[id], mine = ownsKo(id), on = mine && S().ko === id, b = document.createElement('button');
    b.className = 'tile' + (on ? ' on' : '') + (mine ? '' : ' locked');
    b.innerHTML = '<span class="emo">' + d.icon + '</span><b>' + esc(d.name) + '</b>' + (d.only ? '<small>' + TR.Party.BADGE[d.only] + '</small>' : '') + (mine ? '' : '<i class="price">' + cash(d.price) + '</i>');
    b.onclick = () => {
      A.init();
      if (!mine) {
        const need = d.price - (S().money || 0);
        if (need > 0) { A.play('empty'); loMsg('You need ' + cash(need) + ' more for the ' + d.name + ' knockout effect. ' + EARN, true); return; }
        S().money -= d.price; S().owned = S().owned || {}; S().owned['k_' + id] = true; A.play('buy');
      } else A.play('ui');
      S().ko = on ? '' : id; TR.save.store();
      loMsg(on ? d.name + ' is off.' : d.name + ' is on: ' + d.tip + ' when you knock out a rival.');
      const p = G.player; if (p && G.inMatch) { p.loadout.ko = S().ko; if (Net.live) Net.setLoadout(myLoadout()); }
      renderLoadout(true);
    };
    box.appendChild(b);
  }
  // A wrap or an outfit in the shop.
  function lookTile(box, kind, id) {
    const d = (kind === 'skin' ? FINISHES : OUTFITS)[id], key = (kind === 'skin' ? 'f_' : 'o_') + id, mine = ownsLook(kind, id), b = document.createElement('button'), sw = d.sw || d.col;
    const css = d.css || (d.rainbow ? 'linear-gradient(90deg,#ff5a4d,#ffd23f,#4be37a,#3d8bff,#b06bff)' : 'rgb(' + sw.map((v) => Math.round(v * 255)).join(',') + ')');
    b.className = 'tile' + ((S()[kind] || '') === id ? ' on' : '') + (mine ? '' : ' locked');
    b.innerHTML = '<span class="sw" style="background:' + css + '"></span><b>' + esc(d.name) + '</b>' + (d.only ? '<small>' + TR.Party.BADGE[d.only] + '</small>' : '') + (mine ? '' : '<i class="price">' + cash(d.price) + '</i>');
    b.onclick = () => {
      A.init();
      if (!mine) {
        const need = d.price - (S().money || 0);
        if (need > 0) { A.play('empty'); loMsg('You need ' + cash(need) + ' more for ' + d.name + '. ' + EARN, true); return; }
        S().money -= d.price; S().owned = S().owned || {}; S().owned[key] = true; A.play('buy');
      } else A.play('ui');
      S()[kind] = id; TR.save.store();
      loMsg(kind === 'skin' ? d.name + ' wrap is on all your weapons.' : 'You are now dressed as: ' + d.name + '.');
      const p = G.player; if (p && G.inMatch) { p.loadout.skin = S().skin; p.loadout.fit = S().fit; if (Net.live) Net.setLoadout(myLoadout()); }
      renderLoadout(true);
    };
    box.appendChild(b);
  }
  // paint for the vehicles you drive and fly
  function vpTile(box, id) {
    const d = TR.VPAINTS[id], mine = ownsVp(id), b = document.createElement('button');
    b.className = 'tile' + ((S().vp || '') === id ? ' on' : '') + (mine ? '' : ' locked');
    b.innerHTML = '<span class="sw" style="background:' + d.css + '"></span><b>' + esc(d.name) + '</b>' + (mine ? '' : '<i class="price">' + (d.pass ? 'PASS LV ' + d.pass : cash(d.price)) + '</i>');
    b.onclick = () => {
      A.init();
      if (!mine && d.pass) { A.play('empty'); loMsg(d.name + ' paint comes from battle pass level ' + d.pass + '. Open PROFILE in the lobby to see your pass.', true); return; }
      if (!mine) {
        const need = d.price - (S().money || 0);
        if (need > 0) { A.play('empty'); loMsg('You need ' + cash(need) + ' more for ' + d.name + ' paint. ' + EARN, true); return; }
        S().money -= d.price; S().owned = S().owned || {}; S().owned['v_' + id] = true; A.play('buy');
      } else A.play('ui');
      S().vp = id; TR.save.store();
      loMsg(id ? d.name + ' paint is on every vehicle you drive or fly.' : 'Your vehicles are back to their own colours.');
      const p = G.player; if (p && G.inMatch) { p.loadout.vp = id; if (p.veh) p.veh.paint = id; if (Net.live) Net.setLoadout(myLoadout()); }
      renderLoadout(true);
    };
    box.appendChild(b);
  }
  // the shop's three tabs: weapons (falsy), skins ('k') and style (anything else)
  function loTab(t) { const k = !t ? 'A' : t === 'k' ? 'C' : t === 'x' ? 'D' : 'B', btn = { A: 'loTabW', C: 'loTabK', B: 'loTabS', D: 'loTabX' }; for (const x in btn) { show('loTab' + x, x === k); $(btn[x]).classList.toggle('on', x === k); } }
  function loMsg(text, warn) { const el = $('loTip'); el.textContent = text; el.className = 'lotip' + (warn ? ' warn' : ''); if (wv) { const m = $('wvMsg'); m.textContent = text; m.className = 'lotip' + (warn ? ' warn' : ''); } }
  // The loadout picker and shop. It opens over the game when a match starts, with the L key, or from the pause screen.
  function lookBtns() { $('setCb').textContent = 'COLOUR-BLIND: ' + (S().cb ? 'ON' : 'OFF'); $('setBig').textContent = 'BIG TEXT: ' + (S().big ? 'ON' : 'OFF'); }
  function renderLoadout(keepMsg) {
    myLoadout(); $('loPre').innerHTML = TR.Fun.presetsHtml();
    const pb = $('loPrimary'), ob = $('loOther');
    pb.innerHTML = ''; ob.innerHTML = '';
    const mb = $('loMelee'); mb.innerHTML = '';
    for (const id of PRIMARIES) weaponTile(pb, id, 'primary');
    for (const id of SECONDARIES) weaponTile(ob, id, 'secondary');
    for (const id of MELEES) weaponTile(mb, id, 'melee');
    const ub = $('loUtil'); ub.innerHTML = '';
    for (const id of UTILS) weaponTile(ub, id, 'util');
    const eb = $('loEmote'); eb.innerHTML = '';
    for (const id in TR.EMOTES) emoteTile(eb, id);
    const sb = $('loSkin'), fb = $('loFit'), kb = $('loWSkin'); sb.innerHTML = ''; fb.innerHTML = ''; kb.innerHTML = '';
    const order = PRIMARIES.concat(SECONDARIES, MELEES, UTILS), rank = (id) => order.indexOf(TR.SKINS[id].wep) * 10 + 'crel'.indexOf(TR.SKINS[id].r), top = kb.scrollTop;
    caseTile(kb);
    for (const id of Object.keys(TR.SKINS).sort((a, b) => rank(a) - rank(b))) if (ownsSkin(id) || TR.Party.canGet(TR.SKINS[id])) skinTile(kb, id);
    kb.scrollTop = top;
    const xb = $('loKo'); xb.innerHTML = '';
    for (const id in KOFX) if (ownsKo(id) || TR.Party.canGet(KOFX[id])) koTile(xb, id);
    const pt = $('loPet'); pt.innerHTML = '';
    for (const id in TR.Plus.PETS) petTile(pt, id);
    const cb = $('loCharm'); cb.innerHTML = '';
    for (const id in TR.CHARMS) if ((!TR.CHARMS[id].owner || isOwner()) && (ownsCharm(id) || TR.Party.canGet(TR.CHARMS[id]))) charmTile(cb, id);
    for (const id in FINISHES) if ((!FINISHES[id].season && TR.Party.canGet(FINISHES[id])) || ownsLook('skin', id)) lookTile(sb, 'skin', id);
    const vb = $('loVp'); vb.innerHTML = '';
    for (const id in TR.VPAINTS) vpTile(vb, id);
    for (const id in OUTFITS) if (!OUTFITS[id].hidden && (!OUTFITS[id].owner || isOwner()) && (TR.Party.canGet(OUTFITS[id]) || ownsLook('fit', id))) lookTile(fb, 'fit', id);
    show('loCodeRow', !ALL_FREE);
    $('loMoney').textContent = cash(S().money || 0);
    const ars = $('loadout').classList.contains('arsenal'), page = ars && !!arSel;
    show('arList', !page); show('arDetail', page);
    if (page) arDetail();
    if (wv) wvRender();
    if (!keepMsg) loMsg(ALL_FREE ? 'Test mode: every weapon is free.' : page ? TR.WEAPONS[arSel.id].kind + ': ' + TR.WEAPONS[arSel.id].tip + '.' : ars ? 'Click a weapon to see its page, then equip or buy it there. ' + EARN : 'Click a weapon to use it. Weapons with a price are bought with the money you win. ' + EARN);
  }
  // ---------- the owner's admin panel ----------
  // Only opens for the signed-in owner. Everything here changes this device's own game: there is no server behind
  // the game, so it cannot see or change other players. The match powers work against bots and are off in online rooms.
  G.admin = {};   // the powers that are switched on (they last until you switch them off or close the game)
  G.adm = (k) => !!G.admin[k] && isAdmin() && !Net.live;
  const ADMIN_POWERS = [['god', 'GOD MODE', 'Nothing can hurt you'], ['ammo', 'ENDLESS AMMO', 'Never reload'], ['onehit', 'ONE-HIT KNOCKOUTS', 'Every hit of yours is a knockout'], ['aim', 'PERFECT AIM', 'Shots go exactly where you point'],
    ['fast', 'SUPER SPEED', 'Run almost twice as fast'], ['jump', 'SUPER JUMP', 'Jump much higher'], ['moon', 'LOW GRAVITY', 'Float like on the moon'], ['fly', 'FLY', 'Hold Space to rise, C to sink'],
    ['wall', 'SEE THROUGH WALLS', 'Rival name tags show through walls'], ['hide', 'INVISIBLE TO BOTS', 'Rival bots never spot you'], ['peace', 'BOTS HOLD FIRE', 'Rival bots do not attack'], ['freeze', 'FREEZE RIVALS', 'Rival bots stand still']];
  const AD_TABS = [['acc', 'ACCOUNT'], ['pow', 'POWERS'], ['match', 'MATCH'], ['tools', 'TOOLS'], ['room', 'ROOM']];
  const BUILD = ((document.querySelector('script[src*="game.js?v="]') || {}).src || '').split('v=')[1] || 'unknown';
  let adTab = 'acc', adSure = 0, adWep = 'rpg', adVeh = 'buggy', adSave = '', adFps = { n: 0, t: 0, v: 0 }, adPass = { fid: '', note: '', out: '' };
  const adminSpeed = () => (isAdmin() && !Net.live && G.inMatch && G.admin.speed > 0 ? G.admin.speed : 1);
  function adMsg(text, warn) { const el = $('adTip'); el.textContent = text; el.className = 'lotip' + (warn ? ' warn' : ''); }
  function adminTick(dt) {
    const p = G.player;
    if (!p || !p.alive || !isAdmin() || Net.live) return;
    if (G.admin.god && p.hp < p.maxHp) p.hp = p.maxHp;
    if (G.admin.ammo) for (const w of p.weapons) { if (w.def && w.def.mag && w.ammo < w.def.mag) w.ammo = w.def.mag; w.reloadT = 0; }
    if (!G.inMatch || G.phase === 'hub' || p.veh || p.ride) return;
    if (G.admin.fly) { p.vy = (I.keys.Space ? 9 : I.keys.KeyC || I.keys.ControlLeft ? -9 : 0) + 21 * dt; p.airJumped = false; }
    else if (G.admin.moon && !p.onGround) p.vy += 21 * 0.65 * dt;
  }
  // the spot you are looking at (for a teleport or an air strike)
  function lookSpot(back) {
    const p = G.player, cam = { x: p.x, y: p.y + 1.62, z: p.z }, cp = Math.cos(p.pitch), dx = -Math.sin(p.yaw) * cp, dy = Math.sin(p.pitch), dz = -Math.cos(p.yaw) * cp;
    let d = Math.min(World.ray(cam.x, cam.y, cam.z, dx, dy, dz, 140), 140);
    for (d -= back; d > 0.5; d -= 0.5) {
      const x = cam.x + dx * d, y = Math.max(0, cam.y + dy * d - 0.3), z = cam.z + dz * d;
      if (Math.abs(x) < World.hx - 0.6 && Math.abs(z) < World.hz - 0.6 && !World.overlap(x, y + 0.05, z, 0.45, 1.8)) return { x, y, z };
    }
    return null;
  }
  // a free spot a few steps in front of you
  function frontSpot(dist) {
    const p = G.player, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    for (let d = dist; d > 0.8; d -= 0.5) { const x = p.x + fx * d, z = p.z + fz * d; if (Math.abs(x) < World.hx - 1 && Math.abs(z) < World.hz - 1 && !World.overlap(x, p.y + 0.05, z, 0.6, 1.6)) return { x, z }; }
    return { x: p.x, z: p.z };
  }
  const foesOf = (p) => G.chars.filter((c) => c !== p && c.alive && !c.dummy && (G.ffa || c.team !== p.team));
  const adBtn = (a, label, o) => '<button class="adb' + (o && o.on ? ' on' : '') + '" data-a="' + a + '"' + (o && o.v !== undefined ? ' data-v="' + o.v + '"' : '') + (o && o.off ? ' disabled' : '') + '>' + label + '</button>';
  const adRow = (title, note, html) => '<h2>' + title + (note ? ' <i>' + note + '</i>' : '') + '</h2><div class="adrow">' + html + '</div>';
  function renderAdmin() {
    const p = G.player, online = Net.live || Net.on, fight = G.inMatch && G.phase === 'live' && !online && !!p && !p.ghost, ko = fight && G.rule === 'ko', F = { off: !fight };
    const canBot = fight && ['ko', 'ffa', 'tdm', 'koth', 'zones', 'gun'].indexOf(G.rule) >= 0;
    $('adTabs').innerHTML = AD_TABS.concat(isOwner() ? [['pass', 'PASSES']] : []).map((t) => '<button class="' + (t[0] === adTab ? 'on' : '') + '" data-t="' + t[0] + '">' + t[1] + '</button>').join('');
    let h = '';
    if (adTab === 'acc') {
      h += adRow('Money', 'you have <b>' + cash(S().money || 0) + '</b>', adBtn('money', '+ $10,000', { v: 10000 }) + adBtn('money', '+ $100,000', { v: 100000 }) + adBtn('money', '+ $1,000,000', { v: 1000000 }) + '<input class="adin" id="adMoneyIn" type="number" min="0" step="1000" placeholder="amount">' + adBtn('setMoney', 'SET MONEY'));
      h += adRow('Level', 'you are <b>level ' + TR.Prog.level() + '</b>', adBtn('lv', '+ 1 LEVEL', { v: 1 }) + adBtn('lv', '+ 10 LEVELS', { v: 10 }) + adBtn('lv', 'MAX LEVEL', { v: 100 }) + adBtn('pass', 'MAX BATTLE PASS'));
      h += adRow('Unlocks', '', adBtn('unlock', 'UNLOCK EVERYTHING') + adBtn('attach', 'ALL ATTACHMENTS') + adBtn('pvp', pvpOpen() ? 'ONLINE IS OPEN' : 'OPEN ONLINE PLAY', { off: pvpOpen() }));
      h += adRow('Missions and rewards', '', adBtn('mis', 'FINISH TODAY\'S MISSIONS') + adBtn('week', 'FINISH THE WEEKLY CHALLENGE') + adBtn('daily', 'NEW DAILY REWARD AND SPIN'));
      h += adRow('Ranked and Copy Bot', '<b>' + TR.Extra.rankName() + '</b>, ' + TR.Extra.rp() + ' RP &middot; copy skill <b>' + TR.Extra.copyPct() + '%</b>', adBtn('rp', '+ 100 RP', { v: 100 }) + adBtn('rp', '- 100 RP', { v: -100 }) + adBtn('copy', 'COPY BOT: EASY', { v: 0 }) + adBtn('copy', 'COPY BOT: HARD', { v: 1 }));
      h += adRow('My save', 'keep a copy, or move it to another device', adBtn('export', 'EXPORT') + adBtn('import', 'IMPORT') + adBtn('reset', adSure ? 'PRESS AGAIN TO ERASE' : 'RESET MY SAVE', { on: !!adSure }));
      h += '<textarea class="adin" id="adSave" spellcheck="false" placeholder="EXPORT puts your save here as text. To bring a save back, paste the text here and press IMPORT."></textarea>';
    } else if (adTab === 'pow') {
      h += '<h2>Match powers <i>for games against bots</i></h2><div class="adrow">' + ADMIN_POWERS.map((a) => '<button class="adt' + (G.admin[a[0]] ? ' on' : '') + '" data-p="' + a[0] + '"' + (online ? ' disabled' : '') + '><b>' + a[1] + '</b><small>' + a[2] + '</small><i>' + (G.admin[a[0]] ? 'ON' : 'OFF') + '</i></button>').join('') + '</div>';
      const sp = G.admin.speed || 1, hp = G.admin.hp || 0;
      h += adRow('Game speed', '', [[0.25, 'SLOW MOTION'], [0.5, 'HALF SPEED'], [1, 'NORMAL'], [2, 'DOUBLE'], [3, 'TRIPLE']].map((x) => adBtn('speed', x[1], { v: x[0], on: sp === x[0], off: online })).join(''));
      h += adRow('My health', '', [[0, 'NORMAL'], [500, '500'], [1000, '1,000'], [300000, '300,000']].map((x) => adBtn('hp', x[1], { v: x[0], on: hp === x[0], off: online })).join('') + adBtn('alloff', 'SWITCH EVERYTHING OFF'));
      if (online) h += '<div class="adnote">Match powers are switched off in online rooms, so games with friends stay fair.</div>';
    } else if (adTab === 'match') {
      if (!fight) h += '<div class="adnote">' + (online ? 'These are switched off in online rooms, so games with friends stay fair.' : 'These work while a round against bots is being played. Start a match, then press U.') + '</div>';
      h += adRow('Me', '', adBtn('heal', 'HEAL ME', F) + adBtn('refill', 'REFILL ALL AMMO', F) + adBtn('tp', 'TELEPORT TO WHERE I LOOK', F) + adBtn('tpFoe', 'TELEPORT BEHIND A RIVAL', F));
      h += adRow('Give me a weapon', 'for this round', '<select class="adin" id="adWep">' + [['Primary', PRIMARIES], ['Secondary', SECONDARIES], ['Melee', MELEES], ['Utility', UTILS]].map((g) => '<optgroup label="' + g[0] + '">' + g[1].map((id) => '<option value="' + id + '"' + (id === adWep ? ' selected' : '') + '>' + esc(TR.WEAPONS[id].kind || TR.WEAPONS[id].name) + '</option>').join('') + '</optgroup>').join('') + '</select>' + adBtn('give', 'GIVE', F));
      h += adRow('Rivals', '', adBtn('ko', 'KNOCK OUT ALL RIVALS', F) + adBtn('bring', 'BRING RIVALS TO ME', F) + adBtn('bot', '+ RIVAL BOT', { v: 'foe', off: !canBot }) + adBtn('bot', '+ TEAM MATE', { v: 'mate', off: !canBot || G.ffa }) + adBtn('unbot', 'REMOVE A RIVAL BOT', { off: !canBot }));
      h += adRow('Bot level', 'for every bot in this match', ['l1', 'l2', 'l3'].map((l) => adBtn('botlv', TR.DIFFS[l].name.toUpperCase() + ': ' + TR.DIFFS[l].tip.toUpperCase(), { v: l, off: !fight })).join(''));
      h += adRow('Drop in', 'a few steps in front of you', '<select class="adin" id="adVeh">' + TR.Veh.typeList().map((t) => '<option value="' + t[0] + '"' + (t[0] === adVeh ? ' selected' : '') + '>' + esc(t[1]) + '</option>').join('') + '</select>' + adBtn('veh', 'VEHICLE', F) + adBtn('crate', 'SUPPLY CRATE', F) + adBtn('pow', 'POWER-UP', F) + adBtn('strike', 'AIR STRIKE WHERE I LOOK', F));
      h += adRow('Round and match', ko ? '' : 'winning and losing a round is for the round modes (1v1 to 1v7, ranked, copy bot)', adBtn('win', 'WIN THIS ROUND', { off: !ko }) + adBtn('lose', 'LOSE THIS ROUND', { off: !ko }) + adBtn('winAll', 'WIN THE MATCH', { off: !ko }) + adBtn('time', '+ 1 MINUTE', F) + adBtn('quit', 'END THE MATCH', { off: !G.inMatch || G.phase === 'hub' }));
    } else if (adTab === 'tools') {
      h += adRow('Screen', '', adBtn('fps', 'FPS AND POSITION: ' + (G.admin.fps ? 'ON' : 'OFF'), { on: !!G.admin.fps }) + adBtn('nohud', 'HIDE THE SCREEN PANELS: ' + (G.admin.nohud ? 'ON' : 'OFF'), { on: !!G.admin.nohud }));
      h += adRow('Build', 'this game is build <b>' + esc(BUILD) + '</b>', adBtn('build', 'CHECK THE PUBLIC LINK'));
      if (isOwner()) h += adRow('Play numbers', 'how often the public link was opened and played', adBtn('nums', 'SHOW THE NUMBERS')) + '<div id="adNums"></div>';
      h += '<div class="adnote">Tip for screenshots: switch on FLY and FREEZE RIVALS in POWERS, then HIDE THE SCREEN PANELS here. U opens this panel again.</div>';
    } else if (adTab === 'pass') {
      const list = Array.isArray(S().passes) ? S().passes : [];
      h += '<h2>Give a friend admin powers <i>ask for their friend code: they find it under PROFILE, then CLAN</i></h2><div class="adrow"><input class="adin" id="adPassFid" type="text" maxlength="6" autocomplete="off" spellcheck="false" placeholder="FRIEND CODE"><input class="adin" id="adPassNote" type="text" maxlength="12" autocomplete="off" spellcheck="false" placeholder="THEIR NAME">' +
        adBtn('passMake', '1 DAY', { v: 1 }) + adBtn('passMake', '7 DAYS', { v: 7 }) + adBtn('passMake', '30 DAYS', { v: 30 }) + adBtn('passMake', 'NO END DATE', { v: 0 }) + '</div>';
      h += '<textarea class="adin" id="adPassOut" readonly spellcheck="false" placeholder="The pass shows here. Send it to your friend: they paste it under PROFILE, then CLAN, and press USE CODE."></textarea><div class="adrow" style="margin-top:8px">' + adBtn('passCopy', 'COPY THE PASS', { off: !adPass.out }) + '</div>';
      h += adRow('Passes you gave', list.length ? 'this list is only a note for you' : 'none yet', list.map((q) => adBtn('passForget', esc((q.n || q.f) + ' \u00b7 ' + q.f + ' \u00b7 ' + (q.e ? (q.e < Math.floor(Date.now() / 86400000) ? 'ended' : 'until ' + new Date(q.e * 86400000).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })) : 'no end date')).toUpperCase() + ' \u2715', { v: q.f })).join(''));
      h += '<div class="adnote">An admin gets this panel: money, levels, unlocks, the powers against bots and the room controls. They do not get your owner look or the play numbers, and they cannot make passes. A pass works on one device only and cannot be taken back early, so pick an end date if you are not sure.</div>';
    } else {
      const r = Net.room, mine = Net.on && Net.isHost && r;
      if (!mine) h += '<div class="adnote">Make an online room first (ONLINE, CREATE ROOM). In a room you made, you can lock the door and remove a player. There are no match powers online.</div>';
      else {
        h += adRow('Room ' + esc(String(r.code || '')), Net.locked ? 'locked: nobody new can come in' : 'open', adBtn('lock', Net.locked ? 'UNLOCK THE ROOM' : 'LOCK THE ROOM', { on: !!Net.locked }));
        const others = (r.players || []).filter((q) => q.pid !== Net.pid);
        h += adRow('Players', others.length ? '' : 'nobody else is here yet', others.map((q) => adBtn('kick', 'REMOVE ' + esc(q.name).toUpperCase() + (q.spec ? ' (WATCHING)' : ''), { v: q.pid })).join(''));
      }
    }
    $('adBody').innerHTML = h;
    if ($('adSave')) $('adSave').value = adSave;
    if ($('adPassFid')) { $('adPassFid').value = adPass.fid; $('adPassNote').value = adPass.note; $('adPassOut').value = adPass.out; }
  }
  // what each button does. Returns the line to show (or nothing).
  const AD = {
    money(v) { S().money = (S().money || 0) + (+v); TR.save.store(); A.play('buy'); return 'Added ' + cash(+v) + '.'; },
    setMoney() { const n = Math.floor(+$('adMoneyIn').value); if (!(n >= 0) || n > 1e12) return ['Type an amount first, like 50000.', true]; S().money = n; TR.save.store(); A.play('buy'); return 'You now have ' + cash(n) + '.'; },
    lv(v) { let lv = TR.Prog.level(); for (let i = 0; i < +v; i++) { const n = TR.Prog.levelUp(); if (n === lv) break; lv = n; } A.play('level'); return 'You are level ' + lv + ' now.'; },
    pass() { TR.More.passXp(400 * 31); TR.save.store(); A.play('level'); return 'The battle pass is full: every reward is yours.'; },
    unlock() { adminUnlock(); return 'Everything in the shop is yours now: every weapon, skin, wrap, outfit, emote, charm, knockout effect and paint.'; },
    attach() { const k = S().wko = S().wko || {}; for (const id in TR.WEAPONS) if (TR.Extra.ATT.some((a) => TR.Extra.fits(id, a.id))) k[id] = Math.max(k[id] || 0, 50); TR.save.store(); A.play('level'); return 'Every attachment for every weapon is unlocked.'; },
    pvp() { S().botWins = Math.max(S().botWins || 0, PVP_WINS); TR.save.store(); A.play('buy'); return 'Online play is open on this device.'; },
    mis() { const n = TR.Prog.finishMissions(); A.play('buy'); return n ? 'Finished ' + n + (n === 1 ? ' mission' : ' missions') + ' and paid the rewards.' : 'Today\'s missions were already done.'; },
    week() { return TR.Extra.weekFinish() ? 'The weekly challenge is done and the prize is yours.' : 'This week\'s challenge was already done.'; },
    daily() { const d = daily(); d.last = 0; d.spin = 0; TR.save.store(); A.play('buy'); return 'The daily reward and the lucky spin are ready again. Open DAILY in the lobby.'; },
    rp(v) { S().rp = Math.max(0, TR.Extra.rp() + (+v)); TR.save.store(); A.play('ui'); return 'You are ' + TR.Extra.rankName() + ' with ' + TR.Extra.rp() + ' RP.'; },
    copy(v) { S().copyLv = +v ? 1 : 0; TR.save.store(); A.play('ui'); return 'Your copy now plays at ' + TR.Extra.copyPct() + '% skill.'; },
    export() { const o = Object.assign({}, S()); delete o.ownerKey; adSave = JSON.stringify(o); A.play('buy'); setTimeout(() => { const t = $('adSave'); if (t) { t.focus(); t.select(); } }, 30); return 'Your save is in the box as text (' + adSave.length.toLocaleString('en-US') + ' letters). Copy it and keep it somewhere safe. Your owner sign-in is not in it.'; },
    import() {
      let o = null;
      try { o = JSON.parse($('adSave').value); } catch (e) { o = null; }
      if (!o || typeof o !== 'object' || Array.isArray(o) || typeof o.money !== 'number' || !o.owned || typeof o.owned !== 'object') return ['That is not a save. Paste the text that EXPORT gave you.', true];
      const key = S().ownerKey; delete o.ownerKey;
      for (const k of Object.keys(S())) delete S()[k];
      Object.assign(S(), o); if (key) S().ownerKey = key;
      TR.save.store(); A.play('level'); adReload(); return 'Save loaded. The game starts again with it...';
    },
    reset() {
      if (!adSure || Date.now() - adSure > 8000) { adSure = Date.now(); A.play('empty'); return ['This erases your money, level, unlocks and settings on this device. It cannot be undone. Press the button again to go ahead.', true]; }
      const key = S().ownerKey; adSure = 0;
      for (const k of Object.keys(S())) delete S()[k];
      if (key) S().ownerKey = key;
      TR.save.store(); adReload(); return 'Save erased. The game starts again as new (you stay signed in as owner)...';
    },
    speed(v) { G.admin.speed = +v; A.play('ui'); return +v === 1 ? 'The game runs at normal speed.' : 'Game speed: ' + v + ' times. It applies in matches against bots.'; },
    hp(v) {
      const p = G.player; G.admin.hp = +v; A.play('ui');
      if (p && !Net.live) { if (+v) p.hpFixed = +v; else if (G.inMatch && G.mode && G.mode.id === '1v7' && p.team === 0) p.hpFixed = SOLO_HP; else delete p.hpFixed; p.hp = Math.min(p.alive ? p.maxHp : 0, +v ? p.maxHp : p.hp); if (+v && p.alive) p.hp = p.maxHp; }
      return +v ? 'Your health is ' + (+v).toLocaleString('en-US') + ' in games against bots.' : 'Your health is back to normal.';
    },
    alloff() { const keep = { fps: G.admin.fps, nohud: G.admin.nohud }; G.admin = keep; AD.hp(0); return 'Every power is off.'; },
    heal() { const p = G.player; if (p.alive) p.hp = p.maxHp; A.play('buy'); return 'Back to full health.'; },
    refill() { for (const w of G.player.weapons) { if (w.def && w.def.mag) w.ammo = w.def.mag; w.reloadT = 0; w.cd = 0; } A.play('buy'); return 'Every weapon and throwable is full.'; },
    tp() { const s = lookSpot(0.9), p = G.player; if (!s || !p.alive) return ['There is no room to stand there.', true]; p.x = s.x; p.y = s.y; p.z = s.z; p.vx = p.vy = p.vz = 0; FX.beam(p.x, p.z, [1, 0.85, 0.3], 0.5); A.play('tp'); closeAdmin(); },
    tpFoe() {
      const p = G.player, f = foesOf(p).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
      if (!f || !p.alive) return ['There is no rival to go to.', true];
      for (const d of [2.6, 1.8, 4]) for (const a of [0, 0.8, -0.8, 1.6, -1.6, 3.14]) {
        const x = f.x + Math.sin(f.yaw + a) * d, z = f.z + Math.cos(f.yaw + a) * d;
        if (Math.abs(x) > World.hx - 0.6 || Math.abs(z) > World.hz - 0.6 || World.overlap(x, f.y + 0.05, z, 0.45, 1.8)) continue;
        p.x = x; p.y = f.y; p.z = z; p.vx = p.vy = p.vz = 0; p.yaw = Math.atan2(-(f.x - x), -(f.z - z)); p.pitch = 0; FX.beam(x, z, [1, 0.85, 0.3], 0.5); A.play('tp'); closeAdmin(); notice('ADMIN', 'You are behind ' + f.name); return;
      }
      return ['There is no room next to ' + f.name + '.', true];
    },
    give() {
      const p = G.player, id = adWep, slot = PRIMARIES.indexOf(id) >= 0 ? 0 : SECONDARIES.indexOf(id) >= 0 ? 1 : MELEES.indexOf(id) >= 0 ? 2 : 3;
      if (!TR.WEAPONS[id] || !p.alive) return ['Pick a weapon first.', true];
      if (p.infected || p.prop || G.rule === 'gun' || G.fixed) return ['This mode picks your weapons for you.', true];
      const hp = p.hp, guns = (p.loadout.guns || []).slice(); guns[slot] = id;
      p.loadout = Object.assign({}, p.loadout, { guns }); p.equip(); p.cur = Math.min(slot, p.weapons.length - 1); p.hp = Math.min(hp, p.maxHp);
      A.play('buy'); closeAdmin(); notice('ADMIN', 'You have the ' + (TR.WEAPONS[id].kind || TR.WEAPONS[id].name) + ' for this round');
    },
    ko() { adminKoAll(); },
    bring() {
      const p = G.player, fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), list = foesOf(p).filter((c) => !c.veh && !c.ride && !c.boss); let n = 0;
      list.forEach((c, i) => {
        const side = (i - (list.length - 1) / 2) * 1.6, x = p.x + fx * 7 + fz * side, z = p.z + fz * 7 - fx * side;
        if (Math.abs(x) > World.hx - 0.6 || Math.abs(z) > World.hz - 0.6 || World.overlap(x, p.y + 0.05, z, 0.45, 1.8)) return;
        c.x = x; c.y = p.y; c.z = z; c.vx = c.vy = c.vz = 0; if (c.bot) { c.bot.repathT = 0; c.bot.path = []; } n++;
      });
      A.play('tp'); closeAdmin(); notice('ADMIN', n ? n + (n === 1 ? ' rival is' : ' rivals are') + ' in front of you' : 'There was no room in front of you');
    },
    bot(v) {
      const p = G.player, mate = v === 'mate', diff = TR.DIFFS[S().diff] || TR.DIFFS.l2;
      if (G.chars.length >= 24) return ['That is enough bots for one match.', true];
      const name = botNames().find((n) => !G.chars.some((c) => c.name === n)) || 'Bot ' + G.nextId;
      const c = new TR.Char(G.nextId++, name, mate ? p.team : 1 - p.team, false, botLoadout());
      c.dmgMul = diff.dmg; Bots.init(c, diff, 'attack', 0);
      c.spawn(G.rule === 'ko' ? TR.pick(World.spawns[c.team]) : farSpot(c)); G.chars.push(c);
      if (G.rule === 'gun') { c.rung = 0; giveGun(c); }
      FX.beam(c.x, c.z, TR.colOf(c), 0.6); A.play('spawn');
      return name + ' joined ' + (mate ? 'your team.' : 'the rivals.');
    },
    unbot() {
      const p = G.player, c = G.chars.filter((q) => q !== p && !q.isPlayer && q.bot && !q.boss && !q.copy && (G.ffa || q.team !== p.team)).pop();
      if (!c || foesOf(p).length + G.chars.filter((q) => !q.alive && q !== p && (G.ffa || q.team !== p.team)).length <= 1) return ['The last rival stays, or there would be no match.', true];
      if (c.veh) { if (c.veh.driver === c) c.veh.driver = null; c.veh = null; }
      c.alive = false; G.chars = G.chars.filter((q) => q !== c); A.play('ui');
      return c.name + ' left the match.';
    },
    botlv(v) { const d = TR.DIFFS[v]; if (!d) return; for (const c of G.chars) if (c.bot && !c.isPlayer && !c.copy && !c.boss && !c.zombie) { c.bot.diff = d; c.dmgMul = d.dmg; } A.play('ui'); return 'Every bot in this match is ' + d.name + ' now (' + d.tip.toLowerCase() + ').'; },
    veh() { const s = frontSpot(6), v = TR.Veh.add(adVeh, s.x, s.z, G.player.yaw); if (!v) return ['That vehicle could not be made.', true]; FX.beam(s.x, s.z, [1, 0.85, 0.3], 0.6); A.play('spawn'); closeAdmin(); notice('ADMIN', v.T.name + ' in front of you. Press F next to it to get in'); },
    crate() { const s = frontSpot(4); TR.More.dropCrate(s.x, s.z, TR.pick(['rpg', 'minigun', 'railgun', 'flamer', 'launcher'])); A.play('buy'); closeAdmin(); notice('ADMIN', 'A supply crate is coming down in front of you'); },
    pow() { const s = frontSpot(3), kind = TR.pick(Object.keys(POWS)); (G.pows = G.pows || []).push({ x: s.x, z: s.z, kind, t: 0 }); A.play('buy'); closeAdmin(); notice('ADMIN', 'A power-up is in front of you'); },
    strike() { const s = lookSpot(0), p = G.player; if (!s) return ['Look at the ground where it should land.', true]; TR.More.callStrike(p, s.x, s.z); A.play('buy'); closeAdmin(); notice('ADMIN', 'Air strike on the way. Stand back'); },
    win() { closeAdmin(); endRound(G.player.team, 'out'); },
    lose() { closeAdmin(); endRound(1 - G.player.team, 'out'); },
    winAll() { closeAdmin(); G.wins[G.player.team] = WIN_ROUNDS - 1; endRound(G.player.team, 'out'); },
    time() { G.roundT += 60; A.play('buy'); return 'One more minute on the clock.'; },
    quit() { closeAdmin(); enterHub(); },
    fps() { G.admin.fps = !G.admin.fps; A.play('ui'); show('adHud', !!G.admin.fps); return 'The FPS and position line is ' + (G.admin.fps ? 'on (top of the screen).' : 'off.'); },
    nohud() { G.admin.nohud = !G.admin.nohud; A.play('ui'); $('hud').classList.toggle('nohud', !!G.admin.nohud); return G.admin.nohud ? 'The screen panels are hidden. Press U to open this panel and bring them back.' : 'The screen panels are back.'; },
    build() {
      adMsg('This game is build ' + BUILD + '. Checking the public link...');
      fetch(PUBLIC_URL + '?t=' + Date.now()).then((r) => r.text()).then((t) => { const m = /game\.js\?v=(\d+)/.exec(t), v = m ? m[1] : ''; adMsg(!v ? 'Could not read the build of the public link.' : v === BUILD ? 'The public link is on the same build as this game: ' + v + '.' : 'The public link is on build ' + v + '. This game is build ' + BUILD + '.', !v || v !== BUILD); }, () => adMsg('Could not reach the public link from here. This game is build ' + BUILD + '.', true));
      return null;
    },
    nums() { if (isOwner()) setTimeout(adminNumbers, 0); return null; },
    passMake(v) {
      if (!isOwner()) return;
      const fid = adPass.fid = adPass.fid.toUpperCase().replace(/[^A-Z0-9]/g, ''), note = adPass.note = Net.clean(adPass.note, 12).replace(/[^\w \-]/g, '').trim();
      if (!/^[A-Z2-9]{6}$/.test(fid)) { adPass.out = ''; return ['Type your friend\'s friend code first: 6 letters and numbers.', true]; }
      if (fid === TR.More.fid()) { adPass.out = ''; return ['That is your own code. You are the owner already.', true]; }
      const code = TR.Clan.passMake(fid, +v);
      if (!code) { adPass.out = ''; return ['The pass could not be made on this device. Sign in again with your owner link.', true]; }
      const list = (Array.isArray(S().passes) ? S().passes : []).filter((q) => q.f !== fid);
      list.unshift({ f: fid, n: note, e: +v > 0 ? Math.floor(Date.now() / 86400000) + (+v) : 0 }); S().passes = list.slice(0, 30); TR.save.store();
      adPass.out = code; A.play('buy');
      return 'Admin pass for ' + (note || fid) + ', good ' + TR.Clan.passText(code) + '. Send it to them: they paste it under PROFILE, then CLAN.';
    },
    passCopy() {
      if (!adPass.out) return;
      const no = () => adMsg('Could not copy by itself. Select the pass and copy it.', true);
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(adPass.out).then(() => adMsg('Pass copied. Send it to your friend.'), no); else no(); } catch (x) { no(); }
      A.play('ui'); return null;
    },
    passForget(v) { S().passes = (Array.isArray(S().passes) ? S().passes : []).filter((q) => q.f !== v); TR.save.store(); A.play('ui'); return 'Taken off your list. The pass itself keeps working until its end date.'; },
    lock() { if (!Net.on || !Net.isHost) return; Net.locked = !Net.locked; A.play('ui'); return Net.locked ? 'The room is locked. Nobody new can come in until you unlock it.' : 'The room is open again.'; },
    kick(v) { const q = Net.room && (Net.room.players || []).find((x) => x.pid === +v); if (!q || !Net.kick(+v)) return ['That player is not in the room any more.', true]; A.play('ui'); return q.name + ' was removed from the room.'; }
  };
  function adReload() { if (TR.debug.noReload) return; setTimeout(() => location.reload(), 900); }
  function adminClick(e) {
    const tab = e.target.closest('#adTabs button'), pw = e.target.closest('.adt'), b = e.target.closest('.adb');
    if (!isAdmin()) return;
    A.init();
    if (tab) { if (tab.dataset.t === 'pass' && !isOwner()) return; adTab = tab.dataset.t; adSure = 0; A.play('ui'); renderAdmin(); adMsg(''); return; }
    if (pw) { const k = pw.dataset.p, a = ADMIN_POWERS.find((x) => x[0] === k); if (!a || Net.live || Net.on) return; G.admin[k] = !G.admin[k]; A.play('ui'); renderAdmin(); adMsg(a[1] + ' is ' + (G.admin[k] ? 'on. It stays on until you switch it off or close the game.' : 'off.')); return; }
    if (!b || b.disabled || !AD[b.dataset.a]) return;
    if ($('adSave')) adSave = $('adSave').value;
    if ($('adPassFid')) { adPass.fid = $('adPassFid').value; adPass.note = $('adPassNote').value; }
    if (b.dataset.a !== 'reset') adSure = 0;
    const out = AD[b.dataset.a](b.dataset.v);
    if ($('admin').classList.contains('hidden')) return;
    renderAdmin();
    if (out === null) return;
    if (Array.isArray(out)) adMsg(out[0], out[1]); else adMsg(out || '');
  }
  function adminHud(dt) {
    if (!G.admin.fps || !isAdmin()) return;
    const f = adFps, p = G.player; f.n++; f.t += dt;
    if (f.t < 0.5) return;
    f.v = Math.round(f.n / f.t); f.n = 0; f.t = 0;
    setText($('adHud'), f.v + ' FPS   x ' + p.x.toFixed(1) + '  y ' + p.y.toFixed(1) + '  z ' + p.z.toFixed(1) + '   ' + (World.def ? World.def.name : '') + '   ' + G.chars.length + ' players   build ' + BUILD);
  }
  function openAdmin() {
    if (!isAdmin()) return;
    if (adTab === 'pass' && !isOwner()) adTab = 'acc';
    I.keys = {}; I.L = I.R = false;
    if (G.inMatch) { G.paused = true; show('pause', false); show('loadout', false); unlock(); }
    setText($('adTitle'), (isOwner() ? '\u{1F451}' : '\u{1F6E1}\uFE0F') + ' ADMIN PANEL');
    show('admin', true); adSure = 0; renderAdmin();
    adMsg('Only your owner account can open this panel. It changes your own game on this device.');
  }
  function closeAdmin() { if ($('admin').classList.contains('hidden')) return; show('admin', false); if (G.inMatch) { setPaused(false); if (G.phase !== 'hub') lock(); } }
  function adminUnlock() {
    const o = S().owned = S().owned || {};
    for (const id of PRIMARIES.concat(SECONDARIES, MELEES, UTILS)) o[id] = true;
    for (const id in TR.SKINS) o['s_' + id] = true;
    for (const id in TR.EMOTES) o['e_' + id] = true;
    for (const id in TR.CHARMS) o['c_' + id] = true;
    for (const id in KOFX) o['k_' + id] = true;
    for (const id in FINISHES) o['f_' + id] = true;
    for (const id in OUTFITS) o['o_' + id] = true;
    for (const id in TR.VPAINTS) o['v_' + id] = true;
    TR.Plus.unlockPets();
    TR.save.store(); A.play('level');
  }
  function adminKoAll() {
    const p = G.player; let n = 0;
    for (const c of foesOf(p)) { c.protectT = 0; c.shieldT = 0; Combat.damage(c, 99999, p, false, p.wep && p.wep.id); n++; }
    closeAdmin(); notice('ADMIN', n ? 'Knocked out ' + n + (n === 1 ? ' rival' : ' rivals') : 'There was nobody to knock out');
  }
  // how many times the game was opened and played: the same numbers stats.html draws, fetched only when you press the button
  function adminNumbers() {
    const box = $('adNums'), day = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10), api = 'https://abacus.jasoncameron.dev/get/' + COUNT_NS + '/';
    const rows = [['Opened, all time', 'opens-total'], ['Opened today', 'opens-' + day], ['Matches started, all time', 'matches-total'], ['Matches started today', 'matches-' + day], ['Phones and computers, all time', 'devices-total']];
    box.innerHTML = rows.map((r) => '<div class="adn"><span>' + r[0] + '</span><b>...</b></div>').join('');
    rows.forEach((r, i) => {
      const put = (t) => { const el = box.children[i]; if (el) el.lastChild.textContent = t; };
      fetch(api + r[1]).then((x) => (x.ok ? x.json() : { value: 0 })).then((j) => put(String((j && j.value) || 0)), () => put('could not load'));
    });
    adMsg('These count the public link only (not itch.io or the artifact). Nothing about any player is stored.');
  }
  // Weapons are picked in the lobby, on the range, and in the countdown before a round (or between zombie waves). Not in the middle of a fight.
  const loLocked = () => G.inMatch && (G.phase === 'live' || G.phase === 'roundEnd') && !(G.rule === 'waves' && G.waveBreak > 0);
  function openLoadout(atStart) {
    if (G.inMatch && G.player && G.player.ghost) return;   // (you are only watching)
    loTab(false);
    if (G.rule === 'gun' && G.inMatch && G.phase !== 'hub' && G.phase !== 'range') { notice('GUN GAME', 'This mode picks your weapons: every knockout gives you the next one'); return; }
    if (G.fixed && G.inMatch && G.phase !== 'hub' && G.phase !== 'range') { notice('MOON SNIPERS', 'This mode picks your weapons: everyone carries sniper rifles'); return; }
    if (G.inMatch && G.player && G.player.infected && G.phase !== 'hub') { notice('YOU ARE INFECTED', 'The infected carry no weapons: one touch tags a survivor'); return; }
    if (atStart !== true && loLocked()) { notice('WEAPONS ARE LOCKED', 'Pick them in the lobby, or in the countdown before a round starts'); return; }
    const ars = !G.inMatch || G.phase === 'hub';   // the lobby gets the catalogue; a match gets the quick picker
    $('loadout').classList.toggle('arsenal', ars); arSel = null;
    $('loTitle').textContent = atStart === true ? 'CHOOSE YOUR LOADOUT' : ars ? 'WEAPONS' : 'LOADOUT & SHOP';
    $('btnLoDone').textContent = atStart === true ? 'START' : 'DONE';
    I.keys = {}; I.L = I.R = false;
    if (G.inMatch) { G.paused = true; show('pause', false); unlock(); }
    if (ars && G.inMatch && TR.R.ok) { show('loadout', false); wvOpen(); return; }   // in the lobby: the 3D weapon viewer
    show('loadout', true);
    renderLoadout();
  }
  function closeLoadout() {
    wvClose();
    if (Net.on) Net.setLoadout(myLoadout());
    if (G.inMatch) { setPaused(false); if (G.phase !== 'hub') lock(); } else { show('loadout', false); renderLobby(); }
  }
  // Owner code: unlocks the balisong on this device without paying.
  function redeem() {
    if (/^(A1|C1)\./.test($('loCode').value.trim())) {   // a clan invite or an admin pass
      const out = TR.Clan.use($('loCode').value); A.init(); A.play(out[1] ? 'empty' : 'level'); loMsg(out[0], !!out[1]); if (!out[1]) $('loCode').value = '';
      return;
    }
    if (ownerSignIn($('loCode').value)) {   // the owner's key also works here, for places where the link cannot be used
      S().ownerKey = $('loCode').value.trim(); S().owned = S().owned || {}; S().owned.balisong = true; S().fit = 'founder'; S().charm = 'crown'; TR.save.store(); $('loCode').value = '';
      A.init(); A.play('level'); loMsg('Signed in as the owner. The Founder outfit and the Founder\'s Crown charm are yours, and they are on.'); renderLoadout(true);
      const q = G.player; if (q && G.inMatch) { q.loadout = myLoadout(); q.equip(); if (Net.live) Net.setLoadout(q.loadout); }
      return;
    }
    const t = $('loCode').value.trim().toUpperCase();
    let h = 5381;
    for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
    if (h !== 463900747) { A.init(); A.play('empty'); loMsg('That code did not work.', true); return; }
    S().owned.balisong = true; S().melee = 'balisong'; TR.save.store(); $('loCode').value = '';
    A.init(); A.play('buy'); loMsg('Balisong unlocked!'); renderLoadout(true);
    const p = G.player; if (p && G.inMatch) { p.loadout = myLoadout(); p.equip(); if (Net.live) Net.setLoadout(p.loadout); }
  }
  function options(boxId, list, key, onPick, cls) {
    const box = $(boxId);
    box.innerHTML = '';
    for (const o of list) {
      const b = document.createElement('button');
      b.className = 'opt' + (cls ? ' ' + cls : '') + (S()[key] === o.id ? ' on' : '');
      b.innerHTML = esc(o.name) + (o.tip ? '<small>' + esc(o.tip) + '</small>' : '');
      b.onclick = () => { S()[key] = o.id; TR.save.store(); A.init(); A.play('ui'); if (onPick) onPick(); renderLobby(); };
      box.appendChild(b);
    }
  }
  function renderLobby() {
    options('optMode', ALL_MODES.map((m) => ({ id: m.id, name: m.name || m.id, tip: m.tip })), 'mode', makeRoster);
    // Free-for-all has its own list: the very big maps
    const big = S().mode === 'ffa' || S().mode === 'br', hide = S().mode === 'hide', moon = S().mode === 'moon';   // (hide and seek has its own maps too)
    S().moonmap = 'moonbase'; if (typeof S().sky !== 'string') S().sky = ''; if (typeof S().wx !== 'string') S().wx = '';
    if (big && !S().bigmap) S().bigmap = 'random';
    if (hide && !S().hidemap) S().hidemap = 'random';
    if (S().mode === 'subs') { S().submap = 'abyss'; options('optMap', TR.BIGMAPS.filter((m) => m.id === 'abyss').map((m) => ({ id: m.id, name: m.name, tip: m.desc.split('.')[0] })), 'submap'); }
    else if (moon) options('optMap', TR.MAPS.filter((m) => m.id === 'moonbase').map((m) => ({ id: m.id, name: m.name, tip: m.desc.split('.')[0] })), 'moonmap');
    else options('optMap', [{ id: 'random', name: 'Random', tip: 'Surprise me' }].concat((big ? TR.BIGMAPS : hide ? TR.HIDEMAPS : TR.MAPS).map((m) => ({ id: m.id, name: m.name, tip: m.desc.split('.')[0] })), big || hide ? [] : [{ id: 'custom', name: 'My Map', tip: 'Built in the map maker' }]), big ? 'bigmap' : hide ? 'hidemap' : 'map');
    if (!TR.DIFFS[S().diff]) S().diff = S().diff === 'easy' ? 'l2' : 'l3'; // saves from before bot levels
    options('optDiff', Object.keys(TR.DIFFS).map((id) => ({ id, name: TR.DIFFS[id].name, tip: TR.DIFFS[id].tip })), 'diff');
    options('optSky', TR.Plus.SKIES.map((q) => ({ id: q[0], name: q[1] })).concat({ id: 'random', name: 'Surprise' }), 'sky', null, 'mini');
    options('optWx', TR.Plus.wxs().map((q) => ({ id: q[0], name: q[1] })).concat({ id: 'random', name: 'Surprise' }), 'wx', null, 'mini');
    if (!S().rules || typeof S().rules !== 'object') S().rules = {};
    TR.Fun.ruleBtns($('optRules'), S().rules, true, () => TR.save.store());
    if (!TR.All.LENS.some((q) => q.id === S().allLen)) S().allLen = 'all';
    show('allOpt', S().mode === 'all'); options('optAll', TR.All.LENS, 'allLen');
    myLoadout();
    myLoadout();
    $('shopInfo').textContent = 'Money: ' + cash(S().money || 0);
    options('optPerk', Object.keys(TR.PERKS).map((id) => ({ id, name: TR.PERKS[id].name, tip: TR.PERKS[id].tip })), 'perk', null, 'left');
    const row = (name, you) => '<div class="pl' + (you ? ' you' : '') + '">' + esc(name) + (you ? '' : '<i>BOT</i>') + '</div>';
    $('rosterB').innerHTML = row(playerName(), true) + G.roster.blue.map((n) => row(n)).join('');
    $('rosterR').innerHTML = G.roster.red.map((n) => row(n)).join('');
    const special = {
      subs: 'Sub Battle: 15 against 15 on Deep Blue, and everybody crews a submarine. Each submarine has four jobs: the first one in drives, the second fires the missiles, the third lays the mines and the fourth rides along. You are inside the submarine and only see out through the periscope. Walk to another station and press ' + K('use') + ' to take that job. When a submarine goes down, its whole crew is knocked out and comes back in another one. The first team to ' + TR.Team.SUB_GOAL + ' knockouts wins.',
      ffa: 'Free-for-all: everyone is your rival on a very big map with vehicles, anti-air guns and supply crates. You come back after a knockout. The first to ' + FFA_GOAL + ' knockouts wins.',
      gun: 'Gun Game: every knockout gives you the next gun, and you come back after a knockout. The first to get a knockout with every gun wins.',
      waves: 'Zombies: you and two team mates hold out against waves of zombies. Anyone knocked out comes back when the wave is cleared. See how far you get.',
      koth: 'King of the Hill: everyone is your rival, and you come back after a knockout. Stand alone in the gold ring in the middle of the map to score a point every second. The first to ' + TR.More.HILL_GOAL + ' points wins.',
      br: 'Battle Royale: twelve players drop from a plane onto a very big map with vehicles and supply crates. The safe zone shrinks, and outside it you lose health. Nobody comes back. The last one standing wins.',
      boss: 'Boss Fight: you and three team mates against MEGA-BOT, a giant robot. Jump over its stomp, run from its rockets and its laser, and aim for the head. Team mates who are knocked out come back each time the robot gets angrier. The bot level sets how tough it is.',
      tdm: 'Team Deathmatch: two teams of five. You come back three seconds after a knockout. The first team to ' + TR.Team.TDM_GOAL + ' knockouts wins.',
      zones: 'Capture the Zones: three rings, A, B and C. Stand in a ring with no rival in it to raise your flag. Every zone your team holds scores a point every two seconds, so holding more fills your score faster. You come back after a knockout. The first team to ' + TR.Team.ZONE_GOAL + ' points wins.',
      infect: 'Infection: one player starts infected. The infected are green and fast, have no weapons, and one touch tags a survivor, who then joins them. Survivors win if anyone is still untagged after two and a half minutes. Now and then you are the one who starts infected.',
      hide: 'Hide and Seek: played on its own maze maps. The hiders look like the loose things lying around (crates, plants, chairs, bushes) and have 20 seconds to hide. The seekers then have two minutes or so to find and shoot them all, with a clue every 18 seconds. You take turns: one match you hide, the next one you seek.'
    }[G.mode.rule];
    if (G.mode.all) $('rules').innerHTML = TR.All.rulesHtml();
    else if (G.mode.copy) $('rules').innerHTML = '<b style="color:var(--gold)">Copy Bot: a duel against a bot that copies you. It carries your weapons and wears your look. When you jump, swap guns or dance, it does the same a moment later. Every round you win makes it sharper, and every round it wins makes it ease off, so it stays close to how well you play.</b> Right now its skill is ' + TR.Extra.copyPct() + '%. The first to win ' + WIN_ROUNDS + ' rounds wins.';
    else if (G.mode.ranked) $('rules').innerHTML = '<b style="color:var(--gold)">Ranked 1v1: a duel that counts. The first to win ' + WIN_ROUNDS + ' rounds wins the match. A win moves you up the ladder and a loss moves you down: Bronze, Silver, Gold, Platinum, Diamond, Champion. Your rivals get better as you climb, so the bot level is set for you.</b> You are ' + TR.Extra.rankName() + ' with ' + TR.Extra.rp() + ' RP.';
    else if (G.mode.moon) $('rules').innerHTML = '<b style="color:var(--gold)">Moon Snipers: two teams of four on the Moon Base. Gravity is low, so you jump much higher and float back down. Everyone carries a sniper rifle and a scout rifle. You come back three seconds after a knockout. The first team to ' + TR.Team.TDM_GOAL + ' knockouts wins.</b> Every knockout pays money.';
    else if (special) $('rules').innerHTML = '<b style="color:var(--gold)">' + special + '</b>' + (G.mode.rule === 'gun' ? '' : ' You choose your weapons in the game when the match starts. After that, M only works in the countdown before a round.') + ' Every knockout pays money.';
    else $('rules').innerHTML = 'Team knockout: when you are knocked out you stay out until the round ends, and so does everyone else. Knock out the whole rival team to win the round. The first team to win ' + WIN_ROUNDS + ' rounds wins the match.'
      + ' PLAY on the main menu picks a random mode and map for you. You win ' + cash(WIN_MONEY) + ' for every round you win. You choose your weapons in the game when the match starts. After that, M only works in the countdown before a round.' + (G.mode.id === '1v7' ? ' <b style="color:var(--gold)">1v7: you fight alone with 300,000 health and extra damage.</b>' : '');
    const w = S().botWins, open = pvpOpen(), pvp = $('btnPvp');
    pvp.className = 'btn ' + (open ? 'pvp' : 'locked');
    pvp.innerHTML = open ? 'PLAY ONLINE' : '&#128274; PVP';
    let h = open ? 'Online play is open' : 'Win ' + (PVP_WINS - w) + ' more bot ' + (PVP_WINS - w === 1 ? 'game' : 'games') + ' to unlock PvP';
    h += '<span class="pips">';
    for (let i = 0; i < PVP_WINS; i++) h += '<span' + (i < w ? ' class="on"' : '') + '></span>';
    $('unlockTxt').innerHTML = h + '</span>';
  }
  function openLobby() { makeRoster(); renderLobby(); show('menu', false); show('lobby', true); }
  function modal(title, text) { $('modalTitle').textContent = title; $('modalText').textContent = text; show('modal', true); }

  // ---------- online rooms ----------
  // PLAY ONLINE: one player makes a room and gets a code, friends type the code to join. The room picks teams, mode
  // and map, and has its own chat. js/net.js does the connecting; this is the part you see.
  function onStatus(text, warn) {
    const el = $('onMsg'); el.textContent = text || ''; el.className = 'lotip' + (warn ? ' warn' : '');
    const busy = Net.state === 'opening';
    $('onCreate').disabled = busy || !!G.guest; $('onJoin').disabled = busy; $('onWatch').disabled = busy;
    $('onCreate').textContent = G.guest ? 'LOCKED: ' + S().botWins + ' / ' + PVP_WINS + ' BOT WINS' : 'CREATE ROOM';
  }
  // JOIN in the friends list: the online screen with your friend's room code already typed in
  function joinRoom(code) {
    toOnline(true, true);
    if ($('online').classList.contains('hidden')) return;   // (this browser cannot connect players: the message says why)
    $('onCode').value = code;
    if ($('onName').value) $('onJoin').click(); else onStatus('Type a name, then press JOIN to enter your friend\'s room.');
  }
  // guest: you were invited (an invite link, or JOIN in the friends list). A guest may join a friend's room before
  // beating the bots 3 times, but cannot start a room of their own until then.
  function toOnline(quiet, guest) {
    if (quiet !== true) { A.init(); A.play('ui'); }
    G.guest = !pvpOpen() && guest === true;
    if (!pvpOpen() && !G.guest) { const w = S().botWins; modal('PVP LOCKED', 'Win ' + (PVP_WINS - w) + ' more ' + (PVP_WINS - w === 1 ? 'game' : 'games') + ' against bots to unlock online play.'); return; }
    if (!window.RTCPeerConnection || !window.WebSocket) { modal('PLAY ONLINE', 'This browser cannot connect players to each other. Try a recent version of Chrome, Edge, Firefox or Safari.'); return; }
    G.inMatch = false; G.paused = false; G.phase = '';
    unlock();
    ['hud', 'pause', 'results', 'menu', 'loadout', 'lobby', 'room'].forEach((s) => show(s, false));
    $('onName').value = S().name || '';
    show('online', true); onStatus('');
  }
  function myName() {
    const raw = Net.clean($('onName').value, 12);
    S().name = raw; TR.save.store();
    return Net.name(raw, 1 + ((Math.random() * 98) | 0));   // (your clan tag is added from your clan card)
  }
  function openRoom() {
    G.inMatch = false; G.paused = false; G.phase = '';
    unlock();
    ['hud', 'pause', 'results', 'menu', 'loadout', 'lobby', 'online', 'modal'].forEach((s) => show(s, false));
    renderRoom(); show('room', true); voiceUi();
  }
  function roomLine(name, text) {
    const box = $('roomLog'), el = document.createElement('div');
    if (name) { const b = document.createElement('b'); b.textContent = name + ': '; el.appendChild(b); } else el.className = 'sys';
    el.appendChild(document.createTextNode(text));
    box.appendChild(el);
    while (box.children.length > 40) box.removeChild(box.firstChild);
    box.scrollTop = box.scrollHeight;
  }
  function roomOpts(boxId, list, key) {
    const box = $(boxId), r = Net.room, host = Net.isHost;
    box.innerHTML = '';
    for (const o of list) {
      const b = document.createElement('button');
      b.className = 'opt' + (r[key] === o.id ? ' on' : '') + (host ? '' : ' ro');
      b.disabled = !host;
      b.innerHTML = esc(o.name) + (o.tip ? '<small>' + esc(o.tip) + '</small>' : '');
      if (host) b.onclick = () => {
        A.init();
        if (key === 'mode') {
          const md = ONLINE_MODES.find((m) => m.id === o.id), cap = md.rule ? [ROOM_MAX, 0] : md.n;
          if (cap[0] + cap[1] < r.players.length) { A.play('empty'); roomLine('', 'There are too many players in the room for ' + o.id + '.'); return; }
          if ((r.mode === 'ffa') !== (o.id === 'ffa')) r.map = 'random';   // (Free-for-all has its own, very big maps)
          r.cap = cap.slice(); r.mode = o.id; Net.fit();
        } else r[key] = o.id;
        A.play('ui'); Net.changed();
      };
      box.appendChild(b);
    }
  }
  // Who is in which team. A little speaker shows next to anyone who is talking.
  function roomRoster() {
    const r = Net.room;
    if (!r) return;
    const cap = Array.isArray(r.cap) ? r.cap : [3, 3], players = Array.isArray(r.players) ? r.players : [], V = Net.voice;
    for (let t = 0; t < 2; t++) {
      const mine = players.filter((p) => p.team === t);
      let h = mine.map((p) => '<div class="pl' + (p.pid === Net.pid ? ' you' : '') + '">' + (p.cs ? '\u2605 ' : '') + esc(p.name) + (p.pid === Net.pid ? ' (you)' : '') + (p.ck && p.pid !== Net.pid && p.ck === TR.Clan.myKey() ? '<i class="mate">CLAN</i>' : '') + (p.lv ? TR.Prog.badge(p.lv) : '') + (V.talking[p.pid] ? ' \u{1F50A}' : '') + (p.pid === 1 ? '<i>HOST</i>' : '') + TR.Pol.Mod.btns(p) + '</div>').join('');
      for (let i = mine.length; i < Math.min(8, cap[t] | 0); i++) h += r.bots ? '<div class="pl open">Bot<i>BOT</i></div>' : '<div class="pl open">Open place</div>';
      const el = $(t ? 'roomR' : 'roomB');
      if (el._h !== h) { el._h = h; el.innerHTML = h; }
    }
  }
  // Voice chat buttons and signs: MIC and VOICES in the room and the menu, and a small MIC sign in the match (N key).
  function voiceUi(msg) {
    const V = Net.voice, has = Net.on && V.ok, r = Net.room, who = [];
    $('roomMic').textContent = $('pauseMic').textContent = 'MIC: ' + (V.mic ? 'ON' : 'OFF');
    $('roomHear').textContent = $('pauseHear').textContent = 'VOICES: ' + (V.hear ? 'ON' : 'OFF');
    $('roomMic').classList.toggle('live', V.mic); $('pauseMic').classList.toggle('live', V.mic);
    show('roomMic', has); show('roomHear', has); show('pauseVoice', has);
    show('voice', has && Net.live); $('voice').classList.toggle('live', V.mic);
    setText($('voiceMic'), V.mic ? 'MIC ON' : 'MIC OFF');
    if (r && Array.isArray(r.players)) for (const p of r.players) if (p && V.talking[p.pid] && p.pid !== Net.pid) who.push(String(p.name));
    setText($('voiceWho'), who.length ? '\u{1F50A} ' + who.join(', ') : '');
    const inRoom = !$('room').classList.contains('hidden');
    if (inRoom) roomRoster();
    if (typeof msg === 'string' && msg && Net.on) { if (inRoom) roomLine('', msg); else if (G.inMatch) notice('VOICE CHAT', msg); }
  }
  function renderRoom() {
    const r = Net.room;
    if (!r) return;
    const host = Net.isHost, cap = Array.isArray(r.cap) ? r.cap : [3, 3];
    setText($('roomCode'), String(r.code || ''));
    const big = r.mode === 'ffa';
    roomOpts('roomMode', ONLINE_MODES.map((m) => ({ id: m.id, name: m.name || m.id, tip: m.tip })), 'mode');
    roomOpts('roomMap', [{ id: 'random', name: 'Random', tip: 'Surprise me' }].concat((big ? TR.BIGMAPS : TR.MAPS).map((m) => ({ id: m.id, name: m.name, tip: m.desc.split('.')[0] }))), 'map');
    $('roomB').previousElementSibling.textContent = big ? 'PLAYERS' : 'BLUE TEAM'; $('roomR').parentNode.style.display = big ? 'none' : '';
    roomOpts('roomBots', [{ id: true, name: 'Fill with bots', tip: 'Bots take the empty places' }, { id: false, name: 'No bots', tip: 'Players only' }], 'bots');
    roomOpts('roomDiff', Object.keys(TR.DIFFS).map((id) => ({ id, name: TR.DIFFS[id].name, tip: TR.DIFFS[id].tip })), 'diff');
    if (host && (!r.rules || typeof r.rules !== 'object')) r.rules = {};
    TR.Fun.ruleBtns($('roomRules'), r.rules || {}, host, () => Net.changed());
    const players = Array.isArray(r.players) ? r.players : [], watchers = players.filter((p) => p.spec), iWatch = Net.isSpec();
    roomRoster();
    show('roomSpec', watchers.length > 0); setText($('roomSpec'), 'Watching: ' + watchers.map((p) => p.name + (p.pid === Net.pid ? ' (you)' : '')).join(', '));
    $('roomTeam').textContent = iWatch ? 'JOIN A TEAM' : 'SWITCH TEAM';
    $('roomInfo').textContent = iWatch ? (r.playing ? 'A match is being played right now.' : 'You are watching. When the match starts you see it through the players\' eyes. JOIN A TEAM lets you play instead, if there is a free place.')
      : r.playing ? 'A match is being played right now. You will be in the next one.'
      : host ? 'Tell your friends the room code ' + r.code + '. They press PLAY ONLINE, type the code and press JOIN. Press START MATCH when everyone is here.'
        : 'Waiting for ' + ((players.find((p) => p.pid === 1) || {}).name || 'the host') + ' to start the match.';
    show('roomStart', host); $('roomStart').disabled = !!r.playing;
    show('roomHostOnly', !host);
    show('roomCopy', true); show('roomAdmin', isAdmin() && host);
    show('roomBalance', host && !big && players.filter((p) => !p.spec).length > 2); $('roomBalance').disabled = !!r.playing;
  }
  // START MATCH (only the player who made the room): work out who plays where, then tell everyone.
  function roomStart() {
    const r = Net.room;
    if (!Net.isHost || !r || r.playing || Net.live) return;
    A.init();
    const mode = ONLINE_MODES.find((m) => m.id === r.mode) || MODES[2], ffa = mode.rule === 'ffa', diff = TR.DIFFS[r.diff] ? r.diff : 'l3';
    const def = ffa ? TR.BIGMAPS_ALL.find((m) => m.id === r.map) || TR.pick(TR.BIGMAPS) : TR.MAPS_ALL.find((m) => m.id === r.map) || TR.pick(TR.MAPS);
    const names = shuffle(BOT_NAMES.filter((n) => !r.players.some((p) => p.name === n))), chars = [];
    if (ffa) {
      // Free-for-all: everybody for themselves; bots make it up to twelve
      for (const pl of r.players.filter((q) => !q.spec)) chars.push({ name: pl.name, team: 0, pid: pl.pid, lv: pl.pid === Net.pid ? TR.Prog.level() : pl.lv | 0, lo: pl.pid === Net.pid ? myLoadout() : Net.loadoutOf(pl.pid) || cleanLoadout({ guns: [0, 0, 0, 0] }) });
      if (r.bots) for (let i = chars.length; i < 12; i++) chars.push({ name: names.pop() || 'Bot', team: 1, pid: 0, lo: botLoadout(diff), dm: TR.DIFFS[diff].dmg });
      if (chars.length < 2) { A.play('empty'); roomLine('', 'Free-for-all needs at least two players. Pick "Fill with bots", or wait for a friend.'); return; }
    } else for (let t = 0; t < 2; t++) {
      const mine = r.players.filter((p) => p.team === t);
      for (const pl of mine) chars.push({ name: pl.name, team: t, pid: pl.pid, lv: pl.pid === Net.pid ? TR.Prog.level() : pl.lv | 0, lo: pl.pid === Net.pid ? myLoadout() : Net.loadoutOf(pl.pid) || cleanLoadout({ guns: [0, 0, 0, 0] }) });
      if (r.bots) for (let i = mine.length; i < mode.n[t]; i++) chars.push({ name: names.pop() || 'Bot', team: t, pid: 0, lo: botLoadout(diff), dm: TR.DIFFS[diff].dmg });
    }
    if (!ffa && (!chars.some((c) => c.team === 0) || !chars.some((c) => c.team === 1))) { A.play('empty'); roomLine('', 'Each team needs at least one player. Pick "Fill with bots", or ask a friend to switch team.'); return; }
    chars.forEach((c, i) => { c.id = i; if (mode.id === '1v7' && c.team === 0) { c.hp = SOLO_HP; c.dm = 1.25; } });
    Net.begin({ map: def.id, mode: mode.id, diff, chars, rules: TR.Fun.cleanRules(r.rules) });
  }
  // An online match begins: the same list of players and bots is built on every computer in the room.
  function netMatch(cfg) {
    const mode = cfg && ONLINE_MODES.find((m) => m.id === cfg.mode), ffa = !!mode && mode.rule === 'ffa', def = cfg && (ffa ? TR.BIGMAPS_ALL : TR.MAPS_ALL).find((m) => m.id === cfg.map), list = cfg && Array.isArray(cfg.chars) ? cfg.chars : [];
    const spec = Net.isSpec();
    if (!mode || !def || list.length < 2 || list.length > 16 || list.filter((e) => e && e.pid === Net.pid).length !== (spec ? 0 : 1)) { Net.leave(); enterHub(true); modal('PLAY ONLINE', 'The match could not start. Try again.'); return; }
    A.init(); count('matches');
    const diff = TR.DIFFS[cfg.diff] || TR.DIFFS.l3, lane = [0, 0];
    G.mode = mode; G.quick = false; TR.Plus.voteClose();
    World.load(def); FX.clear();
    G.all = null; World.grav = 0; G.env = null; G.sky = null; G.pings = []; G.rules = TR.Fun.cleanRules(cfg.rules); G.rulesNext = null; G.fixed = !!G.rules.snipe; TR.Fun.matchStart();
    G.chars = []; G.earned = 0;
    for (const e of list) if (e && e.lo) TR.Clan.see(e.lo);   // (learn every clan's newest "removed" list before the names are made)
    list.forEach((e, i) => {
      e = e || {};
      const lo = cleanLoadout(e.lo), mine = e.pid === Net.pid, team = ffa ? (mine ? 0 : 1) : e.team === 1 ? 1 : 0;   // (Free-for-all: on your screen you are blue and everyone else is red)
      const c = new TR.Char(i, e.pid ? TR.Clan.prefix(lo) + Net.name(e.name, i + 1) : Net.clean(e.name, 12) || 'Bot', team, mine, lo);
      c.human = !!e.pid; c.pid = e.pid | 0; c.lv = e.pid ? TR.clamp(e.lv | 0, 0, 100) : 0;
      if (e.hp > 0) c.hpFixed = Math.min(SOLO_HP, +e.hp);
      c.dmgMul = TR.clamp(+e.dm || 1, 0.1, 3);
      if (mine) { G.player = c; Bots.init(c, TR.DIFFS.l3, 'attack', 0); }   // (the bot brain on your own player is only used by the ?auto test mode)
      else if (!e.pid && Net.isHost) Bots.init(c, diff, 'attack', LANES[lane[team]++ % LANES.length] * World.hz * 0.8);
      else c.puppet = true;
      G.chars.push(c);
    });
    if (G.rules.snipe) for (const c of G.chars) moonGuns(c);
    TR.Fun.applyRules();
    if (spec) {
      // you only watch: you are nobody in the match (not in the list of fighters), and your view follows the players
      const g = new TR.Char(list.length, 'Spectator', 2, true, cleanLoadout({ guns: [0, 0, 0, 0] }));
      g.ghost = true; Bots.init(g, TR.DIFFS.l3, 'attack', 0); g.alive = false; g.hp = 0; g.respawnT = 0; g.x = 0; g.z = 0; g.y = 0;
      G.player = g; G.specI = 0;
    }
    G.inMatch = true; G.paused = false; G.round = 1; G.wins = [0, 0]; G.matchOver = false; G.time = 0; G.helpT = 9;
    $('feed').innerHTML = '';
    ['menu', 'lobby', 'results', 'pause', 'modal', 'online', 'room', 'loadout'].forEach((s) => show(s, false));
    show('hud', true); $('hud').classList.remove('hub', 'range'); $('hud').classList.toggle('watch', spec); G.dnums = [];
    lock();
    G.rule = ffa ? 'ffa' : 'ko'; G.ffa = ffa; G.result = null; G.pows = []; G.wave = 0; endPodium(); TR.More.reset();
    if (ffa) findSpots();
    TR.Prog.matchStart();
    startRound();
    voiceUi();
    if (spec) { toast('YOU ARE WATCHING', 'Click or press A and D to watch another player. V looks from above. L leaves.', 5); return; }
    if (!TR.debug.auto) openLoadout(true);
  }
  Net.ui = {
    status: onStatus,
    voice: voiceUi,
    room() { renderRoom(); if (!Net.live && !$('online').classList.contains('hidden')) { openRoom(); $('roomLog').textContent = ''; roomLine('', Net.isHost ? 'Room ' + Net.code + ' is open.' : 'You joined room ' + Net.code + '.'); } },
    closed(text) { enterHub(true); modal('ROOM CLOSED', text); },
    note(text) { roomLine('', text); if (Net.live) feed(esc(text)); },
    roomSay(name, text) { if (TR.Pol.Mod.mutedName(name)) return; roomLine(name, text); if ($('room').classList.contains('hidden') === false) A.play('chat', 0.5); },
    start: netMatch,
    loadout: cleanLoadout,
    myLoadout: () => myLoadout(),
    say(c, text) { if (c && c.pid && TR.Pol.Mod.isMuted(c.pid)) return; say(c, text); },
    round(n, wins) {
      if (!G.inMatch) return;
      G.round = TR.clamp(n | 0, 1, 99); if (Array.isArray(wins)) G.wins = [TR.clamp(wins[0] | 0, 0, WIN_ROUNDS), TR.clamp(wins[1] | 0, 0, WIN_ROUNDS)];
      startRound();
    },
    go() { if (G.inMatch && G.phase === 'countdown') go(); },
    // you came to watch a match that is already on: this is where it stands
    sync(m) {
      if (!G.inMatch || !G.player.ghost) return;
      G.round = TR.clamp(m[1] | 0, 1, 99); if (Array.isArray(m[2])) G.wins = [TR.clamp(m[2][0] | 0, 0, WIN_ROUNDS), TR.clamp(m[2][1] | 0, 0, WIN_ROUNDS)];
      startRound();
      if (m[4] !== 'countdown') { G.phase = 'live'; $('toast').classList.add('hidden'); }
      if (Array.isArray(m[5])) for (const id of m[5]) { const c = G.chars[id]; if (c) { c.alive = false; c.hp = 0; c.respawnT = 0; } }
      G.roundT = TR.clamp(+m[6] || 0, 0, 999);
    },
    // Free-for-all: the host says who won, and somebody else's player is back after a knockout
    fin(id, why) {
      const w = G.chars[id];
      if (!G.inMatch || !w || !G.ffa) return;
      if (G.phase === 'countdown') G.phase = 'live';
      finish(w, Net.clean(why, 40));
    },
    spawn(c, x, z) { c.spawn({ x, z }); c.nb = null; c.yaw = Math.atan2(c.x, c.z); FX.beam(c.x, c.z, TR.colOf(c), 0.5); },
    rend(winner, code, wins) {
      if (!G.inMatch || !Array.isArray(wins)) return;
      if (G.phase === 'countdown') G.phase = 'live';
      endRound(winner === 1 ? 1 : 0, String(code), [TR.clamp(wins[0] | 0, 0, WIN_ROUNDS), TR.clamp(wins[1] | 0, 0, WIN_ROUNDS)]);
    },
    // A player left in the middle of a match: on the host's computer a bot takes over their character.
    gone(c) {
      if (!c.human) return;
      c.human = false; feed(nameHtml(c) + ' left the match');
      if (Net.isHost) { c.puppet = false; c.nb = c.raw = null; Bots.init(c, TR.DIFFS[Net.room && Net.room.diff] || TR.DIFFS.l3, 'attack', 0); if (c.veh) TR.Veh.leave(c, c.veh); }
    },
    // The browser tab is hidden, so the screen is not being drawn: keep the match moving for the other players.
    catchUp() {
      const t = performance.now();
      let dt = Math.min(0.25, (t - bgLast) / 1000);
      bgLast = t;
      if (!G.inMatch) return;
      restInput();
      while (dt > 0.001 && G.inMatch) { const h = Math.min(0.05, dt); update(h); dt -= h; }
    }
  };
  function initOnline() {
    $('onBack').onclick = () => enterHub();
    $('onCreate').onclick = () => {
      if (G.guest) return;
      A.init(); A.play('ui');
      const mode = MODES.find((m) => m.id === S().mode && m.id !== '1v7') || MODES[2];
      Net.create(myName(), { mode: mode.id, cap: mode.n.slice(), map: 'random', diff: TR.DIFFS[S().diff] ? S().diff : 'l3', bots: true });
      onStatus('Making a room...');
    };
    const join = (watch) => {
      A.init();
      const code = $('onCode').value.toUpperCase().replace(/[^A-Z]/g, '');
      if (code.length !== 5) { A.play('empty'); onStatus('Type the 5 letters of the room code your friend gave you.', true); return; }
      A.play('ui');
      Net.join(code, myName(), myLoadout(), watch === true);
      onStatus('Looking for room ' + code + '...');
    };
    $('onJoin').onclick = () => join(false); $('onWatch').onclick = () => join(true);
    $('onCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
    $('onCode').addEventListener('input', (e) => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5); });
    $('roomLeave').onclick = () => enterHub();
    $('roomStart').onclick = roomStart;
    $('roomTeam').onclick = () => { A.init(); A.play('ui'); Net.askSwap(); };
    $('roomWeapons').onclick = () => openLoadout();
    $('roomCopy').onclick = () => {
      // inside another page (itch.io, an app) this window's own address is no use to a friend: the link goes to the public game instead
      let top = false; try { top = window.top === window; } catch (e) { /* inside another page */ }
      const link = (top && /^https?:$/.test(location.protocol) ? location.origin + location.pathname : PUBLIC_URL) + '?room=' + Net.code;
      const shown = () => roomLine('', 'Send this link to your friends: ' + link);
      const copy = () => {
        const done = () => roomLine('', 'Invite link copied. Send it to your friends.');
        const old = () => { const t = document.createElement('textarea'); t.value = link; t.style.cssText = 'position:fixed;left:-99px;top:0;opacity:0'; document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) { /* not allowed here */ } t.remove(); if (ok) done(); else shown(); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(done, old); else old();
      };
      // on a phone: the share sheet (messages, mail and so on); anywhere else: copy it
      if (I.touch && navigator.share) navigator.share({ title: 'Trigger Rivals', text: 'Join my Trigger Rivals room ' + Net.code, url: link }).catch((e) => { if (!e || e.name !== 'AbortError') copy(); });
      else copy();
    };
    const send = () => { const inp = $('roomIn'); Net.roomSay(inp.value); inp.value = ''; inp.focus(); };
    $('roomSend').onclick = send;
    $('roomIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
    // voice chat: your microphone only comes on when you press MIC (or N in a match)
    const mic = () => { A.init(); A.play('ui'); Net.voice.setMic(!Net.voice.mic); }, hear = () => { A.init(); A.play('ui'); Net.voice.setHear(!Net.voice.hear); };
    $('roomMic').onclick = mic; $('pauseMic').onclick = mic; $('roomHear').onclick = hear; $('pauseHear').onclick = hear;
    $('voiceBtn').addEventListener('mousedown', (e) => e.stopPropagation());   // a click on it must not fire your gun
    $('voiceBtn').onclick = () => { $('voiceBtn').blur(); mic(); };
    $('loTabW').onclick = () => { A.init(); A.play('ui'); loTab(false); }; $('loTabS').onclick = () => { A.init(); A.play('ui'); loTab(true); }; $('loTabK').onclick = () => { A.init(); A.play('ui'); loTab('k'); }; $('loTabX').onclick = () => { A.init(); A.play('ui'); loTab('x'); };
    window.addEventListener('pagehide', () => { if (Net.state !== 'off') Net.leave(); });
  }

  // ---------- boot ----------
  // Sizes: --s scales the HUD, --p the small panels, --pw the match setup, --pl the loadout, --t the touch buttons.
  let tScale = 1;
  function fit() {
    const w = window.innerWidth, h = window.innerHeight, st = document.documentElement.style, set = (k, v) => st.setProperty(k, v.toFixed(3));
    const s = TR.clamp(Math.min(w / 1280, h / 720), 0.4, 1.5);
    set('--pm', TR.clamp(Math.min(w / 1030, h / 610), 0.3, 1.5));   // the map maker
    const bt = TR.Fun.textScale();   // (the BIG TEXT setting)
    if (!I.touch) { set('--s', s * bt); set('--p', s); set('--pw', s); set('--pl', s); set('--pr', TR.clamp(Math.min(w / 1280, h / 830), 0.4, 1.5)); return; }   // --pr: the online room, a taller panel
    // on a phone everything is drawn bigger, and the big menus fit the width and scroll up and down
    tScale = TR.clamp(Math.min(w, h) / 390, 0.8, 1.7);
    set('--t', tScale);
    set('--s', TR.clamp(Math.min(w / 1000, h / 470), 0.5, 1.4) * bt);
    set('--p', TR.clamp(Math.min(w / 700, h / 400), 0.45, 1.4));
    set('--pw', TR.clamp(w / 1240, 0.3, 1.3)); set('--pl', TR.clamp(w / 800, 0.3, 1.3)); set('--pr', TR.clamp(w / 1240, 0.3, 1.3));
    if (h > w && G.inMatch && !G.paused && G.phase !== 'hub') setPaused(true);   // phone turned upright in the middle of a match
  }

  // ---------- touch controls ----------
  // The game works out by itself what it is being played on. A phone or tablet gets a move stick, drag-to-look and
  // buttons on the screen; a laptop keeps keyboard and mouse. On a laptop with a touch screen, whichever you used last wins.
  const PHONE = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  const TOUCH_HELP = 'Left thumb moves \u00b7 Drag the right side to look', TOUCH_HELP_L = 'Right thumb moves \u00b7 Drag the left side to look';

  // ---------- settings: graphics, sound and keys ----------
  const BINDS = [['fwd', 'Move forward', 'KeyW'], ['back', 'Move back', 'KeyS'], ['left', 'Move left', 'KeyA'], ['right', 'Move right', 'KeyD'],
    ['jump', 'Jump', 'Space'], ['sprint', 'Sprint', 'ShiftLeft'], ['slide', 'Slide', 'KeyC'], ['aim', 'Aim / blade move', 'KeyE'],
    ['reload', 'Reload', 'KeyR'], ['emote', 'Emote', 'KeyB'], ['weapons', 'Weapons', 'KeyM'], ['chat', 'Chat', 'KeyY'], ['mic', 'Voice mic', 'KeyN'], ['pause', 'Pause', 'KeyP'], ['use', 'Get in / out of a vehicle', 'KeyF']];
  G.K = (a) => K(a);
  // keys the game needs for other things
  const NO_BIND = ['Escape', 'Enter', 'NumpadEnter', 'Tab', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyT', 'KeyK', 'KeyG', 'KeyJ', 'KeyQ', 'KeyX', 'KeyO', 'KeyL', 'KeyV', 'KeyU', 'KeyZ', 'Slash', 'MetaLeft', 'MetaRight', 'ContextMenu'];
  const KEY_NAMES = { Space: 'Space', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt', AltRight: 'Right Alt', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
    Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Backslash: '\\', CapsLock: 'Caps' };
  const keyOf = (a) => (S().keys && S().keys[a]) || BINDS.find((b) => b[0] === a)[2];
  const keyName = (code) => KEY_NAMES[code] || String(code).replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'Num ');
  const K = (a) => keyName(keyOf(a));
  const moveKeys = () => { const l = ['fwd', 'left', 'back', 'right'].map(K); return l.every((x) => x.length === 1) ? l.join('') : l.join(' '); };
  function keyHelp() {
    return [moveKeys() + ' move', 'Mouse look', K('aim') + ' aim or blade move', 'Click shoot', K('reload') + ' reload', '1-4 swap weapon', K('jump') + ' jump', K('slide') + ' slide', 'V dash', 'X hook', 'Z ping', 'Q + A / D peek',
      K('sprint') + ' sprint', K('use') + ' vehicle', K('emote') + ' emote', K('weapons') + ' weapons', K('chat') + ' chat', K('pause') + ' pause'].join(' \u00b7 ');
  }
  // Turn the chosen keys into the table the keyboard reader uses, and show them in the hints.
  function applyKeys() {
    const m = {}, used = {};
    for (const b of BINDS) used[keyOf(b[0])] = 1;
    for (const b of BINDS) { const k = keyOf(b[0]); if (k !== b[2]) { m[k] = b[2]; if (!used[b[2]]) m[b[2]] = ''; } }
    I.map = m; I.keys = {};
    if (!I.touch) $('help').textContent = keyHelp();
    document.querySelectorAll('[data-key]').forEach((el) => { el.textContent = K(el.dataset.key); });
  }
  const GFX_TIP = { auto: 'Auto: the game picks what runs smoothly on this device.', low: 'Low: fastest. Simple round shadows, no light from explosions, no dust in the air.', medium: 'Medium: real shadows and light from explosions, simpler textures.', high: 'High: sharpest picture, soft shadows and the most lights. Needs a fast computer.' };
  function applyGfx() {
    const q = S().gfx || 'auto';
    R.low = q === 'low' || q === 'medium' || (q === 'auto' && I.touch);
    R.shadows = q !== 'low'; R.soft = q === 'high'; R.fx = S().fx !== 0;
    R.lights = q === 'low' ? 0 : R.low ? 2 : 4;   // how many flashes may light the world at once
    perf.t = perf.n = 0; perf.skip = 1;
  }
  let setBack = '', bindWait = null;   // where DONE goes back to; the action that is waiting for its new key
  function setMsg(text, warn) { const el = $('setMsg'); el.textContent = text || ''; el.className = warn ? 'warn' : ''; }
  function renderSettings() {
    const q = S().gfx || 'auto', vol = S().vol >= 0 ? S().vol : 1, vv = S().voiceVol >= 0 ? S().voiceVol : 1;
    $('setGfx').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === q));
    $('setGfxTip').textContent = GFX_TIP[q];
    $('setVol').value = vol; $('setVolN').textContent = Math.round(vol * 100) + '%';
    $('setVoice').value = vv; $('setVoiceN').textContent = Math.round(vv * 100) + '%';
    const mv = S().music >= 0 ? S().music : 0.5; $('setMusic').value = mv; $('setMusicN').textContent = Math.round(mv * 100) + '%';
    $('setSens').value = S().sens; $('setSensN').textContent = (+S().sens).toFixed(2) + 'x';
    $('setSensLbl').textContent = I.touch ? 'Look speed' : 'Mouse speed';
    show('setKeysBox', !I.touch);
    TR.Plus.renderCross(); lookBtns(); TR.Pol.settings();
    show('setTut', G.inMatch && (G.phase === 'hub' || G.phase === 'range') && !Net.live);
    const box = $('setKeys'); box.innerHTML = '';
    for (const b of BINDS) {
      const el = document.createElement('button'), w = bindWait === b[0];
      el.className = 'kbtn' + (w ? ' wait' : '');
      el.innerHTML = '<span>' + b[1] + '</span><kbd>' + (w ? 'press a key' : esc(K(b[0]))) + '</kbd>';
      el.onclick = () => { A.init(); A.play('ui'); bindWait = w ? null : b[0]; setMsg(bindWait ? 'Press the new key for "' + b[1] + '". Esc cancels.' : ''); renderSettings(); };
      box.appendChild(el);
    }
  }
  function openSettings() {
    setBack = !$('pause').classList.contains('hidden') ? 'pause' : 'game';
    I.keys = {}; I.L = I.R = false; bindWait = null; setMsg('');
    if (G.inMatch) { G.paused = true; show('pause', false); show('loadout', false); unlock(); }
    renderSettings(); show('settings', true);
  }
  function closeSettings() {
    bindWait = null; show('settings', false);
    if (!G.inMatch) return;
    if (setBack === 'pause') setPaused(true); else { setPaused(false); if (G.phase !== 'hub') lock(); }
  }
  // The next key pressed becomes the key for the waiting action. If another action had it, the two trade keys.
  function bindKey(e) {
    if (!bindWait) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const a = bindWait, code = e.code, me = BINDS.find((b) => b[0] === a);
    if (code === 'Escape') { bindWait = null; setMsg(''); renderSettings(); return; }
    if (!code || NO_BIND.includes(code)) { A.play('empty'); setMsg(keyName(code) + ' is used by the game for something else. Press another key.', true); return; }
    const keys = S().keys = S().keys || {}, old = keyOf(a), other = BINDS.find((b) => b[0] !== a && keyOf(b[0]) === code);
    if (other) keys[other[0]] = old;
    keys[a] = code; bindWait = null; TR.save.store(); applyKeys(); A.play('buy');
    setMsg('"' + me[1] + '" is now ' + keyName(code) + '.' + (other ? ' "' + other[1] + '" moved to ' + keyName(old) + '.' : ''));
    renderSettings();
  }

  // ---------- tutorial: a one-minute guided practice in the shooting range ----------
  const TUT = [
    { key: () => 'Move the mouse to look around', touch: 'Drag the right side of the screen to look around', ok: (t) => t.turn > 2.2 },
    { key: () => 'Walk with ' + moveKeys(), touch: 'Walk with the left stick', ok: (t) => t.walk > 3 },
    { key: () => 'Press ' + K('jump') + ' to jump', touch: 'Tap JUMP', ok: (t, p) => !p.onGround && p.vy > 1 },
    { key: () => 'Click to shoot a target', touch: 'Hold FIRE to shoot a target', ok: (t) => G.rangeStat.total > t.dmg },
    { key: () => 'Press ' + K('aim') + ' to aim, then knock a target out', touch: 'Tap AIM, then knock a target out', ok: (t) => G.rangeStat.kills > t.kos },
    { key: () => 'Press ' + K('reload') + ' to reload', touch: 'Tap RELOAD', ok: (t, p) => I.just.KeyR || (p.wep.reloadT > 0 && !p.wep.def.throw) },
    { key: () => 'Press 2 or 3 to change weapon', touch: 'Tap another weapon to change to it', ok: (t, p) => p.cur !== t.cur },
    { key: () => 'Press 4, hold click to wind up, let go to throw', touch: 'Tap slot 4, hold FIRE to wind up, let go to throw', ok: (t) => t.thrown },
    { key: () => 'Run forward and press ' + K('slide') + ' to slide', touch: 'Run forward and tap SLIDE', ok: (t, p) => p.slideT > 0 }
  ];
  function tutBase() {
    const t = G.tut, p = G.player;
    t.turn = 0; t.walk = 0; t.yaw = p.yaw; t.pitch = p.pitch; t.x = p.x; t.z = p.z; t.dmg = G.rangeStat.total; t.kos = G.rangeStat.kills; t.cur = p.cur; t.thrown = false; t.wait = 0;
  }
  function tutDraw() {
    const t = G.tut, s = TUT[t.i];
    $('tutStep').textContent = 'TUTORIAL ' + (t.i + 1) + ' / ' + TUT.length;
    $('tutText').textContent = I.touch ? s.touch : s.key();
    $('tutBar').style.width = (t.i / TUT.length * 100) + '%';
    $('tutTip').textContent = I.touch ? 'PAUSE, then QUIT, leaves the tutorial.' : K('pause') + ' pauses. QUIT leaves the tutorial.';
  }
  function startTutorial() {
    if (!S().tut) { S().tut = 1; TR.save.store(); }   // asked once: after this it lives in SETTINGS
    ['pause', 'settings', 'loadout'].forEach((s) => show(s, false));
    enterRange(true);
    G.tut = { i: 0, done: 0 }; tutBase(); tutDraw();
    $('tut').classList.remove('ok'); show('tut', true);
  }
  function tutStep(dt) {
    const t = G.tut, p = G.player;
    if (!t || !p) return;
    if (t.done > 0) { t.done -= dt; if (t.done <= 0) enterHub(); return; }
    t.turn += Math.abs(TR.angDiff(p.yaw, t.yaw)) + Math.abs(p.pitch - t.pitch); t.yaw = p.yaw; t.pitch = p.pitch;
    t.walk += Math.hypot(p.x - t.x, p.z - t.z); t.x = p.x; t.z = p.z;
    if (!t.thrown && TR.Nades.list.some((n) => n.owner === p && p.weapons.some((w) => w.id === n.wid && w.def.throw))) t.thrown = true;
    if (t.wait > 0) {
      t.wait -= dt;
      if (t.wait > 0) return;
      t.i++; $('tut').classList.remove('ok');
      if (t.i < TUT.length) { tutBase(); tutDraw(); return; }
      const first = S().tut !== 2;
      S().tut = 2; if (first) S().money = (S().money || 0) + 5000; TR.save.store();
      t.done = 3.5; A.play('level'); $('tut').classList.add('ok');
      $('tutStep').textContent = 'TUTORIAL DONE'; $('tutBar').style.width = '100%';
      $('tutText').textContent = 'You know the controls' + (first ? ': +' + cash(5000) : '') + '. Back to the lobby...'; $('tutTip').textContent = '';
      return;
    }
    if (TUT[t.i].ok(t, p)) { t.wait = 0.7; A.play('buy'); $('tut').classList.add('ok'); $('tutBar').style.width = ((t.i + 1) / TUT.length * 100) + '%'; }
  }
  const LOOK = 2.3;   // how far a finger drag turns you, compared with the same mouse movement
  function setTouch(on) {
    if (I.touch === on) return;
    I.touch = on;
    document.body.classList.toggle('touch', on);
    I.ax = I.az = 0; I.sprint = false; I.keys = {}; I.L = I.R = false;
    if (on) { if (document.pointerLockElement) document.exitPointerLock(); I.locked = true; }
    else I.locked = TR.debug.nolock || document.pointerLockElement === $('gl');
    $('help').textContent = on ? (document.body.classList.contains('lefty') ? TOUCH_HELP_L : TOUCH_HELP) : keyHelp();
    $('sensLbl').textContent = on ? 'Look speed' : 'Mouse speed';
    applyGfx();   // phones get lighter shadows and textures so the game stays smooth
    fit();
  }
  // Labels on the touch buttons follow the weapon in your hand.
  let slotIds = '';
  function touchHud(p, w) {
    const d = w.def;
    const fly = p.veh && p.veh.T.bomb;   // flying: those two buttons are the bombs and the missile
    setText($('tAim'), fly ? 'BOMB' : d.reflect ? 'BLOCK' : d.backstab ? 'STAB' : 'AIM');
    setText($('tReload'), fly ? 'MISSILE' : 'RELOAD');
    setText($('tFire'), d.throw ? (p.satchel ? 'BOOM' : 'THROW') : d.melee ? 'HIT' : 'FIRE');
    const st = TR.Sub.touch(p);   // in a submarine crew the buttons belong to the station you are at
    if (st) { if (st.fire) setText($('tFire'), st.fire); if (st.aim) setText($('tAim'), st.aim); if (st.reload) setText($('tReload'), st.reload); }
    setText($('tJump'), st && st.jump ? st.jump : 'JUMP'); setText($('tSlide'), st && st.slide ? st.slide : 'SLIDE');
    const ids = p.weapons.map((x) => x.id).join(), bar = $('tSlots');
    if (ids !== slotIds) { slotIds = ids; bar.innerHTML = p.weapons.map((x, i) => '<button class="tb w" data-slot="' + i + '"><img alt="" src="' + (ICONS[x.id] || (ICONS[x.id] = TR.gunIcon(x.id, 96, 48))) + '"></button>').join(''); }
    for (let i = 0; i < bar.children.length; i++) bar.children[i].classList.toggle('on', p.cur === i);
  }
  function initTouch() {
    const gl = $('gl'), stick = $('stick'), knob = stick.firstChild;
    let sId = null, sx = 0, sy = 0, askedFull = false;
    const looks = {}, held = {};   // fingers that turn the view, and fingers that hold a button down
    const stickHome = () => { sId = null; I.ax = I.az = 0; I.sprint = false; stick.classList.remove('on'); stick.style.left = stick.style.top = ''; knob.style.transform = ''; };
    const press = (el, down) => {
      el.classList.toggle('down', down);
      const k = el.dataset.k;
      if (el.dataset.slot) { if (down) I.just['Digit' + (+el.dataset.slot + 1)] = true; }
      else if (k === 'fire') { if (down) { I.L = true; I.justL = true; } else I.L = false; }
      else if (k) { if (down && !I.keys[k]) I.just[k] = true; I.keys[k] = down; }
      else if (down && el.id === 'tPause') setPaused(true);
      else if (down && el.id === 'tGuns') openLoadout();
      else if (!down && el.id === 'tChat') openChat();
    };
    document.addEventListener('touchstart', (e) => {
      I.lastTouch = performance.now(); setTouch(true);
      if (G.tedit) return;   // (the buttons are being moved about)
      for (const t of e.changedTouches) {
        const el = t.target.closest ? t.target.closest('.tb') : null;
        if (el) { e.preventDefault(); held[t.identifier] = el; press(el, true); if (el.classList.contains('lk')) looks[t.identifier] = [t.clientX, t.clientY]; continue; }
        if (t.target !== gl || !G.inMatch || G.paused) continue;   // menus and their buttons work the normal way
        e.preventDefault();
        if (sId === null && (document.body.classList.contains('lefty') ? t.clientX > window.innerWidth * 0.58 : t.clientX < window.innerWidth * 0.42)) {   // (left-handed: the stick is on the right)
          sId = t.identifier; sx = t.clientX; sy = t.clientY;
          stick.classList.add('on'); stick.style.left = sx + 'px'; stick.style.top = sy + 'px';
        } else looks[t.identifier] = [t.clientX, t.clientY];
      }
    }, { passive: false });
    document.addEventListener('touchmove', (e) => {
      I.lastTouch = performance.now();
      if (G.tedit) return;
      for (const t of e.changedTouches) {
        const id = t.identifier;
        if (id === sId) {
          e.preventDefault();
          const rad = 50 * tScale; let dx = (t.clientX - sx) / rad, dy = (t.clientY - sy) / rad; const m = Math.hypot(dx, dy);
          I.sprint = m > 1.3 && -dy / m > 0.7;
          if (m > 1) { dx /= m; dy /= m; }
          const dead = Math.min(m, 1) < 0.14;
          I.ax = dead ? 0 : dx; I.az = dead ? 0 : -dy;
          knob.style.transform = 'translate(' + (dx * rad).toFixed(1) + 'px,' + (dy * rad).toFixed(1) + 'px)';
        } else if (looks[id]) {
          e.preventDefault();
          const q = looks[id];
          if (G.inMatch && !G.paused) { I.mdx += (t.clientX - q[0]) * LOOK; I.mdy += (t.clientY - q[1]) * LOOK; }
          q[0] = t.clientX; q[1] = t.clientY;
        }
      }
    }, { passive: false });
    const end = (e) => {
      I.lastTouch = performance.now(); A.init();
      // a phone gets the whole screen the first time you tap (where the browser allows it)
      if (PHONE && !askedFull) {
        askedFull = true;
        try {
          const el = document.documentElement, f = el.requestFullscreen || el.webkitRequestFullscreen;
          const pr = f && !document.fullscreenElement ? f.call(el) : null;
          if (pr && pr.then) pr.then(() => { try { const o = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); if (o && o.catch) o.catch(() => {}); } catch (x) { /* not allowed here */ } }).catch(() => {});
        } catch (x) { /* not allowed here */ }
      }
      for (const t of e.changedTouches) {
        const id = t.identifier;
        if (id === sId) stickHome();
        delete looks[id];
        if (held[id]) { e.preventDefault(); press(held[id], false); delete held[id]; }
      }
    };
    document.addEventListener('touchend', end, { passive: false }); document.addEventListener('touchcancel', end, { passive: false });
    // a laptop with a touch screen goes back to keyboard and mouse as soon as you use them again
    const back = () => { if (I.touch && !PHONE && !TR.debug.touch && performance.now() - I.lastTouch > 1500) setTouch(false); };
    window.addEventListener('mousemove', (e) => { if (e.movementX || e.movementY) back(); }); window.addEventListener('keydown', back);
    $('help').textContent = keyHelp();
    setTouch(PHONE || TR.debug.touch);
  }
  let last = 0;
  const perf = { t: 0, n: 0, skip: 1 };
  function frame(ts) {
    requestAnimationFrame(frame);
    const real = (ts - last) / 1000, dt = Math.min(0.05, real);
    last = ts;
    if (dt <= 0) return;
    // Keeps the game smooth on slower computers: if frames keep coming slowly, first switch to the lighter
    // drawing (as phones use), and if that is not enough, turn the shadows off. It never switches back mid-game.
    if (G.inMatch && !G.paused && !document.hidden && real < 0.5 && TR.debug.speed === 1 && (S().gfx || 'auto') === 'auto') {
      perf.t += real; perf.n++;
      if (perf.t >= 2.5) {
        const avg = perf.t / perf.n; perf.t = perf.n = 0;
        if (perf.skip > 0) perf.skip--;
        else if (avg > 0.0235) { if (!R.low) { R.low = true; R.lights = 2; } else if (R.shadows) { R.shadows = false; R.lights = 0; } perf.skip = 1; }
      }
    }
    TR.Fun.pad(dt);   // a controller, if one is plugged in
    freeAim(dt);
    bgLast = performance.now();
    // An online match cannot stop for one player: with a menu open the game keeps going and only your controls rest.
    if (G.inMatch && G.paused && Net.live) restInput();
    if (G.inMatch) { if (!G.paused || Net.live) { const as = adminSpeed(); for (let i = 0; i < TR.debug.speed * (as > 1 ? as : 1) && G.inMatch; i++) update(as < 1 ? dt * as : dt); if (G.inMatch) { hud(dt); adminHud(dt); } } }
    else menuCam(dt);
    if (Net.on) Net.tick();
    A.music(TR.Pol.tune());   // a tune for the kind of map, and the racing one for the last seconds
    draw();
    I.endFrame();
  }
  let bgLast = 0;
  function restInput() { I.keys = {}; I.just = {}; I.L = I.R = I.justL = I.justR = false; I.mdx = I.mdy = 0; I.ax = I.az = 0; I.sprint = false; }

  // Test helper: advance the game by n ticks without waiting for the screen to refresh.
  TR.debug.step = function (n) {
    for (let i = 0; i < n && G.inMatch && (!G.paused || Net.live); i++) update(1 / 60);
    if (Net.on) Net.tick();
    if (G.inMatch) hud(1 / 60);
    draw();
  };

  function boot() {
    TR.save.load();
    // The owner: the private link (?owner=key) signs this device in and it stays signed in. The key is taken out of the address bar straight away.
    try {
      const q = new URLSearchParams(location.search), k = q.get('owner');
      if (k && ownerSignIn(k)) { S().ownerKey = k.trim(); S().owned = S().owned || {}; S().owned.balisong = true; S().fit = 'founder'; S().charm = 'crown'; TR.save.store(); G.ownerNew = true; }
      else if (S().ownerKey && !ownerSignIn(S().ownerKey)) { delete S().ownerKey; TR.save.store(); }
      if (k !== null) { q.delete('owner'); const rest = q.toString(); history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash); }
    } catch (e) { /* no address bar to read */ }
    A.muted = !!S().muted;
    fit(); window.addEventListener('resize', fit);
    initTouch();
    if (!R.init($('gl'))) {
      const d = document.createElement('div');
      d.id = 'nogl'; d.textContent = 'Trigger Rivals needs WebGL 2, which this browser does not support. Try a recent version of Chrome, Edge, Firefox or Safari.';
      document.body.appendChild(d);
      return;
    }
    makeRoster();
    $('btnPlay').onclick = enterHub;
    // lobby buttons (they also have keys, for when the mouse is locked)
    const hubBtn = (id, fn) => {
      const el = $(id);
      el.addEventListener('mousedown', (e) => e.stopPropagation()); // a click on a button must not fire your gun
      el.onclick = () => { el.blur(); if (G.inMatch && G.phase === 'hub' && !G.paused) fn(); };
    };
    hubBtn('hubPlay', quickMatch); hubBtn('hubLoadout', () => openLoadout()); hubBtn('hubRange', enterRange);
    hubBtn('hubCustom', toSetup); hubBtn('hubOnline', toOnline); hubBtn('hubEmote', () => { const p = G.player; if (p && !p.emote && p.onGround) G.tryEmote(p); });
    // spectate bar buttons (the mouse buttons and keys do the same when the mouse is locked)
    [['specPrev', () => specStep(-1)], ['specNext', () => specStep(1)], ['specView', specView], ['specLeave', () => enterHub()]].forEach(([id, fn]) => {
      const el = $(id);
      el.addEventListener('mousedown', (e) => e.stopPropagation());
      el.onclick = () => { el.blur(); if (G.inMatch && !G.paused && !$('specBar').classList.contains('hidden')) fn(); };
    });
    $('hubBar').addEventListener('mouseenter', () => { G.hubHover = true; }); $('hubBar').addEventListener('mouseleave', () => { G.hubHover = false; });
    const wake = () => { A.init(); window.removeEventListener('pointerdown', wake); window.removeEventListener('keydown', wake); };
    window.addEventListener('pointerdown', wake); window.addEventListener('keydown', wake);
    $('btnSetup').onclick = () => { A.init(); A.play('ui'); openLobby(); };
    $('btnBack').onclick = enterHub;
    $('btnBots').onclick = () => { G.rulesNext = S().rules; startMatch(); };
    $('btnHub').onclick = enterHub;
    $('btnPvp').onclick = () => {
      A.init(); A.play('ui');
      const w = S().botWins;
      if (!pvpOpen()) modal('PVP LOCKED', 'Win ' + (PVP_WINS - w) + ' more ' + (PVP_WINS - w === 1 ? 'game' : 'games') + ' against bots to unlock PvP.');
      else { show('lobby', false); toOnline(); }
    };
    $('btnOk').onclick = () => show('modal', false);
    $('btnResume').onclick = () => { setPaused(false); lock(); };
    $('btnMute').onclick = () => { S().muted = !S().muted; A.setMuted(S().muted); TR.save.store(); $('btnMute').textContent = 'SOUND: ' + (S().muted ? 'OFF' : 'ON'); };
    $('btnQuit').onclick = quit;
    $('btnLoadout').onclick = () => openLoadout();
    $('btnLoDone').onclick = closeLoadout; wvInit();
    $('btnShop').onclick = () => openLoadout();
    $('btnRange').onclick = enterRange;
    // the map maker: draw a map, play it against bots, share it with a code
    $('btnMaker').onclick = () => {
      A.init(); A.play('ui'); show('lobby', false); show('mapmk', true);
      TR.Extra.mkOpen({ play(mode) { S().map = 'custom'; S().mode = mode; TR.save.store(); makeRoster(); show('mapmk', false); startMatch(); } });
    };
    $('mkBack').onclick = () => { A.init(); A.play('ui'); show('mapmk', false); openLobby(); };
    $('btnCode').onclick = redeem;
    $('sens').oninput = (e) => { S().sens = parseFloat(e.target.value) || 1; TR.save.store(); };
    $('btnAgain').onclick = () => {
      const vd = Net.on ? null : TR.Plus.votePick(); TR.Plus.voteClose();
      if (Net.on) openRoom(); else if (vd && G.quick) { G.voteDef = vd; startMatch({ mode: G.mode, def: vd }); } else if (G.quick) quickMatch(); else { G.voteDef = vd; G.rulesNext = G.rules; makeRoster(); startMatch(); }
    };
    $('btnLobby').onclick = enterHub;
    $('gl').addEventListener('click', () => { if (G.inMatch && !G.paused && !I.locked) lock(); });
    window.addEventListener('keydown', (e) => {
      if (!G.inMatch || e.repeat || (e.target && e.target.tagName === 'INPUT')) return;
      const code = I.code(e.code);
      if ((code === 'KeyY' || e.code === 'Slash') && !G.paused) { e.preventDefault(); openChat(); return; }
      const inHub = G.phase === 'hub' && !G.paused && $('loadout').classList.contains('hidden');
      if (inHub && (e.code === 'Enter' || e.code === 'NumpadEnter')) { e.preventDefault(); quickMatch(); return; }
      if (inHub && e.code === 'KeyT') { enterRange(); return; }
      if (inHub && e.code === 'KeyK') { toSetup(); return; }
      if (inHub && e.code === 'KeyG') { openDaily(); return; }
      if (inHub && e.code === 'KeyJ') { openProfile(); return; }
      if (inHub && e.code === 'KeyO') { toOnline(); return; }
      if (code === 'KeyN' && Net.live && Net.voice.ok) { Net.voice.setMic(!Net.voice.mic); return; }
      if (e.code === 'KeyU' && isAdmin()) { if ($('admin').classList.contains('hidden')) openAdmin(); else closeAdmin(); return; }
      if (code === 'KeyM') { if ($('loadout').classList.contains('hidden') && !wv) openLoadout(); else closeLoadout(); }
      else if (code === 'KeyP') { if (G.paused) { setPaused(false); lock(); } else { setPaused(true); unlock(); } }
      else if (e.code === 'Escape' && !document.pointerLockElement && !G.paused) setPaused(true);
    });
    window.addEventListener('keydown', bindKey, true);
    $('setGfx').querySelectorAll('button').forEach((b) => { b.onclick = () => { A.init(); A.play('ui'); S().gfx = b.dataset.v; TR.save.store(); applyGfx(); renderSettings(); }; });
    $('setVol').oninput = (e) => { S().vol = parseFloat(e.target.value); A.init(); A.setVol(S().vol); TR.save.store(); $('setVolN').textContent = Math.round(S().vol * 100) + '%'; };
    $('setVol').onchange = () => A.play('ui');
    $('setVoice').oninput = (e) => { S().voiceVol = parseFloat(e.target.value); Net.voice.setVol(S().voiceVol); TR.save.store(); $('setVoiceN').textContent = Math.round(S().voiceVol * 100) + '%'; };
    $('setSens').oninput = (e) => { S().sens = parseFloat(e.target.value) || 1; TR.save.store(); $('setSensN').textContent = S().sens.toFixed(2) + 'x'; };
    $('setKeysReset').onclick = () => { A.play('ui'); S().keys = {}; bindWait = null; TR.save.store(); applyKeys(); setMsg('The keys are back to normal.'); renderSettings(); };
    $('setDone').onclick = () => { A.play('ui'); closeSettings(); };
    $('setTut').onclick = startTutorial;
    $('btnSettings').onclick = () => { A.play('ui'); openSettings(); };
    hubBtn('hubAdmin', openAdmin); $('btnAdmin').onclick = openAdmin; $('roomAdmin').onclick = openAdmin; $('adClose').onclick = closeAdmin;
    $('admin').addEventListener('click', adminClick);
    $('admin').addEventListener('change', (e) => { if (e.target.id === 'adWep') adWep = e.target.value; else if (e.target.id === 'adVeh') adVeh = e.target.value; else if (e.target.id === 'adSave') adSave = e.target.value; });
    hubBtn('hubSettings', openSettings); hubBtn('tutYes', startTutorial);
    hubBtn('hubDaily', openDaily); hubBtn('hubProfile', openProfile); TR.More.init(closeProfile);
    $('dayClaim').onclick = claimDay; $('spinBtn').onclick = spin; $('dayDone').onclick = () => { A.play('ui'); closeDaily(); };
    $('podBar').onclick = () => { if (G.podium && G.podium.t > 1) G.phaseT = 0; };
    const kcBtn = () => { $('setKc').textContent = 'KILLCAM: ' + (S().killcam !== false ? 'ON' : 'OFF'); };
    kcBtn(); $('setKc').onclick = () => { S().killcam = S().killcam === false; TR.save.store(); A.init(); A.play('ui'); kcBtn(); };
    $('setMusic').oninput = (e) => { S().music = parseFloat(e.target.value); A.init(); A.setMusic(S().music); TR.save.store(); $('setMusicN').textContent = Math.round(S().music * 100) + '%'; };
    A.setMusic(S().music >= 0 ? S().music : 0.5);
    TR.Clan.init({
      modal,
      // your clan or your admin pass changed: the tag in front of your name and the ADMIN button follow
      refresh() {
        const p = G.player;
        if (p && !Net.live && (G.phase === 'hub' || !G.inMatch)) { p.name = playerName(); if (p.loadout) { p.loadout.cl = TR.Clan.token(); p.loadout.rv = TR.Clan.outList(); p.loadout.adm = isOwner() ? '' : TR.Clan.passToken(); } }
        if (G.inMatch && G.phase === 'hub') show('hubAdmin', isAdmin());
        if (Net.on) Net.setLoadout(myLoadout());   // (in a room: the others learn about it straight away)
      }
    });
    TR.Pol.init({
      // a screen opened from the lobby or the pause menu: the game waits behind it (quiet = no pause menu is shown)
      pause(on, quiet) {
        if (!G.inMatch) return;
        if (on) { I.keys = {}; I.L = I.R = false; G.paused = true; show('pause', false); show('loadout', false); unlock(); }
        else { setPaused(false); if (G.phase !== 'hub' && !quiet) lock(); }
      },
      note(text) { if (!$('room').classList.contains('hidden')) roomLine('', text); else notice('ONLINE', text); },
      roster() { roomRoster(); },
      settings() { renderSettings(); show('settings', true); },
      modal
    });
    $('roomBalance').onclick = () => { A.init(); if (Net.balance()) { A.play('buy'); roomLine('', 'Teams balanced: strong and new players are mixed.'); for (const q of Net.peers || []) if (q.pid) q.link.send([['note', 'The teams were balanced.']]); } };
    hubBtn('tutNo', () => { S().tut = 1; TR.save.store(); show('tutCard', false); });
    A.vol = S().vol >= 0 ? S().vol : 1; Net.voice.setVol(S().voiceVol >= 0 ? S().voiceVol : 1);
    applyKeys(); applyGfx(); TR.Plus.applyCross(); TR.Fun.applyLook(); fit();
    $('menuTip').textContent = 'Tip: ' + TR.Fun.tip();
    $('setCb').onclick = () => { S().cb = !S().cb; TR.save.store(); A.init(); A.play('ui'); TR.Fun.applyLook(); lookBtns(); };
    $('setBig').onclick = () => { S().big = !S().big; TR.save.store(); A.init(); A.play('ui'); TR.Fun.applyLook(); fit(); lookBtns(); };
    $('btnShare').onclick = () => { A.init(); A.play('ui'); TR.Fun.share(); };
    $('shareSave').onclick = () => TR.Fun.shareSave(); $('shareLink').onclick = () => TR.Fun.shareLink(); $('shareClose').onclick = () => show('share', false);
    $('loPre').onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      A.init();
      if (b.dataset.save !== undefined) { TR.Fun.presetSave(+b.dataset.save); loMsg('Saved as loadout ' + (+b.dataset.save + 1) + '.'); }
      else if (G.fixed && G.inMatch) { A.play('empty'); loMsg('This match gives everyone the same weapons.', true); return; }
      else if (TR.Fun.presetUse(+b.dataset.pre)) loMsg('Loadout ' + (+b.dataset.pre + 1) + ' is on.');
      renderLoadout(true);
    };
    initChat(); initOnline();
    enterHub(true); // you spawn in the lobby straight away
    TR.Pol.ready();
    // an invite link (?room=CODE) opens the online screen with the code already typed in
    const invite = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
    if (/^[A-Z]{5}$/.test(invite)) { toOnline(true, true); if (!$('online').classList.contains('hidden')) { $('onCode').value = invite; onStatus($('onName').value ? 'Press JOIN to enter your friend\'s room.' : 'Type a name, then press JOIN to enter your friend\'s room.'); } }
    countOpen();
    requestAnimationFrame(frame);
  }
  boot();
})();

// Local testing only: when the game runs from the test server on this computer, load a new build by itself
// as soon as one is saved, unless a match is being played. Does nothing anywhere else.
if (location.hostname === 'localhost') setInterval(() => {
  if ((TR.G && TR.G.inMatch && TR.G.phase !== 'hub') || (TR.Net && TR.Net.state !== 'off')) return; // the lobby is safe to reload from
  fetch('index.html', { cache: 'no-store' }).then((r) => r.text()).then((t) => {
    const m = t.match(/\?v=(\d+)/), el = document.querySelector('script[src*="?v="]');
    if (m && el && !el.src.includes('?v=' + m[1])) location.reload();
  }).catch(() => {});
}, 4000);
