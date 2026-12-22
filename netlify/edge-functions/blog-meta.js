/* =========================================================
   Netlify edge function: the blog pages, rendered on the server

   /blogs/         the list of blogs is written into the page
   /blogs/<slug>   the whole blog, its title, description, canonical link, share
                   tags and structured data are written into the page
   /blogs/category/<topic>/   the blogs of one topic (Deity, Scripture, ...) with
                   their own title, description, canonical link and structured data
   (and the same under /hi)

   So search engines, WhatsApp, Facebook and visitors without JavaScript get the
   full page. js/blogs.js then adds the filters and the copy-link button.

   A blog that does not exist is answered with a real 404 and noindex, so
   search engines drop it.

   Old links, /blogs/post/<slug> and /blogs/post/?p=<slug> (the admin portal
   makes these), are sent on to /blogs/<slug> with a permanent redirect.

   If the API is slow or down, the page is sent unchanged and js/blogs.js loads
   the blogs. Preview links (?preview=) only get noindex and are never stored.

   The markup is in lib/render.js.
   ========================================================= */
import {
  API, esc, text, httpsUrl, setAttr, setMeta, setLd, readLd, noindex, headTitle, headDesc, notFound, noBlogs, iconsOf, fillGrid, emptyGrid, getJSON, isHtml, page,
  toBlog, blogsOf, allBlogs, blogUrl, blogCard, postLd, blogLd, blogPage,
  SITE, catSlug, catPath, categoriesOf, topicWords, topicLd, fillTopics, fallbackNote
} from './lib/render.js';

