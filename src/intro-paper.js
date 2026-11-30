// 開頭海報的 3D 紙張：跟下方漂浮海報同一套皺褶和光線
// 做法：畫面上疊一層透明的 3D 畫布，海報在「飛行」時由這層畫成會起伏的紙，
// 停回清單後再交還給一般圖片。皺褶、光線、擺動都讀 home.js 的同一組 settings。
import * as THREE from 'three';
import { createNoise } from './noise.js';

const SEG_X = 28, SEG_Y = 40;

export function mountIntroPaper(settings) {
  const canvas = document.createElement('canvas');
  canvas.className = 'intro-paper';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch (err) {
    console.warn('[intro-paper] WebGL 無法使用，維持平面海報', err);
    return null;
  }
  document.body.appendChild(canvas);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  // 透視相機，距離算好讓 z=0 平面上 1 單位 = 1 像素，方便直接用螢幕座標擺海報
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 10000);
  const hemi = new THREE.HemisphereLight(0xfff4e6, 0x2a2420, settings.ambient);
  const key = new THREE.DirectionalLight(0xfff1e0, settings.lightPower);
  scene.add(hemi, key, key.target);

  let vw = 1, vh = 1;
  function resize() {
    vw = window.innerWidth; vh = window.innerHeight;
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    camera.position.set(0, 0, (vh / 2) / Math.tan(THREE.MathUtils.degToRad(15)));
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  const loader = new THREE.TextureLoader();
  const textures = new Map();
  const material = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0, side: THREE.DoubleSide, transparent: true });
  let mesh = null, meshAspect = 0;
  const noise = createNoise(11);

  function textureFor(src) {
    if (!textures.has(src)) {
      const tex = loader.load(src);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      textures.set(src, tex);
    }
    return textures.get(src);
  }

  function ensureMesh(aspect) {
    if (mesh && Math.abs(meshAspect - aspect) < 0.01) return;
    if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); }
    // 寬固定 1，高依海報比例；橫式海報就把格子方向對調
    const geo = new THREE.PlaneGeometry(1, 1 / aspect, aspect > 1 ? SEG_Y : SEG_X, aspect > 1 ? SEG_X : SEG_Y);
    mesh = new THREE.Mesh(geo, material);
    mesh.userData.flat = geo.attributes.position.array.slice();
    meshAspect = aspect;
    scene.add(mesh);
  }

  // 跟 home.js 的皺褶一樣：大起伏＋小皺褶，角落比較容易翹
  function deform(t, flatten, unfold) {
    const { flat } = mesh.userData;
    const w = 1, h = 1 / meshAspect;
    const arr = mesh.geometry.attributes.position.array;
    const fold = 1 - unfold;
    // 還沒攤開時抖得比較厲害，像紙在風裡飛
    const amp = settings.wrinkle * flatten * (1 + fold * 2.2);
    // 捲曲：沿著上下方向彎成弧形，fold = 1 時大約彎半圈
    const c = fold * Math.PI * 0.95 / h;
    const f = settings.wrinkleScale;
    for (let i = 0; i < arr.length; i += 3) {
      const u = flat[i] / w, v = flat[i + 1] / h;
      let d = noise(u * f, v * f * 0.8, t);
      d += noise(u * f * 2.6 + 3, v * f * 2.2, t * 1.4) * 0.35;
      const edge = Math.max(Math.abs(u), Math.abs(v)) * 2;
      d *= 0.55 + edge * edge * 0.6;
      // 下方海報寬約 2.24 單位，這裡寬 1，所以除回去讓起伏比例一樣
      const z = d * amp * 3 * Math.min(w, h) / 2.24;
      if (c > 1e-4) {
        // 把平面捲到一個圓柱上：越靠上下兩端越往後彎
        const y = flat[i + 1];
        const r = 1 / c - z;
        arr[i + 1] = Math.sin(y * c) * r;
        arr[i + 2] = 1 / c - Math.cos(y * c) * r;
      } else {
        arr[i + 1] = flat[i + 1];
        arr[i + 2] = z;
      }
    }
    mesh.geometry.attributes.position.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let target = null;
  let drawn = false;
  const start = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    if (!target) {
      if (drawn) { renderer.clear(); drawn = false; }
      return;
    }
    const time = (now - start) / 1000;
    ensureMesh(target.aspect);
    const tex = textureFor(target.src);
    if (material.map !== tex) { material.map = tex; material.needsUpdate = true; }
    material.opacity = target.alpha;

    // 光線跟下方海報同一組設定
    const a = THREE.MathUtils.degToRad(settings.lightAngle);
    const hgt = THREE.MathUtils.degToRad(settings.lightHeight);
    key.position.set(Math.sin(a) * 12, Math.sin(hgt) * 12, Math.cos(a) * Math.cos(hgt) * 12);
    key.intensity = settings.lightPower;
    hemi.intensity = settings.ambient;

    mesh.position.set(target.cx - vw / 2, vh / 2 - target.cy, 0);
    mesh.scale.setScalar(target.w);
    const sway = reduceMotion ? 0 : settings.sway * target.flatten;
    const fold = 1 - target.unfold;
    // 飛上來時往後倒、斜斜轉著，越接近中間越正
    mesh.rotation.x = Math.cos(time * 0.3) * sway * 0.6 - fold * 1.05;
    mesh.rotation.y = Math.sin(time * 0.35) * sway + fold * 0.55 * Math.sin(time * 1.3 + 0.8);
    mesh.rotation.z = fold * -0.32;
    deform(reduceMotion ? 0 : time * settings.waveSpeed * (1 + fold * 2.5), target.flatten, target.unfold);
    renderer.render(scene, camera);
    drawn = true;
  }
  requestAnimationFrame(frame);

  return {
    // cx, cy：海報中心的螢幕座標；w：寬（px）；aspect：寬÷高；alpha：透明度；flatten：皺褶比例（0 = 平）；unfold：攤開程度（0 = 捲著，1 = 攤平）
    show(next) { target = next; },
    hide() { target = null; },
  };
}
