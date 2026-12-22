# Stra – main website (stralive.com)

Static marketing website for **Stra**, the app to learn Sanatan Dharma from real Acharyas.
Plain HTML, CSS and a little JavaScript: no build step, no framework.

## Run it locally

From this folder:

```bash
python -m http.server 5500
```

Then open http://localhost:5500

(Paths start with `/`, so open it through a local server, not by double-clicking the file.)

## Structure

```
index.html            Home page
learn/                For learners (links to /courses/)
courses/              Every course, with filters (its own page, so search engines list it)
faq/                  Every FAQ, by topic; the short FAQs on Home, Learn and Acharya link here
how-it-works/         How it works: steps for learners and Acharyas, and how courses are reviewed
about/                About Stra: why, vision and mission, what to expect
team/                 The founding team (keep the cards the same as on the home page)
contact/              Contact page: help options and a contact form (js/contact.js)
acharya/              Become an Acharya
privacy/ terms/       Privacy Policy, Terms of Use
refund-policy/        Refund & Cancellation Policy
delete-account/       How to delete an account (needed for Google Play)
404.html              Not-found page
css/style.css         All styles; light and dark colour tokens match the Stra apps
js/main.js            Theme toggle, menu, tabs, 3D tilt, reveal, topics wheel, counters
js/stage3d.js         WebGL rings and sparks in the page heroes (Three.js from a CDN, optional; no lotus)
js/api.js             The Stra API address used by courses.js and blogs.js
js/courses.js         Courses: top courses on the home page, every course on /courses/
js/course.js          One course at /courses/<title>-<id>
js/blogs.js           Blogs: home section, /blogs/ and one blog at /blogs/<slug>
netlify/              Netlify edge functions that write courses and blogs into the pages (server-side rendering)
assets/icons.svg      Line icon sprite, used as <svg><use href="/assets/icons.svg#i-name"/></svg>
assets/img/           Logo, favicon, hero images (WebP + JPG), social share image
robots.txt        Crawling rules + sitemap link
sitemap.xml       Sitemap index: lists the three sitemaps below
sitemap-pages.xml Every page (add every new page here; courses are added by an edge function)
sitemap-blog-categories.xml  Every blog topic, with the time of the last edit of a blog in it (added by the edge function)
sitemap-blogs.xml Every blog, with the exact time it was last edited (added by the edge function)
site.webmanifest  App name and icon for browsers
google….html      Proves to Google Search Console that the site is ours; do not remove or change
.htaccess         Clean course and blog addresses, non-www redirect, 404 (Hostinger)
tools/hostinger/  Build, upload and checks for Hostinger
```

## Hindi version

Every page has a Hindi copy under `/hi/` (for example `/learn/` and `/hi/learn/`).
The EN / हिं button in the header switches between them and the choice is remembered.

The Hindi pages are generated. Do not edit files in `hi/` by hand:

1. Change the English page.
2. Add the Hindi for any new or changed text to `tools/hi.json`.
3. Run `python tools/i18n.py build`. It lists any text that has no Hindi yet.
4. Run `python tools/i18n.py check`. It must print "ok, no English left".

Run `build` after every change to the CSS, JS or icons too, even when no text
changed. It adds a `?v=` version to those links on every page, so visitors who
have an older copy cached get the new file straight away.

Each new page also needs its pair of `hreflang` links, an entry in `PAGES` in
`tools/i18n.py`, and both URLs in `sitemap-pages.xml`.

## Structured data (schema.org)

Every page has one JSON-LD block in its `<head>`. The Hindi version is made by `tools/i18n.py`.

- About, Contact, Team, How it works, FAQ and the legal pages: AboutPage, ContactPage, FAQPage or WebPage, with a
  breadcrumb. Names and job titles on Team, and the questions on FAQ, must match the page.
- Home: Organization, WebSite, WebPage, MobileApplication, FAQPage. The FAQ text must match the page.
- Courses: CollectionPage, breadcrumb and the list of live courses (Course).
- One course: Course and breadcrumb.
- Blogs: Blog, breadcrumb and the live blogs (BlogPosting).
- One blog: BlogPosting and breadcrumb.

The last four are written by `netlify/edge-functions/lib/render.js` on Netlify and by `js/courses.js`, `js/course.js`
and `js/blogs.js` in the browser. Change both together.

Course ratings are left out because the cards do not show them: search engines only allow ratings a visitor can see.
A blog's canonical link is always in the blog's own language. After a deploy, test pages at
https://search.google.com/test/rich-results.

