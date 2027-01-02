#!/usr/bin/env python3
"""
Nalar — Ilustrasi AI via Pollinations (v5.4).

Perubahan v5.4: ilustrasi AI menjadi SUMBER GAMBAR UTAMA, bukan fallback
terakhir. Alasannya: foto stok (Wikimedia/Openverse) hanya cocok dengan
1-4 keyword generik ("economy", "business") sehingga gambar sering tidak
nyambung dengan cerita spesifik. Ilustrasi AI dibangun dari topik + angle
artikel itu sendiri, jadi relevansinya melekat sejak lahir.

Alur per artikel (di save_article):
  1. Bangun prompt dari deskripsi visual Groq (GAMBAR:) / judul + excerpt.
  2. Buat URL Pollinations (Flux, 1280x720, seed deterministik dari slug).
  3. Warming v6.1: GET URL sampai 3 percobaan (timeout 40 dtk/percobaan,
     backoff 4+8 dtk, total terikat <150 dtk) untuk memastikan
     Pollinations hidup sekaligus menghangatkan cache CDN-nya. Percobaan
     terakhir memakai model turbo (lebih ringan) bila flux terus gagal.
     Audit 17 Des 2026: warming 1x tembak gagal ±50% (15/30 artikel
     terbaru jatuh ke stok) — retry menutup kegagalan sesaat itu.
  4. Gagal -> fallback foto stok (fetch_smart_image).
  5. Stok juga gagal -> URL Pollinations tanpa warming (usaha terakhir).

Gratis, tanpa API key, tanpa storage (URL Pollinations = CDN-nya).
Label kejujuran: photo_credit selalu "Ilustrasi AI / Pollinations" untuk
gambar AI, dan gaya prompt adalah ILUSTRASI editorial — bukan foto palsu.
"""
import logging
import os
import re
import time
import zlib
from urllib.parse import quote

import requests

log = logging.getLogger("nalar-ai-image")

WIDTH = 1280
HEIGHT = 720
MODEL = "flux"
AI_CREDIT = "Ilustrasi AI / Pollinations"
CF_CREDIT = "Ilustrasi AI / FLUX.1 schnell (Cloudflare Workers AI)"

_STYLE = (
    "modern digital illustration style, muted professional color palette, "
    "dramatic composition, clear focal subject, "
    "no text, no watermark, no logo"
)


def build_illustration_prompt(title, category, image_desc="", excerpt=""):
    """Susun prompt ilustrasi editorial dari topik artikel.

    Prioritas adegan: deskripsi visual Groq (GAMBAR:) -> judul + lead excerpt.
    Kategori hanya konteks trailing, BUKAN subjek utama (itu yang dulu
    bikin gambar generik: prompt "economy" -> foto bisnis acak).
    """
    scene = ""
    if image_desc and len(image_desc.strip()) >= 20:
        scene = re.sub(r"\s+", " ", image_desc.strip())[:300]
    else:
        parts = [title.strip()]
        if excerpt:
            parts.append(re.sub(r"\s+", " ", excerpt.strip())[:160])
        scene = ". ".join(p for p in parts if p)[:320]
    if not scene:
        scene = title.strip() or "news"
    cat = (category or "").strip().lower()
    prompt = f"Editorial news illustration, {scene}"
    if cat:
        prompt += f", {cat} news context"
    prompt += f", {_STYLE}"
    return prompt


def pollinations_url(prompt, slug):
    """URL Pollinations deterministik: slug yang sama -> seed yang sama
    -> gambar yang sama (stabil saat rebuild/backfill)."""
    seed = zlib.crc32((slug or "nalar").encode("utf-8")) % 1000000
    encoded = quote(prompt, safe="")
    return (
        "https://image.pollinations.ai/prompt/"
        f"{encoded}?width={WIDTH}&height={HEIGHT}"
        f"&nologo=true&model={MODEL}&seed={seed}"
    )


WARM_ATTEMPTS = 3        # v6.1: 1x tembak gagal ±50% -> retry
WARM_TIMEOUT = 40        # detik per percobaan (total <150 dtk terikat)
WARM_BACKOFF = (4, 8)    # jeda antar-percobaan (detik)
FALLBACK_MODEL = "turbo"  # model ringan untuk percobaan terakhir


