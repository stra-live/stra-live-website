"""Builds the Hindi pages of the site from the English pages.

    python tools/i18n.py extract   list English strings that have no Hindi yet
    python tools/i18n.py build     stamp asset versions, then write the /hi/ pages
    python tools/i18n.py check     fail if a Hindi page still has English text

The English pages are the source. Edit them, add the Hindi for any new text to
tools/hi.json, then run build and check. Never edit files in /hi/ by hand.

tools/hi.json has three parts:
    html  exact English HTML snippets swapped for Hindi HTML before anything
          else (for sentences whose word order changes around bold or links)
    text  English text -> Hindi text, for every text, alt, aria-label, title,
          meta description and JSON-LD name/description on the site
    keep  English text that stays as it is on Hindi pages (file names, etc.)

build also adds ?v=<hash> to the CSS, JS and icon links on every page, so
browsers that cached an older file (the server caches them for 30 days or more)
fetch the new one as soon as it changes.

Only the Python standard library is needed.
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DICT = ROOT / "tools" / "hi.json"
SITE = "https://stralive.com"

# English page -> Hindi page
PAGES = {
    "index.html": "hi/index.html",
    "learn/index.html": "hi/learn/index.html",
    "courses/index.html": "hi/courses/index.html",
    "courses/course/index.html": "hi/courses/course/index.html",
    "acharya/index.html": "hi/acharya/index.html",
    "privacy/index.html": "hi/privacy/index.html",
    "terms/index.html": "hi/terms/index.html",
    "refund-policy/index.html": "hi/refund-policy/index.html",
    "delete-account/index.html": "hi/delete-account/index.html",
    "credits/index.html": "hi/credits/index.html",
    "accessibility/index.html": "hi/accessibility/index.html",
    "blogs/index.html": "hi/blogs/index.html",
    "blogs/post/index.html": "hi/blogs/post/index.html",
    "blogs/category/index.html": "hi/blogs/category/index.html",
    "faq/index.html": "hi/faq/index.html",
    "contact/index.html": "hi/contact/index.html",
    "how-it-works/index.html": "hi/how-it-works/index.html",
    "about/index.html": "hi/about/index.html",
    "team/index.html": "hi/team/index.html",
}
URLS = {"/" + k.replace("index.html", ""): "/" + v.replace("index.html", "") for k, v in PAGES.items()}

TOKEN = re.compile(r"(<!--.*?-->|<script\b[^>]*>.*?</script>|<style\b.*?</style>|<[^>]+>)", re.S | re.I)
ATTR = re.compile(r'(\s(?:alt|aria-label|title|placeholder)=")([^"]*)(")')
META_CONTENT = re.compile(r'(<meta\s+(?:name|property)="(?:description|og:title|og:description|og:image:alt|twitter:title|twitter:description)"\s+content=")([^"]*)(")')
JSONLD_KEYS = {"name", "description", "text", "headline", "alternateName", "jobTitle"}
SAME = re.compile(r"^[\s\d.,:;!?()\-–—/·|•©@#%&+*×'\"“”‘’…₹]*$|^Stra\.?$|^Stra Acharya$")
DEVANAGARI = re.compile(r"[ऀ-ॿ]")
# words that may stay in Latin script on a Hindi page
BRAND_WORDS = {"Stra", "Acharya", "Google", "Play", "App", "Store", "Android", "iOS", "OTP", "UPI", "KYC", "GB",
               "PDF", "AI", "JPG", "PNG", "WebP", "MP4", "MOV", "MKV", "WebM", "MP3", "M4A", "AAC", "WAV", "OGG",
               "Live", "Matraa", "Online", "Consultants", "Private", "Limited", "FLAC", "px", "WCAG", "IS", "AA", "Tab", "Shift", "Enter", "Space", "Esc", "Creative", "Commons", "Wikimedia", "BY-SA", "English"}

DATA = json.loads(DICT.read_text(encoding="utf-8"))
TEXT, OVERRIDES, KEEP = DATA["text"], DATA["html"], set(DATA["keep"])


def norm(s):
    return re.sub(r"\s+", " ", s).strip()


def needs_no_translation(key):
    return not key or bool(SAME.match(key)) or key in KEEP or bool(DEVANAGARI.search(key))


def apply_overrides(html, used):
    for en, hi in OVERRIDES:
        if en in html:
            used.add(en)
            html = html.replace(en, hi)
    return html


def tr(s, missing):
    key = norm(s)
    if needs_no_translation(key):
        return s
    if key not in TEXT:
        missing.add(key)
        return s
    lead = s[: len(s) - len(s.lstrip())]
    trail = s[len(s.rstrip()):]
    return lead + TEXT[key] + trail


def map_url(u):
    """English page URL -> Hindi page URL (absolute or root-relative, anchors kept)."""
    prefix = ""
    if u.startswith(SITE):
        prefix, u = SITE, u[len(SITE):]
    if not u.startswith("/"):
        return prefix + u
    path, sep, frag = u.partition("#")
    return prefix + URLS.get(path, path) + sep + frag


def tr_json(obj, missing):
    if isinstance(obj, dict):
        out = {}
        # the organisation, website and app are the same thing on both languages: same @id and url
        shared = obj.get("@type") in ("Organization", "WebSite", "MobileApplication")
        for k, v in obj.items():
            if k in JSONLD_KEYS and isinstance(v, str):
                out[k] = tr(v, missing)
            elif k in ("url", "item", "@id") and isinstance(v, str):
                out[k] = v if shared or v.endswith(("/#org", "/#website", "/#app")) else map_url(v)
            elif k == "inLanguage" and isinstance(v, str):
                out[k] = "hi"
            else:
                out[k] = tr_json(v, missing)
        return out
    if isinstance(obj, list):
        return [tr_json(v, missing) for v in obj]
    return obj


def parts(html):
    """Split a page into ('tag'|'text'|'jsonld'|'raw', chunk) pieces; text inside <svg> is raw."""
    skip = 0
    for part in TOKEN.split(html):
        if not part:
            continue
        if not part.startswith("<"):
            yield ("raw" if skip else "text"), part
            continue
        low = part.lower()
        if low.startswith('<script type="application/ld+json"'):
            yield "jsonld", part
        elif low.startswith(("<script", "<style", "<!--")):
            yield "raw", part
        else:
            if re.match(r"<svg\b", low):
                skip += 1
            elif low.startswith("</svg"):
                skip = max(0, skip - 1)
            yield "tag", part


def translate_page(html, missing):
    out = []
    for kind, part in parts(html):
        if kind == "text":
            out.append(tr(part, missing))
        elif kind == "jsonld":
            head = part[: part.index(">") + 1]
            body = json.loads(part[len(head): part.rindex("<")])
            out.append(head + "\n" + json.dumps(tr_json(body, missing), ensure_ascii=False, indent=2) + "\n  </script>")
        elif kind == "tag":
            part = ATTR.sub(lambda m: m.group(1) + tr(m.group(2), missing) + m.group(3), part)
            part = META_CONTENT.sub(lambda m: m.group(1) + tr(m.group(2), missing) + m.group(3), part)
            if not re.search(r'rel="(?:canonical|alternate)"', part):
                part = re.sub(r'(\shref=")([^"]+)(")', lambda m: m.group(1) + map_url(m.group(2)) + m.group(3), part)
            out.append(part)
        else:
            out.append(part)
    return "".join(out)


def build_page(src_rel, dst_rel, missing, used):
    html = (ROOT / src_rel).read_text(encoding="utf-8")
    en_path = "/" + src_rel.replace("index.html", "")
    hi_path = URLS[en_path]
    page = translate_page(apply_overrides(html, used), missing)

    page = re.sub(r'<html lang="en"', '<html lang="hi"', page, count=1)
    page = page.replace('<link rel="canonical" href="' + SITE + en_path + '">',
                        '<link rel="canonical" href="' + SITE + hi_path + '">', 1)
    page = page.replace('<meta property="og:url" content="' + SITE + en_path + '">',
                        '<meta property="og:url" content="' + SITE + hi_path + '">', 1)
    page = page.replace('<meta property="og:locale" content="en_IN">', '<meta property="og:locale" content="hi_IN">')
    # the language button now points back to English
    page = re.sub(r'<a class="lang-btn" href="[^"]*" hreflang="hi" lang="hi" aria-label="[^"]*" title="[^"]*">'
                  r'<span class="lang-label">हिं</span></a>',
                  '<a class="lang-btn" href="' + en_path + '" hreflang="en" lang="en" aria-label="Read in English" '
                  'title="Read in English" data-lang="en"><span class="lang-label">EN</span></a>', page)
    page = page.replace('data-lang="hi"', 'data-lang="en"')
    # Devanagari fonts on Hindi pages
    page = page.replace("family=Fraunces:ital,opsz,wght@0,9..144,600;1,9..144,600&display=swap",
                        "family=Fraunces:ital,opsz,wght@0,9..144,600;1,9..144,600"
                        "&family=Tiro+Devanagari+Hindi&family=Noto+Sans+Devanagari:wght@400;500;600;700&display=swap")
    # app screenshots: Hindi pages show the Hindi app (same file names under assets/img/app/hi/)
    page = page.replace("/assets/img/app/", "/assets/img/app/hi/")
    page = page.replace("<!DOCTYPE html>\n", "<!DOCTYPE html>\n<!-- Built by tools/i18n.py from /" + src_rel + ". Do not edit by hand. -->\n", 1)
    dst = ROOT / dst_rel
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(page, encoding="utf-8", newline="\n")


def english_left(html):
    bad = []
    for kind, part in parts(html):
        texts = []
        if kind == "text":
            texts = [part]
        elif kind == "tag":
            texts = [m.group(2) for m in ATTR.finditer(part)] + [m.group(2) for m in META_CONTENT.finditer(part)]
        elif kind == "jsonld":
            body = json.loads(part[part.index(">") + 1: part.rindex("<")])
            texts = list(json_texts(body))
        for t in texts:
            k = norm(t)
            if not k or SAME.match(k) or k in KEEP or k in ("Read in English", "EN"):
                continue
            latin = [w for w in re.findall(r"[A-Za-z][A-Za-z0-9\-]*", k.replace("Stra Live", "Stra")) if w not in BRAND_WORDS and len(w) > 1]
            if latin and not DEVANAGARI.search(k):
                bad.append(k)
            elif latin and DEVANAGARI.search(k):
                odd = [w for w in latin if not re.fullmatch(r"[A-Z0-9\-]+|\w+\.mp4|mp4", w)]
                if odd:
                    bad.append(k + "   <- " + ", ".join(odd))
    return bad


def json_texts(obj):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k in JSONLD_KEYS and isinstance(v, str):
                yield v
            else:
                yield from json_texts(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from json_texts(v)


ASSETS = ("/css/style.css", "/js/main.js", "/js/api.js", "/js/courses.js", "/js/course.js", "/js/blogs.js", "/js/stage3d.js", "/js/contact.js", "/js/early-access.js", "/assets/icons.svg")


def stamp_assets():
    """Put a short content hash after each asset link on the English pages and 404.html."""
    import hashlib
    ver = {a: hashlib.sha1((ROOT / a.lstrip("/")).read_bytes()).hexdigest()[:8] for a in ASSETS}
    pat = re.compile("(" + "|".join(re.escape(a) for a in ASSETS) + r")(\?v=[0-9a-f]+)?")
    for rel in list(PAGES) + ["404.html"]:
        f = ROOT / rel
        old = f.read_text(encoding="utf-8")
        new = pat.sub(lambda m: m.group(1) + "?v=" + ver[m.group(1)], old)
        if new != old:
            f.write_text(new, encoding="utf-8", newline="\n")


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "build"
    if cmd == "extract":
        missing, used = set(), set()
        for src in PAGES:
            translate_page(apply_overrides((ROOT / src).read_text(encoding="utf-8"), used), missing)
        print(json.dumps({k: "" for k in sorted(missing)}, ensure_ascii=False, indent=1))
    elif cmd == "build":
        stamp_assets()
        missing, used = set(), set()
        for src, dst in PAGES.items():
            build_page(src, dst, missing, used)
        unused = [en for en, _ in OVERRIDES if en not in used]
        if unused:
            print("HTML snippets not found in any page:", *unused, sep="\n  ")
        if missing:
            print("No Hindi for:", *sorted(missing), sep="\n  ")
        if missing or unused:
            sys.exit(1)
        print("built", len(PAGES), "Hindi pages")
    elif cmd == "check":
        total = 0
        for dst in PAGES.values():
            for b in english_left((ROOT / dst).read_text(encoding="utf-8")):
                print(dst, "->", b)
                total += 1
        print("ok, no English left" if not total else f"{total} strings to look at")
        sys.exit(1 if total else 0)


if __name__ == "__main__":
    main()