## Server-side rendering

Fixed pages are complete HTML files. Courses and blogs come from the API, so on Netlify the edge functions write them
into the page before it is sent, with the right title, description, canonical link, share tags and structured data:

| File in `netlify/edge-functions/` | Pages |
| --- | --- |
| `home.js` | `/`: top courses and newest blogs |
| `course-meta.js` | `/courses/` and each course |
| `blog-meta.js` | `/blogs/` and each blog, and the 301 from old blog links |
| `sitemap.js` | fills the sitemaps: courses into `/sitemap-pages.xml`, topics into `/sitemap-blog-categories.xml`, blogs into `/sitemap-blogs.xml`, and the dates into the index `/sitemap.xml` |
| `lib/render.js` | the shared code: the markup, the blog text cleaner, the structured data |

- The markup in `lib/render.js` is the same as in `js/courses.js`, `js/course.js` and `js/blogs.js`. Change both together.
- A page with server content has `data-ssr` on its list or article, so the browser scripts do not build it again.
- Finished pages are kept on Netlify's servers for 5 minutes (the sitemap for an hour), so a new course or blog can take
  that long to show. A deploy empties this store.
- A course or blog that does not exist gets a 404 and `noindex`. If the API is down or slow, the page is sent as it is in
  this folder and the browser loads the content.
- A plain local server does not run these functions; the site still works there, through the browser scripts.

## The Stra API (courses, blogs and the contact form)

Courses and blogs come from the consumer API (the same one the learner app uses), under
`/public/v1`, and the contact form is sent to it. These calls need no login, token or key. The address is in one place:
`API` in `js/api.js`. To move to another server (for example from dev to live), change it
there and in `netlify/edge-functions/lib/render.js`, then run `python -X utf8 tools/i18n.py build`.
For Hostinger only, the repository variable `STRA_API_SERVER` does the same without a code change.

The server must allow the site's address in CORS (stralive.com, www.stralive.com and
stra-live.netlify.app). Tell the backend team before adding another domain or a staging site.
The API caches lists for 5 minutes, so a newly approved blog can take up to 5 minutes to appear.

**Local testing.** Browsers block the API from localhost (CORS), so on localhost the site
calls `/public/v1` on its own address instead. Serve the site with a small local server that
passes `/public/v1/...` and `/consumer/v1/...` on to the API (server to server, where CORS does not apply).

## Courses

`js/courses.js` builds the course cards in two places:

| Where | Element | Shows |
|---|---|---|
| Home page | `<section data-courses="featured" data-limit="5" data-min="20">` | the top courses |
| `/courses/` | `<section data-courses="all" data-size="12" data-max="30">` | up to 30 courses, with filters and "Load more" |

**Top courses on the home page.** Every course with ratings is ranked by a weighted rating
(`GET /courses?sort=rating`):

    score = (ratings x its average + data-min x average of all courses) / (ratings + data-min)

A course with only a few ratings is pulled towards the average of all courses, so 2 ratings of
5 stars do not beat 400 ratings of 4.8. Once a course has many more than `data-min` (20) ratings,
its score is close to its own average. Ties go to the course with more learners. The first
`data-limit` (5) are shown. If fewer courses have ratings, the rest comes from Stra's own featured
list (`GET /courses/featured`). "See all courses" under them opens `/courses/`.

**All courses on /courses/.** The four filters (sort, type, price, language) sit at the
top, and the list scrolls with the page. `GET /courses` loads `data-size` courses at a time; the next
ones load as the end of the list comes near, while the API says `hasNext` (a "Load more" button is
there too, for keyboards). At most `data-max` (30) courses are shown; when the API has more, a note
at the end says how many there are, and its "View more in the app" button goes to the download
section, since the app has every course. A link to `/courses/#courses` lands on this list once the
page has loaded. The page is in the header, the footer and `sitemap-pages.xml` of every page, so
search engines can show it as its own link under the site.

**On each card:** cover (16:9), video or audiobook, free lessons, category, title, Acharya,
length, lessons, languages and the price ("Free", or the price with the MRP struck through). No
rating, learners or "View course" button. A click on a card, on either page, opens the course's own
page. Text from the API is always shown as plain text.

