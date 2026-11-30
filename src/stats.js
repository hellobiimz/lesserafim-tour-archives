// 第 2 區：統計資料
// 上方是數字格（大數字＋重點色符號＋標籤），中間一條最常唱的歌跑馬燈。
// 「Every show」那一段會黏在畫面上，往下捲的時候，點依照日期一顆一顆貼上去。
// 所有數字都從資料檔即時算，補完新場次的歌單就會自動更新。
import db from './data/db.json';
import songStats from './data/song-stats.json';
import attendance from './data/attendance.json';
import { TOURS } from './tours.js';

// 每個巡演的代表色（取自官方海報）
export const TOUR_COLORS = {
  'FEARNADA 2023 S/S': '#e2554c',
  'FLAME RISES': '#bdbab6',
  'FEARNADA 2024 S/S': '#7183ff',
  'EASY CRAZY HOT': '#e3a63f',
  'PUREFLOW': '#a3c2dd',
};
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const fmt = (n) => n.toLocaleString('en-US');
const longDate = (d) => { const [y, m, dd] = d.split('-'); return `${MONTHS[m - 1]} ${Number(dd)}, ${y}`; };

// ---------- 算數字 ----------
const played = db.shows.filter((s) => s.status === '已演出');
const upcoming = db.shows.filter((s) => s.status !== '已演出');
const stats = songStats.all;
const never = stats.filter((s) => s.count === 0).map((s) => s.song);
const crowd = attendance.segments.reduce((a, s) => a + s.count, 0);
const crowdShows = attendance.segments.reduce((a, s) => a + s.shows, 0);


// 數字格：大數字＋一個重點色的小符號＋底下一行標籤
const CELLS = [
  { key: 'countries', value: new Set(played.map((s) => s.country)).size, label: 'Countries' },
  { key: 'cities', value: new Set(played.map((s) => s.city)).size, label: 'Cities' },
  { key: 'crowd', value: crowd, format: (n) => `${(n / 1000).toFixed(1)}K`, label: 'Audience', mark: '+', markTitle: `Published figures from ${crowdShows} of ${played.length} shows` },
  { key: 'songs', value: stats.filter((s) => s.count > 0).length, label: 'Songs performed', mark: `/${stats.length}`, markTitle: `Not yet: ${never.join(', ')}` },
].filter(Boolean);

// 每個巡演的場次，依時間排
const BY_TOUR = Object.entries(TOURS).reverse().map(([slug, { name, start, shows }]) => ({
  slug, name, start, scheduledShows: shows, shows: played.filter((s) => s.tour === name).length,
  upcoming: upcoming.filter((s) => s.tour === name).length,
}));
const clamp = (value) => Math.max(0, Math.min(1, value));

// 跑馬燈：最常唱的歌，越後面越淡
const TOP_SONGS = [...stats].sort((a, b) => b.count - a.count).slice(0, 10);

