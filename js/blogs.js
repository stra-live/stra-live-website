/* =========================================================
   Blogs from the Stra API (address in js/api.js)

   Blogs are written and approved in the Stra admin portal. The API sends
   approved blogs only, newest first. Lists show only the blogs in the
   page's language: English on English pages, Hindi on /hi/ pages.
   Three places use this file:

   - <section data-blogs data-limit="4">  home page: the newest blogs
   - <section data-blog-list>             /blogs/: every blog, newest first,
                                          with topic filters
   - <section data-blog-list data-blog-topic>
                                          /blogs/category/<topic>/: the blogs of
                                          one topic (same rules as lib/render.js)
   - <article data-blog-post>             /blogs/<slug>: one blog
                                          /blogs/post/?preview=<token>: an
                                          unpublished blog, for admins to check

   /blogs/<slug> is served by /blogs/post/index.html (a rewrite in _redirects).
   Old links, /blogs/post/<slug> and /blogs/post/?p=<slug> (the admin portal
   builds these for "View on website"), still work: they move to the clean link.
   ========================================================= */
(function () {
  'use strict';
  var root = document.documentElement;
  var hi = root.lang === 'hi';
  function L(en, h) { return hi ? h : en; }
  var me = document.currentScript && document.currentScript.getAttribute('src') || '';
  var BASE = me.indexOf('/js/blogs.js') > 0 ? me.slice(0, me.indexOf('/js/blogs.js')) : '';
  var LANG = hi ? '/hi' : '';
  var SITE = 'https://stralive.com';
  var API = String(window.STRA_API || '').replace(/\/+$/, '');
  // English pages list English blogs, Hindi pages list Hindi blogs (the API's language filter)
  var BLOG_LANG = hi ? 'hi' : 'en';

  var home = document.querySelector('[data-blogs]');
  var list = document.querySelector('[data-blog-list]');
  var post = document.querySelector('[data-blog-post]');
  if (!home && !list && !post) return;

  // The API sends one of these six topics, in English. The Hindi pages show them in Hindi.
  var TOPIC_HI = { 'Scripture': 'शास्त्र', 'Deity': 'भगवान', 'Festival': 'त्योहार', 'Tradition': 'परंपरा', 'Daily practice': 'रोज़ की आदत', 'Other': 'अन्य' };
  function topic(c) { return hi && TOPIC_HI[c] ? TOPIC_HI[c] : c; }
  // a topic's address: /blogs/category/<name in lower case>/ (catSlug() in lib/render.js)
  var NOT_WORD;
  try { NOT_WORD = new RegExp('[^\\p{L}\\p{M}\\p{N}]+', 'gu'); } catch (e) { NOT_WORD = /[^a-z0-9\u0900-\u097f]+/g; }
  function catSlug(name) { return String(name || '').trim().toLowerCase().replace(NOT_WORD, '-').replace(/^-+|-+$/g, ''); }
  function catHref(name) { return BASE + LANG + '/blogs/category/' + encodeURIComponent(catSlug(name)) + '/'; }
  // the same words as topicWords() in lib/render.js
  function topicWords(name) {
    var t = topic(name);
    return hi ? {
      name: t, title: t + ' पर ब्लॉग, सनातन धर्म', h1: t + ' ब्लॉग', lead: t + ' विषय के सभी ब्लॉग, सबसे नए पहले।'
    } : {
      name: t, title: t + ' blogs on Sanatan Dharma', h1: t + ' blogs', lead: 'Every Stra blog filed under ' + t + ', newest first.'
    };
  }
  // the links to the topic pages under the blog cards; current: the topic shown now ('' on /blogs/)
  function fillTopics(nav, all, current) {
    if (!nav) return;
    var seen = {}, names = [];
    all.forEach(function (b) { var k = catSlug(b.category); if (k && !seen[k]) { seen[k] = 1; names.push(b.category); } });
    names.sort();
    var links = names.filter(function (n) { return catSlug(n) !== current; });
    if (!links.length && !current) return;
    nav.textContent = '';
    nav.appendChild(el('span', 'blog-topics-label', current ? L('More topics', 'और विषय') : L('Browse by topic', 'विषय के अनुसार देखें')));
    if (current) { var all_ = el('a', null, L('All blogs', 'सारे ब्लॉग')); all_.href = BASE + LANG + '/blogs/'; nav.appendChild(all_); }
    links.forEach(function (n) { var a = el('a', null, topic(n)); a.href = catHref(n); nav.appendChild(a); });
    nav.hidden = false;
  }

  /* ---------- Reading the API ---------- */
  function str(v) { return typeof v === 'string' ? v.trim() : ''; }
  function safeUrl(u) {
    u = str(u);
    return /^(https:\/\/|\/(?!\/))/i.test(u) ? u : '';
  }
  function toBlog(b) {
    var seo = b.seo && typeof b.seo === 'object' ? b.seo : {};
    return {
      slug: str(b.slug),
      title: str(b.title),
      excerpt: str(b.excerpt),
      content: typeof b.content === 'string' ? b.content : '',
      category: str(b.category),
      language: b.language === 'hi' ? 'hi' : 'en',
      author: str(b.author),
      authorRole: str(b.authorRole),
      authorPhoto: safeUrl(b.authorPhoto),
      date: str(b.publishedAt),
      updated: str(b.updatedAt),
      cover: safeUrl(b.cover),
      readMinutes: parseInt(b.readMinutes, 10) || 0,
      seoTitle: str(seo.title),
      seoDesc: str(seo.description),
      seoImage: safeUrl(seo.image),
      previewState: str(b.previewState)
    };
  }
  function blogsOf(json) {
    return (json && Array.isArray(json.data) ? json.data : [])
      .filter(function (b) { return b && typeof b === 'object'; })
      .map(toBlog).filter(function (b) { return b.title && b.slug; });
  }
  function getJSON(url, noCache) {
    return new Promise(function (resolve, reject) {
      var done = false;
      var t = setTimeout(function () { if (!done) { done = true; reject(new Error('timeout')); } }, 10000);
      fetch(url, { headers: { Accept: 'application/json' }, cache: noCache ? 'no-store' : 'default' })
        .then(function (r) {
          if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
          return r.json();
        })
        .then(function (j) { if (!done) { done = true; clearTimeout(t); resolve(j); } })
        .catch(function (e) { if (!done) { done = true; clearTimeout(t); reject(e); } });
    });
  }
  // every approved blog, newest first: pages of 100 (the most the API allows)
  function loadAll(lang) {
    function page(n, got) {
      return getJSON(API + '/blogs?language=' + (lang || BLOG_LANG) + '&size=100&page=' + n).then(function (j) {
        got = got.concat(blogsOf(j));
        return j && j.page && j.page.hasNext && n < 19 ? page(n + 1, got) : got;
      });
    }
    return page(0, []);
  }

  /* ---------- Formatting (dates in IST) ---------- */
  var dateFmt = window.Intl ? new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }) : null;
  var dateFmtLong = window.Intl ? new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }) : null;
  function fmtDate(d, long) {
    var t = Date.parse(d);
    if (!t) return '';
    var f = long ? dateFmtLong : dateFmt;
    return f ? f.format(new Date(t)) : String(d).slice(0, 10);
  }
  function fmtTime(d) {
    var t = Date.parse(d);
    if (!t || !window.Intl) return '';
    return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).format(new Date(t)).toUpperCase() + ' IST';
  }
  function textOf(html) { return String(html || '').replace(/<[^>]*>/g, ' '); }
  function readTime(b) {
    var m = b.readMinutes || Math.max(1, Math.round(textOf(b.content).split(/\s+/).filter(Boolean).length / 200));
    return m + L(' min read', ' मिनट में पढ़ें');
  }
  // a blog has one address, in its own language (lang: the blog's language; none: this page's)
  function postPath(slug, lang) { return (lang ? (lang === 'hi' ? '/hi' : '') : LANG) + '/blogs/' + encodeURIComponent(slug); }
  // the one public address of a blog: in the blog's own language, whichever page shows it
  function canonicalUrl(b) { return SITE + (b.language === 'hi' ? '/hi' : '') + '/blogs/' + encodeURIComponent(b.slug); }
  function postUrl(b) { return BASE + postPath(b.slug); }

  /* ---------- Small DOM helpers ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  // the same versioned file the page uses, so a new icon is never missing from an old cache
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
  function cover(b, cls, eager) {
    var m = el('div', cls);
    if (b.cover) {
      var img = el('img');
      // eager: the picture on top of a blog: loads first; every blog picture is described by the blog's title
      img.src = b.cover; img.alt = b.title || ''; img.decoding = 'async';
      if (eager) img.setAttribute('fetchpriority', 'high'); else img.loading = 'lazy';
      img.width = eager ? 1280 : 640; img.height = eager ? 720 : 360;
      img.onerror = function () { img.remove(); m.classList.add('no-img'); };
      m.appendChild(img);
    } else m.classList.add('no-img');
    return m;
  }
  function metaLine(b, long) {
    var p = el('p', 'blog-meta');
    if (b.author) p.appendChild(el('span', 'blog-author', b.author));
    var d = fmtDate(b.date, long);
    if (d) { var t = el('time', null, long && fmtTime(b.date) ? d + ', ' + fmtTime(b.date) : d); t.dateTime = b.date; p.appendChild(t); }
    p.appendChild(el('span', null, readTime(b)));
    return p;
  }
  // the blog's own text (title, summary) is in the blog's language
  function inLang(node, b) { if (b.language !== root.lang) node.lang = b.language; return node; }
  function card(b, big) {
    var li = el('li', 'blog' + (big ? ' blog-big' : ''));
    if (b.category) li.setAttribute('data-cat', b.category);
    var a = el('a', 'blog-link');
    a.href = postUrl(b);
    a.appendChild(cover(b, 'blog-media'));
    var body = el('div', 'blog-body');
    if (b.category) body.appendChild(el('span', 'blog-cat', topic(b.category)));
    body.appendChild(inLang(el(big ? 'h2' : 'h3', 'blog-title', b.title), b));
    if (b.excerpt) body.appendChild(inLang(el('p', 'blog-excerpt', b.excerpt), b));
    body.appendChild(metaLine(b));
    var go = el('span', 'blog-go', L('Read blog', 'ब्लॉग पढ़ें'));
    go.appendChild(icon('arrow'));
    body.appendChild(go);
    a.appendChild(body);
    li.appendChild(a);
    return li;
  }
  function msgBox(grid, msg) {
    // the server has already written the blogs into the page: keep them when loading fails
    if (msg === LOAD_FAIL && grid.hasAttribute('data-ssr')) return;
    grid.textContent = '';
    grid.classList.add('is-empty');
    grid.removeAttribute('aria-busy');
    var li = el('li', 'course-empty');
    li.appendChild(el('p', null, msg));
    grid.appendChild(li);
  }
  var NO_BLOGS = L('No blogs yet. New blogs will appear here soon.', 'अभी कोई ब्लॉग नहीं है। नए ब्लॉग जल्द ही यहाँ दिखेंगे।');
  var LOAD_FAIL = L('Blogs could not load right now. Please try again later.', 'ब्लॉग अभी लोड नहीं हो पाए। थोड़ी देर बाद फिर से देखें।');

  /* ---------- Home page: the newest blogs ---------- */
  if (home) {
    var hGrid = home.querySelector('.blog-grid');
    var LIMIT = Math.min(100, parseInt(home.getAttribute('data-limit'), 10) || 4);
    // no Hindi blogs yet: the Hindi page shows the English ones
    (API ? getJSON(API + '/blogs?language=' + BLOG_LANG + '&size=' + LIMIT).then(blogsOf).then(function (a) {
      return a.length || !hi ? a : getJSON(API + '/blogs?language=en&size=' + LIMIT).then(blogsOf);
    }) : Promise.reject()).then(function (all) {
      // no blogs yet: keep the section, with a short note in place of the cards
      if (!all.length) { msgBox(hGrid, NO_BLOGS); return; }
      hGrid.textContent = '';
      hGrid.removeAttribute('aria-busy');
      all.slice(0, LIMIT).forEach(function (b) { hGrid.appendChild(card(b)); });
    }).catch(function () { msgBox(hGrid, LOAD_FAIL); });
  }

  /* ---------- /blogs/: every blog, newest first, with topic filters ---------- */
  if (list) {
    var lGrid = list.querySelector('.blog-grid');
    var bar = list.querySelector('.blog-filters');
    var topicsNav = list.querySelector('[data-blog-topics]');
    // /blogs/category/<topic>/: only the blogs of this topic
    var onTopic = list.hasAttribute('data-blog-topic'), topicSlug = '';
    if (onTopic) {
      var tm = location.pathname.match(/\/blogs\/category\/([^/]+)\/?$/);
      try { topicSlug = tm ? decodeURIComponent(tm[1]).trim().toLowerCase() : ''; } catch (e) { topicSlug = ''; }
    }
    var fellBack = false;
    (API ? loadAll().then(function (a) {
      if (a.length || !hi || onTopic) return a;
      fellBack = true;
      return loadAll('en');
    }) : Promise.reject()).then(function (everything) {
      var all = onTopic ? everything.filter(function (b) { return catSlug(b.category) === topicSlug; }) : everything;
      lGrid.textContent = '';
      lGrid.removeAttribute('aria-busy');
      if (fellBack && everything.length && !list.querySelector('[data-lang-note]')) {
        var note = el('p', 'course-note', 'अभी हिंदी में ब्लॉग नहीं हैं। ये ब्लॉग अंग्रेज़ी में हैं।');
        note.setAttribute('data-lang-note', '');
        lGrid.parentNode.insertBefore(note, lGrid);
      }
      if (onTopic) {
        var w = all.length ? topicWords(all[0].category) : null;
        var h1 = document.getElementById('page-title'), crumb = document.querySelector('[data-topic-crumb]'), lead = document.querySelector('[data-topic-lead]');
        var shown = w ? w.h1 : L('Topic not found', 'विषय नहीं मिला');
        if (h1) h1.textContent = shown;
        if (crumb) crumb.textContent = w ? w.name : shown;
        if (lead) lead.textContent = w ? w.lead : L('There are no blogs on this topic yet, or the link is not complete.', 'इस विषय में अभी कोई ब्लॉग नहीं है, या लिंक अधूरा है।');
        document.title = (w ? w.title : shown) + ' | Stra';
      }
      // the topic pages of a language only list that language's blogs, so there are none to link to when English blogs stand in
      if (!fellBack) fillTopics(topicsNav, everything, onTopic ? topicSlug : '');
      if (!all.length) {
        msgBox(lGrid, NO_BLOGS);
        return;
      }
      all.forEach(function (b, i) { lGrid.appendChild(card(b, i === 0)); });
      if (!onTopic) writeLd(function (graph) { graph[0].blogPost = all.map(function (b) { return postLd(b, false); }); });
      // topic filters, only when there is more than one topic
      var cats = [];
      all.forEach(function (b) { if (b.category && cats.indexOf(b.category) < 0) cats.push(b.category); });
      if (!bar || cats.length < 2) return;
      function btn(label, cat) {
        var x = el('button', 'course-filter', label);
        x.type = 'button';
        x.setAttribute('aria-pressed', String(cat === ''));
        x.addEventListener('click', function () {
          [].forEach.call(bar.children, function (o) { o.setAttribute('aria-pressed', String(o === x)); });
          [].forEach.call(lGrid.children, function (li, i) {
            li.hidden = !!cat && li.getAttribute('data-cat') !== cat;
            li.classList.toggle('blog-big', !cat && i === 0);
          });
        });
        bar.appendChild(x);
      }
      btn(L('All', 'सभी'), '');
      cats.forEach(function (c) { btn(topic(c), c); });
      bar.hidden = false;
    }).catch(function () { msgBox(lGrid, LOAD_FAIL); });
  }

  /* ---------- /blogs/<slug>: one blog, or the preview of an unpublished one ---------- */
  if (post) {
    var params;
    try { params = new URLSearchParams(location.search); } catch (e) { params = { get: function () { return ''; } }; }
    var token = (params.get('preview') || '').trim();
    // the slug is in the path (/blogs/<slug>); old links are /blogs/post/<slug> or ?p=<slug>
    var pathSlug = location.pathname.match(/\/blogs\/(?:post\/)?([^/]+)\/?$/);
    var slug = '';
    if (pathSlug && pathSlug[1] !== 'index.html' && pathSlug[1] !== 'post') {
      try { slug = decodeURIComponent(pathSlug[1]).trim(); } catch (e) { slug = pathSlug[1]; }
    }
    if (!token) {
      if (!slug) slug = (params.get('p') || '').trim();
      // an old link: show the clean one in the address bar
      if (slug && /\/blogs\/post(\/|$)/.test(location.pathname) && history.replaceState) {
        try { history.replaceState(null, '', BASE + postPath(slug) + location.hash); } catch (e) {}
      }
    }
    var titleEl = document.getElementById('page-title');
    var crumb = document.querySelector('[data-blog-crumb]');
    var leadEl = document.querySelector('.blog-post-lead');
    var metaEl = document.querySelector('.blog-post-meta');
    var coverEl = post.querySelector('.blog-post-cover');
    var bodyEl = post.querySelector('.blog-post-body');
    var authorEl = post.querySelector('.blog-post-author');
    var more = document.querySelector('[data-blog-more]');

    if (token) {
      // a preview is never indexed and never cached
      setMeta('meta[name="robots"]', 'content', 'noindex, nofollow');
      var canon = document.querySelector('link[rel="canonical"]');
      if (canon) canon.remove();
      if (!API) notFound(LOAD_FAIL);
      else getJSON(API + '/blogs/preview/' + encodeURIComponent(token), true).then(function (j) {
        var b = j && typeof j === 'object' ? toBlog(j) : null;
        if (!b || !b.title) return notFound();
        showPost(b, true);
      }).catch(function (e) {
        notFound(e && e.status === 404
          ? L('This preview link has expired. Ask the admin team for a new one.', 'इस प्रीव्यू लिंक का समय खत्म हो गया है। एडमिन टीम से नया लिंक माँगें।')
          : LOAD_FAIL, true);
      });
    } else if (slug && post.hasAttribute('data-ssr')) {
      // the server has already written this blog into the page (netlify/edge-functions/blog-meta.js):
      // only the parts that need JavaScript are added here
      var served = { slug: slug, title: titleEl.textContent, language: post.lang || root.lang };
      [].forEach.call(document.querySelectorAll('.blog-share'), function (old) {
        var bar = shareBar(served);
        if (old.classList.contains('is-end')) bar.classList.add('is-end');
        old.replaceWith(bar);
      });
      [].forEach.call(document.querySelectorAll('.blog-media img'), function (img) {
        function gone() { img.parentNode.classList.add('no-img'); img.remove(); }
        if (img.complete && !img.naturalWidth && img.loading !== 'lazy') gone(); else img.onerror = gone;
      });
    } else if (!slug || !API) {
      notFound(slug ? LOAD_FAIL : null);
    } else {
      getJSON(API + '/blogs/' + encodeURIComponent(slug)).then(function (j) {
        var b = j && typeof j === 'object' ? toBlog(j) : null;
        if (!b || !b.title) return notFound();
        showPost(b, false);
        // three other blogs under the post
        getJSON(API + '/blogs?language=' + BLOG_LANG + '&size=4').then(blogsOf).then(function (a) {
          return a.length || !hi ? a : getJSON(API + '/blogs?language=en&size=4').then(blogsOf);
        }).then(function (all) {
          showMore(all.filter(function (x) { return x.slug !== b.slug; }).slice(0, 3));
        }).catch(function () { showMore([]); });
      }).catch(function (e) {
        notFound(e && e.status === 404 ? null : L('This blog could not load right now. Please try again later.', 'यह ब्लॉग अभी लोड नहीं हो पाया। थोड़ी देर बाद फिर से देखें।'));
      });
    }
  }

  function setMeta(sel, attr, val) { var m = document.querySelector(sel); if (m) m.setAttribute(attr, val); }
  function addMeta(prop, val) {
    var m = document.querySelector('meta[property="' + prop + '"]');
    if (!m) { m = document.createElement('meta'); m.setAttribute('property', prop); document.head.appendChild(m); }
    m.setAttribute('content', val);
  }
  function abs(u) { return /^https?:/.test(u) ? u : SITE + u.replace(BASE, ''); }

  /* ---------- Structured data (schema.org) ----------
     Written into the page's own block, <script id="ld-page">. On Netlify the edge
     function writes the same data before the page is sent (postLd() in
     netlify/edge-functions/lib/render.js): change both together. */
  /* the organisation, the same on every page: orgNode() in netlify/edge-functions/lib/render.js */
  function orgNode(hindi) {
    return {
      '@type': 'Organization', '@id': SITE + '/#org', name: 'Stra Live', alternateName: 'Stra', url: SITE + '/',
      logo: { '@type': 'ImageObject', url: SITE + '/assets/img/logo-512.png', width: 512, height: 512 },
      image: SITE + '/assets/img/og-stra.jpg',
      description: hindi ? 'Stra Live सनातन धर्म सीखने का प्लेटफ़ॉर्म है। वेरिफ़ाइड आचार्य रामायण, महाभारत, गीता और पुराणों पर वीडियो कोर्स और ऑडियोबुक हिंदी और इंग्लिश में सिखाते हैं, मुफ़्त प्रीव्यू के साथ।' : 'Stra Live is a learning platform for Sanatan Dharma. Verified Acharyas teach video courses and audiobooks on the Ramayana, Mahabharata, Gita and Puranas, in Hindi and English, with free previews.',
      parentOrganization: { '@type': 'Organization', name: 'Matraa Online Consultants Private Limited' }
    };
  }
  function postLd(b, full) {
    var url = canonicalUrl(b);
    var image = b.cover || b.seoImage;
    var ld = { '@type': 'BlogPosting', '@id': url + '#post', url: url, headline: b.title, inLanguage: b.language };
    var desc = b.excerpt || b.seoDesc;
    if (desc) ld.description = desc;
    if (image) ld.image = [abs(image)];
    if (b.date) ld.datePublished = b.date;
    // never earlier than the publish date
    if (b.updated || b.date) ld.dateModified = Date.parse(b.updated) > Date.parse(b.date) ? b.updated : (b.date || b.updated);
    if (b.author) {
      ld.author = { '@type': 'Person', name: b.author };
      if (b.authorRole) ld.author.jobTitle = b.authorRole;
    }
    ld.publisher = full ? orgNode(b.language === 'hi') : { '@id': SITE + '/#org' };
    if (b.category) ld.articleSection = b.category;
    if (b.readMinutes) ld.timeRequired = 'PT' + b.readMinutes + 'M';
    if (full) {
      ld.mainEntityOfPage = { '@type': 'WebPage', '@id': url };
      ld.isPartOf = { '@id': SITE + (b.language === 'hi' ? '/hi' : '') + '/blogs/#blog' };
      var words = textOf(b.content).split(/\s+/).filter(Boolean).length;
      if (words) ld.wordCount = words;
    }
    return ld;
  }
  function writeLd(change) {
    var tag = document.getElementById('ld-page');
    if (!tag) return;
    try {
      var ld = JSON.parse(tag.textContent);
      change(ld['@graph'], ld);
      tag.textContent = JSON.stringify(ld);
    } catch (e) {}
  }

  /* ---------- Share buttons and the list of topics in one blog ---------- */
  function shareBar(b) {
    // this site's own address, so links also work on a test copy of the site
    var link = location.origin + BASE + (b.language === 'hi' ? '/hi' : '') + '/blogs/' + encodeURIComponent(b.slug);
    var u = encodeURIComponent(link), t = encodeURIComponent(b.title);
    var bar = el('div', 'blog-share');
    bar.lang = root.lang;
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', L('Share this blog', 'यह ब्लॉग शेयर करें'));
    bar.appendChild(el('span', 'blog-share-label', L('Share', 'शेयर करें')));
    [['whatsapp', 'WhatsApp', 'https://wa.me/?text=' + t + '%20' + u],
      ['facebook', 'Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + u],
      ['x', 'X', 'https://twitter.com/intent/tweet?text=' + t + '&url=' + u],
      ['linkedin', 'LinkedIn', 'https://www.linkedin.com/sharing/share-offsite/?url=' + u]
    ].forEach(function (s) {
      var a = el('a', 'blog-share-btn');
      a.href = s[2]; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.title = s[1];
      a.setAttribute('aria-label', L('Share on ' + s[1] + ' (opens in a new tab)', s[1] + ' पर शेयर करें (नए टैब में खुलेगा)'));
      a.appendChild(icon(s[0]));
      bar.appendChild(a);
    });
    var copy = el('button', 'blog-share-btn');
    copy.type = 'button';
    copy.title = L('Copy link', 'लिंक कॉपी करें');
    copy.setAttribute('aria-label', copy.title);
    copy.appendChild(icon('link'));
    var note = el('span', 'blog-share-note');
    note.setAttribute('role', 'status');
    copy.addEventListener('click', function () {
      function say(ok) {
        note.textContent = ok ? L('Link copied', 'लिंक कॉपी हो गया') : L('Could not copy', 'कॉपी नहीं हुआ');
        copy.replaceChildren(icon(ok ? 'check' : 'link'));
        clearTimeout(copy.timer);
        copy.timer = setTimeout(function () { note.textContent = ''; copy.replaceChildren(icon('link')); }, 2500);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(function () { say(true); }, function () { say(false); });
      else say(false);
    });
    bar.appendChild(copy);
    // phones: the phone's own share sheet, with every app on it
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      var more = el('button', 'blog-share-btn');
      more.type = 'button';
      more.title = L('More ways to share', 'शेयर करने के और तरीके');
      more.setAttribute('aria-label', more.title);
      more.appendChild(icon('upload'));
      more.addEventListener('click', function () { navigator.share({ title: b.title, url: link }).catch(function () {}); });
      bar.appendChild(more);
    }
    bar.appendChild(note);
    return bar;
  }
  // "In this blog": links to the headings, when the blog has three or more
  function topicsList(body) {
    var heads = [].slice.call(body.querySelectorAll('h2')).filter(function (h) { return h.textContent.trim(); });
    if (heads.length < 3) return null;
    var box = el('details', 'blog-toc');
    box.open = true;
    box.lang = root.lang;
    box.appendChild(el('summary', null, L('In this blog', 'इस ब्लॉग में')));
    var ol = el('ol');
    heads.forEach(function (h, i) {
      h.id = 'part-' + (i + 1);
      var li = el('li'), a = el('a', null, h.textContent.trim());
      a.href = '#' + h.id;
      if (post.lang) a.lang = post.lang;
      li.appendChild(a);
      ol.appendChild(li);
    });
    box.appendChild(ol);
    return box;
  }

  function showPost(b, preview) {
    var url = canonicalUrl(b);
    var title = b.seoTitle || b.title;
    var desc = window.STRA_HEAD.desc(b.seoDesc || b.excerpt || textOf(b.content));
    var image = b.seoImage || b.cover;
    document.title = window.STRA_HEAD.title(title);
    setMeta('meta[name="description"]', 'content', desc);
    setMeta('meta[property="og:type"]', 'content', 'article');
    setMeta('meta[property="og:title"]', 'content', title);
    setMeta('meta[property="og:description"]', 'content', desc);
    setMeta('meta[property="og:url"]', 'content', url);
    setMeta('meta[name="twitter:title"]', 'content', title);
    setMeta('meta[name="twitter:description"]', 'content', desc);
    if (image) {
      setMeta('meta[name="twitter:image"]', 'content', abs(image));
      setMeta('meta[property="og:image"]', 'content', abs(image));
      setMeta('meta[property="og:image:alt"]', 'content', b.title);
    }
    setMeta('meta[property="og:locale"]', 'content', b.language === 'hi' ? 'hi_IN' : 'en_IN');
    if (b.date) addMeta('article:published_time', b.date);
    if (!preview) {
      setMeta('link[rel="canonical"]', 'href', url);
      // a blog is written in one language, so its only address is the one in that language
      [].forEach.call(document.querySelectorAll('link[rel="alternate"][hreflang]'), function (l) {
        if (l.hreflang === b.language || l.hreflang === 'x-default') l.setAttribute('href', url); else l.remove();
      });
    }
    var langBtn = document.querySelector('.lang-btn');
    if (langBtn) {
      var lh = langBtn.getAttribute('href').split('?')[0];
      // on a page in the blog's own language the other language's button goes to that language's list of blogs;
      // on a page in the other language it goes to the blog's own page
      langBtn.setAttribute('href', preview ? lh + location.search : BASE + (b.language === BLOG_LANG ? (hi ? '' : '/hi') + '/blogs/' : postPath(b.slug, b.language)));
    }

    if (preview) {
      var st = b.previewState;
      var bar = el('p', 'blog-preview-bar');
      bar.setAttribute('role', 'status');
      bar.appendChild(el('b', null, L('Preview', 'प्रीव्यू')));
      bar.appendChild(document.createTextNode(st
        ? L(' – not published yet (' + st + ')', ' – अभी पब्लिश नहीं हुआ (' + st + ')')
        : L(' – this blog is already live', ' – यह ब्लॉग लाइव है')));
      document.body.insertBefore(bar, document.body.firstChild);
      root.classList.add('has-preview-bar');
    }

    inLang(titleEl, b).textContent = b.title;
    if (crumb) crumb.textContent = b.title;
    if (b.excerpt) { inLang(leadEl, b).textContent = b.excerpt; leadEl.hidden = false; } else leadEl.hidden = true;
    // a blog in the other language than the page's: a note, and a link to the blog's own page (langNote() in lib/render.js)
    var oldNote = document.querySelector('.blog-post-wrap [data-lang-note]');
    if (oldNote) oldNote.remove();
    if (!preview && b.language !== BLOG_LANG) {
      var ln = el('p', 'course-note', hi ? 'यह ब्लॉग अंग्रेज़ी में लिखा गया है। ' : 'This blog is written in Hindi. ');
      ln.setAttribute('data-lang-note', '');
      var lk = el('a', null, hi ? 'Read it on the English page' : 'हिंदी पेज पर पढ़ें');
      lk.href = BASE + postPath(b.slug, b.language);
      lk.lang = b.language;
      ln.appendChild(lk);
      metaEl.parentNode.insertBefore(ln, metaEl);
    }
    metaEl.textContent = '';
    var ml = metaLine(b, true);
    while (ml.firstChild) metaEl.appendChild(ml.firstChild);
    if (b.category) metaEl.insertBefore(el('span', 'blog-cat', topic(b.category)), metaEl.firstChild);
    var upd = Date.parse(b.updated), pub = Date.parse(b.date);
    if (upd && pub && upd - pub > 864e5) {
      var u = el('time', null, L('Updated ', 'अपडेट: ') + fmtDate(b.updated, true));
      u.dateTime = b.updated;
      metaEl.appendChild(u);
    }
    coverEl.textContent = '';
    if (b.cover) coverEl.appendChild(cover(b, 'blog-media', true)); else coverEl.hidden = true;
    inLang(post, b);
    renderContent(b.content, bodyEl, b.title);
    // a "# Title" typed as the first line comes through as plain text: drop it when it
    // repeats the title above, otherwise show it as a heading
    var first = bodyEl.firstElementChild;
    var typed = first && first.tagName === 'P' && !first.children.length && first.textContent.trim().match(/^#{1,3}\s+(.+)$/);
    if (typed) {
      if (b.title.toLowerCase().indexOf(typed[1].trim().toLowerCase()) === 0) first.remove();
      else first.replaceWith(el('h2', null, typed[1].trim()));
    }
    var toc = topicsList(bodyEl);
    if (toc) bodyEl.parentNode.insertBefore(toc, bodyEl);
    // share buttons under the title and again at the end; a preview is not for sharing
    if (!preview) {
      metaEl.parentNode.insertBefore(shareBar(b), metaEl.nextSibling);
      var end = shareBar(b);
      end.classList.add('is-end');
      bodyEl.parentNode.insertBefore(end, bodyEl.nextSibling);
    }
    if (b.author && authorEl) {
      authorEl.textContent = '';
      if (b.authorPhoto) {
        var ph = el('img'); ph.src = b.authorPhoto; ph.alt = b.author || ''; ph.width = 56; ph.height = 56; ph.loading = 'lazy';
        ph.onerror = function () { ph.replaceWith(el('span', 'blog-avatar', b.author.charAt(0).toUpperCase())); };
        authorEl.appendChild(ph);
      } else authorEl.appendChild(el('span', 'blog-avatar', b.author.charAt(0).toUpperCase()));
      var w = el('div');
      w.lang = root.lang;
      w.appendChild(el('small', null, L('Written by', 'लेखक')));
      w.appendChild(el('b', null, b.author));
      if (b.authorRole) w.appendChild(el('span', null, b.authorRole));
      authorEl.appendChild(w);
      authorEl.hidden = false;
    }
    post.removeAttribute('aria-busy');
    if (preview) return;

    writeLd(function (graph, ld) {
      var home = SITE + (b.language === 'hi' ? '/hi' : '');
      ld['@graph'] = [postLd(b, true), orgNode(b.language === 'hi'), {
        '@type': 'BreadcrumbList', '@id': url + '#breadcrumb', itemListElement: [
          { '@type': 'ListItem', position: 1, name: b.language === 'hi' ? 'होम' : 'Home', item: home + '/' },
          { '@type': 'ListItem', position: 2, name: b.language === 'hi' ? 'ब्लॉग' : 'Blogs', item: home + '/blogs/' },
          { '@type': 'ListItem', position: 3, name: b.title, item: url }
        ]
      }];
    });
  }
  function notFound(msg, preview) {
    var head = preview ? L('Preview not available', 'प्रीव्यू उपलब्ध नहीं है') : L('Blog not found', 'ब्लॉग नहीं मिला');
    titleEl.textContent = head;
    if (crumb) crumb.textContent = head;
    document.title = head + ' | Stra';
    setMeta('meta[name="robots"]', 'content', preview ? 'noindex, nofollow' : 'noindex, follow');
    leadEl.textContent = msg || L('This blog may have been removed, or it is not published yet.', 'हो सकता है यह ब्लॉग हटा दिया गया हो, या अभी पब्लिश न हुआ हो।');
    leadEl.hidden = false;
    metaEl.hidden = true; coverEl.hidden = true;
    bodyEl.textContent = '';
    var a = el('a', 'btn btn-primary', L('See all blogs', 'सारे ब्लॉग देखें'));
    a.href = BASE + LANG + '/blogs/';
    bodyEl.appendChild(a);
    post.removeAttribute('aria-busy');
    if (more) more.hidden = true;
  }
  function showMore(items) {
    if (!more) return;
    var g = more.querySelector('.blog-grid');
    if (!items.length || !g) { more.hidden = true; return; }
    g.textContent = '';
    g.removeAttribute('aria-busy');
    items.forEach(function (b) { g.appendChild(card(b)); });
    more.hidden = false;
  }

  /* ---------- Blog content ----------
     The API sends the body as ready-made HTML. Only the tags below, and the
     editor's rt- classes (RT_CLASS), are kept, so nothing else can ever reach
     the page. cleanContent() in netlify/edge-functions/lib/render.js follows the
     same rules: change both together. */
  var ALLOWED = { P: 1, BR: 1, H2: 1, H3: 1, H4: 1, UL: 1, OL: 1, LI: 1, FIGURE: 1, IMG: 1, FIGCAPTION: 1, STRONG: 1, B: 1, EM: 1, I: 1, U: 1, S: 1, HR: 1, SPAN: 1, MARK: 1, DIV: 1, BLOCKQUOTE: 1, A: 1, TABLE: 1, TBODY: 1, TR: 1, TH: 1, TD: 1 };
  // the only class names that get through: colours, highlights, sizes, alignment, the table's scroll box
  var RT_CLASS = /^rt-(c|hl|size)-[a-z]+$|^rt-(center|right|table)$/;
  function renderContent(html, into, fallbackAlt) {
    into.textContent = '';
    var doc = new DOMParser().parseFromString(String(html || ''), 'text/html');
    function walk(node, out) {
      [].forEach.call(node.childNodes, function (n) {
        if (n.nodeType === 3) { out.appendChild(document.createTextNode(n.nodeValue)); return; }
        if (n.nodeType !== 1) return;
        var tag = n.tagName === 'H1' ? 'H2' : n.tagName;
        if (/^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED|FORM|INPUT|BUTTON|TEMPLATE|SVG|MATH|NOSCRIPT)$/.test(tag)) return;
        if (!ALLOWED[tag]) { walk(n, out); return; }
        var e = document.createElement(tag);
        if (RT_CLASS.test(n.className)) e.className = n.className;
        if (tag === 'OL' && n.start > 1) e.start = n.start;
        if (tag === 'TH' || tag === 'TD') {
          if (n.colSpan > 1) e.colSpan = n.colSpan;
          if (n.rowSpan > 1) e.rowSpan = n.rowSpan;
        }
        if (tag === 'A') {
          var href = safeUrl(n.getAttribute('href') || '');
          if (!href) { walk(n, out); return; }
          e.href = href;
          if (/^https?:/i.test(href)) { e.rel = 'noopener nofollow'; e.target = '_blank'; }
        }
        if (tag === 'IMG') {
          var src = safeUrl(n.getAttribute('src') || '');
          if (!src) return;
          e.src = src; e.alt = n.getAttribute('alt') || fallbackAlt || ''; e.loading = 'lazy'; e.decoding = 'async';
        }
        walk(n, e);
        out.appendChild(e);
      });
    }
    walk(doc.body, into);
  }
})();