// Pure functions, so they can be tested without Netlify: page HTML + data -> page HTML
export function applyMeta(html, b, hi) {
  const title = b.seoTitle || b.title;
  const desc = headDesc(b.seoDesc || b.excerpt || b.content.replace(/<[^>]*>/g, ' '));
  const image = httpsUrl(b.seoImage || b.cover);
  const url = blogUrl(b), path = '/blogs/' + encodeURIComponent(b.slug);

  html = html.replace(/<title>[^<]*<\/title>/, () => '<title>' + esc(headTitle(title)) + '</title>');
  if (desc) for (const n of ['description', 'og:description', 'twitter:description']) html = setMeta(html, n, desc);
  for (const n of ['og:title', 'twitter:title']) html = setMeta(html, n, title);
  html = setMeta(html, 'og:type', 'article');
  html = setMeta(html, 'og:url', url);
  html = setAttr(html, /(<link rel="canonical" href=")[^"]*(")/, url);
  // a blog is written in one language, so its only address is the one in that language
  html = html.replace(new RegExp('\\n *<link rel="alternate" hreflang="' + (b.language === 'hi' ? 'en' : 'hi') + '"[^>]*>'), '');
  html = html.replace(/(<link rel="alternate" hreflang="[^"]+" href=")[^"]*(")/g, (m, a, z) => a + esc(url) + z);
  // On a page in the blog's own language the other language's button goes to that language's list of blogs.
  // On a page in the other language (an English blog on a Hindi page) it goes to the blog's own page.
  html = setAttr(html, /(<a class="lang-btn" href=")[^"]*(")/, (b.language === 'hi') === hi ? (hi ? '' : '/hi') + '/blogs/' : (b.language === 'hi' ? '/hi' : '') + path);
  if (image) {
    for (const n of ['og:image', 'twitter:image']) html = setMeta(html, n, image);
    html = setMeta(html, 'og:image:alt', b.title);
  }
  html = setMeta(html, 'og:locale', b.language === 'hi' ? 'hi_IN' : 'en_IN');
  if (b.date) html = html.replace(/(<meta property="og:image"[^>]*>)/, (m) => m + '\n  <meta property="article:published_time" content="' + esc(b.date) + '">');
  return setLd(html, blogLd(b));
}
export function applyBlog(html, post, others, hi) {
  const b = toBlog(post);
  return b.title && b.slug ? blogPage(applyMeta(html, b, hi), b, others, hi) : html;
}
// fallback: a Hindi page with no Hindi blogs shows the English ones, with a note
export function applyList(html, blogs, hi, fallback) {
  if (!blogs.length) return emptyGrid(html, 'data-blog-list', 'blog-grid', noBlogs(hi));
  const icons = iconsOf(html), ld = readLd(html);
  html = fillGrid(html, 'data-blog-list', 'blog-grid', blogs.map((b, i) => blogCard(b, hi, icons, i === 0)));
  // the topic pages of a language only list that language's blogs, so there are none to link to
  html = fallback ? html.replace('<ul class="blog-grid"', () => fallbackNote(hi) + '<ul class="blog-grid"') : fillTopics(html, blogs, hi, '');
  if (ld) { ld['@graph'][0].blogPost = blogs.map((b) => postLd(b, false)); html = setLd(html, ld); }
  return html;
}

// The page of one topic: null when no blog has this topic
export function applyTopic(html, blogs, slug, hi) {
  const mine = blogs.filter((b) => catSlug(b.category) === slug);
  const cat = categoriesOf(mine)[0];
  if (!cat) return null;
  const w = topicWords(cat.name, hi), url = SITE + catPath(cat.name, hi), title = headTitle(w.title);

  html = html.replace(/<title>[^<]*<\/title>/, () => '<title>' + esc(title) + '</title>');
  for (const n of ['description', 'og:description', 'twitter:description']) html = setMeta(html, n, w.desc);
  for (const n of ['og:title', 'twitter:title']) html = setMeta(html, n, title);
  html = setMeta(html, 'og:url', url);
  html = setAttr(html, /(<link rel="canonical" href=")[^"]*(")/, url);
  // the blogs of a topic are in one language, so the topic has one address per language
  html = html.replace(new RegExp('\\n *<link rel="alternate" hreflang="' + (hi ? 'en' : 'hi') + '"[^>]*>'), '');
  html = html.replace(/(<link rel="alternate" hreflang="[^"]+" href=")[^"]*(")/g, (m, a, z) => a + esc(url) + z);
  html = setAttr(html, /(<a class="lang-btn" href=")[^"]*(")/, (hi ? '' : '/hi') + '/blogs/');
  html = html.replace(/(<li aria-current="page" data-topic-crumb>)[^<]*/, (m, a) => a + esc(w.name));
  html = html.replace(/<h1 id="page-title">[^<]*<\/h1>/, () => '<h1 id="page-title">' + esc(w.h1) + '</h1>');
  html = html.replace(/(<p class="lead" data-topic-lead>)[^<]*/, (m, a) => a + esc(w.lead));
  const icons = iconsOf(html);
  html = fillGrid(html, 'data-blog-list', 'blog-grid', mine.map((b, i) => blogCard(b, hi, icons, i === 0)));
  html = fillTopics(html, blogs, hi, cat.slug);
  return setLd(html, topicLd(cat, mine, hi));
}
// /blogs/category/<topic>/ (or with /hi in front) -> the topic's slug; '' for any other path
export function topicOf(pathname) {
  const m = pathname.match(/^(?:\/hi)?\/blogs\/category\/([^/]+)\/?$/);
  if (!m || m[1] === 'index.html') return '';
  try { return decodeURIComponent(m[1]).trim().toLowerCase(); } catch (e) { return ''; }
}

// /blogs/<slug> (or the old /blogs/post/<slug>, or with /hi in front) -> slug; '' for a page without a blog
export function slugOf(pathname) {
  const m = pathname.match(/^(?:\/hi)?\/blogs\/(?:post\/)?([^/]+)\/?$/);
  if (!m || m[1] === 'index.html' || m[1] === 'post') return '';
  try { return decodeURIComponent(m[1]).trim(); } catch (e) { return ''; }
}

export default async (request, context) => {
  const url = new URL(request.url);
  const hi = url.pathname.startsWith('/hi/'), lang = hi ? 'hi' : 'en';
  if (url.searchParams.has('preview')) {
    const draft = await context.next();
    if (!isHtml(draft)) return draft;
    const out = page(draft, noindex(await draft.text()));
    out.headers.set('cache-control', 'no-store');
    out.headers.delete('netlify-cdn-cache-control');
    return out;
  }

  // /blogs/category/ on its own is not a page: the list of blogs is
  if (/^(\/hi)?\/blogs\/category\/?$/.test(url.pathname)) return Response.redirect(new URL((hi ? '/hi' : '') + '/blogs/', url), 301);
  const topicSlug = topicOf(url.pathname);
  if (topicSlug) {
    const blogs = allBlogs(lang).catch(() => null);
    const res = await context.next();
    if (!isHtml(res)) return res;
    const all = await blogs;
    if (!all) return res;
    const html = await res.text();
    const out = applyTopic(html, all, topicSlug, hi);
    return out ? page(res, out) : page(res, emptyGrid(notFound(html, 'topic', hi), 'data-blog-list', 'blog-grid', noBlogs(hi)), { status: 404, seconds: 60 });
  }

  const slug = slugOf(url.pathname);
  const underPost = /^(\/hi)?\/blogs\/post(\/|$)/.test(url.pathname);
  // an old link -> /blogs/<slug>
  const old = slug || (url.searchParams.get('p') || '').trim();
  if (underPost && old) {
    return Response.redirect(new URL((hi ? '/hi' : '') + '/blogs/' + encodeURIComponent(old), url), 301);
  }

  const isList = !slug && !underPost;
  const blogs = isList ? allBlogs(lang).then(async (a) => (a.length || !hi ? { all: a, fallback: false } : { all: await allBlogs('en'), fallback: true })).catch(() => null) : null;
  const post = slug ? getJSON(API + '/blogs/' + encodeURIComponent(slug)).catch((e) => e) : null;
  // more blogs to read: of this page's language, or English ones while there are no Hindi blogs
  const more = slug ? getJSON(API + '/blogs?language=' + lang + '&size=4').then(blogsOf)
    .then((a) => (a.length || !hi ? a : getJSON(API + '/blogs?language=en&size=4').then(blogsOf))).catch(() => []) : null;

  const res = await context.next();
  if (!isHtml(res)) return res;
  if (isList) {
    const got = await blogs;
    return got ? page(res, applyList(await res.text(), got.all, hi, got.fallback)) : res;
  }
  // the bare page has no blog in it
  if (!slug) return page(res, noindex(await res.text()));

  const b = await post;
  if (b instanceof Error) return b.status === 404 ? page(res, notFound(await res.text(), 'blog', hi), { status: 404, seconds: 60 }) : res;
  const others = (await more).filter((x) => x.slug !== slug).slice(0, 3);
  return page(res, applyBlog(await res.text(), b, others, hi));
};

export const config = { path: ['/blogs/*', '/hi/blogs/*'], cache: 'manual', onError: 'bypass' };