**One course, `/courses/<title>-<id>`.** `_redirects` serves `/courses/course/index.html` for it, and
`js/course.js` loads the course by the id at the end (`GET /consumer/v1/courses/<id>`, the call the
learner app makes). It shows what you will learn, the chapters and lessons, what is needed, the
Acharya, and a card with the price and the page's one action, "Download the app", which goes to the
download section. The title part of the address follows the course's title; an old title still works.

If the API cannot be reached, a short message with a link to the app is shown instead.

## FAQ

`/faq/` has every question, grouped by topic (About Stra, Getting started, Learning, Payments and
refunds, Your account and privacy, For Acharyas, This website), with links to each topic at the top
and FAQPage data for search engines. Home, Learn and Acharya keep a short FAQ about their own topic,
with a "See all questions" button to `/faq/`. The menu and footer link to `/faq/` on every page.
Every answer must match how the apps work today, as written on the other pages of the site.

## Contact form

`/contact/` has the help options (app Help section, FAQ, refunds, delete account) and a form:
name, email, mobile number (optional), topic, message and a consent box. `js/contact.js` checks
the fields, sends the form without leaving the page and shows the result under it.

The form is sent to `POST /public/v1/contact` on the Stra API (address in `js/api.js`) as JSON:
`{ name, email, phone, topic, message, consent, language, page }`. The API answers `201` when the
message is saved, `400` with the wrong fields, and `429` when someone sends too many. The team reads
the messages in the admin web app. A hidden `bot-field` stops simple spam bots.

The support email, phone, address and social links are not on the page yet (see the TODO in
`contact/index.html`); add them once the team confirms them.

## Blogs

Blogs are written and approved in the Stra admin portal; the website only shows them. The API sends
approved blogs only, newest first. `js/blogs.js` shows them in three places:

| Where | Element | Shows |
|---|---|---|
| Home page | `<section data-blogs data-limit="4">` | the newest 4 blogs ("No blogs yet" while there are none) |
| `/blogs/` | `<section data-blog-list>` | every blog, newest first, with topic filters |
| `/blogs/<slug>` | `<article data-blog-post>` | one blog, plus 3 more to read |

| `/blogs/category/<topic>/` | `<section data-blog-list data-blog-topic>` | the blogs of one topic (`Deity` is `/blogs/category/deity/`), with links to the other topics |

A blog's link is `/blogs/<slug>`: `_redirects` serves `/blogs/post/index.html` for it (and the Hindi page), and the page reads the slug from the address. The admin portal's "View on website" links use the old form `/blogs/post/?p=<slug>`, and links shared earlier are `/blogs/post/` plus the slug; both still work: the edge function sends them on to the clean link with a 301, and the page itself does the same if the edge function is not running.

**Topics.** The API sends one of `Scripture`, `Deity`, `Festival`, `Tradition`, `Daily practice`,
`Other`. The Hindi pages show them in Hindi (`TOPIC_HI` in `js/blogs.js`).
Each topic that has blogs has its own page, `/blogs/category/<topic in lower case>/` (and `/hi/...` for Hindi blogs):
own title, description, canonical link and structured data (`CollectionPage`). `/blogs/` and every topic page link to the other topics.
The edge function (`blog-meta.js`) writes the page, `build.mjs` writes one finished file per topic in `blogs/category/_page/`,
and `.htaccess` maps the address to it. `/blogs/category/` on its own moves to `/blogs/`.

**Sitemaps.** `/sitemap.xml` is an index of three sitemaps: the pages (with the courses), the blog topics and the blogs.
The API's blog list has no edit time, so `withBlogDates()` (in `lib/render.js`) reads each blog once for its `updatedAt`;
that time is the `<lastmod>` of the blog, and the newest one in a topic is the `<lastmod>` of the topic. If a blog cannot be read the build stops, so a guessed date is never written.

**Language.** Each blog is written in one language (`language`: `en` or `hi`). The lists follow the
page: English pages ask the API for English blogs only, Hindi pages for Hindi blogs only
(`GET /blogs?language=en|hi`). A blog opened by its link (`/blogs/<slug>`) shows on either page, and its
title and text get the blog's own `lang`.

**Content.** The API sends the body as ready-made HTML with `p`, `br`, `h2` to `h4`, `ul`, `ol`, `li`, `blockquote`, `hr`, tables, `a`, `span`, `mark`, `div`,
bold, italic, underline and strike, `figure`, `img` and `figcaption`, plus the editor's `rt-` classes (colour, highlight,
size, alignment).
It is still cleaned, in the browser and on the server: anything else is dropped.

