// Trigger Rivals - clans (an owner, officers and members) and the admin passes the game's owner can hand out.
// There is no server behind the game, so a clan is not a list that is kept somewhere. Every member carries a signed card:
// the clan's owner holds a secret, signs a card for a friend's code, and every game can check that card but cannot make one.
(function () {
  'use strict';
  const TR = window.TR, A = TR.audio, S = () => TR.save.data, $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // ---- signing: a secret makes a signature, everybody else can check it with the public half but cannot make one ----
  // (a short Schnorr signature on the secp256k1 curve, written out here so the game needs no library)
  const Sig = (() => {
    if (typeof BigInt !== 'function') return null;
    const B = BigInt, n0 = B(0), n1 = B(1), n2 = B(2), n3 = B(3), n7 = B(7), n8 = B(8);
    const P = B('0xfffffffffffffffffffffffffffffffffffffffffffffffffffffffefffffc2f'), N = B('0xfffffffffffffffffffffffffffffffebaaedce6af48a03bbfd25e8cd0364141');
    const G = [B('0x79be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798'), B('0x483ada7726a3c4655da4fbfc0e1108a8fd17b448a68554199c47d08ffb10d4b8'), n1];
    const mod = (a, m) => { const r = a % m; return r < n0 ? r + m : r; }, fp = (a) => mod(a, P);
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
    function inv(a) { let lo = n1, hi = n0, x = mod(a, P), y = P; while (x > n1) { const q = y / x, t = y - q * x, u = hi - q * lo; y = x; x = t; hi = lo; lo = u; } return fp(lo); }
    function pow(b, e) { let r = n1; b = fp(b); while (e > n0) { if (e & n1) r = fp(r * b); b = fp(b * b); e >>= n1; } return r; }
    // points are [X, Y, Z] with x = X/Z^2, y = Y/Z^3; Z = 0 is "no point"
    function dbl(p) {
      if (p[2] === n0 || p[1] === n0) return [n0, n1, n0];
      const A = fp(p[0] * p[0]), Bq = fp(p[1] * p[1]), C = fp(Bq * Bq), t = p[0] + Bq, D = fp(n2 * (t * t - A - C)), E = n3 * A, X = fp(E * E - n2 * D);
      return [X, fp(E * (D - X) - n8 * C), fp(n2 * p[1] * p[2])];
    }
    function add(p, q) {
      if (p[2] === n0) return q;
      if (q[2] === n0) return p;
      const z1 = fp(p[2] * p[2]), z2 = fp(q[2] * q[2]), u1 = fp(p[0] * z2), u2 = fp(q[0] * z1), s1 = fp(p[1] * q[2] * z2), s2 = fp(q[1] * p[2] * z1);
      if (u1 === u2) return s1 === s2 ? dbl(p) : [n0, n1, n0];
      const h = u2 - u1, i = fp(n2 * h * n2 * h), j = fp(h * i), r = n2 * (s2 - s1), v = fp(u1 * i), X = fp(r * r - j - n2 * v), zz = p[2] + q[2];
      return [X, fp(r * (v - X) - n2 * s1 * j), fp((zz * zz - z1 - z2) * h)];
    }
    // a*p + b*q in one pass
    function mul2(a, p, b, q) {
      const pq = q ? add(p, q) : null; let r = [n0, n1, n0];
      for (let i = 255; i >= 0; i--) {
        r = dbl(r);
        const x = (a >> B(i)) & n1, y = q ? (b >> B(i)) & n1 : n0;
        if (x && y) r = add(r, pq); else if (x) r = add(r, p); else if (y) r = add(r, q);
      }
      return r;
    }
    function flat(p) { if (p[2] === n0) return null; const zi = inv(p[2]), z2 = fp(zi * zi); return [fp(p[0] * z2), fp(p[1] * z2 * zi)]; }
    const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    function enc(hex) { let bits = '', out = ''; for (const c of hex) bits += parseInt(c, 16).toString(2).padStart(4, '0'); while (bits.length % 6) bits += '0'; for (let i = 0; i < bits.length; i += 6) out += ABC[parseInt(bits.slice(i, i + 6), 2)]; return out; }
    function dec(text, bytes) { let bits = ''; for (const c of text) { const i = ABC.indexOf(c); if (i < 0) return null; bits += i.toString(2).padStart(6, '0'); } if (bits.length < bytes * 8 || bits.length >= bytes * 8 + 6) return null; let hex = ''; for (let i = 0; i < bytes * 8; i += 4) hex += parseInt(bits.slice(i, i + 4), 2).toString(16); return hex; }
    const hx = (n) => n.toString(16).padStart(64, '0');
    const secret = (seed) => mod(B('0x' + sha256('trv-sec|' + seed)), N - n1) + n1;
    function pubOf(d) { const a = flat(mul2(d, G)); return enc((a[1] & n1 ? '03' : '02') + hx(a[0])); }
    function point(pub) {
      const h = typeof pub === 'string' && pub.length === 44 ? dec(pub, 33) : null;
      if (!h || (h.slice(0, 2) !== '02' && h.slice(0, 2) !== '03')) return null;
      const x = B('0x' + h.slice(2)); if (x >= P) return null;
      const yy = fp(x * x * x + n7); let y = pow(yy, (P + n1) / B(4));
      if (fp(y * y) !== yy) return null;
      if ((y & n1 ? '03' : '02') !== h.slice(0, 2)) y = P - y;
      return [x, y, n1];
    }
    const chal = (rx, pub, msg) => sha256(hx(rx) + '|' + pub + '|' + msg).slice(0, 32);
    const seen = new Map();   // checks that were already done (a check takes a moment)
    return {
      sha256,
      // a fresh random seed for a new secret
      seed() { const a = new Uint8Array(32); crypto.getRandomValues(a); return Array.from(a, (x) => x.toString(16).padStart(2, '0')).join(''); },
      pub(seed) { return pubOf(secret(seed)); },
      sign(seed, msg) {
        const d = secret(seed), pub = pubOf(d), k = mod(B('0x' + sha256('trv-k|' + hx(d) + '|' + msg)), N - n1) + n1, R = flat(mul2(k, G));
        const e = chal(R[0], pub, msg), s = mod(k + B('0x' + e) * d, N);
        return enc(e + hx(s));
      },
      ok(pub, msg, sig) {
        if (typeof pub !== 'string' || typeof msg !== 'string' || typeof sig !== 'string' || sig.length !== 64 || msg.length > 600) return false;
        const key = pub + '|' + sig + '|' + msg;
        if (seen.has(key)) return seen.get(key);
        let good = false;
        try {
          const h = dec(sig, 48), Q = h && point(pub);
          if (Q) {
            const e = B('0x' + h.slice(0, 32)), s = B('0x' + h.slice(32));
            if (s > n0 && s < N) { const R = flat(mul2(s, G, N - e, Q)); good = !!R && chal(R[0], pub, msg) === h.slice(0, 32); }
          }
        } catch (x) { good = false; }
        if (seen.size > 400) seen.clear();
        seen.set(key, good);
        return good;
      }
    };
  })();

  const GAME_PUB = 'Amd_9NsV0Jk3mIpscHhTZeZ1j7vmFil3_G3nqpA2nTrJ';   // the public half of the game owner's signing secret: it checks, it cannot sign
  const PASS_EPOCH = 1;                 // raise this number in a release and every admin pass handed out so far stops working
  const MAX_MEM = 40, MAX_OUT = 16;     // people on a clan list, and people on a clan's "removed" list
  const ROLES = ['MEMBER', 'OFFICER', 'OWNER'];
  const RE = { fid: /^[A-Z2-9]{6}$/, tag: /^[A-Z0-9]{2,4}$/, name: /^[A-Za-z0-9]+(_[A-Za-z0-9]+){0,5}$/, key: /^[A-Za-z0-9_-]{44}$/, sig: /^[A-Za-z0-9_-]{64}$/, n: /^\d{1,3}$/ };
  const myFid = () => TR.More.fid();
  const nice = (t) => TR.Net.clean(t, 20).indexOf('*') < 0;   // no rude words in a tag or a clan name
  const today = () => Math.floor(Date.now() / 86400000);
  const spaced = (name) => name.replace(/_/g, ' ');
  let ui = { modal() {}, refresh() {} }, ver = 0, sure = 0, shown = '', learned = '';

  // ---- a member's card ----
  // C1 . tag . name . clan key . friend code . role . number . officer key . signature . star . (added by: friend code . number . key . signature)
  const cardMsg = (c, fid, role, n, opub) => ['m', c.pub, c.tag, c.name, fid, role, n, opub].join('|');
  const cardText = (c, fid, role, n, opub, sig, by) => ['C1', c.tag, c.name, c.pub, fid, role, n, opub, sig, c.off || '', by ? by.fid : '', by ? by.n : '', by ? by.pub : '', by ? by.sig : ''].join('.');
  function parse(tok) {
    if (typeof tok !== 'string' || tok.length > 520) return null;
    const f = tok.split('.');
    if (f.length !== 14 || f[0] !== 'C1') return null;
    const c = { tag: f[1], name: f[2], pub: f[3], fid: f[4], role: +f[5], n: +f[6], opub: f[7], sig: f[8], off: f[9], byFid: f[10], byN: +f[11], byPub: f[12], bySig: f[13] };
    if (!RE.tag.test(c.tag) || !RE.name.test(c.name) || c.name.length > 16 || !RE.key.test(c.pub) || !RE.fid.test(c.fid) || !/^[012]$/.test(f[5]) || !RE.n.test(f[6]) || !RE.sig.test(c.sig)) return null;
    if (c.off && !RE.sig.test(c.off)) return null;
    if (c.byFid) { if (c.role !== 0 || c.opub || !RE.fid.test(c.byFid) || !RE.n.test(f[11]) || !RE.key.test(c.byPub) || !RE.sig.test(c.bySig)) return null; }
    else if (f[11] || c.byPub || c.bySig) return null;
    if (c.role === 1 ? !RE.key.test(c.opub) : !!c.opub) return null;
    return c;
  }
  // was this card really signed by the clan's owner (or by an officer the owner signed for)?
  function signed(c) {
    if (!nice(c.tag) || !nice(spaced(c.name))) return false;
    if (c.byFid) return Sig.ok(c.pub, cardMsg(c, c.byFid, 1, c.byN, c.byPub), c.bySig) && Sig.ok(c.byPub, cardMsg(c, c.fid, 0, c.n, ''), c.sig);
    return Sig.ok(c.pub, cardMsg(c, c.fid, c.role, c.n, c.opub), c.sig);
  }

  // ---- the "removed" list of a clan: signed by the owner, and passed on by every member who has seen it ----
  // R1 . clan key . version . CODE:number,CODE:number . signature   (a card with that number or a lower one is not good any more)
  const outs = {};
  function parseOut(tok) {
    if (typeof tok !== 'string' || tok.length > 420) return null;
    const f = tok.split('.');
    if (f.length !== 5 || f[0] !== 'R1' || !RE.key.test(f[1]) || !/^\d{1,5}$/.test(f[2]) || !RE.sig.test(f[4])) return null;
    const map = {};
    if (f[3]) {
      const parts = f[3].split(',');
      if (parts.length > MAX_OUT) return null;
      for (const p of parts) { const m = /^([A-Z2-9]{6}):(\d{1,3})$/.exec(p); if (!m) return null; map[m[1]] = +m[2]; }
    }
    if (!Sig.ok(f[1], 'r|' + f[1] + '|' + f[2] + '|' + f[3], f[4])) return null;
    return { pub: f[1], v: +f[2], map, tok };
  }
  function learn(tok) { const o = tok ? parseOut(tok) : null; if (o && (!outs[o.pub] || outs[o.pub].v < o.v)) { outs[o.pub] = o; ver++; } return o; }
  const isOut = (c) => { const o = outs[c.pub]; return !!o && ((c.fid in o.map && o.map[c.fid] >= c.n) || (!!c.byFid && c.byFid in o.map && o.map[c.byFid] >= c.byN)); };

  // a card that is real and has not been removed: { c: the card, star: the game owner's own clan }
  const cache = new Map();
  function info(tok) {
    if (!Sig || typeof tok !== 'string' || !tok) return null;
    let r = cache.get(tok);
    if (!r || r.ver !== ver) {
      const c = parse(tok), good = !!c && signed(c) && !isOut(c);
      r = { ver, c: good ? c : null, star: good && !!c.off && Sig.ok(GAME_PUB, 'o|' + c.pub + '|' + c.tag, c.off) };
      if (cache.size > 300) cache.clear();
      cache.set(tok, r);
    }
    return r.c ? r : null;
  }
  // your own clan, if your card is good and was made for this game's friend code
  function mine() {
    const cl = S().cl;
    if (!Sig || !cl || typeof cl !== 'object' || typeof cl.tok !== 'string') return null;
    if (cl.rv && cl.rv !== learned) { learned = cl.rv; learn(cl.rv); }
    const r = info(cl.tok);
    return r && r.c.fid === myFid() ? r : null;
  }
  function refresh() { try { ui.refresh(); } catch (x) { /* the game is not up yet */ } }

  // ---- the game owner's signing secret (only on a device that is signed in as the owner) ----
  const ownSeen = {};
  function ownSeed() {
    const k = S().ownerKey;
    if (!Sig || typeof k !== 'string' || k.length < 8) return null;
    if (!(k in ownSeen)) ownSeen[k] = Sig.pub('own|' + k) === GAME_PUB;
    return ownSeen[k] ? 'own|' + k : null;
  }
  // ---- admin passes: A1 . friend code . last day (0 = no end) . signature ----
  function pass(tok) {
    if (!Sig || typeof tok !== 'string' || tok.length > 100) return null;
    const f = tok.split('.');
    if (f.length !== 4 || f[0] !== 'A1' || !RE.fid.test(f[1]) || !/^\d{1,6}$/.test(f[2]) || !RE.sig.test(f[3])) return null;
    if (!Sig.ok(GAME_PUB, 'a|' + f[1] + '|' + f[2] + '|' + PASS_EPOCH, f[3])) return null;
    return { fid: f[1], exp: +f[2], over: +f[2] > 0 && +f[2] < today() };
  }
  const dayText = (exp) => (exp ? 'until ' + new Date(exp * 86400000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'with no end date');
  let adMemo = { k: '', v: false };

  // ---- what the clan's owner and officers do ----
  const roster = () => { const cl = S().cl; if (!Array.isArray(cl.mem)) cl.mem = []; return cl.mem; };
  const officerSeed = (sk, fid, n) => Sig.sha256('osk|' + sk + '|' + fid + '|' + n);
  // the invite for one person on the list: their card, an officer's own secret, and the newest "removed" list
  function invite(e) {
    const cl = S().cl, m = mine();
    if (!m) return '';
    if (cl.sk && m.c.role === 2) {
      const osk = e.r === 1 ? officerSeed(cl.sk, e.f, e.s) : '', opub = osk ? Sig.pub(osk) : '';
      return cardText(m.c, e.f, e.r, e.s, opub, Sig.sign(cl.sk, cardMsg(m.c, e.f, e.r, e.s, opub))) + '~' + osk + '~' + (cl.rv || '');
    }
    if (cl.osk && m.c.role === 1) return cardText(m.c, e.f, 0, 0, '', Sig.sign(cl.osk, cardMsg(m.c, e.f, 0, 0, '')), { fid: m.c.fid, n: m.c.n, pub: m.c.opub, sig: m.c.sig }) + '~~' + (cl.rv || '');
    return '';
  }
  // the owner puts a card on the "removed" list
  function putOut(fid, n) {
    const cl = S().cl, m = mine(), cur = cl.rv ? parseOut(cl.rv) : null, map = cur ? Object.assign({}, cur.map) : {};
    if (!(fid in map) && Object.keys(map).length >= MAX_OUT) return false;
    map[fid] = Math.max(map[fid] || 0, n);
    const v = (cur ? cur.v : 0) + 1, list = Object.keys(map).sort().map((k) => k + ':' + map[k]).join(',');
    cl.rv = ['R1', m.c.pub, v, list, Sig.sign(cl.sk, 'r|' + m.c.pub + '|' + v + '|' + list)].join('.');
    learned = cl.rv; learn(cl.rv);
    return true;
  }
  const FULL = 'The removed list is full (' + MAX_OUT + ' people). To start fresh, make a new clan.';

  const Clan = {
    on: !!Sig,
    // ---- for the rest of the game ----
    tag() { const m = mine(); return m ? m.c.tag : ''; },
    token() { const m = mine(); return m ? S().cl.tok : ''; },
    outList() { const m = mine(); return m && S().cl.rv ? S().cl.rv : ''; },
    // a loadout from another computer: learn a newer "removed" list from it, and act on it if it is about your clan
    see(lo) {
      if (!Sig || !lo || typeof lo !== 'object' || typeof lo.rv !== 'string' || !lo.rv) return;
      const o = learn(lo.rv), cl = S().cl, me = o && cl && typeof cl === 'object' ? parse(cl.tok) : null;
      if (!me || me.pub !== o.pub || cl.sk) return;   // (the owner's own list is the one that counts on the owner's device)
      const have = cl.rv ? parseOut(cl.rv) : null;
      if (!have || have.v < o.v) { cl.rv = o.tok; learned = o.tok; TR.save.store(); }
      if (isOut(me) && me.fid === myFid()) {
        delete S().cl; TR.save.store(); refresh();
        setTimeout(() => ui.modal('CLAN', 'You are not in [' + me.tag + '] ' + spaced(me.name) + ' any more. The owner took you off the list, or changed your rank: ask them for a new code.'), 400);
      }
    },
    // the checked parts of a loadout from another computer
    card(lo) { return lo && info(lo.cl) ? lo.cl : ''; },
    outOf(lo) { return Sig && lo && typeof lo.rv === 'string' && parseOut(lo.rv) ? lo.rv : ''; },
    prefix(lo) { const r = lo ? info(lo.cl) : null; return r ? '[' + r.c.tag + '] ' : ''; },
    star(lo) { const r = lo ? info(lo.cl) : null; return !!r && r.star; },
    key(lo) { const r = lo ? info(lo.cl) : null; return r ? r.c.pub.slice(0, 12) : ''; },
    myKey() { const m = mine(); return m ? m.c.pub.slice(0, 12) : ''; },
    // ---- admin passes ----
    canSign() { return !!ownSeed(); },
    passMake(fid, days) {
      const seed = ownSeed();
      if (!seed || !RE.fid.test(fid)) return '';
      const exp = days > 0 ? today() + days : 0;
      return ['A1', fid, exp, Sig.sign(seed, 'a|' + fid + '|' + exp + '|' + PASS_EPOCH)].join('.');
    },
    passText(tok) { const p = pass(tok); return p ? dayText(p.exp) : ''; },
    passOk(tok) { const p = pass(tok); return !!p && !p.over; },
    isAdmin() {
      const tok = S().adminPass;
      if (!tok) return false;
      const k = tok + '|' + today();
      if (adMemo.k !== k) { const p = pass(tok); adMemo = { k, v: !!p && !p.over && p.fid === myFid() }; }
      return adMemo.v;
    },
    passToken() { return this.isAdmin() ? S().adminPass : ''; },
    // ---- a code that somebody pasted: a clan invite or an admin pass. Returns [text, bad] ----
    use(text) {
      const code = String(text || '').replace(/\s+/g, '');
      if (!Sig) return ['This needs a newer browser.', true];
      if (!code) return ['Paste the code first.', true];
      if (code.slice(0, 3) === 'A1.') {
        const p = pass(code);
        if (!p) return ['That admin pass is not real, or it was cancelled.', true];
        if (p.over) return ['That admin pass has ended.', true];
        if (p.fid !== myFid()) return ['That pass was made for another friend code. Yours is ' + myFid() + ': give that one to the game\'s owner.', true];
        S().adminPass = code; TR.save.store(); refresh();
        return ['You have admin powers ' + dayText(p.exp) + '. Open the ADMIN panel from the lobby or the pause screen' + (TR.input && TR.input.touch ? '.' : ', or press U.')];
      }
      const parts = code.split('~'), c = parse(parts[0]);
      if (!c || parts.length > 3 || !signed(c)) return ['That code is not a real clan invite. Copy the whole code and try again.', true];
      if (c.fid !== myFid()) return ['That invite was made for another friend code. Yours is ' + myFid() + ': give that one to the clan\'s owner.', true];
      if (parts[2]) learn(parts[2]);
      if (isOut(c)) return ['That invite is not good any more. Ask for a new one.', true];
      if (c.role === 2) return ['That is the owner\'s own card. It cannot be shared.', true];
      if (c.role === 1 && (!/^[0-9a-f]{64}$/.test(parts[1] || '') || Sig.pub(parts[1]) !== c.opub)) return ['That officer code is not complete. Copy the whole code and try again.', true];
      const cl = S().cl, old = cl && typeof cl === 'object' ? parse(cl.tok) : null, same = !!old && old.pub === c.pub;
      if (mine() && cl.sk) return [same ? 'You are the owner of this clan already.' : 'You own a clan. Delete it before you join another one.', true];
      if (mine() && !same) return ['You are in [' + old.tag + '] already. Leave it before you join another clan.', true];
      S().cl = { tok: parts[0], osk: c.role === 1 ? parts[1] : '', rv: outs[c.pub] ? outs[c.pub].tok : '', mem: same && c.role === 1 && Array.isArray(cl.mem) ? cl.mem : [] };
      delete S().clan; learned = ''; TR.save.store(); refresh();
      return ['You are in [' + c.tag + '] ' + spaced(c.name) + ' as ' + (c.role === 1 ? 'an officer. You can add members now.' : 'a member.')];
    },
    // ---- making a clan ----
    make(tag, name) {
      if (!Sig) return ['Clans need a newer browser.', true];
      tag = String(tag || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      name = String(name || '').replace(/[^A-Za-z0-9 ]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim() || tag;
      if (!RE.tag.test(tag)) return ['The tag needs 2 to 4 letters or numbers, like ACEF.', true];
      const under = name.replace(/ /g, '_');
      if (!RE.name.test(under)) return ['The clan name can have letters, numbers and spaces.', true];
      if (!nice(tag) || !nice(name)) return ['Pick another tag or name.', true];
      const sk = Sig.seed(), c = { tag, name: under, pub: Sig.pub(sk), off: '' }, own = ownSeed();
      if (own) c.off = Sig.sign(own, 'o|' + c.pub + '|' + tag);   // the game owner's clan carries a star no other clan can have
      S().cl = { tok: cardText(c, myFid(), 2, 0, '', Sig.sign(sk, cardMsg(c, myFid(), 2, 0, ''))), sk, osk: '', rv: '', mem: [] };
      delete S().clan; learned = ''; TR.save.store(); refresh();
      return ['[' + tag + '] ' + name + ' is your clan now. Add people with their friend code.'];
    },
    // the owner signs in as the game's owner after the clan was made: the clan gets its star
    starUp() {
      const m = mine(), cl = S().cl, own = ownSeed();
      if (!m || m.star || !own || !cl.sk || m.c.role !== 2) return;
      const f = cl.tok.split('.'); f[9] = Sig.sign(own, 'o|' + m.c.pub + '|' + m.c.tag); cl.tok = f.join('.'); TR.save.store();
    },
    // ---- the list ----
    // add somebody (or bring them back, or change their rank). Returns [text, bad, code]
    add(fid, note, role) {
      const cl = S().cl, m = mine(), boss = !!m && m.c.role === 2 && !!cl.sk, off = !!m && m.c.role === 1 && !!cl.osk;
      fid = String(fid || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      note = TR.Net.clean(String(note || ''), 12).replace(/[^\w \-]/g, '').trim();
      if (!boss && !off) return ['Only the owner and the officers can add people.', true];
      if (!RE.fid.test(fid)) return ['Type their friend code first: 6 letters and numbers. They find it under PROFILE, then CLAN.', true];
      if (fid === myFid()) return ['That is your own code.', true];
      if (role === 1 && !boss) return ['Only the owner can make officers.', true];
      if (!boss && outs[m.c.pub] && fid in outs[m.c.pub].map) return ['Only the owner can bring back someone who was removed.', true];
      const list = roster(); let e = list.find((x) => x.f === fid), was = false;
      if (!e) {
        if (list.filter((x) => !x.x).length >= MAX_MEM) return ['The list is full (' + MAX_MEM + ' people).', true];
        if (boss && outs[m.c.pub] && fid in outs[m.c.pub].map) e = { f: fid, n: note, r: role, s: outs[m.c.pub].map[fid] + 1 };
        else e = { f: fid, n: note, r: role, s: 0 };
        list.push(e);
      } else {
        if (note) e.n = note;
        if (e.x) { if (!boss) return ['Only the owner can bring back someone who was removed.', true]; e.s++; e.x = 0; e.r = role; }
        else if (e.r !== role) {
          if (!boss) return ['Only the owner can change a rank.', true];
          if (!putOut(fid, e.s)) return [FULL, true];
          e.s++; e.r = role; was = role === 0;
        }
      }
      if (e.s > 999) return ['That friend code was changed too often.', true];
      TR.save.store(); refresh();
      return [(e.n || fid) + ' is ' + (e.r === 1 ? 'an officer' : 'a member') + '. Send them this code: they paste it under PROFILE, then CLAN.' + (was ? ' People this officer added need a new code from you too.' : ''), false, invite(e)];
    },
    remove(fid) {
      const cl = S().cl, m = mine();
      fid = String(fid || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (!m || m.c.role !== 2 || !cl.sk) return ['Only the owner can remove people.', true];
      if (!RE.fid.test(fid)) return ['Type the friend code of the person to remove.', true];
      if (fid === myFid()) return ['That is your own code.', true];
      const list = roster(); let e = list.find((x) => x.f === fid);
      if (!putOut(fid, e ? e.s : 0)) return [FULL, true];
      if (!e) { e = { f: fid, n: '', r: 0, s: 0 }; list.push(e); }
      const was = e.r === 1 && !e.x;
      e.x = 1; TR.save.store(); refresh();
      return [(e.n || fid) + ' is removed. Their game drops the tag the next time it meets you or a clan mate in an online room.' + (was ? ' People this officer added need a new code from you too.' : '')];
    },
    forget(fid) { const cl = S().cl; if (cl && Array.isArray(cl.mem)) { cl.mem = cl.mem.filter((x) => x.f !== fid); TR.save.store(); } },
    leave() { delete S().cl; TR.save.store(); refresh(); },

    // ---- the CLAN tab of the profile ----
    render(body) {
      if (!Sig) { body.innerHTML = '<div class="frnone">Clans need a newer browser.</div>'; return; }
      this.starUp();
      const m = mine(), cl = S().cl || {}, fid = myFid(), boss = !!m && m.c.role === 2 && !!cl.sk, off = !!m && m.c.role === 1 && !!cl.osk;
      const paste = '<div class="fradd clrow2"><input id="clCode" type="text" maxlength="1200" autocomplete="off" spellcheck="false" placeholder="PASTE A CODE" aria-label="Paste a clan invite or an admin pass"><button class="frb go" data-c="use">USE CODE</button></div>';
      let h = '<div class="clwrap">';
      if (!m) {
        h += '<div class="frme"><span>YOUR FRIEND CODE</span><b>' + fid + '</b><button class="frb go" data-c="copyfid">COPY</button></div>' +
          '<div class="pfhint">To join a clan, give this code to the clan\'s owner. They send you an invite code: paste it here.</div>' + paste +
          '<h2 class="clh">Or make your own clan</h2><div class="fradd clrow2"><input id="clTag" class="cltag" type="text" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="TAG" aria-label="Clan tag, two to four letters">' +
          '<input id="clName" class="clname" type="text" maxlength="16" autocomplete="off" spellcheck="false" placeholder="CLAN NAME" aria-label="Clan name"><button class="frb go" data-c="make">MAKE CLAN</button></div>';
      } else {
        const c = m.c;
        h += '<div class="clhead">' + (m.star ? '<i class="clstar">\u2605</i>' : '') + '<b>[' + c.tag + ']</b> ' + esc(spaced(c.name)) + '<span class="clrole r' + c.role + '">' + ROLES[c.role] + '</span></div>';
        if (m.star) h += '<div class="pfhint">\u2605 This is the clan of the game\'s owner. No other clan can show the star.</div>';
        if (boss || off) {
          h += '<div class="fradd clrow2"><input id="clFid" class="clfid" type="text" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="FRIEND CODE" aria-label="Their friend code">' +
            '<input id="clNote" class="clname" type="text" maxlength="12" autocomplete="off" spellcheck="false" placeholder="THEIR NAME" aria-label="Their name, for your list">' +
            '<button class="frb go" data-c="add" data-r="0">ADD MEMBER</button>' + (boss ? '<button class="frb go" data-c="add" data-r="1">ADD OFFICER</button><button class="frb" data-c="kick">REMOVE</button>' : '') + '</div>' +
            '<div id="clOut">' + (shown ? '<textarea class="adin" id="clInv" readonly spellcheck="false" aria-label="Invite code">' + esc(shown) + '</textarea><button class="frb go" data-c="copyinv">COPY CODE</button>' : '') + '</div>';
          const list = roster().slice().sort((a, b) => (a.x || 0) - (b.x || 0) || b.r - a.r);
          h += '<div id="clList">' + (list.length ? list.map((e) => '<div class="frrow' + (e.x ? ' gone' : '') + '"><b>' + esc(e.n || 'No name') + '</b><span>' + e.f + '</span><i>' + (e.x ? 'REMOVED' : ROLES[e.r]) + '</i>' +
            (e.x ? (boss ? '<button class="frb" data-c="back" data-f="' + e.f + '">BRING BACK</button>' : '') : '<button class="frb" data-c="code" data-f="' + e.f + '">SHOW CODE</button>' +
              (boss ? '<button class="frb" data-c="rank" data-f="' + e.f + '">' + (e.r === 1 ? 'MAKE MEMBER' : 'MAKE OFFICER') + '</button><button class="frb" data-c="out" data-f="' + e.f + '">REMOVE</button>' : '<button class="frb" data-c="forget" data-f="' + e.f + '">FORGET</button>')) +
            '</div>').join('') : '<div class="frnone">Nobody on your list yet. Ask a friend for their friend code and add it above.</div>') + '</div>';
          h += '<div class="pfhint">' + (boss ? 'Officers can add members. Only you can make officers and remove people. This list lives on this device: an officer\'s additions show on the officer\'s list.' : 'You can add members. Only the owner can make officers and remove people.') + '</div>';
        } else h += '<div class="pfhint">Only the owner and the officers can add people. To get a friend in, send their friend code to one of them. Your own friend code is <b>' + fid + '</b>.</div>';
        h += paste + '<div class="clfoot"><button class="frb" data-c="leave">' + (boss ? (sure ? 'PRESS AGAIN TO DELETE THE CLAN' : 'DELETE CLAN') : sure ? 'PRESS AGAIN TO LEAVE' : 'LEAVE CLAN') + '</button></div>';
      }
      const ap = S().adminPass ? pass(S().adminPass) : null;
      if (ap && ap.fid === fid) h += '<div class="pfhint">\u{1F6E1}\uFE0F ' + (ap.over ? 'Your admin pass has ended.' : 'You have an admin pass ' + dayText(ap.exp) + '.') + '</div>';
      h += '</div><div id="clMsg" class="clmsg"></div>';
      body.innerHTML = h;
      const msg = (t, bad) => { const el = $('clMsg'); if (el) { el.textContent = t || ''; el.className = 'clmsg' + (bad ? ' bad' : ''); } };
      const say = (out) => { A.play(out[1] ? 'empty' : 'buy'); if (out[2] !== undefined) shown = out[2] || ''; this.render(body); msg(out[0], out[1]); };
      const copy = (text, done) => { const no = () => msg('Could not copy by itself. Select the code and copy it.', true); try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => msg(done), no); else no(); } catch (x) { no(); } };
      body.querySelectorAll('input').forEach((inp) => {
        inp.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Enter') { const b = inp.parentNode.querySelector('button.go'); if (b) b.click(); } };
        inp.onkeyup = (e) => e.stopPropagation();
        if (inp.id === 'clTag' || inp.id === 'clFid') inp.oninput = () => { inp.value = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, inp.maxLength); };
      });
      if ($('clTag') && /^[A-Za-z0-9]{2,4}$/.test(S().clan || '')) $('clTag').value = String(S().clan).toUpperCase();   // the tag you typed before clans had owners
      body.querySelectorAll('[data-c]').forEach((b) => {
        b.onclick = () => {
          const k = b.dataset.c, f = b.dataset.f, e = f ? roster().find((x) => x.f === f) : null;
          A.init();
          if (k !== 'leave') sure = 0;
          if (k === 'copyfid') { A.play('ui'); copy(fid, 'Code copied. Send it to the clan\'s owner.'); }
          else if (k === 'copyinv') { A.play('ui'); copy(shown, 'Code copied. Send it to your friend.'); }
          else if (k === 'use') say(this.use($('clCode').value));
          else if (k === 'make') say(this.make($('clTag').value, $('clName').value));
          else if (k === 'add') say(this.add($('clFid').value, $('clNote').value, +b.dataset.r));
          else if (k === 'kick') { shown = ''; say(this.remove($('clFid').value)); }
          else if (k === 'out' && e) { shown = ''; say(this.remove(e.f)); }
          else if (k === 'back' && e) say(this.add(e.f, '', 0));
          else if (k === 'rank' && e) say(this.add(e.f, '', e.r === 1 ? 0 : 1));
          else if (k === 'code' && e) { A.play('ui'); shown = invite(e); this.render(body); msg('This is the code for ' + (e.n || e.f) + '. It only works with their friend code.'); }
          else if (k === 'forget' && e) { A.play('ui'); this.forget(e.f); shown = ''; this.render(body); }
          else if (k === 'leave') {
            if (!sure) { sure = 1; A.play('ui'); this.render(body); msg(boss ? 'If you delete the clan, nobody can add people to it any more. Press again to delete it.' : 'Press again to leave the clan.', true); }
            else { sure = 0; shown = ''; this.leave(); A.play('ui'); this.render(body); msg(boss ? 'The clan is deleted.' : 'You left the clan.'); }
          }
        };
      });
    },
    init(hooks) {
      ui = Object.assign(ui, hooks || {});
      if (!Sig) return;
      // a tag typed before clans had owners becomes your own clan, so it stays in front of your name
      const s = S();
      if (!s.cl && typeof s.clan === 'string' && RE.tag.test(s.clan.toUpperCase()) && nice(s.clan)) this.make(s.clan, s.clan);
      this.starUp();
    }
  };
  TR.Clan = Clan;
})();
