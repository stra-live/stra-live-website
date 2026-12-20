/* =========================================================
   Courses from the Stra API (address in js/api.js)

   Two places use this file:

   - Home page, <section data-courses="featured" data-limit="6" data-min="20">
     The top rated courses, ranked by a weighted rating:
         score = (ratings x average + data-min x average of all courses)
                 / (ratings + data-min)
     A course with only a few ratings is pulled towards the overall
     average, so 2 ratings of 5 stars do not beat 400 ratings of 4.8.
     Once a course has many more than data-min ratings, its score is
     close to its own average. Ties go to the course with more learners.
     If fewer than data-limit courses have ratings, the rest is filled
     from Stra's own featured list (GET /courses/featured).

   - Courses page (/courses/), <section data-courses="all" data-size="12" data-max="30">
     Live courses, with sort / type / price / language filters. The
     list scrolls with the page. The next courses load as its end comes
     near; a "Load more" button is there too, for keyboards and as a
     fallback (GET /courses). At most data-max courses
     are shown; after that a note at the end points to the app, which has
     every course.

   Cards on both pages look the same: no rating, learners or "View course"
   button. The whole card is a link to the course's own page,
   /courses/<title>-<id> (js/course.js).

   Fields come from the API as documented by the backend team: a field
   with no value is left out, so every field is optional here.
   ========================================================= */