**On a blog's page.** Breadcrumb, title, summary, topic, author, publish date and time (IST), read time,
share buttons (WhatsApp, Facebook, X, LinkedIn, copy link; the phone's own share sheet on phones), cover,
"In this blog" (links to the headings, when there are three or more), the text, share buttons again,
the author and more blogs. Share buttons are plain links: no tracking scripts.

**Previews.** Admins can share `/blogs/post/?preview=<token>` to check an unpublished blog. The page
then calls `GET /blogs/preview/<token>` (never cached), shows a yellow "Preview" bar with the blog's
state, and is marked `noindex, nofollow` with no canonical link. An expired link (they last 7 days)
says so.

**SEO and share previews.** In the browser, each blog page sets its title, description, canonical
URL, `og:` tags, `article:published_time` and `BlogPosting` data. WhatsApp, Facebook and many bots do
not run JavaScript, so on Netlify the edge function `netlify/edge-functions/blog-meta.js` writes the
same data and the whole blog into the page before it is sent. On Hostinger the build writes the
same finished pages with the same code (see "Hostinger").

## SEO checklist for every new page

- Unique `<title>` (under ~60 characters) and `<meta name="description">` (under ~155)
- `<link rel="canonical">` with the full https://stralive.com URL
- Open Graph + Twitter tags
- One `<h1>`, then `<h2>`/`<h3>` in order
- `alt` text on every meaningful image, `width`/`height` set
- Add the URL to `sitemap-pages.xml`
- Add the page to the footer, and check it in both light and dark theme

## Motion and 3D

All motion respects the visitor's "reduce motion" setting. The WebGL scene loads after the page
and is skipped if WebGL is not available, so the content never depends on it.

## Workflow

Work on a branch, open a pull request into `main`, and merge after review.

## Hostinger (stralive.com)

`.github/workflows/hostinger.yml` tests every push. A push to `main` also goes live, and every 30 minutes the site is
built again so that new courses and blogs get their finished page. (A new one opens at once: until then the browser fills it in.)

1. `tools/hostinger/build.mjs` copies the site and writes a finished page for every course and blog. If the API is down it
   stops, and the live site stays as it is.
2. `test_deploy.py` and `check.py` try the upload on a practice server and open every page in Apache.
3. `deploy.py` sends only new and changed files over FTP with TLS. **It never deletes anything.** The older site
   (`index.php`, `/admin`, its pictures) is not touched. If one of our files has the same name as an older file, a copy of the
   older one is kept in `.stra-backup/` on the server. In the server's `.htaccess` only the part between the
   `Stra website` lines is ours.
4. `check.py` opens every page of the live site.
5. `indexnow.py` tells Bing and other search engines which pages are new or changed (Google uses the sitemaps instead).
   Its key is the `<key>.txt` file in the main folder; it is public by design.

Hostinger's firewall blocks some of GitHub's machines, so the upload tries up to five different ones.

**Set up** in GitHub, Settings > Secrets and variables > Actions:

| Kind | Name | Value |
| --- | --- | --- |
| Secret | `FTP_HOST`, `FTP_USER`, `FTP_PASSWORD` | From hPanel > Files > FTP Accounts. Never put these in a file or a chat. The host is the server's IP address: `stralive.com` leads to the CDN, which has no FTP |
| Variable | `FTP_DIR` | The site's folder as this login sees it, for example `domains/stralive.com/public_html`. Leave out if the login starts there |
| Variable | `FTP_ANY_CERT` | `1` only if the deploy says that the certificate has another name |
| Variable | `STRA_API_SERVER` | The live API server, for example `https://api.example.com` (nothing after it) |
| Variable | `HOSTINGER_LIVE` | `true` starts the automatic deploys. Without it nothing is sent |

Before the first deploy, run the workflow by hand (Actions > Hostinger > Run workflow) with mode `check`: it shows what would
be sent and changes nothing.

**Go back to the older site:** set `HOSTINGER_LIVE` to `false`, then remove the part between the `Stra website` lines from
`.htaccess` and rename our `index.html`.

GitHub stops timed runs after 60 days without a commit; the Actions page then shows a button to start them again.

## Preview on GitHub Pages

Every push to `main` publishes a preview copy to https://stra-live.github.io/stra-live-website/
(`.github/workflows/pages.yml`). Pages serves the site under `/stra-live-website/`, so
`tools/pages_build.py` puts that path in front of the site's links and adds `noindex` to the copy.
The source files stay unchanged and still work on the real domain.
