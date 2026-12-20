/* =========================================================
   Netlify edge function: the blog pages, rendered on the server

   /blogs/         the list of blogs is written into the page
   /blogs/<slug>   the whole blog, its title, description, canonical link, share
                   tags and structured data are written into the page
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
  toBlog, blogsOf, allBlogs, blogUrl, blogCard, postLd, blogLd, blogPage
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
  html = setAttr(html, /(<a class="lang-btn" href=")[^"]*(")/, (hi ? '' : '/hi') + path);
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
export function applyList(html, blogs, hi) {
  if (!blogs.length) return emptyGrid(html, 'data-blog-list', 'blog-grid', noBlogs(hi));
  const icons = iconsOf(html), ld = readLd(html);
  html = fillGrid(html, 'data-blog-list', 'blog-grid', blogs.map((b, i) => blogCard(b, hi, icons, i === 0)));
  if (ld) { ld['@graph'][0].blogPost = blogs.map((b) => postLd(b, false)); html = setLd(html, ld); }
  return html;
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

  const slug = slugOf(url.pathname);
  const underPost = /^(\/hi)?\/blogs\/post(\/|$)/.test(url.pathname);
  // an old link -> /blogs/<slug>
  const old = slug || (url.searchParams.get('p') || '').trim();
  if (underPost && old) {
    return Response.redirect(new URL((hi ? '/hi' : '') + '/blogs/' + encodeURIComponent(old), url), 301);
  }

  const isList = !slug && !underPost;
  const blogs = isList ? allBlogs(lang).catch(() => null) : null;
  const post = slug ? getJSON(API + '/blogs/' + encodeURIComponent(slug)).catch((e) => e) : null;
  const more = slug ? getJSON(API + '/blogs?language=' + lang + '&size=4').then(blogsOf).catch(() => []) : null;

  const res = await context.next();
  if (!isHtml(res)) return res;
  if (isList) {
    const all = await blogs;
    return all ? page(res, applyList(await res.text(), all, hi)) : res;
  }
  // the bare page has no blog in it
  if (!slug) return page(res, noindex(await res.text()));

  const b = await post;
  if (b instanceof Error) return b.status === 404 ? page(res, notFound(await res.text(), 'blog', hi), { status: 404, seconds: 60 }) : res;
  const others = (await more).filter((x) => x.slug !== slug).slice(0, 3);
  return page(res, applyBlog(await res.text(), b, others, hi));
};

export const config = { path: ['/blogs/*', '/hi/blogs/*'], cache: 'manual', onError: 'bypass' };
