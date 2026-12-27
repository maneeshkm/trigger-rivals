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

  const Extra = TR.Extra = {
    TIERS, ATT,
    // ---- clans ----
    clan() { const c = String(S().clan || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4); return c.length >= 2 && TR.Net.clean(c, 4).indexOf('*') < 0 ? c : ''; },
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

    // ---- what the game tells us ----
    kill(att, v, head, wid) {
      const G = TR.G;
      if (!live() || att !== G.player || att === v || v.dummy) return;
      this.bump('ko', 1); if (head) this.bump('head', 1);
      if (!wid || !TR.WEAPONS[wid] || !ATT.some((a) => fits(wid, a.id))) return;
      const s = S(), k = s.wko = s.wko || {}, n = k[wid] = (k[wid] || 0) + 1;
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
