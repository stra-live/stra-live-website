/* =========================================================
   Shared code for the edge functions: server-side rendering (SSR)

   Courses and blogs live in the Stra API. These helpers turn the API's data
   into the same HTML that js/courses.js, js/course.js and js/blogs.js build in
   the browser, so the content is in the page before any JavaScript runs.
   When the markup of a card or a page changes there, change it here too.

   Every text from the API goes through esc(). A blog's body goes through
   cleanContent(), which writes only known tags and attributes.

   Not an edge function itself: Netlify only runs files at the top of
   netlify/edge-functions.
   ========================================================= */
// the same server as in js/api.js; the Hostinger build can set another one (STRA_API_SERVER)
const SERVER = globalThis.process?.env?.STRA_API_SERVER || 'https://consumer-api-596826133600.asia-south1.run.app';
export const API = SERVER + '/public/v1';
export const APP_API = SERVER + '/consumer/v1';
export const SITE = 'https://stralive.com';

/* ---------- text and links ---------- */
export function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
export function text(v) { return typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : ''; }
function num(v) { const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) ? n : null; }
function list(v) { return Array.isArray(v) ? v : []; }
export function safeUrl(u) { u = text(u); return /^(https:\/\/|\/(?!\/))/i.test(u) ? u : ''; }
export function httpsUrl(u) { u = safeUrl(u); return u.startsWith('/') ? SITE + u : u; }

// same rule as slugify() in js/courses.js and js/course.js
function slugify(t) {
  return t.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');
}
export function coursePath(c) {
  const s = slugify(text(c.title));
  return '/courses/' + (s ? s + '-' : '') + c.id;
}

/* ---------- the page's HTML ---------- */
export function setAttr(html, re, value) {
  return html.replace(re, (m, a, b) => a + esc(value) + b);
}
export function setMeta(html, name, value) {
  const attr = /^(og|article):/.test(name) ? 'property' : 'name';
  return setAttr(html, new RegExp('(<meta ' + attr + '="' + name + '" content=")[^"]*(")'), value);
}
// Search results cut a title after about 60 letters and a description after about 155.
// The same rules are in js/api.js: change both together.
export function headTitle(t) { return t.length > 55 ? t : t + ' | Stra'; }
export function headDesc(d) {
  d = text(d);
  if (d.length <= 158) return d;
  return d.slice(0, 156).replace(/\s+\S*$/, '').replace(/[\s,;:–-]+$/, '') + '…';
}
export function noindex(html) { return setMeta(html, 'robots', 'noindex, follow'); }
// "<" is written as \u003c, so text from the API can never close the script tag
// The organisation's structured data, the same on every page: orgNode() in js/blogs.js and js/course.js
const ORG_DESC = 'Stra Live is a learning platform for Sanatan Dharma. Verified Acharyas teach video courses and audiobooks on the Ramayana, Mahabharata, Gita and Puranas, in Hindi and English, with free previews.';
const ORG_DESC_HI = 'Stra Live सनातन धर्म सीखने का प्लेटफ़ॉर्म है। वेरिफ़ाइड आचार्य रामायण, महाभारत, गीता और पुराणों पर वीडियो कोर्स और ऑडियोबुक हिंदी और इंग्लिश में सिखाते हैं, मुफ़्त प्रीव्यू के साथ।';
const ORG_SAME_AS = [];
export function orgNode(hi) {
  const o = {
    '@type': 'Organization', '@id': SITE + '/#org', name: 'Stra Live', alternateName: 'Stra', url: SITE + '/',
    logo: { '@type': 'ImageObject', url: SITE + '/assets/img/logo-512.png', width: 512, height: 512 },
    image: SITE + '/assets/img/og-stra.jpg', description: hi ? ORG_DESC_HI : ORG_DESC,
    parentOrganization: { '@type': 'Organization', name: 'Matraa Online Consultants Private Limited' }
  };
  if (ORG_SAME_AS.length) o.sameAs = ORG_SAME_AS;
  return o;
}
export function setLd(html, ld) {
  const json = JSON.stringify(ld).replace(/</g, '\\u003c');
  return html.replace(/(<script type="application\/ld\+json" id="ld-page">)[\s\S]*?(<\/script>)/, (m, a, b) => a + json + b);
}
export function readLd(html) {
  const m = html.match(/<script type="application\/ld\+json" id="ld-page">([\s\S]*?)<\/script>/);
  try { return m ? JSON.parse(m[1]) : null; } catch (e) { return null; }
}
export function iconsOf(html) {
  const m = html.match(/\/assets\/icons\.svg(?:\?v=\w+)?/);
  return m ? m[0] : '/assets/icons.svg';
}
function svg(icons, name) { return '<svg aria-hidden="true"><use href="' + icons + '#i-' + name + '"/></svg>'; }

// Put cards into one section's <ul>, in place of the grey loading boxes
export function fillGrid(html, marker, gridClass, cards) {
  const at = html.indexOf(marker);
  const end = at < 0 ? -1 : html.indexOf('</section>', at);
  if (end < 0 || !cards.length) return html;
  const part = html.slice(at, end)
    .replace(new RegExp('(<ul class="' + gridClass + '")( aria-busy="true")?([^>]*>)[\\s\\S]*?(</ul>)'), (m, a, busy, b, c) => a + ' data-ssr' + b + cards.join('') + c)
    .replace(/<noscript>[\s\S]*?<\/noscript>/, '');
  return html.slice(0, at) + part + html.slice(end);
}

