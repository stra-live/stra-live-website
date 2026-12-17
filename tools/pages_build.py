"""Build a preview copy of the site for GitHub Pages.

GitHub Pages serves this repo under a sub-path (/stra-live-website/), but the
site links everything from the root ("/assets/...", "/hi/..."). This script
copies the site into an output folder and puts the sub-path in front of those
links. The source files are not changed, so the same files still work on the
real domain.

The preview copy also gets a noindex tag, so search engines only list the
real site.

Usage:  python tools/pages_build.py <output folder> [base path]
        base path defaults to /stra-live-website
"""
import pathlib
import re
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKIP = {'.git', '.github', 'tools', 'netlify', 'README.md', '.htaccess'}

# the language redirect in each page's head strips the domain from the
# hreflang link; on the preview it must keep the sub-path
LANG_OLD = ".replace(/^https?:\\/\\/[^/]+/,'')"


def fix_html(text, base):
    # href="/x", src="/x", srcset="/a 1x, /b 2x" ... but not "//cdn..."
    def attr(m):
        name, value = m.group(1), m.group(2)
        if name in ('srcset', 'imagesrcset'):
            value = re.sub(r'(^|,\s*)/(?!/)', lambda n: n.group(1) + base + '/', value)
        elif value.startswith('/') and not value.startswith('//'):
            value = base + value
        return '%s="%s"' % (name, value)

    text = re.sub(r'\b(href|src|srcset|imagesrcset|action|poster|data-src)="([^"]*)"', attr, text)
    if LANG_OLD in text:
        text = text.replace(LANG_OLD, ".replace(/^https?:\\/\\/[^/]+/,'%s')" % base)
    if re.search(r'<meta name="robots"[^>]*>', text):
        text = re.sub(r'<meta name="robots"[^>]*>', '<meta name="robots" content="noindex">', text)
    else:
        text = text.replace('<head>', '<head>\n<meta name="robots" content="noindex">', 1)
    return text


def main():
    out = pathlib.Path(sys.argv[1]).resolve()
    base = (sys.argv[2] if len(sys.argv) > 2 else '/stra-live-website').rstrip('/')
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)
    for item in ROOT.iterdir():
        if item.name in SKIP:
            continue
        if item.is_dir():
            shutil.copytree(item, out / item.name)
        else:
            shutil.copy2(item, out / item.name)

    pages = 0
    for page in out.rglob('*.html'):
        page.write_text(fix_html(page.read_text(encoding='utf-8'), base), encoding='utf-8')
        pages += 1

    manifest = out / 'site.webmanifest'
    text = manifest.read_text(encoding='utf-8')
    text = re.sub(r'"(start_url|src)": "/', lambda m: '"%s": "%s/' % (m.group(1), base), text)
    manifest.write_text(text, encoding='utf-8')

    (out / '.nojekyll').write_text('', encoding='utf-8')
    print('built %d pages for %s' % (pages, base))


if __name__ == '__main__':
    main()
