// Trigger Rivals - polish: the announcer, a tune for every kind of map, soft shadows, map decoration,
// the "what's new" box, feedback, save codes, movable phone buttons, and mute / report for online rooms
(function () {
  'use strict';
  const TR = window.TR, A = TR.audio, M = TR.M, World = TR.World;
  const $ = (id) => document.getElementById(id), S = () => TR.save.data;
  const show = (id, on) => { const el = $(id); if (el) el.classList.toggle('hidden', !on); };
  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const BUILD = 65;   // the number of this release: a new number shows the WHAT'S NEW box once
  const ITCH = 'https://maneeshkm.itch.io/trigger-rivals';
  const NEWS = [
    ['FAHH!', 'A new emote: throw your arms out and shout FAHH. Everyone near you hears it. Buy it in WEAPONS, under EXTRAS, then play it with B or pick it on the emote wheel.'],
    ['Real soldiers', 'Every player has a new body: round arms and legs with knees and elbows that bend, a proper head, a helmet with goggles, a vest with pouches, a radio and boots. Hands now hold the gun where it is gripped. In first person you see your gloved fingers on the grip and your left arm under the barrel. Every outfit hat was reshaped to fit.'],
    ['A much more real look', 'The whole game is now finished like a photo. Corners and gaps are darker, the sun and flashes glow, floors and walls have real bumps and mirror a little sky, thin clouds drift overhead, and the colours have a film look. On at High and Auto graphics on a computer; Medium and Low keep the old look.'],
    ['Sub Battle on phones', 'Sub Battle now has its own touch buttons. At a station you get TAKE, then UP and DIVE at the helm, MISSILE at the missile desk and MINE at the mine panel. ZOOM looks closer and LEAVE steps away.'],
    ['Sub Battle: 15 v 15', 'A new mode on Deep Blue. Two fleets of submarines, and everybody is part of a crew of four: one drives, one fires the missiles, one lays the mines and one rides along. Pick it under Mode.'],
    ['Inside the submarine', 'In Sub Battle you are inside: a helm, a missile desk, a mine panel and a periscope. You only see out through the periscope. Walk to a station and press F to take that job.'],
    ['Under the water', 'Dive deep and the periscope looks through the water: blue, dim, with mines hanging in it.'],
    ['Real photos', 'Surfaces now use real photos: sand, rock, grass, wooden planks, metal and concrete. You will see planks on houses and piers, worn metal on vehicles and stone on the hills. Every map keeps its own colours.'],
    ['Real-looking vehicles', 'Every vehicle was rebuilt with round wheels, round barrels and sloped armour. The jet has twin tails, a bubble canopy and swept wings. The helicopter has a long round cabin and wheels. The buggy has huge tyres and a roll bar. The anti-air gun has one long barrel on four legs.'],
    ['16 new army vehicles', 'Find the army depot on the big Free-for-all maps: Quad Bike, Army 4x4, Armoured Car, Scout Car, Armoured Truck, Transport Truck, Ambulance (heals you), Command Truck (radar), Missile Launcher, Rocket Truck, Armoured Carrier, Fighting Vehicle, Howitzer, Anti-Air Tank, Amphibious Carrier (it swims) and Bridge Layer.'],
    ['Deep Blue: submarines!', 'A new Free-for-all map: open ocean, a few small round islands and very deep water. Take a Submarine or a huge Nuclear Submarine from a pier. Space comes up, Shift dives. Click fires missiles, E lays a sea mine, and the nuclear one fires a giant missile with R. Keep clear of the mines that float in the sea.'],
    ['Round shapes', 'The game can now draw real tubes and balls: submarines, missiles, islands, palm trees, rocks and clouds on the new map are round and smooth.'],
    ['Blaze Spike skins', 'A new legendary skin for every weapon: black rock covered in glowing spikes, with the biggest flames in the game and embers floating up. Find it under SKIN on the WEAPONS screen.'],
    ['Skins that come alive', 'Over 100 skins now have a live effect while you hold them: Lava skins burn with real flames, Toxic ones bubble, Glacier ones snow, Galaxy and Royal ones twinkle, robots throw sparks and rocket skins fire their engines. Look for "Live effect" on the skin.'],
    ['A new shape for every weapon', 'Every weapon in the game now has a shaped skin. New ones: penguin, frog, fox, banana and submarine guns, a pencil bat, a guitar axe, a cupcake hammer, a paintbrush spear, crab claws, a rainbow bow and more.'],
    ['Shaped skins', 'New skins that change the whole shape. Your grenades can be a pineapple, a puffer fish, an octopus, a treasure chest, birthday candles, a disco ball, a pizza and more, and 20 guns can turn into a dino, a bunny, a rocket ship, a ginger cat or a robot. In WEAPONS, point at a skin to try it on before you buy.'],
    ['Skins for every weapon', 'Over 100 new skins in ten themes: Lava, Glacier, Toxic, Galaxy, Royal, Sunset, Ocean, Bubblegum, Desert and Chrome. Every weapon has at least two now, grenades too. Press WEAPONS, pick a weapon, then SKIN.'],
    ['New weapons screen', 'WEAPONS in the lobby now shows the weapon big and in 3D. Drag to turn it. Every weapon is down the side, and Skin, Wrap, Charm and Finisher are along the bottom.'],
    ['Real sounds for every weapon', 'Rocket and grenade launchers, explosions, the flamethrower, lasers, the bow, blades and fists now use recordings too. Launcher and explosion sounds by Michel Baradari, apollo-music.de (CC BY 3.0); flame sound by Bart K. (CC BY 3.0).'],
    ['Echo on every weapon', 'Every shot, rocket, laser, blast and blade swing now rings out and bounces back off the far walls, like a real open space.'],
    ['Real weapon sounds', 'Every rifle, pistol, revolver, sniper and shotgun now fires with a real recording, and reloads click for real. Free recordings from OpenGameArt; the Stubby shot is by Vincent Sevedge (CC BY 3.0).'],
    ['Round weapons', 'Barrels, scopes, drums and launcher tubes are real circles now, with rounded edges, shiny brushed metal and wood with grain.'],
    ['No more pixels', 'The weapon in your hands is drawn sharp now, and the weapon pictures in the menus are smooth.'],
    ['Realistic sounds', 'Guns crack, thump and echo. Reloads click and clack, explosions rumble, and the music is played on softer instruments.'],
    ['Happy New Year!', 'The lobby is dressed up for the party. Walk up to the gold star for your gift, and be here at midnight for the countdown and the fireworks.'],
    ['Three New Year maps', 'Countdown Plaza and Lantern Market are new arena maps. Firework Valley is a new big free-for-all map. Fireworks go off over all three.'],
    ['New Year skins and wraps', 'Six weapon skins, four wraps, two charms and the Gold Fountain knockout effect. In the shop until 14 January.'],
    ['Christmas has packed up', 'Christmas skins, the snowy maps and the snow come back next December. What you already own is still yours.'],
    ['Rooms on the small maps', 'Every arena map now has rooms to walk into and glass to break: a yard office, a shrine, moon domes, tower rooms and a passage through the pyramid.'],
    ['Walk into buildings', 'On the big free-for-all maps every house, hut, tent, barn and tower has a way in. Climb the stairs to the roof.'],
    ['Glass that breaks', 'Shoot a window, hit it, blow it up or sprint into it. Then climb through the gap.'],
    ['Clans with an owner', 'Make a clan, then add friends with their friend code. Officers can add members too. PROFILE, then CLAN.'],
    ['Left-handed buttons', 'On a phone, swap the stick and the buttons. SETTINGS, then LEFT-HANDED.'],
    ['Your language', 'The game starts in the language of your device when it has it. Change it in SETTINGS.'],
    ['Tips while it loads', 'The loading screen shows a new tip each time.'],
    ['ALL IN ONE', 'Every game mode in one run. Step on the gold pad in the middle of the lobby.'],
    ['Light and shadow', 'Explosions and gun fire light up the walls, bullets leave trails and everyone has a soft shadow.'],
    ['Decorated maps', 'Lamps, signs, plants and dust in the air on every small map.'],
    ['New music', 'A different tune for each kind of map, and racing music when a round is nearly over.'],
    ['Announcer', '"Round one", "Last rival standing", "Victory". Its volume is in SETTINGS.'],
    ['Smarter Level 3 bots', 'They take cover to reload, call out rivals and fight as a team.'],
    ['Weapon balance', '14 weapons were tuned so that none is far stronger than the rest.'],
    ['Languages', 'Menus in Spanish, Hindi, Portuguese, French and German. Look in SETTINGS.'],
    ['Save code', 'Carry your money, skins and level to another device. SETTINGS, then SAVE CODE.'],
    ['Phone buttons', 'Move the touch buttons and change their size. SETTINGS, then MOVE BUTTONS.'],
    ['Online rooms', 'MUTE or REPORT a player, and BALANCE TEAMS mixes strong and new players.']
  ];

  // ---------- install as an app: only on the game's own page, not inside another site's frame ----------
  let installEvt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
  window.addEventListener('appinstalled', () => { installEvt = null; try { S().appDone = 1; TR.save.store(); } catch (x) { /* too early */ } });
  const isApp = () => /[?&]app=1\b/.test(location.search) || navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  function canInstall() {
    let top = false; try { top = window.top === window; } catch (e) { /* inside another page */ }
    return top && /^https?:$/.test(location.protocol) && !/poki/i.test(location.hostname) && !isApp();
  }
  if (canInstall()) NEWS.unshift(['Install as an app', 'Put the game on your home screen and open it full screen. SETTINGS, then INSTALL APP.']);
  function installGo() {
    A.init(); A.play('ui');
    if (installEvt) { const e = installEvt; installEvt = null; try { e.prompt(); } catch (x) { /* the browser said no */ } return; }
    api.modal('INSTALL AS AN APP', 'iPhone or iPad: in Safari tap the Share button, then Add to Home Screen. Android: open the browser menu, then Install app or Add to Home screen. Computer: in Chrome or Edge press the install button at the end of the address bar.');
  }
  // the first language of the device that the game has. English first (or nothing known) means: leave it alone.
  function autoLang(list) {
    for (const l of list || []) {
      const id = String(l || '').toLowerCase().split(/[-_]/)[0];
      if (id === 'en') return null;
      if (LANGS.some((x) => x.id === id)) return id;
    }
    return null;
  }

  // ---------- languages: the translations are a big file, so it is only fetched when a language other than English is wanted ----------
  const LANGS = [{ id: 'en', name: 'English' }, { id: 'es', name: 'Espa\u00f1ol' }, { id: 'hi', name: '\u0939\u093f\u0928\u094d\u0926\u0940' }, { id: 'pt', name: 'Portugu\u00eas' }, { id: 'fr', name: 'Fran\u00e7ais' }, { id: 'de', name: 'Deutsch' }];
  const VQ = ((document.currentScript && document.currentScript.src) || '').split('?')[1];   // (the same version mark as the other game files)
  let langWait = null;
  function langLoad(then) {
    if (TR.Lang) { then(); return; }
    if (langWait) { langWait.push(then); return; }
    langWait = [then];
    const el = document.createElement('script');
    el.src = 'js/lang.js' + (VQ ? '?' + VQ : '');
    el.onload = () => { const w = langWait; langWait = null; if (TR.Lang) w.forEach((f) => f()); };
    el.onerror = () => { langWait = null; el.remove(); };
    document.head.appendChild(el);
  }
  const langCur = () => (TR.Lang ? TR.Lang.cur : S().lang) || 'en';

  // ---------- the announcer: the browser's own voice says the big moments (a short jingle where there is no voice) ----------
  const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const Ann = {
    last: '', lastT: 0,
    vol() { return S().annVol >= 0 ? S().annVol : 0.8; },
    say(text) {
      const v = this.vol(), now = performance.now();
      if (A.muted || v <= 0 || TR.debug.speed > 1 || TR.debug.quiet) return;
      if (text === this.last && now - this.lastT < 2500) return;
      this.last = text; this.lastT = now;
      const sy = window.speechSynthesis;
      if (sy && window.SpeechSynthesisUtterance) {
        try {
          sy.cancel();   // never a queue of old lines
          const u = new SpeechSynthesisUtterance(text);
          u.volume = TR.clamp(v * A.vol, 0, 1); u.rate = 1.08; u.pitch = 0.7; u.lang = 'en-US';
          sy.speak(u); return;
        } catch (e) { /* no voice here: the jingle plays instead */ }
      }
      A.play('streak', v);
    },
    round(n) { this.say('Round ' + (NUM[n] || n)); }
  };

  // ---------- which tune plays ----------
  const MAP_TUNE = { neonruins: 'night', plaza: 'night', lantern: 'night', festival: 'night', depot: 'night', yellowrooms: 'night', frostoutpost: 'frost', ridge: 'frost', jungle: 'quest', castle: 'quest', hedgemaze: 'quest', dunes: 'quest', moonbase: 'space', arena: 'space', valley: 'big', isles: 'big' };
  function tune() {
    const G = TR.G;
    if (!(G.inMatch && (G.phase === 'countdown' || G.phase === 'live' || G.phase === 'roundEnd'))) return 'lobby';
    if (G.phase === 'live' && !G.replay) {
      // the last seconds on the clock, or one against one at the end of a team round: the racing tune
      const clock = G.rule !== 'br' && (G.rule !== 'waves' || G.all) && G.roundT > 0 && G.roundT <= 15;
      let duel = false;
      if (G.rule === 'ko' && G.chars.length > 2) { let a = 0, b = 0; for (const c of G.chars) if (c.alive) { if (c.team) b++; else a++; } duel = a === 1 && b === 1; }
      if (clock || duel) return 'tense';
    }
    return MAP_TUNE[World.def.id] || (World.big ? 'big' : 'match');
  }

  // ---------- soft shadows under players and vehicles ----------
  const sm = M.create();
  function shadows() {
    const G = TR.G, R = TR.R, cam = G.cam;
    if (!R.shade || !G.chars) return;
    const a = R.shadows ? 0.15 : 0.42;   // with real shadows on it is only a soft touch where feet meet the floor
    for (const c of G.chars) {
      if (!c.alive || c.veh || c.ride || c.prop) continue;
      if (Math.abs(c.x - cam.x) + Math.abs(c.z - cam.z) > 90) continue;
      if (c.onGround !== false || c.shY === undefined || c.y < c.shY) c.shY = c.y;
      const h = Math.max(0, c.y - c.shY), k = 1 / (1 + h * 0.5), s = (c.sz || 1) * (c.boss ? 3 : 1);
      M.trs(sm, c.x, c.shY + 0.022, c.z, 0, c.yaw, 1.15 * s * k, 0.012, 0.95 * s * k); R.shade(sm, a * 0.5 * k);
      M.trs(sm, c.x, c.shY + 0.03, c.z, 0, c.yaw, 0.74 * s * k, 0.012, 0.6 * s * k); R.shade(sm, a * 0.6 * k);
    }
    for (const v of TR.Veh.list) {
      if (!v.alive || Math.abs(v.x - cam.x) + Math.abs(v.z - cam.z) > 240) continue;
      const g = Math.max(0, World.floor(v.x, v.z)), h = Math.max(0, v.y - g), k = 1 / (1 + h * 0.06), r = v.T.r;
      if (k < 0.12) continue;
      M.trs(sm, v.x, g + 0.03, v.z, 0, v.yaw, r * 2.1 * (2 - k), 0.012, r * 3 * (2 - k)); R.shade(sm, (R.shadows ? 0.12 : 0.3) * k);
    }
  }

  // ---------- map decoration: lamps, signs and plants along the outer walls. None of it is solid, and whatever stands
  // on one side stands on the other too, so neither team gets more to hide behind. ----------
  const THEME = {
    crateyard: { lamp: [1, 0.9, 0.6], plant: 'weed', sign: [[0.96, 0.84, 0.25], [0.14, 0.14, 0.16]] },
    neonruins: { lamp: [0.3, 1, 0.95], lamp2: [1, 0.35, 0.9], plant: 'neon', sign: [[0.1, 0.08, 0.18], [1, 0.35, 0.9]] },
    frostoutpost: { lamp: [0.75, 0.9, 1], plant: 'snow', sign: [[0.82, 0.2, 0.18], [0.95, 0.96, 1]] },
    arena: { lamp: [1, 1, 1], plant: 'planter', sign: [[0.25, 0.5, 0.95], [1, 1, 1]] },
    moonbase: { lamp: [1, 0.3, 0.25], plant: 'rock', sign: [[0.9, 0.9, 0.92], [0.9, 0.5, 0.15]] },
    jungle: { lamp: [1, 0.6, 0.2], plant: 'fern', torch: true },
    castle: { lamp: [1, 0.6, 0.2], plant: 'flower', torch: true, banner: true },
    depot: { lamp: [1, 0.85, 0.55], sign: [[0.96, 0.84, 0.25], [0.14, 0.14, 0.16]] },
    hedgemaze: { lamp: [1, 0.8, 0.45], plant: 'flower' }
  };
  TR.Decor = function (b, def) {
    const th = THEME[def.id];
    if (!th) return;
    const hx = def.hx, hz = def.hz, solids = b.out.filter((o) => o.solid);
    let seed = (def.seed || 1) * 7919 + 13;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const free = (x, z, r) => !solids.some((o) => Math.abs(o.x - x) < o.sx / 2 + r && Math.abs(o.z - z) < o.sz / 2 + r && o.y - o.sy / 2 < 3.8);
    const box = (x, z, sx, sz, h, c, y, e) => { b.box(x, z, sx, sz, h, c, { y: y || 0, e: e || 0, solid: false, flat: true }); b.box(-x, -z, sx, sz, h, c, { y: y || 0, e: e || 0, solid: false, flat: true }); };
    const dk = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
    const top = Math.min(3.3, (def.ceil || 6) - 0.5);
    // a spot on the wall: side 0 = the far wall (z = +hz), 1 = the right wall (x = +hx). The mirror copy covers the other two.
    const spots = [];
    for (let x = -hx + 4; x <= hx - 4; x += 4) spots.push([0, x]);
    for (let z = -hz + 4; z <= hz - 4; z += 4) spots.push([1, z]);
    let n = 0;
    for (const [side, t] of spots) {
      const x = side ? hx : t, z = side ? t : hz, ix = side ? hx - 0.45 : t, iz = side ? t : hz - 0.45;   // (ix, iz): just inside the wall
      n++;
      if (!free(ix, iz, 0.3)) continue;
      const along = (len, deep) => (side ? [deep, len] : [len, deep]);   // a size that runs along the wall
      if (n % 2 === 0) {
        // a lamp on a bracket (a burning torch in the jungle and the castle)
        const lc = th.lamp2 && n % 4 === 0 ? th.lamp2 : th.lamp, [ax, az] = along(0.1, 0.5), [bx, bz] = along(0.34, 0.2);
        const px = side ? hx - 0.25 : t, pz = side ? t : hz - 0.25, qx = side ? hx - 0.5 : t, qz = side ? t : hz - 0.5;
        box(px, pz, ax, az, 0.08, [0.16, 0.16, 0.19], top + 0.1);
        if (th.torch) { box(qx, qz, 0.1, 0.1, 0.5, [0.36, 0.24, 0.14], top - 0.42); box(qx, qz, 0.2, 0.2, 0.26, lc, top + 0.08, 1); box(qx, qz, 0.1, 0.1, 0.2, [1, 0.9, 0.5], top + 0.3, 1); }
        else { box(qx, qz, bx, bz, 0.1, [0.16, 0.16, 0.19], top + 0.02); box(qx, qz, bx * 0.86, bz * 0.86, 0.12, lc, top - 0.1, 1); }
      } else if (th.sign && n % 6 === 1) {
        // a sign board on the wall: warning stripes, or an arrow
        const [sx, sz] = along(1.8, 0.07), fx = side ? hx - 0.04 : t, fz = side ? t : hz - 0.04, gx = side ? hx - 0.09 : t, gz = side ? t : hz - 0.09;
        box(fx, fz, sx, sz, 1, dk(th.sign[0], 0.55), 1.3);
        const [ix2, iz2] = along(1.66, 0.07); box(side ? hx - 0.06 : t, side ? t : hz - 0.06, ix2, iz2, 0.86, th.sign[0], 1.37);
        if (rnd() < 0.5) for (let k = -2; k <= 2; k += 2) { const [wx, wz] = along(0.24, 0.07); box(gx + (side ? 0 : k * 0.3), gz + (side ? k * 0.3 : 0), wx, wz, 0.86, th.sign[1], 1.37); }
        else {
          const dir = rnd() < 0.5 ? 1 : -1, [wx, wz] = along(0.8, 0.07), [hx1, hz1] = along(0.16, 0.07);
          box(gx, gz, wx, wz, 0.16, th.sign[1], 1.72);
          box(gx + (side ? 0 : dir * 0.42), gz + (side ? dir * 0.42 : 0), hx1, hz1, 0.5, th.sign[1], 1.55);
          box(gx + (side ? 0 : dir * 0.58), gz + (side ? dir * 0.58 : 0), hx1, hz1, 0.26, th.sign[1], 1.67);
        }
      } else if (th.banner && n % 6 === 3) {
        // a long cloth banner with a gold bar at the bottom
        const [sx, sz] = along(0.9, 0.06), col = n % 12 === 3 ? [0.2, 0.36, 0.78] : [0.75, 0.2, 0.2];
        box(side ? hx - 0.05 : t, side ? t : hz - 0.05, sx, sz, 2.2, col, 1.4); box(side ? hx - 0.07 : t, side ? t : hz - 0.07, sx, sz, 0.14, [0.9, 0.74, 0.25], 1.4);
      } else if (th.plant && rnd() < 0.75) {
        const px = ix + (side ? 0 : (rnd() - 0.5) * 1.6), pz = iz + (side ? (rnd() - 0.5) * 1.6 : 0);
        if (!free(px, pz, 0.35)) continue;
        if (th.plant === 'weed' || th.plant === 'fern') {
          const g = th.plant === 'fern' ? [0.16, 0.5, 0.2] : [0.36, 0.52, 0.24];
          for (let k = 0; k < 5; k++) { const ox = (rnd() - 0.5) * 0.5, oz = (rnd() - 0.5) * 0.5, h = (th.plant === 'fern' ? 0.45 : 0.22) + rnd() * 0.3; box(px + ox, pz + oz, 0.09, 0.09, h, dk(g, 0.75 + rnd() * 0.5)); }
          if (th.plant === 'fern') box(px, pz, 0.5, 0.5, 0.1, dk(g, 0.8), 0.3);
        } else if (th.plant === 'flower' || th.plant === 'planter') {
          const pot = th.plant === 'planter' ? [0.9, 0.9, 0.94] : [0.62, 0.36, 0.24], fl = [[0.95, 0.35, 0.45], [1, 0.82, 0.25], [0.75, 0.45, 0.95], [1, 1, 1]][(rnd() * 4) | 0];
          box(px, pz, 0.46, 0.46, 0.34, pot); box(px, pz, 0.38, 0.38, 0.05, [0.2, 0.15, 0.1], 0.32);
          box(px, pz, 0.34, 0.34, 0.3, [0.2, 0.52, 0.24], 0.36); box(px + 0.08, pz - 0.06, 0.12, 0.12, 0.1, fl, 0.66); box(px - 0.1, pz + 0.07, 0.1, 0.1, 0.1, fl, 0.62);
        } else if (th.plant === 'snow') {
          box(px, pz, 0.9, 0.7, 0.16, [0.95, 0.97, 1]); box(px + 0.12, pz - 0.05, 0.5, 0.4, 0.14, [1, 1, 1], 0.14); box(px - 0.3, pz + 0.1, 0.07, 0.07, 0.4, [0.7, 0.88, 1], 0, 0.3);
        } else if (th.plant === 'rock') {
          box(px, pz, 0.5, 0.42, 0.26, [0.5, 0.5, 0.53]); box(px + 0.16, pz + 0.1, 0.26, 0.24, 0.16, [0.42, 0.42, 0.46]);
          if (rnd() < 0.4) { box(px - 0.2, pz, 0.04, 0.04, 0.9, [0.7, 0.72, 0.76]); box(px - 0.2, pz, 0.08, 0.08, 0.08, [1, 0.25, 0.2], 0.9, 1); }
        } else if (th.plant === 'neon') {
          const c = rnd() < 0.5 ? [0.3, 1, 0.95] : [1, 0.35, 0.9];
          box(px, pz, 0.36, 0.36, 0.14, [0.1, 0.1, 0.16]); for (let k = 0; k < 3; k++) box(px + (k - 1) * 0.1, pz + (rnd() - 0.5) * 0.2, 0.05, 0.05, 0.3 + rnd() * 0.5, c, 0.14, 0.9);
        }
      }
    }
  };

  // ---------- WHAT'S NEW ----------
  function newsHtml(all) {
    const list = all ? NEWS : NEWS.slice(0, 3);
    return list.map((n) => '<div class="nw"><b>' + esc(n[0]) + '</b><span>' + esc(n[1]) + '</span></div>').join('');
  }
  function newsCard() {
    const free = $('tutCard').classList.contains('hidden');
    show('hubLeft', free); show('newsCard', free && S().newsSeen !== BUILD && !!S().tut);
  }
  function newsOpen() { A.init(); A.play('ui'); $('newsList').innerHTML = newsHtml(true); api.pause(true); show('news', true); newsSeen(); }
  function newsSeen() { if (S().newsSeen !== BUILD) { S().newsSeen = BUILD; TR.save.store(); } show('newsCard', false); }

  // ---------- save codes: carry everything to another device ----------
  const SKIP = ['ownerKey'];   // things that belong to this device and never travel in a code
  function saveCode() { const o = {}; for (const k in S()) if (!SKIP.includes(k)) o[k] = S()[k]; return TR.save.pack(o, 'TRV'); }
  function codeMsg(text, warn) { const el = $('scMsg'); el.textContent = text || ''; el.className = 'lotip' + (warn ? ' warn' : ''); }
  let loadArmed = '';
  function codeLoad(text) {
    const o = TR.save.unpack(text, 'TRV');
    if (!o) { A.play('empty'); loadArmed = ''; codeMsg('That is not a whole save code. Copy all of it and try again.', true); return; }
    if (loadArmed !== text) {
      loadArmed = text; A.play('ui');
      codeMsg('This code has ' + cash(o.money || 0) + ' and ' + (o.botWins | 0) + ' wins. Loading it replaces everything saved on this device. Press LOAD CODE again to do it.', true);
      return;
    }
    const keep = {}; for (const k of SKIP) { delete o[k]; if (k in S()) keep[k] = S()[k]; }
    for (const k in S()) delete S()[k];
    Object.assign(S(), o, keep); TR.save.store(); A.play('buy');
    codeMsg('Loaded. The game starts again with your save...');
    if (!TR.debug.noReload) setTimeout(() => location.reload(), 1200);
  }
  const cash = (n) => '$' + Math.round(n).toLocaleString('en-US');
  function codeOpen() {
    A.init(); A.play('ui'); loadArmed = '';
    $('scOut').value = saveCode(); $('scIn').value = ''; codeMsg('');
    show('settings', false); show('savecode', true);
  }

  // ---------- phone buttons: drag them where you like, and pick their size ----------
  const TB = ['tFire', 'tAim', 'tJump', 'tReload', 'tSlide', 'tDrive', 'tStrike', 'tHook', 'tDash', 'tDuel', 'tFlare'];
  function touchApply() {
    const t = S().tb || {}, pos = t.pos || {}, size = TR.clamp(+t.size || 1, 0.7, 1.5), w = window.innerWidth, h = window.innerHeight, flip = S().lefty ? -1 : 1;   // (left-handed: the whole layout is mirrored, and so is what you dragged)
    for (const id of TB) {
      const el = $(id); if (!el) continue;
      const p = pos[id];
      el.style.setProperty('--dx', (p ? p[0] * w * flip : 0).toFixed(1) + 'px'); el.style.setProperty('--dy', (p ? p[1] * h : 0).toFixed(1) + 'px'); el.style.setProperty('--bs', size);
    }
  }
  function leftyApply() {
    const on = !!S().lefty; document.body.classList.toggle('lefty', on);
    const b = $('setLefty'); if (b) b.textContent = 'LEFT-HANDED: ' + (on ? 'ON' : 'OFF');
    // the lines that say which thumb does what
    const hp = $('help'); if (hp && /thumb moves/.test(hp.textContent)) hp.textContent = (on ? 'Right thumb moves \u00b7 Drag the left side to look' : 'Left thumb moves \u00b7 Drag the right side to look');
    document.querySelectorAll('.tp').forEach((el) => {
      if (!el._tp) el._tp = el.innerHTML;
      const h = on ? el._tp.replace('Left thumb moves. Drag the right side of the screen to look around.', 'Right thumb moves. Drag the left side of the screen to look around.').replace('Buttons on the right shoot, aim, jump, reload and slide.', 'Buttons on the left shoot, aim, jump, reload and slide.') : el._tp;
      if (el.innerHTML !== h) el.innerHTML = h;
    });
    touchApply();
  }
  let drag = null;
  function touchEdit(on) {
    const G = TR.G;
    G.tedit = on; document.body.classList.toggle('tedit', on); show('tedit', on);
    if (on) { $('teSize').value = (S().tb && S().tb.size) || 1; $('teSizeN').textContent = Math.round($('teSize').value * 100) + '%'; }
    else { drag = null; TR.save.store(); }
  }
  function touchInit() {
    const start = (e) => {
      if (!TR.G.tedit) return;
      const el = e.target.closest ? e.target.closest('.tb') : null;
      if (!el || !TB.includes(el.id)) return;
      e.preventDefault(); e.stopPropagation();
      const t = S().tb = S().tb || {}; t.pos = t.pos || {};
      const p = t.pos[el.id] || [0, 0];
      drag = { el, id: e.pointerId, x: e.clientX, y: e.clientY, px: p[0], py: p[1], r: el.getBoundingClientRect() };
    };
    const move = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      e.preventDefault();
      const w = window.innerWidth, h = window.innerHeight, r = drag.r;
      // the button may not leave the screen
      const dx = TR.clamp(e.clientX - drag.x, -r.left, w - r.right), dy = TR.clamp(e.clientY - drag.y, 44 - r.top, h - r.bottom);
      S().tb.pos[drag.el.id] = [drag.px + (S().lefty ? -dx : dx) / w, drag.py + dy / h]; touchApply();
    };
    const end = (e) => { if (drag && e.pointerId === drag.id) { drag = null; TR.save.store(); } };
    document.addEventListener('pointerdown', start, true); document.addEventListener('pointermove', move, true);
    document.addEventListener('pointerup', end, true); document.addEventListener('pointercancel', end, true);
    $('teSize').oninput = (e) => { const t = S().tb = S().tb || {}; t.size = parseFloat(e.target.value) || 1; $('teSizeN').textContent = Math.round(t.size * 100) + '%'; touchApply(); };
    $('teReset').onclick = () => { A.play('ui'); delete S().tb; $('teSize').value = 1; $('teSizeN').textContent = '100%'; touchApply(); TR.save.store(); };
    $('teDone').onclick = () => { A.play('ui'); touchEdit(false); api.settings(); };
    window.addEventListener('resize', touchApply);
    touchApply();
  }

  // ---------- online rooms: mute a player, or report one to the player who made the room ----------
  const muted = {}, reported = {};
  const Mod = {
    isMuted(pid) { return !!muted[pid]; },
    mutedName(name) { const r = TR.Net.room, p = r && Array.isArray(r.players) ? r.players.find((q) => q && q.name === name) : null; return !!(p && muted[p.pid]); },
    clear() { for (const k in muted) delete muted[k]; for (const k in reported) delete reported[k]; },
    // the two small buttons next to a player's name
    btns(p) {
      if (!p || p.pid === TR.Net.pid) return '';
      return '<span class="pm"><button data-mute="' + (p.pid | 0) + '">' + (muted[p.pid] ? 'UNMUTE' : 'MUTE') + '</button><button data-rep="' + (p.pid | 0) + '"' + (reported[p.pid] ? ' disabled' : '') + '>' + (reported[p.pid] ? 'REPORTED' : 'REPORT') + '</button></span>';
    },
    click(e) {
      const b = e.target.closest ? e.target.closest('button') : null;
      if (!b || (!b.dataset.mute && !b.dataset.rep)) return false;
      const Net = TR.Net, pid = +(b.dataset.mute || b.dataset.rep), pl = Net.room && Net.room.players.find((q) => q.pid === pid);
      if (!pl) return true;
      A.init(); A.play('ui');
      if (b.dataset.mute) {
        if (muted[pid]) delete muted[pid]; else muted[pid] = 1;
        Net.voiceMute(pid, !!muted[pid]);
        api.note(muted[pid] ? 'You muted ' + pl.name + ': you will not see their chat or hear their voice.' : 'You unmuted ' + pl.name + '.');
      } else if (!reported[pid]) {
        reported[pid] = 1; if (!muted[pid]) { muted[pid] = 1; Net.voiceMute(pid, true); }
        Net.report(pid);
        if (!Net.isHost) api.note('You reported ' + pl.name + ' and muted them. ' + (pid === 1 ? 'They made this room, so nobody can remove them: you can leave the room at any time.' : 'If enough players report them, they are removed from the room.'));
      }
      api.roster();
      return true;
    },
    // the list in the pause menu during an online match
    pauseHtml() {
      const Net = TR.Net, r = Net.room;
      if (!Net.on || !r || !Array.isArray(r.players)) return '';
      const others = r.players.filter((p) => p && p.pid !== Net.pid);
      if (!others.length) return '';
      return '<h2>Players</h2>' + others.map((p) => '<div class="pl">' + esc(p.name) + this.btns(p) + '</div>').join('');
    }
  };

  // ---------- wiring ----------
  let api = { pause() {}, note() {}, roster() {} };
  const Pol = TR.Pol = {
    BUILD, Ann, Mod, tune, shadows, touchApply, autoLang, canInstall,
    // every frame in the lobby
    hud() { newsCard(); },
    langBtns() {
      const box = $('setLang'); if (!box) return;
      box.innerHTML = LANGS.map((l) => '<button data-v="' + l.id + '"' + (langCur() === l.id ? ' class="on"' : '') + ' data-notr>' + esc(l.name) + '</button>').join('');
    },
    settings() {
      const sv = S().sfxVol >= 0 ? S().sfxVol : 1, av = Ann.vol();
      $('setSfx').value = sv; $('setSfxN').textContent = Math.round(sv * 100) + '%';
      $('setAnn').value = av; $('setAnnN').textContent = Math.round(av * 100) + '%';
      show('setTouchRow', TR.input.touch); show('setInstall', canInstall());
      leftyApply(); this.langBtns();
    },
    pausePlayers() { const el = $('pausePlayers'); if (!el) return; const h = Mod.pauseHtml(); if (el._h !== h) { el._h = h; el.innerHTML = h; } el.classList.toggle('hidden', !h); },
    // game.js calls this once, when everything else is ready. a = the few things this file needs from it.
    init(a) {
      api = a;
      A.sfxVol = S().sfxVol >= 0 ? S().sfxVol : 1;
      $('setSfx').oninput = (e) => { S().sfxVol = parseFloat(e.target.value); A.init(); A.setSfx(S().sfxVol); TR.save.store(); $('setSfxN').textContent = Math.round(S().sfxVol * 100) + '%'; };
      $('setSfx').onchange = () => A.play('rifle');
      $('setAnn').oninput = (e) => { S().annVol = parseFloat(e.target.value); TR.save.store(); $('setAnnN').textContent = Math.round(S().annVol * 100) + '%'; };
      $('setAnn').onchange = () => { A.init(); Ann.last = ''; Ann.say('Round one'); };
      $('setLang').onclick = (e) => {
        const b = e.target.closest('button'); if (!b) return;
        A.init(); A.play('ui');
        const id = b.dataset.v;
        if (id === 'en' && !TR.Lang) { S().lang = 'en'; TR.save.store(); this.langBtns(); return; }   // (English, and nothing was ever translated)
        langLoad(() => { TR.Lang.set(id); this.langBtns(); });
      };
      $('setCode').onclick = codeOpen;
      $('setInstall').onclick = installGo;
      $('setLefty').onclick = () => { S().lefty = S().lefty ? 0 : 1; TR.save.store(); A.init(); A.play('ui'); leftyApply(); };
      leftyApply();
      $('setMove').onclick = () => { A.play('ui'); show('settings', false); touchEdit(true); };   // (the game already waits behind the settings)
      $('scCopy').onclick = () => {
        const el = $('scOut'); el.focus(); el.select();
        const done = () => { A.play('buy'); codeMsg('Copied. Keep the code to yourself: anyone who has it gets a copy of your save.'); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(el.value).then(done, () => { try { document.execCommand('copy'); done(); } catch (x) { codeMsg('Select the code and copy it yourself.', true); } });
        else { try { document.execCommand('copy'); done(); } catch (x) { codeMsg('Select the code and copy it yourself.', true); } }
      };
      $('scFile').onclick = () => {
        try {
          const a2 = document.createElement('a'); a2.href = URL.createObjectURL(new Blob([$('scOut').value], { type: 'text/plain' })); a2.download = 'trigger-rivals-save.txt';
          document.body.appendChild(a2); a2.click(); setTimeout(() => { URL.revokeObjectURL(a2.href); a2.remove(); }, 500);
          A.play('buy'); codeMsg('Saved as trigger-rivals-save.txt.');
        } catch (x) { codeMsg('This browser cannot save a file here. Use COPY CODE instead.', true); }
      };
      $('scLoad').onclick = () => codeLoad($('scIn').value.trim());
      $('scPick').onclick = () => $('scFileIn').click();
      $('scFileIn').onchange = (e) => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        const rd = new FileReader(); rd.onload = () => { $('scIn').value = String(rd.result || '').trim(); loadArmed = ''; codeLoad($('scIn').value); }; rd.readAsText(f); e.target.value = '';
      };
      $('scIn').addEventListener('keydown', (e) => e.stopPropagation()); $('scOut').addEventListener('keydown', (e) => e.stopPropagation());
      $('scDone').onclick = () => { A.play('ui'); show('savecode', false); api.settings(); };
      // what's new and feedback
      $('newsHead').innerHTML = newsHtml(false);
      const stop = (el) => el.addEventListener('mousedown', (e) => e.stopPropagation());
      ['newsMore', 'newsOk', 'hubNews', 'hubFeedback'].forEach((id) => stop($(id)));
      $('newsMore').onclick = newsOpen; $('newsOk').onclick = () => { A.init(); A.play('ui'); newsSeen(); };
      $('hubNews').onclick = () => { if (TR.G.inMatch && TR.G.phase === 'hub' && !TR.G.paused) newsOpen(); };
      $('newsDone').onclick = () => { A.play('ui'); show('news', false); api.pause(false); };
      const fbOpen = () => { A.init(); A.play('ui'); show('news', false); api.pause(true); show('fb', true); };
      $('hubFeedback').onclick = () => { if (TR.G.inMatch && TR.G.phase === 'hub' && !TR.G.paused) fbOpen(); };
      $('newsFb').onclick = fbOpen;
      $('fbGo').onclick = () => { A.play('ui'); try { window.open(ITCH + '#comments', '_blank', 'noopener'); } catch (x) { /* blocked: the address is on the screen */ } };
      $('fbDone').onclick = () => { A.play('ui'); show('fb', false); api.pause(false); };
      $('fbUrl').textContent = ITCH.replace('https://', '');
      if (/poki/i.test(location.hostname)) { show('hubFeedback', false); show('newsFb', false); }   // (that site does not allow links to other sites)
      // mute and report buttons, wherever a list of players is shown
      ['roomB', 'roomR', 'pausePlayers'].forEach((id) => $(id).addEventListener('click', (e) => { if (Mod.click(e)) Pol.pausePlayers(); }));
      touchInit();
      if (S().lang && S().lang !== 'en') langLoad(() => TR.Lang.init());
      else if (!S().lang) {
        // nobody has picked a language on this device yet: take the device's own, and say how to change it
        let want = null; try { want = autoLang(navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language]); } catch (x) { /* not told */ }
        if (want) langLoad(() => { TR.Lang.set(want); this.langBtns(); const l = LANGS.find((x) => x.id === want); setTimeout(() => api.modal(l.name, 'Change the language in SETTINGS.'), 900); });
      }
      // a save that was changed outside the game
      if (TR.save.restored) setTimeout(() => api.modal('SAVE RESTORED', 'Your save had been changed outside the game, so the copy from your last visit was loaded.'), 600);
      else if (TR.save.lost) setTimeout(() => api.modal('SAVE RESET', 'Your save could not be read, so the game started a new one.'), 600);
    },
    // the loading screen goes once the lobby is on screen
    ready() { this.readyAt = performance.now(); const el = $('boot'); if (!el) return; el.classList.add('gone'); setTimeout(() => el.remove(), 450); }
  };
})();
