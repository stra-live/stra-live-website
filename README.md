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
learn/                For learners
acharya/              Become an Acharya
privacy/ terms/       Privacy Policy, Terms of Use
refund-policy/        Refund & Cancellation Policy
delete-account/       How to delete an account (needed for Google Play)
404.html              Not-found page
css/style.css         All styles; light and dark colour tokens match the Stra apps
js/main.js            Theme toggle, menu, tabs, 3D tilt, reveal, topics wheel, counters
js/stage3d.js         WebGL lotus scene in the page heroes (Three.js from a CDN, optional)
js/api.js             The Stra API address used by courses.js and blogs.js
js/courses.js         Courses: top courses on the home page, every course on /learn/
js/blogs.js           Blogs: home section, /blogs/ and one blog at /blogs/post/?p=<slug>
netlify/              Netlify edge function that adds share previews to blog pages
assets/icons.svg      Line icon sprite, used as <svg><use href="/assets/icons.svg#i-name"/></svg>
assets/img/           Logo, favicon, hero images (WebP + JPG), social share image
robots.txt        Crawling rules + sitemap link
sitemap.xml       Pages for search engines (add every new page here)
site.webmanifest  App name and icon for browsers
.htaccess         HTTPS + non-www redirect, caching, 404 (Hostinger)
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
`tools/i18n.py`, and both URLs in `sitemap.xml`.

## The Stra API (courses and blogs)

Courses and blogs come from the consumer API (the same one the learner app uses), under
`/public/v1`. These calls need no login, token or key. The address is in one place:
`API` in `js/api.js`. To move to another server (for example from dev to live), change it
there and in `netlify/edge-functions/blog-meta.js`, then run `python -X utf8 tools/i18n.py build`.

The server must allow the site's address in CORS (stralive.com, www.stralive.com and
stra-live.netlify.app). Tell the backend team before adding another domain or a staging site.
The API caches lists for 5 minutes, so a newly approved blog can take up to 5 minutes to appear.

**Local testing.** Browsers block the API from localhost (CORS), so on localhost the site
calls `/public/v1` on its own address instead. Serve the site with a small local server that
passes `/public/v1/...` on to the API (server to server, where CORS does not apply).

## Courses

`js/courses.js` builds the course cards in two places:

| Where | Element | Shows |
|---|---|---|
| Home page | `<section data-courses="featured" data-limit="6" data-min="20">` | the top courses |
| `/learn/` | `<section data-courses="all" data-size="12">` | every course, with filters and "Load more" |

**Top courses on the home page.** Every course with ratings is ranked by a weighted rating
(`GET /courses?sort=rating`):

    score = (ratings x its average + data-min x average of all courses) / (ratings + data-min)

A course with only a few ratings is pulled towards the average of all courses, so 2 ratings of
5 stars do not beat 400 ratings of 4.8. Once a course has many more than `data-min` (20) ratings,
its score is close to its own average. Ties go to the course with more learners. The first
`data-limit` (6) are shown. If fewer courses have ratings, the rest comes from Stra's own featured
list (`GET /courses/featured`). "See all courses" under them opens `/learn/#courses`.

**All courses on /learn/.** The four filters (sort, type, price, language) sit at the top of a
window that scrolls on its own (`.course-scroll`). `GET /courses` loads `data-size` courses at a
time; the next ones load as the window nears its end, while the API says `hasNext` (a "Load more"
button is there too, for keyboards). A visit to `/learn/#courses` lands on this window once the
page has loaded.

**On each card:** cover (16:9), video or audiobook, free lessons, category, title, Acharya,
"★ 4.6 (128)" (or "New" when there are no ratings), learners, length, lessons, languages and the
price ("Free", or the price with the MRP struck through). Courses are bought and watched in the app,
so a card opens the page's download section. Text from the API is always shown as plain text.

If the API cannot be reached, a short message with a link to the app is shown instead.

## Blogs

Blogs are written and approved in the Stra admin portal; the website only shows them. The API sends
approved blogs only, newest first. `js/blogs.js` shows them in three places:

| Where | Element | Shows |
|---|---|---|
| Home page | `<section data-blogs data-limit="4">` | the newest 4 blogs ("No blogs yet" while there are none) |
| `/blogs/` | `<section data-blog-list>` | every blog, newest first, with topic filters |
| `/blogs/post/?p=<slug>` | `<article data-blog-post>` | one blog, plus 3 more to read |

Keep the `/blogs/post/?p=<slug>` path: the admin portal builds its "View on website" links in this form.

**Topics.** The API sends one of `Scripture`, `Deity`, `Festival`, `Tradition`, `Daily practice`,
`Other`. The Hindi pages show them in Hindi (`TOPIC_HI` in `js/blogs.js`).

**Language.** Each blog is written in one language (`language`: `en` or `hi`). The lists follow the
page: English pages ask the API for English blogs only, Hindi pages for Hindi blogs only
(`GET /blogs?language=en|hi`). A blog opened by its link (`?p=<slug>`) shows on either page, and its
title and text get the blog's own `lang`.

**Content.** The API sends the body as ready-made HTML with only `p`, `br`, `h2`, `h3`, `ul`, `li`,
`figure`, `img` and `figcaption`. It is still cleaned in the browser: anything else is dropped.

**Previews.** Admins can share `/blogs/post/?preview=<token>` to check an unpublished blog. The page
then calls `GET /blogs/preview/<token>` (never cached), shows a yellow "Preview" bar with the blog's
state, and is marked `noindex, nofollow` with no canonical link. An expired link (they last 7 days)
says so.

**SEO and share previews.** In the browser, each blog page sets its title, description, canonical
URL, `og:` tags, `article:published_time` and `BlogPosting` data. WhatsApp, Facebook and many bots do
not run JavaScript, so on Netlify the edge function `netlify/edge-functions/blog-meta.js` writes the
same title, description, image and link into the page before it is sent. The function must be
deployed with the site (`netlify deploy` run from this folder picks it up). On another host
(for example Hostinger) the same needs a server-side step, or share previews show the general
Stra title and image.

## SEO checklist for every new page

- Unique `<title>` (under ~60 characters) and `<meta name="description">` (under ~155)
- `<link rel="canonical">` with the full https://stralive.com URL
- Open Graph + Twitter tags
- One `<h1>`, then `<h2>`/`<h3>` in order
- `alt` text on every meaningful image, `width`/`height` set
- Add the URL to `sitemap.xml`
- Add the page to the footer, and check it in both light and dark theme

## Motion and 3D

All motion respects the visitor's "reduce motion" setting. The WebGL scene loads after the page
and is skipped if WebGL is not available, so the content never depends on it.

## Workflow

Work on a branch, open a pull request into `main`, and merge after review.

## Preview on GitHub Pages

Every push to `main` publishes a preview copy to https://stra-live.github.io/stra-live-website/
(`.github/workflows/pages.yml`). Pages serves the site under `/stra-live-website/`, so
`tools/pages_build.py` puts that path in front of the site's links and adds `noindex` to the copy.
The source files stay unchanged and still work on the real domain.