// A note in place of the cards: no blogs in this language yet (msgBox() in js/blogs.js)
export function emptyGrid(html, marker, gridClass, note) {
  return fillGrid(html, marker, gridClass, ['<li class="course-empty"><p>' + note + '</p></li>'])
    .replace('<ul class="' + gridClass + '" data-ssr', '<ul class="' + gridClass + ' is-empty" data-ssr');
}
// The page for a course or blog that does not exist: same words as in js/course.js and js/blogs.js
export function notFound(html, kind, hi) {
  const blog = kind === 'blog', topicPage = kind === 'topic';
  const title = topicPage ? (hi ? 'विषय नहीं मिला' : 'Topic not found') : blog ? (hi ? 'ब्लॉग नहीं मिला' : 'Blog not found') : (hi ? 'कोर्स नहीं मिला' : 'Course not found');
  const note = topicPage ? (hi ? 'इस विषय में अभी कोई ब्लॉग नहीं है, या लिंक अधूरा है।' : 'There are no blogs on this topic yet, or the link is not complete.')
    : blog
    ? (hi ? 'हो सकता है यह ब्लॉग हटा दिया गया हो, या अभी पब्लिश न हुआ हो।' : 'This blog may have been removed, or it is not published yet.')
    : (hi ? 'हो सकता है यह कोर्स हटा दिया गया हो, या लिंक अधूरा हो।' : 'This course may have been removed, or the link is not complete.');
  return noindex(html)
    .replace(/<title>[^<]*<\/title>/, '<title>' + title + ' | Stra</title>')
    .replace(/\n *<link rel="(?:canonical|alternate)"[^>]*>/g, '')
    .replace(/<h1 id="page-title">[^<]*<\/h1>/, '<h1 id="page-title">' + title + '</h1>')
    .replace(/(<li aria-current="page" data-(?:blog|course|topic)-crumb>)[^<]*/, '$1' + title)
    .replace(/(<p class="lead" data-topic-lead>)[^<]*/, '$1' + note)
    .replace(/(<p class="lead blog-post-lead") hidden><\/p>/, '$1>' + note + '</p>')
    .replace(/<article class="cd" data-course aria-busy="true">[\s\S]*?<\/article>/, '<article class="cd is-empty" data-course><p class="course-empty">' + note + '</p></article>')
    .replace(/(<article class="blog-post" data-blog-post) aria-busy="true">/, '$1>')
    .replace(/<noscript><p>[^<]*<\/p><\/noscript>/, '<noscript><p><a href="' + (hi ? '/hi' : '') + '/blogs/">' + (hi ? 'सारे ब्लॉग देखें' : 'See all blogs') + '</a></p></noscript>');
}
export const noBlogs = (hi) => hi ? 'अभी कोई ब्लॉग नहीं है। नए ब्लॉग जल्द ही यहाँ दिखेंगे।' : 'No blogs yet. New blogs will appear here soon.';

/* ---------- talking to the API and to Netlify ---------- */
export async function getJSON(url, ms = 4000) {
  const r = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(ms) });
  if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
  const j = await r.json();
  if (!j || typeof j !== 'object') throw new Error('not an object');
  return j;
}
export function isHtml(res) { return res.status === 200 && (res.headers.get('content-type') || '').includes('text/html'); }
// The finished page is kept on Netlify's servers for `seconds`, so most visitors do not wait for
// the API. The browser always asks again. A new deploy empties this store.
export function page(res, body, { status = 200, seconds = 300 } = {}) {
  const headers = new Headers(res.headers);
  for (const h of ['content-length', 'content-encoding', 'etag', 'last-modified']) headers.delete(h);
  headers.set('cache-control', 'public, max-age=0, must-revalidate');
  headers.set('netlify-cdn-cache-control', 'public, s-maxage=' + seconds + ', stale-while-revalidate=' + seconds);
  return new Response(body, { status, headers });
}

/* ---------- numbers and dates ---------- */
const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
function plural(n, one, many, h, hi) { return inr.format(n) + ' ' + (hi ? h : n === 1 ? one : many); }
function duration(m, hi) {
  m = Math.round(m);
  const h = Math.floor(m / 60), r = m % 60;
  if (!h) return r + (hi ? ' मिनट' : ' min');
  return h + (hi ? (h === 1 ? ' घंटा' : ' घंटे') : ' h') + (r ? ' ' + r + (hi ? ' मिनट' : ' min') : '');
}
function isoDuration(m) {
  m = Math.round(m);
  return 'PT' + (m >= 60 ? Math.floor(m / 60) + 'H' : '') + (m % 60 ? m % 60 + 'M' : '');
}
function clock(s) { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function date(d, hi, month) {
  const t = Date.parse(d);
  return t ? new Intl.DateTimeFormat(hi ? 'hi-IN' : 'en-IN', { day: 'numeric', month, year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(t)) : '';
}
function time(d) {
  return new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }).format(new Date(Date.parse(d))).toUpperCase() + ' IST';
}

/* =========================================================
   Courses
   ========================================================= */
// one course from GET /courses, as toCourse() in js/courses.js reads it
export function listCourse(c) {
  const price = num(c.price), mrp = num(c.mrp);
  const free = c.isFree === true || price === 0;
  return {
    id: text(String(c.id ?? '')), title: text(c.title), category: text(c.category),
    audio: String(c.type || '').toLowerCase() === 'audiobook',
    acharya: text(c.acharya), image: safeUrl(c.thumbnail),
    rating: num(c.rating), ratingCount: num(c.ratingCount) || 0, learners: num(c.learners) || 0,
    minutes: num(c.durationMinutes) || 0, lessons: num(c.lessons) || 0, previews: num(c.freePreviews) || 0,
    free, price: free ? 0 : price, mrp: !free && mrp !== null && price !== null && mrp > price ? mrp : 0,
    languages: list(c.languages).filter((l) => l === 'hi' || l === 'en')
  };
}
// an answer without a list is an error, so the page is sent unchanged: it must not say "No blogs yet"
function rows(json) { if (!json || !Array.isArray(json.data)) throw new Error('no list'); return json.data.filter((x) => x && typeof x === 'object'); }
export function coursesOf(json) { return rows(json).map(listCourse).filter((c) => c.title && c.id); }