(function () {
  'use strict';
  var root = document.documentElement;
  var hi = root.lang === 'hi';
  function L(en, h) { return hi ? h : en; }
  var me = document.currentScript && document.currentScript.getAttribute('src') || '';
  var BASE = me.indexOf('/js/courses.js') > 0 ? me.slice(0, me.indexOf('/js/courses.js')) : '';
  var API = String(window.STRA_API || '').replace(/\/+$/, '');

  var section = document.querySelector('[data-courses]');
  if (!section) return;
  var MODE = section.getAttribute('data-courses') === 'all' ? 'all' : 'featured';
  var grid = section.querySelector('.course-grid');

  /* ---------- Reading the API ---------- */
  function num(v) { var n = typeof v === 'number' ? v : parseFloat(v); return isFinite(n) ? n : null; }
  function safeUrl(u) {
    if (typeof u !== 'string') return '';
    u = u.trim();
    return /^(https:\/\/|\/(?!\/))/i.test(u) ? u : '';
  }
  function toCourse(c) {
    var price = num(c.price);
    var free = c.isFree === true || price === 0;
    var mrp = num(c.mrp);
    var langs = Array.isArray(c.languages) ? c.languages.filter(function (l) { return l === 'hi' || l === 'en'; }) : [];
    return {
      id: c.id != null ? String(c.id) : '',
      title: typeof c.title === 'string' ? c.title.trim() : '',
      category: typeof c.category === 'string' ? c.category : '',
      type: String(c.type || '').toLowerCase() === 'audiobook' ? 'audiobook' : 'video',
      acharya: typeof c.acharya === 'string' ? c.acharya : '',
      thumbnail: safeUrl(c.thumbnail),
      rating: num(c.rating),
      ratingCount: num(c.ratingCount) || 0,
      learners: num(c.learners) || 0,
      minutes: num(c.durationMinutes),
      lessons: num(c.lessons),
      freePreviews: num(c.freePreviews) || 0,
      free: free,
      price: free ? 0 : price,
      mrp: !free && mrp !== null && price !== null && mrp > price ? mrp : null,
      languages: langs
    };
  }
  function getJSON(url) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; reject(new Error('timeout')); } }, 10000);
      fetch(url, { headers: { Accept: 'application/json' } })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) { if (!done) { done = true; clearTimeout(t); resolve(j); } })
        .catch(function (e) { if (!done) { done = true; clearTimeout(t); reject(e); } });
    });
  }
  function dataOf(json) { return json && Array.isArray(json.data) ? json.data : []; }
  function coursesOf(json) { return dataOf(json).map(toCourse).filter(function (c) { return c.title; }); }

  /* ---------- Formatting ---------- */
  var inr = window.Intl ? new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }) : { format: String };
  var count = window.Intl ? new Intl.NumberFormat('en-IN') : { format: String };
  // category names in Hindi on Hindi pages; a name that is not here shows as it is (same list in netlify/edge-functions/lib/render.js)
  var CAT_HI = { 'deity': 'भगवान', 'scripture & literature': 'ग्रंथ और साहित्य', 'scripture': 'ग्रंथ', 'literature': 'साहित्य', 'festival & observance': 'त्योहार और व्रत', 'festival': 'त्योहार', 'tradition / sampradaya': 'परंपरा / संप्रदाय', 'tradition': 'परंपरा' };
  function catName(t) { var k = t.trim().toLowerCase(); return hi && CAT_HI.hasOwnProperty(k) ? CAT_HI[k] : t; }
  function rupees(n) { return '₹' + inr.format(n); }
  function duration(m) {
    m = Math.round(m); var h = Math.floor(m / 60), r = m % 60;
    if (!h) return r + L(' min', ' मिनट');
    return h + L(' h', h === 1 ? ' घंटा' : ' घंटे') + (r ? ' ' + r + L(' min', ' मिनट') : '');
  }
  function plural(n, one, many, h) { return count.format(n) + ' ' + (hi ? h : (n === 1 ? one : many)); }
  var LANG_NAME = { hi: L('Hindi', 'हिंदी'), en: L('English', 'इंग्लिश') };

  /* ---------- Cards ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  // the same address, with its version, as the icons already in the page: the file is loaded once
  var anyIcon = document.querySelector('use[href*="/assets/icons.svg"]');
  var ICON = (anyIcon ? anyIcon.getAttribute('href').split('#')[0] : BASE + '/assets/icons.svg') + '#i-';
  function icon(name) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('aria-hidden', 'true');
    var u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    u.setAttribute('href', ICON + name);
    s.appendChild(u);
    return s;
  }
  // the course's own page; same rule as slugify() in js/course.js and netlify/edge-functions/lib/render.js
  function slugify(t) { return t.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, ''); }
  function coursePath(c) { var s = slugify(c.title); return '/courses/' + (s ? s + '-' : '') + c.id; }
  function card(c) {
    var li = el('li', 'course');
    li.setAttribute('data-kind', c.free ? 'free' : 'paid');
    if (c.id) li.id = 'course-' + c.id;
    var a = c.id ? el('a', 'course-link') : el('div', 'course-link is-static');
    if (c.id) { a.href = BASE + (hi ? '/hi' : '') + coursePath(c); a.setAttribute('aria-label', c.title); }

    var media = el('div', 'course-media');
    if (c.thumbnail) {
      var img = el('img');
      img.src = c.thumbnail; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      img.width = 640; img.height = 360;
      img.onerror = function () { img.remove(); media.classList.add('no-img'); };
      media.appendChild(img);
    } else media.classList.add('no-img');
    var type = el('span', 'course-type');
    type.appendChild(icon(c.type === 'audiobook' ? 'headphones' : 'play'));
    type.appendChild(document.createTextNode(c.type === 'audiobook' ? L('Audiobook', 'ऑडियोबुक') : L('Video course', 'वीडियो कोर्स')));
    media.appendChild(type);
    if (c.free) media.appendChild(el('span', 'course-badge is-free', L('Free', 'मुफ़्त')));
    else if (c.freePreviews > 0) media.appendChild(el('span', 'course-badge', plural(c.freePreviews, 'free lesson', 'free lessons', 'मुफ़्त पाठ')));
    a.appendChild(media);

    var body = el('div', 'course-body');
    if (c.category) body.appendChild(el('span', 'course-cat', catName(c.category)));
    body.appendChild(el('h3', 'course-title', c.title));
    if (c.acharya) body.appendChild(el('p', 'course-by', L('By ', 'आचार्य: ') + c.acharya));

    var meta = el('p', 'course-meta');
    // no rating or learners on the cards: length, lessons and languages only
    // length, lessons and languages share the rating line, so the card stays short
    if (c.minutes) meta.appendChild(el('span', 'course-fact', duration(c.minutes)));
    if (c.lessons) meta.appendChild(el('span', 'course-fact', plural(c.lessons, 'lesson', 'lessons', 'पाठ')));
    if (c.languages.length) meta.appendChild(el('span', 'course-fact', c.languages.map(function (l) { return LANG_NAME[l]; }).join(' / ')));
    body.appendChild(meta);

    var foot = el('div', 'course-foot');
    var price = el('p', 'course-price');
    if (c.free) price.appendChild(el('b', 'is-free', L('Free', 'मुफ़्त')));
    else if (c.price != null) {
      price.appendChild(el('b', null, rupees(c.price)));
      if (c.mrp) {
        var s = el('s', null, rupees(c.mrp));
        s.setAttribute('aria-label', L('was ', 'पहले ') + rupees(c.mrp));
        price.appendChild(s);
        var off = Math.round((1 - c.price / c.mrp) * 100);
        if (off > 0) price.appendChild(el('small', null, off + L('% off', '% छूट')));
      }
    }
    foot.appendChild(price);
    if (price.childNodes.length) body.appendChild(foot);
    a.appendChild(body);
    li.appendChild(a);
    return li;
  }

  function message(text, withButton) {
    var li = el('li', 'course-empty');
    li.appendChild(el('p', null, text));
    if (withButton) {
      var a = el('a', 'btn btn-primary', L('Download Stra', 'Stra डाउनलोड करें'));
      a.href = '#download';
      li.appendChild(a);
    }
    return li;
  }
  // the server has already written the courses into the page (netlify/edge-functions): keep them
  // until the fresh list is here, and also when that list does not come
  function served() { return grid.hasAttribute('data-ssr'); }
  function fail() {
    if (served()) return;
    grid.textContent = '';
    grid.classList.add('is-empty');
    grid.removeAttribute('aria-busy');
    grid.appendChild(message(L('Courses could not load right now. You can see every course in the Stra app.', 'कोर्स अभी लोड नहीं हो पाए। सारे कोर्स Stra ऐप में देख सकते हैं।'), true));
    [].forEach.call(section.querySelectorAll('.course-filters, .course-tools, .course-more, .course-count'), function (n) { n.hidden = true; });
  }
  if (!API) { fail(); return; }

  /* =========================================================
     Home page: featured courses
     ========================================================= */
  if (MODE === 'featured') {
    var LIMIT = parseInt(section.getAttribute('data-limit'), 10) || 6;
    var MIN = parseInt(section.getAttribute('data-min'), 10);
    if (!(MIN >= 0)) MIN = 20;
    var filters = [].slice.call(section.querySelectorAll('.course-filter'));
    var current = 'all';
    var applyFilter = function (kind) {
      current = kind;
      filters.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-kind') === kind)); });
      [].forEach.call(grid.querySelectorAll('.course'), function (li) {
        li.hidden = kind !== 'all' && li.getAttribute('data-kind') !== kind;
      });
    };
    filters.forEach(function (b) { b.addEventListener('click', function () { applyFilter(b.getAttribute('data-kind')); }); });

    // the best-rated courses, up to 3 pages of 100 (enough to find the top ones)
    var rated = function (page, got) {
      return getJSON(API + '/courses?sort=rating&size=100&page=' + page).then(function (j) {
        got = got.concat(coursesOf(j));
        return j && j.page && j.page.hasNext && page < 2 ? rated(page + 1, got) : got;
      });
    };
    Promise.all([
      rated(0, []).catch(function () { return null; }),
      getJSON(API + '/courses/featured?limit=' + Math.min(24, LIMIT)).then(coursesOf).catch(function () { return null; })
    ]).then(function (r) {
      if (!r[0] && !r[1]) return fail();
      var withRatings = (r[0] || []).filter(function (c) { return c.rating && c.ratingCount; });
      var sum = 0, n = 0;
      withRatings.forEach(function (c) { sum += c.rating * c.ratingCount; n += c.ratingCount; });
      var avg = n ? sum / n : 0;
      withRatings.forEach(function (c) { c.score = (c.ratingCount * c.rating + MIN * avg) / (c.ratingCount + MIN); });
      var top = withRatings.sort(function (a, b) { return (b.score - a.score) || (b.learners - a.learners); });
      var seen = {}, list = [];
      top.concat(r[1] || []).forEach(function (c) {
        var key = c.id || c.title;
        if (list.length < LIMIT && !seen[key]) { seen[key] = 1; list.push(c); }
      });
      if (!list.length) return fail();
      grid.removeAttribute('data-ssr');
      grid.textContent = '';
      grid.removeAttribute('aria-busy');
      list.forEach(function (c) { grid.appendChild(card(c)); });
      applyFilter(current);
      var hasFree = list.some(function (c) { return c.free; }), hasPaid = list.some(function (c) { return !c.free; });
      section.classList.toggle('has-free', hasFree);
      // the Free / Paid switch only helps when both kinds are shown
      var bar = section.querySelector('.course-filters');
      if (bar) bar.hidden = !(hasFree && hasPaid);
    });
    return;
  }

  /* =========================================================
     Courses page: every course, with filters and "Load more"
     ========================================================= */

  /* ---------- structured data (schema.org) ----------
     The page's own block (id="ld-page") gets a list of the courses shown, so
     search engines can read name, teacher, length and price. Ratings are left
     out on purpose: they are not shown on the cards, and search engines only
     allow ratings that visitors can see. Filtered lists are not added. */
  var ldCourses = [];
  function describe(c) {
    var kind = c.type === 'audiobook' ? L('Audiobook', 'ऑडियोबुक') : L('Video course', 'वीडियो कोर्स');
    var facts = [];
    if (c.lessons) facts.push(plural(c.lessons, 'lesson', 'lessons', 'पाठ'));
    if (c.minutes) facts.push(duration(c.minutes));
    if (c.freePreviews > 0 && !c.free) facts.push(plural(c.freePreviews, 'free lesson', 'free lessons', 'मुफ़्त पाठ'));
    return c.title + '. ' + kind + (c.acharya ? L(' by ', ', आचार्य ') + c.acharya : '') + L(' on Stra', ', Stra पर') + (facts.length ? ': ' + facts.join(', ') : '') + L('.', '।');
  }
  function courseLd(c, i) {
    var url = 'https://stralive.com' + (hi ? '/hi' : '') + coursePath(c);
    var run = { '@type': 'CourseInstance', courseMode: 'Online' };
    if (c.minutes) run.courseWorkload = 'PT' + (c.minutes >= 60 ? Math.floor(c.minutes / 60) + 'H' : '') + (Math.round(c.minutes % 60) ? Math.round(c.minutes % 60) + 'M' : '');
    if (c.acharya) run.instructor = { '@type': 'Person', name: c.acharya };
    var item = {
      '@type': 'Course', '@id': url + '#course', url: url, name: c.title, description: describe(c),
      provider: { '@type': 'Organization', '@id': 'https://stralive.com/#org', name: 'Stra', url: 'https://stralive.com/' },
      hasCourseInstance: run
    };
    if (c.thumbnail) item.image = c.thumbnail.charAt(0) === '/' ? 'https://stralive.com' + c.thumbnail : c.thumbnail;
    if (c.category) item.about = c.category;
    if (c.languages.length) item.inLanguage = c.languages;
    if (c.free || c.price != null) {
      item.isAccessibleForFree = c.free;
      item.offers = { '@type': 'Offer', category: c.free ? 'Free' : 'Paid', price: c.price, priceCurrency: 'INR', url: url };
    }
    return { '@type': 'ListItem', position: i + 1, item: item };
  }
  function addCourseData(list, reset) {
    var tag = document.getElementById('ld-page');
    if (!tag || /(^|&)(type|price|language)=/.test(query)) return;
    if (reset) ldCourses = [];
    ldCourses = ldCourses.concat(list.filter(function (c) { return c.id; }));
    try {
      var ld = JSON.parse(tag.textContent);
      var id = 'https://stralive.com' + (hi ? '/hi' : '') + '/courses/#list';
      ld['@graph'] = ld['@graph'].filter(function (n) { return n['@id'] !== id; });
      if (ldCourses.length) {
        ld['@graph'][0].mainEntity = { '@id': id };
        ld['@graph'].push({ '@type': 'ItemList', '@id': id, numberOfItems: ldCourses.length, itemListElement: ldCourses.map(courseLd) });
      }
      tag.textContent = JSON.stringify(ld);
    } catch (e) {}
  }

  var SIZE = Math.min(100, parseInt(section.getAttribute('data-size'), 10) || 12);
  // the most courses shown here; the rest are in the app (0 = no limit)
  var MAX = parseInt(section.getAttribute('data-max'), 10) || 0;
  var form = section.querySelector('.course-tools');
  var more = section.querySelector('.course-more');
  var moreBtn = more && more.querySelector('button');
  var countEl = section.querySelector('.course-count');
  var listBox = section.querySelector('.course-list');
  var page = 0, busy = false, query = '', reqId = 0, loadedOnce = false, shown = 0;
  // after MAX courses: a note at the end of the list that points to the app
  var endNote = null;
  if (MAX && listBox) {
    endNote = el('div', 'course-end');
    endNote.hidden = true;
    endNote.appendChild(el('p', 'course-end-title'));
    endNote.appendChild(el('p', 'course-end-text', L('Download the Stra app to see every course, watch the free lessons and start learning.', 'सारे कोर्स देखने, मुफ़्त पाठ देखने और सीखना शुरू करने के लिए Stra ऐप डाउनलोड करें।')));
    var endBtn = el('a', 'btn btn-primary', L('View more in the app', 'ऐप में और कोर्स देखें'));
    endBtn.href = '#download';
    endBtn.appendChild(icon('arrow'));
    endNote.appendChild(endBtn);
    listBox.appendChild(endNote);
  }

  // what the filters say when nothing is chosen: the list the server has written into the page
  var FIRST = 'sort=popular';
  function readQuery() {
    var q = [];
    if (form) ['sort', 'type', 'price', 'language'].forEach(function (n) {
      var f = form.elements.namedItem(n);
      if (f && f.value) q.push(n + '=' + encodeURIComponent(f.value));
    });
    return q.join('&');
  }
  function skeletons() {
    grid.textContent = '';
    grid.setAttribute('aria-busy', 'true');
    for (var i = 0; i < 3; i++) { var s = el('li', 'course-skel'); s.setAttribute('aria-hidden', 'true'); grid.appendChild(s); }
  }
  function load(reset) {
    if (busy && !reset) return;
    var id = ++reqId;
    busy = true;
    if (reset) { page = 0; shown = 0; query = readQuery(); if (query !== FIRST) grid.removeAttribute('data-ssr'); if (!served()) skeletons(); if (more) more.hidden = true; if (endNote) endNote.hidden = true; }
    if (moreBtn) { moreBtn.disabled = true; moreBtn.textContent = L('Loading…', 'लोड हो रहा है…'); }
    getJSON(API + '/courses?' + (query ? query + '&' : '') + 'page=' + page + '&size=' + SIZE).then(function (j) {
      if (id !== reqId) return;
      busy = false;
      var list = coursesOf(j);
      if (reset) { grid.removeAttribute('data-ssr'); grid.textContent = ''; grid.removeAttribute('aria-busy'); grid.classList.toggle('is-empty', !list.length); }
      if (reset && !list.length) {
        grid.appendChild(message(query ? L('No courses match these filters. Try another choice.', 'इन फ़िल्टर से कोई कोर्स नहीं मिला। कुछ और चुनकर देखें।') : L('New courses are on their way. Check back soon.', 'नए कोर्स जल्द आ रहे हैं। थोड़े दिन बाद फिर देखें।')));
      }
      var p = j && j.page || {};
      // keep to MAX courses; if some were left out, there are more in the app
      var cut = MAX && shown + list.length > MAX;
      if (MAX) list = list.slice(0, Math.max(0, MAX - shown));
      shown += list.length;
      var capped = !!MAX && shown >= MAX && (cut || !!p.hasNext);
      var firstNew = null;
      list.forEach(function (c) { var li = card(c); if (!firstNew) firstNew = li; grid.appendChild(li); });
      addCourseData(list, reset);
      if (countEl) {
        var total = num(p.total);
        countEl.textContent = total != null ? (hi ? count.format(total) + ' कोर्स' : count.format(total) + (total === 1 ? ' course' : ' courses')) : '';
        countEl.hidden = total == null;
      }
      if (more) more.hidden = !p.hasNext || capped;
      if (endNote) {
        endNote.hidden = !capped;
        var all = num(p.total);
        endNote.firstChild.textContent = all != null && all > shown
          ? L('You have seen ' + shown + ' of ' + count.format(all) + ' courses', count.format(all) + ' में से ' + shown + ' कोर्स आपने देख लिए')
          : L('There are more courses in the app', 'ऐप में और भी कोर्स हैं');
      }
      if (moreBtn) { moreBtn.disabled = false; moreBtn.textContent = L('Load more courses', 'और कोर्स देखें'); }
      // after "Load more", move focus to the first new course for keyboard users
      if (!reset && firstNew && fromButton) { firstNew.tabIndex = -1; firstNew.focus({ preventScroll: true }); }
      fromButton = false;
      page++;
      if (!loadedOnce) { loadedOnce = true; landOnSection(); }
      watchEnd();
    }).catch(function () {
      if (id !== reqId) return;
      busy = false;
      if (reset) return fail();
      if (moreBtn) { moreBtn.disabled = false; moreBtn.textContent = L('Could not load. Try again', 'लोड नहीं हुआ। फिर से कोशिश करें'); }
    });
  }
  /* ---------- the filter drop-downs ----------
     Each <select> is kept (it holds the value and works without JS), and a styled
     button + list takes its place on screen: the "listbox" pattern, so it works
     with the mouse, the keyboard (arrows, Home/End, Enter, Esc, first letter) and
     screen readers ("Sort by, Most popular"). */
  var openDrop = null;
  function closeDrop(focusBtn) {
    if (!openDrop) return;
    var d = openDrop; openDrop = null;
    d.list.hidden = true;
    d.btn.setAttribute('aria-expanded', 'false');
    d.wrap.classList.remove('is-open');
    if (focusBtn) d.btn.focus();
  }
  function enhance(label, n) {
    var select = label.querySelector('select');
    var name = label.querySelector('span');
    if (!select || !name) return;
    var base = 'cf-' + select.name;
    var wrap = el('div', 'course-tool cselect');
    name.id = base + '-label';
    var btn = el('button', 'cselect-btn');
    btn.type = 'button';
    btn.id = base + '-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', base + '-list');
    var val = el('span', 'cselect-value');
    val.id = base + '-value';
    btn.setAttribute('aria-labelledby', name.id + ' ' + val.id);
    btn.appendChild(val);
    var list = el('ul', 'cselect-list');
    list.id = base + '-list';
    list.setAttribute('role', 'listbox');
    list.setAttribute('tabindex', '-1');
    list.setAttribute('aria-labelledby', name.id);
    list.hidden = true;
    var items = [].map.call(select.options, function (o, i) {
      var li = el('li', 'cselect-opt', o.text);
      li.id = base + '-opt-' + i;
      li.setAttribute('role', 'option');
      li.setAttribute('data-value', o.value);
      list.appendChild(li);
      return li;
    });
    var active = 0;
    function sync() {
      var i = Math.max(0, select.selectedIndex);
      val.textContent = select.options[i] ? select.options[i].text : '';
      items.forEach(function (li, k) { li.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
      wrap.classList.toggle('is-set', i > 0);
    }
    function setActive(i) {
      active = Math.max(0, Math.min(items.length - 1, i));
      items.forEach(function (li, k) { li.classList.toggle('is-active', k === active); });
      list.setAttribute('aria-activedescendant', items[active].id);
      var li = items[active];
      if (li.offsetTop < list.scrollTop) list.scrollTop = li.offsetTop;
      else if (li.offsetTop + li.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = li.offsetTop + li.offsetHeight - list.clientHeight;
    }
    function open() {
      if (openDrop && openDrop.wrap !== wrap) closeDrop(false);
      openDrop = { wrap: wrap, btn: btn, list: list };
      list.hidden = false;
      wrap.classList.add('is-open');
      btn.setAttribute('aria-expanded', 'true');
      // keep the list on screen on narrow phones
      list.classList.remove('to-left');
      if (list.getBoundingClientRect().right > document.documentElement.clientWidth - 8) list.classList.add('to-left');
      setActive(Math.max(0, select.selectedIndex));
      list.focus({ preventScroll: true });
    }
    function choose(i) {
      var changed = select.selectedIndex !== i;
      select.selectedIndex = i;
      sync();
      closeDrop(true);
      if (changed) select.dispatchEvent(new Event('change', { bubbles: true }));
    }
    btn.addEventListener('click', function () { if (wrap.classList.contains('is-open')) closeDrop(true); else open(); });
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(); }
    });
    list.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (k === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (k === 'Home') { e.preventDefault(); setActive(0); }
      else if (k === 'End') { e.preventDefault(); setActive(items.length - 1); }
      else if (k === 'Enter' || k === ' ') { e.preventDefault(); choose(active); }
      else if (k === 'Escape') { e.preventDefault(); closeDrop(true); }
      else if (k === 'Tab') { closeDrop(false); }
      else if (k.length === 1) {
        var c = k.toLowerCase();
        for (var j = 1; j <= items.length; j++) {
          var t = (active + j) % items.length;
          if (items[t].textContent.trim().toLowerCase().charAt(0) === c) { setActive(t); break; }
        }
      }
    });
    list.addEventListener('mousemove', function (e) {
      var li = e.target.closest && e.target.closest('.cselect-opt');
      if (li) setActive(items.indexOf(li));
    });
    list.addEventListener('click', function (e) {
      var li = e.target.closest && e.target.closest('.cselect-opt');
      if (li) choose(items.indexOf(li));
    });
    select.addEventListener('change', sync);
    // the native select stays in the form, out of sight and out of the tab order
    select.className = 'cselect-native';
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    label.parentNode.replaceChild(wrap, label);
    wrap.appendChild(name);
    wrap.appendChild(select);
    wrap.appendChild(btn);
    wrap.appendChild(list);
    sync();
  }
  if (form) {
    [].slice.call(form.querySelectorAll('label.course-tool')).forEach(enhance);
    document.addEventListener('click', function (e) { if (openDrop && !openDrop.wrap.contains(e.target)) closeDrop(false); });
    window.addEventListener('resize', function () { closeDrop(false); });
  }

  if (form) {
    form.addEventListener('change', function () { load(true); });
    form.addEventListener('submit', function (e) { e.preventDefault(); load(true); });
  }
  var fromButton = false;
  if (moreBtn) moreBtn.addEventListener('click', function () { fromButton = true; load(false); });
  // load the next courses when the end of the list comes near the bottom of the screen
  var endWatch = more && 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    if (entries[entries.length - 1].isIntersecting && !more.hidden && !busy) load(false);
  }, { rootMargin: '0px 0px 500px 0px' }) : null;
  // watching again after each load also covers a screen so tall that the end is still in view
  function watchEnd() { if (endWatch) { endWatch.unobserve(more); endWatch.observe(more); } }

  // A link to /courses/#courses: the browser jumps to the section
  // before the images above it have their final size, so it can stop short.
  // Land on the section again once it has loaded, unless the visitor has scrolled.
  var moved = false;
  ['wheel', 'touchmove', 'keydown'].forEach(function (t) { window.addEventListener(t, function () { moved = true; }, { once: true, passive: true }); });
  function landOnSection() {
    if (location.hash !== '#' + section.id || moved) return;
    section.scrollIntoView({ block: 'start', behavior: 'auto' });
  }
  window.addEventListener('load', function () { setTimeout(landOnSection, 50); });
  load(true);
})();
