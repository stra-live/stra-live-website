/* =========================================================
   Netlify edge function: adds every live course and blog to /sitemap.xml

   The fixed pages are in sitemap.xml. Courses (English and Hindi page) and
   blogs (the page in the blog's own language) are added from the Stra API, so
   nobody has to edit the file when one is published. If the API is slow or
   down, the fixed pages are sent alone.
   ========================================================= */
import { API, SITE, esc, getJSON, page, coursesOf, coursePath, allBlogs, blogUrl } from './lib/render.js';

// Pure function, so it can be tested without Netlify
export function addUrls(xml, courses, blogs) {
  const row = (loc, day) => '  <url>\n    <loc>' + esc(loc) + '</loc>\n' + (day ? '    <lastmod>' + day + '</lastmod>\n' : '') + '  </url>\n';
  const day = (b) => {
    const t = Math.max(Date.parse(b.date) || 0, Date.parse(b.updated) || 0);
    return t ? new Date(t).toISOString().slice(0, 10) : '';
  };
  const rows = courses.map((c) => row(SITE + coursePath(c)) + row(SITE + '/hi' + coursePath(c))).concat(blogs.map((b) => row(blogUrl(b), day(b))));
  return xml.replace('</urlset>', () => rows.join('') + '</urlset>');
}
async function allCourses() {
  let out = [];
  for (let n = 0; n < 10; n++) {
    const j = await getJSON(API + '/courses?sort=newest&size=100&page=' + n);
    out = out.concat(coursesOf(j));
    if (!(j && j.page && j.page.hasNext)) break;
  }
  return out;
}

export default async (request, context) => {
  const data = Promise.all([allCourses(), allBlogs('en'), allBlogs('hi')]).catch(() => null);
  const res = await context.next();
  const got = await data;
  if (res.status !== 200 || !got) return res;
  return page(res, addUrls(await res.text(), got[0], got[1].concat(got[2])), { seconds: 3600 });
};

export const config = { path: '/sitemap.xml', cache: 'manual', onError: 'bypass' };
