// Trigger Rivals - online rooms: friends connect straight to each other and play in the same match
// One player makes a room and gets a 5-letter code; friends type the code to join. There is no game server:
// a free public service (the PeerJS broker) only introduces the browsers to each other, then they talk directly.
// The player who made the room is the host: their game runs the bots, the rounds and the score. Every player's
// own game moves their own character and decides what their own shots hit, then tells the others.
(function () {
  'use strict';
  const TR = window.TR, M = Math;
  const VERSION = 4;                               // players on different versions cannot share a room
  const SIG = 'wss://0.peerjs.com/peerjs?key=peerjs&version=1.5.4', PRE = 'trv1-';
  // how two browsers find a path to each other (the same public helpers the PeerJS library uses)
  const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }] };
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ';          // room codes: no I or O, they look like 1 and 0
  const MAX_PLAYERS = 10, MAX_SPEC = 4, DELAY = 0.1;             // other players are drawn a tenth of a second behind, so they move smoothly
  const rid = () => M.random().toString(36).slice(2, 12);
  const now = () => performance.now() / 1000;
  const r2 = (v) => M.round(v * 100) / 100, r3 = (v) => M.round(v * 1000) / 1000;
  const num = (v, lo, hi) => (typeof v === 'number' && isFinite(v) ? (v < lo ? lo : v > hi ? hi : v) : 0);
  const EMOTE_IDS = Object.keys(TR.EMOTES);
  const BAD = /\b(?:f+u+c+k+\w*|s+h+i+t+\w*|b+i+t+c+h+\w*|a+s+s+h+o+l+e+\w*|d+i+c+k+\w*|c+u+n+t+\w*|p+u+s+s+y+|n+i+g+g+\w*|f+a+g+\w*|r+e+t+a+r+d+\w*|s+l+u+t+\w*|w+h+o+r+e+\w*|b+a+s+t+a+r+d+\w*|p+o+r+n+\w*|s+e+x+\w*|r+a+p+e+\w*|k+y+s+)\b/gi;

  // ---------- test link ----------
  // Only on this computer's test server with ?fakenet in the address: game windows in the same browser talk through
  // the browser itself instead of the internet, so the syncing can be tested where direct connections are blocked.
  const FAKE = location.hostname === 'localhost' && /[?&]fakenet\b/.test(location.search) && !!window.BroadcastChannel;
  const LOST = FAKE ? 900 : 15;   // seconds of silence before a connection counts as lost (the test set-up pauses windows that are not in front)
  function fakeSignal(id, on) {
    const bc = new BroadcastChannel('trv-sig');
    let shut = false;
    bc.onmessage = (e) => { if (!shut && e.data.dst === id) on.msg(e.data); };
    setTimeout(() => { if (!shut) on.open(); }, 50);
    return { send(type, dst, payload) { if (!shut) bc.postMessage({ type, dst, src: id, payload }); }, close() { shut = true; bc.close(); } };
  }
  function fakeLink(sig, other, cid, offer, on) {
    const bc = new BroadcastChannel('trv-link-' + cid), side = offer === true ? 'c' : 'h';
    const L = { pc: null, r: null, u: null, up: false, dead: false, other, t0: now() };
    bc.onmessage = (e) => {
      const d = e.data;
      if (L.dead || d.from === side) return;
      if (d.hi) { if (!L.up) { L.up = true; bc.postMessage({ from: side, hi: 1 }); on.open(L); } }
      else if (d.bye) L.close(true);
      else on.data(L, JSON.parse(d.m));
    };
    L.close = (tell) => { if (L.dead) return; L.dead = true; try { bc.postMessage({ from: side, bye: 1 }); bc.close(); } catch (x) { /* already closed */ } if (tell) on.close(L); };
    L.send = L.fast = (m) => { if (L.up && !L.dead) bc.postMessage({ from: side, m: JSON.stringify(m) }); };
    L.signal = () => {};
    if (side === 'c') sig.send('OFFER', other, { sdp: { fake: 1 }, connectionId: cid }); else bc.postMessage({ from: side, hi: 1 });
    return L;
  }

  // ---------- the introduction service ----------
  function signal(id, on) {
    if (FAKE) return fakeSignal(id, on);
    const token = rid() + rid();
    let ws = null, opened = false, shut = false, tries = 0;
    const fail = (why) => { if (!shut) { shut = true; clearInterval(beat); on.fail(why); } };
    const open = () => {
      try { ws = new WebSocket(SIG + '&id=' + encodeURIComponent(id) + '&token=' + token); } catch (x) { fail('offline'); return; }
      ws.onmessage = (e) => {
        if (shut) return;
        let m; try { m = JSON.parse(e.data); } catch (x) { return; }
        if (m.type === 'OPEN') { tries = 0; if (!opened) { opened = true; on.open(); } }
        else if (m.type === 'ID-TAKEN') fail('taken');
        else if (m.type === 'INVALID-KEY' || m.type === 'ERROR') { if (!opened) fail('offline'); }
        else if (m.src) on.msg(m);
      };
      ws.onerror = () => {};
      ws.onclose = () => {
        if (shut) return;
        if (!opened) { fail('offline'); return; }
        // the service dropped the line: a host dials in again so new friends can still join
        if (on.keep()) setTimeout(() => { if (!shut) open(); }, M.min(10000, 1500 * ++tries));
      };
    };
    const beat = setInterval(() => { if (ws && ws.readyState === 1) ws.send('{"type":"HEARTBEAT"}'); }, 5000);
    open();
    return {
      send(type, dst, payload) { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type, dst, payload })); },
      close() { shut = true; clearInterval(beat); try { ws.close(); } catch (x) { /* already closed */ } }
    };
  }

  // ---------- one direct line between two browsers ----------
  // Two channels: r is reliable and in order (shots, knockouts, chat); u is fast and may drop (positions).
  function link(sig, other, cid, offer, on) {
    if (FAKE) return fakeLink(sig, other, cid, offer, on);
    const pc = new RTCPeerConnection(ICE), L = { pc, r: null, u: null, up: false, dead: false, other, t0: now() }, pend = [];
    let remote = false;
    Voice.listen(L, pc);
    const check = () => { if (!L.up && !L.dead && L.r && L.u && L.r.readyState === 'open' && L.u.readyState === 'open') { L.up = true; on.open(L); } };
    const wire = (ch) => {
      if (ch.label === 'u') L.u = ch; else L.r = ch;
      ch.onopen = check;
      ch.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (!L.dead && Array.isArray(m)) on.data(L, m); };
      ch.onclose = () => L.close(true);
      check();
    };
    const flush = () => { remote = true; for (const c of pend) pc.addIceCandidate(c).catch(() => {}); pend.length = 0; };
    const desc = () => ({ type: pc.localDescription.type, sdp: pc.localDescription.sdp });
    L.close = (tell) => { if (L.dead) return; L.dead = true; Voice.detach(L); try { pc.close(); } catch (x) { /* already closed */ } if (tell) on.close(L); };
    L.send = (m) => { if (L.up && !L.dead && L.r.readyState === 'open') { try { L.r.send(JSON.stringify(m)); } catch (x) { /* line is going down */ } } };
    L.fast = (m) => { if (L.up && !L.dead && L.u.readyState === 'open' && L.u.bufferedAmount < 60000) { try { L.u.send(JSON.stringify(m)); } catch (x) { /* line is going down */ } } };
    L.signal = (m) => {
      const p = m.payload || {};
      if (m.type === 'ANSWER' && p.sdp) pc.setRemoteDescription(p.sdp).then(flush).catch(() => L.close(true));
      else if (m.type === 'CANDIDATE' && p.candidate) { if (remote) pc.addIceCandidate(p.candidate).catch(() => {}); else pend.push(p.candidate); }
    };
    pc.onicecandidate = (e) => { if (e.candidate) sig.send('CANDIDATE', other, { candidate: e.candidate.toJSON(), type: 'data', connectionId: cid }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') L.close(true); };
    if (offer === true) {
      wire(pc.createDataChannel('r')); wire(pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 }));
      Voice.send(L, pc, true);
      pc.createOffer().then((o) => pc.setLocalDescription(o))
        .then(() => sig.send('OFFER', other, { sdp: desc(), type: 'data', connectionId: cid, label: cid, reliable: true, serialization: 'json', browser: 'chrome' }))
        .catch(() => L.close(true));
    } else {
      pc.ondatachannel = (e) => wire(e.channel);
      pc.setRemoteDescription(offer).then(() => { flush(); Voice.send(L, pc, false); return pc.createAnswer(); }).then((a) => pc.setLocalDescription(a))
        .then(() => sig.send('ANSWER', other, { sdp: desc(), type: 'data', connectionId: cid, browser: 'chrome' }))
        .catch(() => L.close(true));
    }
    return L;
  }

  // ---------- voice chat ----------
  // Everyone in a room can talk to each other. Your microphone stays off until you switch it on. The sound travels
  // over the same direct lines as the game: a friend's voice goes to the player who made the room, and that player's
  // game mixes the voices for each friend (everybody else's, never their own voice back).
  const FAKEMIC = location.hostname === 'localhost' && /[?&]fakemic\b/.test(location.search);   // test only: a tone, not a real microphone
  const Voice = {
    ctx: null, gate: null, meter: null, buf: null, up: null, src: null, stream: null, osc: null,
    mic: false, hear: true, busy: false, talk: false, talkT: -9, stepT: 0, talking: {},
    get ok() { return !!this.ctx; },
    open(host) {
      this.close();
      const AC = window.AudioContext || window.webkitAudioContext;
      if (FAKE || !AC || !window.RTCPeerConnection) return;
      try {
        this.ctx = new AC();
        this.gate = this.ctx.createGain();   // your microphone comes in here once it is on
        this.meter = this.ctx.createAnalyser(); this.meter.fftSize = 512; this.buf = new Uint8Array(512);
        this.gate.connect(this.meter);
        if (!host) { this.up = this.ctx.createMediaStreamDestination(); this.gate.connect(this.up); }
      } catch (x) { this.ctx = null; }
    },
    close() {
      this.micOff();
      for (const id in this.talking) delete this.talking[id];
      if (this.ctx) { try { this.ctx.close(); } catch (x) { /* already closed */ } }
      this.ctx = this.gate = this.meter = this.up = null; this.busy = false;
    },
    // A new line to another player: play whatever sound arrives on it.
    listen(L, pc) {
      if (!this.ctx) return;
      pc.ontrack = (e) => {
        if (L.dead || L.vEl || !this.ctx) return;
        const stream = e.streams && e.streams[0] ? e.streams[0] : new MediaStream([e.track]);
        const el = L.vEl = new Audio(); el.volume = Voice.vol;
        el.autoplay = true; el.srcObject = stream; el.muted = !this.hear;
        const p = el.play(); if (p && p.catch) p.catch(() => {});
        if (!Net.isHost) return;
        // the host passes this friend's voice on to the other friends
        try { L.vSrc = this.ctx.createMediaStreamSource(stream); for (const q of Net.peers) if (q.link && q.link !== L && q.link.vMix) L.vSrc.connect(q.link.vMix); } catch (x) { /* no passing on */ }
      };
    },
    // ...and put our own sound on it. (A friend sends their microphone; the host sends the mix made for that friend.)
    send(L, pc, client) {
      if (!this.ctx) return;
      try {
        if (client) { pc.addTrack(this.up.stream.getAudioTracks()[0], this.up.stream); return; }
        L.vMix = this.ctx.createMediaStreamDestination();
        this.gate.connect(L.vMix);
        for (const q of Net.peers) if (q.link && q.link !== L && q.link.vSrc) q.link.vSrc.connect(L.vMix);
        pc.addTrack(L.vMix.stream.getAudioTracks()[0], L.vMix.stream);
      } catch (x) { /* no voice on this line; the game itself still works */ }
    },
    detach(L) {
      if (L.vEl) { try { L.vEl.pause(); L.vEl.srcObject = null; } catch (x) { /* gone */ } L.vEl = null; }
      if (L.vSrc) { try { L.vSrc.disconnect(); } catch (x) { /* gone */ } L.vSrc = null; }
      if (L.vMix) {
        try { this.gate.disconnect(L.vMix); } catch (x) { /* gone */ }
        for (const q of Net.peers) if (q.link && q.link.vSrc) { try { q.link.vSrc.disconnect(L.vMix); } catch (x) { /* was not connected */ } }
        L.vMix = null;
      }
    },
    lines() { return Net.isHost ? Net.peers.map((p) => p.link) : Net.host ? [Net.host] : []; },
    // Browsers only let sound start after a click or key press: any of those wakes the voice sound up if it was held back.
    wake() {
      if (!this.ctx) return;
      if (this.ctx.state === 'suspended') this.ctx.resume();
      for (const L of this.lines()) if (L.vEl && L.vEl.paused) { const p = L.vEl.play(); if (p && p.catch) p.catch(() => {}); }
    },
    setMic(on) {
      if (!this.ctx || this.busy) return;
      if (!on) { this.micOff(); Net.ui.voice('Your microphone is off.'); return; }
      if (this.ctx.state === 'suspended') this.ctx.resume();
      const ctx = this.ctx;
      const use = (node, stream) => { this.src = node; this.stream = stream; node.connect(this.gate); this.mic = true; this.busy = false; Net.ui.voice('Your microphone is on: everyone in this room can hear you.'); };
      if (FAKEMIC) { const o = this.osc = ctx.createOscillator(), g = ctx.createGain(); g.gain.value = 0.2; o.frequency.value = 330; o.connect(g); o.start(); use(g, null); return; }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { Net.ui.voice('This browser cannot use the microphone here.'); return; }
      this.busy = true;
      navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then((stream) => {
        if (this.ctx !== ctx) { stream.getTracks().forEach((t) => t.stop()); return; }   // left the room while the browser was still asking
        use(ctx.createMediaStreamSource(stream), stream);
      }, () => { this.busy = false; Net.ui.voice('The microphone is blocked. Allow it in your browser to talk.'); });
    },
    // Off means off: the microphone itself is let go, so the browser's "recording" light goes out.
    micOff() {
      if (this.src) { try { this.src.disconnect(); } catch (x) { /* gone */ } }
      if (this.osc) { try { this.osc.stop(); } catch (x) { /* gone */ } this.osc = null; }
      if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
      this.src = this.stream = null; this.mic = false;
      if (this.talk) { this.talk = false; Net.sayTalking(false); }
    },
    vol: 1,
    setVol(v) { this.vol = v; for (const L of this.lines()) if (L.vEl) L.vEl.volume = v; },
    setHear(on) {
      this.hear = !!on;
      for (const L of this.lines()) if (L.vEl) L.vEl.muted = !this.hear || !!L.vOff;
      Net.ui.voice(this.hear ? 'You can hear the other players again.' : 'The other players are muted for you.');
    },
    // Ten times a second: is there sound in your microphone? The others get a little "talking" sign next to your name.
    step(t) {
      if (!this.mic || t - this.stepT < 0.1) return;
      this.stepT = t;
      this.meter.getByteTimeDomainData(this.buf);
      let s = 0;
      for (let i = 0; i < this.buf.length; i++) { const v = (this.buf[i] - 128) / 128; s += v * v; }
      if (M.sqrt(s / this.buf.length) > 0.02) this.talkT = t;
      const talk = t - this.talkT < 0.5;
      if (talk !== this.talk) { this.talk = talk; Net.sayTalking(talk); }
    }
  };

  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => Voice.wake(), true);

  // ---------- the room ----------
  let sig = null, replay = false, applying = false, nextPid = 2, nadeN = 1, ticker = null, joinT = 0, joined = false;
  let evq = [], stateT = 0, statT = 0, pingT = 0, lastHost = 0;
  const FAIL = { offline: 'Cannot reach the online service. Check your internet connection and try again.', taken: 'Could not make a room. Try again.' };

  function bg() { if (document.hidden && Net.on) { if (Net.live && Net.ui.catchUp) Net.ui.catchUp(); Net.tick(); } }
  // A hidden browser tab stops drawing, which would freeze the game for everyone. This keeps it ticking.
  function startTicker() {
    if (ticker) return;
    try {
      const w = new Worker(URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},33)'], { type: 'text/javascript' })));
      w.onmessage = bg; ticker = { stop: () => w.terminate() };
    } catch (x) { const t = setInterval(bg, 250); ticker = { stop: () => clearInterval(t) }; }
  }
  const vw = (w) => (typeof w === 'string' && (TR.WEAPONS[w] || (TR.VEH_WEP && TR.VEH_WEP[w])) ? w : undefined);   // a weapon name we know (vehicle guns too)
  function stateOf(c) {
    return [c.id, r2(c.x), r2(c.y), r2(c.z), r3(c.yaw), r3(c.pitch), c.cur, M.round(c.hp * 10) / 10, (c.ads ? 1 : 0) | (c.reflectT > 0 ? 2 : 0), c.emote ? EMOTE_IDS.indexOf(c.emote.id) + 1 : 0];
  }
  function applyState(c, s) {
    if (!c || !c.puppet || !Array.isArray(s)) return;
    for (let i = 1; i <= 5; i++) if (typeof s[i] !== 'number' || !isFinite(s[i])) return;
    const W = TR.World, b = c.nb || (c.nb = []);
    b.push({ t: now(), x: num(s[1], -W.hx, W.hx), y: num(s[2], 0, 140), z: num(s[3], -W.hz, W.hz), yaw: s[4], pitch: num(s[5], -1.5, 1.5) });
    if (b.length > 4) b.shift();
    if (c.weapons[s[6]]) c.cur = s[6];
    if (c.alive && typeof s[7] === 'number' && s[7] > 0) c.hp = M.min(s[7], c.maxHp);
    c.ads = !!(s[8] & 1); c.reflectT = s[8] & 2 ? 1 : 0;
    const em = s[9] ? EMOTE_IDS[s[9] - 1] : null;
    if (!em) c.emote = null; else if (!c.emote || c.emote.id !== em) c.emote = { id: em, t: 0 };
  }
  const NADE_NUM = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'dmg', 'radius', 'fuse', 'life', 'burn', 'armT', 'turn', 'vid', 'hid', 'msl'], NADE_STR = ['util', 'wid', 'kind'];
  function nadeFrom(o, owner, nid) {
    const n = { owner, nid, remote: true };
    for (const k of NADE_NUM) if (typeof o[k] === 'number' && isFinite(o[k])) n[k] = o[k];
    for (const k of NADE_STR) if (typeof o[k] === 'string' && o[k].length < 20) n[k] = o[k];
    if (Array.isArray(o.col) && o.col.length === 3) n.col = o.col.map((v) => num(v, 0, 2));
    if (o.touch) n.touch = true;
    if (o.small) n.small = true;
    if (n.x === undefined || n.z === undefined || n.y === undefined) return null;
    n.vx = n.vx || 0; n.vy = n.vy || 0; n.vz = n.vz || 0; n.dmg = num(n.dmg || 0, 0, 400); n.radius = num(n.radius || 0, 0, 12);
    if (n.kind) n.life = n.life || 4; else n.fuse = n.fuse === undefined ? 1.7 : n.fuse;
    if (n.wid && !vw(n.wid)) n.wid = 'grenade';
    // fired from a vehicle: which one (so it does not blow up on its own launcher) and who a missile follows
    if (n.vid !== undefined) n.veh = TR.Veh.list[n.vid] || null;
    if (n.hid !== undefined) { const h = TR.G.chars[n.hid]; n.home = h && h.alive ? h : null; }
    n.turn = num(n.turn || 0, 0, 5);
    return n;
  }

  const Net = TR.Net = {
    on: false,        // in a room
    live: false,      // in an online match right now
    isHost: false, pid: 0, code: '', seq: 0, state: 'off', room: null, peers: [], host: null, locked: false,
    ui: {},           // the game's side: screens, rounds and so on (set by game.js)
    voice: Voice,

    clean(text, max) {
      return String(text == null ? '' : text).replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 80).replace(BAD, (w) => '*'.repeat(w.length));
    },
    bare(text) { return String(text == null ? '' : text).replace(/^\[[A-Z0-9]{2,4}\] /, ''); },
    // what the room list says about a player's clan: the tag in front, the star, and a short clan id
    clanOf(pl, name, lo) { const C = TR.Clan; pl.name = (C ? C.prefix(lo) : '') + name; if (C && C.star(lo)) pl.cs = 1; else delete pl.cs; const k = C ? C.key(lo) : ''; if (k) pl.ck = k; else delete pl.ck; return pl; },
    name(text, pid) {
      // a clan tag in front, like [TRV], is taken off here: it is put back from the player's checked clan card (see clan.js)
      return this.nick(this.bare(text)) || 'Player ' + (pid || 1);
    },
    // the name you chose for yourself, tidied up; empty when there is none (or it was not a friendly word)
    nick(text) {
      const n = this.clean(text, 12).replace(/[^\w \-]/g, '').trim();
      return n && n.indexOf('*') < 0 ? n : '';
    },

    // ---- making, joining and leaving a room ----
    create(name, set) {
      this.leave();
      this.state = 'opening'; this.isHost = true; this.pid = 1; nextPid = 2;
      Voice.open(true);
      const tryCode = (n) => {
        let code = '';
        for (let i = 0; i < 5; i++) code += ABC[(M.random() * ABC.length) | 0];
        sig = signal(PRE + code, {
          open: () => {
            this.on = true; this.state = 'room'; this.code = code; startTicker();
            this.room = Object.assign({ code, playing: false, players: [this.clanOf({ pid: 1, name: '', team: 0, lv: TR.Prog.level() }, this.name(name, 1), this.ui.myLoadout ? this.ui.myLoadout() : null)] }, set);
            this.ui.room();
          },
          fail: (why) => { if (this.state !== 'opening') return; if (why === 'taken' && n < 5) tryCode(n + 1); else { this.reset(); this.ui.status(FAIL[why] || FAIL.offline, true); } },
          msg: (m) => this.introduce(m),
          keep: () => this.on && this.isHost
        });
      };
      tryCode(0);
    },
    // Are you only watching in this room?
    isSpec() { const r = this.room, me = r && Array.isArray(r.players) ? r.players.find((p) => p && p.pid === this.pid) : null; return !!(me && me.spec); },
    join(code, name, lo, spec) {
      this.leave();
      this.state = 'opening'; this.isHost = false; joined = false;
      Voice.open(false);
      const fail = (text) => { if (joined || this.state !== 'opening') return; this.reset(); this.ui.status(text, true); };
      sig = signal(PRE + 'p-' + rid(), {
        open: () => {
          this.host = link(sig, PRE + code, 'dc_' + rid(), true, {
            open: (L) => { lastHost = now(); L.send([['hello', VERSION, name, lo, TR.Prog.level(), spec ? 1 : 0]]); },
            data: (L, m) => { if (this.host === L) this.fromHost(m); },
            close: (L) => { if (this.host !== L) return; if (joined) this.lost('The connection to the room was lost.'); else fail('Could not connect to that room. Check the code and try again.'); }
          });
        },
        fail: () => fail(FAIL.offline),
        msg: (m) => { if (m.type === 'EXPIRE') fail('There is no room with that code. Check the code and try again.'); else if (this.host) this.host.signal(m); },
        keep: () => false
      });
      joinT = setTimeout(() => fail('Could not connect to that room. Check the code and try again.'), 16000);
    },
    leave() {
      this.reports = null; if (TR.Pol) TR.Pol.Mod.clear();
      if (this.state === 'off') return;
      if (this.isHost) for (const p of this.peers) { const L = p.link; L.send([['bye']]); setTimeout(() => L.close(false), 400); }
      else if (this.host) { const L = this.host; L.send([['bye']]); setTimeout(() => L.close(false), 400); }
      this.reset();
    },
    reset() {
      clearTimeout(joinT); this.locked = false;
      if (sig) sig.close();
      if (ticker) { ticker.stop(); ticker = null; }
      sig = null; evq = []; joined = false;
      if (!this.isHost && this.host && !this.host.up) this.host.close(false);
      this.on = this.live = this.isHost = false; this.state = 'off'; this.peers = []; this.host = null; this.room = null; this.code = ''; this.pid = 0;
      Voice.close();
      if (this.ui.voice) this.ui.voice();
    },
    lost(text) { if (this.state === 'off') return; this.reset(); this.ui.closed(text); },

    // ---- host: friends arriving and leaving ----
    introduce(m) {
      const p = this.peers.find((q) => q.link.other === m.src);
      if (m.type === 'OFFER' && m.payload && m.payload.sdp && !p) {
        if (this.peers.length >= MAX_PLAYERS - 1 + MAX_SPEC) return;
        const peer = { pid: 0, name: '', lo: null, cid: -1, playing: false, q: [], last: now(), link: null };
        peer.link = link(sig, m.src, String(m.payload.connectionId || ''), m.payload.sdp, { open: () => { peer.last = now(); }, data: (L, msg) => { if (this.peers.includes(peer)) this.fromPeer(peer, msg); }, close: () => this.drop(peer) });
        this.peers.push(peer);
      } else if (p) p.link.signal(m);
    },
    drop(peer) {
      const i = this.peers.indexOf(peer);
      if (i < 0) return;
      this.peers.splice(i, 1); peer.link.close(false);
      if (!peer.pid) return;
      if (Voice.talking[peer.pid]) { for (const q of this.peers) if (q.pid) q.link.send([['vt', peer.pid, 0]]); this.talkSet(peer.pid, false); }
      this.room.players = this.room.players.filter((q) => q.pid !== peer.pid);
      if (this.live && peer.playing) { const c = TR.G.chars[peer.cid]; if (c) { this.ui.gone(c); this.ev(['gone', c.id]); } }
      this.ui.note(peer.name + ' left the room');
      for (const q of this.peers) if (q.pid) q.link.send([['note', peer.name + ' left the room']]);
      this.changed();
    },
    // (the owner's admin panel) Take a player out of a room you made.
    kick(pid) {
      const peer = this.isHost && this.peers.find((q) => q.pid === pid);
      if (!peer) return false;
      peer.link.send([['kick']]);
      setTimeout(() => this.drop(peer), 300);
      return true;
    },
    // MUTE: one player no longer hears another. The player who made the room mixes the voices, so that game does it.
    voiceMute(pid, on) { if (this.isHost) this.muteFor(1, pid, on); else if (this.host) this.host.send([['vm', pid, on ? 1 : 0]]); },
    muteFor(who, pid, on) {
      if (!this.isHost || !Voice.ctx || who === pid) return;
      const link = (id) => { const q = this.peers.find((x) => x.pid === id); return q ? q.link : null; };
      try {
        if (who === 1) { const L = link(pid); if (L) { L.vOff = !!on; if (L.vEl) L.vEl.muted = !Voice.hear || L.vOff; } return; }
        const L = link(who); if (!L || !L.vMix) return;
        if (pid === 1) { if (on) Voice.gate.disconnect(L.vMix); else Voice.gate.connect(L.vMix); }
        else { const s2 = link(pid); if (s2 && s2.vSrc) { if (on) s2.vSrc.disconnect(L.vMix); else s2.vSrc.connect(L.vMix); } }
      } catch (x) { /* was not connected */ }
    },
    // REPORT: tell the player who made the room. When half of the other players (two at least) report the same player,
    // or the room's maker does, that player is taken out of the room.
    report(pid) { if (this.isHost) this.reported(1, pid); else if (this.host) this.host.send([['rep', pid]]); },
    reported(by, pid) {
      const r = this.room, pl = r && r.players.find((p) => p.pid === pid), who = r && r.players.find((p) => p.pid === by);
      if (!this.isHost || !pl || !who || by === pid || pid === 1) return;
      const R = this.reports = this.reports || {}, set = R[pid] = R[pid] || {};
      if (set[by]) return;
      set[by] = 1;
      const n = Object.keys(set).length, need = M.max(2, M.ceil((r.players.filter((p) => !p.spec).length - 1) / 2));
      if (by === 1 || n >= need) {
        const text = pl.name + ' was removed from the room after being reported';
        delete R[pid];
        if (this.kick(pid)) { for (const q of this.peers) if (q.pid && q.pid !== pid) q.link.send([['note', text]]); this.ui.note(text); }
      } else this.ui.note(who.name + ' reported ' + pl.name + ' (' + n + ' of ' + need + ' needed to remove them). REPORT them yourself to remove them now.');
    },
    // BALANCE TEAMS: the strongest players are dealt out in turn, so strong and new players end up mixed.
    balance() {
      const r = this.room;
      if (!this.isHost || !r || r.playing) return false;
      const list = r.players.filter((p) => !p.spec).sort((a, b) => (b.lv | 0) - (a.lv | 0) || a.pid - b.pid), n = [0, 0], sum = [0, 0];
      for (const p of list) { let t = sum[0] <= sum[1] ? 0 : 1; if (n[t] >= r.cap[t]) t = 1 - t; p.team = t; n[t]++; sum[t] += (p.lv | 0) || 1; }
      this.changed();
      return true;
    },
    // Tell everyone in the room how it looks now (who is in, teams, mode, map).
    changed() {
      if (!this.isHost || !this.room) return;
      for (const p of this.peers) if (p.pid) p.link.send([['room', this.room]]);
      this.ui.room();
    },
    teamSize(t) { return this.room.players.filter((p) => p.team === t).length; },
    // Move a player to the other team if there is a free place there.
    swap(pid) {
      const r = this.room, pl = r.players.find((p) => p.pid === pid);
      if (!pl || r.playing) return;
      if (pl.spec) {
        // someone who was watching takes a free place on a team
        const a = this.teamSize(0), b = this.teamSize(1), t = a < r.cap[0] && (a <= b || b >= r.cap[1]) ? 0 : b < r.cap[1] ? 1 : -1, q = this.peers.find((x) => x.pid === pid);
        if (t >= 0) { pl.team = t; delete pl.spec; if (q) q.spec = false; this.changed(); }
        return;
      }
      if (this.teamSize(1 - pl.team) < r.cap[1 - pl.team]) { pl.team = 1 - pl.team; this.changed(); }
    },
    // After the mode changes: nobody may sit on a team that is now too small.
    fit() {
      const r = this.room;
      for (let t = 0; t < 2; t++) while (this.teamSize(t) > r.cap[t]) { const pl = r.players.filter((p) => p.team === t).pop(); pl.team = 1 - t; }
    },
    askSwap() { if (this.isHost) this.swap(1); else if (this.host) this.host.send([['team']]); },
    setLoadout(lo) { if (this.on && !this.isHost && this.host) this.host.send([['lo', this.live && TR.G.player ? TR.G.player.id : -1, lo]]); else if (this.live && this.isHost) this.ev(['lo', TR.G.player.id, lo]); },
    loadoutOf(pid) { const p = this.peers.find((q) => q.pid === pid); return p ? p.lo : null; },
    // The little "talking" sign: tell the room when sound starts or stops in your microphone.
    sayTalking(on) {
      if (!this.on) return;
      this.talkSet(this.pid, on);
      if (this.isHost) { for (const p of this.peers) if (p.pid) p.link.send([['vt', 1, on ? 1 : 0]]); }
      else if (this.host) this.host.send([['vt', on ? 1 : 0]]);
    },
    talkSet(pid, on) { if (on) Voice.talking[pid] = 1; else delete Voice.talking[pid]; this.ui.voice(); },
    roomSay(text) {
      text = this.clean(text);
      if (!text || !this.on) return;
      const me = this.room.players.find((p) => p.pid === this.pid), name = me ? me.name : 'You';
      this.ui.roomSay(name, text, true);
      if (this.isHost) for (const p of this.peers) { if (p.pid) p.link.send([['rsay', name, text]]); }
      else this.host.send([['rsay', text]]);
    },

    // ---- starting and ending a match ----
    begin(cfg) {
      if (!this.isHost || this.live) return;
      for (const p of this.peers) {
        const e = cfg.chars.find((c) => c.pid === p.pid && p.pid);
        p.cid = e ? e.id : -1; p.playing = !!e || !!(p.spec && p.pid); p.q = [];   // (watchers get the match too)
        if (p.playing) p.link.send([['start', cfg]]);
      }
      this.room.playing = true; this.changed();
      this.live = true; this.seq = 0; evq = []; this.cfg = cfg;
      this.ui.start(cfg);
    },
    matchEnd() {
      this.live = false; evq = []; this.cfg = null;
      if (this.isHost && this.room) { for (const p of this.peers) { p.playing = false; p.cid = -1; p.q = []; } this.room.playing = false; this.changed(); }
    },
    roundStart() {
      for (const c of TR.G.chars) { c.nb = null; c.raw = null; }
      if (this.isHost) { this.seq++; this.ev(['round', TR.G.round, TR.G.wins, this.seq]); }
    },

    // ---- sending ----
    // To everyone else in the match. (A friend's message goes to the host, who passes it on.)
    ev(m) { if (!this.live) return; if (this.isHost) { for (const p of this.peers) if (p.playing) p.q.push(m); } else evq.push(m); },
    // Only to the computer that plays character c.
    evTo(c, m) {
      if (!this.live) return;
      if (!this.isHost) { evq.push(m); return; }
      const p = this.peers.find((q) => q.playing && q.cid === c.id);
      if (p) p.q.push(m);
    },
    relay(from, m) { if (this.isHost && from) for (const p of this.peers) if (p !== from && p.playing) p.q.push(m); },
    // Called every frame (and by the background ticker): sends what is waiting and the positions, 20 times a second.
    tick() {
      if (!this.on) return;
      const t = now(), G = TR.G;
      Voice.step(t);
      if (this.isHost) {
        for (const p of this.peers.slice()) {
          if (p.q.length) { p.link.send(p.q); p.q = []; }
          if ((!p.link.up && t - p.link.t0 > 25) || (p.link.up && t - p.last > LOST)) this.drop(p);
        }
      } else if (this.host && this.host.up) {
        if (evq.length) { this.host.send(evq); evq = []; }
        if (t - lastHost > LOST) { this.lost('The connection to the room was lost.'); return; }
      }
      if (t - pingT > 2) { pingT = t; if (this.isHost) { for (const p of this.peers) if (p.pid) p.link.send([['ping']]); } else if (this.host) this.host.send([['ping']]); }
      if (!this.live || !G.player) return;
      if (t - stateT >= 0.05) {
        stateT = t;
        if (this.isHost) {
          const all = G.chars.map((c) => (c.puppet && c.raw ? c.raw : stateOf(c)));
          for (const p of this.peers) if (p.playing) p.link.fast(['S', this.seq, all]);
          if (TR.Veh.list.length) {
            const vs = TR.Veh.states();
            for (let i = 0; i < vs.length; i += 8) { const part = vs.slice(i, i + 8); for (const p of this.peers) if (p.playing) p.link.fast(['V', this.seq, part]); }
          }
        } else {
          if (!G.player.ghost) this.host.fast(['s', this.seq, stateOf(G.player)]);
          const pv = G.player.veh;
          if (pv && pv.alive) this.host.fast(['v', this.seq, TR.Veh.state(pv)]);   // the vehicle you drive is worked out on your computer
        }
      }
      if (this.isHost && t - statT >= 1) { statT = t; this.ev(['st', r2(G.roundT), G.chars.map((c) => [c.id, c.kills, c.deaths, M.round(c.dmgDealt)])]); }
    },

    // ---- receiving ----
    fromHost(m) {
      lastHost = now();
      if (m[0] === 'S') { if (this.live && m[1] === this.seq && Array.isArray(m[2])) for (const s of m[2]) if (Array.isArray(s)) applyState(TR.G.chars[s[0]], s); return; }
      if (m[0] === 'V') { if (this.live && m[1] === this.seq && Array.isArray(m[2])) for (const s of m[2]) TR.Veh.netState(s); return; }
      for (const e of m) {
        if (!Array.isArray(e)) continue;
        const t = e[0];
        if (t === 'welcome') {
          joined = true; clearTimeout(joinT);
          this.on = true; this.state = 'room'; this.pid = e[1]; this.room = e[2]; this.code = this.room.code; startTicker();
          if (sig) { sig.close(); sig = null; }   // the introduction is done: the direct line is all we need now
          this.ui.room();
        } else if (t === 'no') {
          const text = e[1] === 'version' ? 'Your friend has a different version of the game. Both of you: reload the page and try again.' : e[1] === 'locked' ? 'That room is locked. Ask your friend to unlock it.' : 'That room is full.';
          clearTimeout(joinT); this.reset(); this.ui.status(text, true); return;
        } else if (!this.on) continue;
        else if (t === 'room') { this.room = e[1]; this.ui.room(); }
        else if (t === 'bye') { this.lost('The player who made the room has left, so the room is closed.'); return; }
        else if (t === 'rsay') this.ui.roomSay(this.clean(e[1], 14), this.clean(e[2]));
        else if (t === 'note') this.ui.note(this.clean(e[1]));
        else if (t === 'kick') { this.lost('The owner of the room removed you from it.'); return; }
        else if (t === 'vt') this.talkSet(e[1] | 0, !!e[2]);
        else if (t === 'start') { this.live = true; this.seq = 0; evq = []; this.ui.start(e[1]); }
        else if (this.live) this.game(e, null);
      }
    },
    fromPeer(peer, m) {
      peer.last = now();
      if (m[0] === 's') {
        const c = this.live && peer.playing ? TR.G.chars[peer.cid] : null;
        if (c && m[1] === this.seq && Array.isArray(m[2])) { m[2][0] = c.id; c.raw = m[2]; applyState(c, m[2]); }
        return;
      }
      if (m[0] === 'v') {
        const c = this.live && peer.playing ? TR.G.chars[peer.cid] : null, s = m[2], v = c && Array.isArray(s) ? TR.Veh.list[s[0]] : null;
        if (v && v.driver === c && m[1] === this.seq && TR.Veh.netState(s)) v.raw = s;
        return;
      }
      for (const e of m) {
        if (!Array.isArray(e)) continue;
        const t = e[0], r = this.room;
        if (!peer.pid) {
          if (t !== 'hello') continue;
          if (this.locked) { peer.link.send([['no', 'locked']]); setTimeout(() => this.drop(peer), 500); return; }   // (the owner locked the door)
          const spec = !!e[5], nSpec = r.players.filter((p) => p.spec).length;   // (someone who only watches takes no place on a team)
          if (e[1] !== VERSION || (spec ? nSpec >= MAX_SPEC : r.players.length - nSpec >= M.min(MAX_PLAYERS, r.cap[0] + r.cap[1]))) { peer.link.send([['no', e[1] !== VERSION ? 'version' : 'full']]); setTimeout(() => this.drop(peer), 500); return; }
          peer.pid = nextPid++; peer.lo = this.ui.loadout(e[3]);
          let nick = this.name(e[2], peer.pid);
          while (r.players.some((p) => this.bare(p.name) === nick)) nick = (nick.slice(0, 10) + ' ' + peer.pid).slice(0, 12);
          const t0 = this.teamSize(0), t1 = this.teamSize(1), team = spec ? 2 : t1 < r.cap[1] && (t1 < t0 || t0 >= r.cap[0]) ? 1 : 0, pl = this.clanOf({ pid: peer.pid, name: '', team, lv: M.max(1, M.min(100, e[4] | 0)) }, nick, peer.lo);
          peer.name = pl.name;
          if (spec) pl.spec = true;
          peer.spec = spec; r.players.push(pl);
          peer.link.send([['welcome', peer.pid, r]]);
          for (const id in Voice.talking) peer.link.send([['vt', +id, 1]]);
          const hi = peer.name + (spec ? ' is watching' : ' joined the room');
          this.ui.note(hi);
          for (const q of this.peers) if (q.pid && q !== peer) q.link.send([['note', hi]]);
          this.changed();
          if (spec && this.live && this.cfg) {
            // a match is on: the watcher drops straight in
            const G = TR.G;
            peer.playing = true; peer.cid = -1; peer.q = [];
            peer.link.send([['start', this.cfg], ['sync', G.round, G.wins, this.seq, G.phase, G.chars.filter((c) => !c.alive).map((c) => c.id), r2(G.roundT)]]);
          }
        } else if (t === 'bye') { this.drop(peer); return; }
        else if (t === 'team') this.swap(peer.pid);
        else if (t === 'vm') this.muteFor(peer.pid, e[1] | 0, !!e[2]);
        else if (t === 'rep') this.reported(peer.pid, e[1] | 0);
        else if (t === 'rsay') {
          const text = this.clean(e[1]);
          if (!text) continue;
          this.ui.roomSay(peer.name, text);
          for (const q of this.peers) if (q.pid && q !== peer) q.link.send([['rsay', peer.name, text]]);
        } else if (t === 'vt') {
          this.talkSet(peer.pid, !!e[1]);
          for (const q of this.peers) if (q.pid && q !== peer) q.link.send([['vt', peer.pid, e[1] ? 1 : 0]]);
        } else if (t === 'lo') {
          peer.lo = this.ui.loadout(e[2]);
          if (this.live && peer.playing) this.game(['lo', peer.cid, peer.lo], peer);
        } else if (this.live && peer.playing) this.game(e, peer);
      }
    },
    // One thing that happened in the match. from = the friend who sent it (on the host), or null (from the host).
    game(m, from) {
      const G = TR.G, Combat = TR.Combat, t = m[0], ch = (id) => (typeof id === 'number' ? G.chars[id] : null) || null;
      if (t === 'f' || t === 'm') {
        const c = ch(m[1]);
        if (!c || !c.puppet || !c.alive || (from && from.cid !== c.id)) return;
        const y0 = c.yaw, p0 = c.pitch;
        if (c.weapons[m[2]]) c.cur = m[2];
        c.yaw = num(m[3], -1e4, 1e4); c.pitch = num(m[4], -1.5, 1.5);
        const w = c.wep; w.cd = 0; w.reloadT = 0; w.ammo = M.max(w.ammo, 1);
        replay = true;
        try { if (t === 'm') { if (w.def.melee) Combat.melee(c, !!m[5]); } else if (!w.def.melee && !w.def.throw) Combat.fire(c); } finally { replay = false; }
        c.yaw = y0; c.pitch = p0;
        this.relay(from, m);
      } else if (t === 'n') {
        const o = ch(m[2]), L = TR.Nades.list;
        if (!o || !o.puppet || (from && from.cid !== o.id) || typeof m[1] !== 'number' || !m[3] || typeof m[3] !== 'object' || L.length > 90) return;
        const n = nadeFrom(m[3], o, m[1]);
        if (n) { L.push(n); this.relay(from, m); }
      } else if (t === 'x') {
        const L = TR.Nades.list, i = L.findIndex((n) => n.remote && n.nid === m[1]);
        if (i < 0 || (from && L[i].owner.id !== from.cid)) return;
        const n = L[i], W = TR.World;
        n.x = num(m[2], -W.hx, W.hx); n.y = num(m[3], 0, 140); n.z = num(m[4], -W.hz, W.hz);
        L.splice(i, 1); TR.Nades.explode(n);
        this.relay(from, m);
      } else if (t === 'h') {
        const v = ch(m[1]), a = ch(m[2]), amt = num(m[3], 0, 1e6), wid = vw(m[5]);
        if (!v || !a || (from && from.cid !== a.id)) return;
        if (!v.puppet) { applying = true; try { Combat.damage(v, amt, a, !!m[4], wid, m[6] === 'backstab' ? 'backstab' : ''); } finally { applying = false; } }
        else if (this.isHost) { a.dmgDealt += amt * a.dmgMul; G.teamDmg[a.team] += amt * a.dmgMul; this.evTo(v, m); }
      } else if (t === 'k') {
        const v = ch(m[1]);
        if (!v) return;
        if (!v.puppet) { applying = true; try { Combat.knock(v, num(m[2], -30, 30), num(m[3], 0, 20), num(m[4], -30, 30), num(m[5], 0, 1.5)); } finally { applying = false; } }
        else if (this.isHost) this.evTo(v, m);
      } else if (t === 'd') {
        const v = ch(m[1]), a = ch(m[2]);
        if (!v || !a || !v.puppet || !v.alive || (from && from.cid !== v.id)) return;
        if (v.veh) { if (v.veh.driver === v) v.veh.driver = null; v.veh = null; }
        Combat.down(v, a, !!m[3], vw(m[4]), m[5] === 'backstab' || m[5] === 'reflect' ? m[5] : '');
        this.relay(from, m);
      } else if (t === 'say') {
        const c = ch(m[1]), text = this.clean(m[2]);
        if (!c || !text || c === G.player || (from && from.cid !== c.id)) return;
        this.ui.say(c, text);
        this.relay(from, ['say', c.id, text]);
      } else if (t === 'lo') {
        const c = ch(m[1]);
        if (!c || !c.puppet || (from && from.cid !== c.id)) return;
        const lo = this.ui.loadout(m[2]), cur = c.cur, hp = c.hp;
        c.loadout = lo; c.equip(); c.cur = M.min(cur, c.weapons.length - 1); c.hp = M.min(hp, c.maxHp);
        this.relay(from, ['lo', c.id, lo]);
      } else if (t === 've') {
        // getting into a vehicle. A friend asks the host; the host's answer goes to everyone.
        const c = ch(m[1]), v = TR.Veh.list[m[2]];
        if (!c || !v || !v.alive) return;
        if (from) { if (from.cid === c.id && c.alive && !c.veh && !v.driver) TR.Veh.enter(c, v); }
        else TR.Veh.enter(c, v, true);
      } else if (t === 'vl') {
        const c = ch(m[1]), v = TR.Veh.list[m[2]];
        if (!c || !v || !c.puppet || (from && from.cid !== c.id)) return;
        TR.Veh.netLeave(c, v, m); this.relay(from, m);
      } else if (t === 'vx') {
        const v = TR.Veh.list[m[1]];
        if (!v || (from && from.cid !== v.lastDrv)) return;
        TR.Veh.netWreck(v, m); this.relay(from, m);
      } else if (t === 'vf') {
        const v = TR.Veh.list[m[1]];
        if (!v || !v.driver || !v.driver.puppet || (from && from.cid !== v.driver.id)) return;
        TR.Veh.netFire(v, m); this.relay(from, m);
      } else if (t === 'vh') {
        // a hit on a vehicle: it counts on the computer that works that vehicle out
        const v = TR.Veh.list[m[1]], a = ch(m[2]);
        if (!v || !a || (from && from.cid !== a.id)) return;
        if (!TR.Veh.netHit(v, num(m[3], 0, 1e5), a, vw(m[4])) && this.isHost && v.driver) this.evTo(v.driver, m);
      } else if (t === 'mx') {
        // crates, air strikes and the other extras
        if (TR.More.net(m, from, ch)) this.relay(from, m);
      } else if (t === 'sp') {
        // Free-for-all: somebody is back in the game
        const c = ch(m[1]), W = TR.World;
        if (!c || !c.puppet || c.alive || (from && from.cid !== c.id)) return;
        this.ui.spawn(c, num(m[2], -W.hx, W.hx), num(m[3], -W.hz, W.hz)); this.relay(from, m);
      } else if (from) return;   // everything below is only ever said by the host
      else if (t === 'vr') { const v = TR.Veh.list[m[1]]; if (v) TR.Veh.netReset(v); }
      else if (t === 'fin') this.ui.fin(m[1], m[2]);
      else if (t === 'round') { this.seq = m[3]; this.ui.round(m[1], m[2]); }
      else if (t === 'sync') { this.seq = m[3]; this.ui.sync(m); }
      else if (t === 'live') this.ui.go();
      else if (t === 'rend') this.ui.rend(m[1], m[2], m[3]);
      else if (t === 'st') {
        G.roundT = num(m[1], 0, 999);
        for (const s of m[2] || []) { const c = ch(s[0]); if (c) { c.kills = s[1] | 0; c.deaths = s[2] | 0; c.dmgDealt = +s[3] || 0; } }
      } else if (t === 'gone') { const c = ch(m[1]); if (c) this.ui.gone(c); }
    },

    // ---- hooks in the fighting code ----
    // Should this hit be applied here? Each hit counts once: on the computer of whoever fired it, which then
    // tells the computer of whoever was hit.
    dmg(v, amt, att, head, wid, how) {
      if (applying) return true;
      if (how === 'reflect') return !v.puppet;     // a shot thrown back by a blade counts on the shooter's own game
      if (att.puppet) return false;                // someone else's shot: their game reports it
      if (!v.puppet) return true;
      const G = TR.G;
      this.evTo(v, ['h', v.id, att.id, r2(amt), head ? 1 : 0, wid || '', how || '']);
      if (this.isHost) { att.dmgDealt += amt * att.dmgMul; G.teamDmg[att.team] += amt * att.dmgMul; }
      if (att === G.player) { G.onPlayerHit(head); G.onDamage(v, amt * att.dmgMul, head); }
      return false;
    },
    // run something as if another computer had reported it (a hit that must count here whoever made it)
    force(fn) { const was = applying; applying = true; try { fn(); } finally { applying = was; } },
    died(att, v, head, wid, how) { if (!v.puppet) this.ev(['d', v.id, att.id, head ? 1 : 0, wid || '', how || '']); },
    fired(c) { if (!replay && !c.puppet) this.ev(['f', c.id, c.cur, r3(c.yaw), r3(c.pitch)]); },
    swung(c, stab) { if (!replay && !c.puppet) this.ev(['m', c.id, c.cur, r3(c.yaw), r3(c.pitch), stab ? 1 : 0]); },
    // src = who caused the shove (nobody for a blast: every computer works a blast out for its own players)
    knock(c, ix, iy, iz, carry, src, minor) {
      if (applying) return true;
      if (!c.puppet) return !src || !src.puppet;
      if (src && !src.puppet && !minor) this.evTo(c, ['k', c.id, r2(ix), r2(iy), r2(iz), carry === undefined ? 0.4 : carry]);
      return false;
    },
    // A grenade or rocket appears: only its owner's computer really throws it, the others are told.
    nade(n) {
      if (replay || !n.owner || n.owner.puppet) return false;
      n.nid = this.pid * 100000 + (nadeN++ % 100000);
      const o = {};
      for (const k of NADE_NUM.concat(NADE_STR, ['col', 'touch', 'small'])) if (n[k] !== undefined) o[k] = n[k];
      this.ev(['n', n.nid, n.owner.id, o]);
      return true;
    },
    boom(n) { if (n.nid && !n.remote) this.ev(['x', n.nid, r2(n.x), r2(n.y), r2(n.z)]); },
    say(c, text) { this.ev(['say', c.id, text]); },

    // A character played on another computer: glide between the positions we were sent.
    puppet(c, dt) {
      if (!c.alive) return;
      c.protectT -= dt; c.fireT -= dt; c.swapT -= dt; c.kick = M.max(0, c.kick - dt * 7);
      for (const w of c.weapons) w.cd -= dt;
      if (c.emote) c.emote.t += dt;
      const b = c.nb, ox = c.x, oz = c.z;
      if (b && b.length) {
        const t = now() - DELAY;
        let i = b.length - 1;
        while (i > 0 && b[i - 1].t > t) i--;
        const q = b[i], p = b[i - 1];
        if (!p || t >= q.t) { c.x = q.x; c.y = q.y; c.z = q.z; c.yaw = q.yaw; c.pitch = q.pitch; }
        else {
          const k = TR.clamp((t - p.t) / (q.t - p.t || 1), 0, 1);
          c.x = p.x + (q.x - p.x) * k; c.y = p.y + (q.y - p.y) * k; c.z = p.z + (q.z - p.z) * k;
          c.yaw = p.yaw + TR.angDiff(q.yaw, p.yaw) * k; c.pitch = p.pitch + (q.pitch - p.pitch) * k;
        }
      }
      if (dt > 0) { c.vx = (c.x - ox) / dt; c.vz = (c.z - oz) / dt; }
      const sp = M.min(12, M.hypot(c.vx, c.vz));
      c.walkPhase += sp * dt * 2.1;
      c.walkAmt += (M.min(1, sp / 5) - c.walkAmt) * M.min(1, 10 * dt);
    }
  };

  // ---------- friends: who is playing right now ----------
  // Every player has a friend code. While you use the friends list your game keeps one line open to the introduction
  // service under that code. A friend's game asks "are you there?" and yours answers with your name and, when you are
  // in an online room, the room code. Nothing else is sent and nothing is stored anywhere.
  let fsig = null, fcode = '', fup = false, finfo = null;
  const fasks = {};
  Net.friends = {
    up() { return fup; },
    start(code, info) {
      finfo = info;
      if (fsig && fcode === code) return;
      this.stop(); fcode = code;
      const me = fsig = signal(PRE + 'f-' + code, {
        open: () => { if (fsig === me) fup = true; },
        fail: () => { if (fsig === me) { fsig = null; fup = false; } },
        keep: () => fsig === me,
        msg: (m) => {
          const p = m && m.payload;
          if (fsig !== me || !p || typeof p !== 'object') return;
          if (m.type === 'OFFER' && p.fr === 1 && typeof m.src === 'string' && m.src.indexOf(PRE + 'f-') === 0) {
            const i = finfo ? finfo() : {};
            me.send('ANSWER', m.src, { fr: 2, k: String(p.k || '').slice(0, 24), n: i.n || '', r: i.r || '', s: i.s || '' });
          } else if (m.type === 'ANSWER' && p.fr === 2) {
            const q = fasks[p.k];
            if (!q || m.src !== PRE + 'f-' + q.code) return;
            delete fasks[p.k]; clearTimeout(q.t);
            q.cb({ on: true, name: Net.clean(p.n, 12).replace(/[^\w \-]/g, '').trim(), room: /^[A-Z]{5}$/.test(p.r) ? p.r : '', what: p.s === 'room' || p.s === 'match' ? p.s : 'lobby' });
          }
        }
      });
    },
    stop() { if (fsig) fsig.close(); fsig = null; fup = false; },
    // is the friend with this code playing right now? cb gets { on, name, room, what }
    ask(code, cb) {
      if (!fsig || !fup) { cb({ on: false, wait: true }); return; }
      const k = rid();
      fasks[k] = { code, cb, t: setTimeout(() => { if (fasks[k]) { delete fasks[k]; cb({ on: false }); } }, 4000) };
      fsig.send('OFFER', PRE + 'f-' + code, { fr: 1, k });
    }
  };
})();