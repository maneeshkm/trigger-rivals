// Trigger Rivals - renderer: a small WebGL2 engine that draws everything as shaded boxes
(function () {
  'use strict';
  const TR = window.TR, M = TR.M;
  const STRIDE = 21; // 16 matrix + 4 colour (rgb + glow) + 1 alpha
  const MAX_OP = 6000, MAX_BL = 3000, MAX_VM = 420, MAX_SH = 160, MAX_GL = 800, MAX_LT = 4;
  const R = TR.R = { ok: false, width: 1, height: 1, WEAPON_ROWS: 210, shadows: true, low: false, soft: false, shadowR: 48, shadowSize: 2048, shadowC: null, near: 0.08, far: 320, lights: 4 };   // lights: how many flashes (explosions, gun fire) may light the world at once   // low: lighter drawing for phones; shadowR: how wide the shadows reach // WEAPON_ROWS: how many chunky pixels tall the weapon layer is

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
  float metal = 0.0, wood = 0.0, rnd = 0.0;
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
    }
  }
  // surface texture: the world uses its place in the world, moving things their own shape so it travels with them
  if (uNoFog < 0.5) {
    vec3 tp = world > 0.5 ? vW : vLocal * vScale * 2.0;
    float t = noise(tp * 1.4) * 0.5 + noise(tp * 6.0) * 0.32;
    if (uQ > 0.5) t += noise(tp * 23.0) * 0.18; else t += 0.09;
    base *= mix(1.0, 0.84 + 0.3 * t, mix(0.45, 1.0, world) * (1.0 - vColor.a));
  }
  // box edges and corners sit a little in the dark
  vec3 dE = (0.5 - abs(vLocal)) * vScale + abs(vLN) * 100.0;
  float m = min(dE.x, min(dE.y, dE.z));
  float edge = smoothstep(0.0, 0.07, m);
  float hemi = 0.5 + 0.5 * n.y;
  // only sides that face the sun need to ask whether something is in the way
  float d = max(dot(n, uSun), 0.0), sh = 1.0;
  if (uShadowOn > 0.5 && d > 0.0) { sh = sunlight(vW, n); d *= sh; }
  vec3 lit = base * (uAmb * (0.56 + 0.44 * hemi) + uSunCol * d * 1.25);
  // walls get darker where they meet the ground
  if (world > 0.5 && abs(n.y) < 0.5) lit *= mix(0.8, 1.0, smoothstep(0.0, 0.8, vW.y));
  lit *= mix(0.8, 1.0, max(edge, max(uGun, rnd)));
  // a soft shine where the sun bounces towards your eye
  if (uNoFog < 0.5 && d > 0.0) { vec3 h = normalize(normalize(uCam - vW) + uSun); lit += uSunCol * pow(max(dot(n, h), 0.0), 40.0) * 0.16 * sh; }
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
uniform float uDisc;
out vec4 o;
void main(){
  vec3 dir = normalize(uF + uR * v.x + uU * v.y);
  float y = dir.y;
  vec3 c = mix(uHor, uTop, smoothstep(0.0, 0.7, y));
  c = mix(c, uHor * 0.75, smoothstep(0.0, 0.5, -y));
  // the sun: a bright disc with a soft glow around it
  float s = max(dot(dir, uSun), 0.0);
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
    U = uniforms(prog, ['uVP', 'uSun', 'uSunCol', 'uAmb', 'uFog', 'uCam', 'uFogD', 'uGrid', 'uNoFog', 'uGun', 'uShadowOn', 'uTexel', 'uQ', 'uLVP', 'uShadow', 'uNoise', 'uTex', 'uTexOn', 'uTexAvg', 'uLP', 'uLC', 'uLN']);
    makeNoise();
    shProg = link(SHADOW_VS, SHADOW_FS);
    ShU = uniforms(shProg, ['uVP']);
    skyProg = link(SKY_VS, SKY_FS);
    SU = uniforms(skyProg, ['uTop', 'uHor', 'uF', 'uR', 'uU', 'uSun', 'uSunCol', 'uDisc']);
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
    const dpr = Math.min(window.devicePixelRatio || 1, R.low ? 1.5 : 2);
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
      gl.uniform1f(SU.uDisc, env.sunDisc === undefined ? 1 : env.sunDisc);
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
      gl.clear(gl.DEPTH_BUFFER_BIT);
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