def _with_model(url, model):
    """Ganti parameter model= pada URL Pollinations (seed tetap sama,
    jadi gambar tetap deterministik per slug)."""
    return re.sub(r"([?&]model=)[^&]*", r"\g<1>" + model, url, count=1)


def warm_pollinations_ex(url, attempts=WARM_ATTEMPTS, timeout=WARM_TIMEOUT):
    """Warming dengan retry. Return (True, url_yang_berhasil) atau
    (False, url_asli).

    Percobaan 1..n-1 memakai URL apa adanya (flux); percobaan terakhir
    memakai model turbo — bila itu yang berhasil, pemanggil HARUS memakai
    URL turbo tersebut sebagai thumbnail (cache yang hangat adalah URL
    itu, bukan URL flux-nya). Sukses = respons 200 + Content-Type
    image/*. Semua gagal -> (False, url) dan pemanggil pakai fallback
    stok; tidak pernah raise.
    """
    for i in range(1, attempts + 1):
        try_url = url
        if i == attempts and attempts > 1 and "model=" in url:
            try_url = _with_model(url, FALLBACK_MODEL)
        try:
            r = requests.get(try_url, timeout=timeout)
            ct = r.headers.get("Content-Type", "")
            if r.status_code == 200 and ct.startswith("image/"):
                log.info("Pollinations OK percobaan %d/%d (%d bytes)",
                         i, attempts, len(r.content))
                return True, try_url
            log.warning("Pollinations percobaan %d/%d respons tak valid: "
                        "%s %s", i, attempts, r.status_code, ct)
        except Exception as e:  # noqa: BLE001 — semua gagal = fallback
            log.warning("Pollinations percobaan %d/%d gagal: %s",
                        i, attempts, e)
        if i < attempts:
            time.sleep(WARM_BACKOFF[min(i - 1, len(WARM_BACKOFF) - 1)])
    return False, url


def warm_pollinations(url, timeout=WARM_TIMEOUT):
    """Kompatibilitas pemanggil lama (backfill): True bila warming sukses
    dalam WARM_ATTEMPTS percobaan. Pemanggil yang menyimpan URL sebaiknya
    memakai warm_pollinations_ex agar URL model fallback ikut tersimpan."""
    ok, _used_url = warm_pollinations_ex(url, timeout=timeout)
    return ok


def cloudflare_generate(prompt, slug):
    """v6.2: FLUX.1 schnell via Cloudflare Workers AI REST.

    Aktif hanya bila CF_ACCOUNT_ID + CF_API_TOKEN terisi. Sukses ->
    simpan JPEG ke public/thumbs/<slug>.jpg, return path relatif
    "/thumbs/<slug>.jpg". Tanpa secret/gagal/respons bukan gambar/
    kekecilan -> None (pemanggil fallback jalur lama).
    """
    account = os.environ.get("CF_ACCOUNT_ID", "").strip()
    token = os.environ.get("CF_API_TOKEN", "").strip()
    if not account or not token:
        return None
    url = (f"https://api.cloudflare.com/client/v4/accounts/{account}"
           "/ai/run/@cf/black-forest-labs/flux-1-schnell")
    try:
        r = requests.post(
            url,
            headers={"Authorization": f"Bearer {token}",
                     "Content-Type": "application/json"},
            json={"prompt": prompt, "steps": 4,
                  "seed": zlib.crc32(slug.encode()) % 100000},
            timeout=90,
        )
        if r.status_code != 200:
            log.warning("Cloudflare AI HTTP %s", r.status_code)
            return None
        data = r.content
        # Workers AI bisa membalas JSON base64 untuk model gambar.
        if data[:1] == b"{":
            import base64
            img_b64 = (r.json().get("result") or {}).get("image", "")
            if not img_b64:
                return None
            data = base64.b64decode(img_b64)
        if len(data) < 10000:
            log.warning("Cloudflare AI gambar kekecilan (%d byte)", len(data))
            return None
        from pathlib import Path
        out = Path(__file__).resolve().parent.parent / "public" / "thumbs" / f"{slug}.jpg"
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_bytes(data)
        log.info("Cloudflare AI OK: %s (%d byte)", out.name, len(data))
        return f"/thumbs/{slug}.jpg"
    except Exception as e:  # noqa: BLE001
        log.warning("Cloudflare AI gagal: %s", e)
        return None
