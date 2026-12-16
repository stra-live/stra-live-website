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
