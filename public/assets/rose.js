// 장미를 수식으로 그린다. 사진이 아니라 그림이며, 사진이 없는 장미 자리에도 쓴다.
(() => {
  const VS = `
attribute vec2 a;
uniform float uOpen, uSpin, uTilt, uScale;
uniform vec2 uAspect, uCenter;
varying vec3 vN; varying vec2 vA;
vec3 petal(float x, float th) {
  float phi = 1.5708 * exp(-th / 25.1327) * mix(0.5, 1.0, uOpen);
  float q = 1.0 - mod(3.6 * th, 6.28319) / 3.14159;
  float u = 1.25 * q * q - 0.25;
  float X = 1.0 - 0.5 * u * u;
  float k = 1.27689 * x - 1.0;
  float y = 1.95653 * x * x * k * k * sin(phi);
  float r = X * (x * sin(phi) + y * cos(phi));
  return vec3(r * sin(th), X * (x * cos(phi) - y * sin(phi)), r * cos(th));
}
vec3 turn(vec3 p) {
  float c = cos(uSpin), s = sin(uSpin);
  p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
  c = cos(uTilt); s = sin(uTilt);
  return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
}
void main() {
  float x = a.x, th = mix(-5.23599, 78.5398, a.y);
  vec3 p = petal(x, th);
  vec3 dx = petal(x + 0.004, th) - petal(x - 0.004, th);
  vec3 dt = petal(x, th + 0.004) - petal(x, th - 0.004);
  vN = turn(cross(dx, dt));
  p.y -= 0.38;
  p = turn(p);
  vA = vec2(x, th);
  float w = 1.0 - p.z * 0.16;
  gl_Position = vec4(p.xy * uScale * uAspect + uCenter * w, -p.z * 0.4 * w, w);
}`;
  const FS = `
precision highp float;
varying vec3 vN; varying vec2 vA;
uniform vec3 uHeart, uEdge, uShade;
void main() {
  vec3 n = normalize(vN);
  if (n.z < 0.0) n = -n;
  float key = max(dot(n, normalize(vec3(-0.45, 0.75, 0.6))), 0.0);
  float fill = max(dot(n, normalize(vec3(0.8, -0.1, 0.5))), 0.0);
  float rim = pow(1.0 - n.z, 2.5);
  float depth = smoothstep(0.1, 0.95, vA.x);
  float vein = 0.5 + 0.5 * sin(vA.y * 64.0 + sin(vA.x * 7.0) * 2.0);
  vec3 col = mix(uHeart, uEdge, smoothstep(0.7, 1.02, vA.x + 0.05 * vein));
  float light = clamp(0.12 + 0.86 * key + 0.24 * fill, 0.0, 1.0) * (0.3 + 0.7 * depth);
  vec3 lit = mix(uShade, col, light);
  lit += col * rim * 0.1 * depth;
  gl_FragColor = vec4(lit, 1.0);
}`;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  // 안쪽, 꽃잎 끝, 그늘
  const TONES = {
    '크림·체리': ['#fdeedd', '#c8234a', '#701c34'],
    '빨강': ['#a80f26', '#c9182f', '#2c0410'],
    '분홍': ['#e0678f', '#ef93ae', '#651233'],
    '주황·분홍': ['#f2a06a', '#ee8488', '#742a2c'],
    '노랑': ['#f0c75c', '#f7dc8d', '#7a4a12'],
    '하양': ['#f1e6dd', '#fbf4ef', '#75605f'],
    '보라': ['#92609c', '#b88bbd', '#37163f'],
    '미정': ['#8c7078', '#a68b91', '#37202a'],
  };

  function painter(canvas, keep) {
    const gl = canvas.getContext('webgl', { alpha: true, antialias: true, preserveDrawingBuffer: !!keep });
    if (!gl) return null;
    const prog = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
    gl.useProgram(prog);

    const NX = 28, NT = 3300;
    const v = new Float32Array((NX + 1) * (NT + 1) * 2);
    let i = 0;
    for (let t = 0; t <= NT; t++) for (let x = 0; x <= NX; x++) { v[i++] = x / NX; v[i++] = t / NT; }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'a');
    gl.enableVertexAttribArray(loc);

    // 16비트 번호로 나눠 그린다(오래된 폰에서도 동작)
    const ROWS = 1100;
    const idx = new Uint16Array(ROWS * NX * 6);
    i = 0;
    for (let t = 0; t < ROWS; t++) for (let x = 0; x < NX; x++) {
      const p = t * (NX + 1) + x, q = p + NX + 1;
      idx[i++] = p; idx[i++] = q; idx[i++] = p + 1;
      idx[i++] = p + 1; idx[i++] = q; idx[i++] = q + 1;
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST);

    const U = {};
    for (const n of ['uOpen', 'uSpin', 'uTilt', 'uScale', 'uAspect', 'uCenter', 'uHeart', 'uEdge', 'uShade']) U[n] = gl.getUniformLocation(prog, n);

    return (o) => {
      const w = canvas.width, h = canvas.height, m = Math.min(w, h);
      const c = (TONES[o.tone] || TONES['미정']).map(rgb);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(U.uOpen, o.open);
      gl.uniform1f(U.uSpin, o.spin);
      gl.uniform1f(U.uTilt, o.tilt);
      gl.uniform1f(U.uScale, o.scale);
      gl.uniform2f(U.uAspect, m / w, m / h);
      gl.uniform2f(U.uCenter, o.x || 0, o.y || 0);
      gl.uniform3fv(U.uHeart, c[0]);
      gl.uniform3fv(U.uEdge, c[1]);
      gl.uniform3fv(U.uShade, c[2]);
      for (let part = 0; part < 3; part++) {
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, part * ROWS * (NX + 1) * 8);
        gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
      }
    };
  }

  let still;
  function drawStill(target, tone, seed) {
    if (still === undefined) {
      const c = document.createElement('canvas');
      c.width = c.height = 720;
      const draw = painter(c, true);
      still = draw ? { c, draw } : null;
    }
    if (!still) return false;
    const r = (n) => ((Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
    still.draw({ tone, open: 0.72 + 0.28 * r(1), spin: r(2) * 6.28, tilt: 0.75 + 0.4 * r(3), scale: 0.85, y: 0.08 });
    target.width = target.height = 720;
    target.getContext('2d').drawImage(still.c, 0, 0);
    return true;
  }

  window.Rose = { painter, drawStill, TONES: Object.keys(TONES) };
})();
