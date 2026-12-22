/* =========================================================
   Netlify edge function: the sitemaps (one index and three sitemaps)

   /sitemap.xml                  the index: it lists the three sitemaps below (the two blog
                                 ones with the time of their newest change)
   /sitemap-pages.xml            home page, every other page and every course (English and Hindi)
   /sitemap-blog-categories.xml  every blog topic (Deity, Scripture, ...) with the date of
                                 the last edit of any blog in it
   /sitemap-blogs.xml            every blog, with the exact time it was last edited

   The fixed pages are in the files of the same names in the site's main folder. Courses,
   topics and blogs are added from the Stra API, so nobody has to edit a file when one is
   published. If the API is slow or down, the file is sent as it is.

   A blog's time is its "updatedAt" (the blog list does not have it, so each blog is read once).
   ========================================================= */
import { API, SITE, esc, getJSON, page, coursesOf, coursePath, allBlogs, blogUrl, blogTime, catPath, categoriesOf, withBlogDates } from './lib/render.js';

const row = (loc, when) => '  <url>\n    <loc>' + esc(loc) + '</loc>\n' + (when ? '    <lastmod>' + when + '</lastmod>\n' : '') + '  </url>\n';
// the exact time, like 2026-12-20T00:33:55Z
const stamp = (t) => (t ? new Date(t).toISOString().replace(/\.\d+Z$/, 'Z') : '');
const put = (xml, rows) => xml.replace('</urlset>', () => rows.join('') + '</urlset>');

// Pure functions, so they can be tested without Netlify

// sitemap-pages.xml: the fixed pages are already in the file; the courses are added
export function addCourses(xml, courses) {
  return put(xml, courses.map((c) => row(SITE + coursePath(c)) + row(SITE + '/hi' + coursePath(c))));
}
// the blogs: `blogs` have their `updated` time (see withBlogDates)
export function addBlogs(xml, blogs) {
  return put(xml, blogs.map((b) => row(blogUrl(b), stamp(blogTime(b)))));
}
// one row for every topic of every language (the blogs of a topic are all in one language)
export function addTopics(xml, en, hi) {
  return put(xml, categoriesOf(en).map((c) => row(SITE + catPath(c.name, false), stamp(Date.parse(c.lastmod))))
    .concat(categoriesOf(hi).map((c) => row(SITE + catPath(c.name, true), stamp(Date.parse(c.lastmod))))));
}
// sitemap.xml: the date of each sitemap's newest change
export function addDates(xml, dates) {
  return xml.replace(/(<loc>[^<]*\/(sitemap-[a-z-]+\.xml)<\/loc>)(\s*)/g, (m, loc, name, space) =>
    loc + (dates[name] ? '\n    <lastmod>' + dates[name] + '</lastmod>' : '') + space);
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
const blogsWithTimes = (lang) => allBlogs(lang).then((all) => withBlogDates(all));

export default async (request, context) => {
  const name = new URL(request.url).pathname.replace(/^\//, '');
  const res = await context.next();
  if (res.status !== 200) return res;
  const xml = await res.text();
  try {
    let out;
    if (name === 'sitemap-pages.xml') {
      out = addCourses(xml, await allCourses());
    } else {
      const [en, hi] = await Promise.all([blogsWithTimes('en'), blogsWithTimes('hi')]);
      if (name === 'sitemap-blog-categories.xml') out = addTopics(xml, en, hi);
      else if (name === 'sitemap-blogs.xml') out = addBlogs(xml, en.concat(hi));
      else out = addDates(xml, {
        'sitemap-blog-categories.xml': stamp(Math.max(0, ...categoriesOf(en).concat(categoriesOf(hi)).map((c) => Date.parse(c.lastmod) || 0))),
        'sitemap-blogs.xml': stamp(Math.max(0, ...en.concat(hi).map(blogTime)))
      });
    }
    return page(res, out, { seconds: 3600 });
  } catch (e) {
    // the API did not answer: the file as it is
    return page(res, xml, { seconds: 60 });
  }
};

export const config = { path: ['/sitemap.xml', '/sitemap-pages.xml', '/sitemap-blog-categories.xml', '/sitemap-blogs.xml'], cache: 'manual', onError: 'bypass' };
