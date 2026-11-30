// 調整面板（開發用）：網址加 ?tune 才會載入，正式訪客不會看到
import GUI from 'lil-gui';

export function mountTuning({ settings, placeLight, introSettings, bgSettings }) {
  const gui = new GUI({ title: '調整面板' });
  gui.add(settings, 'wrinkle', 0, 0.2, 0.005).name('皺褶強度');
  gui.add(settings, 'wrinkleScale', 0.5, 4, 0.1).name('皺褶密度');
  gui.add(settings, 'waveSpeed', 0, 1.5, 0.05).name('起伏速度');
  gui.add(settings, 'sway', 0, 0.3, 0.01).name('整張擺動');
  gui.add(settings, 'scrollSpeed', 0, 1, 0.01).name('捲動速度');
  gui.add(settings, 'lightAngle', -90, 90, 1).name('光線角度').onChange(placeLight);
  gui.add(settings, 'lightHeight', 0, 85, 1).name('光線高度').onChange(placeLight);
  gui.add(settings, 'lightPower', 0, 6, 0.1).name('主光亮度').onChange(placeLight);
  gui.add(settings, 'ambient', 0, 3, 0.05).name('環境光').onChange(placeLight);
  gui.add(settings, 'shadow', 0, 1, 0.01).name('陰影深淺').onChange(placeLight);
  const introFolder = gui.addFolder('開頭海報');
  introFolder.add(introSettings, 'size', 0.3, 0.9, 0.01).name('中間海報大小').onChange(() => introSettings.refresh?.());
  introFolder.add(introSettings, 'maxWidth', 200, 900, 10).name('最寬（px）').onChange(() => introSettings.refresh?.());
  const bgFolder = gui.addFolder('背景光影');
  bgFolder.add(bgSettings, 'speed', 0, 1, 0.01).name('流動速度');
  bgFolder.add(bgSettings, 'contrast', 1, 8, 0.1).name('對比');
  bgFolder.add(bgSettings, 'brightness', 0, 1.5, 0.01).name('亮度');
  bgFolder.add(bgSettings, 'scale', 0.4, 3, 0.05).name('光影大小（越大越碎）');
  bgFolder.add(bgSettings, 'grain', 0, 0.15, 0.005).name('顆粒');
  bgFolder.add(bgSettings, 'angle', -90, 90, 1).name('光的角度');
  bgFolder.add(bgSettings, 'stretch', 1, 5, 0.05).name('拉長程度');
  const layout = { gutter: 7 };
  gui.add(layout, 'gutter', 2, 15, 0.5).name('左右留白（螢幕寬 %）').onChange((v) => {
    document.documentElement.style.setProperty('--gutter', `clamp(20px, ${v}vw, 160px)`);
  });
  gui.add({ copy: () => {
    const text = JSON.stringify({ ...settings, intro: { size: introSettings.size, maxWidth: introSettings.maxWidth }, background: bgSettings, layout }, null, 2);
    navigator.clipboard?.writeText(text).then(() => alertless('已複製，貼給 Claude 就好'), () => alertless(text));
  } }, 'copy').name('複製目前設定');
  if (window.innerWidth < 700) { gui.close(); gui.domElement.style.top = '56px'; }

  function alertless(msg) {
    const el = document.createElement('div');
    el.textContent = msg;
    Object.assign(el.style, { position: 'fixed', right: '16px', bottom: '56px', padding: '10px 14px', background: '#efece6', color: '#131211', borderRadius: '8px', fontSize: '13px', maxWidth: '280px', whiteSpace: 'pre-wrap', zIndex: 10 });
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2500);
  }
}
