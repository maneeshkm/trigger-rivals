// Trigger Rivals - maps, collision, ray casting and bot navigation
(function () {
  'use strict';
  const TR = window.TR;

  // Teleporter pair colours
  const PAD_COLS = [[0.25, 1.0, 0.95], [1.0, 0.35, 0.9], [1.0, 0.85, 0.25]];
  TR.PAD_COLS = PAD_COLS;

  // Every map is point-symmetric: whatever is built on Blue's half is mirrored for Red, so both sides are fair.
  function spawnsAt(x, zs) { return [zs.map((z) => ({ x: -x, z })), zs.map((z) => ({ x, z: -z }))]; }
  const SPAWN_Z = [-7, -5, -3, -1, 1, 3, 5, 7];

  // ---------- decoration helpers (nothing built here is solid: it never changes where you can walk or shoot) ----------
  const dk = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  function nb(b, x, z, sx, sz, h, c, y, e) { b.box(x, z, sx, sz, h, c, { y: y || 0, e: e || 0, solid: false, flat: true }); }
  function nsym(b, x, z, sx, sz, h, c, y, e) { nb(b, x, z, sx, sz, h, c, y, e); nb(b, -x, -z, sx, sz, h, c, y, e); }
  // The solid box itself, mirrored for the other team unless it sits on the centre point. Returns where its copies are.
  function solid(b, x, z, sx, sz, h, c, o) {
    if (x === 0 && z === 0) { b.box(x, z, sx, sz, h, c, o); return [1]; }
    b.sym(x, z, sx, sz, h, c, o); return [1, -1];
  }
  // A shipping container: ribs down the long sides, rails top and bottom, lock bars on the doors.
  // open: both ends stand open and you can walk through it.
  function container(b, x, z, sx, sz, h, c, open) {
    const long = sx >= sz, L = long ? sx : sz, W = long ? sz : sx, d = dk(c, 0.72), rail = dk(c, 0.55), bar = [0.78, 0.8, 0.84];
    const hollow = () => {
      b.rnd(); b.rnd();   // (keeps the scattered decorations where they were)
      const P = symP(b, c), w = 0.15;
      for (const e of [-1, 1]) { if (long) P.S(x, z + e * (W / 2 - w / 2), L, w, h - w, c); else P.S(x + e * (W / 2 - w / 2), z, w, L, h - w, c); }
      P.S(x, z, sx, sz, w, dk(c, 0.9), h - w);
      if (long) P.D(x, z, L, W - 2 * w, 0.03, dk(c, 0.5)); else P.D(x, z, W - 2 * w, L, 0.03, dk(c, 0.5));
      for (const e of [-1, 1]) for (const f of [-1, 1]) {   // the doors, folded back against the sides
        if (long) P.D(x + e * (L / 2 - 0.66), z + f * (W / 2 + 0.1), 1.25, 0.06, h - 0.3, dk(c, 0.82), 0.15); else P.D(x + f * (W / 2 + 0.1), z + e * (L / 2 - 0.66), 0.06, 1.25, h - 0.3, dk(c, 0.82), 0.15);
      }
      return [1, -1];
    };
    for (const s of open ? hollow() : solid(b, x, z, sx, sz, h, c)) {
      const cx = x * s, cz = z * s;
      for (let t = -L / 2 + 0.4; t < L / 2 - 0.2; t += 0.7) for (const e of [-1, 1]) {
        if (long) nb(b, cx + t, cz + e * (W / 2 + 0.02), 0.16, 0.06, h - 0.3, d, 0.15); else nb(b, cx + e * (W / 2 + 0.02), cz + t, 0.06, 0.16, h - 0.3, d, 0.15);
      }
      nb(b, cx, cz, sx + 0.12, sz + 0.12, 0.14, rail, h - 0.14); nb(b, cx, cz, sx + 0.12, sz + 0.12, 0.14, rail, 0);
      if (!open) for (const e of [-1, 1]) for (const o of [-0.22, 0.22]) {
        if (long) nb(b, cx + e * (L / 2 + 0.03), cz + o * W, 0.06, 0.07, h - 0.4, bar, 0.2); else nb(b, cx + o * W, cz + e * (L / 2 + 0.03), 0.07, 0.06, h - 0.4, bar, 0.2);
      }
    }
  }
  // A wooden crate: corner posts, a frame top and bottom and a plank round the middle.
  function crate(b, x, z, sx, sz, h, c) {
    const d = dk(c, 0.68);
    for (const s of solid(b, x, z, sx, sz, h, c)) {
      const cx = x * s, cz = z * s;
      for (const ex of [-1, 1]) for (const ez of [-1, 1]) nb(b, cx + ex * sx / 2, cz + ez * sz / 2, 0.18, 0.18, h, d, 0);
      nb(b, cx, cz, sx + 0.1, sz + 0.1, 0.16, d, h - 0.16); nb(b, cx, cz, sx + 0.1, sz + 0.1, 0.16, d, 0);
      if (h > 1.4) for (const e of [-1, 1]) { nb(b, cx, cz + e * (sz / 2 + 0.02), sx, 0.05, 0.16, d, h / 2 - 0.08); nb(b, cx + e * (sx / 2 + 0.02), cz, 0.05, sz, 0.16, d, h / 2 - 0.08); }
    }
  }
  // A plain block with a trim round the top and a skirt round the bottom.
  function block(b, x, z, sx, sz, h, c, trim, glow) {
    for (const s of solid(b, x, z, sx, sz, h, c, { flat: true })) {
      nb(b, x * s, z * s, sx + 0.1, sz + 0.1, 0.14, trim, h - 0.14, glow || 0); nb(b, x * s, z * s, sx + 0.1, sz + 0.1, 0.18, dk(c, 0.8), 0);
    }
  }
  // Trim on the boundary walls: pillars, a coping on top, a coloured band, a skirt and lamps.
  function wallTrim(b, def, o) {
    const hx = def.hx, hz = def.hz, w = def.pal.wall, pc = dk(w, 0.78), cop = dk(w, 0.62);
    for (let x = -hx + 4; x <= hx - 4 + 0.01; x += 8) for (const s of [-1, 1]) {
      nb(b, x, s * (hz - 0.1), 0.7, 0.24, 6.1, pc, 0);
      if (o.lamp) { nb(b, x, s * (hz + 0.5), 0.18, 0.18, 2.2, cop, 6); nb(b, x, s * (hz - 0.4), 0.4, 1.9, 0.14, cop, 8.2); nb(b, x, s * (hz - 1.1), 0.5, 0.5, 0.12, o.lamp, 8.08, 1); }
    }
    for (let z = -hz + 4; z <= hz - 4 + 0.01; z += 8) for (const s of [-1, 1]) nb(b, s * (hx - 0.1), z, 0.24, 0.7, 6.1, pc, 0);
    for (const s of [-1, 1]) {
      nb(b, 0, s * (hz + 0.5), 2 * hx + 2.3, 1.3, 0.3, cop, 6); nb(b, s * (hx + 0.5), 0, 1.3, 2 * hz + 2.3, 0.3, cop, 6);
      if (o.band) { nb(b, 0, s * (hz - 0.02), 2 * hx, 0.05, o.bandH || 0.5, o.band, o.bandY || 1.1, o.bandE || 0); nb(b, s * (hx - 0.02), 0, 0.05, 2 * hz, o.bandH || 0.5, o.band, o.bandY || 1.1, o.bandE || 0); }
      if (o.skirt) { nb(b, 0, s * (hz - 0.04), 2 * hx, 0.1, o.skirtH || 0.35, o.skirt, 0, o.skirtE || 0); nb(b, s * (hx - 0.04), 0, 0.1, 2 * hz, o.skirtH || 0.35, o.skirt, 0, o.skirtE || 0); }
    }
  }
  // Blocky clouds drifting around and above the map.
  function clouds(b, n, c, y0, r0) {
    for (let i = 0; i < n; i++) {
      const a = b.rnd() * 6.283, r = (r0 || 25) + b.rnd() * 70, x = Math.cos(a) * r, z = Math.sin(a) * r, y = y0 + b.rnd() * 18, w = 9 + b.rnd() * 12, d = 5 + b.rnd() * 6;
      nb(b, x, z, w, d, 1.6, c, y); nb(b, x + w * 0.2, z + d * 0.15, w * 0.6, d * 0.7, 1.4, c, y + 1.3); nb(b, x - w * 0.3, z - d * 0.1, w * 0.5, d * 0.6, 1.1, dk(c, 0.94), y - 0.9);
    }
  }
  // A snowy pine tree (stands outside the walls).
  function pine(b, x, z, s) {
    const g = [0.16, 0.36, 0.24], sn = [0.95, 0.97, 1];
    nb(b, x, z, 0.5 * s, 0.5 * s, 2 * s, [0.36, 0.25, 0.16], 0);
    nb(b, x, z, 3.2 * s, 3.2 * s, 1.4 * s, g, 1.6 * s); nb(b, x, z, 3.3 * s, 3.3 * s, 0.18 * s, sn, 3.0 * s);
    nb(b, x, z, 2.4 * s, 2.4 * s, 1.4 * s, dk(g, 1.12), 2.9 * s); nb(b, x, z, 2.5 * s, 2.5 * s, 0.18 * s, sn, 4.3 * s);
    nb(b, x, z, 1.5 * s, 1.5 * s, 1.4 * s, g, 4.2 * s); nb(b, x, z, 1.6 * s, 1.6 * s, 0.18 * s, sn, 5.6 * s);
    nb(b, x, z, 0.8 * s, 0.8 * s, 0.9 * s, dk(g, 1.12), 5.5 * s); nb(b, x, z, 0.9 * s, 0.9 * s, 0.15 * s, sn, 6.4 * s);
  }

  // ---------- more decoration: signs, banners, bunting ----------
  // A 3 by 5 pixel font for signs painted on the walls.
  const FONT = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011',
    H: '101101111101101', I: '111010010010111', K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
    J: '001001001101010', V: '101101101101010', W: '101101111111101', Y: '101101010010010', P: '110101110100100', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', X: '101101010101101', Z: '111001010100111',
    0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001110'
  };
  // The middle of the stretch of wall between two pillars that is nearest to "want" (pillars stand every 8 m).
  const gapNear = (half, want) => { let best = 0, bd = 1e9; for (let c = -half + 8; c <= half - 8 + 0.01; c += 8) if (Math.abs(c - want) < bd) { bd = Math.abs(c - want); best = c; } return best; };
  // Text on the inside of a boundary wall: 'n' is the wall at -z, 's' at +z, 'w' at -x, 'e' at +x. It reads left to right from inside the map.
  function wallText(b, def, str, wall, pos, y, px, c, e) {
    const W = (str.length * 4 - 1) * px, d = 0.07, dir = wall === 'n' || wall === 'e' ? 1 : -1;
    for (let i = 0; i < str.length; i++) {
      const g = FONT[str[i]];
      if (!g) continue;
      for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) {
        if (g[r * 3 + k] !== '1') continue;
        const u = pos + dir * (-W / 2 + (i * 4 + k + 0.5) * px), yy = y + (4 - r) * px;
        if (wall === 'n') nb(b, u, -def.hz + d / 2, px, d, px, c, yy, e);
        else if (wall === 's') nb(b, u, def.hz - d / 2, px, d, px, c, yy, e);
        else if (wall === 'w') nb(b, -def.hx + d / 2, u, d, px, px, c, yy, e);
        else nb(b, def.hx - d / 2, u, d, px, px, c, yy, e);
      }
    }
  }
  // Each team's name and two banners on the wall behind its spawn: blue on the -x side, red on the +x side.
  const TEAM_BLUE = [0.24, 0.55, 1], TEAM_RED = [1, 0.3, 0.25];
  function teamSigns(b, def, y, glow) {
    const hx = def.hx, hz = def.hz, white = [0.95, 0.95, 0.97], pole = [0.2, 0.2, 0.24];
    for (const s of [-1, 1]) {
      const c = s < 0 ? TEAM_BLUE : TEAM_RED, z0 = gapNear(hz, 0);
      wallText(b, def, s < 0 ? 'BLUE' : 'RED', s < 0 ? 'w' : 'e', z0, y, 0.3, c, glow || 0.25);
      for (const want of [-9, 9]) {
        const z = gapNear(hz, z0 + want), x = s * (hx - 0.07);
        if (z === z0) continue;
        nb(b, x, z, 0.08, 1.7, 3.1, c, y - 1.2, 0.12);                               // the cloth
        nb(b, s * (hx - 0.12), z, 0.06, 1.7, 0.3, white, y + 0.7); nb(b, s * (hx - 0.12), z, 0.06, 0.7, 0.7, white, y - 0.3);   // a stripe and an emblem
        nb(b, s * (hx - 0.12), z, 0.07, 0.36, 0.36, dk(c, 0.7), y - 0.13);
        nb(b, s * (hx - 0.1), z, 0.14, 2.0, 0.1, pole, y + 1.9);                         // the rod it hangs from
        nb(b, x, z - 0.6, 0.08, 0.5, 0.4, c, y - 1.6, 0.12); nb(b, x, z + 0.6, 0.08, 0.5, 0.4, c, y - 1.6, 0.12);   // swallow tail
      }
    }
  }
  // A line of little flags (or lamps, with glow) strung high across the map from one long wall to the other.
  function bunting(b, def, x, cols, glow) {
    const hz = def.hz;
    nb(b, x, 0, 0.05, 2 * hz, 0.04, [0.12, 0.12, 0.14], 6.32);
    let i = 0;
    for (let z = -hz + 1; z < hz - 0.5; z += 1.3, i++) {
      const drop = 0.08 + 0.3 * Math.sin((z + hz) / (2 * hz) * Math.PI);       // the line sags a little in the middle
      nb(b, x, z, 0.05, 0.05, drop, [0.12, 0.12, 0.14], 6.32 - drop);
      if (glow) nb(b, x, z, 0.24, 0.24, 0.24, cols[i % cols.length], 6.08 - drop, glow);
      else { nb(b, x, z, 0.05, 0.6, 0.3, cols[i % cols.length], 6.02 - drop); nb(b, x, z, 0.05, 0.3, 0.22, cols[i % cols.length], 5.8 - drop); }
    }
  }

  TR.MAPS = [
    {
      id: 'crateyard', name: 'Crate Yard', desc: 'A sunny shipping yard. Long lanes, lots of cover.',
      hx: 34, hz: 21, seed: 7,
      bases: [{ x: -28, z: 0 }, { x: 28, z: 0 }], spawns: spawnsAt(31.5, SPAWN_Z),
      pads: [], // no teleporters in matches
      pal: { ground: [0.62, 0.6, 0.56], wall: [0.44, 0.47, 0.53] },
      env: { skyTop: [0.3, 0.58, 0.95], fog: [0.8, 0.88, 0.96], sun: [0.45, 0.82, 0.35], sunCol: [0.78, 0.74, 0.66], amb: [0.5, 0.53, 0.6], fogD: 0.011, weather: 'dust' },
      build(b) {
        const orange = [0.9, 0.5, 0.2], teal = [0.2, 0.6, 0.62], yellow = [0.92, 0.76, 0.25], wood = [0.72, 0.55, 0.35], steel = [0.5, 0.54, 0.6];
        const line = [0.96, 0.84, 0.25], white = [0.92, 0.92, 0.9], tar = [0.42, 0.41, 0.39], black = [0.14, 0.14, 0.16], red = [0.78, 0.22, 0.2], blue = [0.25, 0.42, 0.78];
        const hx = this.hx, hz = this.hz;
        b.sym(-23.5, 0, 1, 7, 2.6, teal);                 // wall in front of each base
        nsym(b, -23.5, 0, 1.06, 7.06, 0.3, line, 1.1); nsym(b, -23.5, 0, 1.1, 7.1, 0.14, dk(teal, 0.6), 2.46);
        crate(b, -27, -9, 2, 2, 2, wood); crate(b, -27, 9, 2, 2, 2, wood);
        container(b, -14, -10, 7, 2.6, 2.6, orange, true); // shipping containers (this one stands open: walk through it)
        container(b, -14, 10, 2.6, 7, 2.6, yellow);
        container(b, 0, -7.5, 2.6, 7, 2.8, teal);         // centre divider with a gap in the middle
        crate(b, 0, 0, 2, 2, 1.1, wood);
        crate(b, -7, 3, 2, 2, 2, wood);
        crate(b, -6, -14, 2, 2, 2, wood); crate(b, -6, -16, 2, 2, 3.6, wood);
        crate(b, -19, 12, 2, 2, 2, wood); crate(b, -19, 14, 2, 2, 1.1, wood);
        b.sym(-18, -4, 3, 1, 1.2, yellow);                // road barrier
        nsym(b, -18, -4, 3.05, 1.05, 0.22, black, 0.5); nsym(b, -18, -4, 3.3, 1.3, 0.12, dk(yellow, 0.6), 0);
        // lookout platform with stairs and a handrail
        // (the yard office is underneath it: a door, two windows and a desk)
        b.rnd(); b.rnd();
        const P = symP(b, [0.6, 0.82, 0.95]);
        shell(P, 9, -18.5, 6, 5, 1.95, steel, { rt: 0.25, eave: 0.05, roof: steel, dw: 1.4, sill: 0.8, wh: 0.8, win: (ax, c0) => (ax === 'x' ? c0 > -18.5 : c0 < 9) });
        P.S(7.6, -20.35, 1.6, 0.6, 0.8, wood); P.D(7.6, -20.35, 1.7, 0.7, 0.06, dk(wood, 0.7), 0.8); P.D(7.3, -20.3, 0.5, 0.36, 0.3, black, 0.86); P.D(7.3, -20.12, 0.44, 0.02, 0.24, [0.4, 0.8, 1], 0.9, 0.8);
        P.D(9.5, -18.3, 2.4, 1.6, 0.02, dk(blue, 0.8)); P.D(9, -18.5, 0.5, 0.5, 0.06, [1, 0.95, 0.75], 1.88, 1); P.D(9.5, -15.6, 1.8, 0.5, 0.03, line);
        P.D(10.24, -15.38, 0.06, 1.2, 1.9, dk(steel, 0.6), 0);   // the door, standing open
        b.sym(-12.35, 18.5, 0.7, 3, 1.65, steel); b.sym(-13.05, 18.5, 0.7, 3, 1.1, steel); b.sym(-13.75, 18.5, 0.7, 3, 0.55, steel);
        nsym(b, -9, 18.5, 6.1, 5.1, 0.12, line, 2.08);
        for (let x = -12; x <= -6; x += 2) nsym(b, x, 16.05, 0.1, 0.1, 0.95, dk(steel, 0.7), 2.2);
        nsym(b, -9, 16.05, 6.1, 0.08, 0.08, dk(steel, 0.7), 3.1); nsym(b, -9, 16.05, 6.1, 0.06, 0.06, dk(steel, 0.7), 2.65);
        nsym(b, -6.05, 18.5, 0.08, 5, 0.08, dk(steel, 0.7), 3.1); nsym(b, -6.05, 16.9, 0.1, 0.1, 0.95, dk(steel, 0.7), 2.2); nsym(b, -6.05, 18.9, 0.1, 0.1, 0.95, dk(steel, 0.7), 2.2);
        // paint on the ground: centre line, dashed lanes, hazard boxes, stains and drain covers
        nb(b, 0, 0, 0.25, 2 * hz, 0.02, line);
        for (let x = -30; x <= 30; x += 4) { nb(b, x, 3.6, 2, 0.16, 0.02, white); nb(b, x, -3.6, 2, 0.16, 0.02, white); }
        nsym(b, -21.3, 0, 0.3, 11, 0.045, line); nsym(b, -11, 15.2, 9, 0.2, 0.02, line); nsym(b, -11, -5.5, 0.2, 5, 0.02, white);
        for (let i = 0; i < 5; i++) nsym(b, -24.6 + i * 0.9, -13, 0.45, 3, 0.02, i % 2 ? black : line);
        nsym(b, -10, -3, 2.4, 1.6, 0.015, tar); nsym(b, -3, 9, 1.8, 2.6, 0.015, tar); nsym(b, -22, 6, 1.5, 1.2, 0.015, tar); nsym(b, -15, -17, 2.6, 1.4, 0.015, tar);
        nsym(b, -16, 6, 1, 1, 0.03, [0.3, 0.31, 0.33]); nsym(b, -4, -3, 1, 1, 0.03, [0.3, 0.31, 0.33]);
        // small things lying about: pallets, cones and barrels pushed against the walls
        nsym(b, -30, 17, 1.4, 1.4, 0.16, wood); nsym(b, -30, 17, 1.4, 1.4, 0.16, dk(wood, 0.85), 0.2); nsym(b, -3, 19.6, 1.4, 1.4, 0.16, wood);
        for (const p of [[-16, 20.3], [-17, 20.3], [-25, -20.3], [-2, -20.3], [-1, -20.3]]) { nsym(b, p[0], p[1], 0.7, 0.7, 1.05, p[0] % 2 ? red : blue); nsym(b, p[0], p[1], 0.74, 0.74, 0.08, black, 0.3); nsym(b, p[0], p[1], 0.74, 0.74, 0.08, black, 0.75); }
        for (const p of [[-21.3, 5.8], [-21.3, -5.8], [-12, 15.6]]) { nsym(b, p[0], p[1], 0.36, 0.36, 0.06, black); nsym(b, p[0], p[1], 0.24, 0.24, 0.5, orange, 0.06); nsym(b, p[0], p[1], 0.26, 0.26, 0.1, white, 0.3); }
        wallTrim(b, this, { band: orange, bandY: 1.0, bandH: 0.4, skirt: dk(this.pal.wall, 0.6), lamp: [1, 0.95, 0.75] });
        // outside the walls: stacks of containers and two gantry cranes
        const cols = [orange, teal, yellow, red, blue];
        for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
          const n = 2 + ((i * 7 + (s > 0 ? 3 : 0)) % 3);
          for (let k = 0; k < n; k++) nb(b, -36 + i * 9 + (k % 2) * 0.5, s * (hz + 5.5), 7.5, 2.8, 2.5, cols[(i + k + (s > 0 ? 2 : 0)) % 5], k * 2.6);
        }
        for (const s of [-1, 1]) {
          const z = s * (hz + 12), cx = s * 12;
          nb(b, cx - 10, z, 0.9, 0.9, 20, yellow); nb(b, cx + 10, z, 0.9, 0.9, 20, yellow); nb(b, cx, z, 24, 1.2, 1.4, yellow, 19);
          nb(b, cx + 3, z, 2.4, 2, 1.8, dk(yellow, 0.6), 17.2); nb(b, cx + 3, z, 0.12, 0.12, 7, black, 10.2); nb(b, cx + 3, z, 7.5, 2.8, 2.5, s > 0 ? teal : orange, 7.7);
        }
        // ---- more detail ----
        // numbered dock doors in the long walls, with a roller shutter and a yellow frame under each number
        const door = [0.56, 0.58, 0.63], green = [0.3, 0.5, 0.24];
        [['n', -18, 'DOCK 1'], ['n', 22, 'DOCK 2'], ['s', 14, 'DOCK 3'], ['s', -26, 'DOCK 4']].forEach((d) => {
          const s = d[0] === 'n' ? -1 : 1, x = d[1];
          wallText(b, this, d[2], d[0], x, 3.7, 0.26, white, 0.45);
          nb(b, x, s * (hz - 0.05), 5, 0.07, 3.0, door, 0);
          for (let y = 0.35; y < 3; y += 0.42) nb(b, x, s * (hz - 0.09), 5, 0.03, 0.05, dk(door, 0.7), y);
          nb(b, x - 2.6, s * (hz - 0.08), 0.22, 0.12, 3.2, line, 0); nb(b, x + 2.6, s * (hz - 0.08), 0.22, 0.12, 3.2, line, 0); nb(b, x, s * (hz - 0.08), 5.4, 0.12, 0.22, line, 3.0);
          for (let i = 0; i < 6; i++) nb(b, x - 2.25 + i * 0.9, s * (hz - 1), 0.5, 0.9, 0.02, i % 2 ? black : line);   // hazard stripes on the floor
          nb(b, x + 3.2, s * (hz - 0.12), 0.3, 0.14, 0.5, [0.2, 0.75, 0.3], 1.6, 0.8);                                  // green door light
        });
        // a pipe along each long wall with brackets and red valves
        for (const s of [-1, 1]) {
          nb(b, 0, s * (hz - 0.16), 2 * hx, 0.16, 0.16, dk(steel, 0.75), 4.9);
          for (let x = -hx + 8; x < hx; x += 8) nb(b, x, s * (hz - 0.12), 0.12, 0.22, 0.3, black, 4.83);
          for (const x of [-6, 22]) { nb(b, s * x, s * (hz - 0.3), 0.34, 0.1, 0.34, red, 4.8); nb(b, s * x, s * (hz - 0.2), 0.08, 0.2, 0.08, black, 4.93); }
        }
        // things left on top of the containers
        nsym(b, -15.6, -10, 1.6, 1.4, 0.5, blue, 2.6); nsym(b, -15.6, -10, 1.7, 0.1, 0.52, black, 2.6); nsym(b, -12.3, -10.3, 0.9, 0.9, 0.28, black, 2.6); nsym(b, -12.3, -10.3, 0.4, 0.4, 0.3, [0.3, 0.3, 0.32], 2.6);
        nsym(b, -14, 8.2, 1.4, 1.2, 0.6, wood, 2.6); nsym(b, -14, 8.2, 1.5, 1.3, 0.08, dk(wood, 0.7), 3.12); nsym(b, -14.2, 11.6, 0.8, 0.8, 0.2, [0.75, 0.68, 0.5], 2.6);
        nsym(b, 0, -9, 1.2, 1.2, 0.45, red, 2.8); nsym(b, 0.1, -6.2, 0.7, 0.7, 0.7, blue, 2.8);
        // weeds growing along the foot of the walls, puddles and tyre tracks
        for (let i = 0; i < 30; i++) {
          const x = -hx + 1 + b.rnd() * (2 * hx - 2), z = (b.rnd() < 0.5 ? -1 : 1) * (hz - 0.22), h = 0.2 + b.rnd() * 0.3;
          nb(b, x, z, 0.14, 0.14, h, dk(green, 0.85 + b.rnd() * 0.4)); nb(b, x + 0.16, z, 0.1, 0.12, h * 0.6, green); nb(b, x - 0.13, z + 0.02, 0.1, 0.1, h * 0.75, dk(green, 1.2));
        }
        nsym(b, -26, 14, 2.4, 1.5, 0.012, [0.36, 0.44, 0.56]); nsym(b, -25.3, 14.6, 1.2, 1.1, 0.012, [0.36, 0.44, 0.56]); nsym(b, -8, -8.6, 1.8, 1.2, 0.012, [0.36, 0.44, 0.56]);
        nsym(b, -12, -1.6, 14, 0.14, 0.012, dk(tar, 0.8)); nsym(b, -12, -0.6, 14, 0.14, 0.012, dk(tar, 0.8));
        // bunting strung across the yard, and the team signs behind each spawn
        for (const x of [-20, -7, 7, 20]) bunting(b, this, x, [orange, teal, yellow, red, blue, white]);
        teamSigns(b, this, 3.3);
        clouds(b, 16, [1, 1, 1], 32);
      }
    },
    {
      id: 'neonruins', name: 'Neon Ruins', desc: 'Glowing ruins at night. Pillars and tight corners.',
      hx: 32, hz: 22, seed: 21,
      bases: [{ x: -26, z: 0 }, { x: 26, z: 0 }], spawns: spawnsAt(29.5, SPAWN_Z),
      pads: [], // no teleporters in matches
      pal: { ground: [0.24, 0.22, 0.36], wall: [0.3, 0.28, 0.44] },
      env: { skyTop: [0.04, 0.03, 0.14], fog: [0.17, 0.09, 0.32], sun: [-0.4, 0.8, 0.45], sunCol: [0.5, 0.52, 0.85], amb: [0.5, 0.45, 0.7], fogD: 0.012, weather: 'sparks', sunDisc: 0 },
      build(b) {
        const stone = [0.42, 0.4, 0.58], dark = [0.3, 0.28, 0.46], cyan = [0.2, 1.0, 0.95], pink = [1.0, 0.25, 0.85], violet = [0.6, 0.35, 1.0], moss = [0.25, 0.5, 0.42];
        const hx = this.hx, hz = this.hz;
        const neon = (x, z, sx, sz, y, c) => b.sym(x, z, sx, sz, 0.14, c, { y, e: 1, solid: false, flat: true });
        // a pillar: the solid shaft, a wide base, a capital and a glowing ring
        const pillar = (x, z, s, h, c) => {
          for (const k of solid(b, x, z, s, s, h, stone)) { nb(b, x * k, z * k, s + 0.5, s + 0.5, 0.3, dk(stone, 0.8)); nb(b, x * k, z * k, s + 0.4, s + 0.4, 0.28, dk(stone, 0.85), h - 0.28); nb(b, x * k, z * k, s + 0.1, s + 0.1, 0.14, c, h * 0.72, 1); nb(b, x * k, z * k, s + 0.06, s + 0.06, 0.5, moss, 0.3); }
        };
        b.sym(-21.5, -5.5, 1.2, 5, 2.8, stone); b.sym(-21.5, 5.5, 1.2, 5, 2.8, stone);
        neon(-21.5, -5.5, 1.3, 5.1, 2.3, cyan); neon(-21.5, 5.5, 1.3, 5.1, 2.3, cyan);
        nsym(b, -21.5, -5.5, 1.4, 5.2, 0.2, dk(stone, 0.75), 2.6); nsym(b, -21.5, 5.5, 1.4, 5.2, 0.2, dk(stone, 0.75), 2.6);
        pillar(-14, -12, 2, 5, pink); pillar(-14, 12, 2, 5, pink);
        pillar(-8, -4, 2, 5, cyan); pillar(-8, 6, 2, 5, cyan);
        b.sym(-4, -14, 1.2, 9, 3, stone);
        neon(-4, -14, 1.3, 9.1, 2.5, pink); nsym(b, -4, -14, 1.4, 9.2, 0.2, dk(stone, 0.75), 2.8);
        b.box(0, 0, 9, 9, 0.5, dark);                    // raised centre stage
        for (const s of [-1, 1]) { nb(b, 0, s * 4.5, 9.1, 0.12, 0.08, cyan, 0.46, 0.9); nb(b, s * 4.5, 0, 0.12, 9.1, 0.08, cyan, 0.46, 0.9); }
        pillar(0, 0, 2, 3.4, cyan);
        b.box(0, 0, 2.1, 2.1, 0.2, cyan, { y: 3.4, e: 1, solid: false, flat: true });
        nb(b, 0, 0, 0.5, 0.5, 9, cyan, 3.6, 0.6);        // a beam of light rising from the centre
        b.sym(-3.5, -3.5, 1, 1, 4, stone); b.sym(-3.5, 3.5, 1, 1, 4, stone);
        nsym(b, -3.5, -3.5, 1.3, 1.3, 0.22, dk(stone, 0.8), 3.8); nsym(b, -3.5, 3.5, 1.3, 1.3, 0.22, dk(stone, 0.8), 3.8);
        nsym(b, -3.5, -3.5, 1.06, 1.06, 0.1, pink, 2.9, 1); nsym(b, -3.5, 3.5, 1.06, 1.06, 0.1, pink, 2.9, 1);
        b.sym(-13, 2, 1, 5, 1.2, dark); nsym(b, -13, 2, 1.06, 5.06, 0.08, violet, 1.14, 0.8);
        b.sym(-18, -16, 4, 1, 1.2, dark); nsym(b, -18, -16, 4.06, 1.06, 0.08, violet, 1.14, 0.8);
        b.sym(-10, 16, 1, 4, 2.6, stone); nsym(b, -10, 16, 1.1, 4.1, 0.12, cyan, 2.0, 1);
        // a shrine in a corner on each side: walk in through the door, or break a window of neon glass and climb in
        {
          const P = symP(b, [0.3, 0.95, 1]);
          shell(P, -24.5, -17, 5, 5, 3, stone, { roof: dark, eave: 0.2, dw: 1.4, ww: 1, sill: 0.9, wh: 1.9, cols: (L, c, ax) => (ax === 'z' ? [c] : [c - 1.6, c + 1.6]) });
          P.D(-24.5, -17, 5.5, 5.5, 0.12, pink, 2.86, 1); P.D(-24.5, -14.42, 1.7, 0.1, 0.12, cyan, 2.36, 1);
          P.S(-24.5, -18.7, 1, 0.8, 0.9, dark); P.D(-24.5, -18.7, 0.5, 0.4, 0.5, cyan, 0.95, 1); P.D(-24.5, -18.7, 1.1, 0.9, 0.08, violet, 0.84, 0.9);
          P.D(-24.5, -16.6, 2.6, 2.6, 0.02, dk(violet, 0.5)); P.D(-24.5, -16.6, 1.6, 1.6, 0.025, dk(cyan, 0.5), 0, 0.5);
          P.D(-24.5, -17, 0.4, 0.4, 0.08, pink, 2.9, 1);
        }
        // glowing lines and rune tiles set into the floor
        nsym(b, -12, 0, 14, 0.12, 0.02, pink, 0, 0.8); nsym(b, -19, 0, 0.12, 9, 0.02, pink, 0, 0.8);
        for (const s of [-1, 1]) { nb(b, 0, s * 6.2, 12.4, 0.1, 0.02, violet, 0, 0.7); nb(b, s * 6.2, 0, 0.1, 12.4, 0.02, violet, 0, 0.7); }
        for (let i = 0; i < 16; i++) { const x = -29 + b.rnd() * 26, z = -20 + b.rnd() * 40; nsym(b, Math.round(x) + 0.5, Math.round(z) + 0.5, 0.7, 0.7, 0.02, i % 3 ? violet : cyan, 0, 0.45); }
        // broken stones on the ground (too low to block anything)
        for (let i = 0; i < 14; i++) { const x = -29 + b.rnd() * 27, z = -20 + b.rnd() * 40, s = 0.3 + b.rnd() * 0.5; nsym(b, x, z, s, s * 0.8, 0.12 + b.rnd() * 0.12, dk(stone, 0.7 + b.rnd() * 0.2)); }
        wallTrim(b, this, { band: pink, bandY: 4.6, bandH: 0.14, bandE: 1, skirt: cyan, skirtH: 0.1, skirtE: 0.8 });
        // outside: dark towers with lit windows, a moon and stars
        for (let i = 0; i < 14; i++) {
          const side = i % 2 ? 1 : -1, x = -38 + i * 6 + b.rnd() * 3, z = side * (hz + 7 + b.rnd() * 9), w = 4 + b.rnd() * 4, h = 12 + b.rnd() * 16, c = i % 3 ? cyan : pink;
          nb(b, x, z, w, w, h, [0.1, 0.09, 0.2]);
          for (let y = 7.5; y < h - 1; y += 2.2) nb(b, x, z - side * (w / 2 + 0.03), w * 0.7, 0.06, 0.5, c, y, 0.9);
        }
        for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = -18 + i * 12, h = 14 + b.rnd() * 12; nb(b, s * (hx + 9 + b.rnd() * 6), z, 5, 5, h, [0.1, 0.09, 0.2]); nb(b, s * (hx + 6.4), z, 0.06, 3.4, 0.5, i % 2 ? pink : cyan, h * 0.6, 0.9); }
        // ---- more detail ----
        // glowing writing on the long walls
        wallText(b, this, 'NEON', 'n', gapNear(hx, -12), 2.7, 0.3, cyan, 1); wallText(b, this, 'RUINS', 's', gapNear(hx, 12), 2.7, 0.3, pink, 1);
        wallText(b, this, 'ZONE 9', 'n', gapNear(hx, 12), 2.7, 0.22, violet, 0.9); wallText(b, this, 'ZONE 9', 's', gapNear(hx, -12), 2.7, 0.22, violet, 0.9);
        // vines hanging down the walls
        for (let i = 0; i < 46; i++) {
          const s = i % 2 ? 1 : -1, x = -hx + 1 + b.rnd() * (2 * hx - 2), len = 0.8 + b.rnd() * 2.8, w = 0.1 + b.rnd() * 0.12;
          nb(b, x, s * (hz - 0.05), w, 0.06, len, dk(moss, 0.8 + b.rnd() * 0.5), 6 - len);
          nb(b, x + 0.1, s * (hz - 0.07), 0.2, 0.08, 0.16, moss, 6 - len * 0.5); nb(b, x - 0.08, s * (hz - 0.07), 0.18, 0.08, 0.14, dk(moss, 1.25), 6 - len * 0.85);
        }
        // crystals growing at the foot of the walls
        for (let i = 0; i < 9; i++) {
          const x = -29 + b.rnd() * 27, z = (i % 2 ? 1 : -1) * (hz - 0.32), c = i % 3 ? cyan : pink;
          nsym(b, x, z, 0.24, 0.24, 0.7 + b.rnd() * 0.7, c, 0, 0.85); nsym(b, x + 0.28, z + 0.04, 0.18, 0.18, 0.35 + b.rnd() * 0.4, c, 0, 0.85); nsym(b, x - 0.24, z, 0.16, 0.16, 0.25 + b.rnd() * 0.3, dk(c, 0.8), 0, 0.7);
        }
        // lanterns floating high above the ruins
        for (let i = 0; i < 11; i++) {
          const x = -27 + b.rnd() * 22, z = -19 + b.rnd() * 38, y = 5.6 + b.rnd() * 2.2, c = i % 2 ? pink : cyan;
          nsym(b, x, z, 0.36, 0.36, 0.42, c, y, 1); nsym(b, x, z, 0.46, 0.46, 0.08, [0.12, 0.1, 0.22], y + 0.42); nsym(b, x, z, 0.46, 0.46, 0.08, [0.12, 0.1, 0.22], y - 0.08); nsym(b, x, z, 0.05, 0.05, 0.3, [0.12, 0.1, 0.22], y + 0.5);
        }
        // cracks and moss on the old floor
        for (let i = 0; i < 14; i++) { const x = -29 + b.rnd() * 27, z = -20 + b.rnd() * 40, l = 0.8 + b.rnd() * 1.8; if (i % 2) nsym(b, x, z, l, 0.07, 0.012, [0.12, 0.11, 0.2]); else nsym(b, x, z, 0.07, l, 0.012, [0.12, 0.11, 0.2]); }
        for (let i = 0; i < 10; i++) nsym(b, -29 + b.rnd() * 27, -20 + b.rnd() * 40, 0.8 + b.rnd() * 1.2, 0.6 + b.rnd() * 1, 0.014, dk(moss, 0.7));
        for (const x of [-22, -11, 11, 22]) bunting(b, this, x, [cyan, pink, violet], 1);
        teamSigns(b, this, 2.6, 0.9);
        nb(b, -24, -52, 9, 1, 9, [1, 0.96, 0.82], 34, 1);
        for (let i = 0; i < 70; i++) { const a = b.rnd() * 6.283, r = 20 + b.rnd() * 60; nb(b, Math.cos(a) * r, Math.sin(a) * r, 0.3, 0.3, 0.3, [1, 1, 1], 40 + b.rnd() * 30, 1); }
      }
    },
    {
      id: 'frostoutpost', name: 'Frost Outpost', desc: 'A snowy base with a control room in the middle.', only: 'xmas',
      hx: 36, hz: 18, seed: 33,
      bases: [{ x: -30, z: 0 }, { x: 30, z: 0 }], spawns: spawnsAt(33.5, SPAWN_Z),
      pads: [], // no teleporters in matches
      pal: { ground: [0.88, 0.92, 0.97], wall: [0.5, 0.58, 0.68] },
      env: { skyTop: [0.5, 0.7, 0.93], fog: [0.86, 0.92, 0.98], sun: [0.3, 0.85, -0.4], sunCol: [0.62, 0.62, 0.68], amb: [0.6, 0.64, 0.72], fogD: 0.013, weather: 'snow' },
      build(b) {
        const metal = [0.42, 0.5, 0.6], ice = [0.6, 0.85, 0.98], orange = [0.98, 0.55, 0.15], dark = [0.28, 0.33, 0.42], snow = [0.97, 0.98, 1], red = [1, 0.25, 0.2], rock = [0.55, 0.62, 0.74];
        const hx = this.hx, hz = this.hz;
        // snow lying on top of a box
        const cap = (x, z, sx, sz, h) => nsym(b, x, z, sx + 0.14, sz + 0.14, 0.14, snow, h);
        // bunker around each base
        b.sym(-25.5, 0, 1, 5, 2.6, metal); cap(-25.5, 0, 1, 5, 2.6);
        b.sym(-28, -5.5, 6, 1, 2.6, metal); b.sym(-28, 5.5, 6, 1, 2.6, metal); cap(-28, -5.5, 6, 1, 2.6); cap(-28, 5.5, 6, 1, 2.6);
        nsym(b, -24.97, 0, 0.06, 4.6, 0.3, orange, 1.2); nsym(b, -28, -4.97, 5.6, 0.06, 0.16, orange, 2.2, 0.9); nsym(b, -28, 4.97, 5.6, 0.06, 0.16, orange, 2.2, 0.9);
        // control room in the centre with four doors
        for (let i = 0; i < 8; i++) b.rnd();
        const P = symP(b, [0.55, 0.8, 0.95]);
        wallRun(P, 'x', -5, 1, -6.5, 6.5, 0, 3.2, dark, [{ a: 0, w: 3, y: 0, h: 3.2 }, { a: -3.75, w: 1.8, y: 0.85, h: 1.85, glass: true }, { a: 3.75, w: 1.8, y: 0.85, h: 1.85, glass: true }]);
        wallRun(P, 'z', -6, 1, -4.5, 4.5, 0, 3.2, dark, [{ a: 0, w: 3, y: 0, h: 3.2 }, { a: -3, w: 1.5, y: 0.85, h: 1.85, glass: true }, { a: 3, w: 1.5, y: 0.85, h: 1.85, glass: true }]);
        b.box(0, 0, 13.2, 11.2, 0.25, dk(dark, 0.9), { y: 3.2, flat: true }); nb(b, 0, 0, 13.3, 11.3, 0.14, snow, 3.45);   // the roof
        for (const q of [[-3.5, -2.6], [3.5, -2.6], [-3.5, 2.6], [3.5, 2.6]]) nb(b, q[0], q[1], 0.6, 0.6, 0.06, [1, 0.95, 0.8], 3.13, 1);   // ceiling lamps
        b.sym(-3.75, -5, 4.6, 1.1, 0.14, orange, { y: 2.7, e: 1, solid: false, flat: true });
        b.sym(3.75, -5, 4.6, 1.1, 0.14, orange, { y: 2.7, e: 1, solid: false, flat: true });
        cap(-3.75, -5, 4.5, 1, 3.2); cap(3.75, -5, 4.5, 1, 3.2); cap(-6, -3.25, 1, 3.5, 3.2); cap(-6, 3.25, 1, 3.5, 3.2);
        nb(b, 0, 0, 10, 8, 0.02, [0.5, 0.56, 0.66]);     // metal floor inside the control room
        b.box(0, 0, 2, 2, 1.2, orange);
        nb(b, 0, 0, 2.1, 2.1, 0.1, dark, 1.1); nb(b, 0, 0, 0.16, 0.16, 5.5, metal, 1.2); nb(b, 0, 0, 1.4, 0.1, 0.1, metal, 5.2); nb(b, 0, 0, 0.1, 1.4, 0.1, metal, 4.4); nb(b, 0, 0, 0.3, 0.3, 0.3, red, 6.7, 1);
        b.sym(-14, -8, 3, 3, 2.2, ice); b.sym(-14, 7, 2, 4, 2.2, ice);
        nsym(b, -14, -8, 2.2, 2.2, 0.5, [0.8, 0.94, 1], 2.2); nsym(b, -14, -8, 1.2, 1.2, 0.5, [0.9, 0.98, 1], 2.7); nsym(b, -14, 7, 1.4, 3, 0.45, [0.8, 0.94, 1], 2.2);
        b.sym(-19, -13, 2, 2, 1.2, orange); nsym(b, -19, -13, 2.06, 2.06, 0.16, dark, 0.5); cap(-19, -13, 2, 2, 1.2);
        b.sym(-10, 13, 4, 1.2, 1.2, metal); cap(-10, 13, 4, 1.2, 1.2);
        b.sym(-20, 3, 1.2, 4, 2.4, metal); cap(-20, 3, 1.2, 4, 2.4); nsym(b, -20, 3, 1.26, 4.06, 0.25, orange, 1.0);
        // watchtower with stairs and a rail
        // (a guard hut underneath it)
        b.rnd(); b.rnd();
        shell(P, -8, -15, 4, 4, 1.95, metal, { rt: 0.25, eave: 0.05, roof: metal, dw: 1.4, ww: 0.7, sill: 0.9, wh: 0.7, cols: (L, c, ax) => (ax === 'x' ? [c - 1.35] : [c]), win: (ax, c0) => (ax === 'x' ? c0 > -15 : c0 < -8) });
        P.D(-8, -15, 2.2, 2, 0.02, dk(orange, 0.7)); P.D(-8, -15, 0.5, 0.5, 0.06, [1, 0.95, 0.8], 1.88, 1); P.S(-8.9, -16.45, 1.2, 0.5, 0.7, dark); P.D(-8.9, -16.45, 0.5, 0.3, 0.3, orange, 0.7, 0.6);
        P.D(-6.76, -12.38, 0.06, 1.2, 1.9, dk(metal, 0.6), 0);   // the door, standing open
        b.sym(-5.65, -15, 0.7, 3, 1.65, metal); b.sym(-4.95, -15, 0.7, 3, 1.1, metal); b.sym(-4.25, -15, 0.7, 3, 0.55, metal);
        nsym(b, -8, -15, 4.1, 4.1, 0.12, orange, 2.08);
        for (const p of [[-10, -17], [-10, -13], [-6, -17], [-8, -17], [-10, -15]]) nsym(b, p[0] * 0.995, p[1] * 0.995, 0.1, 0.1, 0.95, dark, 2.2);
        nsym(b, -9.95, -15, 0.08, 4, 0.08, dark, 3.1); nsym(b, -8, -16.95, 4, 0.08, 0.08, dark, 3.1);
        // snow drifts, tracks and ice patches on the ground (all flat enough to walk over)
        for (let i = 0; i < 18; i++) { const x = -34 + b.rnd() * 34, z = (b.rnd() < 0.5 ? -1 : 1) * (hz - 0.6 - b.rnd() * 1.2), w = 2 + b.rnd() * 3; nsym(b, x, z, w, 1.6, 0.16, snow); nsym(b, x + 0.3, z, w * 0.55, 1, 0.12, snow, 0.16); }
        for (let i = 0; i < 10; i++) nsym(b, -30 + b.rnd() * 28, -15 + b.rnd() * 30, 1.5 + b.rnd() * 2, 1 + b.rnd() * 1.6, 0.015, [0.74, 0.88, 0.98]);
        for (let x = -24; x <= -8; x += 1.3) { nsym(b, x, 1.1 + Math.sin(x) * 0.3, 0.5, 0.22, 0.012, [0.78, 0.83, 0.9]); nsym(b, x + 0.65, 0.6 + Math.sin(x) * 0.3, 0.5, 0.22, 0.012, [0.78, 0.83, 0.9]); }
        nsym(b, -11, 0, 0.2, 2 * hz - 2, 0.015, orange);
        wallTrim(b, this, { band: orange, bandY: 0.5, bandH: 0.3, skirt: snow, skirtH: 0.3, lamp: [0.8, 0.95, 1] });
        nb(b, 0, hz + 0.5, 2 * hx + 2.4, 1.4, 0.16, snow, 6.3); nb(b, 0, -hz - 0.5, 2 * hx + 2.4, 1.4, 0.16, snow, 6.3);
        // outside: pine trees, a radio mast and mountains
        for (let i = 0; i < 20; i++) { const s = i % 2 ? 1 : -1; pine(b, -40 + i * 4.2 + b.rnd() * 2, s * (hz + 4 + b.rnd() * 7), 1.4 + b.rnd() * 0.7); }
        for (const s of [-1, 1]) for (let i = 0; i < 4; i++) pine(b, s * (hx + 4 + b.rnd() * 6), -15 + i * 10 + b.rnd() * 3, 1.4 + b.rnd() * 0.7);
        nb(b, 20, -hz - 6, 0.5, 0.5, 20, dark); nb(b, 20, -hz - 6, 3, 0.2, 0.2, dark, 16); nb(b, 20, -hz - 6, 2, 0.2, 0.2, dark, 12); nb(b, 20, -hz - 6, 0.5, 0.5, 0.5, red, 20, 1);
        for (let i = 0; i < 9; i++) {
          const a = i * 0.7 + b.rnd() * 0.3, r = 75 + b.rnd() * 20, x = Math.cos(a) * r, z = Math.sin(a) * r, w = 38 + b.rnd() * 22, h = 26 + b.rnd() * 18;
          nb(b, x, z, w, w * 0.8, h * 0.45, rock); nb(b, x, z, w * 0.66, w * 0.52, h * 0.3, dk(rock, 1.12), h * 0.45); nb(b, x, z, w * 0.36, w * 0.3, h * 0.25, snow, h * 0.75);
        }
        // ---- more detail ----
        wallText(b, this, 'OUTPOST 7', 'n', gapNear(hx, 0), 3.4, 0.19, orange, 0.5); wallText(b, this, 'HANGAR B', 's', gapNear(hx, 0), 3.4, 0.2, orange, 0.5);
        wallText(b, this, 'KEEP OUT', 'n', gapNear(hx, -20), 2.2, 0.2, red, 0.4); wallText(b, this, 'KEEP OUT', 's', gapNear(hx, 20), 2.2, 0.2, red, 0.4);
        // icicles hanging under the snowy top of the walls
        for (let x = -hx + 0.6; x < hx; x += 0.55 + b.rnd() * 0.9) for (const s of [-1, 1]) { const len = 0.25 + b.rnd() * 0.9; nb(b, x + b.rnd() * 0.3, s * (hz - 0.07), 0.1, 0.1, len, ice, 6 - len); nb(b, x + 0.02, s * (hz - 0.07), 0.05, 0.05, len * 0.4, [0.9, 0.97, 1], 6 - len * 1.4); }
        // coloured lights strung along the long walls
        const bulbs = [red, [0.3, 0.9, 0.4], [1, 0.85, 0.3], [0.35, 0.6, 1]];
        for (const s of [-1, 1]) {
          nb(b, 0, s * (hz - 0.27), 2 * hx, 0.03, 0.03, dark, 4.5);
          let i = 0;
          for (let x = -hx + 0.8; x < hx; x += 1.25, i++) nb(b, x, s * (hz - 0.27), 0.16, 0.16, 0.18, bulbs[i % 4], 4.3, 1);
        }
        // snowmen standing against the walls
        for (const q of [[-22, -1], [11, -1]]) {
          const x = q[0], z = q[1] * (hz - 0.52), f = -q[1];
          nsym(b, x, z, 0.8, 0.8, 0.8, snow); nsym(b, x, z, 0.6, 0.6, 0.6, snow, 0.8); nsym(b, x, z, 0.44, 0.44, 0.44, snow, 1.4);
          nsym(b, x, z + f * 0.3, 0.09, 0.22, 0.09, orange, 1.57); nsym(b, x - 0.1, z + f * 0.225, 0.07, 0.04, 0.07, [0.1, 0.1, 0.12], 1.68); nsym(b, x + 0.1, z + f * 0.225, 0.07, 0.04, 0.07, [0.1, 0.1, 0.12], 1.68);
          nsym(b, x, z, 0.52, 0.52, 0.06, [0.1, 0.1, 0.12], 1.84); nsym(b, x, z, 0.34, 0.34, 0.3, [0.1, 0.1, 0.12], 1.9); nsym(b, x, z, 0.36, 0.36, 0.07, red, 1.93);
          nsym(b, x - 0.55, z, 0.6, 0.06, 0.06, [0.36, 0.25, 0.16], 1.15); nsym(b, x + 0.55, z, 0.6, 0.06, 0.06, [0.36, 0.25, 0.16], 1.15);
          nsym(b, x, z + f * 0.31, 0.07, 0.04, 0.07, [0.1, 0.1, 0.12], 1.05); nsym(b, x, z + f * 0.31, 0.07, 0.04, 0.07, [0.1, 0.1, 0.12], 1.25);
        }
        // radio aerials and supply boxes on top of the bunkers
        nsym(b, -30, -5.5, 0.08, 0.08, 1.9, dark, 2.74); nsym(b, -30, -5.5, 0.16, 0.16, 0.16, red, 4.6, 1); nsym(b, -30, -5.5, 0.5, 0.06, 0.06, dark, 3.9);
        nsym(b, -27, 5.5, 0.9, 0.7, 0.5, orange, 2.74); nsym(b, -27, 5.5, 0.96, 0.76, 0.1, snow, 3.24); nsym(b, -25.5, 1.2, 0.7, 0.7, 0.45, dark, 2.74); nsym(b, -25.5, 1.2, 0.76, 0.76, 0.08, snow, 3.19);
        // warning stripes on the ground by the control room doors
        for (let i = 0; i < 6; i++) { nsym(b, -1.1 + i * 0.45, -6.4, 0.22, 0.7, 0.014, i % 2 ? dark : orange); nsym(b, -7.4, -1.1 + i * 0.45, 0.7, 0.22, 0.014, i % 2 ? dark : orange); }
        for (const x of [-24, -12, 12, 24]) bunting(b, this, x, [orange, snow, red, [0.35, 0.6, 1]]);
        teamSigns(b, this, 3.2);
        clouds(b, 12, [0.97, 0.98, 1], 34);
      }
    },
    {
      id: 'arena', name: 'Arena', desc: 'A white block arena high up in the clouds.',
      hx: 26, hz: 17, seed: 51,
      bases: [{ x: -21, z: 0 }, { x: 21, z: 0 }], spawns: spawnsAt(23.5, SPAWN_Z),
      pads: [],
      pal: { ground: [0.9, 0.92, 0.96], wall: [0.9, 0.92, 0.97] },
      env: { skyTop: [0.13, 0.36, 0.9], fog: [0.84, 0.9, 0.99], sun: [0.4, 0.85, 0.25], sunCol: [0.36, 0.36, 0.38], amb: [0.8, 0.82, 0.88], fogD: 0.006, weather: 'sparkle' },
      build(b) {
        const W = [0.94, 0.95, 0.98], W2 = [0.86, 0.89, 0.95], edge = [0.6, 0.7, 0.88], blue = [0.35, 0.6, 1.0], grey = [0.7, 0.74, 0.82];
        const hx = this.hx, hz = this.hz;
        // the big block in the middle is a room now: a wide doorway on two sides, a window either side of each, a step outside the other two walls
        {
          const P = oneP(b, [0.62, 0.84, 1]), cuts = [{ a: 0, w: 2, y: 0, h: 2.1 }, { a: -1.75, w: 0.8, y: 0.9, h: 0.9, glass: true }, { a: 1.75, w: 0.8, y: 0.9, h: 0.9, glass: true }];
          wallRun(P, 'x', -1.85, 0.3, -2.5, 2.5, 0, 2.1, W, cuts); wallRun(P, 'x', 1.85, 0.3, -2.5, 2.5, 0, 2.1, W, cuts);
          wallRun(P, 'z', -2.35, 0.3, -1.7, 1.7, 0, 2.1, W, []); wallRun(P, 'z', 2.35, 0.3, -1.7, 1.7, 0, 2.1, W, []);
          P.S(0, 0, 5, 4, 0.3, W, 2.1); P.D(0, 0, 5.1, 4.1, 0.14, edge, 2.26); P.D(0, 0, 4.4, 3.4, 0.02, W2); P.D(0, 0, 4.4, 0.12, 0.025, edge); P.D(0, 0, 0.12, 3.4, 0.025, edge);
          P.D(0, 0, 0.7, 0.7, 0.06, [0.8, 0.92, 1], 2.03, 1);
        }
        block(b, -3.4, 0, 1.8, 2.4, 1.2, W2, edge);
        block(b, -7, -8, 6, 1.6, 1.7, W, edge);            // long low wall
        block(b, -7, 8.5, 1.6, 6, 2.2, W2, edge);
        block(b, -12.5, 2, 3, 3, 2.3, W, edge);            // cube with a step
        block(b, -12.5, -0.25, 3, 1.5, 1.15, W2, edge);
        block(b, -15, -11.5, 4.5, 2.4, 1.2, W2, edge);     // low slab
        block(b, -17.5, 10, 2.6, 2.6, 3.4, W, edge);       // tall tower
        block(b, -18.4, -3.5, 1.4, 4.5, 1.7, W, edge);     // cover in front of each base
        block(b, -2.5, 13, 5, 2, 1.1, W2, edge);
        block(b, -9.5, -15.5, 3, 3, 2.4, W, edge);
        // blue lines on the floor
        for (const s of [-1, 1]) { nb(b, 0, s * 4.2, 11, 0.14, 0.02, blue, 0, 0.3); nb(b, s * 5.5, 0, 0.14, 8.4, 0.02, blue, 0, 0.3); }
        nb(b, 0, 0, 0.16, 2 * hz, 0.015, grey);
        nsym(b, -19.6, 0, 0.2, 2 * hz - 6, 0.045, edge); nsym(b, -11, 12.4, 12, 0.14, 0.02, grey); nsym(b, -11, -4.6, 0.14, 6, 0.02, grey);
        for (let i = 0; i < 7; i++) nsym(b, -25 + i * 0.01, -12 + i * 4, 0.9, 0.9, 0.02, i % 2 ? edge : grey);
        // glowing cubes sitting on top of the tall blocks
        nsym(b, -17.5, 10, 0.8, 0.8, 0.8, blue, 3.4, 0.7); nb(b, 0, 0, 1, 1, 0.3, blue, 2.4, 0.7);
        wallTrim(b, this, { band: blue, bandY: 3.2, bandH: 0.18, bandE: 0.6, skirt: grey, lamp: [1, 1, 1] });
        // the arena floats in the sky: clouds all around it, some level with the walls
        // ---- more detail ----
        // a tile grid on the floor
        for (let x = -24; x <= 24; x += 4) if (x) nb(b, x, 0, 0.06, 2 * hz, 0.012, [0.8, 0.84, 0.92]);
        for (let z = -16; z <= 16; z += 4) nb(b, 0, z, 2 * hx, 0.06, 0.012, [0.8, 0.84, 0.92]);
        // the arena's name on both long walls, a score strip under it
        for (const w of ['n', 's']) { const x = gapNear(hx, 0); wallText(b, this, 'ARENA', w, x, 4.0, 0.3, blue, 0.8); nb(b, x, (w === 'n' ? -1 : 1) * (hz - 0.04), 6.6, 0.06, 0.08, blue, 3.75, 0.8); nb(b, x, (w === 'n' ? -1 : 1) * (hz - 0.04), 6.6, 0.06, 0.08, blue, 5.65, 0.8); }
        wallText(b, this, 'ZONE 1', 'n', gapNear(hx, -16), 1.6, 0.2, grey); wallText(b, this, 'ZONE 2', 'n', gapNear(hx, 14), 1.6, 0.2, grey); wallText(b, this, 'ZONE 3', 's', gapNear(hx, 14), 1.6, 0.2, grey); wallText(b, this, 'ZONE 4', 's', gapNear(hx, -16), 1.6, 0.2, grey);
        // glowing pylons in the four corners
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) { nb(b, sx * (hx - 0.32), sz * (hz - 0.32), 0.5, 0.5, 6.3, W2); nb(b, sx * (hx - 0.32), sz * (hz - 0.32), 0.56, 0.56, 0.2, blue, 5.2, 0.8); nb(b, sx * (hx - 0.32), sz * (hz - 0.32), 0.56, 0.56, 0.2, blue, 2.2, 0.8); nb(b, sx * (hx - 0.32), sz * (hz - 0.32), 0.3, 0.3, 0.9, blue, 6.3, 0.9); }
        // little cubes floating above the arena
        for (let i = 0; i < 9; i++) { const x = -22 + b.rnd() * 20, z = -15 + b.rnd() * 30, y = 6.8 + b.rnd() * 4, q = 0.5 + b.rnd() * 0.7; nsym(b, x, z, q, q, q, i % 3 ? W : W2, y); nsym(b, x, z, q + 0.06, q + 0.06, 0.08, edge, y + q * 0.5); if (i % 2) nsym(b, x, z, q * 0.4, q * 0.4, q * 0.4, blue, y - q * 0.55, 0.8); }
        // panel lines on the big blocks
        nsym(b, -17.5, 10, 2.66, 2.66, 0.06, edge, 1.7); nb(b, 0, 0, 5.06, 4.06, 0.06, edge, 1.2); nsym(b, -12.5, 2, 3.06, 3.06, 0.06, edge, 1.15); nsym(b, -9.5, -15.5, 3.06, 3.06, 0.06, edge, 1.2);
        for (const x of [-13, 13]) bunting(b, this, x, [blue, W, edge]);
        teamSigns(b, this, 3.3, 0.5);
        clouds(b, 22, [1, 1, 1], 8, 32); clouds(b, 14, [1, 1, 1], 30, 20);
        for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4, r = 46 + b.rnd() * 14; nb(b, Math.cos(a) * r, Math.sin(a) * r, 5, 5, 2.4, W, 5 + b.rnd() * 12); }
      }
    }
    ,
    {
      id: 'moonbase', name: 'Moon Base', desc: 'A grey base on the moon under a black sky. Domes, craters and a lander in the middle.',
      hx: 34, hz: 18, seed: 71, ownSky: true,
      bases: [{ x: -28, z: 0 }, { x: 28, z: 0 }], spawns: spawnsAt(31.5, SPAWN_Z),
      pads: [],
      pal: { ground: [0.6, 0.61, 0.66], wall: [0.34, 0.36, 0.42] },
      env: { skyTop: [0.01, 0.01, 0.03], fog: [0.05, 0.05, 0.09], sun: [0.5, 0.7, 0.35], sunCol: [0.92, 0.9, 0.84], amb: [0.46, 0.48, 0.56], fogD: 0.004, sunDisc: 1 },
      build(b) {
        const white = [0.92, 0.93, 0.96], metal = [0.5, 0.54, 0.62], dark = [0.22, 0.24, 0.3], gold = [0.95, 0.75, 0.25], cyan = [0.35, 0.9, 1], red = [1, 0.3, 0.25], rock = [0.48, 0.49, 0.54], dust = [0.5, 0.51, 0.56], panel = [0.16, 0.24, 0.55];
        const hx = this.hx, hz = this.hz;
        // a dome people live in: a stack of smaller and smaller blocks with a lit window band
        const P = symP(b, [0.4, 0.92, 1]);
        const dome = (x, z, w, h, side) => {
          b.rnd(); b.rnd();
          const da = shell(P, x, z, w, w, h - 0.3, white, { side, rt: 0.3, eave: 0, roof: white, dw: 1.4, ww: 1.1, sill: 0.9, wh: 1 }), f = side ? -1 : 1;
          P.D(x, z, w - 1.6, w - 1.6, 0.02, dk(metal, 0.9)); P.D(x, z, 0.6, 0.6, 0.06, cyan, h - 0.37, 1); P.D(da, z + f * (w / 2 + 0.5), 1.6, 1, 0.03, gold);
          P.S(x - w / 2 + 0.75, z - f * (w / 2 - 0.75), 0.8, 0.8, 0.8, metal); P.D(x - w / 2 + 0.75, z - f * (w / 2 - 0.75), 0.5, 0.5, 0.2, cyan, 0.8, 0.8);
          nsym(b, x, z, w * 0.76, w * 0.76, h * 0.34, white, h); nsym(b, x, z, w * 0.46, w * 0.46, h * 0.22, dk(white, 0.94), h * 1.34);
          nsym(b, x, z, w + 0.08, w + 0.08, 0.1, cyan, h - 0.3, 0.8);
          nsym(b, x, z, 0.12, 0.12, 1.3, dark, h * 1.56); nsym(b, x, z, 0.22, 0.22, 0.22, red, h * 1.56 + 1.3, 1);
        };
        dome(-21, -10, 6, 2.6, 0); dome(-20, 10, 5, 2.4, 2);
        // an airlock tunnel in front of each base, and a low wall
        b.sym(-24.5, 0, 1, 5, 2.2, metal); nsym(b, -23.97, 0, 0.06, 4.6, 0.3, gold, 1.1); nsym(b, -24.5, 0, 1.1, 5.1, 0.14, dark, 2.2);
        // the lander in the middle, on four legs
        b.box(0, 0, 3.6, 3.6, 1.5, gold); nb(b, 0, 0, 3.7, 3.7, 0.14, dark, 0.7); nb(b, 0, 0, 2.6, 2.6, 1.5, white, 1.5); nb(b, 0, 0, 2.7, 0.9, 0.5, dark, 2.0, 0.2); nb(b, 0, 0, 1.2, 1.2, 0.7, metal, 3.0);
        nb(b, 0, 0, 0.1, 0.1, 2.2, dark, 3.7); nb(b, 0.5, 0, 1.2, 0.08, 0.7, white, 5.0);
        for (const q of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { nb(b, q[0] * 2.3, q[1] * 2.3, 0.16, 0.16, 1.5, metal, 0); nb(b, q[0] * 2.5, q[1] * 2.5, 0.8, 0.8, 0.1, gold, 0); }
        // two tall sniper perches: in low gravity one jump takes you up there
        b.sym(-7, 6.5, 3, 3, 3.4, metal); nsym(b, -7, 6.5, 3.1, 3.1, 0.14, gold, 3.4); nsym(b, -7, 6.5, 3.06, 3.06, 0.2, cyan, 1.6, 0.7);
        for (const q of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) nsym(b, -7 + q[0] * 1.42, 6.5 + q[1] * 1.42, 0.1, 0.1, 0.9, dark, 3.5);
        nsym(b, -7, 5.08, 2.9, 0.08, 0.08, dark, 4.3); nsym(b, -8.42, 6.5, 0.08, 2.9, 0.08, dark, 4.3);
        // solar panels on posts
        for (const p of [[-13, 3], [-13, -3.2]]) {
          b.sym(p[0], p[1], 4.6, 1.1, 1.5, dark); nsym(b, p[0], p[1], 4.8, 1.9, 0.1, panel, 1.5, 0.15);
          for (let u = -1.8; u <= 1.8; u += 1.2) nsym(b, p[0] + u, p[1], 0.05, 1.92, 0.12, white, 1.5);
        }
        // moon rocks, cargo and fuel tanks
        b.sym(-12, -9, 2.6, 2.2, 1.7, rock); nsym(b, -11.7, -9.2, 1.5, 1.3, 0.6, dk(rock, 1.14), 1.7);
        b.sym(-9, 13.5, 3, 2.2, 2.0, rock); nsym(b, -9.3, 13.3, 1.8, 1.3, 0.7, dk(rock, 1.14), 2.0);
        b.sym(-15.5, 15, 1.7, 1.7, 1.1, rock); b.sym(-3.5, -9.5, 1.8, 1.6, 1.3, rock); b.sym(-17, 4.5, 1.4, 1.5, 1.0, rock);
        crate(b, -5, -14.5, 2, 2, 1.5, white); crate(b, 5, 14.5, 2, 2, 1.5, white); crate(b, -3.2, -14.9, 1.3, 1.3, 1.0, gold); crate(b, 3.2, 14.9, 1.3, 1.3, 1.0, gold);
        b.sym(-16, -15.5, 3.4, 1.7, 1.7, white); nsym(b, -16, -15.5, 0.5, 1.76, 1.76, red, 0); nsym(b, -14.6, -15.5, 0.4, 0.4, 0.5, metal, 1.7);
        // a parked rover
        b.sym(-18.5, -3.4, 2.6, 1.6, 0.9, white, { y: 0.35 }); nsym(b, -18.2, -3.4, 1.2, 1.3, 0.6, [0.4, 0.7, 0.9], 1.25, 0.3); nsym(b, -19.4, -3.4, 0.08, 0.08, 1.3, dark, 1.25); nsym(b, -19.4, -3.4, 0.6, 0.6, 0.08, metal, 2.5);
        for (const q of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) nsym(b, -18.5 + q[0] * 0.9, -3.4 + q[1] * 0.86, 0.6, 0.3, 0.6, dark, 0);
        // craters, dust and footprints on the ground
        for (const p of [[-10, 8, 6], [-26, -13, 5], [-4, -5, 4], [-16, 10, 3.4], [-29, 12, 4], [-8, -1, 2.6]]) { nsym(b, p[0], p[1], p[2], p[2] * 0.8, 0.03, dk(dust, 0.84)); nsym(b, p[0] + 0.15, p[1] + 0.1, p[2] * 0.74, p[2] * 0.56, 0.045, dk(dust, 0.7)); nsym(b, p[0] - 0.2, p[1] - 0.15, p[2] * 0.4, p[2] * 0.3, 0.06, dk(dust, 0.6)); }
        for (let i = 0; i < 26; i++) nsym(b, -32 + b.rnd() * 32, -17 + b.rnd() * 34, 1 + b.rnd() * 2.4, 0.8 + b.rnd() * 1.8, 0.015, dk(dust, 0.86 + b.rnd() * 0.3));
        for (let x = -23; x <= -4; x += 0.9) nsym(b, x, -1.2 + Math.sin(x * 0.6) * 0.8 + (Math.round(x / 0.9) % 2 ? 0.22 : -0.22), 0.34, 0.16, 0.012, dk(dust, 0.72));
        for (let i = 0; i < 14; i++) nsym(b, -31 + b.rnd() * 30, -16 + b.rnd() * 32, 0.3 + b.rnd() * 0.3, 0.3 + b.rnd() * 0.3, 0.16 + b.rnd() * 0.2, rock);
        // a flag by the lander
        nb(b, 3.4, 2.6, 0.08, 0.08, 2.6, white, 0); nb(b, 4.0, 2.6, 1.1, 0.05, 0.7, cyan, 1.8, 0.3);
        wallTrim(b, this, { band: cyan, bandY: 0.5, bandH: 0.22, bandE: 0.8, skirt: dark, skirtH: 0.3, lamp: [0.8, 0.95, 1] });
        teamSigns(b, this, 3.3, 0.5);
        wallText(b, this, 'MOON BASE', 'n', gapNear(hx, 0), 3.2, 0.3, cyan, 0.9);
        // outside: grey hills, a radio dish, the stars and the Earth
        for (let i = 0; i < 12; i++) {
          const a = i * 0.53 + b.rnd() * 0.2, r = 62 + b.rnd() * 26, x = Math.cos(a) * r, z = Math.sin(a) * r, w = 30 + b.rnd() * 24, h = 8 + b.rnd() * 14;
          nb(b, x, z, w, w * 0.8, h * 0.5, dk(dust, 0.8)); nb(b, x + 2, z - 1, w * 0.6, w * 0.5, h * 0.35, dk(dust, 0.92), h * 0.5); nb(b, x + 4, z - 2, w * 0.3, w * 0.26, h * 0.25, dust, h * 0.85);
        }
        nb(b, -18, -hz - 7, 0.6, 0.6, 9, metal); nb(b, -18, -hz - 6.4, 6, 0.5, 6, white, 8); nb(b, -18, -hz - 5.9, 3.4, 0.4, 3.4, dk(white, 0.86), 9.3); nb(b, -18, -hz - 5, 0.2, 1.6, 0.2, dark, 10.9); nb(b, -18, -hz - 4.2, 0.4, 0.4, 0.4, red, 10.8, 1);
        for (let i = 0; i < 170; i++) { const a = b.rnd() * 6.283, el = 0.12 + b.rnd() * 1.35, r = 250, s = 0.7 + b.rnd() * 1.3; nb(b, Math.cos(a) * Math.cos(el) * r, Math.sin(a) * Math.cos(el) * r, s, s, s, i % 7 ? [1, 1, 1] : [0.75, 0.86, 1], Math.sin(el) * r, 1); }
        // the Earth, low over the far wall
        nb(b, -70, -230, 44, 4, 44, [0.2, 0.45, 0.95], 80, 0.55); nb(b, -78, -227.8, 16, 1, 12, [0.25, 0.7, 0.35], 100, 0.5); nb(b, -62, -227.8, 12, 1, 16, [0.25, 0.7, 0.35], 86, 0.5);
        nb(b, -70, -227.6, 30, 1, 5, [1, 1, 1], 113, 0.6); nb(b, -64, -227.6, 18, 1, 4, [1, 1, 1], 94, 0.6); nb(b, -80, -227.6, 12, 1, 3, [1, 1, 1], 85, 0.6);
      }
    },
    {
      id: 'jungle', name: 'Jungle Temple', desc: 'A stone pyramid in the jungle. Climb the steps to the top for the best view.',
      hx: 34, hz: 18, seed: 83,
      bases: [{ x: -28, z: 0 }, { x: 28, z: 0 }], spawns: spawnsAt(31.5, SPAWN_Z),
      pads: [],
      pal: { ground: [0.3, 0.5, 0.24], wall: [0.42, 0.42, 0.36] },
      env: { skyTop: [0.3, 0.62, 0.86], fog: [0.72, 0.88, 0.76], sun: [0.4, 0.82, 0.3], sunCol: [0.82, 0.8, 0.62], amb: [0.5, 0.58, 0.5], fogD: 0.012, weather: 'dust', sunDisc: 1 },
      build(b) {
        const stone = [0.62, 0.6, 0.52], moss = [0.34, 0.5, 0.26], dstone = [0.46, 0.45, 0.4], trunk = [0.4, 0.28, 0.17], leaf = [0.16, 0.46, 0.2], gold = [1, 0.8, 0.25], water = [0.25, 0.6, 0.85], fire = [1, 0.6, 0.15], dirt = [0.5, 0.4, 0.28];
        const hx = this.hx, hz = this.hz;
        // the pyramid: every step is low enough to walk up
        // A passage runs straight through it from front to back, with a room in the middle where the idol stands.
        {
          const P1 = oneP(b, [0.6, 0.9, 0.7]), CW = 1, RM = 2.2;
          for (let k = 0; k < 5; k++) {
            const w = 12.6 - k * 2.3, H = w / 2, j = (b.rnd() - 0.5) * 0.07, c0 = k % 2 ? dk(stone, 0.92) : stone, c = [c0[0] + j, c0[1] + j, c0[2] + j], y = k * 0.55;
            if (k === 4) { P1.S(0, 0, w, w, 0.55, c, y); nb(b, 0, 0, w + 0.06, w + 0.06, 0.06, moss, y + 0.25); continue; }
            const hh = 0.55;
            for (const e of [-1, 1]) {
              for (const f of [-1, 1]) P1.S(e * (H + CW) / 2, f * (H + RM) / 2, H - CW, H - RM, hh, c, y);
              P1.S(e * (H + RM) / 2, 0, H - RM, 2 * RM, hh, c, y);
              nb(b, e * (H + 0.03), 0, 0.06, w + 0.06, 0.06, moss, y + 0.25);
              for (const f of [-1, 1]) nb(b, e * (H + CW) / 2, f * (H + 0.03), H - CW, 0.06, 0.06, moss, y + 0.25);
            }
            if (k === 3) { P1.S(0, 0, 2 * CW, w, 0.2, c, y + 0.35); for (const e of [-1, 1]) P1.S(e * (CW + RM) / 2, 0, RM - CW, 2 * RM, 0.2, c, y + 0.35); }   // the ceiling of the passage and the room (level with the step, so you can still walk up and over)
          }
          P1.S(0, 0, 0.8, 0.8, 1, dstone); P1.D(0, 0, 0.5, 0.5, 0.6, gold, 1, 1); P1.D(0, 0, 0.9, 0.9, 0.08, gold, 0.92, 0.4);
          P1.D(0, 0, 2 * RM, 2 * RM, 0.02, dk(dstone, 0.8)); P1.D(0, 0, 2 * CW, 12.6, 0.015, dk(dstone, 0.9));
          for (const q of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { P1.D(q[0] * 2, q[1] * 2, 0.14, 0.14, 1.3, trunk); P1.D(q[0] * 2, q[1] * 2, 0.26, 0.26, 0.3, fire, 1.3, 1); }
          for (const f of [-1, 1]) for (const e of [-1, 1]) P1.D(e * 1.12, f * 2.9, 0.2, 0.2, 0.3, fire, 1.5, 1);   // a torch each side of both doorways
        }
        b.box(0, 0, 1.4, 1.4, 1.1, dstone, { y: 2.75 }); nb(b, 0, 0, 0.7, 0.7, 0.7, gold, 3.95, 1); nb(b, 0, 0, 1.6, 1.6, 0.12, gold, 3.85, 0.3);
        for (const q of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { nb(b, q[0] * 1.3, q[1] * 1.3, 0.3, 0.3, 1.5, dstone, 2.75); nb(b, q[0] * 1.3, q[1] * 1.3, 0.34, 0.34, 0.34, fire, 4.25, 1); }
        // broken walls and pillars
        b.sym(-12, -6, 1, 6, 2.4, stone); nsym(b, -12, -8, 1.06, 2, 0.7, dk(stone, 0.9), 2.4); nsym(b, -12, -6, 1.08, 6.06, 0.2, moss, 1.2);
        b.sym(-12, 7.5, 1, 5, 2.4, stone); nsym(b, -12, 6.2, 1.06, 2.4, 0.6, dk(stone, 0.9), 2.4); nsym(b, -12, 7.5, 1.08, 5.06, 0.2, moss, 0.7);
        b.sym(-24.5, 0, 1, 5, 2.3, dstone); nsym(b, -24.5, 0, 1.1, 5.1, 0.2, moss, 2.3);
        for (const p of [[-18, -12], [-18, 12], [-8, -14], [-6, 13.5], [-21, 5]]) { b.sym(p[0], p[1], 1.3, 1.3, 3.2, stone); nsym(b, p[0], p[1], 1.6, 1.6, 0.3, dstone, 3.2); nsym(b, p[0], p[1], 1.5, 1.5, 0.3, dstone, 0); nsym(b, p[0], p[1], 1.36, 1.36, 0.25, moss, 1.6); }
        // stone heads guarding each base
        for (const z of [-10, 10]) { b.sym(-27, z, 2, 2, 2.4, dstone); nsym(b, -25.98, z, 0.06, 0.4, 0.4, gold, 1.6, 0.9); nsym(b, -25.97, z - 0.55, 0.06, 0.4, 0.3, fire, 1.7, 1); nsym(b, -25.97, z + 0.55, 0.06, 0.4, 0.3, fire, 1.7, 1); nsym(b, -25.97, z, 0.06, 1.2, 0.3, [0.2, 0.18, 0.16], 0.6); nsym(b, -27, z, 2.2, 2.2, 0.3, stone, 2.4); }
        // jungle trees inside the walls: a trunk to hide behind, leaves high overhead
        for (const p of [[-15, -2], [-16, 9.5], [-9, 9], [-22, -14], [-5, -10.5], [-28, 14.5], [-13.5, 15]]) {
          b.sym(p[0], p[1], 0.9, 0.9, 4.2, trunk); nsym(b, p[0], p[1], 4.4, 4.4, 1.6, leaf, 4.0); nsym(b, p[0] + 0.5, p[1] - 0.4, 3, 3, 1.2, dk(leaf, 1.16), 5.4); nsym(b, p[0] - 0.9, p[1] + 0.7, 2.4, 2.4, 1, dk(leaf, 0.86), 3.3);
          nsym(b, p[0] + 1.4, p[1] + 1.2, 0.07, 0.07, 1.8, dk(leaf, 1.2), 2.2); nsym(b, p[0] - 1.2, p[1] - 1.5, 0.07, 0.07, 1.3, dk(leaf, 1.2), 2.7);
        }
        // an explorer's hut on each side, with glass in the windows
        {
          const P = symP(b, [0.62, 0.86, 0.8]), wd = [0.55, 0.4, 0.25];
          shell(P, -13.5, -14.75, 5, 4.5, 3, wd, { roof: dk(leaf, 0.8), eave: 0.35, dw: 1.4, ww: 1, sill: 0.9, wh: 1.9, cols: (L, c, ax) => (ax === 'z' ? [c] : [c - 1.6, c + 1.6]), win: (ax, c0) => !(ax === 'x' && c0 < -14.75) });
          P.D(-13.5, -14.75, 5.9, 5.4, 0.14, dk(leaf, 1.1), 3.3); P.D(-13.5, -14.6, 2.6, 2, 0.02, [0.7, 0.3, 0.25]); P.D(-13.5, -14.75, 0.4, 0.4, 0.08, fire, 2.9, 1);
          P.S(-14.6, -16.35, 1.8, 0.7, 0.5, dk(wd, 0.8)); P.D(-14.6, -16.35, 1.7, 0.6, 0.12, [0.85, 0.82, 0.7], 0.5); P.S(-12.3, -16.4, 0.8, 0.6, 0.8, [0.6, 0.45, 0.28]); P.D(-12.3, -16.4, 0.3, 0.2, 0.3, gold, 0.8, 0.6);
          P.D(-12.76, -11.88, 0.06, 1.2, 2.2, dk(wd, 0.6), 0);
        }
        // fallen blocks, crates and logs
        b.sym(-8, -4, 1.6, 1.6, 1.1, dstone); b.sym(-9.5, 2.5, 1.2, 2, 0.9, stone); b.sym(-17, -7, 3.4, 1, 1, trunk); nsym(b, -17, -7, 3.5, 1.06, 0.1, moss, 1);
        crate(b, -20, -4, 1.6, 1.6, 1.3, [0.6, 0.45, 0.28]); crate(b, 20, 4, 1.6, 1.6, 1.3, [0.6, 0.45, 0.28]); crate(b, -3, 15.5, 1.4, 1.4, 1.1, [0.6, 0.45, 0.28]); crate(b, 3, -15.5, 1.4, 1.4, 1.1, [0.6, 0.45, 0.28]);
        // a stream with a plank bridge, paths, ferns and flowers
        nsym(b, -19.5, 0, 1.8, 2 * hz - 0.4, 0.02, water, 0, 0.25); nsym(b, -19.5, 0, 2.6, 2 * hz - 0.4, 0.012, [0.66, 0.6, 0.4]);
        nsym(b, -19.5, 0, 3.2, 3, 0.08, [0.5, 0.36, 0.22]); for (let z = -1.2; z <= 1.2; z += 0.6) nsym(b, -19.5, z, 3.24, 0.06, 0.1, dk([0.5, 0.36, 0.22], 0.7));
        nsym(b, -16, 0, 12, 1.8, 0.015, dirt); nsym(b, 0, -11.5, 1.8, 11, 0.015, dirt);
        for (let i = 0; i < 60; i++) { const x = -33 + b.rnd() * 33, z = -17 + b.rnd() * 34; if (Math.abs(x) < 7 && Math.abs(z) < 7) continue; const q = 0.5 + b.rnd() * 0.6; nsym(b, x, z, 0.9 * q, 0.9 * q, 0.34 * q, dk(leaf, 1 + b.rnd() * 0.4)); if (i % 4 === 0) nsym(b, x + 0.3, z + 0.2, 0.16, 0.16, 0.5 * q, [[1, 0.4, 0.5], [1, 0.85, 0.3], [0.8, 0.5, 1]][i % 3], 0, 0.2); }
        wallTrim(b, this, { band: moss, bandY: 0.6, bandH: 0.5, skirt: dk(moss, 0.8), skirtH: 0.5, lamp: fire });
        teamSigns(b, this, 3.3, 0.3);
        wallText(b, this, 'TEMPLE', 'n', gapNear(hx, 0), 3.2, 0.3, gold, 0.7);
        // outside: tall jungle and far hills
        for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, x = -42 + i * 3.4 + b.rnd() * 2, z = s * (hz + 4 + b.rnd() * 8), q = 1.2 + b.rnd() * 0.8; nb(b, x, z, 0.9 * q, 0.9 * q, 6 * q, trunk); nb(b, x, z, 5 * q, 5 * q, 2.4 * q, dk(leaf, 0.9 + b.rnd() * 0.3), 5.4 * q); nb(b, x + 0.6, z, 3.2 * q, 3.2 * q, 1.6 * q, dk(leaf, 1.2), 7.6 * q); }
        for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = s * (hx + 4 + b.rnd() * 6), z = -16 + i * 8 + b.rnd() * 3, q = 1.3 + b.rnd() * 0.7; nb(b, x, z, 0.9 * q, 0.9 * q, 6 * q, trunk); nb(b, x, z, 5 * q, 5 * q, 2.4 * q, leaf, 5.4 * q); nb(b, x, z + 0.5, 3.2 * q, 3.2 * q, 1.6 * q, dk(leaf, 1.2), 7.6 * q); }
        for (let i = 0; i < 9; i++) { const a = i * 0.7 + b.rnd() * 0.3, r = 80 + b.rnd() * 20, x = Math.cos(a) * r, z = Math.sin(a) * r, w = 40 + b.rnd() * 22, h = 18 + b.rnd() * 14; nb(b, x, z, w, w * 0.8, h * 0.5, dk(leaf, 0.8)); nb(b, x, z, w * 0.6, w * 0.5, h * 0.35, dk(leaf, 0.95), h * 0.5); nb(b, x, z, w * 0.3, w * 0.26, h * 0.25, dk(leaf, 1.1), h * 0.85); }
        clouds(b, 12, [1, 1, 1], 46);
      }
    },
    {
      id: 'castle', name: 'Castle Keep', desc: 'A stone courtyard with four towers, a well and market stalls, at sunset.',
      hx: 36, hz: 18, seed: 97,
      bases: [{ x: -30, z: 0 }, { x: 30, z: 0 }], spawns: spawnsAt(33.5, SPAWN_Z),
      pads: [],
      pal: { ground: [0.56, 0.54, 0.5], wall: [0.5, 0.48, 0.46] },
      env: { skyTop: [0.3, 0.36, 0.72], fog: [0.98, 0.74, 0.54], sun: [0.7, 0.42, 0.34], sunCol: [0.95, 0.66, 0.42], amb: [0.6, 0.57, 0.62], fogD: 0.011, sunDisc: 1 },
      build(b) {
        const stone = [0.66, 0.64, 0.6], dstone = [0.48, 0.47, 0.46], wood = [0.5, 0.36, 0.22], hay = [0.9, 0.78, 0.36], roof = [0.6, 0.24, 0.2], iron = [0.24, 0.25, 0.3], fire = [1, 0.62, 0.2], grass = [0.36, 0.56, 0.3], water = [0.25, 0.5, 0.8];
        const hx = this.hx, hz = this.hz;
        // battlements along the top of a wall or a tower
        const teeth = (x, z, sx, sz, y) => { if (sx >= sz) for (let u = -sx / 2 + 0.3; u <= sx / 2 - 0.2; u += 1.1) nsym(b, x + u, z, 0.55, sz + 0.04, 0.5, stone, y); else for (let u = -sz / 2 + 0.3; u <= sz / 2 - 0.2; u += 1.1) nsym(b, x, z + u, sx + 0.04, 0.55, 0.5, stone, y); };
        // the keep in the middle: four towers joined by walls, with a gate in each wall
        const P = symP(b, [0.6, 0.8, 0.9]);
        for (const q of [[-1, -1], [1, -1]]) {
          const x = q[0] * 6.5, z = q[1] * 6.5;
          b.rnd(); b.rnd();
          // (a guard room in the foot of the tower: the door faces outwards, and there is a narrow window of glass)
          shell(P, x, z, 3, 3, 2.5, stone, { side: q[0] < 0 ? 1 : 3, dw: 1.2, dh: 2.1, rt: 0.3, eave: 0, roof: dstone, ww: 0.6, sill: 1, wh: 1, cols: (L, c) => [c], win: (ax, c0) => ax === 'x' && c0 < z });
          P.S(x, z, 3, 3, 2.6, stone, 2.8); P.D(x, z, 2.4, 2.4, 0.02, dk(wood, 0.9)); P.D(x - q[0] * 1.08, z + 1.08, 0.16, 0.16, 0.3, fire, 1.6, 1);
          nsym(b, x, z, 3.5, 3.5, 0.5, dstone, 5.4); teeth(x, z - 1.5, 3.5, 0.5, 5.9); teeth(x, z + 1.5, 3.5, 0.5, 5.9); teeth(x - 1.5, z, 0.5, 3.5, 5.9); teeth(x + 1.5, z, 0.5, 3.5, 5.9);
          nsym(b, x, z, 0.14, 0.14, 2.6, iron, 6.4); nsym(b, x + 0.6, z, 1.1, 0.06, 0.7, q[0] * q[1] > 0 ? [0.24, 0.55, 1] : [1, 0.3, 0.25], 8.2, 0.2);
          nsym(b, x, z - 1.53 * q[1], 0.5, 0.06, 1, [0.15, 0.14, 0.14], 2.6);
        }
        b.sym(-6.5, -3.4, 1.2, 3.2, 3.4, stone); b.sym(-6.5, 3.4, 1.2, 3.2, 3.4, stone); nsym(b, -6.5, 0, 1.3, 3.8, 0.7, dstone, 2.9); teeth(-6.5, -3.4, 1.2, 3.2, 3.4); teeth(-6.5, 3.4, 1.2, 3.2, 3.4);
        b.sym(-3.4, -6.5, 3.2, 1.2, 3.4, stone); b.sym(3.4, -6.5, 3.2, 1.2, 3.4, stone); nsym(b, 0, -6.5, 3.8, 1.3, 0.7, dstone, 2.9); teeth(-3.4, -6.5, 3.2, 1.2, 3.4); teeth(3.4, -6.5, 3.2, 1.2, 3.4);
        // the well inside the keep
        b.box(0, 0, 2, 2, 0.9, dstone); nb(b, 0, 0, 1.4, 1.4, 0.06, water, 0.88, 0.2); nb(b, -0.9, 0, 0.16, 0.16, 1.6, wood, 0.9); nb(b, 0.9, 0, 0.16, 0.16, 1.6, wood, 0.9); nb(b, 0, 0, 2.2, 1.2, 0.16, roof, 2.5); nb(b, 0, 0, 2.3, 0.5, 0.16, dk(roof, 0.85), 2.66);
        // gatehouse walls in front of each base
        b.sym(-25.5, -5.5, 1.2, 5, 2.8, stone); b.sym(-25.5, 5.5, 1.2, 5, 2.8, stone); teeth(-25.5, -5.5, 1.2, 5, 2.8); teeth(-25.5, 5.5, 1.2, 5, 2.8);
        nsym(b, -24.86, -2.8, 0.1, 0.3, 0.9, wood, 1.3); nsym(b, -24.8, -2.8, 0.2, 0.2, 0.3, fire, 2.2, 1); nsym(b, -24.86, 2.8, 0.1, 0.3, 0.9, wood, 1.3); nsym(b, -24.8, 2.8, 0.2, 0.2, 0.3, fire, 2.2, 1);
        // market stalls: a counter to duck behind under a cloth roof
        for (const p of [[-15, -11, [0.85, 0.3, 0.28]], [-16, 11, [0.3, 0.5, 0.85]], [-12, 2.5, [0.95, 0.8, 0.3]]]) {
          b.sym(p[0], p[1], 3.2, 1.2, 1.1, wood); nsym(b, p[0], p[1], 3.6, 2.4, 0.14, p[2], 2.6); nsym(b, p[0], p[1] - 0.8, 3.6, 0.8, 0.12, [0.95, 0.95, 0.95], 2.5);
          for (const q of [[-1.6, -1], [1.6, -1], [-1.6, 1], [1.6, 1]]) nsym(b, p[0] + q[0], p[1] + q[1], 0.12, 0.12, 2.6, wood, 0);
          nsym(b, p[0] - 0.8, p[1], 0.5, 0.5, 0.3, [0.9, 0.3, 0.2], 1.1); nsym(b, p[0] + 0.2, p[1], 0.5, 0.5, 0.26, [0.95, 0.75, 0.2], 1.1); nsym(b, p[0] + 1, p[1], 0.5, 0.5, 0.28, [0.4, 0.7, 0.3], 1.1);
        }
        // hay, barrels, a cart and a stable
        b.sym(-20, 4, 2, 1.4, 1.3, hay); nsym(b, -20, 4, 1.4, 1.4, 1.1, dk(hay, 0.92), 1.3); b.sym(-21.5, -8, 1.4, 2, 1.3, hay);
        for (const p of [[-10, -9.5], [-9, -10.4], [-18.5, -15], [-4, 13], [-11.5, 13.5]]) { b.sym(p[0], p[1], 0.95, 0.95, 1.25, wood); nsym(b, p[0], p[1], 1, 1, 0.1, iron, 0.3); nsym(b, p[0], p[1], 1, 1, 0.1, iron, 0.9); }
        b.sym(-14, -4.6, 3, 1.6, 0.8, wood, { y: 0.5 }); nsym(b, -14, -5.5, 3.1, 0.1, 0.6, dk(wood, 0.8), 1.3); nsym(b, -14, -3.7, 3.1, 0.1, 0.6, dk(wood, 0.8), 1.3); nsym(b, -12.9, -5.5, 0.9, 0.12, 0.9, iron, 0.05); nsym(b, -12.9, -3.7, 0.9, 0.12, 0.9, iron, 0.05); nsym(b, -16.4, -4.6, 2, 0.12, 0.12, wood, 0.7);
        b.sym(-29, 14.5, 6, 1, 2.6, wood); b.sym(-31.6, 16, 0.8, 3, 2.6, wood); nsym(b, -29, 15.6, 6.6, 3.6, 0.2, roof, 2.6); nsym(b, -29, 15.4, 5.6, 2.4, 0.3, hay, 0);
        // paving, grass and a banner road
        nsym(b, -16, 0, 19, 3, 0.015, dk(stone, 0.86)); nb(b, 0, 0, 10.6, 10.6, 0.02, dk(stone, 0.8)); nsym(b, 0, -12.3, 3, 10.4, 0.015, dk(stone, 0.86));
        for (let i = 0; i < 40; i++) nsym(b, -34 + b.rnd() * 34, -17 + b.rnd() * 34, 0.7 + b.rnd() * 1.4, 0.6 + b.rnd() * 1.1, 0.014, dk(stone, 0.8 + b.rnd() * 0.3));
        for (let i = 0; i < 16; i++) { const x = -34 + b.rnd() * 30, z = (b.rnd() < 0.5 ? -1 : 1) * (hz - 0.8 - b.rnd() * 2); nsym(b, x, z, 2 + b.rnd() * 3, 1.4, 0.03, grass); nsym(b, x, z, 0.3, 0.3, 0.3, dk(grass, 1.2)); }
        bunting(b, this, -19, [[0.24, 0.55, 1], [0.95, 0.9, 0.85]]); bunting(b, this, 19, [[1, 0.3, 0.25], [0.95, 0.9, 0.85]]);
        wallTrim(b, this, { band: dstone, bandY: 0.5, bandH: 0.4, skirt: dk(stone, 0.8), skirtH: 0.4, lamp: fire });
        for (let x = -hx + 0.6; x <= hx - 0.5; x += 1.2) { nb(b, x, hz + 0.5, 0.6, 1.1, 0.6, stone, 6.3); nb(b, x, -hz - 0.5, 0.6, 1.1, 0.6, stone, 6.3); }
        teamSigns(b, this, 3.3, 0.3);
        wallText(b, this, 'CASTLE KEEP', 'n', gapNear(hx, 0), 3.2, 0.3, [0.95, 0.85, 0.5], 0.5);
        // outside: corner towers with pointed roofs, hills and clouds
        for (const q of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = q[0] * (hx + 3), z = q[1] * (hz + 3); nb(b, x, z, 6, 6, 11, stone); nb(b, x, z, 6.8, 6.8, 0.8, dstone, 11); nb(b, x, z, 5.4, 5.4, 1.6, roof, 11.8); nb(b, x, z, 3.6, 3.6, 1.6, dk(roof, 0.9), 13.4); nb(b, x, z, 1.8, 1.8, 1.6, roof, 15); nb(b, x, z, 0.14, 0.14, 2, iron, 16.6); }
        for (let i = 0; i < 10; i++) { const a = i * 0.63 + b.rnd() * 0.3, r = 80 + b.rnd() * 20, x = Math.cos(a) * r, z = Math.sin(a) * r, w = 40 + b.rnd() * 22, h = 14 + b.rnd() * 14; nb(b, x, z, w, w * 0.8, h * 0.5, dk(grass, 0.8)); nb(b, x, z, w * 0.6, w * 0.5, h * 0.35, dk(grass, 0.95), h * 0.5); nb(b, x, z, w * 0.3, w * 0.26, h * 0.25, dk(stone, 0.9), h * 0.85); }
        clouds(b, 14, [1, 0.86, 0.76], 44);
      }
    },
    // ---------- New Year maps ----------
    {
      id: 'plaza', name: 'Countdown Plaza', desc: 'A city square at night. A clock tower at midnight, a stage, shops and fireworks.',
      hx: 34, hz: 20, seed: 131, party: true,
      bases: [{ x: -28, z: 0 }, { x: 28, z: 0 }], spawns: spawnsAt(31.5, SPAWN_Z),
      pads: [],
      pal: { ground: [0.3, 0.3, 0.42], wall: [0.24, 0.23, 0.4] },
      env: { skyTop: [0.03, 0.04, 0.16], fog: [0.12, 0.1, 0.3], sun: [0.35, 0.8, 0.4], sunCol: [0.55, 0.55, 0.82], amb: [0.62, 0.6, 0.78], fogD: 0.01, weather: 'confetti', sunDisc: 0 },
      build(b) {
        const stone = [0.56, 0.54, 0.62], dstone = [0.36, 0.35, 0.46], wood = [0.48, 0.34, 0.24], gold = [1, 0.82, 0.25], dark = [0.12, 0.12, 0.2], cream = [0.9, 0.84, 0.7], brick = [0.62, 0.3, 0.28], teal = [0.2, 0.6, 0.62], lit = [1, 0.86, 0.5], navy = [0.2, 0.24, 0.5];
        const party = [[1, 0.32, 0.3], [1, 0.84, 0.25], [0.35, 0.95, 0.5], [0.35, 0.7, 1], [0.9, 0.5, 1]];
        const hx = this.hx, hz = this.hz, P = symP(b, [1, 0.9, 0.62]), O = oneP(b, [1, 0.9, 0.62]), yr = String(TR.Party.year());
        // glowing letters on a free-standing wall: dir 1 reads towards +x, -1 towards -x
        const sign = (str, cx, z, y, px, c, dir) => { const W = (str.length * 4 - 1) * px; for (let i = 0; i < str.length; i++) { const g = FONT[str[i]]; if (!g) continue; for (let r = 0; r < 5; r++) for (let k = 0; k < 3; k++) if (g[r * 3 + k] === '1') nb(b, cx + dir * (-W / 2 + (i * 4 + k + 0.5) * px), z, px, 0.08, px, c, y + (4 - r) * px, 1); } };
        const balloons = (x, z) => { for (let k = 0; k < 5; k++) { const ux = x + (k - 2) * 0.34, uz = z + ((k * 7) % 3 - 1) * 0.3, y = 2.4 + (k % 3) * 0.45; nsym(b, ux, uz, 0.45, 0.45, 0.55, party[k], y, 0.3); nsym(b, ux, uz, 0.03, 0.03, y, [0.8, 0.8, 0.86], 0); } };
        // the clock tower in the middle: a room at its foot with a doorway on two sides and a window on the other two
        wallRun(O, 'x', 2.35, 0.3, -2.5, 2.5, 0, 3, stone, [{ a: 0, w: 2, y: 0, h: 2.3 }]);
        wallRun(O, 'x', -2.35, 0.3, -2.5, 2.5, 0, 3, stone, [{ a: 0, w: 2, y: 0, h: 2.3 }]);
        wallRun(O, 'z', -2.35, 0.3, -2.2, 2.2, 0, 3, stone, [{ a: 0, w: 1.4, y: 0.9, h: 1.9, glass: true }]);
        wallRun(O, 'z', 2.35, 0.3, -2.2, 2.2, 0, 3, stone, [{ a: 0, w: 1.4, y: 0.9, h: 1.9, glass: true }]);
        O.S(0, 0, 5.4, 5.4, 0.3, dstone, 3); O.S(0, 0, 3.6, 3.6, 7.2, stone, 3.3);
        nb(b, 0, 0, 4.2, 4.2, 0.02, dk(wood, 0.8)); nb(b, 0, 0, 0.5, 0.5, 0.12, lit, 2.86, 1);
        for (const s of [-1, 1]) {
          nb(b, 0, s * 1.83, 2.4, 0.06, 2.4, dark, 7.2); nb(b, 0, s * 1.86, 2.1, 0.06, 2.1, cream, 7.35, 0.55); nb(b, 0, s * 1.9, 0.12, 0.05, 0.9, dark, 8.4); nb(b, 0.03 * s, s * 1.9, 0.16, 0.05, 0.55, dark, 8.4);
          nb(b, s * 1.83, 0, 0.06, 2.4, 2.4, dark, 7.2); nb(b, s * 1.86, 0, 0.06, 2.1, 2.1, cream, 7.35, 0.55); nb(b, s * 1.9, 0, 0.05, 0.12, 0.9, dark, 8.4); nb(b, s * 1.9, 0.03 * s, 0.05, 0.16, 0.55, dark, 8.4);
          nb(b, 0, s * 1.84, 3.7, 0.1, 0.2, gold, 5.2, 0.6); nb(b, s * 1.84, 0, 0.1, 3.7, 0.2, gold, 5.2, 0.6);
        }
        nb(b, 0, 0, 4.2, 4.2, 0.4, dstone, 10.5); nb(b, 0, 0, 3, 3, 1.2, navy, 10.9); nb(b, 0, 0, 1.8, 1.8, 1.2, dk(navy, 0.85), 12.1); nb(b, 0, 0, 0.2, 0.2, 1.6, gold, 13.3, 0.6); nb(b, 0, 0, 0.7, 0.7, 0.7, gold, 14.7, 1);
        // the stage: a low platform with a back wall, speakers, lights and the year in lights
        P.S(-15, -13.5, 9, 5, 0.5, wood); b.sym(-15, -16.2, 9, 0.5, 4.2, dark, { flat: true });
        P.S(-19, -12, 1.2, 1.2, 2.2, dark, 0.5); P.S(-11, -12, 1.2, 1.2, 2.2, dark, 0.5);
        for (const x of [-19, -11]) { nsym(b, x, -11.38, 0.8, 0.05, 0.8, [0.3, 0.3, 0.4], 0.75); nsym(b, x, -11.38, 0.5, 0.05, 0.5, [0.3, 0.3, 0.4], 1.9); }
        nsym(b, -15, -13.5, 9.4, 0.2, 0.2, dark, 4.3); nsym(b, -19.5, -11.2, 0.2, 0.2, 4.4, dark, 0.5); nsym(b, -10.5, -11.2, 0.2, 0.2, 4.4, dark, 0.5); nsym(b, -15, -11.2, 9.2, 0.2, 0.2, dark, 4.7);
        for (let i = 0; i < 6; i++) { nsym(b, -19 + i * 1.6, -13.5, 0.3, 0.3, 0.25, party[i % 5], 4.05, 1); nsym(b, -19 + i * 1.6, -11.2, 0.3, 0.3, 0.25, party[(i + 2) % 5], 4.45, 1); }
        sign(yr, -15, -15.9, 1.7, 0.4, gold, 1); sign(yr, 15, 15.9, 1.7, 0.4, gold, -1);
        // a cafe with big windows, and a ticket booth
        shell(P, -9, 15, 8, 5, 3, cream, { side: 2, dw: 1.6, ww: 1.3, sill: 0.9, wh: 1.9, roof: brick, eave: 0.25 });
        P.S(-9, 16.6, 4.4, 0.7, 1.1, wood); P.D(-9, 15, 7, 4.2, 0.02, dk(cream, 0.6)); P.D(-9, 15, 0.4, 0.4, 0.1, lit, 2.88, 1);
        P.D(-9, 12.2, 3, 0.1, 0.5, brick, 2.4, 0.2); P.D(-9, 11.9, 8.2, 1, 0.1, [0.85, 0.3, 0.3], 2.9);
        shell(P, -22, 10, 4, 4, 2.4, teal, { side: 3, dw: 1.4, ww: 0.9, sill: 0.9, wh: 0.9, rt: 0.25, eave: 0.1, roof: dk(teal, 0.7) });
        P.D(-22, 10, 0.3, 0.3, 0.1, lit, 2.28, 1); P.D(-22, 10, 2.6, 0.1, 0.4, gold, 2.75, 0.7);
        // market stalls: a counter to duck behind under a cloth roof
        for (const p of [[-12, 6.5, party[0]], [-21, -3, party[3]], [-7, -7.5, party[1]]]) {
          b.sym(p[0], p[1], 3.2, 1.2, 1.1, wood, { flat: true }); nsym(b, p[0], p[1], 3.6, 2.4, 0.14, p[2], 2.6); nsym(b, p[0], p[1] - 0.8, 3.6, 0.8, 0.12, [0.95, 0.95, 0.95], 2.5);
          for (const q of [[-1.6, -1], [1.6, -1], [-1.6, 1], [1.6, 1]]) nsym(b, p[0] + q[0], p[1] + q[1], 0.12, 0.12, 2.6, wood, 0);
          nsym(b, p[0] - 0.8, p[1], 0.5, 0.5, 0.3, party[4], 1.1); nsym(b, p[0] + 0.2, p[1], 0.5, 0.5, 0.26, party[1], 1.1); nsym(b, p[0] + 1, p[1], 0.5, 0.5, 0.28, party[2], 1.1); nsym(b, p[0], p[1], 0.2, 0.2, 0.2, lit, 2.4, 1);
        }
        // a food truck, crowd barriers, planters and crates
        b.sym(-15.5, 1.5, 5, 2.2, 2.6, [0.85, 0.32, 0.42], { flat: true }); nsym(b, -15.5, 1.5, 5.1, 2.3, 0.3, [0.95, 0.95, 0.97], 1.2); nsym(b, -15.5, 0.37, 2.4, 0.06, 0.9, dark, 1.5); nsym(b, -15.5, 0.1, 2.8, 0.6, 0.08, [0.95, 0.95, 0.97], 2.45);
        for (const q of [-17.2, -13.8]) { nsym(b, q, 0.42, 0.7, 0.12, 0.7, dark, 0); nsym(b, q, 2.58, 0.7, 0.12, 0.7, dark, 0); }
        nsym(b, -15.5, 1.5, 3, 0.5, 0.3, lit, 2.6, 0.9);
        b.sym(-23.5, -6, 1, 4, 1.4, dstone, { flat: true }); nsym(b, -23.5, -6, 1.1, 4.1, 0.14, gold, 1.26, 0.3); b.sym(-23.5, 4, 1, 3, 1.4, dstone, { flat: true }); nsym(b, -23.5, 4, 1.1, 3.1, 0.14, gold, 1.26, 0.3);
        b.sym(-6.5, 8.5, 3, 1.2, 1, dstone, { flat: true }); nsym(b, -6.5, 8.5, 2.6, 0.8, 0.5, [0.25, 0.55, 0.3], 1); b.sym(-5.5, -13, 1.2, 3, 1, dstone, { flat: true }); nsym(b, -5.5, -13, 0.8, 2.6, 0.5, [0.25, 0.55, 0.3], 1);
        for (const p of [[-10.5, -3], [-18.5, 6.5], [-3.5, 13.2], [-26, -13], [-9.5, 1.5]]) { b.sym(p[0], p[1], 1.2, 1.2, 1.2, wood, { flat: true }); nsym(b, p[0], p[1], 1.26, 1.26, 0.12, dk(wood, 0.7), 1.08); nsym(b, p[0], p[1], 1.26, 1.26, 0.12, dk(wood, 0.7), 0); }
        b.sym(-18.5, 7.8, 1.2, 1.2, 0.9, dk(wood, 1.15), { flat: true });
        // lamp posts and balloons
        for (const p of [[-8, 4], [-20, -9], [-27, 9], [-4, -4.5], [-13, -6]]) { nsym(b, p[0], p[1], 0.14, 0.14, 3.4, dark, 0); nsym(b, p[0], p[1], 0.5, 0.5, 0.4, lit, 3.4, 1); nsym(b, p[0], p[1], 0.7, 0.7, 0.08, dark, 3.8); }
        balloons(-26.5, -4.5); balloons(-26.5, 5); balloons(-19.8, -10.8); balloons(-4.6, 12.2);
        // paving, lantern lines, signs
        nb(b, 0, 0, 13, 13, 0.02, dk(stone, 0.62)); nsym(b, -17, 0, 21, 3, 0.015, dk(stone, 0.55)); nsym(b, 0, -13.3, 3, 13.4, 0.015, dk(stone, 0.55));
        for (let i = 0; i < 40; i++) nsym(b, -32 + b.rnd() * 32, -19 + b.rnd() * 38, 0.7 + b.rnd() * 1.4, 0.6 + b.rnd() * 1.1, 0.014, dk(stone, 0.5 + b.rnd() * 0.2));
        for (const x of [-26, -18, -10, 10, 18, 26]) bunting(b, this, x, party, 0.9);
        wallTrim(b, this, { band: gold, bandY: 0.5, bandH: 0.22, bandE: 0.45, skirt: dk(stone, 0.5), skirtH: 0.35, lamp: lit });
        teamSigns(b, this, 3.3, 0.3);
        ['HAPPY', 'NEW', 'YEAR', yr].forEach((w, i) => { wallText(b, this, w, 'n', -10 + i * 8, 3.2, 0.3, gold, 0.9); wallText(b, this, w, 's', 14 - i * 8, 3.2, 0.3, gold, 0.9); });
        // outside: the city at night
        for (let i = 0; i < 26; i++) {
          const a = i / 26 * 6.283 + b.rnd() * 0.15, r = 48 + b.rnd() * 26, x = Math.cos(a) * r * 1.2, z = Math.sin(a) * r, w = 7 + b.rnd() * 8, h = 12 + b.rnd() * 26;
          nb(b, x, z, w, w, h, [0.08 + b.rnd() * 0.05, 0.08, 0.2 + b.rnd() * 0.08]);
          for (let k = 0; k < 7; k++) { const wy = 3 + b.rnd() * (h - 5), off = (b.rnd() - 0.5) * (w - 1.5), c = b.rnd() < 0.8 ? lit : party[k % 5]; if (Math.abs(x) * hz > Math.abs(z) * hx) nb(b, x - Math.sign(x) * w / 2, z + off, 0.1, 0.8, 1, c, wy, 0.9); else nb(b, x + off, z - Math.sign(z) * w / 2, 0.8, 0.1, 1, c, wy, 0.9); }
        }
      }
    },
    {
      id: 'lantern', name: 'Lantern Market', desc: 'A night market under strings of lanterns. Shops to walk into and tea houses with a roof to climb.',
      hx: 30, hz: 18, seed: 151, party: true,
      bases: [{ x: -24, z: 0 }, { x: 24, z: 0 }], spawns: spawnsAt(27.5, SPAWN_Z),
      pads: [],
      pal: { ground: [0.34, 0.28, 0.3], wall: [0.34, 0.2, 0.22] },
      env: { skyTop: [0.05, 0.03, 0.14], fog: [0.2, 0.1, 0.22], sun: [-0.3, 0.8, 0.4], sunCol: [0.7, 0.55, 0.6], amb: [0.64, 0.58, 0.66], fogD: 0.011, weather: 'dust', sunDisc: 0 },
      build(b) {
        const stone = [0.5, 0.46, 0.48], red = [0.72, 0.16, 0.16], dred = [0.42, 0.12, 0.14], wood = [0.46, 0.3, 0.2], gold = [1, 0.8, 0.25], paper = [0.94, 0.88, 0.74], roof = [0.2, 0.24, 0.3], glowr = [1, 0.4, 0.22], lit = [1, 0.82, 0.45], green = [0.25, 0.5, 0.3];
        const lamps = [[1, 0.35, 0.22], [1, 0.8, 0.25]];
        const hx = this.hx, hz = this.hz, P = symP(b, [1, 0.88, 0.6]), yr = String(TR.Party.year());
        // a round paper lantern hanging at a height
        const lantern = (x, z, y, s, c) => { nsym(b, x, z, s, s, s * 1.1, c, y, 0.9); nsym(b, x, z, s * 0.6, s * 0.6, s * 0.14, gold, y + s * 1.1); nsym(b, x, z, s * 0.6, s * 0.6, s * 0.14, gold, y - s * 0.14); nsym(b, x, z, 0.04, 0.04, 0.5, [0.15, 0.12, 0.12], y + s * 1.24); };
        // the great lantern in the middle on a pillar
        b.box(0, 0, 3.2, 3.2, 0.5, stone, { flat: true }); b.box(0, 0, 1.4, 1.4, 3.4, dred, { flat: true }); nb(b, 0, 0, 1.6, 1.6, 0.2, gold, 3.4, 0.3);
        nb(b, 0, 0, 2.6, 2.6, 2.4, glowr, 3.8, 0.95); nb(b, 0, 0, 1.8, 1.8, 0.3, gold, 6.2, 0.4); nb(b, 0, 0, 1.8, 1.8, 0.2, gold, 3.6, 0.4); nb(b, 0, 0, 2.7, 0.3, 2.4, dk(glowr, 0.8), 3.8, 0.7); nb(b, 0, 0, 0.3, 2.7, 2.4, dk(glowr, 0.8), 3.8, 0.7);
        // the tea houses: two floors and a flat roof to climb to
        shell(P, -16, 10.5, 7, 7, 6, paper, { floors: 2, side: 1, roof: roof, eave: 0.4, floor: dk(wood, 0.9), stairs: wood });
        P.D(-16, 10.5, 7.9, 7.9, 0.14, dred, 3); P.D(-19.9, 10.5, 0.14, 0.14, 6, dred, 0); P.D(-12.1, 7, 0.2, 0.2, 6, dred, 0); P.D(-12.1, 14, 0.2, 0.2, 6, dred, 0); P.D(-19.6, 7, 0.2, 0.2, 6, dred, 0); P.D(-19.6, 14, 0.2, 0.2, 6, dred, 0);
        lantern(-12, 6.6, 3.6, 0.5, lamps[0]); lantern(-12, 14.4, 3.6, 0.5, lamps[0]);
        // the shop rows: a long shop with a glass front on each side of the market
        shell(P, -5, -13.5, 9, 5, 3, red, { side: 0, dw: 1.6, ww: 1.3, sill: 0.9, wh: 1.9, roof: roof, eave: 0.35 });
        P.S(-5, -15.2, 5, 0.7, 1.1, wood); P.D(-5, -13.5, 8.2, 4.2, 0.02, dk(wood, 0.8)); P.D(-5, -13.5, 0.4, 0.4, 0.1, lit, 2.88, 1); P.D(-5, -10.7, 9.4, 0.5, 0.3, gold, 2.75, 0.5);
        lantern(-9, -10.5, 2.2, 0.4, lamps[0]); lantern(-1, -10.5, 2.2, 0.4, lamps[1]);
        // stalls along the lane
        for (const p of [[-9, 3.5, red], [-11, -4.5, [0.2, 0.45, 0.6]], [-3.5, 8, [0.85, 0.6, 0.2]]]) {
          b.sym(p[0], p[1], 3.2, 1.2, 1.1, wood, { flat: true }); nsym(b, p[0], p[1], 3.6, 2.4, 0.14, p[2], 2.6); nsym(b, p[0], p[1] + 0.8, 3.6, 0.8, 0.12, paper, 2.5);
          for (const q of [[-1.6, -1], [1.6, -1], [-1.6, 1], [1.6, 1]]) nsym(b, p[0] + q[0], p[1] + q[1], 0.12, 0.12, 2.6, wood, 0);
          nsym(b, p[0] - 0.8, p[1], 0.5, 0.5, 0.3, [0.9, 0.5, 0.2], 1.1); nsym(b, p[0] + 0.3, p[1], 0.5, 0.5, 0.26, paper, 1.1); nsym(b, p[0] + 1.1, p[1], 0.4, 0.4, 0.34, green, 1.1);
          lantern(p[0] - 1.5, p[1] - 1.1, 1.9, 0.3, lamps[1]); lantern(p[0] + 1.5, p[1] - 1.1, 1.9, 0.3, lamps[0]);
        }
        // a gate in front of each base, low walls, a cart, crates and jars
        b.sym(-20, -3.6, 0.7, 0.7, 4.4, red, { flat: true }); b.sym(-20, 3.6, 0.7, 0.7, 4.4, red, { flat: true }); nsym(b, -20, 0, 0.8, 9.2, 0.5, dred, 4.4); nsym(b, -20, 0, 1.3, 10, 0.25, roof, 4.9); nsym(b, -20, 0, 0.9, 8, 0.3, red, 3.6);
        nsym(b, -19.6, 0, 0.1, 2.2, 0.7, gold, 3.75, 0.8); lantern(-20, -2, 2.6, 0.45, lamps[0]); lantern(-20, 2, 2.6, 0.45, lamps[0]);
        b.sym(-21, -8, 1, 4, 1.4, stone, { flat: true }); nsym(b, -21, -8, 1.1, 4.1, 0.14, dred, 1.26); b.sym(-6.5, -1.5, 1.2, 3, 1.2, stone, { flat: true }); nsym(b, -6.5, -1.5, 0.8, 2.6, 0.4, green, 1.2);
        b.sym(-14.5, -9.5, 3, 1.6, 0.8, wood, { y: 0.5, flat: true }); nsym(b, -14.5, -10.4, 3.1, 0.1, 0.6, dk(wood, 0.8), 1.3); nsym(b, -14.5, -8.6, 3.1, 0.1, 0.6, dk(wood, 0.8), 1.3); nsym(b, -13.4, -10.4, 0.9, 0.12, 0.9, [0.2, 0.18, 0.2], 0.05); nsym(b, -13.4, -8.6, 0.9, 0.12, 0.9, [0.2, 0.18, 0.2], 0.05);
        for (const p of [[-15, 3], [-25, 12], [-9.5, 14.5], [-2.5, -6], [-17, -14.5]]) { b.sym(p[0], p[1], 1.2, 1.2, 1.2, wood, { flat: true }); nsym(b, p[0], p[1], 1.26, 1.26, 0.12, dk(wood, 0.7), 1.08); nsym(b, p[0], p[1], 1.26, 1.26, 0.12, dk(wood, 0.7), 0); }
        for (const p of [[-24.5, -13.5], [-23.4, -14.3], [-8, 9.5], [-13.5, -1]]) { b.sym(p[0], p[1], 0.9, 0.9, 1.2, [0.3, 0.42, 0.55], { flat: true }); nsym(b, p[0], p[1], 0.6, 0.6, 0.14, dk(wood, 0.8), 1.2); }
        // paving, lantern lines, signs
        nsym(b, -13, 0, 26, 4, 0.015, dk(stone, 0.6)); nb(b, 0, 0, 7, 7, 0.02, dk(stone, 0.7)); nsym(b, 0, -10, 3, 16, 0.015, dk(stone, 0.6));
        for (let i = 0; i < 36; i++) nsym(b, -28 + b.rnd() * 28, -17 + b.rnd() * 34, 0.7 + b.rnd() * 1.4, 0.6 + b.rnd() * 1.1, 0.014, dk(stone, 0.5 + b.rnd() * 0.2));
        for (const x of [-25, -9, -3, 3, 9, 25]) bunting(b, this, x, lamps, 0.9);
        wallTrim(b, this, { band: dred, bandY: 0.5, bandH: 0.4, skirt: dk(stone, 0.6), skirtH: 0.4, lamp: glowr });
        for (let x = -hx + 0.8; x <= hx - 0.5; x += 1.6) { nb(b, x, hz + 0.5, 1.2, 1.5, 0.25, roof, 6.3); nb(b, x, -hz - 0.5, 1.2, 1.5, 0.25, roof, 6.3); }
        teamSigns(b, this, 3.3, 0.3);
        ['HAPPY', 'NEW', 'YEAR', yr].forEach((w, i) => { wallText(b, this, w, 'n', -14 + i * 8, 3.2, 0.3, gold, 0.9); wallText(b, this, w, 's', 10 - i * 8, 3.2, 0.3, gold, 0.9); });
        // outside: dark hills, roofs, and sky lanterns drifting up
        for (let i = 0; i < 10; i++) { const a = i * 0.63 + b.rnd() * 0.3, r = 70 + b.rnd() * 20, x = Math.cos(a) * r, z = Math.sin(a) * r, w = 40 + b.rnd() * 22, h = 12 + b.rnd() * 12; nb(b, x, z, w, w * 0.8, h * 0.5, [0.08, 0.1, 0.16]); nb(b, x, z, w * 0.6, w * 0.5, h * 0.4, [0.07, 0.09, 0.14], h * 0.5); }
        for (const q of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = q[0] * (hx + 4), z = q[1] * (hz + 4); nb(b, x, z, 5, 5, 8, dred); nb(b, x, z, 7.4, 7.4, 0.5, roof, 8); nb(b, x, z, 3.6, 3.6, 3, dred, 8.5); nb(b, x, z, 5.6, 5.6, 0.5, roof, 11.5); nb(b, x, z, 0.3, 0.3, 1.4, gold, 12, 0.5); }
        for (let i = 0; i < 46; i++) { const a = b.rnd() * 6.283, r = 26 + b.rnd() * 60, s = 0.5 + b.rnd() * 0.7; nb(b, Math.cos(a) * r * 1.2, Math.sin(a) * r, s, s, s * 1.2, lamps[i % 2], 10 + b.rnd() * 30, 1); }
      }
    }
  ];


  // ---------- buildings you can walk into ----------
  // P places the boxes: P.S a solid one, P.D a decoration, P.G a pane of glass. Each takes (x, z, size x, size z, height, colour, from y).
  // One wall with doorways and windows cut out of it. ax 'x': the wall runs along x at z = c0; ax 'z': it runs along z at x = c0.
  // cuts: [{ a: middle along the wall, w: width, y: bottom, h: height, glass }]. Openings one above the other share a and w.
  function wallRun(P, ax, c0, th, a0, a1, y0, h, col, cuts) {
    const put = (a, w, y, hh) => { if (w < 0.02 || hh < 0.02) return; if (ax === 'x') P.S(a, c0, w, th, hh, col, y0 + y); else P.S(c0, a, th, w, hh, col, y0 + y); };
    const colsOf = [];
    for (const q of cuts) { let k = colsOf.find((v) => Math.abs(v.a - q.a) < 0.01); if (!k) colsOf.push(k = { a: q.a, w: q.w, list: [] }); k.list.push(q); }
    colsOf.sort((p, q) => p.a - q.a);
    let cur = a0;
    for (const k of colsOf) {
      const l = k.a - k.w / 2, r = k.a + k.w / 2;
      put((cur + l) / 2, l - cur, 0, h);                                   // the wall up to this opening
      let y = 0;
      for (const q of k.list.sort((p, v) => p.y - v.y)) {
        put(k.a, k.w, y, q.y - y);
        if (q.glass) { if (ax === 'x') P.G(k.a, c0, k.w, 0.08, q.h, y0 + q.y); else P.G(c0, k.a, 0.08, k.w, q.h, y0 + q.y); }
        y = q.y + q.h;
      }
      put(k.a, k.w, y, h - y);
      cur = r;
    }
    put((cur + a1) / 2, a1 - cur, 0, h);
  }
  // A flat slab with one hole in it (for stairs). Rectangles are [x0, z0, x1, z1].
  function slab(P, R, H, y, th, col) {
    const put = (x0, z0, x1, z1) => { if (x1 - x0 > 0.05 && z1 - z0 > 0.05) P.S((x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, th, col, y); };
    if (!H) { put(R[0], R[1], R[2], R[3]); return; }
    put(R[0], R[1], H[0], R[3]); put(H[2], R[1], R[2], R[3]); put(H[0], H[3], H[2], R[3]); put(H[0], R[1], H[2], H[1]);
  }
  // Placers for the arena maps: symP mirrors everything onto the other half, oneP places one copy (for the middle of the map).
  function symP(b, g) { return { S: (x, z, sx, sz, h, c, y) => b.sym(x, z, sx, sz, h, c, { y: y || 0, flat: true }), D: (x, z, sx, sz, h, c, y, e) => nsym(b, x, z, sx, sz, h, c, y, e), G: (x, z, sx, sz, h, y) => { b.glass(x, z, sx, sz, h, g, y); b.glass(-x, -z, sx, sz, h, g, y); } }; }
  function oneP(b, g) { return { S: (x, z, sx, sz, h, c, y) => b.box(x, z, sx, sz, h, c, { y: y || 0, flat: true }), D: (x, z, sx, sz, h, c, y, e) => nb(b, x, z, sx, sz, h, c, y, e), G: (x, z, sx, sz, h, y) => b.glass(x, z, sx, sz, h, g, y) }; }
  // The shell of a building: four walls with a doorway and windows, a floor for every storey, stairs between them and up to the roof.
  //   o.floors storeys, o.side which wall has the door (0 = the +z wall, 1 = -x, 2 = -z, 3 = +x; with stairs only 0 or 1), o.dw / o.dh the doorway,
    //   o.win(ax, c0) says whether that wall may have windows,
  //   o.cols(length, middle, ax) where the windows are, o.windows false = none, o.roof its colour, o.eave how far it sticks out, o.y the ground it stands on.
  function shell(P, x, z, sx, sz, h, wc, o) {
    o = o || {};
    const t = o.t || 0.3, F = o.floors || 1, fh = h / F, y0 = o.y || 0, side = o.side || 0;
    const dw = o.dw || 1.8, dh = Math.min(o.dh || 2.3, fh);
    const snap = (v) => Math.floor(v) + 0.5;   // a doorway sits on the middle of a square of the bots' map, so the bots find it
    const sill = o.sill === undefined ? 0.9 : o.sill, wh = o.wh || Math.min(1.9, fh - sill - 0.4), ww = o.ww || 1.3;   // (tall enough to climb through once the glass is gone)
    const cols = o.cols || ((L, c) => { const r = []; for (let u = -L / 2 + 1.6; u <= L / 2 - 1.5; u += 2.7) r.push(c + u); return r; });
    const wall = (ax, c0, a0, a1, mid, door) => {
      const cuts = [];
      let da = null;
      if (door) {
        da = snap(mid); cuts.push({ a: da, w: dw, y: 0, h: dh });
        if (o.windows !== false) for (let f = 1; f < F; f++) cuts.push({ a: da, w: dw, y: f * fh + sill, h: wh, glass: true });
      }
      if (o.windows !== false && (!o.win || o.win(ax, c0))) for (const a of cols(a1 - a0, mid, ax)) {
        if (da !== null && Math.abs(a - da) < (ww + dw) / 2 + 0.35) continue;
        if (a - ww / 2 < a0 + 0.25 || a + ww / 2 > a1 - 0.25) continue;
        for (let f = 0; f < F; f++) cuts.push({ a, w: ww, y: f * fh + sill, h: wh, glass: true });
      }
      wallRun(P, ax, c0, t, a0, a1, y0, h, wc, cuts);
      return da;
    };
    const X0 = x - sx / 2, X1 = x + sx / 2, Z0 = z - sz / 2, Z1 = z + sz / 2;
    const d0 = wall('x', Z1 - t / 2, X0, X1, x, side === 0);
    const d2 = wall('x', Z0 + t / 2, X0, X1, x, side === 2);
    const d1 = wall('z', X0 + t / 2, Z0 + t, Z1 - t, z, side === 1);
    const d3 = wall('z', X1 - t / 2, Z0 + t, Z1 - t, z, side === 3);
    const ev = o.eave === undefined ? 0.25 : o.eave, rc = o.roof || dk(wc, 0.8), roofR = [X0 - ev, Z0 - ev, X1 + ev, Z1 + ev], rt = o.rt || 0.3;
    if (F < 2) { slab(P, roofR, null, y0 + h, rt, rc); return [d0, d1, d2, d3][side]; }
    // stairs: two lanes along the back wall. Even flights climb one way in the lane by the wall, odd flights come back in the lane beside it.
    const n = Math.ceil(fh / 0.5), rise = fh / n, run = n * 0.6, lw = 1.3, u0 = x - run / 2, u1 = x + run / 2, vA = Z0 + t, vB = vA + lw, vC = vB + lw;
    const fc = o.floor || dk(wc, 0.62), sc = o.stairs || dk(wc, 0.5);
    for (let f = 1; f <= F; f++) {
      const H = f % 2 ? [u0, vA, u1, vB] : [u0, vB, u1, vC];
      if (f === F) slab(P, roofR, H, y0 + h, rt, rc); else slab(P, [X0 + t, Z0 + t, X1 - t, Z1 - t], H, y0 + f * fh - 0.25, 0.25, fc);
    }
    for (let j = 0; j < F; j++) for (let i = 0; i < n; i++) {
      const u = j % 2 ? u1 - (i + 0.5) * 0.6 : u0 + (i + 0.5) * 0.6;
      P.S(u, (j % 2 ? vB : vA) + lw / 2, 0.6, lw, (i + 1) * rise, sc, y0 + j * fh);
    }
    return side ? d1 : d0;
  }
  // A tower you climb on the inside: steps wind up round the walls to a deck at the top.
  function tower(P, x, z, w, h, wc, sc) {
    const t = 0.3, wi = w - 2 * t, c = wi / 4, da = Math.floor(x) + 0.5;
    const back = []; for (let y = 2.6; y + 1.2 < h - 0.6; y += 3) back.push({ a: x, w: 1.1, y, h: 1.2, glass: true });
    wallRun(P, 'x', z + w / 2 - t / 2, t, x - w / 2, x + w / 2, 0, h, wc, [{ a: da, w: 1.4, y: 0, h: 2.3 }]);
    wallRun(P, 'x', z - w / 2 + t / 2, t, x - w / 2, x + w / 2, 0, h, wc, back);
    wallRun(P, 'z', x - w / 2 + t / 2, t, z - wi / 2, z + wi / 2, 0, h, wc, []);
    wallRun(P, 'z', x + w / 2 - t / 2, t, z - wi / 2, z + wi / 2, 0, h, wc, []);
    const ring = [[-1.5, 1.5], [-1.5, 0.5], [-1.5, -0.5], [-1.5, -1.5], [-0.5, -1.5], [0.5, -1.5], [1.5, -1.5], [1.5, -0.5], [1.5, 0.5], [1.5, 1.5], [0.5, 1.5], [-0.5, 1.5]];
    const n = Math.round(h / 0.5);
    for (let k = 0; k < n; k++) {
      const q = ring[k % 12], top = (k + 1) * 0.5, last = k === n - 1;
      if (k < 2) P.S(x + q[0] * c, z + q[1] * c, c, c, top, sc, 0); else P.S(x + q[0] * c, z + q[1] * c, c, c, last ? 0.15 : 0.25, sc, top - (last ? 0.15 : 0.25));
    }
    // the deck: open above the last five steps, so your head has room on the way up (you are still half over the step behind you when you step up)
    P.S(x, z, 2 * c, 2 * c, 0.15, sc, h - 0.15);
    for (let r = 0; r < 12; r++) { let open = false; for (let k = n - 5; k < n; k++) if (k % 12 === r) open = true; if (!open) P.S(x + ring[r][0] * c, z + ring[r][1] * c, c, c, 0.15, sc, h - 0.15); }
    P.D(da - 0.74, z + w / 2 + 0.62, 0.08, 1.2, 2.2, dk(wc, 0.45), 0);          // the door, standing open
  }
  // An airfield control tower: the climbing tower with a room of glass on top.
  function ctower(P, x, z, h, wc) {
    const cab = [0.3, 0.34, 0.4], white = [0.93, 0.93, 0.9];
    tower(P, x, z, 5, h, wc, dk(wc, 0.6));
    P.S(x, z + 3.1, 7.4, 1.2, 0.3, cab, h - 0.3); P.S(x, z - 3.1, 7.4, 1.2, 0.3, cab, h - 0.3); P.S(x - 3.1, z, 1.2, 5, 0.3, cab, h - 0.3); P.S(x + 3.1, z, 1.2, 5, 0.3, cab, h - 0.3);
    const panes = (m, g) => [-g, 0, g].map((u) => ({ a: m + u, w: 1.9, y: 0.9, h: 1.3, glass: true }));
    wallRun(P, 'x', z + 3.55, 0.3, x - 3.7, x + 3.7, h, 2.8, cab, panes(x, 2.25)); wallRun(P, 'x', z - 3.55, 0.3, x - 3.7, x + 3.7, h, 2.8, cab, panes(x, 2.25));
    wallRun(P, 'z', x - 3.55, 0.3, z - 3.4, z + 3.4, h, 2.8, cab, panes(z, 2.1)); wallRun(P, 'z', x + 3.55, 0.3, z - 3.4, z + 3.4, h, 2.8, cab, panes(z, 2.1));
    P.S(x, z, 8, 8, 0.3, white, h + 2.8);
  }

  // ---------- the very big maps (Free-for-all only) ----------
  // A town in the middle, two airfields with runways, army camps, farms, hills and ponds, with vehicles parked all over.
  // Like every map they are point-symmetric: whatever is built on one half is mirrored on the other.
  function bigBuild(b, def, T) {
    const hx = def.hx, hz = def.hz, fx = T.flip || 1, keep = [], veh = def.vehicles = [];
    const S = (x, z, sx, sz, h, c, y) => b.sym(x * fx, z, sx, sz, h, c, { y: y || 0, flat: true });   // solid
    const D = (x, z, sx, sz, h, c, y, e) => nsym(b, x * fx, z, sx, sz, h, c, y, e);                      // decoration
    const P = { S, D, G: (x, z, sx, sz, h, y) => { b.glass(x * fx, z, sx, sz, h, T.glass, y); b.glass(-x * fx, -z, sx, sz, h, T.glass, y); } };   // (for the walk-in buildings)
    const hold = (x, z, sx, sz) => keep.push([x * fx - sx / 2, z - sz / 2, x * fx + sx / 2, z + sz / 2]);  // ground that stays clear of trees and rocks
    const taken = (x, z, m) => {
      for (const k of keep) if ((x > k[0] - m && x < k[2] + m && z > k[1] - m && z < k[3] + m) || (-x > k[0] - m && -x < k[2] + m && -z > k[1] - m && -z < k[3] + m)) return true;
      return false;
    };
    const park = (type, x, z, yaw) => { veh.push({ type, x: x * fx, z, yaw: yaw * fx }, { type, x: -x * fx, z: -z, yaw: yaw * fx + Math.PI }); hold(x, z, 10, 10); };
    const white = [0.93, 0.93, 0.9], grey = [0.5, 0.52, 0.56], dark = [0.2, 0.21, 0.24], yellow = [0.95, 0.8, 0.2];

    // ---- roads: one east-west, one north-south, crossing in the town ----
    nb(b, 0, 0, 2 * hx, 7, 0.05, T.road); nb(b, 0, 0, 7, 2 * hz, 0.052, T.road);
    for (let x = -hx + 6; x < hx; x += 9) if (Math.abs(x) > 6) nb(b, x, 0, 3.4, 0.24, 0.09, T.line);
    for (let z = -hz + 6; z < hz; z += 9) if (Math.abs(z) > 6) nb(b, 0, z, 0.24, 3.4, 0.09, T.line);
    keep.push([-hx, -5.5, hx, 5.5], [-5.5, -hz, 5.5, hz]);
    for (let x = 60; x < hx - 10; x += 34) { D(x, 5.2, 0.22, 0.22, 5, dark, 0); D(x, 4.4, 0.3, 1.8, 0.14, dark, 5); D(x, 3.7, 0.5, 0.5, 0.14, [1, 0.95, 0.75], 4.88, 1); }

    // ---- houses ----
    function house(x, z, sx, sz, h, wc, rc, steps) {
      // you can walk in: a doorway at the front, windows of real glass, a floor on every storey and stairs up to the roof
      const floors = Math.max(1, Math.floor((h - 0.6) / 3.1)), fh = h / floors, wood = [0.5, 0.36, 0.22];
      const da = shell(P, x, z, sx, sz, h, wc, { floors, roof: rc });
      D(x, z, sx - 0.6, sz - 0.6, 0.04, dk(wc, 0.55), 0);                                             // the floor inside
      D(x + sx / 2 + 0.28, z, 0.06, sz + 0.56, 0.3, dk(rc, 0.8), h + 0.3); D(x - sx / 2 - 0.28, z, 0.06, sz + 0.56, 0.3, dk(rc, 0.8), h + 0.3);
      D(x, z + sz / 2 + 0.28, sx + 0.5, 0.06, 0.3, dk(rc, 0.8), h + 0.3); D(x, z - sz / 2 - 0.28, sx + 0.5, 0.06, 0.3, dk(rc, 0.8), h + 0.3);   // a low rim round the roof
      D(da - 0.94, z + sz / 2 + 0.65, 0.08, 1.3, 2.2, T.door, 0); D(da, z + sz / 2 + 0.55, 2.6, 1.1, 0.12, dk(rc, 0.9), 2.5);   // the door stands open, under a little roof
      D(x + sx * 0.3, z + sz * 0.26, 1.5, 1.5, 1.0, grey, h + 0.3); D(x - sx * 0.32, z + sz * 0.2, 0.7, 0.7, 1.6, dk(wc, 0.7), h + 0.3);
      // a little furniture: a table in the corner, a rug, and a lamp on every ceiling
      S(x + sx / 2 - 1.3, z + sz / 2 - 1.5, 1.4, 1.0, 0.75, wood); D(x - 1.2, z + sz * 0.16, 2.6, 1.8, 0.05, T.roofs[Math.abs(Math.round(x + z)) % T.roofs.length], 0);
      for (let f = 0; f < floors; f++) D(x, z + sz * 0.2, 0.5, 0.5, 0.08, [1, 0.95, 0.8], (f + 1) * fh - (f === floors - 1 ? 0.08 : 0.33), 1);
      if (steps) {
        // outside steps up to the roof
        const n = Math.round(h / 0.5);
        for (let i = 0; i < n; i++) S(x - sx / 2 - 0.75, z - sz / 2 + 0.4 + i * 0.62, 1.5, 0.62, (i + 1) * 0.5, [0.6, 0.6, 0.62]);
      }
    }
    const heights = [4, 10.5, 7.5, 4.5, 13.5, 7.5, 4, 16.5];
    let li = 0;
    for (const x of [-39, -17]) for (const z of [-30, -13, 13, 30]) {
      const i = li++;
      hold(x, z, 17, 14);
      if (i === 1) {
        // the motor pool: you start the match beside it
        D(x, z, 15, 11, 0.07, T.tarmac); for (const u of [-5, 0, 5]) D(x + u, z, 0.2, 9, 0.1, yellow);
        park('buggy', x - 2.5, z, 0); park('jeep', x + 2.6, z, 0);
        S(x - 7.6, z - 3, 0.9, 4.2, 1.0, T.sand); S(x + 7.6, z + 2.5, 0.9, 4.2, 1.0, T.sand);
        D(x - 6.6, z + 4.6, 0.2, 0.2, 3.4, dark, 0); D(x - 6.6, z + 4.6, 1.8, 0.1, 0.9, yellow, 2.5, 0.3);
        continue;
      }
      if (i === 6) {
        // the park: a fountain with benches
        D(x, z, 15, 12, 0.07, T.park); S(x, z, 4.2, 4.2, 0.55, [0.72, 0.72, 0.75]); D(x, z, 3.4, 3.4, 0.1, T.water, 0.5, 0.25); S(x, z, 0.9, 0.9, 2.6, [0.78, 0.78, 0.8]); D(x, z, 1.6, 1.6, 0.2, [0.78, 0.78, 0.8], 2.6);
        for (const q of [-1, 1]) { D(x + q * 5.2, z, 0.6, 2, 0.5, [0.5, 0.36, 0.22], 0); D(x, z + q * 4.6, 2, 0.6, 0.5, [0.5, 0.36, 0.22], 0); }
        continue;
      }
      const sx = 9 + Math.floor(b.rnd() * 5), sz = 8 + Math.floor(b.rnd() * 3), h = heights[(i + T.seed) % heights.length];
      house(x, z, sx, sz, h, T.walls[(i + T.seed) % T.walls.length], T.roofs[i % T.roofs.length], h <= 4.5);
    }
    def.start = { x: -39 * fx, z: -2.5 };
    // barricades and crates in the streets
    S(-28, -21.5, 3.6, 0.9, 1.0, T.sand); S(-28, 21.5, 3.6, 0.9, 1.0, T.sand); S(-50, 21, 0.9, 3.6, 1.0, T.sand);
    crate(b, -27.5 * fx, 6.5, 1.5, 1.5, 1.5, [0.72, 0.55, 0.35]); crate(b, -9 * fx, -21.5, 1.6, 1.6, 1.3, [0.72, 0.55, 0.35]); crate(b, -28 * fx, -38, 2, 2, 1.6, [0.6, 0.5, 0.3]);
    // a fuel station on the road out of town
    {
      const x = -86, z = 12;
      hold(x, z, 22, 16); D(x, z, 20, 13, 0.07, T.tarmac);
      for (const u of [-6, 6]) for (const q of [-3, 3]) S(x + u, z + q, 0.45, 0.45, 4.2, white);
      S(x, z, 14.5, 8.5, 0.5, [0.9, 0.3, 0.25], 4.2); D(x, z, 14.7, 8.7, 0.16, white, 4.36);
      for (const u of [-3, 3]) { S(x + u, z, 0.9, 1.4, 1.5, [0.85, 0.85, 0.88]); D(x + u, z, 0.95, 0.6, 0.4, [0.2, 0.9, 0.5], 1.0, 0.5); }
      house(x, z + 12, 9, 6, 4, T.walls[1], T.roofs[0], false); hold(x, z + 12, 11, 8);
      park('jeep', x + 9, z + 1, Math.PI / 2);
    }

    // ---- the airfield: a runway with two jets, hangars, a tower and a helicopter ----
    {
      const rx = -185, z0 = -150, z1 = 46, zm = (z0 + z1) / 2, len = z1 - z0;
      D(rx, zm, 18, len, 0.06, T.tarmac); hold(rx, zm, 24, len + 8);
      for (let z = z0 + 14; z < z1 - 14; z += 10) D(rx, z, 0.45, 5, 0.1, white);
      for (let k = -3; k <= 3; k++) { D(rx + k * 2.3, z1 - 6, 1.1, 6, 0.1, white); D(rx + k * 2.3, z0 + 6, 1.1, 6, 0.1, white); }
      for (let z = z0 + 4; z <= z1 - 2; z += 12) for (const q of [-1, 1]) D(rx + q * 9.5, z, 0.3, 0.3, 0.3, [1, 0.9, 0.45], 0, 1);
      park('jet', rx - 4.6, z1 - 12, 0); park('jet', rx + 4.6, z1 - 12, 0);
      D(-163, 6, 26, 76, 0.06, dk(T.tarmac, 1.12)); hold(-163, 6, 28, 78);
      for (const hz0 of [-14, 14]) {
        // a hangar, open towards the runway
        const x = -158;
        S(x + 7, hz0, 1, 17, 6.6, T.metal); S(x, hz0 - 8, 14, 1, 6.6, T.metal); S(x, hz0 + 8, 14, 1, 6.6, T.metal);
        S(x, hz0, 15.5, 17.6, 0.6, dk(T.metal, 0.8), 6.6); D(x, hz0, 12, 14, 0.4, dk(T.metal, 0.9), 7.2);
        for (const u of [-5, 0, 5]) { D(x + u, hz0, 0.3, 16, 0.3, dk(T.metal, 0.6), 6.3); D(x + u, hz0, 0.5, 0.5, 0.1, [1, 1, 0.85], 6.18, 1); }
        D(x - 7.4, hz0, 0.4, 16, 0.6, yellow, 6.0); D(x, hz0, 13, 15, 0.07, [0.36, 0.38, 0.42]);
        crate(b, (x + 4) * fx, hz0 - 5, 1.6, 1.6, 1.4, [0.42, 0.5, 0.3]); crate(b, (x + 4.6) * fx, hz0 + 5.4, 1.3, 1.3, 1.1, [0.72, 0.55, 0.35]);
      }
      // control tower
      ctower(P, -164, 36, 13, [0.82, 0.82, 0.8]);                                  // (you climb it on the inside)
      D(-164, 36, 0.2, 0.2, 5, dark, 16.1); D(-164, 36, 0.4, 0.4, 0.4, [1, 0.2, 0.2], 21, 1);
      // helipad
      D(-152, -36, 11, 11, 0.07, dark); D(-152, -36, 9.6, 9.6, 0.1, [0.32, 0.33, 0.36]);
      for (const q of [-1, 1]) D(-152 + q * 1.6, -36, 0.6, 4.6, 0.12, white); D(-152, -36, 3.2, 0.6, 0.12, white);
      park('heli', -152, -36, Math.PI / 2);
      // fuel tanks and a parked jeep
      for (const z of [-58, -68]) { S(-166, z, 8, 4.4, 3.6, white); D(-166, z, 8.2, 1, 3.7, [0.85, 0.3, 0.25], 0); D(-166, z, 1, 1, 0.6, grey, 3.6); }
      hold(-166, -63, 12, 18);
      park('jeep', -154, 30, Math.PI / 2);
      park('flak', -171, 0, Math.PI / 2);   // an anti-air gun guards the runway
      D(-173, -20, 0.2, 0.2, 5, dark, 0); D(-172.2, -20, 1.6, 0.5, 0.5, [1, 0.5, 0.15], 4.4);   // windsock
    }

    // ---- the army camp: tents inside a ring of sandbags, with a tank, a jeep and a helicopter ----
    {
      const cx = -112, cz = 104;
      D(cx, cz, 66, 56, 0.06, T.dirt); hold(cx, cz, 72, 62);
      for (let u = -28; u <= 28; u += 7) { if (Math.abs(u) < 6) continue; S(cx + u, cz - 27.5, 6, 1.2, 1.5, T.sand); S(cx + u, cz + 27.5, 6, 1.2, 1.5, T.sand); D(cx + u, cz - 27.5, 6.1, 1.3, 0.12, dk(T.sand, 0.8), 0.7); D(cx + u, cz + 27.5, 6.1, 1.3, 0.12, dk(T.sand, 0.8), 0.7); }
      for (let u = -21; u <= 21; u += 7) { if (Math.abs(u) < 6) continue; S(cx - 32.5, cz + u, 1.2, 6, 1.5, T.sand); S(cx + 32.5, cz + u, 1.2, 6, 1.5, T.sand); }
      for (const [tx, tz] of [[-22, -16], [-10, -16], [2, -16], [-22, 15], [-10, 15]]) {
        const x = cx + tx, z = cz + tz;
        // a tent you can walk into: the flap at one end is open
        const dz = shell(P, x, z, 6, 4.4, 2.0, T.canvas, { t: 0.2, side: 1, windows: false, dw: 1.6, dh: 9, roof: T.canvas, eave: 0.1, rt: 0.2 });
        D(x, z, 6.2, 2.8, 0.7, dk(T.canvas, 0.9), 2.2); D(x, z, 6.3, 1.0, 0.4, dk(T.canvas, 0.8), 2.9); D(x - 3.3, dz - 0.84, 0.6, 0.07, 1.9, dk(T.canvas, 0.5), 0);
        D(x, z, 5.6, 4, 0.04, dk(T.canvas, 0.6), 0); S(x + 1.9, z - 1.2, 1.9, 0.9, 0.45, dk(T.canvas, 1.25)); D(x + 2.5, z - 1.2, 0.5, 0.7, 0.12, [0.9, 0.9, 0.86], 0.45);   // a camp bed
      }
      for (const [tx, tz] of [[-28, -23], [28, 23]]) {
        // a watchtower
        const x = cx + tx, z = cz + tz;
        for (const u of [-1.6, 1.6]) for (const q of [-1.6, 1.6]) S(x + u, z + q, 0.4, 0.4, 5, [0.45, 0.33, 0.2]);
        S(x, z, 4.2, 4.2, 0.4, [0.5, 0.38, 0.24], 5); D(x, z, 4.6, 4.6, 0.3, dk(T.canvas, 0.75), 7.6);
        for (const u of [-1.9, 1.9]) { D(x + u, z, 0.14, 4, 0.9, [0.45, 0.33, 0.2], 5.4); D(x, z + u, 4, 0.14, 0.9, [0.45, 0.33, 0.2], 5.4); }
        for (const u of [-1.9, 1.9]) for (const q of [-1.9, 1.9]) D(x + u, z + q, 0.18, 0.18, 2.4, [0.45, 0.33, 0.2], 5.4);
      }
      D(cx + 19, cz - 17, 11, 11, 0.09, dark); D(cx + 19, cz - 17, 9.6, 9.6, 0.12, [0.32, 0.33, 0.36]);
      for (const q of [-1, 1]) D(cx + 19 + q * 1.6, cz - 17, 0.6, 4.6, 0.14, white); D(cx + 19, cz - 17, 3.2, 0.6, 0.14, white);
      park('heli', cx + 19, cz - 17, 0); park('tank', cx + 20, cz + 14, Math.PI / 2); park('jeep', cx + 6, cz + 2, Math.PI / 2);
      park('flak', cx - 23, cz - 5, 0);
      // radar, flag and ammo crates
      S(cx - 4, cz + 2, 3, 3, 2.2, [0.36, 0.42, 0.3]); D(cx - 4, cz + 2, 0.4, 0.4, 2, grey, 2.2); D(cx - 4, cz + 2, 3.6, 0.5, 2.4, [0.8, 0.82, 0.85], 4.0); D(cx - 4, cz + 2.4, 2.6, 0.3, 1.6, [0.7, 0.72, 0.75], 4.4);
      D(cx - 28, cz + 2, 0.2, 0.2, 8, dark, 0); D(cx - 26.9, cz + 2, 2.0, 0.08, 1.2, T.flag, 6.6, 0.2);
      crate(b, (cx - 16) * fx, cz + 2, 1.6, 1.6, 1.3, [0.42, 0.5, 0.3]); crate(b, (cx - 14) * fx, cz + 3.4, 1.2, 1.2, 1.0, [0.42, 0.5, 0.3]); crate(b, (cx + 6) * fx, cz + 20, 2, 2, 1.6, [0.72, 0.55, 0.35]);
    }

    // ---- the farm: a barn, silos, fields and a windmill ----
    {
      const cx = -76, cz = -100;
      hold(cx, cz, 70, 58);
      {
        // the barn: the big doors stand open, with bales of hay inside
        const bx = cx - 14, bz = cz - 8, da = shell(P, bx, bz, 14, 10, 6.6, T.barn, { dw: 3.6, dh: 4, windows: false, roof: dk(T.barn, 0.6), eave: 0.3 });
        D(bx, bz, 14.6, 7, 1.2, dk(T.barn, 0.6), 6.9); D(bx, bz, 14.7, 3.4, 1.0, dk(T.barn, 0.5), 8.1); D(bx, bz, 13.4, 9.4, 0.04, dk(T.dirt, 0.8), 0);
        for (const q of [-1, 1]) { D(da + q * 1.92, bz + 5.03, 0.24, 0.08, 4.2, white, 0); D(da + q * 2.7, bz + 5.06, 1.7, 0.08, 3.8, dk(T.barn, 0.8), 0.1); }
        D(da, bz + 5.03, 4.08, 0.08, 0.24, white, 4); D(da, bz + 5.04, 1.4, 0.07, 1.2, white, 4.8);
        S(bx - 5, bz - 3.4, 1.9, 1.4, 1.3, [0.86, 0.74, 0.36]); S(bx - 3, bz - 3.4, 1.9, 1.4, 1.3, [0.86, 0.74, 0.36]); S(bx - 4, bz - 3.4, 1.9, 1.4, 1.3, [0.82, 0.7, 0.32], 1.3); S(bx + 5.2, bz - 2, 1.4, 1.9, 1.3, [0.86, 0.74, 0.36]);
      }
      for (const u of [0, 6]) { S(cx - 1 + u, cz - 14, 4.4, 4.4, 11, [0.82, 0.84, 0.86]); D(cx - 1 + u, cz - 14, 3.6, 3.6, 0.8, [0.6, 0.62, 0.66], 11); D(cx - 1 + u, cz - 14, 2.2, 2.2, 0.6, [0.5, 0.52, 0.56], 11.8); D(cx - 1 + u, cz - 14, 4.5, 4.5, 0.3, [0.6, 0.62, 0.66], 5.4); }
      for (let k = 0; k < 7; k++) D(cx + 16, cz - 20 + k * 3.4, 26, 2.2, 0.08, k % 2 ? T.crop : dk(T.dirt, 0.85));
      for (let k = 0; k < 6; k++) S(cx - 2 + (k % 3) * 2.6, cz + 12 + Math.floor(k / 3) * 2.2, 1.9, 1.4, 1.3, [0.86, 0.74, 0.36]);
      for (let u = -14; u <= 14; u += 2) { D(cx + 16 + u, cz + 5.6, 0.16, 0.16, 1.1, [0.5, 0.36, 0.22], 0); D(cx + 16 + u, cz - 23.4, 0.16, 0.16, 1.1, [0.5, 0.36, 0.22], 0); }
      D(cx + 16, cz + 5.6, 28.4, 0.1, 0.12, [0.5, 0.36, 0.22], 0.8); D(cx + 16, cz - 23.4, 28.4, 0.1, 0.12, [0.5, 0.36, 0.22], 0.8);
      S(cx - 28, cz + 14, 3, 3, 10, [0.8, 0.76, 0.66]); D(cx - 28, cz + 14, 3.4, 3.4, 0.6, dk(T.barn, 0.7), 10);
      D(cx - 28, cz + 15.7, 0.5, 0.2, 9, white, 5.5); D(cx - 28, cz + 15.7, 9, 0.2, 0.5, white, 9.75);
      park('buggy', cx - 20, cz + 4, 0); park('buggy', cx - 4, cz + 2, Math.PI);
    }

    // ---- hills you can walk or drive up: wide steps of rock ----
    function hill(x, z, sx, sz, n, top) {
      hold(x, z, sx + 4, sz + 4);
      for (let i = 0; i < n; i++) S(x, z, sx - i * 5.4, sz - i * 4.6, 0.55 * (i + 1), i % 2 ? T.rock : dk(T.rock, 0.9));
      if (top) top(0.55 * n);
    }
    hill(-106, -40, 46, 36, 7, (y) => {
      // the lookout bunker: a way in at the side, and a slit of glass to look out of
      shell(P, -108, -40, 4.6, 3.6, 2.2, [0.4, 0.42, 0.44], { y, side: 1, dw: 1.2, dh: 9, sill: 1.1, wh: 0.5, ww: 1.8, cols: (L, c, ax) => (ax === 'x' ? [c] : []), roof: [0.3, 0.32, 0.34], eave: 0.2, rt: 0.25 });
      D(-103.5, -41, 0.25, 0.25, 13, dark, y); D(-103.5, -41, 1.6, 0.14, 0.14, dark, y + 9); D(-103.5, -41, 1.1, 0.14, 0.14, dark, y + 11); D(-103.5, -41, 0.4, 0.4, 0.4, [1, 0.2, 0.2], y + 13, 1);
    });
    hill(-34, 96, 30, 26, 4, (y) => { S(-34, 96, 2.4, 2.4, 1.6, T.rock, y); D(-34, 96, 1.4, 1.4, 0.9, dk(T.rock, 1.1), y + 1.6); });
    hill(-140, 48, 22, 18, 3);
    park('buggy', -62, 62, 0.6);

    // ---- a pond ----
    {
      const x = -92, z = 40;
      hold(x, z, 44, 32);
      D(x, z, 36, 22, 0.07, T.water, 0, T.ice ? 0.1 : 0.2); D(x + 4, z + 3, 26, 28, 0.072, T.water, 0, T.ice ? 0.1 : 0.2); D(x - 6, z - 2, 40, 14, 0.074, T.water, 0, T.ice ? 0.1 : 0.2);
      D(x, z, 38, 24, 0.04, T.shore); D(x + 4, z + 3, 28, 30, 0.042, T.shore); D(x - 6, z - 2, 42, 16, 0.044, T.shore);
      for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 13 + (i % 3) * 3; D(x + Math.cos(a) * r * 1.3, z + Math.sin(a) * r * 0.8, 0.18, 0.18, 1.3 + (i % 2) * 0.5, T.ice ? white : [0.3, 0.5, 0.2], 0); }
      S(x + 21.5, z - 8, 6, 2.2, 0.5, [0.5, 0.36, 0.22]); D(x + 19, z - 8, 0.3, 0.3, 1.3, [0.4, 0.28, 0.16], 0);
    }

    // ---- a depot of shipping containers ----
    {
      const x = -26, z = -98;
      hold(x, z, 34, 30); D(x, z, 30, 26, 0.06, T.dirt);
      container(b, (x - 8) * fx, z - 6, 6.4, 2.6, 2.7, [0.9, 0.5, 0.2]); container(b, (x + 2) * fx, z - 6, 6.4, 2.6, 2.7, [0.2, 0.6, 0.62]);
      container(b, (x + 9) * fx, z + 2, 2.6, 6.4, 2.7, [0.85, 0.3, 0.28]); container(b, (x - 6) * fx, z + 6, 6.4, 2.6, 2.7, [0.3, 0.45, 0.8]);
      S(x - 6, z + 6, 6.4, 2.6, 2.7, [0.92, 0.76, 0.25], 2.7);
      crate(b, (x + 1) * fx, z + 4, 1.6, 1.6, 1.4, [0.72, 0.55, 0.35]); crate(b, (x + 2.8) * fx, z + 4.4, 1.2, 1.2, 1.0, [0.6, 0.5, 0.3]);
      park('buggy', x + 2, z + 10, -Math.PI / 2);
    }

    // ---- the army depot (build 59): two rows of army vehicles on a concrete yard ----
    {
      const x = -176, z = -100, row1 = ['apc', 'ifv', 'spg', 'aav', 'amph', 'bridge', 'mlv', 'rart'], row2 = ['atv', 'hmv', 'mrap', 'recon', 'atruck', 'truck', 'ambo', 'cmd'];
      hold(x, z, 70, 34); D(x, z, 66, 30, 0.06, T.tarmac);
      for (let i = 0; i < 8; i++) {
        const px = x - 28 + i * 8;
        D(px - 4, z, 0.2, 26, 0.09, yellow);
        park(row1[i], px, z - 8, Math.PI); park(row2[i], px, z + 8, 0);
      }
      D(x + 32, z, 0.2, 26, 0.09, yellow); D(x, z, 66, 0.3, 0.09, white);
      for (const q of [-1, 1]) { D(x + q * 33.6, z - 15, 0.25, 0.25, 6, dark, 0); D(x + q * 33.6, z - 15, 0.6, 0.6, 0.3, [1, 0.95, 0.75], 5.8, 1); }
    }

    // ---- trees, rocks, bushes and tufts all over the open ground ----
    const tree = (x, z, q) => {
      if (T.tree === 'pine') { b.sym(x, z, 0.6, 0.6, 2.2 * q, [0.36, 0.25, 0.16], { flat: true }); pine(b, x, z, q); pine(b, -x, -z, q); return; }
      if (T.tree === 'cactus') {
        b.sym(x, z, 0.8, 0.8, 3 * q, T.leaf, { flat: true });
        nsym(b, x + 0.75, z, 0.7, 0.45, 0.45, T.leaf, 1.3 * q); nsym(b, x + 0.95, z, 0.45, 0.45, 1.1 * q, T.leaf, 1.3 * q); nsym(b, x - 0.75, z, 0.7, 0.45, 0.45, dk(T.leaf, 0.9), 0.9 * q); nsym(b, x - 0.95, z, 0.45, 0.45, 0.9 * q, dk(T.leaf, 0.9), 0.9 * q);
        return;
      }
      b.sym(x, z, 0.6, 0.6, 3.2 * q, [0.4, 0.28, 0.17], { flat: true });
      nsym(b, x, z, 3.4 * q, 3.4 * q, 2.2 * q, T.leaf, 2.6 * q); nsym(b, x + 0.5, z - 0.4, 2.4 * q, 2.4 * q, 1.6 * q, dk(T.leaf, 1.14), 4.4 * q); nsym(b, x - 0.7, z + 0.6, 2 * q, 2 * q, 1.4 * q, dk(T.leaf, 0.88), 3.1 * q);
    };
    const spot = () => [(b.rnd() * 2 - 1) * (hx - 7), (b.rnd() * 2 - 1) * (hz - 7)];
    for (let i = 0, n = 0; i < 400 && n < T.trees; i++) { const [x, z] = spot(); if (taken(x, z, 3)) continue; tree(x, z, 0.85 + b.rnd() * 0.6); keep.push([x - 1, z - 1, x + 1, z + 1]); n++; }
    for (let i = 0, n = 0; i < 300 && n < 34; i++) {
      const [x, z] = spot(); if (taken(x, z, 4)) continue;
      const w = 1.6 + b.rnd() * 2.8, d = 1.6 + b.rnd() * 2.4, h = 1.0 + b.rnd() * 1.6;
      b.sym(x, z, w, d, h, T.rock, { flat: true }); nsym(b, x + w * 0.12, z - d * 0.1, w * 0.6, d * 0.6, 0.6, dk(T.rock, 1.12), h); if (T.cap) nsym(b, x, z, w * 0.8, d * 0.8, 0.12, T.cap, h + 0.02);
      keep.push([x - w, z - d, x + w, z + d]); n++;
    }
    for (let i = 0, n = 0; i < 300 && n < 44; i++) { const [x, z] = spot(); if (taken(x, z, 2.5)) continue; const q = 0.8 + b.rnd() * 0.8; nsym(b, x, z, 1.8 * q, 1.5 * q, 1.0 * q, T.bush); nsym(b, x + 0.4, z + 0.3, 1.1 * q, 1.2 * q, 0.5 * q, dk(T.bush, 1.15), 0.9 * q); n++; }
    for (let i = 0; i < 170; i++) { const [x, z] = spot(); if (taken(x, z, 1)) continue; nsym(b, x, z, 0.5, 0.5, 0.22 + b.rnd() * 0.2, T.tufts[i % T.tufts.length]); }
    for (let i = 0, n = 0; i < 200 && n < 16; i++) { const [x, z] = spot(); if (taken(x, z, 24)) continue; nsym(b, x, z, 18 + b.rnd() * 22, 14 + b.rnd() * 18, 0.03, dk(def.pal.ground, 0.9 + b.rnd() * 0.18)); n++; }

    // ---- mountains beyond the walls, and clouds ----
    for (let i = 0; i < 26; i++) {
      const side = i % 2, u = (b.rnd() * 2 - 1), w = 46 + b.rnd() * 50, h = 16 + b.rnd() * 44, off = 26 + b.rnd() * 46;
      const x = side ? u * (hx + 40) : hx + off, z = side ? hz + off : u * (hz + 40);
      // each one is a stack of three blocks, the colour of the ground at its foot and of bare rock (or snow) on top
      const g = def.pal.ground, foot = [(g[0] + T.rock[0]) / 2 * 0.85, (g[1] + T.rock[1]) / 2 * 0.85, (g[2] + T.rock[2]) / 2 * 0.85], sh = 0.8 + b.rnd() * 0.25;
      nsym(b, x, z, w, w * 0.8, h * 0.45, dk(foot, sh)); nsym(b, x + 3, z - 2, w * 0.72, w * 0.6, h * 0.33, dk(T.rock, sh), h * 0.45); nsym(b, x + 6, z - 4, w * 0.42, w * 0.38, h * 0.26, T.cap || dk(T.rock, sh * 1.15), h * 0.78);
    }
    for (let i = 0; i < 30; i++) {
      const x = (b.rnd() * 2 - 1) * (hx + 140), z = (b.rnd() * 2 - 1) * (hz + 140), y = 105 + b.rnd() * 40, w = 22 + b.rnd() * 26, d = 12 + b.rnd() * 14;
      nb(b, x, z, w, d, 3.4, [1, 1, 1], y); nb(b, x + w * 0.2, z + d * 0.15, w * 0.6, d * 0.7, 3, [1, 1, 1], y + 2.8); nb(b, x - w * 0.3, z - d * 0.1, w * 0.5, d * 0.6, 2.2, [0.94, 0.95, 0.97], y - 1.8);
    }
  }
  function bigMap(o) {
    return {
      id: o.id, name: o.name, desc: o.desc, only: o.only, party: o.party, big: true, hx: 220, hz: 160, seed: o.seed * 13 + 5, pads: [],
      spawns: [[{ x: -6, z: 8 }], [{ x: 6, z: -8 }]],   // (a fallback only: Free-for-all finds its own places to come back in)
      pal: o.pal, env: o.env, vehicles: [],
      build(b) { bigBuild(b, this, o); }
    };
  }
  TR.BIGMAPS = [
    bigMap({
      id: 'valley', name: 'Thunder Valley', desc: 'A huge green valley. A town, two airfields and army camps.', seed: 1, flip: 1, trees: 62, tree: 'leaf',
      pal: { ground: [0.4, 0.56, 0.32], wall: [0.46, 0.44, 0.42] },
      env: { skyTop: [0.24, 0.52, 0.95], fog: [0.76, 0.87, 0.97], sun: [0.45, 0.8, 0.38], sunCol: [0.8, 0.76, 0.66], amb: [0.5, 0.54, 0.6], fogD: 0.0031 },
      road: [0.28, 0.29, 0.32], line: [0.92, 0.88, 0.6], tarmac: [0.33, 0.34, 0.37], dirt: [0.56, 0.47, 0.34], sand: [0.74, 0.66, 0.46], canvas: [0.4, 0.46, 0.3], metal: [0.6, 0.64, 0.68],
      rock: [0.5, 0.5, 0.52], leaf: [0.2, 0.5, 0.22], bush: [0.24, 0.48, 0.2], water: [0.25, 0.55, 0.9], shore: [0.72, 0.66, 0.46], park: [0.34, 0.62, 0.3], crop: [0.76, 0.7, 0.3], barn: [0.72, 0.2, 0.18],
      glass: [0.55, 0.8, 0.95], door: [0.36, 0.24, 0.16], flag: [0.95, 0.8, 0.2], tufts: [[0.3, 0.62, 0.26], [0.95, 0.85, 0.3], [0.9, 0.4, 0.5], [0.34, 0.66, 0.3]],
      walls: [[0.9, 0.86, 0.76], [0.8, 0.52, 0.4], [0.7, 0.76, 0.82], [0.86, 0.78, 0.56], [0.62, 0.68, 0.6]], roofs: [[0.6, 0.26, 0.2], [0.3, 0.34, 0.42], [0.42, 0.3, 0.22]]
    }),
    bigMap({
      id: 'ridge', name: 'Frost Ridge', desc: 'Deep snow and pine trees. Frozen ponds and long runways.', only: 'xmas', seed: 2, flip: -1, trees: 70, tree: 'pine', ice: true,
      pal: { ground: [0.88, 0.9, 0.95], wall: [0.6, 0.65, 0.74] },
      env: { skyTop: [0.42, 0.62, 0.9], fog: [0.86, 0.91, 0.98], sun: [0.3, 0.72, -0.5], sunCol: [0.66, 0.64, 0.68], amb: [0.6, 0.64, 0.74], fogD: 0.0036, weather: 'snow' },
      road: [0.34, 0.36, 0.4], line: [0.95, 0.95, 0.98], tarmac: [0.4, 0.42, 0.46], dirt: [0.7, 0.72, 0.76], sand: [0.66, 0.68, 0.7], canvas: [0.86, 0.87, 0.9], metal: [0.56, 0.62, 0.7],
      rock: [0.56, 0.6, 0.68], cap: [0.97, 0.98, 1], leaf: [0.16, 0.36, 0.24], bush: [0.8, 0.86, 0.92], water: [0.7, 0.88, 1], shore: [0.8, 0.86, 0.94], park: [0.82, 0.88, 0.94], crop: [0.8, 0.82, 0.86], barn: [0.6, 0.22, 0.2],
      glass: [1, 0.86, 0.5], door: [0.3, 0.2, 0.14], flag: [0.3, 0.6, 1], tufts: [[0.96, 0.97, 1], [0.78, 0.84, 0.92], [0.7, 0.78, 0.9]],
      walls: [[0.56, 0.4, 0.28], [0.7, 0.3, 0.26], [0.5, 0.56, 0.64], [0.78, 0.74, 0.68], [0.44, 0.34, 0.26]], roofs: [[0.94, 0.95, 0.98], [0.86, 0.9, 0.96], [0.9, 0.92, 0.96]]
    }),
    bigMap({
      id: 'dunes', name: 'Scorch Flats', desc: 'A wide hot desert. Nothing to hide behind but rocks and cactus.', seed: 3, flip: 1, trees: 40, tree: 'cactus',
      pal: { ground: [0.86, 0.74, 0.5], wall: [0.66, 0.5, 0.36] },
      env: { skyTop: [0.3, 0.5, 0.9], fog: [0.96, 0.86, 0.7], sun: [-0.5, 0.62, 0.4], sunCol: [0.86, 0.7, 0.52], amb: [0.56, 0.5, 0.48], fogD: 0.0034, weather: 'dust' },
      road: [0.36, 0.33, 0.3], line: [0.96, 0.9, 0.7], tarmac: [0.4, 0.38, 0.36], dirt: [0.74, 0.6, 0.4], sand: [0.8, 0.7, 0.5], canvas: [0.76, 0.66, 0.46], metal: [0.7, 0.66, 0.58],
      rock: [0.72, 0.5, 0.36], leaf: [0.3, 0.56, 0.3], bush: [0.6, 0.6, 0.3], water: [0.2, 0.62, 0.72], shore: [0.5, 0.66, 0.36], park: [0.7, 0.62, 0.4], crop: [0.62, 0.66, 0.3], barn: [0.8, 0.6, 0.36],
      glass: [0.4, 0.7, 0.9], door: [0.3, 0.46, 0.56], flag: [1, 0.4, 0.2], tufts: [[0.74, 0.64, 0.4], [0.62, 0.6, 0.3], [0.92, 0.82, 0.6]],
      walls: [[0.92, 0.84, 0.68], [0.86, 0.7, 0.52], [0.96, 0.92, 0.84], [0.78, 0.6, 0.46], [0.9, 0.8, 0.6]], roofs: [[0.7, 0.42, 0.28], [0.86, 0.8, 0.66], [0.5, 0.36, 0.26]]
    }),
    // the New Year map: the valley at night, with lit windows and fireworks all around
    bigMap({
      id: 'festival', name: 'Firework Valley', desc: 'A valley at night. Lit-up towns, airfields and fireworks all around.', seed: 5, flip: -1, trees: 56, tree: 'leaf', party: true,
      pal: { ground: [0.2, 0.3, 0.27], wall: [0.24, 0.24, 0.4] },
      env: { skyTop: [0.03, 0.04, 0.16], fog: [0.1, 0.1, 0.27], sun: [0.3, 0.8, 0.4], sunCol: [0.5, 0.52, 0.8], amb: [0.62, 0.62, 0.78], fogD: 0.0036, weather: 'sparkle', sunDisc: 0 },
      road: [0.16, 0.17, 0.24], line: [1, 0.82, 0.3], tarmac: [0.2, 0.21, 0.28], dirt: [0.34, 0.3, 0.3], sand: [0.44, 0.4, 0.38], canvas: [0.7, 0.26, 0.36], metal: [0.46, 0.5, 0.62],
      rock: [0.32, 0.33, 0.42], leaf: [0.12, 0.32, 0.22], bush: [0.14, 0.3, 0.2], water: [0.12, 0.22, 0.55], shore: [0.36, 0.36, 0.4], park: [0.18, 0.36, 0.28], crop: [0.4, 0.38, 0.24], barn: [0.6, 0.2, 0.22],
      glass: [1, 0.86, 0.5], door: [0.3, 0.2, 0.16], flag: [1, 0.82, 0.25], tufts: [[0.16, 0.36, 0.24], [1, 0.84, 0.3], [0.9, 0.4, 0.7], [0.3, 0.7, 1]],
      walls: [[0.62, 0.58, 0.66], [0.6, 0.36, 0.38], [0.4, 0.46, 0.62], [0.66, 0.6, 0.5], [0.46, 0.5, 0.52]], roofs: [[0.42, 0.18, 0.2], [0.16, 0.18, 0.3], [0.3, 0.22, 0.2]]
    })
    ,
    // A map of islands. The ground between them is sea: you wade slowly, wheels bog down, and boats only move there.
    {
      id: 'isles', name: 'Coral Isles', desc: 'Sunny islands in a warm sea. Speedboats at every pier, an airfield and a lighthouse.',
      big: true, sea: true, hx: 220, hz: 160, seed: 57, pads: [],
      spawns: [[{ x: -134, z: -52 }], [{ x: 134, z: 52 }]],
      pal: { ground: [0.14, 0.47, 0.74], wall: [0.62, 0.78, 0.9] },
      env: { skyTop: [0.18, 0.52, 0.98], fog: [0.72, 0.9, 0.98], sun: [0.4, 0.82, 0.36], sunCol: [0.86, 0.8, 0.68], amb: [0.52, 0.56, 0.62], fogD: 0.003, sunDisc: 1 },
      vehicles: [],
      build(b) {
        const def = this, hx = def.hx, hz = def.hz, veh = def.vehicles = [], land = def.land, keep = [];
        const sand = [0.92, 0.84, 0.58], grass = [0.38, 0.64, 0.3], wood = [0.56, 0.41, 0.26], white = [0.95, 0.95, 0.97], dark = [0.2, 0.22, 0.26], rock = [0.5, 0.5, 0.53], leaf = [0.2, 0.58, 0.24], trunk = [0.5, 0.38, 0.24];
        const tarmac = [0.33, 0.34, 0.37], hutc = [0.88, 0.78, 0.52], thatch = [0.72, 0.54, 0.26], red = [0.9, 0.26, 0.2], shallow = [0.36, 0.74, 0.86], metal = [0.6, 0.64, 0.68], sandbag = [0.74, 0.66, 0.46];
        const S = (x, z, sx, sz, h, c, y) => b.sym(x, z, sx, sz, h, c, { y: y || 0, flat: true });
        const D = (x, z, sx, sz, h, c, y, e) => nsym(b, x, z, sx, sz, h, c, y, e);
        const GLASS = [0.55, 0.8, 0.95];
        const P = { S, D, G: (x, z, sx, sz, h, y) => { b.glass(x, z, sx, sz, h, GLASS, y); b.glass(-x, -z, sx, sz, h, GLASS, y); } };                       // (for the walk-in buildings)
        const P1 = { S: (x, z, sx, sz, h, c, y) => b.box(x, z, sx, sz, h, c, { y: y || 0, flat: true }), D: (x, z, sx, sz, h, c, y, e) => nb(b, x, z, sx, sz, h, c, y, e), G: (x, z, sx, sz, h, y) => b.glass(x, z, sx, sz, h, GLASS, y) };   // (one building, not mirrored)
        const both = (x, z, sx, sz) => [[x - sx / 2, z - sz / 2, x + sx / 2, z + sz / 2], [-x - sx / 2, -z - sz / 2, -x + sx / 2, -z + sz / 2]];
        const hold = (x, z, sx, sz) => keep.push(...both(x, z, sx, sz));
        const taken = (x, z, m) => keep.some((k) => x > k[0] - m && x < k[2] + m && z > k[1] - m && z < k[3] + m);
        const onLand = (x, z, m) => land.some((k) => x > k[0] + m && x < k[2] - m && z > k[1] + m && z < k[3] - m);
        const park = (type, x, z, yaw) => { veh.push({ type, x, z, yaw }, { type, x: -x, z: -z, yaw: yaw + Math.PI }); if (type !== 'boat') hold(x, z, 9, 9); };
        // a piece of island: a beach with grass inside, and pale shallow water round it
        const isle = (x, z, sx, sz, bare) => {
          land.push(...both(x, z, sx, sz));
          D(x, z, sx + 7, sz + 7, 0.02, shallow); D(x, z, sx, sz, 0.05, sand);
          if (!bare && sx > 16 && sz > 16) D(x, z, sx - 10, sz - 10, 0.07, grass);
        };
        // a wooden pier or bridge: you walk and drive on it, boats tie up beside it
        const deck = (x, z, sx, sz, rail) => {
          land.push(...both(x, z, sx, sz)); hold(x, z, sx, sz);
          D(x, z, sx, sz, 0.12, wood);
          const along = sx >= sz, len = along ? sx : sz, wid = along ? sz : sx;
          for (let u = -len / 2 + 1; u <= len / 2 - 0.5; u += 2) { if (along) D(x + u, z, 0.08, wid, 0.13, dk(wood, 0.72)); else D(x, z + u, wid, 0.08, 0.13, dk(wood, 0.72)); }
          for (let u = -len / 2 + 1; u <= len / 2 - 0.5; u += 5) for (const q of [-1, 1]) {
            if (along) { D(x + u, z + q * (wid / 2 - 0.12), 0.3, 0.3, rail ? 1.9 : 1.2, dk(wood, 0.8), -0.8); } else { D(x + q * (wid / 2 - 0.12), z + u, 0.3, 0.3, rail ? 1.9 : 1.2, dk(wood, 0.8), -0.8); }
          }
          if (rail) for (const q of [-1, 1]) { if (along) D(x, z + q * (wid / 2 - 0.12), len, 0.1, 0.1, dk(wood, 0.8), 0.95); else D(x + q * (wid / 2 - 0.12), z, 0.1, len, 0.1, dk(wood, 0.8), 0.95); }
        };
        const palm = (x, z, q) => {
          S(x, z, 0.5, 0.5, 4.4 * q, trunk); D(x + 0.1, z, 0.42, 0.42, 0.2, dk(trunk, 0.8), 1.4 * q); D(x - 0.05, z, 0.42, 0.42, 0.2, dk(trunk, 0.8), 2.9 * q);
          D(x, z, 4 * q, 0.9 * q, 0.16, leaf, 4.4 * q); D(x, z, 0.9 * q, 4 * q, 0.16, dk(leaf, 1.14), 4.42 * q); D(x, z, 2.4 * q, 2.4 * q, 0.14, dk(leaf, 0.86), 4.25 * q); D(x, z, 1.1, 1.1, 0.5, dk(leaf, 1.2), 4.5 * q);
          D(x + 0.3, z + 0.2, 0.3, 0.3, 0.3, [0.4, 0.28, 0.16], 4.05 * q);
        };
        const hut = (x, z, w, d, c) => {
          // a hut you can walk into: a doorway at the front and a window in every other wall
          const da = shell(P, x, z, w, d, 2.8, c || hutc, { roof: thatch, eave: 0.6, dw: 1.4, sill: 1.1, wh: 1.0, ww: 1.2, cols: (L, m) => [m] });
          D(x, z, w * 0.7, d * 0.7, 0.5, dk(thatch, 0.9), 3.1); D(x, z, w * 0.36, d * 0.36, 0.4, dk(thatch, 0.8), 3.6);
          D(da - 0.74, z + d / 2 + 0.6, 0.07, 1.2, 2.1, [0.36, 0.24, 0.16], 0); D(x, z, w - 0.6, d - 0.6, 0.04, dk(wood, 0.85), 0.05); S(x - w / 2 + 1.1, z - d / 2 + 1.0, 1.5, 0.9, 0.5, dk(c || hutc, 0.75)); hold(x, z, w + 3, d + 3);
        };
        const pad = (x, z) => { D(x, z, 11, 11, 0.09, dark); D(x, z, 9.6, 9.6, 0.11, [0.32, 0.33, 0.36]); for (const q of [-1, 1]) D(x + q * 1.6, z, 0.6, 4.6, 0.13, white); D(x, z, 3.2, 0.6, 0.13, white); };

        // ---- the airfield island (west; its twin is in the east) ----
        isle(-176, -60, 48, 112); isle(-130, -62, 60, 70); isle(-112, -18, 28, 24);
        {
          const rx = -184, z0 = -112, z1 = -8, zm = (z0 + z1) / 2, len = z1 - z0;
          D(rx, zm, 16, len, 0.09, tarmac); hold(rx, zm, 20, len + 4);
          for (let z = z0 + 10; z < z1 - 8; z += 10) D(rx, z, 0.45, 5, 0.11, white);
          for (let k = -3; k <= 3; k++) { D(rx + k * 2, z1 - 5, 1, 5, 0.11, white); D(rx + k * 2, z0 + 5, 1, 5, 0.11, white); }
          for (let z = z0 + 4; z <= z1 - 2; z += 12) for (const q of [-1, 1]) D(rx + q * 8.4, z, 0.3, 0.3, 0.3, [1, 0.9, 0.45], 0, 1);
          park('jet', rx, z1 - 12, 0);
          // a hangar open towards the runway, the tower and the helipad
          S(-160, -70, 1, 15, 6, metal); S(-166, -77, 13, 1, 6, metal); S(-166, -63, 13, 1, 6, metal); S(-166, -70, 14.4, 15.6, 0.5, dk(metal, 0.8), 6); D(-166, -70, 12, 13, 0.08, [0.36, 0.38, 0.42]); hold(-166, -70, 16, 18);
          ctower(P, -162, -24, 12, [0.84, 0.84, 0.82]); D(-162, -24, 0.4, 0.4, 0.4, red, 18.7, 1); D(-162, -24, 0.2, 0.2, 3.6, dark, 15.1); hold(-162, -24, 9, 9);
          pad(-164, -98); park('heli', -164, -98, Math.PI / 2);
          park('flak', -160, -44, Math.PI / 2); park('jeep', -152, -86, 0); park('amph', -144, -86, 0);
          for (const z of [-50, -56]) { S(-170, z, 6, 3.4, 3, white); D(-170, z, 6.2, 0.8, 3.06, red, 0); } hold(-170, -53, 8, 12);
        }
        // the village on the same island: huts round a square, a market and a pier with two boats
        hut(-140, -84, 7, 6); hut(-124, -88, 6, 6, [0.8, 0.6, 0.5]); hut(-112, -76, 6, 7); hut(-142, -44, 7, 6, [0.7, 0.8, 0.84]); hut(-118, -40, 6, 6);
        D(-128, -62, 16, 16, 0.085, dk(sand, 0.88)); S(-128, -62, 2.2, 2.2, 0.9, rock); D(-128, -62, 1.5, 1.5, 0.08, [0.3, 0.6, 0.9], 0.86, 0.2); hold(-128, -62, 18, 18);
        for (const p of [[-136, -68], [-120, -56]]) { S(p[0], p[1], 3, 1.2, 1.1, wood); D(p[0], p[1], 3.6, 2.4, 0.14, p[0] < -130 ? [0.9, 0.3, 0.3] : [0.3, 0.6, 0.9], 2.5); for (const q of [[-1.6, -1], [1.6, -1], [-1.6, 1], [1.6, 1]]) D(p[0] + q[0], p[1] + q[1], 0.12, 0.12, 2.5, wood, 0); }
        crate(b, -132, -52, 1.6, 1.6, 1.3, [0.72, 0.55, 0.35]); crate(b, 132, 52, 1.6, 1.6, 1.3, [0.72, 0.55, 0.35]); crate(b, -108, -52, 1.3, 1.3, 1.1, [0.42, 0.5, 0.3]); crate(b, 108, 52, 1.3, 1.3, 1.1, [0.42, 0.5, 0.3]);
        park('buggy', -112, -60, -Math.PI / 2); park('buggy', -146, -62, 0);
        deck(-91, -62, 18, 3.4); park('boat', -90, -57.6, -Math.PI / 2); park('boat', -90, -66.4, -Math.PI / 2);
        D(-101.5, -62, 0.3, 0.3, 3, dark, 0); D(-101.5, -62, 0.5, 0.5, 0.4, [1, 0.9, 0.5], 3, 1);
        def.start = { x: -104, z: -60 };
        // a long bridge from the airfield island to the middle island
        deck(-67, -16, 64, 5, true);

        // ---- the middle island: a lighthouse inside a ring of sandbags ----
        isle(0, 0, 70, 54); isle(-34, 16, 30, 30);
        // the lighthouse: you climb it on the inside and come out on the walk round the lamp
        tower(P1, 0, 0, 5, 16, white, [0.5, 0.5, 0.54]);
        for (const y of [3, 9.4]) for (const q of [-1, 1]) { nb(b, 0, q * 2.52, 5.08, 0.05, 2.4, red, y); nb(b, q * 2.52, 0, 0.05, 5.08, 2.4, red, y); }
        for (const q of [-1, 1]) { b.box(0, q * 2.9, 6.6, 0.8, 0.3, dark, { y: 15.7, flat: true }); b.box(q * 2.9, 0, 0.8, 5, 0.3, dark, { y: 15.7, flat: true }); }
        b.box(0, 0, 1.7, 1.7, 2.2, [1, 0.95, 0.6], { y: 16, e: 1, flat: true }); nb(b, 0, 0, 3.8, 3.8, 0.5, red, 18.7); nb(b, 0, 0, 2, 2, 0.7, dk(red, 0.85), 19.2);
        for (const q of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { nb(b, q[0] * 3.1, q[1] * 3.1, 0.1, 0.1, 1, dark, 16); nb(b, q[0] * 1.2, q[1] * 1.2, 0.12, 0.12, 0.6, dark, 18.2); }
        keep.push([-5, -5, 5, 5]);
        for (let u = -16; u <= 16; u += 6.4) { if (Math.abs(u) < 4) continue; S(u, -12, 5, 1.2, 1.4, sandbag); D(u, -12, 5.1, 1.3, 0.12, dk(sandbag, 0.8), 0.65); }
        for (let u = -8; u <= 8; u += 5.4) { if (Math.abs(u) < 3) continue; S(-19.5, u, 1.2, 4.6, 1.4, sandbag); }
        hold(0, 0, 44, 30);
        park('flak', -12, -6, 0); park('jeep', -26, -20, Math.PI / 2);
        pad(-36, 18); park('heli', -36, 18, 0);
        hut(18, -18, 7, 6, [0.84, 0.84, 0.8]); crate(b, -8, 8, 1.6, 1.6, 1.3, [0.42, 0.5, 0.3]); crate(b, 8, -8, 1.6, 1.6, 1.3, [0.42, 0.5, 0.3]); crate(b, -9.6, 8.6, 1.1, 1.1, 0.9, [0.72, 0.55, 0.35]); crate(b, 9.6, -8.6, 1.1, 1.1, 0.9, [0.72, 0.55, 0.35]);
        deck(-12, 35, 3.4, 16); park('boat', -16.6, 38, 0); park('boat', -7.4, 38, 0);

        // ---- the hill island (south-west; its twin is north-east): wide rock steps up to a lookout ----
        isle(-62, 102, 84, 60); isle(-100, 120, 36, 40);
        for (let k = 0; k < 5; k++) S(-66, 104, 34 - k * 6, 26 - k * 4.6, 0.55, k % 2 ? dk(rock, 1.1) : rock, k * 0.55);
        S(-66, 104, 2.4, 2.4, 1, wood, 2.75); D(-66, 104, 4.4, 4.4, 0.2, thatch, 5.4); for (const q of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) D(-66 + q[0] * 1.9, 104 + q[1] * 1.9, 0.14, 0.14, 2.7, wood, 2.75);
        D(-62, 104, 0.14, 0.14, 4, dark, 2.75); D(-61.2, 104, 1.5, 0.06, 0.9, [0.95, 0.8, 0.2], 5.8, 0.2); hold(-66, 104, 38, 30);
        hut(-36, 88, 6, 6); hut(-98, 122, 7, 6, [0.8, 0.6, 0.5]); park('jeep', -40, 114, Math.PI); park('buggy', -90, 108, Math.PI / 2);
        crate(b, -44, 96, 1.6, 1.6, 1.3, [0.72, 0.55, 0.35]); crate(b, 44, -96, 1.6, 1.6, 1.3, [0.72, 0.55, 0.35]);
        deck(-62, 64, 3.4, 16); park('boat', -66.6, 61, Math.PI); park('boat', -57.4, 61, Math.PI);

        // ---- small islands: a shipwreck, a radar post and a sandbar ----
        isle(-152, 74, 38, 30);
        S(-154, 76, 13, 4, 2.2, [0.36, 0.26, 0.18]); S(-146.5, 76, 3, 3, 1.4, [0.36, 0.26, 0.18]); D(-154, 76, 13.2, 4.2, 0.2, dk([0.36, 0.26, 0.18], 0.7), 2.2); D(-156, 76, 0.4, 0.4, 7, [0.3, 0.22, 0.15], 2.2); D(-156, 76, 0.2, 5, 0.2, [0.3, 0.22, 0.15], 7); D(-155.9, 77.2, 0.06, 2.4, 2, [0.9, 0.88, 0.8], 4.8);
        hold(-154, 76, 16, 8); crate(b, -144, 68, 1.5, 1.5, 1.2, [0.95, 0.8, 0.2]); crate(b, 144, -68, 1.5, 1.5, 1.2, [0.95, 0.8, 0.2]);
        deck(-128, 74, 12, 3.4); park('boat', -126, 78.6, -Math.PI / 2);
        isle(-22, -116, 44, 30);
        S(-24, -116, 3, 3, 2.2, [0.36, 0.42, 0.3]); D(-24, -116, 0.4, 0.4, 2, metal, 2.2); D(-24, -116, 3.6, 0.5, 2.4, [0.8, 0.82, 0.85], 4); D(-24, -115.6, 2.6, 0.3, 1.6, [0.7, 0.72, 0.75], 4.4); hold(-24, -116, 6, 6);
        park('flak', -12, -112, Math.PI); deck(-22, -95.5, 3.4, 12); park('boat', -26.6, -93, 0);
        isle(-196, 124, 30, 40, true); isle(-110, 20, 22, 16, true); isle(-78, -128, 30, 22, true);
        hut(-196, 126, 6, 6); park('boat', -177, 122, 0);

        // ---- palms, rocks, bushes and shells on the islands ----
        const spot = () => [(b.rnd() * 2 - 1) * (hx - 8), (b.rnd() * 2 - 1) * (hz - 8)];
        for (let i = 0, n = 0; i < 1500 && n < 80; i++) { const [x, z] = spot(); if (!onLand(x, z, 2.5) || taken(x, z, 2.5)) continue; palm(x, z, 0.85 + b.rnd() * 0.5); keep.push([x - 1.5, z - 1.5, x + 1.5, z + 1.5], [-x - 1.5, -z - 1.5, -x + 1.5, -z + 1.5]); n++; }
        for (let i = 0, n = 0; i < 900 && n < 22; i++) {
          const [x, z] = spot(); if (!onLand(x, z, 3) || taken(x, z, 3)) continue;
          const w = 1.6 + b.rnd() * 2.4, d = 1.6 + b.rnd() * 2, h = 0.9 + b.rnd() * 1.4;
          S(x, z, w, d, h, rock); D(x + w * 0.12, z - d * 0.1, w * 0.6, d * 0.6, 0.5, dk(rock, 1.12), h); keep.push([x - w, z - d, x + w, z + d], [-x - w, -z - d, -x + w, -z + d]); n++;
        }
        for (let i = 0, n = 0; i < 900 && n < 46; i++) { const [x, z] = spot(); if (!onLand(x, z, 4) || taken(x, z, 2)) continue; const q = 0.7 + b.rnd() * 0.7; D(x, z, 1.7 * q, 1.4 * q, 0.9 * q, dk(leaf, 0.9 + b.rnd() * 0.3)); if (n % 3 === 0) D(x + 0.4, z + 0.3, 0.3, 0.3, 0.3, [[1, 0.4, 0.5], [1, 0.85, 0.3], [1, 0.6, 0.2]][n % 3 ? 1 : (n / 3) % 3 | 0], 0.9 * q, 0.2); n++; }
        for (let i = 0, n = 0; i < 900 && n < 60; i++) { const [x, z] = spot(); if (!onLand(x, z, 0.5) || onLand(x, z, 5) || taken(x, z, 1)) continue; D(x, z, 0.3, 0.3, 0.12, [[1, 0.75, 0.7], [0.98, 0.96, 0.9], [1, 0.6, 0.4]][n % 3], 0.05); n++; }
        // ---- the sea: lines of foam, rocks that stick out, and buoys ----
        for (let i = 0; i < 150; i++) { const [x, z] = spot(); if (onLand(x, z, -6)) continue; D(x, z, 4 + b.rnd() * 7, 0.4, 0.012, [0.42, 0.72, 0.9]); }
        for (let i = 0, n = 0; i < 300 && n < 9; i++) { const [x, z] = spot(); if (onLand(x, z, -16) || taken(x, z, 14)) continue; const w = 2 + b.rnd() * 3; S(x, z, w, w * 0.8, 1.2 + b.rnd() * 1.6, dk(rock, 0.8)); D(x, z, w + 1.6, w * 0.8 + 1.6, 0.02, shallow); keep.push([x - 6, z - 6, x + 6, z + 6], [-x - 6, -z - 6, -x + 6, -z + 6]); n++; }
        for (const p of [[-70, -40], [-110, 50], [-40, 60], [-150, 20], [-60, -90]]) { D(p[0], p[1], 0.9, 0.9, 0.9, red, 0); D(p[0], p[1], 0.2, 0.2, 1.4, dark, 0.9); D(p[0], p[1], 0.36, 0.36, 0.36, [1, 0.5, 0.3], 2.3, 1); }
        // ---- far islands beyond the walls, and clouds ----
        for (let i = 0; i < 22; i++) {
          const side = i % 2, u = (b.rnd() * 2 - 1), w = 46 + b.rnd() * 50, h = 10 + b.rnd() * 30, off = 30 + b.rnd() * 50;
          const x = side ? u * (hx + 40) : hx + off, z = side ? hz + off : u * (hz + 40);
          D(x, z, w * 1.2, w, 1.2, sand); D(x, z, w, w * 0.8, h * 0.45, dk(leaf, 0.8), 1.2); D(x + 3, z - 2, w * 0.7, w * 0.56, h * 0.33, dk(leaf, 0.95), h * 0.45 + 1.2); D(x + 6, z - 4, w * 0.4, w * 0.34, h * 0.26, dk(rock, 1.05), h * 0.78 + 1.2);
        }
        for (let i = 0; i < 30; i++) {
          const x = (b.rnd() * 2 - 1) * (hx + 140), z = (b.rnd() * 2 - 1) * (hz + 140), y = 105 + b.rnd() * 40, w = 22 + b.rnd() * 26, d = 12 + b.rnd() * 14;
          nb(b, x, z, w, d, 3.4, [1, 1, 1], y); nb(b, x + w * 0.2, z + d * 0.15, w * 0.6, d * 0.7, 3, [1, 1, 1], y + 2.8); nb(b, x - w * 0.3, z - d * 0.1, w * 0.5, d * 0.6, 2.2, [0.94, 0.95, 0.97], y - 1.8);
        }
      }
    }
,
    // Deep water with only a few small round islands. Submarines wait at every pier, and sea mines float in the open water.
    {
      id: 'abyss', name: 'Deep Blue', desc: 'Open ocean, a few small islands and very deep water. Submarines at every pier. Watch out for sea mines.',
      big: true, sea: true, deep: 18, hx: 220, hz: 160, seed: 91, pads: [],
      spawns: [[{ x: -150, z: -40 }], [{ x: 150, z: 40 }]],
      pal: { ground: [0.05, 0.3, 0.55], bed: [0.1, 0.2, 0.26], wall: [0.55, 0.74, 0.9] },
      env: { skyTop: [0.14, 0.45, 0.95], fog: [0.68, 0.87, 0.98], sun: [0.45, 0.8, 0.3], sunCol: [0.9, 0.84, 0.72], amb: [0.5, 0.55, 0.62], fogD: 0.0028, sunDisc: 1 },
      vehicles: [], mines: [],
      build(b) {
        const def = this, hx = def.hx, hz = def.hz, veh = def.vehicles = [], mines = def.mines = [], land = def.land, deep = def.deep, keep = [];
        const sand = [0.93, 0.85, 0.6], grass = [0.36, 0.64, 0.3], wood = [0.56, 0.41, 0.26], white = [0.95, 0.95, 0.97], rock = [0.45, 0.45, 0.48], leaf = [0.2, 0.58, 0.24], trunk = [0.5, 0.38, 0.24], red = [0.9, 0.22, 0.18], shallow = [0.3, 0.72, 0.84];
        // every part is made twice: once here and once turned half way round the middle, so both sides get the same map
        const put = (x, z, sx, sz, h, c, y, rd, e, solid) => { for (const m of [1, -1]) { b.out.push({ x: m * x, y: (y || 0) + h / 2, z: m * z, sx, sy: h, sz, c, e: e || 0, solid: !!solid, rd: rd || 0 }); if (!x && !z) break; } };
        const park = (type, x, z, yaw) => { veh.push({ type, x, z, yaw }, { type, x: -x, z: -z, yaw: yaw + Math.PI }); keep.push([x, z, 9], [-x, -z, 9]); };
        const onLand = (x, z, m) => World.shoreOf(land, x, z) < m;
        const isles = [];
        // a round island: sand, grass in the middle, pale shallow water round it, and rock all the way down to the sea bed
        const isle = (x, z, r) => {
          for (const m of [1, -1]) { land.push([m * x - r, m * z - r, m * x + r, m * z + r, r]); isles.push([m * x, m * z, r]); if (!x && !z) break; }
          put(x, z, 2 * r + 10, 2 * r + 10, 0.02, shallow, -0.01, 4); put(x, z, 2 * r, 2 * r, 0.06, sand, 0, 4); if (r > 9) put(x, z, 2 * r - 9, 2 * r - 9, 0.08, grass, 0, 4);
          put(x, z, 2 * r - 1, 2 * r - 1, deep, dk(rock, 0.8), -deep, 4); put(x, z, 2 * r + 9, 2 * r + 9, deep - 5, dk(rock, 0.62), -deep, 4);
        };
        // a wooden pier on round posts
        const deck = (x, z, sx, sz) => {
          for (const m of [1, -1]) land.push([m * x - sx / 2, m * z - sz / 2, m * x + sx / 2, m * z + sz / 2]);
          put(x, z, sx, sz, 0.14, wood);
          const along = sx >= sz, len = along ? sx : sz, wid = along ? sz : sx;
          for (let u = -len / 2 + 1; u <= len / 2 - 0.5; u += 2) { if (along) put(x + u, z, 0.08, wid, 0.15, dk(wood, 0.72)); else put(x, z + u, wid, 0.08, 0.15, dk(wood, 0.72)); }
          for (let u = -len / 2 + 1; u <= len / 2 - 0.5; u += 4) for (const q of [-1, 1]) { if (along) put(x + u, z + q * (wid / 2 - 0.1), 0.4, 0.4, 3.6, dk(wood, 0.8), -2.6, 4); else put(x + q * (wid / 2 - 0.1), z + u, 0.4, 0.4, 3.6, dk(wood, 0.8), -2.6, 4); }
        };
        const palm = (x, z, q) => {
          put(x, z, 0.5, 0.5, 4.4 * q, trunk, 0, 4, 0, true);
          for (const a of [0, 1.05, 2.1, 3.15, 4.2, 5.25]) put(x + Math.cos(a) * 1.3 * q, z + Math.sin(a) * 1.3 * q, 2.2 * q, 1.6 * q, 0.5 * q, dk(leaf, 0.9 + (a % 2) * 0.12), 4.1 * q, 3);
          put(x, z, 1.5 * q, 1.5 * q, 1.0 * q, dk(leaf, 1.15), 4.1 * q, 3); put(x + 0.3, z + 0.2, 0.36, 0.36, 0.36, [0.4, 0.28, 0.16], 3.85 * q, 3);
        };
        const boulder = (x, z, w, h) => { put(x, z, w, w * 0.85, h, rock, -h * 0.35, 3, 0, true); put(x + w * 0.35, z - w * 0.2, w * 0.55, w * 0.5, h * 0.6, dk(rock, 1.15), -h * 0.2, 3); };
        const bush = (x, z, q) => { put(x, z, 1.7 * q, 1.5 * q, 1.2 * q, dk(leaf, 0.85 + b.rnd() * 0.3), -0.3 * q, 3); };

        // ---- the two home islands, each with a pier, two submarines, a nuclear submarine and a speedboat ----
        isle(-150, -40, 24);
        deck(-114, -40, 26, 3.4); park('sub', -108, -34.6, -Math.PI / 2); park('sub', -108, -45.4, -Math.PI / 2);
        deck(-150, -2, 3.4, 30); park('nsub', -156.4, 6, Math.PI); park('boat', -145.2, 8, Math.PI);
        // a round look-out tower in the middle of the home island
        put(-150, -40, 5, 5, 5, white, 0, 4, 0, true); put(-150, -40, 6, 6, 0.4, red, 5, 4); put(-150, -40, 3.4, 3.4, 2.2, white, 5.4, 4); put(-150, -40, 4.2, 4.2, 2.2, red, 7.6, 3); put(-150, -40, 0.8, 0.8, 0.8, [1, 0.9, 0.5], 9.9, 3, 1);
        // ---- the middle island: a lighthouse, and a nuclear submarine on each side ----
        isle(0, 0, 17);
        put(0, 0, 5.4, 5.4, 1.2, dk(rock, 0.9), 0, 4, 0, true);
        for (let k = 0; k < 6; k++) put(0, 0, 4 - k * 0.3, 4 - k * 0.3, 2.6, k % 2 ? red : white, 1.2 + k * 2.6, 4, 0, k === 0);
        put(0, 0, 3.6, 3.6, 0.3, dk(rock, 0.5), 16.8, 4); put(0, 0, 2, 2, 1.8, [1, 0.95, 0.6], 17.1, 4, 1); put(0, 0, 3, 3, 1.8, red, 18.6, 3);
        deck(30, 0, 28, 3.4); park('nsub', 36, 6.4, -Math.PI / 2);
        // ---- four little islands: a submarine and a speedboat at each ----
        isle(-62, 92, 13); deck(-62, 70, 3.4, 20); park('sub', -67.6, 66, 0); park('boat', -57.4, 64, 0);
        isle(-88, -112, 11); deck(-66, -112, 24, 3.4); park('sub', -60, -106.4, -Math.PI / 2);
        isle(70, -20, 8);
        keep.push([-150, -40, 5], [150, 40, 5], [0, 0, 5]);

        // ---- palms, boulders and bushes on the islands ----
        const free = (x, z, m) => !keep.some((k) => Math.hypot(k[0] - x, k[1] - z) < k[2] + m);
        for (const I of isles) {
          const n = Math.round(I[2] * 0.55);
          for (let i = 0, got = 0; i < 300 && got < n; i++) {
            const a = b.rnd() * 6.283, d = Math.sqrt(b.rnd()) * (I[2] - 2.5), x = I[0] + Math.cos(a) * d, z = I[1] + Math.sin(a) * d;
            if (x > 0 || (x === 0 && z > 0) || !free(x, z, 1.5) || World.shoreOf(land.filter((q) => !q[4]), x, z) < 3) continue;   // (one half only: put() makes the twin)
            const kind = got % 4;
            if (kind === 0 || kind === 2) palm(x, z, 0.85 + b.rnd() * 0.5); else if (kind === 1) boulder(x, z, 1.8 + b.rnd() * 2, 1.4 + b.rnd() * 1.2); else bush(x, z, 0.8 + b.rnd() * 0.6);
            keep.push([x, z, 2], [-x, -z, 2]); got++;
          }
        }
        // ---- the open sea: lines of foam, round rocks that stick out, buoys and sea mines ----
        const spot = () => [-(b.rnd()) * (hx - 10), (b.rnd() * 2 - 1) * (hz - 10)];
        for (let i = 0; i < 90; i++) { const [x, z] = spot(); if (onLand(x, z, 8)) continue; put(x, z, 4 + b.rnd() * 7, 0.4, 0.012, [0.5, 0.78, 0.92], 0.0); }
        for (let i = 0, n = 0; i < 300 && n < 5; i++) { const [x, z] = spot(); if (onLand(x, z, 30) || !free(x, z, 22)) continue; const w = 3 + b.rnd() * 4; land.push([x - w * 0.4, z - w * 0.4, x + w * 0.4, z + w * 0.4, w * 0.4], [-x - w * 0.4, -z - w * 0.4, -x + w * 0.4, -z + w * 0.4, w * 0.4]); put(x, z, w, w * 0.9, w * 1.1, dk(rock, 0.85), -w * 0.5, 3, 0, true); put(x, z, w * 0.9, w * 0.9, deep, dk(rock, 0.6), -deep, 4); keep.push([x, z, 8], [-x, -z, 8]); n++; }
        for (const p of [[-100, 20], [-40, -50], [-30, 50], [-180, 60], [-120, -90], [-10, -110]]) { put(p[0], p[1], 1.1, 1.1, 1.0, red, -0.3, 4); put(p[0], p[1], 0.2, 0.2, 1.5, [0.2, 0.22, 0.26], 0.7, 4); put(p[0], p[1], 0.4, 0.4, 0.4, [1, 0.5, 0.3], 2.2, 3, 1); }
        for (let i = 0, n = 0; i < 600 && n < 13; i++) { const [x, z] = spot(); if (onLand(x, z, 26) || !free(x, z, 20) || mines.some((m) => Math.hypot(m.x - x, m.z - z) < 30)) continue; mines.push({ x, z }, { x: -x, z: -z }); n++; }
        // ---- far islands beyond the walls, and round clouds ----
        for (let i = 0; i < 14; i++) {
          const side = i % 2, u = (b.rnd() * 2 - 1), w = 50 + b.rnd() * 50, h = 14 + b.rnd() * 26, off = 50 + b.rnd() * 60;
          const x = side ? u * (hx + 40) : hx + off, z = side ? hz + off : u * (hz + 40);
          put(x, z, w * 1.3, w, 1.2, sand, 0, 4); put(x, z, w, w * 0.8, h * 2, dk(leaf, 0.8), -h * 0.9, 3); put(x + w * 0.2, z - 2, w * 0.5, w * 0.45, h * 2.4, dk(rock, 1.05), -h, 3);
        }
        for (let i = 0; i < 26; i++) {
          const x = (b.rnd() * 2 - 1) * (hx + 140), z = (b.rnd() * 2 - 1) * (hz + 140), y = 105 + b.rnd() * 40, w = 24 + b.rnd() * 26, d = 14 + b.rnd() * 14;
          for (const q of [[0, 0, 1, 1], [0.3, 0.12, 0.7, 1.2], [-0.32, -0.1, 0.6, 0.8], [0.05, 0.25, 0.55, 0.9]]) b.out.push({ x: x + w * q[0], y: y + q[3] * 2, z: z + d * q[1], sx: w * q[2], sy: 6 * q[3], sz: d * q[2], c: [1, 1, 1], e: 0, solid: false, rd: 3 });
        }
      }
    }
  ];

  // ---------- hide and seek maps ----------
  // Mazes full of nooks, with loose things all over to hide among. Nobody fights for a side here, so they need no bases.
  // A maze of rooms on a grid. Every room can be reached (the doors first make one long tree through all of them),
  // then more doors are cut and some walls are left out, which gives loops and big halls.
  function mazeWalls(b, def, o) {
    const hx = def.hx, hz = def.hz, cw = o.cell, nx = Math.round(2 * hx / cw), nz = Math.round(2 * hz / cw), H = o.h, T = o.t, gap = 2.4;
    const id = (i, j) => j * nx + i, X = (i) => -hx + i * cw, Z = (j) => -hz + j * cw;
    // 'x' wall (i,j) stands between room (i,j) and room (i+1,j); 'z' wall between (i,j) and (i,j+1). 0 wall, 1 door, 2 nothing there
    const ex = new Uint8Array(nx * nz), ez = new Uint8Array(nx * nz), seen = new Uint8Array(nx * nz), stack = [id(0, nz >> 1)];
    seen[stack[0]] = 1;
    while (stack.length) {
      const c = stack[stack.length - 1], i = c % nx, j = (c / nx) | 0, way = [];
      if (i + 1 < nx && !seen[id(i + 1, j)]) way.push([i + 1, j, ex, i, j]);
      if (i > 0 && !seen[id(i - 1, j)]) way.push([i - 1, j, ex, i - 1, j]);
      if (j + 1 < nz && !seen[id(i, j + 1)]) way.push([i, j + 1, ez, i, j]);
      if (j > 0 && !seen[id(i, j - 1)]) way.push([i, j - 1, ez, i, j - 1]);
      if (!way.length) { stack.pop(); continue; }
      const q = way[Math.floor(b.rnd() * way.length)];
      q[2][id(q[3], q[4])] = b.rnd() < o.hall ? 2 : 1;
      seen[id(q[0], q[1])] = 1; stack.push(id(q[0], q[1]));
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) for (const e of [ex, ez]) {
      if ((e === ex ? i + 1 >= nx : j + 1 >= nz) || e[id(i, j)]) continue;
      const r = b.rnd(); e[id(i, j)] = r < o.hall ? 2 : r < o.hall + o.door ? 1 : 0;
    }
    for (const q of o.open || []) (q[2] === 'x' ? ex : ez)[id(q[0], q[1])] = 2;
    const piece = (x, z, sx, sz) => {
      b.box(x, z, sx, sz, H, o.col, { flat: !o.rough });
      if (o.skirt) nb(b, x, z, sx + 0.06, sz + 0.06, 0.22, o.skirt, 0);
      if (o.band) nb(b, x, z, sx + 0.04, sz + 0.04, 0.09, o.band, o.bandY || 1);
      if (o.top) nb(b, x, z, sx + 0.1, sz + 0.1, 0.16, o.top, H - 0.06);
    };
    // one wall: a is where it starts along its length, (px, pz) says which way it runs
    const wall = (kind, x, z, alongZ) => {
      if (kind === 2) return;
      const put = (from, to) => { const len = to - from, mid = (from + to) / 2; if (len < 0.05) return; if (alongZ) piece(x, z + mid, T, len); else piece(x + mid, z, len, T); };
      if (kind === 0) { put(0, cw); return; }
      const g = 1.5 + Math.floor(b.rnd() * (cw - 2));          // the middle of the doorway, always in the middle of a metre square so bots find it
      put(0, g - gap / 2); put(g + gap / 2, cw);
      if (o.lintel) { if (alongZ) b.box(x, z + g, T, gap, H - o.lintel, o.col, { y: o.lintel, flat: true }); else b.box(x + g, z, gap, T, H - o.lintel, o.col, { y: o.lintel, flat: true }); }
    };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (i + 1 < nx) wall(ex[id(i, j)], X(i + 1), Z(j), true);
      if (j + 1 < nz) wall(ez[id(i, j)], X(i), Z(j + 1), false);
    }
    // a post where the walls meet (in a hall with no walls it is a pillar)
    const skip = o.skip || [];
    for (let j = 1; j < nz; j++) for (let i = 1; i < nx; i++) {
      if (skip.some((q) => q[0] === i && q[1] === j)) continue;
      b.box(X(i), Z(j), o.post, o.post, H, o.postCol || o.col, { flat: !o.rough });
      if (o.skirt) nb(b, X(i), Z(j), o.post + 0.06, o.post + 0.06, 0.22, o.skirt, 0);
      if (o.top) nb(b, X(i), Z(j), o.post + 0.14, o.post + 0.14, 0.2, o.top, H - 0.04);
    }
    return { nx, nz, X, Z, ex, ez, id };
  }
  // A warehouse rack: steel uprights, orange beams and boxes on every shelf.
  function rack(b, x, z, len, alongX) {
    const sx = alongX ? len : 1, sz = alongX ? 1 : len, H = 3.2, steel = [0.16, 0.3, 0.55], beam = [0.95, 0.5, 0.12], bays = Math.max(2, Math.round(len / 2.3));
    const card = [[0.72, 0.56, 0.36], [0.62, 0.46, 0.28], [0.8, 0.66, 0.44], [0.3, 0.5, 0.7], [0.75, 0.75, 0.78], [0.7, 0.25, 0.2]];
    for (const s of solid(b, x, z, sx, sz, H, [0.2, 0.21, 0.25], { flat: true })) {
      const cx = x * s, cz = z * s;
      for (const y of [0.1, 1.12, 2.14, 3.14]) nb(b, cx, cz, sx + 0.1, sz + 0.1, 0.1, beam, y);
      for (let k = 0; k <= bays; k++) { const t = -len / 2 + k * len / bays; if (alongX) nb(b, cx + t, cz, 0.14, sz + 0.16, H + 0.12, steel, 0); else nb(b, cx, cz + t, sx + 0.16, 0.14, H + 0.12, steel, 0); }
      for (let k = 0; k < bays; k++) for (const y of [0.2, 1.22, 2.24]) for (const e of [-1, 1]) {
        if (b.rnd() < 0.2) continue;
        const t = -len / 2 + (k + 0.5) * len / bays + (b.rnd() - 0.5) * 0.5, w = 0.7 + b.rnd() * 0.9, h = 0.4 + b.rnd() * 0.42, c = card[Math.floor(b.rnd() * card.length)];
        if (alongX) nb(b, cx + t, cz + e * (sz / 2 + 0.03), w, 0.08, h, c, y); else nb(b, cx + e * (sx / 2 + 0.03), cz + t, 0.08, w, h, c, y);
      }
    }
  }
  const HIDE_Z = [-4.2, -1.8, 1.8, 4.2];
  TR.HIDEMAPS = [
    {
      id: 'yellowrooms', name: 'Yellow Rooms', desc: 'A maze of empty yellow office rooms that never seems to end. Humming lights, old carpet.',
      hx: 30, hz: 24, seed: 77, bases: null, pads: [], ceil: 3.4, decoys: 56, seekTime: 150, kinds: ['crate', 'chair', 'plant', 'cone', 'barrel'],
      spawns: [[-28.2, -25.8].reduce((a, x) => a.concat(HIDE_Z.map((z) => ({ x, z }))), []), [28.2, 25.8].reduce((a, x) => a.concat(HIDE_Z.map((z) => ({ x, z }))), [])],
      pal: { ground: [0.5, 0.42, 0.24], wall: [0.8, 0.7, 0.36] },
      env: { skyTop: [0.5, 0.44, 0.22], fog: [0.6, 0.53, 0.27], sun: [0.3, 0.9, 0.3], sunCol: [0.05, 0.05, 0.03], amb: [1.1, 1.02, 0.72], fogD: 0.017, sunDisc: 0 },
      build(b) {
        const hx = this.hx, hz = this.hz, H = this.ceil;
        const wall = [0.84, 0.74, 0.36], skirt = [0.5, 0.42, 0.2], band = [0.7, 0.6, 0.27], tile = [0.84, 0.82, 0.72], lamp = [1, 0.97, 0.82], wood = [0.55, 0.4, 0.24], grey = [0.56, 0.58, 0.6], part = [0.5, 0.52, 0.42];
        const g = mazeWalls(b, this, { cell: 6, h: H, t: 0.3, col: wall, skirt, band, bandY: 1.02, hall: 0.24, door: 0.3, lintel: 2.3, post: 0.5,
          open: [[0, 3, 'z'], [9, 3, 'z'], [4, 3, 'x'], [4, 4, 'x'], [4, 3, 'z'], [5, 3, 'z']] });
        b.box(0, 0, 2 * hx, 2 * hz, 0.3, tile, { y: H, flat: true });        // the ceiling
        for (let x = -hx + 3; x < hx; x += 3) nb(b, x, 0, 0.05, 2 * hz, 0.02, dk(tile, 0.8), H - 0.02);
        for (let z = -hz + 3; z < hz; z += 3) nb(b, 0, z, 2 * hx, 0.05, 0.02, dk(tile, 0.8), H - 0.02);
        for (let j = 0; j < g.nz; j++) for (let i = 0; i < g.nx; i++) {
          const cx = g.X(i) + 3, cz = g.Z(j) + 3, home = (i === 0 || i === g.nx - 1) && (j === 3 || j === 4), dark = b.rnd() < 0.13;
          // a strip light in every room; a few have gone out
          nb(b, cx, cz, 1.9, 0.9, 0.05, [0.5, 0.5, 0.46], H - 0.05); nb(b, cx, cz, 1.7, 0.7, 0.05, dark ? [0.4, 0.4, 0.34] : lamp, H - 0.08, dark ? 0 : 1);
          const f = b.rnd(), turn = b.rnd() < 0.5;
          if (home) continue;
          if (f < 0.14) { b.box(cx, cz, 1.3, 1.3, H, wall, { flat: true }); nb(b, cx, cz, 1.36, 1.36, 0.22, skirt, 0); nb(b, cx, cz, 1.34, 1.34, 0.09, band, 1.02); }   // a fat pillar
          else if (f < 0.32) {                                                                                                                                     // a desk with a screen
            const sx = turn ? 1.7 : 0.8, sz = turn ? 0.8 : 1.7;
            b.box(cx, cz, sx, sz, 0.74, wood, { flat: true }); nb(b, cx, cz, sx + 0.08, sz + 0.08, 0.06, dk(wood, 1.25), 0.74);
            nb(b, cx, cz, turn ? 0.5 : 0.06, turn ? 0.06 : 0.5, 0.34, [0.1, 0.1, 0.12], 0.86); nb(b, cx, cz, 0.16, 0.16, 0.08, [0.1, 0.1, 0.12], 0.8);
          } else if (f < 0.44) {                                                                                                                                   // filing cabinets back to back
            const sx = turn ? 1.5 : 0.9, sz = turn ? 0.9 : 1.5;
            b.box(cx, cz, sx, sz, 1.35, grey, { flat: true });
            for (const y of [0.34, 0.68, 1.02]) nb(b, cx, cz, sx + 0.03, sz + 0.03, 0.03, dk(grey, 0.6), y);
          } else if (f < 0.56) { b.box(cx, cz, 1.9, 0.16, 1.3, part, { flat: true }); b.box(cx, cz, 0.16, 1.9, 1.3, part, { flat: true }); nb(b, cx, cz, 1.94, 0.2, 0.06, dk(part, 0.7), 1.3); nb(b, cx, cz, 0.2, 1.94, 0.06, dk(part, 0.7), 1.3); }   // low screens in a cross
          else if (f < 0.64) {                                                                                                                                     // a pile of moving boxes
            const c = [0.72, 0.56, 0.36];
            b.box(cx - 0.4, cz - 0.3, 0.9, 0.9, 0.8, c); b.box(cx + 0.5, cz + 0.3, 0.8, 0.8, 0.7, dk(c, 0.9)); b.box(cx - 0.35, cz - 0.3, 0.7, 0.7, 0.6, dk(c, 1.1), { y: 0.8 });
          }
          if (b.rnd() < 0.3) nb(b, cx + (b.rnd() - 0.5) * 3, cz + (b.rnd() - 0.5) * 3, 0.9 + b.rnd() * 1.4, 0.8 + b.rnd() * 1.2, 0.012, [0.5, 0.42, 0.24]);          // a damp patch in the carpet
        }
        // green way-out signs that never lead anywhere
        for (const q of [[-12, -18.14], [18, 6.14], [-6, 12.14], [12, -6.14]]) { nb(b, q[0], q[1], 0.9, 0.05, 0.3, [0.1, 0.8, 0.35], 2.55, 1); nb(b, q[0], q[1], 1.0, 0.04, 0.4, [0.1, 0.12, 0.1], 2.5); }
      }
    },
    {
      id: 'depot', name: 'Storage Depot', desc: 'A warehouse at night. Long aisles of racks, crates and containers.',
      hx: 28, hz: 20, seed: 41, bases: null, pads: [], ceil: 6, decoys: 50, seekTime: 120, kinds: ['crate', 'barrel', 'cone'],
      spawns: spawnsAt(25.5, [-5, -3, -1, 1, 3, 5]),
      pal: { ground: [0.44, 0.45, 0.47], wall: [0.46, 0.5, 0.56] },
      env: { skyTop: [0.1, 0.13, 0.22], fog: [0.3, 0.33, 0.38], sun: [0.3, 0.9, 0.3], sunCol: [0.05, 0.05, 0.06], amb: [0.9, 0.92, 0.98], fogD: 0.011, sunDisc: 0 },
      build(b) {
        const hx = this.hx, hz = this.hz, H = this.ceil, yel = [0.95, 0.8, 0.15], roof = [0.3, 0.32, 0.36], lamp = [1, 0.98, 0.9];
        b.box(0, 0, 2 * hx, 2 * hz, 0.3, roof, { y: H, flat: true });
        for (let x = -24; x <= 24; x += 8) nb(b, x, 0, 0.3, 2 * hz, 0.4, dk(roof, 0.7), H - 0.4);                     // roof beams
        for (let x = -20; x <= 20; x += 8) for (let z = -15; z <= 15; z += 6) { nb(b, x, z, 0.06, 0.06, 0.7, [0.1, 0.1, 0.1], H - 0.7); nb(b, x, z, 0.9, 0.9, 0.16, [0.2, 0.2, 0.22], H - 0.86); nb(b, x, z, 0.7, 0.7, 0.05, lamp, H - 0.9, 1); }
        rack(b, -15, -15, 12, true); rack(b, 2, -15, 10, true); rack(b, -9, -9, 12, true); rack(b, 9, -9, 10, true); rack(b, -17, -3, 8, true); rack(b, -4.5, -3, 7, true);
        container(b, 18, -15.5, 6, 2.4, 2.6, [0.2, 0.45, 0.75]); container(b, 23.5, -9, 2.4, 6, 2.6, [0.75, 0.3, 0.22]);
        const wd = [0.66, 0.47, 0.25];
        crate(b, 11, -17.6, 2, 2, 1.7, wd); crate(b, -24, -17, 2.2, 2.2, 2, wd); crate(b, -22.2, -17.5, 1.3, 1.3, 1.1, dk(wd, 0.9)); crate(b, 18, -4, 2, 2, 1.6, wd); crate(b, 19.7, -5.3, 1.2, 1.2, 1, dk(wd, 1.1));
        crate(b, 0, -6, 1.6, 1.6, 1.3, wd); crate(b, -25.6, -9, 1.8, 1.8, 1.5, dk(wd, 0.9)); crate(b, 13.5, -3.2, 1.5, 1.5, 1.2, wd);
        // a fork-lift truck parked in an aisle
        for (const s of solid(b, 8, -3, 1.4, 2.4, 1.5, yel, { flat: true })) {
          const cx = 8 * s, cz = -3 * s;
          nb(b, cx, cz - s * 1.4, 0.16, 0.16, 2.6, [0.15, 0.15, 0.17], 0); nb(b, cx - 0.4, cz - s * 1.4, 0.1, 0.1, 2.6, [0.15, 0.15, 0.17], 0); nb(b, cx + 0.4, cz - s * 1.4, 0.1, 0.1, 2.6, [0.15, 0.15, 0.17], 0);
          nb(b, cx - 0.35, cz - s * 1.9, 0.12, 1.0, 0.07, [0.6, 0.62, 0.66], 0.12); nb(b, cx + 0.35, cz - s * 1.9, 0.12, 1.0, 0.07, [0.6, 0.62, 0.66], 0.12);
          nb(b, cx, cz + s * 0.3, 1.3, 1.3, 0.08, [0.15, 0.15, 0.17], 2.1); for (const ex of [-0.6, 0.6]) for (const ez of [-0.3, 0.9]) nb(b, cx + ex, cz + s * ez, 0.07, 0.07, 0.62, [0.15, 0.15, 0.17], 1.5);
        }
        // yellow lanes painted on the floor, and striped bays by the big doors
        for (const z of [-12, -6, 0, 6, 12]) nb(b, 0, z, 2 * hx - 8, 0.12, 0.012, yel);
        for (const s of [-1, 1]) { nb(b, s * 22, 0, 0.12, 2 * hz - 4, 0.012, yel); for (let i = 0; i < 6; i++) nb(b, s * (hx - 1.2), -5 + i * 2, 1.6, 0.5, 0.012, i % 2 ? yel : [0.12, 0.12, 0.13]); }
        // roller doors and numbers on the end walls
        for (const s of [-1, 1]) for (const z of [-12, 0, 12]) { nb(b, s * (hx - 0.03), z, 0.06, 5, 4, [0.62, 0.64, 0.68], 0); for (let y = 0.4; y < 4; y += 0.4) nb(b, s * (hx - 0.06), z, 0.04, 5, 0.04, [0.45, 0.47, 0.5], y); }
        wallText(b, this, 'DEPOT', 'n', gapNear(hx, 0), 4.3, 0.26, yel, 0.5); wallText(b, this, 'AISLE A', 'n', gapNear(hx, -16), 1.8, 0.18, [0.8, 0.82, 0.86]); wallText(b, this, 'AISLE B', 's', gapNear(hx, 16), 1.8, 0.18, [0.8, 0.82, 0.86]);
        wallTrim(b, this, { band: yel, bandY: 2.9, bandH: 0.16, skirt: [0.3, 0.32, 0.36] });
      }
    },
    {
      id: 'hedgemaze', name: 'Hedge Maze', desc: 'A garden maze at sunset. Tall hedges, flower beds and a fountain in the middle.',
      hx: 28, hz: 20, seed: 23, bases: null, pads: [], decoys: 52, seekTime: 150, kinds: ['bush', 'plant', 'barrel', 'crate'],
      spawns: [[-26.9, -25.6].reduce((a, x) => a.concat([-2.6, -0.9, 0.9, 2.6].map((z) => ({ x, z }))), []), [26.9, 25.6].reduce((a, x) => a.concat([-2.6, -0.9, 0.9, 2.6].map((z) => ({ x, z }))), [])],
      pal: { ground: [0.4, 0.6, 0.3], wall: [0.18, 0.4, 0.18] },
      env: { skyTop: [0.3, 0.34, 0.72], fog: [0.98, 0.72, 0.52], sun: [0.72, 0.42, 0.34], sunCol: [0.95, 0.66, 0.42], amb: [0.7, 0.68, 0.72], fogD: 0.008 },
      build(b) {
        const hx = this.hx, hz = this.hz, hedge = [0.2, 0.47, 0.2], top = [0.3, 0.58, 0.26], stone = [0.74, 0.72, 0.68], water = [0.3, 0.65, 0.9];
        const g = mazeWalls(b, this, { cell: 4, h: 2.6, t: 1, col: hedge, top, rough: true, hall: 0.1, door: 0.26, post: 1.06, postCol: dk(hedge, 0.92),
          open: [[0, 4, 'z'], [13, 4, 'z'], [6, 4, 'x'], [6, 5, 'x'], [6, 4, 'z'], [7, 4, 'z']], skip: [[7, 5]] });
        // the fountain in the middle of the maze
        b.box(0, 0, 2.2, 2.2, 0.5, stone, { flat: true }); nb(b, 0, 0, 1.8, 1.8, 0.06, water, 0.46, 0.25); b.box(0, 0, 0.5, 0.5, 1.5, stone, { flat: true }); nb(b, 0, 0, 1.0, 1.0, 0.12, stone, 1.5); nb(b, 0, 0, 0.7, 0.7, 0.06, water, 1.6, 0.3); nb(b, 0, 0, 0.12, 0.12, 0.5, water, 1.62, 0.4);
        nb(b, 0, 0, 7.4, 7.4, 0.015, [0.7, 0.66, 0.56]); nb(b, 0, 0, 5.2, 5.2, 0.02, [0.78, 0.74, 0.64]);
        // gravel paths and flower beds (flat: nothing here is in the way)
        const flowers = [[0.95, 0.3, 0.4], [1, 0.85, 0.25], [0.8, 0.5, 0.95], [1, 1, 1], [1, 0.55, 0.2]];
        for (let j = 0; j < g.nz; j++) for (let i = 0; i < g.nx; i++) {
          const cx = g.X(i) + 2, cz = g.Z(j) + 2;
          if (Math.abs(cx) < 4.5 && Math.abs(cz) < 4.5) continue;
          if (b.rnd() < 0.55) nb(b, cx, cz, 2.6, 2.6, 0.012, [0.66, 0.6, 0.46]);
          if (b.rnd() < 0.42) for (let k = 0; k < 5; k++) { const c = flowers[Math.floor(b.rnd() * flowers.length)], fx = cx + (b.rnd() - 0.5) * 2.4, fz = cz + (b.rnd() - 0.5) * 2.4; nb(b, fx, fz, 0.05, 0.05, 0.22, [0.2, 0.5, 0.2], 0); nb(b, fx, fz, 0.16, 0.16, 0.1, c, 0.2, 0.1); }
        }
        // garden lamps glowing on top of some of the hedge corners, trees beyond the outer hedge
        for (let j = 2; j < g.nz; j += 3) for (let i = 2; i < g.nx; i += 3) { nb(b, g.X(i), g.Z(j), 0.14, 0.14, 0.7, [0.15, 0.15, 0.17], 2.6); nb(b, g.X(i), g.Z(j), 0.34, 0.34, 0.3, [1, 0.85, 0.5], 3.3, 1); }
        for (let i = 0; i < 26; i++) { const a = i * 0.2417 * 6.283, r = 40 + b.rnd() * 16, x = Math.cos(a) * r * 1.2, z = Math.sin(a) * r; nb(b, x, z, 0.9, 0.9, 5, [0.36, 0.26, 0.16], 0); nb(b, x, z, 5 + b.rnd() * 2, 5 + b.rnd() * 2, 4.5, [0.16, 0.4 + b.rnd() * 0.1, 0.18], 4.6); }
        clouds(b, 14, [1, 0.86, 0.74], 30);
      }
    }
  ];

  // Shared look for the lobby and the range: a bright sky room of white and black blocks with gift boxes.
  const SKY_PAL = { ground: [0.84, 0.86, 0.9], wall: [0.6, 0.7, 0.8] };
  const SKY_ENV = { skyTop: [0.16, 0.45, 0.95], fog: [0.86, 0.91, 0.98], sun: [0.35, 0.85, 0.3], sunCol: [0.62, 0.62, 0.64], amb: [0.56, 0.58, 0.64], fogD: 0.006 };
  const WHITE = [0.93, 0.94, 0.97], BLACK = [0.1, 0.1, 0.13], RED = [0.85, 0.16, 0.18], GREEN = [0.1, 0.5, 0.26], GOLD = [1.0, 0.84, 0.25], SKYB = [0.45, 0.75, 1.0];
  // A gift box: a solid block wrapped in a ribbon with a bow on top.
  function present(b, x, z, s, h, col, rib) {
    b.box(x, z, s, s, h, col, { flat: true });
    b.box(x, z, s + 0.05, s * 0.14, h + 0.03, rib, { solid: false, flat: true });
    b.box(x, z, s * 0.14, s + 0.05, h + 0.03, rib, { solid: false, flat: true });
    b.box(x - s * 0.13, z, s * 0.2, s * 0.14, s * 0.12, rib, { y: h, solid: false, flat: true });
    b.box(x + s * 0.13, z, s * 0.2, s * 0.14, s * 0.12, rib, { y: h, solid: false, flat: true });
  }

  // The blocks that stand around the lobby and the range: gift boxes at Christmas, party boxes at New Year, plain blocks the rest of the year.
  function seasonBox(b, x, z, s, h, col, rib, plain) {
    if (TR.Party.xmas()) { present(b, x, z, s, h, col, rib); return; }
    if (TR.Party.ny()) {
      const navy = [0.1, 0.12, 0.36];
      b.box(x, z, s, s, h, navy, { flat: true });
      nb(b, x, z, s + 0.06, s + 0.06, 0.12, GOLD, h - 0.12, 0.7); nb(b, x, z, s + 0.06, s + 0.06, 0.1, GOLD, 0, 0.4);
      for (const q of [[-0.25, 0.3], [0.2, 0.62], [0.3, 0.25], [-0.1, 0.78]]) { nb(b, x + q[0] * s, z, 0.12, s + 0.05, 0.12, GOLD, q[1] * h, 1); nb(b, x, z + q[0] * s, s + 0.05, 0.12, 0.12, GOLD, q[1] * h, 1); }
      return;
    }
    b.box(x, z, s, s, h, plain, { flat: true });
    nb(b, x, z, s + 0.06, s + 0.06, 0.12, plain === WHITE ? BLACK : WHITE, h - 0.12); nb(b, x, z, s + 0.06, s + 0.06, 0.1, plain === WHITE ? BLACK : WHITE, 0);
  }
  const NY_PAL = { ground: [0.32, 0.32, 0.46], wall: [0.24, 0.24, 0.42] };
  const NY_ENV = { skyTop: [0.03, 0.04, 0.16], fog: [0.11, 0.1, 0.28], sun: [0.35, 0.85, 0.3], sunCol: [0.55, 0.55, 0.8], amb: [0.66, 0.64, 0.8], fogD: 0.006, weather: 'confetti', sunDisc: 0 };
  // The walk-in lobby: every glowing pad teleports you into a match, the loadout or the shooting range.
  TR.HUB = {
    id: 'hub', name: 'Lobby', hx: 14, hz: 10, seed: 5, bases: null, pads: [],
    spawns: [[{ x: -10.5, z: 0 }], [{ x: 10.5, z: 0 }]],
    get pal() { return TR.Party.ny() ? NY_PAL : SKY_PAL; }, get env() { return TR.Party.ny() ? NY_ENV : SKY_ENV; },
    gates: [
      { mode: '1v1', tip: 'Duel', x: 2.5, z: -7.5, col: [0.1, 0.75, 0.35] },
      { mode: '2v2', tip: 'Duos', x: 4.5, z: -4.5, col: [0.0, 0.65, 0.75] },
      { mode: '3v3', tip: 'Squads', x: 5.5, z: -1.5, col: [0.15, 0.4, 1.0] },
      { mode: '4v4', tip: 'Big squads', x: 5.5, z: 1.5, col: [0.5, 0.3, 1.0] },
      { mode: '5v5', tip: 'Full teams', x: 4.5, z: 4.5, col: [0.95, 0.25, 0.7] },
      { mode: '1v7', tip: 'You vs seven', x: 2.5, z: 7.5, col: [1.0, 0.45, 0.1] },
      { mode: 'ffa', label: 'FFA', tip: 'Everyone vs everyone', x: 8.6, z: -5.6, col: [1.0, 0.35, 0.3] },
      { mode: 'gun', label: 'GUN GAME', tip: 'New gun every knockout', x: 8.6, z: 6.4, col: [0.2, 0.85, 0.9] },
      { mode: 'waves', label: 'ZOMBIES', tip: 'Survive the waves', x: -3.5, z: 7.6, col: [0.35, 0.8, 0.3] },
      { mode: 'koth', label: 'KING OF THE HILL', tip: 'Hold the middle to score', x: -3.5, z: -7.6, col: [1.0, 0.78, 0.2] },
      { mode: 'hide', label: 'HIDE AND SEEK', tip: 'Hide as a crate, or go seeking', x: -0.5, z: 7.9, col: [0.86, 0.74, 0.3] },
      { mode: 'br', label: 'BATTLE ROYALE', tip: 'Last one standing wins', x: 11.8, z: -3.9, col: [0.45, 0.85, 1.0] },
      { mode: 'boss', label: 'BOSS FIGHT', tip: 'Beat the giant robot', x: 11.8, z: 4.9, col: [0.8, 0.25, 0.9] },
      { mode: 'tdm', label: 'TEAM DEATHMATCH', tip: 'First team to 30 knockouts', x: -0.5, z: -7.9, col: [0.3, 0.5, 1.0] },
      { mode: 'zones', label: 'CAPTURE THE ZONES', tip: 'Hold A, B and C to score', x: -11, z: -3.6, col: [0.95, 0.6, 0.15] },
      { mode: 'ranked', label: 'RANKED 1V1', tip: 'Climb from Bronze to Champion', x: -12.3, z: 7.2, col: [1.0, 0.42, 0.84] },
      { mode: 'copy', label: 'COPY BOT', tip: 'Fight a bot that copies you', x: -7.5, z: -2.6, col: [0.6, 0.9, 1.0] },
      { mode: 'infect', label: 'INFECTION', tip: 'Do not get tagged', x: -11, z: 3.6, col: [0.3, 0.8, 0.25] },
      { mode: 'moon', label: 'MOON SNIPERS', tip: 'Low gravity, snipers only', x: -7.5, z: 2.9, col: [0.75, 0.8, 1.0] },
      { mode: 'subs', label: 'SUB BATTLE', tip: '15 v 15 submarine crews', x: -4, z: -3.5, col: [0.1, 0.55, 0.85] },
      { mode: 'all', label: 'ALL IN ONE', tip: 'Every game mode in one run', x: 0, z: 0, col: [1.0, 0.82, 0.15] },
      { pvp: true, tip: 'Player vs player', x: 10.5, z: 0.5, col: [0.95, 0.7, 0.05] },
      { loadout: true, tip: 'Pick your weapons', x: -8.5, z: -6.5, col: [0.25, 0.25, 0.35] },
      { range: true, tip: 'Target practice', x: -8.5, z: 6.5, col: [0.9, 0.15, 0.2] },
      { course: true, label: 'OBSTACLE COURSE', tip: 'Beat the clock', x: -4, z: 3.5, col: [1.0, 0.55, 0.15] }
    ],
    build(b) {
      b.sym(-6, -7, 1.4, 1.4, 5, WHITE, { flat: true }); b.sym(-6, 7, 1.4, 1.4, 5, WHITE, { flat: true });
      b.sym(-6, -7, 1.5, 1.5, 0.3, BLACK, { y: 5, solid: false, flat: true }); b.sym(-6, 7, 1.5, 1.5, 0.3, BLACK, { y: 5, solid: false, flat: true });
      b.box(0, -10.4, 26, 0.3, 0.16, SKYB, { y: 3.4, e: 0.8, solid: false, flat: true });
      b.box(0, 10.4, 26, 0.3, 0.16, SKYB, { y: 3.4, e: 0.8, solid: false, flat: true });
      seasonBox(b, -2.5, 0, 2, 1.1, RED, GREEN, WHITE);
      seasonBox(b, -12, -8, 2.4, 1.7, GREEN, RED, BLACK);
      seasonBox(b, 12, 7.5, 2.6, 2.0, RED, WHITE, WHITE);
      seasonBox(b, 12.2, -7.6, 2.2, 1.4, GREEN, GOLD, BLACK);
      if (TR.Party.ny()) {
        // New Year in the lobby: the year in lights, lantern lines and balloons
        const yr = String(TR.Party.year()), cols = [[1, 0.32, 0.3], [1, 0.84, 0.25], [0.35, 0.95, 0.5], [0.35, 0.7, 1], [0.9, 0.5, 1]];
        wallText(b, this, 'HAPPY NEW YEAR', 'n', 0, 3.9, 0.36, GOLD, 1); wallText(b, this, 'HAPPY NEW YEAR', 's', 0, 3.9, 0.36, GOLD, 1);
        wallText(b, this, yr, 'e', 0.5, 3.9, 0.42, GOLD, 1); wallText(b, this, yr, 'w', 0, 3.6, 0.42, GOLD, 1);
        for (const x of [-10, -5, 5, 10]) bunting(b, this, x, cols, 0.9);
        for (const p of [[-13.2, 9.2], [13.2, -3.4], [13.2, 4.4], [-13.3, -4.8], [-13.2, 0.2], [0, 9.4], [0, -9.4]]) for (let k = 0; k < 5; k++) {
          const ux = p[0] + (k - 2) * 0.34, uz = p[1] + ((k * 7) % 3 - 1) * 0.3, y = 2.4 + (k % 3) * 0.45;
          nb(b, ux, uz, 0.45, 0.45, 0.55, cols[k], y, 0.3); nb(b, ux, uz, 0.03, 0.03, y, [0.8, 0.8, 0.86], 0);
        }
      }
      b.box(-0.5, 4.2, 3.4, 1.6, 0.7, WHITE, { flat: true });        // white and black blocks to hop on
      b.box(-0.5, -4.2, 3.4, 1.6, 0.7, BLACK, { flat: true });
      b.box(-12.5, 4, 1.6, 1.6, 1.3, BLACK, { flat: true });
      b.box(-12.5, -3.6, 1.6, 1.6, 0.9, WHITE, { flat: true });
      b.box(10.5, 0.5, 4, 4, 0.3, WHITE, { flat: true });             // stage for the PvP pad
      b.box(13.2, 0.5, 0.3, 5, 3.4, GOLD, { e: 0.6, solid: false, flat: true });
    }
  };

  // The shooting range: targets that stand still, walk, or soak up damage, at marked distances from the firing line.
  TR.RANGE = {
    id: 'range', name: 'Shooting range', hx: 22, hz: 9, seed: 9, bases: null, pads: [],
    spawns: [[{ x: -18, z: 0 }], [{ x: 18, z: 0 }]],
    pal: SKY_PAL, env: SKY_ENV,
    gates: [
      { exit: true, tip: 'Back to the lobby', x: -20, z: -6.5, col: [0.95, 0.7, 0.05] },
      { loadout: true, tip: 'Change weapons', x: -20, z: 6.5, col: [0.25, 0.25, 0.35] },
      { drill: 'six', tip: 'Knock out 6 targets, fast', x: -20.3, z: -3, col: [0.3, 0.9, 0.5] },
      { drill: 'heads', tip: 'Land 8 headshots, fast', x: -20.3, z: 0, col: [1.0, 0.82, 0.25] },
      { drill: 'rush', tip: 'Most damage in 20 seconds', x: -20.3, z: 3, col: [1.0, 0.45, 0.3] }
    ],
    dummies: [
      { name: 'Close', x: -15, z: -3.5 }, { name: '5 m', x: -9, z: -6 }, { name: '10 m', x: -4, z: -2.5 },
      { name: '20 m', x: 6, z: 1 }, { name: '34 m', x: 20, z: 4 },
      { name: 'Walker', x: 12, z: 0, span: 6.5, speed: 0.9 },
      { name: 'Tank', x: -8, z: 6, hp: 2000 }
    ],
    build(b) {
      b.box(-14, 0, 0.25, 18, 0.05, GOLD, { e: 0.5, solid: false, flat: true });             // firing line
      for (const x of [-9, -4, 6, 20]) b.box(x, 0, 0.12, 18, 0.04, [0.45, 0.6, 0.8], { solid: false, flat: true });
      b.box(0, -9.4, 42, 0.3, 0.16, SKYB, { y: 3.4, e: 0.8, solid: false, flat: true });
      b.box(0, 9.4, 42, 0.3, 0.16, SKYB, { y: 3.4, e: 0.8, solid: false, flat: true });
      b.box(-16.5, -7.6, 2.6, 2.6, 1.5, WHITE, { flat: true });                              // steps to practise jumps
      b.box(-13.2, -7.6, 2.6, 2.6, 3.0, BLACK, { flat: true });
      seasonBox(b, 0, -6, 2, 1.2, RED, GREEN, WHITE);
      seasonBox(b, 9, 6.5, 2.2, 1.5, GREEN, RED, BLACK);
    }
  };

  // The obstacle course: a timed parkour run. Touch the floor between the start line and the finish and you go back to the last checkpoint.
  const COURSE_PLATS = [
    // x, z, size x, size z, height, checkpoint?
    [-30, 0, 3, 3, 1.0], [-25.2, 0, 2.6, 2.6, 1.0], [-20.4, 1.6, 2.6, 2.6, 1.3], [-15.6, -1.2, 2.6, 2.6, 1.6, 1], [-11.5, 0, 2.4, 3, 2.3],
    [-4.2, 0, 3, 3, 1.7, 1], [-0.9, 0, 2.4, 3, 3.1], [5.1, 0, 9.8, 0.8, 3.1], [11.5, 0, 3, 3, 3.1, 1], [15.5, -1.2, 1.5, 1.5, 3.1],
    [19.5, 0, 3, 3, 3.1, 1], [24, 1.5, 2.6, 2.6, 2.2], [28.3, -1, 2.6, 2.6, 1.3]
  ];
  TR.COURSE = {
    id: 'course', name: 'Obstacle course', hx: 40, hz: 8, seed: 11, bases: null, pads: [], course: true,
    spawns: [[{ x: -36.5, z: 0 }], [{ x: 36.5, z: 0 }]],
    pal: SKY_PAL, env: SKY_ENV,
    startX: -31.7, endX: 32, medals: [35, 22, 15],
    cps: COURSE_PLATS.filter((q) => q[5]).map((q) => ({ x: q[0], z: q[1], y: q[4], r: Math.min(q[2], q[3]) / 2 + 0.1 })),
    gates: [
      { exit: true, tip: 'Back to the lobby', x: -37.5, z: -5.5, col: [0.95, 0.7, 0.05] },
      { loadout: true, tip: 'Change weapons', x: -37.5, z: 5.5, col: [0.25, 0.25, 0.35] },
      { restart: true, label: 'RUN AGAIN', tip: 'Back to the start line', x: 36.5, z: 4, col: [0.2, 0.9, 0.45] },
      { exit: true, tip: 'Back to the lobby', x: 36.5, z: -4, col: [0.95, 0.7, 0.05] }
    ],
    build(b) {
      const lava = [0.95, 0.32, 0.12], cpc = [0.25, 0.95, 0.5];
      b.box(0.1, 0, 63.6, 16, 0.03, lava, { e: 0.35, solid: false, flat: true });                  // the floor you must not touch
      b.box(-31.85, 0, 0.3, 16, 0.05, GOLD, { e: 0.6, solid: false, flat: true });                // start line, right at the first block
      b.box(35.5, 0, 7, 16, 0.05, GOLD, { e: 0.5, solid: false, flat: true });                    // the finish
      b.box(0, -7.6, 78, 0.3, 0.16, SKYB, { y: 3.8, e: 0.8, solid: false, flat: true });
      b.box(0, 7.6, 78, 0.3, 0.16, SKYB, { y: 3.8, e: 0.8, solid: false, flat: true });
      COURSE_PLATS.forEach((q, i) => {
        b.box(q[0], q[1], q[2], q[3], q[4], i % 2 ? WHITE : BLACK, { flat: true });
        b.box(q[0], q[1], q[2] + 0.12, q[3] + 0.12, 0.1, q[5] ? cpc : SKYB, { y: q[4] - 0.1, e: q[5] ? 0.7 : 0.25, solid: false, flat: true });   // a bright rim (green = checkpoint)
      });
      // finish arch
      b.box(32.2, -6.5, 0.5, 0.5, 5, WHITE, { flat: true }); b.box(32.2, 6.5, 0.5, 0.5, 5, WHITE, { flat: true });
      b.box(32.2, 0, 0.5, 13.5, 0.6, GOLD, { y: 5, e: 0.7, solid: false, flat: true });
    }
  };

  function builder(def) {
    let seed = def.seed || 1;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const out = [];
    return {
      out, rnd,
      box(x, z, sx, sz, h, c, o) {
        o = o || {};
        const y0 = o.y || 0, j = o.flat ? 0 : (rnd() - 0.5) * 0.07;
        out.push({ x, y: y0 + h / 2, z, sx, sy: h, sz, c: [c[0] + j, c[1] + j, c[2] + j], e: o.e || 0, solid: o.solid !== false, rd: o.rd || 0 });   // rd: drawn round (2 lying cylinder, 3 ball, 4 standing cylinder)
      },
      sym(x, z, sx, sz, h, c, o) { this.box(x, z, sx, sz, h, c, o); this.box(-x, -z, sx, sz, h, c, o); },
      // a pane of window glass: you see and shoot through it, you cannot walk through it, and it breaks
      glass(x, z, sx, sz, h, c, y) { out.push({ x, y: (y || 0) + h / 2, z, sx, sy: h, sz, c, e: 0, solid: true, glass: true }); }
    };
  }

  const GRAVITY = 21, STEP = 0.62;

  const World = TR.World = {
    def: null, hx: 0, hz: 0, boxes: [], panes: [], grid: null, pads: [], spawns: null, mini: null, grav: 0,

    // How far this spot is from the nearest land (0 = on land). A piece of land is a rectangle, or a circle when it has a fifth number (its radius).
    shore(x, z) {
      const L = this.water;
      let best = 1e9;
      for (let i = 0; i < L.length; i++) {
        const q = L[i];
        let d;
        if (q[4]) { d = Math.hypot(x - (q[0] + q[2]) / 2, z - (q[1] + q[3]) / 2) - q[4]; if (d <= 0) return 0; }
        else {
          const dx = x < q[0] ? q[0] - x : x > q[2] ? x - q[2] : 0, dz = z < q[1] ? q[1] - z : z > q[3] ? z - q[3] : 0;
          if (!dx && !dz) return 0;
          d = dx > dz ? dx + dz * 0.4 : dz + dx * 0.4;
        }
        if (d < best) best = d;
      }
      return best;
    },
    shoreOf(L, x, z) { const w = this.water; this.water = L; const d = L.length ? this.shore(x, z) : 1e9; this.water = w; return d; },   // (the same, for a list of land that is still being built)
    // How deep your feet go here: 0 on land, down to -0.6 in the sea (it slopes at the beach). In deep water you swim, with your head out.
    floor(x, z) {
      if (!this.water) return 0;
      const d = this.shore(x, z);
      return d ? -Math.min(this.deep ? 1.25 : 0.6, d * 0.5) : 0;
    },
    // How deep the sea bed is here (what a submarine can hit)
    bed(x, z) {
      if (!this.water) return 0;
      const d = this.shore(x, z);
      return d ? -Math.min(this.deep || 0.6, d * (this.deep ? 1.5 : 0.5)) : 0;
    },
    // wading: slower the deeper you stand
    wade(e) { return this.water && e.y < -0.2 ? 0.62 : 1; },
    load(def) {
      this.def = def; this.hx = def.hx; this.hz = def.hz; this.big = !!def.big; this.deep = def.deep || 0;   // deep: a map of deep water, this many metres down
      const b = builder(def), P = def.pal, hx = def.hx, hz = def.hz;
      if (def.sea) def.land = [];
      def.build(b);
      if (TR.Decor) TR.Decor(b, def);   // lamps, signs and plants along the walls (js/polish.js)
      this.water = def.sea ? def.land : null;   // a map of islands: everything that is not on this list of rectangles is sea
      b.box(0, -hz - 0.5, 2 * hx + 2, 1, 6, P.wall, { flat: true });
      b.box(0, hz + 0.5, 2 * hx + 2, 1, 6, P.wall, { flat: true });
      b.box(-hx - 0.5, 0, 1, 2 * hz, 6, P.wall, { flat: true });
      b.box(hx + 0.5, 0, 1, 2 * hz, 6, P.wall, { flat: true });
      b.out.push({ x: 0, y: -0.25 - this.deep, z: 0, sx: 2 * hx + 2, sy: 0.5, sz: 2 * hz + 2, c: this.deep ? P.bed : P.ground, e: 0, solid: false });
      for (let t = 0; t < 2 && def.bases; t++) {
        const f = def.bases[t], tc = TR.TEAM_COL[t];
        const zone = [TR.lerp(P.ground[0], tc[0], 0.35), TR.lerp(P.ground[1], tc[1], 0.35), TR.lerp(P.ground[2], tc[2], 0.35)];
        b.box(f.x + (t ? 2 : -2), f.z, 10, 18, 0.03, zone, { solid: false, flat: true });
      }
      this.pads = [];
      def.pads.forEach((p, i) => {
        const col = PAD_COLS[i % PAD_COLS.length], n = this.pads.length;
        this.pads.push({ x: p[0], z: p[1], to: n + 1, col, pair: i }, { x: p[2], z: p[3], to: n, col, pair: i });
      });
      for (const p of this.pads) b.box(p.x, p.z, 1.7, 1.7, 0.1, [p.col[0] * 0.55, p.col[1] * 0.55, p.col[2] * 0.55], { e: 0.5, solid: false, flat: true });

      for (const g of def.gates || []) b.box(g.x, g.z, 1.9, 1.9, 0.1, [g.col[0] * 0.55, g.col[1] * 0.55, g.col[2] * 0.55], { y: g.pvp ? 0.3 : 0, e: 0.5, solid: false, flat: true });
      const mk = (o) => ({ minx: o.x - o.sx / 2, maxx: o.x + o.sx / 2, miny: o.y - o.sy / 2, maxy: o.y + o.sy / 2, minz: o.z - o.sz / 2, maxz: o.z + o.sz / 2, g: null, i: 0 });
      const fixed = b.out.filter((o) => !o.glass);
      this.boxes = fixed.filter((o) => o.solid).map(mk);
      // window glass: it stops your body but not your eyes or your bullets, and it breaks (it is drawn every frame, not with the walls)
      this.panes = b.out.filter((o) => o.glass).map((o, id) => {
        const box = mk(o), m = TR.M.create();
        TR.M.trs(m, o.x, o.y, o.z, 0, 0, o.sx, o.sy, o.sz);
        const p = { id, x: o.x, y: o.y, z: o.z, r: Math.max(o.sx, o.sy, o.sz) / 2, c: o.c, m, m1: TR.M.create(), m2: TR.M.create(), box, y0: box.miny, y1: box.maxy, on: true, t: 0 };
        const thinX = o.sx < o.sz;   // two thin white bars cross every pane, so you can tell a whole window from a broken one
        TR.M.trs(p.m1, o.x, o.y, o.z, 0, 0, thinX ? 0.11 : 0.06, o.sy, thinX ? 0.06 : 0.11); TR.M.trs(p.m2, o.x, o.y, o.z, 0, 0, thinX ? 0.11 : o.sx, 0.06, thinX ? o.sz : 0.11);
        box.g = p; this.boxes.push(box);
        return p;
      });
      this.boxes.forEach((q, i) => { q.i = i; });
      this.index();
      this.spawns = def.spawns;
      TR.R.setStatic(fixed);
      // a very big map is drawn much further away, and only the shadows near the camera are worked out
      TR.R.shadowR = this.big ? 62 : Math.hypot(this.hx, this.hz) + 5; TR.R.shadowC = null; TR.R.far = this.big ? 900 : 320; TR.R.near = this.big ? 0.16 : 0.08;
      Nav.build(this);
      this.buildMini();
      // sanity check: nothing important may sit inside a wall
      const check = (x, z, what) => { if (Nav.blockedAt(x, z)) console.warn('Map ' + def.id + ': ' + what + ' is blocked at', x, z); };
      (def.bases || []).forEach((f) => check(f.x, f.z, 'base'));
      (def.gates || []).forEach((g) => check(g.x, g.z, 'lobby pad'));
      def.spawns.forEach((s) => s.forEach((p) => check(p.x, p.z, 'spawn')));
      this.pads.forEach((p) => check(p.x, p.z, 'teleporter'));
      if (TR.Phys) TR.Phys.scatter();
      if (TR.Veh) TR.Veh.load(def);
    },

    buildMini() {
      const s = this.big ? 1 : 2.5, c = document.createElement('canvas');
      c.width = Math.round(this.hx * 2 * s); c.height = Math.round(this.hz * 2 * s);
      const g = c.getContext('2d');
      g.fillStyle = 'rgba(10,14,26,0.72)'; g.fillRect(0, 0, c.width, c.height);
      if (this.water) { g.fillStyle = 'rgba(214,196,130,0.55)'; for (const q of this.water) { if (q[4]) { g.beginPath(); g.arc(((q[0] + q[2]) / 2 + this.hx) * s, ((q[1] + q[3]) / 2 + this.hz) * s, q[4] * s, 0, 6.3); g.fill(); } else g.fillRect((q[0] + this.hx) * s, (q[1] + this.hz) * s, (q[2] - q[0]) * s, (q[3] - q[1]) * s); } }
      g.fillStyle = 'rgba(255,255,255,0.3)';
      for (const b of this.boxes) {
        if (b.maxy < 0.9 || b.miny > 1.9 || Math.abs(b.minx) > this.hx || Math.abs(b.minz) > this.hz) continue;   // (not a roof or the top of a doorway)
        g.fillRect((b.minx + this.hx) * s, (b.minz + this.hz) * s, (b.maxx - b.minx) * s, (b.maxz - b.minz) * s);
      }
      this.mini = c; this.miniScale = s;
    },

    // The boxes are sorted into squares of ground, so a question about one spot only looks at what stands near it.
    index() {
      const C = 16, gx0 = -this.hx - C, gz0 = -this.hz - C, nx = Math.ceil((2 * this.hx + 2 * C) / C), nz = Math.ceil((2 * this.hz + 2 * C) / C);
      const cells = [], wide = [], cl = (v, n) => (v < 0 ? 0 : v >= n ? n - 1 : v);
      for (let k = 0; k < nx * nz; k++) cells.push([]);
      for (const b of this.boxes) {
        const i0 = cl(Math.floor((b.minx - gx0) / C), nx), i1 = cl(Math.floor((b.maxx - gx0) / C), nx), j0 = cl(Math.floor((b.minz - gz0) / C), nz), j1 = cl(Math.floor((b.maxz - gz0) / C), nz);
        if ((i1 - i0 + 1) * (j1 - j0 + 1) > 30) { wide.push(b); continue; }   // (something huge, like an outer wall: always looked at)
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) cells[j * nx + i].push(b);
      }
      this.grid = { C, gx0, gz0, nx, nz, cells, wide };
    },

    // First solid box that overlaps a body of radius r and height h standing at (x,y,z).
    overlap(x, y, z, r, h) {
      const G = this.grid, C = G.C, nx = G.nx, nz = G.nz, cells = G.cells, wide = G.wide, top = y + h;
      const x0 = x - r, x1 = x + r, z0 = z - r, z1 = z + r;
      let best = null;
      for (let k = 0; k < wide.length; k++) {
        const b = wide[k];
        if (x1 > b.minx && x0 < b.maxx && z1 > b.minz && z0 < b.maxz && top > b.miny && y < b.maxy) { best = b; break; }
      }
      let i0 = Math.floor((x0 - G.gx0) / C), i1 = Math.floor((x1 - G.gx0) / C), j0 = Math.floor((z0 - G.gz0) / C), j1 = Math.floor((z1 - G.gz0) / C);
      if (i0 < 0) i0 = 0; if (j0 < 0) j0 = 0; if (i1 >= nx) i1 = nx - 1; if (j1 >= nz) j1 = nz - 1;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const L = cells[j * nx + i];
        for (let k = 0; k < L.length; k++) {
          const b = L[k];
          if (best && b.i >= best.i) break;   // (each list is in the order the map was built: the earliest box wins, as it always did)
          if (x1 > b.minx && x0 < b.maxx && z1 > b.minz && z0 < b.maxz && top > b.miny && y < b.maxy) { best = b; break; }
        }
      }
      return best;
    },
    // The same for something that smashes straight through window glass: a vehicle, a rocket, a thrown grenade.
    crash(x, y, z, r, h, by) {
      let b = this.overlap(x, y, z, r, h);
      for (let n = 0; b && b.g && n < 12; n++) { this.smash(b.g, by); b = this.overlap(x, y, z, r, h); }
      return b;
    },

    // Breaks every pane a body touches (somebody ran or was thrown into a window). True when one broke.
    bash(x, y, z, r, h, by) {
      const G = this.grid, C = G.C, top = y + h, x0 = x - r, x1 = x + r, z0 = z - r, z1 = z + r;
      let i0 = Math.floor((x0 - G.gx0) / C), i1 = Math.floor((x1 - G.gx0) / C), j0 = Math.floor((z0 - G.gz0) / C), j1 = Math.floor((z1 - G.gz0) / C), any = false;
      if (i0 < 0) i0 = 0; if (j0 < 0) j0 = 0; if (i1 >= G.nx) i1 = G.nx - 1; if (j1 >= G.nz) j1 = G.nz - 1;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const L = G.cells[j * G.nx + i];
        for (let k = 0; k < L.length; k++) { const b = L[k]; if (b.g && x1 > b.minx && x0 < b.maxx && z1 > b.minz && z0 < b.maxz && top > b.miny && y < b.maxy && this.smash(b.g, by)) any = true; }
      }
      return any;
    },

    // ---- window glass ----
    // Breaks one pane. by = who did it (in an online room only your own breaks are told to the others).
    smash(p, by, told) {
      if (!p || !p.on) return false;
      p.on = false; p.t = 45; p.box.miny = 1e9; p.box.maxy = -1e9;
      const ear = TR.G && TR.G.player;
      if (TR.FX) { TR.FX.burst(p.x, p.y, p.z, [0.82, 0.94, 1], 9, 4.5, 0.09); TR.FX.burst(p.x, p.y - 0.2, p.z, [0.6, 0.85, 1], 5, 2, 0.06); }
      if (ear && TR.audio) TR.audio.play('glass', TR.clamp(1.15 - Math.hypot(p.x - ear.x, p.y - ear.y - 1.5, p.z - ear.z) / 45, 0, 1));
      if (!told && TR.Net && TR.Net.live && !(by && by.puppet)) TR.Net.ev(['mx', 'gl', p.id]);
      return true;
    },
    // A bullet or a blade flies from a point along a direction for t metres: every pane on the way breaks.
    shot(ox, oy, oz, dx, dy, dz, t, by) {
      const ps = this.panes;
      for (let k = 0; k < ps.length; k++) {
        const p = ps[k];
        if (!p.on) continue;
        // (a quick test first: is the pane anywhere near the line?)
        const ax = p.x - ox, ay = p.y - oy, az = p.z - oz, al = ax * dx + ay * dy + az * dz;
        if (al < -p.r || al > t + p.r) continue;
        const px = ax - dx * al, py = ay - dy * al, pz = az - dz * al;
        if (px * px + py * py + pz * pz > p.r * p.r * 3.1) continue;
        const b = p.box, tt = TR.rayBox(ox, oy, oz, dx, dy, dz, b.minx, b.miny, b.minz, b.maxx, b.maxy, b.maxz);
        if (tt < t) this.smash(p, by);
      }
    },
    // An explosion breaks every pane it reaches.
    burst(x, y, z, R, by) {
      const ps = this.panes;
      for (let k = 0; k < ps.length; k++) { const p = ps[k]; if (p.on && Math.hypot(p.x - x, p.y - y, p.z - z) < R + p.r) this.smash(p, by); }
    },
    // Broken panes are put back after a while, when nobody is standing in the gap.
    glassTick(dt) {
      const ps = this.panes;
      for (let k = 0; k < ps.length; k++) {
        const p = ps[k];
        if (p.on || (p.t -= dt) > 0) continue;
        let near = false;
        for (const c of TR.G.chars) if (c.alive && Math.abs(c.x - p.x) < 1.6 && Math.abs(c.z - p.z) < 1.6 && Math.abs(c.y + 1 - p.y) < 2.5) { near = true; break; }
        if (near) { p.t = 4; continue; }
        p.on = true; p.box.miny = p.y0; p.box.maxy = p.y1;
      }
    },
    glassReset() { for (const p of this.panes) { p.on = true; p.t = 0; p.box.miny = p.y0; p.box.maxy = p.y1; } },
    drawGlass(cam) {
      if (this.deep && !this.noSea) {
        // the top of the deep water: one big see-through sheet, so you can make out a submarine below it
        const P = this.def.pal.ground;
        TR.M.trs(this.wm || (this.wm = TR.M.create()), 0, -0.03, 0, 0, 0, 2 * this.hx + 2, 0.04, 2 * this.hz + 2);
        TR.R.glass(this.wm, P[0], P[1], P[2], 0.66);
      }
      const ps = this.panes;
      for (let k = 0; k < ps.length; k++) {
        const p = ps[k];
        if (!p.on) continue;
        const dx = p.x - cam.x, dz = p.z - cam.z;
        const d2 = dx * dx + dz * dz;
        if (d2 > 28900) continue;
        TR.R.glass(p.m, p.c[0], p.c[1], p.c[2], 0.36);
        if (d2 < 6400) { TR.R.box(p.m1, 0.9, 0.92, 0.94, 0.15); TR.R.box(p.m2, 0.9, 0.92, 0.94, 0.15); }
      }
    },

    // Moves a character with gravity, wall sliding and automatic stair climbing.
    move(e, dt) {
      const r = e.radius, h = e.height;
      e.hitWall = false;
      let nx = e.x + e.vx * dt;
      let hit = this.overlap(nx, e.y, e.z, r, h);
      // run or fall into a pane of glass and you go straight through it
      if (hit && this.panes.length && e.vx * e.vx + e.vz * e.vz + e.vy * e.vy > 38 && this.bash(nx + (e.vx > 0 ? 0.6 : -0.6), e.y, e.z, r, h, e)) hit = this.overlap(nx, e.y, e.z, r, h);   // (reaches glass set deep in a thick wall)
      if (hit) {
        const up = hit.maxy - e.y;
        if (up > 0 && up <= STEP && e.onGround && !this.overlap(nx, hit.maxy + 0.002, e.z, r, h)) e.y = hit.maxy + 0.002;
        else {
          nx = e.vx > 0 ? hit.minx - r - 0.002 : hit.maxx + r + 0.002;
          if (this.overlap(nx, e.y, e.z, r, h)) nx = e.x;
          e.vx = 0; e.hitWall = true;
        }
      }
      e.x = nx;
      let nz = e.z + e.vz * dt;
      hit = this.overlap(e.x, e.y, nz, r, h);
      if (hit && this.panes.length && e.vx * e.vx + e.vz * e.vz + e.vy * e.vy > 38 && this.bash(e.x, e.y, nz + (e.vz > 0 ? 0.6 : -0.6), r, h, e)) hit = this.overlap(e.x, e.y, nz, r, h);
      if (hit) {
        const up = hit.maxy - e.y;
        if (up > 0 && up <= STEP && e.onGround && !this.overlap(e.x, hit.maxy + 0.002, nz, r, h)) e.y = hit.maxy + 0.002;
        else {
          nz = e.vz > 0 ? hit.minz - r - 0.002 : hit.maxz + r + 0.002;
          if (this.overlap(e.x, e.y, nz, r, h)) nz = e.z;
          e.vz = 0; e.hitWall = true;
        }
      }
      e.z = nz;
      e.vy -= (this.grav || GRAVITY) * dt;
      let ny = e.y + e.vy * dt;
      e.onGround = false;
      const fl = this.water ? this.floor(e.x, e.z) : 0;
      if (ny <= fl) { ny = fl; if (e.vy < 0) e.vy = 0; e.onGround = true; }
      else {
        hit = this.overlap(e.x, ny, e.z, r, h);
        if (hit) {
          if (e.vy <= 0) { ny = hit.maxy + 0.002; e.onGround = true; }
          else ny = Math.max(fl, hit.miny - h - 0.002);
          e.vy = 0;
        }
      }
      e.y = ny;
      // low gravity: nobody floats over the outer wall
      if (this.grav) { const mx = this.hx - r, mz = this.hz - r; if (e.x > mx) e.x = mx; else if (e.x < -mx) e.x = -mx; if (e.z > mz) e.z = mz; else if (e.z < -mz) e.z = -mz; }
    },

    // Distance to the first wall or floor along a ray, capped at maxT. (Window glass does not count: see shot.)
    ray(ox, oy, oz, dx, dy, dz, maxT) {
      let best = maxT;
      if (dy < -1e-6) { const t = -(oy + this.deep) / dy; if (t >= 0 && t < best) best = t; }
      const G = this.grid, C = G.C, nx = G.nx, nz = G.nz, cells = G.cells, wide = G.wide, rb = TR.rayBox;
      for (let k = 0; k < wide.length; k++) {
        const b = wide[k];
        if (b.g) continue;
        const t = rb(ox, oy, oz, dx, dy, dz, b.minx, b.miny, b.minz, b.maxx, b.maxy, b.maxz);
        if (t > 0 && t < best) best = t;
      }
      // walk along the ray from one square of ground to the next, and stop once the nearest hit lies behind
      let i = Math.floor((ox - G.gx0) / C), j = Math.floor((oz - G.gz0) / C);
      const ax = Math.abs(dx), az = Math.abs(dz), si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1;
      const ex = ax < 1e-9 ? Infinity : C / ax, ez = az < 1e-9 ? Infinity : C / az;
      let tx = ax < 1e-9 ? Infinity : (dx > 0 ? (i + 1) * C + G.gx0 - ox : ox - (i * C + G.gx0)) / ax;
      let tz = az < 1e-9 ? Infinity : (dz > 0 ? (j + 1) * C + G.gz0 - oz : oz - (j * C + G.gz0)) / az;
      for (let n = 0; n < 400; n++) {
        const L = cells[(j < 0 ? 0 : j >= nz ? nz - 1 : j) * nx + (i < 0 ? 0 : i >= nx ? nx - 1 : i)];
        for (let k = 0; k < L.length; k++) {
          const b = L[k];
          if (b.g) continue;
          const t = rb(ox, oy, oz, dx, dy, dz, b.minx, b.miny, b.minz, b.maxx, b.maxy, b.maxz);
          if (t > 0 && t < best) best = t;
        }
        if ((tx < tz ? tx : tz) >= best) break;
        if (tx < tz) { i += si; tx += ex; if (i < -1 || i > nx) break; } else { j += sj; tz += ez; if (j < -1 || j > nz) break; }
      }
      return best;
    },

    // True when nothing solid sits between two points.
    clear(ax, ay, az, bx, by, bz) {
      const dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz);
      if (d < 0.01) return true;
      return this.ray(ax, ay, az, dx / d, dy / d, dz / d, d) >= d - 0.05;
    }
  };

  // ---------- navigation grid for bots (1 unit cells) ----------
  const hd = [], hi = [];
  let hn = 0, popD = 0;
  function hpush(d, i) {
    let k = hn++; hd[k] = d; hi[k] = i;
    while (k > 0) {
      const p = (k - 1) >> 1;
      if (hd[p] <= hd[k]) break;
      const td = hd[p], ti = hi[p]; hd[p] = hd[k]; hi[p] = hi[k]; hd[k] = td; hi[k] = ti; k = p;
    }
  }
  function hpop() {
    const d = hd[0], i = hi[0];
    hn--;
    if (hn > 0) {
      hd[0] = hd[hn]; hi[0] = hi[hn];
      let k = 0;
      for (;;) {
        const l = 2 * k + 1, r = l + 1; let m = k;
        if (l < hn && hd[l] < hd[m]) m = l;
        if (r < hn && hd[r] < hd[m]) m = r;
        if (m === k) break;
        const td = hd[m], ti = hi[m]; hd[m] = hd[k]; hi[m] = hi[k]; hd[k] = td; hi[k] = ti; k = m;
      }
    }
    popD = d;
    return i;
  }
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

  const Nav = TR.Nav = {
    nx: 0, nz: 0, hx: 0, hz: 0, blocked: null, padCell: null,

    build(W) {
      const hx = W.hx, hz = W.hz, nx = hx * 2, nz = hz * 2;
      this.nx = nx; this.nz = nz; this.hx = hx; this.hz = hz;
      this.blocked = new Uint8Array(nx * nz);
      this.padCell = new Int32Array(nx * nz).fill(-1);
      this._dist = new Float64Array(nx * nz); // doubles: must compare exactly against the heap's values
      this._prev = new Int32Array(nx * nz);
      // every solid box you cannot step onto blocks the cells whose middle is within half a metre of it
      for (const b of W.boxes) {
        if (!(b.maxy > STEP && b.miny < 1.8)) continue;
        const i0 = Math.max(0, Math.ceil(b.minx - 0.5 + hx - 0.5 + 1e-9)), i1 = Math.min(nx - 1, Math.floor(b.maxx + 0.5 + hx - 0.5 - 1e-9));
        const j0 = Math.max(0, Math.ceil(b.minz - 0.5 + hz - 0.5 + 1e-9)), j1 = Math.min(nz - 1, Math.floor(b.maxz + 0.5 + hz - 0.5 - 1e-9));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.blocked[j * nx + i] = 1;
      }
      // Stepping on a teleporter always sends you to its partner, so the bots' map treats a pad as a one-way jump.
      for (const p of W.pads) {
        const dest = W.pads[p.to], dc = this.cell(dest.x, dest.z), dci = dc % nx, dcj = (dc / nx) | 0;
        let best = -1, bestD = Infinity;
        for (const [dx, dz] of DIRS) {
          const i = dci + dx, j = dcj + dz;
          if (i < 0 || j < 0 || i >= nx || j >= nz || this.blocked[j * nx + i]) continue;
          const d = Math.hypot(-hx + i + 0.5, -hz + j + 0.5);
          if (d < bestD) { bestD = d; best = j * nx + i; }
        }
        this.padCell[this.cell(p.x, p.z)] = best;
      }
    },

    cell(x, z) {
      const i = TR.clamp(Math.floor(x + this.hx), 0, this.nx - 1), j = TR.clamp(Math.floor(z + this.hz), 0, this.nz - 1);
      return j * this.nx + i;
    },
    blockedAt(x, z) { return this.blocked[this.cell(x, z)] === 1; },

    // Nearest open cell to a point (used when a goal or a bot is pressed against a wall).
    freeCell(x, z) {
      const c = this.cell(x, z);
      if (!this.blocked[c]) return c;
      const ci = c % this.nx, cj = (c / this.nx) | 0;
      let best = -1, bestD = Infinity;
      for (let r = 1; r <= 5 && best < 0; r++) {
        for (let j = cj - r; j <= cj + r; j++) {
          for (let i = ci - r; i <= ci + r; i++) {
            if (i < 0 || j < 0 || i >= this.nx || j >= this.nz || this.blocked[j * this.nx + i]) continue;
            const d = Math.hypot(-this.hx + i + 0.5 - x, -this.hz + j + 0.5 - z);
            if (d < bestD) { bestD = d; best = j * this.nx + i; }
          }
        }
      }
      return best;
    },

    // Straight-line walk test between two points on open cells (never across a teleporter).
    walkable(x0, z0, x1, z1) {
      const d = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(d / 0.35));
      for (let i = 1; i <= n; i++) {
        const t = i / n, c = this.cell(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t);
        if (this.blocked[c]) return false;
        if (this.padCell[c] >= 0 && i < n) return false;
      }
      return true;
    },

    // Shortest route as a list of waypoints. laneZ nudges a bot towards its own lane so teams spread out.
    path(sx, sz, gx, gz, laneZ) {
      const nx = this.nx, nz = this.nz, bl = this.blocked, pad = this.padCell;
      const s = this.freeCell(sx, sz), g = this.freeCell(gx, gz);
      if (s < 0 || g < 0) return [];
      if (s === g) return [{ x: gx, z: gz, tp: false }];
      const dist = this._dist, prev = this._prev;
      dist.fill(Infinity); prev.fill(-1);
      hn = 0; dist[s] = 0; hpush(0, s);
      let seen = 0; const cap = World.big ? 16000 : 1e9;
      while (hn > 0) {
        const u = hpop(), du = popD;
        if (du > dist[u]) continue;
        if (u === g || ++seen > cap) break;
        if (pad[u] >= 0 && u !== s) {
          const v = pad[u], nd = du + 2;
          if (nd < dist[v]) { dist[v] = nd; prev[v] = u; hpush(nd, v); }
          continue;
        }
        const ux = u % nx, uz = (u / nx) | 0;
        for (let k = 0; k < 8; k++) {
          const dx = DIRS[k][0], dz = DIRS[k][1], vx = ux + dx, vz = uz + dz;
          if (vx < 0 || vz < 0 || vx >= nx || vz >= nz) continue;
          const v = vz * nx + vx;
          if (bl[v]) continue;
          if (dx && dz) {
            const a = uz * nx + vx, b = vz * nx + ux;
            if (bl[a] || bl[b] || pad[a] >= 0 || pad[b] >= 0) continue;
          }
          let cost = dx && dz ? 1.414 : 1;
          if (laneZ !== undefined) cost += 0.03 * Math.abs(vz + 0.5 - this.hz - laneZ);
          const nd = du + cost;
          if (nd < dist[v]) { dist[v] = nd; prev[v] = u; hpush(nd, v); }
        }
      }
      if (prev[g] < 0) return [];
      const out = [];
      let c = g;
      while (c !== s && c >= 0) {
        const p = prev[c];
        out.push({ x: -this.hx + (c % nx) + 0.5, z: -this.hz + ((c / nx) | 0) + 0.5, tp: p !== s && p >= 0 && pad[p] === c });
        c = p;
      }
      out.reverse();
      if (out.length && !bl[this.cell(gx, gz)]) { const last = out[out.length - 1]; if (!last.tp) { last.x = gx; last.z = gz; } }
      return out;
    }
  };
  TR.Party.maps();   // only the maps that go with today's date are in the game
})();
