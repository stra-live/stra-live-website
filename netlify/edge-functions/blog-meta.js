/* =========================================================
   Netlify edge function: share previews for one blog

   WhatsApp, Facebook and many search bots do not run JavaScript, so they
   never see the title and image that js/blogs.js sets in the browser.
   For /blogs/post/?p=<slug> (and the Hindi page) this function asks the
   Stra API for the blog and writes its title, description, image and link
   into the page's <head> before the page is sent.

   If the API is slow or the blog is not found, the page is sent unchanged.
   Preview links (?preview=) are never touched: they stay noindex.

   Keep API the same as in js/api.js.
   ========================================================= */
const API = 'https://consumer-api-596826133600.asia-south1.run.app/public/v1';
const SITE = 'https://stralive.com';

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function setAttr(html, re, value) {
  return html.replace(re, (m, a, b) => a + esc(value) + b);
}

// Pure function, so it can be tested without Netlify: page HTML + blog JSON -> page HTML
export function applyMeta(html, post, slug, hindi) {
  const seo = post && typeof post.seo === 'object' && post.seo ? post.seo : {};
  const title = seo.title || post.title;
  if (!title) return html;
  const desc = seo.description || post.excerpt || '';
  let image = seo.image || post.cover || '';
  if (image && !/^https:\/\//.test(image)) image = image.startsWith('/') ? SITE + image : '';
  const q = '?p=' + encodeURIComponent(slug);
  const url = SITE + (hindi ? '/hi' : '') + '/blogs/post/' + q;

  html = html.replace(/<title>[^<]*<\/title>/, '<title>' + esc(title) + ' | Stra</title>');
  if (desc) {
    html = setAttr(html, /(<meta name="description" content=")[^"]*(")/, desc);
    html = setAttr(html, /(<meta property="og:description" content=")[^"]*(")/, desc);
  }
  html = setAttr(html, /(<meta property="og:title" content=")[^"]*(")/, title);
  html = setAttr(html, /(<meta property="og:type" content=")[^"]*(")/, 'article');
  html = setAttr(html, /(<meta property="og:url" content=")[^"]*(")/, url);
  html = setAttr(html, /(<link rel="canonical" href=")[^"]*(")/, url);
  // the hreflang links stay as they are: the language switch in each page's <head> reads them
  // and adds the page's own ?p=, so a ?p= here would be added twice
  if (image) html = setAttr(html, /(<meta property="og:image" content=")[^"]*(")/, image);
  if (post.publishedAt && !html.includes('article:published_time')) {
    html = html.replace(/(<meta property="og:image"[^>]*>)/, '$1\n  <meta property="article:published_time" content="' + esc(post.publishedAt) + '">');
  }
  return html;
}

export default async (request, context) => {
  const url = new URL(request.url);
  const slug = (url.searchParams.get('p') || '').trim();
  const res = await context.next();
  if (!slug || url.searchParams.has('preview')) return res;
  if (!(res.headers.get('content-type') || '').includes('text/html')) return res;

  let post;
  try {
    const r = await fetch(API + '/blogs/' + encodeURIComponent(slug), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(4000)
    });
    if (!r.ok) return res;
    post = await r.json();
  } catch (e) {
    return res;
  }
  const html = applyMeta(await res.text(), post, slug, url.pathname.startsWith('/hi/'));
  const headers = new Headers(res.headers);
  headers.delete('content-length');
  return new Response(html, { status: res.status, headers });
};

export const config = { path: ['/blogs/post/', '/hi/blogs/post/'] };
