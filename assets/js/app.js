/* ZalxZhu — hub proyek. Semua konten datang dari data/site.json (dan Supabase untuk berita). */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /* Pembuat elemen: semua teks lewat textContent, jadi aman untuk konten dari luar (Supabase). */
  function el(tag, attrs = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      n.append(kid.nodeType ? kid : document.createTextNode(kid));
    }
    return n;
  }

  /* Hanya tautan http(s) absolut yang dipakai; nilai kosong/undefined menghasilkan '' (bukan ".../undefined"). */
  function safeUrl(u) {
    if (typeof u !== 'string' || !/^https?:\/\//i.test(u.trim())) return '';
    try { return new URL(u.trim()).href; } catch { return ''; }
  }

  /* Gambar dengan huruf awal di belakangnya: kalau gambar gagal dimuat, yang terlihat tinggal huruf. */
  function pic(src, alt = '', cls = '') {
    const u = safeUrl(src);
    if (!u) return null;
    const i = el('img', { src: u, alt, class: cls, loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
    i.addEventListener('error', () => i.remove());
    return i;
  }

  const initial = (name) => (String(name || '?').trim()[0] || '?').toUpperCase();

  /* ---------------------------------------------------------------- Tema */
  const sysDark = matchMedia('(prefers-color-scheme: dark)');
  const themeBtn = $('#themeBtn');
  const metaTheme = $('meta[name="theme-color"]');
  const ICON = {
    sun: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  };
  const effectiveTheme = () => root.dataset.theme || (sysDark.matches ? 'dark' : 'light');
  const giscusTheme = () => (effectiveTheme() === 'dark' ? 'transparent_dark' : 'noborder_light');

  function syncGiscus() {
    const f = $('iframe.giscus-frame');
    f?.contentWindow?.postMessage({ giscus: { setConfig: { theme: giscusTheme() } } }, 'https://giscus.app');
  }
  function paintTheme() {
    const dark = effectiveTheme() === 'dark';
    themeBtn.innerHTML = dark ? ICON.sun : ICON.moon;
    themeBtn.setAttribute('aria-label', dark ? 'Pakai tema terang' : 'Pakai tema gelap');
    if (metaTheme) metaTheme.content = dark ? '#12172A' : '#F3F4FA';
    syncGiscus();
  }
  themeBtn.addEventListener('click', () => {
    const next = effectiveTheme() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('zz-theme', next); } catch { /* mode privat */ }
    paintTheme();
  });
  sysDark.addEventListener('change', paintTheme);
  paintTheme();

  /* ---------------------------------------------------------------- Data */
  let D = null;

  async function boot() {
    $('#year').textContent = new Date().getFullYear();
    try {
      const r = await fetch('data/site.json', { cache: 'no-cache' });
      if (!r.ok) throw new Error(r.status);
      D = await r.json();
    } catch {
      showLoadError();
      return;
    }
    renderProfile();
    renderProjects();
    initEllen();
    initDialog();
    initGiscus();
    initSpy();
    loadNews();
    loadStatus();
    $('#statusRefresh').addEventListener('click', () => loadStatus());
    setInterval(() => { if (!document.hidden) loadStatus(); }, 60000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() - lastChecked > 60000) loadStatus();
    });
  }

  function showLoadError() {
    const msg = () => el('div', {},
      el('p', { class: 'muted', text: 'Data situs tidak bisa dimuat.' }),
      el('button', { class: 'btn btn-outline btn-sm', type: 'button', style: 'margin-top:12px', text: 'Muat ulang' }));
    for (const id of ['#projects', '#feed', '#statusList']) {
      const box = $(id);
      const m = msg();
      m.querySelector('button').addEventListener('click', () => location.reload());
      box.replaceChildren(m);
      box.setAttribute('aria-busy', 'false');
    }
    $('#live').replaceChildren(el('span', { class: 'live-note', text: 'Status bot belum bisa dibaca.' }));
    $('#ellen').remove();
  }

  /* ---------------------------------------------------------------- Profil & hero */
  const joinList = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} dan ${a[a.length - 1]}` : a[0]);

  function renderProfile() {
    const p = D.profile || {};
    if (p.name) {
      $('#brandName').textContent = p.name;
      $('#byText').textContent = `Oleh ${p.name}`;
    }
    if (p.tagline) {
      // kata bertanda hubung (mis. "benar-benar") dijaga satu baris supaya tidak patah di tanda hubungnya
      const parts = p.tagline.split(/(\S+-\S+)/).map((t, i) => (i % 2 ? el('span', { class: 'nb', text: t }) : t));
      $('#judul').replaceChildren(...parts);
    }

    for (const id of ['#brandAvatar', '#byAvatar']) {
      const u = safeUrl(p.avatar);
      const i = $(id);
      if (!u) continue;
      i.src = u;
      i.referrerPolicy = 'no-referrer';
      i.hidden = false;
      i.addEventListener('error', () => { i.hidden = true; });
    }

    for (const [id, url] of [['#ghLink', p.github], ['#chLink', p.channel], ['#ghFoot', p.github], ['#chFoot', p.channel]]) {
      const u = safeUrl(url);
      if (u) { $(id).href = u; $(id).hidden = false; }
    }

    // Kalimat pembuka disusun dari data proyek yang aktif
    const active = (D.projects || []).filter((x) => x.state === 'aktif');
    const bots = active.filter((x) => /bot/i.test(x.tag || '')).map((x) => x.name);
    const tools = active.filter((x) => !/bot/i.test(x.tag || '')).map((x) => x.name);
    const parts = [];
    if (bots.length) parts.push(`bot WhatsApp seperti ${joinList(bots)}`);
    if (tools.length) parts.push(`alat web seperti ${joinList(tools)}`);
    if (parts.length) $('#lead').textContent = `${p.name || 'Saya'} membuat ${parts.join(', serta ')}.`;
  }

  /* ---------------------------------------------------------------- Proyek */
  const STATE_LABEL = { aktif: 'Aktif', segera: 'Segera hadir', pensiun: 'Pensiun' };

  function actionLink(x, cls) {
    const u = safeUrl(x.url);
    if (!u) return null;
    const label = x.cta || 'Buka';
    return el('a', { class: cls, href: u, target: '_blank', rel: 'noopener', 'aria-label': `${label}: ${x.name}`, text: label });
  }

  function featureEl(x) {
    return el('article', { class: 'feature' },
      el('div', { class: 'feature-media', 'aria-hidden': 'true' }, initial(x.name), pic(x.thumb)),
      el('div', { class: 'feature-body' },
        el('p', { class: 'kind', text: x.tag }),
        el('h3', { text: x.name }),
        el('p', { class: 'desc', text: x.desc }),
        actionLink(x, 'btn btn-primary')));
  }

  function rowEl(x) {
    return el('li', { class: `prow is-${x.state}` },
      el('span', { class: 'tile', 'aria-hidden': 'true' }, initial(x.name), pic(x.thumb)),
      el('div', { class: 'pname' }, el('h4', { text: x.name }), el('span', { text: x.tag })),
      el('p', { class: 'pdesc', text: x.desc }),
      (() => { const a = actionLink(x, 'btn btn-outline btn-sm'); return a ? el('div', { class: 'pact' }, a) : null; })());
  }

  function renderProjects() {
    const list = D.projects || [];
    const box = $('#projects');
    box.replaceChildren();
    const feat = list.find((x) => x.state === 'aktif' && safeUrl(x.thumb));
    const order = ['aktif', 'segera', 'pensiun'];
    const extra = [...new Set(list.map((x) => x.state))].filter((s) => s && !order.includes(s));

    for (const st of [...order, ...extra]) {
      const all = list.filter((x) => x.state === st);
      if (!all.length) continue;
      const rows = all.filter((x) => x !== feat);
      box.append(el('div', { class: 'group' },
        el('h3', { class: 'group-title' }, STATE_LABEL[st] || st, el('small', { text: `${all.length} proyek` })),
        st === 'aktif' && feat ? el('div', { style: 'margin:20px 0 8px' }, featureEl(feat)) : null,
        rows.length ? el('ul', { class: 'plist' }, rows.map(rowEl)) : null));
    }
    if (!box.children.length) box.append(el('p', { class: 'muted', text: 'Belum ada proyek yang ditampilkan.' }));
    box.setAttribute('aria-busy', 'false');
  }

  /* ---------------------------------------------------------------- Berita */
  const dateLabel = (v) => {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  async function loadNews() {
    const box = $('#feed');
    let items = (D.news || []).map((n) => ({ date: n.date, title: n.title, text: n.text, media: n.media, video: n.video }));
    let remoteFailed = false;
    const s = D.supabase;

    if (s?.url && s?.key) {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), 7000);
      try {
        const r = await fetch(`${s.url}/rest/v1/news?select=*&order=created_at.desc`, {
          headers: { apikey: s.key, Authorization: `Bearer ${s.key}` },
          signal: ctl.signal,
        });
        if (!r.ok) throw new Error(r.status);
        const rows = await r.json();
        items.push(...rows.map((x) => ({ date: x.created_at, title: x.title, text: x.content, media: x.media_url, video: x.type === 'video' })));
      } catch { remoteFailed = true; }
      clearTimeout(timer);
    }

    items = items.filter((x) => x.title).sort((a, b) => new Date(b.date) - new Date(a.date));

    if (!items.length) {
      box.replaceChildren(el('p', { class: 'muted', text: remoteFailed ? 'Berita belum bisa dimuat. Coba muat ulang halaman sebentar lagi.' : 'Belum ada berita. Cek lagi nanti.' }));
    } else {
      box.replaceChildren(el('ol', { class: 'feed' }, items.map((x) => {
        const u = safeUrl(x.media);
        const media = !u ? null : x.video
          ? el('video', { class: 'media', src: u, controls: true, preload: 'metadata', playsinline: true })
          : pic(u, `Lampiran untuk ${x.title}`, 'media');
        return el('li', { class: 'post' },
          el('time', { datetime: String(x.date || '').slice(0, 10), text: dateLabel(x.date) }),
          el('div', {}, el('h3', { text: x.title }), el('p', { text: x.text }), media));
      })));
    }
    box.setAttribute('aria-busy', 'false');
  }

  /* ---------------------------------------------------------------- Status bot */
  const rtf = new Intl.RelativeTimeFormat('id', { numeric: 'auto' });
  function rel(ts) {
    const s = Math.round((ts - Date.now()) / 1000);
    const a = Math.abs(s);
    if (a < 60) return rtf.format(s, 'second');
    if (a < 3600) return rtf.format(Math.round(s / 60), 'minute');
    if (a < 86400) return rtf.format(Math.round(s / 3600), 'hour');
    return rtf.format(Math.round(s / 86400), 'day');
  }
  const STATE_TEXT = { on: 'Online', off: 'Offline', unk: 'Tidak terbaca' };

  let statusResults = [];
  let statusLoaded = false;
  let lastChecked = 0;
  let checking = false;

  async function checkOne(s) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 8000);
    try {
      const r = await fetch(`/api/status?id=${encodeURIComponent(s.gist)}`, { signal: ctl.signal });
      if (!r.ok) throw new Error(r.status);
      const j = await r.json();
      const last = Number(j.last_update);
      if (!Number.isFinite(last)) throw new Error('last_update');
      return { name: s.name, state: Date.now() - last < 120000 ? 'on' : 'off', last };
    } catch {
      return { name: s.name, state: 'unk' };
    } finally { clearTimeout(timer); }
  }

  async function loadStatus() {
    if (checking) return;
    const list = D.status || [];
    const btn = $('#statusRefresh');
    if (!list.length) {
      $('#statusList').replaceChildren(el('p', { class: 'muted', text: 'Belum ada bot yang dipantau.' }));
      $('#live').replaceChildren();
      btn.hidden = true;
      return;
    }
    checking = true;
    btn.disabled = true;
    btn.textContent = 'Memeriksa…';
    statusResults = await Promise.all(list.map(checkOne));
    statusLoaded = true;
    lastChecked = Date.now();
    checking = false;
    btn.disabled = false;
    btn.textContent = 'Periksa ulang';
    renderStatus();
  }

  function renderStatus() {
    $('#statusChecked').textContent = `Terakhir diperiksa ${new Date(lastChecked).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`;

    $('#statusList').replaceChildren(el('ul', { class: 'slist' }, statusResults.map((r) =>
      el('li', { class: 'srow' },
        el('h3', { text: r.name }),
        el('span', { class: `state ${r.state}` }, el('i', { class: `dot ${r.state}` }), STATE_TEXT[r.state]),
        el('p', { class: 'when', title: r.last ? new Date(r.last).toLocaleString('id-ID') : null,
          text: r.state === 'unk' ? 'Status belum bisa diambil. Coba periksa ulang.' : `Update terakhir ${rel(r.last)}` })))));
    $('#statusList').setAttribute('aria-busy', 'false');

    const live = $('#live');
    if (statusResults.every((r) => r.state === 'unk')) {
      live.replaceChildren(el('span', { class: 'live-note', text: 'Status bot belum bisa dibaca saat ini.' }));
    } else {
      live.replaceChildren(...statusResults.map((r) =>
        el('a', { href: '#status' }, el('i', { class: `dot ${r.state}` }), `${r.name} ${STATE_TEXT[r.state].toLowerCase()}`)));
    }
    ellen?.onStatus();
  }

  /* ---------------------------------------------------------------- Ellen Joe */
  let ellen = null;

  function initEllen() {
    const E = D.ellen;
    const box = $('#ellen');
    if (!E) { box.remove(); return; }

    const log = $('#ellenLog');
    const stateEl = $('#ellenState');
    const toast = $('#ellenToast');
    const dot = $('#ellenDot');
    const fab = $('#ellenFab');
    const panel = $('#ellenPanel');
    const chipMusic = $('#chipMusic');
    const wide = matchMedia('(min-width: 1180px)');

    const img = safeUrl(E.image);
    for (const i of $$('img', box)) {
      if (img) { i.src = img; i.addEventListener('error', () => i.remove()); } else i.remove();
    }

    const audio = new Audio();
    audio.loop = true;
    audio.volume = 0.25;
    audio.preload = 'none';
    const music = safeUrl(E.music);
    if (music) audio.src = music; else chipMusic.hidden = true;

    let asleep = false;
    let idleT;
    let toastT;
    let clicks = 0;
    let lastLine = -1;
    let queue = Promise.resolve();
    const said = new Set();

    const playing = () => !audio.paused;
    function paint() {
      box.classList.toggle('is-asleep', asleep);
      stateEl.textContent = asleep ? 'tidur' : playing() ? `memutar ${E.song || 'lagu'}` : 'terjaga';
      chipMusic.textContent = playing() ? 'Jeda lagu' : 'Putar lagu';
    }
    audio.addEventListener('play', paint);
    audio.addEventListener('pause', paint);

    function addMsg(cls, text) {
      const li = el('li', { class: `msg ${cls}` }, el('span', { text }));
      log.append(li);
      while (log.children.length > 14) log.firstElementChild.remove();
      log.scrollTop = log.scrollHeight;
    }

    function armSleep() {
      clearTimeout(idleT);
      if (asleep || !E.sleep) return;
      idleT = setTimeout(() => say(E.sleep, true), 30000);
    }
    function wake() {
      if (asleep) { asleep = false; paint(); }
      armSleep();
    }

    function notifyClosed(text) {
      if (wide.matches || box.classList.contains('open')) return;
      toast.textContent = text;
      toast.hidden = false;
      dot.hidden = false;
      clearTimeout(toastT);
      toastT = setTimeout(() => { toast.hidden = true; }, 6000);
    }

    function say(text, sleep = false) {
      if (!text) return queue;
      queue = queue.then(async () => {
        if (sleep) asleep = true;
        paint();
        const typing = el('li', { class: 'msg typing', 'aria-hidden': 'true' }, el('span', {}, el('i'), el('i'), el('i')));
        log.append(typing);
        log.scrollTop = log.scrollHeight;
        await wait(reduceMotion ? 0 : Math.min(1000, 380 + text.length * 16));
        typing.remove();
        addMsg('bot', text);
        notifyClosed(text);
        armSleep();
      });
      return queue;
    }

    function userSay(text) {
      addMsg('user', text);
      wake();
    }

    function statusSummary() {
      if (!statusLoaded) return 'Sebentar, masih kuperiksa.';
      return statusResults.map((r) => `${r.name}: ${STATE_TEXT[r.state].toLowerCase()}`).join(' • ');
    }

    function setOpen(v) {
      box.classList.toggle('open', v);
      fab.setAttribute('aria-expanded', String(v));
      if (v) {
        toast.hidden = true;
        dot.hidden = true;
        wake();
        setTimeout(() => { log.scrollTop = log.scrollHeight; panel.focus({ preventScroll: true }); }, 0);
      }
    }
    fab.addEventListener('click', () => setOpen(!box.classList.contains('open')));
    $('#ellenClose').addEventListener('click', () => { setOpen(false); fab.focus({ preventScroll: true }); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && box.classList.contains('open')) { setOpen(false); fab.focus({ preventScroll: true }); }
    });

    $('#ellenAvatar').addEventListener('click', () => {
      clicks++;
      userSay('Mengetuk Ellen');
      const L = E.lines || [];
      if (clicks % 7 === 0 && E.angry) { say(E.angry); return; }
      if (!L.length) return;
      let i;
      do { i = Math.floor(Math.random() * L.length); } while (L.length > 1 && i === lastLine);
      lastLine = i;
      say(L[i]);
    });

    $('#chipStatus').addEventListener('click', () => {
      userSay('Status bot?');
      say(statusSummary());
    });

    chipMusic.addEventListener('click', async () => {
      if (audio.paused) {
        userSay('Putar lagu');
        try { await audio.play(); say(`♪ ${E.song || 'Lagu'}`); } catch { say('Lagunya tidak mau diputar sekarang.'); }
      } else {
        userSay('Jeda lagu');
        audio.pause();
        say('Oke, kujeda.');
      }
    });

    paint();
    armSleep();
    if (E.pages?.home) setTimeout(() => say(E.pages.home), 700);

    ellen = {
      onSection(id) {
        if (id === 'home' || said.has(id) || !E.pages?.[id]) return;
        said.add(id);
        say(E.pages[id]);
      },
      onStatus() {},
    };
  }

  /* ---------------------------------------------------------------- Menu aktif mengikuti gulir */
  function initSpy() {
    const ids = ['home', 'proyek', 'news', 'status', 'diskusi'];
    const secs = ids.map((id) => document.getElementById(id)).filter(Boolean);
    const links = $$('#nav a');
    let cur = '';
    let tick;

    function run() {
      const head = parseFloat(getComputedStyle(root).getPropertyValue('--header-h')) || 64;
      let id = secs[0].id;
      for (const s of secs) if (s.getBoundingClientRect().top <= head + 60) id = s.id;
      if (innerHeight + scrollY >= root.scrollHeight - 4) id = secs[secs.length - 1].id;
      if (id === cur) return;
      cur = id;
      for (const a of links) {
        if (a.hash === `#${id}`) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
      }
      ellen?.onSection(id);
    }
    addEventListener('scroll', () => { cancelAnimationFrame(tick); tick = requestAnimationFrame(run); }, { passive: true });
    addEventListener('resize', run);
    run();
  }

  /* ---------------------------------------------------------------- Diskusi (Giscus), dimuat saat terlihat */
  function initGiscus() {
    const box = $('#giscus');
    let loaded = false;

    function load() {
      if (loaded) return;
      loaded = true;
      box.replaceChildren();
      const s = el('script', {
        src: 'https://giscus.app/client.js',
        'data-repo': 'rhamt24/zalxzhu.my.id',
        'data-repo-id': 'R_kgDOPIa_rg',
        'data-category': 'General',
        'data-category-id': 'DIC_kwDOPIa_rs4C1LCD',
        'data-mapping': 'pathname',
        'data-reactions-enabled': '1',
        'data-input-position': 'top',
        'data-theme': giscusTheme(),
        'data-lang': 'id',
        crossorigin: 'anonymous',
        async: true,
      });
      s.addEventListener('error', () => box.replaceChildren(el('p', { class: 'muted' },
        'Diskusi tidak bisa dimuat. Buka langsung di ',
        el('a', { href: 'https://github.com/rhamt24/zalxzhu.my.id/discussions', target: '_blank', rel: 'noopener', text: 'GitHub Discussions' }), '.')));
      box.append(s);
    }

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { load(); io.disconnect(); } }, { rootMargin: '400px' });
      io.observe(box);
    } else load();
  }

  /* ---------------------------------------------------------------- Dialog QRIS */
  function initDialog() {
    const dlg = $('#qris');
    const qr = safeUrl(D.profile?.qris);
    const open = () => {
      if (!qr) return;
      const i = $('#qrisImg');
      if (!i.getAttribute('src')) i.src = qr;
      if (typeof dlg.showModal === 'function') dlg.showModal(); else window.open(qr, '_blank', 'noopener');
    };
    for (const id of ['#qrisOpen', '#qrisOpen2', '#qrisOpen3']) {
      const b = $(id);
      if (qr) b.addEventListener('click', open); else b.hidden = true;
    }
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  }

  boot();
})();
