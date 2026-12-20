/* =========================================================
   Netlify edge function: the course pages, rendered on the server

   /courses/               the first courses are written into the page
   /courses/<title>-<id>   the whole course, its title, description, canonical
                           link, share tags and structured data
   (and the same under /hi)

   So search engines, WhatsApp, Facebook and visitors without JavaScript get the
   full page. js/courses.js then adds the filters and loads more courses.

   A course that does not exist is answered with a 404 and noindex. If the API
   is slow or down, the page is sent unchanged and the browser loads the course.

   The markup is in lib/render.js.
   ========================================================= */
import {
  API, APP_API, SITE, esc, httpsUrl, setAttr, setMeta, setLd, readLd, headTitle, headDesc, notFound, iconsOf, fillGrid, getJSON, isHtml, page,
  coursesOf, courseCard, courseListLd, fullCourse, coursePath, courseLd, courseBody, catName
} from './lib/render.js';

// Pure functions, so they can be tested without Netlify: page HTML + data -> page HTML
export function applyCourse(html, json, hi) {
  const c = fullCourse(json);
  if (!c.title || !c.id) return html;
  const path = coursePath(c), url = SITE + (hi ? '/hi' : '') + path, image = httpsUrl(c.image), icons = iconsOf(html);
  const put = (re, value) => { html = html.replace(re, () => value); };

  put(/<title>[^<]*<\/title>/, '<title>' + esc(headTitle(c.title)) + '</title>');
  if (c.desc) for (const n of ['description', 'og:description', 'twitter:description']) html = setMeta(html, n, headDesc(c.desc));
  for (const n of ['og:title', 'twitter:title']) html = setMeta(html, n, c.title);
  html = setMeta(html, 'og:url', url);
  if (image) {
    for (const n of ['og:image', 'twitter:image']) html = setMeta(html, n, image);
    html = setMeta(html, 'og:image:alt', c.title);
  }
  html = setAttr(html, /(<link rel="canonical" href=")[^"]*(")/, url);
  html = setAttr(html, /(<link rel="alternate" hreflang="en" href=")[^"]*(")/, SITE + path);
  html = setAttr(html, /(<link rel="alternate" hreflang="hi" href=")[^"]*(")/, SITE + '/hi' + path);
  html = setAttr(html, /(<link rel="alternate" hreflang="x-default" href=")[^"]*(")/, SITE + path);
  html = setAttr(html, /(<a class="lang-btn" href=")[^"]*(")/, (hi ? '' : '/hi') + path);
  html = setLd(html, courseLd(c, hi));

  put(/<h1 id="page-title">[^<]*<\/h1>/, '<h1 id="page-title">' + esc(c.title) + '</h1>');
  put(/<li aria-current="page" data-course-crumb>[^<]*<\/li>/, '<li aria-current="page" data-course-crumb>' + esc(c.title) + '</li>');
  if (c.desc) put(/<p class="lead cd-lead" hidden><\/p>/, '<p class="lead cd-lead">' + esc(c.desc) + '</p>');
  put(/<p class="cd-meta"><\/p>/, '<p class="cd-meta">' + (c.category ? '<span class="course-cat">' + esc(catName(c.category, hi)) + '</span>' : '')
    + (c.acharya ? '<span>' + (hi ? 'आचार्य: ' : 'By ') + esc(c.acharya) + '</span>' : '') + '</p>');
  put(/<article class="cd" data-course aria-busy="true">[\s\S]*?<\/article>/, '<article class="cd" data-course data-ssr>' + courseBody(c, hi, icons) + '</article>');
  return html;
}
export function applyList(html, courses, hi) {
  if (!courses.length) return html;
  const icons = iconsOf(html), ld = readLd(html);
  html = fillGrid(html, 'data-courses="all"', 'course-grid course-grid-all', courses.map((c) => courseCard(c, hi, icons)));
  return ld ? setLd(html, courseListLd(ld, courses, hi)) : html;
}

export default async (request, context) => {
  const { pathname } = new URL(request.url);
  const m = pathname.match(/^(\/hi)?\/courses\/([^/]*)\/?$/);
  if (!m) return context.next();
  const hi = !!m[1], isList = !m[2] || m[2] === 'index.html';
  const id = (m[2].match(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i) || [''])[0].toLowerCase();
  // the same first courses that js/courses.js asks for
  const data = isList ? getJSON(API + '/courses?sort=popular&page=0&size=12').then(coursesOf).catch((e) => e)
    : id ? getJSON(APP_API + '/courses/' + id).catch((e) => e) : null;

  const res = await context.next();
  if (!isHtml(res)) return res;
  if (!isList && !id) return page(res, notFound(await res.text(), 'course', hi), { status: 404, seconds: 60 });
  const got = await data;
  if (got instanceof Error) return got.status === 404 ? page(res, notFound(await res.text(), 'course', hi), { status: 404, seconds: 60 }) : res;
  const html = await res.text();
  return page(res, isList ? applyList(html, got, hi) : applyCourse(html, got, hi));
};

export const config = { path: ['/courses/*', '/hi/courses/*'], cache: 'manual', onError: 'bypass' };
