/* Builds the copy of the site that goes to Hostinger.

   Hostinger serves plain files, so the pages that Netlify's edge functions
   write on request are written here, once, with the same code:
   the home page, the course and blog lists, sitemap.xml, and one finished page
   for every course and blog (in _page folders; .htaccess maps the clean
   addresses to them).

   Usage:  node tools/hostinger/build.mjs <output folder>
   STRA_API_SERVER (optional): the API server to use instead of the one in js/api.js

   If the API cannot be reached the build stops, so an incomplete site is never sent out. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.resolve(process.argv[2] || '');
if (!process.argv[2] || OUT === ROOT || ROOT.startsWith(OUT + path.sep)) throw new Error('Give an output folder outside the site itself');
if (fs.existsSync(OUT) && fs.readdirSync(OUT).length) throw new Error('The output folder is not empty: ' + OUT);

const server = (process.env.STRA_API_SERVER || '').trim().replace(/\/+$/, '');
if (server && !/^https:\/\/[a-z0-9.-]+$/i.test(server)) throw new Error('STRA_API_SERVER must look like https://api.example.com');
if (server) process.env.STRA_API_SERVER = server; else delete process.env.STRA_API_SERVER;

// only what visitors need; a new top-level file or folder has to be added here
const SITE_FILES = ['index.html', '404.html', 'robots.txt', 'sitemap.xml', 'sitemap-pages.xml', 'sitemap-blog-categories.xml', 'sitemap-blogs.xml', 'site.webmanifest', 'google5c637905370de35b.html', 'dbdf91e28d9bd74f4ca39d38f376c9ac.txt', '.htaccess', 'assets', 'css', 'js', 'hi',
  'about', 'accessibility', 'acharya', 'blogs', 'contact', 'courses', 'credits', 'delete-account', 'faq', 'how-it-works', 'learn',
  'privacy', 'refund-policy', 'team', 'terms'];
const NOT_SITE = ['README.md', '_redirects', 'netlify', 'tools'];
for (const f of fs.readdirSync(ROOT)) {
  if (!SITE_FILES.includes(f) && !NOT_SITE.includes(f) && !f.startsWith('.')) throw new Error('"' + f + '" is new: add it to SITE_FILES or NOT_SITE in tools/hostinger/build.mjs');
}
fs.mkdirSync(OUT, { recursive: true });
for (const f of SITE_FILES) fs.cpSync(path.join(ROOT, f), path.join(OUT, f), { recursive: true });

const file = (p) => path.join(OUT, p);
const read = (p) => fs.readFileSync(file(p), 'utf8');
const write = (p, s) => { fs.mkdirSync(path.dirname(file(p)), { recursive: true }); fs.writeFileSync(file(p), s); };
const pages = () => fs.readdirSync(OUT, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.html'));

// our own to-do notes stay in the repo, not in the public pages
for (const p of pages()) write(p, read(p).replace(/[ \t]*<!--(?:(?!-->)[\s\S])*?TODO(?:(?!-->)[\s\S])*-->[ \t]*\r?\n?/g, ''));

/* ---------- another API server ---------- */
if (server) {
  const js = read('js/api.js').replace(/(var API = ')https:\/\/[^/']+/, (m, a) => a + server);
  if (!js.includes("'" + server + "/public/v1'")) throw new Error('Could not set the API server in js/api.js');
  write('js/api.js', js);
  // a new ?v= so that browsers do not keep the old file
  const v = crypto.createHash('sha256').update(js).digest('hex').slice(0, 8);
  for (const p of pages()) write(p, read(p).replace(/js\/api\.js(\?v=[0-9a-f]+)?/g, 'js/api.js?v=' + v));
}

/* ---------- browser caching, only in the site's own folders ---------- */
const cache = '<IfModule mod_expires.c>\n  ExpiresActive On\n  ExpiresDefault "access plus 30 days"\n</IfModule>\n';
for (const d of ['css', 'js', 'assets/img']) write(d + '/.htaccess', cache);

