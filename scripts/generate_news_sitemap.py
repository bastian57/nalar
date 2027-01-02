#!/usr/bin/env python3
"""Generate public/news-sitemap.xml (Google News) dari artikel 48 jam terakhir.

Format Google News: hanya artikel < 48 jam, maks 1000 URL, dengan tag
<news:news> (publication name + language + publication_date + title).
Regenerate tiap run pipeline (dipanggil dari generate_news.py).
"""
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from xml.sax.saxutils import escape

ROOT = Path(__file__).resolve().parent.parent
ARTICLES_DIR = ROOT / "src" / "content" / "articles"
OUT = ROOT / "public" / "news-sitemap.xml"
SITE = "https://nalar-news.pages.dev"
WIB = timezone(timedelta(hours=7))

def parse_frontmatter(text):
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n", text, re.S)
    if not m:
        return {}
    fm = {}
    for line in m.group(1).splitlines():
        mm = re.match(r"^(\w+):\s*[\"']?(.*?)[\"']?\s*$", line)
        if mm:
            fm[mm.group(1)] = mm.group(2)
    return fm

def main():
    cutoff = (datetime.now(WIB) - timedelta(hours=48)).date()
    urls = []
    for md in ARTICLES_DIR.glob("*.md"):
        try:
            fm = parse_frontmatter(md.read_text(encoding="utf-8"))
            if not fm.get("title") or fm.get("sample") == "true":
                continue
            d = fm.get("date", "")[:10]
            if not d or d < cutoff.isoformat():
                continue
            # v6.3: jam publikasi asli dari published_at bila ada;
            # artikel lama tanpa field itu tetap tengah malam (jujur:
            # jam aslinya memang tidak tercatat).
            pub = fm.get("published_at", "")
            if not re.match(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}", pub):
                pub = f"{d}T00:00:00+07:00"
            urls.append((
                f'{SITE}/artikel/{fm.get("slug", md.stem)}',
                fm["title"],
                pub,
            ))
        except Exception:
            continue
    urls.sort(key=lambda u: u[2], reverse=True)
    urls = urls[:1000]

    out = ['<?xml version="1.0" encoding="UTF-8"?>',
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
           '        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">']
    for loc, title, pub_date in urls:
        out.append('<url>')
        out.append(f'<loc>{escape(loc)}</loc>')
        out.append('<news:news>')
        out.append('<news:publication>')
        out.append('<news:name>Nalar</news:name>')
        out.append('<news:language>id</news:language>')
        out.append('</news:publication>')
        out.append(f'<news:publication_date>{pub_date}</news:publication_date>')
        out.append(f'<news:title>{escape(title)}</news:title>')
        out.append('</news:news>')
        out.append('</url>')
    out.append('</urlset>')

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text("\n".join(out), encoding="utf-8")
    print(f"News sitemap: {len(urls)} URL (48 jam) -> {OUT}")

if __name__ == "__main__":
    main()
