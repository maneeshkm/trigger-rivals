// Trigger Rivals - vehicles on the very big maps: buggy, army jeep, tank, helicopter and jet
(function () {
  'use strict';
  const TR = window.TR, M = TR.M, R = TR.R, World = TR.World, FX = TR.FX, A = TR.audio, I = TR.input, Combat = TR.Combat;
  const clamp = TR.clamp, angDiff = TR.angDiff, $ = (id) => document.getElementById(id);

  // What each vehicle can do. r/h = its size for bumping into things, max = top speed (m/s), cam = how far back the camera sits.
  const TYPES = {
    buggy: { name: 'Buggy', hp: 320, r: 1.25, h: 1.5, max: 27, acc: 20, rev: 9, turn: 2.3, cam: 6.4, camY: 2.5, tip: 'Very fast. Run your rivals over', help: 'drive' },
    jeep: { name: 'Army Jeep', hp: 550, r: 1.45, h: 1.9, max: 21, acc: 14, rev: 8, turn: 1.9, cam: 7.2, camY: 3.1, gun: 'mg', tip: 'A machine gun on the back', help: 'drive' },
    tank: { name: 'Tank', track: true, hp: 1500, r: 2.0, h: 2.3, max: 11, acc: 8, rev: 6, turn: 1.25, cam: 10, camY: 4.3, gun: 'cannon', gun2: 'mg', tip: 'Slow, tough, with a big cannon', help: 'drive' },
    heli: { name: 'Helicopter', hp: 650, r: 1.9, h: 2.8, max: 23, cam: 11, camY: 3.6, gun: 'mg', gun2: 'missile', bomb: 1.6, bombMax: 6, bombFill: 2.4, mslMax: 4, air: true, tip: 'Fly anywhere. Gun, bombs and missiles', help: 'heli' },
    flak: { name: 'Anti-Air Gun', hp: 700, r: 1.5, h: 2.2, max: 0, acc: 1, rev: 0, turn: 0, cam: 7.5, camY: 4.1, gun: 'flak', fixed: true, tip: 'Sit in it to shoot jets and helicopters out of the sky', help: 'drive' },
    jet: { name: 'Jet', hp: 480, r: 2.1, h: 1.9, max: 64, cam: 13, camY: 3.4, gun: 'mg', gun2: 'missile', bomb: 3.5, bombMax: 8, bombFill: 2, mslMax: 4, air: true, jet: true, tip: 'The fastest thing in the sky. Bombs and missiles', help: 'jet' },
    boat: { name: 'Speedboat', hp: 380, r: 1.5, h: 1.5, max: 25, acc: 11, rev: 6, turn: 1.6, cam: 7.6, camY: 3.0, gun: 'mg', water: true, tip: 'Fast on the water. A machine gun on the bow', help: 'drive' },
    // the army vehicles (build 59)
    atv: { name: 'Quad Bike', hp: 220, r: 0.9, h: 1.2, max: 29, acc: 22, rev: 9, turn: 2.5, cam: 5.4, camY: 2.2, tip: 'Tiny and very fast', help: 'drive' },
    hmv: { name: 'Army 4x4', hp: 650, r: 1.55, h: 2.2, max: 22, acc: 14, rev: 8, turn: 1.8, cam: 7.6, camY: 3.4, gun: 'mg', tip: 'Wide and quick, with a gunner on the roof', help: 'drive' },
    mrap: { name: 'Armoured Car', hp: 1250, r: 1.7, h: 3.0, max: 18, acc: 11, rev: 7, turn: 1.6, cam: 8.6, camY: 4.2, gun: 'mg', tip: 'Tall and very tough, with a gun turret on the roof', help: 'drive' },
    recon: { name: 'Scout Car', hp: 700, r: 1.6, h: 2.1, max: 24, acc: 15, rev: 8, turn: 1.7, cam: 7.8, camY: 3.4, gun: 'auto', tip: 'Six wheels, fast, with a quick-firing cannon', help: 'drive' },
    atruck: { name: 'Armoured Truck', hp: 900, r: 1.8, h: 3.1, max: 17, acc: 10, rev: 6, turn: 1.4, cam: 9.4, camY: 4.4, gun: 'mg', tip: 'A steel box on wheels with a roof gun', help: 'drive' },
    truck: { name: 'Transport Truck', hp: 750, r: 1.8, h: 3.0, max: 18, acc: 10, rev: 6, turn: 1.4, cam: 9.4, camY: 4.4, tip: 'No gun. Big and heavy: run rivals over', help: 'drive' },
    ambo: { name: 'Ambulance', hp: 700, r: 1.8, h: 3.0, max: 20, acc: 12, rev: 7, turn: 1.5, cam: 9.0, camY: 4.3, heal: 22, tip: 'No gun. It heals you while you drive it', help: 'drive' },
    cmd: { name: 'Command Truck', hp: 850, r: 1.8, h: 3.1, max: 16, acc: 10, rev: 6, turn: 1.4, cam: 9.6, camY: 4.6, gun: 'mg', radar: true, tip: 'Its radar shows every rival on your map', help: 'drive' },
    mlv: { name: 'Missile Launcher', hp: 800, r: 1.9, h: 3.0, max: 14, acc: 9, rev: 6, turn: 1.3, cam: 10, camY: 4.8, gun: 'rocket', gun2: 'missile', mslMax: 4, tip: 'Rockets, and guided missiles that follow their target', help: 'drive' },
    rart: { name: 'Rocket Truck', hp: 800, r: 1.9, h: 3.0, max: 14, acc: 9, rev: 6, turn: 1.3, cam: 10, camY: 4.8, gun: 'salvo', tip: 'Twelve tubes: rockets one after another', help: 'drive' },
    apc: { name: 'Armoured Carrier', hp: 1100, r: 1.9, h: 2.3, max: 15, acc: 10, rev: 6, turn: 1.4, cam: 9, camY: 4, gun: 'mg', track: true, tip: 'A tough steel box on tracks', help: 'drive' },
    ifv: { name: 'Fighting Vehicle', hp: 1200, r: 1.9, h: 2.5, max: 14, acc: 9, rev: 6, turn: 1.35, cam: 9.4, camY: 4.2, gun: 'auto', gun2: 'missile', mslMax: 2, track: true, tip: 'Tracks, a quick-firing cannon and two guided missiles', help: 'drive' },
    spg: { name: 'Howitzer', hp: 1100, r: 2.0, h: 2.9, max: 9, acc: 7, rev: 5, turn: 1.1, cam: 11, camY: 4.8, gun: 'howitzer', track: true, tip: 'Very slow to fire, but the biggest bang on land', help: 'drive' },
    aav: { name: 'Anti-Air Tank', hp: 1000, r: 1.9, h: 2.8, max: 12, acc: 8, rev: 6, turn: 1.25, cam: 9.6, camY: 4.4, gun: 'flak', track: true, tip: 'An anti-air gun that can drive', help: 'drive' },
    amph: { name: 'Amphibious Carrier', hp: 1000, r: 2.0, h: 2.4, max: 13, acc: 9, rev: 6, turn: 1.3, cam: 9.6, camY: 4.2, gun: 'mg', track: true, amph: true, tip: 'Drives on land and swims across water', help: 'drive' },
    bridge: { name: 'Bridge Layer', hp: 1800, r: 2.1, h: 2.7, max: 9, acc: 7, rev: 5, turn: 1.1, cam: 12, camY: 5, track: true, tip: 'No gun. The toughest thing on tracks', help: 'drive' },
    // submarines: they go under the water (Space up, Shift down). They have no gun, only missiles and sea mines.
    sub: { name: 'Submarine', hp: 800, r: 2.4, h: 2.6, max: 15, acc: 6, rev: 5, turn: 0.9, cam: 15, camY: 5, gun: 'torp', water: true, sub: true, mine: true, mineMax: 3, diveMax: 13, surf: -0.9, tip: 'Dives under the water. Missiles and sea mines', help: 'drive' },
    nsub: { name: 'Nuclear Submarine', hp: 1600, r: 3.4, h: 3.8, max: 19, acc: 6, rev: 5, turn: 0.7, cam: 22, camY: 7, gun: 'torp', gun2: 'bigmsl', mslMax: 2, water: true, sub: true, mine: true, mineMax: 4, diveMax: 12, surf: -1.3, tip: 'Huge, fast and tough. Missiles, sea mines and a giant missile', help: 'drive' }
  };
  const GUNS = {
    mg: { name: 'machine gun', rate: 9, dmg: 15, range: 240, spread: 0.014, wid: 'v_mg', snd: 'rifle' },
    // the anti-air gun: fast, reaches a long way, and hits anything that flies twice as hard
    flak: { name: 'anti-air gun', rate: 4.5, dmg: 26, range: 460, spread: 0.008, wid: 'v_flak', snd: 'thump', air: 2.2 },
    cannon: { name: 'cannon', rate: 0.5, dmg: 170, blast: 6.5, speed: 75, wid: 'v_cannon', snd: 'thump' },
    rocket: { name: 'rockets', rate: 1.3, dmg: 120, blast: 5.5, speed: 62, wid: 'v_rocket', snd: 'rocket' },
    // a missile follows the rival it is locked on to; a bomb just falls
    missile: { name: 'missiles', rate: 1.1, dmg: 130, blast: 5.5, speed: 72, wid: 'v_missile', snd: 'rocket', homing: true },
    bomb: { name: 'bombs', dmg: 180, blast: 8, wid: 'v_bomb' },
    auto: { name: 'quick cannon', rate: 3.5, dmg: 34, range: 300, spread: 0.01, wid: 'v_auto', snd: 'thump' },
    howitzer: { name: 'howitzer', rate: 0.28, dmg: 270, blast: 10, speed: 80, wid: 'v_howitzer', snd: 'thump' },
    salvo: { name: 'rockets', rate: 2.6, dmg: 85, blast: 5, speed: 60, wid: 'v_salvo', snd: 'rocket' },
    // what a submarine fires: a missile that also travels under water, and (nuclear submarines only) a giant missile that follows its target
    torp: { name: 'missile', rate: 0.8, dmg: 140, blast: 6, speed: 48, wid: 'v_torp', snd: 'rocket' },
    bigmsl: { name: 'giant missile', rate: 0.15, dmg: 330, blast: 14, speed: 55, wid: 'v_bigmsl', snd: 'rocket', homing: true }
  };
  // what the knockout feed says when a vehicle did it
  TR.VEH_WEP = { v_mg: 'VEHICLE GUN', v_cannon: 'TANK SHELL', v_rocket: 'ROCKET', v_missile: 'MISSILE', v_bomb: 'BOMB', v_ram: 'RUN OVER', v_wreck: 'WRECK', airstrike: 'AIR STRIKE', v_flak: 'ANTI-AIR GUN', v_torp: 'SUB MISSILE', v_bigmsl: 'GIANT MISSILE', v_mine: 'SEA MINE', v_auto: 'QUICK CANNON', v_howitzer: 'HOWITZER SHELL', v_salvo: 'ROCKET' };
  const MAX_BOT_RIDERS = 5, CEILING = 125, TAKEOFF = 26, JET_SLOW = 32, JET_CRUISE = 46, BOMB_G = 24, BOMB_MIN_Y = 2.5, MSL_FILL = 4;
  // where your eyes are in the cockpit view (x right, y up, z back, nose towards -z)
  const EYES = { buggy: [0, 1.66, -0.05], jeep: [-0.45, 2.02, -0.25], tank: [0, 2.85, 0.2], heli: [0, 1.8, -1.45], jet: [0, 2.05, -1.85], flak: [0, 2.3, 0], boat: [0, 1.75, 0.55], sub: [0, 4.3, -1.0], nsub: [0, 6.2, -1.6],
    atv: [0, 1.75, 0.15], hmv: [-0.5, 2.0, -0.3], mrap: [-0.55, 2.3, -0.8], recon: [0, 2.6, 0.3], atruck: [-0.55, 2.55, -1.6], truck: [-0.55, 2.55, -1.6], ambo: [-0.55, 2.55, -1.6], cmd: [-0.55, 2.55, -1.6], mlv: [-0.55, 2.55, -1.6], rart: [-0.55, 2.55, -1.6],
    apc: [0, 2.7, -0.5], ifv: [0, 2.9, 0.2], spg: [0, 3.4, 1.0], aav: [0, 3.1, 0], amph: [0, 2.9, -0.4], bridge: [-0.5, 3.0, -1.6] };

  // ---------- how they look: lists of boxes [x, y, z, width, height, length, colour, glow], nose towards -z ----------
  const K = [0.12, 0.12, 0.14], GY = [0.46, 0.48, 0.52], LAMP = [1, 0.95, 0.7], GLASS = [0.45, 0.75, 0.95], WHITE = [0.93, 0.93, 0.9], SKIN = [0.96, 0.8, 0.64];
  const OLIVE = [0.36, 0.43, 0.26], TAN = [0.7, 0.6, 0.4], SNOW = [0.8, 0.83, 0.86];
  const dk = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  const BUGGY_COLS = [[0.95, 0.5, 0.12], [0.2, 0.6, 0.95], [0.95, 0.8, 0.15], [0.9, 0.22, 0.22], [0.3, 0.75, 0.35], [0.7, 0.35, 0.9]];
  const two = (l, x, y, z, sx, sy, sz, c, e) => { l.push([x, y, z, sx, sy, sz, c, e || 0], [-x, y, z, sx, sy, sz, c, e || 0]); };
  // ---------- round and tilted parts (build 59) ----------
  // A part can also have a round shape and a tilt: [..., colour, glow, shape, pitch, yaw].
  // shape: 2 a tube along its length, 3 a ball, 4 a tube standing up, 5 a tube lying across (a wheel, an axle)
  const S1 = (l, x, y, z, sx, sy, sz, c, rd, e, pi, ya) => { l.push([x, y, z, sx, sy, sz, c, e || 0, rd || 0, pi || 0, ya || 0]); };
  const S2 = (l, x, y, z, sx, sy, sz, c, rd, e, pi, ya) => { S1(l, x, y, z, sx, sy, sz, c, rd, e, pi, ya); S1(l, -x, y, z, sx, sy, sz, c, rd, e, pi, -(ya || 0)); };
  // a pair of wheels: a fat tyre, a rim and a hub
  function wheels(l, x, z, r, w) {
    S2(l, x, r, z, w, 2 * r, 2 * r, K, 5); S2(l, x, r, z, w * 0.6, 2 * r + 0.04, 2 * r + 0.04, [0.07, 0.07, 0.08], 5);
    S2(l, x + w * 0.5, r, z, 0.05, r * 1.15, r * 1.15, GY, 5); S2(l, x + w * 0.5 + 0.02, r, z, 0.05, r * 0.4, r * 0.4, K, 5);
  }
  // a pair of tank tracks: a belt round two wheels, road wheels along it and a guard on top
  function tracks(l, x, len, w, P) {
    const r = 0.5, n = Math.max(4, Math.round(len / 0.95));
    S2(l, x, r, 0, w, 2 * r, len - 2 * r, K); S2(l, x, r, -(len / 2 - r), w, 2 * r, 2 * r, K, 5); S2(l, x, r, len / 2 - r, w, 2 * r, 2 * r, K, 5);
    for (let i = 0; i < n; i++) { const z = -(len / 2 - r) + (len - 2 * r) * i / (n - 1), e = i === 0 || i === n - 1; S2(l, x + w / 2, e ? r + 0.06 : 0.38, z, 0.06, e ? 0.56 : 0.66, e ? 0.56 : 0.66, GY, 5); S2(l, x + w / 2 + 0.02, e ? r + 0.06 : 0.38, z, 0.06, 0.2, 0.2, K, 5); }
    S2(l, x, 2 * r + 0.05, 0, w + 0.12, 0.07, len + 0.1, P);
  }
  // a machine gun: round barrel, ammo box, handles (and a shield on some)
  function mgGun(P, shield) {
    const g = [[0, 0, -0.2, 0.2, 0.22, 0.8, K, 0], [0.2, -0.02, 0, 0.2, 0.24, 0.3, dk(P, 0.8), 0], [0, 0, 0.3, 0.4, 0.06, 0.06, K, 0]];
    S1(g, 0, 0.02, -0.98, 0.09, 0.09, 0.9, GY, 2); S1(g, 0, 0.02, -1.42, 0.13, 0.13, 0.12, K, 2);
    if (shield) g.push([0, 0.1, -0.52, 0.7, 0.5, 0.05, P, 0]);
    return g;
  }
  // a gunner's ring on a roof with a shielded machine gun
  function roofGun(md, x, y, z, P) {
    md.tp = [x, y, z]; md.turret = []; S1(md.turret, 0, 0.06, 0, 1.0, 0.12, 1.0, K, 4); md.turret.push([0, 0.34, 0.5, 0.8, 0.5, 0.06, dk(P, 0.8), 0]); S2(md.turret, 0.45, 0.34, 0.1, 0.06, 0.5, 0.8, dk(P, 0.8));
    md.bp = [0, 0.5, -0.2]; md.barrel = mgGun(P, true); md.mzK = 1.6;
  }
  // ---------- the wheeled army vehicles: a cab, a body and whatever they carry ----------
  const truckKinds = { hmv: 1, atruck: 1, truck: 1, mlv: 1, recon: 1, ambo: 1, mrap: 1, rart: 1, cmd: 1 };
  const RED = [0.85, 0.12, 0.12], CANVAS = [0.42, 0.44, 0.32];
  function nose(B, w, y, z, P) {   // grille, two round lamps and a bumper
    B.push([0, y, z, w * 0.5, 0.42, 0.06, K, 0], [0, y - 0.42, z - 0.06, w + 0.1, 0.2, 0.16, GY, 0]);
    S2(B, w * 0.36, y + 0.02, z - 0.02, 0.24, 0.24, 0.1, LAMP, 2, 1);
  }
  function truck(type, md, P, accent) {
    const B = md.body, D = dk(P, 0.82), D2 = dk(P, 0.66);
    if (type === 'hmv') {
      // wide and low, with a sloping back and a gunner on the roof
      wheels(B, 1.08, -1.5, 0.52, 0.42); wheels(B, 1.08, 1.45, 0.52, 0.42);
      B.push([0, 1.08, 0, 2.1, 0.6, 4.3, P, 0], [0, 1.45, -1.45, 1.9, 0.2, 1.4, P, 0], [0, 1.78, 0.25, 2.0, 0.72, 2.0, P, 0], [0, 1.45, 1.75, 2.0, 0.16, 0.9, D, 0]);
      S1(B, 0, 1.8, -0.8, 1.8, 0.66, 0.05, GLASS, 0, 0.2, 0.32); S2(B, 1.01, 1.86, 0.1, 0.04, 0.4, 0.7, GLASS, 0, 0.2); S1(B, 0, 1.78, 1.5, 2.0, 0.08, 1.0, P, 0, 0, -0.62);
      S2(B, 1.08, 1.12, -1.5, 0.46, 0.08, 1.2, D); S2(B, 1.08, 1.12, 1.45, 0.46, 0.08, 1.2, D); nose(B, 1.9, 1.15, -2.17, P);
      S1(B, 0.8, 2.6, 1.0, 0.03, 1.2, 0.03, K, 4); S1(B, -0.55, 1.58, -1.2, 0.5, 0.03, 0.5, WHITE, 4);
      roofGun(md, 0, 2.14, 0.3, P); md.crewT = false; md.crew = [-0.5, 1.2, -0.1];
    } else if (type === 'mrap') {
      // tall and heavily armoured, with a V-shaped belly and a boxy gun turret on the roof
      wheels(B, 1.12, -1.6, 0.62, 0.46); wheels(B, 1.12, 1.5, 0.62, 0.46);
      B.push([0, 1.0, 0, 1.5, 0.5, 4.4, D2, 0], [0, 1.85, 0.45, 2.3, 1.4, 3.3, P, 0], [0, 1.6, -1.85, 2.1, 0.9, 1.3, P, 0], [0, 1.45, -2.52, 1.3, 0.62, 0.06, K, 0]);
      S2(B, 0.95, 1.1, 0, 0.5, 0.1, 4.2, D, 0, 0, 0, 0); S1(B, 0.55, 2.15, -1.24, 0.95, 0.56, 0.05, GLASS, 0, 0.2, 0.28); S1(B, -0.55, 2.15, -1.24, 0.95, 0.56, 0.05, GLASS, 0, 0.2, 0.28);
      S2(B, 1.16, 2.15, -0.5, 0.04, 0.4, 0.6, GLASS, 0, 0.2); S2(B, 1.16, 2.15, 0.6, 0.04, 0.36, 0.5, GLASS, 0, 0.2); S2(B, 0.8, 1.72, -2.52, 0.28, 0.24, 0.08, LAMP, 0, 1);
      B.push([0, 0.95, -2.6, 2.3, 0.3, 0.2, D2, 0], [0, 1.7, 2.12, 1.1, 1.1, 0.05, D, 0]); S2(B, 1.3, 2.0, -1.2, 0.08, 0.3, 0.16, K); S2(B, 1.12, 1.25, -1.6, 0.5, 0.08, 1.4, D); S2(B, 1.12, 1.25, 1.5, 0.5, 0.08, 1.4, D);
      S2(B, 0.7, 2.58, 1.6, 0.5, 0.1, 0.8, D2); S1(B, 0.9, 3.3, 1.8, 0.03, 1.5, 0.03, K, 4);
      md.tp = [0, 2.55, 0.2]; md.turret = [[0, 0.42, 0.2, 1.3, 0.8, 1.4, P, 0], [0, 0.42, -0.52, 1.3, 0.8, 0.06, D, 0], [0, 0.86, 0.2, 1.1, 0.06, 1.2, D2, 0]]; S1(md.turret, 0, 0.04, 0, 1.4, 0.1, 1.4, K, 4);
      md.bp = [0, 0.5, -0.5]; md.barrel = mgGun(P); md.mzK = 1.7; md.crew = [-0.55, 1.5, -0.6];
    } else if (type === 'recon') {
      // a low six-wheeled scout with a small turret and a fast-firing cannon
      for (const z of [-1.7, 0, 1.7]) wheels(B, 1.05, z, 0.54, 0.4);
      B.push([0, 1.15, 0.2, 2.0, 0.7, 4.4, P, 0], [0, 0.95, -2.2, 2.0, 0.4, 0.6, D, 0], [0, 1.1, 2.42, 1.8, 0.6, 0.05, D2, 0]);
      S1(B, 0, 1.28, -2.15, 2.0, 0.1, 1.3, P, 0, 0, -0.5); S2(B, 0.75, 1.15, -2.5, 0.2, 0.2, 0.12, LAMP, 2, 1); S2(B, 1.05, 1.22, 0, 0.46, 0.06, 4.6, D); B.push([-0.5, 1.52, -1.2, 0.6, 0.05, 0.6, D, 0]);
      md.tp = [0, 1.5, 0.3]; md.turret = []; S1(md.turret, 0, 0.28, 0, 1.5, 0.56, 1.6, P, 4); md.turret.push([0, 0.3, -0.7, 0.6, 0.4, 0.4, D, 0]); S1(md.turret, 0.35, 0.62, 0.2, 0.5, 0.12, 0.5, D, 4); S1(md.turret, -0.5, 1.1, 0.5, 0.03, 1.1, 0.03, K, 4);
      md.bp = [0, 0.3, -0.7]; md.barrel = []; S1(md.barrel, 0, 0, -1.0, 0.12, 0.12, 1.9, K, 2); S1(md.barrel, 0, 0, -0.4, 0.2, 0.2, 0.7, D, 2); md.mzK = 2.8;
    } else {
      // the trucks: a bonnet and cab in front, and a different back for each job
      const six = type !== 'atruck' && type !== 'ambo', eight = type === 'mlv';
      wheels(B, 1.1, -2.3, 0.56, 0.42);
      if (eight) { wheels(B, 1.1, -0.9, 0.56, 0.42); wheels(B, 1.1, 1.3, 0.56, 0.42); wheels(B, 1.1, 2.6, 0.56, 0.42); }
      else if (six) { wheels(B, 1.1, 1.1, 0.56, 0.42); wheels(B, 1.1, 2.4, 0.56, 0.42); } else wheels(B, 1.1, 1.8, 0.56, 0.42);
      const cab = type === 'ambo' ? P : P;
      B.push([0, 0.98, 0.2, 1.4, 0.3, 6.0, D2, 0], [0, 1.55, -2.55, 1.9, 0.8, 1.1, cab, 0], [0, 2.0, -1.45, 2.2, 1.7, 1.3, cab, 0]);
      S1(B, 0, 2.42, -2.12, 1.9, 0.62, 0.05, GLASS, 0, 0.2, 0.16); S2(B, 1.11, 2.42, -1.5, 0.04, 0.5, 0.7, GLASS, 0, 0.2); S2(B, 1.25, 2.3, -2.0, 0.06, 0.3, 0.16, K);
      S2(B, 1.1, 1.18, -2.3, 0.46, 0.08, 1.3, D); nose(B, 1.9, 1.55, -3.12, P); B.push([0, 0.8, 3.25, 2.2, 0.2, 0.14, GY, 0]); S2(B, 0.85, 1.1, 3.3, 0.2, 0.14, 0.05, [1, 0.25, 0.2], 0, 0.6);
      S2(B, 1.18, 0.95, 0.2, 0.3, 0.4, 0.9, K, 2);
      if (type === 'truck') {
        // open bed with a canvas cover over hoops
        B.push([0, 1.3, 1.25, 2.3, 0.3, 4.0, P, 0]); S2(B, 1.12, 1.75, 1.25, 0.06, 0.6, 4.0, P); B.push([0, 1.75, 3.24, 2.3, 0.6, 0.06, P, 0]);
        S1(B, 0, 2.05, 1.25, 2.3, 1.9, 3.9, CANVAS, 2); B.push([0, 1.9, 1.25, 2.26, 0.5, 3.9, CANVAS, 0]); for (const z of [-0.5, 1.25, 3.0]) S1(B, 0, 2.05, z, 2.36, 1.96, 0.08, dk(CANVAS, 0.8), 2);
      } else if (type === 'atruck') {
        B.push([0, 2.05, 1.3, 2.3, 1.7, 3.6, D, 0], [0, 2.95, 1.3, 2.1, 0.1, 3.4, D2, 0], [0, 1.95, 3.12, 1.2, 1.3, 0.05, D2, 0]); S2(B, 1.16, 2.3, 0.6, 0.04, 0.16, 0.5, K); S2(B, 1.16, 2.3, 2.0, 0.04, 0.16, 0.5, K);
        roofGun(md, 0, 3.0, 0.9, P);
      } else if (type === 'ambo') {
        // a white box with red crosses and a blue light
        B.push([0, 2.1, 1.3, 2.3, 1.8, 3.6, P, 0], [0, 2.0, 3.12, 1.6, 1.4, 0.05, D, 0]);
        for (const s of [-1, 1]) { B.push([s * 1.16, 2.2, 1.3, 0.03, 1.1, 1.1, WHITE, 0], [s * 1.18, 2.2, 1.3, 0.03, 0.8, 0.26, RED, 0.2], [s * 1.18, 2.2, 1.3, 0.03, 0.26, 0.8, RED, 0.2]); }
        B.push([0, 3.01, 1.3, 1.2, 0.03, 1.2, WHITE, 0], [0, 3.03, 1.3, 0.9, 0.03, 0.28, RED, 0.2], [0, 3.03, 1.3, 0.28, 0.03, 0.9, RED, 0.2], [0, 2.3, -2.13, 0.5, 0.03, 0.03, RED, 0]);
        S1(B, 0, 2.95, -1.45, 0.3, 0.24, 0.3, [0.3, 0.5, 1], 3, 1);
      } else if (type === 'cmd') {
        // a radio room on wheels: aerials and a radar dish
        B.push([0, 2.1, 1.5, 2.3, 1.8, 3.8, P, 0], [0, 2.0, 3.42, 1.2, 1.4, 0.05, D, 0]); S2(B, 1.16, 2.4, 1.0, 0.04, 0.3, 0.6, GLASS, 0, 0.2);
        S1(B, 0.8, 4.0, 0.2, 0.04, 2.0, 0.04, K, 4); S1(B, -0.8, 3.8, 0.2, 0.04, 1.6, 0.04, K, 4); S1(B, 0.8, 3.7, 3.0, 0.04, 1.4, 0.04, K, 4);
        S1(B, 0, 3.25, 1.8, 0.16, 0.5, 0.16, GY, 4); S1(B, 0, 3.8, 1.8, 1.5, 1.0, 0.3, WHITE, 3); S1(B, 0, 3.8, 1.62, 0.12, 0.12, 0.4, K, 2); B.push([0, 3.06, 2.8, 0.8, 0.12, 0.6, D2, 0], [0.4, 3.02, 0.6, 0.3, 0.06, 0.06, [0.4, 1, 0.6], 1]);
        roofGun(md, 0, 2.86, -1.45, P);
      } else if (type === 'mlv') {
        // a flat bed with a turning launcher: a box of four guided missiles
        B.push([0, 1.3, 1.1, 2.3, 0.3, 4.6, P, 0]);
        md.tp = [0, 1.5, 1.4]; md.turret = []; S1(md.turret, 0, 0.1, 0, 1.8, 0.2, 1.8, K, 4); S2(md.turret, 0.7, 0.55, 0.3, 0.2, 0.9, 0.6, D);
        md.bp = [0, 0.95, 0.3]; md.barrel = [[0, 0.1, -0.3, 1.9, 1.1, 3.6, P, 0], [0, 0.1, -0.3, 1.94, 0.1, 3.5, D2, 0], [0, 0.1, -0.3, 0.1, 1.14, 3.5, D2, 0]];
        for (const x of [-0.48, 0.48]) for (const y of [-0.18, 0.38]) { S1(md.barrel, x, y, -2.12, 0.5, 0.42, 0.06, K, 2); S1(md.barrel, x, y, -2.1, 0.3, 0.3, 0.4, WHITE, 3); }
        md.mzK = 2.6;
      } else if (type === 'rart') {
        // rocket artillery: a turning rack of twelve tubes
        B.push([0, 1.3, 1.25, 2.3, 0.3, 4.0, P, 0]);
        md.tp = [0, 1.5, 1.5]; md.turret = []; S1(md.turret, 0, 0.1, 0, 1.8, 0.2, 1.8, K, 4); S2(md.turret, 0.8, 0.5, 0.4, 0.16, 0.8, 0.5, D);
        md.bp = [0, 0.9, 0.4]; md.barrel = [[0, 0, 0.9, 1.7, 1.2, 0.2, D2, 0], [0, -0.62, -0.3, 1.7, 0.08, 3.0, D2, 0]];
        for (let ix = 0; ix < 4; ix++) for (let iy = 0; iy < 3; iy++) { const x = -0.63 + ix * 0.42, y = -0.38 + iy * 0.4; S1(md.barrel, x, y, -0.4, 0.38, 0.38, 3.2, D, 2); S1(md.barrel, x, y, -2.01, 0.28, 0.28, 0.04, K, 2); }
        md.mzK = 2.4;
      }
      if (!md.crew) md.crew = null;
    }
  }
  function model(type, P, accent) {
    const B = [], md = { body: B }, D = dk(P, 0.82), D2 = dk(P, 0.66);
    if (type === 'sub' || type === 'nsub') {
      // all round: a long tube with a ball at each end, a tower on top and fins at the back. The ninth number is the round shape (2 tube, 3 ball, 4 standing tube).
      const big = type === 'nsub', q = big ? 1.45 : 1, L = big ? 17 : 11, W = 2.6 * q, red = [0.62, 0.12, 0.1], dkP = dk(P, 0.8);
      B.push([0, 0.2, 0, W, W, L, P, 0, 2], [0, 0.2, -L / 2, W, W, 3.6 * q, P, 0, 3], [0, 0.2, L / 2, W * 0.92, W * 0.92, 5 * q, P, 0, 3]);
      B.push([0, -0.62 * q + 0.2, 0, W * 0.72, W * 0.5, L * 0.96, red, 0, 2], [0, 1.3 * q + 0.2, 0, 1.0 * q, 0.1, L * 0.8, dkP, 0]);
      B.push([0, 2.1 * q, -1.0 * q, 1.0 * q, 1.7 * q, 3.0 * q, dkP, 0, 4], [0, 3.0 * q, -1.0 * q, 1.06 * q, 0.1, 3.06 * q, K, 0, 4]);
      B.push([0.1, 3.6 * q, -1.2 * q, 0.14, 1.3 * q, 0.14, GY, 0, 4], [-0.2, 3.4 * q, -0.5 * q, 0.1, 0.9 * q, 0.1, GY, 0, 4], [0.1, 4.25 * q, -1.26 * q, 0.2, 0.16, 0.3, K, 0]);
      two(B, 0.95 * q, 2.3 * q, -1.0 * q, 1.1 * q, 0.1, 0.8 * q, dkP); two(B, 1.5 * q, 0.2, L / 2 + 0.6 * q, 1.7 * q, 0.12, 1.1 * q, dkP);
      B.push([0, 1.3 * q + 0.1, L / 2 + 0.7 * q, 0.12, 1.5 * q, 1.1 * q, dkP, 0], [0, -0.9 * q + 0.2, L / 2 + 0.7 * q, 0.12, 1.2 * q, 1.0 * q, dkP, 0]);
      B.push([0, 0.2, L / 2 + 2.45 * q, 0.5, 0.5, 0.5, GY, 0, 3], [0, 0.2, L / 2 + 2.5 * q, 0.2, 1.7 * q, 0.1, K, 0], [0, 0.2, L / 2 + 2.5 * q, 1.7 * q, 0.2, 0.1, K, 0]);
      B.push([0.5 * q, 0.55, -L / 2 - 1.2 * q, 0.42 * q, 0.42 * q, 0.5, K, 0, 2], [-0.5 * q, 0.55, -L / 2 - 1.2 * q, 0.42 * q, 0.42 * q, 0.5, K, 0, 2]);
      for (const z of [-0.26, -0.08, 0.1]) { B.push([W / 2 - 0.02, 0.6, L * z, 0.1, 0.34, 0.34, LAMP, 1, 3], [-W / 2 + 0.02, 0.6, L * z, 0.1, 0.34, 0.34, LAMP, 1, 3]); }
      B.push([0, 2.5 * q, -2.5 * q, 0.5 * q, 0.3 * q, 0.1, GLASS, 0.3]);
      if (big) {
        // the hatches of the giant missiles, in two rows behind the tower, and a yellow warning band
        for (let k = 0; k < 4; k++) { B.push([0.55, 1.3 * q + 0.24, 2.2 + k * 1.5, 0.9, 0.12, 0.9, [0.95, 0.55, 0.1], 0, 4], [-0.55, 1.3 * q + 0.24, 2.2 + k * 1.5, 0.9, 0.12, 0.9, [0.95, 0.55, 0.1], 0, 4]); }
        B.push([0, 0.2, -L * 0.3, W + 0.04, W + 0.04, 0.5, [0.95, 0.8, 0.15], 0, 2], [0, 2.2 * q, -1.0 * q + 0.02, 1.02 * q, 0.5, 3.02 * q, [0.95, 0.8, 0.15], 0, 4]);
      }
    } else if (type === 'boat') {
      const wood = [0.62, 0.45, 0.28];
      // a hull with a rounded, pointed bow
      B.push([0, 0.36, 0.6, 2.0, 0.72, 3.8, P, 0]); S1(B, 0, 0.36, -1.3, 2.0, 0.72, 4.4, P, 3); S1(B, 0, 0.62, -1.3, 2.06, 0.26, 4.5, WHITE, 3);
      B.push([0, 0.66, 0.6, 2.06, 0.12, 3.84, WHITE, 0], [0, 0.74, 0.5, 1.7, 0.05, 3.8, wood, 0], [0, 1.0, -0.5, 1.5, 0.5, 0.3, K, 0]);
      S1(B, 0, 1.48, -0.55, 1.56, 0.6, 0.05, GLASS, 0, 0.2, 0.4); S1(B, 0, 1.76, -0.44, 1.6, 0.06, 0.06, K, 5);
      two(B, 0.45, 1.0, 0.75, 0.6, 0.5, 0.18, K); S2(B, 0.98, 1.0, 0.7, 0.06, 0.06, 2.8, GY, 2); for (const z of [-0.6, 0.7, 2.0]) S2(B, 0.98, 0.88, z, 0.05, 0.26, 0.05, GY, 4);
      S2(B, 0.5, 0.82, -3.0, 0.16, 0.16, 0.1, LAMP, 2, 1);
      B.push([0, 0.95, 2.45, 0.7, 0.8, 0.5, K, 0], [0, 0.2, 2.75, 0.3, 0.7, 0.2, GY, 0]); S1(B, 0, 1.42, 2.45, 0.78, 0.5, 0.7, GY, 3); S1(B, 0, 0.05, 2.95, 0.4, 0.4, 0.14, K, 2);
      S1(B, 0.8, 1.5, 2.2, 0.04, 1.4, 0.04, GY, 4); B.push([0.8, 2.05, 2.4, 0.03, 0.26, 0.4, accent || [1, 0.3, 0.2], 0.2]);
      md.tp = [0, 0.78, -1.9]; md.turret = []; S1(md.turret, 0, 0.3, 0, 0.14, 0.6, 0.14, K, 4);
      md.bp = [0, 0.68, 0]; md.barrel = mgGun(P);
      md.crew = [0, 0.7, 0.45];
    } else if (type === 'buggy') {
      // big chunky tyres, an angular body, a windscreen and a roll bar
      wheels(B, 0.98, -1.15, 0.58, 0.46); wheels(B, 0.98, 1.15, 0.58, 0.46);
      B.push([0, 0.66, 0, 1.3, 0.2, 3.0, D2, 0], [0, 0.96, -1.1, 1.36, 0.36, 1.2, P, 0], [0, 0.88, -1.76, 0.9, 0.3, 0.06, K, 0]);
      S1(B, 0, 1.0, -1.7, 1.36, 0.46, 0.1, D, 0, 0, -0.35); S2(B, 0.5, 0.95, -1.78, 0.22, 0.22, 0.1, LAMP, 2, 1); S1(B, 0, 0.6, -1.88, 1.6, 0.13, 0.13, GY, 5);
      S2(B, 0.98, 1.28, -1.15, 0.52, 0.07, 1.2, P); S2(B, 0.98, 1.28, 1.15, 0.52, 0.07, 1.2, P);
      B.push([0, 0.95, 0.25, 1.4, 0.5, 1.5, P, 0], [0, 1.0, 1.35, 1.36, 0.42, 0.9, D, 0], [0, 1.0, 0.45, 0.7, 0.6, 0.16, K, 0], [0, 0.78, 0.15, 0.7, 0.12, 0.5, K, 0]);
      S1(B, 0, 1.47, -0.5, 1.3, 0.6, 0.05, GLASS, 0, 0.2, 0.35); S1(B, 0, 1.76, -0.4, 1.36, 0.07, 0.07, K, 5); S2(B, 0.66, 1.46, -0.5, 0.07, 0.64, 0.07, K, 0, 0, 0.35);
      S2(B, 0.64, 1.58, 0.6, 0.09, 0.85, 0.09, K, 4); S1(B, 0, 2.0, 0.6, 1.36, 0.09, 0.09, K, 5); S2(B, 0.64, 1.6, 1.12, 0.08, 0.08, 1.3, K, 2, 0, 0.72);
      S2(B, 0.3, 2.06, 0.58, 0.2, 0.2, 0.12, LAMP, 2, 1);
      S1(B, 0, 1.12, 1.86, 0.86, 0.86, 0.3, K, 2); S1(B, 0, 1.12, 2.02, 0.4, 0.4, 0.06, GY, 2); S1(B, 0, 1.12, -0.32, 0.34, 0.34, 0.05, K, 2);
      S1(B, 0.6, 2.2, 1.3, 0.03, 1.5, 0.03, GY, 4); B.push([0.6, 2.9, 1.43, 0.03, 0.2, 0.3, [1, 0.3, 0.2], 0.3]);
      md.crew = [0, 0.76, 0.14];
    } else if (type === 'atv') {
      wheels(B, 0.58, -0.68, 0.38, 0.3); wheels(B, 0.58, 0.68, 0.38, 0.3);
      B.push([0, 0.72, 0, 0.56, 0.34, 1.6, P, 0], [0, 0.94, 0.3, 0.44, 0.12, 0.7, K, 0], [0, 0.5, 0, 0.4, 0.16, 1.5, D2, 0]);
      S2(B, 0.58, 0.82, -0.68, 0.36, 0.06, 0.74, P); S2(B, 0.58, 0.82, 0.68, 0.36, 0.06, 0.74, P); S1(B, 0, 0.9, -0.5, 0.5, 0.3, 0.8, P, 3);
      S1(B, 0, 1.1, -0.46, 0.06, 0.4, 0.06, K, 4); S1(B, 0, 1.3, -0.46, 0.95, 0.06, 0.06, K, 5); S1(B, 0, 0.98, -0.95, 0.2, 0.2, 0.1, LAMP, 2, 1);
      B.push([0, 0.92, 0.95, 0.7, 0.04, 0.5, GY, 0], [0, 0.98, -0.95, 0.6, 0.04, 0.3, GY, 0]);
      md.crew = [0, 0.78, 0.2];
    } else if (type === 'jeep') {
      // the classic open army jeep: flat wings, round lamps, a slatted grille, a spare wheel and a gun on a post
      wheels(B, 0.95, -1.25, 0.47, 0.36); wheels(B, 0.95, 1.25, 0.47, 0.36);
      B.push([0, 0.98, 0.25, 1.8, 0.6, 3.0, P, 0], [0, 1.22, -1.25, 1.2, 0.42, 1.2, P, 0], [0, 1.08, -1.87, 1.1, 0.56, 0.05, D2, 0], [0, 0.62, -1.98, 1.9, 0.16, 0.14, GY, 0]);
      for (let i = -3; i <= 3; i++) B.push([i * 0.13, 1.08, -1.9, 0.04, 0.46, 0.03, K, 0]);
      S2(B, 0.42, 1.16, -1.9, 0.24, 0.24, 0.1, LAMP, 2, 1); S2(B, 0.92, 1.04, -1.3, 0.5, 0.07, 1.15, P); S2(B, 0.92, 1.04, 1.25, 0.5, 0.07, 1.1, P);
      S1(B, 0, 1.44, -1.25, 0.5, 0.02, 0.5, WHITE, 4); S1(B, 0, 1.75, -0.6, 1.7, 0.62, 0.05, GLASS, 0, 0.2, 0.14); S1(B, 0, 2.08, -0.56, 1.76, 0.07, 0.07, K, 5);
      two(B, 0.45, 1.45, 0.12, 0.6, 0.5, 0.18, K); two(B, 0.87, 1.42, 1.0, 0.07, 0.34, 1.5, P);
      B.push([0, 1.42, 1.76, 1.8, 0.34, 0.07, P, 0], [0.62, 1.2, 1.86, 0.3, 0.5, 0.16, D, 0]); S1(B, -0.2, 1.3, 1.88, 0.84, 0.84, 0.26, K, 2); S1(B, -0.2, 1.3, 2.02, 0.4, 0.4, 0.05, GY, 2);
      S1(B, -0.45, 1.62, -0.34, 0.34, 0.34, 0.05, K, 2);
      md.tp = [0, 1.25, 0.95]; md.turret = []; S1(md.turret, 0, 0.5, 0, 0.14, 1.0, 0.14, K, 4);
      md.bp = [0, 1.08, 0]; md.barrel = mgGun(P, true);
      md.crew = [-0.45, 1.25, -0.05];
    } else if (type === 'flak') {
      // a real anti-aircraft gun: a cross of four legs with jacks, a turning mount, and one very long barrel
      B.push([0, 0.24, 0, 0.34, 0.22, 4.6, P, 0], [0, 0.24, 0, 4.6, 0.22, 0.34, P, 0]);
      for (const q of [[0, 2.3], [0, -2.3], [2.3, 0], [-2.3, 0]]) { S1(B, q[0], 0.05, q[1], 0.7, 0.1, 0.7, K, 4); S1(B, q[0], 0.4, q[1], 0.1, 0.7, 0.1, GY, 4); S1(B, q[0], 0.76, q[1], 0.3, 0.05, 0.3, GY, 4); }
      S1(B, 0, 0.42, 0, 1.2, 0.5, 1.2, D, 4);
      md.tp = [0, 0.65, 0];
      md.turret = []; S1(md.turret, 0, 0.06, 0, 1.6, 0.12, 1.6, K, 4); S2(md.turret, 0.52, 0.62, -0.05, 0.14, 1.1, 1.1, P); S2(md.turret, 0.52, 1.1, -0.05, 0.16, 0.5, 0.5, D, 5);
      md.turret.push([0, 0.34, 1.05, 0.7, 0.5, 0.5, K, 0], [0, 0.84, 1.3, 0.7, 0.6, 0.1, K, 0], [0, 0.14, 0.5, 1.5, 0.06, 1.6, D2, 0]);
      S1(md.turret, 0.85, 0.75, 0.3, 0.06, 0.4, 0.4, GY, 5); S1(md.turret, 0.68, 0.75, 0.3, 0.3, 0.06, 0.06, K, 5); S1(md.turret, -0.78, 0.9, -0.3, 0.1, 0.5, 0.3, accent, 0);
      md.bp = [0, 0.95, -0.1];
      md.barrel = [[0, 0, 0.35, 0.56, 0.6, 1.3, D, 0], [0, 0.02, 1.1, 0.4, 0.44, 0.3, K, 0]];
      S1(md.barrel, 0, 0.02, -2.3, 0.22, 0.22, 4.4, D, 2); S1(md.barrel, 0, 0.02, -0.9, 0.32, 0.32, 1.2, D2, 2); S1(md.barrel, 0, 0.02, -4.55, 0.34, 0.34, 0.5, K, 2);
      S1(md.barrel, 0, 0.36, -0.6, 0.18, 0.18, 1.9, GY, 2); S1(md.barrel, 0, -0.32, -0.4, 0.18, 0.18, 1.5, GY, 2); S2(md.barrel, 0.36, 0, -0.1, 0.14, 0.14, 1.3, GY, 2);
      md.barrel.push([0, 0.38, 0.5, 0.2, 0.12, 0.08, [0.4, 1, 0.6], 1]);
      md.crew = [0, 0.3, 1.0]; md.crewT = true;
    } else if (type === 'tank') {
      tracks(B, 1.35, 5.2, 0.7, P);
      B.push([0, 0.98, 0.25, 2.0, 0.72, 4.5, P, 0], [0, 0.74, -2.35, 2.0, 0.5, 0.5, D, 0], [0, 1.1, 2.62, 2.0, 0.5, 0.3, D, 0], [0, 1.37, 1.7, 1.6, 0.05, 1.3, K, 0]);
      S1(B, 0, 1.08, -2.38, 2.0, 0.12, 1.25, P, 0, 0, -0.42); S2(B, 0.8, 1.18, -2.6, 0.2, 0.2, 0.12, LAMP, 2, 1); S2(B, 0.55, 1.2, 2.82, 0.22, 0.22, 0.3, K, 2);
      B.push([0.6, 1.38, -1.5, 0.5, 0.06, 0.5, D, 0]); S2(B, 1.0, 1.3, 2.2, 0.3, 0.3, 0.9, D2, 2);
      md.tp = [0, 1.4, -0.1];
      md.turret = []; S1(md.turret, 0, 0.42, 0.15, 2.3, 0.8, 3.0, P, 4); md.turret.push([0, 0.42, 1.55, 1.7, 0.62, 0.9, D, 0], [0, 0.42, -1.1, 1.0, 0.62, 0.7, D, 0]);
      S1(md.turret, 0.5, 0.9, 0.3, 0.74, 0.22, 0.74, D, 4); S1(md.turret, -0.5, 0.86, 0.5, 0.6, 0.1, 0.6, D, 4); S1(md.turret, 0.5, 1.12, -0.15, 0.08, 0.08, 1.0, K, 2);
      S1(md.turret, -0.85, 1.6, 1.0, 0.04, 1.8, 0.04, K, 4); S2(md.turret, 1.12, 0.5, -0.5, 0.2, 0.2, 0.4, K, 2); md.turret.push([0.9, 0.6, -0.9, 0.2, 0.3, 0.5, K, 0]);
      md.bp = [0, 0.42, -1.2]; md.barrel = []; S1(md.barrel, 0, 0, -0.15, 0.7, 0.6, 0.6, D, 3); S1(md.barrel, 0, 0, -2.0, 0.22, 0.22, 3.6, D, 2); S1(md.barrel, 0, 0, -2.3, 0.34, 0.34, 0.8, D, 2); S1(md.barrel, 0, 0, -3.8, 0.3, 0.3, 0.4, K, 2);
    } else if (type === 'apc') {
      // a tracked steel box with a sloped front: it carries soldiers
      tracks(B, 1.3, 5.0, 0.6, P);
      B.push([0, 1.3, 0.4, 2.5, 1.2, 4.2, P, 0], [0, 0.95, -2.1, 2.5, 0.5, 0.8, D, 0], [0, 1.3, 2.52, 1.5, 0.9, 0.05, D2, 0], [0.5, 1.3, 2.55, 0.1, 0.1, 0.05, K, 0]);
      S1(B, 0, 1.5, -2.05, 2.5, 0.12, 1.5, P, 0, 0, -0.62); S2(B, 0.9, 1.35, -2.42, 0.22, 0.22, 0.12, LAMP, 2, 1); B.push([0, 1.1, -2.52, 1.2, 0.1, 0.5, D2, 0]);
      S1(B, -0.6, 1.93, -0.9, 0.7, 0.08, 0.7, D, 4); B.push([0.3, 1.93, 1.2, 1.3, 0.05, 1.4, D, 0]); S1(B, -1.0, 2.6, 1.9, 0.04, 1.4, 0.04, K, 4); S2(B, 1.26, 1.5, 0.6, 0.04, 0.2, 0.5, K);
      roofGun(md, 0.45, 1.9, -0.5, P);
    } else if (type === 'ifv') {
      // tracked, with a turret: a fast-firing cannon and two guided missiles
      tracks(B, 1.3, 5.2, 0.62, P);
      B.push([0, 1.15, 0.4, 2.5, 0.9, 4.4, P, 0], [0, 0.9, -2.2, 2.5, 0.45, 0.8, D, 0], [0, 1.2, 2.62, 1.5, 0.7, 0.05, D2, 0]);
      S1(B, 0, 1.32, -2.2, 2.5, 0.12, 1.6, P, 0, 0, -0.5); S2(B, 0.95, 1.18, -2.6, 0.2, 0.2, 0.12, LAMP, 2, 1); S2(B, 1.27, 1.0, 0.2, 0.06, 0.5, 4.4, D); B.push([-0.6, 1.62, -1.3, 0.6, 0.05, 0.6, D, 0]);
      md.tp = [0, 1.6, 0.2];
      md.turret = []; S1(md.turret, 0, 0.32, 0, 1.8, 0.62, 2.0, P, 4); md.turret.push([0, 0.34, -0.9, 0.8, 0.5, 0.5, D, 0], [0.98, 0.45, 0, 0.3, 0.44, 1.1, D2, 0]);
      S1(md.turret, 0.98, 0.45, -0.58, 0.2, 0.2, 0.06, WHITE, 2); S1(md.turret, -0.4, 0.7, 0.3, 0.6, 0.16, 0.6, D, 4); S1(md.turret, 0.5, 0.78, 0.4, 0.3, 0.3, 0.3, K, 3); S1(md.turret, -0.7, 1.3, 0.8, 0.04, 1.3, 0.04, K, 4);
      md.bp = [0, 0.34, -0.9]; md.barrel = []; S1(md.barrel, 0, 0, -1.3, 0.14, 0.14, 2.4, K, 2); S1(md.barrel, 0, 0, -0.5, 0.24, 0.24, 0.9, D, 2); S1(md.barrel, 0, 0, -2.5, 0.2, 0.2, 0.3, K, 2);
      md.mzK = 3.6;
    } else if (type === 'spg') {
      // a howitzer on tracks: a big boxy turret at the back and a very long gun
      tracks(B, 1.35, 5.6, 0.66, P);
      B.push([0, 1.05, 0.2, 2.5, 0.8, 5.0, P, 0], [0, 0.85, -2.5, 2.5, 0.45, 0.7, D, 0]);
      S1(B, 0, 1.2, -2.45, 2.5, 0.12, 1.4, P, 0, 0, -0.45); S2(B, 0.95, 1.1, -2.85, 0.2, 0.2, 0.12, LAMP, 2, 1); B.push([-0.6, 1.47, -1.6, 0.6, 0.05, 0.6, D, 0], [0.6, 1.47, -1.5, 0.9, 0.04, 0.9, K, 0]);
      md.tp = [0, 1.45, 1.0];
      md.turret = [[0, 0.6, 0.2, 2.4, 1.2, 2.8, P, 0], [0, 0.6, 1.7, 2.0, 0.9, 0.5, D, 0], [0, 0.55, -1.3, 1.1, 0.8, 0.4, D, 0]];
      S1(md.turret, 0, 1.0, -1.1, 2.4, 0.1, 0.9, P, 0, 0, -0.5); S1(md.turret, 0.6, 1.28, 0.4, 0.7, 0.16, 0.7, D, 4); S1(md.turret, 0.6, 1.5, 0.0, 0.08, 0.08, 0.9, K, 2); S1(md.turret, -0.9, 1.9, 1.2, 0.04, 1.6, 0.04, K, 4);
      md.bp = [0, 0.55, -1.3]; md.barrel = []; S1(md.barrel, 0, 0, -0.1, 0.8, 0.7, 0.7, D, 3); S1(md.barrel, 0, 0, -2.7, 0.26, 0.26, 5.0, D, 2); S1(md.barrel, 0, 0, -1.6, 0.4, 0.4, 1.6, D2, 2); S1(md.barrel, 0, 0, -5.3, 0.44, 0.4, 0.7, K, 0); S1(md.barrel, 0, 0, -3.4, 0.36, 0.36, 0.5, D2, 2);
      md.mzK = 5.8;
    } else if (type === 'aav') {
      // anti-aircraft tank: a round turret with a radar dish and two long guns
      tracks(B, 1.3, 5.0, 0.62, P);
      B.push([0, 1.1, 0.2, 2.5, 0.85, 4.4, P, 0], [0, 0.88, -2.2, 2.5, 0.45, 0.8, D, 0]);
      S1(B, 0, 1.28, -2.15, 2.5, 0.12, 1.5, P, 0, 0, -0.5); S2(B, 0.95, 1.15, -2.55, 0.2, 0.2, 0.12, LAMP, 2, 1); B.push([0, 1.55, 1.7, 1.6, 0.05, 1.2, K, 0]);
      md.tp = [0, 1.55, 0];
      md.turret = []; S1(md.turret, 0, 0.45, 0, 2.2, 0.9, 2.4, P, 4); md.turret.push([0, 0.45, 1.1, 1.6, 0.7, 0.6, D, 0]); S2(md.turret, 1.12, 0.5, -0.1, 0.3, 0.6, 1.2, D);
      S1(md.turret, 0, 1.1, 0.8, 0.12, 0.5, 0.12, K, 4); S1(md.turret, 0, 1.55, 0.72, 1.3, 0.9, 0.24, GY, 3); S1(md.turret, 0, 1.55, 0.6, 0.16, 0.16, 0.3, K, 2); S1(md.turret, 0, 0.98, -0.4, 0.5, 0.2, 0.5, K, 3);
      md.bp = [0, 0.5, -0.4]; md.barrel = []; S2(md.barrel, 1.12, 0, -1.6, 0.14, 0.14, 2.8, K, 2); S2(md.barrel, 1.12, 0, -0.9, 0.24, 0.24, 0.9, GY, 2); S2(md.barrel, 1.12, 0, -3.0, 0.22, 0.22, 0.34, GY, 2);
      md.mzK = 3.4;
    } else if (type === 'bridge') {
      // bridge layer: a tank body carrying a folded steel bridge
      tracks(B, 1.4, 5.8, 0.7, P);
      B.push([0, 1.0, 0.2, 2.1, 0.75, 5.2, P, 0], [0, 0.8, -2.7, 2.1, 0.45, 0.6, D, 0], [-0.5, 1.5, -1.6, 0.8, 0.3, 0.9, D, 0]);
      S1(B, 0, 1.12, -2.6, 2.1, 0.12, 1.3, P, 0, 0, -0.45); S2(B, 0.8, 1.15, -2.95, 0.2, 0.2, 0.12, LAMP, 2, 1);
      const ST = [0.42, 0.44, 0.47];
      S2(B, 0.85, 2.0, 0.3, 0.9, 0.16, 8.4, ST); S2(B, 0.85, 2.42, 0.3, 0.9, 0.16, 7.6, GY); S2(B, 1.32, 2.2, 0.3, 0.08, 0.6, 8.4, D2); S2(B, 0.38, 2.2, 0.3, 0.08, 0.6, 7.6, D2);
      for (let z = -3.4; z <= 4.1; z += 1.5) B.push([0, 2.0, z, 0.8, 0.1, 0.16, ST, 0]);
      S2(B, 0.85, 1.65, -1.9, 0.16, 0.7, 0.16, K, 4); S2(B, 0.85, 1.65, 2.3, 0.16, 0.7, 0.16, K, 4); S1(B, 0, 1.9, -3.6, 1.9, 0.2, 0.2, K, 5); S2(B, 0.9, 1.5, -3.2, 0.14, 0.14, 1.4, GY, 2, 0, -0.5);
    } else if (type === 'amph') {
      // amphibious carrier: a boat-shaped hull on tracks; it swims across water
      tracks(B, 1.35, 5.4, 0.6, P);
      B.push([0, 1.35, 0.5, 2.7, 1.3, 4.6, P, 0], [0, 1.35, 2.82, 1.6, 1.0, 0.05, D2, 0]); S1(B, 0, 1.3, -1.8, 2.7, 1.3, 3.6, P, 3); S1(B, 0, 1.6, -2.3, 2.3, 0.08, 1.6, D, 0, 0, -0.3);
      S2(B, 0.95, 1.5, -2.95, 0.2, 0.2, 0.12, LAMP, 2, 1); S2(B, 0.8, 0.75, 2.85, 0.44, 0.44, 0.3, K, 2); S2(B, 1.36, 1.7, 0.6, 0.04, 0.22, 0.5, K);
      S1(B, -0.7, 2.03, -0.8, 0.7, 0.08, 0.7, D, 4); B.push([0.2, 2.03, 1.4, 1.5, 0.05, 1.5, D, 0]); S1(B, -1.1, 2.7, 2.2, 0.04, 1.4, 0.04, K, 4);
      roofGun(md, 0.55, 2.0, -0.4, P);
    } else if (truckKinds[type]) {
      truck(type, md, P, accent);
    } else if (type === 'heli') {
      // a long round cabin, two engines on top, wheels, a tail boom
      S1(B, 0, 1.45, -0.2, 1.85, 1.65, 2.8, P, 2); S1(B, 0, 1.42, -1.7, 1.83, 1.62, 2.9, P, 3); S1(B, 0, 1.5, 1.3, 1.8, 1.55, 3.2, P, 3);
      S1(B, 0, 1.62, -2.05, 1.5, 1.1, 1.9, GLASS, 3, 0.25); S2(B, 0.93, 1.72, -0.5, 0.04, 0.45, 1.1, GLASS, 0, 0.2); B.push([0, 0.7, -0.2, 1.3, 0.2, 2.6, D, 0]);
      S1(B, 0, 2.42, 0.2, 1.1, 0.6, 2.3, D, 2); S2(B, 0.3, 2.46, -0.98, 0.36, 0.36, 0.16, K, 2); S2(B, 0.32, 2.46, 1.38, 0.3, 0.3, 0.2, K, 2); S1(B, 0, 2.8, 0, 0.2, 0.44, 0.2, K, 4);
      S1(B, 0, 1.72, 3.2, 0.5, 0.5, 3.6, P, 2); S1(B, 0, 1.72, 2.1, 0.54, 0.54, 0.4, accent, 2); S1(B, 0, 2.35, 4.75, 0.12, 1.5, 0.8, P, 0, 0, 0.35); S1(B, 0, 1.72, 4.3, 1.8, 0.08, 0.5, D, 0);
      S2(B, 0.98, 0.32, 0.5, 0.22, 0.64, 0.64, K, 5); S2(B, 0.95, 0.7, 0.5, 0.08, 0.6, 0.08, GY, 4); S1(B, 0.95, 0.95, 0.4, 0.5, 0.36, 1.6, D, 3); S1(B, -0.95, 0.95, 0.4, 0.5, 0.36, 1.6, D, 3);
      S1(B, 0, 0.27, -1.9, 0.18, 0.54, 0.54, K, 5); S1(B, 0, 0.55, -1.9, 0.07, 0.4, 0.07, GY, 4);
      S2(B, 1.2, 1.1, -0.45, 0.7, 0.08, 0.6, D); S2(B, 1.45, 0.95, -0.5, 0.38, 0.38, 1.5, K, 2); S1(B, 0, 0.6, -2.25, 0.14, 0.14, 0.9, K, 2); S1(B, 0, 0.7, -1.95, 0.3, 0.3, 0.4, K, 3);
      md.rp = [0, 3.02, 0]; md.rotor = [[0, 0, 0, 9.6, 0.05, 0.4, K, 0], [0, 0, 0, 0.4, 0.05, 9.6, K, 0]]; S1(md.rotor, 0, 0, 0, 0.6, 0.24, 0.6, GY, 3);
      md.xp = [0.16, 2.5, 4.85]; md.tail = [[0, 0, 0, 0.05, 1.8, 0.2, K, 0], [0, 0, 0, 0.05, 0.2, 1.8, K, 0]]; S1(md.tail, 0, 0, 0, 0.1, 0.26, 0.26, GY, 5);
    } else {
      // a twin-tailed fighter jet: pointed nose, bubble canopy, air intakes at the sides, swept wings, two engines
      S1(B, 0, 1.3, 0.3, 1.1, 0.95, 5.4, P, 2); S1(B, 0, 1.28, -3.3, 1.0, 0.86, 4.6, P, 3); S1(B, 0, 1.26, -5.1, 0.36, 0.32, 1.1, D2, 3);
      S1(B, 0, 1.86, -1.9, 0.72, 0.74, 2.5, GLASS, 3, 0.3); S1(B, 0, 1.7, 0.3, 0.62, 0.5, 3.4, P, 3); B.push([0, 1.58, -1.9, 0.76, 0.1, 2.3, K, 0]);
      S2(B, 0.8, 1.2, -0.6, 0.52, 0.64, 2.4, D); S2(B, 0.8, 1.2, -1.82, 0.42, 0.52, 0.06, K); S2(B, 0.8, 1.2, 1.2, 0.5, 0.6, 1.6, D, 3);
      S2(B, 0.38, 1.3, 2.3, 0.7, 0.7, 2.0, D2, 2); S2(B, 0.38, 1.3, 3.28, 0.6, 0.6, 0.3, K, 2);
      S2(B, 2.35, 1.2, 0.75, 3.5, 0.1, 2.1, P, 0, 0, 0, -0.45); S2(B, 1.25, 1.2, 0.2, 1.3, 0.12, 2.8, P); S2(B, 2.6, 1.26, 0.95, 2.4, 0.02, 0.5, accent, 0, 0, 0, -0.45);
      S2(B, 1.55, 1.3, 3.15, 1.9, 0.08, 1.1, P, 0, 0, 0, -0.38); S2(B, 0.66, 2.2, 2.75, 0.1, 1.6, 1.3, P, 0, 0, 0.36); S2(B, 0.66, 2.98, 3.02, 0.12, 0.2, 0.9, accent, 0, 0, 0.36);
      S2(B, 2.2, 0.98, 0.5, 0.16, 0.16, 1.7, WHITE, 2); S2(B, 3.1, 1.0, 1.0, 0.14, 0.14, 1.4, WHITE, 2); S2(B, 2.2, 0.98, -0.42, 0.16, 0.16, 0.3, [0.8, 0.2, 0.15], 3);
      md.gear = []; S1(md.gear, 0, 0.38, -2.4, 0.1, 0.76, 0.1, GY, 4); S1(md.gear, 0, 0.18, -2.4, 0.16, 0.36, 0.36, K, 5);
      S2(md.gear, 0.8, 0.42, 0.8, 0.1, 0.8, 0.1, GY, 4); S2(md.gear, 0.8, 0.2, 0.8, 0.2, 0.4, 0.4, K, 5);
      md.flame = [0.38, -0.38];
    }
    // the cockpit view: the parts around your head are left out, and a dashboard and window frame are added
    const e = md.eye = EYES[type], pit = md.pit = [], GRN = [0.3, 1, 0.5], CYAN = [0.4, 0.85, 1], AMB = [1, 0.7, 0.25];
    if (type === 'heli') {
      // (a narrow console in the middle: you can see the ground past it on both sides)
      pit.push([0, 1.02, -2.2, 0.7, 0.36, 0.4, K, 0], [0, 0.95, -1.85, 0.04, 0.4, 0.04, GY, 0]);
      pit.push([-0.2, 1.1, -1.99, 0.12, 0.09, 0.02, GRN, 1], [0, 1.1, -1.99, 0.14, 0.09, 0.02, CYAN, 1], [0.2, 1.1, -1.99, 0.12, 0.09, 0.02, AMB, 1]);
      two(pit, 0.8, 1.9, -2.4, 0.08, 1.1, 0.08, K); pit.push([0, 2.45, -2.4, 1.7, 0.1, 0.1, K, 0], [0, 2.5, -1.2, 1.7, 0.06, 2.4, dk(P, 0.7), 0]);
      two(pit, 0.86, 1.2, -1.4, 0.05, 0.5, 2.0, dk(P, 0.8)); two(pit, 0.86, 1.9, -0.45, 0.05, 1.2, 0.1, K);
    } else if (type === 'jet') {
      pit.push([0, 1.88, -2.7, 0.62, 0.2, 0.16, K, 0], [0, 2.42, -2.6, 0.76, 0.04, 0.04, K, 0]);
      pit.push([-0.17, 1.9, -2.61, 0.12, 0.1, 0.02, GRN, 1], [0, 1.9, -2.61, 0.14, 0.1, 0.02, CYAN, 1], [0.17, 1.9, -2.61, 0.12, 0.1, 0.02, AMB, 1]);
      two(pit, 0.36, 2.12, -2.6, 0.04, 0.6, 0.04, K); two(pit, 0.37, 1.84, -1.6, 0.04, 0.12, 1.9, K);
    }
    md.pitBody = B.filter((b) => {
      const inside = Math.abs(e[0] - b[0]) < b[3] / 2 + 0.2 && Math.abs(e[1] - b[1]) < b[4] / 2 + 0.2 && Math.abs(e[2] - b[2]) < b[5] / 2 + 0.2;
      return !inside && !(b[6] === GLASS && Math.hypot(b[0] - e[0], b[1] - e[1], b[2] - e[2]) < 2.2);
    });
    return md;
  }

  // ---------- online ----------
  // In an online match each vehicle is worked out on one computer only: its driver's, or (with nobody in it) the computer
  // of the player who made the room. Everybody else is told where it is 20 times a second and draws it a moment behind.
  const NET_DELAY = 0.1, tnow = () => performance.now() / 1000, n2 = (x) => Math.round(x * 100) / 100, n3 = (x) => Math.round(x * 1000) / 1000;
  const mine = (v) => !TR.Net.live || (v.driver ? !v.driver.puppet : TR.Net.isHost);
  const state = (v) => [v.id, n2(v.x), n2(v.y), n2(v.z), n3(v.yaw), n3(v.pit), n3(v.roll), Math.round(v.hp), n3(v.aimYaw), n3(v.aimPit), n2(v.spd), (v.air ? 1 : 0) | (v.onGround ? 2 : 0)];
  // a vehicle worked out somewhere else: glide between the places we were sent
  function puppetMove(v, dt) {
    const b = v.nb, T = v.T, ox = v.x, oy = v.y, oz = v.z;
    if (b && b.length) {
      const t = tnow() - NET_DELAY;
      let i = b.length - 1;
      while (i > 0 && b[i - 1].t > t) i--;
      const q = b[i], p = b[i - 1];
      if (!p || t >= q.t) { v.x = q.x; v.y = q.y; v.z = q.z; v.yaw = q.yaw; v.pit = q.pit; v.roll = q.roll; }
      else {
        const k = clamp((t - p.t) / (q.t - p.t || 1), 0, 1);
        v.x = p.x + (q.x - p.x) * k; v.y = p.y + (q.y - p.y) * k; v.z = p.z + (q.z - p.z) * k;
        v.yaw = p.yaw + angDiff(q.yaw, p.yaw) * k; v.pit = p.pit + (q.pit - p.pit) * k; v.roll = p.roll + (q.roll - p.roll) * k;
      }
    }
    if (dt > 0) { v.vx = (v.x - ox) / dt; v.vy = (v.y - oy) / dt; v.vz = (v.z - oz) / dt; }
    v.dy = v.y;
    if (T.air && !T.jet) { v.rotorV += ((v.driver ? 26 : 0) - v.rotorV) * Math.min(1, (v.driver ? 2.2 : 0.7) * dt); v.rotor += v.rotorV * dt; }
  }

  function make(def, i) {
    const T = TYPES[def.type], id = World.def.id;
    const army = id === 'ridge' ? SNOW : id === 'dunes' ? TAN : OLIVE;
    const paint = def.type === 'buggy' || def.type === 'boat' || def.type === 'atv' ? BUGGY_COLS[i % BUGGY_COLS.length] : def.type === 'jet' ? [0.62, 0.66, 0.72] : def.type === 'sub' ? [0.3, 0.36, 0.4] : def.type === 'nsub' ? [0.13, 0.14, 0.17] : army;
    const v = { id: i, type: def.type, T, home: def, radius: T.r, height: T.h, model: model(def.type, paint, BUGGY_COLS[(i >> 1) % BUGGY_COLS.length]), in: {} };
    reset(v);
    return v;
  }
  function reset(v) {
    const d = v.home;
    if (v.driver) v.driver.veh = null;
    if (v.crew) { for (const c of v.crew) if (c && c.veh === v) c.veh = null; v.crew = [null, null, null, null]; }   // (a crewed submarine: everybody out)
    v.x = d.x; v.y = 0; v.dy = 0; v.z = d.z; v.yaw = d.yaw; v.pit = 0; v.roll = 0; v.vx = v.vy = v.vz = 0; v.spd = 0;
    v.hp = v.T.hp; v.alive = true; v.deadT = 0; v.wreckT = 0; v.driver = null; v.onGround = true; v.hitWall = false; v.air = false;
    v.cd = 0; v.cd2 = 0; v.cd3 = 0; v.lock = null; v.bombs = v.T.bombMax || 0; v.msl = v.T.mslMax || 0; v.aimYaw = d.yaw; v.aimPit = 0; v.aimP = null; v.flares = FLARE_MAX; v.rotor = 0; v.rotorV = 0; v.idleT = 0; v.sndT = 0; v.side = 1; v.airT = 0; v.lastAtt = null; v.dep = v.T.surf || 0; v.mines = v.T.mineMax || 0; if (v.T.sub) v.y = v.dy = v.dep;
    const q = v.in; q.thr = q.steer = q.strafe = q.up = 0; q.yaw = d.yaw; q.pitch = 0; q.fire = q.fire2 = q.bomb = q.mine = false;
    v.nb = null; v.raw = null; v.sig = ''; v.lastDrv = -1; v.paint = '';
  }

  // local point (x right, y up, z back) on a vehicle -> where it is in the world
  const out = [0, 0, 0];
  function world(v, lx, ly, lz) {
    const c = Math.cos(v.yaw), s = Math.sin(v.yaw), ca = Math.cos(v.pit), sa = Math.sin(v.pit);
    out[0] = v.x + lx * c + ly * sa * s + lz * ca * s; out[1] = v.y + ly * ca - lz * sa; out[2] = v.z - lx * s + ly * sa * c + lz * ca * c;
    return out;
  }

  // ---------- getting in and out ----------
  // quiet = we were told about it by another computer (so we do not tell everyone again)
  function enter(c, v, quiet) {
    const G = TR.G, N = TR.Net;
    if (N.live) {
      if (v.driver && v.driver !== c) v.driver.veh = null;
      if (c.veh && c.veh !== v) c.veh.driver = null;
      v.nb = null; v.raw = null; v.lastDrv = c.id;
      if (!quiet && N.isHost) N.ev(['ve', c.id, v.id]);
    }
    v.driver = c; c.veh = v; c.vx = c.vy = c.vz = 0; c.ads = false; c.emote = null; c.charge = 0; v.idleT = 0; c.chute = 0;
    v.paint = c.loadout && TR.VPAINTS[c.loadout.vp] ? c.loadout.vp : '';   // it wears its driver's paint
    if (c === G.player) { c.pitch = v.T.jet ? 0 : -0.16; if (!v.T.air || !v.air) c.yaw = v.yaw; A.play('ui'); G.vehHelpT = 9; }
    if (c.bot) { c.bot.veh = null; c.bot.revT = 0; c.bot.stuckV = 0; c.bot.jetMode = 'attack'; c.bot.vBurst = 0.6; }
  }
  function leave(c, v, thrown, quiet) {
    v.driver = null; c.veh = null;
    const r = v.radius + 0.85, rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw), bx = Math.sin(v.yaw), bz = Math.cos(v.yaw), py = v.y + 0.05;
    let px = v.x, pz = v.z;
    for (const o of [[-1, 0], [1, 0], [0, 1], [0, -1], [-0.7, 0.7], [0.7, 0.7]]) {
      const wx = v.x + (rx * o[0] + bx * o[1]) * r, wz = v.z + (rz * o[0] + bz * o[1]) * r;
      if (Math.abs(wx) < World.hx - 0.6 && Math.abs(wz) < World.hz - 0.6 && !World.overlap(wx, py, wz, 0.4, 1.9)) { px = wx; pz = wz; break; }
    }
    c.x = px; c.y = py; c.z = pz; c.vx = v.vx * 0.4; c.vz = v.vz * 0.4; c.vy = thrown ? 7 : 0; c.onGround = false;
    if (c.bot) { c.bot.vehCd = TR.G.time + 14; c.bot.repathT = 0; c.bot.veh = null; c.yaw = v.yaw; }
    const q = v.in; q.thr = q.steer = q.strafe = q.up = 0; q.fire = q.fire2 = q.bomb = q.mine = false; v.lock = null;
    const N = TR.Net;
    if (N.live) { v.nb = null; v.raw = null; if (!quiet && !c.puppet) N.ev(['vl', c.id, v.id, n2(v.x), n2(v.y), n2(v.z), n3(v.yaw), n3(v.pit), n2(v.vx), n2(v.vy), n2(v.vz), n2(v.spd), v.air ? 1 : 0]); }
  }

  // ---------- damage ----------
  // told = another computer reported this hit to us
  function hurt(v, amt, att, wid, told) {
    const G = TR.G, N = TR.Net;
    if (!v.alive || G.phase !== 'live' || (att && att === v.driver)) return;
    if (v.crew && att && (att.veh === v || (G.rule === 'subs' && att.team === v.team))) return;   // (your own crew and your own fleet cannot hurt it)
    if (N.live && !told) {
      if (att && att.puppet) return;   // someone else's shot: their game reports it
      if (!mine(v)) {
        // this vehicle is worked out on another computer: tell it about the hit
        if (att) { N.evTo(v.driver, ['vh', v.id, att.id, n2(amt), wid || '']); if (att === G.player) { G.onPlayerHit(false); G.onDamage(v, amt, false); } }
        return;
      }
    }
    if (att) { amt *= att.dmgMul || 1; v.lastAtt = att; }
    v.hp -= amt;
    const c = v.driver;
    if (c && c.bot && att) { c.bot.alert = att; c.bot.alertT = 2.5; }
    if (c === G.player) { if (att) G.onPlayerHurt(att); else { G.shake = Math.max(G.shake || 0, 0.4); A.play('hurt'); } }
    if (att === G.player) { G.onPlayerHit(false); if (!told) G.onDamage(v, amt, false); }   // (the damage number over the vehicle)
    if (v.hp <= 0 && (att || v.lastAtt) === G.player) { TR.More.bump('vehx'); if (wid === 'v_flak' && v.T.air) TR.More.bump('flak'); }
    if (v.hp <= 0) explode(v, att || v.lastAtt, wid);
  }
  // what everybody sees and hears when a vehicle blows up
  function wreck(v) {
    const G = TR.G, ear = G.player, dist = Math.hypot(v.x - ear.x, v.y - ear.y, v.z - ear.z);
    v.alive = false; v.hp = 0; v.deadT = 28; v.wreckT = 10;
    TR.Nades.blasts.push({ x: v.x, y: v.y + 1, z: v.z, life: 0.4, r: 7 });
    FX.burst(v.x, v.y + 1, v.z, [1, 0.7, 0.25], 34, 11, 0.28); FX.burst(v.x, v.y + 1, v.z, [0.3, 0.3, 0.32], 18, 6, 0.36);
    if (v.y < 1) FX.mark(v.x, 0.016, v.z, 4, 0.02, 4, [0.12, 0.11, 0.11], 25);
    A.play('boom', clamp(1.2 - dist / 70, 0, 1));
    if (ear.alive) G.shake = Math.max(G.shake || 0, clamp(1.2 - dist / 30, 0, 1));
  }
  function explode(v, att, wid) {
    const G = TR.G, N = TR.Net, c = v.driver;
    wreck(v);
    if (v.crew) { TR.Sub.sunk(v, att, wid); return; }   // a crewed submarine goes down with everybody in it
    if (c) {
      leave(c, v, true);
      const hit = () => Combat.damage(c, 85, att, false, wid || 'v_wreck');
      if (att && att !== c && TR.foe(att, c)) { if (N.live) N.force(hit); else hit(); }
      else c.hp = Math.max(1, c.hp - 60);
      c.lastHitT = G.time;
    }
    if (N.live) N.ev(['vx', v.id, att ? att.id : -1, n2(v.x), n2(v.y), n2(v.z)]);
  }

  // ---------- shooting ----------
  // The first vehicle a line meets before maxT (never "skip", the one doing the shooting). How far that was is left in Veh.hitT.
  function rayVeh(ox, oy, oz, dx, dy, dz, maxT, skip) {
    let best = null, bt = maxT;
    for (const v of Veh.list) {
      if (!v.alive || v === skip) continue;
      const r = v.radius, t = TR.rayBox(ox, oy, oz, dx, dy, dz, v.x - r, v.y, v.z - r, v.x + r, v.y + v.height, v.z + r);
      if (t < bt) { bt = t; best = v; }
    }
    Veh.hitT = bt;
    return best;
  }
  // Where the middle of the screen points: the first wall, rival or vehicle on that line.
  const aimOut = [0, 0, 0];
  function camAim(c, v) {
    const G = TR.G, cam = G.cam, cp = Math.cos(c.pitch), fx = -Math.sin(c.yaw) * cp, fy = Math.sin(c.pitch), fz = -Math.cos(c.yaw) * cp;
    // (the line starts just past your own vehicle, so it never aims at itself)
    const s0 = Math.hypot(v.x - cam.x, v.dy + v.T.camY - cam.y, v.z - cam.z) + v.radius + 1.5;
    const ox = cam.x + fx * s0, oy = Math.max(0.05, cam.y + fy * s0), oz = cam.z + fz * s0;
    let t = World.ray(ox, oy, oz, fx, fy, fz, 320);
    for (const e of G.chars) {
      if (!e.alive || e.veh || e === c) continue;
      const tb = TR.rayBox(ox, oy, oz, fx, fy, fz, e.x - 0.4, e.y, e.z - 0.4, e.x + 0.4, e.y + 1.9, e.z + 0.4);
      if (tb < t) t = tb;
    }
    if (rayVeh(ox, oy, oz, fx, fy, fz, t, v)) t = Veh.hitT;
    aimOut[0] = ox + fx * t; aimOut[1] = oy + fy * t; aimOut[2] = oz + fz * t;
    return aimOut;
  }
  // point the turret (and anything else that aims) at a place in the world
  function setAim(v, px, py, pz) {
    if (!v.aimP) v.aimP = [0, 0, 0];
    v.aimP[0] = px; v.aimP[1] = py; v.aimP[2] = pz;
    const dx = px - v.x, dy = py - (v.y + v.T.h), dz = pz - v.z;
    v.aimYaw = Math.atan2(-dx, -dz); v.aimPit = clamp(Math.atan2(dy, Math.hypot(dx, dz) || 1), -0.3, v.T.fixed ? 1.45 : 0.75);
  }
  // The rival a missile would follow: the one closest to the line (ox,oy,oz) -> (dx,dy,dz), in plain sight and not too far.
  function findLock(v, c, ox, oy, oz, dx, dy, dz) {
    let best = null, bs = 0.955;
    for (const e of TR.G.chars) {
      if (!e.alive || e === c || e.veh === v || !TR.foe(c, e)) continue;
      const ev = e.veh, ex = (ev ? ev.x : e.x) - ox, ey = (ev ? ev.y + ev.height / 2 : e.y + 1) - oy, ez = (ev ? ev.z : e.z) - oz, d = Math.hypot(ex, ey, ez);
      if (d < 8 || d > 280) continue;
      const dot = (ex * dx + ey * dy + ez * dz) / d;
      if (dot <= bs || !World.clear(ox, oy, oz, ox + ex, oy + ey, oz + ez)) continue;
      bs = dot; best = e;
    }
    return best;
  }
  // A bomb lets go under a flying vehicle: it keeps the speed the vehicle had and falls.
  function dropBomb(v, c) {
    const G = TR.G, T = v.T, g = GUNS.bomb;
    if (!T.bomb || v.cd3 > 0 || v.y < BOMB_MIN_Y || v.bombs < 1) return;
    v.cd3 = 1 / T.bomb; v.bombs -= 1;
    const p = world(v, 0, T.jet ? 0.75 : 0.15, 0.2);
    const n = { wid: g.wid, owner: c, veh: v, vid: v.id, dmg: g.dmg, radius: g.blast, life: 9, kind: 'bomb', x: p[0], y: p[1], z: p[2], vx: v.vx, vy: v.vy - 2, vz: v.vz };
    if (!TR.Net.live || TR.Net.nade(n)) TR.Nades.list.push(n);   // (online, the others are told about it)
    if (c === G.player) {
      A.play('magin', 0.7);
      if (G.time - (v.whT || -9) > 0.9) { v.whT = G.time; A.tone(1500, 520, 1.1, 'sine', 0.05); }   // the whistle of a falling bomb
    }
  }
  // Where a bomb let go right now would land: follows the same fall the bomb itself will take. Left in sight[]; false = nowhere.
  const sight = [0, 0, 0], spr = { x: 0, y: 0, ok: false };
  function bombSight(v) {
    const T = v.T, p = world(v, 0, T.jet ? 0.75 : 0.15, 0.2), h = 0.05;
    let x = p[0], y = p[1], z = p[2], vy = v.vy - 2;
    for (let i = 0; i < 180; i++) {
      vy -= BOMB_G * h;
      const nx = x + v.vx * h, ny = y + vy * h, nz = z + v.vz * h;
      const b = ny < 0.1 ? null : World.crash(nx, ny - 0.1, nz, 0.1, 0.2);
      if (ny < 0.1 || b || Math.abs(nx) > World.hx || Math.abs(nz) > World.hz) {
        sight[0] = clamp(nx, -World.hx, World.hx); sight[2] = clamp(nz, -World.hz, World.hz); sight[1] = b ? Math.min(b.maxy, y + 0.3) : 0;
        return true;
      }
      x = nx; y = ny; z = nz;
    }
    return false;
  }
  const mz = [0, 0, 0];
  function muzzle(v, kind, dx, dy, dz) {
    const md = v.model;
    if (md.mzK) { const a = v.aimYaw - v.yaw, ca = Math.cos(a), sa = Math.sin(a), bx = md.bp[0], bz = md.bp[2], p = world(v, md.tp[0] + bx * ca + bz * sa, md.tp[1] + md.bp[1], md.tp[2] - bx * sa + bz * ca), k = md.mzK; mz[0] = p[0] + dx * k; mz[1] = p[1] + dy * k; mz[2] = p[2] + dz * k; }
    else if (v.type === 'jeep') { const p = world(v, 0, 2.33, 0.95); mz[0] = p[0] + dx * 1.4; mz[1] = p[1] + dy * 1.4; mz[2] = p[2] + dz * 1.4; }
    else if (v.type === 'flak') { const p = world(v, 0, 1.6, 0), k = 4.7; mz[0] = p[0] + dx * k; mz[1] = p[1] + dy * k; mz[2] = p[2] + dz * k; }
    else if (v.type === 'tank') { const k = kind === 'cannon' ? 4.4 : 2.2, p = world(v, kind === 'cannon' ? 0 : 0.9, 1.85, -0.1); mz[0] = p[0] + dx * k; mz[1] = p[1] + dy * k; mz[2] = p[2] + dz * k; }
    else if (v.T.sub) { const p = kind === 'bigmsl' ? world(v, 0, v.T.h + 0.8, 3) : world(v, 0.7 * (v.side = -v.side), 0.55, -(v.type === 'nsub' ? 11.6 : 7.6)); mz[0] = p[0]; mz[1] = p[1]; mz[2] = p[2]; }
    else if (v.type === 'heli') { const p = kind === 'mg' ? world(v, 0, 0.56, -2.6) : world(v, 1.08 * (v.side = -v.side), 0.95, -1.4); mz[0] = p[0]; mz[1] = p[1]; mz[2] = p[2]; }
    else { const p = kind === 'mg' ? world(v, 0.5, 1.1, -4.4) : world(v, 2.2 * (v.side = -v.side), 0.9, -0.8); mz[0] = p[0]; mz[1] = p[1]; mz[2] = p[2]; }
    return mz;
  }
  function fire(v, c, slot) {
    const G = TR.G, T = v.T, kind = slot ? T.gun2 : T.gun;
    if (!kind || !v.aimP || (slot ? v.cd2 : v.cd) > 0) return;
    const g = GUNS[kind], P = v.aimP;
    if (g.homing) { if (v.msl < 1) return; v.msl -= 1; }   // (only so many missiles; they come back slowly)
    if (slot) v.cd2 = 1 / g.rate; else v.cd = 1 / g.rate;
    // aim from the middle of the vehicle first, then from the muzzle itself
    let dx = P[0] - v.x, dy = P[1] - (v.y + T.h), dz = P[2] - v.z, l = Math.hypot(dx, dy, dz) || 1;
    const o = muzzle(v, kind, dx / l, dy / l, dz / l), ox = o[0], oy = o[1], oz = o[2];
    dx = P[0] - ox; dy = P[1] - oy; dz = P[2] - oz; l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    const human = c === G.player && !TR.debug.auto;
    const lock = !g.homing ? null : human ? v.lock : findLock(v, c, ox, oy, oz, dx, dy, dz);
    if (T.jet || (T.air && g.blast)) {
      // fixed guns: they only fire the way the nose points (within a small cone)
      const cp = Math.cos(v.pit), nx = -Math.sin(v.yaw) * cp, ny = Math.sin(v.pit), nz = -Math.cos(v.yaw) * cp;
      if (dx * nx + dy * ny + dz * nz < (T.jet ? 0.95 : 0.8)) { dx = nx; dy = ny; dz = nz; }
    }
    const err = human ? (g.spread || 0) : (g.spread || 0) + c.bot.diff.aim * 1.4;
    dx += (Math.random() + Math.random() - 1) * err; dy += (Math.random() + Math.random() - 1) * err; dz += (Math.random() + Math.random() - 1) * err;
    l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    c.fireT = 0.06;
    const ear = G.player, vol = c === ear ? 0.9 : clamp(1 - Math.hypot(v.x - ear.x, v.z - ear.z) / 90, 0, 1) * 0.5;
    A.play(g.snd, vol);
    if (g.blast) {
      // a shell or a rocket: it flies, and explodes on whatever it meets
      const push = Math.max(0, v.vx * dx + v.vy * dy + v.vz * dz), sp = g.speed + push;
      const home = lock && lock.alive ? lock : null;
      const n = { wid: g.wid, owner: c, veh: v, vid: v.id, dmg: g.dmg, radius: g.blast, life: g.homing ? 5.5 : 4.5, kind: 'rocket', msl: g.homing ? 1 : 0, home, turn: human ? 2.3 : 0.8, x: ox, y: oy, z: oz, vx: dx * sp, vy: dy * sp, vz: dz * sp };
      if (kind === 'cannon') n.col = [1, 0.8, 0.4];
      if (T.sub) { n.sea = 1; n.msl = 1; n.life = 7; if (kind === 'bigmsl') { n.big = 2.2; n.vy += 14; } }   // (it may travel under water; the giant one leaps up out of its hatch first)
      if (home) n.hid = home.id;
      if (!TR.Net.live || TR.Net.nade(n)) TR.Nades.list.push(n);
      if (TR.Net.live) TR.Net.ev(['vf', v.id, slot, n2(ox), n2(oy), n2(oz)]);
      FX.burst(ox, oy, oz, [1, 0.8, 0.4], 5, 4, 0.14);
      return;
    }
    let t = World.ray(ox, oy, oz, dx, dy, dz, g.range), victim = null, head = false;
    for (const e of G.chars) {
      if (!e.alive || e.veh || e === c || !TR.foe(c, e)) continue;
      const bw = e.bw || 0.36, bh = e.bh || 1.42, hw = e.hw || 0.25, hh = e.hh || 1.9;   // (the boss is bigger, a hider's crate is smaller)
      const tb = TR.rayBox(ox, oy, oz, dx, dy, dz, e.x - bw, e.y, e.z - bw, e.x + bw, e.y + bh, e.z + bw);
      const th = TR.rayBox(ox, oy, oz, dx, dy, dz, e.x - hw, e.y + bh, e.z - hw, e.x + hw, e.y + hh, e.z + hw);
      if (tb < t) { t = tb; victim = e; head = false; }
      if (th < t) { t = th; victim = e; head = true; }
    }
    let hv = rayVeh(ox, oy, oz, dx, dy, dz, t, v);
    if (hv) { t = Veh.hitT; victim = null; }
    const prop = TR.Phys.ray(ox, oy, oz, dx, dy, dz, t);
    if (prop) { t = TR.Phys.hitT; victim = null; hv = null; const pw = g.dmg * 0.22; TR.Phys.hit(prop, dx * pw, dy * pw + pw * 0.12, dz * pw, g.dmg, c); }
    const hx = ox + dx * t, hy = oy + dy * t, hz = oz + dz * t;
    if (World.panes.length) World.shot(ox, oy, oz, dx, dy, dz, t, c);
    FX.tracer(ox, oy, oz, hx, hy, hz, [1, 0.9, 0.55]);
    if (TR.Net.live) TR.Net.ev(['vf', v.id, slot, n2(ox), n2(oy), n2(oz), n2(hx), n2(hy), n2(hz)]);
    if (victim) { Combat.damage(victim, g.dmg * (head ? 1.5 : 1), c, head, g.wid); FX.burst(hx, hy, hz, TR.TEAM_COL[victim.team], 3, 2.5, 0.09); }
    else if (hv) { hurt(hv, g.dmg * (g.air && hv.T.air ? g.air : 1), c, g.wid); FX.burst(hx, hy, hz, [1, 0.85, 0.4], 3, 4, 0.07); }
    if (g.air) FX.burst(hx, hy, hz, [0.3, 0.3, 0.33], 5, 3.5, 0.3);   // (a dark puff where each shell bursts)
    else if (t < g.range) FX.burst(hx, hy, hz, [0.95, 0.9, 0.7], 2, 2, 0.07);
  }

  // ---------- how they move ----------
  // ---- flares: a burning decoy that pulls homing missiles away from your aircraft ----
  const FLARE_MAX = 2, FLARE_FILL = 12, decoys = [];
  // the missiles that are chasing this character (or the vehicle they are in)
  function chasing(c) { const out = []; for (const n of TR.Nades.list) if (n.msl && n.home === c) out.push(n); return out; }
  function flare(v, c) {
    if (!v.T.air || v.flares < 1) { if (c === TR.G.player) A.play('empty'); return 0; }
    v.flares -= 1;
    const d = { x: v.x, y: v.y + 0.6, z: v.z, vx: v.vx * 0.35 + Math.cos(v.yaw) * 5, vy: -3, vz: v.vz * 0.35 - Math.sin(v.yaw) * 5, life: 3.2, alive: true, veh: null };
    decoys.push(d);
    let n = 0;
    for (const m of chasing(c)) { m.home = d; n++; }
    FX.burst(d.x, d.y, d.z, [1, 0.85, 0.4], 16, 7, 0.2);
    const ear = TR.G.player; A.play('tp', c === ear ? 0.7 : clamp(1 - Math.hypot(v.x - ear.x, v.z - ear.z) / 90, 0, 1) * 0.4);
    if (c === ear && n) { TR.Plus.count('flares', n); if (TR.G.ui) TR.G.ui.notice('MISSILE SHAKEN OFF', n > 1 ? n + ' missiles went for the flare' : 'It went for the flare'); }
    return n;
  }
  function decoyStep(dt) {
    for (let i = decoys.length - 1; i >= 0; i--) {
      const d = decoys[i];
      d.life -= dt; d.vy -= 6 * dt; d.x += d.vx * dt; d.y = Math.max(0.3, d.y + d.vy * dt); d.z += d.vz * dt; d.vx *= 1 - dt; d.vz *= 1 - dt;
      if (Math.random() < dt * 40) FX.puff(d.x, d.y, d.z, (Math.random() - 0.5) * 2, 1 + Math.random() * 2, (Math.random() - 0.5) * 2, 0.5, 0.3, [1, 0.8, 0.35], 1, 0.6);
      if (d.life <= 0) { d.alive = false; decoys.splice(i, 1); }
    }
  }
  // A boat: it only moves on water, and stops dead at a beach or a pier.
  function driveBoat(v, dt) {
    const T = v.T, q = v.in, t = TR.G.time;
    const target = q.thr > 0 ? T.max * q.thr : q.thr < 0 ? T.rev * q.thr : 0;
    v.spd += clamp(target - v.spd, -(q.thr === 0 ? 4 : T.acc) * dt, (q.thr === 0 ? 4 : T.acc) * dt);
    const grip = clamp(Math.abs(v.spd) / 4, 0.25, 1) * (v.spd < 0 ? -1 : 1);
    v.yaw += q.steer * T.turn * grip * dt;
    v.vx = -Math.sin(v.yaw) * v.spd; v.vz = -Math.cos(v.yaw) * v.spd;
    const px = v.x, pz = v.z;
    v.y = 0; v.vy = 0;
    World.move(v, dt);
    if (v.hitWall || World.floor(v.x, v.z) > -0.5) {
      if (World.floor(v.x, v.z) > -0.5) { v.x = px; v.z = pz; }
      if (Math.abs(v.spd) > 12 && v.driver === TR.G.player) A.play('land', 0.8);
      v.spd *= -0.15;
    }
    v.y = -0.14 + Math.sin(t * 2 + v.id) * 0.05; v.dy = v.y; v.onGround = true;
    v.pit += ((v.spd / T.max) * 0.1 + Math.sin(t * 1.7 + v.id * 2) * 0.02 - v.pit) * Math.min(1, 6 * dt);
    v.roll += (clamp(-q.steer * grip * Math.abs(v.spd) / T.max * 0.22, -0.22, 0.22) + Math.sin(t * 1.3 + v.id) * 0.02 - v.roll) * Math.min(1, 6 * dt);
    // spray behind it
    if (Math.abs(v.spd) > 6 && Math.random() < dt * Math.abs(v.spd) * 1.6) { const bx = Math.sin(v.yaw), bz = Math.cos(v.yaw), s = (Math.random() - 0.5) * 1.6; FX.puff(v.x + bx * 2.6 + bz * s, 0.1, v.z + bz * 2.6 - bx * s, bx * 2, 2 + Math.random() * 2, bz * 2, 0.6, 0.3, [0.92, 0.97, 1], 0, 1.2); }
  }
  // A submarine: a boat that can also go down. It cannot come closer to land than the sea bed lets it.
  function driveSub(v, dt) {
    const T = v.T, q = v.in, t = TR.G.time, deep = World.deep || 0;
    const target = q.thr > 0 ? T.max * q.thr : q.thr < 0 ? T.rev * q.thr : 0;
    v.spd += clamp(target - v.spd, -(q.thr === 0 ? 3 : T.acc) * dt, (q.thr === 0 ? 3 : T.acc) * dt);
    const grip = clamp(Math.abs(v.spd) / 4, 0.25, 1) * (v.spd < 0 ? -1 : 1);
    v.yaw += q.steer * T.turn * grip * dt;
    v.vx = -Math.sin(v.yaw) * v.spd; v.vz = -Math.cos(v.yaw) * v.spd;
    const px = v.x, pz = v.z, pd = v.dep, up = v.driver ? q.up : 1;   // (with nobody in it, it comes back up by itself)
    const keel = () => World.bed(v.x, v.z) > v.dep - 1.3;
    v.dep = clamp(v.dep + up * 4.5 * dt, Math.min(T.surf, -Math.min(T.diveMax, deep - T.h - 1.5)), T.surf);
    if (keel()) v.dep = Math.max(v.dep, pd);
    v.y = 0; v.vy = 0;
    World.move(v, dt);
    const ex = World.hx - T.r - 2, ez = World.hz - T.r - 2;   // (the sea ends at the edge of the map)
    if (Math.abs(v.x) > ex || Math.abs(v.z) > ez) { v.x = clamp(v.x, -ex, ex); v.z = clamp(v.z, -ez, ez); v.hitWall = true; }
    if (v.hitWall || keel()) {
      if (keel()) { v.x = px; v.z = pz; }
      if (Math.abs(v.spd) > 8 && v.driver === TR.G.player) A.play('land', 0.8);
      v.spd *= -0.15;
    }
    const top = v.dep > T.surf - 0.3;
    v.y = v.dep + (top ? Math.sin(t * 1.6 + v.id) * 0.05 : 0); v.dy = v.y; v.vy = (v.dep - pd) / Math.max(dt, 1e-4); v.onGround = true;
    v.pit += (clamp((v.dep - pd) / Math.max(dt, 1e-4) * 0.03, -0.16, 0.16) * (v.spd < 0 ? -1 : 1) - v.pit) * Math.min(1, 3 * dt);
    v.roll += (clamp(-q.steer * grip * Math.abs(v.spd) / T.max * 0.1, -0.1, 0.1) - v.roll) * Math.min(1, 4 * dt);
    // white water behind it while it is at the top
    if (top && Math.abs(v.spd) > 5 && Math.random() < dt * Math.abs(v.spd) * 1.4) { const bx = Math.sin(v.yaw), bz = Math.cos(v.yaw), s = (Math.random() - 0.5) * 2.4, d = T.r * 2.6; FX.puff(v.x + bx * d + bz * s, 0.1, v.z + bz * d - bx * s, bx * 2, 1.5 + Math.random() * 2, bz * 2, 0.7, 0.3, [0.92, 0.97, 1], 0, 1.2); }
  }
  // ---- sea mines: the map's own float in the open water and go off under anybody; one a submarine lays waits for its owner's rivals ----
  const MINE = { dmg: 260, blast: 9, wid: 'v_mine' };
  function dropMine(v, c) {
    if (!v.T.mine || v.cd3 > 0 || v.mines < 1) return;
    v.cd3 = 1.2; v.mines -= 1;
    const bx = Math.sin(v.yaw), bz = Math.cos(v.yaw), d = v.radius * 2.6 + 2, L = Veh.mines;
    L.push({ x: v.x + bx * d, y: Math.min(-0.55, v.y + 0.4), z: v.z + bz * d, owner: c, arm: 2, ph: Math.random() * 6 });
    const own = L.filter((m) => m.owner);
    if (own.length > 14) L.splice(L.indexOf(own[0]), 1);
    if (c === TR.G.player) A.play('magin', 0.7);
  }
  function mineBoom(m) {
    const G = TR.G, ear = G.player, dist = Math.hypot(m.x - ear.x, m.y - ear.y, m.z - ear.z);
    TR.Nades.blasts.push({ x: m.x, y: m.y + 0.6, z: m.z, life: 0.4, r: MINE.blast, big: true });
    FX.burst(m.x, 0.3, m.z, [0.92, 0.97, 1], 34, 13, 0.32); FX.burst(m.x, 0.4, m.z, [1, 0.7, 0.25], 20, 9, 0.24);
    FX.light(m.x, 1, m.z, 26, [2.2, 1.5, 0.7], 0.5);
    A.play('boom', clamp(1.2 - dist / 70, 0, 1));
    if (ear.alive) G.shake = Math.max(G.shake || 0, clamp(1.2 - dist / 30, 0, 1));
  }
  function mineStep(dt) {
    const G = TR.G, L = Veh.mines, N = TR.Net;
    if (!L.length || G.phase !== 'live') return;
    for (let i = L.length - 1; i >= 0; i--) {
      const m = L[i], o = m.owner;
      m.arm -= dt;
      if (m.arm > 0) continue;
      let hitV = null, hitC = null;
      for (const v of Veh.list) {
        if (!v.alive || v.T.air || (o ? !v.driver || v.driver === o || !TR.foe(o, v.driver) : !v.driver)) continue;
        if (Math.hypot(v.x - m.x, v.z - m.z) < v.radius + 1.2 && m.y > v.y - 1.2 && m.y < v.y + v.height + 1.2) { hitV = v; break; }
      }
      if (!hitV) for (const e of G.chars) {
        if (!e.alive || e.veh || e === o || (o && !TR.foe(o, e))) continue;
        if (Math.hypot(e.x - m.x, e.y + 0.9 - m.y, e.z - m.z) < 1.7) { hitC = e; break; }
      }
      if (!hitV && !hitC) continue;
      L.splice(i, 1);
      if (N.live && !N.isHost) { mineBoom(m); continue; }   // (online, the computer of whoever made the room works out the damage)
      if (o) {
        // somebody laid it: it is their explosion, and their knockout
        const n = { wid: MINE.wid, owner: o, veh: null, dmg: MINE.dmg, radius: MINE.blast, life: 0, kind: 'rocket', sea: 1, x: m.x, y: Math.max(m.y, -1) + 1.2, z: m.z, vx: 0, vy: 0, vz: 0 };
        if (!N.live || N.nade(n)) TR.Nades.list.push(n);
      } else {
        mineBoom(m);
        for (const v of Veh.list) { if (!v.alive) continue; const d = Math.max(0, Math.hypot(v.x - m.x, v.y + v.height / 2 - m.y, v.z - m.z) - v.radius); if (d < MINE.blast) hurt(v, MINE.dmg * 1.4 * (1 - d / MINE.blast * 0.7), null, MINE.wid); }
        for (const e of G.chars) { if (!e.alive || e.veh) continue; const d = Math.hypot(e.x - m.x, e.y + 0.9 - m.y, e.z - m.z); if (d < MINE.blast * 0.6) { e.hp = Math.max(1, e.hp - 90 * (1 - d / MINE.blast)); e.lastHitT = G.time; if (e === G.player) A.play('hurt'); } }
      }
    }
  }
  function driveGround(v, dt) {
    const T = v.T, q = v.in;
    if (T.sub) { driveSub(v, dt); return; }
    if (T.water) { driveBoat(v, dt); return; }
    if (World.water && !T.amph && World.floor(v.x, v.z) < -0.3) v.spd = clamp(v.spd, -3, 3);   // wheels bog down in the sea
    const target = q.thr > 0 ? T.max * q.thr : q.thr < 0 ? T.rev * q.thr : 0;
    const braking = q.thr !== 0 && target * v.spd < 0;
    const acc = q.thr === 0 ? 7 : braking ? T.acc * 2.2 : T.acc;
    v.spd += clamp(target - v.spd, -acc * dt, acc * dt);
    // a wheeled thing only turns while it rolls (and the other way when it backs up); a tank turns on the spot
    const grip = T.track ? 1 : clamp(Math.abs(v.spd) / 5, 0, 1) * (v.spd < 0 ? -1 : 1);
    v.yaw += q.steer * T.turn * grip * dt;
    v.vx = -Math.sin(v.yaw) * v.spd; v.vz = -Math.cos(v.yaw) * v.spd;
    const px = v.x, pz = v.z;
    World.move(v, dt);
    if (v.hitWall) {
      const moved = Math.hypot(v.x - px, v.z - pz) / Math.max(dt, 1e-4), lost = Math.abs(v.spd) - moved;
      if (lost > 10) { hurt(v, lost * 4, null); if (v.driver === TR.G.player) A.play('land', 1); }
      v.spd = Math.sign(v.spd) * Math.min(Math.abs(v.spd), moved + 2);
    }
    v.dy += (v.y - v.dy) * Math.min(1, 12 * dt);
    v.pit += (clamp((v.y - v.dy) * 0.7, -0.35, 0.35) * (v.spd < 0 ? -1 : 1) - v.pit) * Math.min(1, 10 * dt);
    v.roll += (clamp(-q.steer * grip * Math.abs(v.spd) / T.max * 0.12, -0.12, 0.12) - v.roll) * Math.min(1, 8 * dt);
  }
  // Moves something that flies; returns how hard it hit anything (0 = it did not).
  function airMove(v, dt) {
    const r = v.radius, h = v.height;
    let hit = 0;
    const nx = v.x + v.vx * dt;
    if (Math.abs(nx) > World.hx - r || World.crash(nx, v.y, v.z, r, h)) { hit = Math.abs(v.vx); v.vx = 0; } else v.x = nx;
    const nz = v.z + v.vz * dt;
    if (Math.abs(nz) > World.hz - r || World.crash(v.x, v.y, nz, r, h)) { hit = Math.max(hit, Math.abs(v.vz)); v.vz = 0; } else v.z = nz;
    let ny = Math.min(CEILING, v.y + v.vy * dt);
    v.onGround = false;
    if (ny <= 0) { ny = 0; hit = Math.max(hit, -v.vy); v.vy = 0; v.onGround = true; }
    else {
      const b = World.crash(v.x, ny, v.z, r, h);
      if (b) { hit = Math.max(hit, Math.abs(v.vy)); if (v.vy <= 0) { ny = b.maxy + 0.002; v.onGround = true; } else ny = v.y; v.vy = 0; }
    }
    v.y = ny;
    return hit;
  }
  function flyHeli(v, dt) {
    const q = v.in, T = v.T, on = !!v.driver;
    v.rotorV += ((on ? 26 : 0) - v.rotorV) * Math.min(1, (on ? 2.2 : 0.7) * dt); v.rotor += v.rotorV * dt;
    let hit;
    if (!on) {
      // nobody at the controls: it sinks to the ground
      v.vx *= 1 - Math.min(1, 1.2 * dt); v.vz *= 1 - Math.min(1, 1.2 * dt); v.vy = Math.max(-11, v.vy - 12 * dt);
      hit = airMove(v, dt);
    } else {
      v.yaw += clamp(angDiff(q.yaw, v.yaw) * 4, -2.4, 2.4) * dt;
      const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw), rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
      const lift = clamp(v.rotorV / 20, 0, 1);   // (the rotor has to spin up first)
      const wx = (fx * q.thr + rx * q.strafe * 0.75) * T.max * lift, wz = (fz * q.thr + rz * q.strafe * 0.75) * T.max * lift, k = Math.min(1, 1.5 * dt);
      const air = v.onGround ? 0 : 1;
      v.vx += (wx * air - v.vx) * k; v.vz += (wz * air - v.vz) * k; v.vy += (q.up * 9.5 * lift - v.vy) * Math.min(1, 3 * dt);
      if (v.onGround && q.up <= 0) v.vy = Math.min(v.vy, 0);
      hit = airMove(v, dt);
    }
    if (hit > 9) hurt(v, (hit - 7) * 16, null);
    const fs = -(v.vx * Math.sin(v.yaw) + v.vz * Math.cos(v.yaw)), ss = v.vx * Math.cos(v.yaw) - v.vz * Math.sin(v.yaw);
    v.pit += (clamp(-fs / T.max * 0.3, -0.3, 0.3) - v.pit) * Math.min(1, 4 * dt);
    v.roll += (clamp(-ss / T.max * 0.3, -0.3, 0.3) - v.roll) * Math.min(1, 4 * dt);
    v.dy = v.y; v.air = !v.onGround; v.spd = Math.hypot(v.vx, v.vz);
  }
  function flyJet(v, dt) {
    const q = v.in, T = v.T, on = !!v.driver;
    if (!v.air) {
      // on its wheels: it rolls like a car, and lifts off by itself when you keep speeding up
      const target = !on ? 0 : q.thr > 0 ? T.max : q.thr < 0 ? -4 : 0;
      v.spd += clamp(target - v.spd, -(on && q.thr >= 0 ? 6 : 16) * dt, 17 * dt);
      const grip = clamp(Math.abs(v.spd) / 8, 0, 1) * (v.spd < 0 ? -1 : 1);
      if (on) v.yaw += (clamp(angDiff(q.yaw, v.yaw) * 2, -1, 1) * 0.8 + q.steer * 0.7) * grip * dt;
      v.vx = -Math.sin(v.yaw) * v.spd; v.vz = -Math.cos(v.yaw) * v.spd;
      const px = v.x, pz = v.z;
      World.move(v, dt);
      if (v.hitWall) {
        const moved = Math.hypot(v.x - px, v.z - pz) / Math.max(dt, 1e-4), lost = Math.abs(v.spd) - moved;
        if (lost > 8) hurt(v, lost * 9, null);
        v.spd = Math.sign(v.spd) * Math.min(Math.abs(v.spd), moved + 1);
      }
      v.pit += (0 - v.pit) * Math.min(1, 6 * dt); v.roll += (0 - v.roll) * Math.min(1, 6 * dt); v.dy = v.y;
      if (on && q.thr > 0 && v.spd > TAKEOFF && v.onGround) { v.air = true; v.airT = 0; v.pit = 0.06; v.y += 0.1; }
      return;
    }
    v.airT += dt;
    // in the air it always flies forward and turns towards where you look
    const yr = clamp(angDiff(q.yaw, v.yaw) * 2.4, -1.3, 1.3) + q.steer * 0.5;
    let wantP = on ? clamp(q.pitch + 0.06, -1.15, 1.15) : -0.6;
    if (v.airT < 1.4) wantP = Math.max(wantP, 0.16);   // (just off the runway: keep climbing for a moment)
    if (v.y > CEILING - 12) wantP = Math.min(wantP, (CEILING - v.y) * 0.05);
    v.yaw += yr * dt; v.pit += clamp((wantP - v.pit) * 3, -1.1, 1.1) * dt;
    v.roll += (clamp(yr * 0.75, -1.1, 1.1) - v.roll) * Math.min(1, 5 * dt);
    const target = !on ? 24 : q.thr > 0 ? T.max : q.thr < 0 ? JET_SLOW : JET_CRUISE;
    v.spd += clamp(target - v.spd, -9 * dt, 13 * dt);
    const cp = Math.cos(v.pit);
    v.vx = -Math.sin(v.yaw) * cp * v.spd; v.vy = Math.sin(v.pit) * v.spd; v.vz = -Math.cos(v.yaw) * cp * v.spd;
    let nx = v.x + v.vx * dt, ny = v.y + v.vy * dt, nz = v.z + v.vz * dt;
    // the edge of the map turns it back towards the middle
    if (Math.abs(nx) > World.hx - 5 || Math.abs(nz) > World.hz - 5) {
      nx = clamp(nx, -World.hx + 5, World.hx - 5); nz = clamp(nz, -World.hz + 5, World.hz - 5);
      v.yaw += clamp(angDiff(Math.atan2(nx, nz), v.yaw) * 3, -2.2, 2.2) * dt;
    }
    if (ny <= 0.02) {
      if (v.pit > -0.42 && Math.abs(v.roll) < 0.9) { v.air = false; v.y = 0; v.x = nx; v.z = nz; v.vy = 0; v.pit = 0; v.onGround = true; if (v.driver === TR.G.player) A.play('land', 1); }   // a landing
      else { v.y = 0; hurt(v, 9999, null); }
      return;
    }
    if (World.crash(nx, ny, nz, 1.3, 1.6)) { hurt(v, 9999, null); return; }   // flew into something
    v.x = nx; v.y = Math.min(CEILING, ny); v.z = nz; v.dy = v.y; v.onGround = false;
  }

  // ---------- bots at the wheel ----------
  function botDrive(c, v, dt) {
    const G = TR.G, b = c.bot, q = v.in, T = v.T;
    b.vScan = (b.vScan || 0) - dt;
    if (b.vScan <= 0) {
      b.vScan = 0.35 + Math.random() * 0.15;
      let best = null, bd = 1e9;
      for (const e of G.chars) { if (!e.alive || !TR.foe(c, e)) continue; const d = Math.hypot(e.x - v.x, e.z - v.z); if (d < bd) { bd = d; best = e; } }
      b.vt = best;
      b.vSee = !!best && World.clear(v.x, v.y + T.h, v.z, best.x, best.y + 1.1, best.z) && !TR.Nades.smoked(v.x, v.y + T.h, v.z, best.x, best.y + 1.1, best.z);
    }
    const t = b.vt && b.vt.alive ? b.vt : null;
    q.fire = q.fire2 = q.bomb = q.mine = false; q.strafe = 0; q.up = 0;
    if (T.sub) {
      // a bot captain goes under for a while, comes back up, and leaves a mine behind when a rival is near
      b.subT = (b.subT === undefined ? 4 + (v.id % 5) * 2 : b.subT) - dt;
      if (b.subT < -9) b.subT = 7 + Math.random() * 6;
      q.up = b.subT > 0 ? 1 : -1;
      if (b.vt && b.vt.alive && Math.hypot(b.vt.x - v.x, b.vt.z - v.z) < 70 && Math.random() < dt * 0.05) q.mine = true;
    }
    // badly damaged: get out while you can
    if (!T.air && !v.crew && v.hp < T.hp * 0.2) { leave(c, v); return; }
    const tx = t ? t.x : 0, tz = t ? t.z : 0, dx = tx - v.x, dz = tz - v.z, dist = Math.hypot(dx, dz), want = Math.atan2(-dx, -dz);
    if (t) setAim(v, t.x, t.y + 1.0, t.z);
    // bombs: let go when the place a bomb would land is right on a rival on the ground
    const onGround = t && !(t.veh && t.veh.T.air && t.veh.y > 3);
    if (T.bomb && onGround && v.y > t.y + 6) {
      const tf = (v.vy - 2 + Math.sqrt((v.vy - 2) * (v.vy - 2) + 2 * BOMB_G * (v.y - t.y))) / BOMB_G;
      if (Math.hypot(v.x + v.vx * tf - t.x, v.z + v.vz * tf - t.z) < (T.jet ? 12 : 8)) q.bomb = true;
    }
    if (T.jet) {
      q.thr = 1; q.steer = 0;
      if (!v.air) { q.yaw = v.yaw; q.pitch = 0.2; }
      else {
        b.jetT = (b.jetT || 0) - dt;
        const pitchTo = Math.atan2((t ? t.y + 1 : 50) - v.y, Math.max(1, dist));
        if (b.jetMode === 'away') {
          // fly on past, then come round again
          q.yaw = b.jetYaw; q.pitch = clamp((66 - v.y) * 0.02, -0.25, 0.45);
          if (b.jetT <= 0) { b.jetMode = 'attack'; b.jetBomb = Math.random() < 0.5; b.jetT = 12; }   // (every other pass or so is a bombing run)
        } else if (b.jetBomb && onGround && b.jetT > 0) {
          // a bombing run: level and low, straight over the rival
          q.yaw = want; q.pitch = clamp((t.y + 40 - v.y) * 0.03, -0.3, 0.3);
          if (dist < 14) { b.jetMode = 'away'; b.jetT = 4 + Math.random() * 2; b.jetYaw = v.yaw; }
        } else {
          q.yaw = want; q.pitch = !t || dist > 260 ? clamp((60 - v.y) * 0.02, -0.25, 0.4) : pitchTo - 0.06;
          const lined = t && Math.abs(angDiff(want, v.yaw)) < 0.12 && Math.abs(pitchTo - v.pit) < 0.14;
          if (lined && dist < 230 && dist > 50) { q.fire = true; if (dist < 170 && b.diff.nade > 0) q.fire2 = true; }
          if (dist < 75 || v.y < 26) { b.jetMode = 'away'; b.jetT = 4 + Math.random() * 2; b.jetYaw = v.yaw + (Math.random() - 0.5); }
        }
        if (v.y < 24) q.pitch = Math.max(q.pitch, 0.4);   // never into the ground
      }
      return;
    }
    if (T.air) {
      // helicopter: climb, close in, then circle and shoot
      const alt = 25 + (v.id % 3) * 4;
      q.yaw = want; q.up = clamp((alt - v.y) * 0.4, -1, 1);
      // every so often it stops circling and flies right over its rival to drop bombs
      b.runT = (b.runT === undefined ? -4 - (v.id % 4) * 2 : b.runT) - dt;
      if (b.runT < -(7 + (v.id % 4) * 2)) b.runT = 10;
      if (v.y < 12) { q.thr = 0; q.strafe = 0; }
      else if (b.runT > 0 && onGround) { q.thr = dist > 3 ? 1 : 0; }
      else if (dist > 55) { q.thr = 1; }
      else if (dist < 26) { q.thr = -0.6; q.strafe = b.strafe; }
      else { q.thr = 0.15; q.strafe = b.strafe * 0.8; }
    } else if (b.revT > 0) {
      b.revT -= dt; q.thr = -1; q.steer = b.revS;   // stuck: back up and turn
    } else {
      let goal = want;
      const feel = (a) => T.sub ? (World.bed(v.x - Math.sin(a) * 12, v.z - Math.cos(a) * 12) > v.dep - 2 ? 3 : 99) : World.ray(v.x, v.y + 0.75, v.z, -Math.sin(a), 0, -Math.cos(a), 11);
      const ahead = feel(v.yaw);
      if (ahead < 9.5) { const l = feel(v.yaw + 0.7), r = feel(v.yaw - 0.7); goal = v.yaw + (l > r ? 1 : -1) * (ahead < 4.5 ? 1.4 : 0.8); }
      const d = angDiff(goal, v.yaw);
      const hold = !!T.gun && !T.sub && !!t && b.vSee && dist < 34;   // it has a gun: stop and shoot
      q.steer = hold && v.T.track ? 0 : clamp(d * 2.5, -1, 1);
      q.thr = hold ? 0 : Math.abs(d) > 1.2 ? 0.5 : 1;
      if (q.thr > 0 && Math.abs(v.spd) < 1.2) { b.stuckV = (b.stuckV || 0) + dt; if (b.stuckV > 1.1) { b.revT = T.sub ? 4 : 1.3; b.revS = Math.random() < 0.5 ? 1 : -1; b.stuckV = 0; } } else b.stuckV = 0;
    }
    if (t && b.vSee && T.gun && Math.hypot(dist, t.y - v.y) < (T.gun === 'cannon' ? 95 : 80)) {
      b.vReact = (b.vReact || 0) + dt;
      b.vBurst -= dt;
      if (b.vBurst < -b.diff.pause * 0.5) b.vBurst = 0.7 + Math.random() * 0.6;
      if (b.vReact > b.diff.react && b.vBurst > 0) { q.fire = true; if (T.gun2 && b.diff.nade > 0 && dist > 12) q.fire2 = true; }
    } else b.vReact = 0;
  }

  // ---------- drawing ----------
  const base = M.create(), m1 = M.create(), m2 = M.create(), g1 = M.create(), g2 = M.create(), zr = M.create();
  // ---- vehicle paint: bought with money, and it shows on whatever you drive or fly ----
  const FIXED = [K, GY, LAMP, GLASS, WHITE, SKIN], PCAMO = [[0.36, 0.45, 0.24], [0.2, 0.27, 0.15], [0.55, 0.48, 0.32], [0.15, 0.18, 0.11]];
  const hue = (h) => { const f = (n) => { const k = (n + h * 6) % 6; return 1 - Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; };
  const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  TR.VPAINTS = {
    '': { name: 'Standard', css: 'linear-gradient(135deg,#5c6e42,#b39a66)' },
    camo: { name: 'Camo', price: 8000, css: 'linear-gradient(135deg,#5c733d 25%,#33451f 25% 50%,#8c7a52 50% 75%,#262e1c 75%)', f: (p, i) => PCAMO[(i * 7 + (p[2] > 0 ? 1 : 0) + (p[0] > 0 ? 2 : 0)) % 4] },
    candy: { name: 'Candy', price: 9000, css: 'repeating-linear-gradient(135deg,#ff6fb5 0 8px,#fff 8px 16px)', f: (p) => (Math.floor(p[2] * 1.4 + 20) % 2 ? [1, 0.42, 0.7] : [0.97, 0.97, 0.97]) },
    ice: { name: 'Ice', price: 10000, css: 'linear-gradient(135deg,#e8fbff,#7fd4ff)', e: 0.18, f: (p) => mixc([0.92, 0.98, 1], [0.45, 0.8, 1], clamp((p[1] - 0.4) / 2, 0, 1)) },
    midnight: { name: 'Midnight', price: 10000, css: 'linear-gradient(135deg,#14142e,#7a3cff)', f: (p, i) => (i % 4 === 1 ? [0.5, 0.25, 1] : [0.09, 0.09, 0.2]) },
    flames: { name: 'Flames', price: 12000, css: 'linear-gradient(90deg,#ffe14d,#ff7a1a,#c4161c,#2a0a0a)', e: 0.22, f: (p) => { const t = clamp((p[2] + 2.6) / 5.2, 0, 1); return t < 0.33 ? mixc([1, 0.9, 0.3], [1, 0.5, 0.1], t * 3) : t < 0.66 ? mixc([1, 0.5, 0.1], [0.78, 0.09, 0.1], (t - 0.33) * 3) : mixc([0.78, 0.09, 0.1], [0.16, 0.04, 0.04], (t - 0.66) * 3); } },
    chrome: { name: 'Chrome', price: 14000, css: 'linear-gradient(135deg,#f4f6fa,#8e97a8,#f4f6fa)', e: 0.12, f: (p, i) => (i % 2 ? [0.9, 0.92, 0.95] : [0.72, 0.75, 0.8]) },
    gold: { name: 'Gold', price: 15000, css: 'linear-gradient(135deg,#fff1a8,#ffc21a,#b97a00)', e: 0.2, f: (p, i) => (i % 3 === 1 ? [0.85, 0.6, 0.12] : [1, 0.8, 0.22]) },
    // (these three come from the battle pass)
    neon: { name: 'Neon', pass: 10, css: 'linear-gradient(135deg,#0c0c14 40%,#19ffa0 40% 60%,#0c0c14 60%)', e: 0.3, f: (p, i) => (i % 3 === 0 ? [0.1, 1, 0.62] : [0.07, 0.07, 0.11]) },
    lava: { name: 'Lava', pass: 20, css: 'linear-gradient(135deg,#1a0b08,#ff5a1a,#ffd23f,#1a0b08)', e: 0.3, f: (p, i) => { const k = 0.5 + 0.5 * Math.sin(p[2] * 2.3 + p[0] * 1.7 + i + TR.G.time * 1.5); return k > 0.62 ? mixc([1, 0.35, 0.05], [1, 0.85, 0.3], (k - 0.62) / 0.38) : [0.13, 0.07, 0.06]; } },
    galaxy: { name: 'Galaxy', pass: 30, css: 'linear-gradient(135deg,#0b0b2a,#5a2bd6,#ff5fd2,#19d3ff)', e: 0.3, f: (p, i) => (i % 5 === 2 ? [1, 1, 1] : mixc([0.1, 0.08, 0.32], hue((0.62 + 0.25 * Math.sin(p[2] * 0.9 + TR.G.time * 0.6)) % 1), 0.6)) },
    rainbow: { name: 'Rainbow', price: 20000, css: 'linear-gradient(90deg,#ff5a4d,#ffd23f,#4be37a,#3d8bff,#b06bff)', e: 0.25, f: (p) => hue((p[2] * 0.13 + TR.G.time * 0.25 + 100) % 1) }
  };
  function parts(mat, list, k, pt) {
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      M.trs(m1, p[0], p[1], p[2], p[9] || 0, p[10] || 0, p[3], p[4], p[5]); M.mul(m2, mat, m1);
      let c = p[6], e = p[7];
      if (pt && !e && FIXED.indexOf(c) < 0) {
        // painted: keep how light or dark the part was, so the shape still reads
        const sh = clamp(0.62 + (c[0] + c[1] + c[2]) / 3, 0.72, 1.08), q = pt.f(p, i);
        R.box(m2, q[0] * sh * k, q[1] * sh * k, q[2] * sh * k, k < 1 ? 0 : pt.e || 0, p[8]);
      } else R.box(m2, c[0] * k, c[1] * k, c[2] * k, k < 1 ? 0 : e, p[8]);
    }
  }
  function boxAt(mat, x, y, z, sx, sy, sz, c, e) { M.trs(m1, x, y, z, 0, 0, sx, sy, sz); M.mul(m2, mat, m1); R.box(m2, c[0], c[1], c[2], e || 0); }

  const Veh = TR.Veh = {
    list: [], mines: [], mineDef: [], hitT: 0, scanT: 0, TYPES,
    // (the owner's admin panel: the kinds there are, and one more parked where it is asked for)
    typeList() { return Object.keys(TYPES).map((k) => [k, TYPES[k].name]); },
    add(type, x, z, yaw) { if (!TYPES[type] || this.list.length >= 90) return null; const v = make({ type, x, z, yaw: yaw || 0 }, this.list.length); this.list.push(v); return v; },

    // called whenever a map is loaded: park a vehicle on every spot the map names (most maps have none)
    load(def) {
      for (const c of (TR.G && TR.G.chars) || []) c.veh = null;
      this.list = (def.vehicles || []).map(make);
      this.mineDef = def.mines || []; this.float();
      if (TR.G) TR.G.vehNear = null;
    },
    // the map's own sea mines, back where they belong
    float() { this.mines = this.mineDef.map((m, i) => ({ x: m.x, y: -0.55, z: m.z, owner: null, arm: 0, ph: i * 1.7 })); },
    // a new round: everything back on its own spot, whole again
    reset() { for (const v of this.list) reset(v); this.float(); if (TR.G) TR.G.vehNear = null; },
    enter, leave, hurt, mine, state,
    // ---- online: what the other computers tell us ----
    // where a vehicle is right now (ignored for the ones worked out here)
    netState(s) {
      if (!Array.isArray(s)) return false;
      const v = this.list[s[0]];
      if (!v || !v.alive || mine(v)) return false;
      for (let i = 1; i <= 11; i++) if (typeof s[i] !== 'number' || !isFinite(s[i])) return false;
      const b = v.nb || (v.nb = []);
      b.push({ t: tnow(), x: clamp(s[1], -World.hx, World.hx), y: clamp(s[2], 0, CEILING + 5), z: clamp(s[3], -World.hz, World.hz), yaw: s[4], pit: clamp(s[5], -1.6, 1.6), roll: clamp(s[6], -1.6, 1.6) });
      if (b.length > 4) b.shift();
      if (s[7] > 0) v.hp = Math.min(v.T.hp, s[7]);
      v.aimYaw = s[8]; v.aimPit = clamp(s[9], -1, 1); v.spd = clamp(s[10], -200, 200); v.air = !!(s[11] & 1); v.onGround = !!(s[11] & 2);
      return true;
    },
    // (host) what to send: the vehicles in use or just moved every time, all of them once a second
    states() {
      const out = [], full = (this.sendN = (this.sendN || 0) + 1) % 20 === 0;
      for (const v of this.list) {
        if (!v.alive) continue;
        const s = mine(v) ? state(v) : v.raw;
        if (!s) continue;
        const sig = s.join();
        if (!full && !v.driver && sig === v.sig) continue;
        v.sig = sig; out.push(s);
      }
      return out;
    },
    netLeave(c, v, m) {
      c.veh = null;
      if (v.driver !== c) return;
      const f = (i, lo, hi) => (typeof m[i] === 'number' && isFinite(m[i]) ? clamp(m[i], lo, hi) : 0);
      v.driver = null; v.nb = null; v.raw = null;
      v.x = f(3, -World.hx, World.hx); v.y = f(4, 0, CEILING + 5); v.z = f(5, -World.hz, World.hz); v.yaw = f(6, -1e4, 1e4); v.pit = f(7, -1.6, 1.6);
      v.vx = f(8, -150, 150); v.vy = f(9, -150, 150); v.vz = f(10, -150, 150); v.spd = f(11, -150, 150); v.air = !!m[12]; v.dy = v.y;
      const q = v.in; q.thr = q.steer = q.strafe = q.up = 0; q.fire = q.fire2 = q.bomb = q.mine = false; v.lock = null;
    },
    netWreck(v, m) {
      if (!v.alive) return;
      const f = (i, lo, hi) => (typeof m[i] === 'number' && isFinite(m[i]) ? clamp(m[i], lo, hi) : 0);
      if (v.driver) { v.driver.veh = null; v.driver = null; }
      v.x = f(3, -World.hx, World.hx); v.y = f(4, 0, CEILING + 5); v.z = f(5, -World.hz, World.hz); v.dy = v.y; v.nb = null; v.raw = null;
      wreck(v);
    },
    netReset(v) { reset(v); FX.beam(v.x, v.z, [1, 1, 1], 0.6); },
    // a hit somebody else made on a vehicle; false = it is not worked out here
    netHit(v, amt, att, wid) { if (!mine(v)) return false; hurt(v, amt, att, wid, true); return true; },
    // somebody else's vehicle fired: the sound, the flash and the line of the shot
    netFire(v, m) {
      const T = v.T, g = GUNS[m[2] ? T.gun2 : T.gun], ear = TR.G.player;
      if (!g) return;
      const f = (i) => (typeof m[i] === 'number' && isFinite(m[i]) ? m[i] : 0), ox = f(3), oy = f(4), oz = f(5);
      A.play(g.snd, clamp(1 - Math.hypot(ox - ear.x, oz - ear.z) / 90, 0, 1) * 0.5);
      if (v.driver) v.driver.fireT = 0.06;
      if (g.blast || m.length < 9) FX.burst(ox, oy, oz, [1, 0.8, 0.4], 5, 4, 0.14);
      else FX.tracer(ox, oy, oz, f(6), f(7), f(8), [1, 0.9, 0.55]);
    },
    sightOf(v) { return bombSight(v) ? sight.slice() : null; },
    ray: rayVeh,
    // is this point inside a vehicle (other than "skip")?
    at(x, y, z, skip) {
      for (const v of this.list) if (v.alive && v !== skip && Math.abs(x - v.x) < v.radius && Math.abs(z - v.z) < v.radius && y > v.y - 0.1 && y < v.y + v.height) return v;
      return null;
    },
    // an explosion: every vehicle close enough is hurt (but never the one that fired it)
    blast(n, rad) {
      for (const v of this.list) {
        if (!v.alive || v === n.veh) continue;
        const d = Math.max(0, Math.hypot(v.x - n.x, v.y + v.height / 2 - n.y, v.z - n.z) - v.radius);
        if (d >= rad) continue;
        hurt(v, (Math.min(n.dmg, 20) + Math.max(0, n.dmg - 20) * (1 - d / rad)) * 1.4, n.owner, n.wid);
      }
    },
    // a free vehicle near a bot that has nobody to fight: it walks over and takes it
    lure(c) { const v = c.bot && c.bot.veh; return v && v.alive && !v.driver ? v : null; },

    // the driver's turn: read the controls (or let the bot decide)
    ride(c, dt) {
      const v = c.veh, G = TR.G, q = v.in;
      if (G.vehPit === undefined) G.vehPit = !!TR.save.data.pit;
      if (!v.alive) { c.veh = null; return; }
      if (G.phase !== 'live') { q.thr = q.steer = q.strafe = q.up = 0; q.fire = q.fire2 = q.bomb = false; return; }
      if (v.crew && TR.Sub.ride(c, v, dt)) return;   // a crew member who is not a bot at the helm
      if (c.isPlayer && !TR.debug.auto) {
        const sens = 0.0023 * TR.save.data.sens * (G.cam.fov / TR.BASE_FOV), k = I.keys;
        c.yaw -= I.mdx * sens; c.pitch = clamp(c.pitch - I.mdy * sens, -1.25, 1.2);
        const side = clamp((k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0) + (I.ax || 0), -1, 1);
        const fwd = clamp((k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0) + (I.az || 0), -1, 1);
        q.thr = fwd; q.steer = -side; q.strafe = side; q.up = (k.Space ? 1 : 0) - (k.ShiftLeft || k.ShiftRight || (I.touch && k.KeyC) ? 1 : 0);
        // C (the VIEW button on a phone) swaps between the camera behind the vehicle and the cockpit
        if ((I.just.KeyC && !I.touch) || I.just.KeyV) { I.just.KeyC = I.just.KeyV = false; G.vehPit = !G.vehPit; TR.save.data.pit = G.vehPit; TR.save.store(); A.play('ui'); }
        q.yaw = c.yaw; q.pitch = c.pitch; q.fire = !!I.L;
        // in the air: E lets bombs go and R (or right click) fires a missile. On the ground E is the second gun.
        const T = v.T; q.fire2 = !!I.R || !!(T.bomb || T.mine ? k.KeyR : k.KeyE); q.bomb = !!T.bomb && !!k.KeyE; q.mine = !!T.mine && !!k.KeyE;
        const P = camAim(c, v); setAim(v, P[0], P[1], P[2]);
        if (T.gun2 && GUNS[T.gun2].homing) {
          const oy = v.y + T.h, lx = P[0] - v.x, ly = P[1] - oy, lz = P[2] - v.z, ll = Math.hypot(lx, ly, lz) || 1;
          v.lock = findLock(v, c, v.x, oy, v.z, lx / ll, ly / ll, lz / ll);
        }
        if (T.air && I.just.KeyG) { I.just.KeyG = false; flare(v, c); }
        if (I.just.KeyF) { I.just.KeyF = false; leave(c, v); A.play('ui'); }   // (the key is used up, or you would climb straight back in)
      } else botDrive(c, v, dt);
    },

    update(dt) {
      const G = TR.G, N = TR.Net, p = G.player, list = this.list;
      decoyStep(dt); mineStep(dt);
      // a missile is after you: a warning that beeps faster as it closes in
      let near = 1e9;
      if (p && p.alive && G.phase === 'live') for (const m of chasing(p)) near = Math.min(near, Math.hypot(m.x - (p.veh ? p.veh.x : p.x), m.y - (p.veh ? p.veh.y : p.y), m.z - (p.veh ? p.veh.z : p.z)));
      G.mslNear = near < 1e8 ? near : 0;
      if (G.mslNear) { this.beepT = (this.beepT || 0) - dt; if (this.beepT <= 0) { this.beepT = clamp(near / 160, 0.12, 0.6); A.play('beep', 0.7); } } else this.beepT = 0;
      if (!list.length) return;
      for (const v of list) {
        if (!v.alive) {
          // a wreck: it smokes for a while, then a new one is delivered to its spot
          v.wreckT -= dt; v.deadT -= dt;
          if (v.y > 0) { v.vy -= 21 * dt; v.y = Math.max(0, v.y + v.vy * dt); v.x += v.vx * dt * 0.5; v.z += v.vz * dt * 0.5; v.dy = v.y; }
          if (v.wreckT > 0 && Math.random() < dt * 7) FX.puff(v.x + (Math.random() - 0.5), v.y + 1.4, v.z + (Math.random() - 0.5), 0, 2.2, 0, 1.3, 0.5, [0.16, 0.16, 0.17], 0, 0.9);
          if (v.deadT <= 0 && (!N.live || N.isHost)) { reset(v); FX.beam(v.x, v.z, [1, 1, 1], 0.6); if (N.live) N.ev(['vr', v.id]); }   // (online, the host says when)
          continue;
        }
        v.cd -= dt; v.cd2 -= dt; v.cd3 -= dt;
        const T = v.T;
        if (T.bomb) { v.bombs = Math.min(T.bombMax, v.bombs + dt / T.bombFill); v.msl = Math.min(T.mslMax, v.msl + dt / MSL_FILL); }
        if (T.mslMax && !T.bomb && !T.mine) v.msl = Math.min(T.mslMax, v.msl + dt / MSL_FILL);
        if (v.driver && v.driver.alive) { const d = v.driver; if (T.heal && d.hp < d.maxHp) d.hp = Math.min(d.maxHp, d.hp + T.heal * dt); if (T.radar && d === p) d.radarT = Math.max(d.radarT || 0, TR.G.time + 0.5); }
        if (T.mine) { v.mines = Math.min(T.mineMax, v.mines + dt / 7); if (T.mslMax) v.msl = Math.min(T.mslMax, v.msl + dt / 9); }
        if (T.air) { v.flares = Math.min(FLARE_MAX, v.flares + dt / FLARE_FILL); const d = v.driver; if (d && d.bot && d !== p && v.flares >= 1 && Math.random() < dt * 0.9 && chasing(d).length) flare(v, d); }   // (a bot pilot drops one when a missile is after it)
        const own = mine(v);
        if (!own) puppetMove(v, dt);
        else if (T.jet) flyJet(v, dt); else if (T.air) flyHeli(v, dt); else driveGround(v, dt);
        if (!v.alive) continue;   // (it crashed just now)
        const c = v.driver;
        if (v.crew) TR.Sub.tick(v, dt);
        if (c) {
          c.x = v.x; c.y = v.y + 0.25; c.z = v.z; c.vx = v.vx; c.vy = 0; c.vz = v.vz; c.onGround = true; c.walkAmt = 0;
          if (own) {
            if (!c.isPlayer || TR.debug.auto) { c.yaw = v.aimYaw; c.pitch = v.aimPit; }
            const gc = v.crew ? v.crew[1] || c : c, mc = v.crew ? v.crew[2] || c : c;   // (in a crewed submarine the second seat shoots and the third lays mines)
            if (v.in.fire) fire(v, gc, 0);
            if (v.in.fire2) fire(v, gc, 1);
            if (v.in.bomb) dropBomb(v, c);
            if (v.in.mine) dropMine(v, mc);
          }
          v.idleT = 0;
        } else if (own) {
          // left somewhere for a long time with nobody around: it is brought back to its spot
          const away = Math.hypot(v.x - v.home.x, v.z - v.home.z) > 8 || v.y > 1;
          v.idleT = away ? v.idleT + dt : 0;
          if (v.idleT > 50 && !G.chars.some((e) => e.alive && Math.hypot(e.x - v.x, e.z - v.z) < 45)) { reset(v); FX.beam(v.x, v.z, [1, 1, 1], 0.6); if (N.live) N.ev(['vr', v.id]); continue; }
        }
        // people on foot: a fast vehicle runs its driver's rivals over, a slow one just shoves them aside
        const low = v.y < 2.5 || !T.air;
        if (low) for (const e of G.chars) {
          if (!e.alive || e.veh) continue;
          const ex = e.x - v.x, ez = e.z - v.z, d = Math.hypot(ex, ez), r = v.radius + 0.38;
          if (d >= r || e.y > v.y + v.height || e.y + 1.9 < v.y) continue;
          const l = d || 1, sp = Math.abs(v.spd);
          if (c && !T.air && sp > 7 && TR.foe(c, e) && (e.ramT || 0) < G.time) {
            e.ramT = G.time + 0.7;
            Combat.damage(e, sp * 7.5, c, false, 'v_ram'); Combat.knock(e, ex / l * 7 + v.vx * 0.4, 4.5, ez / l * 7 + v.vz * 0.4, 0.6, c);
            if (c === p) A.play('punch', 1);
          }
          const nx = v.x + ex / l * r, nz = v.z + ez / l * r;
          if (!World.overlap(nx, e.y + 0.05, nz, 0.36, 1.8)) { e.x = nx; e.z = nz; }
        }
        // two vehicles never sit inside each other
        for (const w of list) {
          if (w.id <= v.id || !w.alive || Math.abs(w.y - v.y) > 2.4) continue;
          const ex = w.x - v.x, ez = w.z - v.z, d = Math.hypot(ex, ez) || 0.01, over = v.radius + w.radius - d;
          if (over <= 0) continue;
          const ux = ex / d, uz = ez / d, rel = Math.abs(v.spd) + Math.abs(w.spd);
          if (!World.overlap(v.x - ux * over / 2, v.y + 0.7, v.z - uz * over / 2, v.radius * 0.8, 1)) { v.x -= ux * over / 2; v.z -= uz * over / 2; }
          if (!World.overlap(w.x + ux * over / 2, w.y + 0.7, w.z + uz * over / 2, w.radius * 0.8, 1)) { w.x += ux * over / 2; w.z += uz * over / 2; }
          if (rel > 12) { hurt(v, rel * 2.5, w.driver); hurt(w, rel * 2.5, v.driver); v.spd *= 0.4; w.spd *= 0.4; }
        }
        // smoke when it is badly damaged, and the engine you can hear when it is yours
        const f = v.hp / T.hp;
        if (f < 0.45 && Math.random() < dt * (f < 0.2 ? 14 : 5)) FX.puff(v.x, v.y + T.h * 0.8, v.z, 0, 1.6, 0, 0.9, 0.3, f < 0.2 ? [1, 0.5, 0.15] : [0.25, 0.25, 0.27], f < 0.2 ? 0.7 : 0, 0.8);
        if (c === p && A.ctx) {
          v.sndT -= dt;
          if (v.sndT <= 0) {
            const s = Math.abs(v.spd);
            if (T.jet) { A.noise(0.13, 0.03 + s / T.max * 0.05, 700 + s * 26); v.sndT = 0.1; }
            else if (T.air) { A.tone(74, 52, 0.05, 'square', 0.05); A.noise(0.04, 0.03, 1400); v.sndT = 0.105; }
            else { A.tone(46 + s * 3.4, 42 + s * 3.1, 0.085, 'sawtooth', 0.05); v.sndT = 0.08; }
          }
        }
      }
      // you: the nearest free vehicle within reach, and the key that takes it
      G.vehNear = null;
      if (G.phase === 'live' && p.alive && !p.veh && !TR.debug.auto) {
        let bd = 2.6;
        for (const v of list) {
          if (!v.alive || v.driver || Math.abs(p.y - v.y) > 3) continue;
          const d = Math.hypot(v.x - p.x, v.z - p.z) - v.radius;
          if (d < bd) { bd = d; G.vehNear = v; }
        }
        if (G.vehNear && I.just.KeyF) {
          // online you ask the host first, so two players never end up in the same seat
          if (N.live && !N.isHost) { if (Math.abs(G.time - (G.vehAskT === undefined ? -9 : G.vehAskT)) > 0.5) { G.vehAskT = G.time; N.ev(['ve', p.id, G.vehNear.id]); } }
          else enter(p, G.vehNear);
          G.vehNear = null;
        }
      }
      // bots: one with nobody to fight takes a free vehicle that is close by
      this.scanT -= dt;
      if (this.scanT <= 0 && G.phase === 'live') {
        this.scanT = 0.5;
        let riding = 0;
        for (const c of G.chars) if (c.veh && c !== p) riding++;
        for (const c of G.chars) {
          if (!c.bot || (c.isPlayer && !TR.debug.auto) || !c.alive || c.veh || c.zombie) continue;
          c.bot.veh = null;
          if (riding >= MAX_BOT_RIDERS || (c.bot.vehCd || 0) > G.time || c.bot.target) continue;
          let best = null, bd = 38;
          for (const v of list) {
            if (!v.alive || v.driver || v.T.fixed || (v.T.water && !v.T.sub) || list.length && G.chars.some((e) => e !== c && e.bot && e.bot.veh === v)) continue;
            const d = Math.hypot(v.x - c.x, v.z - c.z);
            if (d < bd) { bd = d; best = v; }
          }
          if (!best) continue;
          if (bd < best.radius + 1.7) { enter(c, best); riding++; } else c.bot.veh = best;
        }
      }
    },

    // the camera sits behind and above the vehicle and turns with the mouse
    camera(cam, p, dt) {
      if (p.veh.crew && TR.Sub.camera(cam, p, p.veh, dt)) return;
      const v = p.veh, T = v.T, cp = Math.cos(p.pitch), fx = -Math.sin(p.yaw) * cp, fy = Math.sin(p.pitch), fz = -Math.cos(p.yaw) * cp;
      const vy = T.sub ? Math.max(v.dy, -1.5) : v.dy;   // (a submarine deep down: the camera stays up above the water and looks down at it)
      const tx = v.x, ty = vy + T.camY, tz = v.z, G = TR.G;
      if (G.vehPit) {
        // the cockpit: your eyes sit where the driver's head is, and you still look around with the mouse
        const e = v.model.eye, w = world(v, e[0], e[1], e[2]);
        cam.x = w[0]; cam.y = Math.max(0.3, w[1] + vy - v.y); cam.z = w[2];
      } else {
        // The camera is lifted along its own "up", not straight up: the vehicle stays low on the screen however far down you look,
        // so it never hides what the middle of the screen points at (a rival, or where your bombs will land).
        const sp = Math.sin(p.pitch), ux = Math.sin(p.yaw) * sp, uy = cp, uz = Math.cos(p.yaw) * sp, lift = T.camY - T.h * 0.5;
        const bx = tx + ux * lift, by = vy + T.h * 0.5 + uy * lift, bz = tz + uz * lift;
        let dist = T.cam * (T.jet ? 1 + v.spd / 190 : 1);
        dist = Math.max(1.2, Math.min(dist, World.ray(bx, by, bz, -fx, -fy, -fz, dist + 0.5) - 0.5));
        cam.x = bx - fx * dist; cam.y = Math.max(0.3, by - fy * dist); cam.z = bz - fz * dist;
      }
      cam.yaw = p.yaw; cam.pitch = p.pitch;
      if (G.shake > 0) { const s = G.shake * G.shake * 0.04; cam.yaw += (Math.random() - 0.5) * s; cam.pitch += (Math.random() - 0.5) * s; G.shake = Math.max(0, G.shake - dt * 2.6); }
      const want = TR.BASE_FOV * (T.jet ? 1 + clamp((v.spd - 30) / 34, 0, 1) * 0.14 : 1);
      cam.fov += (want - cam.fov) * Math.min(1, 8 * dt); G.adsK = 0;
    },

    draw() {
      const G = TR.G, cam = G.cam;
      for (const v of this.list) {
        const wreck = !v.alive;
        if ((wreck && v.wreckT <= 0) || Math.hypot(v.x - cam.x, v.z - cam.z) > 560) continue;
        const md = v.model, k = wreck ? 0.2 : 1;
        M.trs(base, v.x, v.dy, v.z, v.pit, v.yaw, 1, 1, 1);
        if (v.roll) {
          const c = Math.cos(v.roll), s = Math.sin(v.roll);
          zr.fill(0); zr[0] = c; zr[1] = s; zr[4] = -s; zr[5] = c; zr[10] = 1; zr[15] = 1;
          M.mul(g2, base, zr); base.set(g2);
        }
        if (!wreck && v.crew && TR.Sub.drawInside(v, base, parts)) continue;   // you are inside this one: draw its rooms, not its hull
        const pit = !wreck && G.vehPit && v === G.player.veh, pt = v.paint && TR.VPAINTS[v.paint].f ? TR.VPAINTS[v.paint] : null;
        parts(base, pit ? md.pitBody : md.body, k, pt);
        if (pit) parts(base, md.pit, 1);
        if (md.gear && (!v.air || v.y < 3)) parts(base, md.gear, k);
        if (md.turret) {
          M.trs(m1, md.tp[0], md.tp[1], md.tp[2], 0, wreck ? 0.7 : v.aimYaw - v.yaw, 1, 1, 1); M.mul(g1, base, m1); parts(g1, md.turret, k, pt);
          M.trs(m1, md.bp[0], md.bp[1], md.bp[2], wreck ? -0.15 : v.aimPit, 0, 1, 1, 1); M.mul(g2, g1, m1); parts(g2, md.barrel, k, pt);
        }
        if (md.rotor) {
          M.trs(m1, md.rp[0], md.rp[1], md.rp[2], 0, v.rotor, 1, 1, 1); M.mul(g1, base, m1); parts(g1, md.rotor, k);
          M.trs(m1, md.xp[0], md.xp[1], md.xp[2], v.rotor * 1.7, 0, 1, 1, 1); M.mul(g1, base, m1); parts(g1, md.tail, k);
        }
        if (wreck) continue;
        const c = v.driver;
        if (c && md.crew && !pit) {
          const tc = TR.colOf ? TR.colOf(c) : TR.TEAM_COL[c.team], q = md.crew, cm = md.crewT ? g1 : base;
          boxAt(cm, q[0], q[1] + 0.36, q[2], 0.5, 0.62, 0.3, tc); boxAt(cm, q[0], q[1] + 0.86, q[2] - 0.02, 0.32, 0.32, 0.32, SKIN);
          boxAt(cm, q[0] - 0.2, q[1] + 0.42, q[2] - 0.34, 0.12, 0.12, 0.5, tc); boxAt(cm, q[0] + 0.2, q[1] + 0.42, q[2] - 0.34, 0.12, 0.12, 0.5, tc);
        }
        if (md.flame && c) {
          const len = 0.5 + clamp((v.spd - 10) / 54, 0, 1) * 1.8 + Math.random() * 0.25;
          for (const x of md.flame) { boxAt(base, x, 1.3, 3.25 + len / 2, 0.34, 0.34, len, [1, 0.62, 0.2], 1); boxAt(base, x, 1.3, 3.25 + len * 0.3, 0.2, 0.2, len * 0.6, [1, 0.95, 0.7], 1); }
        }
        if (v.type === 'heli' && c && Math.sin(G.time * 9) > 0.3) boxAt(base, 0, 0.6, 0.9, 0.2, 0.14, 0.2, [1, 0.2, 0.2], 1);
      }
      // sea mines: a dark ball with spikes and a light that blinks (green on the ones you laid yourself)
      for (const m of this.mines) {
        if (Math.hypot(m.x - cam.x, m.z - cam.z) > 300) continue;
        const y = m.y + (m.y > -1 ? Math.sin(G.time * 1.4 + m.ph) * 0.08 : 0), own = m.owner === G.player, on = Math.sin(G.time * 5 + m.ph) > 0;
        M.trs(m1, m.x, y, m.z, 0, 0, 1.5, 1.5, 1.5); R.box(m1, 0.13, 0.14, 0.16, 0, 3);
        M.trs(m1, m.x, y, m.z, 0, 0, 2.05, 0.16, 0.16); R.box(m1, 0.3, 0.31, 0.34, 0);
        M.trs(m1, m.x, y, m.z, 0, 0, 0.16, 0.16, 2.05); R.box(m1, 0.3, 0.31, 0.34, 0);
        M.trs(m1, m.x, y, m.z, 0, 0, 0.16, 2.05, 0.16); R.box(m1, 0.3, 0.31, 0.34, 0);
        M.trs(m1, m.x, y, m.z, 0, 0.785, 1.8, 0.14, 0.14); R.box(m1, 0.3, 0.31, 0.34, 0);
        M.trs(m1, m.x, y, m.z, 0, -0.785, 1.8, 0.14, 0.14); R.box(m1, 0.3, 0.31, 0.34, 0);
        if (on) { M.trs(m1, m.x, y + 1.08, m.z, 0, 0, 0.26, 0.26, 0.26); if (own) R.box(m1, 0.3, 1, 0.4, 1, 3); else R.box(m1, 1, 0.2, 0.15, 1, 3); }
      }
      const pv = G.player.veh;
      // the bomb sight: a square on the ground where a bomb would land right now. It turns red when a rival is inside the blast.
      if (pv && pv.alive && pv.T.bomb && pv.y >= BOMB_MIN_Y && !TR.debug.auto && bombSight(pv)) {
        const sx = sight[0], sy = sight[1] + 0.07, sz = sight[2], br = GUNS.bomb.blast, me = G.player;
        let hot = false;
        for (const e of G.chars) if (e !== me && e.alive && TR.foe(me, e) && Math.hypot(e.x - sx, e.z - sz) < br && Math.abs(e.y - sy) < br) { hot = true; break; }
        // (solid bright boxes, not glow: glow fades out against snow and sand)
        const ready = pv.bombs >= 1, cr = ready ? 1 : 0.45, cg = !ready ? 0.45 : hot ? 0.12 : 0.8, cb = !ready ? 0.48 : hot ? 0.1 : 0.05, hs = 2.6 + Math.sin(G.time * 6) * 0.15, w = 0.34;
        const bar = (x, z, lx, lz) => { M.trs(m1, sx + x, sy, sz + z, 0, 0, lx, 0.08, lz); R.box(m1, cr, cg, cb, 1); };
        bar(0, -hs, hs * 2 + w, w); bar(0, hs, hs * 2 + w, w); bar(-hs, 0, w, hs * 2 + w); bar(hs, 0, w, hs * 2 + w);
        bar(0, 0, 1.4, 0.22); bar(0, 0, 0.22, 1.4);
      }
      // the rival your missile is locked on to: a red marker above them
      const lk = pv && pv.alive ? pv.lock : null;
      if (lk && lk.alive) {
        const ev = lk.veh, lx = ev ? ev.x : lk.x, ly = ev ? ev.y + ev.height + 1.4 : lk.y + 2.7, lz = ev ? ev.z : lk.z;
        const s = clamp(Math.hypot(lx - cam.x, ly - cam.y, lz - cam.z) * 0.014, 0.3, 3) * (1 + Math.sin(G.time * 10) * 0.15);
        M.trs(m1, lx, ly, lz, 0.6, G.time * 3, s, s, s); R.glow(m1, 1, 0.22, 0.18, 0.9);
      }
    },

    // the prompt beside a free vehicle, and the panel that replaces your ammo while you drive
    hud() {
      const G = TR.G, p = G.player, tip = $('vehTip'), box = $('vehHud');
      TR.Sub.hud();
      if (!tip || !box) return;
      const live = G.phase === 'live' && p.alive && this.list.length > 0, v = live ? p.veh : null, near = live && !v ? G.vehNear : null;
      const key = G.K ? G.K('use') : 'F', touch = document.body.classList.contains('touch');
      const tipTxt = near ? (touch ? 'Tap DRIVE' : key) + '|' + near.T.name + '|' + near.T.tip : '';
      if (tipTxt !== this.tipTxt) {
        this.tipTxt = tipTxt; tip.classList.toggle('hidden', !near);
        if (near) tip.innerHTML = '<kbd>' + (touch ? 'DRIVE' : key) + '</kbd> ' + (near.T.fixed ? 'Use the ' : near.T.air ? 'Fly the ' : 'Drive the ') + near.T.name + '<span>' + near.T.tip + '</span>';
      }
      document.body.classList.toggle('vehOn', !!(near || v));
      const mw = $('mslWarn'); if (mw) { const on = live && G.mslNear > 0; mw.classList.toggle('hidden', !on); if (on) { const s = 'MISSILE!  ' + Math.round(G.mslNear) + ' m' + (v && v.T.air ? (v.flares >= 1 ? (touch ? '  \u00b7  tap FLARE' : '  \u00b7  press G for a flare') : '  \u00b7  no flares left') : ''); if (mw.textContent !== s) mw.textContent = s; } }
      $('hud').classList.toggle('driving', !!v); $('hud').classList.toggle('flying', !!(v && (v.T.bomb || v.T.mine))); document.body.classList.toggle('airOn', !!(v && v.T.air));
      box.classList.toggle('hidden', !v);
      const tb = $('tDrive'); if (tb) { const ct = v && v.crew ? TR.Sub.touch(p) : null, s = ct ? ct.drive || 'LEAVE' : v ? 'EXIT' : 'DRIVE'; if (tb.textContent !== s) tb.textContent = s; }
      // the bomb sight: a ring drawn over everything at the place a bomb would land right now (your own vehicle would hide a mark on the ground)
      const bs = $('bombSight');
      if (bs) {
        let cls = 'hidden';
        if (v && v.T.bomb && v.y >= BOMB_MIN_Y && !TR.debug.auto && bombSight(v) && R.project(sight[0], sight[1], sight[2], spr).ok) {
          const cam = G.cam, br = GUNS.bomb.blast, d = Math.hypot(sight[0] - cam.x, sight[1] - cam.y, sight[2] - cam.z) || 1;
          const px = clamp(br * 2 / d * R.height / (2 * Math.tan(cam.fov / 2)), 30, 340);
          let hot = false;
          for (const e of G.chars) if (e !== p && e.alive && TR.foe(p, e) && Math.hypot(e.x - sight[0], e.z - sight[2]) < br && Math.abs(e.y - sight[1]) < br) { hot = true; break; }
          cls = v.bombs < 1 ? 'empty' : hot ? 'hot' : '';
          bs.style.width = bs.style.height = px.toFixed(0) + 'px';
          bs.style.transform = 'translate(' + spr.x.toFixed(0) + 'px,' + spr.y.toFixed(0) + 'px) translate(-50%,-50%)';
        }
        if (bs.className !== cls) bs.className = cls;
      }
      if (!v) return;
      const T = v.T, hp = Math.max(0, Math.ceil(v.hp)), f = clamp(v.hp / T.hp, 0, 1);
      const kE = G.K ? G.K('aim') : 'E', kR = G.K ? G.K('reload') : 'R', kC = G.K ? G.K('slide') : 'C';
      const g1n = T.gun ? 'Click ' + GUNS[T.gun].name : '', g2n = T.bomb ? kE + ' drop bombs \u00b7 ' + kR + ' missile' : T.mine ? kE + ' lay a mine' + (T.gun2 ? ' \u00b7 ' + kR + ' giant missile' : '') : T.gun2 ? kE + ' ' + GUNS[T.gun2].name : '';
      let move = touch ? (T.jet ? 'Stick up faster, down slower \u00b7 Look to steer' : T.sub ? 'Stick drive \u00b7 JUMP up \u00b7 SLIDE dive' : T.air ? 'Stick fly \u00b7 JUMP up \u00b7 SLIDE down' : T.fixed ? 'Look to aim' : 'Stick drive') + ' \u00b7 FIRE ' + (T.gun ? GUNS[T.gun].name : '') + (T.bomb ? ' \u00b7 BOMB drop bombs \u00b7 MISSILE missile' : T.mine ? ' \u00b7 BOMB lay a mine' + (T.gun2 ? ' \u00b7 MISSILE giant missile' : '') : T.gun2 ? ' \u00b7 AIM ' + GUNS[T.gun2].name : '') + ' \u00b7 VIEW cockpit \u00b7 EXIT get out'
        : (T.jet ? 'W faster \u00b7 S slower \u00b7 Mouse steers \u00b7 it lifts off by itself' : T.sub ? 'WASD drive \u00b7 Space up \u00b7 Shift dive \u00b7 Mouse aims' : T.air ? 'WASD fly \u00b7 Space up \u00b7 Shift down \u00b7 Mouse turns' : T.fixed ? 'Mouse aims \u00b7 it does not move' : 'WASD drive \u00b7 Mouse aims') + (g1n ? ' \u00b7 ' + g1n : '') + (g2n ? ' \u00b7 ' + g2n : '') + (T.air ? ' \u00b7 G flare' : '') + ' \u00b7 ' + kC + ' cockpit view \u00b7 ' + key + ' get out';
      const info = (T.jet ? Math.round(v.spd * 9) + ' km/h \u00b7 ' + Math.round(v.y) + ' m up' : T.sub ? Math.round(Math.abs(v.spd) * 3.6) + ' km/h \u00b7 ' + (v.dep > T.surf - 0.3 ? 'on the surface' : Math.round(-v.dep) + ' m deep') : T.air ? Math.round(v.y) + ' m up' : T.fixed ? 'Double damage to anything that flies' : T.heal ? 'Healing you \u00b7 ' + Math.round(Math.abs(v.spd) * 3.6) + ' km/h' : T.radar ? 'Radar on \u00b7 ' + Math.round(Math.abs(v.spd) * 3.6) + ' km/h' : Math.round(Math.abs(v.spd) * 3.6) + ' km/h')
        + (v.lock && v.lock.alive ? ' \u00b7 MISSILE LOCKED ON' : T.bomb && v.y < BOMB_MIN_Y ? ' \u00b7 take off to drop bombs' : '');
      const ammo = (T.mslMax && !T.bomb && !T.mine ? 'MISSILES ' + Math.floor(v.msl) + '/' + T.mslMax : '') + (T.mine ? 'MINES ' + Math.floor(v.mines) + '/' + T.mineMax + (T.mslMax ? ' \u00b7 GIANT MISSILES ' + Math.floor(v.msl) + '/' + T.mslMax : '') : '') + (T.bomb ? 'BOMBS ' + Math.floor(v.bombs) + '/' + T.bombMax + ' \u00b7 MISSILES ' + Math.floor(v.msl) + '/' + T.mslMax : '') + (T.air ? (T.bomb ? ' \u00b7 ' : '') + 'FLARES ' + Math.floor(v.flares) + '/' + FLARE_MAX : '');
      if (v.crew) move = TR.Sub.help(v, move);
      const txt = T.name + '|' + hp + '|' + info + '|' + move + '|' + ammo;
      if (txt === this.hudTxt) return;
      this.hudTxt = txt;
      $('vehName').textContent = T.name; $('vehHp').textContent = hp; $('vehInfo').textContent = info; $('vehHelp').textContent = move; $('vehAmmo').textContent = ammo;
      const bar = $('vehBar'); bar.style.width = (f * 100).toFixed(1) + '%'; bar.style.background = f < 0.25 ? '#ff5a4d' : f < 0.5 ? '#ffd23f' : '#7ddc6a';
    }
  };
  Veh._ = { world, fire, dropMine, setAim, findLock, enter, rayVeh, GUNS };   // (what js/sub.js borrows)
})();
