// 首頁：3D 漂浮海報，水平無限循環
// 每張海報是一張細分過的平面（像一張紙），每一格都會隨時間起伏，光影由真的光源即時計算。
import * as THREE from 'three';
import { TOURS } from './tours.js';
import { createNoise } from './noise.js';
import { mountStats, introSettings } from './stats.js';
import { mountIntroPaper } from './intro-paper.js';
import { mountBgFlow, bgSettings } from './bg-flow.js';
import { mountPosterDetails } from './poster-details.js';

const BASE = import.meta.env.BASE_URL;
document.querySelector('.grain').style.backgroundImage = `url(${BASE}textures/grain.webp)`;

// ---------- 可調整的設定（調整面板會改這些數字）----------
const settings = {
  wrinkle: 0.095,     // 皺褶強度
  wrinkleScale: 1.2,  // 皺褶密度
  waveSpeed: 0.4,     // 起伏速度
  sway: 0.08,         // 整張擺動
  scrollSpeed: 0.12,  // 捲動速度
  lightAngle: 20,     // 光線角度（左右）
  lightHeight: 48,    // 光線高度
  lightPower: 4.8,    // 主光亮度
  ambient: 1.6,      // 環境光
  shadow: 0.4,       // 陰影深淺
};
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- 場景 ----------
const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.VSMShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
camera.position.set(0, 0, 14);

const hemi = new THREE.HemisphereLight(0xfff4e6, 0x2a2420, settings.ambient);
scene.add(hemi);
const key = new THREE.DirectionalLight(0xfff1e0, settings.lightPower);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.radius = 18;
key.shadow.blurSamples = 20;
key.shadow.bias = -0.0008;
Object.assign(key.shadow.camera, { left: -40, right: 40, top: 22, bottom: -22, near: 1, far: 60 });
scene.add(key, key.target);

// 海報後面的一面「牆」，只顯示影子，讓海報有浮起來的感覺
const shadowMat = new THREE.ShadowMaterial({ opacity: settings.shadow });
const wall = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), shadowMat);
wall.position.z = -3.2;
wall.receiveShadow = true;
scene.add(wall);

function placeLight() {
  const a = THREE.MathUtils.degToRad(settings.lightAngle);
  const h = THREE.MathUtils.degToRad(settings.lightHeight);
  key.position.set(Math.sin(a) * 12, Math.sin(h) * 12, Math.cos(a) * Math.cos(h) * 12);
  key.target.position.set(0, 0, 0);
  key.intensity = settings.lightPower;
  hemi.intensity = settings.ambient;
  shadowMat.opacity = settings.shadow;
}
placeLight();

// ---------- 海報 ----------
const loader = new THREE.TextureLoader();
const noise = createNoise(7);
const SEG_X = 28, SEG_Y = 40;
const POSTER_H = 3.2;
const POSTER_W = POSTER_H * 0.7;

// 一圈的排列：x 位置、y 位置、大小、前後深度、傾斜角度
// 一圈的排列：海報、上下位置、大小、前後深度、傾斜角度（左右位置自動依寬度排開）
const LAYOUT = [
  ['pureflow', 0.25, 1.0, 0.0, -3],
  ['easy-crazy-hot', -0.45, 0.94, -0.2, 3],
  ['fearnada-2024', 0.4, 0.92, -0.1, -2],
  ['flame-rises', -0.35, 0.98, 0.1, 2],
  ['fearnada-2023', 0.2, 0.95, -0.2, -2],
  ['pureflow', -0.4, 0.95, 0.0, 2],
  ['easy-crazy-hot', 0.3, 0.97, -0.1, -2],
  ['flame-rises', -0.3, 0.92, 0.1, 3],
];
const ASPECT = { 'fearnada-2023': 1600 / 1130 }; // 橫式海報：寬 ÷ 高
const GAP = 0.9; // 海報之間的空隙
const sizes = LAYOUT.map(([id, , s]) => {
  const a = ASPECT[id];
  // 橫式海報高度縮小，讓整體面積和直式差不多
  return a ? { w: POSTER_H * 0.68 * s * a, h: POSTER_H * 0.68 * s } : { w: POSTER_W * s, h: POSTER_H * s };
});
const xs = [];
let cursor = 0;
sizes.forEach((sz, i) => { if (i > 0) cursor += sizes[i - 1].w / 2 + GAP + sz.w / 2; xs.push(cursor); });
const LOOP = cursor + sizes[sizes.length - 1].w / 2 + GAP + sizes[0].w / 2; // 一圈的寬度

const labelsEl = document.getElementById('labels');
const linksEl = document.getElementById('tour-links');
const posters = [];

