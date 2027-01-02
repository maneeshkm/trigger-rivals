// Trigger Rivals - core: math, input, sound, save data
(function () {
  'use strict';
  const TR = window.TR = {};

  TR.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  TR.lerp = (a, b, t) => a + (b - a) * t;
  TR.rand = (a, b) => a + Math.random() * (b - a);
  TR.pick = (arr) => arr[(Math.random() * arr.length) | 0];
  // smallest signed difference a - b, wrapped to [-PI, PI]
  TR.angDiff = (a, b) => {
    let d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };

  const params = new URLSearchParams(location.search);
  // Test switches: ?nolock plays without mouse capture, ?auto lets a bot drive the player.
  TR.debug = { nolock: params.has('nolock'), auto: params.has('auto'), speed: TR.clamp(parseInt(params.get('speed'), 10) || 1, 1, 20), touch: params.has('touch'),
    countns: /^[a-z0-9-]{3,40}$/.test(params.get('countns') || '') ? params.get('countns') : '' };   // countns: test the play counter under a throwaway name

  // ---------- 4x4 matrices (column-major) ----------
  const M = TR.M = {
    create() { return new Float32Array(16); },
    perspective(o, fovy, aspect, n, f) {
      const t = 1 / Math.tan(fovy / 2);
      o.fill(0);
      o[0] = t / aspect; o[5] = t; o[10] = (f + n) / (n - f); o[11] = -1; o[14] = 2 * f * n / (n - f);
      return o;
    },
    mul(o, a, b) {
      for (let c = 0; c < 4; c++) {
        const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
        o[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
        o[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
        o[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
        o[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
      }
      return o;
    },
    // Camera at (x,y,z); yaw 0 looks down -Z, positive yaw turns left, positive pitch looks up.
    view(o, x, y, z, yaw, pitch) {
      const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
      const rx = cy, ry = 0, rz = -sy;
      const fx = -sy * cp, fy = sp, fz = -cy * cp;
      const ux = sy * sp, uy = cp, uz = cy * sp;
      o[0] = rx; o[4] = ry; o[8] = rz; o[12] = -(rx * x + ry * y + rz * z);
      o[1] = ux; o[5] = uy; o[9] = uz; o[13] = -(ux * x + uy * y + uz * z);
      o[2] = -fx; o[6] = -fy; o[10] = -fz; o[14] = fx * x + fy * y + fz * z;
      o[3] = 0; o[7] = 0; o[11] = 0; o[15] = 1;
      return o;
    },
    // Translate * RotY(ry) * RotX(rx) * Scale
    trs(o, x, y, z, rx, ry, sx, sy, sz) {
      const c = Math.cos(ry), s = Math.sin(ry), ca = Math.cos(rx), sa = Math.sin(rx);
      o[0] = c * sx; o[1] = 0; o[2] = -s * sx; o[3] = 0;
      o[4] = sa * s * sy; o[5] = ca * sy; o[6] = sa * c * sy; o[7] = 0;
      o[8] = ca * s * sz; o[9] = -sa * sz; o[10] = ca * c * sz; o[11] = 0;
      o[12] = x; o[13] = y; o[14] = z; o[15] = 1;
      return o;
    }
  };

  // Ray vs axis-aligned box. Returns distance along the ray, or Infinity on a miss.
  TR.rayBox = function (ox, oy, oz, dx, dy, dz, x0, y0, z0, x1, y1, z1) {
    let tmin = 0, tmax = Infinity, t1, t2, inv;
    if (Math.abs(dx) < 1e-9) { if (ox < x0 || ox > x1) return Infinity; }
    else { inv = 1 / dx; t1 = (x0 - ox) * inv; t2 = (x1 - ox) * inv; if (t1 > t2) { const s = t1; t1 = t2; t2 = s; } if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return Infinity; }
    if (Math.abs(dy) < 1e-9) { if (oy < y0 || oy > y1) return Infinity; }
    else { inv = 1 / dy; t1 = (y0 - oy) * inv; t2 = (y1 - oy) * inv; if (t1 > t2) { const s = t1; t1 = t2; t2 = s; } if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return Infinity; }
    if (Math.abs(dz) < 1e-9) { if (oz < z0 || oz > z1) return Infinity; }
    else { inv = 1 / dz; t1 = (z0 - oz) * inv; t2 = (z1 - oz) * inv; if (t1 > t2) { const s = t1; t1 = t2; t2 = s; } if (t1 > tmin) tmin = t1; if (t2 < tmax) tmax = t2; if (tmin > tmax) return Infinity; }
    return tmin;
  };

  // ---------- input ----------
  const I = TR.input = { keys: {}, just: {}, mdx: 0, mdy: 0, L: false, R: false, justL: false, justR: false, wheel: 0, locked: false, free: false, mx: 0.5, my: 0.5, inside: true,
    touch: false, ax: 0, az: 0, sprint: false, lastTouch: -1e9 };   // touch: on-screen controls are in use; ax/az: the move stick
  // A phone sends pretend mouse events after every tap. They are ignored so a tap on a menu never fires your gun.
  const fake = () => performance.now() - I.lastTouch < 900;
  // Key changes from the settings menu: a pressed key is turned into the key the game was written for ('' = it does nothing).
  I.map = {};
  I.code = (c) => (c in I.map ? I.map[c] : c);
  const GAME_KEYS = ['Tab', 'Space', 'KeyC', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
  window.addEventListener('keydown', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return; // typing in a text box is not a game key
    const code = I.code(e.code);
    if (TR.G && TR.G.inMatch && (GAME_KEYS.includes(e.code) || GAME_KEYS.includes(code))) e.preventDefault();
    if (!code) return;
    if (!I.keys[code]) I.just[code] = true;
    I.keys[code] = true;
  });
  window.addEventListener('keyup', (e) => { const code = I.code(e.code); if (code) I.keys[code] = false; });
  window.addEventListener('blur', () => { I.keys = {}; I.L = I.R = false; });
  window.addEventListener('mousemove', (e) => {
    // "free" is the fallback for browsers that refuse to lock the mouse: plain mouse movement still aims.
    if (fake()) return;
    I.mx = e.clientX / window.innerWidth; I.my = e.clientY / window.innerHeight; I.inside = true;
    if (I.locked || I.free) { I.mdx += e.movementX || 0; I.mdy += e.movementY || 0; }
  });
  document.addEventListener('mouseleave', () => { I.inside = false; });
  document.addEventListener('mouseenter', () => { I.inside = true; });
  window.addEventListener('mousedown', (e) => {
    if (fake()) return;
    if (e.button === 0) { I.L = true; I.justL = true; }
    if (e.button === 2) { I.R = true; I.justR = true; }
  });
  window.addEventListener('mouseup', (e) => {
    if (fake()) return;
    if (e.button === 0) I.L = false;
    if (e.button === 2) I.R = false;
  });
  window.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('wheel', (e) => { I.wheel += Math.sign(e.deltaY); }, { passive: true });
  I.endFrame = function () { I.just = {}; I.mdx = 0; I.mdy = 0; I.wheel = 0; I.justL = false; I.justR = false; };

  // ---------- save data (works even when storage is blocked) ----------
  // The save is stored scrambled, with a check number, so it cannot simply be opened and edited by hand.
  // (It lives in the browser, so this only makes cheating harder. It cannot make it impossible.)
  const SAVE_KEY = 'trigger-rivals-save2', OLD_KEY = 'trigger-rivals-save', SALT = 'tr#save#2';
  function sum(str) {
    let a = 0x811c9dc5, b = 0x1b873593;
    for (let i = 0; i < str.length; i++) { const ch = str.charCodeAt(i); a = Math.imul(a ^ ch, 16777619); b = (Math.imul(b + ch, 0x85ebca6b) ^ (b >>> 13)) | 0; }
    return ('0000000' + (a >>> 0).toString(16)).slice(-8) + ('0000000' + (b >>> 0).toString(16)).slice(-8);
  }
  const mix = (bin) => { let o = ''; for (let i = 0; i < bin.length; i++) o += String.fromCharCode(bin.charCodeAt(i) ^ ((i * 31 + 7 + SALT.charCodeAt(i % SALT.length)) & 255)); return o; };
  TR.save = {
    data: { botWins: 0, primary: 'rifle', perk: 'armor', mode: '3v3', map: 'random', diff: 'l3', emote: 'wave', money: 0, owned: {}, secondary: 'pistol', melee: 'fists', util: 'grenade', sens: 1, muted: false },
    sum,
    // text <-> scrambled text. tag says what it is: 'TR2' the save in this browser, 'TRV' a save code to carry to another device.
    pack(obj, tag) { const b = btoa(mix(unescape(encodeURIComponent(JSON.stringify(obj))))); return (tag || 'TR2') + '.' + b + '.' + sum(SALT + (tag || 'TR2') + b); },
    unpack(str, tag) {
      try {
        const m = String(str || '').trim().split('.');
        if (m.length !== 3 || m[0] !== (tag || 'TR2') || sum(SALT + m[0] + m[1]) !== m[2]) return null;
        const o = JSON.parse(decodeURIComponent(escape(mix(atob(m[1])))));
        return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
      } catch (e) { return null; }
    },
    load() {
      try {
        const L = window.localStorage, s = L.getItem(SAVE_KEY);
        let o = s ? this.unpack(s) : null;
        if (s && !o) { o = this.unpack(L.getItem(SAVE_KEY + '-b')); this.restored = !!o; this.lost = !o; }   // edited or broken: the copy from the last visit is used
        if (!s) {
          // first visit with this build: the old plain save moves over, once
          const old = L.getItem(OLD_KEY);
          if (old) { try { o = JSON.parse(old); } catch (e) { o = null; } if (o) { Object.assign(this.data, o); this.store(); return; } }   // (the old one is left alone, so an older copy of the game still opens)
        }
        if (o) { Object.assign(this.data, o); if (!this.restored) L.setItem(SAVE_KEY + '-b', s); else this.store(); }
      } catch (e) { /* storage unavailable: play without saving */ }
    },
    store() {
      try { window.localStorage.setItem(SAVE_KEY, this.pack(this.data)); } catch (e) { /* ignore */ }
    }
  };

  // ---------- sound: built-in synthesized sounds. Recorded weapon sounds are layered on top by sfx.js. ----------
  // The two tunes. A chord is [bass note, three chord notes]; a lead line is [step, note, length in steps] per bar. Notes are MIDI numbers.
  const AM = [45, 57, 60, 64], F = [41, 57, 60, 65], C = [48, 55, 60, 64], G = [43, 55, 59, 62], DM = [38, 57, 62, 65], EM = [40, 55, 59, 64];
  const LEAD_MATCH = [
    [[0, 69, 2], [2, 72, 2], [4, 76, 3], [7, 74, 1], [8, 72, 2], [10, 69, 2], [12, 71, 2], [14, 72, 2]],
    [[0, 69, 3], [3, 65, 1], [4, 69, 2], [6, 72, 2], [8, 74, 4], [12, 72, 2], [14, 69, 2]],
    [[0, 67, 2], [2, 72, 2], [4, 76, 3], [7, 79, 1], [8, 76, 2], [10, 74, 2], [12, 72, 4]],
    [[0, 71, 2], [2, 74, 2], [4, 79, 4], [8, 76, 2], [10, 74, 2], [12, 71, 2], [14, 67, 2]]
  ];
  const LEAD_LOBBY = [
    [[0, 76, 4], [6, 72, 2], [8, 69, 6]],
    [[0, 74, 4], [4, 77, 2], [8, 74, 4], [12, 69, 4]],
    [[0, 71, 4], [6, 74, 2], [8, 79, 6]],
    [[0, 76, 4], [4, 72, 4], [8, 67, 4], [12, 72, 4]]
  ];
  const TUNES = {
    // fast and driving: bass in quick notes, drums, a tune on top every other time round
    match: {
      bpm: 132, bars: 16, chords: [AM, F, C, G, AM, F, C, G, AM, F, C, G, DM, F, EM, EM],
      play(A, n, bar, s, t, ch, sd) {
        if (s % 2 === 0) A.mNote(ch[0] + (s % 8 === 4 ? 12 : 0), t, sd * 1.7, 'triangle', 0.3);
        if (s === 0 || s === 8 || (s === 10 && bar % 2)) A.mDrum('kick', t, 0.5);
        if (s === 4 || s === 12) A.mDrum('snare', t, 0.16);
        if (s % 2 === 0) A.mDrum('hat', t, s % 4 === 2 ? 0.09 : 0.05);
        const lead = bar < 4 || (bar >= 8 && bar < 12);
        if (!lead) A.mNote(ch[1 + [0, 1, 2, 1][s % 4]] + (s % 8 >= 4 ? 12 : 0), t, sd * 0.9, 'square', 0.04);
        else for (const q of LEAD_MATCH[bar % 4]) if (q[0] === s) A.mNote(q[1], t, sd * q[2] * 0.95, 'square', 0.075);
      }
    },
    // easy-going: long bass notes, soft broken chords, a slow tune
    lobby: {
      bpm: 92, bars: 16, chords: [AM, DM, G, C, AM, DM, G, C, F, C, DM, EM, F, C, DM, EM],
      play(A, n, bar, s, t, ch, sd) {
        if (s === 0 || s === 10) A.mNote(ch[0], t, sd * (s ? 5 : 9), 'triangle', 0.3);
        if (s % 2 === 0) A.mNote(ch[1 + [0, 1, 2, 1, 2, 1, 0, 1][s / 2]] + 12, t, sd * 1.8, 'triangle', 0.09);
        if (s % 4 === 2) A.mDrum('hat', t, 0.04);
        if (s === 0 && bar % 2 === 0) A.mDrum('kick', t, 0.25);
        if (bar >= 4 && bar < 8) for (const q of LEAD_LOBBY[bar % 4]) if (q[0] === s) A.mNote(q[1], t, sd * q[2] * 0.95, 'square', 0.04);
      }
    }
  };
  // The other match tunes are built from a short recipe: which chords, how the bass walks, where the drums fall,
  // a broken chord on top and a small melody made from the notes of the chord that is playing (so it always fits).
  function recipe(o) {
    return {
      bpm: o.bpm, bars: 16, chords: o.chords,
      play(A, n, bar, s, t, ch, sd) {
        const tr = o.tr || 0;
        const b = o.bass[s]; if (b) A.mNote(ch[0] + tr + (b === 2 ? 12 : 0), t, sd * o.bl, 'triangle', o.bv || 0.3);
        if (o.kick.includes(s)) A.mDrum('kick', t, o.kv || 0.45);
        if (o.snare.includes(s)) A.mDrum('snare', t, o.sv || 0.15);
        if (o.hat && s % o.hat === 0) A.mDrum('hat', t, s % 4 === 2 ? 0.08 : 0.045);
        if (o.arp && s % o.arp.every === 0) A.mNote(ch[1 + o.arp.pat[(s / o.arp.every) % o.arp.pat.length]] + tr + o.arp.oct, t, sd * o.arp.len, o.arp.wave, o.arp.vol);
        if (o.lead && o.when(bar)) for (const q of o.lead[bar % o.lead.length]) if (q[0] === s) A.mNote(ch[1 + q[1]] + tr + q[2], t, sd * q[3] * 0.95, o.lw || 'square', o.lv || 0.06);
      }
    };
  }
  Object.assign(TUNES, {
    // night maps: slow and dark, a pulsing bass and a thin high line
    night: recipe({ bpm: 112, tr: -2, chords: [AM, AM, F, G, AM, AM, F, EM, DM, DM, AM, AM, F, G, EM, EM], bass: [1, 0, 1, 0, 2, 0, 1, 0, 1, 0, 1, 0, 2, 0, 0, 1], bl: 1.4, kick: [0, 8, 11], snare: [4, 12], hat: 2,
      arp: { every: 4, pat: [0, 2, 1, 2], oct: 12, len: 3, wave: 'triangle', vol: 0.06 }, lead: [[[0, 2, 12, 6], [8, 1, 12, 4], [12, 0, 12, 4]], [[0, 1, 12, 8], [10, 2, 12, 6]]], when: (bar) => bar % 8 >= 4, lv: 0.045 }),
    // snow maps: bright bells over a soft beat
    frost: recipe({ bpm: 122, tr: 3, chords: [C, G, AM, F, C, G, F, G, AM, F, C, G, AM, F, G, G], bass: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 2, 0, 0, 0], bl: 3, kick: [0, 8], snare: [4, 12], hat: 4, sv: 0.1,
      arp: { every: 2, pat: [0, 1, 2, 1, 2, 1, 0, 2], oct: 24, len: 1.6, wave: 'triangle', vol: 0.07 }, lead: [[[0, 2, 12, 4], [4, 1, 12, 2], [6, 2, 12, 2], [8, 0, 24, 6]], [[0, 0, 24, 3], [3, 2, 12, 1], [4, 1, 12, 4], [8, 2, 12, 4], [12, 1, 12, 4]]], when: (bar) => bar % 8 < 4, lw: 'triangle', lv: 0.1 }),
    // jungle, castle, desert: a marching drum and a tune like an old adventure
    quest: recipe({ bpm: 126, chords: [DM, C, DM, AM, DM, C, F, AM, F, C, DM, DM, F, G, AM, AM], bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 2, 0], bl: 2, kick: [0, 3, 6, 8, 11, 14], snare: [4, 12, 15], hat: 0, kv: 0.32, sv: 0.12,
      arp: { every: 2, pat: [0, 2, 1, 2], oct: 12, len: 0.9, wave: 'square', vol: 0.03 }, lead: [[[0, 0, 12, 3], [3, 1, 12, 1], [4, 2, 12, 4], [8, 1, 12, 2], [10, 2, 12, 2], [12, 0, 24, 4]], [[0, 2, 12, 2], [2, 1, 12, 2], [4, 0, 12, 4], [8, 1, 12, 8]]], when: (bar) => bar % 4 < 2 || bar >= 12, lv: 0.065 }),
    // the moon and the arena in the clouds: slow, wide and floating
    space: recipe({ bpm: 100, tr: 5, chords: [C, EM, F, G, C, EM, F, F, AM, EM, F, C, DM, F, G, G], bass: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], bl: 7, kick: [0], snare: [8], hat: 0, kv: 0.3, sv: 0.08,
      arp: { every: 1, pat: [0, 1, 2, 1, 0, 2, 1, 2], oct: 12, len: 1.2, wave: 'triangle', vol: 0.055 }, lead: [[[0, 2, 24, 8], [8, 1, 24, 8]], [[0, 0, 24, 6], [6, 1, 24, 2], [8, 2, 24, 8]]], when: (bar) => bar % 8 >= 2 && bar % 8 < 6, lw: 'triangle', lv: 0.08 }),
    // the very big maps: quick and bold, with a rolling snare
    big: recipe({ bpm: 138, tr: 2, chords: [C, G, AM, EM, F, C, F, G, C, G, AM, EM, F, G, C, C], bass: [1, 0, 1, 0, 2, 0, 1, 0, 1, 0, 1, 0, 2, 0, 2, 0], bl: 1.6, kick: [0, 8], snare: [4, 7, 12, 14, 15], hat: 2, sv: 0.13,
      arp: { every: 2, pat: [0, 1, 2, 1], oct: 12, len: 0.9, wave: 'square', vol: 0.035 }, lead: [[[0, 0, 12, 2], [2, 1, 12, 2], [4, 2, 12, 4], [8, 0, 24, 4], [12, 2, 12, 4]], [[0, 2, 12, 3], [3, 0, 24, 1], [4, 2, 12, 4], [8, 1, 12, 8]]], when: (bar) => bar % 8 < 4 || bar >= 12, lv: 0.07 }),
    // the last seconds of a round: a racing pulse that climbs
    tense: {
      bpm: 156, bars: 8, chords: [AM, AM, AM, AM, F, F, EM, EM],
      play(A, n, bar, s, t, ch, sd) {
        const up = bar >> 1;
        A.mNote(ch[0] + (s % 2 ? 12 : 0) + up, t, sd * 0.8, 'triangle', 0.3);
        if (s % 4 === 0) A.mDrum('kick', t, 0.5);
        A.mDrum('hat', t, s % 2 ? 0.05 : 0.1);
        if (s === 4 || s === 12 || (bar % 2 && s >= 12)) A.mDrum('snare', t, 0.14);
        if (s % 8 === 0) A.mNote(ch[3] + 12 + up, t, sd * 3, 'square', 0.06); else if (s % 8 === 4) A.mNote(ch[2] + 12 + up, t, sd * 3, 'square', 0.06);
      }
    }
  });
  const A = TR.audio = {
    ctx: null, master: null, sfx: null, noiseBuf: null, muted: false, vol: 1, sfxVol: 1,
    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.ctx = new AC(); } catch (e) { return; }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.4 * this.vol;
      this.master.connect(this.ctx.destination);
      this.sfx = this.ctx.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(this.master);   // guns, steps and beeps: their own volume
      // Real noise (a hiss with every pitch in it), shaped by filters for each sound.
      const len = (this.ctx.sampleRate * 2) | 0, nb = this.ctx.createBuffer(1, len, this.ctx.sampleRate), nd = nb.getChannelData(0);
      for (let i = 0; i < len; i++) nd[i] = Math.random() * 2 - 1;
      this.noiseBuf = nb; this.noiseBufs = [nb, nb, nb, nb];
      // A soft limiter so loud moments do not crackle, and an echo so shots and blasts ring out in the space.
      try {
        const comp = this.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.18;
        this.master.disconnect(); this.master.connect(comp); comp.connect(this.ctx.destination);
        const rl = (this.ctx.sampleRate * 1.6) | 0, ir = this.ctx.createBuffer(2, rl, this.ctx.sampleRate);
        for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < rl; i++) { const k = i / rl; lp += ((Math.random() * 2 - 1) - lp) * (0.55 - 0.4 * k); d[i] = lp * Math.pow(1 - k, 3.2) * (i < 220 ? i / 220 : 1); } }
        const cv = this.ctx.createConvolver(); cv.buffer = ir;
        this.wet = this.ctx.createGain(); this.wet.gain.value = 1; this.wet.connect(cv);
        const wg = this.ctx.createGain(); wg.gain.value = 0.55; cv.connect(wg); wg.connect(this.sfx);
      } catch (e) { this.wet = null; }
    },
    // ---- music: a small band of soft synths (lead, bass, chords and drums) played live. One tune for the lobby, one for matches. ----
    musicVol: 0.5, tune: '', mStep: 0, mNext: 0, mGain: null,
    setMusic(v) { this.musicVol = v; if (this.mGain) this.mGain.gain.value = v * 0.9; },
    mNote(midi, t, dur, type, vol) {
      const c = this.ctx, o = c.createOscillator(), g = c.createGain(), soft = type === 'square' || type === 'sawtooth';
      o.type = soft ? 'sawtooth' : type; o.frequency.setValueAtTime(440 * Math.pow(2, (midi - 69) / 12), t);
      const v = vol * (soft ? 0.75 : 1.1), a = Math.min(0.012, dur * 0.2);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.linearRampToValueAtTime(v * 0.55, t + dur * 0.6); g.gain.linearRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(soft ? this.mSoft : this.mGain); o.start(t); o.stop(t + dur + 0.03);
    },
    mDrum(kind, t, vol) {
      const c = this.ctx, g = c.createGain();
      if (kind === 'kick') {
        const o = c.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.11);
        g.gain.setValueAtTime(vol * 1.5, t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.2);
        o.connect(g); g.connect(this.mGain); o.start(t); o.stop(t + 0.22); return;
      }
      const s = c.createBufferSource(), f = c.createBiquadFilter(), d = kind === 'snare' ? 0.16 : 0.05;
      s.buffer = this.noiseBuf;
      if (kind === 'snare') { f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.7; } else { f.type = 'highpass'; f.frequency.value = 7000; }
      g.gain.setValueAtTime(vol * (kind === 'snare' ? 1.6 : 1.1), t); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
      s.connect(f); f.connect(g); g.connect(this.mGain); s.start(t, Math.random() * 1.5); s.stop(t + d + 0.02);
    },
    // Call every frame with the tune that should be playing. Notes are booked a moment ahead, so the beat stays steady.
    hasTune(n) { return !!TUNES[n]; },
    music(want) {
      const c = this.ctx; if (!c || c.state !== 'running' || !this.noiseBufs) return;
      if (!this.mGain) { this.mGain = c.createGain(); this.mGain.gain.value = this.musicVol * 0.9; this.mGain.connect(this.master); this.mSoft = c.createBiquadFilter(); this.mSoft.type = 'lowpass'; this.mSoft.frequency.value = 1700; this.mSoft.Q.value = 0.6; this.mSoft.connect(this.mGain); }   // (mSoft rounds off the buzzy waves)
      if (want !== this.tune) { this.tune = want; this.mStep = 0; this.mNext = c.currentTime + 0.25; }
      const T = TUNES[want]; if (!T || this.musicVol <= 0 || this.muted) return;
      if (this.mNext < c.currentTime - 0.25) this.mNext = c.currentTime + 0.05;   // (the page was asleep for a while)
      const sd = 15 / T.bpm;
      while (this.mNext < c.currentTime + 0.2) {
        const n = this.mStep % (T.bars * 16), bar = (n / 16) | 0, s = n % 16, t = this.mNext, ch = T.chords[bar % T.chords.length];
        T.play(this, n, bar, s, t, ch, sd);
        this.mNext += sd; this.mStep++;
      }
    },
    setMuted(m) { this.muted = m; if (this.master) this.master.gain.value = m ? 0 : 0.4 * this.vol; },
    setVol(v) { this.vol = v; if (this.master) this.master.gain.value = this.muted ? 0 : 0.4 * v; },
    setSfx(v) { this.sfxVol = v; if (this.sfx) this.sfx.gain.value = v; },
    // A smooth fade: quick in, then dying away.
    steps(g, vol, t, dur) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t + Math.min(0.004, dur * 0.2)); g.gain.exponentialRampToValueAtTime(0.0002, t + dur); },
    // A smooth tone that can glide from one pitch to another.
    tone(f0, f1, dur, type, vol, delay) {
      const c = this.ctx; if (!c) return;
      const t = c.currentTime + (delay || 0);
      const o = c.createOscillator(), g = c.createGain(), saw = type === 'sawtooth';
      o.type = saw ? 'sawtooth' : type === 'sine' ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(Math.max(25, f0), t);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(25, f1), t + dur);
      const d = dur * 1.25;
      this.steps(g, vol * (saw ? 1.0 : type === 'square' ? 1.15 : 1.5), t, d);
      if (saw) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(260, f0 * 4); o.connect(f); f.connect(g); } else o.connect(g);
      g.connect(this.sfx); o.start(t); o.stop(t + d + 0.02);
    },
    // Filtered noise: a hiss, a crack or a rumble. wet (0 to 1) sends some of it into the echo.
    noise(dur, vol, freq, type, wet, delay) {
      const c = this.ctx; if (!c) return;
      const t = c.currentTime + (delay || 0), d = dur * 1.3;
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.noiseBuf;
      f.type = type === 'highpass' ? 'highpass' : type === 'bandpass' ? 'bandpass' : 'lowpass'; f.frequency.value = freq; f.Q.value = type === 'bandpass' ? 1.2 : 0.5;
      this.steps(g, vol * (type === 'highpass' ? 0.5 : 0.95), t, d);
      s.connect(f); f.connect(g); g.connect(this.sfx);
      if (wet && this.wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(this.wet); }
      s.start(t, Math.random() * 1.2); s.stop(t + d + 0.02);
    },
    // A big open-mouthed shout: two buzzing notes that rise and then fall, pushed through the three bands a voice has on "ah".
    shout(v) {
      const c = this.ctx; if (!c) return;
      const t = c.currentTime + 0.07, d = 1.15, out = c.createGain();
      out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(v, t + 0.05); out.gain.setValueAtTime(v, t + d * 0.5); out.gain.exponentialRampToValueAtTime(0.0002, t + d);
      out.connect(this.sfx); if (this.wet) { const w = c.createGain(); w.gain.value = 0.5; out.connect(w); w.connect(this.wet); }
      const bands = [[760, 1], [1180, 0.7], [2650, 0.25]].map(([f, g]) => { const b = c.createBiquadFilter(), bg = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 7; bg.gain.value = g * 2.2; b.connect(bg); bg.connect(out); return b; });
      for (const det of [0, 9]) {
        const o = c.createOscillator(); o.type = 'sawtooth'; o.detune.value = det;
        o.frequency.setValueAtTime(235, t); o.frequency.linearRampToValueAtTime(325, t + 0.12); o.frequency.exponentialRampToValueAtTime(150, t + d);
        for (const b of bands) o.connect(b);
        o.start(t); o.stop(t + d + 0.05);
      }
    },
    // A gun shot in layers: a sharp crack, the body of the bang, a low thump you feel, and a tail that rings out.
    gun(v, body, dur, low, tail) {
      this.noise(0.025, 0.9 * v, 3200, 'highpass');
      this.noise(dur, 0.8 * v, body, 'lowpass', 0.5);
      this.tone(low, low * 0.38, dur * 0.8, 'sine', 0.3 * v);
      this.noise(tail, 0.16 * v, 1100, 'lowpass', 0.8, 0.02);
    },
    play(name, vol) {
      if (!this.ctx) return;
      const v = vol === undefined ? 1 : vol;
      if (v <= 0.03) return;
      switch (name) {
        case 'rifle': this.gun(0.62 * v, 2600, 0.13, 150, 0.32); break;
        case 'smg': this.gun(0.5 * v, 3400, 0.08, 190, 0.2); break;
        case 'shotgun': this.gun(0.9 * v, 1500, 0.28, 95, 0.6); break;
        case 'sniper': this.gun(0.9 * v, 2100, 0.3, 110, 0.9); break;
        case 'pistol': this.gun(0.52 * v, 3000, 0.09, 210, 0.26); break;
        case 'revolver': this.gun(0.75 * v, 1900, 0.18, 130, 0.5); break;
        case 'punch': this.noise(0.07, 0.5 * v, 520); this.tone(150, 60, 0.09, 'sine', 0.3 * v); break;
        case 'slash': this.noise(0.1, 0.4 * v, 4200, 'bandpass'); this.noise(0.05, 0.2 * v, 6000, 'highpass'); break;
        case 'throw': this.tone(300, 620, 0.12, 'sine', 0.1 * v); break;
        case 'rocket': this.noise(0.5, 0.5 * v, 800, 'lowpass', 0.4); this.noise(0.4, 0.25 * v, 3000, 'bandpass'); this.tone(140, 60, 0.35, 'sine', 0.2 * v); break;
        case 'thump': this.tone(230, 90, 0.12, 'sine', 0.3 * v); this.noise(0.08, 0.3 * v, 800); break;
        case 'glass': this.noise(0.2, 0.6 * v, 5200, 'highpass'); this.tone(3100, 1500, 0.1, 'triangle', 0.1 * v); this.tone(4300, 2400, 0.16, 'sine', 0.07 * v, 0.03); this.tone(2300, 1900, 0.22, 'sine', 0.05 * v, 0.08); break;
        case 'boom': this.noise(0.04, 0.8 * v, 2500, 'highpass'); this.noise(0.9, 1.0 * v, 420, 'lowpass', 0.7); this.noise(0.35, 0.5 * v, 1600, 'lowpass', 0.4); this.tone(72, 28, 0.7, 'sine', 0.45 * v); break;
        case 'buy': this.tone(660, 660, 0.08, 'triangle', 0.2 * v); this.tone(990, 990, 0.14, 'triangle', 0.2 * v, 0.08); break;
        case 'hit': this.tone(880, 660, 0.05, 'square', 0.12 * v); break;
        case 'head': this.tone(1320, 990, 0.08, 'square', 0.15 * v); break;
        case 'kill': this.tone(660, 660, 0.07, 'square', 0.14 * v); this.tone(990, 990, 0.12, 'square', 0.14 * v, 0.07); break;
        case 'hurt': this.noise(0.1, 0.45 * v, 650); this.tone(130, 70, 0.1, 'sine', 0.18 * v); break;
        case 'reload': this.noise(0.03, 0.35 * v, 2400, 'bandpass'); this.noise(0.04, 0.35 * v, 1500, 'bandpass', 0, 0.14); break;
        case 'magout': this.noise(0.03, 0.35 * v, 2600, 'bandpass'); this.noise(0.05, 0.25 * v, 900, 'lowpass', 0, 0.03); break;
        case 'magin': this.noise(0.03, 0.4 * v, 1800, 'bandpass'); this.tone(190, 120, 0.04, 'sine', 0.12 * v); this.noise(0.025, 0.3 * v, 3200, 'bandpass', 0, 0.05); break;
        case 'rack': this.noise(0.04, 0.4 * v, 2800, 'bandpass'); this.noise(0.05, 0.4 * v, 1700, 'bandpass', 0, 0.09); break;
        case 'shell': this.noise(0.03, 0.35 * v, 2200, 'bandpass'); this.tone(240, 180, 0.03, 'sine', 0.08 * v); break;
        case 'slide': this.noise(0.28, 0.3 * v, 2000); this.tone(300, 120, 0.2, 'triangle', 0.08 * v); break;
        case 'fahh': this.noise(0.09, 0.5 * v, 4500, 'highpass'); this.shout(0.55 * v); break;
        case 'emote': [523, 659, 784].forEach((f, i) => this.tone(f, f, 0.09, 'square', 0.13 * v, i * 0.08)); break;
        case 'laser': this.tone(1500, 620, 0.06, 'square', 0.07 * v); break;
        case 'bolt': this.tone(330, 110, 0.09, 'triangle', 0.22 * v); this.tone(900, 500, 0.03, 'square', 0.05 * v); break;
        case 'flame': this.noise(0.16, 0.3 * v, 1000); this.noise(0.12, 0.1 * v, 3500, 'bandpass'); break;
        case 'rail': this.tone(1900, 160, 0.28, 'square', 0.13 * v); this.noise(0.22, 0.5 * v, 2600); this.tone(90, 40, 0.3, 'sawtooth', 0.2 * v); break;
        case 'saw': this.tone(110, 82, 0.08, 'sawtooth', 0.14 * v); this.noise(0.07, 0.22 * v, 1800, 'bandpass'); break;
        case 'glass': this.noise(0.16, 0.5 * v, 5200, 'highpass'); this.tone(2300, 900, 0.12, 'triangle', 0.1 * v); break;
        case 'fizz': this.noise(0.6, 0.35 * v, 3600); this.tone(240, 120, 0.3, 'triangle', 0.08 * v); break;
        case 'freeze': this.tone(1500, 380, 0.3, 'triangle', 0.2 * v); this.noise(0.3, 0.4 * v, 5200, 'highpass'); break;
        case 'flash': this.tone(2600, 2400, 0.5, 'triangle', 0.16 * v); this.noise(0.2, 0.7 * v, 2800); break;
        case 'empty': this.noise(0.015, 0.3 * v, 3600, 'bandpass'); break;
        case 'win': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.18, 'triangle', 0.22 * v, i * 0.12)); break;
        case 'lose': [440, 370, 311, 247].forEach((f, i) => this.tone(f, f, 0.2, 'triangle', 0.2 * v, i * 0.14)); break;
        case 'tp': this.tone(300, 1500, 0.22, 'sine', 0.2 * v); this.noise(0.2, 0.12 * v, 5000, 'highpass'); break;
        case 'spawn': this.tone(220, 660, 0.2, 'sine', 0.13 * v); break;
        case 'beep': this.tone(660, 660, 0.09, 'square', 0.12 * v); break;
        case 'go': this.tone(990, 990, 0.25, 'square', 0.14 * v); break;
        case 'ui': this.tone(700, 900, 0.04, 'triangle', 0.1 * v); break;
        case 'streak': [784, 988, 1319].forEach((f, i) => this.tone(f, f, 0.09, 'square', 0.13 * v, i * 0.06)); break;
        case 'horn': this.tone(147, 147, 0.55, 'sawtooth', 0.2 * v); this.tone(220, 220, 0.55, 'sawtooth', 0.14 * v, 0.03); this.tone(147, 110, 0.3, 'sawtooth', 0.16 * v, 0.55); break;
        case 'level': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f, 0.14, 'triangle', 0.2 * v, i * 0.09)); break;
        case 'step': this.noise(0.05, 0.16 * v, 420); this.noise(0.02, 0.05 * v, 2200, 'bandpass'); break;
        case 'chat': this.tone(880, 1175, 0.05, 'triangle', 0.1 * v); break;
        case 'land': this.noise(0.1, 0.4 * v, 380); this.tone(110, 55, 0.09, 'sine', 0.22 * v); break;
      }
    }
  };
})();
