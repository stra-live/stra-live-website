"""Tells Bing and the other search engines that use IndexNow which pages are new or changed.

(Google does not take part in IndexNow; it finds the pages through sitemap.xml.)

Usage:  python tools/hostinger/indexnow.py <built site> <file with the paths that were sent>
        python tools/hostinger/indexnow.py <built site> --all
The key is the name of the <key>.txt file in the site's main folder. It is public by design.
"""
import json
import pathlib
import re
import sys
import urllib.error
import urllib.request

SITE = 'https://stralive.com'


def main():
    site = pathlib.Path(sys.argv[1])
    key = next(p.stem for p in site.glob('*.txt') if re.fullmatch(r'[0-9a-f]{32}', p.stem))
    # sitemap.xml only lists the three sitemaps (pages, blog topics, blogs): the pages are in those
    known = set()
    for name in ('sitemap-pages.xml', 'sitemap-blog-categories.xml', 'sitemap-blogs.xml'):
        known |= set(re.findall(r'<loc>([^<]+)</loc>', (site / name).read_text(encoding='utf-8')))
    if sys.argv[2] == '--all':
        urls = known
    else:
        urls = set()
        for rel in pathlib.Path(sys.argv[2]).read_text(encoding='utf-8').split('\n'):
            if rel.endswith('.html') and (site / rel).exists():
                m = re.search(r'<link rel="canonical" href="([^"]+)"', (site / rel).read_text(encoding='utf-8'))
                if m and m.group(1).replace('&amp;', '&') in known:
                    urls.add(m.group(1).replace('&amp;', '&'))
    if not urls:
        print('No new or changed pages')
        return
    body = json.dumps({'host': 'stralive.com', 'key': key, 'keyLocation': '%s/%s.txt' % (SITE, key), 'urlList': sorted(urls)}).encode()
    req = urllib.request.Request('https://api.indexnow.org/indexnow', body, {'Content-Type': 'application/json; charset=utf-8'})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            print('%d pages sent to IndexNow: answer %d' % (len(urls), r.status))
    except urllib.error.HTTPError as e:
        sys.exit('IndexNow answered %d' % e.code)


if __name__ == '__main__':
    main()