function priceHtml(c, hi) {
  if (c.free) return '<p class="course-price"><b class="is-free">' + (hi ? 'मुफ़्त' : 'Free') + '</b></p>';
  if (c.price === null) return '';
  let out = '<b>₹' + inr.format(c.price) + '</b>';
  if (c.mrp) {
    const was = '₹' + inr.format(c.mrp), off = Math.round((1 - c.price / c.mrp) * 100);
    out += '<s aria-label="' + (hi ? 'पहले ' : 'was ') + was + '">' + was + '</s>';
    if (off > 0) out += '<small>' + off + (hi ? '% छूट' : '% off') + '</small>';
  }
  return '<p class="course-price">' + out + '</p>';
}
function mediaHtml(c, hi, icons, badge, lazy) {
  return '<div class="course-media' + (c.image ? '' : ' no-img') + '">'
    + (c.image ? '<img src="' + esc(c.image) + '" alt="' + esc(c.title || '') + '"' + (lazy ? ' loading="lazy"' : '') + ' decoding="async" width="640" height="360">' : '')
    + '<span class="course-type">' + svg(icons, c.audio ? 'headphones' : 'play') + (c.audio ? (hi ? 'ऑडियोबुक' : 'Audiobook') : (hi ? 'वीडियो कोर्स' : 'Video course')) + '</span>'
    + badge + '</div>';
}
// card() in js/courses.js
export function courseCard(c, hi, icons) {
  const badge = c.free ? '<span class="course-badge is-free">' + (hi ? 'मुफ़्त' : 'Free') + '</span>'
    : c.previews > 0 ? '<span class="course-badge">' + plural(c.previews, 'free lesson', 'free lessons', 'मुफ़्त पाठ', hi) + '</span>' : '';
  const names = { hi: hi ? 'हिंदी' : 'Hindi', en: hi ? 'इंग्लिश' : 'English' };
  const facts = [];
  if (c.minutes) facts.push(duration(c.minutes, hi));
  if (c.lessons) facts.push(plural(c.lessons, 'lesson', 'lessons', 'पाठ', hi));
  if (c.languages.length) facts.push(c.languages.map((l) => names[l]).join(' / '));
  const price = priceHtml(c, hi);
  return '<li class="course" data-kind="' + (c.free ? 'free' : 'paid') + '" id="course-' + esc(c.id) + '">'
    + '<a class="course-link" href="' + esc((hi ? '/hi' : '') + coursePath(c)) + '" aria-label="' + esc(c.title) + '">'
    + mediaHtml(c, hi, icons, badge, true)
    + '<div class="course-body">'
    + (c.category ? '<span class="course-cat">' + esc(catName(c.category, hi)) + '</span>' : '')
    + '<h3 class="course-title">' + esc(c.title) + '</h3>'
    + (c.acharya ? '<p class="course-by">' + (hi ? 'आचार्य: ' : 'By ') + esc(c.acharya) + '</p>' : '')
    + '<p class="course-meta">' + facts.map((f) => '<span class="course-fact">' + f + '</span>').join('') + '</p>'
    + (price ? '<div class="course-foot">' + price + '</div>' : '')
    + '</div></a></li>';
}
// the order of the home page's courses: see js/courses.js, "featured"
export function topCourses(rated, featured, limit, min) {
  const good = rated.filter((c) => c.rating && c.ratingCount);
  let sum = 0, n = 0;
  for (const c of good) { sum += c.rating * c.ratingCount; n += c.ratingCount; }
  const avg = n ? sum / n : 0;
  for (const c of good) c.score = (c.ratingCount * c.rating + min * avg) / (c.ratingCount + min);
  good.sort((a, b) => (b.score - a.score) || (b.learners - a.learners));
  const seen = new Set(), out = [];
  for (const c of good.concat(featured)) {
    if (out.length < limit && !seen.has(c.id)) { seen.add(c.id); out.push(c); }
  }
  return out;
}
// the list in the Courses page's structured data: addCourseData() in js/courses.js
export function courseListLd(ld, courses, hi) {
  const home = SITE + (hi ? '/hi' : ''), id = home + '/courses/#list';
  const items = courses.map((c, i) => {
    const url = home + coursePath(c);
    const facts = [];
    if (c.lessons) facts.push(plural(c.lessons, 'lesson', 'lessons', 'पाठ', hi));
    if (c.minutes) facts.push(duration(c.minutes, hi));
    if (c.previews > 0 && !c.free) facts.push(plural(c.previews, 'free lesson', 'free lessons', 'मुफ़्त पाठ', hi));
    const kind = c.audio ? (hi ? 'ऑडियोबुक' : 'Audiobook') : (hi ? 'वीडियो कोर्स' : 'Video course');
    const run = { '@type': 'CourseInstance', courseMode: 'Online' };
    if (c.minutes) run.courseWorkload = isoDuration(c.minutes);
    if (c.acharya) run.instructor = { '@type': 'Person', name: c.acharya };
    const item = {
      '@type': 'Course', '@id': url + '#course', url, name: c.title,
      description: c.title + '. ' + kind + (c.acharya ? (hi ? ', आचार्य ' : ' by ') + c.acharya : '') + (hi ? ', Stra पर' : ' on Stra') + (facts.length ? ': ' + facts.join(', ') : '') + (hi ? '।' : '.'),
      provider: { '@id': SITE + '/#org' },
      hasCourseInstance: run
    };
    if (c.image) item.image = httpsUrl(c.image);
    if (c.category) item.about = c.category;
    if (c.languages.length) item.inLanguage = c.languages;
    if (c.free || c.price !== null) {
      item.isAccessibleForFree = c.free;
      item.offers = { '@type': 'Offer', category: c.free ? 'Free' : 'Paid', price: c.price, priceCurrency: 'INR', url };
    }
    return { '@type': 'ListItem', position: i + 1, item };
  });
  ld['@graph'][0].mainEntity = { '@id': id };
  ld['@graph'] = ld['@graph'].filter((n) => n['@id'] !== id).concat({ '@type': 'ItemList', '@id': id, numberOfItems: items.length, itemListElement: items });
  return ld;
}