/* ---------- pages with courses and blogs ---------- */
const FN = '../../netlify/edge-functions/';
const [home, courseFn, blogFn, sitemapFn, lib] = await Promise.all(
  ['home.js', 'course-meta.js', 'blog-meta.js', 'sitemap.js', 'lib/render.js'].map((f) => import(FN + f)));

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function retry(what, job) {
  for (let n = 1; ; n++) {
    try { return await job(); } catch (e) {
      if (n === 4) throw new Error(what + ': ' + e.message);
      await wait(n * 2000);
    }
  }
}
// run one edge function on a file of the site; null when the course or blog no longer exists
function render(fn, url, from, changes = true) {
  const source = read(from);
  return retry(url, async () => {
    const type = from.endsWith('.xml') ? 'application/xml' : 'text/html; charset=utf-8';
    const res = await fn.default(new Request('https://stralive.com' + url), { next: async () => new Response(source, { headers: { 'content-type': type } }) });
    if (res.status === 404) return null;
    const body = await res.text();
    if (res.status !== 200 || (changes && body === source)) throw new Error('the API did not answer');
    return body;
  });
}
async function inTurn(jobs, at = 6) {
  const queue = jobs.slice();
  await Promise.all(Array.from({ length: at }, async () => { while (queue.length) await queue.shift()(); }));
}

const courses = await retry('Courses', async () => {
  let all = [];
  for (let n = 0; n < 50; n++) {
    const j = await lib.getJSON(lib.API + '/courses?sort=newest&size=100&page=' + n, 15000);
    all = all.concat(lib.coursesOf(j));
    if (!(j && j.page && j.page.hasNext)) break;
  }
  return all;
});
const blogs = (await Promise.all(['en', 'hi'].map((l) => retry('Blogs', () => lib.allBlogs(l))))).flat();

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const SLUG = /^[\p{L}\p{M}\p{N}_-]{1,180}$/u;
const counts = { courses: 0, blogs: 0, topics: 0 };
const jobs = [];
const results = new Map();
const put = (to, fn, url, from, kind) => jobs.push(async () => {
  const html = await render(fn, url, from);
  if (html === null) return;
  results.set(to, html);
  if (kind) counts[kind]++;
});
for (const hi of ['', '/hi']) {
  const dir = hi ? 'hi/' : '';
  put(dir + 'index.html', home, hi + '/', dir + 'index.html');
  if (courses.length) put(dir + 'courses/index.html', courseFn, hi + '/courses/', dir + 'courses/index.html');
  put(dir + 'blogs/index.html', blogFn, hi + '/blogs/', dir + 'blogs/index.html');
  for (const c of courses) {
    const id = String(c.id).toLowerCase();
    if (UUID.test(id)) put(dir + 'courses/_page/' + id + '.html', courseFn, hi + lib.coursePath(c), dir + 'courses/course/index.html', 'courses');
  }
  for (const b of blogs) {
    if (SLUG.test(b.slug)) put(dir + 'blogs/_page/' + b.slug + '.html', blogFn, hi + '/blogs/' + encodeURIComponent(b.slug), dir + 'blogs/post/index.html', 'blogs');
  }
}
for (const f of ['sitemap-pages.xml', 'sitemap-blog-categories.xml', 'sitemap-blogs.xml', 'sitemap.xml']) put(f, sitemapFn, '/' + f, f);
// the topic pages (/blogs/category/<topic>/): one finished page for every topic that has blogs, in each language
for (const hi of [false, true]) {
  const dir = hi ? 'hi/' : '';
  for (const c of lib.categoriesOf(blogs.filter((b) => (b.language === 'hi') === hi))) {
    if (SLUG.test(c.slug)) put(dir + 'blogs/category/_page/' + c.slug + '.html', blogFn, lib.catPath(c.name, hi), dir + 'blogs/category/index.html', 'topics');
  }
}
await inTurn(jobs);
for (const [to, html] of results) write(to, html);


// The pages behind a course or blog that has no finished page yet. The browser fills them in;
// search engines wait for the finished page, which the next build adds.
for (const p of ['courses/course', 'hi/courses/course', 'blogs/post', 'hi/blogs/post', 'blogs/category', 'hi/blogs/category']) write(p + '/index.html', lib.noindex(read(p + '/index.html')));

/* ---------- last checks ---------- */
const problems = [];
for (const p of pages()) {
  const html = read(p);
  for (const m of html.matchAll(/\b(?:href|src)="(\/(?:assets|css|js)\/[^"?#]+)/g)) if (!fs.existsSync(file(m[1]))) problems.push(p + ' needs ' + m[1]);
  if (/^(hi\/)?(index|(about|acharya|learn|team|faq|contact|courses|blogs|how-it-works)\/index|(courses|blogs|blogs\/category)\/_page\/.+)\.html$/.test(p) && /<meta name="robots" content="[^"]*noindex/.test(html)) problems.push(p + ' is hidden from search engines');
}
if (problems.length) throw new Error('The build is not right:\n' + [...new Set(problems)].join('\n'));
console.log('Built ' + pages().length + ' pages: ' + counts.courses + ' course pages and ' + counts.blogs + ' blog pages and ' + counts.topics + ' blog topic pages, in both languages');
