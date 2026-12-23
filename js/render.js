// Trigger Rivals - renderer: a small WebGL2 engine that draws everything as shaded boxes
(function () {
  'use strict';
  const TR = window.TR, M = TR.M;
  const STRIDE = 21; // 16 matrix + 4 colour (rgb + glow) + 1 alpha
  const MAX_OP = 6000, MAX_BL = 3000, MAX_VM = 200;
  const R = TR.R = { ok: false, width: 1, height: 1, WEAPON_ROWS: 210 }; // WEAPON_ROWS: how many chunky pixels tall the weapon layer is

  let gl, canvas, prog, U, skyProg, SU, cubeVBO, skyVAO;
  const stat = { vao: null, buf: null, n: 0 };
  const dyn = { vao: null, buf: null };
  const op = new Float32Array(STRIDE * MAX_OP), bl = new Float32Array(STRIDE * MAX_BL), vm = new Float32Array(STRIDE * MAX_VM);
  let opN = 0, blN = 0, vmN = 0;
  const proj = M.create(), view = M.create(), vp = M.create(), vmProj = M.create();

  const VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in mat4 iModel;
layout(location=6) in vec4 iColor;
layout(location=7) in float iAlpha;
uniform mat4 uVP;
out vec3 vN; out vec3 vW; out vec4 vColor; out float vAlpha; out vec3 vLocal; out vec3 vLN; out vec3 vScale;
void main(){
  vec4 w = iModel * vec4(aPos, 1.0);
  vW = w.xyz;
  vN = mat3(iModel) * aNormal;
  vColor = iColor; vAlpha = iAlpha; vLocal = aPos; vLN = aNormal;
  vScale = vec3(length(iModel[0].xyz), length(iModel[1].xyz), length(iModel[2].xyz));
  gl_Position = uVP * w;
}`;

  const FS = `#version 300 es
precision highp float;
in vec3 vN; in vec3 vW; in vec4 vColor; in float vAlpha; in vec3 vLocal; in vec3 vLN; in vec3 vScale;
uniform vec3 uSun, uSunCol, uAmb, uFog, uCam;
uniform float uFogD, uGrid, uNoFog;
out vec4 o;
void main(){
  vec3 n = normalize(vN);
  float d = max(dot(n, uSun), 0.0);
  vec3 base = vColor.rgb;
  if (uGrid > 0.5 && n.y > 0.9) {
    float c = mod(floor(vW.x * 0.5) + floor(vW.z * 0.5), 2.0);
    base *= mix(0.92, 1.0, c);
  }
  // darken box edges so the blocky shapes read clearly
  vec3 dE = (0.5 - abs(vLocal)) * vScale + abs(vLN) * 100.0;
  float m = min(dE.x, min(dE.y, dE.z));
  float edge = smoothstep(0.0, 0.05, m);
  float hemi = 0.5 + 0.5 * n.y;
  vec3 lit = base * (uAmb * (0.6 + 0.4 * hemi) + uSunCol * d);
  lit *= mix(0.72, 1.0, edge);
  lit = mix(lit, base * 1.25, vColor.a);
  float dist = length(vW - uCam);
  float f = (1.0 - exp(-dist * dist * uFogD * uFogD)) * (1.0 - uNoFog);
  o = vec4(mix(lit, uFog, f), vAlpha);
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
uniform vec3 uTop, uHor;
uniform float uPitch, uHalf;
out vec4 o;
void main(){
  float y = sin(clamp(uPitch + v.y * uHalf, -1.57, 1.57));
  vec3 c = mix(uHor, uTop, smoothstep(0.0, 0.7, y));
  c = mix(c, uHor * 0.75, smoothstep(0.0, 0.5, -y));
  o = vec4(c, 1.0);
}`;

  // The weapon in your hands is the only pixelated thing: it is drawn on its own small picture,
  // which is then stretched over the sharp world with hard edges.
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
    U = uniforms(prog, ['uVP', 'uSun', 'uSunCol', 'uAmb', 'uFog', 'uCam', 'uFogD', 'uGrid', 'uNoFog']);
    skyProg = link(SKY_VS, SKY_FS);
    SU = uniforms(skyProg, ['uTop', 'uHor', 'uPitch', 'uHalf']);
    blitProg = link(SKY_VS, BLIT_FS);
    BU = uniforms(blitProg, ['uTex']);
    cubeVBO = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cubeVBO);
    gl.bufferData(gl.ARRAY_BUFFER, cubeData(), gl.STATIC_DRAW);
    stat.buf = gl.createBuffer();
    stat.vao = makeInstancedVAO(stat.buf);
    dyn.buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, dyn.buf);
    gl.bufferData(gl.ARRAY_BUFFER, STRIDE * 4 * MAX_OP, gl.DYNAMIC_DRAW);
    dyn.vao = makeInstancedVAO(dyn.buf);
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
      put(data, i, m, b.c[0], b.c[1], b.c[2], b.e || 0, 1);
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, stat.buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    stat.n = boxes.length;
  };

  R.begin = function () { opN = blN = vmN = 0; };
  R.box = function (m, r, g, b, e) { if (opN < MAX_OP) put(op, opN++, m, r, g, b, e || 0, 1); };
  R.glow = function (m, r, g, b, a) { if (blN < MAX_BL) put(bl, blN++, m, r, g, b, 1, a); };
  R.vm = function (m, r, g, b, e) { if (vmN < MAX_VM) put(vm, vmN++, m, r, g, b, e || 0, 1); };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    R.width = canvas.clientWidth || 1; R.height = canvas.clientHeight || 1;
  }

  function drawDyn(arr, n) {
    if (!n) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, dyn.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, arr.subarray(0, n * STRIDE));
    gl.bindVertexArray(dyn.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, n);
  }

  R.render = function (cam, env) {
    if (!R.ok) return;
    resize();
    const aspect = canvas.width / canvas.height;
    gl.viewport(0, 0, canvas.width, canvas.height);
    M.perspective(proj, cam.fov, aspect, 0.08, 320);
    M.view(view, cam.x, cam.y, cam.z, cam.yaw, cam.pitch);
    M.mul(vp, proj, view);
    M.perspective(vmProj, 1.05, aspect, 0.02, 10);

    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(skyProg);
    gl.uniform3fv(SU.uTop, env.skyTop); gl.uniform3fv(SU.uHor, env.fog);
    gl.uniform1f(SU.uPitch, cam.pitch); gl.uniform1f(SU.uHalf, cam.fov / 2);
    gl.bindVertexArray(skyVAO);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(prog);
    gl.uniformMatrix4fv(U.uVP, false, vp);
    gl.uniform3fv(U.uSun, env.sun); gl.uniform3fv(U.uSunCol, env.sunCol);
    gl.uniform3fv(U.uAmb, env.amb); gl.uniform3fv(U.uFog, env.fog);
    gl.uniform3f(U.uCam, cam.x, cam.y, cam.z);
    gl.uniform1f(U.uFogD, env.fogD); gl.uniform1f(U.uNoFog, 0);

    gl.uniform1f(U.uGrid, 1);
    gl.bindVertexArray(stat.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, stat.n);

    gl.uniform1f(U.uGrid, 0);
    drawDyn(op, opN);

    // glowing things: additive, no depth writes
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE); gl.depthMask(false);
    gl.uniform1f(U.uNoFog, 1);
    drawDyn(bl, blN);
    gl.disable(gl.BLEND); gl.depthMask(true);

    // first-person gun: drawn last in camera space so it never clips into walls
    if (vmN) {
      const px = Math.max(1, Math.round(canvas.height / R.WEAPON_ROWS));
      vmTarget(Math.max(1, Math.round(canvas.width / px)), Math.max(1, Math.round(canvas.height / px)));
      gl.bindFramebuffer(gl.FRAMEBUFFER, vmFbo);
      gl.viewport(0, 0, vmW, vmH);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(U.uVP, false, vmProj);
      gl.uniform3f(U.uCam, 0, 0, 0);
      gl.uniform3f(U.uSun, 0.3, 0.8, 0.5);
      drawDyn(vm, vmN);
      // stretch the small weapon picture over the screen
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(blitProg);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, vmTex); gl.uniform1i(BU.uTex, 0);
      gl.bindVertexArray(skyVAO);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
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
