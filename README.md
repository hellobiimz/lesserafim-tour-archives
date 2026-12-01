# LE SSERAFIM TOUR ARCHIVE（網站程式）

交接說明（先讀這份）：Obsidian `Bob's second brain/04 LE SSERAFIM tour website/交接說明.md`

## 檔案
- `index.html`：頁面骨架（第 1 區海報、第 2 區統計、頁尾）
- `src/home.js`：第 1 區，3D 漂浮海報（Three.js）＋右上角調整面板（上線前要拿掉）
- `src/bg-flow.js`：背景流動光影（WebGL）
- `src/intro-paper.js`：開頭巡演海報飛進來那段的 3D 紙張
- `src/stats.js`：第 2 區「So far」統計（數字格、各巡演場次、最常唱跑馬燈、Every show 點點）
- `src/style.css`：全部樣式
- `src/data/db.json`：場次（shows）、逐場歌單（items）、作品清單（catalog）
- `src/data/song-stats.json`：每首歌的統計（由腳本產生，不要手改）
- `src/data/attendance.json`：公開的觀眾人數區段
- `src/data/covers.json`：專輯 → 封面檔名對照（`public/covers/`，原圖在 `assets/covers/`）
- `src/data/videos.json`：海報浮層 Video 分頁的 YouTube 影片（id、巡演、歌名、類型、城市）
- `src/data/merch.json`：海報浮層 Merch 分頁的 DVD／藍光（tour、name、format、release、image、url）。人填的版本在 Claude Sheets「LE SSERAFIM 巡演 Merch 清單」https://claude.ai/artifact/5gSFtXtET8A4CAzn1pPwSj ，改了要同步。網站圖片 `public/merch/`（600×600 正方形 .webp），原圖 `assets/merch/`
- `public/posters/`：網頁用海報 .webp（直式 840×1200；FEARNADA 2023 是橫式 1600×1130）。網站圖片一律用 .webp
- `assets/posters/`：海報原始大圖
- `scripts/compute_song_stats.py`：補完歌單後重算 song-stats.json
- `data/backup-2026-11-26/`：拿掉 Coachella 前的資料備份

## 指令
```
npm install
npm run dev     # 本機預覽
npm run preview -- --host 127.0.0.1 --port 5183 --strictPort  # 打包後驗收，開 http://127.0.0.1:5183/#hero
npm run build   # 產生 dist/，把 dist 裡全部檔案發佈到預覽連結
python3 scripts/compute_song_stats.py   # 改過 db.json 後重算歌曲統計
```

## 上線
- 正式網站：https://hellobiimz.github.io/lesserafim-tour-archives/
- 程式庫：https://github.com/hellobiimz/lesserafim-tour-archives
- 更新方式：改完在 GitHub Desktop 按 Commit to main → Push origin，`.github/workflows/deploy.yml` 會自動 build 並更新 GitHub Pages（約 1～2 分鐘）
