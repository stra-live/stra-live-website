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
js/courses.js         Featured courses on the home page (sample data, or the backend API)
js/blogs.js           Blogs: home section, /blogs/ and one blog at /blogs/post/?p=<slug>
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

## Featured courses

The home page has a "Featured courses" section (`#courses`). Its cards are built by
`js/courses.js`.

**Until the API is ready** it shows six sample courses (in `SAMPLE` in `js/courses.js`),
with a "Sample courses" note under them. Keep sample prices fair for the course length
(about ₹100 an hour).

**To connect the backend:**

1. In `index.html`, put the API URL in the section's `data-api` attribute:
   `<section ... id="courses" data-courses data-api="https://api.example.com/courses/featured" data-limit="6">`
2. Run `python tools/i18n.py build` so `/hi/` gets the same URL.

That is all. The page then calls the URL with a GET request, shows the first
`data-limit` courses in the order the API sends them (so the API decides what is
"featured" or "top rated"), and hides the sample note. If the call fails or takes
more than 10 seconds, a short message with a link to the app is shown instead.
The sample data is never shown once `data-api` is set.

The API must allow the site in CORS (`Access-Control-Allow-Origin: https://stralive.com`).

**The response** can be a list, or an object with the list in `data`, `courses`,
`items` or `results`. For each course these fields are read (the first name found is used):

| Shown on the card | Field names accepted |
|---|---|
| Title | `title`, `name` (on Hindi pages `title_hi` first, if sent) |
| Cover (16:9) | `thumbnail`, `thumbnailUrl`, `cover`, `image` (https or site path) |
| Video or audiobook | `type`, `courseType`, `contentType` (anything with "audio" = audiobook) |
| Category | `category`, `category.name`, `categoryName`, `categories[0].name` |
| Acharya | `acharya`, `acharya.name`, `mentor.name`, `trainer.name`, `creator.name`, `instructor.name` |
| Rating, count | `rating`, `avgRating` · `ratingCount`, `reviewsCount` |
| Learners | `learners`, `enrolledCount`, `studentsCount` |
| Length | `durationMinutes`, or seconds in `durationSeconds`, `totalDuration`, `duration` |
| Lessons | `lessons`, `lessonsCount`, `totalLessons` |
| Free previews | `freePreviews`, `freePreviewCount`, `previewCount` |
| Price | `offerPrice` / `discountPrice` / `salePrice`, else `price` (0 = free) |
| Struck price | `mrp`, `originalPrice`, `listPrice`, or `price` when an offer price is sent |
| Free course | `isFree: true`, or a price of 0 |
| Card link | `url`, `webUrl`, `shareUrl`, `deepLink` (otherwise the download section) |

snake_case versions (`offer_price`, `avg_rating`, ...) work too. If the backend uses
other names, add them in `toCourse()` in `js/courses.js`. Text from the API is always
shown as plain text, never as HTML.

## Blogs

Three places show blogs, all from `js/blogs.js`:

| Where | Element | Shows |
|---|---|---|
| Home page | `<section data-blogs data-limit="4">` | the newest 4 blogs |
| `/blogs/` | `<section data-blog-list>` | every blog, newest first, with topic filters |
| `/blogs/post/?p=<slug>` | `<article data-blog-post>` | one blog, plus 3 more to read |

**Until the API is ready** they show five sample blogs (`SAMPLE` in `js/blogs.js`, in English
and Hindi), with a "sample" note.

**To connect the backend**, set `data-api` to the URL that returns the approved blogs, on all
three elements (in `index.html`, `blogs/index.html` and `blogs/post/index.html`), then run
`python -X utf8 tools/i18n.py build` so the Hindi pages get it too. On the post page you can
also set `data-api-post` to the URL of one blog, with `{slug}` where the slug goes
(for example `https://api.example.com/blogs/{slug}`). Without it, the list is fetched and the
blog is found in it. If a call fails or takes more than 10 seconds, a short message is shown,
never the sample blogs.

**Approval.** A blog someone writes goes to the admin first, and only approved blogs may appear on
the site. The public API should send approved blogs only. As a second check, `isApproved()` hides
any blog that has a `status` (or `state`, `approvalStatus`) other than `approved`, `published`,
`live`, `active` or `public`, or an `approved` / `isApproved` / `isPublished` flag that is not true.

Field names it understands (add more in `toBlog()`):

| Field | Names accepted |
|---|---|
| slug | `slug`, `id`, `_id`, `uuid` |
| title | `title`, `heading`, `name` |
| short text | `excerpt`, `summary`, `shortDescription`, `subtitle`, `metaDescription` |
| content | `content`, `body`, `blocks`, `contentHtml`, `html`, `text` |
| topic | `category`, `category.name`, `tags.0.name`, `categories.0.name` |
| author | `author`, `author.name`, `authorName`, `createdBy.name`, `user.name` |
| author role / photo | `authorRole`, `author.role`; `authorPhoto`, `author.avatar` |
| date | `publishedAt`, `approvedAt`, `createdAt`, `date` |
| cover | `cover`, `coverImage`, `image`, `thumbnail`, `banner` |
| read time | `readMinutes`, `readTime` (otherwise worked out from the words) |

Content can be HTML, plain text (blank line = new paragraph, `## ` = heading, `- ` = list item)
or a list of blocks. HTML is cleaned first: only simple tags (paragraphs, headings, lists, bold,
italic, quotes, links, images) are kept, and scripts, styles and all other attributes are removed.

**Writing a blog.** The `/blogs/` page has a form (`<section id="write" data-blog-form
data-submit-api="">`). Set `data-submit-api` to the backend URL that saves a new blog, then run the
Hindi build. The form sends one `POST` with this JSON:

```json
{ "name": "...", "email": "...", "category": "Scripture", "language": "en",
  "title": "...", "excerpt": "...", "content": "...", "status": "pending", "source": "website" }
```

`content` is plain text (blank line = new paragraph, `## ` = heading, `- ` = list item). The backend
should always save the blog as pending, whatever the request says, and send it to the admin. Only
after the admin approves it should it appear in the list API above. Any `2xx` answer counts as sent;
anything else, or no answer within 15 seconds, shows "could not be sent" and keeps the draft.

The form checks every field in the browser (name, a valid email, a topic, a title of 10+ characters,
a blog of 300+ characters, and the consent box). The backend must check them again, limit how
often one person can send, and clean the text, because anyone can call the API directly. A hidden
`website` field catches simple bots: if it is filled, nothing is sent. Until `data-submit-api` is
set, the form checks the blog and keeps the draft on the device, but says sending opens soon.

**SEO.** Each blog page sets its own title, description, canonical URL, `og:` tags and
`BlogPosting` structured data. When real blogs arrive, add their URLs
(`https://stralive.com/blogs/post/?p=<slug>`) to `sitemap.xml`, or have the backend serve a
sitemap of blogs.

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
