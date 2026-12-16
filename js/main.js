// Stra website – small, dependency-free behaviour (theme, menu, tabs, 3D effects)
(function () {
  var root = document.documentElement;
  var hi = root.lang === 'hi';
  function L(en, h) { return hi ? h : en; }
  // motion is off if the device asks for it, or if the visitor chose "Stop animations"
  var reduced = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || root.classList.contains('a11y-still');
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
  // if the desktop menu does not fit on one line (large text, longer Hindi labels), switch to the compact menu
  var navEl = document.querySelector('.nav');
  function fitNav() {
    if (!navEl) return;
    root.classList.remove('nav-compact');
    if (window.innerWidth > 900 && navEl.scrollWidth > navEl.clientWidth + 1) root.classList.add('nav-compact');
  }
  fitNav();
  window.addEventListener('resize', fitNav);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNav);
  var btn = document.querySelector('.menu-btn');
  var links = document.getElementById('nav-links');
  function closeMenu(focusBtn) {
    if (!links || !links.classList.contains('open')) return;
    links.classList.remove('open');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', L('Open menu', 'मेन्यू खोलें'));
    if (focusBtn) btn.focus();
  }
  if (btn && links) {
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      closeA11y();
      var open = links.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(open));
      btn.setAttribute('aria-label', open ? L('Close menu', 'मेन्यू बंद करें') : L('Open menu', 'मेन्यू खोलें'));
    });
    links.addEventListener('click', function (e) { if (e.target.closest('a')) closeMenu(); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.nav')) closeMenu(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && links.classList.contains('open')) closeMenu(links.contains(document.activeElement) || document.activeElement === btn);
    });
  }

  /* ---------- Accessibility options: text size, contrast, links, readable text, motion ---------- */
  var SIZES = [90, 100, 110, 125, 150];
  var a11y = {};
  try { a11y = JSON.parse(localStorage.getItem('a11y') || '{}') || {}; } catch (e) { a11y = {}; }
  var aBox = document.querySelector('.a11y');
  var aBtn = document.querySelector('.a11y-btn');
  var aPanel = document.getElementById('a11y-panel');
  function saveA11y() { try { localStorage.setItem('a11y', JSON.stringify(a11y)); } catch (e) {} }
  function applyA11y() {
    var size = a11y.size || 100;
    root.style.fontSize = size === 100 ? '' : size + '%';
    ['contrast', 'links', 'readable', 'still', 'guide', 'simple'].forEach(function (k) { root.classList.toggle('a11y-' + k, !!a11y[k]); });
    if (!aPanel) return;
    fitNav();
    aPanel.querySelector('.a11y-size-value').textContent = size + '%';
    aPanel.querySelector('[data-size="-1"]').setAttribute('aria-disabled', String(size <= SIZES[0]));
    aPanel.querySelector('[data-size="1"]').setAttribute('aria-disabled', String(size >= SIZES[SIZES.length - 1]));
    aPanel.querySelectorAll('[data-opt]').forEach(function (b) { b.setAttribute('aria-pressed', String(!!a11y[b.getAttribute('data-opt')])); });
  }
  function openA11y(focusEl) {
    closeMenu();
    aPanel.hidden = false;
    aBtn.setAttribute('aria-expanded', 'true');
    (focusEl || aPanel.querySelector('button')).focus();
  }
  function closeA11y(focusBtn) {
    if (!aPanel || aPanel.hidden) return;
    aPanel.hidden = true;
    aBtn.setAttribute('aria-expanded', 'false');
    if (focusBtn) aBtn.focus();
  }
  // "Stop animations" needs a fresh page so every moving part starts in the right mode
  function reloadKeepingPanel(opt) {
    try { sessionStorage.setItem('a11y-reopen', opt); } catch (e) {}
    location.reload();
  }
  if (aBtn && aPanel) {
    applyA11y();
    aBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (aPanel.hidden) openA11y(); else closeA11y(false);
    });
    aPanel.querySelector('.a11y-close').addEventListener('click', function () { closeA11y(true); });
    aPanel.querySelectorAll('[data-size]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.getAttribute('aria-disabled') === 'true') return;
        var i = SIZES.indexOf(a11y.size || 100);
        if (i < 0) i = 1;
        i = Math.max(0, Math.min(SIZES.length - 1, i + Number(b.getAttribute('data-size'))));
        a11y.size = SIZES[i];
        saveA11y(); applyA11y();
      });
    });
    aPanel.querySelectorAll('[data-opt]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-opt');
        a11y[k] = !a11y[k];
        saveA11y();
        if (k === 'still') { reloadKeepingPanel(k); return; }
        applyA11y();
      });
    });
    aPanel.querySelector('.a11y-reset').addEventListener('click', function () {
      var wasStill = !!a11y.still;
      a11y = {};
      saveA11y();
      if (wasStill) { reloadKeepingPanel('reset'); return; }
      applyA11y();
    });
    document.addEventListener('click', function (e) { if (aBox && !aBox.contains(e.target)) closeA11y(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !aPanel.hidden) closeA11y(true); });
    aBox.addEventListener('focusout', function (e) { if (e.relatedTarget && !aBox.contains(e.relatedTarget)) closeA11y(false); });
    // reading guide: follows the mouse, a finger, or the element that has keyboard focus
    var guide = document.createElement('div');
    guide.className = 'reading-guide';
    guide.setAttribute('aria-hidden', 'true');
    document.body.appendChild(guide);
    // the band grows with the text under it, so big headings are covered too
    var guideFor = function (el) {
      var base = parseFloat(getComputedStyle(root).fontSize) * 4.5, h = base;
      if (el && el.nodeType === 1 && !guide.contains(el)) {
        var cs = getComputedStyle(el), lh = parseFloat(cs.lineHeight);
        if (isNaN(lh)) lh = parseFloat(cs.fontSize) * 1.3;
        h = Math.max(base, Math.min(lh * 2.2, window.innerHeight * 0.45));
      }
      return h;
    };
    var moveGuide = function (y, el) {
      var h = guideFor(el);
      guide.style.setProperty('--gh', Math.round(h) + 'px');
      guide.style.setProperty('--gy', Math.round(y - h / 2) + 'px');
    };
    document.addEventListener('pointermove', function (e) {
      if (!root.classList.contains('a11y-guide')) return;
      // find the text under the pointer, skipping decoration layers that sit on top of it
      var hit = (document.elementsFromPoint ? document.elementsFromPoint(e.clientX, e.clientY) : []).filter(function (el) {
        return Array.prototype.some.call(el.childNodes, function (n) { return n.nodeType === 3 && n.textContent.trim(); });
      })[0];
      var y = e.clientY;
      if (hit) {
        // snap to the middle of the text line under the pointer, so the band never cuts a line in half
        var cs = getComputedStyle(hit), lh = parseFloat(cs.lineHeight), box = hit.getBoundingClientRect();
        if (isNaN(lh)) lh = parseFloat(cs.fontSize) * 1.3;
        var top = box.top + parseFloat(cs.paddingTop || 0);
        y = top + (Math.floor(Math.max(0, e.clientY - top) / lh) + 0.5) * lh;
      }
      moveGuide(y, hit);
    }, { passive: true });
    document.addEventListener('focusin', function (e) {
      if (!root.classList.contains('a11y-guide') || aBox.contains(e.target)) return;
      var r = e.target.getBoundingClientRect();
      moveGuide(r.top + r.height / 2, e.target);
    });
    var reopen = null;
    try { reopen = sessionStorage.getItem('a11y-reopen'); sessionStorage.removeItem('a11y-reopen'); } catch (e) {}
    if (reopen) openA11y(reopen === 'reset' ? aPanel.querySelector('.a11y-reset') : aPanel.querySelector('[data-opt="' + reopen + '"]'));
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
        if (!en.isIntersecting) return;
        // team cards sit at different heights (zig-zag), so show the whole team at once:
        // otherwise a lower card can stay hidden after jumping to #team
        var team = en.target.closest('.team-cards');
        var show = team ? team.querySelectorAll('.reveal') : [en.target];
        [].forEach.call(show, function (el) {
          if (el.classList.contains('in')) return;
          el.classList.add('in'); settle(el); io.unobserve(el);
        });
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(function (el) { el.classList.add('in', 'settled'); });
  }

  /* ---------- 3D tilt cards with depth and glare ---------- */
  if (finePointer && !reduced) {
    document.querySelectorAll('.feature, .audience, .spec, .vm-card, .earn-card, .tl-item, .ring-card, .pcard').forEach(function (el) {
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
  /* ---------- app screens: a row you can swipe, with arrow buttons ---------- */
  var shots = document.querySelector('[data-shots]');
  if (shots) {
    var shotBtns = document.querySelectorAll('.shots-btn');
    // each click moves to the next or previous card's start; quick clicks build on the last target
    var shotTarget = null, shotTimer = 0;
    var go = function (dir) {
      var max = shots.scrollWidth - shots.clientWidth;
      var from = shotTarget === null ? shots.scrollLeft : shotTarget;
      var stops = Array.prototype.map.call(shots.children, function (li) { return Math.min(max, li.offsetLeft - shots.firstElementChild.offsetLeft); });
      var to = dir > 0 ? stops.filter(function (x) { return x > from + 4; })[0] : stops.filter(function (x) { return x < from - 4; }).pop();
      if (to === undefined) to = dir > 0 ? max : 0;
      shotTarget = to;
      clearTimeout(shotTimer); shotTimer = setTimeout(function () { shotTarget = null; }, 700);
      shots.scrollTo({ left: to, behavior: reduced ? 'auto' : 'smooth' });
    };
    var syncShots = function () {
      var max = shots.scrollWidth - shots.clientWidth - 2;
      shotBtns.forEach(function (b) {
        var off = b.getAttribute('data-dir') === '-1' ? shots.scrollLeft <= 2 : shots.scrollLeft >= max;
        b.disabled = off;
      });
      shots.classList.toggle('at-start', shots.scrollLeft <= 2);
      shots.classList.toggle('at-end', shots.scrollLeft >= max);
    };
    shotBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        go(Number(b.getAttribute('data-dir')));
      });
    });
    shots.addEventListener('scroll', syncShots, { passive: true });
    window.addEventListener('resize', syncShots);
    syncShots();
  }

  var stage = document.querySelector('[data-ring]');
  if (stage && !reduced) {
    var ringItems = Array.prototype.slice.call(stage.querySelectorAll('.ring-item'));
    var floor = document.createElement('div');
    floor.className = 'ring-floor';
    floor.setAttribute('aria-hidden', 'true');
    stage.insertBefore(floor, stage.firstChild);
    var angle = 0, vel = 0.0022, dragging = false, lastX = 0, ringVisible = true, R = 420, Rx = 420, lift = 70, narrow = false;
    var target = null, paused = false;
    // keyboard: focus the wheel and turn it with the arrow keys; it also holds still while hovered or focused
    stage.tabIndex = 0;
    stage.setAttribute('role', 'group');
    stage.setAttribute('aria-label', L('Topics wheel. Use the left and right arrow keys to turn it.', 'विषयों का पहिया। घुमाने के लिए बाएँ और दाएँ ऐरो की दबाएँ।'));
    stage.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      var step = (Math.PI * 2) / stage.querySelectorAll('.ring-item').length;
      target = (target === null ? angle : target) + (e.key === 'ArrowLeft' ? step : -step);
    });
    stage.addEventListener('mouseenter', function () { paused = true; });
    stage.addEventListener('mouseleave', function () { paused = false; });
    stage.addEventListener('focus', function () { paused = true; });
    stage.addEventListener('blur', function () { paused = false; target = null; });
    var sizeRing = function () {
      var w = stage.clientWidth;
      R = Math.max(170, Math.min(470, w * 0.36));
      narrow = w < 700;
      // the side spread is set from the card size, not the screen, so the front card and its
      // neighbours always stand apart with clear space; on phones the rest sit off to the sides
      Rx = narrow ? 340 : Math.max(R, 440);
      lift = narrow ? 46 : 70;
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
      if (target !== null) {
        angle += (target - angle) * 0.14;
        if (Math.abs(target - angle) < 0.001) { angle = target; target = null; }
        vel = 0;
      } else if (!dragging && !paused) { vel += (0.0022 - vel) * 0.02; angle += vel; }
      var frontIdx = 0, best = -2;
      ringItems.forEach(function (li, i) {
        var a = angle + (i / n) * Math.PI * 2;
        var x = Math.sin(a) * Rx, z = Math.cos(a) * R, depth = (Math.cos(a) + 1) / 2;
        var y = -lift * (1 - depth) + 10;
        var face = Math.atan2(Math.sin(a), Math.cos(a)) * 0.4; // keep cards facing the viewer, never mirrored
        li.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,' + z.toFixed(1) + 'px) rotateY(' + face.toFixed(3) + 'rad)';
        // on phones the cards at the back fade out more, so the row behind does not crowd the front
        li.style.opacity = (narrow ? Math.max(0, depth * 1.3 - 0.3) : 0.28 + depth * 0.72).toFixed(3);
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

  /* ---------- Hero: the phone plays a short tour of the app (tap, next screen) ---------- */
  var screenNames = { home: L('Home', 'होम'), search: L('Search', 'खोजें'), course: L('Course', 'कोर्स'), lessons: L('Lessons', 'पाठ'), progress: L('Progress', 'प्रगति') };
  document.querySelectorAll('[data-demo]').forEach(function (demo) {
    var shots = [].slice.call(demo.querySelectorAll('.hp-shot'));
    var tap = demo.querySelector('.hp-tap');
    var names = shots.map(function (s) { return screenNames[s.getAttribute('data-screen')] || ''; });
    var cur = 0, timer = null, tapTimer = null, hold = false, visible = true, resumeAt = 0;
    var art = demo.closest('.hero-3d');
    var dots = document.createElement('div');
    dots.className = 'hp-dots';
    dots.setAttribute('role', 'group');
    dots.setAttribute('aria-label', L('App screens', 'ऐप की स्क्रीन'));
    var btns = shots.map(function (s, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', names[i] || String(i + 1));
      b.addEventListener('click', function () { userGo(i); });
      dots.appendChild(b);
      return b;
    });
    var label = document.createElement('span');
    label.className = 'hp-label';
    label.setAttribute('aria-hidden', 'true');
    dots.appendChild(label);
    art.appendChild(dots);
    demo.setAttribute('data-demo-ready', '');

    function show(i) {
      i = (i + shots.length) % shots.length;
      shots.forEach(function (s, j) {
        s.classList.toggle('is-on', j === i);
        s.classList.toggle('is-off', j !== i && j === cur);
      });
      btns.forEach(function (b, j) { b.setAttribute('aria-pressed', j === i ? 'true' : 'false'); });
      label.textContent = names[i] || '';
      cur = i;
    }
    function tapAt(x, y) {
      if (reduced || !tap) return;
      tap.style.left = x + 'px';
      tap.style.top = y + 'px';
      tap.classList.remove('is-tapping');
      void tap.offsetWidth;
      tap.classList.add('is-tapping');
    }
    // tap where a person would tap on this screen to get to the next one
    function tapSpot() {
      var s = shots[cur], p = (s.getAttribute('data-tap') || '50,50').split(',');
      tapAt(s.offsetLeft + s.offsetWidth * p[0] / 100, s.offsetTop + s.offsetHeight * p[1] / 100);
    }
    function schedule() {
      clearTimeout(timer); clearTimeout(tapTimer);
      if (reduced || hold || !visible || document.hidden) return;
      var wait = Math.max(0, resumeAt - Date.now());
      tapTimer = setTimeout(tapSpot, wait + 2600);
      timer = setTimeout(function () { show(cur + 1); schedule(); }, wait + 3100);
    }
    function userGo(i) { show(i); resumeAt = Date.now() + 5000; schedule(); }

    // click (or tap) on the screen: a tap ring where you pressed, then the next screen
    demo.addEventListener('click', function (e) {
      var r = demo.getBoundingClientRect();
      tapAt(e.clientX - r.left, e.clientY - r.top);
      setTimeout(function () { userGo(cur + 1); }, reduced ? 0 : 260);
    });
    // swipe sideways on the screen
    var sx = null, sy = null;
    demo.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    demo.addEventListener('touchend', function (e) {
      if (sx === null) return;
      var dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      sx = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { e.preventDefault(); userGo(cur + (dx < 0 ? 1 : -1)); }
    });
    // stop while the mouse rests on the phone, or the hero is off screen
    if (finePointer) {
      demo.addEventListener('pointerenter', function () { hold = true; schedule(); });
      demo.addEventListener('pointerleave', function () { hold = false; schedule(); });
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; schedule(); }).observe(demo);
    }
    document.addEventListener('visibilitychange', schedule);
    show(0);
    schedule();
  });

  /* ---------- Section headings: words rise in one by one ---------- */
  if (!reduced && 'IntersectionObserver' in window) {
    var heads = document.querySelectorAll('main h2');
    var wio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('words-in'); wio.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    heads.forEach(function (h) {
      var i = 0;
      function wrap(node) {
        var parts = node.textContent.split(/(\s+)/), frag = document.createDocumentFragment();
        parts.forEach(function (t) {
          if (!t) return;
          if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(t)); return; }
          var w = document.createElement('span');
          w.className = 'w';
          w.style.setProperty('--i', i++);
          w.textContent = t;
          frag.appendChild(w);
        });
        node.parentNode.replaceChild(frag, node);
      }
      [].slice.call(h.childNodes).forEach(function (n) {
        if (n.nodeType === 3) { if (n.textContent.trim()) wrap(n); }
        else if (n.nodeType === 1) { n.classList.add('w'); n.style.setProperty('--i', i++); }   // <em> moves as one piece, keeping its gradient
      });
      h.classList.add('words');
      wio.observe(h);
    });
  }

  /* ---------- Gentle parallax: section headings drift a little slower than the page ---------- */
  var parEls = reduced ? [] : [].slice.call(document.querySelectorAll('main .section-head'));
  /* ---------- Section dots: where you are on the page, click to jump ---------- */
  var secs = [].slice.call(document.querySelectorAll('main > section[aria-labelledby]')).filter(function (sec) {
    return document.getElementById(sec.getAttribute('aria-labelledby'));
  });
  var secDots = null, secBtns = [];
  if (secs.length >= 4) {
    secDots = document.createElement('nav');
    secDots.className = 'sec-dots';
    secDots.setAttribute('aria-label', L('Page sections', 'पेज के हिस्से'));
    secs.forEach(function (sec, i) {
      var t = document.getElementById(sec.getAttribute('aria-labelledby')).textContent.replace(/\s+/g, ' ').trim();
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', t);
      b.innerHTML = '<span class="sec-tip" aria-hidden="true"></span>';
      b.firstChild.textContent = t;
      b.addEventListener('click', function () {
        var y = i === 0 ? 0 : sec.getBoundingClientRect().top + window.scrollY - 70;
        window.scrollTo({ top: Math.max(0, y), behavior: reduced ? 'auto' : 'smooth' });
      });
      secDots.appendChild(b);
      secBtns.push(b);
    });
    document.body.appendChild(secDots);
  }
  var secCur = -1, ptick = false;
  function onScroll2() {
    ptick = false;
    var vh = window.innerHeight;
    parEls.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      var p = ((r.top + r.height / 2) - vh / 2) / vh;   // -1 .. 1 around the middle of the screen
      el.style.setProperty('--par', (Math.max(-1, Math.min(1, p)) * 18).toFixed(1) + 'px');
    });
    if (secDots) {
      var cur = 0;
      secs.forEach(function (sec, i) { if (sec.getBoundingClientRect().top <= vh * 0.4) cur = i; });
      if (cur !== secCur) {
        secBtns.forEach(function (b, i) { if (i === cur) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
        secCur = cur;
      }
      secDots.classList.toggle('is-shown', window.scrollY > vh * 0.35);
    }
  }
  window.addEventListener('scroll', function () { if (!ptick) { ptick = true; requestAnimationFrame(onScroll2); } }, { passive: true });
  window.addEventListener('resize', onScroll2);
  onScroll2();

  /* ---------- Learner guide: pick a step, see its app screen ---------- */
  document.querySelectorAll('[data-guide]').forEach(function (g) {
    var tabs = Array.prototype.slice.call(g.querySelectorAll('[role="tab"]'));
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
    var shots = Array.prototype.slice.call(g.querySelectorAll('.hp-shot'));
    var hint = g.querySelector('.g-hint');
    var stack = g.querySelector('.hp-stack');
    var list = g.querySelector('.g-tabs');
    var prev = g.querySelector('.g-prev');
    var next = g.querySelector('.g-next');
    var nextHTML = next.innerHTML;
    var cur = 0;
    function placeHint() {
      // the selected language sits in a different row on the English and Hindi screens
      var t = ((hi && shots[cur].getAttribute('data-tap-hi')) || shots[cur].getAttribute('data-tap') || '50,50').split(',');
      hint.style.left = t[0] + '%';
      // the screen starts below the phone's status-bar strip (--sb)
      hint.style.top = 'calc(var(--sb, 0px) + (100% - var(--sb, 0px)) * ' + (t[1] / 100) + ')';
    }
    function show(i, focus) {
      if (i < 0 || i >= tabs.length) return;
      cur = i;
      tabs.forEach(function (t, k) {
        var on = k === i;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        t.classList.toggle('is-done', k < i);
        panels[k].hidden = !on;
        shots[k].classList.toggle('is-on', on);
        shots[k].classList.toggle('is-off', k < i);
      });
      placeHint();
      prev.disabled = i === 0;
      var last = i === tabs.length - 1;
      next.innerHTML = last ? L('Get the app', 'ऐप डाउनलोड करें') : nextHTML;
      // keep the chosen step in view when the steps scroll sideways (phones)
      if (list.scrollWidth > list.clientWidth + 2) {
        var r = tabs[i].getBoundingClientRect(), lr = list.getBoundingClientRect();
        if (r.left < lr.left || r.right > lr.right) list.scrollTo({ left: list.scrollLeft + r.left - lr.left - 20, behavior: reduced ? 'auto' : 'smooth' });
      }
      if (focus) tabs[i].focus({ preventScroll: true });
    }
    tabs.forEach(function (t, k) {
      t.addEventListener('click', function () { show(k); });
      t.addEventListener('keydown', function (e) {
        var to = null;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') to = (k + 1) % tabs.length;
        else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') to = (k - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') to = 0;
        else if (e.key === 'End') to = tabs.length - 1;
        if (to !== null) { e.preventDefault(); show(to, true); }
      });
    });
    prev.addEventListener('click', function () { show(cur - 1); });
    next.addEventListener('click', function () {
      if (cur < tabs.length - 1) { show(cur + 1); return; }
      var d = document.getElementById('download');
      if (d) d.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    });
    // tap the phone for the next step, swipe it sideways to move either way
    stack.style.cursor = 'pointer';
    var x0 = null, moved = false;
    stack.addEventListener('pointerdown', function (e) { x0 = e.clientX; moved = false; });
    stack.addEventListener('pointerup', function (e) {
      if (x0 === null) return;
      var dx = e.clientX - x0; x0 = null;
      if (Math.abs(dx) > 40) { moved = true; show(dx < 0 ? Math.min(cur + 1, tabs.length - 1) : Math.max(cur - 1, 0)); }
    });
    stack.addEventListener('click', function () { if (!moved) show((cur + 1) % tabs.length); moved = false; });
    show(0);
  });

  /* ---------- Team cards: fit the big background name ----------
     The vertical name behind each photo reads from the bottom up, so its first letter sits
     lowest in the card. On some cards that letter went behind the dark name panel and
     looked cut. Each name is shrunk, only as much as needed, so it ends just above that
     panel. Names that already fit keep the full size. */
  var bgCards = [].slice.call(document.querySelectorAll('.team-cards .pcard'));
  if (bgCards.length) {
    var fitNames = function () {
      bgCards.forEach(function (c) {
        var n = c.querySelector('.pcard-bgname'), info = c.querySelector('.pcard-info');
        if (!n || !info) return;
        n.style.fontSize = '';
        var len = n.offsetHeight; // layout size, not changed by the card's reveal or tilt animation
        var room = info.offsetTop + 6 - n.offsetTop;
        if (len > 0 && room > 0 && len > room) {
          n.style.fontSize = (parseFloat(getComputedStyle(n).fontSize) * room / len).toFixed(1) + 'px';
        }
      });
    };
    var fitTimer;
    var refit = function () { clearTimeout(fitTimer); fitTimer = setTimeout(fitNames, 120); };
    fitNames();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNames);
    window.addEventListener('resize', refit);
  }

  /* ---------- Team photos: load all six together ----------
     They are lazy, so each one started only when it came near the screen, and the lower
     cards (the zig-zag ones) arrived last. Once the page has loaded, and right away when a
     link to #team is used, all six are asked for at the same time. */
  var teamImgs = [].slice.call(document.querySelectorAll('.team-cards img[loading="lazy"]'));
  if (teamImgs.length) {
    var teamLoaded = false;
    var loadTeam = function () {
      if (teamLoaded) return;
      teamLoaded = true;
      teamImgs.forEach(function (img) { img.loading = 'eager'; });
    };
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href$="#team"]');
      if (a) loadTeam();
    }, true);
    if (location.hash === '#team') loadTeam();
    var whenIdle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 1200); };
    if (document.readyState === 'complete') whenIdle(loadTeam);
    else window.addEventListener('load', function () { whenIdle(loadTeam); });
    if ('IntersectionObserver' in window) {
      var tio = new IntersectionObserver(function (en) {
        if (en.some(function (x) { return x.isIntersecting; })) { loadTeam(); tio.disconnect(); }
      }, { rootMargin: '1200px 0px' });
      tio.observe(teamImgs[0].closest('section') || teamImgs[0]);
    }
  }

  /* ---------- Footer year ---------- */
  var y = document.getElementById('year');
  if (y) y.textContent = new Date().getFullYear();
})();
