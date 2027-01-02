// Trigger Rivals - guns, loadouts, characters, bots and effects
(function () {
  'use strict';
  const TR = window.TR, M = TR.M, I = TR.input, A = TR.audio;
  const World = TR.World, Nav = TR.Nav;

  TR.TEAM_COL = [[0.24, 0.55, 1.0], [1.0, 0.33, 0.28]];
  TR.TEAM_NAME = ['BLUE', 'RED'];
  TR.BASE_FOV = 1.31; // about 75 degrees
  TR.RESPAWN_TIME = 5;
  // Are these two rivals? In Free-for-all and Gun Game everybody is; otherwise the other team is.
  TR.foe = (a, b) => a !== b && (TR.G.ffa || a.team !== b.team);
  TR.colOf = (c) => c.col || TR.TEAM_COL[c.team];

  TR.WEAPONS = {
    rifle: { name: 'Vector AR', slot: 'primary', dmg: 20, rate: 9, mag: 30, reload: 3, spread: 0.014, adsMul: 0.35, auto: true, range: 110, pellets: 1, zoom: 1.3, head: 1.5, kick: 0.012, snd: 'rifle', far: [28, 70], best: 20, kind: 'Assault', tip: 'Steady all-rounder' },
    shotgun: { name: 'Boomstick', slot: 'primary', dmg: 11, rate: 1.45, mag: 6, reload: 3, spread: 0.075, adsMul: 0.8, auto: false, range: 45, pellets: 9, zoom: 1.15, head: 1.2, kick: 0.05, snd: 'shotgun', far: [8, 26], best: 6, kind: 'Shotgun', tip: 'Huge damage at close range' },
    sniper: { name: 'Longshot', slot: 'primary', dmg: 90, rate: 0.85, mag: 5, reload: 3, spread: 0.035, adsMul: 0.01, auto: false, range: 160, pellets: 1, zoom: 3.4, head: 2, kick: 0.06, snd: 'sniper', far: [200, 300], best: 32, move: 0.95, scope: true, kind: 'Sniper', tip: 'Press E to scope in' },
    pistol: { name: 'Sidekick', slot: 'secondary', dmg: 26, rate: 5.5, mag: 12, reload: 3, spread: 0.016, adsMul: 0.5, auto: false, range: 80, pellets: 1, zoom: 1.2, head: 1.5, kick: 0.016, snd: 'pistol', far: [18, 50], best: 12, kind: 'Pistol', tip: 'Quick backup gun' },
    smg: { name: 'Buzz SMG', slot: 'primary', dmg: 13, rate: 14, mag: 36, reload: 3, spread: 0.032, adsMul: 0.5, auto: true, range: 80, pellets: 1, zoom: 1.2, head: 1.4, kick: 0.008, snd: 'smg', far: [12, 40], best: 11, move: 1.06, kind: 'SMG', tip: 'Fast fire, best up close' },
    burst: { name: 'Triple Tap', slot: 'primary', burst: 3, dmg: 24, rate: 15, mag: 30, reload: 3, spread: 0.012, adsMul: 0.3, auto: false, range: 120, pellets: 1, zoom: 1.4, head: 1.6, kick: 0.01, snd: 'rifle', far: [34, 80], best: 24, kind: 'Burst rifle', tip: 'Three quick shots per click' },
    lmg: { name: 'Heavy Hail', slot: 'primary', dmg: 17, rate: 11, mag: 80, reload: 3, spread: 0.03, adsMul: 0.45, auto: true, range: 110, pellets: 1, zoom: 1.25, head: 1.4, kick: 0.01, snd: 'rifle', far: [26, 70], best: 18, move: 0.88, kind: 'Machine gun', tip: 'Huge magazine, slow to carry and reload' },
    rpg: { name: 'Sky Hammer', slot: 'primary', proj: 'rocket', speed: 36, blast: 6.5, dmg: 160, rate: 1, mag: 1, reload: 3, spread: 0, adsMul: 1, auto: false, range: 120, pellets: 1, zoom: 1.2, head: 1, kick: 0.07, snd: 'rocket', far: [200, 300], best: 22, move: 0.92, kind: 'Rocket launcher', tip: 'One big rocket. Explodes where it lands' },
    launcher: { name: 'Thumper', slot: 'primary', proj: 'lob', speed: 27, blast: 5, dmg: 95, rate: 1.5, mag: 4, reload: 3, spread: 0, adsMul: 1, auto: false, range: 80, pellets: 1, zoom: 1.15, head: 1, kick: 0.05, snd: 'thump', far: [200, 300], best: 16, kind: 'Grenade launcher', tip: 'Lobs four grenades that burst on impact' },
    revolver: { name: 'Big Iron', slot: 'secondary', dmg: 55, rate: 2.1, mag: 6, reload: 3, spread: 0.01, adsMul: 0.4, auto: false, range: 100, pellets: 1, zoom: 1.3, head: 1.6, kick: 0.045, snd: 'revolver', far: [25, 60], best: 16, kind: 'Revolver', tip: 'Slow but hits hard' },
    uzi: { name: 'Pocket Storm', slot: 'secondary', dmg: 10, rate: 16, mag: 28, reload: 3, spread: 0.042, adsMul: 0.6, auto: true, range: 60, pellets: 1, zoom: 1.15, head: 1.3, kick: 0.007, snd: 'smg', far: [9, 30], best: 8, kind: 'Machine pistol', tip: 'Sprays bullets, wild past close range' },
    bat: { name: 'Slugger', slot: 'melee', melee: true, dmg: 50, rate: 1.7, mag: 1, reload: 0, spread: 0, adsMul: 1, auto: true, range: 3.0, pellets: 1, zoom: 1, head: 1, kick: 0, snd: 'punch', far: [9, 9], best: 1.5, kind: 'Bat', tip: 'Slow swing, long reach' },
    katana: { name: 'Long Edge', slot: 'melee', melee: true, reflect: true, dmg: 72, rate: 2.4, mag: 1, reload: 0, spread: 0, adsMul: 1, auto: true, range: 3.2, pellets: 1, zoom: 1, head: 1, kick: 0, snd: 'slash', far: [9, 9], best: 1.5, kind: 'Katana', tip: 'Big damage. E reflects gun shots for 5 seconds' },
    fists: { name: 'Bare hands', slot: 'melee', melee: true, doubleJump: true, dmg: 38, rate: 2.6, mag: 1, reload: 0, spread: 0, adsMul: 1, auto: true, range: 2.5, pellets: 1, zoom: 1, head: 1, kick: 0, snd: 'punch', far: [9, 9], best: 1.5, kind: 'Fists', tip: 'Punch up close. Lets you double jump' },
    balisong: { name: 'Butterfly knife', slot: 'melee', melee: true, fx: true, backstab: true, dmg: 40, rate: 3.4, mag: 1, reload: 0, spread: 0, adsMul: 1, auto: true, range: 2.7, pellets: 1, zoom: 1, head: 1, kick: 0, snd: 'slash', far: [9, 9], best: 1.5, move: 1.12, kind: 'Balisong', tip: 'Click: 40. E: backstab knockout, 1 second reload' },
    heavyrifle: { name: 'Bruiser AR', slot: 'primary', dmg: 27, rate: 6.5, mag: 25, reload: 3, spread: 0.02, adsMul: 0.4, auto: true, range: 110, pellets: 1, zoom: 1.3, head: 1.5, kick: 0.02, snd: 'rifle', far: [30, 75], best: 20, kind: 'Heavy rifle', tip: 'Slower fire, harder hits' },
    carbine: { name: 'Double Tap', slot: 'primary', burst: 2, dmg: 30, rate: 13, mag: 24, reload: 3, spread: 0.013, adsMul: 0.35, auto: false, range: 110, pellets: 1, zoom: 1.3, head: 1.5, kick: 0.012, snd: 'pistol', far: [26, 65], best: 18, move: 1.04, kind: 'Carbine', tip: 'Two quick shots per click' },
    minigun: { name: 'Buzzsaw', slot: 'primary', dmg: 9, rate: 22, mag: 150, reload: 3, spread: 0.04, adsMul: 0.7, auto: true, range: 90, pellets: 1, zoom: 1.1, head: 1.2, kick: 0.004, snd: 'smg', far: [20, 55], best: 14, move: 0.8, kind: 'Minigun', tip: 'A storm of bullets. Very heavy to carry' },
    dbarrel: { name: 'Twin Thunder', slot: 'primary', dmg: 12, rate: 3, mag: 2, reload: 3, spread: 0.1, adsMul: 0.85, auto: false, range: 35, pellets: 12, zoom: 1.1, head: 1.2, kick: 0.08, snd: 'shotgun', far: [6, 20], best: 5, kind: 'Double barrel', tip: 'Two giant blasts, then reload' },
    autoshot: { name: 'Street Sweeper', slot: 'primary', dmg: 8, rate: 4, mag: 8, reload: 3, spread: 0.085, adsMul: 0.8, auto: true, range: 40, pellets: 7, zoom: 1.15, head: 1.2, kick: 0.035, snd: 'shotgun', far: [7, 22], best: 6, kind: 'Auto shotgun', tip: 'Hold the trigger for blast after blast' },
    dmr: { name: 'Marksman', slot: 'primary', dmg: 48, rate: 3.2, mag: 10, reload: 3, spread: 0.02, adsMul: 0.1, auto: false, range: 150, pellets: 1, zoom: 2.2, head: 1.8, kick: 0.03, snd: 'revolver', far: [60, 120], best: 28, kind: 'Marksman rifle', tip: 'Fast, accurate single shots' },
    heavysniper: { name: 'Wall Breaker', slot: 'primary', dmg: 150, rate: 0.55, mag: 3, reload: 3, spread: 0.04, adsMul: 0.005, auto: false, range: 180, pellets: 1, zoom: 4, head: 2, kick: 0.09, snd: 'sniper', far: [200, 300], best: 36, move: 0.88, scope: true, kind: 'Heavy sniper', tip: 'One shot knocks out most rivals. Very slow' },
    crossbow: { name: 'Silent Bolt', slot: 'primary', dmg: 150, rate: 1, mag: 1, reload: 3, spread: 0.012, adsMul: 0.2, auto: false, range: 140, pellets: 1, zoom: 1.8, head: 1.6, kick: 0.02, snd: 'bolt', tracer: [0.95, 0.85, 0.5], far: [80, 140], best: 24, kind: 'Crossbow', tip: 'One heavy bolt at a time' },
    laser: { name: 'Sun Beam', slot: 'primary', dmg: 8, rate: 20, mag: 60, reload: 3, spread: 0.002, adsMul: 1, auto: true, range: 120, pellets: 1, zoom: 1.4, head: 1.3, kick: 0.001, snd: 'laser', tracer: [0.4, 1, 1], far: [40, 90], best: 20, kind: 'Laser rifle', tip: 'A steady beam with no recoil' },
    minirockets: { name: 'Hornet', slot: 'primary', proj: 'rocket', speed: 44, blast: 3.6, dmg: 60, rate: 2.5, mag: 4, reload: 3, spread: 0, adsMul: 1, auto: false, range: 120, pellets: 1, zoom: 1.2, head: 1, kick: 0.03, snd: 'rocket', far: [200, 300], best: 20, kind: 'Mini rockets', tip: 'Four small rockets, quick to fire' },
    handcannon: { name: 'Hand Cannon', slot: 'secondary', dmg: 62, rate: 2.4, mag: 5, reload: 3, spread: 0.012, adsMul: 0.4, auto: false, range: 100, pellets: 1, zoom: 1.3, head: 1.6, kick: 0.055, snd: 'revolver', far: [24, 60], best: 15, kind: 'Hand cannon', tip: 'A pistol that hits like a rifle' },
    dualies: { name: 'Twin Sidekicks', slot: 'secondary', dmg: 17, rate: 9.5, mag: 24, reload: 3, spread: 0.03, adsMul: 0.7, auto: true, range: 70, pellets: 1, zoom: 1.1, head: 1.4, kick: 0.012, snd: 'pistol', far: [14, 40], best: 10, kind: 'Dual pistols', tip: 'A pistol in each hand' },
    hammer: { name: 'Big Bonk', slot: 'melee', melee: true, dmg: 115, rate: 0.95, mag: 1, reload: 0, spread: 0, adsMul: 1, auto: true, range: 3.1, pellets: 1, zoom: 1, head: 1, kick: 0, snd: 'punch', far: [9, 9], best: 1.5, move: 0.92, kind: 'Hammer', tip: 'Very slow, very heavy hit' },
    spear: { name: 'Long Poke', slot: 'melee', melee: true, dmg: 58, rate: 1.8, mag: 1, reload: 0, spread: 0, adsMul: 1, auto: true, range: 4.3, pellets: 1, zoom: 1, head: 1, kick: 0, snd: 'slash', far: [9, 9], best: 1.5, kind: 'Spear', tip: 'The longest reach of all' },
    tommy: { name: 'Drum Roll', slot: 'primary', dmg: 15, rate: 12.5, mag: 50, reload: 3, spread: 0.034, adsMul: 0.55, auto: true, range: 85, pellets: 1, zoom: 1.2, head: 1.4, kick: 0.009, snd: 'smg', far: [14, 44], best: 12, kind: 'Drum SMG', tip: 'A 50 round drum that keeps on going' },
    scout: { name: 'Quickscope', slot: 'primary', dmg: 75, rate: 1.5, mag: 6, reload: 3, spread: 0.03, adsMul: 0.02, auto: false, range: 150, pellets: 1, zoom: 2.6, head: 2, kick: 0.04, snd: 'sniper', far: [200, 300], best: 28, move: 1.06, scope: true, kind: 'Scout rifle', tip: 'A light sniper you can run with' },
    flamer: { name: 'Dragon Breath', slot: 'primary', flame: true, dmg: 7, rate: 16, mag: 80, reload: 3, spread: 0.09, adsMul: 0.9, auto: true, range: 11, pellets: 2, zoom: 1.05, head: 1, kick: 0, snd: 'flame', far: [9, 11], best: 5, kind: 'Flamethrower', tip: 'A short cone of fire. Deadly up close' },
    railgun: { name: 'Rail Lance', slot: 'primary', pierce: true, dmg: 95, rate: 0.8, mag: 2, reload: 3, spread: 0.004, adsMul: 0.5, auto: false, range: 170, pellets: 1, zoom: 2, head: 1.6, kick: 0.05, snd: 'rail', tracer: [0.7, 0.5, 1], far: [200, 300], best: 26, kind: 'Railgun', tip: 'One beam that goes through every rival in the line' },
    bouncer: { name: 'Pinball', slot: 'primary', proj: 'bounce', speed: 24, blast: 4.6, dmg: 90, rate: 1.6, mag: 5, reload: 3, spread: 0, adsMul: 1, auto: false, range: 80, pellets: 1, zoom: 1.15, head: 1, kick: 0.04, snd: 'thump', far: [200, 300], best: 14, kind: 'Bounce launcher', tip: 'Grenades that bounce round corners, then burst' },
    plasma: { name: 'Star Spitter', slot: 'primary', proj: 'rocket', glow: [0.45, 1, 0.55], speed: 34, blast: 2.6, dmg: 36, rate: 5, mag: 14, reload: 3, spread: 0, adsMul: 1, auto: true, range: 120, pellets: 1, zoom: 1.2, head: 1, kick: 0.006, snd: 'laser', far: [200, 300], best: 16, kind: 'Plasma gun', tip: 'A stream of glowing bolts that pop on impact' },
    flare: { name: 'Hot Shot', slot: 'secondary', proj: 'lob', burn: 3.5, speed: 30, blast: 3, dmg: 45, rate: 1, mag: 1, reload: 3, spread: 0, adsMul: 1, auto: false, range: 80, pellets: 1, zoom: 1.15, head: 1, kick: 0.04, snd: 'thump', far: [200, 300], best: 12, kind: 'Flare gun', tip: 'One burning flare that leaves a pool of fire' },
    sawedoff: { name: 'Stubby', slot: 'secondary', dmg: 10, rate: 2, mag: 2, reload: 3, spread: 0.11, adsMul: 0.9, auto: false, range: 28, pellets: 8, zoom: 1.1, head: 1.2, kick: 0.07, snd: 'shotgun', far: [5, 16], best: 4, kind: 'Sawed-off', tip: 'A pocket shotgun with two shells' },
    zapper: { name: 'Zap Pistol', slot: 'secondary', dmg: 28, rate: 4.5, mag: 10, reload: 3, spread: 0.004, adsMul: 1, auto: false, range: 100, pellets: 1, zoom: 1.3, head: 1.5, kick: 0.002, snd: 'laser', tracer: [0.4, 1, 1], far: [200, 300], best: 14, kind: 'Laser pistol', tip: 'No recoil and no drop-off at range' },
    axe: { name: 'Chopper', slot: 'melee', melee: true, dmg: 72, rate: 1.7, mag: 1, reload: 0, spread: 0, adsMul: 1, auto: true, range: 2.9, pellets: 1, zoom: 1, head: 1, kick: 0, snd: 'slash', far: [9, 9], best: 1.5, kind: 'Axe', tip: 'A heavy chop' },
    chainsaw: { name: 'Ripper', slot: 'melee', melee: true, dmg: 13, rate: 12, mag: 1, reload: 0, spread: 0, adsMul: 1, auto: true, range: 2.6, pellets: 1, zoom: 1, head: 1, kick: 0, snd: 'saw', far: [9, 9], best: 1.5, move: 0.95, kind: 'Chainsaw', tip: 'Hold click to keep it cutting' },
    // ---- explosive utilities (key 4): hold click to wind up, let go to throw ----
    grenade: { name: 'Boom ball', slot: 'grenade', throw: true, util: 'frag', fuse: 1.7, blast: 6, col: [0.22, 0.42, 0.2], dmg: 120, rate: 1, mag: 1, reload: 3, spread: 0, adsMul: 1, auto: false, range: 0, pellets: 1, zoom: 1, head: 1, kick: 0, snd: 'throw', far: [9, 9], best: 9, kind: 'Grenade', tip: 'Hold click to wind up, let go to throw. The blast launches you' }
  };
  // The other utilities share the grenade's basic numbers and change what happens when they land.
  const UTIL = (o) => Object.assign({}, TR.WEAPONS.grenade, o);
  Object.assign(TR.WEAPONS, {
    impact: UTIL({ name: 'Pop ball', util: 'impact', blast: 4.5, dmg: 85, col: [0.95, 0.4, 0.15], kind: 'Impact grenade', tip: 'Bursts the moment it touches anything' }),
    sticky: UTIL({ name: 'Gum bomb', util: 'sticky', fuse: 3, blast: 5, dmg: 110, col: [0.95, 0.4, 0.75], kind: 'Sticky bomb', tip: 'Sticks to walls, floors and rivals, then bursts' }),
    satchel: UTIL({ name: 'Satchel', util: 'satchel', fuse: 12, blast: 6.5, dmg: 150, col: [0.62, 0.45, 0.24], kind: 'Satchel charge', tip: 'Throw it, then click again to set it off. Great for huge jumps' }),
    dynamite: UTIL({ name: 'Big bang', util: 'frag', fuse: 2.8, blast: 8.5, dmg: 200, col: [0.85, 0.16, 0.14], kind: 'Dynamite', tip: 'A long fuse and a huge blast' }),
    cluster: UTIL({ name: 'Popcorn', util: 'cluster', fuse: 1.4, blast: 4.5, dmg: 70, col: [0.5, 0.52, 0.58], kind: 'Cluster bomb', tip: 'Bursts into six small bombs' }),
    molotov: UTIL({ name: 'Fire bottle', util: 'fire', burn: 6, blast: 3.6, dmg: 32, col: [0.3, 0.55, 0.3], kind: 'Molotov', tip: 'Breaks into a pool of fire that burns for 6 seconds' }),
    mine: UTIL({ name: 'Stepper', util: 'mine', blast: 5, dmg: 140, col: [0.27, 0.3, 0.2], kind: 'Land mine', tip: 'Sits where it lands and bursts when a rival walks by. Two at a time' }),
    flash: UTIL({ name: 'Blinder', util: 'flash', fuse: 1.3, blast: 10, dmg: 0, col: [0.8, 0.82, 0.88], kind: 'Flashbang', tip: 'Blinds rivals for 3 seconds so they cannot shoot. Look away!' }),
    smoke: UTIL({ name: 'Fog ball', util: 'smoke', fuse: 1.3, blast: 4.6, dmg: 0, col: [0.5, 0.55, 0.5], kind: 'Smoke grenade', tip: 'A cloud rivals cannot see through for 8 seconds' }),
    freeze: UTIL({ name: 'Ice ball', util: 'freeze', fuse: 1.5, blast: 6, dmg: 25, col: [0.55, 0.85, 1], kind: 'Freeze grenade', tip: 'Slows every rival in the blast for 4 seconds' }),
    vortex: UTIL({ name: 'Black hole', util: 'vortex', fuse: 1.3, blast: 7, dmg: 80, col: [0.3, 0.14, 0.5], kind: 'Vortex grenade', tip: 'Pulls rivals together, then bursts' })
  });
  TR.PERKS = {
    armor: { name: 'Armor Vest', tip: '+25 max health' },
    runner: { name: 'Light Boots', tip: '+10% move speed' },
    hands: { name: 'Quick Hands', tip: '30% faster reloads' },
    medic: { name: 'Field Medic', tip: 'Health regrows sooner' }
  };
  // Bot levels. "see" is how far away a bot can spot you.
  TR.DIFFS = {
    l1: { name: 'Level 1', tip: 'Dumb bots', react: 1.6, aim: 0.2, turn: 2.4, dmg: 0.3, speed: 4.2, pause: 3.2, see: 22, nade: 0, dodge: 0 },
    l2: { name: 'Level 2', tip: 'Medium', react: 0.95, aim: 0.105, turn: 3.6, dmg: 0.42, speed: 4.9, pause: 2.0, see: 38, nade: 0.5, dodge: 0.5 },
    l3: { name: 'Level 3', tip: 'Smart', react: 0.62, aim: 0.066, turn: 5.4, dmg: 0.58, speed: 5.6, pause: 1.3, see: 55, nade: 1, dodge: 1, smart: 15 }   // smart: 1 stay together, 2 focus fire, 4 cover to reload, 8 grenades at groups (16 hide when hurt and 32 flank were measured and did not help)
  };

  // ---------- gun models ----------
  // Each gun is a list of boxes: [x, y, z, width, height, length, colour, glow]. z runs along the barrel
  // (negative is forward) and y is up. The same boxes draw the gun in your hands, on other players and on the loadout tiles.
  const OL = [0.37, 0.4, 0.27], OD = [0.27, 0.3, 0.2], TN = [0.62, 0.45, 0.24], BK = [0.07, 0.07, 0.085], GM = [0.16, 0.17, 0.2], GY = [0.27, 0.28, 0.32], AC = [1, 0.82, 0.25], LN = [0.45, 0.85, 1];
  TR.GUNS = {
    // bullpup assault rifle: magazine behind the grip, scope on a raised mount, front grip
    rifle: { muzzle: -0.66, hand: 0.02, boxes: [
      [0, 0, 0.2, 0.07, 0.12, 0.46, OL], [0, -0.07, 0.36, 0.068, 0.1, 0.14, OL], [0, -0.025, 0.44, 0.072, 0.2, 0.02, BK],
      [0, -0.15, 0.17, 0.042, 0.2, 0.085, TN], [0, -0.11, 0, 0.048, 0.14, 0.06, OL],
      [0, -0.105, -0.115, 0.028, 0.13, 0.026, OL], [0, -0.17, -0.055, 0.028, 0.026, 0.145, OL],
      [0, 0.005, -0.17, 0.058, 0.085, 0.3, BK], [0, 0.015, -0.44, 0.03, 0.03, 0.26, BK], [0, 0.015, -0.6, 0.042, 0.042, 0.07, BK],
      [0, -0.1, -0.3, 0.04, 0.14, 0.046, OD], [0, 0.068, 0.08, 0.04, 0.018, 0.26, BK],
      [0, 0.125, -0.14, 0.04, 0.04, 0.3, BK], [0, 0.085, -0.02, 0.022, 0.06, 0.03, BK], [0, 0.075, -0.26, 0.022, 0.08, 0.03, BK],
      [0, 0.125, 0.012, 0.03, 0.03, 0.006, LN, 0.6]] },
    // pump shotgun: barrel over a magazine tube, ribbed pump grip, short curved handle
    shotgun: { muzzle: -0.84, hand: 0.16, boxes: [
      [0, 0, -0.04, 0.065, 0.1, 0.3, BK], [0, 0.03, -0.5, 0.04, 0.04, 0.62, GM], [0, -0.022, -0.47, 0.04, 0.04, 0.56, BK],
      [0, -0.03, -0.4, 0.066, 0.075, 0.24, GY], [0, -0.03, -0.33, 0.07, 0.08, 0.016, BK], [0, -0.03, -0.4, 0.07, 0.08, 0.016, BK], [0, -0.03, -0.47, 0.07, 0.08, 0.016, BK],
      [0, 0.004, -0.7, 0.05, 0.095, 0.03, BK], [0, 0.058, -0.79, 0.012, 0.016, 0.016, AC, 0.5],
      [0, -0.03, 0.17, 0.056, 0.085, 0.14, BK], [0, -0.095, 0.25, 0.056, 0.1, 0.09, BK], [0, -0.15, 0.3, 0.056, 0.06, 0.07, BK],
      [0, -0.07, 0.03, 0.02, 0.014, 0.09, BK], [0, -0.055, -0.015, 0.02, 0.04, 0.014, BK]] },
    // heavy sniper rifle: big scope, long barrel with a square muzzle brake, box magazine, bipod
    sniper: { muzzle: -1.1, hand: 0.06, boxes: [
      [0, 0, -0.08, 0.07, 0.1, 0.46, GM], [0, 0.02, -0.43, 0.062, 0.075, 0.24, GY],
      [0, 0.03, -0.36, 0.066, 0.025, 0.03, BK], [0, 0.03, -0.43, 0.066, 0.025, 0.03, BK], [0, 0.03, -0.5, 0.066, 0.025, 0.03, BK],
      [0, 0.02, -0.78, 0.03, 0.03, 0.46, BK], [0, 0.02, -1.05, 0.085, 0.05, 0.09, BK],
      [0, 0.125, -0.08, 0.04, 0.04, 0.26, BK], [0, 0.125, -0.25, 0.058, 0.058, 0.09, BK], [0, 0.125, 0.07, 0.05, 0.05, 0.06, BK], [0, 0.16, -0.07, 0.028, 0.035, 0.03, BK],
      [0, 0.08, -0.02, 0.025, 0.06, 0.025, BK], [0, 0.08, -0.16, 0.025, 0.06, 0.025, BK], [0, 0.125, 0.102, 0.038, 0.038, 0.006, LN, 0.6],
      [0, -0.115, -0.1, 0.05, 0.14, 0.12, BK], [0, -0.1, 0.06, 0.045, 0.13, 0.055, BK],
      [0, -0.005, 0.27, 0.058, 0.085, 0.24, GM], [0, -0.085, 0.3, 0.03, 0.08, 0.03, BK], [0, -0.03, 0.4, 0.066, 0.16, 0.03, BK],
      [-0.055, -0.12, -0.5, 0.018, 0.22, 0.018, BK], [0.055, -0.12, -0.5, 0.018, 0.22, 0.018, BK],
      [-0.055, -0.235, -0.5, 0.03, 0.018, 0.05, BK], [0.055, -0.235, -0.5, 0.03, 0.018, 0.05, BK]] },
    // full-size pistol: long slide, straight grip with panels, hammer at the back
    pistol: { muzzle: -0.28, hand: 0.04, boxes: [
      [0, 0.02, -0.1, 0.045, 0.055, 0.3, BK], [0, 0.02, 0.008, 0.048, 0.04, 0.012, GY], [0, 0.02, 0.03, 0.048, 0.04, 0.012, GY],
      [0, -0.022, -0.085, 0.04, 0.032, 0.25, GM], [0, -0.115, 0.035, 0.044, 0.17, 0.08, BK], [0, -0.115, 0.035, 0.05, 0.12, 0.055, GY],
      [0, -0.075, -0.045, 0.02, 0.012, 0.085, GM], [0, -0.055, -0.085, 0.02, 0.05, 0.012, GM],
      [0, 0.03, 0.065, 0.014, 0.04, 0.022, GM], [0, -0.035, 0.085, 0.03, 0.018, 0.05, GM],
      [0, 0.055, -0.235, 0.012, 0.016, 0.02, AC, 0.5], [0, 0.055, 0.03, 0.03, 0.016, 0.016, BK], [0, -0.205, 0.04, 0.046, 0.014, 0.085, GM]] }
  };
  const SK = [0.96, 0.8, 0.64], BL = [0.24, 0.55, 1], SV = [0.78, 0.8, 0.86], GR = [0.22, 0.42, 0.2];
  // two raised fists (the model includes both arms, so no extra hand is drawn)
  TR.GUNS.fists = { muzzle: -0.3, hand: 0, noHand: true, boxes: [
    [0, -0.02, -0.14, 0.1, 0.1, 0.12, SK], [0.01, -0.08, 0.16, 0.11, 0.11, 0.5, BL],
    [-0.46, -0.02, -0.14, 0.1, 0.1, 0.12, SK], [-0.47, -0.08, 0.16, 0.11, 0.11, 0.5, BL]] };
  // Butterfly knife, modelled on a real one: a long blade whose belly sweeps up to the point, a bright ground edge
  // and a dark fuller, then two skeleton handles (black, drilled with holes) on pivot pins, closed by a latch at the end.
  const STEEL = [0.7, 0.76, 0.88], EDGE = [0.93, 0.95, 1.0], DARKST = [0.34, 0.38, 0.48];
  TR.GUNS.balisong = { muzzle: -0.38, hand: 0.07, pose: [0.28, 1.12, -0.02, -0.03, 1.7], boxes: [
    // blade, base to tip
    [0, 0.0, -0.03, 0.012, 0.036, 0.06, DARKST],
    [0, -0.002, -0.095, 0.01, 0.05, 0.07, STEEL], [0, 0.002, -0.165, 0.01, 0.052, 0.07, STEEL], [0, 0.011, -0.228, 0.01, 0.046, 0.056, STEEL],
    [0, 0.023, -0.28, 0.01, 0.036, 0.048, STEEL], [0, 0.036, -0.322, 0.01, 0.025, 0.036, STEEL], [0, 0.047, -0.352, 0.01, 0.014, 0.026, STEEL],
    // ground cutting edge along the belly
    [0, -0.024, -0.095, 0.006, 0.008, 0.07, EDGE], [0, -0.021, -0.165, 0.006, 0.008, 0.07, EDGE], [0, -0.009, -0.228, 0.006, 0.008, 0.056, EDGE],
    [0, 0.007, -0.28, 0.006, 0.008, 0.048, EDGE], [0, 0.025, -0.322, 0.006, 0.008, 0.036, EDGE],
    // fuller (the groove along the blade)
    [0, 0.008, -0.13, 0.012, 0.007, 0.13, DARKST], [0, 0.018, -0.225, 0.012, 0.006, 0.05, DARKST],
    // two handles with a slit between them
    [0, 0.015, 0.1, 0.026, 0.022, 0.2, BK], [0, -0.015, 0.1, 0.026, 0.022, 0.2, BK], [0, 0, 0.1, 0.012, 0.008, 0.19, DARKST],
    // drilled holes
    [0, 0.015, 0.045, 0.028, 0.01, 0.016, GY], [0, 0.015, 0.085, 0.028, 0.01, 0.016, GY], [0, 0.015, 0.125, 0.028, 0.01, 0.016, GY], [0, 0.015, 0.165, 0.028, 0.01, 0.016, GY],
    [0, -0.015, 0.045, 0.028, 0.01, 0.016, GY], [0, -0.015, 0.085, 0.028, 0.01, 0.016, GY], [0, -0.015, 0.125, 0.028, 0.01, 0.016, GY], [0, -0.015, 0.165, 0.028, 0.01, 0.016, GY],
    // pivot pins and latch
    [0, 0.015, 0.008, 0.032, 0.013, 0.013, SV], [0, -0.015, 0.008, 0.032, 0.013, 0.013, SV], [0, 0, 0.207, 0.022, 0.03, 0.014, SV]] };
  // round green grenade with a cap and safety lever
  TR.GUNS.grenade = { muzzle: -0.1, hand: 0.0, boxes: [
    [0, 0.0, -0.06, 0.1, 0.12, 0.1, GR], [0, 0.0, -0.06, 0.106, 0.03, 0.106, AC, 0.3],
    [0, 0.075, -0.06, 0.05, 0.035, 0.05, GM], [0.035, 0.05, -0.06, 0.02, 0.1, 0.035, GY], [-0.035, 0.105, -0.06, 0.04, 0.04, 0.012, SV]] };
  const WD = [0.52, 0.34, 0.18];
  TR.GUNS.smg = { muzzle: -0.4, hand: 0.06, boxes: [
    [0, 0, -0.06, 0.065, 0.09, 0.34, GM], [0, 0.01, -0.3, 0.035, 0.035, 0.16, BK], [0, -0.14, -0.08, 0.04, 0.2, 0.06, BK],
    [0, -0.1, 0.06, 0.045, 0.13, 0.055, BK], [0, 0.02, 0.22, 0.02, 0.02, 0.22, GY], [0, -0.02, 0.33, 0.03, 0.11, 0.02, GY],
    [0, 0.06, -0.05, 0.02, 0.03, 0.12, BK], [0, 0.06, -0.2, 0.012, 0.02, 0.016, AC, 0.5]] };
  TR.GUNS.burst = { muzzle: -0.66, hand: 0.06, boxes: [
    [0, 0, -0.08, 0.062, 0.09, 0.42, GY], [0, 0, -0.36, 0.058, 0.07, 0.2, BK], [0, 0.01, -0.54, 0.028, 0.028, 0.18, BK],
    [0, -0.13, -0.1, 0.04, 0.18, 0.07, BK], [0, -0.1, 0.06, 0.045, 0.13, 0.055, BK], [0, -0.01, 0.26, 0.05, 0.08, 0.26, GY], [0, -0.03, 0.4, 0.056, 0.14, 0.025, BK],
    [0, 0.07, -0.1, 0.022, 0.035, 0.22, BK], [0, 0, -0.08, 0.066, 0.015, 0.3, LN, 0.3]] };
  TR.GUNS.lmg = { muzzle: -0.78, hand: 0.1, boxes: [
    [0, 0, -0.05, 0.08, 0.12, 0.5, GM], [0, 0.02, -0.52, 0.04, 0.04, 0.46, BK], [0, 0.02, -0.4, 0.06, 0.06, 0.2, GY],
    [0, -0.13, -0.1, 0.12, 0.14, 0.14, OD], [0.066, -0.03, -0.1, 0.03, 0.03, 0.08, AC, 0.2], [0, 0.09, -0.1, 0.02, 0.03, 0.16, BK],
    [0, -0.11, 0.1, 0.045, 0.13, 0.055, BK], [0, -0.01, 0.32, 0.06, 0.1, 0.24, BK], [0, -0.04, -0.6, 0.05, 0.02, 0.16, BK]] };
  // rocket launcher: long tube with a fat rocket in the front
  TR.GUNS.rpg = { muzzle: -0.88, hand: 0.0, boxes: [
    [0, 0.02, -0.1, 0.07, 0.07, 0.8, OD], [0, 0.02, 0.1, 0.078, 0.078, 0.2, WD], [0, 0.02, 0.33, 0.1, 0.1, 0.08, GM], [0, 0.02, -0.5, 0.086, 0.086, 0.04, GM],
    [0, 0.02, -0.6, 0.11, 0.11, 0.16, GR], [0, 0.02, -0.74, 0.07, 0.07, 0.12, GR], [0, 0.02, -0.83, 0.035, 0.035, 0.06, GR],
    [0, -0.09, -0.02, 0.045, 0.14, 0.055, WD], [0, -0.085, -0.25, 0.04, 0.12, 0.05, WD], [0, 0.09, -0.15, 0.02, 0.07, 0.03, BK]] };
  // grenade launcher: short fat barrel with a round drum
  TR.GUNS.launcher = { muzzle: -0.56, hand: 0.1, boxes: [
    [0, 0.02, -0.32, 0.1, 0.1, 0.4, GM], [0, 0.02, -0.52, 0.115, 0.115, 0.04, BK], [0, -0.01, -0.04, 0.15, 0.15, 0.16, GY], [0, -0.01, -0.04, 0.156, 0.04, 0.166, AC, 0.3],
    [0, 0, 0.1, 0.07, 0.1, 0.16, GM], [0, -0.01, 0.3, 0.05, 0.07, 0.26, BK], [0, -0.03, 0.43, 0.06, 0.14, 0.03, BK],
    [0, -0.11, 0.1, 0.045, 0.13, 0.055, BK], [0, -0.1, -0.22, 0.04, 0.12, 0.05, BK], [0, 0.1, -0.1, 0.02, 0.06, 0.02, BK]] };
  TR.GUNS.revolver = { muzzle: -0.35, hand: 0.06, boxes: [
    [0, 0.02, -0.2, 0.035, 0.045, 0.26, SV], [0, 0, -0.03, 0.075, 0.075, 0.09, GM], [0, 0, 0, 0.04, 0.06, 0.2, SV],
    [0, -0.1, 0.07, 0.045, 0.14, 0.065, WD], [0, 0.045, 0.09, 0.014, 0.03, 0.02, GM], [0, 0.052, -0.31, 0.012, 0.018, 0.018, AC, 0.5]] };
  TR.GUNS.uzi = { muzzle: -0.28, hand: 0.02, boxes: [
    [0, 0, -0.06, 0.06, 0.09, 0.26, BK], [0, 0, -0.22, 0.03, 0.03, 0.08, GM], [0, -0.14, 0, 0.045, 0.24, 0.06, BK],
    [0, 0.055, -0.06, 0.02, 0.02, 0.2, GM], [0, 0.07, -0.16, 0.012, 0.016, 0.016, AC, 0.5]] };
  TR.GUNS.bat = { muzzle: -0.5, hand: 0.1, pose: [0.55, 0.3, 0, 0], boxes: [
    [0, -0.02, 0.08, 0.03, 0.03, 0.24, WD], [0, -0.02, -0.22, 0.05, 0.05, 0.4, WD], [0, -0.02, -0.45, 0.058, 0.058, 0.08, WD],
    [0, -0.02, 0.12, 0.034, 0.034, 0.1, BK], [0, -0.02, 0.21, 0.045, 0.045, 0.03, WD]] };
  TR.GUNS.katana = { muzzle: -0.84, hand: 0.1, pose: [0.5, 0.35, 0, 0], boxes: [
    [0, -0.01, 0.1, 0.028, 0.035, 0.22, BK], [0, -0.01, 0.06, 0.03, 0.037, 0.02, AC, 0.3], [0, -0.01, 0.14, 0.03, 0.037, 0.02, AC, 0.3],
    [0, -0.01, -0.02, 0.07, 0.07, 0.015, AC, 0.3], [0, -0.01, -0.4, 0.01, 0.04, 0.74, SV], [0, -0.02, -0.8, 0.01, 0.025, 0.08, SV]] };
  // ---- more weapons ----
  const RD = [1, 0.32, 0.22];
  // heavy rifle: wooden furniture and a long curved magazine
  TR.GUNS.heavyrifle = { muzzle: -0.72, hand: 0.06, boxes: [
    [0, 0, -0.08, 0.065, 0.1, 0.44, GM], [0, 0.005, -0.4, 0.052, 0.065, 0.22, WD], [0, 0.02, -0.6, 0.028, 0.028, 0.2, BK], [0, 0.02, -0.69, 0.04, 0.04, 0.045, BK],
    [0, 0.058, -0.45, 0.02, 0.02, 0.3, BK], [0, -0.14, -0.1, 0.042, 0.2, 0.08, TN], [0, -0.235, -0.135, 0.042, 0.09, 0.07, TN],
    [0, -0.1, 0.07, 0.045, 0.13, 0.055, WD], [0, -0.01, 0.28, 0.05, 0.08, 0.26, WD], [0, -0.04, 0.42, 0.056, 0.13, 0.025, BK],
    [0, 0.075, -0.02, 0.016, 0.03, 0.02, BK], [0, 0.07, -0.62, 0.012, 0.045, 0.014, BK]] };
  // short carbine with a red dot sight and a wire stock
  TR.GUNS.carbine = { muzzle: -0.56, hand: 0.06, boxes: [
    [0, 0, -0.08, 0.062, 0.09, 0.38, BK], [0, 0, -0.32, 0.056, 0.066, 0.16, GY], [0, 0.01, -0.46, 0.028, 0.028, 0.16, BK],
    [0, -0.13, -0.1, 0.04, 0.18, 0.065, GY], [0, -0.1, 0.06, 0.045, 0.13, 0.055, BK], [0, 0.0, 0.22, 0.025, 0.025, 0.22, GY], [0, -0.03, 0.33, 0.04, 0.12, 0.022, BK],
    [0, 0.08, -0.1, 0.03, 0.045, 0.07, BK], [0, 0.085, -0.064, 0.02, 0.02, 0.006, RD, 0.8], [0, 0, -0.08, 0.066, 0.014, 0.26, AC, 0.3]] };
  // minigun: four barrels held by rings, an ammo box underneath and a carry handle
  TR.GUNS.minigun = { muzzle: -0.8, hand: 0.14, boxes: [
    [-0.028, 0.03, -0.5, 0.024, 0.024, 0.56, GY], [0.028, 0.03, -0.5, 0.024, 0.024, 0.56, GY], [-0.028, -0.026, -0.5, 0.024, 0.024, 0.56, GY], [0.028, -0.026, -0.5, 0.024, 0.024, 0.56, GY],
    [0, 0.002, -0.3, 0.1, 0.1, 0.03, BK], [0, 0.002, -0.6, 0.1, 0.1, 0.03, BK], [0, 0.002, -0.77, 0.09, 0.09, 0.03, BK],
    [0, 0, -0.02, 0.12, 0.13, 0.36, GM], [0, 0.1, -0.05, 0.02, 0.03, 0.2, BK], [0, 0.08, 0.04, 0.02, 0.04, 0.02, BK], [0, 0.08, -0.14, 0.02, 0.04, 0.02, BK],
    [0, -0.14, -0.02, 0.13, 0.15, 0.2, OD], [0.07, -0.03, -0.02, 0.03, 0.03, 0.1, AC, 0.2],
    [0, -0.08, 0.22, 0.045, 0.14, 0.055, BK], [0, 0, 0.2, 0.08, 0.08, 0.1, BK]] };
  // double-barrel shotgun: two barrels side by side on a wooden stock
  TR.GUNS.dbarrel = { muzzle: -0.72, hand: 0.14, boxes: [
    [-0.022, 0.02, -0.4, 0.04, 0.04, 0.6, GM], [0.022, 0.02, -0.4, 0.04, 0.04, 0.6, GM], [0, 0.045, -0.4, 0.012, 0.01, 0.56, BK],
    [0, 0, -0.04, 0.09, 0.09, 0.16, GY], [0, -0.03, -0.35, 0.08, 0.05, 0.24, WD],
    [0, -0.03, 0.16, 0.056, 0.085, 0.16, WD], [0, -0.09, 0.27, 0.056, 0.1, 0.1, WD], [0, -0.13, 0.36, 0.056, 0.1, 0.06, WD],
    [0, -0.065, 0.02, 0.02, 0.014, 0.08, BK], [0, 0.055, -0.68, 0.012, 0.014, 0.014, AC, 0.5]] };
  // automatic shotgun with a drum
  TR.GUNS.autoshot = { muzzle: -0.78, hand: 0.14, boxes: [
    [0, 0, -0.04, 0.07, 0.11, 0.34, GM], [0, 0.03, -0.48, 0.045, 0.045, 0.56, BK], [0, -0.025, -0.42, 0.04, 0.04, 0.44, GY], [0, -0.005, -0.36, 0.066, 0.09, 0.2, BK],
    [0, -0.13, -0.06, 0.13, 0.14, 0.13, GY], [0, -0.13, -0.06, 0.136, 0.04, 0.136, AC, 0.3],
    [0, -0.1, 0.1, 0.045, 0.13, 0.055, BK], [0, -0.01, 0.3, 0.05, 0.08, 0.26, BK], [0, -0.04, 0.44, 0.056, 0.13, 0.025, BK], [0, 0.065, -0.72, 0.012, 0.02, 0.014, AC, 0.5]] };
  // marksman rifle: wooden body, medium scope
  TR.GUNS.dmr = { muzzle: -0.9, hand: 0.06, boxes: [
    [0, 0, -0.08, 0.064, 0.095, 0.46, TN], [0, 0.01, -0.42, 0.05, 0.06, 0.26, TN], [0, 0.015, -0.7, 0.026, 0.026, 0.34, BK], [0, 0.015, -0.87, 0.04, 0.04, 0.06, BK],
    [0, 0.11, -0.1, 0.045, 0.045, 0.3, BK], [0, 0.11, -0.27, 0.055, 0.055, 0.05, BK], [0, 0.11, 0.06, 0.05, 0.05, 0.04, BK],
    [0, 0.07, -0.02, 0.022, 0.05, 0.025, BK], [0, 0.07, -0.18, 0.022, 0.05, 0.025, BK], [0, 0.11, 0.083, 0.034, 0.034, 0.006, LN, 0.6],
    [0, -0.11, -0.1, 0.045, 0.13, 0.09, BK], [0, -0.1, 0.07, 0.045, 0.13, 0.055, BK], [0, -0.01, 0.28, 0.05, 0.085, 0.26, TN], [0, -0.035, 0.42, 0.058, 0.14, 0.025, BK]] };
  // heavy sniper: thick barrel, huge muzzle brake, big scope, bipod
  TR.GUNS.heavysniper = { muzzle: -1.25, hand: 0.06, boxes: [
    [0, 0, -0.08, 0.08, 0.11, 0.5, OD], [0, 0.02, -0.45, 0.066, 0.08, 0.26, GM], [0, 0.02, -0.86, 0.036, 0.036, 0.58, BK], [0, 0.02, -1.19, 0.1, 0.06, 0.11, BK],
    [0, 0.135, -0.08, 0.048, 0.048, 0.32, BK], [0, 0.135, -0.27, 0.066, 0.066, 0.1, BK], [0, 0.135, 0.09, 0.056, 0.056, 0.06, BK],
    [0, 0.085, -0.02, 0.025, 0.06, 0.025, BK], [0, 0.085, -0.18, 0.025, 0.06, 0.025, BK], [0, 0.135, 0.122, 0.044, 0.044, 0.006, LN, 0.6],
    [0, -0.13, -0.1, 0.056, 0.16, 0.14, BK], [0, -0.1, 0.07, 0.045, 0.13, 0.055, BK], [0, -0.005, 0.3, 0.06, 0.09, 0.28, OD], [0, -0.03, 0.45, 0.07, 0.17, 0.03, BK],
    [-0.06, -0.13, -0.6, 0.018, 0.24, 0.018, BK], [0.06, -0.13, -0.6, 0.018, 0.24, 0.018, BK]] };
  // crossbow: wooden rail, two limbs with a string, a golden bolt on top
  TR.GUNS.crossbow = { muzzle: -0.6, hand: 0.08, boxes: [
    [0, 0, -0.05, 0.05, 0.06, 0.7, WD], [-0.13, 0, -0.36, 0.2, 0.03, 0.04, BK], [0.13, 0, -0.36, 0.2, 0.03, 0.04, BK],
    [-0.24, 0, -0.32, 0.03, 0.03, 0.08, BK], [0.24, 0, -0.32, 0.03, 0.03, 0.08, BK], [0, 0.005, -0.2, 0.46, 0.008, 0.008, SV],
    [0, 0.04, -0.32, 0.014, 0.014, 0.5, AC, 0.2], [0, 0.04, -0.58, 0.03, 0.03, 0.05, SV],
    [0, -0.1, 0.08, 0.045, 0.13, 0.055, BK], [0, -0.02, 0.33, 0.05, 0.1, 0.1, WD], [0, 0.09, -0.02, 0.035, 0.035, 0.16, BK], [0, 0.06, -0.02, 0.02, 0.03, 0.03, BK]] };
  // laser rifle: silver shell with glowing strips, emitter rings and an energy cell
  TR.GUNS.laser = { muzzle: -0.62, hand: 0.06, boxes: [
    [0, 0, -0.08, 0.07, 0.11, 0.44, SV], [0, 0, -0.4, 0.06, 0.07, 0.2, GM], [0, 0, -0.52, 0.08, 0.08, 0.03, LN, 0.8], [0, 0, -0.57, 0.05, 0.05, 0.08, GM], [0, 0, -0.615, 0.03, 0.03, 0.02, LN, 1],
    [0, -0.11, -0.08, 0.05, 0.12, 0.12, LN, 0.6], [0, 0, -0.1, 0.074, 0.016, 0.36, LN, 0.5],
    [0, -0.1, 0.08, 0.045, 0.13, 0.055, BK], [0, -0.01, 0.28, 0.05, 0.07, 0.24, SV], [0, -0.03, 0.41, 0.056, 0.13, 0.025, GM], [0, 0.07, -0.1, 0.02, 0.03, 0.24, GM]] };
  // mini rocket pod: four tubes with red rocket tips
  TR.GUNS.minirockets = { muzzle: -0.56, hand: 0.02, boxes: [
    [-0.04, 0.05, -0.2, 0.07, 0.07, 0.6, GM], [0.04, 0.05, -0.2, 0.07, 0.07, 0.6, GM], [-0.04, -0.03, -0.2, 0.07, 0.07, 0.6, GM], [0.04, -0.03, -0.2, 0.07, 0.07, 0.6, GM],
    [-0.04, 0.05, -0.52, 0.04, 0.04, 0.06, RD, 0.4], [0.04, 0.05, -0.52, 0.04, 0.04, 0.06, RD, 0.4], [-0.04, -0.03, -0.52, 0.04, 0.04, 0.06, RD, 0.4], [0.04, -0.03, -0.52, 0.04, 0.04, 0.06, RD, 0.4],
    [0, 0.01, -0.3, 0.165, 0.165, 0.04, AC, 0.3], [0, -0.13, 0.02, 0.045, 0.14, 0.055, BK], [0, 0.01, 0.14, 0.14, 0.14, 0.06, BK], [0, 0.12, -0.1, 0.02, 0.06, 0.03, BK]] };
  // hand cannon: a big silver slide on a black grip
  TR.GUNS.handcannon = { muzzle: -0.36, hand: 0.04, boxes: [
    [0, 0.02, -0.13, 0.055, 0.07, 0.38, SV], [0, -0.03, -0.1, 0.048, 0.04, 0.3, GM], [0, -0.125, 0.04, 0.05, 0.18, 0.085, BK],
    [0, -0.08, -0.05, 0.02, 0.012, 0.09, GM], [0, -0.06, -0.09, 0.02, 0.05, 0.012, GM],
    [0, 0.062, -0.3, 0.012, 0.016, 0.02, AC, 0.5], [0, 0.062, 0.04, 0.03, 0.016, 0.016, BK], [0, -0.22, 0.045, 0.052, 0.014, 0.09, GM], [0, 0.02, -0.325, 0.06, 0.075, 0.02, GM]] };
  // dual pistols: the same pistol twice, the second one in the left hand (its arm is part of the model)
  TR.GUNS.dualies = { muzzle: -0.28, hand: 0.04, boxes: TR.GUNS.pistol.boxes.concat(
    TR.GUNS.pistol.boxes.map((a) => [a[0] - 0.42].concat(a.slice(1))),
    [[-0.408, -0.11, 0.06, 0.07, 0.1, 0.095, SK], [-0.35, -0.19, 0.34, 0.11, 0.11, 0.5, BL]]) };
  // sledgehammer: long handle, big steel head
  TR.GUNS.hammer = { muzzle: -0.5, hand: 0.1, pose: [0.55, 0.3, 0, 0], boxes: [
    [0, -0.02, -0.1, 0.03, 0.03, 0.62, WD], [0, -0.02, 0.14, 0.034, 0.034, 0.12, BK], [0, -0.02, 0.22, 0.045, 0.045, 0.03, GM],
    [0, -0.02, -0.44, 0.12, 0.2, 0.13, GM], [0, 0.085, -0.44, 0.126, 0.03, 0.136, SV], [0, -0.125, -0.44, 0.126, 0.03, 0.136, SV], [0, -0.02, -0.44, 0.126, 0.04, 0.136, AC, 0.3]] };
  // spear: long shaft, leaf-shaped steel head, red tassel
  TR.GUNS.spear = { muzzle: -1.1, hand: 0.2, pose: [0.3, 0.2, 0, 0], boxes: [
    [0, -0.01, -0.3, 0.024, 0.024, 1.3, WD], [0, -0.01, 0.1, 0.028, 0.028, 0.1, BK], [0, -0.01, -0.75, 0.03, 0.03, 0.05, AC, 0.3],
    [0, -0.01, -0.86, 0.012, 0.07, 0.14, SV], [0, -0.01, -0.97, 0.012, 0.045, 0.1, SV], [0, -0.01, -1.05, 0.012, 0.02, 0.07, SV], [0, -0.05, -0.76, 0.02, 0.06, 0.02, [0.85, 0.16, 0.18]]] };
  // ---- even more weapons ----
  const PG = [0.45, 1, 0.55], VI = [0.65, 0.45, 1], OR = [0.95, 0.5, 0.12];
  // drum SMG: finned barrel, round drum, wooden stock and grips
  TR.GUNS.tommy = { muzzle: -0.62, hand: 0.08, boxes: [
    [0, 0, -0.06, 0.065, 0.09, 0.36, GM], [0, 0.01, -0.4, 0.034, 0.034, 0.36, BK], [0, 0.01, -0.3, 0.05, 0.05, 0.02, GY], [0, 0.01, -0.36, 0.05, 0.05, 0.02, GY], [0, 0.01, -0.42, 0.05, 0.05, 0.02, GY], [0, 0.01, -0.58, 0.046, 0.046, 0.05, BK],
    [0, -0.13, -0.1, 0.1, 0.16, 0.16, GY], [0, -0.13, -0.1, 0.106, 0.05, 0.166, BK],
    [0, -0.1, 0.08, 0.045, 0.13, 0.055, WD], [0, -0.09, -0.26, 0.04, 0.11, 0.05, WD], [0, -0.02, 0.3, 0.05, 0.09, 0.26, WD], [0, -0.05, 0.43, 0.056, 0.13, 0.025, BK], [0, 0.06, -0.02, 0.014, 0.025, 0.02, BK]] };
  // scout rifle: slim green body, thin barrel, small scope, skeleton stock
  TR.GUNS.scout = { muzzle: -0.92, hand: 0.06, boxes: [
    [0, 0, -0.06, 0.056, 0.08, 0.4, OL], [0, 0.012, -0.36, 0.046, 0.05, 0.22, OL], [0, 0.015, -0.66, 0.024, 0.024, 0.42, BK], [0, 0.015, -0.89, 0.034, 0.034, 0.05, BK],
    [0, 0.1, -0.08, 0.04, 0.04, 0.26, BK], [0, 0.1, -0.23, 0.05, 0.05, 0.05, BK], [0, 0.1, 0.06, 0.046, 0.046, 0.04, BK], [0, 0.062, -0.02, 0.02, 0.045, 0.022, BK], [0, 0.062, -0.16, 0.02, 0.045, 0.022, BK], [0, 0.1, 0.083, 0.032, 0.032, 0.006, LN, 0.6],
    [0, -0.09, -0.1, 0.04, 0.1, 0.08, BK],
    [0, -0.1, 0.07, 0.042, 0.13, 0.05, OL], [0, 0.0, 0.26, 0.02, 0.02, 0.28, BK], [0, -0.06, 0.26, 0.02, 0.02, 0.24, BK], [0, -0.03, 0.4, 0.05, 0.12, 0.025, BK], [0.04, 0.03, 0.06, 0.04, 0.02, 0.02, SV]] };
  // flamethrower: a red fuel tank under a long nozzle with a pilot flame
  TR.GUNS.flamer = { muzzle: -0.7, hand: 0.14, boxes: [
    [0, 0, -0.1, 0.06, 0.08, 0.5, GM], [0, 0.01, -0.5, 0.036, 0.036, 0.34, BK], [0, 0.01, -0.67, 0.06, 0.06, 0.06, GY], [0, -0.035, -0.66, 0.016, 0.03, 0.016, AC, 1],
    [0, -0.13, -0.1, 0.11, 0.13, 0.3, RD], [0, -0.13, -0.1, 0.116, 0.03, 0.31, AC, 0.2], [0, -0.13, 0.065, 0.06, 0.06, 0.03, GY],
    [0, -0.06, -0.36, 0.02, 0.02, 0.2, GY], [0, -0.1, 0.14, 0.045, 0.13, 0.055, BK], [0, -0.09, -0.4, 0.04, 0.11, 0.05, BK], [0, 0.0, 0.26, 0.05, 0.07, 0.2, GM], [0, -0.03, 0.37, 0.056, 0.12, 0.025, BK]] };
  // railgun: two silver rails around a glowing core, held by three clamps
  TR.GUNS.railgun = { muzzle: -0.95, hand: 0.06, boxes: [
    [0, 0, -0.05, 0.075, 0.11, 0.42, GM], [0, 0.045, -0.58, 0.03, 0.022, 0.7, SV], [0, -0.025, -0.58, 0.03, 0.022, 0.7, SV], [0, 0.01, -0.58, 0.016, 0.03, 0.66, VI, 1],
    [0, 0.01, -0.34, 0.06, 0.1, 0.03, BK], [0, 0.01, -0.58, 0.06, 0.1, 0.03, BK], [0, 0.01, -0.82, 0.06, 0.1, 0.03, BK],
    [0, -0.11, -0.06, 0.05, 0.12, 0.12, VI, 0.6],
    [0, 0.09, -0.06, 0.03, 0.04, 0.2, BK], [0, 0.09, 0.045, 0.024, 0.024, 0.006, LN, 0.6],
    [0, -0.1, 0.1, 0.045, 0.13, 0.055, BK], [0, -0.01, 0.3, 0.05, 0.08, 0.24, GM], [0, -0.03, 0.43, 0.056, 0.14, 0.025, BK]] };
  // bounce launcher: a fat blue barrel with yellow rings
  TR.GUNS.bouncer = { muzzle: -0.6, hand: 0.1, boxes: [
    [0, 0.02, -0.34, 0.11, 0.11, 0.44, [0.25, 0.45, 0.9]], [0, 0.02, -0.56, 0.125, 0.125, 0.04, AC, 0.3], [0, 0.02, -0.3, 0.116, 0.116, 0.04, AC, 0.3],
    [0, -0.01, -0.04, 0.13, 0.13, 0.16, GY],
    [0, 0, 0.1, 0.07, 0.1, 0.16, GM], [0, -0.01, 0.3, 0.05, 0.07, 0.26, BK], [0, -0.03, 0.43, 0.06, 0.14, 0.03, BK],
    [0, -0.11, 0.1, 0.045, 0.13, 0.055, BK], [0, -0.1, -0.22, 0.04, 0.12, 0.05, BK], [0, 0.1, -0.1, 0.02, 0.06, 0.02, BK]] };
  // plasma gun: dark shell, a glowing green chamber and an energy tube on top
  TR.GUNS.plasma = { muzzle: -0.58, hand: 0.06, boxes: [
    [0, 0, -0.06, 0.08, 0.12, 0.36, [0.2, 0.24, 0.3]], [0, 0, -0.34, 0.1, 0.1, 0.16, [0.2, 0.24, 0.3]], [0, 0, -0.46, 0.07, 0.07, 0.1, PG, 0.9], [0, 0, -0.54, 0.11, 0.11, 0.03, GM],
    [0, 0.075, -0.1, 0.05, 0.05, 0.2, PG, 0.7],
    [0, -0.1, 0.08, 0.045, 0.13, 0.055, BK], [0, -0.01, 0.26, 0.05, 0.07, 0.22, GM], [0, -0.03, 0.38, 0.056, 0.13, 0.025, BK], [0, -0.09, -0.2, 0.04, 0.1, 0.05, BK]] };
  // flare gun: a short fat orange pistol
  TR.GUNS.flare = { muzzle: -0.26, hand: 0.04, boxes: [
    [0, 0.02, -0.1, 0.07, 0.075, 0.26, OR], [0, 0.02, -0.24, 0.08, 0.085, 0.03, BK], [0, -0.02, -0.02, 0.05, 0.04, 0.12, GM],
    [0, -0.115, 0.035, 0.046, 0.17, 0.08, BK], [0, -0.075, -0.045, 0.02, 0.012, 0.085, GM], [0, -0.055, -0.085, 0.02, 0.05, 0.012, GM], [0, 0.03, 0.05, 0.014, 0.04, 0.022, GM]] };
  // sawed-off shotgun: two short barrels on a pistol grip
  TR.GUNS.sawedoff = { muzzle: -0.36, hand: 0.06, boxes: [
    [-0.02, 0.02, -0.18, 0.036, 0.036, 0.34, GM], [0.02, 0.02, -0.18, 0.036, 0.036, 0.34, GM], [0, 0, 0.0, 0.08, 0.08, 0.12, GY], [0, -0.03, -0.16, 0.07, 0.04, 0.16, WD],
    [0, -0.08, 0.09, 0.05, 0.12, 0.07, WD], [0, -0.14, 0.13, 0.05, 0.06, 0.06, WD], [0, -0.06, 0.02, 0.02, 0.012, 0.07, BK]] };
  // laser pistol: silver shell, glowing strip and emitter ring
  TR.GUNS.zapper = { muzzle: -0.3, hand: 0.04, boxes: [
    [0, 0.02, -0.08, 0.05, 0.07, 0.26, SV], [0, 0.02, -0.23, 0.035, 0.035, 0.06, GM], [0, 0.02, -0.27, 0.05, 0.05, 0.016, LN, 1], [0, 0.02, -0.08, 0.054, 0.016, 0.2, LN, 0.6],
    [0, -0.115, 0.035, 0.044, 0.17, 0.08, BK], [0, -0.03, 0.02, 0.04, 0.04, 0.1, LN, 0.5],
    [0, -0.075, -0.045, 0.02, 0.012, 0.085, GM], [0, 0.07, -0.02, 0.016, 0.02, 0.06, GM]] };
  // axe: wooden handle, dark head with a bright edge
  TR.GUNS.axe = { muzzle: -0.5, hand: 0.1, pose: [0.55, 0.3, 0, 0], boxes: [
    [0, -0.02, -0.08, 0.03, 0.03, 0.56, WD], [0, -0.02, 0.16, 0.034, 0.034, 0.1, BK],
    [0, 0.04, -0.33, 0.02, 0.16, 0.1, GM], [0, 0.11, -0.33, 0.014, 0.05, 0.16, SV], [0, 0.14, -0.33, 0.008, 0.02, 0.18, EDGE], [0, -0.05, -0.33, 0.026, 0.05, 0.07, GM]] };
  // chainsaw: orange engine, long bar with a dark chain, two handles
  TR.GUNS.chainsaw = { muzzle: -0.7, hand: 0.2, boxes: [
    [0, 0, 0.02, 0.11, 0.14, 0.3, OR], [0, 0, -0.4, 0.02, 0.08, 0.56, SV], [0, 0.045, -0.4, 0.026, 0.014, 0.56, BK], [0, -0.045, -0.4, 0.026, 0.014, 0.56, BK], [0, 0, -0.69, 0.026, 0.07, 0.02, BK],
    [0, 0.11, 0.0, 0.03, 0.03, 0.22, BK], [0, 0.085, -0.1, 0.03, 0.04, 0.03, BK], [0, 0.085, 0.1, 0.03, 0.04, 0.03, BK], [0, -0.02, 0.22, 0.04, 0.1, 0.1, BK], [0.06, 0.03, 0.05, 0.02, 0.03, 0.03, AC], [0, 0, -0.14, 0.114, 0.05, 0.03, GM]] };
  // ---- explosive utilities ----
  const PK = [0.95, 0.4, 0.75], ICE = [0.55, 0.85, 1], GLS = [0.3, 0.55, 0.3], FLM = [1, 0.6, 0.15];
  const studs = (c, s, g) => [[0, s, -0.06, 0.04, 0.03, 0.04, c, g], [0, -s, -0.06, 0.04, 0.03, 0.04, c, g], [0, 0, -0.06 - s, 0.04, 0.04, 0.03, c, g], [0, 0, -0.06 + s, 0.04, 0.04, 0.03, c, g], [s, 0, -0.06, 0.03, 0.04, 0.04, c, g], [-s, 0, -0.06, 0.03, 0.04, 0.04, c, g]];
  TR.GUNS.impact = { muzzle: -0.1, hand: 0, boxes: [[0, 0, -0.06, 0.11, 0.11, 0.11, OR]].concat(studs(GM, 0.065, 0)) };
  TR.GUNS.sticky = { muzzle: -0.1, hand: 0, boxes: [[0, 0, -0.06, 0.1, 0.1, 0.1, [0.25, 0.45, 0.9]], [0.03, 0.035, -0.03, 0.06, 0.05, 0.06, PK], [-0.03, -0.03, -0.09, 0.06, 0.06, 0.05, PK], [0.02, -0.04, -0.03, 0.05, 0.04, 0.06, PK], [-0.02, 0.04, -0.1, 0.05, 0.04, 0.04, PK], [0, 0.06, -0.06, 0.02, 0.03, 0.02, RD, 1]] };
  TR.GUNS.satchel = { muzzle: -0.1, hand: 0, boxes: [[0, -0.01, -0.06, 0.16, 0.14, 0.2, TN], [0, 0.04, -0.06, 0.168, 0.05, 0.21, WD], [0, 0.085, -0.06, 0.03, 0.03, 0.14, BK], [0, 0.07, -0.13, 0.03, 0.03, 0.02, BK], [0, 0.07, 0.01, 0.03, 0.03, 0.02, BK], [0, -0.02, -0.164, 0.03, 0.03, 0.012, RD, 1], [0, -0.03, -0.06, 0.166, 0.02, 0.206, BK]] };
  TR.GUNS.dynamite = { muzzle: -0.1, hand: 0, boxes: [[0, 0, -0.115, 0.05, 0.2, 0.05, RD], [0, 0, -0.06, 0.05, 0.2, 0.05, RD], [0, 0, -0.005, 0.05, 0.2, 0.05, RD], [0, 0.04, -0.06, 0.056, 0.03, 0.17, BK], [0, -0.04, -0.06, 0.056, 0.03, 0.17, BK], [0, 0.125, -0.06, 0.012, 0.06, 0.012, TN], [0, 0.165, -0.06, 0.026, 0.026, 0.026, AC, 1]] };
  TR.GUNS.cluster = { muzzle: -0.1, hand: 0, boxes: [[0, 0, -0.06, 0.12, 0.12, 0.12, GY]].concat(studs(AC, 0.062, 0.4), [[0, 0.085, -0.06, 0.03, 0.03, 0.03, GM]]) };
  TR.GUNS.molotov = { muzzle: -0.1, hand: 0, boxes: [[0, -0.03, -0.06, 0.08, 0.14, 0.08, GLS], [0, -0.05, -0.06, 0.084, 0.07, 0.084, OR], [0, 0.07, -0.06, 0.035, 0.07, 0.035, GLS], [0, 0.12, -0.06, 0.03, 0.05, 0.03, [0.92, 0.9, 0.85]], [0, 0.165, -0.06, 0.04, 0.05, 0.04, FLM, 1]] };
  TR.GUNS.mine = { muzzle: -0.1, hand: 0, boxes: [[0, -0.03, -0.06, 0.2, 0.05, 0.2, OD], [0, 0.005, -0.06, 0.12, 0.03, 0.12, GM], [0, 0.03, -0.06, 0.03, 0.02, 0.03, RD, 1], [0, -0.03, -0.06, 0.206, 0.016, 0.206, AC, 0.2]] };
  TR.GUNS.flash = { muzzle: -0.1, hand: 0, boxes: [[0, 0, -0.06, 0.07, 0.16, 0.07, SV], [0, 0.05, -0.06, 0.076, 0.02, 0.076, BK], [0, -0.05, -0.06, 0.076, 0.02, 0.076, BK], [0, 0.095, -0.06, 0.04, 0.03, 0.04, GM], [0, 0.06, -0.015, 0.03, 0.1, 0.015, GY], [0, 0, -0.06, 0.074, 0.03, 0.074, LN, 0.6]] };
  TR.GUNS.smoke = { muzzle: -0.1, hand: 0, boxes: [[0, 0, -0.06, 0.075, 0.17, 0.075, [0.42, 0.48, 0.42]], [0, 0.04, -0.06, 0.08, 0.035, 0.08, [0.88, 0.88, 0.92]], [0, 0.1, -0.06, 0.04, 0.03, 0.04, GM], [0, 0.065, -0.015, 0.03, 0.1, 0.015, GY], [0, -0.07, -0.06, 0.08, 0.02, 0.08, BK]] };
  TR.GUNS.freeze = { muzzle: -0.1, hand: 0, boxes: [[0, 0, -0.06, 0.11, 0.11, 0.11, ICE, 0.3], [0, 0, -0.06, 0.116, 0.03, 0.116, [0.95, 0.98, 1]]].concat(studs([0.95, 0.98, 1], 0.07, 0.4)) };
  TR.GUNS.vortex = { muzzle: -0.1, hand: 0, boxes: [[0, 0, -0.06, 0.11, 0.11, 0.11, [0.14, 0.08, 0.25]], [0, 0, -0.06, 0.118, 0.03, 0.118, VI, 1], [0, 0, -0.06, 0.03, 0.118, 0.118, VI, 1], [0, 0.07, -0.06, 0.03, 0.03, 0.03, [1, 1, 1], 1]] };
  // the little remote you hold while a satchel is out
  TR.GUNS.detonator = { muzzle: -0.1, hand: 0, boxes: [[0, -0.02, -0.05, 0.06, 0.16, 0.06, GM], [0, 0.07, -0.05, 0.035, 0.025, 0.035, RD, 1], [0.02, 0.13, -0.03, 0.01, 0.14, 0.01, BK], [0, 0.0, -0.082, 0.04, 0.05, 0.006, AC, 0.5]] };
  // Reloading, gun by gun. i lists the boxes that move (magazine, pump, cylinder, rocket), x is an extra magazine
  // that is only seen while it is out of the grip. Kinds: mag = magazine swap, shell = shells one by one then pump,
  // cyl = cylinder or drum swings out, front = a new rocket is pushed in from the front.
  const RELOADS = {
    rifle: { t: 'mag', i: [3] }, smg: { t: 'mag', i: [2] }, burst: { t: 'mag', i: [3] }, lmg: { t: 'mag', i: [3, 4] }, sniper: { t: 'mag', i: [14] },
    pistol: { t: 'mag', i: [12], x: [0, -0.125, 0.035, 0.036, 0.15, 0.06, GM] }, uzi: { t: 'mag', i: [], x: [0, -0.2, 0, 0.036, 0.16, 0.05, GM] },
    shotgun: { t: 'shell', i: [3, 4, 5, 6] }, revolver: { t: 'cyl', i: [1] }, launcher: { t: 'cyl', i: [2, 3] }, rpg: { t: 'front', i: [4, 5, 6] },
    heavyrifle: { t: 'mag', i: [5, 6] }, carbine: { t: 'mag', i: [3] }, minigun: { t: 'mag', i: [11, 12] }, dmr: { t: 'mag', i: [10] }, heavysniper: { t: 'mag', i: [10] },
    laser: { t: 'mag', i: [5] }, autoshot: { t: 'mag', i: [4, 5] }, dbarrel: { t: 'shell', i: [4] }, crossbow: { t: 'front', i: [6, 7] }, minirockets: { t: 'front', i: [4, 5, 6, 7] },
    handcannon: { t: 'mag', i: [7], x: [0, -0.135, 0.04, 0.04, 0.16, 0.065, GM] }, dualies: { t: 'mag', i: [12, 25] },
    tommy: { t: 'mag', i: [6, 7] }, scout: { t: 'mag', i: [10] }, flamer: { t: 'mag', i: [4, 5, 6] }, railgun: { t: 'mag', i: [7] }, bouncer: { t: 'cyl', i: [3] }, plasma: { t: 'mag', i: [4] },
    flare: { t: 'cyl', i: [0, 1] }, sawedoff: { t: 'shell', i: [2] }, zapper: { t: 'mag', i: [5] }
  };
  for (const id in RELOADS) TR.GUNS[id].rl = RELOADS[id];
  // Sounds along the way: [how far through the reload, sound].
  TR.RELOAD_SND = {
    mag: [[0.16, 'magout'], [0.74, 'magin'], [0.86, 'rack']],
    shell: [[0.22, 'shell'], [0.39, 'shell'], [0.56, 'shell'], [0.73, 'shell'], [0.84, 'rack']],
    cyl: [[0.14, 'magout'], [0.52, 'shell'], [0.62, 'shell'], [0.72, 'shell'], [0.86, 'magin']],
    front: [[0.7, 'magin'], [0.86, 'rack']]
  };
  TR.WEAPONS.barrel = { name: 'Exploding barrel', kind: 'Barrel' };
  TR.GUNS.barrel = { muzzle: 0, hand: 0, boxes: [[0, 0, 0, 0.3, 0.3, 0.46, RD], [0, 0, 0, 0.31, 0.31, 0.11, AC], [0, 0, 0.2, 0.31, 0.31, 0.03, BK], [0, 0, -0.2, 0.31, 0.31, 0.03, BK]] };
  TR.WEAPONS.bat.push = 9; TR.WEAPONS.hammer.push = 10; TR.WEAPONS.chainsaw.push = 0.5;   // how hard a swing shoves what it hits
  // ---- bow, daggers and war horn ----
  TR.WEAPONS.bow = Object.assign({}, TR.WEAPONS.crossbow, { name: 'Sky Bow', doubleJump: true, dmg: 95, rate: 1.3, zoom: 1.5, head: 1.8, move: 1.08, kind: 'Bow', tip: 'One arrow at a time. Lets you double jump' });
  TR.WEAPONS.daggers = Object.assign({}, TR.WEAPONS.fists, { name: 'Twin Fangs', slot: 'secondary', dmg: 30, rate: 4.6, range: 2.4, move: 1.12, snd: 'slash', kind: 'Daggers', tip: 'Very fast cuts. Lets you double jump' });
  TR.WEAPONS.warhorn = UTIL({ name: 'War Horn', throw: false, horn: true, util: 'horn', dmg: 0, blast: 0, snd: 'horn', kind: 'War horn', tip: 'Click to blow it: you run much faster for 6 seconds' });
  TR.HORN_TIME = 6; TR.HORN_REST = 10; TR.HORN_SPEED = 1.45;
  // bow: held upright, limbs curving back to the string, one arrow on the rest
  TR.GUNS.bow = { muzzle: -0.44, hand: 0, boxes: [
    [0, 0, 0, 0.04, 0.16, 0.05, WD],
    [0, 0.13, 0.01, 0.03, 0.12, 0.04, TN], [0, 0.24, 0.05, 0.028, 0.12, 0.035, TN], [0, 0.34, 0.11, 0.026, 0.1, 0.03, TN],
    [0, -0.13, 0.01, 0.03, 0.12, 0.04, TN], [0, -0.24, 0.05, 0.028, 0.12, 0.035, TN], [0, -0.34, 0.11, 0.026, 0.1, 0.03, TN],
    [0, 0.39, 0.14, 0.03, 0.03, 0.04, AC, 0.3], [0, -0.39, 0.14, 0.03, 0.03, 0.04, AC, 0.3], [0, 0, 0.15, 0.006, 0.78, 0.006, SV],
    [0.03, 0.03, -0.12, 0.012, 0.012, 0.54, WD], [0.03, 0.03, -0.41, 0.03, 0.03, 0.05, SV], [0.03, 0.03, 0.12, 0.004, 0.05, 0.06, RD]], rl: { t: 'front', i: [10, 11, 12] } };
  // daggers: one short blade in each hand
  const DAG = (x, y) => [[x, y, 0.07, 0.03, 0.04, 0.13, BK], [x, y, 0, 0.08, 0.05, 0.02, AC, 0.3], [x, y, -0.16, 0.012, 0.045, 0.3, SV], [x, y - 0.005, -0.33, 0.012, 0.028, 0.06, SV], [x, y, 0.145, 0.036, 0.046, 0.02, AC, 0.3]];
  TR.GUNS.daggers = { muzzle: -0.4, hand: 0.06, pose: [0.5, 0.3, 0, 0], boxes: DAG(0, -0.01).concat(DAG(-0.2, -0.03)) };
  // war horn: a curved horn with gold bands, wide at the far end
  const HN = [0.9, 0.85, 0.7], HB = [0.45, 0.3, 0.18];
  TR.GUNS.warhorn = { muzzle: -0.3, hand: 0.05, boxes: [
    [0, 0, 0.12, 0.035, 0.035, 0.1, HB], [0, 0.005, 0.03, 0.05, 0.05, 0.1, HN], [0, 0.02, -0.06, 0.065, 0.065, 0.1, HN], [0, 0.05, -0.15, 0.08, 0.08, 0.1, HN],
    [0, 0.09, -0.23, 0.1, 0.1, 0.09, HN], [0, 0.14, -0.3, 0.125, 0.125, 0.07, HN], [0, 0.17, -0.34, 0.14, 0.14, 0.02, AC, 0.3], [0, 0, 0.075, 0.056, 0.056, 0.02, AC, 0.3], [0, 0.035, -0.105, 0.086, 0.086, 0.02, AC, 0.3]] };

  // ---- skins: another look for one weapon. The parts keep their order, so the reload moves the same pieces. ----
  const recol = (boxes, map) => boxes.map((a, i) => [a[0], a[1], a[2], a[3], a[4], a[5], map(a[6], i), a[7]]);
  const skinOf = (id, boxes) => Object.assign({}, TR.GUNS[id], { boxes });
  const JG = [0.24, 0.6, 0.24], JD = [0.12, 0.36, 0.15], JL = [0.5, 0.85, 0.32];
  // green sniper: bright green body and stock, darker green handguard, light camo patches
  TR.GUNS.sniper_jungle = skinOf('sniper', recol(TR.GUNS.sniper.boxes, (c) => (c === GM ? JG : c === GY ? JD : c)).concat([
    [0.036, 0.015, -0.2, 0.004, 0.04, 0.1, JL], [-0.036, 0.015, -0.2, 0.004, 0.04, 0.1, JL], [0.036, -0.02, 0, 0.004, 0.035, 0.09, JD], [-0.036, -0.02, 0, 0.004, 0.035, 0.09, JD],
    [0.03, 0, 0.27, 0.004, 0.04, 0.12, JL], [-0.03, 0, 0.27, 0.004, 0.04, 0.12, JL], [0.032, 0.02, -0.43, 0.004, 0.03, 0.08, JL], [-0.032, 0.02, -0.43, 0.004, 0.03, 0.08, JL]]));
  // firework launcher: a yellow tube with black stripes, a red firework in the front and a fuse at the back
  const FWY = [1, 0.82, 0.12], FWR = [0.95, 0.2, 0.18], FWW = [0.95, 0.95, 0.97];
  TR.GUNS.rpg_firework = skinOf('rpg', recol(TR.GUNS.rpg.boxes, (c, i) => (i === 0 ? FWY : i === 1 || i === 3 ? BK : i === 2 ? FWY : i === 4 ? FWR : i === 5 ? FWW : i === 6 ? AC : BK)).concat(
    [-0.42, -0.28, -0.16, -0.04, 0.26].map((z) => [0, 0.02, z, 0.074, 0.074, 0.06, BK]), [[0, 0.02, 0.4, 0.012, 0.012, 0.08, TN], [0, 0.02, 0.45, 0.03, 0.03, 0.03, AC, 0.9]]));
  // throwing stars: a four-point star in each hand
  const STAR = (x, y) => [[x, y, -0.15, 0.014, 0.09, 0.09, SV], [x, y + 0.09, -0.15, 0.012, 0.1, 0.04, SV], [x, y - 0.09, -0.15, 0.012, 0.1, 0.04, SV], [x, y, -0.24, 0.012, 0.04, 0.1, SV], [x, y, -0.06, 0.012, 0.04, 0.1, SV],
    [x, y + 0.155, -0.15, 0.012, 0.04, 0.018, SV], [x, y - 0.155, -0.15, 0.012, 0.04, 0.018, SV], [x, y, -0.305, 0.012, 0.018, 0.04, SV], [x, y, 0.005, 0.012, 0.018, 0.04, SV], [x, y, -0.15, 0.018, 0.035, 0.035, BK]];
  TR.GUNS.daggers_star = skinOf('daggers', STAR(0, 0).concat(STAR(-0.2, -0.02)));
  // ---- more skins. reskin() gives every part a new colour (or [colour, glow]) and keeps the order of the parts. ----
  const reskin = (boxes, map) => boxes.map((a, i) => { const r = map(a[6], i); return Array.isArray(r[0]) ? [a[0], a[1], a[2], a[3], a[4], a[5], r[0], r[1]] : [a[0], a[1], a[2], a[3], a[4], a[5], r, a[7]]; });
  const both = (list) => list.concat(list.map((a) => [-a[0]].concat(a.slice(1))));   // the same parts on the left and the right side
  const CY = [0.25, 0.95, 1], NB = [0.09, 0.1, 0.15], WHT = [0.95, 0.95, 0.97], GOLD = [1, 0.8, 0.22], GOLDD = [0.72, 0.52, 0.1], CRED = [0.9, 0.14, 0.16], HOT = [1, 0.55, 0.1], YEL = [1, 0.9, 0.3];
  // neon rifle: a night-black body with glowing cyan lines and a cyan magazine
  TR.GUNS.rifle_neon = skinOf('rifle', reskin(TR.GUNS.rifle.boxes, (c, i) => (i === 3 ? [CY, 0.5] : c === OL || c === OD ? NB : c === TN ? CY : c)).concat(both([
    [0.037, 0.02, 0.2, 0.004, 0.016, 0.42, CY, 0.9], [0.037, -0.035, 0.2, 0.004, 0.012, 0.3, CY, 0.9], [0.031, 0.005, -0.17, 0.004, 0.014, 0.26, CY, 0.9], [0.022, 0.125, -0.14, 0.004, 0.012, 0.24, CY, 0.9]]),
    [[0, 0.015, -0.635, 0.03, 0.03, 0.012, CY, 1]]));
  // dragon shotgun: red scales, gold rings and spines, horns, yellow eyes, white teeth and a glowing mouth
  const DRG = [0.78, 0.12, 0.1], DRD = [0.42, 0.07, 0.08];
  TR.GUNS.shotgun_dragon = skinOf('shotgun', reskin(TR.GUNS.shotgun.boxes, (c, i) => (i === 0 || i === 3 ? DRG : i === 1 ? DRD : i >= 4 && i <= 7 ? GOLD : i >= 9 && i <= 11 ? DRD : c)).concat(
    [-0.24, -0.34, -0.44, -0.54, -0.64].map((z) => [0, 0.062, z, 0.012, 0.035, 0.05, GOLD]),
    both([[0.022, 0.075, 0.07, 0.016, 0.07, 0.03, GOLD], [0.034, 0.02, -0.13, 0.004, 0.022, 0.03, YEL, 1], [0.018, -0.052, -0.715, 0.012, 0.03, 0.012, WHT], [0.018, 0.058, -0.715, 0.012, 0.026, 0.012, WHT]]),
    [[0, 0.004, -0.722, 0.034, 0.06, 0.01, HOT, 1]]));
  // space blaster: a white toy ray gun with glowing rings, a red fin and an orange tip
  const BLU = [0.2, 0.4, 0.9];
  TR.GUNS.pistol_blaster = skinOf('pistol', reskin(TR.GUNS.pistol.boxes, (c, i) => (i === 0 || i === 5 ? WHT : i === 1 || i === 2 ? [CY, 0.8] : i === 3 ? [0.75, 0.78, 0.84] : i === 10 ? [HOT, 0.8] : BLU)).concat([
    [0, 0.02, -0.2, 0.06, 0.07, 0.016, CY, 0.9], [0, 0.02, -0.15, 0.058, 0.068, 0.016, CY, 0.9], [0, 0.02, -0.262, 0.03, 0.03, 0.03, HOT, 1],
    [0, 0.072, -0.04, 0.01, 0.05, 0.12, CRED], [0, 0.085, 0.0, 0.01, 0.03, 0.05, CRED]]));
  // bumblebee SMG: yellow with black stripes, two small wings and a stinger
  TR.GUNS.smg_bee = skinOf('smg', reskin(TR.GUNS.smg.boxes, (c, i) => (i === 0 || i === 2 ? YEL : c)).concat(
    [-0.18, -0.08, 0.02].map((z) => [0, 0, z, 0.068, 0.093, 0.04, BK]),
    both([[0.055, 0.06, 0.0, 0.06, 0.006, 0.1, [0.85, 0.95, 1], 0.4]]), [[0, 0.01, -0.39, 0.016, 0.016, 0.03, BK]]));
  // golden revolver: gold barrel and frame, a pearl grip and a star on each side
  const PEARL = [0.96, 0.94, 0.86];
  TR.GUNS.revolver_gold = skinOf('revolver', reskin(TR.GUNS.revolver.boxes, (c, i) => (i === 0 || i === 2 || i === 4 ? GOLD : i === 1 ? GOLDD : i === 3 ? PEARL : c)).concat(
    [[0, 0.02, -0.12, 0.038, 0.048, 0.02, GOLDD], [0, 0.02, -0.28, 0.038, 0.048, 0.02, GOLDD]],
    both([[0.024, -0.1, 0.07, 0.004, 0.056, 0.018, GOLD, 0.3], [0.024, -0.1, 0.07, 0.004, 0.018, 0.056, GOLD, 0.3], [0.024, -0.1, 0.07, 0.004, 0.034, 0.034, GOLD, 0.3]])));
  // ember katana: the blade glows orange with a yellow core and small flames on the back
  TR.GUNS.katana_ember = skinOf('katana', reskin(TR.GUNS.katana.boxes, (c, i) => (i === 4 || i === 5 ? [[1, 0.36, 0.05], 0.9] : i === 1 || i === 2 ? CRED : i === 3 ? GOLDD : c)).concat(
    [[0, -0.012, -0.4, 0.012, 0.01, 0.7, YEL, 1]], [-0.15, -0.3, -0.45, -0.6, -0.72].map((z) => [0, 0.02, z, 0.01, 0.026, 0.05, CRED, 0.8])));
  // candy cane bat: white with red stripes and a hook on the end
  TR.GUNS.bat_candy = skinOf('bat', reskin(TR.GUNS.bat.boxes, (c, i) => (i === 3 ? CRED : WHT)).concat(
    [-0.06, -0.16, -0.26, -0.36].map((z) => [0, -0.02, z, 0.054, 0.054, 0.04, CRED]),
    [[0, 0.025, -0.47, 0.05, 0.1, 0.05, WHT], [0, 0.085, -0.42, 0.05, 0.05, 0.14, WHT], [0, 0.055, -0.36, 0.05, 0.06, 0.04, WHT], [0, 0.03, -0.47, 0.055, 0.028, 0.055, CRED], [0, 0.085, -0.43, 0.055, 0.055, 0.03, CRED], [0, -0.02, 0.21, 0.049, 0.049, 0.016, CRED]]));
  // toy mallet: a yellow handle and a big red head with yellow ends and a white star
  TR.GUNS.hammer_toy = skinOf('hammer', reskin(TR.GUNS.hammer.boxes, (c, i) => (i === 0 ? YEL : i === 1 || i === 2 ? BLU : i === 3 ? CRED : i === 6 ? WHT : YEL)).concat(
    [[0, 0.115, -0.44, 0.105, 0.03, 0.115, YEL], [0, -0.155, -0.44, 0.105, 0.03, 0.115, YEL]],
    both([[0.061, -0.02, -0.44, 0.004, 0.07, 0.022, WHT, 0.3], [0.061, -0.02, -0.44, 0.004, 0.022, 0.07, WHT, 0.3], [0.061, -0.02, -0.44, 0.004, 0.044, 0.044, WHT, 0.3]])));
  // boxing gloves: big red gloves with a thumb and a white cuff, on both hands
  const GLV = (x) => [[x, -0.02, -0.15, 0.135, 0.135, 0.16, CRED], [x + 0.075, -0.035, -0.12, 0.04, 0.07, 0.08, CRED], [x, -0.045, -0.055, 0.128, 0.128, 0.045, WHT], [x, 0.02, -0.19, 0.1, 0.03, 0.05, [1, 0.45, 0.45]]];
  TR.GUNS.fists_gloves = skinOf('fists', reskin(TR.GUNS.fists.boxes, (c, i) => (i === 0 || i === 2 ? CRED : c)).concat(GLV(0), GLV(-0.46)));
  // frost bow: ice-blue limbs, a glowing string, icicles and an ice arrow
  const ICB = [0.55, 0.85, 1], ICD = [0.16, 0.3, 0.6];
  TR.GUNS.bow_frost = skinOf('bow', reskin(TR.GUNS.bow.boxes, (c, i) => (i === 0 ? ICD : i >= 1 && i <= 6 ? ICB : i === 7 || i === 8 ? [WHT, 0.8] : i === 9 ? [CY, 0.9] : i === 10 ? WHT : i === 11 ? [ICB, 0.9] : ICD)).concat(
    [[0, 0.19, 0.0, 0.016, 0.05, 0.016, WHT, 0.4], [0, 0.3, 0.05, 0.014, 0.04, 0.014, WHT, 0.4], [0, -0.19, 0.0, 0.016, 0.05, 0.016, WHT, 0.4], [0, -0.3, 0.05, 0.014, 0.04, 0.014, WHT, 0.4],
      [0, 0.085, -0.01, 0.044, 0.02, 0.054, [WHT[0], WHT[1], WHT[2]]], [0, -0.085, -0.01, 0.044, 0.02, 0.054, WHT]]));
  // magma axe: a dark stone head with a glowing edge and bright cracks
  const STN = [0.16, 0.13, 0.13];
  TR.GUNS.axe_magma = skinOf('axe', reskin(TR.GUNS.axe.boxes, (c, i) => (i === 0 ? [0.2, 0.16, 0.14] : i === 2 || i === 5 ? STN : i === 3 ? [HOT, 0.7] : i === 4 ? [YEL, 1] : c)).concat(
    both([[0.011, 0.04, -0.33, 0.002, 0.11, 0.016, HOT, 1], [0.011, 0.02, -0.33, 0.002, 0.016, 0.08, HOT, 1], [0.011, 0.07, -0.31, 0.002, 0.014, 0.05, YEL, 1], [0.014, -0.05, -0.33, 0.002, 0.03, 0.014, HOT, 1]]),
    [[0, -0.02, -0.2, 0.034, 0.034, 0.03, HOT, 0.6]]));
  // ---- lots more skins. mk() recolours a weapon by colour (pal) or by part number (idx) and adds new parts.
  // The first "move" new parts travel with the magazine, pump or drum when the weapon reloads. ----
  const PAL = (...a) => { const m = new Map(); for (let i = 0; i < a.length; i += 2) m.set(a[i], a[i + 1]); return m; };
  const mk = (wep, pal, idx, extra, move) => {
    const base = TR.GUNS[wep], g = skinOf(wep, reskin(base.boxes, (c, i) => (idx && idx[i]) || (pal && pal.get(c)) || c).concat(extra || []));
    if (move && base.rl) g.rl = Object.assign({}, base.rl, { i: base.rl.i.concat(Array.from({ length: move }, (_, k) => base.boxes.length + k)) });
    return g;
  };
  const rings = (zs, y, w, h, len, col, glow) => zs.map((z) => [0, y, z, w, h, len, col, glow]);                                   // bands around a part
  const sideDots = (x, pts, s, col, glow) => both(pts.map((p) => [x, p[0], p[1], 0.004, s, s, col, glow]));                          // flat spots on both sides
  const sideStar = (x, y, z, s, col, glow) => both([[x, y, z, 0.004, s, s * 0.32, col, glow], [x, y, z, 0.004, s * 0.32, s, col, glow], [x, y, z, 0.004, s * 0.6, s * 0.6, col, glow]]);
  const PINK = [1, 0.55, 0.78], PURP = [0.5, 0.25, 0.8], DPUR = [0.2, 0.1, 0.36], LIME = [0.55, 0.95, 0.25], GRN = [0.25, 0.7, 0.3], DGRN = [0.1, 0.4, 0.18], ORG = [1, 0.55, 0.12], SAND = [0.82, 0.7, 0.48],
    BRN = [0.42, 0.26, 0.14], BONE = [0.92, 0.89, 0.8], NAVY = [0.1, 0.14, 0.32], SKY = [0.45, 0.75, 1], BRASS = [0.78, 0.6, 0.25], COPPER = [0.75, 0.42, 0.22], LILAC = [0.8, 0.6, 1], SHARK = [0.35, 0.5, 0.62],
    SHARKD = [0.28, 0.4, 0.52], NIGHT = [0.12, 0.08, 0.26], MINT = [0.3, 0.85, 0.4], CARD = [0.95, 0.8, 0.3], CAC = [0.25, 0.6, 0.3], CRUST = [0.82, 0.58, 0.28], FUR = [0.5, 0.32, 0.18], GEM = [0.6, 0.95, 1], AQUA = [0.4, 0.85, 1];
  // --- primaries ---
  TR.GUNS.rifle_arctic = mk('rifle', PAL(OL, WHT, OD, [0.75, 0.85, 0.95], TN, ICB), { 7: [0.8, 0.86, 0.94], 12: SV }, both([
    [0.037, 0.02, 0.3, 0.004, 0.05, 0.1, ICB], [0.037, -0.02, 0.1, 0.004, 0.04, 0.12, [0.7, 0.8, 0.92]], [0.031, 0.01, -0.2, 0.004, 0.04, 0.1, ICB]]).concat([[0, 0.015, -0.637, 0.044, 0.044, 0.012, ORG]]));
  TR.GUNS.rifle_soaker = mk('rifle', null, { 0: MINT, 1: MINT, 2: ORG, 3: [SKY, 0.3], 4: ORG, 5: ORG, 6: ORG, 7: YEL, 8: ORG, 9: CRED, 10: ORG, 11: YEL, 12: [SKY, 0.4], 13: YEL, 14: YEL, 15: WHT },
    [[0, 0.155, -0.02, 0.03, 0.022, 0.03, ORG], [0, 0.125, -0.3, 0.03, 0.03, 0.02, WHT]]);
  TR.GUNS.shotgun_pumpkin = mk('shotgun', null, { 0: ORG, 1: DGRN, 2: [0.25, 0.5, 0.2], 3: ORG, 4: [0.75, 0.35, 0.05], 5: [0.75, 0.35, 0.05], 6: [0.75, 0.35, 0.05], 7: DGRN, 9: BRN, 10: BRN, 11: BRN },
    both([[0.034, 0.02, -0.1, 0.004, 0.022, 0.03, YEL, 1], [0.034, 0.02, 0.0, 0.004, 0.022, 0.03, YEL, 1], [0.034, -0.022, -0.05, 0.004, 0.016, 0.12, YEL, 1], [0.034, -0.008, -0.085, 0.004, 0.014, 0.02, YEL, 1], [0.034, -0.008, -0.015, 0.004, 0.014, 0.02, YEL, 1]]).concat(
      [[0, 0.065, -0.02, 0.025, 0.04, 0.03, DGRN], [0, 0.085, -0.005, 0.02, 0.012, 0.05, GRN]]));
  TR.GUNS.shotgun_shark = mk('shotgun', null, { 0: SHARK, 1: SHARK, 2: WHT, 3: SHARKD, 4: NAVY, 5: NAVY, 6: NAVY, 7: SHARK, 9: SHARKD, 10: SHARKD, 11: SHARKD },
    [[0, 0.08, -0.3, 0.012, 0.06, 0.1, SHARK], [0, 0.12, -0.27, 0.012, 0.03, 0.05, SHARK], [0, 0.004, -0.722, 0.03, 0.04, 0.008, CRED], [0, -0.11, 0.36, 0.012, 0.1, 0.05, SHARK]].concat(
      both([[0.022, 0.036, -0.62, 0.004, 0.02, 0.02, BK], [0.016, -0.03, -0.722, 0.012, 0.022, 0.012, WHT], [0.016, 0.04, -0.722, 0.012, 0.022, 0.012, WHT]])));
  TR.GUNS.sniper_royal = mk('sniper', PAL(GM, WHT, GY, GOLD), { 5: [0.8, 0.82, 0.88], 6: GOLD, 7: WHT, 8: GOLD, 9: GOLD, 14: GOLDD, 15: [0.45, 0.14, 0.55], 18: [0.45, 0.14, 0.55] },
    both([[0.036, 0.0, -0.08, 0.004, 0.012, 0.4, GOLD, 0.3], [0.03, -0.005, 0.27, 0.004, 0.012, 0.2, GOLD, 0.3]]).concat([[0, 0.19, -0.07, 0.02, 0.022, 0.02, CRED, 0.8]]));
  TR.GUNS.sniper_cotton = mk('sniper', PAL(GM, PINK, GY, SKY), { 5: WHT, 6: PINK, 7: SKY, 8: PINK, 9: PINK, 14: SKY, 15: WHT, 18: WHT, 19: WHT, 20: WHT, 21: WHT, 22: WHT },
    both([[0.036, 0.0, -0.2, 0.004, 0.1, 0.03, SKY], [0.036, 0.0, -0.05, 0.004, 0.1, 0.03, WHT], [0.036, 0, 0.08, 0.004, 0.1, 0.03, SKY]]));
  TR.GUNS.smg_ladybug = mk('smg', null, { 0: CRED },
    sideDots(0.034, [[0.02, -0.17], [-0.015, -0.09], [0.02, -0.01], [-0.015, 0.06]], 0.028, BK).concat(both([[0.015, 0.07, -0.21, 0.008, 0.05, 0.008, BK]]), [[0, 0.046, -0.06, 0.008, 0.004, 0.34, BK]]));
  TR.GUNS.smg_circuit = mk('smg', null, { 0: [0.05, 0.25, 0.15], 2: [0.1, 0.35, 0.2] },
    both([[0.034, 0.02, -0.06, 0.004, 0.008, 0.28, LIME, 1], [0.034, -0.015, -0.1, 0.004, 0.008, 0.16, LIME, 1], [0.034, 0.002, -0.185, 0.004, 0.044, 0.008, LIME, 1], [0.034, -0.02, 0.05, 0.004, 0.02, 0.02, GOLD, 0.6], [0.034, 0.02, 0.09, 0.004, 0.02, 0.02, GOLD, 0.6]]).concat(
      [[0, 0.01, -0.385, 0.026, 0.026, 0.01, LIME, 1]]));
  TR.GUNS.burst_thunder = mk('burst', null, { 0: NAVY, 1: [0.06, 0.08, 0.2], 3: YEL, 5: NAVY, 8: [YEL, 1] },
    both([[0.027, 0.01, 0.2, 0.004, 0.012, 0.06, YEL, 1], [0.027, -0.01, 0.23, 0.004, 0.03, 0.012, YEL, 1], [0.027, -0.03, 0.26, 0.004, 0.012, 0.06, YEL, 1]]).concat([[0, 0.01, -0.635, 0.03, 0.03, 0.012, YEL, 1]]));
  TR.GUNS.lmg_melon = mk('lmg', null, { 0: GRN, 2: DGRN, 3: [0.95, 0.25, 0.3], 4: BK, 7: DGRN },
    [[0, -0.056, -0.1, 0.126, 0.02, 0.146, [0.85, 0.95, 0.8]]].concat(both([[0.062, -0.12, -0.13, 0.004, 0.022, 0.012, BK], [0.062, -0.15, -0.08, 0.004, 0.022, 0.012, BK]]), rings([-0.2, -0.08, 0.04, 0.16], 0, 0.084, 0.124, 0.03, DGRN)), 5);
  TR.GUNS.rpg_carrot = mk('rpg', null, { 0: ORG, 1: [0.9, 0.42, 0.06], 2: GRN, 3: [0.9, 0.42, 0.06], 4: ORG, 5: ORG, 6: [0.9, 0.42, 0.06], 7: GRN, 8: GRN },
    [[0, 0.07, 0.4, 0.03, 0.12, 0.03, GRN], [0.035, 0.05, 0.41, 0.025, 0.09, 0.025, LIME], [-0.035, 0.055, 0.4, 0.025, 0.1, 0.025, DGRN]].concat(rings([-0.42, -0.3, -0.12], 0.02, 0.074, 0.074, 0.012, [0.8, 0.36, 0.04])));
  TR.GUNS.launcher_gumball = mk('launcher', null, { 0: CRED, 1: GOLD, 2: [[0.85, 0.95, 1], 0.2], 3: CRED, 4: CRED, 5: WHT, 7: WHT },
    both([[0.077, 0.037, -0.08, 0.004, 0.03, 0.03, YEL], [0.077, 0.037, -0.01, 0.004, 0.03, 0.03, BLU], [0.077, -0.052, -0.07, 0.004, 0.03, 0.03, LIME], [0.077, -0.052, 0.0, 0.004, 0.03, 0.03, PINK]]).concat([[0, 0.055, 0.1, 0.04, 0.012, 0.05, GOLD]]), 8);
  TR.GUNS.heavyrifle_pirate = mk('heavyrifle', null, { 0: [0.2, 0.14, 0.1], 1: [0.35, 0.2, 0.1], 3: GOLD, 5: GOLDD, 6: GOLDD, 8: [0.35, 0.2, 0.1], 9: GOLD },
    rings([-0.32, -0.48], 0.005, 0.056, 0.069, 0.016, GOLD).concat(rings([0.2], -0.01, 0.054, 0.084, 0.03, CRED),
      both([[0.0335, 0.012, -0.08, 0.004, 0.04, 0.045, BONE], [0.0335, -0.016, -0.08, 0.004, 0.02, 0.028, BONE], [0.0355, 0.016, -0.092, 0.002, 0.012, 0.012, BK], [0.0355, 0.016, -0.068, 0.002, 0.012, 0.012, BK]])));
  TR.GUNS.carbine_hazard = mk('carbine', null, { 0: YEL, 1: BK, 3: YEL, 9: BK },
    rings([-0.2, -0.11, -0.02, 0.07], 0, 0.065, 0.092, 0.03, BK).concat(rings([-0.29, -0.36], 0, 0.059, 0.069, 0.025, YEL), [[0, 0.112, -0.1, 0.02, 0.016, 0.03, ORG, 1]]));
  TR.GUNS.minigun_rainbow = mk('minigun', null, { 0: CRED, 1: YEL, 2: MINT, 3: SKY, 4: WHT, 5: WHT, 6: WHT, 7: PURP, 11: PINK, 12: [YEL, 0.4], 14: WHT }, sideStar(0.062, 0.0, -0.02, 0.07, WHT, 0.4));
  TR.GUNS.dbarrel_bones = mk('dbarrel', null, { 0: BONE, 1: BONE, 2: [0.7, 0.66, 0.58], 3: [0.25, 0.22, 0.2], 4: [0.3, 0.25, 0.22], 5: [0.2, 0.18, 0.17], 6: [0.2, 0.18, 0.17], 7: [0.2, 0.18, 0.17] },
    both([[0.022, 0.02, -0.69, 0.05, 0.05, 0.03, BONE], [0.022, 0.02, -0.5, 0.046, 0.046, 0.025, BONE], [0.022, 0.02, -0.12, 0.05, 0.05, 0.03, BONE]]));
  TR.GUNS.autoshot_slime = mk('autoshot', null, { 0: [0.12, 0.14, 0.12], 2: [LIME, 0.5], 4: [[0.45, 1, 0.3], 0.6], 5: [0.2, 0.5, 0.15], 9: [LIME, 1] },
    both([[0.037, 0.03, -0.12, 0.004, 0.05, 0.03, LIME, 0.6], [0.037, 0.02, -0.02, 0.004, 0.07, 0.03, LIME, 0.6], [0.037, 0.035, 0.07, 0.004, 0.04, 0.03, LIME, 0.6]]).concat(
      [[0, 0.057, -0.04, 0.072, 0.006, 0.3, LIME, 0.6], [0, 0.0, -0.75, 0.02, 0.03, 0.02, LIME, 0.8]]));
  TR.GUNS.dmr_blossom = mk('dmr', PAL(TN, [0.3, 0.18, 0.14]), { 4: [1, 0.75, 0.85], 5: WHT, 6: WHT, 10: PINK, 13: PINK },
    sideDots(0.034, [[0.02, -0.2], [-0.02, -0.1], [0.015, 0.0], [-0.01, 0.1]], 0.022, PINK, 0.3).concat(sideDots(0.027, [[0.0, 0.22], [-0.02, 0.32]], 0.022, PINK, 0.3),
      sideDots(0.036, [[0.02, -0.2], [-0.02, -0.1], [0.015, 0.0], [-0.01, 0.1]], 0.008, WHT, 0.6), [[0, 0.015, -0.905, 0.05, 0.05, 0.012, PINK, 0.4]]));
  TR.GUNS.heavysniper_space = mk('heavysniper', null, { 0: DPUR, 1: NIGHT, 3: [VI, 0.6], 4: NIGHT, 5: [VI, 0.5], 10: [VI, 0.4], 12: DPUR },
    sideDots(0.042, [[0.03, -0.25], [-0.02, -0.18], [0.01, -0.05], [0.035, 0.05], [-0.03, 0.1]], 0.012, WHT, 1).concat(sideDots(0.032, [[0.01, 0.22], [-0.02, 0.33], [0.025, 0.38]], 0.012, WHT, 1),
      [[0, 0.135, -0.08, 0.1, 0.008, 0.05, GOLD, 0.6], [0, 0.02, -0.86, 0.04, 0.008, 0.5, VI, 0.8]]));
  TR.GUNS.crossbow_heart = mk('crossbow', null, { 0: WHT, 1: PINK, 2: PINK, 3: CRED, 4: CRED, 5: [GOLD, 0.5], 6: [GOLD, 0.4], 7: CRED, 8: PINK, 9: WHT, 10: GOLD },
    [[-0.016, 0.04, -0.565, 0.026, 0.03, 0.03, CRED], [0.016, 0.04, -0.565, 0.026, 0.03, 0.03, CRED], [0, 0.04, -0.612, 0.014, 0.03, 0.02, CRED]].concat(
      both([[0.027, -0.02, 0.33, 0.004, 0.03, 0.03, CRED], [0.055, 0.02, 0.12, 0.06, 0.006, 0.08, WHT, 0.3]])), 3);
  TR.GUNS.laser_prism = mk('laser', null, { 0: WHT, 2: [[1, 0.3, 0.6], 0.9], 4: [WHT, 1], 5: [LILAC, 0.7], 6: [WHT, 0.2], 8: WHT },
    both([CRED, ORG, YEL, LIME, SKY, PURP].map((c, k) => [0.039, 0.035 - k * 0.014, -0.1, 0.004, 0.012, 0.36, c, 0.8])));
  TR.GUNS.minirockets_crayon = mk('minirockets', null, { 0: CRED, 1: YEL, 2: MINT, 3: BLU, 4: [CRED, 0.3], 5: [YEL, 0.3], 6: [MINT, 0.3], 7: [BLU, 0.3], 8: CARD, 10: CARD },
    [[0, 0.01, -0.02, 0.166, 0.166, 0.12, CARD], [0, 0.01, -0.02, 0.169, 0.05, 0.124, GRN]]);
  TR.GUNS.tommy_pinstripe = mk('tommy', PAL(WD, [0.13, 0.14, 0.22]), { 0: [0.1, 0.1, 0.14], 2: GOLD, 3: GOLD, 4: GOLD, 5: GOLD, 6: GOLD, 7: GOLDD },
    both([[0.027, 0.01, 0.3, 0.003, 0.004, 0.24, WHT], [0.027, -0.02, 0.3, 0.003, 0.004, 0.24, WHT], [0.027, -0.05, 0.3, 0.003, 0.004, 0.24, WHT], [0.034, 0.02, -0.06, 0.003, 0.004, 0.34, WHT], [0.034, -0.02, -0.06, 0.003, 0.004, 0.34, WHT]]).concat(
      [[0, 0.052, 0.08, 0.022, 0.016, 0.022, CRED]]));
  TR.GUNS.scout_desert = mk('scout', PAL(OL, SAND), { 4: [0.5, 0.4, 0.25], 10: BRN, 12: BRN, 13: BRN },
    both([[0.03, 0.0, -0.18, 0.004, 0.08, 0.03, BRN], [0.03, 0, -0.06, 0.004, 0.08, 0.03, BRN], [0.03, 0, 0.06, 0.004, 0.08, 0.03, BRN], [0.025, 0.012, -0.36, 0.004, 0.05, 0.03, BRN], [0.014, 0.135, 0.05, 0.014, 0.03, 0.02, ORG]]));
  TR.GUNS.flamer_sauce = mk('flamer', null, { 0: [0.2, 0.2, 0.22], 2: CRED, 3: [HOT, 1], 4: CRED, 5: WHT, 6: GRN },
    both([[0.06, -0.13, -0.11, 0.004, 0.02, 0.06, CRED], [0.06, -0.125, -0.07, 0.004, 0.012, 0.02, GRN]]).concat(both([[0.032, -0.02, -0.26, 0.004, 0.03, 0.05, HOT, 0.8], [0.032, -0.01, -0.21, 0.004, 0.05, 0.03, YEL, 0.8]])), 4);
  TR.GUNS.railgun_solar = mk('railgun', null, { 0: WHT, 1: GOLD, 2: GOLD, 3: [HOT, 1], 4: SV, 5: SV, 6: SV, 7: [YEL, 0.8], 11: WHT },
    sideStar(0.0395, 0, -0.05, 0.07, HOT, 0.8).concat([[0, 0.01, -0.94, 0.04, 0.05, 0.012, YEL, 1]]));
  TR.GUNS.bouncer_beach = mk('bouncer', null, { 0: WHT, 1: [CRED, 0.2], 2: [BLU, 0.2], 3: YEL, 4: WHT, 5: CRED },
    [[0, 0.02, -0.2, 0.114, 0.114, 0.06, YEL], [0, 0.02, -0.4, 0.114, 0.114, 0.06, MINT], [0, 0.02, -0.48, 0.114, 0.114, 0.05, ORG]]);
  TR.GUNS.plasma_jelly = mk('plasma', null, { 0: [0.45, 0.2, 0.6], 1: [[1, 0.5, 0.8], 0.5], 2: [[1, 0.6, 0.9], 1], 3: PURP, 4: [[0.6, 0.8, 1], 0.8], 6: PURP },
    [[-0.03, -0.1, -0.34, 0.012, 0.1, 0.012, PINK, 0.6], [0.03, -0.09, -0.3, 0.012, 0.08, 0.012, PINK, 0.6], [0, -0.11, -0.39, 0.012, 0.12, 0.012, LILAC, 0.6], [0.03, -0.085, -0.4, 0.012, 0.07, 0.012, PINK, 0.6]].concat(
      both([[0.051, 0.012, -0.36, 0.004, 0.022, 0.022, BK]])));
  TR.GUNS.bow_sun = mk('bow', null, { 0: GOLDD, 1: GOLD, 2: GOLD, 3: GOLD, 4: GOLD, 5: GOLD, 6: GOLD, 7: [HOT, 1], 8: [HOT, 1], 9: [YEL, 1], 10: WHT, 11: [HOT, 1], 12: CRED },
    [[0, 0, -0.032, 0.05, 0.07, 0.012, YEL, 1], [0, 0.058, -0.032, 0.014, 0.03, 0.012, HOT, 1], [0, -0.058, -0.032, 0.014, 0.03, 0.012, HOT, 1], [0, 0.19, 0.0, 0.034, 0.02, 0.044, CRED, 0.5], [0, -0.19, 0.0, 0.034, 0.02, 0.044, CRED, 0.5]]);
  TR.GUNS.bow_vine = mk('bow', null, { 0: BRN, 1: GRN, 2: GRN, 3: GRN, 4: GRN, 5: GRN, 6: GRN, 7: [PINK, 0.5], 8: [PINK, 0.5], 9: [0.8, 0.9, 0.6], 10: BRN, 11: LIME, 12: PINK },
    [[0.025, 0.16, 0.01, 0.03, 0.02, 0.03, LIME], [-0.025, 0.27, 0.06, 0.03, 0.02, 0.03, LIME], [0.025, -0.16, 0.01, 0.03, 0.02, 0.03, LIME], [-0.025, -0.27, 0.06, 0.03, 0.02, 0.03, LIME], [0, 0.415, 0.14, 0.05, 0.02, 0.05, WHT], [0, -0.415, 0.14, 0.05, 0.02, 0.05, WHT]]);
  // --- secondaries ---
  TR.GUNS.pistol_water = mk('pistol', null, { 0: [[0.3, 0.8, 1], 0.3], 1: WHT, 2: WHT, 3: ORG, 4: MINT, 5: YEL, 6: ORG, 7: ORG, 8: ORG, 9: ORG, 10: CRED, 11: ORG, 12: ORG },
    [[0, 0.057, -0.08, 0.02, 0.018, 0.03, ORG], [0, 0.02, -0.262, 0.02, 0.02, 0.03, ORG]].concat(both([[0.024, 0.028, -0.16, 0.003, 0.012, 0.012, WHT, 0.6], [0.024, 0.012, -0.07, 0.003, 0.01, 0.01, WHT, 0.6]])));
  TR.GUNS.pistol_midnight = mk('pistol', null, { 0: DPUR, 3: NIGHT, 4: DPUR, 5: [0.3, 0.2, 0.55], 10: [YEL, 1] },
    sideDots(0.024, [[0.035, -0.2], [0.012, -0.13], [0.035, -0.05], [0.012, 0.03]], 0.01, YEL, 1).concat(both([[0.027, -0.11, 0.035, 0.004, 0.04, 0.03, YEL, 0.8]])));
  TR.GUNS.revolver_cactus = mk('revolver', null, { 0: CAC, 1: [0.18, 0.45, 0.22], 2: CAC, 3: [0.75, 0.45, 0.25], 4: DGRN, 5: [PINK, 0.6] },
    sideDots(0.02, [[0.032, -0.28], [0.01, -0.2], [0.032, -0.12]], 0.008, WHT).concat([[0, 0.062, -0.3, 0.03, 0.02, 0.03, PINK, 0.5], [0, 0.075, -0.16, 0.022, 0.06, 0.022, CAC], [0, 0.11, -0.16, 0.014, 0.014, 0.014, PINK, 0.5]]));
  TR.GUNS.uzi_robot = mk('uzi', null, { 0: SV, 2: [0.5, 0.52, 0.58], 3: [0.3, 0.32, 0.36], 4: [CRED, 1] },
    both([[0.032, 0.015, -0.12, 0.004, 0.025, 0.025, CY, 1], [0.032, 0.015, -0.04, 0.004, 0.025, 0.025, CY, 1], [0.032, -0.022, -0.08, 0.004, 0.01, 0.1, BK], [0.032, 0.03, 0.04, 0.004, 0.012, 0.012, GOLD], [0.032, -0.03, 0.04, 0.004, 0.012, 0.012, GOLD]]).concat(
      [[0, 0.09, 0.03, 0.008, 0.05, 0.008, GM], [0, 0.122, 0.03, 0.02, 0.02, 0.02, CRED, 1]]));
  TR.GUNS.handcannon_royal = mk('handcannon', null, { 0: [0.42, 0.16, 0.62], 1: GOLD, 2: [0.15, 0.08, 0.22], 3: GOLDD, 4: GOLDD, 7: GOLD, 8: GOLD },
    rings([-0.05, -0.25], 0.02, 0.058, 0.073, 0.016, GOLD).concat([[0, 0.063, -0.12, 0.03, 0.012, 0.06, GOLD], [0, 0.076, -0.145, 0.01, 0.016, 0.01, GOLD], [0, 0.078, -0.12, 0.01, 0.02, 0.01, GOLD], [0, 0.076, -0.095, 0.01, 0.016, 0.01, GOLD]],
      both([[0.029, 0.02, -0.15, 0.004, 0.024, 0.024, CRED, 0.8]])));
  TR.GUNS.dualies_fireice = mk('dualies', null, { 0: CRED, 1: [HOT, 0.6], 2: [HOT, 0.6], 3: [0.5, 0.1, 0.08], 5: [HOT, 0.4], 10: [YEL, 1], 13: [0.3, 0.6, 1], 14: [WHT, 0.6], 15: [WHT, 0.6], 16: ICD, 18: [ICB, 0.4], 23: [CY, 1] },
    [[0, 0.062, -0.1, 0.01, 0.03, 0.06, HOT, 0.9], [0, 0.07, -0.14, 0.01, 0.045, 0.03, YEL, 0.9], [-0.42, 0.062, -0.1, 0.01, 0.03, 0.06, WHT, 0.7], [-0.42, 0.07, -0.14, 0.01, 0.045, 0.03, ICB, 0.7]]);
  TR.GUNS.flare_party = mk('flare', null, { 0: [0.55, 0.3, 0.9], 1: GOLD, 2: [0.3, 0.15, 0.5], 3: PINK },
    sideDots(0.037, [[0.04, -0.18], [0.0, -0.06]], 0.014, YEL, 0.5).concat(sideDots(0.037, [[0.005, -0.14], [0.04, -0.02]], 0.014, CY, 0.5), [[0, 0.02, -0.262, 0.05, 0.05, 0.012, WHT, 0.4]]), 8);
  TR.GUNS.sawedoff_steam = mk('sawedoff', PAL(WD, [0.3, 0.2, 0.12]), { 0: COPPER, 1: COPPER, 2: BRASS },
    both([[0.02, 0.02, -0.33, 0.042, 0.042, 0.02, BRASS], [0.02, 0.02, -0.14, 0.042, 0.042, 0.02, BRASS]]).concat(
      [[0, 0.055, -0.2, 0.04, 0.03, 0.04, BRASS], [0, 0.072, -0.2, 0.03, 0.004, 0.03, WHT, 0.3], [0, 0.075, -0.2, 0.004, 0.004, 0.024, CRED], [0.046, 0.0, -0.15, 0.012, 0.012, 0.2, COPPER]]));
  TR.GUNS.zapper_alien = mk('zapper', null, { 0: MINT, 1: PURP, 2: [LILAC, 1], 3: [LILAC, 0.7], 4: [0.25, 0.1, 0.4], 5: [LILAC, 0.6], 7: PURP },
    both([[0.027, 0.035, -0.15, 0.004, 0.022, 0.04, BK], [0.014, 0.105, -0.02, 0.006, 0.05, 0.006, MINT], [0.014, 0.135, -0.02, 0.016, 0.016, 0.016, LILAC, 1]]));
  const SHARD = (x, y) => [[x, y + 0.035, -0.1, 0.012, 0.03, 0.08, [0.9, 0.7, 1], 0.9], [x, y - 0.032, -0.14, 0.012, 0.025, 0.06, [0.9, 0.7, 1], 0.9]];
  TR.GUNS.daggers_crystal = skinOf('daggers', reskin(TR.GUNS.daggers.boxes, (c, i) => (i % 5 === 0 ? DPUR : i % 5 === 2 || i % 5 === 3 ? [[0.75, 0.5, 1], 0.9] : [VI, 0.5])).concat(SHARD(0, -0.01), SHARD(-0.2, -0.03)));
  // --- melee and the war horn ---
  const RBF = (x) => [[x, -0.02, -0.203, 0.104, 0.03, 0.012, CY, 1], [x, -0.02, -0.075, 0.115, 0.115, 0.02, GM], [x, 0.032, -0.14, 0.06, 0.006, 0.06, CY, 0.8]];
  TR.GUNS.fists_robot = skinOf('fists', reskin(TR.GUNS.fists.boxes, (c, i) => (i === 0 || i === 2 ? SV : GM)).concat(RBF(0), RBF(-0.46)));
  const PAW = (x) => [[x, -0.02, -0.15, 0.13, 0.12, 0.14, FUR], [x - 0.04, 0.0, -0.235, 0.02, 0.025, 0.04, BONE], [x, 0.0, -0.235, 0.02, 0.025, 0.04, BONE], [x + 0.04, 0.0, -0.235, 0.02, 0.025, 0.04, BONE], [x, 0.042, -0.14, 0.06, 0.006, 0.05, [0.95, 0.6, 0.65]]];
  TR.GUNS.fists_bear = skinOf('fists', reskin(TR.GUNS.fists.boxes, () => FUR).concat(PAW(0), PAW(-0.46)));
  TR.GUNS.balisong_rainbow = skinOf('balisong', reskin(TR.GUNS.balisong.boxes, (c, i) => (i >= 1 && i <= 6 ? [[CRED, ORG, YEL, LIME, SKY, PURP][i - 1], 0.5] : i >= 7 && i <= 11 ? [WHT, 0.8]
    : i === 14 || i === 15 ? [0.12, 0.1, 0.2] : i >= 17 && i <= 24 ? [[CRED, YEL, LIME, SKY][(i - 17) % 4], 0.8] : i >= 25 ? GOLD : c)));
  TR.GUNS.bat_glow = mk('bat', null, { 0: WHT, 1: [LIME, 1], 2: [LIME, 1], 3: [0.1, 0.1, 0.12], 4: WHT }, [[0, -0.02, -0.5, 0.04, 0.04, 0.02, WHT]]);
  TR.GUNS.bat_bread = mk('bat', null, { 0: CRUST, 1: CRUST, 2: CRUST, 3: [0.95, 0.95, 0.9], 4: [0.74, 0.5, 0.22] },
    [-0.08, -0.18, -0.28, -0.38].map((z) => [0, 0.006, z, 0.04, 0.006, 0.03, [0.97, 0.86, 0.62]]).concat([[0, -0.02, -0.5, 0.045, 0.045, 0.03, [0.74, 0.5, 0.22]]]));
  TR.GUNS.katana_moon = mk('katana', null, { 0: NAVY, 1: [WHT, 0.4], 2: [WHT, 0.4], 3: [0.75, 0.8, 0.95], 4: [[0.75, 0.88, 1], 0.8], 5: [[0.75, 0.88, 1], 0.8] },
    [[0, -0.012, -0.4, 0.012, 0.01, 0.7, WHT, 1], [0, 0.036, -0.02, 0.02, 0.022, 0.016, YEL, 0.9]]);
  TR.GUNS.katana_venom = mk('katana', null, { 0: [0.25, 0.1, 0.4], 1: [LIME, 0.5], 2: [LIME, 0.5], 3: [0.3, 0.12, 0.45], 4: [[0.3, 0.9, 0.25], 0.8], 5: [[0.3, 0.9, 0.25], 0.8] },
    [-0.2, -0.4, -0.6].map((z) => [0, -0.042, z, 0.008, 0.03, 0.02, LIME, 0.9]).concat([[0, 0.008, -0.4, 0.012, 0.006, 0.7, [0.1, 0.3, 0.1]]]));
  TR.GUNS.hammer_thunder = mk('hammer', null, { 0: [0.35, 0.22, 0.12], 1: BRN, 2: SV, 3: [0.6, 0.64, 0.72], 4: [0.8, 0.84, 0.92], 5: [0.8, 0.84, 0.92], 6: [CY, 1] },
    both([[0.062, 0.05, -0.46, 0.004, 0.012, 0.05, CY, 1], [0.062, 0.035, -0.44, 0.004, 0.03, 0.012, CY, 1], [0.062, 0.02, -0.42, 0.004, 0.012, 0.05, CY, 1]]).concat([[0, 0.106, -0.44, 0.03, 0.012, 0.03, CY, 1]]));
  TR.GUNS.spear_trident = mk('spear', null, { 0: [0.1, 0.5, 0.55], 1: GOLD, 2: GOLD, 3: [GOLD, 0.3], 4: [GOLD, 0.3], 5: [GOLD, 0.3], 6: SKY },
    [[0, 0.06, -0.93, 0.012, 0.02, 0.2, GOLD, 0.3], [0, -0.08, -0.93, 0.012, 0.02, 0.2, GOLD, 0.3], [0, -0.01, -0.83, 0.012, 0.16, 0.02, GOLD, 0.3], [0, 0.06, -1.04, 0.012, 0.012, 0.03, GOLD, 0.3], [0, -0.08, -1.04, 0.012, 0.012, 0.03, GOLD, 0.3]]);
  TR.GUNS.axe_crystal = mk('axe', null, { 0: [0.85, 0.87, 0.95], 1: [0.3, 0.5, 0.8], 2: [AQUA, 0.6], 3: [GEM, 0.8], 4: [WHT, 1], 5: [AQUA, 0.6] },
    [[0, 0.1, -0.24, 0.012, 0.05, 0.03, GEM, 0.8], [0, 0.09, -0.42, 0.012, 0.04, 0.03, GEM, 0.8], [0, -0.09, -0.33, 0.016, 0.04, 0.03, GEM, 0.8]]);
  TR.GUNS.chainsaw_gator = mk('chainsaw', null, { 0: GRN, 1: [0.75, 0.85, 0.6], 2: WHT, 3: WHT, 4: WHT, 9: YEL, 10: DGRN },
    both([[0.035, 0.085, -0.1, 0.03, 0.03, 0.03, GRN], [0.035, 0.09, -0.117, 0.02, 0.016, 0.004, YEL, 0.8]]).concat(
      [-0.2, -0.3, -0.4, -0.5, -0.6].map((z) => [0, 0.058, z, 0.02, 0.014, 0.02, WHT]), [-0.25, -0.35, -0.45, -0.55].map((z) => [0, -0.058, z, 0.02, 0.014, 0.02, WHT])));
  TR.GUNS.warhorn_unicorn = mk('warhorn', null, { 0: PINK, 1: WHT, 2: [1, 0.85, 0.92], 3: WHT, 4: [1, 0.85, 0.92], 5: WHT, 6: [GOLD, 0.5], 7: [PINK, 0.5], 8: [SKY, 0.5] },
    [[0.07, 0.2, -0.3, 0.012, 0.012, 0.012, YEL, 1], [-0.075, 0.1, -0.22, 0.01, 0.01, 0.01, WHT, 1], [0, 0.23, -0.33, 0.012, 0.012, 0.012, PINK, 1]]);
  // --- New Year skins: every part is repainted by how light it was, and glowing dots run along the biggest part ---
  const lum = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
  const nySkin = (wep, pal, dots, dotGlow) => {
    const base = TR.GUNS[wep], bx = base.boxes;
    let big = bx[0];
    for (const a of bx) if (a[3] * a[4] * a[5] > big[3] * big[4] * big[5]) big = a;
    // the weapon's own colours, darkest first: each one gets its own shade, so the shape still reads
    const tones = [];
    for (const a of bx) if (!a[7] && !tones.some((t) => Math.abs(lum(t) - lum(a[6])) < 0.012)) tones.push(a[6]);
    tones.sort((a, b) => lum(a) - lum(b));
    const shade = (c) => { let k = 0; for (let t = 1; t < tones.length; t++) if (Math.abs(lum(tones[t]) - lum(c)) < Math.abs(lum(tones[k]) - lum(c))) k = t; return pal[tones.length < 2 ? pal.length - 1 : Math.round(k / (tones.length - 1) * (pal.length - 1))]; };
    const boxes = reskin(bx, (c, i) => (bx[i][7] ? c : shade(c)));
    const n = Math.max(3, Math.min(7, Math.round(big[5] / 0.07))), extra = [];
    for (let k = 0; k < n; k++) extra.push([big[0] + big[3] / 2 + 0.002, big[1] + (k % 2 ? 0.2 : -0.2) * big[4], big[2] - big[5] / 2 + (k + 0.5) * big[5] / n, 0.004, 0.02, 0.02, dots[k % dots.length], dotGlow]);
    return skinOf(wep, boxes.concat(both(extra)));
  };
  const NYN = [0.05, 0.06, 0.18], NYB = [0.12, 0.15, 0.4], PARTY = [[1, 0.32, 0.3], [1, 0.84, 0.25], [0.35, 0.95, 0.5], [0.35, 0.7, 1], [0.9, 0.5, 1]];
  TR.GUNS.rifle_ny = nySkin('rifle', [NYN, [0.08, 0.1, 0.28], NYB, GOLDD, GOLD], [YEL, WHT], 0.9);
  TR.GUNS.smg_ny = nySkin('smg', [[0.1, 0.05, 0.2], [0.24, 0.12, 0.44], PURP, [0.78, 0.42, 0.95], PINK], PARTY, 1);
  TR.GUNS.shotgun_ny = nySkin('shotgun', [GOLDD, [0.62, 0.65, 0.74], [0.8, 0.82, 0.88], WHT, GOLD], PARTY, 0.35);
  TR.GUNS.sniper_ny = nySkin('sniper', [BK, [0.1, 0.1, 0.14], [0.2, 0.2, 0.27], GOLDD, GOLD], [GOLD, WHT], 1);
  TR.GUNS.pistol_ny = nySkin('pistol', [[0.3, 0.31, 0.38], [0.56, 0.58, 0.66], GOLDD, GOLD, WHT], [WHT, YEL], 1);
  TR.GUNS.katana_ny = nySkin('katana', [NIGHT, [0.2, 0.1, 0.36], PURP, GOLD, [[1, 0.5, 0.75], 0.7]], [YEL, CY, PINK], 1);
  TR.SKINS = {
    jungle: { wep: 'sniper', model: 'sniper_jungle', name: 'Jungle Longshot', tip: 'A green sniper with camo patches' },
    firework: { wep: 'rpg', model: 'rpg_firework', name: 'Firework Launcher', tip: 'A striped party tube for the rocket launcher' },
    stars: { wep: 'daggers', model: 'daggers_star', name: 'Throwing Stars', tip: 'Four-point stars instead of daggers' },
    // New Year skins: in the shop from 27 December to 14 January
    nyrifle: { wep: 'rifle', model: 'rifle_ny', name: 'Midnight Gold', r: 'e', only: 'ny', tip: 'Midnight blue and gold with glowing lights' },
    nysmg: { wep: 'smg', model: 'smg_ny', name: 'Party Lights', r: 'r', only: 'ny', tip: 'Purple and pink with a row of party lights' },
    nyshotgun: { wep: 'shotgun', model: 'shotgun_ny', name: 'Confetti Cannon', r: 'r', only: 'ny', tip: 'White and gold with confetti dots' },
    nysniper: { wep: 'sniper', model: 'sniper_ny', name: 'Countdown', r: 'l', only: 'ny', tip: 'Black and gold, with glowing marks like a clock at midnight' },
    nypistol: { wep: 'pistol', model: 'pistol_ny', name: 'Sparkler', r: 'c', only: 'ny', tip: 'Shining gold with white sparks' },
    nykatana: { wep: 'katana', model: 'katana_ny', name: 'Firework Blade', r: 'e', only: 'ny', tip: 'A glowing pink blade with firework sparks' },
    neon: { wep: 'rifle', model: 'rifle_neon', name: 'Neon Vector', tip: 'A black rifle with glowing cyan lines' },
    dragon: { wep: 'shotgun', model: 'shotgun_dragon', name: 'Dragon Breath', tip: 'A red dragon with horns, teeth and gold spines' },
    blaster: { wep: 'pistol', model: 'pistol_blaster', name: 'Space Blaster', tip: 'A white toy ray gun with glowing rings' },
    bee: { wep: 'smg', model: 'smg_bee', name: 'Bumblebee', tip: 'Yellow and black stripes, with wings and a stinger' },
    sheriff: { wep: 'revolver', model: 'revolver_gold', name: 'Golden Sheriff', tip: 'A gold revolver with a pearl grip and a star' },
    ember: { wep: 'katana', model: 'katana_ember', name: 'Ember Edge', tip: 'A blade that glows like hot metal' },
    candy: { wep: 'bat', model: 'bat_candy', name: 'Candy Cane', only: 'xmas', tip: 'A red and white striped cane with a hook' },
    mallet: { wep: 'hammer', model: 'hammer_toy', name: 'Toy Mallet', tip: 'A big red and yellow toy hammer' },
    gloves: { wep: 'fists', model: 'fists_gloves', name: 'Boxing Gloves', tip: 'Big red gloves for your bare hands' },
    frost: { wep: 'bow', model: 'bow_frost', name: 'Frost Bow', only: 'xmas', tip: 'An ice bow with a glowing string' },
    magma: { wep: 'axe', model: 'axe_magma', name: 'Magma Axe', tip: 'A stone axe with glowing cracks' },
    // r is how rare a skin is: c common, r rare, e epic, l legendary. It sets the price in the shop.
    arctic: { wep: 'rifle', model: 'rifle_arctic', name: 'Snow Fox', r: 'r', only: 'xmas', tip: 'A white winter rifle with ice-blue patches' },
    soaker: { wep: 'rifle', model: 'rifle_soaker', name: 'Super Splasher', r: 'e', tip: 'A bright toy water blaster with a tank on top' },
    pumpkin: { wep: 'shotgun', model: 'shotgun_pumpkin', name: 'Pumpkin Popper', r: 'e', tip: 'An orange pumpkin with a glowing face' },
    shark: { wep: 'shotgun', model: 'shotgun_shark', name: 'Shark Bite', r: 'l', tip: 'A shark with a fin, teeth and a tail' },
    royal: { wep: 'sniper', model: 'sniper_royal', name: 'Royal Longshot', r: 'l', tip: 'White and gold with a red jewel' },
    cotton: { wep: 'sniper', model: 'sniper_cotton', name: 'Cotton Candy', r: 'r', tip: 'Pink and sky-blue stripes' },
    ladybug: { wep: 'smg', model: 'smg_ladybug', name: 'Ladybug', r: 'r', tip: 'Red with black spots and feelers' },
    circuit: { wep: 'smg', model: 'smg_circuit', name: 'Circuit Breaker', r: 'e', tip: 'A green board with glowing lines' },
    thunder: { wep: 'burst', model: 'burst_thunder', name: 'Thunderbolt', r: 'e', tip: 'Dark blue with glowing lightning' },
    melon: { wep: 'lmg', model: 'lmg_melon', name: 'Melon Muncher', r: 'r', tip: 'A striped watermelon with a red ammo box' },
    carrot: { wep: 'rpg', model: 'rpg_carrot', name: 'Carrot Cannon', r: 'e', tip: 'A giant carrot with leaves at the back' },
    gumball: { wep: 'launcher', model: 'launcher_gumball', name: 'Gumball Machine', r: 'e', tip: 'A red launcher with a drum of gumballs' },
    pirate: { wep: 'heavyrifle', model: 'heavyrifle_pirate', name: "Captain's Rifle", r: 'e', tip: 'Dark wood, gold bands and a pirate badge' },
    hazard: { wep: 'carbine', model: 'carbine_hazard', name: 'Caution Tape', r: 'c', tip: 'Yellow and black stripes with a warning light' },
    rainbow: { wep: 'minigun', model: 'minigun_rainbow', name: 'Rainbow Spinner', r: 'l', tip: 'Every barrel is a different colour' },
    bones: { wep: 'dbarrel', model: 'dbarrel_bones', name: 'Old Bones', r: 'r', tip: 'Two bone barrels on a dark stock' },
    slime: { wep: 'autoshot', model: 'autoshot_slime', name: 'Slime Blaster', r: 'e', tip: 'Dripping with glowing green goo' },
    blossom: { wep: 'dmr', model: 'dmr_blossom', name: 'Cherry Blossom', r: 'r', tip: 'Dark wood covered in pink flowers' },
    space: { wep: 'heavysniper', model: 'heavysniper_space', name: 'Deep Space', r: 'l', tip: 'A purple night sky with stars and a ringed scope' },
    heart: { wep: 'crossbow', model: 'crossbow_heart', name: 'Heartstring', r: 'e', tip: 'Pink and white, with a heart on the bolt' },
    prism: { wep: 'laser', model: 'laser_prism', name: 'Prism Beam', r: 'l', tip: 'A white laser with glowing rainbow lines' },
    crayon: { wep: 'minirockets', model: 'minirockets_crayon', name: 'Crayon Box', r: 'r', tip: 'Four rockets in four crayon colours' },
    pinstripe: { wep: 'tommy', model: 'tommy_pinstripe', name: 'Pinstripe', r: 'e', tip: 'A striped suit and a gold drum' },
    desert: { wep: 'scout', model: 'scout_desert', name: 'Desert Fox', r: 'c', tip: 'Sand colour with brown stripes and little ears' },
    sauce: { wep: 'flamer', model: 'flamer_sauce', name: 'Hot Sauce', r: 'r', tip: 'A bottle of hot sauce for a fuel tank' },
    solar: { wep: 'railgun', model: 'railgun_solar', name: 'Solar Rail', r: 'l', tip: 'Gold rails around a glowing sun core' },
    beach: { wep: 'bouncer', model: 'bouncer_beach', name: 'Beach Ball', r: 'c', tip: 'White with bright beach-ball bands' },
    jelly: { wep: 'plasma', model: 'plasma_jelly', name: 'Jellyfish', r: 'e', tip: 'A glowing pink jellyfish with tentacles' },
    sun: { wep: 'bow', model: 'bow_sun', name: 'Sun Bow', r: 'l', tip: 'A golden bow with a glowing string' },
    vine: { wep: 'bow', model: 'bow_vine', name: 'Vine Bow', r: 'r', tip: 'Green vines, leaves and flowers' },
    water: { wep: 'pistol', model: 'pistol_water', name: 'Water Pistol', r: 'c', tip: 'A see-through blue squirt gun' },
    midnight: { wep: 'pistol', model: 'pistol_midnight', name: 'Midnight Star', r: 'r', tip: 'Dark purple with glowing stars and a moon' },
    cactus: { wep: 'revolver', model: 'revolver_cactus', name: 'Cactus Jack', r: 'r', tip: 'A prickly green cactus in a pot' },
    robot: { wep: 'uzi', model: 'uzi_robot', name: 'Robo Buddy', r: 'r', tip: 'A silver robot with glowing eyes' },
    king: { wep: 'handcannon', model: 'handcannon_royal', name: "King's Cannon", r: 'l', tip: 'Purple and gold with a crown on top' },
    fireice: { wep: 'dualies', model: 'dualies_fireice', name: 'Fire and Ice', r: 'l', tip: 'One hot pistol and one frozen pistol' },
    party: { wep: 'flare', model: 'flare_party', name: 'Party Popper', r: 'c', tip: 'Purple with confetti dots' },
    steam: { wep: 'sawedoff', model: 'sawedoff_steam', name: 'Steam Pipe', r: 'e', tip: 'Copper pipes, brass rings and a dial' },
    alien: { wep: 'zapper', model: 'zapper_alien', name: 'Alien Zapper', r: 'r', tip: 'A green alien with big eyes and feelers' },
    crystal: { wep: 'daggers', model: 'daggers_crystal', name: 'Crystal Shards', r: 'e', tip: 'Glowing purple crystal blades' },
    robofist: { wep: 'fists', model: 'fists_robot', name: 'Robo Fists', r: 'e', tip: 'Steel hands with glowing knuckles' },
    bear: { wep: 'fists', model: 'fists_bear', name: 'Bear Paws', r: 'r', tip: 'Furry paws with claws' },
    butterfly: { wep: 'balisong', model: 'balisong_rainbow', name: 'Rainbow Butterfly', r: 'l', tip: 'A rainbow blade and glowing handles' },
    glow: { wep: 'bat', model: 'bat_glow', name: 'Glow Stick', r: 'r', tip: 'A bright green glowing stick' },
    bread: { wep: 'bat', model: 'bat_bread', name: 'Baguette', r: 'c', tip: 'A long loaf of crusty bread' },
    moon: { wep: 'katana', model: 'katana_moon', name: 'Moonlight', r: 'e', tip: 'A pale blue glowing blade' },
    venom: { wep: 'katana', model: 'katana_venom', name: 'Venom Fang', r: 'e', tip: 'A green blade that drips' },
    storm: { wep: 'hammer', model: 'hammer_thunder', name: 'Thunder Hammer', r: 'e', tip: 'A steel head with glowing lightning' },
    trident: { wep: 'spear', model: 'spear_trident', name: 'Sea Trident', r: 'l', tip: 'A golden fork with three points' },
    gem: { wep: 'axe', model: 'axe_crystal', name: 'Crystal Axe', r: 'e', tip: 'A glowing blue crystal blade' },
    gator: { wep: 'chainsaw', model: 'chainsaw_gator', name: 'Gator Saw', r: 'r', tip: 'A green gator with eyes and teeth' },
    unicorn: { wep: 'warhorn', model: 'warhorn_unicorn', name: 'Unicorn Horn', r: 'l', tip: 'White and pink with sparkles' }
  };
  // ---- shaped skins for the things you throw: each one is a whole new little model, sitting where the plain one sits ----
  {
    const T = (wep, list) => { TR.GUNS[wep + '_fun'] = skinOf(wep, list.map((q) => [q[0], q[1], q[2] - 0.06, q[3], q[4], q[5], q[6], q[7] || 0])); };
    const eyes = (x, y, z, s) => both([[x, y, z, s, s, s, WHT], [x + s * 0.3, y, z - s * 0.3, s * 0.6, s * 0.6, s * 0.6, BK]]);
    const RED2 = [0.9, 0.16, 0.14], CHEESE = [1, 0.82, 0.3], STICK = [0.85, 0.7, 0.45], GLASS = [1, 1, 0.82];
    // pineapple
    T('grenade', [[0, 0, 0, 0.1, 0.12, 0.1, [1, 0.78, 0.2]], [0, 0.03, 0, 0.104, 0.012, 0.104, ORG], [0, -0.03, 0, 0.104, 0.012, 0.104, ORG], [0.02, 0, 0, 0.012, 0.124, 0.104, ORG], [-0.02, 0, 0, 0.012, 0.124, 0.104, ORG],
      [0, 0.09, 0, 0.03, 0.07, 0.03, GRN], [0.03, 0.078, 0, 0.02, 0.045, 0.02, DGRN], [-0.03, 0.078, 0, 0.02, 0.045, 0.02, DGRN], [0, 0.078, 0.03, 0.02, 0.045, 0.02, DGRN], [0, 0.078, -0.03, 0.02, 0.045, 0.02, DGRN]]);
    // puffer fish
    T('impact', [[0, 0.015, 0, 0.11, 0.08, 0.11, [1, 0.72, 0.25]], [0, -0.035, 0, 0.106, 0.04, 0.106, WHT], [0, 0.07, 0, 0.02, 0.03, 0.02, ORG], [0, 0.065, 0.035, 0.016, 0.022, 0.016, ORG], [0, 0.065, -0.035, 0.016, 0.022, 0.016, ORG],
      [0.065, 0.02, 0.02, 0.022, 0.016, 0.016, ORG], [-0.065, 0.02, 0.02, 0.022, 0.016, 0.016, ORG], [0.065, -0.01, -0.02, 0.022, 0.016, 0.016, ORG], [-0.065, -0.01, -0.02, 0.022, 0.016, 0.016, ORG],
      [0, 0.01, 0.07, 0.012, 0.05, 0.035, ORG], [0, -0.01, -0.058, 0.03, 0.014, 0.008, [1, 0.5, 0.55]]].concat(eyes(0.04, 0.03, -0.05, 0.024)));
    // octopus
    T('sticky', [[0, 0.025, 0, 0.1, 0.09, 0.1, PURP], [0, 0.075, 0, 0.07, 0.02, 0.07, PURP], [0.035, -0.045, 0.035, 0.026, 0.06, 0.026, LILAC], [-0.035, -0.045, 0.035, 0.026, 0.06, 0.026, LILAC], [0.035, -0.045, -0.035, 0.026, 0.06, 0.026, LILAC], [-0.035, -0.045, -0.035, 0.026, 0.06, 0.026, LILAC],
      [0.035, -0.08, 0.035, 0.018, 0.012, 0.018, PINK], [-0.035, -0.08, 0.035, 0.018, 0.012, 0.018, PINK], [0.035, -0.08, -0.035, 0.018, 0.012, 0.018, PINK], [-0.035, -0.08, -0.035, 0.018, 0.012, 0.018, PINK]].concat(eyes(0.03, 0.035, -0.046, 0.024)));
    // treasure chest
    T('satchel', [[0, -0.02, 0, 0.16, 0.09, 0.2, BRN], [0, 0.045, 0, 0.16, 0.05, 0.2, [0.55, 0.34, 0.18]], [0, 0.074, 0, 0.13, 0.02, 0.2, [0.55, 0.34, 0.18]], [0, 0.01, -0.06, 0.166, 0.16, 0.02, GOLD], [0, 0.01, 0.06, 0.166, 0.16, 0.02, GOLD],
      [0, 0.022, 0, 0.164, 0.012, 0.204, GOLDD], [0, 0.01, -0.104, 0.04, 0.05, 0.012, [GOLD, 0.6]], [0, 0.005, -0.111, 0.014, 0.02, 0.004, BK], [0.05, 0.088, 0.03, 0.02, 0.014, 0.02, [GEM, 0.9]], [-0.04, 0.088, -0.04, 0.02, 0.014, 0.02, [CRED, 0.7]], [0, 0.09, 0, 0.024, 0.016, 0.024, [GOLD, 0.8]]].map((q) => (Array.isArray(q[6][0]) ? [q[0], q[1], q[2], q[3], q[4], q[5], q[6][0], q[6][1]] : q)));
    // birthday candles
    T('dynamite', [-0.055, 0, 0.055].flatMap((z, i) => { const c = [PINK, SKY, YEL][i]; return [[0, 0, z, 0.05, 0.2, 0.05, c], [0, 0.05, z, 0.054, 0.02, 0.054, WHT], [0, -0.04, z, 0.054, 0.02, 0.054, WHT], [0, 0.108, z, 0.008, 0.02, 0.008, BK], [0, 0.132, z, 0.02, 0.032, 0.02, HOT, 1], [0, 0.152, z, 0.01, 0.016, 0.01, YEL, 1]]; }));
    // disco ball
    T('cluster', [[0, 0, 0, 0.12, 0.12, 0.12, SV], [0, 0.075, 0, 0.012, 0.04, 0.012, GY], [0, 0.098, 0, 0.03, 0.01, 0.03, GY]].concat(
      both([[0.061, 0.03, 0.03, 0.004, 0.03, 0.03, CY, 0.9], [0.061, -0.03, -0.03, 0.004, 0.03, 0.03, PINK, 0.9], [0.061, 0.03, -0.03, 0.004, 0.03, 0.03, WHT, 0.6], [0.061, -0.03, 0.03, 0.004, 0.03, 0.03, YEL, 0.9]]),
      [[0.03, 0.03, -0.061, 0.03, 0.03, 0.004, YEL, 0.9], [-0.03, -0.03, -0.061, 0.03, 0.03, 0.004, CY, 0.9], [-0.03, 0.03, -0.061, 0.03, 0.03, 0.004, PINK, 0.9], [0.03, -0.03, -0.061, 0.03, 0.03, 0.004, WHT, 0.6],
        [0.03, 0.03, 0.061, 0.03, 0.03, 0.004, PINK, 0.9], [-0.03, -0.03, 0.061, 0.03, 0.03, 0.004, YEL, 0.9], [0.03, 0.061, 0.03, 0.03, 0.004, 0.03, CY, 0.9], [-0.03, 0.061, -0.03, 0.03, 0.004, 0.03, LIME, 0.9]]));
    // fizzy pop bottle
    T('molotov', [[0, -0.03, 0, 0.08, 0.14, 0.08, ORG], [0, -0.03, 0, 0.084, 0.05, 0.084, WHT], [0, -0.03, -0.043, 0.04, 0.03, 0.002, CRED], [0, 0.06, 0, 0.06, 0.04, 0.06, ORG], [0, 0.11, 0, 0.034, 0.07, 0.034, [1, 0.7, 0.3]], [0, 0.152, 0, 0.042, 0.02, 0.042, CRED],
      [0.02, 0.02, -0.042, 0.012, 0.012, 0.004, WHT, 0.8], [-0.015, 0.045, -0.042, 0.008, 0.008, 0.004, WHT, 0.8], [0.005, -0.075, -0.042, 0.01, 0.01, 0.004, WHT, 0.8]]);
    // pizza
    T('mine', [[0, -0.03, 0, 0.2, 0.03, 0.2, CRUST], [0, -0.012, 0, 0.17, 0.012, 0.17, CHEESE], [0.045, -0.004, 0.04, 0.036, 0.008, 0.036, RED2], [-0.05, -0.004, 0.03, 0.036, 0.008, 0.036, RED2], [0.03, -0.004, -0.05, 0.036, 0.008, 0.036, RED2], [-0.04, -0.004, -0.045, 0.036, 0.008, 0.036, RED2],
      [0, -0.004, 0, 0.03, 0.008, 0.03, RED2], [0.065, -0.004, -0.01, 0.016, 0.008, 0.016, GRN], [-0.01, -0.004, 0.065, 0.016, 0.008, 0.016, GRN], [-0.07, -0.004, -0.005, 0.016, 0.008, 0.016, GRN], [0, 0.006, 0, 0.014, 0.014, 0.014, CRED, 1]]);
    // light bulb
    T('flash', [[0, -0.065, 0, 0.046, 0.05, 0.046, GY], [0, -0.05, 0, 0.05, 0.008, 0.05, SV], [0, -0.07, 0, 0.05, 0.008, 0.05, SV], [0, -0.095, 0, 0.024, 0.014, 0.024, BK], [0, 0.01, 0, 0.076, 0.09, 0.076, GLASS, 0.75], [0, 0.066, 0, 0.054, 0.024, 0.054, GLASS, 0.75], [0, -0.01, 0, 0.012, 0.05, 0.012, HOT, 1]]);
    // spray can
    T('smoke', [[0, -0.01, 0, 0.075, 0.15, 0.075, CY], [0, 0.01, 0, 0.079, 0.04, 0.079, PINK], [0, -0.04, 0, 0.079, 0.016, 0.079, YEL], [0, 0.07, 0, 0.066, 0.014, 0.066, SV], [0, 0.092, 0, 0.04, 0.03, 0.04, WHT], [0, 0.098, -0.026, 0.012, 0.012, 0.014, BK], [0, -0.088, 0, 0.066, 0.01, 0.066, SV]]);
    // ice lolly
    T('freeze', [[0, 0.055, 0, 0.05, 0.05, 0.1, PINK], [0, 0.01, 0, 0.05, 0.05, 0.1, WHT], [0, -0.035, 0, 0.05, 0.05, 0.1, SKY], [0, 0.085, 0, 0.05, 0.012, 0.07, PINK], [0, -0.1, 0, 0.016, 0.09, 0.03, STICK],
      [0.026, 0.06, 0.02, 0.004, 0.014, 0.014, WHT, 0.7], [0.026, -0.03, -0.02, 0.004, 0.014, 0.014, WHT, 0.7], [-0.026, 0.01, 0.025, 0.004, 0.014, 0.014, [0.6, 0.9, 1], 0.7]]);
    // ringed planet
    T('vortex', [[0, 0, 0, 0.1, 0.1, 0.1, PURP], [0, 0.03, 0, 0.102, 0.016, 0.102, LILAC], [0, -0.028, 0, 0.102, 0.012, 0.102, DPUR], [0, 0, 0, 0.19, 0.008, 0.19, GOLD, 0.6], [0, 0, 0, 0.15, 0.012, 0.15, NIGHT],
      [0.07, 0.07, 0.03, 0.012, 0.012, 0.012, WHT, 1], [-0.06, 0.08, -0.04, 0.01, 0.01, 0.01, YEL, 1], [0.03, -0.075, -0.06, 0.01, 0.01, 0.01, CY, 1]]);
    const FUN = { grenade: ['Pineapple', 'r', 'A spiky yellow pineapple with green leaves'], impact: ['Puffer Fish', 'e', 'A round spiky fish with big eyes'], sticky: ['Sticky Octopus', 'e', 'A purple octopus that grabs on'],
      satchel: ['Treasure Chest', 'l', 'A wooden chest with gold bands and jewels'], dynamite: ['Birthday Candles', 'r', 'Three striped candles with real flames'], cluster: ['Disco Ball', 'l', 'A mirror ball with glowing tiles'],
      molotov: ['Fizzy Pop', 'r', 'A bottle of orange soda with bubbles'], mine: ['Pizza Trap', 'e', 'A whole pizza nobody should step on'], flash: ['Bright Idea', 'r', 'A glowing light bulb'],
      smoke: ['Spray Paint', 'c', 'A bright spray can'], freeze: ['Ice Lolly', 'r', 'A three-colour ice lolly on a stick'], vortex: ['Ringed Planet', 'l', 'A purple planet with a golden ring'] };
    for (const wep in FUN) TR.SKINS['fun_' + wep] = { wep, model: wep + '_fun', name: FUN[wep][0], r: FUN[wep][1], tip: FUN[wep][2] };
  }
  // ---- shaped skins for guns: a new paint job plus parts that turn the gun into an animal, a rocket or a robot ----
  {
    const repaint = (wep, pal) => {
      const bx = TR.GUNS[wep].boxes, tones = [];
      for (const q of bx) if (!q[7] && !tones.some((t) => Math.abs(lum(t) - lum(q[6])) < 0.012)) tones.push(q[6]);
      tones.sort((x, y) => lum(x) - lum(y));
      const shade = (c) => { let k = 0; for (let t = 1; t < tones.length; t++) if (Math.abs(lum(tones[t]) - lum(c)) < Math.abs(lum(tones[k]) - lum(c))) k = t; return pal[tones.length < 2 ? pal.length - 1 : Math.round(k / (tones.length - 1) * (pal.length - 1))]; };
      return reskin(bx, (c, i) => (bx[i][7] ? c : shade(c)));
    };
    // B describes the gun's biggest part (its body) and its nose (the very front), so the new parts land in the right place on any gun
    const kit = (wep, pal, make) => {
      const bx = TR.GUNS[wep].boxes; let big = bx[0], nose = bx[0];
      for (const q of bx) { if (q[3] * q[4] * q[5] > big[3] * big[4] * big[5]) big = q; if (q[2] - q[5] / 2 < nose[2] - nose[5] / 2) nose = q; }
      const B = { x: big[0], y: big[1], w: big[3], h: big[4], len: big[5], top: big[1] + big[4] / 2, bot: big[1] - big[4] / 2, z0: big[2] - big[5] / 2, z1: big[2] + big[5] / 2, nx: nose[0], ny: nose[1], nz: nose[2] - nose[5] / 2, nw: Math.max(0.02, Math.min(0.05, Math.max(nose[3], nose[4]))) };
      return skinOf(wep, repaint(wep, pal).concat(make(B)));
    };
    const side = (B, y, z, s, col, glow) => both([[B.w / 2 + 0.002, y, z, 0.004, s, s, col, glow || 0]]).map((q) => [q[0] + B.x, q[1], q[2], q[3], q[4], q[5], q[6], q[7]]);
    const KITS = {
      dino: { name: 'Dino', r: 'e', tip: 'A green dinosaur with spikes, teeth and yellow eyes', pal: [[0.08, 0.2, 0.1], [0.12, 0.36, 0.16], [0.2, 0.55, 0.22], [0.4, 0.75, 0.3], [0.85, 0.9, 0.55]],
        make: (B) => [0, 1, 2, 3].map((k) => [B.x, B.top + 0.012, B.z0 + (k + 0.5) * B.len / 4, 0.014, 0.024, Math.min(0.03, B.len / 6), ORG, 0]).concat(
          side(B, B.y + B.h * 0.2, B.z0 + Math.min(0.04, B.len * 0.2), 0.022, YEL, 0.8), side(B, B.y + B.h * 0.2, B.z0 + Math.min(0.04, B.len * 0.2) - 0.004, 0.009, BK, 0).map((q) => [q[0] * 1.02, q[1], q[2], q[3], q[4], q[5], q[6], q[7]]),
          [[B.nx - B.nw * 0.3, B.ny - B.nw / 2 - 0.006, B.nz + 0.01, 0.008, 0.014, 0.008, WHT, 0], [B.nx + B.nw * 0.3, B.ny - B.nw / 2 - 0.006, B.nz + 0.01, 0.008, 0.014, 0.008, WHT, 0], [B.x, B.y, B.z1 + 0.014, 0.016, 0.016, 0.03, [0.2, 0.55, 0.22], 0]]) },
      bunny: { name: 'Bunny', r: 'r', tip: 'A white rabbit with tall ears, a pink nose and a fluffy tail', pal: [[0.55, 0.5, 0.55], [0.78, 0.74, 0.78], [0.9, 0.88, 0.9], [0.97, 0.96, 0.97], [1, 0.75, 0.86]],
        make: (B) => [[B.x - B.w * 0.25, B.top + 0.06, B.z0 + B.len * 0.25, 0.02, 0.12, 0.03, WHT, 0], [B.x + B.w * 0.25, B.top + 0.06, B.z0 + B.len * 0.25, 0.02, 0.12, 0.03, WHT, 0],
          [B.x - B.w * 0.25, B.top + 0.06, B.z0 + B.len * 0.25 - 0.016, 0.011, 0.085, 0.002, PINK, 0], [B.x + B.w * 0.25, B.top + 0.06, B.z0 + B.len * 0.25 - 0.016, 0.011, 0.085, 0.002, PINK, 0],
          [B.nx, B.ny, B.nz - 0.006, B.nw * 0.6, B.nw * 0.6, 0.012, PINK, 0], [B.x, B.y, B.z1 + 0.014, 0.034, 0.034, 0.028, WHT, 0]].concat(side(B, B.y + B.h * 0.15, B.z0 + Math.min(0.04, B.len * 0.2), 0.016, BK, 0)) },
      rocket: { name: 'Rocket Ship', r: 'e', tip: 'A white rocket with red fins, a nose cone and glowing windows', pal: [[0.5, 0.52, 0.58], [0.72, 0.74, 0.8], [0.86, 0.87, 0.9], [0.96, 0.96, 0.98], [0.9, 0.16, 0.14]],
        make: (B) => [[B.x, B.top + 0.022, B.z1 - 0.035, 0.008, 0.045, 0.07, CRED, 0], [B.x + B.w / 2 + 0.02, B.y, B.z1 - 0.035, 0.04, 0.008, 0.07, CRED, 0], [B.x - B.w / 2 - 0.02, B.y, B.z1 - 0.035, 0.04, 0.008, 0.07, CRED, 0],
          [B.nx, B.ny, B.nz - 0.01, B.nw * 1.25, B.nw * 1.25, 0.022, CRED, 0], [B.nx, B.ny, B.nz - 0.028, B.nw * 0.7, B.nw * 0.7, 0.016, CRED, 0], [B.x, B.y, B.z0 + B.len * 0.5, B.w + 0.006, B.h + 0.006, 0.014, CRED, 0]].concat(
          side(B, B.y + B.h * 0.1, B.z0 + B.len * 0.28, 0.026, CY, 0.9), side(B, B.y + B.h * 0.1, B.z0 + B.len * 0.72, 0.026, CY, 0.9)) },
      cat: { name: 'Ginger Cat', r: 'e', tip: 'An orange cat with ears, whiskers, green eyes and a tail', pal: [[0.45, 0.22, 0.06], [0.7, 0.36, 0.08], [0.95, 0.55, 0.14], [1, 0.72, 0.35], [1, 0.93, 0.8]],
        make: (B) => [[B.x - B.w * 0.3, B.top + 0.016, B.z0 + 0.03, 0.018, 0.034, 0.018, [0.95, 0.55, 0.14], 0], [B.x + B.w * 0.3, B.top + 0.016, B.z0 + 0.03, 0.018, 0.034, 0.018, [0.95, 0.55, 0.14], 0],
          [B.x - B.w * 0.3, B.top + 0.014, B.z0 + 0.02, 0.01, 0.02, 0.002, PINK, 0], [B.x + B.w * 0.3, B.top + 0.014, B.z0 + 0.02, 0.01, 0.02, 0.002, PINK, 0],
          [B.nx + B.nw / 2 + 0.022, B.ny, B.nz + 0.012, 0.044, 0.003, 0.003, WHT, 0], [B.nx - B.nw / 2 - 0.022, B.ny, B.nz + 0.012, 0.044, 0.003, 0.003, WHT, 0], [B.nx, B.ny, B.nz - 0.005, B.nw * 0.5, B.nw * 0.5, 0.01, PINK, 0],
          [B.x, B.top + 0.035, B.z1 - 0.008, 0.014, 0.075, 0.014, [0.95, 0.55, 0.14], 0], [B.x, B.top + 0.08, B.z1 - 0.008, 0.016, 0.022, 0.016, WHT, 0]].concat(side(B, B.y + B.h * 0.2, B.z0 + Math.min(0.045, B.len * 0.2), 0.02, LIME, 0.8)) },
      robot: { name: 'Robot', r: 'l', tip: 'Grey steel with an antenna, bolts, a yellow stripe and glowing eyes', pal: [[0.16, 0.18, 0.22], [0.3, 0.33, 0.4], [0.48, 0.52, 0.6], [0.68, 0.72, 0.8], [1, 0.82, 0.2]],
        make: (B) => [[B.x, B.top + 0.036, B.z0 + B.len * 0.35, 0.006, 0.07, 0.006, SV, 0], [B.x, B.top + 0.078, B.z0 + B.len * 0.35, 0.018, 0.018, 0.018, CRED, 1], [B.x, B.y, B.z0 + B.len * 0.6, B.w + 0.006, B.h + 0.006, 0.02, YEL, 0],
          [B.x, B.y, B.z0 + B.len * 0.6 + 0.03, B.w + 0.006, B.h + 0.006, 0.008, BK, 0]].concat(
          side(B, B.y + B.h * 0.18, B.z0 + Math.min(0.04, B.len * 0.18), 0.022, CY, 1), side(B, B.y - B.h * 0.25, B.z0 + B.len * 0.3, 0.012, SV, 0), side(B, B.y - B.h * 0.25, B.z0 + B.len * 0.85, 0.012, SV, 0), side(B, B.y + B.h * 0.25, B.z0 + B.len * 0.85, 0.012, SV, 0)) }
    };
    const USE = { dino: ['uzi', 'sawedoff', 'dmr', 'minigun'], bunny: ['bouncer', 'flare', 'burst', 'dbarrel'], rocket: ['scout', 'railgun', 'zapper', 'lmg'], cat: ['plasma', 'carbine', 'autoshot', 'handcannon'], robot: ['flamer', 'heavyrifle', 'tommy', 'laser'] };
    for (const k in USE) for (const wep of USE[k]) {
      if (!TR.GUNS[wep] || !TR.WEAPONS[wep]) continue;
      TR.GUNS[wep + '_' + k] = kit(wep, KITS[k].pal, KITS[k].make);
      TR.SKINS[k + '_' + wep] = { wep, model: wep + '_' + k, name: KITS[k].name + ' ' + TR.WEAPONS[wep].kind, r: KITS[k].r, tip: KITS[k].tip };
    }
    // ---- build 56: a shaped skin for every weapon that did not get one above ----
    const O2 = [0.95, 0.5, 0.12], SUBY = [1, 0.8, 0.15], LEAF = [0.35, 0.75, 0.3], WOOD = [0.85, 0.7, 0.45], INK = [0.08, 0.08, 0.1];
    const KITS2 = {
      penguin: { name: 'Penguin', r: 'e', tip: 'A black and white penguin with an orange beak, flippers and feet', pal: [[0.05, 0.05, 0.08], [0.09, 0.1, 0.14], [0.15, 0.16, 0.22], [0.85, 0.87, 0.9], [1, 1, 1]],
        make: (B) => side(B, B.y - B.h * 0.08, B.z0 + B.len * 0.5, Math.min(B.h * 0.75, 0.08), WHT).concat(side(B, B.y + B.h * 0.22, B.z0 + Math.min(0.04, B.len * 0.15), 0.02, WHT), side(B, B.y + B.h * 0.22, B.z0 + Math.min(0.04, B.len * 0.15) - 0.004, 0.009, INK).map((q) => [q[0] * 1.03, q[1], q[2], q[3], q[4], q[5], q[6], q[7]]),
          [[B.nx, B.ny, B.nz - 0.014, B.nw * 0.75, B.nw * 0.5, 0.034, ORG, 0], [B.x - B.w * 0.3, B.bot - 0.008, B.z0 + B.len * 0.6, 0.026, 0.012, 0.05, ORG, 0], [B.x + B.w * 0.3, B.bot - 0.008, B.z0 + B.len * 0.6, 0.026, 0.012, 0.05, ORG, 0],
            [B.x - B.w / 2 - 0.012, B.y - 0.01, B.z0 + B.len * 0.55, 0.012, B.h * 0.9, 0.08, INK, 0], [B.x + B.w / 2 + 0.012, B.y - 0.01, B.z0 + B.len * 0.55, 0.012, B.h * 0.9, 0.08, INK, 0]]) },
      frog: { name: 'Frog', r: 'r', tip: 'A green frog with big eyes on top, back legs and a pink tongue', pal: [[0.08, 0.3, 0.1], [0.15, 0.48, 0.15], [0.3, 0.7, 0.22], [0.5, 0.85, 0.3], [0.9, 0.95, 0.6]],
        make: (B) => [[B.x - B.w * 0.32, B.top + 0.02, B.z0 + 0.04, 0.036, 0.04, 0.036, LEAF, 0], [B.x + B.w * 0.32, B.top + 0.02, B.z0 + 0.04, 0.036, 0.04, 0.036, LEAF, 0],
          [B.x - B.w * 0.32, B.top + 0.024, B.z0 + 0.021, 0.026, 0.026, 0.004, WHT, 0], [B.x + B.w * 0.32, B.top + 0.024, B.z0 + 0.021, 0.026, 0.026, 0.004, WHT, 0], [B.x - B.w * 0.32, B.top + 0.024, B.z0 + 0.018, 0.012, 0.014, 0.004, INK, 0], [B.x + B.w * 0.32, B.top + 0.024, B.z0 + 0.018, 0.012, 0.014, 0.004, INK, 0],
          [B.nx, B.ny - B.nw * 0.3, B.nz - 0.03, 0.014, 0.008, 0.06, PINK, 0], [B.nx, B.ny - B.nw * 0.3, B.nz - 0.064, 0.022, 0.012, 0.014, PINK, 0],
          [B.x - B.w / 2 - 0.014, B.bot + 0.012, B.z1 - 0.05, 0.024, 0.034, 0.09, DGRN, 0], [B.x + B.w / 2 + 0.014, B.bot + 0.012, B.z1 - 0.05, 0.024, 0.034, 0.09, DGRN, 0], [B.x - B.w / 2 - 0.022, B.bot - 0.006, B.z1 - 0.09, 0.04, 0.01, 0.04, LEAF, 0], [B.x + B.w / 2 + 0.022, B.bot - 0.006, B.z1 - 0.09, 0.04, 0.01, 0.04, LEAF, 0]].concat(
          side(B, B.y, B.z0 + B.len * 0.4, 0.018, DGRN), side(B, B.y + B.h * 0.2, B.z0 + B.len * 0.65, 0.014, DGRN)) },
      fox: { name: 'Fox', r: 'e', tip: 'An orange fox with black-tipped ears, a white nose and a bushy tail', pal: [[0.3, 0.12, 0.03], [0.6, 0.26, 0.06], [0.9, 0.45, 0.1], [1, 0.6, 0.2], [1, 0.96, 0.9]],
        make: (B) => [[B.x - B.w * 0.3, B.top + 0.02, B.z0 + 0.035, 0.02, 0.04, 0.02, O2, 0], [B.x + B.w * 0.3, B.top + 0.02, B.z0 + 0.035, 0.02, 0.04, 0.02, O2, 0], [B.x - B.w * 0.3, B.top + 0.045, B.z0 + 0.035, 0.014, 0.014, 0.014, INK, 0], [B.x + B.w * 0.3, B.top + 0.045, B.z0 + 0.035, 0.014, 0.014, 0.014, INK, 0],
          [B.nx, B.ny, B.nz - 0.006, B.nw * 1.15, B.nw * 1.15, 0.016, WHT, 0], [B.nx, B.ny, B.nz - 0.018, B.nw * 0.5, B.nw * 0.5, 0.01, INK, 0],
          [B.x, B.top + 0.02, B.z1 - 0.02, 0.04, 0.04, 0.07, O2, 0], [B.x, B.top + 0.03, B.z1 + 0.03, 0.034, 0.034, 0.04, WHT, 0]].concat(side(B, B.y + B.h * 0.2, B.z0 + Math.min(0.045, B.len * 0.18), 0.016, INK), side(B, B.y - B.h * 0.2, B.z0 + B.len * 0.5, Math.min(0.05, B.h * 0.5), WHT)) },
      banana: { name: 'Banana', r: 'r', tip: 'A ripe banana with a brown stem and the peel coming off', pal: [[0.78, 0.58, 0.08], [0.92, 0.72, 0.12], [1, 0.82, 0.2], [1, 0.9, 0.35], [1, 0.97, 0.7]],
        make: (B) => [[B.nx, B.ny, B.nz - 0.014, B.nw * 0.5, B.nw * 0.5, 0.034, BRN, 0], [B.x, B.y, B.z1 + 0.006, B.w * 0.6, B.h * 0.6, 0.014, BRN, 0],
          [B.x - B.w / 2 - 0.014, B.y - B.h * 0.3, B.z1 - 0.04, 0.008, B.h, 0.06, [1, 0.95, 0.6], 0], [B.x + B.w / 2 + 0.014, B.y - B.h * 0.3, B.z1 - 0.04, 0.008, B.h, 0.06, [1, 0.95, 0.6], 0], [B.x, B.top + 0.014, B.z1 - 0.01, B.w * 0.7, 0.008, 0.07, [1, 0.95, 0.6], 0]].concat(side(B, B.y, B.z0 + B.len * 0.4, 0.022, SKY)) },
      sub: { name: 'Submarine', r: 'l', tip: 'A yellow submarine with a tower, a periscope, glowing portholes and a propeller', pal: [[0.6, 0.45, 0.05], [0.85, 0.66, 0.08], [1, 0.8, 0.15], [1, 0.86, 0.25], [1, 0.93, 0.5]],
        make: (B) => [[B.x, B.top + 0.025, B.z0 + B.len * 0.45, B.w * 0.6, 0.05, 0.1, SUBY, 0], [B.x, B.top + 0.075, B.z0 + B.len * 0.43, 0.01, 0.05, 0.01, GY, 0], [B.x, B.top + 0.1, B.z0 + B.len * 0.43 - 0.012, 0.01, 0.01, 0.034, GY, 0],
          [B.x, B.y, B.z1 + 0.014, 0.1, 0.014, 0.012, GY, 0], [B.x, B.y, B.z1 + 0.014, 0.014, 0.1, 0.012, GY, 0], [B.x, B.y, B.z0 + B.len * 0.9, B.w + 0.006, B.h + 0.006, 0.016, CRED, 0]].concat(
          side(B, B.y, B.z0 + B.len * 0.2, 0.026, CY, 0.9), side(B, B.y, B.z0 + B.len * 0.45, 0.026, CY, 0.9), side(B, B.y, B.z0 + B.len * 0.7, 0.026, CY, 0.9)) },
      nightbat: { name: 'Night Bat', r: 'e', tip: 'A purple bat with spread wings, pointy ears and glowing eyes', pal: [[0.06, 0.03, 0.12], [0.14, 0.07, 0.26], [0.26, 0.13, 0.45], [0.4, 0.22, 0.62], [0.7, 0.5, 0.95]],
        make: (B) => both([[0.15, -0.035, -0.35, 0.2, 0.05, 0.03, DPUR, 0], [0.09, -0.07, -0.35, 0.03, 0.03, 0.03, DPUR, 0], [0.16, -0.07, -0.35, 0.03, 0.03, 0.03, DPUR, 0], [0.23, -0.07, -0.35, 0.03, 0.03, 0.03, DPUR, 0],
          [0.016, B.top + 0.02, B.z0 + 0.03, 0.014, 0.04, 0.016, PURP, 0], [B.w / 2 + 0.002, B.y + 0.005, B.z0 + 0.06, 0.004, 0.018, 0.018, YEL, 1]]) },
      swordfish: { name: 'Swordfish', r: 'e', tip: 'A blue swordfish with a tall fin, a forked tail and a long bill', pal: [[0.05, 0.12, 0.3], [0.1, 0.25, 0.5], [0.2, 0.45, 0.75], [0.45, 0.7, 0.95], [0.9, 0.95, 1]],
        make: (B) => [[B.x, B.top + 0.07, B.z0 + B.len * 0.45, 0.012, 0.1, 0.12, [0.1, 0.25, 0.5], 0], [B.x, B.top + 0.03, B.z1 + 0.02, 0.012, 0.12, 0.05, [0.1, 0.25, 0.5], 0], [B.x, B.bot - 0.03, B.z1 + 0.02, 0.012, 0.1, 0.05, [0.1, 0.25, 0.5], 0],
          [B.x, B.bot - 0.003, B.z0 + B.len * 0.5, B.w * 0.8, 0.008, B.len * 0.8, WHT, 0]].concat(side(B, B.y + B.h * 0.18, B.z0 + 0.04, 0.026, WHT), side(B, B.y + B.h * 0.18, B.z0 + 0.036, 0.012, INK).map((q) => [q[0] * 1.03, q[1], q[2], q[3], q[4], q[5], q[6], q[7]]), side(B, B.y - B.h * 0.1, B.z0 + B.len * 0.5, 0.03, [0.1, 0.25, 0.5])) }
    };
    const USE2 = { penguin: ['rifle', 'heavysniper'], frog: ['shotgun', 'launcher'], fox: ['sniper', 'smg'], banana: ['pistol', 'revolver'], sub: ['rpg', 'minirockets'], nightbat: ['crossbow'], swordfish: ['chainsaw'] };
    for (const k in USE2) for (const wep of USE2[k]) {
      if (!TR.GUNS[wep] || !TR.WEAPONS[wep]) continue;
      TR.GUNS[wep + '_' + k] = kit(wep, KITS2[k].pal, KITS2[k].make);
      TR.SKINS[k + '_' + wep] = { wep, model: wep + '_' + k, name: KITS2[k].name + ' ' + TR.WEAPONS[wep].kind, r: KITS2[k].r, tip: KITS2[k].tip };
    }
    // one-off shapes: recolour the parts by number, then add the new parts
    const one = (wep, name, r, tip, idx, extra) => { if (!TR.GUNS[wep]) return; TR.GUNS[wep + '_shape'] = mk(wep, null, idx, extra); TR.SKINS['shape_' + wep] = { wep, model: wep + '_shape', name, r, tip }; };
    const two = (xs, f) => xs.flatMap(f);
    one('bat', 'Giant Pencil', 'r', 'A yellow pencil with a pink rubber on the end and a sharp black point', { 0: SUBY, 1: SUBY, 2: WOOD, 3: SV, 4: PINK },
      [[0, -0.02, -0.505, 0.03, 0.03, 0.04, INK], [0, -0.02, 0.185, 0.054, 0.054, 0.03, SV], [0, -0.02, 0.23, 0.05, 0.05, 0.03, PINK], [0, 0.006, -0.2, 0.02, 0.004, 0.36, [0.85, 0.62, 0.05]]]);
    one('katana', 'Rainbow Star', 'l', 'A blade in every colour with a glowing star on the tip', { 0: WHT, 1: GOLD, 2: GOLD, 3: GOLD, 4: WHT, 5: WHT },
      [CRED, ORG, YEL, LIME, CY, PURP].map((c, i) => [0, -0.01, -0.09 - i * 0.12, 0.014, 0.046, 0.118, c, 0.55]).concat([[0, -0.015, -0.87, 0.014, 0.1, 0.032, YEL, 1], [0, -0.015, -0.87, 0.014, 0.032, 0.1, YEL, 1], [0, -0.015, -0.87, 0.016, 0.06, 0.06, YEL, 1]]));
    one('fists', 'Crab Claws', 'e', 'Two red crab claws that snap', { 0: CRED, 1: [0.75, 0.1, 0.1], 2: CRED, 3: [0.75, 0.1, 0.1] },
      two([0, -0.46], (x) => [[x, 0.025, -0.25, 0.09, 0.05, 0.14, CRED], [x, -0.06, -0.24, 0.08, 0.035, 0.11, [1, 0.35, 0.25]], [x, -0.018, -0.3, 0.05, 0.02, 0.04, WHT], [x + 0.03, 0.06, -0.12, 0.014, 0.04, 0.014, CRED], [x + 0.03, 0.09, -0.12, 0.024, 0.024, 0.024, WHT], [x + 0.03, 0.09, -0.134, 0.012, 0.012, 0.006, INK]]));
    one('hammer', 'Cupcake', 'e', 'A cupcake on a stick with pink icing, sprinkles and a cherry', { 0: WOOD, 1: PINK, 2: PINK, 3: SKY, 4: PINK, 5: [0.3, 0.55, 0.85], 6: SKY },
      [[0, 0.125, -0.44, 0.11, 0.045, 0.12, PINK], [0, 0.16, -0.44, 0.075, 0.035, 0.08, PINK], [0, 0.19, -0.44, 0.03, 0.03, 0.03, CRED], [0, 0.21, -0.43, 0.006, 0.02, 0.006, DGRN],
        [0.03, 0.15, -0.47, 0.012, 0.006, 0.012, YEL, 0.6], [-0.03, 0.15, -0.41, 0.012, 0.006, 0.012, CY, 0.6], [0.02, 0.18, -0.42, 0.012, 0.006, 0.012, LIME, 0.6], [-0.02, 0.18, -0.46, 0.012, 0.006, 0.012, WHT, 0.6]].concat(
        both([[0.062, -0.03, -0.47, 0.004, 0.16, 0.014, WHT], [0.062, -0.03, -0.44, 0.004, 0.16, 0.014, WHT], [0.062, -0.03, -0.41, 0.004, 0.16, 0.014, WHT]])));
    one('spear', 'Paintbrush', 'r', 'A giant paintbrush dripping glowing blue paint', { 0: WOOD, 1: CRED, 2: SV, 3: SAND, 4: [CY, 0.6], 5: [CY, 0.6], 6: SV },
      [[0, -0.01, -0.77, 0.04, 0.055, 0.08, SV], [0, -0.01, -0.87, 0.034, 0.075, 0.13, SAND], [0, -0.01, -0.97, 0.036, 0.065, 0.09, CY, 0.6], [0, -0.01, -1.04, 0.024, 0.04, 0.05, CY, 0.6], [0, -0.065, -0.98, 0.012, 0.05, 0.012, CY, 0.6], [0, -0.1, -0.98, 0.016, 0.016, 0.016, CY, 0.6]]);
    one('axe', 'Rock Guitar', 'l', 'A red electric guitar. It is an axe, after all', { 0: BRN, 1: INK, 2: CRED, 3: CRED, 4: CRED, 5: CRED },
      [[0, 0.03, -0.33, 0.036, 0.2, 0.17, CRED], [0, 0.1, -0.4, 0.036, 0.09, 0.05, CRED], [0, -0.05, -0.4, 0.036, 0.07, 0.05, CRED], [0, 0.03, -0.33, 0.04, 0.07, 0.07, WHT], [0, 0.03, -0.33, 0.044, 0.03, 0.03, INK],
        [0, -0.02, 0.24, 0.05, 0.06, 0.07, INK], [0.03, -0.005, 0.24, 0.014, 0.012, 0.012, GOLD], [0.03, -0.035, 0.24, 0.014, 0.012, 0.012, GOLD], [-0.03, -0.005, 0.24, 0.014, 0.012, 0.012, GOLD], [-0.03, -0.035, 0.24, 0.014, 0.012, 0.012, GOLD],
        [0.017, -0.012, -0.08, 0.002, 0.003, 0.56, WHT, 0.4], [0.017, -0.028, -0.08, 0.002, 0.003, 0.56, WHT, 0.4], [0.021, 0.06, -0.3, 0.004, 0.016, 0.016, GOLD, 0.5], [0.021, 0.085, -0.3, 0.004, 0.016, 0.016, GOLD, 0.5]]);
    one('bow', 'Rainbow Bow', 'l', 'A rainbow that ends in two fluffy clouds', { 0: WHT, 1: [YEL, 0.4], 2: [ORG, 0.4], 3: [CRED, 0.4], 4: [LIME, 0.4], 5: [SKY, 0.4], 6: [PURP, 0.4], 7: WHT, 8: WHT },
      two([1, -1], (m) => [[0, 0.41 * m, 0.14, 0.08, 0.055, 0.1, WHT], [0, 0.45 * m, 0.16, 0.06, 0.045, 0.07, WHT], [0, 0.4 * m, 0.09, 0.06, 0.04, 0.05, WHT]]));
    one('daggers', 'Thunderbolts', 'e', 'Two glowing yellow lightning bolts', { 0: NAVY, 1: SV, 2: [YEL, 1], 3: [YEL, 1], 4: YEL, 5: NAVY, 6: SV, 7: [YEL, 1], 8: [YEL, 1], 9: YEL },
      two([[0, -0.01], [-0.2, -0.03]], (h) => [[h[0], h[1] + 0.035, -0.09, 0.012, 0.03, 0.1, YEL, 1], [h[0], h[1] - 0.035, -0.2, 0.012, 0.03, 0.1, YEL, 1], [h[0], h[1] + 0.028, -0.29, 0.012, 0.026, 0.07, YEL, 1], [h[0], h[1], -0.375, 0.01, 0.018, 0.04, WHT, 1]]));
    one('warhorn', 'Party Blower', 'r', 'A striped party blower with streamers flying out', { 0: PINK, 1: YEL, 2: SKY, 3: PINK, 4: YEL, 5: SKY, 6: WHT, 7: WHT, 8: WHT },
      [[0.035, 0.19, -0.4, 0.012, 0.012, 0.1, CRED, 0.5], [-0.035, 0.2, -0.41, 0.012, 0.012, 0.12, LIME, 0.5], [0, 0.15, -0.42, 0.012, 0.012, 0.14, CY, 0.5], [0, 0.22, -0.4, 0.012, 0.012, 0.09, YEL, 0.5],
        [0.035, 0.2, -0.46, 0.024, 0.024, 0.024, CRED, 0.5], [-0.035, 0.21, -0.48, 0.024, 0.024, 0.024, LIME, 0.5], [0, 0.15, -0.5, 0.024, 0.024, 0.024, CY, 0.5], [0, 0.23, -0.455, 0.024, 0.024, 0.024, YEL, 0.5]]);
    one('dualies', 'Space Twins', 'e', 'Two little rockets, one red and one blue, with fins and glowing windows', { 0: WHT, 3: [0.8, 0.82, 0.88], 5: CRED, 10: [CRED, 1], 13: WHT, 16: [0.8, 0.82, 0.88], 18: SKY, 23: [SKY, 1] },
      two([[0, CRED], [-0.42, SKY]], (h) => [[h[0], 0.075, 0.0, 0.008, 0.05, 0.07, h[1]], [h[0] + 0.042, 0.02, 0.0, 0.034, 0.008, 0.07, h[1]], [h[0] - 0.042, 0.02, 0.0, 0.034, 0.008, 0.07, h[1]],
        [h[0], 0.02, -0.262, 0.044, 0.05, 0.026, h[1]], [h[0], 0.02, -0.285, 0.026, 0.03, 0.02, h[1]], [h[0], 0.02, -0.17, 0.056, 0.066, 0.014, h[1]],
        [h[0] + 0.027, 0.025, -0.1, 0.004, 0.026, 0.026, CY, 0.9], [h[0] - 0.027, 0.025, -0.1, 0.004, 0.026, 0.026, CY, 0.9]]));
    one('balisong', 'Dragonfly', 'l', 'A teal knife with four glowing wings', null,
      both([[0.075, 0.035, 0.0, 0.13, 0.004, 0.045, CY, 0.7], [0.065, 0.035, 0.06, 0.11, 0.004, 0.036, AQUA, 0.7], [0.016, 0.03, -0.02, 0.014, 0.014, 0.014, LIME, 1]]));
    TR.GUNS.balisong_shape = skinOf('balisong', repaint('balisong', [[0.03, 0.2, 0.25], [0.05, 0.4, 0.45], [0.1, 0.6, 0.6], [0.3, 0.85, 0.8], [0.8, 1, 0.95]]).concat(TR.GUNS.balisong_shape.boxes.slice(TR.GUNS.balisong.boxes.length)));
    if (TR.GUNS.balisong.rl) TR.GUNS.balisong_shape.rl = TR.GUNS.balisong.rl;
    // ---- build 57: Blaze Spike, a spiky burning skin for every weapon: black rock, rows of glowing spikes and bigger flames ----
    {
      const ROCK = [0.1, 0.08, 0.09], EMB = [1, 0.5, 0.08], MID = [0.85, 0.22, 0.04], BP = [[0.04, 0.035, 0.045], [0.075, 0.06, 0.07], [0.12, 0.085, 0.09], [0.19, 0.09, 0.08], [[0.6, 0.13, 0.04], 0.3]];
      // one spike: three blocks that get thinner, the last one glowing. dx, dy say which way it points.
      const spike = (x, y, z, dx, dy, s) => [0, 1, 2].map((k) => { const w = s * [1, 0.64, 0.32][k], o = s * (0.45 + 0.9 * k); return [x + dx * o, y + dy * o, z + k * s * 0.25, dx ? s * 0.9 : w, dy ? s * 0.9 : w, w, [ROCK, MID, EMB][k], [0, 0.45, 1][k]]; });
      const vol = (a) => a[3] * a[4] * a[5];
      for (const wep in TR.WEAPONS) {
        const d = TR.WEAPONS[wep], g = TR.GUNS[wep];
        if (!d.slot || !g || !g.boxes || !g.boxes.length) continue;
        TR.GUNS[wep + '_blaze'] = kit(wep, BP, (B) => {
          const out = [], bx = g.boxes.filter((a) => !(a[5] >= 0.45 && a[3] >= 0.1 && a[4] >= 0.1) && !(a[7] > 0.5)).sort((p, q) => vol(q) - vol(p));
          for (const a of bx.filter((q, i) => i < 3 && vol(q) >= vol(bx[0]) * 0.3)) {
            const n = Math.max(2, Math.min(6, Math.round(a[5] / 0.055))), s = Math.max(0.018, Math.min(0.032, a[3] * 0.55));
            for (let i = 0; i < n; i++) {
              const z = a[2] - a[5] / 2 + (i + 0.5) * a[5] / n;
              out.push(...spike(a[0], a[1] + a[4] / 2, z, 0, 1, s * (i % 2 ? 0.75 : 1)));
              if (i % 2 === 0) out.push(...spike(a[0] + a[3] / 2, a[1] + a[4] * 0.15, z, 1, 0, s * 0.7), ...spike(a[0] - a[3] / 2, a[1] + a[4] * 0.15, z, -1, 0, s * 0.7));
            }
          }
          const r = B.nw / 2, s = Math.max(0.013, B.nw * 0.5);
          for (const k of [0.2, 0.5, 0.8]) out.push(...both([[B.w / 2 + 0.002, (k - 0.5) * B.h * 0.5, B.z0 + B.len * k, 0.004, 0.007, B.len * 0.22, EMB, 0.9]]).map((q) => [q[0] + B.x, q[1] + B.y, q[2], q[3], q[4], q[5], q[6], q[7]]));   // glowing cracks down both sides                                           // a crown of four spikes round the very front
          out.push(...spike(B.nx, B.ny + r, B.nz + 0.015, 0, 1, s), ...spike(B.nx, B.ny - r, B.nz + 0.015, 0, -1, s), ...spike(B.nx + r, B.ny, B.nz + 0.015, 1, 0, s), ...spike(B.nx - r, B.ny, B.nz + 0.015, -1, 0, s));
          return out;
        });
        TR.GUNS[wep + '_blaze'].fxBig = true;
        TR.SKINS['blaze_' + wep] = { wep, model: wep + '_blaze', name: 'Blaze Spike ' + d.kind, r: 'l', tip: 'Black rock covered in glowing spikes' };
      }
    }
  }
  // ---- themed skins: every weapon gets two of these ten colour themes, so no weapon is left without a choice ----
  const THEMES = [
    { id: 'lava', name: 'Lava', r: 'e', tip: 'Black rock with glowing lava', pal: [[0.07, 0.05, 0.05], [0.25, 0.07, 0.05], [0.6, 0.14, 0.06], [[1, 0.42, 0.08], 0.45], [[1, 0.8, 0.2], 0.8]], dots: [[1, 0.6, 0.1], [1, 0.85, 0.3]], glow: 1 },
    { id: 'ice', name: 'Glacier', r: 'r', tip: 'Deep blue ice with white frost', pal: [[0.08, 0.14, 0.32], [0.16, 0.32, 0.62], [0.4, 0.68, 0.95], [0.72, 0.9, 1], [0.96, 0.98, 1]], dots: [[1, 1, 1], [0.6, 0.9, 1]], glow: 0.7 },
    { id: 'toxic', name: 'Toxic', r: 'r', tip: 'Black with glowing green goo', pal: [[0.05, 0.07, 0.05], [0.08, 0.2, 0.08], [0.16, 0.42, 0.14], [0.35, 0.8, 0.2], [[0.6, 1, 0.25], 0.7]], dots: [[0.6, 1, 0.3], [0.9, 1, 0.4]], glow: 1 },
    { id: 'galaxy', name: 'Galaxy', r: 'l', tip: 'A purple night sky full of stars', pal: [[0.05, 0.04, 0.14], [0.16, 0.08, 0.34], [0.36, 0.16, 0.62], [0.7, 0.3, 0.85], [[1, 0.6, 0.95], 0.5]], dots: [[1, 1, 1], [0.6, 0.9, 1], [1, 0.8, 0.95]], glow: 1 },
    { id: 'royal', name: 'Royal', r: 'l', tip: 'Black and white with shining gold', pal: [[0.06, 0.06, 0.08], [0.16, 0.16, 0.2], [0.9, 0.9, 0.93], [0.72, 0.52, 0.1], [[1, 0.8, 0.22], 0.35]], dots: [[1, 0.85, 0.3], [0.9, 0.15, 0.2]], glow: 0.8 },
    { id: 'sunset', name: 'Sunset', r: 'e', tip: 'Purple to orange, like the evening sky', pal: [[0.2, 0.08, 0.32], [0.55, 0.14, 0.45], [0.92, 0.3, 0.35], [1, 0.55, 0.2], [1, 0.85, 0.35]], dots: [[1, 0.95, 0.6], [1, 0.6, 0.7]], glow: 0.6 },
    { id: 'ocean', name: 'Ocean', r: 'c', tip: 'Navy and teal with white foam', pal: [[0.04, 0.1, 0.22], [0.06, 0.26, 0.42], [0.1, 0.5, 0.62], [0.3, 0.8, 0.8], [0.9, 0.98, 1]], dots: [[1, 1, 1], [0.4, 0.9, 0.9]], glow: 0.3 },
    { id: 'gum', name: 'Bubblegum', r: 'c', tip: 'Pink, white and sky blue', pal: [[0.75, 0.25, 0.55], [1, 0.5, 0.75], [1, 0.75, 0.88], [0.55, 0.85, 1], [0.97, 0.97, 1]], dots: [[1, 1, 1], [0.5, 0.85, 1], [1, 0.9, 0.4]], glow: 0.3 },
    { id: 'desert', name: 'Desert', r: 'c', tip: 'Sandy camo for the dunes', pal: [[0.26, 0.2, 0.13], [0.45, 0.35, 0.2], [0.62, 0.5, 0.3], [0.78, 0.67, 0.44], [0.9, 0.82, 0.6]], dots: [[0.3, 0.24, 0.15], [0.52, 0.42, 0.26]], glow: 0 },
    { id: 'chrome', name: 'Chrome', r: 'r', tip: 'Polished metal with cyan lights', pal: [[0.2, 0.22, 0.27], [0.42, 0.45, 0.52], [0.62, 0.66, 0.74], [0.82, 0.85, 0.92], [0.97, 0.98, 1]], dots: [[0.25, 0.95, 1], [0.6, 1, 1]], glow: 1 }
  ];
  {
    let n = 0;
    for (const wep in TR.WEAPONS) {
      const d = TR.WEAPONS[wep], g = TR.GUNS[wep];
      if (!d.slot || !g || !g.boxes || !g.boxes.length) continue;
      for (const k of [n % 10, (n * 3 + 5) % 10]) {
        const t = THEMES[k];
        TR.GUNS[wep + '_' + t.id] = nySkin(wep, t.pal, t.dots, t.glow);
        TR.SKINS[t.id + '_' + wep] = { wep, model: wep + '_' + t.id, name: t.name + ' ' + d.kind, r: t.r, tip: t.tip };
      }
      n++;
    }
  }
  // ---- live effects: some skins burn, spark, bubble, snow or twinkle while you hold them (drawn by skinFx in game.js) ----
  {
    const FXN = { fire: 'it burns with live flames', spark: 'electric sparks jump across it', bubble: 'bubbles rise off it', snow: 'snow falls from it', star: 'stars twinkle around it' };
    const byStart = { blaze_: ['fire'], lava_: ['fire'], ice_: ['snow'], toxic_: ['bubble'], galaxy_: ['star', [0.85, 0.7, 1]], royal_: ['star', [1, 0.85, 0.35]], rocket_: ['fire', null, true], robot_: ['spark'], sub_: ['bubble', [0.6, 0.9, 1]], ny: ['star'] };
    const byId = { dragon: ['fire'], ember: ['fire'], magma: ['fire'], sun: ['fire'], pumpkin: ['fire'], fun_dynamite: ['fire'], shape_dualies: ['fire', null, true], firework: ['spark', [1, 0.8, 0.3]], storm: ['spark'], circuit: ['spark', [0.4, 1, 0.5]],
      neon: ['spark'], glow: ['spark', [0.5, 1, 0.4]], shape_daggers: ['spark', [1, 0.95, 0.4]], fun_flash: ['spark', [1, 1, 0.7]], robofist: ['spark'], venom: ['bubble'], fun_molotov: ['bubble', [1, 0.9, 0.7]], gumball: ['bubble', [1, 0.6, 0.85]],
      water: ['bubble', [0.6, 0.9, 1]], soaker: ['bubble', [0.6, 0.9, 1]], frost: ['snow'], arctic: ['snow'], fun_freeze: ['snow'], space: ['star'], moon: ['star'], stars: ['star'], crystal: ['star', [0.7, 0.95, 1]], gem: ['star', [0.7, 0.95, 1]],
      fun_cluster: ['star'], fun_vortex: ['star', [0.85, 0.7, 1]], shape_katana: ['star'], unicorn: ['star', [1, 0.7, 0.9]], shape_warhorn: ['star'], fun_satchel: ['star', [1, 0.85, 0.35]], midnight: ['star'] };
    for (const id in TR.SKINS) {
      const k = TR.SKINS[id], g = TR.GUNS[k.model];
      let f = byId[id];
      if (!f) for (const st in byStart) if (id.startsWith(st)) f = byStart[st];
      if (!f || !g || g === TR.GUNS[k.wep]) continue;
      g.fx = f[0]; if (f[1]) g.fxCol = f[1]; if (f[2]) g.fxBack = true;
      k.fx = f[0]; k.tip = (k.tip ? k.tip.replace(/\.$/, '') + '. ' : '') + 'Live effect: ' + FXN[f[0]];
    }
  }
  // ---- charms: a small trinket that hangs from the weapon you hold. Parts are measured from the hook, and y goes down. ----
  const face = (pts, s, col, glow) => pts.map((p) => [-0.011, p[0], p[1], 0.002, s, s, col, glow]);   // small marks on the side you see
  TR.CHARMS = {
    star: { name: 'Lucky Star', price: 3000, boxes: [[0, -0.05, 0, 0.012, 0.05, 0.016, GOLD, 0.5], [0, -0.05, 0, 0.012, 0.016, 0.05, GOLD, 0.5], [0, -0.05, 0, 0.012, 0.03, 0.03, GOLD, 0.5]] },
    heart: { name: 'Heart', price: 3000, boxes: [[0, -0.04, -0.012, 0.012, 0.02, 0.02, CRED], [0, -0.04, 0.012, 0.012, 0.02, 0.02, CRED], [0, -0.052, 0, 0.012, 0.022, 0.044, CRED], [0, -0.066, 0, 0.012, 0.014, 0.022, CRED]] },
    duck: { name: 'Rubber Duck', price: 4000, boxes: [[0, -0.056, 0.004, 0.022, 0.026, 0.042, YEL], [0, -0.036, -0.012, 0.02, 0.022, 0.022, YEL], [0, -0.038, -0.028, 0.012, 0.008, 0.012, ORG]].concat(face([[-0.033, -0.014]], 0.006, BK)) },
    dice: { name: 'Lucky Dice', price: 4000, boxes: [[0, -0.05, 0, 0.032, 0.032, 0.032, WHT]].concat(face([[-0.041, -0.009], [-0.05, 0], [-0.059, 0.009]], 0.007, BK).map((a) => { a[0] = -0.017; return a; })) },
    smiley: { name: 'Smiley', price: 4000, boxes: [[0, -0.05, 0, 0.014, 0.042, 0.042, YEL]].concat(face([[-0.043, -0.009], [-0.043, 0.009]], 0.008, BK), [[-0.011, -0.06, 0, 0.002, 0.006, 0.022, BK]]) },
    cherry: { name: 'Cherries', price: 4000, boxes: [[0, -0.058, -0.013, 0.018, 0.02, 0.02, CRED], [0, -0.062, 0.013, 0.018, 0.02, 0.02, CRED], [0, -0.038, -0.007, 0.004, 0.024, 0.004, GRN], [0, -0.04, 0.007, 0.004, 0.028, 0.004, GRN], [0, -0.03, 0.014, 0.008, 0.006, 0.018, LIME]] },
    mushroom: { name: 'Mushroom', price: 5000, boxes: [[0, -0.04, 0, 0.032, 0.018, 0.044, CRED], [0, -0.059, 0, 0.016, 0.022, 0.018, BONE]].concat(face([[-0.04, -0.011], [-0.038, 0.01]], 0.008, WHT).map((a) => { a[0] = -0.017; return a; })) },
    donut: { name: 'Donut', price: 5000, boxes: [[0, -0.036, 0, 0.016, 0.012, 0.042, PINK], [0, -0.064, 0, 0.016, 0.012, 0.042, CRUST], [0, -0.05, -0.015, 0.016, 0.016, 0.012, PINK], [0, -0.05, 0.015, 0.016, 0.016, 0.012, CRUST]] },
    ghost: { name: 'Little Ghost', price: 6000, boxes: [[0, -0.046, 0, 0.02, 0.034, 0.032, WHT, 0.3], [0, -0.067, -0.011, 0.02, 0.01, 0.008, WHT, 0.3], [0, -0.067, 0.011, 0.02, 0.01, 0.008, WHT, 0.3], [0, -0.067, 0, 0.02, 0.008, 0.006, WHT, 0.3]].concat(face([[-0.042, -0.007], [-0.042, 0.007]], 0.007, BK)) },
    moon: { name: 'Moon', price: 6000, boxes: [[0, -0.036, 0.004, 0.012, 0.012, 0.026, YEL, 0.7], [0, -0.05, -0.009, 0.012, 0.02, 0.012, YEL, 0.7], [0, -0.064, 0.004, 0.012, 0.012, 0.026, YEL, 0.7]] },
    bolt: { name: 'Lightning Bolt', price: 7000, boxes: [[0, -0.036, 0.007, 0.01, 0.02, 0.014, YEL, 1], [0, -0.05, 0, 0.01, 0.012, 0.032, YEL, 1], [0, -0.064, -0.007, 0.01, 0.02, 0.014, YEL, 1]] },
    gem: { name: 'Diamond', price: 8000, boxes: [[0, -0.04, 0, 0.014, 0.016, 0.034, GEM, 0.9], [0, -0.054, 0, 0.014, 0.014, 0.022, GEM, 0.9], [0, -0.066, 0, 0.014, 0.012, 0.01, GEM, 0.9]] },
    // New Year charms: in the shop from 27 December to 14 January (the Sparkler also comes with the New Year gift)
    sparkler: { name: 'Sparkler', price: 5000, only: 'ny', boxes: [[0, -0.05, 0, 0.006, 0.05, 0.006, SV], [0, -0.08, 0, 0.014, 0.014, 0.014, YEL, 1], [0, -0.08, -0.018, 0.006, 0.006, 0.01, WHT, 1], [0, -0.08, 0.018, 0.006, 0.006, 0.01, WHT, 1], [0, -0.097, 0, 0.006, 0.01, 0.006, WHT, 1], [0, -0.092, -0.013, 0.005, 0.005, 0.005, YEL, 1], [0, -0.092, 0.013, 0.005, 0.005, 0.005, YEL, 1], [0, -0.068, -0.012, 0.005, 0.005, 0.005, YEL, 1], [0, -0.068, 0.012, 0.005, 0.005, 0.005, YEL, 1]] },
    partyhat: { name: 'Party Hat', price: 5000, only: 'ny', boxes: [[0, -0.068, 0, 0.03, 0.012, 0.044, PINK], [0, -0.056, 0, 0.026, 0.012, 0.034, CY], [0, -0.044, 0, 0.02, 0.012, 0.024, PINK], [0, -0.033, 0, 0.014, 0.012, 0.014, CY], [0, -0.024, 0, 0.012, 0.01, 0.012, YEL, 0.8]] },
    // only the owner of the game can wear this one
    crown: { name: "Founder's Crown", owner: true, boxes: [[0, -0.058, 0, 0.022, 0.014, 0.046, GOLD, 0.7], [0, -0.043, -0.017, 0.022, 0.018, 0.009, GOLD, 0.7], [0, -0.04, 0, 0.022, 0.024, 0.009, GOLD, 0.7], [0, -0.043, 0.017, 0.022, 0.018, 0.009, GOLD, 0.7], [-0.012, -0.058, 0, 0.002, 0.009, 0.009, CY, 1], [-0.012, -0.058, -0.015, 0.002, 0.007, 0.007, CRED, 1], [-0.012, -0.058, 0.015, 0.002, 0.007, 0.007, CRED, 1]] }
  };
  for (const id in TR.CHARMS) { const ch = TR.CHARMS[id]; ch.boxes = [[0, -0.012, 0, 0.005, 0.026, 0.005, SV]].concat(ch.boxes); TR.GUNS['charm_' + id] = { muzzle: 0, hand: 0, boxes: ch.boxes }; }
  // The charm placed on a weapon: on the side you see, hanging under its first part. Each part also carries how far below the hook it is (for the swing).
  const charmCache = new Map();
  TR.charmOn = (gun, id) => {
    const ch = TR.CHARMS[id];
    if (!ch || !gun) return null;
    let m = charmCache.get(gun);
    if (!m) charmCache.set(gun, m = {});
    if (!m[id]) {
      // the hook: on the left side of the thickest part, a little in front of the hand (near the handle on a blade)
      const zA = gun.hand + (gun.muzzle - gun.hand) * (gun.pose ? 0.06 : 0.42), S = 1.7;
      let b = null;
      for (const a of gun.boxes) if (Math.abs(a[0]) < 0.05 && a[3] >= 0.02 && a[4] >= 0.02 && Math.abs(a[2] - zA) <= a[5] / 2 && (!b || a[3] * a[4] > b[3] * b[4])) b = a;
      const z = b ? zA : gun.boxes[0][2];
      b = b || gun.boxes[0];
      const x = b[0] - b[3] / 2 - 0.016, y = b[1] + b[4] / 2 - 0.004;
      m[id] = ch.boxes.map((a) => [a[0] * S + x, a[1] * S + y, a[2] * S + z, a[3] * S, a[4] * S, a[5] * S, a[6], a[7], -a[1] * S]);
    }
    return m[id];
  };
  // the model a character shows for a weapon: its skin if one is on, else the weapon's own
  TR.gunOf = (c, wid) => { const k = c && c.loadout && c.loadout.skins && TR.SKINS[c.loadout.skins[wid]]; return TR.GUNS[k && k.wep === wid ? k.model : wid]; };
  for (const id in TR.GUNS) TR.GUNS[id].top = Math.max.apply(null, TR.GUNS[id].boxes.map((a) => a[1] + a[4] / 2));
  // Side-on picture of a gun for the loadout tiles, drawn from the same boxes.
  TR.gunIcon = function (id, w, h, mono) {
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), side = (a) => Math.abs(a[0]) + a[3] / 2, bx = TR.GUNS[id].boxes.slice().sort((a, b) => side(a) - side(b));   // the parts that stick out most to the side are drawn last
    w *= 3; h *= 3;   // drawn large and shown small, so the picture is smooth and not blocky
    cv.width = w; cv.height = h;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const a of bx) { x0 = Math.min(x0, a[2] - a[5] / 2); x1 = Math.max(x1, a[2] + a[5] / 2); y0 = Math.min(y0, a[1] - a[4] / 2); y1 = Math.max(y1, a[1] + a[4] / 2); }
    const k = Math.min(w * 0.9 / (x1 - x0), h * 0.84 / (y1 - y0)), ox = w / 2 - (x0 + x1) / 2 * k, oy = h / 2 + (y0 + y1) / 2 * k;
    const rect = (a, grow) => { const x = Math.round(ox + (a[2] - a[5] / 2) * k) - grow, y = Math.round(oy - (a[1] + a[4] / 2) * k) - grow; return [x, y, Math.max(1, Math.round(a[5] * k)) + grow * 2, Math.max(1, Math.round(a[4] * k)) + grow * 2]; };
    g.fillStyle = 'rgba(4,5,10,.9)';
    for (const a of bx) g.fillRect.apply(g, rect(a, 2));
    if (mono) { g.fillStyle = '#fff'; for (const a of bx) g.fillRect.apply(g, rect(a, 0)); return cv.toDataURL(); }
    for (const a of bx) {
      const c = a[6], r = rect(a, 0), lit = (m) => 'rgb(' + c.map((v) => Math.min(255, Math.round((v * 1.25 + 0.1) * m * 255))).join(',') + ')';
      g.fillStyle = lit(1); g.fillRect.apply(g, r);
      if (r[3] >= 6) { const e = Math.max(1, Math.round(r[3] * 0.16)), sh = g.createLinearGradient(0, r[1], 0, r[1] + r[3]); sh.addColorStop(0, 'rgba(255,255,255,.3)'); sh.addColorStop(0.35, 'rgba(255,255,255,0)'); sh.addColorStop(0.7, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.34)'); g.fillStyle = sh; g.fillRect.apply(g, r); }
    }
    return cv.toDataURL();
  };

  TR.STAB_RELOAD = 1; // seconds between two E backstabs
  TR.REFLECT_TIME = 5; TR.REFLECT_RELOAD = 5; // katana: E reflects gun shots for 5 seconds, then needs 5 seconds to be ready again
  TR.NO_REFLECT = { uzi: true }; // the machine pistol is the one gun the katana cannot reflect

  // ---------- emotes: short moves you buy with money and play with B ----------
  TR.EMOTES = {
    wave: { name: 'Wave', icon: '\u{1F44B}', dur: 2.2, tip: 'A friendly wave' },
    cheer: { name: 'Cheer', icon: '\u{1F64C}', dur: 2.4, tip: 'Arms up and jump' },
    spin: { name: 'Spin', icon: '\u{1F300}', dur: 2.0, tip: 'Whirl around on the spot' },
    dance: { name: 'Dance', icon: '\u{1F57A}', dur: 3.2, tip: 'Bust a move' },
    salute: { name: 'Salute', icon: '\u{1FAE1}', dur: 2.0, tip: 'A sharp salute' },
    flex: { name: 'Flex', icon: '\u{1F4AA}', dur: 2.4, tip: 'Show off those arms' },
    jacks: { name: 'Jumping Jacks', icon: '\u{1F938}', dur: 2.8, tip: 'Warm up between fights' },
    robot: { name: 'Robot', icon: '\u{1F916}', dur: 3.0, tip: 'Beep boop' },
    fahh: { name: 'FAHH', icon: '\u{1F5E3}\uFE0F', dur: 1.7, tip: 'Throw your arms out and shout FAHH' }
  };

  // ---------- characters ----------
  class Char {
    constructor(id, name, team, isPlayer, loadout) {
      this.id = id; this.name = name; this.team = team; this.isPlayer = isPlayer; this.loadout = loadout;
      this.radius = 0.38; this.height = 1.8;
      this.kills = 0; this.deaths = 0; this.dmgDealt = 0;
      this.hpMul = 1; this.dmgMul = 1;
      this.x = 0; this.y = 0; this.z = 0; this.vx = 0; this.vy = 0; this.vz = 0;
      this.yaw = 0; this.pitch = 0; this.hp = 0; this.alive = false; this.respawnT = 0;
      this.onGround = true; this.hitWall = false;
      this.weapons = []; this.cur = 0; this.ads = false;
      this.protectT = 0; this.tpCd = 0; this.fireT = 0; this.kick = 0; this.swapT = 0;
      this.walkPhase = 0; this.walkAmt = 0; this.lastHitT = -99; this.lastAttacker = null;
      this.bot = null;
    }
    get maxHp() { if (this.hpFixed) return this.hpFixed; return Math.round((150 + (this.loadout.perk === 'armor' ? 25 : 0)) * this.hpMul); }
    get wep() { return this.weapons[this.cur]; }
    // Put the loadout's guns in hand, fully loaded.
    equip() {
      this.weapons = (this.loadout.guns || [this.loadout.primary, this.loadout.secondary]).map((id) => { const def = TR.Extra ? TR.Extra.def(id, this.loadout.att && this.loadout.att[id]) : TR.WEAPONS[id]; return { id, def, ammo: def.mag, cd: 0, reloadT: 0, reloadMax: 1 }; });   // (def: the weapon with its attachments on)
      this.cur = this.isPlayer && this.cur < this.weapons.length ? this.cur : 0; // you keep the weapon slot you had in hand
      this.ads = false; this.eAim = false; this.charge = 0; this.burstN = 0;
    }
    spawn(p) {
      this.x = p.x; this.y = 0; this.z = p.z; this.vx = this.vy = this.vz = 0;
      this.yaw = this.team === 0 ? -Math.PI / 2 : Math.PI / 2; this.pitch = 0; this.recoil = 0;
      this.hp = this.maxHp; this.alive = true; this.ads = false; this.eAim = false;
      this.protectT = 1.5; this.dmg2T = 0; this.shieldT = 0; this.tpCd = 0; this.fireT = 0; this.onGround = true; this.emote = null; this.stabAt = 0; this.reflectT = 0; this.reflectAt = 0; this.slowT = 0; this.blindT = 0; this.satchel = null;
      this.equip();
      if (this.bot) { this.bot.target = null; this.bot.repathT = 0; this.bot.path = []; }
    }
  }
  TR.Char = Char;

  // ---------- effects ----------
  const m0 = M.create();
  const FX = TR.FX = {
    parts: [], tracers: [], beams: [], puffs: [], marks: [], lights: [],
    clear() { this.parts.length = 0; this.tracers.length = 0; this.beams.length = 0; this.puffs.length = 0; this.marks.length = 0; this.lights.length = 0; },
    // A flash that lights up the world around it for a moment (an explosion, gun fire).
    light(x, y, z, rad, c, life) { if (TR.R.lights > 0 && this.lights.length < 16) this.lights.push({ x, y, z, rad, r: c[0], g: c[1], b: c[2], life, max: life }); },
    // A soft cube that drifts and fades: flames and mist glow, smoke is solid grey. grow = how much bigger it gets.
    puff(x, y, z, vx, vy, vz, life, size, c, glow, grow) {
      if (this.puffs.length < 520) this.puffs.push({ x, y, z, vx, vy, vz, life, max: life, size, r: c[0], g: c[1], b: c[2], glow: glow || 0, grow: grow || 0 });
    },
    // A mark left on the world: a bullet hole or a scorch on the floor. The oldest goes when there are too many.
    mark(x, y, z, sx, sy, sz, c, life) {
      if (this.marks.length >= 110) this.marks.shift();
      this.marks.push({ x, y, z, sx, sy, sz, r: c[0], g: c[1], b: c[2], life: life || 14 });
    },
    // An empty case flips out of the gun.
    casing(c) {
      if (this.parts.length >= 400) return;
      const rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw), fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
      const shell = c.wep && c.wep.def.pellets > 1;   // a shotgun throws out a fat red shell, everything else a brass case
      this.parts.push({ x: c.x + rx * 0.3 + fx * 0.55, y: c.y + 1.42, z: c.z + rz * 0.3 + fz * 0.55, vx: rx * (2 + Math.random()) + c.vx, vy: 2.2 + Math.random(), vz: rz * (2 + Math.random()) + c.vz, life: 1.3, size: shell ? 0.07 : 0.045, long: 2.1, r: shell ? 0.8 : 0.9, g: shell ? 0.14 : 0.72, b: shell ? 0.12 : 0.25 });
    },
    burst(x, y, z, c, n, speed, size) {
      for (let i = 0; i < n && this.parts.length < 400; i++) {
        const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, s = speed * (0.3 + Math.random() * 0.7), q = Math.sqrt(1 - u * u);
        this.parts.push({ x, y, z, vx: Math.cos(a) * q * s, vy: Math.abs(u) * s + 1, vz: Math.sin(a) * q * s, life: 0.5 + Math.random() * 0.5, size: (size || 0.14) * (0.6 + Math.random() * 0.8), r: c[0], g: c[1], b: c[2] });
      }
    },
    // The bright line a bullet draws. heavy = a big shot, which also leaves a thin trail hanging in the air for a moment.
    tracer(ax, ay, az, bx, by, bz, c, heavy) {
      if (this.tracers.length < 140) this.tracers.push({ ax, ay, az, bx, by, bz, life: 0.1, max: 0.1, w: heavy ? 0.05 : 0.035, r: c[0], g: c[1], b: c[2] });
      if (heavy && TR.R.lights > 0 && this.tracers.length < 140) this.tracers.push({ ax, ay, az, bx, by, bz, life: 0.55, max: 0.55, w: 0.022, trail: 1, r: 0.8, g: 0.82, b: 0.86 });
    },
    beam(x, z, c, life) { this.beams.push({ x, z, r: c[0], g: c[1], b: c[2], life, max: life }); },
    update(dt) {
      for (let i = this.parts.length - 1; i >= 0; i--) {
        const p = this.parts[i];
        p.life -= dt;
        if (p.life <= 0) { this.parts[i] = this.parts[this.parts.length - 1]; this.parts.pop(); continue; }
        p.vy -= 14 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < p.size / 2) { p.y = p.size / 2; p.vy *= -0.4; p.vx *= 0.7; p.vz *= 0.7; }
      }
      for (let i = this.tracers.length - 1; i >= 0; i--) { this.tracers[i].life -= dt; if (this.tracers[i].life <= 0) this.tracers.splice(i, 1); }
      for (let i = this.beams.length - 1; i >= 0; i--) { this.beams[i].life -= dt; if (this.beams[i].life <= 0) this.beams.splice(i, 1); }
      for (let i = this.puffs.length - 1; i >= 0; i--) {
        const p = this.puffs[i];
        p.life -= dt;
        if (p.life <= 0) { this.puffs[i] = this.puffs[this.puffs.length - 1]; this.puffs.pop(); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      }
      for (let i = this.marks.length - 1; i >= 0; i--) { this.marks[i].life -= dt; if (this.marks[i].life <= 0) this.marks.splice(i, 1); }
      for (let i = this.lights.length - 1; i >= 0; i--) { this.lights[i].life -= dt; if (this.lights[i].life <= 0) this.lights.splice(i, 1); }
    },
    draw() {
      const R = TR.R;
      for (const p of this.parts) {
        const s = p.size * Math.min(1, p.life * 3);
        M.trs(m0, p.x, p.y, p.z, p.life * 6, p.life * 8, s, s, s * (p.long || 1));
        R.box(m0, p.r, p.g, p.b, 0.35);
      }
      for (const l of this.lights) { const k = l.life / l.max; R.light(l.x, l.y, l.z, l.rad * (0.7 + 0.3 * k), l.r * k, l.g * k, l.b * k); }
      for (const t of this.tracers) {
        const dx = t.bx - t.ax, dy = t.by - t.ay, dz = t.bz - t.az, len = Math.hypot(dx, dy, dz);
        if (len < 0.01) continue;
        const k = t.life / (t.max || 0.07), rx0 = Math.asin(dy / len), ry0 = Math.atan2(-dx, -dz);
        if (t.trail) { M.trs(m0, (t.ax + t.bx) / 2, (t.ay + t.by) / 2 + (1 - k) * 0.12, (t.az + t.bz) / 2, rx0, ry0, t.w * (1 + (1 - k) * 2.5), t.w * (1 + (1 - k) * 2.5), len); R.glow(m0, t.r, t.g, t.b, k * 0.13); continue; }
        // the bullet's streak: its tail shortens towards where it hit, so it reads as something flying, not a rod
        const a = 1 - k, sx0 = t.ax + dx * a * 0.7, sy0 = t.ay + dy * a * 0.7, sz0 = t.az + dz * a * 0.7, l2 = len * (1 - a * 0.7);
        M.trs(m0, (sx0 + t.bx) / 2, (sy0 + t.by) / 2, (sz0 + t.bz) / 2, rx0, ry0, t.w, t.w, l2);
        R.glow(m0, t.r, t.g, t.b, Math.min(1, k * 1.6) * 0.9);
        M.trs(m0, (sx0 + t.bx) / 2, (sy0 + t.by) / 2, (sz0 + t.bz) / 2, rx0, ry0, t.w * 2.6, t.w * 2.6, l2);
        R.glow(m0, t.r, t.g, t.b, Math.min(1, k * 1.6) * 0.16);
      }
      for (const p of this.puffs) {
        const k = p.life / p.max, s = p.size * (1 + (1 - k) * p.grow);
        const q = s * Math.min(1, k * 3);
        M.trs(m0, p.x, p.y, p.z, p.life * 3, p.life * 4, q, q, q); R.box(m0, p.r, p.g, p.b, p.glow ? 1 : 0.15);
      }
      for (const k of this.marks) {
        const f = Math.min(1, k.life);
        M.trs(m0, k.x, k.y, k.z, 0, 0, k.sx * f, k.sy, k.sz * f); R.box(m0, k.r, k.g, k.b, 0);
      }
      for (const b of this.beams) {
        const k = b.life / b.max, w = 0.5 + (1 - k) * 0.9;
        M.trs(m0, b.x, 4, b.z, 0, b.life * 5, w, 8, w);
        R.glow(m0, b.r, b.g, b.b, k * 0.6);
      }
    }
  };

  // ---------- shooting and damage ----------
  const Combat = TR.Combat = {
    reload(c) {
      const w = c.wep;
      if (w.reloadT > 0 || w.ammo >= w.def.mag) return;
      w.reloadMax = w.def.reload * (c.loadout.perk === 'hands' ? 0.7 : 1);
      w.reloadT = w.reloadMax;
      w.rs = 0; // which reload sound comes next
      if (c === TR.G.player && !TR.GUNS[w.id].rl && !w.def.throw) A.play('reload');
    },
    swap(c, slot) {
      if (slot === c.cur || !c.weapons[slot]) return;
      if (!c.wep.def.throw && !c.wep.def.horn) c.wep.reloadT = 0; // a grenade or horn keeps recharging in your pocket
      c.cur = slot; c.swapT = 0.3; c.wep.cd = Math.max(c.wep.cd, 0.3); c.ads = false;
    },
    // A raised katana sends a shot back: the shooter takes the damage instead of the target.
    reflect(v, shooter, amt, x, y, z) {
      const G = TR.G;
      FX.tracer(x, y, z, shooter.x, shooter.y + 1.3, shooter.z, [0.5, 1, 1]);
      FX.burst(x, y, z, [0.6, 1, 1], 5, 3.5, 0.1);
      v.reflectHitT = G.time;
      if (v === G.player) A.play('slash', 0.5);
      if (shooter.alive) this.damage(shooter, amt, v, false, 'katana', 'reflect');
    },
    // A shove: a blast or a heavy swing throws a body. carry = how long it flies before its legs take over again.
    // src = who did the shoving (left out for a blast); minor = a small nudge, not worth telling other players about
    knock(c, ix, iy, iz, carry, src, minor) {
      if (!c.alive || c.dummy || c.boss) return;
      if (TR.Net.live && !TR.Net.knock(c, ix, iy, iz, carry, src, minor)) return;
      c.vx += ix; c.vz += iz;
      if (iy > 0) { c.vy = Math.max(c.vy, 0) + iy; c.onGround = false; }
      c.blastT = Math.max(c.blastT || 0, carry === undefined ? 0.4 : carry);
    },
    // Punch or slash: hits the nearest enemy that is close and in front of you.
    // stab = the E attack of a backstab blade; only that one can knock a target out from behind.
    melee(c, stab) {
      const w = c.wep, d = w.def;
      if (c.prop || c.ride || c.boss) return false;
      if (!c.isPlayer && c.bot && TR.G.adm && TR.G.adm('peace') && TR.foe(c, TR.G.player)) return false;
      if (w.cd > 0) return false;
      w.cd = 1 / d.rate; c.fireT = 0; c.kick = 1;
      if (TR.Net.live) TR.Net.swung(c, stab);
      const cp = Math.cos(c.pitch), fx = -Math.sin(c.yaw) * cp, fy = Math.sin(c.pitch), fz = -Math.cos(c.yaw) * cp;
      let best = null, bd = d.range;
      for (const e of TR.G.chars) {
        if (!e.alive || !TR.foe(c, e)) continue;
        const dx = e.x - c.x, dy = e.y + 1.1 * (e.sz || 1) - (c.y + 1.62 * (c.sz || 1)), dz = e.z - c.z, dist = Math.hypot(dx, dy, dz);
        if (dist >= bd || (dx * fx + dy * fy + dz * fz) / (dist || 1) < 0.72) continue;
        if (!World.clear(c.x, c.y + 1.62 * (c.sz || 1), c.z, e.x, e.y + 1.1 * (e.sz || 1), e.z)) continue;
        best = e; bd = dist;
      }
      if (c === TR.G.player) A.play(d.snd, 1, d);
      if (best) {
        // a backstab blade knocks the target out at once when it lands from behind
        const l = Math.hypot(best.x - c.x, best.z - c.z) || 1;
        const behind = !!stab && !!d.backstab && (-Math.sin(best.yaw) * (best.x - c.x) - Math.cos(best.yaw) * (best.z - c.z)) / l > 0.4;
        TR.G.backstab = behind;
        this.damage(best, behind ? Math.max(d.dmg, best.hp / c.dmgMul + 1) : d.dmg, c, false, c.wep.id, behind ? 'backstab' : '');
        TR.G.backstab = false;
        const K = d.push !== undefined ? d.push : TR.clamp(1.5 + d.dmg * 0.05, 2, 8);
        this.knock(best, fx * K, 1.2 + K * 0.3, fz * K, 0.2 + K * 0.04, c);
        if (behind && c === TR.G.player) A.play('head');
        FX.burst(best.x, best.y + 1.2, best.z, TR.TEAM_COL[best.team], 4, 3, 0.1);
      }
      TR.Phys.swing(c, fx, fy, fz, d);
      if (World.panes.length) { const ey = c.y + 1.62 * (c.sz || 1), rg = Math.min(d.range, World.ray(c.x, ey, c.z, fx, fy, fz, d.range) + 0.1); World.shot(c.x, ey, c.z, fx, fy, fz, rg, c); World.shot(c.x, ey - 0.5, c.z, fx, fy, fz, rg, c); }   // a swing breaks a window
      if (d.fx) this.slashFx(c, best, fx, fy, fz);
      return true;
    },
    // Purple slash marks: a couple in the air on every swing, a burst of them across the target on a hit.
    slashFx(c, e, fx, fy, fz) {
      const P = [0.75, 0.4, 1], rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw);
      const cx = e ? e.x - fx * 0.3 : c.x + fx * 1.5, cy = e ? e.y + 1.1 : c.y + 1.55 + fy * 1.5, cz = e ? e.z - fz * 0.3 : c.z + fz * 1.5;
      const n = e ? 7 : 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI + Math.random() * 0.5, L = (e ? 0.9 : 0.5) + Math.random() * 0.6, ux = Math.cos(a) * L, uy = Math.sin(a) * L;
        FX.tracers.push({ ax: cx - rx * ux, ay: cy - uy, az: cz - rz * ux, bx: cx + rx * ux, by: cy + uy, bz: cz + rz * ux, life: 0.16 + i * 0.03, r: P[0], g: P[1], b: P[2] });
      }
      if (e) { TR.Nades.blasts.push({ x: cx, y: cy - 0.3, z: cz, life: 0.35, r: 1.1, col: P }); FX.burst(cx, cy, cz, P, 16, 5, 0.13); }
    },
    // Where a grenade starts and how fast it flies for a given wind-up (0 to 1).
    launch(c, power) {
      const pitch = c.pitch + 0.14, cp = Math.cos(pitch), fx = -Math.sin(c.yaw) * cp, fy = Math.sin(pitch), fz = -Math.cos(c.yaw) * cp, sp = 7 + 15 * power;
      return { x: c.x + fx * 0.5, y: c.y + 1.5 + fy * 0.5, z: c.z + fz * 0.5, vx: fx * sp + c.vx * 0.5, vy: fy * sp + Math.max(0, c.vy) * 0.3, vz: fz * sp + c.vz * 0.5 };
    },
    // War horn: one blow makes you run fast for a while, then the horn needs a rest.
    horn(c) {
      const w = c.wep;
      c.hornT = TR.HORN_TIME; w.ammo = 0; w.reloadMax = TR.HORN_REST; w.reloadT = TR.HORN_REST; w.rs = 9; w.cd = 0.5;
      A.play('horn', c === TR.G.player ? 1 : 0.5);
      FX.burst(c.x, c.y + 1, c.z, [1, 0.85, 0.3], 14, 4, 0.5);
      if (c === TR.G.player && TR.G.ui) TR.G.ui.notice('WAR HORN', 'You run faster for ' + TR.HORN_TIME + ' seconds');
    },
    throwNade(c, power) {
      if (c.prop || c.ride) return;
      const w = c.wep, d = w.def, n = this.launch(c, power), N = TR.Nades;
      n.util = d.util || 'frag'; n.wid = w.id; n.fuse = d.fuse || 1.7; n.owner = c; n.dmg = d.dmg; n.radius = d.blast || N.RADIUS; n.col = d.col; n.burn = d.burn || 0;
      if (n.util === 'mine') {
        // two mines at a time: a third one sets off the oldest
        n.fuse = 1e9; n.armT = 0.9;
        const mine = N.list.filter((m) => m.util === 'mine' && m.owner === c);
        if (mine.length >= 2) mine[0].fuse = 0;
      }
      if (n.util === 'satchel') c.satchel = n;
      N.list.push(n);
      if (TR.Net.live) TR.Net.nade(n);
      w.ammo--; w.cd = 0.5; c.kick = 1;
      if (c === TR.G.player) A.play('throw');
      if (w.ammo <= 0 && n.util !== 'satchel') this.reload(c); // the satchel recharges once it has gone off
    },
    fire(c) {
      const G = TR.G, w = c.wep, d = w.def;
      if (c.prop || c.ride || c.boss) return false;
      if (!c.isPlayer && c.bot && G.adm && G.adm('peace') && TR.foe(c, G.player)) return false;   // (admin: rival bots hold their fire)   // a hider, somebody in the plane and the boss robot do not use weapons
      if (d.melee) return this.melee(c);
      if (d.throw) return false;
      if (w.cd > 0 || w.reloadT > 0) return false;
      if (w.ammo <= 0) { this.reload(c); return false; }
      w.ammo--; w.cd = 1 / d.rate; c.fireT = 0.06; c.kick = 1;
      if (TR.Net.live) TR.Net.fired(c);
      if (d.proj) {
        // rockets fly straight, launcher grenades arc; both explode on impact
        const cp0 = Math.cos(c.pitch), ax = -Math.sin(c.yaw) * cp0, ay = Math.sin(c.pitch), az = -Math.cos(c.yaw) * cp0;
        const lob = d.proj !== 'rocket', up = lob ? 0.1 : 0;
        const shot = { wid: w.id, owner: c, dmg: d.dmg, radius: d.blast, life: 4, col: d.glow, burn: d.burn || 0, x: c.x + ax * 0.7 + Math.cos(c.yaw) * 0.14, y: c.y + 1.5 + ay * 0.7, z: c.z + az * 0.7 - Math.sin(c.yaw) * 0.14, vx: ax * d.speed, vy: (ay + up) * d.speed, vz: az * d.speed };
        // a bounce launcher grenade behaves like a thrown one: it bounces, then bursts on a short fuse or when it touches a rival
        if (d.proj === 'bounce') { shot.util = 'frag'; shot.fuse = 1.6; shot.touch = true; shot.col = [0.25, 0.45, 0.9]; } else shot.kind = d.proj;
        if (!TR.Net.live || TR.Net.nade(shot)) TR.Nades.list.push(shot);   // online, only the shooter's own game launches it
        FX.light(shot.x, shot.y, shot.z, 8, d.glow || [1, 0.7, 0.35], 0.1);
        const ear0 = G.player;
        A.play(d.snd, c === ear0 ? 1 : TR.clamp(1 - Math.hypot(c.x - ear0.x, c.z - ear0.z) / 55, 0, 1) * 0.55, d);
        if (w.ammo <= 0) this.reload(c);
        return true;
      }
      let yaw = c.yaw, pitch = c.pitch, spread = d.spread;
      const human = c.isPlayer && !TR.debug.auto;
      if (human) {
        if (c.ads) spread *= d.adsMul;
        if (Math.hypot(c.vx, c.vz) > 2.5) spread *= 1.25;
        if (!c.onGround) spread *= 1.7;
        if (G.adm && G.adm('aim')) spread = 0;   // (admin: every shot goes exactly where the owner points)
      } else if (c.bot) {
        const e = c.bot.diff.aim * (1 + c.bot.targetDist / 50);
        yaw += (Math.random() + Math.random() - 1) * e;
        pitch += (Math.random() + Math.random() - 1) * e * 0.7;
      }
      const cp = Math.cos(pitch), fx = -Math.sin(yaw) * cp, fy = Math.sin(pitch), fz = -Math.cos(yaw) * cp;
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
      const ox = c.x + (c.lx || 0), oy = c.y + 1.62 * (c.sz || 1), oz = c.z + (c.lz || 0);   // (peeking moves your eyes out to the side)
      const md = c === G.player ? 2.2 : 0.7; // your own tracer starts further out so it does not fill the screen
      const mx = ox + rx * 0.2 - ux * 0.16 + fx * md, my = oy - uy * 0.16 + fy * md, mz = oz + rz * 0.2 - uz * 0.16 + fz * md;
      const tc = TR.TEAM_COL[c.team], col = d.tracer || [0.6 + tc[0] * 0.4, 0.6 + tc[1] * 0.4, 0.5 + tc[2] * 0.4];
      for (let i = 0; i < d.pellets; i++) {
        const a = Math.random() * Math.PI * 2, rad = Math.sqrt(Math.random()) * spread;
        let dx = fx + (rx * Math.cos(a) + ux * Math.sin(a)) * rad, dy = fy + uy * Math.sin(a) * rad, dz = fz + (rz * Math.cos(a) + uz * Math.sin(a)) * rad;
        const dl = Math.hypot(dx, dy, dz); dx /= dl; dy /= dl; dz /= dl;
        let t = World.ray(ox, oy, oz, dx, dy, dz, d.range), victim = null, head = false;
        const wallT = t, through = d.pierce ? [] : null; // a piercing beam hits everyone between you and the wall
        for (const e of G.chars) {
          if (!e.alive || e.veh || !TR.foe(c, e)) continue;
          const bw = e.bw || 0.36, bh = e.bh || 1.42, hw = e.hw || 0.25, hh = e.hh || 1.9;   // (the boss is bigger, a hider's crate is smaller)
          const tb = TR.rayBox(ox, oy, oz, dx, dy, dz, e.x - bw, e.y, e.z - bw, e.x + bw, e.y + bh, e.z + bw);
          const hx2 = e.x + (e.lx || 0), hz2 = e.z + (e.lz || 0);   // (a head that peeks out can be hit)
          const th = TR.rayBox(ox, oy, oz, dx, dy, dz, hx2 - hw, e.y + bh, hz2 - hw, hx2 + hw, e.y + hh, hz2 + hw);
          if (through) { if (Math.min(tb, th) < wallT) through.push([e, th < tb, Math.min(tb, th)]); continue; }
          if (tb < t) { t = tb; victim = e; head = false; }
          if (th < t) { t = th; victim = e; head = true; }
        }
        // a vehicle in the way takes the bullet
        const vh = TR.Veh.list.length ? TR.Veh.ray(ox, oy, oz, dx, dy, dz, through ? wallT : t, null) : null;
        if (vh) {
          const vt = TR.Veh.hitT;
          if (!through) { t = vt; victim = null; }
          TR.Veh.hurt(vh, d.dmg * (d.flame ? 0.5 : 1), c, w.id);
          if (!d.flame) FX.burst(ox + dx * vt, oy + dy * vt, oz + dz * vt, [1, 0.85, 0.4], 3, 4, 0.07);
        }
        // loose things stop a bullet too, and the bullet shoves them
        const prop = TR.Phys.ray(ox, oy, oz, dx, dy, dz, through ? wallT : t);
        if (prop) {
          if (!through) { t = TR.Phys.hitT; victim = null; }
          const pw = d.flame ? 0.5 : d.dmg * 0.22;
          TR.Phys.hit(prop, dx * pw, dy * pw + pw * 0.12, dz * pw, d.dmg, c);
          if (!d.flame) FX.burst(ox + dx * TR.Phys.hitT, oy + dy * TR.Phys.hitT, oz + dz * TR.Phys.hitT, [1, 0.85, 0.5], 3, 3, 0.06);
        }
        const hx = ox + dx * t, hy = oy + dy * t, hz = oz + dz * t;
        if (!d.flame && World.panes.length) World.shot(ox, oy, oz, dx, dy, dz, through ? wallT : t, c);   // window glass on the way breaks
        if (d.flame) {
          // a tongue of fire instead of a tracer
          const fl = Math.min(0.75, t / 15);
          FX.puff(ox + rx * 0.2 - ux * 0.16 + dx * 1.1, oy - uy * 0.2 - 0.12 + dy * 1.1, oz + rz * 0.2 - uz * 0.16 + dz * 1.1, dx * 15, dy * 15 + 0.6, dz * 15, fl, 0.16, [1, 0.5 + Math.random() * 0.3, 0.12], 0.75, 3.2);
        } else if (t > md + 0.5) FX.tracer(mx, my, mz, hx, hy, hz, col, d.dmg >= 45 && d.pellets === 1);
        const hitOne = (e, hd, tt) => {
          const px = ox + dx * tt, py = oy + dy * tt, pz = oz + dz * tt;
          const fall = tt <= d.far[0] ? 1 : tt >= d.far[1] ? 0.45 : 1 - 0.55 * (tt - d.far[0]) / (d.far[1] - d.far[0]);
          const amt = d.dmg * fall * (hd ? d.head : 1);
          if (e.reflectT > 0 && !TR.NO_REFLECT[w.id]) this.reflect(e, c, amt, px, py, pz);
          else { this.damage(e, amt, c, hd, w.id); if (!d.flame) this.knock(e, dx * amt * 0.03, 0, dz * amt * 0.03, 0.12, c, true); FX.burst(px, py, pz, d.flame ? [1, 0.6, 0.15] : TR.TEAM_COL[e.team], 3, 2.5, 0.09); }
        };
        if (through) for (const h of through) hitOne(h[0], h[1], h[2]);
        else if (victim) hitOne(victim, head, t);
        if (!victim && !prop && t < d.range && !d.flame) {
          // the wall takes it: a puff of dust and a mark that stays for a while
          FX.burst(hx, hy, hz, [0.95, 0.9, 0.7], 2, 2, 0.06);
          FX.mark(hx - dx * 0.02, hy - dy * 0.02, hz - dz * 0.02, 0.09, 0.09, 0.09, d.tracer ? [d.tracer[0] * 0.5, d.tracer[1] * 0.5, d.tracer[2] * 0.5] : [0.1, 0.1, 0.11], 12);
        }
      }
      if (!d.tracer && !d.flame && (c === G.player || Math.random() < 0.5)) FX.casing(c);
      // the flash at the muzzle lights the walls around the shooter for an instant (not with a silencer)
      if (!d.flame && !d.sil && Math.abs(c.x - G.cam.x) + Math.abs(c.z - G.cam.z) < 60) { const lc = d.tracer || [1, 0.78, 0.42]; FX.light(ox + fx * 0.9, oy - 0.1 + fy * 0.9, oz + fz * 0.9, d.pellets > 1 || d.dmg >= 45 ? 9 : 6.5, lc, 0.07); }
      // (no recoil: shooting never moves your view, it stays exactly where you aim)
      const ear = G.player;
      const vol = (c === ear ? 1 : TR.clamp(1 - Math.hypot(c.x - ear.x, c.z - ear.z) / 55, 0, 1) * 0.55) * (d.sil ? 0.35 : 1);   // (a silencer is quiet)
      A.play(d.snd, vol, d);
      if (w.ammo <= 0) this.reload(c);
      return true;
    },
    // wid = the weapon that did it (for the knockout feed); how = 'backstab' or 'reflect' for the special ones
    damage(v, amt, att, head, wid, how) {
      const G = TR.G;
      if (!v.alive || v.protectT > 0 || v.veh || (G.phase !== 'live' && G.phase !== 'range')) return;   // (inside a vehicle, the vehicle takes the hits)
      if (G.rule === 'infect' && att && att.infected && att !== v && !v.infected) amt = 99999;   // Infection: one touch tags a survivor
      if (G.adm) { if (v === G.player && G.adm('god')) return; if (att === G.player && v !== att && G.adm('onehit')) amt = 99999; }   // (the owner's admin powers, bot games only)
      if (G.rules && G.rules.onehit && att && att !== v && !v.dummy) amt = 99999;   // special rule: one-hit knockouts
      if (TR.Net.live && !TR.Net.dmg(v, amt, att, head, wid, how)) return;   // online: every hit counts once, on one computer
      amt *= att.dmgMul * (att.dmg2T > G.time ? 2 : 1) * (v.shieldT > G.time ? 0.4 : 1);   // (power-ups: double damage, shield)
      v.hp -= amt; v.lastHitT = G.time; v.lastAttacker = att;
      att.dmgDealt += amt; G.teamDmg[att.team] += amt;
      if (v.bot) { v.bot.alert = att; v.bot.alertT = 2.5; }
      if (v === G.player) G.onPlayerHurt(att);
      if (att === G.player) { G.onPlayerHit(head); G.onDamage(v, amt, head); }
      if (v.hp <= 0) this.down(v, att, head, wid || (att.wep && att.wep.id), how);
    },
    // A knockout. Online, the game of whoever was knocked out tells the others, and their games run this too.
    down(v, att, head, wid, how) {
      const G = TR.G;
      v.hp = 0; v.alive = false; v.respawnT = TR.RESPAWN_TIME; v.deaths++;
      att.kills++; G.teamKills[att.team]++;
      FX.burst(v.x, v.y + 1, v.z, TR.colOf(v), 9, 5, 0.14);
      TR.Phys.breakUp(v, att);
      if (TR.Net.live) TR.Net.died(att, v, head, wid, how);
      G.onKill(att, v, head, wid, how);
    }
  };

  // ---------- grenades ----------
  const seaSolid = (x, y, z) => y < World.bed(x, z) + 0.1 || !!World.crash(x, y - 0.1, z, 0.1, 0.2) || Math.abs(x) > World.hx || Math.abs(z) > World.hz;   // (a submarine's missile: it travels under the water too)
  const solid = (x, y, z) => y < 0.1 || !!World.crash(x, y - 0.1, z, 0.1, 0.2) || Math.abs(x) > World.hx || Math.abs(z) > World.hz;
  function flyStep(n, h) {
    n.vy -= 18 * h;
    let hit = false;
    const nx = n.x + n.vx * h; if (solid(nx, n.y, n.z)) { n.vx *= -0.4; hit = true; } else n.x = nx;
    const nz = n.z + n.vz * h; if (solid(n.x, n.y, nz)) { n.vz *= -0.4; hit = true; } else n.z = nz;
    const ny = n.y + n.vy * h; if (solid(n.x, ny, n.z)) { n.vy *= -0.35; n.vx *= 0.55; n.vz *= 0.55; hit = true; } else n.y = ny;
    return hit;
  }
  const ICE_COL = [0.6, 0.9, 1], VOID_COL = [0.7, 0.4, 1];
  TR.Nades = {
    list: [], blasts: [], zones: [], RADIUS: 6,
    clear() { this.list.length = 0; this.blasts.length = 0; this.zones.length = 0; for (const c of (TR.G && TR.G.chars) || []) c.satchel = null; },
    // Click with the remote in hand: the satchel goes off.
    detonate(c) { if (c.satchel) { c.satchel.fuse = 0; if (c === TR.G.player) A.play('beep'); } },
    // Is the straight line between two points hidden by a smoke cloud? Bots cannot see through one.
    smoked(ax, ay, az, bx, by, bz) {
      for (const z of this.zones) {
        if (z.type !== 'smoke' || z.life < 0.6 || z.t < 0.3) continue;
        const dx = bx - ax, dy = by - ay, dz = bz - az, cy = z.y + 1.3, l2 = dx * dx + dy * dy + dz * dz || 1;
        const t = TR.clamp(((z.x - ax) * dx + (cy - ay) * dy + (z.z - az) * dz) / l2, 0, 1);
        if (Math.hypot(ax + dx * t - z.x, ay + dy * t - cy, az + dz * t - z.z) < z.r * 0.85) return true;
      }
      return false;
    },
    update(dt) {
      const G = TR.G;
      for (let i = this.list.length - 1; i >= 0; i--) {
        const n = this.list[i];
        if (n.held) { n.held += dt; if (n.held > 4 && n.util !== 'mine' && n.util !== 'satchel') this.list.splice(i, 1); continue; }
        if (n.kind) {
          let boom = false;
          for (let s = 0; s < 3 && !boom; s++) {
            const h = dt / 3;
            if (n.kind === 'lob') n.vy -= 16 * h;
            else if (n.kind === 'bomb') n.vy -= 24 * h;
            else if (n.home) {
              // a missile turns towards the rival it is locked on to, a little at a time
              const e = n.home, ev = e.veh, tx = (ev ? ev.x : e.x) - n.x, ty = (ev ? ev.y + ev.height / 2 : e.y + 1) - n.y, tz = (ev ? ev.z : e.z) - n.z;
              const tl = Math.hypot(tx, ty, tz) || 1, sp = Math.hypot(n.vx, n.vy, n.vz) || 1, dot = TR.clamp((n.vx * tx + n.vy * ty + n.vz * tz) / (sp * tl), -1, 1), ang = Math.acos(dot);
              if (!e.alive || (dot < -0.2 && n.life < 4.6)) n.home = null;   // it flew past: it does not come back round
              else if (ang > 0.001) {
                const f = Math.min(1, n.turn * h / ang);
                let ux = n.vx / sp + (tx / tl - n.vx / sp) * f, uy = n.vy / sp + (ty / tl - n.vy / sp) * f, uz = n.vz / sp + (tz / tl - n.vz / sp) * f;
                const ul = Math.hypot(ux, uy, uz) || 1;
                n.vx = ux / ul * sp; n.vy = uy / ul * sp; n.vz = uz / ul * sp;
              }
            }
            const nx = n.x + n.vx * h, ny = n.y + n.vy * h, nz = n.z + n.vz * h;
            if (n.sea ? seaSolid(nx, ny, nz) : solid(nx, ny, nz)) { boom = true; break; }
            n.x = nx; n.y = ny; n.z = nz;
            if (TR.Phys.at(nx, ny, nz) || TR.Veh.at(nx, ny, nz, n.veh)) boom = true;
            for (const e of G.chars) if (e.alive && TR.foe(n.owner, e) && Math.abs(e.x - n.x) < (e.bw || 0.36) + 0.14 && Math.abs(e.z - n.z) < (e.bw || 0.36) + 0.14 && n.y > e.y && n.y < e.y + (e.hh || 1.9) + 0.05) boom = true;
          }
          n.life -= dt;
          if (n.col) FX.puff(n.x, n.y, n.z, 0, 0, 0, 0.18, 0.2, n.col, 0.5, -0.7);
          else if (n.burn) FX.puff(n.x, n.y, n.z, 0, 0.4, 0, 0.3, 0.2, [1, 0.5, 0.15], 0.7, 0.5);
          else if (n.kind === 'rocket' && FX.parts.length < 380) FX.parts.push({ x: n.x, y: n.y, z: n.z, vx: 0, vy: 0.6, vz: 0, life: 0.35, size: 0.16, r: 0.75, g: 0.75, b: 0.78 });
          if (boom || n.life <= 0) this.pop(n, i);
          continue;
        }
        // ---- thrown things ----
        let boom = false;
        if (n.stuck) {
          if (n.on) {
            if (n.on.alive) { n.x = n.on.x + n.ox; n.y = n.on.y + n.oy; n.z = n.on.z + n.oz; }
            else { n.on = null; n.stuck = false; }
          }
        } else {
          const h1 = flyStep(n, dt / 2), h2 = flyStep(n, dt / 2), hit = h1 || h2;
          let touched = null;
          if (n.touch || n.util === 'impact' || n.util === 'sticky' || n.util === 'fire') {
            for (const e of G.chars) if (e.alive && TR.foe(n.owner, e) && Math.abs(e.x - n.x) < (e.bw || 0.36) + 0.14 && Math.abs(e.z - n.z) < (e.bw || 0.36) + 0.14 && n.y > e.y && n.y < e.y + (e.hh || 1.9) + 0.05) { touched = e; break; }
          }
          if (hit || touched) {
            if (n.util === 'impact' || n.util === 'fire' || (n.touch && touched)) boom = true;
            else if (n.util === 'sticky' || n.util === 'satchel' || n.util === 'mine') {
              n.stuck = true; n.vx = n.vy = n.vz = 0;
              if (n.util === 'sticky') { n.fuse = Math.min(n.fuse, 1.4); if (touched) { n.on = touched; n.ox = n.x - touched.x; n.oy = n.y - touched.y; n.oz = n.z - touched.z; } }
              if (n.owner === G.player) A.play('magin', 0.6);
            }
          }
          if (n.util === 'fire' && !boom) FX.puff(n.x, n.y + 0.18, n.z, 0, 0.5, 0, 0.25, 0.14, [1, 0.6, 0.15], 0.8, 0.4);
        }
        n.fuse -= dt;
        if (n.util === 'mine' && n.stuck) {
          n.armT -= dt;
          if (n.armT <= 0) for (const e of G.chars) if (e.alive && TR.foe(n.owner, e) && Math.hypot(e.x - n.x, e.y + 0.6 - n.y, e.z - n.z) < 2.3) { boom = true; break; }
        }
        if (boom || n.fuse <= 0) this.pop(n, i);
      }
      for (let i = this.blasts.length - 1; i >= 0; i--) { this.blasts[i].life -= dt; if (this.blasts[i].life <= 0) this.blasts.splice(i, 1); }
      // ---- things that stay for a while: fire, smoke, black holes ----
      for (let i = this.zones.length - 1; i >= 0; i--) {
        const z = this.zones[i];
        z.life -= dt; z.t += dt;
        if (z.type === 'fire') {
          for (let k = 0; k < 2; k++) {
            const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * z.r;
            FX.puff(z.x + Math.cos(a) * r, z.y + 0.15, z.z + Math.sin(a) * r, 0, 1.5 + Math.random() * 1.5, 0, 0.4 + Math.random() * 0.3, 0.34, [1, 0.3 + Math.random() * 0.5, 0.06], 0.7, -0.6);
          }
          if (Math.random() < dt * 5) FX.puff(z.x + (Math.random() - 0.5) * z.r, z.y + 1.7, z.z + (Math.random() - 0.5) * z.r, 0, 1.3, 0, 1.0, 0.18, [0.34, 0.33, 0.34], 0, 1);
          z.tick -= dt;
          if (z.tick <= 0) {
            z.tick += 0.25;
            for (const e of G.chars) if (e.alive && TR.foe(z.owner, e) && Math.hypot(e.x - z.x, e.z - z.z) < z.r + 0.3 && Math.abs(e.y - z.y) < 2 && World.clear(z.x, z.y + 0.8, z.z, e.x, e.y + 1, e.z)) Combat.damage(e, z.dps * 0.25, z.owner, false, z.wid);
            TR.Phys.burn(z.x, z.y, z.z, z.r, z.dps * 0.25, z.owner);
          }
        } else if (z.type === 'vortex') {
          for (const e of G.chars) {
            if (!e.alive || !TR.foe(z.owner, e)) continue;
            const dx = z.x - e.x, dz = z.z - e.z, l = Math.hypot(dx, dz);
            if (l > z.r || l < 0.4 || !World.clear(z.x, z.y, z.z, e.x, e.y + 1, e.z)) continue;
            e.vx += dx / l * 60 * dt; e.vz += dz / l * 60 * dt;
          }
          TR.Phys.pull(z.x, z.y, z.z, z.r, 40 * dt);
          for (let k = 0; k < 2; k++) {
            const a = Math.random() * 6.283, r = z.r * (0.5 + Math.random() * 0.5), px = Math.cos(a) * r, pz = Math.sin(a) * r, py = (Math.random() - 0.5) * 2;
            FX.puff(z.x + px, z.y + py, z.z + pz, -px / 0.4, -py / 0.4, -pz / 0.4, 0.4, 0.16, VOID_COL, 0.8, -0.5);
          }
          if (z.life <= 0) this.blast({ x: z.x, y: z.y - 0.6, z: z.z, owner: z.owner, dmg: z.dmg, radius: 5, wid: z.wid }, { col: VOID_COL });
        }
        if (z.life <= 0) this.zones.splice(i, 1);
      }
    },
    // Time for it to go off. Online, something thrown on another computer waits here until that computer says it went off.
    pop(n, i) {
      if (n.remote) { n.held = 0.001; n.vx = n.vy = n.vz = 0; return; }
      this.list.splice(i, 1);
      if (TR.Net.live) TR.Net.boom(n);
      this.explode(n);
    },
    // A pool of fire on the ground that burns rivals who stand in it.
    fire(n, r, secs, dps) {
      this.zones.push({ type: 'fire', x: n.x, y: Math.max(0, n.y - 0.15), z: n.z, r, life: secs, t: 0, tick: 0, owner: n.owner, dps, wid: n.wid || 'molotov' });
    },
    explode(n) {
      const G = TR.G, u = n.kind ? 'frag' : n.util || 'frag', ear = G.player, o = n.owner;
      const vol = TR.clamp(1.1 - Math.hypot(n.x - ear.x, n.z - ear.z) / 50, 0, 1);
      if (o.satchel === n) {
        o.satchel = null;
        const wp = o.weapons.find((x) => x.id === 'satchel');
        if (wp && wp.ammo <= 0) { wp.reloadMax = wp.def.reload; wp.reloadT = wp.reloadMax; } // now it can recharge
      }
      if (u === 'fire') {
        A.play('glass', vol); FX.burst(n.x, n.y + 0.2, n.z, [0.4, 0.75, 0.4], 10, 5, 0.08); FX.burst(n.x, n.y + 0.2, n.z, [1, 0.6, 0.15], 14, 6, 0.16);
        this.fire(n, n.radius, n.burn, n.dmg);
        return;
      }
      if (u === 'smoke') {
        const cubes = [];
        for (let k = 0; k < 46; k++) {
          const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * n.radius * 0.8;
          cubes.push([Math.cos(a) * r, 0.5 + Math.random() * 3.2 * (1 - r / n.radius * 0.5), Math.sin(a) * r, 0.9 + Math.random() * 1.1, Math.random() * 6]);
        }
        this.zones.push({ type: 'smoke', x: n.x, y: Math.max(0, n.y - 0.1), z: n.z, r: n.radius, life: 8, t: 0, cubes });
        A.play('fizz', vol);
        return;
      }
      if (u === 'flash') {
        this.blasts.push({ x: n.x, y: n.y, z: n.z, life: 0.35, r: 4, col: [1, 1, 1] });
        FX.burst(n.x, n.y + 0.2, n.z, [1, 1, 0.9], 20, 8, 0.12);
        A.play('flash', vol);
        for (const c of G.chars) {
          if (!c.alive) continue;
          const dist = Math.hypot(c.x - n.x, c.y + 1.5 - n.y, c.z - n.z);
          if (dist > n.radius || !World.clear(n.x, n.y + 0.3, n.z, c.x, c.y + 1.5, c.z)) continue;
          if (c === G.player) {
            // it only blinds you if you are looking at it
            const cp = Math.cos(c.pitch), dot = dist < 0.6 ? 1 : ((n.x - c.x) * -Math.sin(c.yaw) * cp + (n.y - c.y - 1.6) * Math.sin(c.pitch) + (n.z - c.z) * -Math.cos(c.yaw) * cp) / dist;
            if (dot > 0.25) G.flashT = Math.max(G.flashT, 1.6 - dist / n.radius * 0.8);
          } else if (TR.foe(o, c)) c.blindT = 3;
        }
        return;
      }
      if (u === 'vortex') {
        this.zones.push({ type: 'vortex', x: n.x, y: n.y + 1, z: n.z, r: n.radius, life: 2.2, t: 0, owner: o, dmg: n.dmg, wid: n.wid });
        A.play('tp', vol);
        return;
      }
      if (u === 'freeze') { this.blast(n, { col: ICE_COL, snd: 'freeze', slow: 4, toss: false }); return; }
      this.blast(n, { col: n.kind ? n.col : null });
      if (u === 'cluster') {
        for (let k = 0; k < 6; k++) {
          const a = k * 1.047 + Math.random() * 0.5, sp = 4 + Math.random() * 3;
          const kid = { util: 'frag', wid: n.wid, owner: o, dmg: 55, radius: 3.6, fuse: 0.7 + Math.random() * 0.5, col: [0.95, 0.8, 0.25], small: true, x: n.x, y: n.y + 0.4, z: n.z, vx: Math.cos(a) * sp, vy: 6 + Math.random() * 3, vz: Math.sin(a) * sp };
          if (!TR.Net.live || TR.Net.nade(kid)) this.list.push(kid);
        }
      }
      if (n.burn) this.fire(n, 2.4, n.burn, 25); // a flare leaves a small fire behind
    },
    // The blast itself: hurts rivals, throws the owner (that is how you grenade jump) and leaves a scorch mark.
    blast(n, o) {
      o = o || {};
      const G = TR.G, R = n.radius || this.RADIUS, ear = G.player, col = o.col || [1, 0.75, 0.25], big = R >= 3;
      this.blasts.push({ x: n.x, y: n.y, z: n.z, life: 0.35, r: R, col: o.col, big });
      FX.light(n.x, n.y + 0.7, n.z, R * 2.4 + 5, o.col ? [col[0] * 1.6, col[1] * 1.6, col[2] * 1.6] : [2.2, 1.5, 0.7], big ? 0.5 : 0.3);
      if (big && ear.alive) G.shake = Math.max(G.shake || 0, TR.clamp(1.25 - Math.hypot(n.x - ear.x, n.y - ear.y - 1, n.z - ear.z) / (R * 3.2), 0, 1));
      FX.burst(n.x, n.y + 0.2, n.z, col, big ? 30 : 8, 9, 0.22); if (big) FX.burst(n.x, n.y + 0.2, n.z, [0.4, 0.4, 0.42], 14, 5, 0.3);
      A.play(o.snd || 'boom', TR.clamp(1.1 - Math.hypot(n.x - ear.x, n.z - ear.z) / 50, 0, 1) * (big ? 1 : 0.4));
      if (World.deep && n.y < 2.5 && World.floor(n.x, n.z) < 0) FX.burst(n.x, 0.3, n.z, [0.92, 0.97, 1], big ? 30 : 10, 12, 0.3);   // (a column of white water)
      else if (n.y < 0.7 && big) FX.mark(n.x, 0.014, n.z, R * 0.5, 0.02, R * 0.5, o.slow ? [0.75, 0.9, 1] : [0.13, 0.12, 0.12], 22);
      if (o.toss !== false) TR.Phys.blast(n.x, n.y, n.z, R, n.dmg, n.owner);
      if (!o.slow) TR.Veh.blast(n, R);
      if (World.panes.length) World.burst(n.x, n.y + 0.3, n.z, R * 0.85, n.owner);   // windows near a blast break
      for (const c of G.chars) {
        if (!c.alive || c.veh) continue;
        const dx = c.x - n.x, dy = c.y + 0.9 - n.y, dz = c.z - n.z, dist = Math.hypot(dx, dy, dz);
        if (dist >= R || !World.clear(n.x, n.y + 0.25, n.z, c.x, c.y + 1.0, c.z)) continue;
        const f = 1 - dist / R;
        if (c === n.owner) {
          if (o.toss === false) continue;
          // your own blast barely hurts, but it throws you: stand on it to grenade jump
          const imp = 5 + 14 * f, l = dist || 1;
          c.vx += dx / l * imp; c.vz += dz / l * imp; c.vy = Math.max(c.vy, 0) + Math.min(13, Math.max(0.6, dy / l) * imp);
          c.onGround = false; c.blastT = 1; c.airJumped = false;
          if (G.phase === 'live') c.hp = Math.max(1, c.hp - 22 * f);
        } else if (TR.foe(n.owner, c)) {
          const amt = Math.min(n.dmg, 20) + Math.max(0, n.dmg - 20) * f;
          if (o.slow) c.slowT = o.slow;
          else if (big) { const l = Math.hypot(dx, dz) || 1, imp = 3 + 8 * f; Combat.knock(c, dx / l * imp, 2.5 + 4 * f, dz / l * imp, 0.6); }   // the blast throws them
          if (c.reflectT > 0 && n.kind) Combat.reflect(c, n.owner, amt, c.x, c.y + 1.2, c.z); else Combat.damage(c, amt, n.owner, false, n.wid || 'grenade');
        }
      }
    },
    draw(player) {
      const R = TR.R, G = TR.G;
      for (const n of this.list) {
        if (n.kind) {
          const rocket = n.kind === 'rocket', yaw = Math.atan2(-n.vx, -n.vz), pitch = Math.atan2(n.vy, Math.hypot(n.vx, n.vz));
          if (n.kind === 'bomb' || n.msl) {
            // a bomb is fat and dark with a yellow nose; a missile is thin and white with a red nose
            const b = n.kind === 'bomb', cp = Math.cos(pitch), fx = -Math.sin(yaw) * cp, fy = Math.sin(pitch), fz = -Math.cos(yaw) * cp, w = (b ? 0.46 : 0.2) * (n.big || 1), len = (b ? 1.1 : 1.0) * (n.big || 1);
            M.trs(m0, n.x, n.y, n.z, pitch, yaw, w, w, len); if (b) R.box(m0, 0.2, 0.23, 0.2, 0, 2); else R.box(m0, 0.92, 0.92, 0.9, 0, 2);
            M.trs(m0, n.x + fx * len * 0.55, n.y + fy * len * 0.55, n.z + fz * len * 0.55, pitch, yaw, w * 0.72, w * 0.72, len * 0.22); if (b) R.box(m0, 0.95, 0.75, 0.15, 0); else R.box(m0, 0.9, 0.2, 0.16, 0);
            M.trs(m0, n.x - fx * len * 0.45, n.y - fy * len * 0.45, n.z - fz * len * 0.45, pitch, yaw, w * 1.9, 0.05, len * 0.26); R.box(m0, 0.5, 0.52, 0.55, 0);
            M.trs(m0, n.x - fx * len * 0.45, n.y - fy * len * 0.45, n.z - fz * len * 0.45, pitch, yaw, 0.05, w * 1.9, len * 0.26); R.box(m0, 0.5, 0.52, 0.55, 0);
            if (!b) { M.trs(m0, n.x - fx * 0.6, n.y - fy * 0.6, n.z - fz * 0.6, 0, 0, 0.36, 0.36, 0.36); R.glow(m0, 1, 0.6, 0.2, 0.6); }
            continue;
          }
          if (n.col) { M.trs(m0, n.x, n.y, n.z, pitch, yaw, 0.16, 0.16, 0.3); R.glow(m0, n.col[0], n.col[1], n.col[2], 0.95); M.trs(m0, n.x, n.y, n.z, 0, 0, 0.4, 0.4, 0.4); R.glow(m0, n.col[0], n.col[1], n.col[2], 0.4); continue; }
          M.trs(m0, n.x, n.y, n.z, pitch, yaw, rocket ? 0.16 : 0.2, rocket ? 0.16 : 0.2, rocket ? 0.6 : 0.24);
          if (n.burn) R.box(m0, 0.95, 0.4, 0.12, 0.6); else R.box(m0, 0.22, 0.42, 0.2, 0);
          M.trs(m0, n.x, n.y, n.z, 0, 0, 0.34, 0.34, 0.34); R.glow(m0, 1, 0.6, 0.2, 0.55);
          continue;
        }
        const c = n.col || [0.22, 0.42, 0.2], u = n.util, spin = n.stuck ? 0 : n.fuse, blink = Math.sin(G.time * 30) > 0;
        if (u === 'mine') {
          M.trs(m0, n.x, n.y + 0.02, n.z, 0, 0, 0.5, 0.12, 0.5); R.box(m0, c[0], c[1], c[2], 0);
          M.trs(m0, n.x, n.y + 0.1, n.z, 0, 0, 0.28, 0.06, 0.28); R.box(m0, 0.16, 0.17, 0.2, 0);
          if (n.stuck && n.armT <= 0 && Math.sin(G.time * 8) > 0) { M.trs(m0, n.x, n.y + 0.16, n.z, 0, 0, 0.12, 0.08, 0.12); R.glow(m0, 1, 0.2, 0.15, 0.9); }
          continue;
        }
        if (u === 'satchel') {
          M.trs(m0, n.x, n.y + 0.05, n.z, spin * 5, spin * 4, 0.42, 0.3, 0.3); R.box(m0, c[0], c[1], c[2], 0);
          M.trs(m0, n.x, n.y + 0.05, n.z, spin * 5, spin * 4, 0.44, 0.08, 0.32); R.box(m0, 0.07, 0.07, 0.085, 0);
          if (Math.sin(G.time * 10) > 0) { M.trs(m0, n.x, n.y + 0.24, n.z, 0, 0, 0.1, 0.1, 0.1); R.glow(m0, 1, 0.2, 0.15, 0.9); }
          continue;
        }
        if (u === 'fire') {
          M.trs(m0, n.x, n.y, n.z, spin * 9, spin * 7, 0.16, 0.32, 0.16); R.box(m0, c[0], c[1], c[2], 0.1);
          M.trs(m0, n.x, n.y + 0.1, n.z, 0, G.time * 9, 0.22, 0.22, 0.22); R.glow(m0, 1, 0.6, 0.15, 0.85);
          continue;
        }
        const long = n.wid === 'dynamite' || u === 'flash' || u === 'smoke', sz = n.small ? 0.13 : 0.2;
        M.trs(m0, n.x, n.y, n.z, spin * 9, spin * 7, long ? 0.15 : sz, long ? 0.4 : sz * 1.2, long ? 0.15 : sz); R.box(m0, c[0], c[1], c[2], u === 'freeze' || u === 'vortex' ? 0.4 : 0);
        const s = (n.small ? 0.2 : 0.3) + (blink ? 0.12 : 0);
        M.trs(m0, n.x, n.y, n.z, 0, 0, s, s, s);
        if (u === 'freeze') R.glow(m0, 0.5, 0.9, 1, 0.5); else if (u === 'vortex') R.glow(m0, 0.7, 0.4, 1, 0.5); else if (u === 'flash' || u === 'smoke') R.glow(m0, 1, 1, 1, 0.25); else R.glow(m0, 1, 0.3, 0.2, 0.5);
      }
      for (const b of this.blasts) {
        const k = 1 - b.life / 0.35, s = 1 + k * b.r * 1.3;
        M.trs(m0, b.x, b.y + 0.3, b.z, k * 2, k * 3, s, s, s); const bc = b.col || [1, 0.7, 0.25]; R.glow(m0, bc[0], bc[1], bc[2], 0.55 * (1 - k));
        // a white-hot heart, a second ball turning the other way and a ring racing out along the ground
        M.trs(m0, b.x, b.y + 0.3, b.z, -k * 3, -k * 2, s * 0.55, s * 0.55, s * 0.55); R.glow(m0, 1, 0.97, 0.85, 0.7 * (1 - k) * (1 - k));
        if (b.big) {
          M.trs(m0, b.x, b.y + 0.3, b.z, 0.8 - k, 1.1 + k * 2, s * 0.8, s * 0.8, s * 0.8); R.glow(m0, bc[0], bc[1] * 0.8, bc[2] * 0.6, 0.3 * (1 - k));
          const rs = 1 + k * b.r * 2.6; M.trs(m0, b.x, Math.max(0.08, b.y - 0.1), b.z, 0, k, rs, 0.06, rs); R.glow(m0, bc[0], bc[1], bc[2], 0.28 * (1 - k));
        }
      }
      for (const z of this.zones) {
        if (z.type === 'fire') {
          const a = 0.3 * Math.min(1, z.life) * (0.85 + 0.15 * Math.sin(z.t * 17)), w = z.r * 1.5;
          const g = Math.min(1, z.life) * Math.min(1, z.t * 4);
          M.trs(m0, z.x, z.y + 0.03, z.z, 0, 0, w * g, 0.05, w * g); R.box(m0, 0.16, 0.1, 0.08, 0);          // scorched ground
          M.trs(m0, z.x, z.y + 0.04, z.z, 0, 0.785, w * g * 0.8, 0.06, w * g * 0.8); R.box(m0, 0.95, 0.4 + a * 0.3, 0.06, 1);  // glowing embers
        } else if (z.type === 'smoke') {
          const k = Math.min(1, z.t * 2) * Math.min(1, z.life);
          for (const q of z.cubes) {
            const s = q[3] * k;
            M.trs(m0, z.x + q[0], z.y + q[1] + Math.sin(z.t * 0.7 + q[4]) * 0.18, z.z + q[2], z.t * 0.1 + q[4], z.t * 0.16 + q[4], s, s, s);
            const sh = 0.68 + (q[4] % 1) * 0.16; R.box(m0, sh, sh + 0.02, sh + 0.04, 0.3);
          }
        } else if (z.type === 'vortex') {
          const s = 0.7 + 0.5 * Math.min(1, z.t) + 0.08 * Math.sin(z.t * 20);
          M.trs(m0, z.x, z.y, z.z, z.t * 4, z.t * 5, s, s, s); R.box(m0, 0.04, 0.02, 0.08, 0);
          for (let k = 0; k < 3; k++) { M.trs(m0, z.x, z.y, z.z, k * 1.05 + z.t, z.t * 3 + k * 2.1, s * 2.4, 0.06, s * 2.4); R.glow(m0, 0.7, 0.4, 1, 0.3); }
        }
      }
      // dotted arc while you wind up a throw
      if (player && player.alive && player.charge > 0) {
        const n = Combat.launch(player, player.charge);
        for (let i = 0; i < 60; i++) {
          const hit = flyStep(n, 0.03);
          if (i % 2 === 0 || hit) { const s = hit ? 0.32 : 0.11; M.trs(m0, n.x, n.y, n.z, 0, 0, s, s, s); R.glow(m0, 1, hit ? 0.8 : 1, hit ? 0.3 : 1, hit ? 0.6 : 0.85); }
          if (hit) break;
        }
      }
    }
  };

  // ---------- physics: loose things you can push, shoot and blast around ----------
  // Barrels, crates, balls and cones sit on every map. They have weight: walking into one pushes it, a bullet
  // shoves it, a swing or a blast sends it flying, and it bounces off walls and the floor. Red barrels explode.
  // Knocked out players fall apart into blocks that tumble the same way.
  const KINDS = {
    barrel: { r: 0.33, h: 0.95, mass: 2.2, fr: 3.2, bounce: 0.3, gain: 0.95 },
    boom: { r: 0.33, h: 0.95, mass: 2.2, fr: 3.2, bounce: 0.3, gain: 0.95, hp: 30 },
    crate: { r: 0.4, h: 0.8, mass: 3, fr: 5, bounce: 0.2, gain: 0.8 },
    ball: { r: 0.4, h: 0.8, mass: 0.45, fr: 0.5, bounce: 0.72, gain: 1.45 },
    cone: { r: 0.22, h: 0.62, mass: 0.6, fr: 3.5, bounce: 0.35, gain: 1.2 },
    // (these three only stand on the hide and seek maps)
    plant: { r: 0.28, h: 1.0, mass: 1.6, fr: 4, bounce: 0.2, gain: 0.9 },
    chair: { r: 0.3, h: 0.9, mass: 1.2, fr: 2.5, bounce: 0.25, gain: 1 },
    bush: { r: 0.42, h: 0.9, mass: 2.5, fr: 5, bounce: 0.1, gain: 0.7 }
  };
  const ST = [0.36, 0.44, 0.56], STD = [0.2, 0.25, 0.33], WD1 = [0.66, 0.47, 0.25], WD2 = [0.42, 0.29, 0.15], CN = [1, 0.5, 0.1], WH = [0.95, 0.95, 0.95], Q = 0.785;
  const POT = [0.72, 0.4, 0.26], POT2 = [0.6, 0.32, 0.2], LF = [0.2, 0.5, 0.22], LF2 = [0.3, 0.62, 0.26], SEAT = [0.2, 0.32, 0.6];
  // [x, y, z, width, height, length, colour, glow, turn] around the middle of the thing
  const SHAPES = {
    barrel: [[0, 0, 0, 0.56, 0.95, 0.56, ST], [0, 0, 0, 0.56, 0.95, 0.56, ST, 0, Q], [0, 0.3, 0, 0.6, 0.07, 0.6, STD], [0, 0.3, 0, 0.6, 0.07, 0.6, STD, 0, Q], [0, -0.3, 0, 0.6, 0.07, 0.6, STD], [0, -0.3, 0, 0.6, 0.07, 0.6, STD, 0, Q], [0, 0.48, 0, 0.4, 0.02, 0.4, STD]],
    boom: [[0, 0, 0, 0.56, 0.95, 0.56, RD], [0, 0, 0, 0.56, 0.95, 0.56, RD, 0, Q], [0, 0, 0, 0.59, 0.24, 0.59, AC, 0.15], [0, 0, 0, 0.59, 0.24, 0.59, AC, 0.15, Q], [0, 0.44, 0, 0.6, 0.06, 0.6, BK], [0, -0.44, 0, 0.6, 0.06, 0.6, BK], [0, 0.5, 0, 0.14, 0.06, 0.14, [1, 0.45, 0.1], 1]],
    crate: [[0, 0, 0, 0.76, 0.76, 0.76, WD1], [0, 0.36, 0, 0.8, 0.08, 0.8, WD2], [0, -0.36, 0, 0.8, 0.08, 0.8, WD2], [0.36, 0, 0.36, 0.09, 0.8, 0.09, WD2], [-0.36, 0, 0.36, 0.09, 0.8, 0.09, WD2], [0.36, 0, -0.36, 0.09, 0.8, 0.09, WD2], [-0.36, 0, -0.36, 0.09, 0.8, 0.09, WD2]],
    ball: [[0, 0, 0, 0.8, 0.44, 0.44, RD], [0, 0, 0, 0.44, 0.8, 0.44, WH], [0, 0, 0, 0.44, 0.44, 0.8, BL], [0, 0, 0, 0.6, 0.6, 0.6, AC], [0, 0, 0, 0.6, 0.6, 0.6, AC, 0, Q], [0, 0, 0, 0.74, 0.3, 0.3, RD, 0, Q], [0, 0, 0, 0.3, 0.3, 0.74, BL, 0, Q]],
    cone: [[0, -0.28, 0, 0.44, 0.06, 0.44, BK], [0, -0.15, 0, 0.3, 0.2, 0.3, CN], [0, 0.03, 0, 0.22, 0.16, 0.22, WH], [0, 0.18, 0, 0.15, 0.16, 0.15, CN], [0, 0.28, 0, 0.09, 0.06, 0.09, CN]],
    plant: [[0, -0.36, 0, 0.38, 0.28, 0.38, POT], [0, -0.21, 0, 0.44, 0.06, 0.44, POT2], [0, -0.02, 0, 0.07, 0.36, 0.07, WD2], [0, 0.2, 0, 0.52, 0.34, 0.52, LF], [0, 0.2, 0, 0.52, 0.34, 0.52, LF, 0, Q], [0, 0.4, 0, 0.3, 0.2, 0.3, LF2]],
    chair: [[0, -0.42, 0, 0.5, 0.06, 0.5, BK], [0, -0.42, 0, 0.5, 0.06, 0.5, BK, 0, Q], [0, -0.24, 0, 0.08, 0.32, 0.08, STD], [0, -0.05, 0, 0.5, 0.1, 0.5, SEAT], [0, 0.22, -0.22, 0.48, 0.44, 0.08, SEAT], [0, 0.02, -0.22, 0.08, 0.1, 0.06, STD]],
    bush: [[0, -0.1, 0, 0.8, 0.7, 0.8, LF], [0, -0.1, 0, 0.8, 0.7, 0.8, LF, 0, Q], [0, 0.26, 0, 0.56, 0.38, 0.56, LF2], [0.2, 0.05, 0.22, 0.3, 0.3, 0.3, LF2], [-0.24, -0.05, -0.18, 0.28, 0.28, 0.28, LF2]]
  };
  const pb = M.create(), pc = M.create(), pm = M.create();
  const Phys = TR.Phys = {
    props: [], bits: [], hitT: 0, thudT: 0,
    clear() { this.props.length = 0; this.bits.length = 0; },
    // one crate, barrel or cone standing at a spot (a hider in hide and seek looks like this)
    drawKind(kind, x, y, z, ry, glow) {
      const R = TR.R, k = KINDS[kind];
      M.trs(pb, x, y + k.h / 2, z, 0, ry, 1, 1, 1);
      for (const a of SHAPES[kind]) { M.trs(pc, a[0], a[1], a[2], 0, a[8] || 0, a[3], a[4], a[5]); M.mul(pm, pb, pc); R.box(pm, a[6][0], a[6][1], a[6][2], Math.max(a[7] || 0, glow || 0)); }
    },
    add(kind, x, z) {
      const k = KINDS[kind];
      const p = { kind, k, x, y: 0, z, ox: x, oz: z, vx: 0, vy: 0, vz: 0, radius: k.r, height: k.h, onGround: true, hitWall: false, rx: 0, ry: Math.random() * 6.283, rv: 0, sv: 0, hp: k.hp || 0, fuse: 0, dead: false, deadT: 0, by: null };
      this.props.push(p);
      return p;
    },
    // Puts this map's loose things back where they belong: the same spots every round, the same for both teams.
    scatter() {
      const W = World.def, hx = World.hx, hz = World.hz, room = !W.bases, list = [];
      this.props.length = 0; this.bits.length = 0;
      let s = 7;
      for (let i = 0; i < W.id.length; i++) s = (s * 31 + W.id.charCodeAt(i)) >>> 0;
      const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
      const far = (x, z, px, pz, d) => Math.hypot(x - px, z - pz) > d;
      const ok = (x, z) => {
        if (TR.Nav.blockedAt(x, z) || World.overlap(x, 0.05, z, 0.6, 1.3)) return false;
        if (!room && Math.hypot(x, z) < 1.2) return false;
        for (const t of W.spawns) for (const q of t) if (!far(x, z, q.x, q.z, 4)) return false;
        for (const q of World.pads) if (!far(x, z, q.x, q.z, 2.2)) return false;
        for (const q of W.gates || []) if (!far(x, z, q.x, q.z, 2.6)) return false;
        for (const q of W.dummies || []) if (Math.abs(x - q.x) < 1.6 && Math.abs(z - q.z) < (q.span || 0) + 1.6) return false;
        for (const q of list) if (!far(x, z, q[1], q[2], 1.7) || (!room && !far(x, z, -q[1], -q[2], 1.7))) return false;
        return true;
      };
      if (W.decoys) {
        // a hide and seek map: lots of harmless things all over it, so a hider is one among many
        for (let n = 0; n < W.decoys; n++) for (let tries = 0; tries < 60; tries++) {
          const x = (rnd() * 2 - 1) * (hx - 1.5), z = (rnd() * 2 - 1) * (hz - 1.5);
          if (ok(x, z)) { list.push([W.kinds[n % W.kinds.length], x, z]); break; }
        }
        for (const q of list) this.add(q[0], q[1], q[2]);
        return;
      }
      const kinds = W.id === 'hub' ? ['ball', 'ball', 'boom', 'barrel', 'crate', 'cone', 'cone', 'ball', 'crate'] : room ? ['boom', 'boom', 'barrel', 'crate', 'ball', 'boom', 'cone', 'barrel'] : ['boom', 'crate', 'barrel', 'ball', 'boom', 'cone', 'crate', 'barrel'];
      for (const kind of kinds) {
        for (let tries = 0; tries < 60; tries++) {
          const x = (rnd() * 2 - 1) * (hx - 2.5), z = (rnd() * 2 - 1) * (hz - 2.5);
          if (ok(x, z)) { list.push([kind, x, z]); break; }
        }
      }
      for (const q of list) { this.add(q[0], q[1], q[2]); if (!room) this.add(q[0], -q[1], -q[2]); }
    },
    // The first loose thing a shot meets before it has gone maxT. How far that was is left in hitT.
    ray(ox, oy, oz, dx, dy, dz, maxT) {
      let best = null, bt = maxT;
      for (const p of this.props) {
        if (p.dead) continue;
        const t = TR.rayBox(ox, oy, oz, dx, dy, dz, p.x - p.radius, p.y, p.z - p.radius, p.x + p.radius, p.y + p.height, p.z + p.radius);
        if (t > 0 && t < bt) { bt = t; best = p; }
      }
      this.hitT = bt;
      return best;
    },
    at(x, y, z) {
      for (const p of this.props) if (!p.dead && Math.abs(x - p.x) < p.radius + 0.1 && Math.abs(z - p.z) < p.radius + 0.1 && y > p.y && y < p.y + p.height + 0.1) return p;
      return null;
    },
    // Shove one. (ix, iy, iz) is the push: heavy things move less. dmg only matters to the red barrels.
    hit(p, ix, iy, iz, dmg, by) {
      const m = p.k.mass, sp = Math.hypot(ix, iy, iz) / m;
      p.vx += ix / m; p.vy += iy / m; p.vz += iz / m;
      const v = Math.hypot(p.vx, p.vy, p.vz);
      if (v > 22) { const f = 22 / v; p.vx *= f; p.vy *= f; p.vz *= f; }
      if (p.vy > 0.5) p.onGround = false;
      if (sp > 2.5 && p.kind !== 'ball') { p.rv += (Math.random() - 0.5) * sp * 1.6; p.sv += (Math.random() - 0.5) * sp * 2; }
      if (p.k.hp && dmg > 0 && !p.fuse) { if (by) p.by = by; p.hp -= dmg; if (p.hp <= 0) p.fuse = 0.12 + Math.random() * 0.22; }
    },
    // A punch, a bat or a blade also hits the loose things in reach.
    swing(c, fx, fy, fz, d) {
      for (const p of this.props) {
        if (p.dead) continue;
        const dx = p.x - c.x, dy = p.y + p.height / 2 - (c.y + 1.3), dz = p.z - c.z, dist = Math.hypot(dx, dy, dz);
        if (dist > d.range + 0.3 || (dx * fx + dy * fy + dz * fz) / (dist || 1) < 0.5) continue;
        const pw = 4 + d.dmg * 0.12;
        this.hit(p, fx * pw, Math.max(0, fy) * pw + pw * 0.3, fz * pw, d.dmg, c);
        FX.burst(p.x, p.y + p.height / 2, p.z, [1, 0.9, 0.6], 4, 3, 0.07);
      }
    },
    blast(x, y, z, R, dmg, by) {
      const reach = R * 1.15;
      for (const p of this.props) {
        if (p.dead) continue;
        const dx = p.x - x, dy = p.y + p.height / 2 - y, dz = p.z - z, d = Math.hypot(dx, dy, dz);
        if (d > reach) continue;
        const f = 1 - d / reach, l = d || 1, imp = (5 + 15 * f) * (R >= 3 ? 1 : 0.4);
        this.hit(p, dx / l * imp, Math.max(0.35, dy / l) * imp + 3 * f, dz / l * imp, dmg * f, by);
      }
      for (const b of this.bits) {
        const dx = b.x - x, dy = b.y + 0.3 - y, dz = b.z - z, d = Math.hypot(dx, dy, dz);
        if (d > reach) continue;
        const f = 1 - d / reach, l = d || 1, imp = 4 + 10 * f;
        b.vx += dx / l * imp; b.vy += Math.max(0.4, dy / l) * imp; b.vz += dz / l * imp; b.rv = (Math.random() - 0.5) * 16; b.sv = (Math.random() - 0.5) * 12; b.rest = false; b.y += 0.12;
      }
    },
    burn(x, y, z, r, dmg, by) {
      for (const p of this.props) if (!p.dead && p.k.hp && Math.hypot(p.x - x, p.z - z) < r + 0.3 && Math.abs(p.y - y) < 2) this.hit(p, 0, 0, 0, dmg, by);
    },
    pull(x, y, z, r, pw) {
      for (const p of this.props) {
        if (p.dead) continue;
        const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz);
        if (l > r || l < 0.3) continue;
        p.vx += dx / l * pw; p.vz += dz / l * pw; p.vy += pw * 0.25; p.onGround = false;
      }
    },
    // A red barrel goes off: a real blast, credited to whoever set it off.
    boom(p) {
      p.dead = true; p.deadT = 10; p.fuse = 0;
      TR.Nades.blast({ x: p.x, y: p.y + 0.5, z: p.z, owner: p.by || (TR.Net.live ? TR.G.chars[0] : TR.G.player), dmg: 85, radius: 5.2, wid: 'barrel' });
      for (let i = 0; i < 7; i++) {
        const a = Math.random() * 6.283, sp = 3 + Math.random() * 5;
        this.bit(p.x, p.y + 0.5, p.z, Math.cos(a) * sp, 4 + Math.random() * 5, Math.sin(a) * sp, 0.3, 0.04, 0.22 + Math.random() * 0.14, i % 3 ? RD : BK, 0, null, 3.5);
      }
    },
    // One loose block: a piece of a knocked out player, a dropped weapon, a bit of barrel.
    bit(x, y, z, vx, vy, vz, sx, sy, sz, c, e, boxes, life) {
      if (this.bits.length >= 120) this.bits.shift();
      const up = sy <= sz || boxes;   // which side it comes to rest on: its thinnest
      this.bits.push({ x, y, z, vx, vy, vz, sx, sy, sz, r: c[0], g: c[1], b: c[2], e: e || 0, boxes: boxes || null, rx: 0, ry: 0, rv: (Math.random() - 0.5) * 14, sv: (Math.random() - 0.5) * 10,
        flat: up ? 0 : 1.5708, lift: Math.max(0, (boxes ? 0.12 : (up ? sy : sz) / 2) - 0.1), life: life || 7 + Math.random() * 2, rest: false });
      return this.bits[this.bits.length - 1];
    },
    // A knocked out player falls apart into blocks that tumble away from the hit, and drops the weapon.
    breakUp(c, att) {
      const tc = TR.colOf(c), cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), sh = (k) => [tc[0] * k, tc[1] * k, tc[2] * k];
      let kx = c.vx * 0.5, kz = c.vz * 0.5;
      if (att && att !== c) { const dx = c.x - att.x, dz = c.z - att.z, l = Math.hypot(dx, dz) || 1; kx += dx / l * 3.2; kz += dz / l * 3.2; }
      const P = (lx, ly, lz, w, h, d, col, boxes) => {
        const b = this.bit(c.x + cy * lx + sy * lz, c.y + ly, c.z - sy * lx + cy * lz, kx + (Math.random() - 0.5) * 3.4, 2.2 + Math.random() * 3.6 + Math.max(0, c.vy) * 0.4, kz + (Math.random() - 0.5) * 3.4, w, h, d, col, 0, boxes);
        b.ry = c.yaw;
      };
      P(-0.15, 0.4, 0, 0.24, 0.8, 0.26, sh(0.42)); P(0.15, 0.4, 0, 0.24, 0.8, 0.26, sh(0.42));
      P(0, 1.12, 0, 0.6, 0.66, 0.32, tc); P(0, 1.67, 0, 0.4, 0.4, 0.4, SK); P(0, 1.92, 0, 0.44, 0.1, 0.44, sh(0.7));
      P(-0.36, 1.1, 0, 0.16, 0.52, 0.16, sh(0.8)); P(0.36, 1.1, 0, 0.16, 0.52, 0.16, sh(0.8)); P(0, 1.16, 0.23, 0.42, 0.46, 0.16, sh(0.5));
      if (c.wep && !c.emote) P(0.2, 1.3, -0.5, 0.1, 0.2, 0.6, tc, TR.GUNS[c.wep.id].boxes);
    },
    update(dt) {
      const G = TR.G, ps = this.props, room = !World.def.bases, ear = G.player;
      this.thudT -= dt;
      for (const p of ps) {
        if (p.dead) {
          // in the lobby and the range a barrel that went off comes back after a while
          if (room && (p.deadT -= dt) <= 0) { p.dead = false; p.x = p.ox; p.z = p.oz; p.y = 0; p.vx = p.vy = p.vz = 0; p.rx = p.rv = p.sv = 0; p.hp = p.k.hp; p.by = null; FX.beam(p.x, p.z, [1, 0.6, 0.2], 0.4); }
          continue;
        }
        if (p.fuse > 0) {
          p.fuse -= dt;
          FX.puff(p.x, p.y + p.height, p.z, (Math.random() - 0.5) * 2, 2.5, (Math.random() - 0.5) * 2, 0.25, 0.14, [1, 0.7, 0.2], 0.9, 0.5);
          if (p.fuse <= 0) { this.boom(p); continue; }
        }
        // players and bots walk into it
        for (const c of G.chars) {
          if (!c.alive || c.y > p.y + p.height || c.y + 1.8 < p.y) continue;
          const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = p.radius + c.radius;
          if (d >= min) continue;
          const l = d || 1, nx = dx / l, nz = dz / l, toward = c.vx * nx + c.vz * nz;
          const want = Math.max(toward * p.k.gain, (min - d) * 6), cur = p.vx * nx + p.vz * nz;
          if (want > cur) {
            p.vx += nx * (want - cur); p.vz += nz * (want - cur);
            if (p.kind === 'ball' && toward > 3 && p.onGround) { p.vy = toward * 0.42; p.onGround = false; }   // a running kick lifts the ball
          }
        }
        const sp0 = p.vx * p.vx + p.vz * p.vz;
        if (p.onGround && sp0 < 0.0009 && Math.abs(p.vy) < 0.4) {
          // at rest: it settles upright or flat on its side
          p.vx = p.vz = 0; p.rv = p.sv = 0;
          if (p.kind !== 'ball') { const q = Math.PI / 2, to = Math.round(p.rx / q) * q; p.rx += (to - p.rx) * Math.min(1, 12 * dt); }
          continue;
        }
        const vx0 = p.vx, vy0 = p.vy, vz0 = p.vz, b = p.k.bounce;
        p.onGround = false;   // (a walker climbs low steps; a barrel does not)
        World.move(p, dt);
        let thud = 0;
        if (p.hitWall) {
          if (p.vx === 0 && vx0 !== 0) { p.vx = -vx0 * b; thud = Math.abs(vx0); }
          if (p.vz === 0 && vz0 !== 0) { p.vz = -vz0 * b; thud = Math.max(thud, Math.abs(vz0)); }
        }
        const lx = World.hx - p.radius, lz = World.hz - p.radius;
        if (Math.abs(p.x) > lx) { p.x = Math.sign(p.x) * lx; p.vx = -p.vx * b; }
        if (Math.abs(p.z) > lz) { p.z = Math.sign(p.z) * lz; p.vz = -p.vz * b; }
        if (p.onGround) {
          if (vy0 < -2.5) { p.vy = -vy0 * b; if (p.vy > 1.2) p.onGround = false; thud = Math.max(thud, -vy0); }
          const v = Math.hypot(p.vx, p.vz), f = v > 0 ? Math.max(0, v * (1 - p.k.fr * dt) - 0.7 * dt) / v : 0; p.vx *= f; p.vz *= f;   // it slows down and then really stops
        }
        if (thud > 3.5 && this.thudT <= 0) { this.thudT = 0.09; A.play(p.kind === 'ball' ? 'step' : 'land', TR.clamp(1 - Math.hypot(p.x - ear.x, p.z - ear.z) / 28, 0, 1) * Math.min(1, thud / 9)); }
        const sp = Math.hypot(p.vx, p.vz);
        if (p.kind === 'ball') { p.rx -= sp / p.radius * dt * 0.7; if (sp > 0.4) p.ry = Math.atan2(-p.vx, -p.vz); }
        else {
          if (p.onGround) {
            p.rv *= Math.max(0, 1 - 7 * dt); p.sv *= Math.max(0, 1 - 4 * dt);
            const q = Math.PI / 2, to = Math.round(p.rx / q) * q; p.rx += (to - p.rx) * Math.min(1, 9 * dt);
          }
          p.rx += p.rv * dt; p.ry += p.sv * dt;
        }
      }
      // loose things bump each other
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j];
        if (a.dead || b.dead || a.y > b.y + b.height || b.y > a.y + a.height) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = a.radius + b.radius;
        if (d >= min || d < 1e-4) continue;
        const nx = dx / d, nz = dz / d, ma = a.k.mass, mb = b.k.mass, rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        const j2 = Math.max(rel, 0) * 1.4 + (min - d) * 5;
        a.vx -= nx * j2 * mb / (ma + mb); a.vz -= nz * j2 * mb / (ma + mb); b.vx += nx * j2 * ma / (ma + mb); b.vz += nz * j2 * ma / (ma + mb);
      }
      for (let i = this.bits.length - 1; i >= 0; i--) {
        const b = this.bits[i];
        b.life -= dt;
        if (b.life <= 0) { this.bits.splice(i, 1); continue; }
        if (b.rest) continue;
        const hit = flyStep(b, dt);
        b.rx += b.rv * dt; b.ry += b.sv * dt;
        if (hit) {
          b.rv *= 0.55; b.sv *= 0.55;
          if (Math.abs(b.vy) < 1.3 && Math.hypot(b.vx, b.vz) < 1) b.slow = (b.slow || 0) + 1;
        }
        if (b.slow > 2) {
          // nearly still: lie down flat and stay there
          const to = b.flat + Math.round((b.rx - b.flat) / Math.PI) * Math.PI;
          b.vx = b.vz = 0; b.rv = b.sv = 0; b.rx += (to - b.rx) * Math.min(1, 14 * dt);
          if (Math.abs(to - b.rx) < 0.02 && b.y < 0.35 + (World.overlap(b.x, b.y - 0.15, b.z, 0.1, 0.2) ? 9 : 0)) { b.rx = to; b.rest = true; }
        }
      }
    },
    draw() {
      const R = TR.R;
      for (const p of this.props) {
        if (p.dead) continue;
        const k = p.k, tip = Math.abs(Math.sin(p.rx));
        M.trs(pb, p.x, p.y + (p.kind === 'ball' ? k.r : k.h / 2 * (1 - tip) + k.r * tip), p.z, p.rx, p.ry, 1, 1, 1);
        const hot = p.fuse > 0 ? 0.8 : 0;
        for (const a of SHAPES[p.kind]) {
          M.trs(pc, a[0], a[1], a[2], 0, a[8] || 0, a[3], a[4], a[5]); M.mul(pm, pb, pc);
          R.box(pm, a[6][0], a[6][1], a[6][2], Math.max(a[7] || 0, hot));
        }
      }
      for (const b of this.bits) {
        const s = Math.min(1, b.life / 0.5);
        if (b.boxes) {
          M.trs(pb, b.x, b.y + b.lift, b.z, b.rx, b.ry, s, s, s);
          for (const a of b.boxes) { M.trs(pc, a[0] * 1.1, a[1] * 1.1, a[2] * 1.1 + 0.3, 0, 0, a[3] * 1.1, a[4] * 1.1, a[5] * 1.1); M.mul(pm, pb, pc); R.box(pm, a[6][0], a[6][1], a[6][2], a[7] || 0); }
        } else { M.trs(pm, b.x, b.y + b.lift, b.z, b.rx, b.ry, b.sx * s, b.sy * s, b.sz * s); R.box(pm, b.r, b.g, b.b, b.e); }
      }
    }
  };

  // ---------- human player ----------
  const WALL_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  TR.Player = {
    update(c, dt) {
      const S = TR.save.data, G = TR.G, d = c.wep.def;
      const sens = 0.0023 * S.sens * (G.cam.fov / TR.BASE_FOV);
      G.emoteKey(c, dt);   // B: tap for your emote, hold for the emote wheel (the mouse then picks from the wheel)
      if (!(G.ew && G.ew.open)) { c.yaw -= I.mdx * sens; c.pitch = TR.clamp(c.pitch - I.mdy * sens, -1.5, 1.5); }
      if (G.phase !== 'live' && G.phase !== 'hub' && G.phase !== 'range') { c.vx = 0; c.vz = 0; c.ads = false; return; }
      // Emote: B plays it. You stand still while it runs; moving, jumping or clicking stops it.
      if (c.emote) {
        c.emote.t += dt;
        const stop = I.keys.KeyW || I.keys.KeyA || I.keys.KeyS || I.keys.KeyD || I.keys.Space || I.L || I.just.KeyC || I.ax || I.az;
        if (stop || c.emote.t >= TR.EMOTES[c.emote.id].dur) c.emote = null;
        else { c.vx *= 0.7; c.vz *= 0.7; c.ads = false; c.eAim = false; c.charge = 0; return; }
      }
      // keys, plus the move stick on a touch screen (the stick can also walk slowly)
      let mx = (I.keys.KeyD || I.keys.ArrowRight ? 1 : 0) - (I.keys.KeyA || I.keys.ArrowLeft ? 1 : 0) + I.ax;
      if (c.leanOn) mx = 0;   // peeking: A and D lean, they do not walk
      let mz = (I.keys.KeyW || I.keys.ArrowUp ? 1 : 0) - (I.keys.KeyS || I.keys.ArrowDown ? 1 : 0) + I.az;
      const len = Math.hypot(mx, mz);
      if (len > 1) { mx /= len; mz /= len; }
      // Aim with E: a quick tap switches aiming on or off, holding E aims until you let go. Right-click also aims.
      // With the katana E raises the blade: for 5 seconds every gun shot aimed at you flies back at the shooter.
      if (c.reflectT > 0) { c.reflectT -= dt; if (!d.reflect || c.reflectT <= 0) { c.reflectT = 0; c.reflectAt = G.time + TR.REFLECT_RELOAD; A.play('empty'); } }
      if (d.reflect) { if (I.just.KeyE && c.swapT <= 0 && !(c.reflectT > 0) && G.time >= (c.reflectAt || 0)) { c.reflectT = TR.REFLECT_TIME; A.play('spawn', 0.7); } c.eAim = false; }
      // With the balisong E is the backstab stab, not aim. It takes 1 second to be ready again.
      else if (d.backstab) { if (I.just.KeyE && c.swapT <= 0 && G.time >= (c.stabAt || 0) && Combat.melee(c, true)) c.stabAt = G.time + TR.STAB_RELOAD; c.eAim = false; }
      else if (I.just.KeyE) { c.eWas = c.eAim; c.eAim = true; c.eT = G.time; }
      else if (c.eHeld && !I.keys.KeyE && (c.eWas || G.time - c.eT > 0.3)) c.eAim = false;
      c.eHeld = !!I.keys.KeyE;
      const busy = c.wep.reloadT > 0 || c.swapT > 0;
      if (busy && !c.eHeld) c.eAim = false;
      c.ads = (I.R || c.eAim) && !busy && !d.melee && !d.throw;
      c.hornT = (c.hornT || 0) - dt;
      let sp = 6.4 * (c.loadout.perk === 'runner' ? 1.1 : 1) * (d.move || 1) * (c.hornT > 0 ? TR.HORN_SPEED : 1) * (TR.G.adm && TR.G.adm('fast') ? 1.8 : 1) * (c.spd || 1);
      if (c.ads) sp *= 0.6; else if ((I.keys.ShiftLeft || I.keys.ShiftRight || I.sprint) && mz > 0) sp *= 1.3;
      if (c.slowT > 0) sp *= 0.4;
      sp *= World.wade(c);
      const wx = -Math.sin(c.yaw) * mz + Math.cos(c.yaw) * mx, wz = -Math.cos(c.yaw) * mz - Math.sin(c.yaw) * mx;
      c.blastT = (c.blastT || 0) - dt;
      // Slide: press C while moving on the ground (or just before you land) to drop low and shoot forward.
      // You keep the speed if you jump out of it, so slide then jump to travel fast.
      c.slideT = (c.slideT || 0) - dt; c.slideCd = (c.slideCd || 0) - dt; c.slideAsk = (c.slideAsk || 0) - dt;
      if (I.just.KeyC) c.slideAsk = 0.25;
      if (c.slideAsk > 0 && c.onGround && c.slideT <= 0 && c.slideCd <= 0 && len > 0) {
        const cur = Math.hypot(c.vx, c.vz), go = Math.max(12.5, cur + 4.5);
        c.vx = wx * go; c.vz = wz * go;
        c.slideT = 0.75; c.slideCd = 1.1; c.slideAsk = 0;
        FX.burst(c.x, c.y + 0.1, c.z, [0.9, 0.9, 0.95], 8, 3, 0.1); A.play('slide');
      }
      const sliding = c.slideT > 0 && c.onGround;
      c.slideK = (c.slideK || 0) + ((sliding ? 1 : 0) - (c.slideK || 0)) * Math.min(1, 12 * dt);   // how far the camera is lowered
      if (c.slideT > 0 && !c.onGround) c.slideAir = true; else if (c.onGround) c.slideAir = false;   // jumped out of a slide: keep the speed until you land
      if (c.onGround) { c.airJumped = false; c.wallJumps = 0; c.airDash = false; }
      // Dash: V throws you the way you are moving (or forward). It works once in the air too, and needs two seconds to be ready again.
      c.dashCd = (c.dashCd || 0) - dt; c.dashT = (c.dashT || 0) - dt;
      if (I.just.KeyV && c.dashCd <= 0 && !sliding && (c.onGround || !c.airDash) && !(c.slowT > 0)) {
        const fx = len > 0 ? wx / Math.hypot(wx, wz) : -Math.sin(c.yaw), fz = len > 0 ? wz / Math.hypot(wx, wz) : -Math.cos(c.yaw), go = Math.max(17, Math.hypot(c.vx, c.vz) + 6);
        c.vx = fx * go; c.vz = fz * go; c.dashT = 0.2; c.dashCd = 2.2;
        if (!c.onGround) { c.airDash = true; c.vy = Math.max(c.vy, 1.2); }
        FX.burst(c.x, c.y + 0.9, c.z, [0.7, 0.9, 1], 10, 4, 0.12); A.play('slide'); c.moves = (c.moves || 0) + 1;
      }
      const k = Math.min(1, (c.dashT > 0 ? 0.6 : sliding ? 1.3 : c.slideAir ? 0.35 : c.wallT > 0 ? 1.2 : c.blastT > 0 && !c.onGround ? 0.8 : c.onGround ? 14 : 4) * dt); // a dash, a slide or a blast carries you before control returns
      c.vx += (wx * sp - c.vx) * k; c.vz += (wz * sp - c.vz) * k;
      c.wallT = (c.wallT || 0) - dt;
      // which wall are you touching in the air? (for the wall jump)
      let wnx = 0, wnz = 0;
      if (!c.onGround && I.just.Space && (c.wallJumps || 0) < 2) {
        for (const q of WALL_DIRS) if (World.overlap(c.x + q[0] * 0.32, c.y + 0.35, c.z + q[1] * 0.32, c.radius, c.height - 0.7)) { wnx -= q[0]; wnz -= q[1]; }
      }
      if (I.keys.Space && c.onGround) c.vy = TR.G.adm && TR.G.adm('jump') ? 13 : 7.4;
      else if (wnx || wnz) {
        // Wall jump: press jump again while you touch a wall in the air to kick off it (twice before you have to land)
        const wl = Math.hypot(wnx, wnz);
        c.vx = wnx / wl * 7.5 + wx * sp * 0.45; c.vz = wnz / wl * 7.5 + wz * sp * 0.45; c.vy = 7.7; c.wallJumps = (c.wallJumps || 0) + 1; c.wallT = 0.3;
        FX.burst(c.x - wnx / wl * 0.3, c.y + 0.3, c.z - wnz / wl * 0.3, [1, 1, 1], 7, 3, 0.1); A.play('land', 0.7); c.moves = (c.moves || 0) + 1;
      }
      else if (I.just.Space && !c.onGround && d.doubleJump && !c.airJumped) { c.vy = 7.8; c.airJumped = true; FX.burst(c.x, c.y, c.z, [1, 1, 1], 6, 2.5, 0.1); A.play('spawn', 0.6); }
      // Ledge climb: in the air, keep pushing forward against a ledge up to chest height and you pull yourself on top of it
      if (!c.onGround && mz > 0 && !c.ads) {
        const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), hit = World.overlap(c.x + fx * 0.36, c.y + 0.1, c.z + fz * 0.36, c.radius * 0.8, c.height - 0.3);
        const up = hit ? hit.maxy - c.y : 0;
        if (up > 0.62 && up < 1.5 && !World.overlap(c.x + fx * 0.62, hit.maxy + 0.03, c.z + fz * 0.62, c.radius, c.height)) {
          if (!(c.climbT > 0)) { A.play('land', 0.5); c.moves = (c.moves || 0) + 1; }
          c.vy = Math.max(c.vy, 6.4); c.climbT = 0.5;
        }
      }
      c.climbT = (c.climbT || 0) - dt;
      const n = c.weapons.length;
      if (G.phase === 'hub') { c.charge = 0; return; }   // nobody carries a weapon in the lobby
      for (let i = 0; i < n; i++) if (I.just['Digit' + (i + 1)]) Combat.swap(c, i);
      if (d.horn) {
        if ((I.justL || I.L) && c.wep.ammo > 0 && c.wep.cd <= 0 && c.wep.reloadT <= 0 && c.swapT <= 0) Combat.horn(c);
        c.charge = 0; return;
      }
      if (I.just.KeyR) Combat.reload(c);
      if (d.throw) {
        // Grenade: hold click to wind up, let go to throw.
        const w = c.wep;
        if (d.util === 'satchel') {
          // while a satchel is out you hold the remote: click sets it off
          if (c.satchel) { if (I.justL && c.swapT <= 0) TR.Nades.detonate(c); c.charge = 0; return; }
          if (w.ammo <= 0 && w.reloadT <= 0) Combat.reload(c);
        }
        if (I.L && w.ammo > 0 && w.cd <= 0 && w.reloadT <= 0 && c.swapT <= 0) c.charge = Math.min(1, c.charge + dt / 0.8);
        else if (c.charge > 0) { if (!I.L) Combat.throwNade(c, c.charge); c.charge = 0; }
        return;
      }
      c.charge = 0;
      if (d.burst) {
        const w = c.wep;
        if (I.justL && !c.burstN && w.cd <= 0) c.burstN = d.burst;
        if (c.burstN > 0 && w.cd <= 0) { if (Combat.fire(c)) { c.burstN--; if (!c.burstN) w.cd = 0.3; } else c.burstN = 0; }
        return;
      }
      if (d.auto ? I.L : I.justL) { if (!Combat.fire(c) && I.justL && c.wep.ammo <= 0) A.play('empty'); }
    }
  };

  // ---------- bots ----------
  const Bots = TR.Bots = {
    init(c, diff, role, laneZ) {
      c.bot = { diff, role, laneZ, gx: 0, gz: 0, path: [], pi: 0, repathT: 0, target: null, targetDist: 20, reactT: 0, burstT: 0, pauseT: 0, semiT: 0, strafe: Math.random() < 0.5 ? 1 : -1, strafeT: 0, scanT: Math.random() * 0.2, alert: null, alertT: 0, stuckT: 0, lx: 0, lz: 0, patrol: null, patrolT: 0, nadeT: 4 + Math.random() * 9, hitSeen: -99, coverT: 0, coverCd: 0, coverX: 0, coverZ: 0, flank: Math.random() < 0.4 ? (Math.random() < 0.5 ? 1 : -1) : 0 };
    },

    // Decide where this bot wants to go right now: toward the nearest rival, but never deep into the rivals' spawn area.
    think(c) {
      const b = c.bot, G = TR.G, side = c.team === 0 ? 1 : -1; // Blue spawns on the -x side, so its rivals live on +x
      let best = null, bd = Infinity;
      for (const e of G.chars) {
        if (!e.alive || !TR.foe(c, e) || c.prop || (e.prop && !(e.seenT > G.time))) continue;
        const dist = Math.hypot(e.x - c.x, e.z - c.z);
        if (dist < bd) { bd = dist; best = e; }
      }
      let gx = best ? best.x : side * World.hx * 0.3, gz = best ? best.z : b.laneZ * 0.5;
      if ((b.diff.smart & 33) && best && !G.ffa && !World.big && !c.wep.def.melee) {
        // Level 3 works as a team: stay near a team mate when outnumbered, and some come round the side instead of straight on
        let foes = 0, mates = 0, mate = null, md = 1e9;
        for (const e of G.chars) {
          if (!e.alive || e === c) continue;
          const dd = Math.hypot(e.x - c.x, e.z - c.z);
          if (TR.foe(c, e)) { if (dd < 26) foes++; } else { if (dd < 16) mates++; if (dd < md) { md = dd; mate = e; } }
        }
        if ((b.diff.smart & 1) && mate && foes > mates + 1 && md > 6 && md < 40) { gx = mate.x; gz = mate.z; }
        else if ((b.diff.smart & 32) && b.flank && bd > 16) { const px = -(best.z - c.z) / bd, pz = (best.x - c.x) / bd; gx += px * 9 * b.flank; gz += pz * 9 * b.flank; }
      }
      const lure = bd > 9 ? TR.More.lure(c) : null;   // a supply crate close by is worth the walk (unless a rival is right here)
      if (lure) { gx = lure.x; gz = lure.z; }
      if (b.pingT > G.time && !(best && bd < 10)) { gx = b.pingX; gz = b.pingZ; }   // a team mate pinged a spot: go there (unless a rival is right here)
      if (World.big) {
        // a very big map: head for a free vehicle if one is close, and never plan a walk of more than 45 m in one go
        const v = lure ? null : TR.Veh.lure(c);
        if (v) { gx = v.x; gz = v.z; }
        else if (!best && !lure) { gx = 0; gz = 0; }
        const far = Math.hypot(gx - c.x, gz - c.z);
        if (far > 45) { gx = c.x + (gx - c.x) * 45 / far; gz = c.z + (gz - c.z) * 45 / far; }
      }
      const lim = G.rule && G.rule !== 'ko' ? 1e9 : World.hx - 9;   // (the special modes have no home sides)
      if (gx * side > lim) gx = side * lim;
      if (Nav.blockedAt(gx, gz)) {
        // the spot is inside a wall or a crate: take the nearest open spot around it
        search: for (let r = 1.5; r <= (World.big ? 30 : 6); r += 1.5) for (let a = 0; a < 8; a++) {
          const px = gx + Math.cos(a * 0.785) * r, pz = gz + Math.sin(a * 0.785) * r;
          if (Math.abs(px) < World.hx - 1 && Math.abs(pz) < World.hz - 1 && px * side <= lim && !Nav.blockedAt(px, pz)) { gx = px; gz = pz; break search; }
        }
      }
      if (b.coverT > 0) { gx = b.coverX; gz = b.coverZ; }   // heading for cover: that comes first
      b.gx = gx; b.gz = gz;
    },

    skipAhead(c) {
      const b = c.bot;
      let n = 0;
      while (n++ < 10 && b.pi + 1 < b.path.length && !b.path[b.pi].tp && !b.path[b.pi + 1].tp && Nav.padCell[Nav.cell(b.path[b.pi].x, b.path[b.pi].z)] < 0 && Nav.walkable(c.x, c.z, b.path[b.pi + 1].x, b.path[b.pi + 1].z)) b.pi++;
    },

    update(c, dt) {
      const b = c.bot, G = TR.G, d = c.wep.def;
      if (G.phase !== 'live') { c.vx = 0; c.vz = 0; return; }
      b.patrolT -= dt; b.alertT -= dt;

      // --- look for enemies ---
      b.scanT -= dt;
      if (b.target === G.player && G.adm && G.adm('hide')) b.target = null;
      if (c.blindT > 0) { b.target = null; if (Math.random() < dt * 9) FX.burst(c.x, c.y + 2.05, c.z, [1, 1, 0.6], 1, 1.2, 0.09); } // blinded: sees nobody
      else if (b.scanT <= 0) {
        b.scanT = 0.12 + Math.random() * 0.08;
        let best = null, bestScore = Infinity;
        for (const e of G.chars) {
          if (!e.alive || !TR.foe(c, e) || c.prop) continue;   // (a hider looks for nobody)
          if (e === G.player && G.adm && G.adm('hide')) continue;   // (admin: bots never spot the owner)
          const dx = e.x - c.x, dz = e.z - c.z, dist = Math.hypot(dx, dz);
          if (dist > b.diff.see) continue;
          const facing = Math.abs(TR.angDiff(Math.atan2(-dx, -dz), c.yaw));
          if (facing > 1.75 && dist > 5 && !(b.alertT > 0 && b.alert === e)) continue;
          const ex2 = e.x + (e.lx || 0), ez2 = e.z + (e.lz || 0), ey2 = e.y + 1.15 * (e.sz || 1), cy2 = c.y + 1.62 * (c.sz || 1);
          if (!World.clear(c.x, cy2, c.z, ex2, ey2, ez2)) continue;
          if (TR.Nades.smoked(c.x, cy2, c.z, ex2, ey2, ez2)) continue;
          if (e.prop && !TR.Modes.spotted(c, e, dist)) continue;   // hide and seek: a crate that keeps still fools a seeker
          let score = dist * (b.target === e ? 0.8 : 1);
          if (b.diff.smart & 2) {
            // Level 3 finishes off a hurt rival first, and joins a team mate who is already shooting at one
            if (e.hp < e.maxHp * 0.5) score *= 0.75;
            for (const m of G.chars) if (m !== c && m.alive && m.bot && !TR.foe(c, m) && m.bot.target === e) { score *= 0.82; break; }
          }
          if (score < bestScore) { bestScore = score; best = e; }
        }
        if (best !== b.target) {
          b.target = best; if (best) b.reactT = b.diff.react * (0.7 + Math.random() * 0.6);
          // ...and calls it out: team mates close by turn to look that way
          if (best && (b.diff.smart & 2) && !G.ffa) for (const m of G.chars) if (m !== c && m.alive && m.bot && !m.isPlayer && !TR.foe(c, m) && !m.bot.target && Math.hypot(m.x - c.x, m.z - c.z) < 30) { m.bot.alert = best; m.bot.alertT = 2.5; }
        }
      }
      const t = b.target && b.target.alive ? b.target : null;

      // --- Level 3 takes cover: while it reloads, or when it is badly hurt, it ducks behind the nearest thing that hides it ---
      b.coverT -= dt; b.coverCd -= dt;
      if ((b.diff.smart & 20) && t && !d.melee && !c.zombie && b.coverT <= 0 && b.coverCd <= 0 && c.protectT <= 0 && (((b.diff.smart & 4) && c.wep.reloadT > 0.8) || ((b.diff.smart & 16) && c.hp < c.maxHp * 0.4))) {
        b.coverCd = 1.2;   // (not found: look again in a moment)
        const ex = t.x, ey = t.y + 1.55 * (t.sz || 1), ez = t.z;
        let bx = 0, bz = 0, bd2 = 1e9;
        for (let r = 2.5; r <= 8.5; r += 3) for (let a = 0; a < 10; a++) {
          const px = c.x + Math.cos(a * 0.628 + r) * r, pz = c.z + Math.sin(a * 0.628 + r) * r;
          if (Math.abs(px) > World.hx - 1 || Math.abs(pz) > World.hz - 1 || Nav.blockedAt(px, pz)) continue;
          if (World.clear(ex, ey, ez, px, c.y + 1.3, pz) || !Nav.walkable(c.x, c.z, px, pz)) continue;   // the rival can still see that spot, or a wall is in the way
          const dd = r + Math.hypot(px - ex, pz - ez) * 0.05;
          if (dd < bd2) { bd2 = dd; bx = px; bz = pz; }
        }
        if (bd2 < 1e9) { b.coverX = bx; b.coverZ = bz; b.coverT = c.wep.reloadT > 0.8 ? c.wep.reloadT + 0.3 : 3.2; b.coverCd = b.coverT + 4; b.repathT = 0; }
      }
      if (b.coverT > 0 && c.wep.reloadT <= 0 && c.hp >= c.maxHp * 0.4) b.coverT = 0;   // loaded again and not badly hurt: back into the fight

      // --- pick a route ---
      b.repathT -= dt;
      if (b.repathT <= 0) {
        this.think(c);
        b.path = Nav.path(c.x, c.z, b.gx, b.gz, World.big ? undefined : b.laneZ);
        b.pi = 0; b.repathT = 0.55 + Math.random() * 0.35;
        this.skipAhead(c);
      }
      let tx = c.x, tz = c.z, hasWp = false;
      while (b.pi < b.path.length) {
        const wp = b.path[b.pi];
        if (wp.tp) { const prev = b.path[b.pi - 1]; if (prev) { tx = prev.x; tz = prev.z; hasWp = true; } break; }
        const dx = wp.x - c.x, dz = wp.z - c.z;
        if (dx * dx + dz * dz < 0.3 && b.pi < b.path.length - 1) { b.pi++; this.skipAhead(c); continue; }
        tx = wp.x; tz = wp.z; hasWp = dx * dx + dz * dz > 0.04; break;
      }

      // --- move ---
      let wx = 0, wz = 0;
      if (hasWp) { const dx = tx - c.x, dz = tz - c.z, l = Math.hypot(dx, dz) || 1; wx = dx / l; wz = dz / l; }
      let sp = b.diff.speed * (d.move || 1) * (c.spd || 1) * World.wade(c);
      if (c.slowT > 0) { sp *= 0.4; if (Math.random() < dt * 9) FX.burst(c.x, c.y + 1, c.z, [0.6, 0.9, 1], 1, 1.4, 0.1); } // frozen feet
      if (t && !(b.coverT > 0)) {
        const dx = t.x - c.x, dz = t.z - c.z, dist = Math.hypot(dx, dz) || 1;
        b.strafeT -= dt;
        // dodge: when a shot lands, the better bots change direction and sometimes jump
        if (b.diff.dodge && c.lastHitT !== b.hitSeen) { b.hitSeen = c.lastHitT; if (Math.random() < b.diff.dodge * 0.4) { b.strafeT = 0; if (c.onGround && Math.random() < 0.45) c.vy = 7.2; } }
        if (b.strafeT <= 0 || c.hitWall) { b.strafe = -b.strafe; b.strafeT = 0.5 + Math.random() * 1.1; }
        const sx = -dz / dist * b.strafe, sz = dx / dist * b.strafe;
        const hold = b.role === 'defend' || dist < d.best ? 0.15 : 0.6;
        let ax = wx * hold + sx * 0.75, az = wz * hold + sz * 0.75;
        if (dist < d.best * 0.5) { ax -= dx / dist * 0.5; az -= dz / dist * 0.5; }
        if (b.diff.dodge && !d.melee && c.hp < c.maxHp * 0.3) { ax -= dx / dist * 0.7 * b.diff.dodge; az -= dz / dist * 0.7 * b.diff.dodge; }   // badly hurt: back away while shooting
        const kite = G.rule === 'infect' && !c.infected && dist < 13;   // Infection: a survivor backs away from a tagger while shooting
        if (kite) { ax = -dx / dist * 1.5 + sx * 0.5; az = -dz / dist * 1.5 + sz * 0.5; }
        if (d.melee && !kite) { const direct = dist < 4 || !hasWp; ax = direct ? dx / dist : wx; az = direct ? dz / dist : wz; }   // a blade or fists: run straight in
        const l = Math.hypot(ax, az) || 1;
        wx = ax / l; wz = az / l; sp *= d.melee || kite ? 1 : 0.8;
      }
      c.blastT = (c.blastT || 0) - dt;
      const k = Math.min(1, (c.blastT > 0 ? 1.5 : 10) * dt);   // a shove carries a bot for a moment before its legs take over
      c.vx += (wx * sp - c.vx) * k; c.vz += (wz * sp - c.vz) * k;

      // --- unstick ---
      b.stuckT += dt;
      if (b.stuckT > 0.9) {
        if ((wx || wz) && Math.hypot(c.x - b.lx, c.z - b.lz) < 0.3) { if (c.onGround) c.vy = 7.4; b.repathT = 0; b.strafe = -b.strafe; }
        b.stuckT = 0; b.lx = c.x; b.lz = c.z;
      }

      // --- out of bullets with a rival close: pull the pistol instead of reloading in their face ---
      const side = c.weapons[1];
      if (!c.copy && b.diff.dodge && side && !side.def.melee && !side.def.throw && c.swapT <= 0) {   // (a copy bot holds the gun you hold)
        if (c.cur === 0 && t && c.wep.ammo <= 0 && b.targetDist < 14 && side.ammo > 0) Combat.swap(c, 1);
        else if (c.cur === 1 && (!t || c.wep.ammo <= 0)) { Combat.swap(c, 0); if (c.wep.ammo <= 0) Combat.reload(c); }
      }
      // --- a grenade now and then: at a rival in the open, or at the spot where one just ducked out of sight ---
      b.nadeT -= dt;
      const nt = t || (b.alertT > 0 && b.alert && b.alert.alive && TR.foe(c, b.alert) ? b.alert : null);
      if (b.diff.nade && b.nadeT <= 0 && nt && c.protectT <= 0 && c.swapT <= 0) {
        const ui = c.weapons.findIndex((x) => x.def.throw && x.def.util !== 'satchel' && x.def.util !== 'mine'), ndx = nt.x - c.x, ndz = nt.z - c.z, nd = Math.hypot(ndx, ndz);
        b.nadeT = 1.5;   // not now: look again in a moment
        let bunch = 0;
        if (b.diff.smart & 8) for (const e of G.chars) if (e.alive && e !== nt && TR.foe(c, e) && Math.hypot(e.x - nt.x, e.z - nt.z) < 5) bunch++;
        if (ui >= 0 && c.weapons[ui].ammo > 0 && c.weapons[ui].reloadT <= 0 && nd > 7 && nd < 25 && (bunch > 0 || Math.random() < b.diff.nade * 0.6)) {
          const keep = c.cur, yaw = c.yaw, pitch = c.pitch, power = TR.clamp((Math.sqrt(18 * nd) * 1.06 - 7) / 15, 0.2, 1), sp = 7 + 15 * power;
          c.cur = ui; c.yaw = Math.atan2(-ndx, -ndz) + (Math.random() - 0.5) * 0.14;
          c.pitch = 0.5 * Math.asin(TR.clamp(18 * nd / (sp * sp), 0, 1)) - 0.14;   // the angle that lands it at that distance
          Combat.throwNade(c, power);
          c.cur = keep; c.yaw = yaw; c.pitch = pitch;
          b.nadeT = TR.rand(9, 16) / b.diff.nade;
        }
      }

      // --- aim and shoot ---
      let wantYaw = c.yaw, wantPitch = 0;
      if (t) {
        const dx = t.x + (t.lx || 0) - c.x, dz = t.z + (t.lz || 0) - c.z, dist = Math.hypot(dx, dz);
        b.targetDist = dist;
        wantYaw = Math.atan2(-dx, -dz);
        wantPitch = Math.atan2(t.y + (t.lx || t.lz ? 1.6 : 1.2) * (t.sz || 1) - (c.y + 1.62 * (c.sz || 1)), dist);
      } else if (b.alertT > 0 && b.alert && b.alert.alive) {
        wantYaw = Math.atan2(-(b.alert.x - c.x), -(b.alert.z - c.z));
      } else if (Math.hypot(c.vx, c.vz) > 0.8) wantYaw = Math.atan2(-c.vx, -c.vz);
      const dy = TR.angDiff(wantYaw, c.yaw), maxTurn = b.diff.turn * dt;
      c.yaw += TR.clamp(dy, -maxTurn, maxTurn);
      c.pitch += (wantPitch - c.pitch) * Math.min(1, 8 * dt);
      if (t) {
        b.reactT -= dt;
        if (b.reactT <= 0 && Math.abs(dy) < (d.melee ? 0.6 : 0.16) && c.protectT <= 0.2 && (!d.melee || b.targetDist < d.range + 0.3)) {
          if (d.auto) {
            if (b.burstT > 0) { b.burstT -= dt; Combat.fire(c); }
            else { b.pauseT -= dt; if (b.pauseT <= 0) { b.burstT = TR.rand(0.3, 0.8); b.pauseT = TR.rand(0.2, 0.5) * b.diff.pause; } }
          } else {
            b.semiT -= dt;
            if (b.semiT <= 0 && Combat.fire(c)) b.semiT = TR.rand(0.1, 0.35) * b.diff.pause;
          }
        }
      } else if (c.wep.ammo < d.mag * 0.4) Combat.reload(c);
    }
  };
})();
