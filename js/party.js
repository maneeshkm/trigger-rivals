// Trigger Rivals - party: the time of year. Christmas things only show at Christmas, New Year things at New Year.
// Also the fireworks, the countdown to midnight and the New Year gift in the lobby.
(function () {
  'use strict';
  const TR = window.TR;
  const S = () => TR.save.data, $ = (id) => document.getElementById(id);
  const cash = (n) => '$' + Math.floor(n || 0).toLocaleString('en-US');
  const now = () => (TR.debug && TR.debug.date ? new Date(TR.debug.date) : new Date());

  // Christmas: 1 to 26 December. New Year: 27 December to 14 January.
  const xmas = () => { const d = now(); return d.getMonth() === 11 && d.getDate() <= 26; };
  const ny = () => { const d = now(), m = d.getMonth(), day = d.getDate(); return (m === 11 && day >= 27) || (m === 0 && day <= 14); };
  // the year being welcomed: from 27 December on it is next year's number
  const year = () => { const d = now(); return d.getFullYear() + (d.getMonth() === 11 && d.getDate() >= 27 ? 1 : 0); };
  const open = (tag) => !tag || (tag === 'xmas' ? xmas() : tag === 'ny' ? ny() : true);
  const WHEN = { xmas: 'Christmas only (1 to 26 December)', ny: 'New Year only (27 December to 14 January)' };
  const BADGE = { xmas: '\u{1F384} Christmas only', ny: '\u{1F386} New Year only' };

  const COLS = [[1, 0.32, 0.3], [1, 0.84, 0.25], [0.35, 0.95, 0.5], [0.35, 0.7, 1], [0.9, 0.5, 1], [1, 0.55, 0.85], [1, 1, 1]];
  const rockets = [], sparks = [];
  let m = null, lastDef = null, nextT = 0, finaleT = 0, lastSecs = null, bar = null, tag = null, lastTick = -1, mapsKey = '';
  const pr = { x: 0, y: 0, ok: false };
  const GIFT = { x: -2.5, z: 0 };   // the block in the lobby the gift star floats over

  const Party = TR.Party = {
    now, xmas, ny, year, open, WHEN, BADGE, GIFT,
    // an item marked only: 'xmas' or only: 'ny' can be got while its time of year is on
    canGet(d) { return !d || open(d.only); },
    // the maps that are in the game today: snowy maps at Christmas only
    maps() {
      const key = (xmas() ? 'x' : '') + (ny() ? 'n' : '');
      if (!TR.MAPS_ALL) { TR.MAPS_ALL = TR.MAPS.slice(); TR.BIGMAPS_ALL = TR.BIGMAPS.slice(); mapsKey = ''; }
      if (key === mapsKey && TR.MAPS.length) return;
      mapsKey = key;
      for (const [all, live] of [[TR.MAPS_ALL, TR.MAPS], [TR.BIGMAPS_ALL, TR.BIGMAPS]]) { live.length = 0; for (const d of all) if (open(d.only)) live.push(d); }
    },
    // seconds until midnight on 1 January (negative: how long ago it was)
    secsToMidnight() { const d = now(), y = d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear(); return (new Date(y, 0, 1) - d) / 1000; },
    giftReady() { return ny() && S().nyGift !== year(); },
    // the gift: money, the Sparkler charm and one New Year skin
    claim() {
      const s = S(), G = TR.G, y = year(), pay = y * 10;
      s.nyGift = y; s.money = (s.money || 0) + pay; s.owned = s.owned || {};
      const got = ['+' + cash(pay)];
      if (TR.CHARMS.sparkler && !s.owned.c_sparkler) { s.owned.c_sparkler = true; if (!s.charm) s.charm = 'sparkler'; got.push('the Sparkler charm'); }
      const left = Object.keys(TR.SKINS).filter((id) => TR.SKINS[id].only === 'ny' && !s.owned['s_' + id]);
      if (left.length) { const id = TR.pick(left), k = TR.SKINS[id]; s.owned['s_' + id] = true; (s.wskins = s.wskins || {})[k.wep] = id; got.push('the ' + k.name + ' skin'); }
      TR.save.store();
      finaleT = 14; TR.audio.play('level');
      if (G.ui) G.ui.toast('\u{1F386} HAPPY NEW YEAR ' + y + '!', 'Your gift: ' + got.join(', ').replace(/, ([^,]*)$/, ' and $1') + '.', 9);
      const el = $('loMoney'); if (el) el.textContent = cash(s.money);
    },

    // ---------- fireworks ----------
    launch(x, z, top, size) { if (rockets.length < 12) rockets.push({ x, y: 0.5, z, vy: 16 + Math.random() * 5, top, size, c: COLS[(Math.random() * COLS.length) | 0], c2: COLS[(Math.random() * COLS.length) | 0] }); },
    burst(x, y, z, c, c2, size) {
      const n = 34, two = Math.random() < 0.45, sp = (4.5 + Math.random() * 3) * size;
      for (let i = 0; i < n && sparks.length < 620; i++) {
        const a = Math.random() * 6.283, u = Math.random() * 2 - 1, q = Math.sqrt(1 - u * u), v = sp * (0.82 + Math.random() * 0.18), k = two && i % 2 ? c2 : c, life = 1.2 + Math.random() * 0.7;
        sparks.push({ x, y, z, vx: Math.cos(a) * q * v, vy: u * v, vz: Math.sin(a) * q * v, life, max: life, s: 0.2 * size, r: k[0], g: k[1], b: k[2] });
      }
      const G = TR.G, d = Math.hypot(x - G.cam.x, z - G.cam.z);
      if (TR.FX && d < 60) TR.FX.light(x, y, z, 30, c, 0.25);
      if (G.phase === 'hub' || G.podium) TR.audio.play('boom', 0.07);
    },
    // how often rockets go up right now (seconds between them), or 0 for none
    rate() {
      const G = TR.G, W = TR.World, def = W.def;
      if (!def || G.paused) return 0;
      if (finaleT > 0) return 0.22;
      const season = ny(), themed = !!def.party;
      if (G.podium && (season || themed)) return 0.35;
      if (G.phase === 'hub') return season ? 1.5 : 0;
      if (themed) return W.big ? 2.2 : 3;
      return 0;
    },
    // a new place: the old fireworks stay behind
    sync(W) { if (W.def !== lastDef) { lastDef = W.def; rockets.length = 0; sparks.length = 0; nextT = 0.6; } },
    step(dt) {
      const G = TR.G, W = TR.World;
      if (!G || !G.cam || !W.def) return;
      this.sync(W);
      if (finaleT > 0) finaleT -= dt;
      const every = this.rate();
      if (every) {
        nextT -= dt;
        if (nextT <= 0) {
          nextT = every * (0.6 + Math.random() * 0.8);
          if (W.big) { const a = Math.random() * 6.283, r = 45 + Math.random() * 45; this.launch(G.cam.x + Math.cos(a) * r, G.cam.z + Math.sin(a) * r, 26 + Math.random() * 16, 2.6); }
          else {
            // from behind the walls, mostly on the side the camera looks at
            const side = Math.random() < 0.5 ? -1 : 1, long = Math.random() < 0.7;
            const x = long ? (Math.random() * 2 - 1) * (W.hx + 4) : side * (W.hx + 5 + Math.random() * 6), z = long ? side * (W.hz + 5 + Math.random() * 7) : (Math.random() * 2 - 1) * (W.hz + 4);
            this.launch(x, z, 13 + Math.random() * 9, 1.25);
          }
        }
      }
      for (let i = rockets.length - 1; i >= 0; i--) {
        const q = rockets[i];
        q.y += q.vy * dt; q.vy -= 5 * dt;
        if (sparks.length < 600 && Math.random() < 0.6) sparks.push({ x: q.x, y: q.y - 0.3, z: q.z, vx: 0, vy: -1, vz: 0, life: 0.35, max: 0.35, s: 0.11 * q.size, r: 1, g: 0.8, b: 0.4 });
        if (q.y >= q.top || q.vy <= 1) { rockets.splice(i, 1); this.burst(q.x, q.y, q.z, q.c, q.c2, q.size); }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i], drag = Math.pow(0.22, dt);
        p.life -= dt;
        if (p.life <= 0) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); continue; }
        p.vx *= drag; p.vy = p.vy * drag - 2.4 * dt; p.vz *= drag;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      }
      if (G.phase === 'hub') this.hubStep(dt, G); else lastSecs = null;
    },
    // in the lobby: the gift and the countdown
    hubStep(dt, G) {
      const p = G.player;
      if (!ny() || !p) return;
      if (this.giftReady() && S().tut && Math.hypot(p.x - GIFT.x, p.z - GIFT.z) < 2.1) this.claim();
      const secs = this.secsToMidnight();
      if (lastSecs !== null && lastSecs > 0 && secs <= 0) {
        finaleT = 75; TR.audio.play('win');
        if (G.ui) G.ui.toast('\u{1F386} HAPPY NEW YEAR ' + year() + '!', 'Enjoy the fireworks.', 10);
      } else if (secs > 0 && secs <= 10) {
        const n = Math.ceil(secs);
        if (n !== lastTick) { lastTick = n; TR.audio.play('beep'); if (G.ui) G.ui.toast(String(n), 'New Year ' + year() + ' is almost here', 1.1); }
      }
      lastSecs = secs;
    },
    draw() {
      const G = TR.G, R = TR.R, M = TR.M, W = TR.World;
      if (!G || !W.def) return;
      if (!m) m = new Float32Array(16);
      this.sync(W);
      for (const q of rockets) { M.trs(m, q.x, q.y, q.z, 0, 0, 0.14 * q.size, 0.5 * q.size, 0.14 * q.size); R.glow(m, 1, 0.9, 0.6, 0.95); }
      for (const p of sparks) {
        const k = p.life / p.max, s = p.s * (0.45 + 0.55 * k);
        M.trs(m, p.x, p.y, p.z, p.x + p.life * 3, p.z + p.life * 2, s, s, s); R.glow(m, p.r, p.g, p.b, Math.min(1, k * 1.6));
      }
      if (G.phase !== 'hub' || W.def.id !== 'hub' || !ny()) return;
      // the gift star: gold and turning while the gift waits, small and still once it is taken
      const t = G.time, on = this.giftReady(), y = 2.1 + (on ? Math.sin(t * 2.2) * 0.14 : 0), s = on ? 1 : 0.6, e = on ? 0.9 : 0.35, a = on ? t * 1.6 : 0.4;
      M.trs(m, GIFT.x, y, GIFT.z, 0, a, 0.16 * s, 0.9 * s, 0.34 * s); R.box(m, 1, 0.84, 0.22, e);
      M.trs(m, GIFT.x, y, GIFT.z, 0, a, 0.16 * s, 0.34 * s, 0.9 * s); R.box(m, 1, 0.84, 0.22, e);
      M.trs(m, GIFT.x, y, GIFT.z, 0.785, a, 0.15 * s, 0.6 * s, 0.6 * s); R.box(m, 1, 0.92, 0.45, e);
      M.trs(m, GIFT.x, y, GIFT.z, 0, a, 0.17 * s, 0.5 * s, 0.5 * s); R.box(m, 1, 0.9, 0.35, e);
      if (on) for (let i = 0; i < 6; i++) { const b = t * 1.3 + i * 1.047, c = COLS[i % 5]; M.trs(m, GIFT.x + Math.cos(b) * 1.15, y + Math.sin(t * 2 + i) * 0.35, GIFT.z + Math.sin(b) * 1.15, t + i, t * 1.4, 0.09, 0.09, 0.09); R.glow(m, c[0], c[1], c[2], 0.9); }
    },
    // the countdown bar at the top of the lobby and the label over the gift
    hud() {
      const G = TR.G, R = TR.R, inHub = !!G && G.phase === 'hub' && TR.World.def && TR.World.def.id === 'hub' && ny();
      if (!bar) {
        const hud = $('hud'); if (!hud) return;
        bar = document.createElement('div'); bar.id = 'nyBar';
        bar.style.cssText = 'position:absolute;left:50%;top:92px;transform:translateX(-50%);padding:7px 16px;border-radius:12px;background:rgba(12,14,36,.82);border:2px solid #ffd23f;color:#ffe08a;font-weight:900;font-size:15px;letter-spacing:.6px;white-space:nowrap;pointer-events:none;z-index:5;display:none;text-align:center';
        hud.appendChild(bar);
        tag = document.createElement('div'); tag.className = 'gtag'; tag.innerHTML = '<b style="color:#ffb300">\u{1F381} NEW YEAR GIFT</b><span>Walk up to the star</span>'; tag.style.display = 'none';
        $('tags').appendChild(tag);
      }
      bar.style.display = inHub ? '' : 'none';
      if (!inHub) { tag.style.display = 'none'; return; }
      const secs = this.secsToMidnight(), y = year();
      let text;
      if (secs > 0) {
        const h = Math.floor(secs / 3600), mi = Math.floor(secs % 3600 / 60), sc = Math.floor(secs % 60), two = (v) => (v < 10 ? '0' : '') + v;
        text = '\u{1F386} NEW YEAR ' + y + ' IN ' + (secs >= 86400 ? Math.ceil(secs / 86400) + ' DAYS' : two(h) + ':' + two(mi) + ':' + two(sc));
      } else text = '\u{1F386} HAPPY NEW YEAR ' + y + '!';
      if (bar.textContent !== text) bar.textContent = text;
      if (!this.giftReady() || !S().tut) { tag.style.display = 'none'; return; }
      R.project(GIFT.x, 3.5, GIFT.z, pr);
      if (!pr.ok) { tag.style.display = 'none'; return; }
      tag.style.display = '';
      tag.style.transform = 'translate(' + pr.x.toFixed(0) + 'px,' + pr.y.toFixed(0) + 'px) translate(-50%,-100%) scale(0.8)';
    },
    // for tests
    _state() { return { rockets: rockets.length, sparks: sparks.length, finaleT }; },
    _finale(t) { finaleT = t; }
  };
})();
