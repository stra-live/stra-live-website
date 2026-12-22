/* =========================================================
   Netlify edge function: the home page's courses and blogs, rendered on the server

   Writes the top courses and the newest blogs into / and /hi/, so they are in
   the page without JavaScript. js/courses.js and js/blogs.js refresh them in
   the browser. If the API is slow or down, the page is sent unchanged.

   The limits are read from the page: data-limit and data-min.
   ========================================================= */
import { API, iconsOf, fillGrid, emptyGrid, noBlogs, getJSON, isHtml, page, coursesOf, topCourses, courseCard, blogsOf, blogCard } from './lib/render.js';

// Pure function, so it can be tested without Netlify: page HTML + data -> page HTML
export function applyHome(html, rated, featured, blogs, hi) {
  const icons = iconsOf(html);
  const c = html.match(/data-courses="featured" data-limit="(\d+)" data-min="(\d+)"/);
  const b = html.match(/data-blogs data-limit="(\d+)"/);
  if (c) html = fillGrid(html, 'data-courses="featured"', 'course-grid', topCourses(rated, featured, +c[1], +c[2]).map((x) => courseCard(x, hi, icons)));
  if (b && !blogs.length) html = emptyGrid(html, 'data-blogs data-limit', 'blog-grid', noBlogs(hi));
  else if (b) html = fillGrid(html, 'data-blogs data-limit', 'blog-grid', blogs.slice(0, +b[1]).map((x) => blogCard(x, hi, icons, false)));
  return html;
}

export default async (request, context) => {
  const hi = new URL(request.url).pathname.startsWith('/hi');
  const ms = 2500;
  const all = Promise.all([
    getJSON(API + '/courses?sort=rating&size=100&page=0', ms).then(coursesOf),
    getJSON(API + '/courses/featured?limit=5', ms).then(coursesOf),
    // no Hindi blogs yet: the Hindi home page shows the English ones
    getJSON(API + '/blogs?language=' + (hi ? 'hi' : 'en') + '&size=4', ms).then(blogsOf)
      .then((a) => (a.length || !hi ? a : getJSON(API + '/blogs?language=en&size=4', ms).then(blogsOf)))
  ]).catch(() => null);
  const res = await context.next();
  if (!isHtml(res)) return res;
  const got = await all;
  return got ? page(res, applyHome(await res.text(), got[0], got[1], got[2], hi)) : res;
};

export const config = { path: ['/', '/hi', '/hi/'], cache: 'manual', onError: 'bypass' };