// one course from GET /consumer/v1/courses/<id>, as toCourse() in js/course.js reads it
export function fullCourse(j) {
  const p = j.price || {}, s = j.stats || {}, cr = j.creator || {};
  const free = p.isFree === true || p.pricePaise === 0;
  const price = typeof p.pricePaise === 'number' ? p.pricePaise / 100 : null;
  const mrp = (num(p.originalPricePaise) || 0) / 100;
  return {
    id: text(j.id), title: text(j.title), desc: text(j.shortDescription), image: safeUrl(j.thumbnailUrl),
    category: text(j.category && j.category.name), audio: String(j.courseType).toUpperCase() === 'AUDIOBOOK',
    learn: list(j.whatYouWillLearn).map(text).filter(Boolean), needs: list(j.requirements).map(text).filter(Boolean),
    minutes: Math.round(num(j.duration && j.duration.totalMinutes) || 0),
    chapters: num(s.chapters) || 0, lessons: num(s.lessons) || 0, pdfs: num(s.pdfs) || 0, previews: num(s.freePreviews) || 0,
    free, price: free ? 0 : price, mrp: !free && price !== null && mrp > price ? mrp : 0,
    acharya: text(cr.name), photo: safeUrl(cr.photoUrl), acharyaCourses: num(cr.coursesCount) || 0,
    curriculum: list(j.curriculum).map((c) => ({
      title: text(c.title),
      lessons: list(c.lessons).map((l) => ({ title: text(l.title), seconds: num(l.durationSeconds) || 0, free: l.isFreePreview === true, audio: l.mediaType === 'AUDIO' })).filter((l) => l.title)
    })).filter((c) => c.lessons.length)
  };
}
// Structured data for one course: same as courseLd() in js/course.js
export function courseLd(c, hi) {
  const home = SITE + (hi ? '/hi' : ''), url = home + coursePath(c);
  const run = { '@type': 'CourseInstance', courseMode: 'Online' };
  if (c.minutes) run.courseWorkload = isoDuration(c.minutes);
  if (c.acharya) run.instructor = { '@type': 'Person', name: c.acharya };
  const ld = {
    '@type': 'Course', '@id': url + '#course', url, name: c.title, description: c.desc || c.title,
    provider: { '@id': SITE + '/#org' },
    hasCourseInstance: run
  };
  if (c.image) ld.image = httpsUrl(c.image);
  if (c.category) ld.about = c.category;
  if (c.learn.length) ld.teaches = c.learn;
  if (c.price !== null) {
    ld.isAccessibleForFree = c.free;
    ld.offers = { '@type': 'Offer', category: c.free ? 'Free' : 'Paid', price: c.price, priceCurrency: 'INR', url };
  }
  return {
    '@context': 'https://schema.org',
    '@graph': [ld, orgNode(hi), {
      '@type': 'BreadcrumbList', '@id': url + '#breadcrumb', itemListElement: [
        { '@type': 'ListItem', position: 1, name: hi ? 'होम' : 'Home', item: home + '/' },
        { '@type': 'ListItem', position: 2, name: hi ? 'कोर्स' : 'Courses', item: home + '/courses/' },
        { '@type': 'ListItem', position: 3, name: c.title, item: url }
      ]
    }]
  };
}
function avatar(name, photo) {
  return photo ? '<img src="' + esc(photo) + '" alt="' + esc(name) + '" width="56" height="56" loading="lazy">' : '<span class="blog-avatar">' + esc([...name][0].toUpperCase()) + '</span>';
}
// the page of one course: buyCard(), curriculum(), acharya() and show() in js/course.js
export function courseBody(c, hi, icons) {
  const L = (en, h) => hi ? h : en;
  const note = c.free ? L('This course is free. Start it in the Stra app.', 'यह कोर्स मुफ़्त है। Stra ऐप में शुरू करें।')
    : c.previews ? L('Watch ' + plural(c.previews, 'free lesson', 'free lessons') + ' in the Stra app before you buy.', 'खरीदने से पहले Stra ऐप में ' + c.previews + ' मुफ़्त पाठ देखें।')
      : L('Buy and learn in the Stra app.', 'Stra ऐप में खरीदें और सीखें।');
  const fact = (ic, t) => '<li>' + svg(icons, ic) + '<span>' + t + '</span></li>';
  const part = (title, id, body) => '<section class="cd-part" aria-labelledby="' + id + '"><h2 id="' + id + '">' + title + '</h2>' + body + '</section>';

  let out = '<aside class="cd-card" aria-label="' + L('Get this course', 'यह कोर्स लें') + '">' + mediaHtml(c, hi, icons, '', false)
    + '<div class="cd-card-body">' + priceHtml(c, hi)
    + '<a class="btn btn-primary cd-cta" href="#download">' + L('Download the app', 'ऐप डाउनलोड करें') + svg(icons, 'arrow') + '</a>'
    + '<p class="cd-note">' + note + '</p><ul class="cd-facts">'
    + (c.lessons ? fact(c.audio ? 'headphones' : 'video', plural(c.lessons, 'lesson', 'lessons', 'पाठ', hi) + (c.chapters ? L(' in ', ', ') + plural(c.chapters, 'chapter', 'chapters', 'अध्याय', hi) : '')) : '')
    + (c.minutes ? fact('play', duration(c.minutes, hi) + L(' in total', ' कुल समय')) : '')
    + (c.pdfs ? fact('book', plural(c.pdfs, 'PDF', 'PDFs', 'PDF', hi)) : '')
    + fact('phone', L('Learn on Android and iOS', 'Android और iOS पर सीखें'))
    + '</ul></div></aside><div class="cd-main">';

  if (c.learn.length) out += part(L('What you will learn', 'आप क्या सीखेंगे'), 'cd-learn-title', '<ul class="cd-learn">' + c.learn.map((t) => fact('check', esc(t))).join('') + '</ul>');
  if (c.curriculum.length) {
    out += part(L('Course content', 'कोर्स में क्या है'), 'cd-content-title', c.curriculum.map((ch, i) =>
      '<details class="cd-chapter"' + (i ? '' : ' open') + '><summary><span class="cd-ch-title">' + esc(ch.title || L('Chapter ', 'अध्याय ') + (i + 1)) + '</span><span class="cd-ch-count">'
      + plural(ch.lessons.length, 'lesson', 'lessons', 'पाठ', hi) + '</span></summary><ol>'
      + ch.lessons.map((l) => '<li>' + svg(icons, l.audio ? 'headphones' : 'play') + '<span class="cd-l-title">' + esc(l.title) + '</span>'
        + (l.free && !c.free ? '<span class="cd-free">' + L('Free', 'मुफ़्त') + '</span>' : '')
        + (l.seconds ? '<span class="cd-time">' + clock(l.seconds) + '</span>' : '') + '</li>').join('')
      + '</ol></details>').join(''));
  }
  if (c.needs.length) out += part(L('Before you start', 'शुरू करने से पहले'), 'cd-needs-title', '<ul class="cd-needs">' + c.needs.map((t) => '<li><span>' + esc(t) + '</span></li>').join('') + '</ul>');
  if (c.acharya) {
    out += part(L('Your Acharya', 'आपके आचार्य'), 'cd-acharya-title', '<div class="cd-who">' + avatar(c.acharya, c.photo) + '<div><b>' + esc(c.acharya) + '</b>'
      + (c.acharyaCourses ? '<span>' + L('', 'Stra पर ') + plural(c.acharyaCourses, 'course', 'courses', 'कोर्स', hi) + L(' on Stra', '') + '</span>' : '') + '</div></div>');
  }
  return out + '</div>';
}

