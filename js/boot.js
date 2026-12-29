// Trigger Rivals - a tip on the loading screen. It is its own small file so that it shows while the big files are still on their way.
(function () {
  'use strict';
  var el = document.getElementById('bootTip'); if (!el) return;
  var touch = false;
  try { touch = ('ontouchstart' in window) && window.matchMedia && window.matchMedia('(pointer: coarse)').matches; } catch (e) { /* an old browser */ }
  var both = ['Win matches to earn money for skins, wraps and charms.', 'Step on the gold pad in the middle of the lobby to play ALL IN ONE.',
    'Walk into a gate in the lobby to pick a game mode.', 'A knocked-out player is back next round.', 'Try your weapons on the shooting range before a match.',
    'Three knockouts in a row earn a radar scan.', 'You can play with friends: make an online room and share the code.'];
  var keys = ['Press V to dash. In the air it works once per jump.', 'Jump at a wall and press Space again to wall jump.', 'Hold forward at a ledge to climb it.',
    'Hold Q and press A or D to peek round a corner.', 'Press M in the lobby to pick your weapons.', 'Hold B to open the emote wheel.',
    'Press Z to ping a spot for your team.', 'Press C while you run to slide.', 'You can change every key in SETTINGS.'];
  var taps = ['Push the stick far up to sprint.', 'Drag the other side of the screen to look around.', 'You can move the buttons: SETTINGS, then MOVE BUTTONS.',
    'Left-handed? Swap the stick and the buttons in SETTINGS.', 'Turn your phone sideways to play.'];
  var list = both.concat(touch ? taps : keys);
  var b = document.createElement('b'); b.textContent = 'TIP';
  el.appendChild(b); el.appendChild(document.createTextNode(list[Math.floor(Math.random() * list.length)]));
})();
