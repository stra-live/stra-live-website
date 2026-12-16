/* =========================================================
   Featured courses on the home page

   Where the courses come from:
   - <section data-courses data-api="..."> on the home page.
   - data-api empty  -> the sample courses below are shown, with a
                        "sample data" note under them.
   - data-api set    -> the courses are fetched from that URL (GET, JSON)
                        and the note is hidden. If the call fails, a short
                        message with a link to the app is shown instead,
                        never the sample data.

   The API may answer with a list, or with { data: [...] }, { courses: [...] }
   or { items: [...] }. Each course goes through toCourse() below, which
   accepts the field names listed there. If the backend uses other names,
   add them to toCourse(); nothing else needs to change.
   ========================================================= */
(function () {
  'use strict';
  var root = document.documentElement;
  var hi = root.lang === 'hi';
  function L(en, h) { return hi ? h : en; }
  // the site may be served under a sub-path (GitHub Pages preview): take it from this script's own URL
  var me = document.currentScript && document.currentScript.getAttribute('src') || '';
  var BASE = me.indexOf('/js/courses.js') > 0 ? me.slice(0, me.indexOf('/js/courses.js')) : '';

  var section = document.querySelector('[data-courses]');
  if (!section) return;
  var grid = section.querySelector('.course-grid');
  var note = section.querySelector('.course-note');
  var filters = [].slice.call(section.querySelectorAll('.course-filter'));
  var LIMIT = parseInt(section.getAttribute('data-limit'), 10) || 6;
  var API = (section.getAttribute('data-api') || window.STRA_COURSES_API || '').trim();

  /* ---------- Sample courses (shown until the API is connected) ----------
     Prices follow the course length, about ₹100 an hour. */
  var IMG = BASE + '/assets/img/topics/';
  var SAMPLE = [
    { id: 'sample-gita', title: 'Bhagavad Gita for Beginners', title_hi: 'शुरुआत करने वालों के लिए भगवद् गीता',
      category: 'Scripture & Literature', category_hi: 'शास्त्र और साहित्य', type: 'video',
      acharya: 'Raghav Sharma', thumbnail: IMG + 'gita-wide.webp',
      rating: 4.9, ratingCount: 230, learners: 3400, durationMinutes: 130, lessons: 12,
      price: 0, freePreviews: 0, featured: true },
    { id: 'sample-hanuman', title: 'Hanuman Chalisa: The Meaning of Every Verse', title_hi: 'हनुमान चालीसा: हर चौपाई का अर्थ',
      category: 'Deity', category_hi: 'देवता', type: 'audiobook',
      acharya: 'Meera Joshi', thumbnail: IMG + 'hanuman.webp',
      rating: 4.8, ratingCount: 410, learners: 5100, durationMinutes: 85, lessons: 11,
      price: 0, freePreviews: 0, featured: true },
    { id: 'sample-ramayana', title: 'Understanding the Ramayana: A Simple Guide', title_hi: 'रामायण को समझें: एक आसान गाइड',
      category: 'Scripture & Literature', category_hi: 'शास्त्र और साहित्य', type: 'video',
      acharya: 'Raghav Sharma', thumbnail: IMG + 'ramayana.webp',
      rating: 4.8, ratingCount: 180, learners: 1900, durationMinutes: 127, lessons: 22,
      price: 249, mrp: 499, freePreviews: 6 },
    { id: 'sample-shiv', title: 'Shiv Purana: Stories of Mahadev', title_hi: 'शिव पुराण: महादेव की कथाएँ',
      category: 'Scripture & Literature', category_hi: 'शास्त्र और साहित्य', type: 'video',
      acharya: 'Dev Prakash Mishra', thumbnail: IMG + 'shiva-wide.webp',
      rating: 4.7, ratingCount: 95, learners: 860, durationMinutes: 180, lessons: 18,
      price: 299, mrp: 599, freePreviews: 2 },
    { id: 'sample-rashmirathi', title: "Ramdhari Singh Dinkar's Rashmirathi", title_hi: 'रामधारी सिंह दिनकर की रश्मिरथी',
      category: 'Scripture & Literature', category_hi: 'शास्त्र और साहित्य', type: 'video',
      acharya: 'Raghav Sharma', thumbnail: IMG + 'rashmirathi.webp',
      rating: 4.9, ratingCount: 64, learners: 540, durationMinutes: 194, lessons: 13,
      price: 299, mrp: 599, freePreviews: 2 },
    { id: 'sample-festivals', title: 'Festivals and Vrats: Why We Celebrate', title_hi: 'त्योहार और व्रत: हम क्यों मनाते हैं',
      category: 'Festival & Observance', category_hi: 'त्योहार और व्रत', type: 'audiobook',
      acharya: 'Sunita Upadhyay', thumbnail: IMG + 'festivals-wide.webp',
      rating: 4.6, ratingCount: 48, learners: 420, durationMinutes: 90, lessons: 10,
      price: 149, mrp: 299, freePreviews: 1 }
  ];

  /* ---------- One course from the API, in the shape the cards use ---------- */
  function first(o, keys) {
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], v = k.indexOf('.') > 0 ? k.split('.').reduce(function (a, p) { return a == null ? a : a[p]; }, o) : o[k];
      // plain values only: { mentor: { name } } is read through 'mentor.name', not as 'mentor'
      if (v !== undefined && v !== null && v !== '' && typeof v !== 'object') return v;
    }
  }
  function num(v) { var n = parseFloat(v); return isFinite(n) ? n : null; }
  function safeUrl(u) {
    if (typeof u !== 'string') return '';
    u = u.trim();
    return /^(https?:\/\/|\/(?!\/))/i.test(u) ? u : '';
  }
  function toCourse(c) {
    var price = num(first(c, ['offerPrice', 'offer_price', 'discountPrice', 'discount_price', 'salePrice', 'sale_price', 'price']));
    var mrp = num(first(c, ['mrp', 'originalPrice', 'original_price', 'listPrice', 'list_price']));
    // some APIs send price + offerPrice: then price is the struck one
    var p2 = num(first(c, ['offerPrice', 'offer_price', 'discountPrice', 'discount_price', 'salePrice', 'sale_price']));
    var p1 = num(c.price);
    if (mrp === null && p2 !== null && p1 !== null && p1 > p2) mrp = p1;
    var free = first(c, ['isFree', 'is_free', 'free']);
    if (free === true || free === 'true' || price === 0) price = 0;
    var mins = num(first(c, ['durationMinutes', 'duration_minutes']));
    if (mins === null) { var secs = num(first(c, ['durationSeconds', 'duration_seconds', 'totalDuration', 'total_duration', 'duration'])); if (secs !== null) mins = secs / 60; }
    var type = String(first(c, ['type', 'courseType', 'course_type', 'contentType', 'content_type']) || 'video').toLowerCase();
    return {
      id: first(c, ['id', '_id', 'slug', 'uuid']),
      title: (hi && c.title_hi) || first(c, ['title', 'name']) || '',
      category: (hi && c.category_hi) || first(c, ['category', 'category.name', 'categoryName', 'category_name', 'categories.0.name', 'categories.0']) || '',
      type: type.indexOf('audio') > -1 ? 'audiobook' : 'video',
      acharya: first(c, ['acharya', 'acharya.name', 'acharyaName', 'acharya_name', 'mentor', 'mentor.name', 'mentorName', 'trainer.name', 'trainerName', 'creator.name', 'instructor.name']) || '',
      thumbnail: safeUrl(first(c, ['thumbnail', 'thumbnailUrl', 'thumbnail_url', 'cover', 'coverUrl', 'cover_url', 'image', 'imageUrl', 'image_url'])),
      rating: num(first(c, ['rating', 'avgRating', 'avg_rating', 'averageRating', 'average_rating'])),
      ratingCount: num(first(c, ['ratingCount', 'rating_count', 'reviewsCount', 'reviews_count', 'totalRatings', 'total_ratings'])),
      learners: num(first(c, ['learners', 'enrolledCount', 'enrolled_count', 'enrollments', 'studentsCount', 'students_count', 'students'])),
      minutes: mins,
      lessons: num(first(c, ['lessons', 'lessonsCount', 'lessons_count', 'totalLessons', 'total_lessons'])),
      freePreviews: num(first(c, ['freePreviews', 'free_previews', 'freePreviewCount', 'free_preview_count', 'previewCount', 'preview_count'])) || 0,
      price: price,
      mrp: mrp !== null && price !== null && mrp > price ? mrp : null,
      url: safeUrl(first(c, ['url', 'webUrl', 'web_url', 'shareUrl', 'share_url', 'deepLink', 'deep_link'])) || '#download'
    };
  }
  function listFrom(json) {
    if (Array.isArray(json)) return json;
    if (!json || typeof json !== 'object') return [];
    var l = json.data || json.courses || json.items || json.results || [];
    if (!Array.isArray(l) && l && typeof l === 'object') l = l.courses || l.items || l.data || [];
    return Array.isArray(l) ? l : [];
  }

  /* ---------- Formatting ---------- */
  var inr = window.Intl ? new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }) : { format: String };
  function rupees(n) { return '₹' + inr.format(n); }
  function compact(n) {
    if (n >= 100000) return (Math.round(n / 10000) / 10) + (hi ? ' लाख' : 'L');
    if (n >= 1000) return (Math.round(n / 100) / 10) + 'k';
    return String(n);
  }
  function duration(m) {
    m = Math.round(m); var h = Math.floor(m / 60), r = m % 60;
    if (!h) return r + L(' mins', ' मिनट');
    return h + L(h > 1 ? ' hrs' : ' hr', h > 1 ? ' घंटे' : ' घंटा') + (r ? ' ' + r + L(' mins', ' मिनट') : '');
  }
  function plural(n, one, many, h) { return n + ' ' + (hi ? h : (n === 1 ? one : many)); }

  /* ---------- Cards ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  var ICON = BASE + '/assets/icons.svg#i-';
  function icon(name) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('aria-hidden', 'true');
    var u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    u.setAttribute('href', ICON + name);
    s.appendChild(u);
    return s;
  }
  function card(c) {
    var free = c.price === 0;
    var li = el('li', 'course');
    li.setAttribute('data-kind', free ? 'free' : 'paid');
    var a = el('a', 'course-link');
    a.href = c.url;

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
    if (free) media.appendChild(el('span', 'course-badge is-free', L('Free', 'मुफ़्त')));
    else if (c.freePreviews > 0) media.appendChild(el('span', 'course-badge', plural(c.freePreviews, 'free preview', 'free previews', 'मुफ़्त प्रीव्यू')));
    a.appendChild(media);

    var body = el('div', 'course-body');
    if (c.category) body.appendChild(el('span', 'course-cat', c.category));
    body.appendChild(el('h3', 'course-title', c.title));
    if (c.acharya) body.appendChild(el('p', 'course-by', L('By ', 'द्वारा ') + c.acharya));

    var meta = el('p', 'course-meta');
    if (c.rating) {
      var r = el('span', 'course-rating');
      r.appendChild(el('i', 'course-star', '★'));
      r.appendChild(el('b', null, c.rating.toFixed(1)));
      if (c.ratingCount) r.appendChild(document.createTextNode(' (' + compact(c.ratingCount) + ')'));
      r.setAttribute('aria-label', L('Rated ', 'रेटिंग ') + c.rating.toFixed(1) + L(' out of 5', ' / 5'));
      meta.appendChild(r);
    }
    if (c.learners) meta.appendChild(el('span', null, compact(c.learners) + L(' learners', ' शिक्षार्थी')));
    if (meta.childNodes.length) body.appendChild(meta);

    var facts = el('p', 'course-facts');
    if (c.minutes) facts.appendChild(el('span', null, duration(c.minutes)));
    if (c.lessons) facts.appendChild(el('span', null, plural(c.lessons, 'lesson', 'lessons', 'पाठ')));
    if (facts.childNodes.length) body.appendChild(facts);

    var foot = el('div', 'course-foot');
    var price = el('p', 'course-price');
    if (free) price.appendChild(el('b', 'is-free', L('Free', 'मुफ़्त')));
    else if (c.price != null) {
      price.appendChild(el('b', null, rupees(c.price)));
      if (c.mrp) {
        var s = el('s', null, rupees(c.mrp));
        s.setAttribute('aria-label', L('was ', 'पहले ') + rupees(c.mrp));
        price.appendChild(s);
        price.appendChild(el('small', null, Math.round((1 - c.price / c.mrp) * 100) + L('% off', '% छूट')));
      }
    }
    foot.appendChild(price);
    var go = el('span', 'course-go', free ? L('Start free', 'मुफ़्त शुरू करें') : L('View course', 'कोर्स देखें'));
    go.appendChild(icon('arrow'));
    foot.appendChild(go);
    body.appendChild(foot);
    a.appendChild(body);
    li.appendChild(a);
    return li;
  }

  function render(list) {
    grid.textContent = '';
    grid.removeAttribute('aria-busy');
    list.slice(0, LIMIT).forEach(function (c) { grid.appendChild(card(c)); });
    applyFilter(current);
    section.classList.toggle('has-free', list.some(function (c) { return c.price === 0; }));
  }
  function fail() {
    grid.textContent = '';
    grid.removeAttribute('aria-busy');
    var li = el('li', 'course-empty');
    li.appendChild(el('p', null, L('Courses could not load right now. You can see every course in the Stra app.', 'कोर्स अभी लोड नहीं हो पाए। सारे कोर्स Stra ऐप में देख सकते हैं।')));
    var a = el('a', 'btn btn-primary', L('Download Stra', 'Stra डाउनलोड करें'));
    a.href = '#download';
    li.appendChild(a);
    if (note) note.hidden = true;
    grid.appendChild(li);
    filters.forEach(function (b) { b.hidden = true; });
  }

  /* ---------- All / Free / Paid ---------- */
  var current = 'all';
  function applyFilter(kind) {
    current = kind;
    filters.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-kind') === kind)); });
    [].forEach.call(grid.querySelectorAll('.course'), function (li) {
      li.hidden = kind !== 'all' && li.getAttribute('data-kind') !== kind;
    });
  }
  filters.forEach(function (b) { b.addEventListener('click', function () { applyFilter(b.getAttribute('data-kind')); }); });

  /* ---------- Load ---------- */
  if (!API) {
    render(SAMPLE.map(toCourse));
    return;
  }
  if (note) note.hidden = true;
  var done = false;
  var timer = setTimeout(function () { if (!done) { done = true; fail(); } }, 10000);
  fetch(API, { headers: { Accept: 'application/json' } })
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(function (json) {
      if (done) return;
      done = true; clearTimeout(timer);
      var list = listFrom(json).map(toCourse).filter(function (c) { return c.title; });
      if (list.length) render(list); else fail();
    })
    .catch(function () { if (!done) { done = true; clearTimeout(timer); fail(); } });
})();