/* =========================================================
   Blogs
   ========================================================= */
// course category names in Hindi (same list in js/courses.js and js/course.js)
const CAT_HI = { 'deity': 'भगवान', 'scripture & literature': 'ग्रंथ और साहित्य', 'scripture': 'ग्रंथ', 'literature': 'साहित्य', 'festival & observance': 'त्योहार और व्रत', 'festival': 'त्योहार', 'tradition / sampradaya': 'परंपरा / संप्रदाय', 'tradition': 'परंपरा' };
export const catName = (t, hi) => { const k = t.trim().toLowerCase(); return hi && Object.hasOwn(CAT_HI, k) ? CAT_HI[k] : t; };
const TOPIC_HI = { 'Scripture': 'शास्त्र', 'Deity': 'भगवान', 'Festival': 'त्योहार', 'Tradition': 'परंपरा', 'Daily practice': 'रोज़ की आदत', 'Other': 'अन्य' };
const topic = (c, hi) => hi && Object.hasOwn(TOPIC_HI, c) ? TOPIC_HI[c] : c;
const words = (html) => String(html || '').replace(/<[^>]*>/g, ' ').split(/\s+/).filter(Boolean).length;

// the same fields as toBlog() in js/blogs.js
export function toBlog(b) {
  const seo = b.seo && typeof b.seo === 'object' ? b.seo : {};
  return {
    slug: text(b.slug), title: text(b.title), excerpt: text(b.excerpt), content: typeof b.content === 'string' ? b.content : '',
    category: text(b.category), language: b.language === 'hi' ? 'hi' : 'en',
    author: text(b.author), authorRole: text(b.authorRole), authorPhoto: safeUrl(b.authorPhoto),
    date: text(b.publishedAt), updated: text(b.updatedAt), cover: safeUrl(b.cover), readMinutes: parseInt(b.readMinutes, 10) || 0,
    seoTitle: text(seo.title), seoDesc: text(seo.description), seoImage: safeUrl(seo.image)
  };
}
export function blogsOf(json) { return rows(json).map(toBlog).filter((b) => b.title && b.slug); }
// every approved blog in one language, newest first
export async function allBlogs(lang) {
  let out = [];
  for (let n = 0; n < 5; n++) {
    const j = await getJSON(API + '/blogs?language=' + lang + '&size=100&page=' + n);
    out = out.concat(blogsOf(j));
    if (!(j && j.page && j.page.hasNext)) break;
  }
  return out;
}
// the blog's own language decides its one public address, whichever page shows it
export function blogUrl(b) { return SITE + (b.language === 'hi' ? '/hi' : '') + '/blogs/' + encodeURIComponent(b.slug); }

/* ---------- blog topics (categories) ----------
   The API gives each blog one topic name (Deity, Scripture, ...). A topic has its own page,
   /blogs/category/<name in lower case>/, in each language that has blogs in it. The same rules
   are in js/blogs.js (catSlug). */
