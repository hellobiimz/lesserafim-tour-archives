// 背景流動光影：像墨水滴進水裡，光會一直扭動、融合、分裂
// 做法：全螢幕 shader，用 simplex noise（雜訊）產生 3 層色塊，再拉高對比讓光集中、暗部沉到黑
// simplex noise 函式來自 Ashima Arts / stegu webgl-noise（MIT License）

export const bgSettings = {
  speed: 0.12,       // 流動速度
  contrast: 1.6,    // 對比（越高光越集中、黑越多）
  brightness: 0.16, // 亮度（Bob 2026-11-26 調好的值）
  scale: 0.65,      // 光影大小（越大色塊越小越碎）
  grain: 0.01,      // 會動的顆粒
  angle: 40,        // 光的流向角度（度）
  stretch: 3.55,    // 拉長程度（1 = 不拉長）
};

const DEFAULT_TINT = '#ef9eba';
const COLOR_B = [144 / 255, 207 / 255, 255 / 255]; // 藍
const COLOR_C = [180 / 255, 119 / 255, 166 / 255]; // 紫

const VERT = `
attribute vec2 position;
varying vec2 vUv;
void main() { vUv = position * 0.5 + 0.5; gl_Position = vec4(position, 0.0, 1.0); }`;

const FRAG = `
precision mediump float;
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 10.0) * x); }
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m; m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uOffset;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;
uniform float uContrast;
uniform float uBrightness;
uniform float uScale;
uniform float uGrain;
uniform float uAngle;
uniform float uStretch;
varying vec2 vUv;

void main() {
  float aspect = uResolution.x / uResolution.y;
  vec2 c = (vUv - 0.5) * vec2(max(aspect, 1.0), max(1.0 / aspect, 1.0));
  // 先轉角度，再沿著垂直方向壓扁，光就會往那個方向拉長
  float a = radians(uAngle);
  c = mat2(cos(a), sin(a), -sin(a), cos(a)) * c;
  c.y *= uStretch;
  vec2 uv = c * uScale + 0.5 + uOffset;
  float t = uTime;
  // 先把座標本身扭一下（像水流把墨水拉長）
  vec2 warped = uv + snoise(uv * 2.0 + t) * 0.2;
  // 3 層顏色疊在不同大小的雜訊上，彼此交錯
  float n1 = snoise(warped * -1.2);
  float n2 = snoise(warped);
  float n3 = snoise(warped * 1.2 + 3.7);
  vec3 col = uColor1 * n1 + uColor2 * n2 + uColor3 * n3;
  col = pow(max(col, 0.0), vec3(uContrast)) * uBrightness;
  // 會動的底片顆粒
  float g = hash(gl_FragCoord.xy + fract(uTime * 7.0) * 100.0);
  vec3 base = vec3(0.035, 0.035, 0.043);
  gl_FragColor = vec4(base + col + (g - 0.5) * uGrain, 1.0);
}`;

function hexToRgb(hex) {
  const m = hex.trim().replace('#', '');
  const full = m.length === 3 ? m.split('').map((c) => c + c).join('') : m;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return null;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function mountBgFlow(bg = document.querySelector('.bg')) {
  if (!bg) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'bg-flow';
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
  if (!gl) return; // 不支援 WebGL：保留原本 CSS 光
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  let program;
  try {
    program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  } catch (err) {
    console.warn('[bg-flow] shader 失敗，改用 CSS 背景', err);
    return;
  }
  gl.useProgram(program);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = {};
  ['uTime', 'uResolution', 'uOffset', 'uColor1', 'uColor2', 'uColor3', 'uContrast', 'uBrightness', 'uScale', 'uGrain', 'uAngle', 'uStretch']
    .forEach((k) => { u[k] = gl.getUniformLocation(program, k); });
  gl.uniform3fv(u.uColor2, COLOR_B);
  gl.uniform3fv(u.uColor3, COLOR_C);

  bg.prepend(canvas);

  // 解析度只算一半：光影本來就是糊的，省效能又看不出差別
  const RES = 0.5;
  function resize() {
    const w = Math.max(1, Math.round(window.innerWidth * RES));
    const h = Math.max(1, Math.round(window.innerHeight * RES));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.uniform2f(u.uResolution, w, h);
    }
  }
  resize();
  window.addEventListener('resize', resize);

  // 背景不跟著捲動換色，一直無限 loop（Bob 2026-11-26 決定）
  gl.uniform3fv(u.uColor1, hexToRgb(DEFAULT_TINT));
  gl.uniform2fv(u.uOffset, [0, 0]);
  let ready = false;
  let time = 0;
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!reduceMotion) time += dt * bgSettings.speed;
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uContrast, bgSettings.contrast);
    gl.uniform1f(u.uBrightness, bgSettings.brightness);
    gl.uniform1f(u.uScale, bgSettings.scale);
    gl.uniform1f(u.uGrain, reduceMotion ? 0 : bgSettings.grain);
    gl.uniform1f(u.uAngle, bgSettings.angle);
    gl.uniform1f(u.uStretch, bgSettings.stretch);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!ready) { ready = true; canvas.classList.add('is-ready'); }
  }
  requestAnimationFrame(frame);
}
