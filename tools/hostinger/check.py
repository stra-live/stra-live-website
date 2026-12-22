"""Opens the pages of a running copy of the site and checks the answers.

Usage:  python tools/hostinger/check.py <address> [--test-server]
        for example https://stralive.com
        --test-server also checks the older files that test_deploy.py puts there
"""
import concurrent.futures
import http.client
import re
import sys
import time
import urllib.parse

BASE = sys.argv[1].rstrip('/')
TEST = '--test-server' in sys.argv
LIVE = 'https://stralive.com'
at = urllib.parse.urlsplit(BASE)
bad = []


def get(path, host=None, scheme=None):
    for n in range(3):
        try:
            kind = http.client.HTTPSConnection if (scheme or at.scheme) == 'https' else http.client.HTTPConnection
            c = kind(at.netloc if not host or TEST else host, timeout=20)
            c.request('GET', path, headers={'Host': host or at.netloc, 'User-Agent': 'Mozilla/5.0 (site check)', 'Cache-Control': 'no-cache'})
            r = c.getresponse()
            body = r.read().decode('utf-8', 'replace')
            c.close()
            return r.status, r.headers, body
        except OSError:
            time.sleep(2)
    return 0, {}, ''


def expect(ok, what):
    if not ok:
        bad.append(what)


def status(path, code, **more):
    got = get(path, **more)
    expect(got[0] == code, '%s answers %s, not %s' % (path, got[0], code))
    return got


def moves(path, to, **more):
    code, head, _ = get(path, **more)
    where = head.get('Location') or ''
    expect(code == 301 and urllib.parse.urljoin(LIVE, re.sub(r'^https?://(localhost|127\.0\.0\.1)(:\d+)?', '', where)) == LIVE + to, '%s answers %s %s, not a move to %s' % (path, code, where, to))


# sitemap.xml is the index of three sitemaps: the pages, the blog topics and the blogs
code, _, xml = get('/sitemap.xml')
parts = re.findall(r'<loc>([^<]+)</loc>', xml)
expect(code == 200 and '<sitemapindex' in xml and [p[len(LIVE):] for p in parts] == ['/sitemap-pages.xml', '/sitemap-blog-categories.xml', '/sitemap-blogs.xml'],
       'sitemap.xml is not the index of the three sitemaps')
urls = []
for part in parts:
    pcode, _, body = get(part[len(LIVE):])
    found = re.findall(r'<loc>([^<]+)</loc>', body)
    expect(pcode == 200 and '<urlset' in body and found, part + ' is not right')
    if part.endswith(('sitemap-blog-categories.xml', 'sitemap-blogs.xml')):
        # the exact time of the last edit, like 2026-12-20T00:33:55Z
        for row in re.findall(r'<url>(.*?)</url>', body, re.S):
            expect(re.search(r'<lastmod>\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ</lastmod>', row), part + ' has a row without the time of its last edit: ' + row.strip()[:90])
    urls += found
expect(len(urls) >= 20 and len(urls) == len(set(urls)), 'the sitemaps are not right (too few pages, or a page twice)')


def page(url):
    path = url[len(LIVE):] or '/'
    code, head, html = get(path)
    expect(code == 200, '%s answers %s' % (path, code))
    if code == 200:
        m = re.search(r'<link rel="canonical" href="([^"]+)"', html)
        expect(m and m.group(1).replace('&amp;', '&') == url, path + ' has another canonical address')
        expect('noindex' not in html.split('</head>')[0], path + ' is hidden from search engines')
        expect('noindex' not in (head.get('X-Robots-Tag') or ''), path + ' is hidden from search engines by a header')
        if re.search(r'/(courses|blogs)/.', path):
            expect('data-ssr' in html, path + ' is not a finished page')
    return html


with concurrent.futures.ThreadPoolExecutor(8) as pool:
    html = list(pool.map(page, urls))
links = {m for h in html for m in re.findall(r'(?:href|src)="(/[^"#?]*)', h) if not m.startswith('//')}
with concurrent.futures.ThreadPoolExecutor(8) as pool:
    for path, got in zip(links, pool.map(get, links)):
        expect(got[0] == 200, 'link %s answers %s' % (path, got[0]))

course = next((u[len(LIVE):] for u in urls if re.match(LIVE + r'/courses/.', u)), None)
blog = next((u[len(LIVE):] for u in urls if re.match(LIVE + r'/(hi/)?blogs/(?!category/).', u)), None)
topic = next((u[len(LIVE):] for u in urls if re.match(LIVE + r'/(hi/)?blogs/category/.', u)), None)
if course:
    cid = course[-36:]
    expect('data-ssr' in status('/courses/another-title-' + cid, 200)[2], 'a course with another title is not found by its id')
    expect('data-ssr' in status('/hi/courses/' + cid, 200)[2], 'a Hindi course is not found by its id')
if blog:
    slug = blog.rsplit('/', 1)[1]
    moves('/blogs/post/' + slug, '/blogs/' + slug)
    moves('/hi/blogs/post/?p=' + slug, '/hi/blogs/' + slug)
    expect('"blog-post" data-ssr' not in status('/blogs/' + slug + '?preview=x', 200)[2] and 'noindex' in status('/blogs/' + slug + '?preview=x', 200)[2], 'a preview shows the finished page')
if topic:
    expect('data-ssr' in status(topic, 200)[2], topic + ' is not a finished page')
moves('/blogs/category/', '/blogs/')
for path in ('/courses/x-00000000-0000-4000-8000-000000000000', '/blogs/a-blog-that-is-new', '/blogs/category/a-topic-that-is-new'):
    expect('noindex' in status(path, 200)[2], path + ' should not be indexed')
status('/blogs/post/?preview=x', 200)
for path in ('/no-such-page', '/courses/no-such-page', '/hi/no-such-page/'):
    expect('<title>' in status(path, 404)[2], path + ' has no 404 page')
for path in ('/tools/hi.json', '/README.md', '/netlify/edge-functions/home.js'):
    status(path, 404)
for path in ('/.stra-deploy.json', '/.stra-backup/robots.txt', '/.stra-backup/htaccess.txt'):
    status(path, 403)
home = status('/', 200)
expect('data-courses="featured"' in home[2], 'the home page is not the new one')
expect('max-age=0' in (home[1].get('Cache-Control') or 'max-age=0'), 'the home page is kept by browsers')
moves('/index.php', '/')
moves('/about/', '/about/', host='www.stralive.com')
if TEST:
    expect(status('/admin/', 200)[2] == 'OLD ADMIN', '/admin changed')
    expect(status('/admin/', 200, host='www.stralive.com')[2] == 'OLD ADMIN', '/admin on www changed')
    expect(get('/assets/banners/herox.jpg')[2] == 'old banner', 'an older picture changed')
    expect(get('/old-link')[0] == 302, 'an older rule in .htaccess no longer works')
    css = get('/css/style.css')[1]
    expect('max-age=2592000' in (css.get('Cache-Control') or ''), 'css is not cached')
else:
    moves('/', '/', host='stralive.com', scheme='http')

print('%d pages and %d links checked' % (len(urls), len(links)))
if bad:
    sys.exit('Problems:\n  ' + '\n  '.join(sorted(set(bad))))
print('All fine')
