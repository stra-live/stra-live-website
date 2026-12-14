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
assets/icons.svg      Line icon sprite, used as <svg><use href="/assets/icons.svg#i-name"/></svg>
assets/img/           Logo, favicon, hero images (WebP + JPG), social share image
robots.txt        Crawling rules + sitemap link
sitemap.xml       Pages for search engines (add every new page here)
site.webmanifest  App name and icon for browsers
.htaccess         HTTPS + non-www redirect, caching, 404 (Hostinger)
```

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