export const topicName = topic;
// A blog in the other language than the page's, opened on that page: a note, and a link to the blog's own-language page
// (the same words in js/blogs.js)
export function langNote(b, hi) {
  if ((b.language === 'hi') === hi) return '';
  const own = (b.language === 'hi' ? '/hi' : '') + '/blogs/' + encodeURIComponent(b.slug);
  return hi ? '<p class="course-note" data-lang-note>यह ब्लॉग अंग्रेज़ी में लिखा गया है। <a href="' + own + '" lang="en">Read it on the English page</a></p>'
    : '<p class="course-note" data-lang-note>This blog is written in Hindi. <a href="' + own + '" lang="hi">हिंदी पेज पर पढ़ें</a></p>';
}
// Hindi pages with no Hindi blog yet show the English blogs, with this note (same words in js/blogs.js)
export const fallbackNote = (hi) => hi ? '<p class="course-note" data-lang-note>अभी हिंदी में ब्लॉग नहीं हैं। ये ब्लॉग अंग्रेज़ी में हैं।</p>' : ''; 
export const catSlug = (name) => String(name || '').trim().toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
export const catPath = (name, hi) => (hi ? '/hi' : '') + '/blogs/category/' + encodeURIComponent(catSlug(name)) + '/';
// the day a blog was last edited (never earlier than it was published), as a number
export const blogTime = (b) => Math.max(Date.parse(b.date) || 0, Date.parse(b.updated) || 0);
// the topics in use, A to Z: { name, slug, count, lastmod: the newest edit of a blog in it }
export function categoriesOf(blogs) {
  const by = new Map();
  for (const b of blogs) {
    const slug = catSlug(b.category);
    if (!slug) continue;
    const c = by.get(slug) || { name: b.category, slug, count: 0, time: 0 };
    c.count++;
    c.time = Math.max(c.time, blogTime(b));
    by.set(slug, c);
  }
  return [...by.values()].sort((x, y) => (x.name < y.name ? -1 : x.name > y.name ? 1 : 0))
    .map((c) => ({ name: c.name, slug: c.slug, count: c.count, lastmod: c.time ? new Date(c.time).toISOString() : '' }));
}
// The blog list does not say when a blog was last edited; the blog itself does (updatedAt).
// Fills in `updated` for every blog, a few at a time. A blog that cannot be read is an error, so a wrong date is never written.
export async function withBlogDates(blogs, at = 6) {
  const out = blogs.map((b) => ({ ...b }));
  let next = 0;
  await Promise.all(Array.from({ length: at }, async () => {
    while (next < out.length) {
      const b = out[next++];
      b.updated = toBlog(await getJSON(API + '/blogs/' + encodeURIComponent(b.slug), 8000)).updated;
    }
  }));
  return out;
}
function langAttr(b, hi) { return (b.language === 'hi') !== hi ? ' lang="' + b.language + '"' : ''; }
// metaLine() in js/blogs.js
function blogMeta(b, hi, long) {
  const d = date(b.date, hi, long ? 'long' : 'short');
  const mins = b.readMinutes || Math.max(1, Math.round(words(b.content) / 200));
  return (b.author ? '<span class="blog-author">' + esc(b.author) + '</span>' : '')
    + (d ? '<time datetime="' + esc(b.date) + '">' + d + (long ? ', ' + time(b.date) : '') + '</time>' : '')
    + '<span>' + mins + (hi ? ' मिनट में पढ़ें' : ' min read') + '</span>';
}
// lazy: a card (the picture is only decoration, the title is next to it); not lazy: the picture on top of a blog,
// which is the first thing seen, so it loads first and has a description (the blog's title)
function coverHtml(b, lazy) {
  return '<div class="blog-media' + (b.cover ? '' : ' no-img') + '">'
    + (b.cover ? '<img src="' + esc(b.cover) + '" alt="' + esc(b.title) + '" decoding="async"' + (lazy ? ' loading="lazy"' : ' fetchpriority="high"') + ' width="' + (lazy ? 640 : 1280) + '" height="' + (lazy ? 360 : 720) + '"' + '>' : '') + '</div>';
}
// card() in js/blogs.js
export function blogCard(b, hi, icons, big) {
  const h = big ? 'h2' : 'h3';
  return '<li class="blog' + (big ? ' blog-big' : '') + '"' + (b.category ? ' data-cat="' + esc(b.category) + '"' : '') + '>'
    + '<a class="blog-link" href="' + (hi ? '/hi' : '') + '/blogs/' + esc(encodeURIComponent(b.slug)) + '">' + coverHtml(b, true)
    + '<div class="blog-body">' + (b.category ? '<span class="blog-cat">' + esc(topic(b.category, hi)) + '</span>' : '')
    + '<' + h + ' class="blog-title"' + langAttr(b, hi) + '>' + esc(b.title) + '</' + h + '>'
    + (b.excerpt ? '<p class="blog-excerpt"' + langAttr(b, hi) + '>' + esc(b.excerpt) + '</p>' : '')
    + '<p class="blog-meta">' + blogMeta(b, hi, false) + '</p>'
    + '<span class="blog-go">' + (hi ? 'ब्लॉग पढ़ें' : 'Read blog') + svg(icons, 'arrow') + '</span></div></a></li>';
}
// postLd() in js/blogs.js; full: on the blog's own page
export function postLd(b, full) {
  const url = blogUrl(b), home = SITE + (b.language === 'hi' ? '/hi' : '');
  const ld = { '@type': 'BlogPosting', '@id': url + '#post', url, headline: b.title, inLanguage: b.language };
  const desc = b.excerpt || b.seoDesc, image = httpsUrl(b.cover || b.seoImage);
  if (desc) ld.description = desc;
  if (image) ld.image = [image];
  if (b.date) ld.datePublished = b.date;
  // never earlier than the publish date
  if (b.updated || b.date) ld.dateModified = Date.parse(b.updated) > Date.parse(b.date) ? b.updated : (b.date || b.updated);
  if (b.author) {
    ld.author = { '@type': 'Person', name: b.author };
    if (b.authorRole) ld.author.jobTitle = b.authorRole;
  }
  ld.publisher = full
    ? orgNode(b.language === 'hi')
    : { '@id': SITE + '/#org' };
  if (b.category) ld.articleSection = b.category;
  if (b.readMinutes) ld.timeRequired = 'PT' + b.readMinutes + 'M';
  if (full) {
    ld.mainEntityOfPage = { '@type': 'WebPage', '@id': url };
    ld.isPartOf = { '@id': home + '/blogs/#blog' };
    const n = words(b.content);
    if (n) ld.wordCount = n;
  }
  return ld;
}
export function blogLd(b) {
  const hi = b.language === 'hi', home = SITE + (hi ? '/hi' : ''), url = blogUrl(b);
  return {
    '@context': 'https://schema.org',
    '@graph': [postLd(b, true), orgNode(hi), {
      '@type': 'BreadcrumbList', '@id': url + '#breadcrumb', itemListElement: [
        { '@type': 'ListItem', position: 1, name: hi ? 'होम' : 'Home', item: home + '/' },
        { '@type': 'ListItem', position: 2, name: hi ? 'ब्लॉग' : 'Blogs', item: home + '/blogs/' },
        { '@type': 'ListItem', position: 3, name: b.title, item: url }
      ]
    }]
  };
}

/* ---------- the page of one blog topic: /blogs/category/<topic>/ ----------
   Same words as topicMeta() in js/blogs.js. */
