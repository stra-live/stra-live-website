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
index.html        Home page
404.html          Not-found page
css/style.css     All styles (colour tokens match the Stra apps)
js/main.js        Menu, "How it works" tabs, scroll reveal
assets/img/       Logo, favicon, hero banner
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

## Workflow

Work on a branch, open a pull request into `main`, and merge after review.