LAYOUT.forEach(([id, y, s, z, rot], i) => {
  const x = xs[i], { w: pw, h: ph } = sizes[i];
  const tour = TOURS[id];
  const tex = loader.load(`${BASE}posters/${id}.webp`);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const geo = new THREE.PlaneGeometry(pw, ph, ASPECT[id] ? SEG_Y : SEG_X, ASPECT[id] ? SEG_X : SEG_Y);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62, metalness: 0, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.userData = { id, tour, baseX: x, baseY: y, z, rot: THREE.MathUtils.degToRad(rot), seed: i * 13.7, flat: geo.attributes.position.array.slice(), lift: 0, w: pw, h: ph };
  scene.add(mesh);

  const label = document.createElement('div');
  label.className = 'label';
  label.innerHTML = `<b>${tour.name}</b><span>${tour.start} · ${tour.shows} shows</span>`;
  labelsEl.appendChild(label);
  mesh.userData.label = label;
  posters.push(mesh);

  if (!linksEl.querySelector(`[data-id="${id}"]`)) {
    const li = document.createElement('li');
    li.innerHTML = `<a data-id="${id}" href="${tour.href}">${tour.name}</a>`;
    linksEl.appendChild(li);
  }
});

// 讓每一格依噪聲起伏，做出自然的紙張皺褶
function deform(mesh, t) {
  const { flat, seed, w, h } = mesh.userData;
  const pos = mesh.geometry.attributes.position;
  const arr = pos.array;
  const amp = settings.wrinkle * (1 - mesh.userData.lift * 0.6);
  const f = settings.wrinkleScale;
  for (let i = 0; i < arr.length; i += 3) {
    const px = flat[i], py = flat[i + 1];
    const u = px / w, v = py / h;
    // 大起伏（像紙在水裡）＋小皺褶
    let d = noise(u * f + seed, v * f * 0.8, t) * 1.0;
    d += noise(u * f * 2.6 + seed * 2, v * f * 2.2, t * 1.4) * 0.35;
    // 角落比較容易翹起來
    const edge = Math.max(Math.abs(u), Math.abs(v)) * 2;
    d *= 0.55 + edge * edge * 0.6;
    arr[i + 2] = d * amp * 3 * Math.min(w, h) / POSTER_W;
  }
  pos.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

// ---------- 尺寸、捲動、互動 ----------
const heroEl = document.getElementById('hero');
let viewPx = { w: 1, h: 1 };
let viewW = 1, viewH = 1, unitScale = 1, portrait = false;
function resize() {
  const w = heroEl.clientWidth, h = heroEl.clientHeight;
  viewPx = { w, h };
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // 手機（直的畫面）時把整個舞台縮小、往後拉
  camera.position.z = w < h ? 17 : 14;
  camera.updateProjectionMatrix();
  viewH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
  viewW = viewH * camera.aspect;
  unitScale = h / viewH;
  portrait = w < h;
  const small = w < 700;
  document.documentElement.style.setProperty('--name-size', small ? '13px' : '16px');
  document.documentElement.style.setProperty('--meta-size', small ? '11px' : '13px');
}
window.addEventListener('resize', resize);
resize();

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2(2, 2);
let hovered = null;
let offset = 0;
let speedNow = settings.scrollSpeed;
let dragging = false, dragStartX = 0, dragStartOffset = 0, dragMoved = 0;
let dragStartY = 0, activePointer = null, pressedPoster = null;
const details = mountPosterDetails();
canvas.tabIndex = -1;

function updatePointer(e) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
}
function posterAt(e) {
  updatePointer(e);
  raycaster.setFromCamera(pointer, camera);
  return raycaster.intersectObjects(posters, false)[0]?.object;
}
function flipPoster(mesh, trigger) {
  if (!mesh || details.open) return;
  // 算出海報在螢幕上的位置、大小和傾斜角度，讓浮層的海報從這裡飛出來
  const rect = canvas.getBoundingClientRect();
  const { w, h, label } = mesh.userData;
  const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2]].map(([x, y]) => {
    const p = new THREE.Vector3(x, y, 0).applyMatrix4(mesh.matrixWorld).project(camera);
    return { x: rect.left + (p.x + 1) * rect.width / 2, y: rect.top + (1 - p.y) * rect.height / 2 };
  });
  const [bl, br, tl] = pts;
  const width = Math.hypot(br.x - bl.x, br.y - bl.y);
  const height = Math.hypot(tl.x - bl.x, tl.y - bl.y);
  const cx = (br.x + tl.x) / 2, cy = (br.y + tl.y) / 2;
  details.show(mesh.userData, {
    left: cx - width / 2, top: cy - height / 2, width, height,
    angle: Math.atan2(br.y - bl.y, br.x - bl.x) * 180 / Math.PI,
  }, trigger, () => { mesh.visible = true; label.style.visibility = ''; renderer.render(scene, camera); });
  mesh.visible = false;
  label.style.visibility = 'hidden';
  renderer.render(scene, camera);
}
linksEl.addEventListener('click', (e) => {
  const link = e.target.closest('[data-id]');
  if (!link) return;
  e.preventDefault();
  flipPoster(posters.find((mesh) => mesh.userData.id === link.dataset.id), link);
});