export function topicWords(name, hi) {
  const t = topic(name, hi);
  return hi ? {
    name: t, title: t + ' पर ब्लॉग, सनातन धर्म', h1: t + ' ब्लॉग',
    desc: 'Stra के आचार्यों के ' + t + ' ब्लॉग: सनातन धर्म पर कहानियाँ, अर्थ और आसान गाइड।',
    lead: t + ' विषय के सभी ब्लॉग, सबसे नए पहले।'
  } : {
    name: t, title: t + ' blogs on Sanatan Dharma', h1: t + ' blogs',
    desc: t + " blogs from Stra's Acharyas: stories, meanings and simple guides on Sanatan Dharma.",
    lead: 'Every Stra blog filed under ' + t + ', newest first.'
  };
}
// the links to the topic pages, under the blog cards (nav[data-blog-topics] in blogs/index.html and blogs/category/index.html)
export function topicsNav(blogs, hi, current) {
  const cats = categoriesOf(blogs).filter((c) => c.slug !== current);
  const home = (hi ? '/hi' : '') + '/blogs/';
  if (!cats.length && !current) return '';
  return '<span class="blog-topics-label">' + (current ? (hi ? 'और विषय' : 'More topics') : (hi ? 'विषय के अनुसार देखें' : 'Browse by topic')) + '</span>'
    + (current ? '<a href="' + home + '">' + (hi ? 'सारे ब्लॉग' : 'All blogs') + '</a>' : '')
    + cats.map((c) => '<a href="' + esc(catPath(c.name, hi)) + '">' + esc(topic(c.name, hi)) + '</a>').join('');
}
export function fillTopics(html, blogs, hi, current) {
  const inner = topicsNav(blogs, hi, current);
  return inner ? html.replace(/<nav class="blog-topics"([^>]*?) data-blog-topics hidden><\/nav>/, (m, attrs) => '<nav class="blog-topics"' + attrs + ' data-blog-topics>' + inner + '</nav>') : html;
}
export function topicLd(cat, blogs, hi) {
  const w = topicWords(cat.name, hi), home = SITE + (hi ? '/hi' : ''), url = SITE + catPath(cat.name, hi);
  return {
    '@context': 'https://schema.org',
    '@graph': [{
      '@type': 'CollectionPage', '@id': url + '#page', url, name: w.title + ' | Stra', description: w.desc, inLanguage: hi ? 'hi-IN' : 'en-IN',
      isPartOf: { '@id': SITE + '/#website' }, publisher: { '@id': SITE + '/#org' },
      mainEntity: { '@type': 'ItemList', numberOfItems: blogs.length, itemListElement: blogs.map((b, i) => ({ '@type': 'ListItem', position: i + 1, url: blogUrl(b) })) }
    }, orgNode(hi), {
      '@type': 'BreadcrumbList', '@id': url + '#breadcrumb', itemListElement: [
        { '@type': 'ListItem', position: 1, name: hi ? 'होम' : 'Home', item: home + '/' },
        { '@type': 'ListItem', position: 2, name: hi ? 'ब्लॉग' : 'Blogs', item: home + '/blogs/' },
        { '@type': 'ListItem', position: 3, name: w.name, item: url }
      ]
    }]
  };
}

/* ---------- a blog's body: same rules as renderContent() in js/blogs.js ----------
   The output is written from scratch: known tags only, with the few attributes
   listed here. All other text has its "<" escaped, so nothing else can pass. */
