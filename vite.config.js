import { defineConfig } from 'vite';

// 只打包首頁統計與海報歌單使用的欄位，保留 db.json 原檔。
const SHOW_FIELDS = ['id', 'tour', 'date', 'venue', 'city', 'country', 'status'];
const slimDb = {
  name: 'slim-db',
  enforce: 'pre',
  transform(code, id) {
    if (!id.endsWith('/src/data/db.json')) return null;
    const db = JSON.parse(code);
    const shows = db.shows.map((s) => Object.fromEntries(SHOW_FIELDS.map((k) => [k, s[k]])));
    // 歌單只留正式作品（排除串場、VCR、生日歌等），依演出順序排好
    const works = new Set(db.catalog.map((c) => c.song));
    const items = db.items
      .filter((i) => works.has(i.song))
      .sort((a, b) => a.show.localeCompare(b.show) || a.pos - b.pos || a.sub - b.sub)
      .map(({ show, song }) => ({ show, song }));
    return { code: JSON.stringify({ shows, items }), map: null };
  },
};

export default defineConfig({
  base: './',
  plugins: [slimDb],
  build: { outDir: 'dist', assetsInlineLimit: 0 },
});