canvas.addEventListener('pointermove', (e) => {
  updatePointer(e);
  if (dragging && e.pointerId === activePointer) {
    const dx = (e.clientX - dragStartX) / unitScale;
    dragMoved = Math.max(dragMoved, Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY));
    if (dragMoved >= 6) offset = dragStartOffset - dx;
  }
});
canvas.addEventListener('pointerleave', () => { pointer.set(2, 2); });
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || activePointer !== null) return;
  activePointer = e.pointerId;
  dragStartY = e.clientY;
  pressedPoster = posterAt(e);
  dragging = true; dragMoved = 0; dragStartX = e.clientX; dragStartOffset = offset;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointerup', (e) => {
  if (e.pointerId !== activePointer) return;
  activePointer = null;
  dragging = false;
  const released = posterAt(e);
  if (dragMoved < 6 && Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) < 6 &&
      released === pressedPoster) flipPoster(released, canvas);
});
canvas.addEventListener('lostpointercapture', (e) => {
  if (e.pointerId !== activePointer) return;
  activePointer = null;
  dragging = false;
});
// 觸控板左右滑（或按住 Shift 滾輪）移動海報；上下滾輪留給頁面往下捲
canvas.addEventListener('wheel', (e) => {
  const dx = e.shiftKey ? e.deltaY : e.deltaX;
  if (Math.abs(dx) > Math.abs(e.shiftKey ? 0 : e.deltaY)) offset += dx * 0.004;
}, { passive: true });

// 海報區捲出畫面時跳過 3D 計算，省電（每一格檢查位置，不依賴外框的可見度判斷）
let heroVisible = true;
function checkHero() {
  const bounds = heroEl.getBoundingClientRect();
  const visible = bounds.bottom > 0 && bounds.top < window.innerHeight;
  heroVisible = visible;
}

mountBgFlow();
const paper = reduceMotion ? null : mountIntroPaper(settings);
mountStats(document.getElementById('stats'), { paper });

// ---------- 每一格畫面 ----------
const timer = new THREE.Timer();
timer.connect(document);
const clock = { elapsedTime: 0 };
const tmp = new THREE.Vector3();

function frame() {
  requestAnimationFrame(frame);
  checkHero();
  if (!heroVisible || details.open) return;
  timer.update();
const dt = Math.min(timer.getDelta(), 0.05);
clock.elapsedTime = timer.getElapsed();
  const t = reduceMotion ? 0 : clock.elapsedTime * settings.waveSpeed;

  // 滑鼠停在海報上時慢下來
  const target = hovered || dragging || reduceMotion ? 0 : settings.scrollSpeed;
  speedNow += (target - speedNow) * Math.min(1, dt * 3);
  offset += speedNow * dt;

  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(posters, false)[0];
  hovered = hit ? hit.object : null;
  canvas.classList.toggle('is-hover', !!hovered);

  const half = LOOP / 2;
  for (const m of posters) {
    const d = m.userData;
    // 無限循環：超出左邊就繞回右邊
    let x = d.baseX - offset;
    x = ((x + half) % LOOP + LOOP) % LOOP - half;
    x *= Math.max(1, viewW / LOOP);
    d.lift += ((m === hovered ? 1 : 0) - d.lift) * Math.min(1, dt * 6);
    const bob = reduceMotion ? 0 : Math.sin(clock.elapsedTime * 0.6 + d.seed) * 0.12;
    m.position.set(x, d.baseY + bob, d.z + d.lift * 0.8);
    m.rotation.z = d.rot * (1 - d.lift * 0.5);
    m.rotation.y = reduceMotion ? 0 : Math.sin(clock.elapsedTime * 0.35 + d.seed) * settings.sway;
    m.rotation.x = reduceMotion ? 0 : Math.cos(clock.elapsedTime * 0.3 + d.seed) * settings.sway * 0.6;
    deform(m, t + d.seed);

    // 名稱標籤跟著海報左下角
    tmp.set(-d.w / 2, -d.h / 2 - 0.12, 0).applyMatrix4(m.matrixWorld).project(camera);
    const sx = (tmp.x * 0.5 + 0.5) * viewPx.w;
    const sy = (-tmp.y * 0.5 + 0.5) * viewPx.h;
    const visible = tmp.z < 1 && sx > -300 && sx < viewPx.w + 50;
    d.label.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
    d.label.style.opacity = visible ? String(0.55 + d.lift * 0.45 + (d.z > -0.5 ? 0.25 : 0)) : '0';
  }

  renderer.render(scene, camera);
}
requestAnimationFrame(frame);

// ---------- 調整面板 ----------
// 一般訪客看不到；網址後面加 ?tune 才會載入（例如 http://127.0.0.1:5182/?tune）
if (new URLSearchParams(location.search).has('tune')) {
  import('./tuning.js').then(({ mountTuning }) => mountTuning({ settings, placeLight, introSettings, bgSettings }));
}
