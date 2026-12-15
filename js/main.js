// Stra website – small, dependency-free behaviour (theme, menu, tabs, 3D effects)
(function () {
  var root = document.documentElement;
  var hi = root.lang === 'hi';
  function L(en, h) { return hi ? h : en; }
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (reduced) root.classList.add('reduce-motion');

  /* ---------- Language: remember the visitor's choice, like the theme ---------- */
  document.querySelectorAll('.lang-btn').forEach(function (a) {
    a.addEventListener('click', function () {
      try { localStorage.setItem('lang', a.getAttribute('hreflang')); } catch (e) {}
    });
  });

  /* ---------- Light / dark theme: saved choice first, otherwise the system setting ---------- */
  var themeBtn = document.querySelector('.theme-btn');
  var metas = document.querySelectorAll('meta[name="theme-color"]');
  function setTheme(t) {
    root.setAttribute('data-theme', t);
    if (themeBtn) themeBtn.setAttribute('aria-label', t === 'dark' ? L('Switch to light theme', 'लाइट थीम पर जाएँ') : L('Switch to dark theme', 'डार्क थीम पर जाएँ'));
    metas.forEach(function (m) { m.setAttribute('content', t === 'dark' ? '#000000' : '#fdfaf7'); });
  }
  setTheme(root.getAttribute('data-theme') || 'dark');
  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      setTheme(next);
      try { localStorage.setItem('theme', next); } catch (e) {}
    });
  }
  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: light)');
    var follow = function (e) {
      var saved = null;
      try { saved = localStorage.getItem('theme'); } catch (err) {}
      if (!saved) setTheme(e.matches ? 'light' : 'dark');
    };
    if (mq.addEventListener) mq.addEventListener('change', follow); else if (mq.addListener) mq.addListener(follow);
  }

  /* ---------- Mobile menu ---------- */
  var btn = document.querySelector('.menu-btn');
  var links = document.getElementById('nav-links');
  function closeMenu() {
    if (!links || !links.classList.contains('open')) return;
    links.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', L('Open menu', 'मेन्यू खोलें'));
  }
  if (btn && links) {
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      var open = links.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? L('Close menu', 'मेन्यू बंद करें') : L('Open menu', 'मेन्यू खोलें'));
    });
    links.addEventListener('click', function (e) { if (e.target.closest('a')) closeMenu(); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.nav')) closeMenu(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeMenu(); } });
  }

  /* ---------- Nav: sliding pill follows hover, rests on the current page ---------- */
  if (links && finePointer) {
    var pill = document.createElement('span');
    pill.className = 'nav-pill';
    links.insertBefore(pill, links.firstChild);
    var navAs = links.querySelectorAll('a:not(.btn)');
    var current = links.querySelector('a[aria-current="page"]');
    var movePill = function (a) {
      if (!a) { links.classList.remove('has-pill'); return; }
      pill.style.setProperty('--nx', a.offsetLeft + 'px');
      pill.style.setProperty('--nw', a.offsetWidth + 'px');
      links.classList.add('has-pill');
    };
    navAs.forEach(function (a) { a.addEventListener('mouseenter', function () { movePill(a); }); });
    links.addEventListener('mouseleave', function () { movePill(current); });
    window.addEventListener('load', function () { movePill(current); });
  }

  /* ---------- How it works: learner / acharya tabs ---------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.steps-switch [role="tab"]'));
  function selectTab(id, focus) {
    tabs.forEach(function (t) {
      var on = t.id === id;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      var panel = document.getElementById(t.getAttribute('aria-controls'));
      panel.hidden = !on;
      if (on) {
        panel.classList.remove('flip-in'); void panel.offsetWidth; panel.classList.add('flip-in');
        if (focus) t.focus();
      }
    });
  }
  tabs.forEach(function (t, i) {
    t.tabIndex = t.getAttribute('aria-selected') === 'true' ? 0 : -1;
    t.addEventListener('click', function () { selectTab(t.id); });
    t.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        var n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        selectTab(n.id, true);
      }
    });
  });

  /* ---------- Scroll progress bar ---------- */
  var bar = document.createElement('div');
  bar.className = 'progress';
  bar.setAttribute('aria-hidden', 'true');
  document.body.appendChild(bar);

  /* ---------- 3D reveal on scroll (staggered) ---------- */
  var items = document.querySelectorAll('.reveal');
  var groups = new Map();
  items.forEach(function (el) {
    var p = el.parentElement, n = groups.get(p) || 0;
    el.style.setProperty('--d', Math.min(n, 6) * 0.08 + 's');
    groups.set(p, n + 1);
  });
  function settle(el) { setTimeout(function () { el.classList.add('settled'); }, 1100); }
  if ('IntersectionObserver' in window && !reduced) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); settle(en.target); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in', 'settled'); });
  }

  /* ---------- 3D tilt cards with depth and glare ---------- */
  if (finePointer && !reduced) {
    document.querySelectorAll('.feature, .audience, .spec, .vm-card, .earn-card, .tl-item, .ring-card').forEach(function (el) {
      if (!el.classList.contains('ring-card')) el.classList.add('tilt');
      var max = el.classList.contains('audience') || el.classList.contains('tl-item') ? 6 : 10;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        el.style.setProperty('--ry', ((x - 0.5) * max * 2).toFixed(2) + 'deg');
        el.style.setProperty('--rx', ((0.5 - y) * max * 2).toFixed(2) + 'deg');
        el.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
        el.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
      });
      el.addEventListener('pointerleave', function () {
        el.style.setProperty('--rx', '0deg');
        el.style.setProperty('--ry', '0deg');
      });
    });
  }

  /* ---------- Hero: 3D banner, headline depth, cursor glow ---------- */
  document.querySelectorAll('.hero, .page-hero').forEach(function (hero) {
    var glow = document.createElement('div');
    glow.className = 'cursor-glow';
    glow.setAttribute('aria-hidden', 'true');
    hero.insertBefore(glow, hero.firstChild);
    if (!finePointer || reduced) return;
    var art = hero.querySelector('.hero-3d');
    var banner = hero.querySelector('.banner');
    var h1 = hero.querySelector('h1');
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      glow.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      glow.style.setProperty('--my', (e.clientY - r.top) + 'px');
      if (art) { art.style.setProperty('--hy', (x * 22).toFixed(2) + 'deg'); art.style.setProperty('--hx', (-y * 16).toFixed(2) + 'deg'); }
      if (banner) {
        var b = banner.getBoundingClientRect();
        banner.style.setProperty('--gx', (e.clientX - b.left) + 'px');
        banner.style.setProperty('--gy', (e.clientY - b.top) + 'px');
      }
      if (h1) { h1.style.setProperty('--hry', (x * 6).toFixed(2) + 'deg'); h1.style.setProperty('--hrx', (-y * 5).toFixed(2) + 'deg'); }
    });
    hero.addEventListener('pointerleave', function () {
      if (art) { art.style.setProperty('--hy', '0deg'); art.style.setProperty('--hx', '0deg'); }
      if (h1) { h1.style.setProperty('--hry', '0deg'); h1.style.setProperty('--hrx', '0deg'); }
    });
  });

  /* ---------- Hero: rotating topic cube ---------- */
  var cube = document.querySelector('.rot-cube');
  if (cube && !reduced) {
    var turn = 0;
    setInterval(function () {
      if (document.hidden) return;
      turn += 90;
      cube.style.setProperty('--rot', turn + 'deg');
    }, 2400);
  }

  /* ---------- Topics: draggable 3D wheel ---------- */
  var stage = document.querySelector('[data-ring]');
  if (stage && !reduced) {
    var ringItems = Array.prototype.slice.call(stage.querySelectorAll('.ring-item'));
    var floor = document.createElement('div');
    floor.className = 'ring-floor';
    floor.setAttribute('aria-hidden', 'true');
    stage.insertBefore(floor, stage.firstChild);
    var angle = 0, vel = 0.0022, dragging = false, lastX = 0, ringVisible = true, R = 420, Rx = 420, lift = 70;
    var sizeRing = function () {
      var w = stage.clientWidth;
      R = Math.max(170, Math.min(470, w * 0.36));
      Rx = w < 700 ? w * 0.56 : R;
      lift = w < 700 ? 46 : 70;
    };
    sizeRing();
    window.addEventListener('resize', sizeRing);
    stage.addEventListener('pointerdown', function (e) {
      dragging = true; lastX = e.clientX; stage.classList.add('dragging');
      stage.setPointerCapture(e.pointerId);
    });
    stage.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - lastX; lastX = e.clientX;
      vel = dx * 0.0045; angle += vel;
    });
    var endDrag = function () { dragging = false; stage.classList.remove('dragging'); };
    stage.addEventListener('pointerup', endDrag);
    stage.addEventListener('pointercancel', endDrag);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { ringVisible = en[0].isIntersecting; if (ringVisible) requestAnimationFrame(spin); }).observe(stage);
    }
    var n = ringItems.length;
    var spin = function () {
      if (!ringVisible) return;
      if (!dragging) { vel += (0.0022 - vel) * 0.02; angle += vel; }
      var frontIdx = 0, best = -2;
      ringItems.forEach(function (li, i) {
        var a = angle + (i / n) * Math.PI * 2;
        var x = Math.sin(a) * Rx, z = Math.cos(a) * R, depth = (Math.cos(a) + 1) / 2;
        var y = -lift * (1 - depth) + 10;
        var face = Math.atan2(Math.sin(a), Math.cos(a)) * 0.4; // keep cards facing the viewer, never mirrored
        li.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,' + z.toFixed(1) + 'px) rotateY(' + face.toFixed(3) + 'rad)';
        li.style.opacity = (0.28 + depth * 0.72).toFixed(3);
        li.style.zIndex = String(Math.round(depth * 100));
        li.style.filter = depth < 0.35 ? 'blur(' + ((0.35 - depth) * 6).toFixed(1) + 'px)' : 'none';
        if (depth > best) { best = depth; frontIdx = i; }
      });
      ringItems.forEach(function (li, i) { li.classList.toggle('front', i === frontIdx); });
      requestAnimationFrame(spin);
    };
    requestAnimationFrame(spin);
  }

  /* ---------- Phone mock turns in 3D while you scroll ---------- */
  var phones = document.querySelectorAll('[data-scroll3d]');

  /* ---------- Count-up numbers ---------- */
  var counters = document.querySelectorAll('[data-count]');
  if (counters.length && 'IntersectionObserver' in window && !reduced) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target, end = parseInt(el.getAttribute('data-count'), 10), t0 = performance.now();
        cio.unobserve(el);
        (function tick(now) {
          var p = Math.min(1, (now - t0) / 1400), eased = 1 - Math.pow(1 - p, 3);
          el.textContent = String(Math.round(end * eased));
          if (p < 1) requestAnimationFrame(tick);
        })(t0);
      });
    }, { threshold: 0.6 });
    counters.forEach(function (el) { el.textContent = '0'; cio.observe(el); });
  }

  /* ---------- Magnetic primary buttons ---------- */
  if (finePointer && !reduced) {
    document.querySelectorAll('.btn-primary, .store').forEach(function (b) {
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        b.style.translate = ((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1) + 'px ' + ((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1) + 'px';
      });
      b.addEventListener('pointerleave', function () { b.style.translate = ''; });
    });
  }

  /* ---------- One scroll loop for progress bar and phone ---------- */
  var ticking = false;
  function onScroll() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.setProperty('--p', max > 0 ? (window.scrollY / max).toFixed(4) : 0);
    if (!reduced) {
      phones.forEach(function (ph) {
        var r = ph.getBoundingClientRect();
        var p = ((r.top + r.height / 2) - window.innerHeight / 2) / window.innerHeight; // -1 .. 1
        p = Math.max(-1, Math.min(1, p));
        ph.style.setProperty('--py', (-p * 28 - 8).toFixed(2) + 'deg');
        ph.style.setProperty('--px', (p * 10 + 4).toFixed(2) + 'deg');
      });
    }
    ticking = false;
  }
  window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  onScroll();

  /* ---------- Footer year ---------- */
  var y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();
})();
