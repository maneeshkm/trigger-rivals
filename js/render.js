// Trigger Rivals - renderer: a small WebGL2 engine that draws everything as shaded boxes
(function () {
  'use strict';
  const TR = window.TR, M = TR.M;
  const STRIDE = 21; // 16 matrix + 4 colour (rgb + glow) + 1 alpha
  const MAX_OP = 6000, MAX_BL = 3000, MAX_VM = 420, MAX_SH = 160, MAX_GL = 800, MAX_LT = 4;
  const R = TR.R = { ok: false, width: 1, height: 1, WEAPON_ROWS: 210, shadows: true, low: false, soft: false, shadowR: 48, shadowSize: 2048, fx: true, shadowC: null, near: 0.08, far: 320, lights: 4 };   // lights: how many flashes (explosions, gun fire) may light the world at once   // low: lighter drawing for phones; shadowR: how wide the shadows reach // WEAPON_ROWS: how many chunky pixels tall the weapon layer is

  let gl, canvas, prog, U, skyProg, SU, cubeVBO, skyVAO;
  const stat = { vao: null, buf: null, n: 0 };
  // each kind of moving thing has its own buffer, sent to the graphics card once a frame (sending one buffer twice in a frame is slow)
  const dynOp = { vao: null, buf: null }, dynBl = { vao: null, buf: null }, dynVm = { vao: null, buf: null }, dynSh = { vao: null, buf: null }, dynGl = { vao: null, buf: null };
  const op = new Float32Array(STRIDE * MAX_OP), bl = new Float32Array(STRIDE * MAX_BL), vm = new Float32Array(STRIDE * MAX_VM), sh = new Float32Array(STRIDE * MAX_SH), gls = new Float32Array(STRIDE * MAX_GL);
  let opN = 0, blN = 0, vmN = 0, shN = 0, glN = 0;
  const lts = [], ltPos = new Float32Array(4 * MAX_LT), ltCol = new Float32Array(3 * MAX_LT);
  const proj = M.create(), view = M.create(), vp = M.create(), vmProj = M.create();

  const VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in mat4 iModel;
layout(location=6) in vec4 iColor;
layout(location=7) in float iAlpha;
uniform mat4 uVP;
out vec3 vN; out vec3 vW; out vec4 vColor; out float vAlpha; out vec3 vLocal; out vec3 vLN; out vec3 vScale; out vec3 vAx; out vec3 vAy; out vec3 vAz;
void main(){
  vec4 w = iModel * vec4(aPos, 1.0);
  vW = w.xyz;
  vN = mat3(iModel) * aNormal;
  vColor = iColor; vAlpha = iAlpha; vLocal = aPos; vLN = aNormal;
  vScale = vec3(length(iModel[0].xyz), length(iModel[1].xyz), length(iModel[2].xyz));
  vAx = iModel[0].xyz / max(vScale.x, 1e-5); vAy = iModel[1].xyz / max(vScale.y, 1e-5); vAz = iModel[2].xyz / max(vScale.z, 1e-5);
  gl_Position = uVP * w;
}`;

  const FS = `#version 300 es
precision highp float;
in vec3 vN; in vec3 vW; in vec4 vColor; in float vAlpha; in vec3 vLocal; in vec3 vLN; in vec3 vScale; in vec3 vAx; in vec3 vAy; in vec3 vAz;
uniform vec3 uSun, uSunCol, uAmb, uFog, uCam;
uniform float uFogD, uGrid, uNoFog, uShadowOn, uTexel, uQ, uGun;
uniform vec4 uLP[4]; uniform vec3 uLC[4]; uniform int uLN;
uniform mat4 uLVP;
uniform highp sampler2DShadow uShadow;
uniform lowp sampler3D uNoise;
uniform mediump sampler2DArray uTex;
uniform float uTexOn; uniform vec3 uTexAvg[6];
uniform vec3 uSky; uniform float uFx;
out vec4 o;
// How much sun reaches a point: looked up in a picture of the world taken from the sun.
float sunlight(vec3 w, vec3 n){
  vec4 p = uLVP * vec4(w + n * 0.06, 1.0);
  vec3 q = p.xyz * 0.5 + 0.5;
  if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0 || q.z > 1.0) return 1.0;
  float z = q.z - 0.0005;
  if (uQ < 1.5) return texture(uShadow, vec3(q.xy, z));
  // four soft lookups make the shadow edge smoother (only when the computer has speed to spare)
  vec2 e = vec2(uTexel * 0.8, -uTexel * 0.8);
  return (texture(uShadow, vec3(q.xy + e.xx, z)) + texture(uShadow, vec3(q.xy + e.xy, z)) + texture(uShadow, vec3(q.xy + e.yx, z)) + texture(uShadow, vec3(q.xy + e.yy, z))) * 0.25;
}
// Smooth random blotches, used to make flat colours look like worn concrete, metal or cloth.
// They come from a small block of random numbers made once when the game starts, which is much cheaper than working them out per pixel.
float noise(vec3 x){ return texture(uNoise, x * 0.03125).r; }
void main(){
  vec3 n = normalize(vN);
  vec3 base = vColor.rgb;
  float world = step(0.5, uGrid);
  float metal = 0.0, wood = 0.0, rnd = 0.0, bh = 0.5, bump = 0.0;
  if (uGun < 0.5 && vAlpha > 1.5) {
    // A round thing in the world: 2 = a cylinder lying along its length, 3 = a ball (or an egg), 4 = a cylinder standing up.
    // The box is only its outline: follow the line of sight from this spot on the box to where it meets the round shape inside.
    rnd = 1.0;
    vec3 sc = vScale, q0 = vLocal * vScale, vd = normalize(vW - uCam), dd = vec3(dot(vd, vAx), dot(vd, vAy), dot(vd, vAz)), ln = vLN, nl;
    if (vAlpha > 4.5) { sc = sc.zyx; q0 = q0.zyx; dd = dd.zyx; ln = ln.zyx; }
    else if (vAlpha > 3.5) { sc = sc.xzy; q0 = q0.xzy; dd = dd.xzy; ln = ln.xzy; }
    if (vAlpha > 2.5 && vAlpha < 3.5) {
      vec3 rad = sc * 0.5, qa = q0 / rad, da = dd / rad;
      float aa = dot(da, da), bb = 2.0 * dot(qa, da), cc = dot(qa, qa) - 1.0, disc = bb * bb - 4.0 * aa * cc;
      if (disc < 0.0) discard;
      float tt = (-bb - sqrt(disc)) / (2.0 * aa);
      if (tt < -0.001) discard;
      nl = normalize((q0 + dd * tt) / (rad * rad));
    } else {
      vec2 rad = sc.xy * 0.5, qa = q0.xy / rad, da = dd.xy / rad;
      float cc = dot(qa, qa) - 1.0;
      if (cc <= 0.0) nl = ln;
      else {
        float aa = dot(da, da), bb = 2.0 * dot(qa, da), disc = bb * bb - 4.0 * aa * cc;
        if (aa < 1e-9 || disc < 0.0) discard;
        float tt = (-bb - sqrt(disc)) / (2.0 * aa);
        vec3 hit = q0 + dd * tt;
        if (tt < 0.0 || abs(hit.z) > sc.z * 0.5) discard;
        nl = normalize(vec3(hit.xy / (rad * rad), 0.0));
      }
    }
    if (vAlpha > 4.5) nl = nl.zyx; else if (vAlpha > 3.5) nl = nl.xzy;
    n = normalize(vAx * nl.x + vAy * nl.y + vAz * nl.z);
  }
  if (uGun > 0.5) {
    // The weapon in your hands. Its edges are rounded off: near an edge the surface leans towards the next side, so light rolls round it.
    vec3 dl = (0.5 - abs(vLocal)) * vScale;
    vec3 inF = 1.0 - abs(vLN);
    float small = min(mix(1.0, vScale.x, inF.x), min(mix(1.0, vScale.y, inF.y), mix(1.0, vScale.z, inF.z)));
    float rr = clamp(small * 0.3, 0.0012, 0.008);
    vec3 lean = sign(vLocal) * (1.0 - smoothstep(0.0, rr, dl)) * inF;
    vec3 nl = normalize(vLN + lean * 1.1);
    if (vAlpha > 1.5) {
      // A round part: a real cylinder inside its box. Follow the line of sight from this spot on the box to where it meets the cylinder.
      vec3 q0 = vLocal * vScale, vd = normalize(vW - uCam), dd = vec3(dot(vd, vAx), dot(vd, vAy), dot(vd, vAz));
      vec2 rad = vScale.xy * 0.5, qa = q0.xy / rad, da = dd.xy / rad;
      float cc = dot(qa, qa) - 1.0;
      if (cc <= 0.0) nl = vLN;   // the flat round end
      else {
        float aa = dot(da, da), bb = 2.0 * dot(qa, da), disc = bb * bb - 4.0 * aa * cc;
        if (aa < 1e-9 || disc < 0.0) discard;
        float tt = (-bb - sqrt(disc)) / (2.0 * aa);
        vec3 hit = q0 + dd * tt;
        if (tt < 0.0 || abs(hit.z) > vScale.z * 0.5) discard;
        nl = normalize(vec3(hit.xy / (rad * rad), 0.0));
      }
    }
    n = normalize(vAx * nl.x + vAy * nl.y + vAz * nl.z);
    // What it is made of, told from its colour: greys and blacks are metal, browns are wood, the rest is paint.
    float hi = max(base.r, max(base.g, base.b)), lo = min(base.r, min(base.g, base.b));
    metal = 1.0 - smoothstep(0.05, 0.2, hi - lo);
    wood = step(base.b + 0.04, base.g) * step(base.g + 0.04, base.r) * step(hi, 0.75) * (1.0 - metal);
    // fine lines along the longest side: brushed metal, or the grain of wood
    vec3 q = vLocal * vScale;
    vec3 st = vScale.z >= vScale.x && vScale.z >= vScale.y ? vec3(q.x * 90.0, q.y * 90.0, q.z * 4.0) : vScale.x >= vScale.y ? vec3(q.x * 4.0, q.y * 90.0, q.z * 90.0) : vec3(q.x * 90.0, q.y * 4.0, q.z * 90.0);
    float line = noise(st * 4.0);
    base *= mix(1.0, 0.86 + 0.28 * line, max(metal * 0.6, wood) * (1.0 - vColor.a));
    if (wood > 0.5) base *= 0.82 + 0.3 * noise(st * 0.9);
  }
  if (world > 0.5 && n.y > 0.9) {
    float c = mod(floor(vW.x * 0.5) + floor(vW.z * 0.5), 2.0);
    base *= mix(0.92, 1.0, c);
  }
  // Real photos (build 60): sand, rock, grass, planks, metal and concrete. The colour of a thing picks its photo; the photo
  // only adds its light and dark detail, so every map keeps its own colours.
  if (uTexOn > 0.5 && uGun < 0.5 && uNoFog < 0.5) {
    float h2 = max(base.r, max(base.g, base.b)), sat = h2 - min(base.r, min(base.g, base.b)), layer = -1.0;
    if (world > 0.5) {
      if (base.b > base.r + 0.03 && base.b >= base.g) layer = -1.0;                       // water and blue paint stay as they are
      else if (sat < 0.09) layer = h2 < 0.42 ? 1.0 : 5.0;                                  // dark grey is rock, light grey is concrete
      else if (base.g > base.r + 0.02 && base.g > base.b) layer = 2.0;                     // green is grass
      else if (base.r >= base.g && base.g > base.b) layer = (h2 > 0.62 && base.g > base.r * 0.72) ? 0.0 : 3.0;   // pale yellow is sand, brown is planks
    } else layer = (base.r > base.g + 0.04 && base.g > base.b + 0.04 && h2 < 0.75 && sat > 0.1) ? 3.0 : 4.0;      // things that move: wood or metal
    if (layer > -0.5) {
      vec3 tq = world > 0.5 ? vW * 0.3 : vLocal * vScale * 0.9, an = world > 0.5 ? abs(n) : abs(vLN);
      vec2 uv = an.y > an.x && an.y > an.z ? tq.xz : an.x > an.z ? tq.zy : tq.xy;
      vec3 tx = texture(uTex, vec3(uv, layer)).rgb / uTexAvg[int(layer)];
      base *= mix(vec3(1.0), tx, (world > 0.5 ? 0.9 : 0.4) * (1.0 - vColor.a));
      bh = dot(tx, vec3(0.333)); bump = (world > 0.5 ? 0.05 : 0.018) * (1.0 - vColor.a) * (1.0 - rnd);
    }
  }
  // surface texture: the world uses its place in the world, moving things their own shape so it travels with them
  if (uNoFog < 0.5) {
    vec3 tp = world > 0.5 ? vW : vLocal * vScale * 2.0;
    float t = noise(tp * 1.4) * 0.5 + noise(tp * 6.0) * 0.32;
    if (uQ > 0.5) t += noise(tp * 23.0) * 0.18; else t += 0.09;
    base *= mix(1.0, 0.84 + 0.3 * t, mix(0.45, 1.0, world) * (1.0 - vColor.a));
  }
  // The photo's light and dark also stand for high and low: the surface is tipped a little so light catches every bump (build 63).
  if (uQ > 0.5 && uFx > 0.5) {
    vec3 dpx = dFdx(vW), dpy = dFdy(vW);
    float hx = dFdx(bh), hy = dFdy(bh);
    vec3 r1 = cross(dpy, n), r2 = cross(n, dpx);
    float det = dot(dpx, r1);
    if (bump > 0.0 && abs(det) > 1e-12) n = normalize(abs(det) * n - bump * sign(det) * (hx * r1 + hy * r2));
  }
  // box edges and corners sit a little in the dark
  vec3 dE = (0.5 - abs(vLocal)) * vScale + abs(vLN) * 100.0;
  float m = min(dE.x, min(dE.y, dE.z));
  float edge = smoothstep(0.0, 0.07, m);
  float hemi = 0.5 + 0.5 * n.y;
  // only sides that face the sun need to ask whether something is in the way
  float d = max(dot(n, uSun), 0.0), sh = 1.0;
  if (uShadowOn > 0.5 && d > 0.0) { sh = sunlight(vW, n); d *= sh; }
  // light from the sky is a little blue from above and a little warm where it bounces up off the ground
  vec3 skyT = mix(vec3(1.0), uSky / max(max(uSky.r, max(uSky.g, uSky.b)), 0.25), 0.28 * uFx);
  vec3 ambC = uAmb * (0.56 + 0.44 * hemi) * mix(mix(vec3(1.0), vec3(1.04, 0.98, 0.9), uFx), skyT, hemi);
  vec3 lit = base * (ambC + uSunCol * d * 1.25);
  // walls get darker where they meet the ground
  if (world > 0.5 && abs(n.y) < 0.5) lit *= mix(0.8, 1.0, smoothstep(0.0, 0.8, vW.y));
  lit *= mix(0.8, 1.0, max(edge, max(uGun, rnd)));
  // a soft shine where the sun bounces towards your eye
  if (uNoFog < 0.5 && d > 0.0) { vec3 h = normalize(normalize(uCam - vW) + uSun); lit += uSunCol * pow(max(dot(n, h), 0.0), 40.0) * mix(0.16, 0.3, uFx) * sh; }
  // looked at from a low angle every surface mirrors a little of the sky, as real floors and walls do
  if (uFx > 0.5 && uNoFog < 0.5 && uGun < 0.5) { float fr = pow(1.0 - max(dot(n, normalize(uCam - vW)), 0.0), 5.0); lit += uFog * fr * 0.2 * (1.0 - vColor.a); }
  // a flash close by (an explosion, gun fire) lights up what is around it for a moment
  for (int i = 0; i < 4; i++) {
    if (i >= uLN) break;
    vec3 dl = uLP[i].xyz - vW;
    float q = 1.0 - dot(dl, dl) / (uLP[i].w * uLP[i].w);
    if (q > 0.0) lit += base * uLC[i] * q * q * (0.45 + 0.55 * max(dot(n, normalize(dl)), 0.0));
  }
  if (uGun > 0.5) {
    // light for the weapon: a shine from the sun, a soft light from the other side, the sky mirrored in the metal, and a bright rim
    vec3 V = normalize(uCam - vW), h = normalize(V + uSun), rf = reflect(-V, n);
    vec3 lightC = uAmb * 0.6 + uSunCol * 0.7;
    float gloss = mix(0.35, 1.0, metal) * (1.0 - wood * 0.6);
    lit += lightC * pow(max(dot(n, h), 0.0), mix(26.0, 70.0, metal)) * 0.55 * gloss;
    lit += base * uAmb * max(dot(n, normalize(vec3(-0.6, 0.15, 0.3))), 0.0) * 0.35;
    lit += mix(uAmb * 0.35, lightC, smoothstep(-0.2, 0.9, rf.y)) * (0.05 + 0.2 * base) * metal;
    lit += lightC * pow(1.0 - max(dot(n, V), 0.0), 3.0) * 0.14 * gloss;
  }
  lit = mix(lit, base * 1.25, vColor.a);
  float dist = length(vW - uCam);
  float f = (1.0 - exp(-dist * dist * uFogD * uFogD)) * (1.0 - uNoFog);
  o = vec4(mix(lit, uFog, f), min(vAlpha, 1.0));
}`;

  const SKY_VS = `#version 300 es
out vec2 v;
void main(){
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  v = p * 2.0 - 1.0;
  gl_Position = vec4(v, 0.0, 1.0);
}`;
  const SKY_FS = `#version 300 es
precision highp float;
in vec2 v;
uniform vec3 uTop, uHor, uF, uR, uU, uSun, uSunCol;
uniform float uDisc, uCloud, uT;
uniform lowp sampler3D uNoise;
out vec4 o;
// smooth random blotches (the corners of each random square are blended with a soft curve, so no squares show)
float sn(vec2 q, float z){ vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return texture(uNoise, vec3((i + f + 0.5) / 32.0, z)).r; }
void main(){
  vec3 dir = normalize(uF + uR * v.x + uU * v.y);
  float y = dir.y;
  vec3 c = mix(uHor, uTop, smoothstep(0.0, 0.7, y));
  c = mix(c, uHor * 0.75, smoothstep(0.0, 0.5, -y));
  // the sun: a bright disc with a soft glow around it
  float s = max(dot(dir, uSun), 0.0);
  // thin high clouds that drift slowly (build 63)
  if (uCloud > 0.0 && y > 0.02) {
    vec2 p = dir.xz / (y + 0.14) + uT * vec2(0.008, 0.004);
    float n1 = sn(p * 1.6, 0.37), n2 = sn(p * 4.1 + 9.7, 0.71), n3 = sn(p * 11.0, 0.13), n4 = sn(p * 27.0, 0.55);
    float cv = smoothstep(0.5, 0.78, n1 * 0.5 + n2 * 0.27 + n3 * 0.15 + n4 * 0.08) * smoothstep(0.02, 0.22, y) * uCloud;
    vec3 cc = uHor * 0.72 + vec3(0.5) * dot(uHor, vec3(0.333)) + uSunCol * pow(s, 5.0) * 0.25;
    c = mix(c, cc, cv * 0.7);
  }
  c += (uSunCol + 0.35) * uDisc * (smoothstep(0.9990, 0.9995, s) * 0.9 + pow(s, 180.0) * 0.45 + pow(s, 12.0) * 0.14);
  o = vec4(c, 1.0);
}`;
  // Shadows: the world is first drawn from the sun's point of view, keeping only how far away everything is.
  const SHADOW_VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=2) in mat4 iModel;
uniform mat4 uVP;
void main(){
  // clouds and other things high in the sky cast no shadow
  gl_Position = iModel[3].y > 22.0 ? vec4(2.0, 2.0, 2.0, 1.0) : uVP * (iModel * vec4(aPos, 1.0));
}`;
  const SHADOW_FS = `#version 300 es
precision mediump float;
void main(){}`;
  let noiseTex = null;
  function makeNoise() {
    const N = 32, d = new Uint8Array(N * N * N);
    let s = 20261223;
    for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; d[i] = s >>> 24; }
    noiseTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_3D, noiseTex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, N, N, N, 0, gl.RED, gl.UNSIGNED_BYTE, d);
    gl.generateMipmap(gl.TEXTURE_3D);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.REPEAT); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.REPEAT);
    gl.bindTexture(gl.TEXTURE_3D, null);
  }
  let shProg, ShU, shFbo = null, shTex = null, shSize = 0, shOk = false;
  let shBaseFbo = null, shBaseTex = null, shKey = '', statVer = 0;   // the map's own shadows are drawn once and kept
  const lightV = M.create(), lightP = M.create(), lightVP = M.create();
  function shadowTarget(size) {
    if (size === shSize) return;
    shSize = size; shOk = false;
    shKey = '';
    if (!shFbo) { shFbo = gl.createFramebuffer(); shTex = gl.createTexture(); shBaseFbo = gl.createFramebuffer(); shBaseTex = gl.createTexture(); }
    shOk = true;
    for (const [fbo, tex, cmp] of [[shFbo, shTex, true], [shBaseFbo, shBaseTex, false]]) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, cmp ? gl.LINEAR : gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, cmp ? gl.LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (cmp) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) shOk = false;
    }
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  // Draw the shadow picture for this frame. Returns false when shadows are off or not possible here.
  function shadowPass(env) {
    if (!R.shadows) return false;
    shadowTarget(R.low ? 1024 : R.shadowSize);
    if (!shOk) return false;
    const s = env.sun, sl = Math.hypot(s[0], s[1], s[2]) || 1, sx = s[0] / sl, sy = s[1] / sl, sz = s[2] / sl, r = R.shadowR, far = 120;
    // (on a very big map the shadow picture follows the camera: shadowC is its middle)
    const cx = R.shadowC ? R.shadowC[0] : 0, cz = R.shadowC ? R.shadowC[1] : 0;
    M.view(lightV, cx + sx * far, 3 + sy * far, cz + sz * far, Math.atan2(sx, sz), -Math.asin(sy));
    const n = far - r - 30, f = far + r + 6;
    lightP.fill(0); lightP[0] = 1 / r; lightP[5] = 1 / r; lightP[10] = -2 / (f - n); lightP[14] = -(f + n) / (f - n); lightP[15] = 1;
    M.mul(lightVP, lightP, lightV);
    gl.viewport(0, 0, shSize, shSize);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    gl.useProgram(shProg);
    gl.uniformMatrix4fv(ShU.uVP, false, lightVP);
    // the map never moves, so its shadows are drawn once and kept; each frame starts from that copy
    const key = statVer + '|' + shSize + '|' + r + '|' + cx + '|' + cz + '|' + sx.toFixed(4) + '|' + sy.toFixed(4) + '|' + sz.toFixed(4);
    if (key !== shKey) {
      shKey = key;
      gl.bindFramebuffer(gl.FRAMEBUFFER, shBaseFbo);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.bindVertexArray(stat.vao);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, stat.n);
    }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, shBaseFbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, shFbo);
    gl.blitFramebuffer(0, 0, shSize, shSize, 0, 0, shSize, shSize, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, shFbo);
    // then the things that move (players, crates of loot, grenades) are added on top
    drawDyn(dynOp, opN);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return true;
  }

  // (Until build 45 the weapon in your hands was pixelated: drawn on a small picture and stretched. It is drawn sharp now; this is kept for anything that still wants a small picture.)
  const BLIT_FS = `#version 300 es
precision highp float;
in vec2 v;
uniform sampler2D uTex;
out vec4 o;
void main(){ o = texture(uTex, v * 0.5 + 0.5); }`;
  let blitProg, BU, vmFbo = null, vmTex = null, vmDepth = null, vmW = 0, vmH = 0;
  function vmTarget(w, h) {
    if (!vmFbo) { vmFbo = gl.createFramebuffer(); vmTex = gl.createTexture(); vmDepth = gl.createRenderbuffer(); }
    if (w === vmW && h === vmH) return;
    vmW = w; vmH = h;
    gl.bindTexture(gl.TEXTURE_2D, vmTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindRenderbuffer(gl.RENDERBUFFER, vmDepth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, vmFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, vmTex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, vmDepth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // ---------- camera effects (build 63): the picture is first drawn off screen, then finished like a photo ----------
  // 1. corners and gaps are darkened (less sky light reaches them)  2. very bright things glow  3. colours get a film-like curve.
  const AO_FS = `#version 300 es
precision highp float;
in vec2 v;
uniform highp sampler2D uDepth;
uniform vec4 uP;   // near, far, tan(half view) * aspect, tan(half view)
uniform vec2 uPx;
out vec4 o;
float lin(float d){ float z = (d - 0.04) / 0.96 * 2.0 - 1.0; return 2.0 * uP.x * uP.y / (uP.y + uP.x - z * (uP.y - uP.x)); }
vec3 pos(vec2 uv){ float l = lin(texture(uDepth, uv).r); return vec3((uv * 2.0 - 1.0) * uP.zw * l, -l); }
void main(){
  vec2 uv = v * 0.5 + 0.5;
  float d = texture(uDepth, uv).r;
  if (d >= 0.99999 || d < 0.04) { o = vec4(1.0); return; }
  vec3 p = pos(uv);
  // which way the surface faces, from its neighbours (the nearer neighbour on each side is used, so edges stay clean)
  vec3 px1 = pos(uv + vec2(uPx.x, 0.0)) - p, px2 = p - pos(uv - vec2(uPx.x, 0.0));
  vec3 py1 = pos(uv + vec2(0.0, uPx.y)) - p, py2 = p - pos(uv - vec2(0.0, uPx.y));
  vec3 n = normalize(cross(abs(px1.z) < abs(px2.z) ? px1 : px2, abs(py1.z) < abs(py2.z) ? py1 : py2));
  float rad = 0.55, rs = rad / (-p.z) / uP.w * 0.5;
  float ang = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853, sum = 0.0;
  for (int i = 0; i < 10; i++) {
    float t = (float(i) + 0.5) / 10.0, a = ang + float(i) * 2.399963;
    vec2 off = vec2(cos(a), sin(a)) * t * rs; off.x *= uP.w / uP.z;
    vec3 q = pos(uv + off) - p;
    float dd = dot(q, q);
    sum += max(dot(q, n) - 0.02 - 0.004 * (-p.z), 0.0) / (dd + 0.02) * step(dd, rad * rad * 4.0);
  }
  float ao = clamp(1.0 - sum * 0.2, 0.0, 1.0);
  o = vec4(mix(ao, 1.0, smoothstep(45.0, 130.0, -p.z)));
}`;
  const BRIGHT_FS = `#version 300 es
precision highp float;
in vec2 v;
uniform sampler2D uTex; uniform vec2 uPx;
out vec4 o;
void main(){
  vec2 uv = v * 0.5 + 0.5;
  vec3 c = (texture(uTex, uv + uPx * vec2(-1.0, -1.0)).rgb + texture(uTex, uv + uPx * vec2(1.0, -1.0)).rgb + texture(uTex, uv + uPx * vec2(-1.0, 1.0)).rgb + texture(uTex, uv + uPx * vec2(1.0, 1.0)).rgb) * 0.25;
  float l = max(c.r, max(c.g, c.b));
  o = vec4(min(c * max(l - 0.82, 0.0) / max(l, 0.001), vec3(4.0)), 1.0);
}`;
  const BLUR_FS = `#version 300 es
precision highp float;
in vec2 v;
uniform sampler2D uTex; uniform vec2 uDir;
out vec4 o;
void main(){
  vec2 uv = v * 0.5 + 0.5;
  vec3 c = texture(uTex, uv).rgb * 0.227;
  c += (texture(uTex, uv + uDir * 1.385).rgb + texture(uTex, uv - uDir * 1.385).rgb) * 0.316;
  c += (texture(uTex, uv + uDir * 3.231).rgb + texture(uTex, uv - uDir * 3.231).rgb) * 0.0703;
  o = vec4(c, 1.0);
}`;
  const POST_FS = `#version 300 es
precision highp float;
in vec2 v;
uniform sampler2D uTex, uBloom, uAO;
uniform vec2 uPx; uniform float uT;
out vec4 o;
void main(){
  vec2 uv = v * 0.5 + 0.5;
  vec3 c = texture(uTex, uv).rgb;
  // a touch sharper, like a good lens
  vec3 ar = (texture(uTex, uv + vec2(uPx.x, 0.0)).rgb + texture(uTex, uv - vec2(uPx.x, 0.0)).rgb + texture(uTex, uv + vec2(0.0, uPx.y)).rgb + texture(uTex, uv - vec2(0.0, uPx.y)).rgb) * 0.25;
  c = max(c + clamp(c - ar, -0.08, 0.08) * 0.45, 0.0);
  // darker corners and gaps (smoothed over a few neighbours)
  vec2 a = uPx * 2.0;
  float ao = (texture(uAO, uv + a * vec2(0.5, 1.5)).r + texture(uAO, uv + a * vec2(-1.5, 0.5)).r + texture(uAO, uv + a * vec2(1.5, -0.5)).r + texture(uAO, uv + a * vec2(-0.5, -1.5)).r) * 0.25;
  c *= mix(vec3(0.34, 0.36, 0.42), vec3(1.0), ao);
  // glow round the sun, flashes and anything brighter than white
  c += texture(uBloom, uv).rgb * 0.55;
  // film curve: very bright parts roll off softly instead of going flat white, and the middle gets a little more punch
  vec3 hi = 0.8 + 0.2 * (1.0 - exp(-max(c - 0.8, 0.0) * 5.0));
  c = mix(c, hi, step(0.8, c));
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.2);
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, 1.1);
  c += vec3(-0.012, 0.0, 0.016) * (1.0 - l) + vec3(0.014, 0.006, -0.012) * l;
  // the edges of the picture are a little darker, as through a real lens
  vec2 q = uv - 0.5;
  c *= 1.0 - 0.32 * pow(dot(q, q) * 2.0, 1.4);
  // very fine grain hides colour steps in the sky
  c += (fract(sin(dot(gl_FragCoord.xy + uT * 61.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.014;
  o = vec4(c, 1.0);
}`;
  let fxState = 0, fxW = 0, fxH = 0, fxFmt = 0, fxSamples = 0, aoProg, AU, brProg, BrU, blProg, BlU, poProg, PU;
  let fxMs = null, fxMsC = null, fxMsD = null, fxRes = null, fxCol = null, fxDep = null, fxAoF = null, fxAoT = null, fxBA = null, fxBAT = null, fxBB = null, fxBBT = null;
  function fxTex(t, ifmt, w, h, fmt, type, filter) {
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  // Makes (or resizes) the off-screen pictures. Returns false where the graphics card cannot do it; the game then draws as before.
  function fxTarget(w, h) {
    if (fxState < 0) return false;
    if (fxState === 0) {
      try {
        aoProg = link(SKY_VS, AO_FS); AU = uniforms(aoProg, ['uDepth', 'uP', 'uPx']);
        brProg = link(SKY_VS, BRIGHT_FS); BrU = uniforms(brProg, ['uTex', 'uPx']);
        blProg = link(SKY_VS, BLUR_FS); BlU = uniforms(blProg, ['uTex', 'uDir']);
        poProg = link(SKY_VS, POST_FS); PU = uniforms(poProg, ['uTex', 'uBloom', 'uAO', 'uPx', 'uT']);
      } catch (e) { fxState = -1; return false; }
      fxFmt = gl.getExtension('EXT_color_buffer_float') ? gl.R11F_G11F_B10F : gl.RGBA8;   // the float kind keeps "brighter than white", which the glow needs
      fxSamples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0);
      fxMs = gl.createFramebuffer(); fxMsC = gl.createRenderbuffer(); fxMsD = gl.createRenderbuffer();
      fxRes = gl.createFramebuffer(); fxCol = gl.createTexture(); fxDep = gl.createTexture();
      fxAoF = gl.createFramebuffer(); fxAoT = gl.createTexture(); fxBA = gl.createFramebuffer(); fxBAT = gl.createTexture(); fxBB = gl.createFramebuffer(); fxBBT = gl.createTexture();
      fxState = 1; fxW = 0;
    }
    if (w === fxW && h === fxH) return fxState === 2;
    fxW = w; fxH = h;
    const hdr = fxFmt !== gl.RGBA8, type = hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, cf = fxFmt === gl.R11F_G11F_B10F ? gl.RGB : gl.RGBA, hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1), qw = Math.max(1, w >> 2), qh = Math.max(1, h >> 2);
    let ok = true;
    const done = () => { if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) ok = false; };
    gl.bindRenderbuffer(gl.RENDERBUFFER, fxMsC); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, fxSamples, fxFmt, w, h);
    gl.bindRenderbuffer(gl.RENDERBUFFER, fxMsD); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, fxSamples, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fxMs);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, fxMsC); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, fxMsD); done();
    fxTex(fxCol, fxFmt, w, h, cf, type, gl.LINEAR); fxTex(fxDep, gl.DEPTH_COMPONENT24, w, h, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fxRes);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fxCol, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, fxDep, 0); done();
    fxTex(fxAoT, gl.R8, hw, hh, gl.RED, gl.UNSIGNED_BYTE, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fxAoF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, fxAoT, 0); done();
    for (const [f, t] of [[fxBA, fxBAT], [fxBB, fxBBT]]) {
      fxTex(t, fxFmt, qw, qh, cf, type, gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); done();
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindTexture(gl.TEXTURE_2D, null); gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    if (!ok && hdr) { fxFmt = gl.RGBA8; fxW = 0; return fxTarget(w, h); }   // try again with ordinary colours
    fxState = ok ? 2 : -1;
    return ok;
  }
  // Finishes the off-screen picture and puts it on the screen.
  function fxFinish(cam, aspect) {
    const w = fxW, h = fxH, hw = Math.max(1, w >> 1), hh = Math.max(1, h >> 1), qw = Math.max(1, w >> 2), qh = Math.max(1, h >> 2);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fxMs); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fxRes);
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(false);
    gl.bindVertexArray(skyVAO);
    gl.activeTexture(gl.TEXTURE0);
    // corners and gaps
    gl.bindFramebuffer(gl.FRAMEBUFFER, fxAoF); gl.viewport(0, 0, hw, hh);
    gl.useProgram(aoProg); gl.bindTexture(gl.TEXTURE_2D, fxDep); gl.uniform1i(AU.uDepth, 0);
    const th = Math.tan(cam.fov / 2);
    gl.uniform4f(AU.uP, R.near, R.far, th * aspect, th); gl.uniform2f(AU.uPx, 1 / w, 1 / h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // glow
    gl.bindFramebuffer(gl.FRAMEBUFFER, fxBA); gl.viewport(0, 0, qw, qh);
    gl.useProgram(brProg); gl.bindTexture(gl.TEXTURE_2D, fxCol); gl.uniform1i(BrU.uTex, 0); gl.uniform2f(BrU.uPx, 1 / w, 1 / h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(blProg); gl.uniform1i(BlU.uTex, 0);
    for (const k of [1, 2.2]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fxBB); gl.bindTexture(gl.TEXTURE_2D, fxBAT); gl.uniform2f(BlU.uDir, k / qw, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fxBA); gl.bindTexture(gl.TEXTURE_2D, fxBBT); gl.uniform2f(BlU.uDir, 0, k / qh); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    // onto the screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
    gl.useProgram(poProg);
    gl.bindTexture(gl.TEXTURE_2D, fxCol); gl.uniform1i(PU.uTex, 0);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, fxBAT); gl.uniform1i(PU.uBloom, 4);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, fxAoT); gl.uniform1i(PU.uAO, 5);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform2f(PU.uPx, 1 / w, 1 / h); gl.uniform1f(PU.uT, (performance.now() * 0.06) % 97);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.depthMask(true);
  }
  R.fxState = () => fxState + (fxFmt === gl.RGBA8 ? ':8bit' : ':hdr');

  function compile(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function link(vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }
  function uniforms(p, names) {
    const o = {};
    for (const n of names) o[n] = gl.getUniformLocation(p, n);
    return o;
  }

  function cubeData() {
    const faces = [
      [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
      [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
      [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]
    ];
    const quad = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    const out = [];
    for (const [n, u, v] of faces) {
      for (const [a, b] of quad) {
        out.push(
          (n[0] + u[0] * a + v[0] * b) * 0.5, (n[1] + u[1] * a + v[1] * b) * 0.5, (n[2] + u[2] * a + v[2] * b) * 0.5,
          n[0], n[1], n[2]
        );
      }
    }
    return new Float32Array(out);
  }

  function makeInstancedVAO(instBuf) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, cubeVBO);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
    const bytes = STRIDE * 4;
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(2 + i);
      gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, bytes, i * 16);
      gl.vertexAttribDivisor(2 + i, 1);
    }
    gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 4, gl.FLOAT, false, bytes, 64); gl.vertexAttribDivisor(6, 1);
    gl.enableVertexAttribArray(7); gl.vertexAttribPointer(7, 1, gl.FLOAT, false, bytes, 80); gl.vertexAttribDivisor(7, 1);
    gl.bindVertexArray(null);
    return vao;
  }

  R.init = function (cv) {
    canvas = cv;
    gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    prog = link(VS, FS);
    U = uniforms(prog, ['uVP', 'uSun', 'uSunCol', 'uAmb', 'uFog', 'uCam', 'uFogD', 'uGrid', 'uNoFog', 'uGun', 'uShadowOn', 'uTexel', 'uQ', 'uLVP', 'uShadow', 'uNoise', 'uTex', 'uTexOn', 'uTexAvg', 'uLP', 'uLC', 'uLN', 'uSky', 'uFx']);
    makeNoise();
    shProg = link(SHADOW_VS, SHADOW_FS);
    ShU = uniforms(shProg, ['uVP']);
    skyProg = link(SKY_VS, SKY_FS);
    SU = uniforms(skyProg, ['uTop', 'uHor', 'uF', 'uR', 'uU', 'uSun', 'uSunCol', 'uDisc', 'uCloud', 'uT', 'uNoise']);
    blitProg = link(SKY_VS, BLIT_FS);
    BU = uniforms(blitProg, ['uTex']);
    cubeVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cubeVBO);
    gl.bufferData(gl.ARRAY_BUFFER, cubeData(), gl.STATIC_DRAW);
    stat.buf = gl.createBuffer();
    stat.vao = makeInstancedVAO(stat.buf);
    for (const [d, max] of [[dynOp, MAX_OP], [dynBl, MAX_BL], [dynVm, MAX_VM], [dynSh, MAX_SH], [dynGl, MAX_GL]]) {
      d.buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, d.buf);
      gl.bufferData(gl.ARRAY_BUFFER, STRIDE * 4 * max, gl.DYNAMIC_DRAW);
      d.vao = makeInstancedVAO(d.buf);
    }
    skyVAO = gl.createVertexArray();
    gl.enable(gl.CULL_FACE);
    R.ok = true;
    return true;
  };

  function put(arr, n, m, r, g, b, e, a) {
    const o = n * STRIDE;
    arr.set(m, o);
    arr[o + 16] = r; arr[o + 17] = g; arr[o + 18] = b; arr[o + 19] = e; arr[o + 20] = a;
  }

  // World boxes that never move: uploaded once per map.
  R.setStatic = function (boxes) {
    const data = new Float32Array(boxes.length * STRIDE), m = M.create();
    boxes.forEach((b, i) => {
      M.trs(m, b.x, b.y, b.z, 0, 0, b.sx, b.sy, b.sz);
      put(data, i, m, b.c[0], b.c[1], b.c[2], b.e || 0, b.rd || 1);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, stat.buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    stat.n = boxes.length; statVer++;
  };

  R.begin = function () { opN = blN = vmN = shN = glN = 0; lts.length = 0; };
  // A see-through box: a pane of window glass.
  R.glass = function (m, r, g, b, a) { if (glN < MAX_GL) put(gls, glN++, m, r, g, b, 0.4, a); };
  // A dark see-through box: the soft shadow under a player or a vehicle.
  R.shade = function (m, a) { if (shN < MAX_SH) put(sh, shN++, m, 0, 0, 0, 1, a); };
  // A flash of light at a point: rad = how far it reaches.
  R.light = function (x, y, z, rad, r, g, b) { if (lts.length < 24) lts.push([x, y, z, rad, r, g, b]); };
  // ---------- real photos of surfaces: six small pictures in one stack, loaded once ----------
  let photoT = null, photoOn = false;
  const photoAvg = new Float32Array(18).fill(1);
  function photoTex() {
    if (photoT) return photoT;
    const N = 256, src = window.TR_TEX || [];
    photoT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, photoT);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 9, gl.RGBA8, N, N, 6);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);
    let left = src.length === 6 ? 6 : -1;
    const cv = document.createElement('canvas'); cv.width = cv.height = N;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    src.forEach((url, i) => {
      if (left < 0) return;
      const im = new Image();
      im.onload = () => {
        try {
          cx.drawImage(im, 0, 0, N, N);
          const d = cx.getImageData(0, 0, N, N).data; let r = 0, g = 0, b = 0;
          for (let k = 0; k < d.length; k += 4) { r += d[k]; g += d[k + 1]; b += d[k + 2]; }
          const q = 1 / (N * N * 255); photoAvg[i * 3] = Math.max(0.05, r * q); photoAvg[i * 3 + 1] = Math.max(0.05, g * q); photoAvg[i * 3 + 2] = Math.max(0.05, b * q);
          gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, photoT);
          gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, N, N, 1, gl.RGBA, gl.UNSIGNED_BYTE, d);
          if (--left === 0) { gl.generateMipmap(gl.TEXTURE_2D_ARRAY); photoOn = true; }
          gl.activeTexture(gl.TEXTURE0);
        } catch (e) { left = -1; }
      };
      im.onerror = () => { left = -1; };   // (if the pictures cannot be read the game simply looks as it did before)
      im.src = url;
    });
    return photoT;
  }
  R.photoState = () => photoOn;
  R.box = function (m, r, g, b, e, rd) { if (opN < MAX_OP) put(op, opN++, m, r, g, b, e || 0, rd || 1); };   // rd: 2 = a cylinder along its length, 3 = a ball, 4 = a cylinder standing up
  R.glow = function (m, r, g, b, a) { if (blN < MAX_BL) put(bl, blN++, m, r, g, b, 1, a); };
  R.vm = function (m, r, g, b, e, round) { if (vmN < MAX_VM) put(vm, vmN++, m, r, g, b, e || 0, round ? 2 : 1); };   // round: the part is drawn as a real cylinder along its length

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, R.low || (R.fx && fxState >= 0) ? 1.5 : 2);   // (the camera effects smooth and sharpen the picture themselves, so they need fewer dots)
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    R.width = canvas.clientWidth || 1; R.height = canvas.clientHeight || 1;
  }

  function upload(d, arr, n) {
    if (!n) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, d.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, arr.subarray(0, n * STRIDE));
  }
  function drawDyn(d, n) {
    if (!n) return;
    gl.bindVertexArray(d.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, n);
  }

  R.render = function (cam, env) {
    if (!R.ok) return;
    resize();
    const aspect = canvas.width / canvas.height;
    if (!shTex) shadowTarget(R.low ? 1024 : R.shadowSize);
    upload(dynOp, op, opN); upload(dynBl, bl, blN); upload(dynVm, vm, vmN); upload(dynSh, sh, shN); upload(dynGl, gls, glN);
    const lit = shadowPass(env);
    const fx = R.fx && !R.low && fxTarget(canvas.width, canvas.height);   // camera effects: draw off screen first
    gl.bindFramebuffer(gl.FRAMEBUFFER, fx ? fxMs : null);
    gl.depthRange(fx ? 0.04 : 0, 1);   // (the front sliver of depth is kept for the weapon in your hands)
    gl.viewport(0, 0, canvas.width, canvas.height);
    M.perspective(proj, cam.fov, aspect, R.near, R.far);
    M.view(view, cam.x, cam.y, cam.z, cam.yaw, cam.pitch);
    if (cam.roll) { const rc = Math.cos(cam.roll), rs = Math.sin(cam.roll); for (let j = 0; j < 16; j += 4) { const a = view[j], b = view[j + 1]; view[j] = rc * a + rs * b; view[j + 1] = rc * b - rs * a; } }   // (the tilt when you peek)
    M.mul(vp, proj, view);
    M.perspective(vmProj, 1.05, aspect, 0.02, 10);

    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(skyProg);
    gl.uniform3fv(SU.uTop, env.skyTop); gl.uniform3fv(SU.uHor, env.fog);
    {
      // which way each corner of the screen looks, so the sky can put the sun in the right place
      const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch), th = Math.tan(cam.fov / 2);
      const sl = Math.hypot(env.sun[0], env.sun[1], env.sun[2]) || 1;
      gl.uniform3f(SU.uF, -sy * cp, sp, -cy * cp);
      gl.uniform3f(SU.uR, cy * th * aspect, 0, -sy * th * aspect);
      gl.uniform3f(SU.uU, sy * sp * th, cp * th, cy * sp * th);
      gl.uniform3f(SU.uSun, env.sun[0] / sl, env.sun[1] / sl, env.sun[2] / sl); gl.uniform3fv(SU.uSunCol, env.sunCol);
      const disc = env.sunDisc === undefined ? 1 : env.sunDisc;
      gl.uniform1f(SU.uDisc, disc);
      gl.uniform1f(SU.uCloud, fx ? (env.clouds !== undefined ? env.clouds : disc ? 1 : 0.45) : 0); gl.uniform1f(SU.uT, (performance.now() / 1000) % 4000);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, noiseTex); gl.uniform1i(SU.uNoise, 2); gl.activeTexture(gl.TEXTURE0);
    }
    gl.bindVertexArray(skyVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(prog);
    gl.uniformMatrix4fv(U.uVP, false, vp);
    gl.uniform3fv(U.uSun, env.sun); gl.uniform3fv(U.uSunCol, env.sunCol);
    gl.uniform3fv(U.uAmb, env.amb); gl.uniform3fv(U.uFog, env.fog);
    gl.uniform3f(U.uCam, cam.x, cam.y, cam.z);
    gl.uniform1f(U.uFogD, env.fogD); gl.uniform1f(U.uNoFog, 0);
    gl.uniform3fv(U.uSky, env.skyTop); gl.uniform1f(U.uFx, fx ? 1 : 0);
    gl.uniform1f(U.uShadowOn, lit ? 1 : 0); gl.uniform1f(U.uQ, R.low ? 0 : R.soft ? 2 : 1); gl.uniform1f(U.uTexel, 1 / (shSize || 1));
    gl.uniformMatrix4fv(U.uLVP, false, lightVP);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shTex); gl.uniform1i(U.uShadow, 1);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_3D, noiseTex); gl.uniform1i(U.uNoise, 2);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D_ARRAY, photoTex()); gl.uniform1i(U.uTex, 3); gl.uniform1f(U.uTexOn, photoOn && R.photos !== false ? 1 : 0); gl.uniform3fv(U.uTexAvg, photoAvg); gl.activeTexture(gl.TEXTURE0);
    // the flashes of light: the strongest few near the camera are used
    let ln = 0;
    if (R.lights > 0 && lts.length) {
      const score = (l) => (l[4] + l[5] + l[6]) * l[3] / (4 + Math.hypot(l[0] - cam.x, l[1] - cam.y, l[2] - cam.z));
      if (lts.length > R.lights) lts.sort((a, b) => score(b) - score(a));
      ln = Math.min(R.lights, MAX_LT, lts.length);
      for (let i = 0; i < ln; i++) { const l = lts[i]; ltPos[i * 4] = l[0]; ltPos[i * 4 + 1] = l[1]; ltPos[i * 4 + 2] = l[2]; ltPos[i * 4 + 3] = l[3]; ltCol[i * 3] = l[4]; ltCol[i * 3 + 1] = l[5]; ltCol[i * 3 + 2] = l[6]; }
      gl.uniform4fv(U.uLP, ltPos); gl.uniform3fv(U.uLC, ltCol);
    }
    gl.uniform1i(U.uLN, ln);

    gl.uniform1f(U.uGrid, 1);
    gl.bindVertexArray(stat.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, stat.n);

    gl.uniform1f(U.uGrid, 0);
    drawDyn(dynOp, opN);

    // soft shadows under players and vehicles: dark, see-through, drawn over the ground
    gl.enable(gl.BLEND); gl.depthMask(false);
    // window glass: you see through it, and the fog still covers it far away
    if (glN) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniform1f(U.uShadowOn, 0); drawDyn(dynGl, glN); }
    gl.uniform1f(U.uNoFog, 1); gl.uniform1f(U.uShadowOn, 0); gl.uniform1i(U.uLN, 0);
    if (shN) { gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); drawDyn(dynSh, shN); }
    // glowing things: additive, no depth writes
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    drawDyn(dynBl, blN);
    gl.disable(gl.BLEND); gl.depthMask(true);

    // first-person gun: drawn last in camera space so it never clips into walls
    if (vmN) {
      // drawn sharp, straight onto the screen, with its own depth so parts of the weapon hide each other properly
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
      if (fx) gl.depthRange(0, 0.04); else gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(U.uVP, false, vmProj);
      gl.uniform1f(U.uNoFog, 0); gl.uniform1f(U.uShadowOn, 0);
      gl.uniform3f(U.uCam, 0, 0, 0);
      gl.uniform3f(U.uSun, 0.3, 0.8, 0.5);
      gl.uniform1f(U.uGun, 1);
      drawDyn(dynVm, vmN);
      gl.uniform1f(U.uGun, 0);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
    }
    gl.depthRange(0, 1);
    if (fx) fxFinish(cam, aspect);
    gl.bindVertexArray(null);
  };

  // World point -> screen pixels (CSS). ok is false when the point is behind the camera.
  R.project = function (x, y, z, out) {
    const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
    const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
    const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    out.ok = cw > 0.1;
    if (out.ok) { out.x = (cx / cw * 0.5 + 0.5) * R.width; out.y = (1 - (cy / cw * 0.5 + 0.5)) * R.height; }
    return out;
  };
})();
