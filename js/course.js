/* =========================================================
   One course: /courses/<title>-<id>

   <article data-course> in /courses/course/index.html. _redirects serves that
   page for every /courses/<title>-<id>. The id at the end of the address finds
   the course (GET /consumer/v1/courses/<id>, the call the learner app makes; it
   needs no login). The title part is only there to be read by people.

   Courses are bought and watched in the app, so the page's one action is
   "Download the app". Text from the API is always shown as plain text. Ratings
   and learners are left out, as on the course cards.

   On Netlify the whole page is already written on the server, by
   netlify/edge-functions/course-meta.js, and this file has almost nothing to do.
   It builds the page itself only when the server could not (the API was slow, or
   the site runs somewhere else). The markup and courseLd() are the same in
   netlify/edge-functions/lib/render.js: change both together.
   ========================================================= */
(function () {
  'use strict';
  var box = document.querySelector('[data-course]');
  if (!box) return;
  var hi = document.documentElement.lang === 'hi';
  function L(en, h) { return hi ? h : en; }
  var SITE = 'https://stralive.com';
  var LANG = hi ? '/hi' : '';
  var API = String(window.STRA_APP_API || '').replace(/\/+$/, '');
  var me = document.currentScript && document.currentScript.getAttribute('src') || '';
  var BASE = me.indexOf('/js/course.js') > 0 ? me.slice(0, me.indexOf('/js/course.js')) : '';
  function $(s) { return document.querySelector(s); }

  /* ---------- helpers ---------- */
  function str(v) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : ''; }
  function num(v) { return typeof v === 'number' && isFinite(v) ? v : 0; }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function safeUrl(u) { u = str(u); return /^(https:\/\/|\/(?!\/))/i.test(u) ? u : ''; }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  // the same versioned file the page uses
  var anyIcon = document.querySelector('use[href*="icons.svg"]');
  var SPRITE = anyIcon ? anyIcon.getAttribute('href').split('#')[0] : BASE + '/assets/icons.svg';
  function icon(name) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('aria-hidden', 'true');
    var u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    u.setAttribute('href', SPRITE + '#i-' + name);
    s.appendChild(u);
    return s;
  }
  var inr = window.Intl ? new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }) : { format: String };
  // category names in Hindi on Hindi pages; a name that is not here shows as it is (same list in netlify/edge-functions/lib/render.js)
  var CAT_HI = { 'deity': 'भगवान', 'scripture & literature': 'ग्रंथ और साहित्य', 'scripture': 'ग्रंथ', 'literature': 'साहित्य', 'festival & observance': 'त्योहार और व्रत', 'festival': 'त्योहार', 'tradition / sampradaya': 'परंपरा / संप्रदाय', 'tradition': 'परंपरा' };
  function catName(t) { var k = t.trim().toLowerCase(); return hi && CAT_HI.hasOwnProperty(k) ? CAT_HI[k] : t; }
  function rupees(n) { return '₹' + inr.format(n); }
  function duration(m) {
    m = Math.round(m); var h = Math.floor(m / 60), r = m % 60;
    if (!h) return r + L(' min', ' मिनट');
    return h + L(' h', h === 1 ? ' घंटा' : ' घंटे') + (r ? ' ' + r + L(' min', ' मिनट') : '');
  }
  function clock(s) { s = Math.round(s); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function plural(n, one, many, h) { return inr.format(n) + ' ' + (hi ? h : (n === 1 ? one : many)); }
  function setMeta(sel, attr, val) { var m = $(sel); if (m) m.setAttribute(attr, val); }

  // same rule as slugify() in js/courses.js and netlify/edge-functions/lib/render.js
  function slugify(t) { return t.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, ''); }
  function pathOf(c) { var s = slugify(c.title); return '/courses/' + (s ? s + '-' : '') + c.id; }

  function toCourse(j) {
    var p = j.price || {}, s = j.stats || {}, cr = j.creator || {};
    var free = p.isFree === true || p.pricePaise === 0;
    var price = typeof p.pricePaise === 'number' ? p.pricePaise / 100 : null;
    var mrp = num(p.originalPricePaise) / 100;
    return {
      id: str(j.id), title: str(j.title), desc: str(j.shortDescription), image: safeUrl(j.thumbnailUrl),
      category: str((j.category || {}).name),
      audio: String(j.courseType).toUpperCase() === 'AUDIOBOOK',
      learn: arr(j.whatYouWillLearn).map(str).filter(Boolean),
      needs: arr(j.requirements).map(str).filter(Boolean),
      minutes: Math.round(num((j.duration || {}).totalMinutes)),
      chapters: num(s.chapters), lessons: num(s.lessons), pdfs: num(s.pdfs), previews: num(s.freePreviews),
      free: free, price: free ? 0 : price, mrp: !free && price !== null && mrp > price ? mrp : 0,
      acharya: str(cr.name), photo: safeUrl(cr.photoUrl), acharyaCourses: num(cr.coursesCount),
      curriculum: arr(j.curriculum).map(function (c) {
        return {
          title: str(c.title),
          lessons: arr(c.lessons).map(function (l) {
            return { title: str(l.title), seconds: num(l.durationSeconds), free: l.isFreePreview === true, audio: l.mediaType === 'AUDIO' };
          }).filter(function (l) { return l.title; })
        };
      }).filter(function (c) { return c.lessons.length; })
    };
  }

  /* ---------- structured data: same as courseLd() in netlify/edge-functions/lib/render.js ---------- */
  /* the organisation, the same on every page: orgNode() in netlify/edge-functions/lib/render.js */
  function orgNode() {
    var o = {
      '@type': 'Organization', '@id': SITE + '/#org', name: 'Stra Live', alternateName: 'Stra', url: SITE + '/',
      logo: { '@type': 'ImageObject', url: SITE + '/assets/img/logo-512.png', width: 512, height: 512 },
      image: SITE + '/assets/img/og-stra.jpg',
      description: L('Stra Live is a learning platform for Sanatan Dharma. Verified Acharyas teach video courses and audiobooks on the Ramayana, Mahabharata, Gita and Puranas, in Hindi and English, with free previews.', 'Stra Live सनातन धर्म सीखने का प्लेटफ़ॉर्म है। वेरिफ़ाइड आचार्य रामायण, महाभारत, गीता और पुराणों पर वीडियो कोर्स और ऑडियोबुक हिंदी और इंग्लिश में सिखाते हैं, मुफ़्त प्रीव्यू के साथ।'),
      parentOrganization: { '@type': 'Organization', name: 'Matraa Online Consultants Private Limited' }
    };
    return o;
  }
  function courseLd(c) {
    var home = SITE + LANG, url = home + pathOf(c);
    var run = { '@type': 'CourseInstance', courseMode: 'Online' };
    if (c.minutes) run.courseWorkload = 'PT' + (c.minutes >= 60 ? Math.floor(c.minutes / 60) + 'H' : '') + (c.minutes % 60 ? c.minutes % 60 + 'M' : '');
    if (c.acharya) run.instructor = { '@type': 'Person', name: c.acharya };
    var ld = {
      '@type': 'Course', '@id': url + '#course', url: url, name: c.title, description: c.desc || c.title,
      provider: { '@id': SITE + '/#org' },
      hasCourseInstance: run
    };
    if (c.image) ld.image = c.image.charAt(0) === '/' ? SITE + c.image : c.image;
    if (c.category) ld.about = c.category;
    if (c.learn.length) ld.teaches = c.learn;
    if (c.price !== null) {
      ld.isAccessibleForFree = c.free;
      ld.offers = { '@type': 'Offer', category: c.free ? 'Free' : 'Paid', price: c.price, priceCurrency: 'INR', url: url };
    }
    return {
      '@context': 'https://schema.org',
      '@graph': [ld, orgNode(), {
        '@type': 'BreadcrumbList', '@id': url + '#breadcrumb', itemListElement: [
          { '@type': 'ListItem', position: 1, name: L('Home', 'होम'), item: home + '/' },
          { '@type': 'ListItem', position: 2, name: L('Courses', 'कोर्स'), item: home + '/courses/' },
          { '@type': 'ListItem', position: 3, name: c.title, item: url }
        ]
      }]
    };
  }
  function setHead(c) {
    var path = pathOf(c), url = SITE + LANG + path;
    var desc = window.STRA_HEAD.desc(c.desc);
    document.title = window.STRA_HEAD.title(c.title);
    if (c.desc) {
      setMeta('meta[name="description"]', 'content', desc);
      setMeta('meta[property="og:description"]', 'content', desc);
    }
    setMeta('meta[property="og:title"]', 'content', c.title);
    setMeta('meta[name="twitter:title"]', 'content', c.title);
    if (c.desc) setMeta('meta[name="twitter:description"]', 'content', desc);
    if (c.image) setMeta('meta[name="twitter:image"]', 'content', c.image.charAt(0) === '/' ? SITE + c.image : c.image);
    setMeta('meta[property="og:url"]', 'content', url);
    if (c.image) {
      setMeta('meta[property="og:image"]', 'content', c.image.charAt(0) === '/' ? SITE + c.image : c.image);
      setMeta('meta[property="og:image:alt"]', 'content', c.title);
    }
    setMeta('link[rel="canonical"]', 'href', url);
    setMeta('link[hreflang="en"]', 'href', SITE + path);
    setMeta('link[hreflang="hi"]', 'href', SITE + '/hi' + path);
    setMeta('link[hreflang="x-default"]', 'href', SITE + path);
    setMeta('.lang-btn', 'href', BASE + (hi ? '' : '/hi') + path);
    var tag = document.getElementById('ld-page');
    if (tag) tag.textContent = JSON.stringify(courseLd(c));
    // the title in the address follows the course's current title
    var here = BASE + LANG + path;
    if (location.pathname !== here) history.replaceState(null, '', here + location.search + location.hash);
  }

  /* ---------- the page ---------- */
  function section(title, id) {
    var s = el('section', 'cd-part'), h = el('h2', null, title);
    h.id = id;
    s.setAttribute('aria-labelledby', id);
    s.appendChild(h);
    return s;
  }
  function listOf(items, cls, ic) {
    var ul = el('ul', cls);
    items.forEach(function (t) {
      var li = el('li');
      if (ic) li.appendChild(icon(ic));
      li.appendChild(el('span', null, t));
      ul.appendChild(li);
    });
    return ul;
  }
  function note(c) {
    if (c.free) return L('This course is free. Start it in the Stra app.', 'यह कोर्स मुफ़्त है। Stra ऐप में शुरू करें।');
    if (c.previews) return L('Watch ' + plural(c.previews, 'free lesson', 'free lessons') + ' in the Stra app before you buy.', 'खरीदने से पहले Stra ऐप में ' + c.previews + ' मुफ़्त पाठ देखें।');
    return L('Buy and learn in the Stra app.', 'Stra ऐप में खरीदें और सीखें।');
  }
  function buyCard(c) {
    var card = el('aside', 'cd-card');
    card.setAttribute('aria-label', L('Get this course', 'यह कोर्स लें'));
    var media = el('div', 'course-media');
    if (c.image) {
      var img = el('img');
      img.alt = c.title || ''; img.width = 640; img.height = 360; img.decoding = 'async';
      img.onerror = function () { img.remove(); media.classList.add('no-img'); };
      img.src = c.image;
      media.appendChild(img);
    } else media.classList.add('no-img');
    var type = el('span', 'course-type');
    type.appendChild(icon(c.audio ? 'headphones' : 'play'));
    type.appendChild(document.createTextNode(c.audio ? L('Audiobook', 'ऑडियोबुक') : L('Video course', 'वीडियो कोर्स')));
    media.appendChild(type);
    card.appendChild(media);

    var body = el('div', 'cd-card-body');
    var price = el('p', 'course-price');
    if (c.free) price.appendChild(el('b', 'is-free', L('Free', 'मुफ़्त')));
    else if (c.price !== null) {
      price.appendChild(el('b', null, rupees(c.price)));
      if (c.mrp) {
        var was = el('s', null, rupees(c.mrp));
        was.setAttribute('aria-label', L('was ', 'पहले ') + rupees(c.mrp));
        price.appendChild(was);
        var off = Math.round((1 - c.price / c.mrp) * 100);
        if (off > 0) price.appendChild(el('small', null, off + L('% off', '% छूट')));
      }
    }
    if (price.childNodes.length) body.appendChild(price);
    var cta = el('a', 'btn btn-primary cd-cta', L('Download the app', 'ऐप डाउनलोड करें'));
    cta.href = '#download';
    cta.appendChild(icon('arrow'));
    body.appendChild(cta);
    body.appendChild(el('p', 'cd-note', note(c)));

    var facts = el('ul', 'cd-facts');
    function fact(ic, text) { var li = el('li'); li.appendChild(icon(ic)); li.appendChild(el('span', null, text)); facts.appendChild(li); }
    if (c.lessons) fact(c.audio ? 'headphones' : 'video', plural(c.lessons, 'lesson', 'lessons', 'पाठ') + (c.chapters ? L(' in ', ', ') + plural(c.chapters, 'chapter', 'chapters', 'अध्याय') : ''));
    if (c.minutes) fact('play', duration(c.minutes) + L(' in total', ' कुल समय'));
    if (c.pdfs) fact('book', plural(c.pdfs, 'PDF', 'PDFs', 'PDF'));
    fact('phone', L('Learn on Android and iOS', 'Android और iOS पर सीखें'));
    body.appendChild(facts);
    card.appendChild(body);
    return card;
  }
  function curriculum(c) {
    var s = section(L('Course content', 'कोर्स में क्या है'), 'cd-content-title');
    c.curriculum.forEach(function (ch, i) {
      var d = el('details', 'cd-chapter'), sum = el('summary'), ol = el('ol');
      d.open = i === 0;
      sum.appendChild(el('span', 'cd-ch-title', ch.title || L('Chapter ', 'अध्याय ') + (i + 1)));
      sum.appendChild(el('span', 'cd-ch-count', plural(ch.lessons.length, 'lesson', 'lessons', 'पाठ')));
      d.appendChild(sum);
      ch.lessons.forEach(function (l) {
        var li = el('li');
        li.appendChild(icon(l.audio ? 'headphones' : 'play'));
        li.appendChild(el('span', 'cd-l-title', l.title));
        if (l.free && !c.free) li.appendChild(el('span', 'cd-free', L('Free', 'मुफ़्त')));
        if (l.seconds) li.appendChild(el('span', 'cd-time', clock(l.seconds)));
        ol.appendChild(li);
      });
      d.appendChild(ol);
      s.appendChild(d);
    });
    return s;
  }
  function acharya(c) {
    var s = section(L('Your Acharya', 'आपके आचार्य'), 'cd-acharya-title');
    var who = el('div', 'cd-who'), t = el('div');
    function letter() { return el('span', 'blog-avatar', c.acharya.charAt(0).toUpperCase()); }
    if (c.photo) {
      var ph = el('img');
      ph.alt = c.acharya || ''; ph.width = 56; ph.height = 56; ph.loading = 'lazy';
      ph.onerror = function () { ph.replaceWith(letter()); };
      ph.src = c.photo;
      who.appendChild(ph);
    } else who.appendChild(letter());
    t.appendChild(el('b', null, c.acharya));
    if (c.acharyaCourses) t.appendChild(el('span', null, L('', 'Stra पर ') + plural(c.acharyaCourses, 'course', 'courses', 'कोर्स') + L(' on Stra', '')));
    who.appendChild(t);
    s.appendChild(who);
    return s;
  }
  function show(c) {
    setHead(c);
    $('#page-title').textContent = c.title;
    $('[data-course-crumb]').textContent = c.title;
    var lead = $('.cd-lead'), meta = $('.cd-meta');
    lead.textContent = c.desc;
    lead.hidden = !c.desc;
    meta.textContent = '';
    if (c.category) meta.appendChild(el('span', 'course-cat', catName(c.category)));
    if (c.acharya) meta.appendChild(el('span', null, L('By ', 'आचार्य: ') + c.acharya));

    var main = el('div', 'cd-main'), s;
    if (c.learn.length) {
      s = section(L('What you will learn', 'आप क्या सीखेंगे'), 'cd-learn-title');
      s.appendChild(listOf(c.learn, 'cd-learn', 'check'));
      main.appendChild(s);
    }
    if (c.curriculum.length) main.appendChild(curriculum(c));
    if (c.needs.length) {
      s = section(L('Before you start', 'शुरू करने से पहले'), 'cd-needs-title');
      s.appendChild(listOf(c.needs, 'cd-needs'));
      main.appendChild(s);
    }
    if (c.acharya) main.appendChild(acharya(c));
    box.textContent = '';
    box.appendChild(buyCard(c));
    box.appendChild(main);
    box.removeAttribute('aria-busy');
  }
  function problem(title, text) {
    document.title = title + ' | Stra';
    $('#page-title').textContent = title;
    $('[data-course-crumb]').textContent = title;
    box.textContent = '';
    box.classList.add('is-empty');
    box.removeAttribute('aria-busy');
    box.appendChild(el('p', 'course-empty', text));
  }
  function notFound() {
    setMeta('meta[name="robots"]', 'content', 'noindex, follow');
    problem(L('Course not found', 'कोर्स नहीं मिला'), L('This course may have been removed, or the link is not complete.', 'हो सकता है यह कोर्स हटा दिया गया हो, या लिंक अधूरा हो।'));
  }

  // already written by the server: only tidy the address and hide a picture that does not load
  if (box.hasAttribute('data-ssr')) {
    var canon = $('link[rel="canonical"]');
    var right = canon ? BASE + canon.getAttribute('href').replace(/^https?:\/\/[^/]+/, '') : '';
    if (right && location.pathname !== right) history.replaceState(null, '', right + location.search + location.hash);
    var pic = box.querySelector('.course-media img');
    if (pic) {
      var gone = function () { pic.parentNode.classList.add('no-img'); pic.remove(); };
      if (pic.complete && !pic.naturalWidth) gone(); else pic.onerror = gone;
    }
    return;
  }

  var m = location.pathname.match(/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/?$/i);
  if (!m) return notFound();
  var ctl = window.AbortController ? new AbortController() : null;
  var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 10000);
  fetch(API + '/courses/' + m[1].toLowerCase(), { headers: { Accept: 'application/json' }, signal: ctl ? ctl.signal : undefined })
    .then(function (r) {
      if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
      return r.json();
    })
    .then(function (j) {
      clearTimeout(timer);
      var c = toCourse(j);
      if (c.title && c.id) show(c); else notFound();
    })
    .catch(function (e) {
      clearTimeout(timer);
      if (e.status === 404 || e.status === 400) return notFound();
      problem(L('Course could not load', 'कोर्स लोड नहीं हुआ'), L('Please try again in a moment. You can also open this course in the Stra app.', 'थोड़ी देर बाद फिर कोशिश करें। यह कोर्स Stra ऐप में भी देख सकते हैं।'));
    });
})();
