// Trigger Rivals - ALL IN ONE: one run that plays every game mode, a short stage of each, for points and a medal
(function () {
  'use strict';
  const TR = window.TR, A = TR.audio;
  const $ = (id) => document.getElementById(id), S = () => TR.save.data;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cash = (n) => '$' + Math.floor(n).toLocaleString('en-US'), num = (n) => Math.round(n).toLocaleString('en-US');
  const px = () => { const s = S(); if (!s.px || typeof s.px !== 'object') s.px = {}; return s.px; };
  const show = (id, on) => { const el = $(id); if (el) el.classList.toggle('hidden', !on); };
  const html = (el, v) => { if (el && el._h !== v) { el._h = v; el.innerHTML = v; } };
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; };

  // Every stage of a run. id = the game mode it plays; room = a walk-in room (the obstacle course, the shooting range).
  const STAGES = [
    { id: '1v1', name: '1v1 Duel', goal: 'One round. Knock out your rival.' },
    { id: '2v2', name: '2v2 Duos', goal: 'One round. Knock out both rivals.' },
    { id: '3v3', name: '3v3 Squads', goal: 'One round. Knock out the rival team.' },
    { id: '4v4', name: '4v4 Big Squads', goal: 'One round. Knock out the rival team.' },
    { id: '5v5', name: '5v5 Full Teams', goal: 'One round. Knock out the rival team.' },
    { id: '1v7', name: '1v7 Solo', goal: 'One round. You against seven.' },
    { id: 'ffa', name: 'Free-for-all', goal: 'Vehicles and a huge map. Get the most knockouts before the time is up.' },
    { id: 'gun', name: 'Gun Game', goal: 'Every knockout gives you the next gun. Be the furthest along when the time is up.' },
    { id: 'waves', name: 'Zombies', goal: 'Stay alive until the time is up.' },
    { id: 'koth', name: 'King of the Hill', goal: 'Stand in the gold ring. Have the most points when the time is up.' },
    { id: 'tdm', name: 'Team Deathmatch', goal: 'Your team needs more knockouts when the time is up.' },
    { id: 'zones', name: 'Capture the Zones', goal: 'Hold A, B and C. Your team needs more points when the time is up.' },
    { id: 'infect', name: 'Infection', goal: 'Do not get tagged. If you are the tagger, tag everyone.' },
    { id: 'copy', name: 'Copy Bot', goal: 'One round against a bot that copies you.' },
    { id: 'br', name: 'Battle Royale', goal: 'Jump from the plane. Be the last one standing, or lead when the time is up.' },
    { id: 'boss', name: 'Boss Fight', goal: 'Destroy MEGA-BOT before the time is up. Aim for the head.' },
    { id: 'hide', name: 'Hide and Seek', goal: 'Hiders: do not get found. Seekers: find every hider.' },
    { id: 'moon', name: 'Moon Snipers', goal: 'Low gravity, snipers only. Your team needs more knockouts when the time is up.' },
    { id: 'course', room: true, name: 'Obstacle Course', goal: 'Reach the gold finish before the time is up.' },
    { id: 'drill', room: true, name: 'Target Drill', goal: 'Knock out 6 targets before the time is up.' }
  ];
  // how long a stage may last, in seconds, by the rule it plays
  const CAP = { ko: 60, ffa: 100, gun: 100, waves: 75, koth: 90, tdm: 90, zones: 90, infect: 70, br: 150, boss: 110, hide: 90 };
  const ROOM_TIME = { course: 50, drill: 35 }, BOSS_HP = 0.4;
  // a twist is one special rule added to a stage; only the modes where it plays well get one
  const TWISTS = ['tiny', 'lowg', 'onehit', 'snipe'], TWIST_OK = ['1v1', '2v2', '3v3', '4v4', '5v5', 'tdm', 'zones', 'koth'], TWIST_ODDS = 0.4;
  const LENS = [{ id: '6', name: 'Quick mix', tip: '6 stages, about 8 minutes' }, { id: '10', name: 'Big mix', tip: '10 stages, about 14 minutes' }, { id: 'all', name: 'Everything', tip: 'All ' + STAGES.length + ' stages, about 25 minutes' }];
  const MEDALS = ['', 'BRONZE', 'SILVER', 'GOLD'], MEDAL_AT = [0, 0.5, 0.65, 0.8], MEDAL_PAY = [0, 5000, 12000, 25000], POINT_PAY = 10;
  const medalOf = (pct) => (pct >= MEDAL_AT[3] ? 3 : pct >= MEDAL_AT[2] ? 2 : pct >= MEDAL_AT[1] ? 1 : 0);
  const word = (v) => (v >= 1 ? 'WON' : v > 0 ? 'TOP 3' : 'LOST');

  TR.All = {
    STAGES, LENS, CAP,
    count() { return S().allLen === '6' ? 6 : S().allLen === '10' ? 10 : STAGES.length; },
    points(a) { let n = 0; for (const s of a.list) if (s.v > 0) n += s.v * 100; return n; },
    best() { const b = S().allBest; return b && typeof b === 'object' && b.max > 0 ? b : null; },
    bestText() { const b = this.best(); return b ? 'Your best run: ' + num(b.pts) + ' of ' + num(b.max) + ' points' + (b.medal ? ' (' + MEDALS[b.medal] + ' medal)' : '') + '.' : ''; },
    rulesHtml() {
      return '<b style="color:var(--gold)">All In One: every game mode in a single run, a short stage of each. The duels and team fights are one round, the other modes play against the clock, and the obstacle course and a target drill are in there too.</b>' +
        ' Some stages get a twist, such as tiny players or low gravity. A stage you win is worth 100 points. In the modes where everyone is your rival, second or third place is worth 50.' +
        ' Half of all the points wins a bronze medal, 65% silver and 80% gold. You are paid ' + cash(100 * POINT_PAY) + ' for every stage you win, and the medal pays up to ' + cash(MEDAL_PAY[3]) + ' on top.' +
        ' Leaving in the middle ends the run. ' + esc(this.bestText());
    },

    // ---- a new run: which stages, in which order ----
    begin() {
      const G = TR.G, n = this.count();
      let list = shuffle(STAGES.slice());
      if (n < list.length) list = list.slice(0, n);
      // the result screen comes after a match, so the last stage is never a room; with everything in, the boss is the finale
      let last = list.findIndex((s) => s.id === 'boss');
      if (last < 0) for (let i = list.length - 1; i >= 0; i--) if (!list[i].room) { last = i; break; }
      list.push(list.splice(last, 1)[0]);
      list = list.map((s) => {
        const o = { id: s.id, name: s.name, goal: s.goal, room: !!s.room, v: -1, twist: null };
        if (TWIST_OK.includes(s.id) && Math.random() < TWIST_ODDS) { o.twist = {}; o.twist[TWISTS[(Math.random() * TWISTS.length) | 0]] = 1; }
        return o;
      });
      G.all = { list, i: 0, kills: 0, deaths: 0, earned: 0, room: null, last: null };
      return G.all;
    },
    stage() { const a = TR.G.all; return a ? a.list[a.i] : null; },

    // ---- hooks from the match code ----
    // before the first round of a stage: the boss has less health, so it can be beaten inside the time
    tune() { const G = TR.G; if (!G.all) return; for (const c of G.chars) if (c.boss && c.hpFixed) c.hpFixed = Math.round(c.hpFixed * BOSS_HP); },
    roundStart() { const G = TR.G, cap = CAP[G.rule]; if (G.all && cap) G.roundT = Math.min(G.roundT, cap); },
    // a stage is over. v: 1 = won, 0.5 = second or third where everyone is a rival, 0 = lost
    record(v) {
      const G = TR.G, a = G.all, st = a.list[a.i], p = G.player;
      st.v = v; a.last = { name: st.name, v };
      if (!st.room && p) { a.kills += p.kills | 0; a.deaths += p.deaths | 0; a.earned += G.earned || 0; }
    },
    more() { const a = TR.G.all; return !!a && a.i < a.list.length - 1; },

    // ---- the two room stages: the obstacle course and the target drill ----
    roomStart() {
      const G = TR.G, a = G.all, st = a.list[a.i];
      a.room = { t: ROOM_TIME[st.id] + 3, intro: 4.5, done: false, wait: 0 };
      if (st.id === 'drill') TR.Fun.drill('six');
    },
    step(dt) {
      const G = TR.G, a = G.all;
      if (!a || !a.room || G.phase !== 'range') return;
      const r = a.room, st = a.list[a.i];
      if (r.done) { r.wait -= dt; if (r.wait <= 0) { a.room = null; a.i++; G.ui.allStage(); } return; }
      r.t -= dt; r.intro -= dt;
      let v = -1;
      if (st.id === 'course') { const c = G.course; if (c && c.fin) v = 1; else if (r.t <= 0) v = 0; }
      else {
        const q = G.drill;
        if (!q) v = 0;
        else if (!q.state) v = q.n >= 6 ? 1 : 0;
        else if (q.state === 'run') { r.t = Math.min(r.t, ROOM_TIME.drill - q.t); if (r.t <= 0) { q.state = null; v = 0; } }
      }
      if (v < 0) return;
      this.record(v); r.done = true; r.wait = 2.8;
      G.ui.toast(v ? 'STAGE WON' : 'STAGE LOST', (v ? '+100 points.  ' : 'Out of time.  ') + 'Next: ' + a.list[a.i + 1].name, 2.8);
      A.play(v ? 'win' : 'lose');
    },

    // ---- on screen: the strip at the top, and the card that says what the next stage is ----
    hud() {
      const G = TR.G, a = G.all, on = !!a && G.inMatch;
      show('allChip', on);
      if (!on) { show('allCard', false); return; }
      const st = a.list[a.i], n = a.list.length, room = a.room;
      const left = room && !room.done ? Math.max(0, Math.ceil(room.t)) : -1;
      html($('allChip'), '<b>ALL IN ONE</b><span>STAGE ' + (a.i + 1) + ' / ' + n + '</span><span>' + num(this.points(a)) + ' pts</span>' + (left >= 0 ? '<span class="at">' + ((left / 60) | 0) + ':' + String(left % 60).padStart(2, '0') + '</span>' : '') +
        '<i>' + a.list.map((s, i) => '<u class="' + (s.v >= 1 ? 'w' : s.v > 0 ? 'h' : s.v === 0 ? 'l' : i === a.i ? 'c' : '') + '"></u>').join('') + '</i>');
      const card = G.phase === 'countdown' || (!!room && !room.done && room.intro > 0);
      show('allCard', card);
      if (!card) return;
      const tw = st.twist ? TR.Fun.rulesText(st.twist) : '', cap = st.room ? ROOM_TIME[st.id] : CAP[G.rule];
      html($('allCard'), '<small>STAGE ' + (a.i + 1) + ' OF ' + n + (a.i === n - 1 ? '  \u00b7  THE LAST ONE' : '') + '</small><h3>' + esc(st.name.toUpperCase()) + '</h3><p>' + esc(st.goal) + (cap ? ' <b>' + cap + ' seconds.</b>' : '') + '</p>' +
        (tw ? '<p class="tw">TWIST: ' + esc(tw.toUpperCase()) + '</p>' : '') +
        (a.last ? '<p class="lr ' + (a.last.v >= 1 ? 'w' : a.last.v > 0 ? 'h' : 'l') + '">' + esc(a.last.name) + ': ' + word(a.last.v) + (a.last.v > 0 ? '  +' + a.last.v * 100 : '') + '</p>' : '<p class="lr">Win stages for points. Half the points wins a medal.</p>'));
    },

    // ---- the run is over: points, medal, prize money, and what the result screen shows ----
    finish() {
      const a = TR.G.all, n = a.list.length, pts = this.points(a), max = n * 100, pct = pts / max, medal = medalOf(pct), won = medal > 0;
      const wins = a.list.filter((s) => s.v >= 1).length, pay = pts * POINT_PAY + MEDAL_PAY[medal], P = px(), old = this.best();
      P.allRuns = (P.allRuns || 0) + 1; if (medal >= 3) P.allGold = 1; if (n === STAGES.length) P.allFull = (P.allFull || 0) + 1;
      const best = !old || pct > old.pct || (pct === old.pct && max > old.max);
      if (best) S().allBest = { pct, pts, max, medal };
      S().money = (S().money || 0) + pay;
      let table = '<table class="sb allt"><tr><th>STAGE</th><th>RESULT</th><th>POINTS</th></tr>';
      a.list.forEach((s, i) => {
        table += '<tr class="' + (s.v >= 1 ? 'w' : s.v > 0 ? 'h' : 'l') + '"><td><i>' + (i + 1) + '</i>' + esc(s.name) + (s.twist ? ' <small>' + esc(TR.Fun.rulesText(s.twist)) + '</small>' : '') + '</td><td>' + word(s.v) + '</td><td>' + (s.v > 0 ? s.v * 100 : 0) + '</td></tr>';
      });
      table += '</table>';
      const next = medal < 3 ? 'The ' + MEDALS[medal + 1].toLowerCase() + ' medal needs ' + num(Math.ceil(max * MEDAL_AT[medal + 1] / 50) * 50) + ' points.' : 'That is the top medal.';
      const extra = '<div class="allx"><b class="m' + medal + '">' + (medal ? MEDALS[medal] + ' MEDAL' : 'NO MEDAL') + '</b><p>' + wins + ' of ' + n + ' stages won. ' + next + '</p>' +
        '<p>Stage points: <b>' + cash(pts * POINT_PAY) + '</b>' + (medal ? '  \u00b7  Medal: <b>' + cash(MEDAL_PAY[medal]) + '</b>' : '') + '</p>' +
        '<p>' + (best ? '<b>New best run!</b>' : esc(this.bestText())) + '</p><p>' + (a.kills | 0) + ' knockouts in the whole run.</p></div>';
      return { won, medal, pts, max, pay, wins, n, table, extra, title: medal ? MEDALS[medal] + ' ALL-ROUNDER' : 'RUN OVER',
        score: '<span class="cb">' + num(pts) + '</span> of ' + num(max) + ' points', text: num(pts) + ' of ' + num(max) + ' points' };
    }
  };
})();
