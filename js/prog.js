// Trigger Rivals - progress: levels and ranks, daily missions, streak call-outs and the match MVP
(function () {
  'use strict';
  const TR = window.TR, A = TR.audio, S = () => TR.save.data;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cash = (n) => '$' + Math.floor(n).toLocaleString('en-US');

  // ---------- levels and ranks ----------
  const RANKS = [[1, 'Rookie', '#9aa4bf'], [5, 'Bronze', '#d08a4e'], [10, 'Silver', '#cfd6e6'], [15, 'Gold', '#ffd23f'], [20, 'Platinum', '#6fe3d2'], [30, 'Diamond', '#7db4ff'], [40, 'Champion', '#ff7ad1'], [50, 'Legend', '#ff5a4d']];
  const MAX_LEVEL = 100;
  const need = (lv) => 150 + 75 * (lv - 1);            // XP to go from this level to the next
  function levelOf(xp) {
    let lv = 1; xp = Math.max(0, xp || 0);
    while (lv < MAX_LEVEL && xp >= need(lv)) { xp -= need(lv); lv++; }
    return { lv, into: xp, need: need(lv) };
  }
  function rankOf(lv) { let r = RANKS[0]; for (const k of RANKS) if (lv >= k[0]) r = k; return { name: r[1], col: r[2] }; }
  const XP = { zombie: 4, ko: 15, head: 10, round: 25, play: 40, win: 80, ace: 40, clutch: 30, mvp: 50, wave: 20 };

  // ---------- daily missions ----------
  // Three new ones every day. The same day always gives the same three.
  const POOL = [
    { id: 'ko', n: [10, 15, 20], text: 'Knock out {n} rivals' },
    { id: 'head', n: [3, 5, 7], text: 'Get {n} headshot knockouts' },
    { id: 'melee', n: [2, 3, 5], text: 'Get {n} knockouts with a melee weapon' },
    { id: 'side', n: [3, 5, 7], text: 'Get {n} knockouts with a secondary weapon' },
    { id: 'boom', n: [2, 3, 5], text: 'Get {n} knockouts with explosives' },
    { id: 'round', n: [5, 8, 10], text: 'Win {n} rounds' },
    { id: 'win', n: [1, 2, 3], text: 'Win {n} matches', one: 'Win a match' },
    { id: 'play', n: [2, 3, 4], text: 'Play {n} matches' },
    { id: 'dmg', n: [1500, 2500, 4000], text: 'Deal {n} damage' },
    { id: 'multi', n: [1, 2, 3], text: 'Get {n} double knockouts', one: 'Get a double knockout' },
    { id: 'streak', n: [3, 4, 5], text: 'Get {n} knockouts in a row without being knocked out', max: true }
  ];
  const PAY = [[4000, 100], [6000, 150], [8000, 200]];       // [money, XP] for an easy, medium and hard mission
  const dayKey = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function missions() {
    const s = S(), day = dayKey();
    if (!s.mis || s.mis.day !== day || !Array.isArray(s.mis.list)) {
      let h = 7; for (const ch of day) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
      const r = rng(h), pool = POOL.slice(), list = [];
      for (let i = 0; i < 3; i++) { const m = pool.splice((r() * pool.length) | 0, 1)[0], t = (r() * 3) | 0; list.push({ id: m.id, t, n: m.n[t], p: 0, done: false }); }
      s.mis = { day, list };
    }
    return s.mis.list;
  }
  function misText(m) { const d = POOL.find((q) => q.id === m.id); if (!d) return ''; return m.n === 1 && d.one ? d.one : d.text.replace('{n}', m.n.toLocaleString('en-US')); }
  let dirty = false;
  function bump(id, amt) {
    for (const m of missions()) {
      if (m.id !== id || m.done) continue;
      const d = POOL.find((q) => q.id === id);
      m.p = Math.min(m.n, d.max ? Math.max(m.p, amt) : m.p + amt); dirty = true;
      if (m.p < m.n) continue;
      m.done = true;
      const pay = PAY[m.t] || PAY[0];
      S().money = (S().money || 0) + pay[0]; if (TR.G) TR.G.earned = (TR.G.earned || 0) + pay[0];
      callout('MISSION DONE', misText(m) + '  +' + cash(pay[0]), 'mis', 'buy');
      addXp(pay[1]);
      TR.save.store(); dirty = false;
    }
  }
  function flush() { if (dirty) { TR.save.store(); dirty = false; } Prog.card(); }

  function addXp(n) {
    const s = S(), before = levelOf(s.xp).lv;
    s.xp = (s.xp || 0) + n; dirty = true;
    if (TR.G) TR.G.xpEarned = (TR.G.xpEarned || 0) + n;
    TR.More.passXp(n);   // (the battle pass fills up with the same XP)
    const after = levelOf(s.xp).lv;
    for (let lv = before + 1; lv <= after; lv++) {
      const gift = 2000 + lv * 500, rk = rankOf(lv), up = rankOf(lv - 1).name !== rk.name;
      s.money = (s.money || 0) + gift; if (TR.G) { TR.G.earned = (TR.G.earned || 0) + gift; TR.G.levelUps = (TR.G.levelUps || 0) + 1; }
      callout('LEVEL ' + lv, (up ? 'New rank: ' + rk.name + '!  ' : '') + '+' + cash(gift), 'lvl', 'level');
    }
  }

  // ---------- call-outs: the short gold line under your crosshair ----------
  const queue = []; let busy = false, timer = 0;
  function callout(main, sub, cls, snd) {
    if (queue.length > 4) return;
    queue.push({ main, sub, cls, snd }); if (!busy) next();
  }
  function next() {
    const c = queue.shift(), el = $('callout');
    if (!c || !el) { busy = false; if (el) el.classList.add('hidden'); return; }
    busy = true;
    el.className = c.cls || ''; el.innerHTML = '<b>' + esc(c.main) + '</b>' + (c.sub ? '<span>' + esc(c.sub) + '</span>' : '');
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    A.play(c.snd || 'streak');
    timer = setTimeout(next, c.cls ? 1900 : 1400);
  }
  function hush() { queue.length = 0; clearTimeout(timer); busy = false; const el = $('callout'); if (el) el.classList.add('hidden'); }

  const MULTI = ['', '', 'DOUBLE KNOCKOUT', 'TRIPLE KNOCKOUT', 'QUAD KNOCKOUT', 'MEGA KNOCKOUT'];
  const STREAK = { 3: 'ON FIRE', 5: 'UNSTOPPABLE', 7: 'LEGENDARY', 10: 'GODLIKE' };
  const counts = () => { const G = TR.G; return G && G.inMatch && (G.phase === 'live' || G.phase === 'roundEnd'); };

  const Prog = TR.Prog = {
    levelOf, rankOf, missions, callout,
    level() { return levelOf(S().xp).lv; },
    finishMissions() { let n = 0; for (const m of missions().slice()) if (!m.done) { const d = POOL.find((q) => q.id === m.id); if (d) { bump(m.id, d.max ? m.n : m.n - m.p); n++; } } flush(); return n; },   // (the owner's admin panel)
    levelUp() { const L = levelOf(S().xp); if (L.lv < MAX_LEVEL) { addXp(L.need - L.into); flush(); } return levelOf(S().xp).lv; },   // (the owner's admin panel)
    // the small coloured level tag shown next to a name
    badge(lv) { lv = Math.max(1, Math.min(MAX_LEVEL, lv | 0)); return '<i class="lvb" style="background:' + rankOf(lv).col + '">LV ' + lv + '</i>'; },

    matchStart() { const G = TR.G; G.xpEarned = 0; G.levelUps = 0; hush(); missions(); },
    roundStart() { const G = TR.G; G.firstKo = false; for (const c of G.chars) { c.roundKos = 0; c.multi = 0; c.koT = -99; } },

    kill(att, v, head, wid) {
      const G = TR.G;
      if (!counts() || v.dummy) return;
      v.streak = 0;
      if (att === v) return;
      att.streak = (att.streak || 0) + 1; att.bestStreak = Math.max(att.bestStreak || 0, att.streak);
      att.multi = G.time - (att.koT === undefined ? -99 : att.koT) < 4.5 ? (att.multi || 1) + 1 : 1; att.koT = G.time;
      att.roundKos = (att.roundKos || 0) + 1;
      if (head) att.heads = (att.heads || 0) + 1;
      const first = !G.firstKo; G.firstKo = true;
      const reward = TR.More.streak(att, v);   // 3, 5 and 7 in a row each give something
      if (att !== G.player) {
        if (STREAK[att.streak] && G.ui && !att.zombie) G.ui.feed(G.ui.nameHtml(att) + ' is ' + STREAK[att.streak] + ' <i class="fm">' + att.streak + ' IN A ROW</i>', false);
        return;
      }
      const W = TR.WEAPONS[wid] || {};
      addXp(v.zombie ? XP.zombie : XP.ko + (head ? XP.head : 0));
      bump('ko', 1); if (head) bump('head', 1);
      if (W.melee) bump('melee', 1);
      if (W.slot === 'secondary') bump('side', 1);
      if (W.slot === 'grenade' || W.proj) bump('boom', 1);
      if (att.multi === 2) bump('multi', 1);
      bump('streak', att.streak);
      if (v.zombie) { if (att.kills % 10 === 0) callout(att.kills + ' ZOMBIES', 'Keep going', '', 'streak'); }
      else {
        if (att.multi >= 2) callout(MULTI[Math.min(5, att.multi)], '', '', 'streak');
        if (STREAK[att.streak] || reward) callout(STREAK[att.streak] || att.streak + ' IN A ROW', reward || att.streak + ' knockouts in a row', reward ? 'mis' : '', 'streak');
        else if (att.multi < 2 && first && G.chars.length > 2) callout('FIRST KNOCKOUT', '', '', 'streak');
      }
    },
    wave() { addXp(XP.wave); flush(); },
    damage(amt) { if (counts() && amt > 0) bump('dmg', amt); },

    // the round is over: won is from your side
    roundEnd(won) {
      const G = TR.G, p = G.player;
      if (won) {
        addXp(XP.round); bump('round', 1);
        const foes = G.chars.filter((c) => c.team !== p.team).length, mates = G.chars.filter((c) => c.team === p.team);
        if (foes >= 2 && (p.roundKos || 0) >= foes) { callout('ACE', 'You knocked out the whole team', '', 'streak'); addXp(XP.ace); }
        else if (mates.length >= 2 && p.alive && mates.filter((c) => c.alive).length === 1) { callout('CLUTCH', 'Last one standing', '', 'streak'); addXp(XP.clutch); }
      }
      flush();
    },

    // The best player of the match: the top scorer on the winning side.
    mvp(winTeam) {
      const G = TR.G, score = (c) => c.kills * 100 + c.dmgDealt * 0.3 - c.deaths * 15;
      let best = null;
      for (const c of G.chars) if ((winTeam < 0 || c.team === winTeam) && (!best || score(c) > score(best))) best = c;
      return best;
    },
    // The match is over. Returns the extra part of the results screen: MVP, XP and missions.
    matchEnd(won, winTeam, counted) {
      const G = TR.G, p = G.player, lvBefore = levelOf((S().xp || 0) - (G.xpEarned || 0)).lv;
      const star = this.mvp(winTeam);
      if (counted !== false) {
        addXp(XP.play); bump('play', 1);
        if (won) { addXp(XP.win); bump('win', 1); }
        if (star === p) addXp(XP.mvp);
      }
      hush(); flush();
      let h = '';
      if (star) {
        h += '<div class="mvp"><i>MVP</i><b class="' + (star.team === 0 ? 'cb' : 'cr') + '">' + esc(star.name) + '</b>' + (star === p ? this.badge(this.level()) : star.lv ? this.badge(star.lv) : '') +
          '<span>' + star.kills + ' knockouts &middot; ' + Math.round(star.dmgDealt).toLocaleString('en-US') + ' damage' + (star.bestStreak > 1 ? ' &middot; best streak ' + star.bestStreak : '') + '</span></div>';
        const top = (f) => G.chars.reduce((a, c) => (f(c) > f(a) ? c : a), G.chars[0]);
        const dm = top((c) => c.dmgDealt), hs = top((c) => c.heads || 0), st = top((c) => c.bestStreak || 0), aw = [];
        if (dm.dmgDealt > 0) aw.push('Most damage: <b>' + esc(dm.name) + '</b>');
        if (hs.heads > 0) aw.push('Sharpshooter: <b>' + esc(hs.name) + '</b> (' + hs.heads + ' headshots)');
        if (st.bestStreak > 2) aw.push('Longest streak: <b>' + esc(st.name) + '</b> (' + st.bestStreak + ')');
        if (aw.length) h += '<div class="awards">' + aw.join(' &nbsp;&middot;&nbsp; ') + '</div>';
      }
      h += this.xpHtml(lvBefore, true) + this.misHtml();
      return h;
    },
    xpHtml(lvBefore, gain) {
      const G = TR.G, L = levelOf(S().xp), rk = rankOf(L.lv), up = lvBefore && L.lv > lvBefore;
      return '<div class="xpbox">' + this.badge(L.lv) + '<b style="color:' + rk.col + '">' + rk.name + '</b>' +
        '<div class="xpbar"><i style="width:' + Math.round(100 * L.into / L.need) + '%"></i></div><span>' + L.into + ' / ' + L.need + ' XP</span>' +
        (gain && G && G.xpEarned ? '<em>+' + G.xpEarned + ' XP' + (up ? ' &middot; LEVEL UP!' : '') + '</em>' : '') + '</div>';
    },
    misHtml() {
      let h = '<div class="mis"><div class="mhead">DAILY MISSIONS</div>';
      for (const m of missions()) {
        const pay = PAY[m.t] || PAY[0];
        h += '<div class="mi' + (m.done ? ' done' : '') + '"><span>' + (m.done ? '&#10003; ' : '') + esc(misText(m)) + '</span><b>' + (m.done ? 'DONE' : Math.floor(m.p).toLocaleString('en-US') + ' / ' + m.n.toLocaleString('en-US')) + '</b><em>+' + cash(pay[0]) + '</em>' +
          '<div class="mbar"><i style="width:' + Math.round(100 * m.p / m.n) + '%"></i></div></div>';
      }
      return h + '</div>';
    },
    // the card in the corner of the lobby
    card() {
      const el = $('progCard');
      if (!el) return;
      const h = this.xpHtml(0, false) + this.misHtml() + TR.Extra.weekHtml() + TR.Extra.rankCard() + TR.Plus.card();
      if (el._h !== h) { el._h = h; el.innerHTML = h; }
    }
  };
})();
