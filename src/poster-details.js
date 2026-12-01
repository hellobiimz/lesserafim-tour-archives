// 頁尾海報點開後的巡演浮層：海報從輪播飛出來放大停在左邊，右邊淡入巡演資訊與歌單。
import db from './data/db.json';
import attendance from './data/attendance.json';
import songStats from './data/song-stats.json';
import covers from './data/covers.json';
import videos from './data/videos.json';
import merch from './data/merch.json';

// 每首歌的資料：專輯、發行日、首唱、所有巡演累計場次（全部演出，跟 So far 同一套算法）
// Umami 點擊事件：在 Umami 後台的 Events 看。Umami 沒載入（本機預覽、被擋廣告）時什麼都不做
function track(name, data) {
  try { window.umami?.track(name, data); } catch { /* 統計失敗不影響網站 */ }
}

const SONG = new Map(songStats.all.map((r) => [r.song, r]));

// 每個巡演的代表色（取自海報）
const TOUR_COLOR = {
  'FEARNADA 2023 S/S': '#e2554c',
  'FLAME RISES': '#bdbab6',
  'FEARNADA 2024 S/S': '#7183ff',
  'EASY CRAZY HOT': '#e3a63f',
  'PUREFLOW': '#a3c2dd',
};
// 網頁版海報尺寸：直式 840×1200；FEARNADA 2023 是橫式
const POSTER_RATIO = { 'fearnada-2023': '1600 / 1130' };

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const day = (iso) => { const [, m, d] = iso.split('-'); return `${MONTHS[+m - 1]} ${+d}`; };
const year = (iso) => iso.slice(0, 4);
function range(a, b) {
  if (a === b) return `${day(a)}, ${year(a)}`;
  if (year(a) === year(b)) return `${day(a)} – ${day(b)}, ${year(a)}`;
  return `${day(a)}, ${year(a)} – ${day(b)}, ${year(b)}`;
}
const shortRange = (a, b) => (a === b ? day(a) : `${day(a)} – ${day(b)}`);
const fullDate = (iso) => `${day(iso)}, ${year(iso)}`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const compact = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K` : String(n));

// 歌單版本：只看正式作品（打包時已排除串場、VCR、生日歌），同一巡演只要有 1 首歌不同就算新版本
function tourDetails(name) {
  const all = db.shows.filter((s) => s.tour === name).sort((a, b) => a.date.localeCompare(b.date));
  const played = all.filter((s) => s.status === '已演出');
  const audience = attendance.segments.filter((s) => s.tour === name);
  const versions = new Map();
  const tourCount = new Map(); // 這個巡演裡每首歌唱過幾場
  for (const show of played) {
    const songs = [...new Set(db.items.filter((i) => i.show === show.id).map((i) => i.song))];
    if (!songs.length) continue;
    for (const song of songs) tourCount.set(song, (tourCount.get(song) || 0) + 1);
    const key = [...songs].sort().join('|');
    if (!versions.has(key)) versions.set(key, { songs, dates: [], shows: [] });
    versions.get(key).dates.push(show.date);
    versions.get(key).shows.push(show);
  }
  const list = [...versions.values()];
  // 不是每個版本都有的歌 = 有換過的歌
  const everywhere = list.length > 1
    ? list[0].songs.filter((song) => list.every((v) => v.songs.includes(song))) : null;
  return {
    total: all.length,
    upcoming: all.length - played.length,
    dates: all.length ? range(all[0].date, all.at(-1).date) : '',
    countries: new Set(played.map((s) => s.country)).size,
    cities: new Set(played.map((s) => s.city)).size,
    audience: audience.length ? compact(audience.reduce((sum, s) => sum + s.count, 0)) : null,
    versions: list,
    everywhere: everywhere && new Set(everywhere),
    tourCount,
  };
}

export function mountPosterDetails() {
  const dialog = document.createElement('dialog');
  dialog.className = 'tour-sheet';
  dialog.setAttribute('aria-labelledby', 'tour-sheet-name');
  dialog.innerHTML = `
    <button class="tour-sheet-close" type="button" aria-label="Close">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>
    </button>
    <div class="tour-sheet-body">
      <div class="tour-sheet-poster"><img alt=""></div>
      <div class="tour-sheet-info">
        <p class="tour-sheet-dates" data-reveal></p>
        <h2 id="tour-sheet-name" data-reveal></h2>
        <dl class="tour-sheet-numbers" data-reveal></dl>
        <section class="tour-sheet-setlist" data-reveal>
          <div class="tour-sheet-setlist-head">
            <div class="tour-sheet-tabs" role="tablist" aria-label="Tour details">
              <button type="button" role="tab" data-tab="setlist" id="tab-setlist" aria-controls="panel-setlist">Setlist</button>
              <button type="button" role="tab" data-tab="video" id="tab-video" aria-controls="panel-video">Video<sup></sup></button>
              <button type="button" role="tab" data-tab="merch" id="tab-merch" aria-controls="panel-merch">Merch<sup></sup></button>
            </div>
            <p class="tour-sheet-legend"><i></i>Changed between versions</p>
          </div>
          <div class="tour-sheet-panel" id="panel-setlist" role="tabpanel" aria-labelledby="tab-setlist">
          <div class="tour-sheet-versions" role="group" aria-label="Setlist versions"></div>
          <div class="tour-sheet-run">
            <b></b>
            <button type="button" class="tour-sheet-run-toggle" aria-expanded="false" aria-controls="tour-sheet-shows"></button>
          </div>
          <div class="tour-sheet-shows" id="tour-sheet-shows" inert><ol></ol></div>
          <ol class="tour-sheet-songs"></ol>
          </div>
          <div class="tour-sheet-panel" id="panel-video" role="tabpanel" aria-labelledby="tab-video" hidden>
            <ul class="tour-sheet-videos"></ul>
          </div>
          <div class="tour-sheet-panel" id="panel-merch" role="tabpanel" aria-labelledby="tab-merch" hidden>
            <ul class="tour-sheet-merch"></ul>
          </div>
        </section>
      </div>
    </div>`;
  document.body.append(dialog);

  const $ = (sel) => dialog.querySelector(sel);
  const body = $('.tour-sheet-body');
  const poster = $('.tour-sheet-poster img');
  const reveal = [...dialog.querySelectorAll('[data-reveal]'), $('.tour-sheet-close')];
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let source, restore, trigger, running = [], closing = false;
  let currentTour = ''; // 給點擊事件標記是哪個巡演

  // 點歌名展開：專輯封面、專輯、發行日、首唱、累計場次。一次只展開一首。
  function songItem(song, details, changed) {
    const li = document.createElement('li');
    if (changed) li.className = 'is-changed';
    const info = SONG.get(song);
    if (!info) { li.innerHTML = `<span class="tour-sheet-song-name"></span>`; li.firstChild.textContent = song; return li; }
    const cover = covers[info.album];
    const here = details.tourCount.get(song) || 0;
    const city = info.first_place.split('（')[0];
    const panelId = `song-${Math.random().toString(36).slice(2, 8)}`;
    li.innerHTML = `
      <button type="button" class="tour-sheet-song" aria-expanded="false" aria-controls="${panelId}">
        <span class="tour-sheet-song-name"></span>
      </button>
      <div class="tour-sheet-song-panel" id="${panelId}" inert>
        <div class="tour-sheet-song-inner">
          <div class="tour-sheet-song-head">
            <div class="tour-sheet-song-cover">${cover ? '<img alt="" loading="lazy" decoding="async">' : ''}</div>
            <div>
              <p class="tour-sheet-song-album"></p>
              <p class="tour-sheet-song-release">Released ${fullDate(info.release)}</p>
            </div>
          </div>
          <dl class="tour-sheet-song-numbers">
            <div><dt>Times performed</dt><dd>${info.count}</dd><p class="is-tour">${here} on this tour</p></div>
            <div><dt>First performed</dt>${info.first_date ? `<dd>${day(info.first_date)}</dd><p>${year(info.first_date)}<br>${city}</p>` : '<dd class="is-na">Not yet</dd>'}</div>
          </dl>
      </div>`;
    li.querySelector('.tour-sheet-song-name').textContent = song;
    li.querySelector('.tour-sheet-song-album').textContent = info.album;
    const img = li.querySelector('img');
    if (img) {
      img.alt = `${info.album} cover`;
      img.dataset.src = cover.file ? `${import.meta.env.BASE_URL}covers/${encodeURIComponent(cover.file)}` : cover.url;
      // 本機沒有這張就改用 Apple Music 的官方圖；兩個都失敗就只留色塊
      img.addEventListener('error', () => {
        if (img.src !== cover.url) img.src = cover.url;
        else img.remove();
      });
    }
    li.querySelector('button').addEventListener('click', () => {
      if (!li.classList.contains('is-open')) track('Open song', { song, tour: currentTour });
      toggleSong(li);
    });
    return li;
  }

  function toggleSong(li) {
    const songsEl = $('.tour-sheet-songs');
    for (const other of songsEl.querySelectorAll('li.is-open')) if (other !== li) setOpen(other, false);
    setOpen(li, !li.classList.contains('is-open'));
  }
  function setOpen(li, open) {
    li.classList.toggle('is-open', open);
    li.querySelector('button').setAttribute('aria-expanded', String(open));
    li.querySelector('.tour-sheet-song-panel').inert = !open;
    const img = li.querySelector('img[data-src]');
    if (open && img && !img.getAttribute('src')) img.src = img.dataset.src;
  }

  // ---- Setlist／Video／Merch 分頁：沒有內容的分頁不顯示 ----
  function selectTab(name) {
    for (const b of dialog.querySelectorAll('.tour-sheet-tabs button')) {
      const on = b.dataset.tab === name;
      b.setAttribute('aria-selected', String(on));
      b.tabIndex = on ? 0 : -1;
      dialog.querySelector(`#panel-${b.dataset.tab}`).hidden = !on;
    }
    $('.tour-sheet-legend').classList.toggle('is-off', name !== 'setlist');
  }

  // 影片依歌單順序排，同一首歌的不同版本放在一起
  function renderVideos(tourName, details) {
    const order = new Map();
    for (const v of details.versions) for (const song of v.songs) if (!order.has(song)) order.set(song, order.size);
    const list = videos.filter((v) => v.tour === tourName)
      .map((v, i) => ({ ...v, i }))
      .sort((a, b) => (order.get(a.orderBy || a.song) ?? 999) - (order.get(b.orderBy || b.song) ?? 999) || a.i - b.i);
    $('.tour-sheet-videos').replaceChildren(...list.map((v) => {
      const li = document.createElement('li');
      li.innerHTML = `
        <a class="tour-sheet-video" target="_blank" rel="noopener">
          <span class="thumb"><img alt="" loading="lazy" decoding="async"><i aria-hidden="true"></i></span>
          <b></b>
          <span class="meta"></span>
        </a>`;
      const img = li.querySelector('img');
      // YouTube 影片封面：先用高畫質（16:9），沒有就退回一般畫質，再不行只留色塊和播放鈕
      img.addEventListener('error', () => {
        if (img.src.includes('maxresdefault')) img.src = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`;
        else img.remove();
      });
      img.src = `https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg`;
      li.querySelector('b').textContent = v.song;
      li.querySelector('.meta').textContent = [v.type, v.note, v.city].filter(Boolean).join(' · ');
      // HYBE 的影片不讓其他網站內嵌播放，點了直接開 YouTube 新分頁（Bob 2026-12-01 選 B）
      const link = li.querySelector('a');
      link.href = `https://www.youtube.com/watch?v=${v.id}`;
      link.addEventListener('click', () => track('Open video', { tour: v.tour, song: v.song, type: v.type }));
      link.setAttribute('aria-label', `${v.song} ${v.type}${v.note ? ` ${v.note}` : ''}, ${v.city} (opens YouTube)`);
      return li;
    }));
    return list.length;
  }

  // Merch：巡演的 DVD／藍光。資料在 src/data/merch.json
  function renderMerch(tourName) {
    const list = merch.filter((m) => m.tour === tourName);
    $('.tour-sheet-merch').replaceChildren(...list.map((m) => {
      const li = document.createElement('li');
      li.innerHTML = `
        <a class="tour-sheet-merch-item" target="_blank" rel="noopener">
          <span class="pic"><img alt="" loading="lazy" decoding="async"></span>
          <span class="txt"><b></b><span class="meta"></span><span class="go">View</span></span>
        </a>`;
      const a = li.querySelector('a');
      if (m.url) {
        a.href = m.url;
        a.addEventListener('click', () => track('Open merch', { tour: m.tour, item: m.name }));
      } else a.removeAttribute('target');
      li.querySelector('img').src = m.image?.startsWith('http') ? m.image : `${import.meta.env.BASE_URL}merch/${encodeURIComponent(m.image || '')}`;
      li.querySelector('img').alt = m.name;
      // 浮層已經寫了巡演名，品名拿掉「2023 LE SSERAFIM TOUR 'FLAME RISES'」這段前綴，只留差異（例如 IN JAPAN 初回限定盤Blu-ray）
      const short = m.name.replace(/^(\d{4} )?LE SSERAFIM TOUR ['‘’]?[^'‘’]+['‘’]?\s*/i, '').replace(/(盤)(?=[A-Za-z])/, '$1 ') || m.name;
      li.querySelector('b').textContent = short;
      li.querySelector('a').title = m.name;
      li.querySelector('.meta').textContent = [m.format, m.release && fullDate(m.release)].filter(Boolean).join(' · ');
      if (!m.url) li.querySelector('.go').remove();
      return li;
    }));
    return list.length;
  }

  function renderTabs(tourName, details) {
    const counts = { setlist: 1, video: renderVideos(tourName, details), merch: renderMerch(tourName) };
    const tabs = [...dialog.querySelectorAll('.tour-sheet-tabs button')];
    for (const b of tabs) {
      b.hidden = !counts[b.dataset.tab];
      const sup = b.querySelector('sup');
      if (sup) sup.textContent = counts[b.dataset.tab] || '';
    }
    $('.tour-sheet-tabs').classList.toggle('is-single', tabs.filter((b) => !b.hidden).length === 1);
    selectTab('setlist');
  }

  // 點「N shows」展開這個版本的每一場：同一個城市連續的場次併成一行，城市用官方寫法
  function renderShows(shows) {
    const groups = [];
    for (const show of shows) {
      const last = groups.at(-1);
      if (last && last.city === show.city) last.dates.push(show.date);
      else groups.push({ city: show.city, country: show.country, dates: [show.date] });
    }
    const label = (dates) => dates.map((d, i) => (i && dates[i - 1].slice(5, 7) === d.slice(5, 7) ? String(+d.slice(8)) : day(d))).join(', ');
    $('.tour-sheet-shows ol').replaceChildren(...groups.map((g) => {
      const li = document.createElement('li');
      li.innerHTML = '<span class="d"></span><span class="c"></span><span class="n"></span>';
      li.querySelector('.d').textContent = label(g.dates);
      li.querySelector('.c').textContent = g.city;
      li.querySelector('.n').textContent = g.country;
      return li;
    }));
  }
  function setShowsOpen(open) {
    const run = $('.tour-sheet-run');
    run.classList.toggle('is-open', open);
    run.querySelector('button').setAttribute('aria-expanded', String(open));
    $('.tour-sheet-shows').inert = !open;
    $('.tour-sheet-shows').classList.toggle('is-open', open);
  }

  function renderVersions(details) {
    const box = $('.tour-sheet-versions');
    const songsEl = $('.tour-sheet-songs');
    const run = $('.tour-sheet-run');
    const many = details.versions.length > 1;
    $('.tour-sheet-legend').hidden = !many;
    box.hidden = !many;
    function select(index) {
      for (const [i, b] of [...box.children].entries()) b.setAttribute('aria-pressed', String(i === index));
      const v = details.versions[index];
      run.querySelector('b').textContent = shortRange(v.dates[0], v.dates.at(-1));
      run.querySelector('button').textContent = plural(v.dates.length, 'show');
      renderShows(v.shows);
      songsEl.replaceChildren(...v.songs.map((song) => songItem(song, details, many && !details.everywhere.has(song))));
    }
    box.replaceChildren(...details.versions.map((v, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = `Ver. ${i + 1}`;
      b.addEventListener('click', () => select(i));
      return b;
    }));
    run.hidden = !details.versions.length;
    setShowsOpen(false);
    if (details.versions.length) select(0);
    else songsEl.replaceChildren(Object.assign(document.createElement('li'), { textContent: 'No setlist yet.' }));
  }

  // 海報從輪播上的位置（source）飛到浮層裡的位置
  function flyFrom(rect) {
    const to = poster.getBoundingClientRect();
    const s = rect.width / to.width;
    const dx = rect.left + rect.width / 2 - (to.left + to.width / 2);
    const dy = rect.top + rect.height / 2 - (to.top + to.height / 2);
    return `translate(${dx}px, ${dy}px) rotate(${rect.angle || 0}deg) scale(${s})`;
  }

  function stop() { for (const a of running) a.cancel(); running = []; }

  function animateOpen() {
    stop();
    if (reduce()) {
      running = [dialog.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200 })];
      return;
    }
    const ease = 'cubic-bezier(.2,.8,.2,1)';
    running = [
      poster.animate([{ transform: flyFrom(source) }, { transform: 'none' }], { duration: 750, easing: ease }),
      dialog.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, pseudoElement: '::backdrop', fill: 'both' }),
      ...reveal.map((el, i) => el.animate(
        [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }],
        { duration: 500, delay: 280 + i * 70, easing: ease, fill: 'backwards' })),
    ];
  }

  async function dismiss() {
    if (closing || !dialog.open) return;
    closing = true;
    stop();
    if (!reduce()) {
      const ease = 'cubic-bezier(.5,0,.3,1)';
      const out = [
        ...reveal.map((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' })),
        poster.animate([{ transform: 'none' }, { transform: flyFrom(source) }], { duration: 520, easing: ease, fill: 'forwards' }),
        dialog.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 520, pseudoElement: '::backdrop', fill: 'forwards' }),
      ];
      await Promise.all(out.map((a) => a.finished.catch(() => {})));
      running = out;
    } else {
      const a = dialog.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'forwards' });
      await a.finished.catch(() => {});
      running = [a];
    }
    dialog.close();
    stop();
    document.documentElement.classList.remove('has-sheet');
    restore?.();
    trigger?.focus({ preventScroll: true });
    closing = false;
  }

  $('.tour-sheet-close').addEventListener('click', dismiss);
  // 分頁：點選或左右鍵切換
  const tabList = $('.tour-sheet-tabs');
  tabList.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.getAttribute('aria-selected') !== 'true') track('Switch tab', { tab: b.dataset.tab, tour: currentTour });
    selectTab(b.dataset.tab);
  });
  tabList.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const shown = [...tabList.querySelectorAll('button:not([hidden])')];
    const i = shown.indexOf(document.activeElement);
    const next = shown[(i + (e.key === 'ArrowRight' ? 1 : shown.length - 1)) % shown.length];
    track('Switch tab', { tab: next.dataset.tab, tour: currentTour });
    selectTab(next.dataset.tab); next.focus();
  });
  $('.tour-sheet-run-toggle').addEventListener('click', () => setShowsOpen(!$('.tour-sheet-run').classList.contains('is-open')));
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); dismiss(); });
  // 點海報和文字以外的空白處也會關閉
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target === body || e.target.classList.contains('tour-sheet-poster')) dismiss();
  });

  return {
    get open() { return dialog.open; },
    // rect：海報在輪播上的螢幕位置 { left, top, width, height, angle }
    show({ id, tour }, rect, opener, onClose) {
      source = rect; trigger = opener; restore = onClose;
      currentTour = tour.name;
      track('Open tour', { tour: tour.name });
      const details = tourDetails(tour.name);
      dialog.style.setProperty('--tour', TOUR_COLOR[tour.name] || '#7ba6de');
      dialog.classList.toggle('is-landscape', !!POSTER_RATIO[id]);
      poster.style.aspectRatio = POSTER_RATIO[id] || '840 / 1200';
      poster.src = `${import.meta.env.BASE_URL}posters/${id}.webp`;
      poster.alt = `${tour.name} tour poster`;
      $('.tour-sheet-dates').textContent = details.dates;
      $('h2').textContent = tour.name;
      $('dl').innerHTML = `
        <div><dt>Shows</dt><dd>${details.total}</dd></div>
        <div><dt>Countries</dt><dd>${details.countries}</dd></div>
        <div><dt>Cities</dt><dd>${details.cities}</dd></div>
        <div><dt>Audience</dt><dd>${details.audience ?? '<span class="is-na">Not disclosed</span>'}</dd></div>`;
      renderVersions(details);
      renderTabs(tour.name, details);
      document.documentElement.classList.add('has-sheet');
      dialog.showModal();
      dialog.scrollTop = 0; body.scrollTop = 0;
      $('.tour-sheet-info').scrollTop = 0;
      $('.tour-sheet-close').focus({ preventScroll: true });
      animateOpen();
    },
  };
}
