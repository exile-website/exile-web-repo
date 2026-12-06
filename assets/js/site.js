/* Exile Tattoo Studio: site behaviour. Vanilla JS, no dependencies. */
(() => {
  const doc = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const rmq = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = rmq.matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const band = (p, a, b) => clamp((p - a) / (b - a));

  /* ---------- nav: solid on scroll, hide on scroll down ---------- */
  const nav = $('.nav');
  const bookbar = $('.bookbar');
  let lastY = scrollY;
  const onScrollUI = () => {
    const y = scrollY;
    if (nav) {
      nav.classList.toggle('is-solid', y > 40);
      const goingDown = y > lastY + 4, goingUp = y < lastY - 4;
      if (goingDown && y > 400 && !doc.classList.contains('menu-open')) nav.classList.add('is-hidden');
      if (goingUp || y < 200) nav.classList.remove('is-hidden');
    }
    if (bookbar) {
      const hero = $('.hero') || $('.ahero');
      const threshold = hero ? Math.min(hero.offsetHeight * 0.5, innerHeight * 0.9) : 300;
      const nearFoot = (innerHeight + y) > document.body.scrollHeight - 220;
      bookbar.classList.toggle('is-on', y > threshold && !nearFoot);
    }
    lastY = y;
  };
  addEventListener('scroll', onScrollUI, { passive: true });
  onScrollUI();

  /* artists dropdown */
  $$('.navbtn').forEach(btn => {
    const drop = document.getElementById(btn.getAttribute('aria-controls'));
    const li = btn.closest('li');
    const set = open => { btn.setAttribute('aria-expanded', open); drop.classList.toggle('is-open', open); };
    btn.addEventListener('click', () => set(btn.getAttribute('aria-expanded') !== 'true'));
    li.addEventListener('mouseenter', () => matchMedia('(hover:hover)').matches && set(true));
    li.addEventListener('mouseleave', () => matchMedia('(hover:hover)').matches && set(false));
    li.addEventListener('focusout', e => { if (!li.contains(e.relatedTarget)) set(false); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') set(false); });
  });

  /* mobile menu */
  const burger = $('.nav__burger');
  const mmenu = $('.mmenu');
  if (burger && mmenu) {
    const setMenu = open => {
      burger.setAttribute('aria-expanded', open);
      mmenu.classList.toggle('is-open', open);
      mmenu.toggleAttribute('inert', !open);
      doc.classList.toggle('menu-open', open);
      document.body.style.overflow = open ? 'hidden' : '';
      if (open) nav.classList.remove('is-hidden');
    };
    mmenu.setAttribute('inert', '');
    burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
    $$('a', mmenu).forEach(a => a.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && mmenu.classList.contains('is-open')) { setMenu(false); burger.focus(); } });
  }

  /* ---------- booking sheet ---------- */
  const sheet = $('#book-sheet');
  let sheetReturn = null;
  const setSheet = open => {
    if (!sheet) return;
    sheet.classList.toggle('is-open', open);
    sheet.setAttribute('aria-hidden', !open);
    sheet.toggleAttribute('inert', !open);
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) { sheetReturn = document.activeElement; setTimeout(() => $('.xbtn', sheet).focus(), 60); }
    else if (sheetReturn) sheetReturn.focus();
  };
  if (sheet) {
    sheet.setAttribute('inert', '');
    $$('[data-book]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); setSheet(true); }));
    $$('[data-close]', sheet).forEach(b => b.addEventListener('click', () => setSheet(false)));
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('is-open')) setSheet(false); });
    sheet.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const f = $$('a,button,input,textarea', sheet).filter(x => !x.disabled && x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    });
  }

  /* ---------- entrances ---------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  const watch = root => $$('.rv,.rv-img', root).forEach(el => io.observe(el));
  watch(document);

  /* ---------- HOME HERO: ink mask scrub ---------- */
  const hero = $('.hero');
  if (hero) {
    const svg = $('.hero__mask', hero);
    const word = $('#mask-word', hero);
    const cover = $('#mask-cover', hero);
    const imgs = $$('.hero__media img', hero);
    const caps = $$('.cap', hero);
    const intro = $('.hero__intro', hero);
    const ticks = $$('.hero__progress b', hero);
    const BANDS = [[0.44, 0.63], [0.63, 0.81], [0.81, 1.01]];
    let origin = { x: 0, y: 0 }, W = 0, H = 0;
    let cur = 0, target = 0, raf = 0, active = false, last = {};

    const layout = () => {
      W = innerWidth; H = innerHeight;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      cover.setAttribute('width', W); cover.setAttribute('height', H);
      $('#mask-bg', hero).setAttribute('width', W); $('#mask-bg', hero).setAttribute('height', H);
      const fs = Math.min(W * (W < 640 ? 0.6 : 0.44), H * 0.7);
      word.setAttribute('font-size', fs);
      word.setAttribute('x', W / 2);
      word.setAttribute('y', H * 0.47 + fs * 0.3);
      try {
        const b = word.getExtentOfChar(2); // the "I"
        origin = { x: b.x + b.width * 0.5, y: b.y + b.height * 0.55 };
      } catch (e) { origin = { x: W / 2, y: H / 2 }; }
      last = {};
    };
    const progress = () => {
      const r = hero.getBoundingClientRect();
      const total = hero.offsetHeight - innerHeight;
      return clamp(-r.top / total);
    };
    const set = (el, k, v) => { if (last[k] !== v) { last[k] = v; el.style.cssText = v; } };
    const render = p => {
      // 1. intro fades as the zoom begins
      const z = band(p, 0.06, 0.44);
      const ez = z * z * z;
      const s = 1 + ez * 140;
      const t = `translate(${origin.x} ${origin.y}) scale(${s.toFixed(4)}) translate(${-origin.x} ${-origin.y})`;
      if (last.t !== t) { last.t = t; word.setAttribute('transform', t); }
      set(svg, 'svg', `opacity:${(1 - band(p, 0.36, 0.45)).toFixed(3)}`);
      set(intro, 'intro', `opacity:${(1 - band(p, 0.01, 0.08)).toFixed(3)};transform:translateY(${(band(p, 0.01, 0.08) * -20).toFixed(1)}px)`);
      // 2. photos crossfade per band, each slowly settling
      imgs.forEach((im, i) => {
        const [a, b] = i === 0 ? [0, BANDS[0][1]] : BANDS[i];
        const fadeIn = i === 0 ? 1 : band(p, a - 0.03, a + 0.03);
        const sc = 1.12 - band(p, i === 0 ? 0.06 : a, b) * 0.1;
        set(im, 'im' + i, `opacity:${fadeIn.toFixed(3)};transform:scale(${sc.toFixed(4)})`);
      });
      // 3. caption bands
      caps.forEach((c, i) => {
        const [a, b] = BANDS[i];
        const isLast = i === caps.length - 1;
        const inP = band(p, a, a + (b - a) * 0.25);
        const outP = isLast ? 0 : band(p, b - (b - a) * 0.22, b);
        const o = inP * (1 - outP);
        set(c, 'c' + i, `opacity:${o.toFixed(3)};transform:translateY(${((1 - inP) * 24 - outP * 24).toFixed(1)}px)`);
        c.classList.toggle('is-live', o > 0.6);
        c.toggleAttribute('inert', o < 0.6);
        if (ticks[i]) set(ticks[i], 't' + i, `transform:scaleY(${band(p, a, b).toFixed(3)})`);
      });
    };
    const loop = () => {
      cur += (target - cur) * 0.14;
      if (Math.abs(target - cur) < 0.0004) cur = target;
      render(cur);
      raf = cur === target ? 0 : requestAnimationFrame(loop);
    };
    const onScroll = () => { target = progress(); if (!raf) raf = requestAnimationFrame(loop); };
    const enable = () => {
      if (active) return;
      active = true;
      doc.classList.add('is-scrub');
      layout();
      cur = target = progress();
      render(cur);
      addEventListener('scroll', onScroll, { passive: true });
      addEventListener('resize', onResize);
    };
    const disable = () => {
      active = false;
      doc.classList.remove('is-scrub');
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', onResize);
      cancelAnimationFrame(raf); raf = 0;
      [...imgs, ...caps, svg, intro].forEach(el => el && (el.style.cssText = ''));
      caps.forEach(c => c.removeAttribute('inert'));
    };
    let rt;
    const onResize = () => { clearTimeout(rt); rt = setTimeout(() => { layout(); onScroll(); }, 120); };
    const start = () => (reduced ? disable() : enable());
    (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(() => {
      // make sure Pirata One is really in before measuring the "I"
      const ok = document.fonts ? document.fonts.load('300px "Pirata One"') : Promise.resolve();
      ok.finally ? ok.finally(start) : ok.then(start, start);
    });
    rmq.addEventListener('change', e => { reduced = e.matches; start(); });
  }

  /* ---------- studio track: arrows + drag ---------- */
  $$('[data-track]').forEach(track => {
    const id = track.id;
    $$(`[data-track-btn="${id}"]`).forEach(b => b.addEventListener('click', () => {
      const dir = +b.dataset.dir;
      track.scrollBy({ left: dir * Math.min(track.clientWidth * 0.8, 700), behavior: reduced ? 'auto' : 'smooth' });
    }));
    let down = false, sx = 0, sl = 0, moved = 0;
    track.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') return; down = true; moved = 0; sx = e.clientX; sl = track.scrollLeft; });
    addEventListener('pointermove', e => { if (!down) return; const dx = e.clientX - sx; moved = Math.abs(dx); if (moved > 4) track.classList.add('is-drag'); track.scrollLeft = sl - dx; });
    addEventListener('pointerup', () => { if (!down) return; down = false; track.classList.remove('is-drag'); });
  });

  /* ---------- portfolio + lightbox ---------- */
  const lb = $('#lightbox');
  let lbList = [], lbIdx = 0, lbReturn = null;
  const lbShow = i => {
    lbIdx = (i + lbList.length) % lbList.length;
    const it = lbList[lbIdx];
    const img = $('img', lb);
    img.src = it.src; img.alt = it.alt;
    $('.lb__count', lb).textContent = `${String(lbIdx + 1).padStart(2, '0')} / ${String(lbList.length).padStart(2, '0')}`;
    $('.lb__who', lb).textContent = it.artist || '';
  };
  const lbOpen = (list, i) => {
    if (!lb) return;
    lbList = list; lbReturn = document.activeElement;
    lbShow(i);
    lb.classList.add('is-open'); lb.removeAttribute('inert'); lb.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(() => $('[data-lb-close]', lb).focus(), 50);
  };
  const lbClose = () => {
    lb.classList.remove('is-open'); lb.setAttribute('inert', ''); lb.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (lbReturn) lbReturn.focus();
  };
  if (lb) {
    lb.setAttribute('inert', '');
    $('[data-lb-close]', lb).addEventListener('click', lbClose);
    $('[data-lb-prev]', lb).addEventListener('click', () => lbShow(lbIdx - 1));
    $('[data-lb-next]', lb).addEventListener('click', () => lbShow(lbIdx + 1));
    lb.addEventListener('click', e => { if (e.target === lb || e.target.classList.contains('lb__fig')) lbClose(); });
    document.addEventListener('keydown', e => {
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') lbClose();
      if (e.key === 'ArrowLeft') lbShow(lbIdx - 1);
      if (e.key === 'ArrowRight') lbShow(lbIdx + 1);
    });
    let tx = 0;
    lb.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', e => { const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) lbShow(lbIdx + (dx < 0 ? 1 : -1)); });
  }

  $$('[data-gallery]').forEach(gal => {
    const data = JSON.parse(document.getElementById(gal.dataset.gallery).textContent);
    const step = +gal.dataset.step || 12;
    const moreBtn = $(`[data-more="${gal.id}"]`);
    const chips = $$(`[data-filter-for="${gal.id}"] .chip`);
    let filter = 'all', shown = step;
    const visible = () => data.filter(d => filter === 'all' || d.key === filter);
    const draw = () => {
      const list = visible();
      gal.innerHTML = '';
      list.slice(0, shown).forEach((d, i) => {
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'tile rv';
        b.style.setProperty('--d', `${(i % step % 4) * 0.06}s`);
        if (d.artist) b.dataset.artist = d.artist;
        b.setAttribute('aria-label', `Open: ${d.alt}`);
        b.innerHTML = `<img src="${d.src}" width="${d.w}" height="${d.h}" alt="${d.alt}" loading="lazy" decoding="async">`;
        b.addEventListener('click', () => lbOpen(list, i));
        gal.appendChild(b);
      });
      watch(gal);
      if (moreBtn) {
        const left = list.length - shown;
        moreBtn.hidden = left <= 0;
        $('span', moreBtn).textContent = `Show more work (${Math.max(left, 0)})`;
      }
    };
    chips.forEach(c => c.addEventListener('click', () => {
      filter = c.dataset.filter; shown = step;
      chips.forEach(x => x.setAttribute('aria-pressed', x === c));
      draw();
    }));
    if (moreBtn) moreBtn.addEventListener('click', () => { shown += step; draw(); });
    draw();
  });

  $$('[data-lb-group]').forEach(group => {
    const btns = $$('button', group);
    const list = btns.map(b => ({ src: b.dataset.full, alt: $('img', b).alt, artist: b.dataset.label || '' }));
    btns.forEach((b, i) => b.addEventListener('click', () => lbOpen(list, i)));
  });

  /* ---------- booking steps: line draws as you read ---------- */
  const steps = $('.steps');
  if (steps) {
    const line = $('line.draw', steps);
    const items = $$('li', steps);
    const upd = () => {
      const r = steps.getBoundingClientRect();
      const p = reduced ? 1 : clamp((innerHeight * 0.6 - r.top) / r.height);
      line.style.strokeDashoffset = (1 - p).toFixed(3);
      items.forEach(li => li.classList.toggle('is-in', reduced || li.getBoundingClientRect().top < innerHeight * 0.6));
    };
    addEventListener('scroll', upd, { passive: true }); upd();
    rmq.addEventListener('change', upd);
  }

  /* ---------- quotes ---------- */
  $$('.quotes').forEach(qs => {
    const items = $$('.q', qs), dots = $$('.q-dots button', qs);
    if (!items.length) return;
    let i = 0, timer;
    const show = n => {
      i = (n + items.length) % items.length;
      items.forEach((q, k) => { q.classList.toggle('is-on', k === i); q.toggleAttribute('inert', k !== i); q.setAttribute('aria-hidden', k !== i); });
      dots.forEach((d, k) => d.setAttribute('aria-current', k === i));
    };
    const play = () => { clearInterval(timer); if (!reduced) timer = setInterval(() => show(i + 1), 7000); };
    dots.forEach((d, k) => d.addEventListener('click', () => { show(k); play(); }));
    $('[data-q-prev]', qs)?.addEventListener('click', () => { show(i - 1); play(); });
    $('[data-q-next]', qs)?.addEventListener('click', () => { show(i + 1); play(); });
    qs.addEventListener('mouseenter', () => clearInterval(timer));
    qs.addEventListener('mouseleave', play);
    qs.addEventListener('focusin', () => clearInterval(timer));
    show(0); play();
  });

  /* ---------- inquiry form: builds a ready-to-send email ---------- */
  $$('form[data-mailto]').forEach(form => {
    const to = form.dataset.mailto, artist = form.dataset.artist;
    const ok = $('.form__ok', form), err = $('.form__err', form);
    form.addEventListener('submit', e => {
      e.preventDefault();
      err.textContent = '';
      const f = new FormData(form);
      const need = ['name', 'placement', 'size', 'idea'];
      const miss = need.filter(k => !String(f.get(k) || '').trim());
      if (miss.length) {
        err.textContent = 'Please fill in your name, placement, size and idea so ' + artist + ' has what she needs.';
        const first = form.querySelector(`[name="${miss[0]}"]`); first && first.focus();
        return;
      }
      if (!f.get('age')) { err.textContent = 'Please confirm you are 18 or older.'; return; }
      const body = [
        `Hi ${artist},`, '', 'I would like to book a tattoo. Here are my details:', '',
        `Name: ${f.get('name')}`,
        `Phone Number: ${f.get('phone') || ''}`,
        `Placement: ${f.get('placement')}`,
        `Size (in inches): ${f.get('size')}`,
        `Design idea: ${f.get('idea')}`,
        `Best days for me: ${f.get('days') || 'Flexible'}`,
        '', 'I am 18 or older and will bring photo ID.', '', 'Thank you!'
      ].join('\n');
      location.href = `mailto:${to}?subject=${encodeURIComponent('Tattoo Booking Request')}&body=${encodeURIComponent(body)}`;
      ok.classList.add('is-on');
    });
  });

  /* year */
  $$('[data-year]').forEach(el => (el.textContent = new Date().getFullYear()));
})();