function countUp(el, to, suffix = '', format = fmt) {
  if (reduceMotion) { el.textContent = format(to) + suffix; return; }
  const start = performance.now(), dur = 1100;
  const step = (now) => {
    const p = Math.min(1, (now - start) / dur);
    el.textContent = format(Math.round(to * (1 - Math.pow(1 - p, 4)))) + suffix;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// 開頭海報停在畫面中間時的大小（調整面板會改這兩個數字）
export const introSettings = {
  size: 0.8,      // 佔畫面高度的比例
  maxWidth: 720,  // 最寬幾 px
};
const smooth = (k) => k * k * (3 - 2 * k);

export function mountStats(root, { paper = null } = {}) {
  const cellHTML = (c) => `
        <div class="cell" data-k="${c.key}">
          <p class="cell-num"><span class="cell-value">${c.text ?? (reduceMotion ? (c.format || fmt)(c.value) : '0')}</span>${c.mark ? `<span class="cell-mark" title="${c.markTitle}">${c.mark}</span>` : ''}</p>
          <p class="cell-label">${c.label}</p>
        </div>`;
  const marquee = TOP_SONGS.map((t, i) => `<li style="--o:${1 - i * 0.07}"><span>${t.song}</span><b>${t.count}</b></li>`).join('');
  root.innerHTML = `
    <div class="archive-story${reduceMotion ? '' : ' is-scroll'}">
    <div class="archive-stage">
    <h1 id="archive-title">LE SSERAFIM <span>TOUR ARCHIVES</span></h1>
    <h2 class="sr-only" id="shows-title">Shows by tour</h2>
    <ol class="tours" aria-labelledby="shows-title">
      ${BY_TOUR.map((t) => `
        <li class="tour" style="--c:${TOUR_COLORS[t.name]}">
          <span class="tour-name">
            <span class="tour-poster-slot">
              <span class="tour-poster">
                <img src="${import.meta.env.BASE_URL}posters/${t.slug}.webp" alt="">
                <span class="tour-poster-ink" aria-hidden="true"></span>
              </span>
            </span>
            <span>${t.name}<small class="tour-meta">${t.start} · ${t.scheduledShows} shows</small></span>
          </span>
          <span class="tour-bar" aria-hidden="true"><i><s style="flex-grow:${t.shows + t.upcoming}"></s></i></span>
          <span class="tour-count">0</span>
        </li>`).join('')}
    </ol>
    </div>
    </div>
    <h2 id="stats-title" class="stats-title">So far</h2>
    <p class="show-total">
      <span class="show-label">Total shows</span>
      <span class="show-total-track" aria-hidden="true">
        ${BY_TOUR.map(({ name, shows, upcoming: later }) =>
          // 尚未演出的場次跟已演出的畫法一樣（Bob 2026-12-01）
          `<i class="show-total-segment" style="--c:${TOUR_COLORS[name]};flex-grow:${shows + later}"></i>`).join('')}
      </span>
      <span class="show-total-number"><span data-shows-total>0</span></span>
    </p>
    <div class="cells cells-2">${CELLS.slice(0, 2).map(cellHTML).join('')}</div>
    <div class="cells cells-2">${CELLS.slice(2).map(cellHTML).join('')}</div>
    <div class="strip">
      <p class="strip-label">Most performed</p>
      <div class="strip-track">
        <ul class="strip-list">${marquee}</ul>
        <ul class="strip-list" aria-hidden="true">${marquee}</ul>
      </div>
    </div>
    <div class="scrub" data-k="scrub">
      <div class="scrub-stick">
        <div class="scrub-head">
          <p class="scrub-name">Every show</p>
          <p class="scrub-now" aria-live="off"><b data-k="scrub-count">0</b><span data-k="scrub-place">&nbsp;</span></p>
        </div>
        <div class="dots" data-k="dots"></div>
        <div class="dot-tooltip" aria-hidden="true"></div>
        <div class="dots-axis" aria-hidden="true">${[2023, 2024, 2025, 2026].map((y) => `<span style="--i:${(y - 2023) * 12}">${y}</span>`).join('')}</div>
      </div>
    </div>
  `;

  // ---------- 數字格一進入畫面，數字就跑上來 ----------
  const counter = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      counter.unobserve(e.target);
      const c = CELLS.find((x) => x.key === e.target.dataset.k);
      if (c && c.value != null) countUp(e.target.querySelector('.cell-value'), c.value, '', c.format);
    });
  }, { rootMargin: '0px 0px -10% 0px' });
  root.querySelectorAll('.cell').forEach((el) => counter.observe(el));

  const total = root.querySelector('[data-shows-total]');
  const totalSegments = root.querySelectorAll('.show-total-segment');
  const rows = [...root.querySelectorAll('.tour')].map((row) => ({
    row, slot: row.querySelector('.tour-poster-slot'), poster: row.querySelector('.tour-poster'), img: row.querySelector('.tour-poster img'),
    bar: row.querySelector('.tour-bar i'), count: row.querySelector('.tour-count'),
  }));
  const story = root.querySelector('.archive-story');
  const stage = root.querySelector('.archive-stage');
  // 清單的場次＝已演出＋尚未演出（長條的虛線段是還沒演的）
  const maxShows = Math.max(1, ...BY_TOUR.map((tour) => tour.shows + tour.upcoming));
  const introSteps = .6;
  const chapterLength = .74;
  story.style.setProperty('--story-length', (introSteps + rows.length) * chapterLength);

  function renderShows() {
    const stageRect = stage.getBoundingClientRect();
    const position = Math.max(0, -story.getBoundingClientRect().top / Math.max(1, stageRect.height * chapterLength));
    const activeIndex = Math.floor(position - introSteps);
    const activeSlot = !reduceMotion ? rows[activeIndex]?.slot.getBoundingClientRect() : null;
    const intro = clamp(position / introSteps);
    stage.style.setProperty('--intro', intro * intro * (3 - 2 * intro));
    let cumulative = 0;
    let complete = true;
    let flight = null;
    rows.forEach(({ row, poster, img, bar, count }, index) => {
      const phase = position - introSteps - index;
      const reveal = reduceMotion ? 1 : clamp(phase / .32);
      const progress = reduceMotion ? 1 : clamp((phase - .32) / .39);
      const flying = activeSlot && index === activeIndex && phase > 0;
      if (!reduceMotion) {
        row.style.setProperty('--tour-copy', clamp((phase - .28) / .15));
        row.classList.toggle('is-visible', phase > 0);
        row.classList.toggle('is-flying', Boolean(flying));
      }
      if (flying) {
        const dock = clamp((phase - .73) / .27);
        const distance = 1 - dock * dock * (3 - 2 * dock);
        const targetX = activeSlot.left + activeSlot.width / 2;
        const targetY = activeSlot.top + activeSlot.height / 2;
        const centerX = stageRect.left + stageRect.width / 2;
        const centerY = stageRect.top + stageRect.height / 2;
        const fullScale = Math.min(
          stageRect.height * introSettings.size / activeSlot.height,
          stageRect.width * .7 / activeSlot.width,
          introSettings.maxWidth / activeSlot.width,
        );
        // 由下往上飛進來：一開始在畫面外，捲著飛上來，到中間攤開
        const rise = clamp(phase / .4);
        const lift = 1 - Math.pow(1 - rise, 3);
        const riseY = (1 - lift) * window.innerHeight * 1.05;
        poster.style.setProperty('--poster-x', `${(centerX - targetX) * distance}px`);
        poster.style.setProperty('--poster-y', `${(centerY - targetY) * distance + riseY}px`);
        poster.style.setProperty('--poster-scale', 1 + (fullScale - 1) * distance);
        // 快停回清單時，3D 紙張淡出、平面圖片淡入
        const handoff = smooth(clamp((dock - .7) / .3));
        poster.style.setProperty('--flat-alpha', paper ? handoff : 1);
        flight = { poster, img, alpha: smooth(clamp(rise / .2)) * (1 - handoff), flatten: .25 + .75 * distance, unfold: smooth(clamp((rise - .1) / .9)) };
      }
      row.classList.toggle('is-paper', Boolean(flying && paper));
      const { shows, upcoming: later } = BY_TOUR[index];
      const listed = shows + later;
      cumulative += Math.floor(listed * progress); // Total shows 也算進尚未演出的場次（長條虛線段）
      complete &&= progress === 1;
      row.style.setProperty('--reveal', reveal);
      bar.style.transform = `scaleX(${listed / maxShows * progress})`;
      totalSegments[index].style.transform = `scaleX(${progress})`;
      count.textContent = fmt(Math.floor(listed * progress));
    });
    if (paper) {
      if (flight && flight.img.naturalWidth) {
        const r = flight.poster.getBoundingClientRect();
        const aspect = flight.img.naturalWidth / flight.img.naturalHeight;
        // 圖片在框裡是 contain，算出圖片實際佔的大小
        const w = aspect > r.width / r.height ? r.width : r.height * aspect;
        paper.show({ src: flight.img.currentSrc || flight.img.src, aspect, w, cx: r.left + r.width / 2, cy: r.top + r.height / 2, alpha: flight.alpha, flatten: flight.flatten, unfold: flight.unfold });
      } else {
        paper.hide();
      }
    }
    total.textContent = fmt(cumulative);
  }
  if (!reduceMotion) {
    root.querySelectorAll('.tour-poster').forEach((poster) => {
      poster.addEventListener('pointermove', (event) => {
        if (event.pointerType !== 'mouse') return;
        const rect = poster.getBoundingClientRect();
        poster.style.setProperty('--ink-x', `${(event.clientX - rect.left) / rect.width * 100}%`);
        poster.style.setProperty('--ink-y', `${(event.clientY - rect.top) / rect.height * 100}%`);
      });
    });
    let frame = null;
    window.addEventListener('scroll', () => {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        renderShows();
      });
    }, { passive: true });
    window.addEventListener('resize', renderShows);
    // 海報圖片載入完再算一次（需要圖片的原始比例）
    root.querySelectorAll('.tour-poster img').forEach((im) => im.addEventListener('load', renderShows, { once: true }));
  }
  renderShows();
  introSettings.refresh = renderShows;

  // ---------- Every show：往下捲，點照日期一顆一顆貼上去 ----------
  const scrub = root.querySelector('[data-k="scrub"]');
  const dotsEl = root.querySelector('[data-k="dots"]');
  const countEl = root.querySelector('[data-k="scrub-count"]');
  const placeEl = root.querySelector('[data-k="scrub-place"]');
  const ordered = [...played, ...upcoming].sort((a, b) => a.date.localeCompare(b.date));
  const showDetails = (show, index) => `Show #${index + 1} · ${[show.city, show.venue].filter(Boolean).join(' — ')} · ${longDate(show.date)}`;
  let shown = -1;
  const tooltip = root.querySelector('.dot-tooltip');
  let activeDot = null;
  // 提示框：淡入淡出，位置每一格慢慢追向游標（不是直接跳過去，看起來比較柔順）
  const tip = { x: 0, y: 0, tx: 0, ty: 0, on: false, raf: null };
  function moveTip() {
    const k = reduceMotion ? 1 : 0.2;
    tip.x += (tip.tx - tip.x) * k;
    tip.y += (tip.ty - tip.y) * k;
    tooltip.style.transform = `translate(${tip.x.toFixed(1)}px, ${tip.y.toFixed(1)}px)`;
    const settled = Math.abs(tip.tx - tip.x) < 0.3 && Math.abs(tip.ty - tip.y) < 0.3;
    tip.raf = settled ? null : requestAnimationFrame(moveTip);
  }
  function showTooltip(dot, x, y) {
    activeDot?.classList.remove('is-pointed');
    activeDot = dot;
    dot.classList.add('is-pointed');
    tooltip.textContent = dot.getAttribute('aria-label');
    const { width, height } = tooltip.getBoundingClientRect();
    tip.tx = Math.max(8, Math.min(x + 14, window.innerWidth - width - 8));
    tip.ty = y + 16 + height < window.innerHeight ? y + 16 : Math.max(8, y - height - 12);
    if (!tip.on) { tip.x = tip.tx; tip.y = tip.ty; } // 剛出現時直接在游標旁邊，不要從別處飛過來
    tip.on = true;
    tooltip.classList.add('is-on');
    if (tip.raf === null) tip.raf = requestAnimationFrame(moveTip);
  }
  function hideTooltip(dot) {
    if (activeDot !== dot) return;
    dot.classList.remove('is-pointed');
    activeDot = null;
    tip.on = false;
    tooltip.classList.remove('is-on');
  }
  function updateShowLabel() {
    const index = shown - 1;
    const show = ordered[index];
    placeEl.textContent = show ? showDetails(show, index) : '\u00a0';
    placeEl.style.color = show ? TOUR_COLORS[show.tour] : '';
  }
  const cols = Array.from({ length: 48 }, () => document.createElement('div'));
  const dotEls = ordered.map((s, index) => {
    const [y, m] = s.date.split('-').map(Number);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dot';
    b.style.setProperty('--c', TOUR_COLORS[s.tour]);
    b.setAttribute('aria-label', showDetails(s, index));
    const followPointer = (event) => showTooltip(b, event.clientX, event.clientY);
    const anchorToDot = () => {
      const rect = b.getBoundingClientRect();
      showTooltip(b, rect.right, rect.top);
    };
    b.addEventListener('pointerenter', followPointer);
    b.addEventListener('pointermove', followPointer);
    b.addEventListener('pointerleave', () => hideTooltip(b));
    b.addEventListener('focus', anchorToDot);
    b.addEventListener('blur', () => hideTooltip(b));
    b.addEventListener('click', anchorToDot);
    cols[(y - 2023) * 12 + (m - 1)].appendChild(b);
    return b;
  });
  cols.forEach((c) => { c.className = 'dot-col'; dotsEl.appendChild(c); });

  // 點點下方的巡演時間軸：代表色細線從巡演第一個月畫到最後一個月，名字斜放、全部同一高度（Bob 2026-12-01）
  const axisEl = root.querySelector('.dots-axis');
  const colOf = (s) => { const [y, m] = s.date.split('-').map(Number); return (y - 2023) * 12 + (m - 1); };
  const tourMarks = Object.keys(TOUR_COLORS).map((name) => {
    const idx = ordered.flatMap((s, i) => (s.tour === name ? [i] : []));
    if (!idx.length) return null;
    const first = colOf(ordered[idx[0]]), last = colOf(ordered[idx.at(-1)]);
    const el = document.createElement('span');
    el.className = 'tour-mark';
    el.style.gridColumn = `${first + 1} / ${last + 2}`;
    el.style.setProperty('--c', TOUR_COLORS[name]);
    el.innerHTML = '<i></i><b><span class="full"></span><span class="short"></span></b>';
    el.querySelector('.full').textContent = name;
    // 手機上 FEARNADA 2023／2024 會撞在一起，改用短名
    el.querySelector('.short').textContent = name.replace(/^FEARNADA 20(\d\d) S\/S$/, "FEARNADA '$1");
    axisEl.appendChild(el);
    return { el, from: idx[0], name };
  }).filter(Boolean);

  function place(n) {
    if (n === shown) return;
    shown = n;
    dotEls.forEach((d, i) => {
      d.classList.toggle('is-on', i < n);
      d.disabled = i >= n;
    });
    const current = ordered[n - 1]?.tour;
    tourMarks.forEach((t) => {
      t.el.classList.toggle('is-on', n > t.from);
      t.el.classList.toggle('is-current', t.name === current);
    });
    if (activeDot?.disabled) hideTooltip(activeDot);
    countEl.textContent = n;
    updateShowLabel();
  }
  function onScroll() {
    const r = scrub.getBoundingClientRect();
    const travel = r.height - window.innerHeight;
    const p = Math.min(1, Math.max(0, -r.top / (travel * 0.85)));
    place(Math.round(p * ordered.length));
  }
  if (reduceMotion) {
    scrub.classList.add('is-static');
    place(ordered.length);
  } else {
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();
  }
}