const ALLOWED = new Set('p br h2 h3 h4 ul ol li figure img figcaption strong b em i u s hr span mark div blockquote a table tbody tr th td'.split(' '));
const VOID = new Set(['br', 'hr', 'img']);
const DROP = new Set('script style iframe object embed form input button template svg math noscript'.split(' '));
const RT_CLASS = /^rt-(c|hl|size)-[a-z]+$|^rt-(center|right|table)$/;
function decode(s) { return s.replace(/&quot;/g, '"').replace(/&#0*39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }
function attrOf(attrs, name) {
  const m = attrs.match(new RegExp('(?:^|\\s)' + name + '\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\'|([^\\s"\'>]+))', 'i'));
  return m ? decode(m[1] ?? m[2] ?? m[3] ?? '') : '';
}
export function cleanContent(html, fallbackAlt) {
  const open = [];   // what is open now: { tag, out } (out: false when the tag itself is not written)
  let out = '', dropping = '', depth = 0;
  const close = (o) => { if (o.out) out += '</' + o.out + '>'; };
  for (const m of String(html || '').matchAll(/<!--[\s\S]*?(?:-->|$)|<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|[^<]+|</g)) {
    const raw = m[0];
    let tag = (m[2] || '').toLowerCase();
    if (dropping) {
      if (tag === dropping) { depth += m[1] ? -1 : 1; if (!depth) dropping = ''; }
      continue;
    }
    if (raw.startsWith('<!--')) continue;
    if (!tag) { out += raw.replace(/</g, '&lt;').replace(/>/g, '&gt;'); continue; }
    if (tag === 'h1') tag = 'h2';
    if (DROP.has(tag)) {
      if (!m[1] && tag !== 'input' && tag !== 'embed') { dropping = tag; depth = 1; }
      continue;
    }
    if (m[1]) {
      const at = open.findLastIndex((o) => o.tag === tag);
      if (at >= 0) while (open.length > at) close(open.pop());
      continue;
    }
    const attrs = m[3] || '';
    if (!ALLOWED.has(tag)) continue;
    let extra = '';
    const cls = attrOf(attrs, 'class');
    if (RT_CLASS.test(cls)) extra += ' class="' + cls + '"';
    if (tag === 'img') {
      const src = safeUrl(attrOf(attrs, 'src'));
      if (src) out += '<img' + extra + ' src="' + esc(src) + '" alt="' + esc(attrOf(attrs, 'alt') || fallbackAlt || '') + '" loading="lazy" decoding="async">';
      continue;
    }
    if (VOID.has(tag)) { out += '<' + tag + extra + '>'; continue; }
    if (tag === 'a') {
      const href = safeUrl(attrOf(attrs, 'href'));
      if (!href || open.some((o) => o.out === 'a')) { open.push({ tag, out: false }); continue; }
      extra += ' href="' + esc(href) + '"' + (/^https:/i.test(href) ? ' rel="noopener nofollow" target="_blank"' : '');
    }
    const whole = (name) => { const n = parseInt(attrOf(attrs, name), 10); return n > 1 && n < 1000 ? ' ' + name + '="' + n + '"' : ''; };
    if (tag === 'ol') extra += whole('start');
    if (tag === 'th' || tag === 'td') extra += whole('colspan') + whole('rowspan');
    out += '<' + tag + extra + '>';
    open.push({ tag, out: tag });
  }
  while (open.length) close(open.pop());
  return out;
}

// the share links under the title and at the end; js/blogs.js adds the copy and phone-share buttons
function shareLinks(b, hi, icons, end) {
  const u = encodeURIComponent(blogUrl(b)), t = encodeURIComponent(b.title);
  return '<div class="blog-share' + (end ? ' is-end' : '') + '" lang="' + (hi ? 'hi' : 'en') + '" role="group" aria-label="' + (hi ? 'यह ब्लॉग शेयर करें' : 'Share this blog') + '">'
    + '<span class="blog-share-label">' + (hi ? 'शेयर करें' : 'Share') + '</span>'
    + [['whatsapp', 'WhatsApp', 'https://wa.me/?text=' + t + '%20' + u],
      ['facebook', 'Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + u],
      ['x', 'X', 'https://twitter.com/intent/tweet?text=' + t + '&url=' + u],
      ['linkedin', 'LinkedIn', 'https://www.linkedin.com/sharing/share-offsite/?url=' + u]
    ].map(([ic, name, href]) => '<a class="blog-share-btn" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer" title="' + name + '" aria-label="'
      + (hi ? name + ' पर शेयर करें (नए टैब में खुलेगा)' : 'Share on ' + name + ' (opens in a new tab)') + '">' + svg(icons, ic) + '</a>').join('')
    + '</div>';
}
const plain = (html) => html.replace(/<[^>]*>/g, '').trim();
// showPost() and showMore() in js/blogs.js, written into blogs/post/index.html
export function blogPage(html, b, others, hi) {
  const icons = iconsOf(html), lang = langAttr(b, hi), ui = hi ? 'hi' : 'en';
  let body = cleanContent(b.content, b.title);
  // a "# Title" typed as the first line: dropped when it repeats the title, else a heading
  const typed = body.match(/^\s*<p>\s*#{1,3}\s+([^<]+)<\/p>/);
  if (typed) {
    const same = b.title.toLowerCase().startsWith(text(decode(typed[1])).toLowerCase());
    body = (same ? '' : '<h2>' + typed[1].trim() + '</h2>') + body.slice(typed[0].length);
  }
  // "In this blog": links to the headings, when there are three or more
  let toc = '';
  const heads = [...body.matchAll(/<h2(?: class="[^"]*")?>([\s\S]*?)<\/h2>/g)].map((m) => plain(m[1])).filter(Boolean);
  if (heads.length >= 3) {
    let n = 0;
    body = body.replace(/<h2((?: class="[^"]*")?)>([\s\S]*?)<\/h2>/g, (m, c, inner) => plain(inner) ? '<h2' + c + ' id="part-' + (++n) + '">' + inner + '</h2>' : m);
    toc = '<details class="blog-toc" open lang="' + ui + '"><summary>' + (hi ? 'इस ब्लॉग में' : 'In this blog') + '</summary><ol>'
      + heads.map((h, i) => '<li><a href="#part-' + (i + 1) + '"' + lang + '>' + h + '</a></li>').join('') + '</ol></details>';
  }
  const updated = Date.parse(b.updated) - Date.parse(b.date) > 864e5
    ? '<time datetime="' + esc(b.updated) + '">' + (hi ? 'अपडेट: ' : 'Updated ') + date(b.updated, hi, 'long') + '</time>' : '';
  const put = (re, value) => { html = html.replace(re, () => value); };

  put(/<h1 id="page-title">[^<]*<\/h1>/, '<h1 id="page-title"' + lang + '>' + esc(b.title) + '</h1>');
  put(/<li aria-current="page" data-blog-crumb>[^<]*<\/li>/, '<li aria-current="page" data-blog-crumb>' + esc(b.title) + '</li>');
  if (b.excerpt) put(/<p class="lead blog-post-lead" hidden><\/p>/, '<p class="lead blog-post-lead"' + lang + '>' + esc(b.excerpt) + '</p>');
  put(/<p class="blog-post-meta"><\/p>/, langNote(b, hi) + '<p class="blog-post-meta">' + (b.category ? '<span class="blog-cat">' + esc(topic(b.category, hi)) + '</span>' : '')
    + blogMeta(b, hi, true) + updated + '</p>' + shareLinks(b, hi, icons, false));
  put(/<article class="blog-post" data-blog-post aria-busy="true">/, '<article class="blog-post" data-blog-post data-ssr' + lang + '>');
  put(/<div class="blog-post-cover"><\/div>/, b.cover ? '<div class="blog-post-cover">' + coverHtml(b, false) + '</div>' : '<div class="blog-post-cover" hidden></div>');
  put(/<div class="blog-post-body"><\/div>/, toc + '<div class="blog-post-body">' + body + '</div>' + shareLinks(b, hi, icons, true));
  if (b.author) {
    put(/<div class="blog-post-author" hidden><\/div>/, '<div class="blog-post-author">' + avatar(b.author, b.authorPhoto) + '<div lang="' + ui + '"><small>' + (hi ? 'लेखक' : 'Written by') + '</small><b>'
      + esc(b.author) + '</b>' + (b.authorRole ? '<span>' + esc(b.authorRole) + '</span>' : '') + '</div></div>');
  }
  put(/<noscript><p>[^<]*<\/p><\/noscript>/, '');
  if (others.length) {
    put(/(<section class="block about" data-blog-more aria-labelledby="more-title") hidden>/, '<section class="block about" data-blog-more aria-labelledby="more-title">');
    html = fillGrid(html, 'data-blog-more', 'blog-grid blog-grid-3', others.map((o) => blogCard(o, hi, icons, false)));
  }
  return html;
}
