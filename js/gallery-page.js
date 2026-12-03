(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hasDb = () => { try { return typeof db !== 'undefined' && !!db; } catch (e) { return false; } };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const LABELS = { logo: 'Logotypy', banner: 'Bannery', miniatura: 'Miniatury', wizytowka: 'Wizytówki i ulotki', produkt: 'Produkty', film: 'Filmy i shorty' };
  const parseVideo = u => window.creatiooVideo?.parse(u) || null;

  const mas = $('#mas'), bar = $('#fbar'), chips = $('#chips'), count = $('#gCount');
  const dlg = $('#lb'), lbImg = $('#lbImg'), lbCount = $('#lbCount'), lbCat = $('#lbCat'), lbTitle = $('#lbTitle'), lbDesc = $('#lbDesc'), lbMeta = $('#lbMeta');
  const lbPrev = $('#lbPrev'), lbNext = $('#lbNext'), lbClose = $('#lbClose'), lbStage = $('#lbStage');
  const lbVideo = document.createElement('div');
  lbVideo.className = 'lb-video';
  lbVideo.hidden = true;
  lbStage.appendChild(lbVideo);

  const cdn = (u, w) => {
    if (typeof u === 'string' && /res\.cloudinary\.com/.test(u) && u.includes('/upload/') && !/\/upload\/[^/]*(f_auto|q_auto|w_\d)/.test(u)) {
      return u.replace('/upload/', `/upload/f_auto,q_auto,w_${w}/`);
    }
    return u;
  };
  // Thumbnail widths to choose from; the browser picks one for the column width and screen density
  const THUMB_W = [480, 720, 900];
  const SIZES = '(min-width: 1552px) 462px, (min-width: 1000px) 30vw, 45vw';
  const srcset = u => (cdn(u, 900) === u ? '' : THUMB_W.map(w => `${cdn(u, w)} ${w}w`).join(', '));
  const abs = u => { try { return new URL(u, location.href).href; } catch (e) { return u; } };
  const withFallback = (img, original) => {
    img.addEventListener('error', () => { if (img.src !== abs(original)) { img.removeAttribute('srcset'); img.src = original; } }, { once: true });
  };

  let items = [], filter = 'all', list = [], current = 0, opener = null, pushed = false;

  const colsNow = () => (innerWidth >= 1000 ? 3 : 2);

  // Image proportions remembered from earlier visits, so the grid can be laid out without measuring every image again
  const RATIOS = 'galleryRatios';
  let ratios = {};
  try { ratios = JSON.parse(localStorage.getItem(RATIOS)) || {}; } catch (e) {}
  const known = r => typeof r === 'number' && r > .05 && r < 20;
  const saveRatios = () => {
    const keep = {};
    items.forEach(p => { if (p.measured) keep[p.img] = +p.ar.toFixed(4); });
    try { localStorage.setItem(RATIOS, JSON.stringify(keep)); } catch (e) {}
  };

  const loadRatio = p => new Promise(res => {
    if (p.ar) return res();
    const im = new Image();
    const done = () => {
      p.measured = !!(im.naturalWidth && im.naturalHeight);
      p.ar = p.measured ? im.naturalWidth / im.naturalHeight : 4 / 3;
      res();
    };
    const t = setTimeout(() => { p.ar = p.ar || 4 / 3; res(); }, 6000);
    im.onload = () => { clearTimeout(t); done(); };
    im.onerror = () => {
      if (im.src !== abs(p.img)) { im.src = p.img; return; }
      clearTimeout(t); p.ar = 4 / 3; res();
    };
    im.src = p.probe;
  });

  const skeleton = () => {
    const n = colsNow();
    const heights = [1.25, .8, 1, .75, 1.2, .9];
    mas.innerHTML = Array.from({ length: n }, (_, c) =>
      `<div class="mas-col">${[0, 1].map(r => `<div class="sk" style="aspect-ratio:1/${heights[(c * 2 + r) % heights.length]}"></div>`).join('')}</div>`
    ).join('');
  };

  // Cards open from below as they scroll into view, columns slightly staggered
  const io = !reduce && 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    }), { rootMargin: '0px 0px -8% 0px' })
    : null;
  if (io) document.documentElement.classList.add('g-anim');

  const render = () => {
    const n = colsNow();
    // the caption under each image adds roughly this much height, relative to the column width
    const capH = innerWidth >= 640 ? .16 : .3;
    const cols = Array.from({ length: n }, (_, c) => ({ c, h: 0, html: '' }));
    list.forEach((p, i) => {
      const col = cols.reduce((a, b) => (b.h < a.h ? b : a));
      col.h += 1 / (p.ar || 4 / 3) + capH;
      const title = p.title || p.label;
      col.html += `<button class="shot${p.video ? ' is-video' : ''}" type="button" data-i="${i}" style="--d:${col.c * 70}ms" aria-label="${p.video ? 'Odtwórz' : 'Powiększ'}: ${esc(p.alt)}"><span class="shot-img" style="--ar:${(p.ar || 4 / 3).toFixed(4)}">${p.video ? '<span class="play" aria-hidden="true"></span>' : ''}${p.img ? `<img src="${esc(p.thumb)}"${p.srcset ? ` srcset="${esc(p.srcset)}" sizes="${SIZES}"` : ''} alt="${esc(p.alt)}" decoding="async"${i > 5 ? ' loading="lazy"' : ''}>` : `<span class="shot-ph" aria-hidden="true"><small>${p.video?.kind === 'tiktok' ? 'TikTok' : 'Wideo'}</small></span>`}</span><span class="cap" aria-hidden="true"><b>${esc(title)}</b>${p.title ? `<small>${esc(p.label)}</small>` : ''}</span></button>`;
    });
    io?.disconnect();
    mas.innerHTML = cols.map(c => `<div class="mas-col">${c.html}</div>`).join('');
    mas.dataset.cols = n;
    mas.querySelectorAll('.shot').forEach(shot => {
      io?.observe(shot);
      const img = shot.querySelector('img');
      if (!img) return;
      withFallback(img, list[+shot.dataset.i].img);
      if (img.complete && img.naturalWidth) img.classList.add('on');
      else img.addEventListener('load', () => img.classList.add('on'), { once: true });
    });
  };

  // Videos live only in their own tab, "Wszystkie" shows the graphic work
  const SEPARATE = ['film'];
  const inAll = p => !SEPARATE.includes(p.cat);
  const visible = () => (filter === 'all' ? items.filter(inAll) : items.filter(p => p.cat === filter));

  const show = async (animate) => {
    list = visible();
    count.textContent = `(${String(list.length).padStart(2, '0')})`;
    if (animate && !reduce) { mas.classList.add('swap'); await new Promise(r => setTimeout(r, 160)); }
    const fresh = list.some(p => !p.ar);
    await Promise.all(list.map(loadRatio));
    if (fresh) saveRatios();
    render();
    requestAnimationFrame(() => mas.classList.remove('swap'));
  };

  const buildChips = () => {
    const order = Object.keys(LABELS);
    const present = [...new Set(items.map(p => p.cat))].sort((a, b) => {
      const ia = order.indexOf(a), ib = order.indexOf(b);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
    const label = c => LABELS[c] || items.find(p => p.cat === c)?.catLabel || c;
    const defs = [['all', 'Wszystkie', items.filter(inAll).length], ...present.map(c => [c, label(c), items.filter(p => p.cat === c).length])];
    chips.innerHTML = defs.map(([k, l, n]) => `<button class="chip" type="button" data-k="${esc(k)}" aria-pressed="${k === filter}">${esc(l)}<small>${n}</small></button>`).join('');
    bar.hidden = present.length < 2;
    chips.onclick = e => {
      const b = e.target.closest('.chip');
      if (!b || b.dataset.k === filter) return;
      filter = b.dataset.k;
      chips.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', x === b));
      const u = new URL(location.href);
      if (filter === 'all') u.searchParams.delete('kat'); else u.searchParams.set('kat', filter);
      history.replaceState(history.state, '', u);
      show(true);
    };
  };

  const fail = () => {
    bar.hidden = true;
    count.textContent = '';
    mas.innerHTML = '<div class="g-state"><h2>Nie udało się wczytać projektów</h2><p>Sprawdź połączenie i spróbuj ponownie. Jeśli problem wraca, napisz do mnie.</p><button class="btn" type="button" id="retry">Spróbuj ponownie</button></div>';
    $('#retry').onclick = load;
  };

  async function load() {
    skeleton();
    if (!hasDb()) return fail();
    let docs;
    try {
      const snap = await db.collection('gallery').orderBy('order').get();
      docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) { console.error(e); return fail(); }
    items = docs.map(d => {
      // A video link pasted into the cover field is treated as the video itself
      const coverIsVideo = !!(d.imageUrl && parseVideo(d.imageUrl));
      const video = parseVideo(d.videoUrl || (coverIsVideo ? d.imageUrl : ''));
      return { d, video, cover: (coverIsVideo ? '' : d.imageUrl) || video?.poster || '' };
    }).filter(x => x.cover || x.video).map(({ d, video, cover }, i) => {
      const cat = d.cat || 'inne';
      const label = LABELS[cat] || d.catLabel || cat;
      // Videos keep a fixed frame: 9:16 for shorts, 16:9 for everything else
      const vertical = video ? (typeof d.vertical === 'boolean' ? d.vertical : video.short) : false;
      return {
        id: d.id, cat, label,
        title: d.title || '', desc: d.desc || '', tools: d.tools || '', time: d.time || '', year: d.year || '',
        img: cover, probe: cdn(cover, 80), thumb: cdn(cover, 900), srcset: cover ? srcset(cover) : '', full: cdn(cover, 1800),
        ...(video ? { video, vertical, ar: vertical ? 9 / 16 : 16 / 9 } : known(ratios[cover]) ? { ar: ratios[cover], measured: true } : {}),
        alt: d.title || `${label}, projekt ${i + 1}`
      };
    });
    if (!items.length) {
      bar.hidden = true;
      count.textContent = '';
      mas.innerHTML = '<div class="g-state"><h2>Galeria jest jeszcze pusta</h2><p>Nowe projekty pojawią się tutaj wkrótce.</p></div>';
      return;
    }
    const want = new URLSearchParams(location.search).get('kat');
    filter = want && items.some(p => p.cat === want) ? want : 'all';
    const wanted = new URLSearchParams(location.search).get('projekt');
    // A shared link to a video opens the video tab, since videos are not in "Wszystkie"
    const wantedItem = wanted && items.find(p => p.id === wanted);
    if (wantedItem && filter === 'all' && !inAll(wantedItem)) filter = wantedItem.cat;
    buildChips();
    await show(false);
    const at = wanted ? list.findIndex(p => p.id === wanted) : -1;
    if (at >= 0) {
      const u = new URL(location.href);
      u.searchParams.delete('projekt');
      history.replaceState(history.state, '', u);
      open(at);
    }
  }

  const stopVideo = () => {
    lbVideo.replaceChildren();
    lbVideo.hidden = true;
    lbStage.classList.remove('is-video');
  };

  const playVideo = p => {
    const v = p.video;
    lbStage.classList.add('is-video');
    lbVideo.hidden = false;
    lbVideo.style.setProperty('--vr', p.vertical ? 9 / 16 : 16 / 9);
    if (v.kind === 'youtube' || v.kind === 'tiktok') {
      lbVideo.innerHTML = `<iframe src="${esc(v.embed)}" title="${esc(p.title || 'Film')}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    } else {
      lbVideo.innerHTML = `<video src="${esc(v.src)}"${p.img ? ` poster="${esc(p.full)}"` : ''} controls autoplay playsinline preload="metadata"></video>`;
    }
  };

  const paintLightbox = () => {
    const p = list[current];
    if (!p) return;
    stopVideo();
    if (p.video) {
      lbImg.removeAttribute('src');
      playVideo(p);
    }
    lbImg.classList.remove('on');
    lbImg.onload = () => lbImg.classList.add('on');
    lbImg.onerror = () => { if (lbImg.src !== abs(p.img)) lbImg.src = p.img; else lbImg.classList.add('on'); };
    if (!p.video) lbImg.src = p.full;
    lbImg.alt = p.alt;
    lbCount.textContent = `${current + 1} / ${list.length}`;
    lbCat.textContent = p.label;
    lbTitle.textContent = p.title;
    lbDesc.textContent = p.desc;
    const meta = [['Narzędzia', p.tools], ['Czas realizacji', p.time], ['Rok', p.year]].filter(m => m[1]);
    lbMeta.innerHTML = meta.map(([k, v]) => `<span><b>${k}</b>${esc(v)}</span>`).join('');
    lbPrev.disabled = current === 0;
    lbNext.disabled = current === list.length - 1;
    [current - 1, current + 1].forEach(i => { if (list[i] && !list[i].video) { const im = new Image(); im.src = list[i].full; } });
  };

  const copyLink = $('#lbCopy');
  let copyTimer;
  copyLink.addEventListener('click', async () => {
    const p = list[current];
    if (!p) return;
    const link = (() => { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('projekt', p.id); if (window.creatiooI18n?.language === 'en') u.searchParams.set('lang', 'en'); return u.href; })();
    let ok = false;
    try { await navigator.clipboard.writeText(link); ok = true; } catch (e) {
      const t = document.createElement('textarea');
      t.value = link; t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select();
      try { ok = document.execCommand('copy'); } catch (err) {}
      t.remove();
    }
    copyLink.textContent = ok ? 'Link skopiowany' : 'Nie udało się skopiować';
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => { copyLink.textContent = 'Kopiuj link do projektu'; }, 2200);
  });

  const go = d => {
    const n = current + d;
    if (n < 0 || n >= list.length) return;
    current = n;
    paintLightbox();
  };

  const open = i => {
    current = i;
    opener = document.activeElement;
    paintLightbox();
    dlg.showModal();
    document.body.classList.add('dialog-open');
    const u = new URL(location.href);
    u.searchParams.set('projekt', list[i].id);
    history.pushState({ lb: 1 }, '', u);
    pushed = true;
    lbClose.focus({ preventScroll: true });
  };

  mas.addEventListener('click', e => {
    const b = e.target.closest('.shot');
    if (b) open(+b.dataset.i);
  });
  lbClose.onclick = () => dlg.close();
  lbPrev.onclick = () => go(-1);
  lbNext.onclick = () => go(1);
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target === lbStage) dlg.close(); });
  dlg.addEventListener('close', () => {
    stopVideo();
    document.body.classList.remove('dialog-open');
    if (pushed) { pushed = false; history.back(); }
    if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
  });
  addEventListener('popstate', () => { if (dlg.open) { pushed = false; dlg.close(); } });
  dlg.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'ArrowRight') go(1);
  });

  let sx = 0, sy = 0, tracking = false;
  lbStage.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') return; tracking = true; sx = e.clientX; sy = e.clientY; });
  lbStage.addEventListener('pointerup', e => {
    if (!tracking) return;
    tracking = false;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.4) go(dx < 0 ? 1 : -1);
  });
  lbStage.addEventListener('pointercancel', () => { tracking = false; });

  let rt;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (items.length && String(colsNow()) !== mas.dataset.cols && list.length) render();
    }, 150);
  });

  load();
})();
